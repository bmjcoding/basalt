// Whether a still table's column has a width (table-columns.ts's rule), in a module of its own with no React, so data-table-shown.ts's `shownColumns` is plain
// code a Server Component can call (the tests-resume run of 29 Nov, engineering). Nothing runs when this module loads.
import type { TableColumn } from "./display";

/** Whether a column has a width when it is not the remainder: a width given, or a type that has one (never the text column). */
export const hasWidth = (column: TableColumn) => column.type !== "text" && (column.width !== undefined || (column.type !== undefined && column.type !== "name"));
