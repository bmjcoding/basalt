import { Popover as BasePopover } from "@base-ui/react/popover";
import * as React from "react";

import { CalendarView } from "./calendar";
import type { CalendarViewProps } from "./calendar";
import { inLevel, ModalDepth, ModalHost } from "./layers";
import type { SurfaceLevel } from "./layers";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "./overlays";
import { usePortalScope } from "./palette-scope";
import { EDGE_PADDING, KEEP_AXIS, usePopupInput } from "./popup-input";
import type { PopupCause } from "./popup-input";

// The date popup (blocks H1, 2.4; decided by the council, the implementation hasn't been reviewed), loaded the first time a date field or a folded calendar
// opens one (lazy-date-popup.ts). From 720 a popover on any pointer: non-modal, anchored to the box, 6 below it, start edges together, kept on its axis, its
// level its opener's plus one; Esc or a press outside closes it and changes nothing. Under 720 the bottom sheet: modal, level 1, titled with the field's
// label, its 44px Close, no foot. Choosing closes either; focus returns to the actual opener on choosing, Esc, Close and the scrim alike. In range mode
// (the look port, M5) a range's first pick keeps it open, and an Escape while that pick waits is the calendar's (it drops the pick); the next closes it.

export interface DatePopupProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Chosen when the popup opens: the popover from 720, the sheet under it. */
  mode: "popover" | "sheet";
  /** What the popover sits under: the field's box, or the folded calendar's button. */
  anchor: React.RefObject<HTMLElement | null>;
  /** Where focus returns: the box when Alt+Down opened it, the button when the button did. */
  opener: React.RefObject<HTMLElement | null>;
  /** The button that toggles the popup: a press on it while open is its own to close, never an outside press first. A press anywhere else (the box included) dismisses. */
  trigger: React.RefObject<HTMLElement | null>;
  label: string;
  closeLabel: string;
  /** The opener's level plus one, from the part. */
  level: SurfaceLevel;
  layer?: React.CSSProperties;
  /** The page's modal depth and host, read by the part: this module is built on its own (build.mjs), so it re-provides them to its own copy. */
  depth: number;
  host: React.RefObject<HTMLElement | null> | null;
  view: Omit<CalendarViewProps, "place" | "root">;
  /** What caused the part's own last change to `open` (a key on the box or the button, a key that chose a day): a key's runs no transition. */
  cause?: PopupCause;
  /** The opener's reading direction and language: the portalled calendar keeps them, so its arrows and names follow the opener's subtree. */
  dir?: "ltr" | "rtl";
  lang?: string;
}

/** The roving day (or the day list's row): where focus goes when the popup opens. */
const rovingDay = (popup: HTMLElement | null) => popup?.querySelector<HTMLElement>(":is(.basalt-calendar-day, .basalt-calendar-row)[tabindex=\"0\"]") ?? true;

export default function DatePopup({ depth, host, open, ...props }: DatePopupProps) {
  // The module loads when a popup is first asked for, so it mounts with `open` already true, and a root that mounts open runs no entrance. It mounts
  // closed and opens a frame later, so the first opening takes the shipped entrance (a pointer's) or none (a key's), as every later one does.
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => {
    const frame = requestAnimationFrame(() => setMounted(true));
    return () => cancelAnimationFrame(frame);
  }, []);
  return (
    <ModalDepth.Provider value={depth}>
      <ModalHost.Provider value={host}>
        <Popup {...props} open={open && mounted} />
      </ModalHost.Provider>
    </ModalDepth.Provider>
  );
}

