import { breakpoint } from "@srasyndicate/basalt-tokens/breakpoints";
import * as React from "react";

import { useFadeRef } from "./fade-port";
import { useScrollStop } from "./scroll-stop";

import { inLevel, usePanelLevel } from "./layers";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle } from "./overlays";
import { useMediaQuery } from "./use-media";
import { join } from "./utils";

// A tray (a docked attention region): the rows that wait on the reader, kept where they work, often above the field they type in, so what waits
// is in view wherever the page is scrolled. Someone asking to join, a change to approve, a reply that is due. From 720 it is one level-1
// panel of rows, each its words with a mark at the start and its actions at the end. Under 720 the rows that wait are one band, a button that
// says how many and opens them in a bottom sheet; a row that only reports (`stay`: work under way, a connection) stays a row of the tray.
// Focus is never lost to a row that leaves: it goes to the row that took its place, or the one before, and when none are left to the app's
// field (`returnFocus`), and the sheet closes by itself.
//
// Rows hold still under a pointer (cimip-gaps-3 T5, item 11a): while a mouse or a pen is over the tray (its panel, or the sheet's rows), no drawn
// row moves on screen and the row under the pointer is never replaced by another. A row that leaves keeps its seat (an empty box of its measured
// height, inert, its dividers kept), unless no live row remains. A row that arrives is drawn where it belongs if that moves no drawn row; if it would,
// at whichever end of the tray moves none; if neither is still (a tray scrolling at the foot's cap), it waits. It is measured on every change (the
// tops of every drawn row and seat, read before the commit and again in a layout effect before paint), never assumed from where the tray is docked.
// When the pointer leaves (or the window, or the page is hidden) seats close and every row takes its place in order, at once. Rows are keyed by the
// app's keys and never remounted. Keyboard and touch hold nothing. Reports (`stay`) stand above the rows that wait; inside each kind the app's order holds.
// One departure is the reader's own: a row of the phone's sheet the reader pressed (a review decided, its answer a network round trip later) closes its
// seat when it leaves, however late, and what arrives with it waits for the pointer to leave.

type FocusTarget = React.RefObject<HTMLElement | null> | (() => HTMLElement | null | undefined);

/** What a tray holds, for a name that follows it: the rows that wait and the rows that report (`stay`). A held seat is not counted. */
export interface TrayCounts {
  waiting: number;
  reporting: number;
}

export interface TrayProps extends Omit<React.ComponentProps<"section">, "children" | "aria-label"> {
  /**
   * The region's name: "Waiting on you", "Needs your review"; or a function of what it holds, so a tray that holds only a report is not named for what
   * waits: ({ waiting, reporting }) => (waiting ? "Waiting on you" : "Under way").
   */
  label: string | ((rows: TrayCounts) => string);
  /** The phone's sheet's title and name. Default the resolved `label`. */
  sheetLabel?: string;
  /** What the band says on a phone for the rows that wait, from their count: (n) => `${n} waiting on you`. */
  summary: (count: number) => string;
  /** The band's word for opening the sheet. Default "Show". */
  showLabel?: string;
  /** The sheet's close button's name. Default "Close". */
  closeLabel?: string;
  /**
   * Where focus goes when the last row that held it leaves: the field the tray sits above. A ref or a function. Without one, focus goes
   * to the tray itself while it has rows, and is left to the browser after.
   */
  returnFocus?: FocusTarget;
  /**
   * Whether the phone's sheet is open, for an app that opens it itself (a notice's action that names what waits): pass it with `onOpenChange`. Left out,
   * the band opens it. There is a sheet only under 720 and while a row waits: from 720 the rows are in the tray and `open` draws nothing more.
   */
  open?: boolean;
  /**
   * Called as the sheet opens and closes: the band, Esc or Close, and the tray closing it by itself (its last waiting row answered, or the window
   * grown past 720 while it was open).
   */
  onOpenChange?: (open: boolean) => void;
  /** `TrayRow`s, most pressing first, as direct children (a fragment is looked through). Rows that report (`stay`) are drawn above the rows that wait. */
  children?: React.ReactNode;
}

