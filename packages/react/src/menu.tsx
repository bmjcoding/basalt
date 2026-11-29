import { Menu as BaseMenu } from "@base-ui/react/menu";
import * as React from "react";

import { CheckGlyph } from "./glyphs/check";
import { ChevronRightGlyph } from "./glyphs/chevron-right";
import { Icon } from "./icon";
import { Kbd } from "./kbd";
import { GlidePlate } from "./plate";
import { MenuPort } from "./fade-port";
import { useApplePlatform } from "./keyboard";
import { ariaShortcut, shortcutKeys, spokenShortcut } from "./shortcut";
import type { Align, ChangeDetails, ChoiceValue, FocusTarget, HighlightDetails, IconComponent, OpenChangeDetails, PartProps, PlacementOffset, PlacementProps, PopupActions, Side } from "./types";
import { join, withClass } from "./utils";
import { inPopupLevel, useFloatingLayer, usePopupLevel } from "./layers";
import { WaitContext, isThenable, takeClick, waitFor } from "./wait";
import { usePortalScope } from "./palette-scope";
import { EDGE_PADDING, KEEP_AXIS, PopupInputContext, usePopupInput } from "./popup-input";

export interface MenuProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: OpenChangeDetails) => void;
  /** Called after the open or close transition has finished. */
  onOpenChangeComplete?: (open: boolean) => void;
  /** Called as the highlight moves; `undefined` when nothing is highlighted. `details.label` is the row's text. */
  onItemHighlighted?: (item: HTMLElement | undefined, details: HighlightDetails & { readonly label: string | undefined }) => void;
  /** Imperative handle: `unmount()` ends a closing animation you ran yourself (call `details.preventUnmountOnClose()` first); `close()` closes. */
  actionsRef?: React.RefObject<PopupActions | null>;
  /** Which trigger the menu belongs to when it has several: the `id` of one `MenuTrigger`. Use with `open`. */
  triggerId?: string | null;
  defaultTriggerId?: string | null;
  /** Lock page scroll and make the rest of the page inert while open. On by default. */
  modal?: boolean;
  disabled?: boolean;
  /** Wrap from the last item back to the first. On by default. */
  loopFocus?: boolean;
  highlightItemOnHover?: boolean;
  orientation?: "horizontal" | "vertical";
  closeParentOnEsc?: boolean;
  children?: React.ReactNode;
}

/** How a menu's items hand their wait to the menu: the count of answers still to come, and a way to wait for one more. */
interface MenuWait {
  readonly waiting: number;
  /** Whether an answer is still to come, read at the press (a second press in the same task sees the first). */
  pending(): boolean;
  begin(result: PromiseLike<unknown>): void;
}
export const MenuWaitContext = /* @__PURE__ */ React.createContext<MenuWait | null>(null);

/**
 * A menu root's wait (DECISIONS 260), shared by `Menu` and `ContextMenu`: the wait its items hand their answers to, and whether one is still to come,
 * read when the menu would open, so a menu whose item is still waiting stays shut and the item is never chosen twice. Not exported from the package.
 */
export function useMenuWait(): [MenuWait, () => boolean] {
  const [waiting, setWaiting] = React.useState(0);
  const now = React.useRef(0);
  const wait = React.useMemo<MenuWait>(() => ({
    waiting,
    pending: () => now.current > 0,
    // A rejection ends the wait and is passed on, as a button's is.
    begin: (result) => waitFor(result, (step) => setWaiting((now.current += step))),
  }), [waiting]);
  return [wait, wait.pending];
}

/**
 * A menu of actions. Compose `Menu`, `MenuTrigger`, `MenuContent` and `MenuItem`s. An item whose `onClick` returns a promise closes the menu as
 * any item does, and the menu waits for the answer (DECISIONS 260): its trigger is busy (the ring after 300ms, on a `Button` or `IconButton`
 * trigger) and the menu does not open again until it settles, so the item is never pressed twice.
 */
export function Menu({ onOpenChange, onOpenChangeComplete, ...props }: MenuProps) {
  const [wait, pending] = useMenuWait();
  // A key that opens or closes the menu runs no transition; a pointer runs the shipped one (micro-details m4, K8).
  const mark = usePopupInput<OpenChangeDetails>(onOpenChange, onOpenChangeComplete);
  return (
    <MenuWaitContext.Provider value={wait}>
      <PopupInputContext.Provider value={mark}>
        <BaseMenu.Root
          {...props}
          onOpenChange={(open, details) => {
            // While an item's answer is still to come the menu stays shut, so the item cannot be chosen twice.
            if (open && pending()) {
              details.cancel();
              return;
            }
            mark.change(open, details as OpenChangeDetails);
          }}
          onOpenChangeComplete={mark.complete}
        />
      </PopupInputContext.Provider>
    </MenuWaitContext.Provider>
  );
}