function Popup({ open, onOpenChange, mode, anchor, opener, trigger, label, closeLabel, level, layer, view, cause, dir, lang }: Omit<DatePopupProps, "depth" | "host">) {
  const portalScope = usePortalScope();
  const mark = usePopupInput<{ event?: Event; reason?: string }>();
  // A change the part made to `open` (Alt+Down, a key on the button, a day chosen by a key) is marked by its cause until that transition has finished.
  const [settled, setSettled] = React.useState<PopupCause | undefined>(undefined);
  const input = mark.input ?? (cause && cause !== settled && cause.key ? "key" : undefined);
  const popup = React.useRef<HTMLDivElement | null>(null);
  // A pointer press on the trigger is the trigger's to answer, once, on its click. A browser that focuses a button on mouse-down moves focus off the day
  // before the click, so Base UI asks to close for focus-out (its related target the trigger, never the event's target) and the click would then find the
  // popup closed and open it again. While a primary press that began on the trigger is down, and until its click has run, every close Base UI asks for is
  // refused; the click closes it. A key's Tab out still closes it: no press is down.
  const pressing = React.useRef(false);
  React.useEffect(() => {
    const element = trigger.current;
    if (!open || mode === "sheet" || !element) return undefined;
    const down = (event: PointerEvent) => { if (event.button === 0) pressing.current = true; };
    let timer = 0;
    // After the release the click runs in the same task; the flag is let go a task later, so the click is still the trigger's.
    const up = () => { if (pressing.current) timer = window.setTimeout(() => { pressing.current = false; }); };
    element.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    return () => {
      element.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      window.clearTimeout(timer);
      pressing.current = false;
    };
  }, [open, mode, trigger]);
  // Tab out of the popover closes it (the popover is non-modal). The popover has no Base UI trigger, so Base UI sends focus past its last stop to its own
  // guard and asks for nothing: focus that leaves the popover for a guard, for nothing, or for anywhere outside the field closes it here. Focus that goes
  // back to the box or the button is the field's own, and a press on the button is the button's to answer (above). A Tab past the last stop goes on to the
  // page's next stop after the field (the box, with nothing after it), and a Shift+Tab before the first back to the box: it is focused once the popup has
  // closed. Heard on the document: the popup mounts in its portal after this effect runs.
  const tabbedTo = React.useRef<HTMLElement | null>(null);
  React.useEffect(() => {
    if (!open || mode === "sheet") return undefined;
    const doc = trigger.current?.ownerDocument ?? document;
    const out = (event: FocusEvent) => {
      const element = popup.current;
      if (!element || !(event.target instanceof Node) || !element.contains(event.target)) return;
      const next = event.relatedTarget instanceof Node ? event.relatedTarget : null;
      if (pressing.current || (next && element.contains(next))) return;
      const guard = next instanceof Element && next.hasAttribute("data-base-ui-focus-guard");
      if (!guard && next && (anchor.current?.contains(next) || trigger.current?.contains(next))) return;
      const from = trigger.current ?? anchor.current;
      const forward = guard && next && from && !(element.compareDocumentPosition(next) & Node.DOCUMENT_POSITION_PRECEDING);
      const after = forward ? [...doc.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea, [tabindex]")].find((el) => el.tabIndex >= 0 && !(el as HTMLButtonElement).disabled && !el.hasAttribute("data-base-ui-focus-guard") && !element.contains(el) && !from.contains(el) && Boolean(from.compareDocumentPosition(el) & Node.DOCUMENT_POSITION_FOLLOWING) && el.getClientRects().length > 0) : undefined;
      tabbedTo.current = guard ? after ?? opener.current : null;
      onOpenChange(false);
    };
    doc.addEventListener("focusout", out, true);
    return () => doc.removeEventListener("focusout", out, true);
  }, [open, mode, anchor, trigger, onOpenChange]);
  if (mode === "sheet") {
    return (
      <Sheet open={open} onOpenChange={(next) => onOpenChange(next)}>
        <SheetContent side="bottom" ref={popup} dir={dir} lang={lang} className="basalt-calendar-sheet" initialFocus={() => rovingDay(popup.current)} finalFocus={opener}>
          <SheetHeader closeLabel={closeLabel}>
            <SheetTitle>{label}</SheetTitle>
          </SheetHeader>
          <SheetBody className="basalt-calendar-sheet-body">
            <CalendarView {...view} place="sheet" />
          </SheetBody>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <BasePopover.Root
      open={open}
      onOpenChange={(next, details) => {
        // A press on the trigger while open is the trigger's to toggle closed, never an outside press or a focus-out first (the press above); a press in
        // the box dismisses, as any outside press does.
        const target = details.event?.target;
        if (!next && (pressing.current || (target instanceof Node && trigger.current?.contains(target)))) return;
        if (next !== open) {
          mark.change(next, details);
          onOpenChange(next);
        }
      }}
      onOpenChangeComplete={(next) => {
        mark.complete(next);
        setSettled(cause);
        const to = tabbedTo.current;
        tabbedTo.current = null;
        if (!next && to?.isConnected) to.focus();
      }}
    >
      <BasePopover.Portal {...portalScope}>
        <BasePopover.Positioner dir={dir} anchor={anchor} side="bottom" align="start" sideOffset={6} collisionPadding={EDGE_PADDING} collisionAvoidance={KEEP_AXIS} style={layer} className="basalt-positioner">
          <BasePopover.Popup ref={popup} dir={dir} lang={lang} aria-label={label} initialFocus={() => rovingDay(popup.current)} finalFocus={opener} data-level={level} data-input={input} className="basalt-popover basalt-calendar-popover">
            {inLevel(level, <CalendarView {...view} place="popover" />)}
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