export interface TrayRowProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** At the start: a status word for what waits ("Needs approval", a pending `Badge`), or an avatar. */
  mark?: React.ReactNode;
  /** The row's words: what waits, in one sentence or a name. They wrap; they are never cut. */
  children: React.ReactNode;
  /** At the end: the row's actions (`sm` Buttons), the first the one most taken. */
  actions?: React.ReactNode;
  /** The row only reports (work under way, a connection): on a phone it stays a row of the tray, and is not gathered into the sheet or counted. */
  stay?: boolean;
}

const isRow = (node: React.ReactNode): node is React.ReactElement<TrayRowProps> => React.isValidElement(node) && node.type === TrayRow;

/** The tray's rows, with fragments looked through and nothing else counted. */
function rowsOf(children: React.ReactNode): React.ReactElement<TrayRowProps>[] {
  const out: React.ReactElement<TrayRowProps>[] = [];
  React.Children.forEach(children, (child) => {
    if (React.isValidElement<{ children?: React.ReactNode }>(child) && child.type === React.Fragment) out.push(...rowsOf(child.props.children));
    else if (isRow(child)) out.push(child);
  });
  return out;
}

const focusable = "button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex='-1'])";
const resolve = (target: FocusTarget | undefined) => (typeof target === "function" ? target() : target?.current) ?? null;

const ROW_KEY = "data-tray-key";

/**
 * Keeps focus when a row it was in leaves. It does not wait for a `focusout` (WebKit can drop a removed element's focus without one): it
 * remembers the row that holds focus, by its key, from every `focusin` and from `document.activeElement` read in each render (before React
 * commits), and after the commit, if that row is gone and focus is on nothing, the body or the box itself (a modal's trap takes it there), it
 * focuses the row now at that row's place, or the last row if fewer remain, or the app's field when none are left. Several rows leaving at once
 * are the same case: only the focused row's place counts.
 */
function useRowFocus(boxes: () => Array<HTMLElement | null>, keys: string, returnFocus: FocusTarget | undefined, fallback: () => HTMLElement | null) {
  const held = React.useRef<{ key: string; index: number } | null>(null);
  const read = React.useCallback((element: Element | null) => {
    for (const box of boxes()) {
      const row = box && element ? element.closest(`.basalt-tray-row[${ROW_KEY}]`) : null;
      if (!box || !row || !box.contains(row)) continue;
      held.current = { key: row.getAttribute(ROW_KEY) ?? "", index: [...box.querySelectorAll(`.basalt-tray-row[${ROW_KEY}]`)].indexOf(row) };
      return;
    }
    // Focus is somewhere else: a row that leaves later took nothing with it.
    held.current = null;
  }, [boxes]);
  // In render, while the DOM is still the one before this commit: the row that holds focus now.
  if (typeof document !== "undefined") read(document.activeElement);
  // On the document, so a box that mounts after the tray (a sheet's portalled popup) is watched too.
  React.useEffect(() => {
    const into = (event: FocusEvent) => read(event.target as Element | null);
    document.addEventListener("focusin", into, true);
    return () => document.removeEventListener("focusin", into, true);
  }, [read]);
  const target = React.useRef(returnFocus);
  target.current = returnFocus;
  React.useLayoutEffect(() => {
    const was = held.current;
    if (!was) return;
    const present = keys.split("\u0000");
    if (present.includes(was.key)) return;
    held.current = null;
    const active = document.activeElement;
    const live = boxes().filter((box): box is HTMLElement => !!box?.isConnected);
    if (active && active !== document.body && !live.includes(active as HTMLElement)) return;
    const box = live.at(-1);
    const rows = [...(box?.querySelectorAll<HTMLElement>(`.basalt-tray-row[${ROW_KEY}]`) ?? [])];
    const row = rows[Math.min(was.index, rows.length - 1)];
    const next = row?.querySelector<HTMLElement>(focusable) ?? resolve(target.current) ?? fallback();
    next?.focus({ preventScroll: false });
  }, [keys, boxes, fallback]);
}

/**
 * The rows that wait on the reader, docked where the reader works (see the module's note). Place it above the field the reader types in (an
 * `AppShell` `foot`), or at the head of a page. It names itself with `label`; it is not a live region: say a new row aloud through the app's
 * one `StatusLine`. With no rows it draws nothing.
 */
