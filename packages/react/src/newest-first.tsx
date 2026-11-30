import * as React from "react";

import { REFLOW_BOUND } from "./constants";
import { focusRow } from "./focus-row";
import { ArrowUpGlyph } from "./glyphs/arrow-up";
import { Icon } from "./icon";
import { useLoops } from "./loops";
import { useReducedMotion } from "./motion";

declare const process: { env: { NODE_ENV?: string } };

// ---- Newest first: one feed behaviour (cimip-gaps-3 T2, item 9; shared by `EventLog` and a root `TraceList`, the event-trace decision, section 5) ----
// A feed grows at its head. A row that arrives above the rows already drawn shows at once only while the reader is at the head and not engaged (the head's
// sentinel in view; focus, the pointer and a selection outside the feed's root; no scroll; no hold). Otherwise it waits out of the DOM, so nothing on screen
// moves, and a "3 new events" control floats at the feed's head; a press lands every waiting row, brings the head into view and focuses the first new row.
//
// One gate for the feed and one slot for each list in it: the root list's, and in a trace every nested list under it, so a nested row arriving inside an open
// parent waits with the root's and they land together; a list whose parent is closed lands at once. Rows are keyed and never remounted. An arrival is a row
// new since the last render that stands above the first event that was there: a day rule is not an event, so a row arriving under a leading day rule still
// waits (a fix: the event log's own hook counted the rule as "the first line that was there"). A list that was drawn with no event yet (an open, empty
// sub-task) holds its first rows too. Rows put below the last kept row are history: they land at once, never fade and are never counted.
//
// The gate's work is plain functions over the gate (no hook), so the trace can load it on demand (trace-feed.tsx, built on its own); `EventLog` draws it
// through the two hooks at the end, which only hold React state around them. Nothing here runs at import.

export const defaultNewLabel = (count: number) => `${count} new ${count === 1 ? "event" : "events"}`;
/** How long a burst of arrivals settles before the count is said, and how long until it may be said again. */
const SETTLE_MS = 400;
const QUIET_MS = 10_000;
/** How long the page must rest after a scroll before waiting rows arrive. */
const SCROLL_REST_MS = 150;

/** Reads a duration token off an element, in milliseconds. */
const tokenMs = (el: Element, name: string) => {
  const value = getComputedStyle(el).getPropertyValue(name).trim();
  return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000;
};

/** A list in the feed: what it holds back. `pending` is any row held (a day rule waiting alone too), `waiting` the events among them. */
interface Listed { bump: () => void; waiting: number; pending: boolean }

/** The feed's gate: what engages the reader, the lists that hold rows, and what lands in this commit. Internal to the package. */
export interface FeedGate {
  live: {
    held: boolean;
    reduced: boolean;
    announce: boolean;
    newLabel: (count: number) => string;
    /** What a press focuses in a landed row, or null for a row with nothing to focus (a day rule). */
    focusOf: (row: Element) => HTMLElement | null;
    /** The feed's first row, for focus that must not be left on a control that goes. */
    first: () => HTMLElement | null;
  };
  engaged: { pointer: boolean; focus: boolean; selecting: boolean; scrolling: boolean; headOut: boolean };
  root: React.RefObject<HTMLElement | null>;
  head: React.RefObject<HTMLElement | null>;
  lists: Map<object, Listed>;
  releasing: Set<object>;
  before: Map<Element, number> | null;
  landed: HTMLElement[];
  fades: HTMLElement[];
  pressed: boolean;
  queued: boolean;
  onHead: Set<() => void>;
  setWaiting: (count: number) => void;
  setSpoken: (update: (was: { text: string; n: number }) => { text: string; n: number }) => void;
  since: number;
  lastSaid: number;
  timer: ReturnType<typeof setTimeout> | undefined;
}

/** A list's own record across renders: the rows it drew at its last commit (null before its first), and the keys it last heard. */
export interface ListSlot { id: object; visible: Set<string> | null; hadEvent: boolean; heard: string[] | null; heardEvent: boolean }
export const makeSlot = (): ListSlot => ({ id: {}, visible: null, hadEvent: false, heard: null, heardEvent: false });

export function makeGate(root: FeedGate["root"], head: FeedGate["head"], setWaiting: FeedGate["setWaiting"], setSpoken: FeedGate["setSpoken"], live: FeedGate["live"]): FeedGate {
  return {
    live, root, head, setWaiting, setSpoken,
    engaged: { pointer: false, focus: false, selecting: false, scrolling: false, headOut: false },
    lists: new Map(), releasing: new Set(), before: null, landed: [], fades: [], pressed: false, queued: false, onHead: new Set(),
    since: 0, lastSaid: -Infinity, timer: undefined,
  };
}

