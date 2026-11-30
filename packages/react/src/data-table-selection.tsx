import * as React from "react";

import { Button } from "./button";
import { Separator } from "./composition";

// A data table's row selection (the look port, batch O4; DECISIONS 492, 497, 498, 500): a model for the select column's boxes, and the bar that takes the list
// band's row in place while rows are selected ("N selected", the app's actions as Secondary buttons, a vertical Separator, a ghost Clear), so the table never
// moves. `ListBand` draws the bar (`selected`, `selectionActions`, `onClearSelection`). Nothing runs when this module loads.

export interface RowSelectionOptions {
  /** The selected ids when the app holds them. */
  selected?: Iterable<string>;
  /** The ids selected at first. */
  defaultSelected?: Iterable<string>;
  /** Called with every new selection. */
  onSelectedChange?: (selected: Set<string>) => void;
  /** The header box's name. Default "Select all rows". */
  allLabel?: string;
}

/** The props a select column's box takes: spread them on a `Checkbox`. */
export interface RowCheckboxProps {
  checked: boolean;
  indeterminate?: boolean;
  onCheckedChange: (checked: boolean) => void;
  "aria-label": string;
}

export interface RowSelection {
  /** The selected ids, on this page or not. */
  selected: ReadonlySet<string>;
  /** How many are selected: give it to `ListBand`'s `selected`. */
  count: number;
  isSelected: (id: string) => boolean;
  /** Selects or clears one row; without `on`, flips it. */
  toggle: (id: string, on?: boolean) => void;
  /** Selects or clears every row in `ids`. */
  setAll: (on: boolean) => void;
  /** Clears the selection: give it to `ListBand`'s `onClearSelection`. */
  clear: () => void;
  /** The header box: checked when every row in `ids` is, mixed when some are. It is what focus returns to when Clear ends the selection. */
  allProps: RowCheckboxProps & { "data-select-all": "" };
  /** A row's box, named "Select" and the row's name ("Select J-2042"). */
  rowProps: (id: string, name: string) => RowCheckboxProps;
}

/**
 * The selection of a still table's rows. `ids` are the rows the header box acts on (the page shown). A selection on another page is kept: the count is
 * every selected row. Hold it yourself with `selected` and `onSelectedChange`, or let the hook hold it.
 */
export function useRowSelection(ids: readonly string[], { selected: own, defaultSelected, onSelectedChange, allLabel = "Select all rows" }: RowSelectionOptions = {}): RowSelection {
  const [held, setHeld] = React.useState<Set<string>>(() => new Set(defaultSelected));
  const selected = React.useMemo(() => (own === undefined ? held : new Set(own)), [own, held]);
  const latest = React.useRef(selected);
  latest.current = selected;
  const commit = React.useCallback((next: Set<string>) => {
    latest.current = next;
    if (own === undefined) setHeld(next);
    onSelectedChange?.(next);
  }, [own, onSelectedChange]);
  const toggle = React.useCallback((id: string, on?: boolean) => {
    const next = new Set(latest.current);
    if (on ?? !next.has(id)) next.add(id);
    else next.delete(id);
    commit(next);
  }, [commit]);
  const key = ids.join("\u0000");
  const setAll = React.useCallback((on: boolean) => {
    const next = new Set(latest.current);
    for (const id of ids) {
      if (on) next.add(id);
      else next.delete(id);
    }
    commit(next);
    // `ids` is read by its contents, so a new array with the same rows keeps the callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, commit]);
  const clear = React.useCallback(() => commit(new Set()), [commit]);
  const on = ids.filter((id) => selected.has(id)).length;
  const every = ids.length > 0 && on === ids.length;
  return {
    selected,
    count: selected.size,
    isSelected: (id) => selected.has(id),
    toggle,
    setAll,
    clear,
    allProps: { checked: every, indeterminate: on > 0 && !every, onCheckedChange: (checked) => setAll(checked), "aria-label": allLabel, "data-select-all": "" },
    rowProps: (id, name) => ({ checked: selected.has(id), onCheckedChange: (checked) => toggle(id, checked), "aria-label": `Select ${name}` }),
  };
}

export interface DataTableSelectionBarProps {
  /** The words for the count ("3 selected"). */
  words: string;
  /** The app's actions on the selection: Secondary `Button`s. */
  actions?: React.ReactNode;
  /** Clears the selection. */
  onClear: () => void;
  /** Clear's words. Default "Clear". */
  clearLabel?: string;
}

/** The bar a selection puts in the list band's row: the count, the app's actions, a vertical Separator and a ghost Clear. Drawn by `ListBand`. */
export function DataTableSelectionBar({ words, actions, onClear, clearLabel = "Clear" }: DataTableSelectionBarProps) {
  return (
    <>
      <p className="basalt-list-band-selected">{words}</p>
      {actions ? <div className="basalt-list-band-actions">{actions}</div> : null}
      {actions ? <Separator orientation="vertical" /> : null}
      <Button variant="ghost" onClick={onClear}>{clearLabel}</Button>
    </>
  );
}
