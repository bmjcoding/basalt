import * as React from "react";

import { IconButton } from "./button";
import type { DataTableColumn } from "./data-table-columns";
import { MoreGlyph } from "./glyphs/more";
import { Menu, MenuContent, MenuTrigger } from "./menu";

// A data table's row actions (the look port, batch O4; DECISIONS 492, 497, 498, 500): a seat of `size-control-5xl` (56) at the row's end holding a ghost `sm`
// IconButton with `MoreGlyph`, which opens a Menu of the row's actions. Danger items keep their red words. Nothing runs when this module loads.

/** The action seat's column: 56 wide (`size-control-5xl`), never hidden. Put it last in the table's columns. */
export function rowActionsColumn(id = "actions"): DataTableColumn {
  return { id, width: "var(--basalt-size-control-5xl)" };
}

export interface DataTableRowActionsProps {
  /** The button's name, naming the row ("Actions for J-2042"). */
  label: string;
  /** The menu's rows: `MenuItem`s, a `MenuSeparator`, a `danger` item. */
  children: React.ReactNode;
  /** The menu is open at first. */
  defaultOpen?: boolean;
}

/** The row's More button and its menu. Put it in the row's last cell (a `TableCell`); the column's header is `<VisuallyHidden>Actions</VisuallyHidden>`. */
export function DataTableRowActions({ label, children, defaultOpen }: DataTableRowActionsProps) {
  return (
    <Menu modal={false} defaultOpen={defaultOpen}>
      <MenuTrigger render={<IconButton size="sm" icon={MoreGlyph} label={label} className="basalt-row-actions" />} />
      <MenuContent align="end">{children}</MenuContent>
    </Menu>
  );
}
