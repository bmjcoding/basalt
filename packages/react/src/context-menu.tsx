import { ContextMenu as BaseContextMenu } from "@base-ui/react/context-menu";
import { Menu as BaseMenu } from "@base-ui/react/menu";
import * as React from "react";

import { MenuPort } from "./fade-port";
import { inPopupLevel, useFloatingLayer, usePopupLevel } from "./layers";
import { MenuTextHost, MenuWaitContext, useDescribedBy, useMenuWait } from "./menu";
import { usePortalScope } from "./palette-scope";
import { GlidePlate } from "./plate";
import { EDGE_PADDING, KEEP_AXIS, PopupInputContext, usePopupInput } from "./popup-input";
import type { Align, HighlightDetails, OpenChangeDetails, PartProps, PlacementOffset, PlacementProps, PopupActions, Side } from "./types";
import { join, withClass } from "./utils";

export interface ContextMenuProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: OpenChangeDetails) => void;
  /** Called after the open or close transition has finished. */
  onOpenChangeComplete?: (open: boolean) => void;
  /** Called as the highlight moves; `undefined` when nothing is highlighted. `details.label` is the row's text. */
  onItemHighlighted?: (item: HTMLElement | undefined, details: HighlightDetails & { readonly label: string | undefined }) => void;
  /** Imperative handle: `unmount()` ends a closing animation you ran yourself (call `details.preventUnmountOnClose()` first); `close()` closes. */
  actionsRef?: React.RefObject<PopupActions | null>;
  disabled?: boolean;
  /** Wrap from the last item back to the first. On by default. */
  loopFocus?: boolean;
  highlightItemOnHover?: boolean;
  children?: React.ReactNode;
}

/**
 * A menu of actions opened where the reader asks for it (DECISIONS 497): a right click, a long press on touch, or the context menu key or Shift+F10 on
 * a focused element inside the area. Compose `ContextMenu`, `ContextMenuTrigger` (the area) and `ContextMenuContent`, and fill it with `Menu`'s own
 * parts: `MenuItem`, `MenuCheckboxItem`, `MenuRadioGroup`, `MenuGroup`, `MenuGroupLabel`, `MenuText`, `MenuSeparator` and `MenuSubmenu`. Its rows are
 * the one popup row, as Menu's are. Everything it offers must also be reachable another way: a long press is not every reader's gesture.
 */
export function ContextMenu({ onOpenChange, onOpenChangeComplete, ...props }: ContextMenuProps) {
  // Menu's own wait (DECISIONS 260): an item whose `onClick` returns a promise keeps the menu shut until it settles, so reopening never runs it twice;
  // `waitForAnswer={false}` on an item still opts out.
  const [wait, pending] = useMenuWait();
  // A key that opens or closes the menu runs no transition; a pointer runs the shipped one (micro-details m4, K8), as Menu's does.
  const mark = usePopupInput<OpenChangeDetails>(onOpenChange, onOpenChangeComplete);
  return (
    <MenuWaitContext.Provider value={wait}>
      <PopupInputContext.Provider value={mark}>
        <BaseContextMenu.Root
          {...props}
          onOpenChange={(open, details) => {
            if (open && pending()) {
              details.cancel();
              return;
            }
            mark.change(open, details as unknown as OpenChangeDetails);
          }}
          onOpenChangeComplete={mark.complete}
        />
      </PopupInputContext.Provider>
    </MenuWaitContext.Provider>
  );
}

export type ContextMenuTriggerProps = PartProps<"div">;

/** Shift+F10 or the context-menu key, on a focused element in the area. */
const isMenuKey = (event: React.KeyboardEvent) => event.key === "ContextMenu" || (event.key === "F10" && event.shiftKey && !event.ctrlKey && !event.metaKey && !event.altKey);

/**
 * The area a right click or a long press opens the menu over. It draws nothing of its own: its children are the area. Shift+F10 and the context-menu key
 * on a focused element inside it open the menu at that element's bottom start corner on every platform, as one key input (no motion, micro-details m4,
 * K8); the browser's own opening for the same key is held off, so the menu opens once.
 */
export function ContextMenuTrigger({ className, onKeyDown, ...props }: ContextMenuTriggerProps) {
  return (
    <BaseContextMenu.Trigger
      {...props}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.defaultPrevented || !isMenuKey(event)) return;
        // The key's own contextmenu event (where the platform sends one) is held off, and the menu is asked for once, from the focused element. The key
        // was the last input, so the opening is judged a key's (popup-input.ts reads a contextmenu event by the last input).
        event.preventDefault();
        const target = event.target as HTMLElement;
        const box = target.getBoundingClientRect();
        const rtl = getComputedStyle(target).direction === "rtl";
        target.dispatchEvent(new MouseEvent("contextmenu", { bubbles: true, cancelable: true, clientX: rtl ? box.right : box.left, clientY: box.bottom }));
      }}
      className={withClass("basalt-context-menu-trigger", className)}
    />
  );
}

export interface ContextMenuContentProps extends PartProps<"div">, PlacementProps {
  side?: Side;
  align?: Align;
  /** Distance from the point the menu opened at, in pixels, or a function of the placement. 0 by default. */
  sideOffset?: PlacementOffset;
}

/** The floating panel, at the point the reader asked from: portalled, its opener's level plus one, and dismissed on Esc or an outside click. */
export function ContextMenuContent({ side, align = "start", sideOffset = 0, anchor, alignOffset = 0, collisionAvoidance, collisionBoundary, collisionPadding, sticky, className, children, "aria-describedby": describedBy, ...props }: ContextMenuContentProps) {
  const portalScope = usePortalScope();
  const layer = useFloatingLayer();
  // One level above the area it opened over (floor 1, cap 3); its own submenus go one deeper.
  const level = usePopupLevel();
  const [texts, register] = useDescribedBy();
  const input = React.useContext(PopupInputContext)?.input;
  return (
    <BaseContextMenu.Portal {...portalScope}>
      <BaseContextMenu.Positioner side={side} align={align} sideOffset={sideOffset} anchor={anchor} alignOffset={alignOffset} collisionAvoidance={collisionAvoidance ?? KEEP_AXIS} collisionBoundary={collisionBoundary} collisionPadding={collisionPadding ?? EDGE_PADDING} sticky={sticky} style={layer} className="basalt-positioner">
        <BaseMenu.Popup {...props} aria-describedby={join(describedBy, texts) || undefined} data-level={level} data-actions="" data-input={input} className={withClass("basalt-menu basalt-context-menu", className)}>
          <MenuPort>
            <GlidePlate />
            <MenuTextHost.Provider value={register}>{inPopupLevel(level, children)}</MenuTextHost.Provider>
          </MenuPort>
        </BaseMenu.Popup>
      </BaseContextMenu.Positioner>
    </BaseContextMenu.Portal>
  );
}