export function Tray({ label: labelProp, sheetLabel, summary, showLabel = "Show", closeLabel = "Close", returnFocus, open: openProp, onOpenChange, className, onPointerEnter, onPointerLeave, onPointerDownCapture, onClickCapture, onKeyDownCapture, children, ...props }: TrayProps) {
  const level = usePanelLevel();
  const phone = useMediaQuery(`(width < ${breakpoint.md}px)`);
  // Reports stand above the rows that wait (11d); inside each kind the app's order holds. Basalt never sorts by time or name.
  const given = rowsOf(children);
  const rows = [...given.filter((row) => row.props.stay), ...given.filter((row) => !row.props.stay)];
  const gathered = rows.filter((row) => !row.props.stay);
  const count = gathered.length;
  const label = typeof labelProp === "function" ? labelProp({ waiting: count, reporting: rows.length - count }) : labelProp;
  const [own, setOwn] = React.useState(false);
  const controlled = openProp !== undefined;
  const open = controlled ? openProp : own;
  const heard = React.useRef(onOpenChange);
  heard.current = onOpenChange;
  const setOpen = React.useCallback((next: boolean) => {
    if (!controlled) setOwn(next);
    heard.current?.(next);
  }, [controlled]);
  const panel = React.useRef<HTMLElement | null>(null);
  const sheet = React.useRef<HTMLDivElement | null>(null);
  // Each row carries its key, so the row that held focus is found by identity, not by place.
  const keyOf = (row: React.ReactElement<TrayRowProps>) => String(row.key ?? given.indexOf(row));
  const keys = rows.map(keyOf).join("\u0000");
  const live = new Map(rows.map((row) => [keyOf(row), row] as const));
  const hold = useHold(panel, sheet, live, keyOf, rows, open && phone && count > 0);
  const drawn = hold.items.map((item) => item.seat !== undefined
    ? <div key={`seat:${item.key}`} className="basalt-tray-row basalt-tray-seat" data-tray-seat={item.key} data-stay={item.stay ? "" : undefined} inert aria-hidden="true" style={{ height: item.seat }} />
    : React.cloneElement(live.get(item.key)! as React.ReactElement<TrayRowProps & { [ROW_KEY]?: string }>, { key: item.key, [ROW_KEY]: item.key }));
  const stayDrawn = drawn.filter((_, i) => hold.items[i]!.stay);
  const waitDrawn = drawn.filter((_, i) => !hold.items[i]!.stay);
  const band = React.useRef<HTMLButtonElement | null>(null);
  const fallback = React.useCallback(() => panel.current?.querySelector<HTMLElement>(focusable) ?? null, []);
  const boxes = React.useCallback(() => [panel.current, sheet.current], []);
  useRowFocus(boxes, keys, returnFocus, fallback);
  // A row moved into its place (the pointer left, and the rows take their order) is moved, never remounted; a browser that lets focus go as it moves a
  // node gets it back on the same element.
  const focusedBefore = typeof document === "undefined" ? null : document.activeElement;
  React.useLayoutEffect(() => {
    const element = focusedBefore as HTMLElement | null;
    if (!element || element === document.body || !element.isConnected || document.activeElement !== document.body) return;
    if (panel.current?.contains(element) || sheet.current?.contains(element)) element.focus({ preventScroll: true });
  });
  // The sheet closing because its last row left sends focus to the app's field; any other close (Esc, Close) returns to the band that opened it.
  const emptied = React.useRef(false);
  emptied.current = count === 0;
  // The last row that waited is answered, or the window grew past 720 while the sheet was shown: the sheet closes by itself, and its focus goes to the
  // field. Only a sheet that was shown closes for the width: the first render reads no width yet (it is the server's), so an app that opens the sheet
  // from its first render on a phone keeps it open.
  const shown = open && phone && count > 0;
  const wasShown = React.useRef(false);
  React.useEffect(() => {
    if (open && (count === 0 || (!phone && wasShown.current))) setOpen(false);
    wasShown.current = shown;
  }, [open, count, phone, shown, setOpen]);
  const named = React.useId();
  const sectionId = props.id ?? named;
  if (rows.length === 0) return null;
  // A mouse or a pen over the tray holds its rows still; a finger holds nothing.
  const enter = (event: React.PointerEvent) => { if (event.pointerType !== "touch") hold.setHeld(true); };
  const leave = (event: React.PointerEvent) => { if (event.pointerType !== "touch") hold.setHeld(false); };
  const finalFocus = () => (emptied.current ? resolve(returnFocus) : null) ?? (band.current?.isConnected ? band.current : true);
  return (
    <section
      {...props}
      id={sectionId}
      ref={panel}
      aria-label={label}
      data-level={level}
      className={join("basalt-tray", className)}
      onPointerEnter={(event) => { onPointerEnter?.(event); enter(event); }}
      onPointerLeave={(event) => { onPointerLeave?.(event); leave(event); }}
      // A press inside the tray, the sheet's rows included (React's events pass through the portal): what arrives from it is the reader's own.
      onPointerDownCapture={(event) => { hold.pressed(event.target, true); onPointerDownCapture?.(event); }}
      onClickCapture={(event) => { hold.pressed(event.target, true); onClickCapture?.(event); }}
      onKeyDownCapture={(event) => { hold.pressed(event.target); onKeyDownCapture?.(event); }}
    >
      {/* The port (cimip-gaps-3 t7): docked in an app's foot at its cap, the rows scroll here and fade at each edge that hides more; the rim stays the tray's. */}
      <TrayPort labelledBy={sectionId}>
      {inLevel(level, (
        <>
          {/* The rows that report, above the band under 720 (11d), and above the rows that wait from 720. */}
          {stayDrawn}
          {/* Under 720 the rows that wait are this band, which opens them in a sheet; from 720 it is not drawn. */}
          {count > 0 ? (
            <button ref={band} type="button" className="basalt-tray-band" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
              <span className="basalt-tray-summary">{summary(count)}</span>
              <span className="basalt-tray-show">{showLabel}</span>
            </button>
          ) : null}
          {/* The server and the first render draw the wide form; under 720 the stylesheet hides the gathered rows until the script knows. */}
          {phone ? null : waitDrawn}
        </>
      ))}
      </TrayPort>
      {phone ? (
        <Sheet open={shown} onOpenChange={setOpen}>
          <SheetContent side="bottom" ref={sheet} className="basalt-tray-sheet" finalFocus={finalFocus}>
            <SheetHeader closeLabel={closeLabel}>
              <SheetTitle>{sheetLabel ?? label}</SheetTitle>
            </SheetHeader>
            <SheetBody>
              <div className="basalt-tray-sheet-rows" onPointerEnter={enter} onPointerLeave={leave}>{waitDrawn}</div>
            </SheetBody>
          </SheetContent>
        </Sheet>
      ) : null}
    </section>
  );
}