export interface MenuTriggerProps extends PartProps<"button"> {
  nativeButton?: boolean;
  disabled?: boolean;
  /** Open when hovered, as well as when pressed. */
  openOnHover?: boolean;
  delay?: number;
  closeDelay?: number;
}

/**
 * The button that opens a `Menu`. With no `render` it is a bare button, which keeps its own look and is given the shared target floor as hit
 * area alone (24px, 44 on touch and under 720; `data-bare`), with no change to layout. Its words are a label raised over every neighbour's
 * hit box, as a stacked `Link`'s are, so a press on a trigger's own words is always that trigger's. A `render` element (a `Button`, an
 * `IconButton`) keeps its own sizes and children.
 */
export function MenuTrigger({ className, children, ...props }: MenuTriggerProps) {
  const waiting = (React.useContext(MenuWaitContext)?.waiting ?? 0) > 0;
  const bare = props.render === undefined;
  // The trigger is where focus returns when the menu closes, so the wait of an item is shown and held here: a `Button` it renders takes it as its own.
  return (
    <WaitContext.Provider value={waiting}>
      <BaseMenu.Trigger
        {...props}
        // Unavailable while an item's answer is still to come (the menu will not open), but never disabled: focus stays on the trigger.
        aria-busy={waiting ? true : props["aria-busy"]}
        aria-disabled={waiting ? true : props["aria-disabled"] || undefined}
        className={withClass("basalt-menu-trigger", className)}
        data-bare={bare ? "" : undefined}
      >
        {bare && children != null ? <span className="basalt-menu-trigger-label">{children}</span> : children}
      </BaseMenu.Trigger>
    </WaitContext.Provider>
  );
}

export interface MenuContentProps extends PartProps<"div">, PlacementProps {
  /** Below its trigger by default; a submenu opens to the inline end of its row (Base UI's own default when no side is given). */
  side?: Side;
  align?: Align;
  /** Distance from the anchor, in pixels, or a function of the placement. 6 by default. */
  sideOffset?: PlacementOffset;
  /** Where focus goes on close. By default, back to the trigger. */
  finalFocus?: FocusTarget;
}

/** The floating panel: portalled, positioned against the trigger, and dismissed on Esc or outside click. */
export function MenuContent({ side, align = "start", sideOffset = 6, anchor, alignOffset, collisionAvoidance, collisionBoundary, collisionPadding, sticky, className, children, "aria-describedby": describedBy, ...props }: MenuContentProps) {
  const portalScope = usePortalScope();
  const layer = useFloatingLayer();
  // One level above whatever opened it (floor 1, cap 3); its own submenus go one deeper.
  const level = usePopupLevel();
  // A `MenuText` outside any group describes the menu.
  const [texts, register] = useDescribedBy();
  const input = React.useContext(PopupInputContext)?.input;
  return (
    <BaseMenu.Portal {...portalScope}>
      {/* 8px from every edge of what is seen, and on its own axis: a submenu with no room on its side goes to the other side, never below (M3). */}
      <BaseMenu.Positioner side={side} align={align} sideOffset={sideOffset} anchor={anchor} alignOffset={alignOffset} collisionAvoidance={collisionAvoidance ?? KEEP_AXIS} collisionBoundary={collisionBoundary} collisionPadding={collisionPadding ?? EDGE_PADDING} sticky={sticky} style={layer} className="basalt-positioner">
        <BaseMenu.Popup {...props} aria-describedby={join(describedBy, texts) || undefined} data-level={level} data-actions="" data-input={input} className={withClass("basalt-menu", className)}>
          <MenuPort>
            <GlidePlate />
            <MenuTextHost.Provider value={register}>{inPopupLevel(level, children)}</MenuTextHost.Provider>
          </MenuPort>
        </BaseMenu.Popup>
      </BaseMenu.Positioner>
    </BaseMenu.Portal>
  );
}

export interface MenuRowProps extends PartProps<"div"> {
  nativeButton?: boolean;
  disabled?: boolean;
  /** Text for type-to-select, when the children aren't plain text. */
  label?: string;
  /** Close the menu when the row is chosen. On for items, off for checkboxes and radios. */
  closeOnClick?: boolean;
}

