import * as React from "react";

import { REFLOW_BOUND } from "./constants";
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
// One gate for the feed, held by its root (`useFeed`), and one hook for each list in it (`useHeldRows`): the root list's, and in a trace every nested list
// under it, so a nested row arriving inside an open parent waits with the root's and they land together; a list whose parent is closed lands at once. Rows
// are keyed and never remounted. An arrival is a row new since the last render that stands above the first event that was there: a day rule is not an
// event, so a row arriving under a leading day rule still waits (a fix: the event log's own hook counted the rule as "the first line that was there").
// Rows put below the last kept row are history: they land at once, never fade and are never counted. Nothing here runs at import.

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

interface Listed { bump: () => void; waiting: number }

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
  root: React.RefObject<HTMLDivElement | null>;
  head: React.RefObject<HTMLSpanElement | null>;
  lists: Map<object, Listed>;
  releasing: Set<object>;
  before: Map<Element, number> | null;
  landed: HTMLElement[];
  fades: HTMLElement[];
  pressed: boolean;
  queued: boolean;
  onHead: Set<() => void>;
  setWaiting: (count: number) => void;
  setSpoken: React.Dispatch<React.SetStateAction<{ text: string; n: number }>>;
  since: number;
  lastSaid: number;
  timer: ReturnType<typeof setTimeout> | undefined;
}

/** The gate is open: nothing is held and nothing engages the reader. */
export const gateFree = (gate: FeedGate) => !gate.live.held && !Object.values(gate.engaged).some(Boolean);
/** The reader is at the head: its sentinel is in view of what scrolls the feed. The reader's rules read "the end" as this in a newest-first trace. */
export const atHead = (gate: FeedGate) => !gate.engaged.headOut;
/** Calls `fn` the next time the head comes into view, until the returned function is called. */
export const whenAtHead = (gate: FeedGate, fn: () => void) => { gate.onHead.add(fn); return () => { gate.onHead.delete(fn); }; };

/** Focuses a row's control; a plain row (a `div`) takes tabindex -1, which draws no ring. */
export function focusRow(target: HTMLElement, preventScroll = false) {
  if (!target.hasAttribute("tabindex") && !target.matches("a[href], button, input, select, textarea")) target.tabIndex = -1;
  target.focus(preventScroll ? { preventScroll: true } : undefined);
}

/** Where every row of the feed is drawn before this commit's arrivals land, for the move: read in render, before React writes the DOM. */
function snapshot(gate: FeedGate) {
  const root = gate.root.current;
  if (!root) return;
  const map = new Map<Element, number>();
  for (const li of root.querySelectorAll("li")) map.set(li, li.getBoundingClientRect().top);
  gate.before = map;
}

/** Every list that holds rows draws again: the gate may have opened, or the reader pressed the control. */
function settle(gate: FeedGate) {
  for (const list of gate.lists.values()) if (list.waiting > 0) list.bump();
}

