import * as React from "react";

import { TableGroupApi, TableGroupShare, shareGroup } from "./table-columns";
import type { GroupApi, GroupEntry } from "./table-columns";
import { join } from "./utils";

// A table group (geometry and placement, DECISIONS 511 to 514; the owner's answer 1(a), capped). Nothing runs when this module loads.

export interface TableGroupProps extends React.ComponentProps<"div"> {}

/**
 * Tables compared with each other (the owner's two totals tables). Every typed table inside is one width: when none of them has a text column, that is
 * one cap, the widest table's fixed columns plus 320 for the name, never wider than the group; when one has, every table takes the row. Tables whose
 * column types run in the same order share each column's width, so every edge lines up; tables of other types share only the columns given one `slot`.
 * From 1024 capped tables sit side by side, `--basalt-gutter` apart, while two fit the row; otherwise, and under 1024, they stack `space-4` apart. Each
 * child is one table with what heads it (a heading, a caption, the `TableContainer`).
 *
 * A server render draws each table at its own cap and widths, which for tables of one schema at their defaults is already the group's. A widened slot or
 * an unlike schema arrives at hydration: the group only learns of the tables its children render once they render, and a server render has no way back up.
 */
export function TableGroup({ className, style, children, ...props }: TableGroupProps) {
  const entries = React.useRef(new Map<string, GroupEntry>());
  const [version, setVersion] = React.useState(0);
  const api = React.useMemo<GroupApi>(() => ({
    register: (id, entry) => {
      const before = entries.current.get(id);
      if (before && JSON.stringify(before) === JSON.stringify(entry)) return;
      entries.current.set(id, entry);
      setVersion((v) => v + 1);
    },
    unregister: (id) => {
      if (entries.current.delete(id)) setVersion((v) => v + 1);
    },
  }), []);
  // The version is what changes when a table registers; the entries are read from the ref.
  const share = React.useMemo(() => shareGroup(entries.current), [version]);
  const Api = TableGroupApi();
  const Share = TableGroupShare();
  // The layout is the stylesheet's, from what each frame draws (its cap, on the server too); the group sends its tables one cap and their shared widths.
  return (
    <div {...props} style={style} className={join("basalt-table-group", className)}>
      <Api.Provider value={api}>
        <Share.Provider value={share}>{children}</Share.Provider>
      </Api.Provider>
    </div>
  );
}