/** The gate is open: nothing is held and nothing engages the reader. */
export const gateFree = (gate: FeedGate) => !gate.live.held && !Object.values(gate.engaged).some(Boolean);
/** The reader is at the head: its sentinel is in view of what scrolls the feed. The reader's rules read "the end" as this in a newest-first trace. */
export const atHead = (gate: FeedGate) => !gate.engaged.headOut;
/** Calls `fn` the next time the head comes into view, until the returned function is called. */
export const whenAtHead = (gate: FeedGate, fn: () => void) => { gate.onHead.add(fn); return () => { gate.onHead.delete(fn); }; };

/** Where every row of the feed is drawn before this commit's arrivals land, for the move: read in render, before React writes the DOM. */
function snapshot(gate: FeedGate) {
  const root = gate.root.current;
  if (!root) return;
  const map = new Map<Element, number>();
  for (const li of root.querySelectorAll("li")) map.set(li, li.getBoundingClientRect().top);
  gate.before = map;
}

/** Every list that holds a row draws again: the gate may have opened, or the reader pressed the control. A day rule held alone counts too. */
export function settle(gate: FeedGate) {
  for (const list of gate.lists.values()) if (list.pending) list.bump();
}

function total(gate: FeedGate) {
  let sum = 0;
  for (const list of gate.lists.values()) sum += list.waiting;
  gate.setWaiting(sum);
}

/** The reader engages the feed's root (the pointer or focus in it), or lets it go; letting go settles. */
export function engage(gate: FeedGate, kind: "pointer" | "focus", on: boolean) {
  gate.engaged[kind] = on;
  if (!on) settle(gate);
}

/** A press on the control: every list that holds rows lands them in one commit. */
export function releaseGate(gate: FeedGate) {
  gate.releasing = new Set([...gate.lists].filter(([, list]) => list.pending).map(([id]) => id));
  settle(gate);
}

/** What engages the reader beyond the root's own pointer and focus: a scroll anywhere, a selection that touches the feed, the head leaving view. */
export function attachGate(gate: FeedGate) {
  let rest: ReturnType<typeof setTimeout> | undefined;
  const onScroll = () => {
    gate.engaged.scrolling = true;
    clearTimeout(rest);
    rest = setTimeout(() => { gate.engaged.scrolling = false; settle(gate); }, SCROLL_REST_MS);
  };
  const onSelection = () => {
    const selection = document.getSelection();
    const el = gate.root.current;
    const now = Boolean(selection && !selection.isCollapsed && el && selection.anchorNode && el.contains(selection.anchorNode));
    if (now === gate.engaged.selecting) return;
    gate.engaged.selecting = now;
    if (!now) settle(gate);
  };
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });
  document.addEventListener("selectionchange", onSelection);
  let observer: IntersectionObserver | undefined;
  if (gate.head.current && typeof IntersectionObserver !== "undefined") {
    observer = new IntersectionObserver(([entry]) => {
      const out = !entry?.isIntersecting;
      if (out === gate.engaged.headOut) return;
      gate.engaged.headOut = out;
      if (out) return;
      settle(gate);
      for (const fn of [...gate.onHead]) fn();
    });
    observer.observe(gate.head.current);
  }
  return () => { window.removeEventListener("scroll", onScroll, { capture: true }); document.removeEventListener("selectionchange", onSelection); observer?.disconnect(); clearTimeout(rest); clearTimeout(gate.timer); };
}

/**
 * After every list of a commit has landed its rows (a microtask, before paint): a press focuses the first new row in the document's order; otherwise the
 * landed rows fade in and the rows under them move down by transform (past 48, at once; under reduced motion only the 100ms fade). A row moved inside a
 * row that moved takes only its own share, so a nested row never moves twice.
 */