export interface MenuItemProps extends MenuRowProps {
  /**
   * A second line under the label: 13/18, tertiary at rest, one line, cut with an ellipsis. Use it only when the label alone can't tell
   * the choices apart (a visibility, a role, a plan); never to explain an obvious action. It is part of the row's name, after the label.
   * A menu with a described row is as wide as its content, up to `size-popover-max`.
   */
  description?: string;
  icon?: IconComponent;
  /**
   * A real keyboard shortcut shown at the end of the row, e.g. "⌘D": one per row, and only if the app
   * binds it. The row carries it for assistive technology; the chips are decoration.
   */
  shortcut?: string;
  /** A destructive action: shown in the danger colour. */
  danger?: boolean;
  /**
   * When `onClick` returns a promise, the menu waits for it (DECISIONS 260): the menu closes as ever, its trigger is busy, and the menu does not
   * open again until the answer, so the item is never chosen twice. A press on an item of a menu that is waiting is ignored. On by default;
   * `false` calls the handler on every choice.
   */
  waitForAnswer?: boolean;
}

export function MenuItem({ icon, shortcut, danger, description, className, children, label, waitForAnswer = true, onClick: ownClick, render: given, "aria-describedby": describedBy, ...props }: MenuItemProps) {
  // A `render` element's own click is taken into the item's, so the menu's wait guards it too (Base UI would call it before the guard).
  const [render, onClick] = takeClick(given, ownClick);
  const spoken = React.useId();
  const apple = useApplePlatform();
  const keys = shortcut ? shortcutKeys(shortcut, apple, true) : [];
  const wait = React.useContext(MenuWaitContext);
  return (
    <BaseMenu.Item
      {...props}
      render={render}
      onClick={(event) => {
        if (waitForAnswer && wait?.pending()) {
          (event as { preventBaseUIHandler?: () => void }).preventBaseUIHandler?.();
          event.preventDefault();
          return;
        }
        const result = onClick?.(event);
        if (waitForAnswer && wait && isThenable(result)) wait.begin(result);
      }}
      label={label ?? (typeof children === "string" ? children : undefined)}
      aria-keyshortcuts={keys.length ? ariaShortcut(keys) : undefined}
      aria-describedby={keys.length ? join(describedBy, spoken) : describedBy}
      data-danger={danger ? "" : undefined}
      data-described={description ? "" : undefined}
      data-lead={icon ? "" : undefined}
      className={withClass("basalt-menu-item", className)}
    >
      {icon ? <Icon icon={icon} size={16} /> : null}
      <span className="basalt-menu-item-label">{children}</span>
      {description ? <span className="basalt-menu-item-description">{description}</span> : null}
      {shortcut ? (
        <>
          <Kbd shortcut plain aria-hidden="true" className="basalt-menu-item-shortcut">{shortcut}</Kbd>
          <span id={spoken} hidden>{spokenShortcut(keys, apple)}</span>
        </>
      ) : null}
    </BaseMenu.Item>
  );
}

export interface MenuSeparatorProps extends PartProps<"div"> {
  orientation?: "horizontal" | "vertical";
}

export function MenuSeparator({ className, ...props }: MenuSeparatorProps) {
  return <BaseMenu.Separator {...props} className={withClass("basalt-menu-separator", className)} />;
}

/** Where a `MenuText` registers its id: the group it sits in, or the menu itself. Shared with `ContextMenuContent`; not exported from the package. */
export const MenuTextHost = /* @__PURE__ */ React.createContext<((id: string) => () => void) | null>(null);

/** The ids of the `MenuText` lines inside a group or a menu, for its `aria-describedby`, and the way they register. */
export function useDescribedBy(): [string | undefined, (id: string) => () => void] {
  const [ids, setIds] = React.useState<readonly string[]>([]);
  const register = React.useCallback((id: string) => {
    setIds((now) => (now.includes(id) ? now : [...now, id]));
    return () => setIds((now) => now.filter((other) => other !== id));
  }, []);
  return [ids.length ? ids.join(" ") : undefined, register];
}

export function MenuGroup({ "aria-describedby": describedBy, ...props }: PartProps<"div">) {
  const [texts, register] = useDescribedBy();
  return (
    <MenuTextHost.Provider value={register}>
      <BaseMenu.Group {...props} aria-describedby={join(describedBy, texts) || undefined} />
    </MenuTextHost.Provider>
  );
}

export type MenuTextProps = React.ComponentProps<"div">;

/**
 * A line of words in a menu that is not a row: 13/18 at 400 in tertiary, the group label's edge (`space-2` at each side, past the column when the menu has one), `space-1` below, wrapping
 * inside the menu's 320. It is never lit, has no plate, no tab stop and no disabled state, and the arrows and type-ahead skip it: it is not an item.
 * Put it under a `MenuGroupLabel`: in a `MenuGroup` it describes the group (`aria-describedby`, wired by the group); with no group it describes the menu.
 */
