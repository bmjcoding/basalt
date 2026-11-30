import * as React from "react";

// The still table's column types (geometry and placement, DECISIONS 511 to 514): a type gives a column its default width and says which column is the
// one remainder, and a table group shares widths between its tables. Pure functions and two contexts, made lazily; nothing runs when this module loads.

/**
 * What a column holds, which sets its default width (foundations, "Table column types and the one remainder"): `select` the selection column (32 on a
 * fine pointer from 720, 44 on touch and under 720); `name` the row's identity, the row header (160, or the remainder when the table has no text column);
 * `number` 112, end-aligned; `status`, `date` and `time` 128; `text` the one column that wraps, always the remainder; `action` the row's controls (the 56
 * seat for one icon button, or the width given for a text button or several controls, end-aligned).
 */
export type TableColumnType = "select" | "name" | "number" | "status" | "date" | "time" | "text" | "action";

/** One column of a still table. A width is a number of pixels or a CSS length; the one column without a width takes the rest. */
export interface TableColumn {
  /**
   * The column's width. A typed column has a default (see `type`); give a width only where the column's longest form or its header does not fit the
   * default under WCAG 1.4.12 spacing, widened in whole `space-4` steps. A `text` column never has one: it is the remainder.
   */
  width?: number | string;
  /** What the column holds: it sets the default width and, with the others, which column is the remainder and whether the table is capped. */
  type?: TableColumnType;
  /**
   * The reader has hidden it (the Columns menu): it draws no `col` and no width, and still counts as declared, so a table whose text column is hidden
   * gives the rest to the name and keeps its full row. `shownColumns` sets it on a hidden text column; other hidden columns are left out.
   */
  hidden?: boolean;
  /**
   * In a `TableGroup` whose tables have different column types, columns with the same slot name share one width (the widest). Tables with the same
   * types in the same order share every column's width without it.
   */
  slot?: string;
}

const length = (value: number | string) => (typeof value === "number" ? `${value}px` : value);

/** The default width of a typed column, as a CSS length; `undefined` for the text column, which is always the remainder. */
function typeWidth(type: TableColumnType): string | undefined {
  switch (type) {
    case "select": return "var(--basalt-select-column)";
    case "name": return "var(--basalt-size-description-label)";
    case "number": return "var(--basalt-size-column-number)";
    case "status": case "date": case "time": return "var(--basalt-size-column-fixed)";
    case "action": return "var(--basalt-size-control-5xl)";
    case "text": return undefined;
  }
}

/** Whether a column has a width when it is not the remainder: a width given, or a type that has one (never the text column). */
export const hasWidth = (column: TableColumn) => column.type !== "text" && (column.width !== undefined || (column.type !== undefined && column.type !== "name"));

/** What a table's columns come to: each drawn column's width (`undefined` for the remainder), and what the table's frame and group read. */
export interface ResolvedColumns {
  /** The columns drawn (a hidden one is left out). */
  shown: TableColumn[];
  widths: (string | undefined)[];
  /** Any column has a type. */
  typed: boolean;
  /** No column declares the text type (a hidden one counts): the table is capped at its fixed columns plus `size-list-width` for the name. */
  capped: boolean;
  /** A typed table's minimum: its declared fixed columns plus `size-select-min` (160) for the remainder, whatever the reader has hidden. */
  min?: string;
  /** A capped table's frame at most, from its declared columns. */
  cap?: string;
  /** The last column is an action column: `seat` for the 56 seat (no inset, centred), `end` for the wider form (end-aligned). */
  action?: "seat" | "end";
}

export function resolveColumns(columns: readonly TableColumn[]): ResolvedColumns {
  const shown = columns.filter((column) => !column.hidden);
  const typed = columns.some((column) => column.type !== undefined);
  const own = (column: TableColumn) => (column.width !== undefined ? length(column.width) : column.type === undefined ? undefined : typeWidth(column.type));
  // The remainder is settled before any width: the text column while it shows, else the name, whatever width either was given. A hidden text column
  // gives the rest to the name and takes it back when restored.
  const rest = (column: TableColumn, text: boolean) => typed && (column.type === "text" || (column.type === "name" && !text));
  const textShown = shown.some((column) => column.type === "text");
  const declaresText = columns.some((column) => column.type === "text");
  const widths = shown.map((column) => (rest(column, textShown) ? undefined : own(column)));
  // The minimum and the cap go by what the table declares, so hiding a column never narrows the table: its width goes to the remainder.
  const declared = columns.map((column) => (rest(column, declaresText) ? undefined : own(column)));
  const capped = typed && !declaresText;
  const last = shown[shown.length - 1];
  const action = last?.type === "action" ? (last.width === undefined ? "seat" : "end") : undefined;
  return {
    shown, widths, typed, capped, action,
    min: typed ? `calc(${sumWidths(declared)} + var(--basalt-size-select-min))` : undefined,
    cap: capped ? capWidth(declared) : undefined,
  };
}

/** The sum of the given widths, as one CSS length. */
export const sumWidths = (widths: readonly (string | undefined)[]) => {
  const fixed = widths.filter((width): width is string => width !== undefined);
  return fixed.length ? `calc(${fixed.join(" + ")})` : "0px";
};