function flush(gate: FeedGate) {
  gate.queued = false;
  const { landed, fades, before: from, pressed } = gate;
  gate.landed = [];
  gate.fades = [];
  gate.before = null;
  gate.pressed = false;
  const root = gate.root.current;
  if (!landed.length || !root) return;
  if (pressed) {
    gate.head.current?.scrollIntoView({ block: "nearest" });
    const ordered = landed.filter((li) => li.isConnected).sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    let target: HTMLElement | null = null;
    for (const li of ordered) { target = gate.live.focusOf(li); if (target) break; }
    // With no event among them (only a rule landed), focus never stays on the control that is going: the feed's first row takes it.
    target ??= gate.live.first();
    if (target) focusRow(target, true);
    return;
  }
  if (!from || gate.live.held) return;
  const easing = getComputedStyle(root).getPropertyValue("--basalt-ease-out").trim() || "ease-out";
  for (const li of fades) li.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs(li, gate.live.reduced ? "--basalt-duration-fast" : "--basalt-duration-base"), easing });
  if (gate.live.reduced) return;
  const moved = new Map<Element, number>();
  for (const li of root.querySelectorAll("li")) {
    const was = from.get(li);
    if (was !== undefined) moved.set(li, was - li.getBoundingClientRect().top);
  }
  const moves: [HTMLElement, number][] = [];
  for (const [li, dy] of moved) {
    const outer = li.parentElement?.closest("li");
    const own = dy - (outer && moved.has(outer) ? moved.get(outer)! : 0);
    if (Math.abs(own) >= 0.5) moves.push([li as HTMLElement, own]);
  }
  // As Reflow: past 48 rows that would move, they land at once.
  if (moves.length > REFLOW_BOUND) return;
  for (const [li, dy] of moves) li.animate([{ transform: `translateY(${dy}px)` }, { transform: "translateY(0)" }], { duration: tokenMs(li, "--basalt-duration-slow"), easing });
}

/** The count, said once a burst has settled (400ms after its last arrival), then not again for 10 seconds; the next saying is the total since. */
function heard(gate: FeedGate, fresh: number) {
  if (!gate.live.announce) return;
  gate.since += fresh;
  clearTimeout(gate.timer);
  const say = () => { gate.lastSaid = Date.now(); const text = gate.live.newLabel(gate.since); gate.setSpoken((was) => ({ text, n: was.n + 1 })); gate.since = 0; };
  gate.timer = setTimeout(function wait() {
    const left = gate.lastSaid + QUIET_MS - Date.now();
    if (left > 0) { gate.timer = setTimeout(wait, left); return; }
    say();
  }, SETTLE_MS);
}

/** What a list draws in this render, and what it holds back. */
export interface RowPlan {
  /** The keys drawn now. */
  next: Set<string>;
  /** Rows landing in this render that were held, or arrive while the gate is open. */
  landing: string[];
  /** This render lands by a press. */
  pressed: boolean;
  /** Rows put below the last kept row (history): at once, no fade, never counted. */
  history: Set<string>;
  /** Events held back. */
  waiting: number;
  /** Any row held back (a day rule alone too). */
  pending: boolean;
  /** The plan's own keys have an event among them. */
  hasEvent: boolean;
}

/**
 * Which rows a list draws now. `rules[i]` says the row at `keys[i]` is a day rule. A first render (no slot yet), or a render that keeps none of the last
 * events when there were some, is a new list: everything is drawn. A nested list drawn with no event yet holds its first rows like any arrival.
 */
export function planRows(gate: FeedGate, slot: ListSlot, keys: string[], rules: boolean[], holds: boolean, nested = false): RowPlan {
  const seen = slot.visible;
  const hasEvent = rules.some((rule) => !rule);
  const plan: RowPlan = { next: new Set(keys), landing: [], pressed: false, history: new Set(), waiting: 0, pending: false, hasEvent };
  if (!seen) return plan;
  let firstKept = keys.findIndex((key, i) => seen.has(key) && !rules[i]);
  if (firstKept < 0) {
    // Kept no event: a new list, unless it is a nested list that never had one (an open, empty sub-task, or one holding only a rule), whose new rows are
    // arrivals above the reader like any other. A root that fills for the first time (its first load) is a new list.
    if (slot.hadEvent || !nested) return plan;
    firstKept = keys.length;
  }
  plan.next = new Set(keys.filter((key, i) => seen.has(key) || i > firstKept));
  for (let i = firstKept + 1; i < keys.length; i += 1) if (!seen.has(keys[i]!)) plan.history.add(keys[i]!);
  // A rule above the first kept event that was already drawn stays drawn; only what is new above it waits.
  const arrivals = keys.slice(0, firstKept).filter((key) => !seen.has(key));
  if (!arrivals.length) return plan;
  plan.pressed = gate.releasing.has(slot.id);
  if (!holds || plan.pressed || gateFree(gate)) {
    for (const key of arrivals) plan.next.add(key);
    plan.landing = arrivals;
    if (holds && !plan.pressed) snapshot(gate);
  } else {
    const held = new Set(arrivals);
    plan.pending = true;
    plan.waiting = keys.filter((key, i) => held.has(key) && !rules[i]).length;
    // Only what is drawn counts as the list having had an event: a nested list whose first rows wait has still never drawn one, so the press that lands
    // them is an arrival (focused, moved by transform), not a new list drawn at once.
    plan.hasEvent = keys.some((key, i) => !rules[i] && plan.next.has(key));
  }
  return plan;
}

