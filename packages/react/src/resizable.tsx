import * as React from "react";

import { StatusLine } from "./filter-result";
import { join } from "./utils";

// Two panes and the handle between them (the look port, batch O4; DECISIONS 492, 497, 498, 500). The handle is a 1px `border-divider` line (a named
// structural vertical line, rule 6) with a grip on it: the level's plate with an inset `border-input` edge (3:1), `radius-full`. Its hit area is 24 wide on a
// fine pointer and 44 on touch. It is a `separator` with a value: the arrows move 2 (Shift 10), Home and End go to the limits, and a press that does not drag
// steps to the default, the maximum and the minimum in turn and says the value (WCAG 2.5.7, a single pointer with no drag). Under 720 the panes stack and
// there is no handle. Nothing runs when this module loads.

/** Below this many pixels of travel a press is a press, not a drag. */
const SLOP = 3;
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export interface ResizableProps extends Omit<React.ComponentProps<"div">, "children" | "defaultValue" | "onChange"> {
  /** The handle's name, saying what it resizes ("Resize the job list"). */
  label: string;
  /** The start pane's width, in percent of the group, when the app holds it. */
  size?: number;
  /** The start pane's width at first, in percent, and where a press steps to first. Default 50. */
  defaultSize?: number;
  /** The start pane's least width, in percent. Default 20. */
  min?: number;
  /** The start pane's greatest width, in percent. Default 80. */
  max?: number;
  /** Called with each new width, in whole percent, while it changes (a drag, a key, a press). */
  onSizeChange?: (size: number) => void;
  /** Called once a change is made: at the end of a drag, on each key and on a press. Persist the width here. */
  onSizeCommit?: (size: number) => void;
  /** What the value is in words, for the handle's `aria-valuetext` and what a press says. Default "36 percent". */
  valueText?: (size: number) => string;
  /** The two panes: `ResizablePane`s, the start one first. */
  children: [React.ReactNode, React.ReactNode];
}

/**
 * Two panes side by side with a handle between them that resizes the start one. From 720 the start pane is `size` percent of the group and the end pane
 * takes the rest; under 720 the panes stack, full width, with a divider between them and no handle. It draws no panel: put it in a `Card` or a pane of
 * your own. Hold `size` yourself, or give `defaultSize` and read `onSizeCommit` to keep the reader's width.
 */
export function Resizable({ label, size: own, defaultSize = 50, min = 20, max = 80, onSizeChange, onSizeCommit, valueText = (n) => `${n} percent`, className, style, children, ...props }: ResizableProps) {
  const low = Math.min(min, max);
  const high = Math.max(min, max);
  const start = clamp(Math.round(defaultSize), low, high);
  const [held, setHeld] = React.useState(start);
  const size = clamp(Math.round(own ?? held), low, high);
  const group = React.useRef<HTMLDivElement>(null);
  const paneId = `${React.useId()}-start`;
  const [dragging, setDragging] = React.useState(false);
  const [said, setSaid] = React.useState({ text: "", id: 0 });
  const press = React.useRef<{ id: number; x: number; from: number; moved: boolean } | null>(null);
  const latest = React.useRef(size);
  latest.current = size;

  const set = (next: number, commit: boolean) => {
    const value = clamp(Math.round(next), low, high);
    if (value !== latest.current) {
      latest.current = value;
      if (own === undefined) setHeld(value);
      onSizeChange?.(value);
    }
    if (commit) onSizeCommit?.(value);
    return value;
  };
  // In a right-to-left group the start pane is on the right: a move to the left widens it.
  const sign = () => (group.current && getComputedStyle(group.current).direction === "rtl" ? -1 : 1);

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const step = event.shiftKey ? 10 : 2;
    let next: number;
    if (event.key === "ArrowLeft") next = size - step * sign();
    else if (event.key === "ArrowRight") next = size + step * sign();
    else if (event.key === "Home") next = low;
    else if (event.key === "End") next = high;
    else return;
    event.preventDefault();
    set(next, true);
  };
  const onPointerDown = (event: React.PointerEvent<HTMLDivElement>) => {
    if (event.button !== 0 || press.current) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    press.current = { id: event.pointerId, x: event.clientX, from: size, moved: false };
  };
  const onPointerMove = (event: React.PointerEvent<HTMLDivElement>) => {
    const now = press.current;
    const box = group.current;
    if (!now || now.id !== event.pointerId || !box) return;
    const dx = event.clientX - now.x;
    if (!now.moved && Math.abs(dx) < SLOP) return;
    if (!now.moved) { now.moved = true; setDragging(true); }
    const width = box.getBoundingClientRect().width || 1;
    set(now.from + (dx * sign() * 100) / width, false);
  };
  const end = (event: React.PointerEvent<HTMLDivElement>, cancelled: boolean) => {
    const now = press.current;
    if (!now || now.id !== event.pointerId) return;
    press.current = null;
    setDragging(false);
    if (now.moved) { if (!cancelled) onSizeCommit?.(latest.current); return; }
    if (cancelled) return;
    // A press with no drag: the default, then the maximum, then the minimum, and round again. Said once, politely.
    const at = latest.current;
    const value = set(at < start ? start : at < high ? high : low, true);
    setSaid((was) => ({ text: valueText(value), id: was.id + 1 }));
  };

  const [first, second] = React.Children.toArray(children);
  // The handle controls the start pane: by its own id when the app gave it one.
  const controls = (React.isValidElement<{ id?: string }>(first) && first.props.id) || paneId;
  return (
    <div {...props} ref={group} data-dragging={dragging ? "" : undefined} className={join("basalt-resizable", className)} style={{ ...style, "--_size": `${size}%` } as React.CSSProperties}>
      <PaneId.Provider value={paneId}>{first}</PaneId.Provider>
      <div
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-controls={controls}
        aria-label={label}
        aria-valuenow={size}
        aria-valuemin={low}
        aria-valuemax={high}
        aria-valuetext={valueText(size)}
        className="basalt-resizable-handle"
        onKeyDown={onKeyDown}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={(event) => end(event, false)}
        onPointerCancel={(event) => end(event, true)}
        onLostPointerCapture={(event) => end(event, true)}
      >
        <span className="basalt-resizable-grip" aria-hidden="true" />
      </div>
      {second}
      <StatusLine sendId={said.id}>{said.text}</StatusLine>
    </div>
  );
}

/** The start pane's id, which the handle's `aria-controls` names. */
const PaneId = /* @__PURE__ */ React.createContext<string | undefined>(undefined);

export type ResizablePaneProps = React.ComponentProps<"div">;

/** One pane of a `Resizable`. It is as wide as the group gives it, never narrower than its own minimum: let long content wrap or scroll inside it. */
export function ResizablePane({ className, id, ...props }: ResizablePaneProps) {
  const start = React.useContext(PaneId);
  return <div {...props} id={id ?? start} className={join("basalt-resizable-pane", className)} />;
}