/** One drawn place of the tray: a live row (by its key) or a held seat of a row that left (its measured height). */
interface Place { key: string; stay: boolean; seat?: number }

const sameOrder = (a: readonly Place[], b: readonly Place[]) => a.length === b.length && a.every((place, i) => place.key === b[i]!.key && place.seat === b[i]!.seat);

/** The tops on screen of every drawn row and seat, by place key (a seat's is `seat:` and its row's key). */
function tops(boxes: Array<HTMLElement | null>): Map<string, number> {
  const out = new Map<string, number>();
  for (const box of boxes) {
    for (const element of box?.querySelectorAll<HTMLElement>(`[${ROW_KEY}], [data-tray-seat]`) ?? []) {
      const rect = element.getBoundingClientRect();
      if (!rect.height) continue;
      const seat = element.getAttribute("data-tray-seat");
      out.set(seat !== null ? `seat:${seat}` : element.getAttribute(ROW_KEY) ?? "", rect.top);
    }
  }
  return out;
}

/** A drawn row's height now, by its key, in the panel or the sheet. */
function rowHeight(boxes: Array<HTMLElement | null>, key: string): number | undefined {
  if (typeof document === "undefined") return undefined;
  for (const box of boxes) {
    for (const element of box?.querySelectorAll<HTMLElement>(`[${ROW_KEY}]`) ?? []) {
      if (element.getAttribute(ROW_KEY) === key && element.offsetHeight) return element.offsetHeight;
    }
  }
  return undefined;
}

/**
 * Where an arrival is tried, in order: where it belongs, the tray's end, its start; then it waits until the pointer leaves. An arrival the reader's own press
 * inside the tray brought (Show opening a list of rows) is drawn where it belongs at once: the reader asked for it.
 */