/** After the list's commit: what it drew, what it holds (for the count and for settling), and its landed rows handed to the feed for the move or the press. */
export function commitRows(gate: FeedGate, slot: ListSlot, plan: RowPlan, el: HTMLElement | null, drawn: string[], holds: boolean, fade: (row: HTMLElement) => boolean, bump: () => void) {
  slot.visible = plan.next;
  if (plan.hasEvent) slot.hadEvent = true;
  gate.releasing.delete(slot.id);
  const listed = gate.lists.get(slot.id);
  if (listed) Object.assign(listed, { bump, waiting: plan.waiting, pending: plan.pending });
  else gate.lists.set(slot.id, { bump, waiting: plan.waiting, pending: plan.pending });
  total(gate);
  if (!plan.landing.length || !el || (!holds && !plan.pressed)) return;
  const landing = new Set(plan.landing);
  const rows: HTMLElement[] = [];
  drawn.forEach((key, i) => { const node = el.children[i]; if (landing.has(key) && node) rows.push(node as HTMLElement); });
  gate.landed.push(...rows);
  gate.fades.push(...rows.filter(fade));
  if (plan.pressed) gate.pressed = true;
  if (gate.queued) return;
  gate.queued = true;
  queueMicrotask(() => flush(gate));
}

/** The count's news: rows new since the last render that stand above the first event that was there, in a list that is drawn. Rows below are not news. */
export function hearRows(gate: FeedGate, slot: ListSlot, keys: string[], rules: boolean[], holds: boolean, nested = false) {
  const known = slot.heard;
  const knewEvent = slot.heardEvent;
  slot.heard = keys;
  slot.heardEvent = rules.some((rule) => !rule);
  if (!known || !holds) return;
  const was = new Set(known);
  let firstKept = keys.findIndex((key, i) => was.has(key) && !rules[i]);
  if (firstKept < 0) {
    // A list that keeps none of the events it had is a new list, and says nothing; one that never had an event hears its first rows as news.
    if (knewEvent || !nested) return;
    firstKept = keys.length;
  }
  const fresh = keys.slice(0, firstKept).filter((key, i) => !rules[i] && !was.has(key)).length;
  if (fresh) heard(gate, fresh);
}

/** The list is gone: it holds nothing. */
export function dropList(gate: FeedGate, slot: ListSlot) {
  gate.lists.delete(slot.id);
  gate.releasing.delete(slot.id);
  total(gate);
}

// ---- the chrome: the release dock and the one polite line, drawn around the feed's list

export interface FeedChromeProps {
  gate: FeedGate;
  waiting: number;
  spoken: { text: string; n: number };
  newLabel: (count: number) => string;
}

/**
 * The release control: Button's own markup (a secondary sm with the core arrow-up), written here so a feed that never waits does not load Button. It hides
 * when nothing it would release is an event (the last waiting event withdrawn, a day rule left): if it held focus, the feed's first row takes it, so focus
 * never stays on a control that is gone; a reader elsewhere is not moved, and a press that is landing focuses its own first row instead.
 */
