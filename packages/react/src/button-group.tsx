import * as React from "react";

import { Toolbar } from "./toolbar";
import type { ToolbarProps } from "./toolbar";
import { withClass } from "./utils";

// Joined controls (the look port, batch O2; DECISIONS 492, 497, 498, 500). A group draws its members as one object: the outer corners keep each
// member's radius for its size, the inner corners are 0, and one seam divides two members (1px of `border-divider` on the later one's start edge
// between secondary or ghost members, 1px of the primary ink between two primary ones, or two outline edges overlapped by a hairline). A member's
// focus ring is drawn inside it at −2, so it never crosses its neighbour; a primary member's is doubled. A joined member takes the press colour
// step only: nothing scales, which would open the seam. Everything is in the stylesheet; these parts give the group its role and its class.

declare const process: { env: { NODE_ENV?: string } };
let warnedName = false;

export interface ButtonGroupProps extends Omit<React.ComponentPropsWithRef<"div">, "role"> {
  /**
   * Draw the members as one strip of toggles: each a ghost `Button` or `IconButton` with `pressed`, on its own (`aria-pressed`), the strip's edge
   * the members' own hairlines, overlapped. For a strip of toggles that is a toolbar of its own, use `ToggleGroup`; this is for one inside a larger
   * `Toolbar` (`<ToolbarGroup render={<ButtonGroup toggles aria-label="Text style" />}>`).
   */
  toggles?: boolean;
}

/**
 * Buttons, IconButtons, an Input or a MenuTrigger drawn as one object: a pager's previous and next, a field and its button, a split button (a
 * Button, then an IconButton with `ChevronDownGlyph` as a `MenuTrigger`'s `render`). `role="group"`: name it with `aria-label` or
 * `aria-labelledby`. Its members share one variant. It adds no keys: in a `Toolbar`, make it a `ToolbarGroup`'s `render` and its members the
 * toolbar's own controls.
 */
export function ButtonGroup({ toggles, className, ...props }: ButtonGroupProps) {
  if (process.env.NODE_ENV !== "production" && !warnedName && !props["aria-label"] && !props["aria-labelledby"]) {
    warnedName = true;
    console.warn("Basalt ButtonGroup: name the group with `aria-label` or `aria-labelledby` (its members are one object to a screen reader too)");
  }
  return <div role="group" {...props} data-toggles={toggles ? "" : undefined} className={withClass("basalt-button-group", className) as string} />;
}

export type ToggleGroupProps = Omit<ToolbarProps, "orientation">;

/**
 * A strip of toggles that is its own toolbar: one tab stop, the arrow keys between its members, each member on or off by itself. Its members are
 * `ToolbarIconButton` or `ToolbarButton` with `variant="ghost"` and `pressed`: pressed is the latched fill and the glyph's selected form (a text
 * toggle keeps its reserved 16px seat, which shows the check where its glyph has no selected form). Name it with `aria-label`. One of many is
 * `SegmentedControl`, not this.
 */
export function ToggleGroup({ className, ...props }: ToggleGroupProps) {
  return <Toolbar {...props} orientation="horizontal" data-toggles="" className={withClass("basalt-button-group", className)} />;
}