type Step = "natural" | "end" | "start" | "wait";
const STEPS: readonly Step[] = ["natural", "end", "start", "wait"];

/** Where an arrival belongs: after the nearest row before it in the app's order that is drawn, else before the first drawn row (the start). */
function placeNatural(kept: Place[], arrivals: Place[], natural: Place[]): Place[] {
  const items = [...kept];
  for (const arrival of arrivals) {
    const at = natural.findIndex((place) => place.key === arrival.key);
    const prior = natural.slice(0, at).reverse().find((place) => items.some((item) => item.key === place.key && item.seat === undefined));
    const index = prior ? items.findIndex((item) => item.key === prior.key && item.seat === undefined) + 1 : 0;
    items.splice(index, 0, arrival);
  }
  return items;
}

/** The arrivals right beside the pressed row in the app's order (an unbroken run before it and one after it): what the press asked for. */
function besidePressed(natural: Place[], incoming: Place[], pressedKey: string | null): Place[] {
  if (pressedKey === null || incoming.length === 0) return [];
  const at = natural.findIndex((place) => place.key === pressedKey);
  if (at < 0) return [];
  const coming = new Set(incoming.map((place) => place.key));
  const run: Place[] = [];
  for (let i = at - 1; i >= 0 && coming.has(natural[i]!.key); i -= 1) run.unshift(natural[i]!);
  for (let i = at + 1; i < natural.length && coming.has(natural[i]!.key); i += 1) run.push(natural[i]!);
  return run;
}

/**
 * The hold (11a): what the tray draws, in order, while a pointer is over it, and the rows in their own order when none is. Departures keep their seat,
 * arrivals are placed by measuring, and nothing is ever remounted: every live row keeps its key.
 */
