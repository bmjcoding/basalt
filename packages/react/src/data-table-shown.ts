// The still table's shown columns (the look port, batch O4; DECISIONS 492, 497, 498, 500), in a module of their own (the tests-resume run of 29 Nov,
// engineering): the Columns menu draws, so data-table-columns.tsx is a client module, and `shownColumns` is plain code a Server Component can call to draw a
// table with the reader's hidden columns (README). Nothing runs when this module loads.
import type { TableColumn } from "./display";
import { hasWidth } from "./column-width";

declare const process: { env: { NODE_ENV?: string } };
let warnedRemainder = false;

/** One column of a data table: a still table's column with an id, and, for a column the reader may hide, its name in the Columns menu. */
export interface DataTableColumn extends TableColumn {
  /** The column's id, as the app's hidden list names it. */
  id: string;
  /** The column's name in the Columns menu. */
  label?: string;
  /**
   * The reader may hide it from the Columns menu. A column with a width, or the text column: the remainder takes a hidden column's width, and a hidden
   * text column gives the rest to the name and takes it back when restored. An untyped remainder (no width) is never hidden. Never set it on the pinned
   * name, the select column or the action seat.
   */
  hideable?: boolean;
}

/**
 * Whether a column can be hidden: it says so, has a name for the menu, and has a width (given, or its type's: a number, a status, a date, a time) or is
 * the text column, whose rest goes to the name. The name, the select column and the action column never hide, and an untyped remainder cannot.
 */
export const canHide = (column: DataTableColumn) =>
  Boolean(column.hideable && column.label && column.type !== "name" && column.type !== "select" && column.type !== "action" && (column.type === "text" || hasWidth(column)));

export interface ShownColumns<T extends DataTableColumn> {
  /**
   * Every column, in order, a hidden one marked `hidden` (it draws no `col`): give them to `Table`'s `columns`, which keeps the declared minimum and cap and
   * gives a hidden column's width to the remainder. Draw headers and cells by `shows`, never by mapping this list.
   */
  columns: T[];
  /** Whether the column with this id is drawn: draw its header and cells only then. */
  shows: (id: string) => boolean;
}

/**
 * The columns a still table draws when the reader has hidden some. A hidden column is left out, so its width goes to the remainder column (the one
 * without a width) and every other column keeps its own. A column that cannot be hidden is drawn whatever `hidden` says. Keep `Table`'s `minWidth` as it
 * is: the remainder column takes the room.
 */
export function shownColumns<T extends DataTableColumn>(columns: readonly T[], hidden: readonly string[]): ShownColumns<T> {
  if (process.env.NODE_ENV !== "production" && !warnedRemainder && columns.some((column) => column.hideable && column.type === undefined && column.width === undefined)) {
    warnedRemainder = true;
    console.warn("Basalt shownColumns: the remainder column (the one without a width) takes a hidden column's width, so it cannot be hidden itself");
  }
  const gone = new Set(hidden);
  // A hidden column stays in the list marked `hidden`: it draws no col, and the table still knows it declares it, so the minimum, the cap and the remainder
  // hold (its width goes to the remainder).
  const kept = columns.map((column) => (canHide(column) && gone.has(column.id) ? { ...column, hidden: true } : column));
  const ids = new Set(kept.filter((column) => !column.hidden).map((column) => column.id));
  return { columns: kept, shows: (id) => ids.has(id) };
}