function report(gate: FeedGate, id: object, waiting: number, bump: () => void) {
  const listed = gate.lists.get(id);
  if (listed) { listed.waiting = waiting; listed.bump = bump; } else gate.lists.set(id, { bump, waiting });
  let total = 0;
  for (const list of gate.lists.values()) total += list.waiting;
  gate.setWaiting(total);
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

function land(gate: FeedGate, rows: HTMLElement[], pressed: boolean, fade: (row: HTMLElement) => boolean) {
  gate.landed.push(...rows);
  gate.fades.push(...rows.filter(fade));
  if (pressed) gate.pressed = true;
  if (gate.queued) return;
  gate.queued = true;
  queueMicrotask(() => flush(gate));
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

export interface FeedOptions {
  newLabel: (count: number) => string;
  announce: boolean;
  focusOf: (row: Element) => HTMLElement | null;
  first: () => HTMLElement | null;
}

export interface Feed {
  gate: FeedGate;
  /** Events held back in the lists that are drawn (a day rule is never counted). */
  waiting: number;
  spoken: { text: string; n: number };
  release: () => void;
  rootProps: {
    ref: React.RefObject<HTMLDivElement | null>;
    onPointerEnter: () => void;
    onPointerLeave: () => void;
    onFocus: () => void;
    onBlur: (event: React.FocusEvent) => void;
  };
}

/** The feed's root: its gate, what engages the reader (read on the feed's root, the scroll, the selection and whether the head is in view), and the count. */
export function useFeed(on: boolean, options: FeedOptions): Feed | null {
  const { held } = useLoops();
  const reduced = useReducedMotion();
  const [waiting, setWaiting] = React.useState(0);
  // The polite line's words and a count of times said: each saying is a new node in the live region, so a second "1 new event" is spoken too.
  const [spoken, setSpoken] = React.useState<{ text: string; n: number }>({ text: "", n: 0 });
  const root = React.useRef<HTMLDivElement | null>(null);
  const head = React.useRef<HTMLSpanElement | null>(null);
  const [gate] = React.useState<FeedGate>(() => ({
    live: { held, reduced, ...options },
    engaged: { pointer: false, focus: false, selecting: false, scrolling: false, headOut: false },
    root, head, lists: new Map(), releasing: new Set(), before: null, landed: [], fades: [], pressed: false, queued: false, onHead: new Set(),
    setWaiting, setSpoken, since: 0, lastSaid: -Infinity, timer: undefined,
  }));
  gate.live = { held, reduced, ...options };

  React.useEffect(() => {
    if (!on) return;
    let rest: ReturnType<typeof setTimeout> | undefined;
    const onScroll = () => {
      gate.engaged.scrolling = true;
      clearTimeout(rest);
      rest = setTimeout(() => { gate.engaged.scrolling = false; settle(gate); }, SCROLL_REST_MS);
    };
    const onSelection = () => {
      const selection = document.getSelection();
      const el = root.current;
      const now = Boolean(selection && !selection.isCollapsed && el && selection.anchorNode && el.contains(selection.anchorNode));
      if (now === gate.engaged.selecting) return;
      gate.engaged.selecting = now;
      if (!now) settle(gate);
    };
    window.addEventListener("scroll", onScroll, { capture: true, passive: true });
    document.addEventListener("selectionchange", onSelection);
    let observer: IntersectionObserver | undefined;
    if (head.current && typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(([entry]) => {
        const out = !entry?.isIntersecting;
        if (out === gate.engaged.headOut) return;
        gate.engaged.headOut = out;
        if (out) return;
        settle(gate);
        for (const fn of [...gate.onHead]) fn();
      });
      observer.observe(head.current);
    }
    return () => { window.removeEventListener("scroll", onScroll, { capture: true }); document.removeEventListener("selectionchange", onSelection); observer?.disconnect(); clearTimeout(rest); };
  }, [on, gate]);
  // The hold shuts the gate (the feed's pause, WCAG 2.2.2); its release is a settle.
  React.useEffect(() => { if (on && !held) settle(gate); }, [on, held, gate]);
  React.useEffect(() => () => clearTimeout(gate.timer), [gate]);

  if (!on) return null;
  return {
    gate,
    waiting,
    spoken,
    release: () => {
      gate.releasing = new Set([...gate.lists].filter(([, list]) => list.waiting > 0).map(([id]) => id));
      settle(gate);
    },
    rootProps: {
      ref: root,
      onPointerEnter: () => { gate.engaged.pointer = true; },
      onPointerLeave: () => { gate.engaged.pointer = false; settle(gate); },
      onFocus: () => { gate.engaged.focus = true; },
      onBlur: (event: React.FocusEvent) => {
        if (event.relatedTarget instanceof Node && root.current?.contains(event.relatedTarget)) return;
        gate.engaged.focus = false;
        settle(gate);
      },
    },
  };
}

export interface HeldRowsOptions {
  /** A day rule: never an event, never counted, and never "the first row that was there". */
  isRule: (item: React.ReactElement) => boolean;
  /** False for a list whose parent is closed: its rows land at once, since nothing moves. Default true. */
  holds?: boolean;
  /** Which landed rows the feed fades (a trace step fades itself). */
  fade: (row: HTMLElement) => boolean;
  /** Names the component in the development warning. */
  who: string;
}

export interface HeldRows {
  /** The rows drawn now, in the order given. */
  items: React.ReactElement[];
  /** Rows put below the last kept row in this render: history, which lands at once, never fades and is never counted. */
  history: Set<string>;
  /** Rows landing in this render with no fade: a press released them, or their parent is closed. */
  still: Set<string>;
}

const keyOf = (item: React.ReactElement) => String(item.key);

/**
 * One list in a newest-first feed: which of its rows are drawn and which wait. A waiting row is left out of the DOM, and the rows on screen keep their nodes,
 * so focus stays where it was. Each list's rows are its `li` children in order.
 */
export function useHeldRows(gate: FeedGate | null, children: React.ReactNode, list: React.RefObject<HTMLElement | null>, { isRule, holds = true, fade, who }: HeldRowsOptions): HeldRows | null {
  const [id] = React.useState(() => ({}));
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  const visible = React.useRef<Set<string> | null>(null);
  const on = gate !== null;
  const items = on ? (React.Children.toArray(children).filter(React.isValidElement) as React.ReactElement[]) : [];
  if (on && process.env.NODE_ENV !== "production" && items.some((item) => !String(item.key).startsWith(".$"))) console.warn(`Basalt ${who}: a newest-first ${who === "EventLog" ? "log's lines" : "list's rows"} each need a stable \`key\`, or an arrival cannot be told from a ${who === "EventLog" ? "line" : "row"} already drawn.`);
  const keys = items.map(keyOf);

  let waitingKeys: string[] = [];
  let landing: string[] = [];
  let pressed = false;
  const history = new Set<string>();
  let nextVisible: Set<string> | null = null;
  if (gate) {
    const seen = visible.current;
    const firstKept = seen ? keys.findIndex((key, i) => seen.has(key) && !isRule(items[i]!)) : -1;
    if (!seen || firstKept < 0) {
      // A first render, or a render that keeps none of the last events: a new list, and nothing waits.
      nextVisible = new Set(keys);
    } else {
      nextVisible = new Set(keys.filter((key, i) => seen.has(key) || i > firstKept));
      for (let i = firstKept + 1; i < keys.length; i += 1) if (!seen.has(keys[i]!)) history.add(keys[i]!);
      // A rule above the first kept event that was already drawn stays drawn; only what is new above it waits.
      const arrivals = keys.slice(0, firstKept).filter((key) => !seen.has(key));
      pressed = gate.releasing.has(id);
      if (arrivals.length && (!holds || pressed || gateFree(gate))) {
        for (const key of arrivals) nextVisible.add(key);
        landing = arrivals;
        if (holds && !pressed) snapshot(gate);
      } else waitingKeys = arrivals;
    }
  }
  const waitingSet = new Set(waitingKeys);
  const waiting = items.filter((item) => waitingSet.has(keyOf(item)) && !isRule(item)).length;
  const drawn = items.filter((item) => nextVisible?.has(keyOf(item)));

  React.useLayoutEffect(() => {
    if (!gate || !nextVisible) return;
    visible.current = nextVisible;
    gate.releasing.delete(id);
    report(gate, id, waiting, bump);
    const el = list.current;
    if (!landing.length || !el || (!holds && !pressed)) return;
    const landingSet = new Set(landing);
    const rows: HTMLElement[] = [];
    drawn.forEach((item, i) => { const node = el.children[i]; if (landingSet.has(keyOf(item)) && node) rows.push(node as HTMLElement); });
    land(gate, rows, pressed, fade);
  });
  React.useEffect(() => () => {
    if (!gate) return;
    gate.lists.delete(id);
    gate.releasing.delete(id);
    let total = 0;
    for (const listed of gate.lists.values()) total += listed.waiting;
    gate.setWaiting(total);
  }, [gate, id]);

  // ---- the count's news: rows new since the last render that stand above the first event that was there, in a list that is drawn. A row added below is
  // not news, and a render that keeps none of the last events is a new list, so nothing is said.
  const heardKeys = React.useRef<string[] | null>(null);
  const keyText = keys.join("\u0000");
  React.useEffect(() => {
    if (!gate) return;
    const known = heardKeys.current;
    heardKeys.current = keys;
    if (!known || !holds) return;
    const was = new Set(known);
    const firstKept = keys.findIndex((key, i) => was.has(key) && !isRule(items[i]!));
    if (firstKept < 0) return;
    const fresh = items.slice(0, firstKept).filter((item) => !isRule(item) && !was.has(keyOf(item))).length;
    if (fresh) heard(gate, fresh);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gate, keyText]);

  if (!gate) return null;
  return { items: drawn, history, still: pressed || !holds ? new Set(landing) : new Set() };
}

export interface FeedShellProps {
  feed: Feed;
  newLabel: (count: number) => string;
  announce: boolean;
  children: React.ReactNode;
}

/**
 * The feed's root: the release dock, the head's sentinel, the list and the one polite line. Engagement is read on it, so moving from a row onto the control is
 * still in the feed, and the wait does not end under a press. The control hides when nothing it would release is an event (the last waiting event withdrawn,
 * a day rule left): if it held focus, the feed's first row takes it, so focus never stays on a control that is gone; a reader elsewhere is not moved.
 */
export function FeedShell({ feed, newLabel, announce, children }: FeedShellProps) {
  const dock = React.useRef<HTMLButtonElement>(null);
  const hidden = feed.waiting === 0;
  React.useLayoutEffect(() => {
    const control = dock.current;
    if (!hidden || !control || control.ownerDocument.activeElement !== control) return;
    const target = feed.gate.live.first();
    if (target) focusRow(target);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hidden]);
  return (
    <div className="basalt-event-feed" {...feed.rootProps}>
      <div className="basalt-back-to-top-dock basalt-event-feed-dock">
        {/* Button's own markup (a secondary sm with the core arrow-up), written here so a feed that never waits does not load Button. */}
        <button
          ref={dock}
          type="button"
          data-variant="secondary"
          data-size="sm"
          className="basalt-button basalt-back-to-top"
          data-shown={feed.waiting > 0 ? "" : undefined}
          tabIndex={feed.waiting > 0 ? undefined : -1}
          aria-hidden={feed.waiting > 0 ? undefined : true}
          onClick={feed.release}
        >
          <Icon icon={ArrowUpGlyph} size={16} />
          <span className="basalt-button-label">{newLabel(Math.max(1, feed.waiting))}</span>
        </button>
      </div>
      <span ref={feed.gate.head} className="basalt-event-feed-head" aria-hidden="true" />
      {children}
      {announce ? <span className="basalt-visually-hidden" role="status" aria-live="polite">{feed.spoken.text ? <span key={feed.spoken.n}>{feed.spoken.text}</span> : null}</span> : null}
    </div>
  );
}