function useHold(panel: React.RefObject<HTMLElement | null>, sheet: React.RefObject<HTMLElement | null>, live: Map<string, React.ReactElement<TrayRowProps>>, keyOf: (row: React.ReactElement<TrayRowProps>) => string, rows: React.ReactElement<TrayRowProps>[], sheetShown: boolean) {
  const [held, setHeldState] = React.useState(false);
  const heldRef = React.useRef(false);
  const setHeld = React.useCallback((on: boolean) => { heldRef.current = on; setHeldState(on); }, []);
  // The places drawn at the last commit, each row's measured height, the arrivals being placed (their step, and the tops before the first try),
  // and the arrivals that wait for the pointer to leave.
  const committed = React.useRef<Place[]>([]);
  const heights = React.useRef(new Map<string, number>());
  const [trial, setTrial] = React.useState<{ keys: string; step: number } | null>(null);
  // A seat corrected after a departure moved a row (a row that changed size since its last measure): drawn again before paint.
  const [, setFixed] = React.useState(0);
  // The departures of the change being drawn, keyed like the arrivals' batch, so the position check runs on every departure too.
  let departing = "";
  const before = React.useRef<{ keys: string; tops: Map<string, number> } | null>(null);
  const waiting = React.useRef(new Set<string>());
  // A press inside the tray opens a short window: its own task (a state set in its handler commits there) and the next (an update it scheduled, as
  // React's scheduler or a transition does). What arrives in that window is the press's, and is not held. The row pressed is kept too, while the pointer
  // holds the tray: rows that arrive later right beside it, in the app's order (Show's list, once its data has come), are the press's as well.
  const asking = React.useRef(false);
  const askTimer = React.useRef(0);
  const askedRow = React.useRef<string | null>(null);
  // The rows of the phone's sheet the reader pressed (a pointer's press or a click, a key's activation included): a row that leaves after one is the
  // answer to it, however long the answer took (a decision that waits on the network), and its seat closes as it leaves (cimip-revendor-gaps-3,
  // case 3). A row that leaves with no press of its own keeps its seat. Kept while the sheet is shown and the row is live, across the hold's release.
  const answered = React.useRef(new Set<string>());
  const pressed = React.useCallback((target: EventTarget | null, answer = false) => {
    asking.current = true;
    const row = target instanceof Element ? target.closest(`[${ROW_KEY}]`) : null;
    askedRow.current = row?.getAttribute(ROW_KEY) ?? null;
    if (answer && row && askedRow.current !== null && sheet.current?.contains(row)) answered.current.add(askedRow.current);
    window.clearTimeout(askTimer.current);
    askTimer.current = window.setTimeout(() => { askTimer.current = window.setTimeout(() => { asking.current = false; }, 0); }, 0);
  }, [sheet]);
  React.useEffect(() => () => window.clearTimeout(askTimer.current), []);
  const asked = asking.current;
  const natural: Place[] = rows.map((row) => ({ key: keyOf(row), stay: Boolean(row.props.stay) }));
  let items: Place[] = natural;
  let batch = "";
  // Arrivals the reader's press asked for, drawn where they belong at once; and the others of that change, which wait for the pointer to leave.
  let granted = false;
  let deferred: string[] = [];
  // A row the reader pressed in the sheet left: its seat closes, and the change is the reader's (what else arrives with it waits).
  let answeredLeft = false;
  if (held && live.size > 0) {
    const kept: Place[] = [];
    const seated = new Set<string>();
    // A row that left keeps its seat; a row that comes back finds it (one place a key, never a row beside its own empty seat).
    const returning = new Set<string>();
    for (const place of committed.current) {
      if (place.seat !== undefined) {
        if (seated.has(place.key)) continue;
        seated.add(place.key);
        if (live.has(place.key) && !waiting.current.has(place.key)) returning.add(place.key);
        kept.push(place);
      } else if (live.has(place.key)) kept.push({ key: place.key, stay: Boolean(live.get(place.key)!.props.stay) });
      else if (answered.current.has(place.key)) answeredLeft = true;
      else {
        // The row that leaves is measured now, in render, while the DOM is still the one it is drawn in (it may have wrapped or grown since the
        // last commit); the height from the last commit is only the fallback.
        if (seated.has(place.key)) continue;
        seated.add(place.key);
        kept.push({ key: place.key, stay: place.stay, seat: rowHeight([panel.current, sheet.current], place.key) ?? heights.current.get(place.key) ?? 0 });
        departing += `${place.key}\u0000`;
      }
    }
    const drawnKeys = new Set(kept.filter((place) => place.seat === undefined).map((place) => place.key));
    const incoming = natural.filter((place) => !drawnKeys.has(place.key) && !waiting.current.has(place.key));
    const requested = asked ? incoming : besidePressed(natural, incoming, askedRow.current);
    // A returning row the press did not ask for takes its own seat back, where it was.
    const back = (place: Place) => (place.seat !== undefined && returning.has(place.key) && !requested.some((r) => r.key === place.key) ? { key: place.key, stay: Boolean(live.get(place.key)!.props.stay) } : place);
    if (requested.length > 0 || answeredLeft) {
      granted = true;
      const asks = new Set(requested.map((place) => place.key));
      // The reader asked for these: where they belong, whatever that moves (their old seats close). The rest of this change waits.
      items = placeNatural(kept.filter((place) => !(place.seat !== undefined && asks.has(place.key))).map(back), requested, natural);
      deferred = incoming.filter((place) => !asks.has(place.key) && !returning.has(place.key)).map((place) => place.key);
    } else {
      const seatedBack = kept.map(back);
      const arrivals = incoming.filter((place) => !returning.has(place.key));
      batch = arrivals.map((place) => place.key).join("\u0000");
      const step = STEPS[trial?.keys === batch ? trial.step : 0]!;
      // The tops before the first try, read in render while the DOM is still the last commit's: for an arrival, and for a departure alone.
      const change = batch || (departing ? `-${departing}` : "");
      if (change && before.current?.keys !== change && typeof document !== "undefined") before.current = { keys: change, tops: tops([panel.current, sheet.current]) };
      items = seatedBack;
      if (arrivals.length > 0 && step !== "wait") {
        if (step === "end") items = [...seatedBack, ...arrivals];
        else if (step === "start") items = [...arrivals, ...seatedBack];
        else items = placeNatural(seatedBack, arrivals, natural);
      }
    }
  }
  React.useLayoutEffect(() => {
    // A pressed row that has left was answered; with the sheet gone, its presses are over.
    if (!sheetShown) answered.current.clear();
    else for (const key of answered.current) if (!live.has(key)) answered.current.delete(key);
    // Every drawn row's height, for the seat it keeps if it leaves under the pointer.
    for (const box of [panel.current, sheet.current]) for (const element of box?.querySelectorAll<HTMLElement>(`[${ROW_KEY}]`) ?? []) {
      if (element.offsetHeight) heights.current.set(element.getAttribute(ROW_KEY) ?? "", element.offsetHeight);
    }
    if (!held) {
      committed.current = items;
      waiting.current.clear();
      askedRow.current = null;
      before.current = null;
      if (trial) setTrial(null);
      return;
    }
    if (granted) {
      // The reader's own press brought it: drawn where it belongs, whatever it moved; what came with it unasked waits for the pointer to leave.
      for (const key of deferred) waiting.current.add(key);
      before.current = null;
      if (trial) setTrial(null);
    } else if (batch && before.current?.keys === batch) {
      const step = trial?.keys === batch ? trial.step : 0;
      const now = tops([panel.current, sheet.current]);
      const moved = [...before.current.tops].some(([key, top]) => now.has(key) && Math.abs(now.get(key)! - top) > 0.5);
      if (moved && step < STEPS.length - 1) {
        // Tried and moved a drawn row: try the next place, before paint.
        setTrial({ keys: batch, step: step + 1 });
        return;
      }
      if (STEPS[step] === "wait") for (const key of batch.split("\u0000")) waiting.current.add(key);
      before.current = null;
    } else if (!batch && departing && before.current?.keys === `-${departing}`) {
      // A departure alone: the seat must hold every drawn row where it was. Where a row after a new seat moved, that seat takes the difference,
      // and the tray is drawn again before paint.
      const was = before.current.tops;
      before.current = null;
      const now = tops([panel.current, sheet.current]);
      const left = new Set(departing.split("\u0000").filter(Boolean));
      let corrected = false;
      const fixed = items.map((place, i) => {
        if (place.seat === undefined || !left.has(place.key)) return place;
        const next = items.slice(i + 1).find((item) => item.seat === undefined && was.has(item.key) && now.has(item.key));
        const delta = next ? now.get(next.key)! - was.get(next.key)! : 0;
        if (Math.abs(delta) <= 0.5) return place;
        corrected = true;
        return { ...place, seat: Math.max(0, place.seat - delta) };
      });
      committed.current = fixed;
      if (corrected) setFixed((n) => n + 1);
      return;
    }
    if (!sameOrder(committed.current, items)) committed.current = items;
  });
  // The pointer leaving the window, or the page hidden, releases the hold as leaving the tray does.
  React.useEffect(() => {
    if (!held) return undefined;
    const release = () => { if (heldRef.current) setHeld(false); };
    const hidden = () => { if (document.visibilityState === "hidden") release(); };
    window.addEventListener("blur", release);
    document.addEventListener("visibilitychange", hidden);
    return () => { window.removeEventListener("blur", release); document.removeEventListener("visibilitychange", hidden); };
  }, [held, setHeld]);
  return { items, setHeld, pressed };
}

