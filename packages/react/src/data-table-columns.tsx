import { SlidersHorizontalIcon } from "@phosphor-icons/react/dist/csr/SlidersHorizontal";
import * as React from "react";

import { Button } from "./button";
import type { TableColumn } from "./display";
import { canHide } from "./data-table-shown";
import type { DataTableColumn } from "./data-table-shown";
import { Menu, MenuCheckboxItem, MenuContent, MenuGroup, MenuGroupLabel, MenuSeparator, MenuText, MenuTrigger } from "./menu";

// The Columns menu, in the still table's form (the look port, batch O4; DECISIONS 492, 497, 498, 500, and the owner's answer to question 2): a column is
// hidden only by the reader's choice, never by width; its width goes to the one remainder column, and every other column keeps its width and alignment. The
// pinned name, the select column and the action seat cannot be hidden. Sort, filter, paging and loading still move nothing. The app keeps the choice.
// Nothing runs when this module loads. The column type and `shownColumns`, which a Server Component may call (README), are data-table-shown.ts's; they are
// still exported here.
export { shownColumns } from "./data-table-shown";
export type { DataTableColumn, ShownColumns } from "./data-table-shown";



export interface DataTableColumnsProps {
  /** Every column of the table; the menu lists those the reader may hide (`hideable`, with a width and a `label`). */
  columns: readonly DataTableColumn[];
  /** The ids of the columns the reader has hidden. */
  hidden: readonly string[];
  /** Called with the new hidden list when the reader shows or hides a column. Keep it as the app keeps any choice. */
  onHiddenChange: (hidden: string[]) => void;
  /** The trigger's words. Default "Columns". */
  label?: string;
  /** The group's heading in the menu. Default "Show columns". */
  groupLabel?: string;
  /** A line under the choices that says what always shows ("Job, the select column and row actions always show."). */
  note?: React.ReactNode;
  /** The menu is open at first. */
  defaultOpen?: boolean;
}

/**
 * The Columns menu: an outline Button with the sliders glyph, opening a checkbox row for each column the reader may hide (checked while it shows). It
 * goes in the toolbar above the list. Hiding a column moves the headers after it, by the reader's own choice; the width goes to the remainder column.
 */
export function DataTableColumns({ columns, hidden, onHiddenChange, label = "Columns", groupLabel = "Show columns", note, defaultOpen }: DataTableColumnsProps) {
  const gone = new Set(hidden);
  const choices = columns.filter(canHide);
  return (
    <Menu modal={false} defaultOpen={defaultOpen}>
      <MenuTrigger render={<Button variant="outline" icon={SlidersHorizontalIcon}>{label}</Button>} />
      <MenuContent align="end">
        <MenuGroup>
          <MenuGroupLabel>{groupLabel}</MenuGroupLabel>
          {choices.map((column) => (
            <MenuCheckboxItem
              key={column.id}
              checked={!gone.has(column.id)}
              onCheckedChange={(shown) => onHiddenChange(shown ? hidden.filter((id) => id !== column.id) : [...hidden.filter((id) => id !== column.id), column.id])}
            >
              {column.label}
            </MenuCheckboxItem>
          ))}
        </MenuGroup>
        {note ? <MenuSeparator /> : null}
        {note ? <MenuText>{note}</MenuText> : null}
      </MenuContent>
    </Menu>
  );
}
