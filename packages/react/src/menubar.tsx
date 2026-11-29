import { Menubar as BaseMenubar } from "@base-ui/react/menubar";
import type * as React from "react";

import { Button } from "./button";
import { MenuTrigger, type MenuTriggerProps } from "./menu";
import type { PartProps } from "./types";
import { withClass } from "./utils";

export interface MenubarProps extends PartProps<"div"> {
  /** Lock page scroll and make the rest of the page inert while one of its menus is open. On by default. */
  modal?: boolean;
  /** Turns every menu in the bar off. */
  disabled?: boolean;
  /** Wrap from the last trigger back to the first with the arrows. On by default. */
  loopFocus?: boolean;
  /** Names the bar ("Editor"): a bar of menus is a landmark a reader moves through by name. */
  "aria-label"?: string;
}

/**
 * A row of menus (DECISIONS 497): a toolbar, not a panel. A 1px hairline drawn inside the strip, no fill and no rim, radius 8, `space-1` of padding;
 * on touch and under 720 its triggers are 44 and the strip grows to hold them (radius 12). Put one `Menu` per entry, each with a `MenubarTrigger` and a
 * `MenuContent`; the arrows move between triggers, and once one menu is open, hovering or arrowing to another opens that one instead.
 */
export function Menubar({ className, ...props }: MenubarProps) {
  return <BaseMenubar {...props} className={withClass("basalt-menubar", className)} />;
}

export type MenubarTriggerProps = Omit<MenuTriggerProps, "render" | "nativeButton">;

/** A menu's entry in a `Menubar`: a ghost `sm` Button (28, radius 6) whose open state is the latched fill, the menu's words its label. */
export function MenubarTrigger({ className, children, ...props }: MenubarTriggerProps): React.JSX.Element {
  return (
    <MenuTrigger {...props} className={withClass("basalt-menubar-trigger", className)} render={<Button variant="ghost" size="sm">{children}</Button>} />
  );
}