export function FeedDock({ gate, waiting, newLabel }: Omit<FeedChromeProps, "spoken">) {
  const dock = React.useRef<HTMLButtonElement>(null);
  const hidden = waiting === 0;
  React.useLayoutEffect(() => {
    const control = dock.current;
    if (!hidden || !control || control.ownerDocument.activeElement !== control || gate.pressed || gate.queued) return;
    const target = gate.live.first();
    if (target) focusRow(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden]);
  return (
    <div className="basalt-back-to-top-dock basalt-event-feed-dock">
      <button
        ref={dock}
        type="button"
        data-variant="secondary"
        data-size="sm"
        className="basalt-button basalt-back-to-top"
        data-shown={waiting > 0 ? "" : undefined}
        tabIndex={waiting > 0 ? undefined : -1}
        aria-hidden={waiting > 0 ? undefined : true}
        onClick={() => releaseGate(gate)}
      >
        <Icon icon={ArrowUpGlyph} size={16} />
        <span className="basalt-button-label">{newLabel(Math.max(1, waiting))}</span>
      </button>
    </div>
  );
}

/** The one polite line: the count, never the rows. */
export function FeedSpoken({ spoken }: { spoken: { text: string; n: number } }) {
  return <span className="basalt-visually-hidden" role="status" aria-live="polite">{spoken.text ? <span key={spoken.n}>{spoken.text}</span> : null}</span>;
}

/** The feed's root handlers: engagement is read on it, so moving from a row onto the control is still in the feed, and the wait does not end under a press. */
export function rootHandlers(gate: () => FeedGate | null, root: React.RefObject<HTMLElement | null>) {
  return {
    onPointerEnter: () => { const g = gate(); if (g) engage(g, "pointer", true); },
    onPointerLeave: () => { const g = gate(); if (g) engage(g, "pointer", false); },
    onFocus: () => { const g = gate(); if (g) engage(g, "focus", true); },
    onBlur: (event: React.FocusEvent) => {
      if (event.relatedTarget instanceof Node && root.current?.contains(event.relatedTarget)) return;
      const g = gate();
      if (g) engage(g, "focus", false);
    },
  };
}

// ---- the hooks EventLog draws it through

export interface FeedOptions {
  newLabel: (count: number) => string;
  announce: boolean;
  focusOf: (row: Element) => HTMLElement | null;
  first: () => HTMLElement | null;
}

export interface Feed { gate: FeedGate; waiting: number; spoken: { text: string; n: number } }

/** The feed's root: its gate, its listeners while on, and the count and the polite line as state. */
export function useFeed(on: boolean, root: React.RefObject<HTMLElement | null>, head: React.RefObject<HTMLElement | null>, options: FeedOptions): Feed | null {
  const { held } = useLoops();
  const reduced = useReducedMotion();
  const [waiting, setWaiting] = React.useState(0);
  const [spoken, setSpoken] = React.useState<{ text: string; n: number }>({ text: "", n: 0 });
  const [gate] = React.useState(() => makeGate(root, head, setWaiting, setSpoken, { held, reduced, ...options }));
  gate.live = { held, reduced, ...options };
  React.useEffect(() => (on ? attachGate(gate) : undefined), [on, gate]);
  // The hold shuts the gate (the feed's pause, WCAG 2.2.2); its release is a settle.
  React.useEffect(() => { if (on && !held) settle(gate); }, [on, held, gate]);
  return on ? { gate, waiting, spoken } : null;
}

export interface HeldRows {
  items: React.ReactElement[];
  history: Set<string>;
  still: Set<string>;
}

const keyOf = (item: React.ReactElement) => String(item.key);

/** One list in a newest-first feed: which of its rows are drawn and which wait. Each list's rows are its `li` children in order. */
export function useHeldRows(gate: FeedGate | null, children: React.ReactNode, list: React.RefObject<HTMLElement | null>, { isRule, holds = true, fade, who }: { isRule: (item: React.ReactElement) => boolean; holds?: boolean; fade: (row: HTMLElement) => boolean; who: string }): HeldRows | null {
  const [slot] = React.useState(makeSlot);
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const items = gate ? (React.Children.toArray(children).filter(React.isValidElement) as React.ReactElement[]) : [];
  if (gate && process.env.NODE_ENV !== "production" && items.some((item) => !keyOf(item).startsWith(".$"))) console.warn(`Basalt ${who}: a newest-first log's lines each need a stable \`key\`, or an arrival cannot be told from a line already drawn.`);
  const keys = items.map(keyOf);
  const rules = items.map(isRule);
  const plan = gate ? planRows(gate, slot, keys, rules, holds) : null;
  const drawn = plan ? items.filter((item) => plan.next.has(keyOf(item))) : [];
  React.useLayoutEffect(() => {
    if (gate && plan) commitRows(gate, slot, plan, list.current, drawn.map(keyOf), holds, fade, bump);
  });
  React.useEffect(() => () => { if (gate) dropList(gate, slot); }, [gate, slot]);
  const keyText = keys.join("\u0000");
  React.useEffect(() => {
    if (gate) hearRows(gate, slot, keys, rules, holds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate, keyText]);
  if (!plan) return null;
  return { items: drawn, history: plan.history, still: plan.pressed || !holds ? new Set(plan.landing) : new Set() };
}