/**
 * One row of a `Tray`: its mark, its words and its actions on one line where they fit, sharing the first line's baseline; the words wrap and
 * are never cut. At least 40px tall, 44 on touch.
 */
export function TrayRow({ mark, actions, stay = false, className, children, ...props }: TrayRowProps) {
  return (
    <div {...props} data-stay={stay ? "" : undefined} className={join("basalt-tray-row", className)}>
      {mark != null ? <span className="basalt-tray-mark">{mark}</span> : null}
      <span className="basalt-tray-words">{children}</span>
      {actions != null ? <span className="basalt-tray-actions">{actions}</span> : null}
    </div>
  );
}

/**
 * The tray's port (cimip-gaps-3 t7): the rows scroll here when the tray is docked at its cap and fade at each edge that hides more. Rows that only report
 * hold nothing focusable, so while the port overflows with none it is a keyboard stop named by the tray; its ring is the tray's.
 */
function TrayPort({ labelledBy, children }: { labelledBy: string; children: React.ReactNode }) {
  const stop = useScrollStop<HTMLDivElement>({ labelledBy });
  const ref = useFadeRef<HTMLDivElement>({ axis: "block", ring: 4 }, stop.ref);
  return <div {...stop.attributes} ref={ref} className="basalt-tray-scroll">{children}</div>;
}