/** A capped table's frame at most (a border box): its fixed columns, `size-list-width` (320) for the name, and the frame's two hairlines. */
export const capWidth = (widths: readonly (string | undefined)[]) =>
  `calc(${sumWidths(widths)} + var(--basalt-size-list-width) + 2 * var(--basalt-size-hairline))`;

/** The widest of several CSS lengths: the length itself when they are all one. */
const widest = (values: readonly string[]) => {
  const distinct = [...new Set(values)];
  return distinct.length === 1 ? distinct[0] : `max(${distinct.join(", ")})`;
};

// ---- A table group ----

/** What one table in a group tells the group: its drawn columns' types, slots and own widths, and its own cap (`undefined` when it is not capped). */
export interface GroupEntry {
  types: (TableColumnType | undefined)[];
  slots: (string | undefined)[];
  widths: (string | undefined)[];
  cap: string | undefined;
}

/** What the group gives back: each table's widths, and the one cap (`undefined` when a table in the group is not capped: every table takes the row). */
export interface GroupShare {
  widths: Map<string, (string | undefined)[]>;
  cap: string | undefined;
  /** Slot names whose edges cannot line up: the columns after them differ between tables. */
  misaligned: string[];
}

/**
 * One width for every table in a group, under one cap (the widest table's, never wider than the group's box). Tables whose types run in the same order
 * share each column's width (the widest of them); tables of other types share only the columns their author gave one slot name.
 */
export function shareGroup(entries: ReadonlyMap<string, GroupEntry>): GroupShare {
  const list = [...entries];
  const widths = new Map(list.map(([id, entry]) => [id, [...entry.widths]]));
  // Tables whose types run in one order share each column's width. Untyped tables have no schema to match.
  const schemas = new Map<string, string[]>();
  for (const [id, entry] of list) {
    if (entry.types.every((type) => type === undefined)) continue;
    const key = entry.types.map((type) => type ?? "").join(" ");
    schemas.set(key, [...(schemas.get(key) ?? []), id]);
  }
  const bySchema = () => {
    for (const ids of schemas.values()) {
      const first = ids[0];
      if (ids.length < 2 || first === undefined) continue;
      const count = widths.get(first)!.length;
      for (let i = 0; i < count; i += 1) {
        const values = ids.map((id) => widths.get(id)![i]);
        if (values.some((value) => value === undefined)) continue;
        const shared = widest(values as string[]);
        for (const id of ids) widths.get(id)![i] = shared;
      }
    }
  };
  // Then a slot named across unlike tables takes the widest of its columns, read after the schema pass, and the schema pass runs again so a table's
  // siblings of one schema follow it.
  bySchema();
  const slots = new Map<string, string[]>();
  for (const [id, entry] of list) {
    entry.slots.forEach((slot, i) => {
      const width = widths.get(id)![i];
      if (slot !== undefined && width !== undefined) slots.set(slot, [...(slots.get(slot) ?? []), width]);
    });
  }
  for (const [id, entry] of list) {
    entry.slots.forEach((slot, i) => {
      const values = slot === undefined ? undefined : slots.get(slot);
      if (values && widths.get(id)![i] !== undefined) widths.get(id)![i] = widest(values);
    });
  }
  bySchema();
  // Every table is one width, so a shared slot's edges line up only when what follows it is the same in each table (its types and widths). Where it is
  // not, the slot shares its width and not its edges, and development says so.
  const trailing = new Map<string, Set<string>>();
  for (const [id, entry] of list) {
    entry.slots.forEach((slot, i) => {
      if (slot === undefined) return;
      const after = JSON.stringify([entry.types.slice(i + 1), widths.get(id)!.slice(i + 1)]);
      trailing.set(slot, (trailing.get(slot) ?? new Set()).add(after));
    });
  }
  const misaligned = [...trailing].filter(([, after]) => after.size > 1).map(([slot]) => slot);
  // One cap, the widest table's, from the shared widths (a shared slot only ever grows a table's fixed columns).
  const caps = list.map(([id, entry]) => (entry.cap === undefined ? undefined : capWidth(widths.get(id)!)));
  const cap = caps.length && caps.every((value) => value !== undefined) ? widest(caps as string[]) : undefined;
  return { widths, cap, misaligned };
}

/** The group's two halves: a stable register (so a table's effect never re-runs for the group's own updates), and what it shares, which changes. */
export interface GroupApi {
  register: (id: string, entry: GroupEntry) => void;
  unregister: (id: string) => void;
}

let groupApi: React.Context<GroupApi | null> | undefined;
let groupShare: React.Context<GroupShare | null> | undefined;
let frameCap: React.Context<((sent: { cap: string | undefined } | null) => void) | null> | undefined;

/** The group's register, for a table inside a `TableGroup`. */
export const TableGroupApi = () => (groupApi ??= React.createContext<GroupApi | null>(null));
/** What the group shares with its tables. */
export const TableGroupShare = () => (groupShare ??= React.createContext<GroupShare | null>(null));
/** The frame's setter: a capped table tells its `TableContainer` how wide the frame may be. */
export const TableFrameCap = () => (frameCap ??= React.createContext<((sent: { cap: string | undefined } | null) => void) | null>(null));