export function MenuText({ id: given, className, ...props }: MenuTextProps): React.JSX.Element {
  const own = React.useId();
  const id = given ?? own;
  const register = React.useContext(MenuTextHost);
  React.useLayoutEffect(() => register?.(id), [register, id]);
  return <div {...props} id={id} className={join("basalt-menu-text", className)} />;
}

export function MenuGroupLabel({ className, ...props }: PartProps<"div">) {
  return <BaseMenu.GroupLabel {...props} className={withClass("basalt-menu-group-label", className)} />;
}

export interface MenuCheckboxItemProps extends MenuRowProps {
  /**
   * A second line under the label: 13/18, tertiary at rest, one line, cut with an ellipsis. Use it only when the label alone can't tell
   * the choices apart (a visibility, a role, a plan); never to explain an obvious action. It is part of the row's name, after the label.
   * A menu with a described row is as wide as its content, up to `size-popover-max`.
   */
  description?: string;
  checked?: boolean;
  defaultChecked?: boolean;
  onCheckedChange?: (checked: boolean, details: ChangeDetails) => void;
}

export function MenuCheckboxItem({ className, children, description, ...props }: MenuCheckboxItemProps) {
  return (
    <BaseMenu.CheckboxItem {...props} data-described={description ? "" : undefined} data-lead="" className={withClass("basalt-menu-item", className)}>
      <span className="basalt-menu-check"><BaseMenu.CheckboxItemIndicator><Icon icon={CheckGlyph} /></BaseMenu.CheckboxItemIndicator></span>
      <span className="basalt-menu-item-label">{children}</span>
      {description ? <span className="basalt-menu-item-description">{description}</span> : null}
    </BaseMenu.CheckboxItem>
  );
}

export interface MenuRadioGroupProps<Value extends ChoiceValue = string> extends PartProps<"div", "defaultValue"> {
  value?: Value;
  defaultValue?: Value;
  onValueChange?: (value: Value, details: ChangeDetails) => void;
  disabled?: boolean;
}

export function MenuRadioGroup<Value extends ChoiceValue = string>(props: MenuRadioGroupProps<Value>) {
  return <BaseMenu.RadioGroup {...props} />;
}

export interface MenuRadioItemProps extends MenuRowProps {
  /**
   * A second line under the label: 13/18, tertiary at rest, one line, cut with an ellipsis. Use it only when the label alone can't tell
   * the choices apart (a visibility, a role, a plan); never to explain an obvious action. It is part of the row's name, after the label.
   * A menu with a described row is as wide as its content, up to `size-popover-max`.
   */
  description?: string;
  value: ChoiceValue;
}

export function MenuRadioItem({ className, children, description, ...props }: MenuRadioItemProps) {
  return (
    <BaseMenu.RadioItem {...props} data-described={description ? "" : undefined} data-lead="" className={withClass("basalt-menu-item", className)}>
      <span className="basalt-menu-check"><BaseMenu.RadioItemIndicator><span className="basalt-menu-radio-dot" /></BaseMenu.RadioItemIndicator></span>
      <span className="basalt-menu-item-label">{children}</span>
      {description ? <span className="basalt-menu-item-description">{description}</span> : null}
    </BaseMenu.RadioItem>
  );
}

export interface MenuSubmenuProps extends Omit<MenuProps, "modal"> {}

export function MenuSubmenu({ onOpenChange, onOpenChangeComplete, ...props }: MenuSubmenuProps) {
  // Entered by ArrowRight it opens at once; by hover it eases in; closing with its parent it goes as the parent does (micro-details m4, K8).
  const mark = usePopupInput<OpenChangeDetails>(onOpenChange, onOpenChangeComplete);
  return (
    <PopupInputContext.Provider value={mark}>
      <BaseMenu.SubmenuRoot {...props} onOpenChange={(open, details) => mark.change(open, details as OpenChangeDetails)} onOpenChangeComplete={mark.complete} />
    </PopupInputContext.Provider>
  );
}

export interface MenuSubmenuTriggerProps extends MenuRowProps {
  openOnHover?: boolean;
  delay?: number;
  closeDelay?: number;
}

export function MenuSubmenuTrigger({ className, children, ...props }: MenuSubmenuTriggerProps) {
  return (
    <BaseMenu.SubmenuTrigger {...props} className={withClass("basalt-menu-item basalt-menu-submenu-trigger", className)}>
      <span className="basalt-menu-item-label">{children}</span>
      <Icon icon={ChevronRightGlyph} />
    </BaseMenu.SubmenuTrigger>
  );
}
