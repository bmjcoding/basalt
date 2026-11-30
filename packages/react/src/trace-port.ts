import { viewHeight, viewTop } from "./scroll-owner";

// ---- Where the reader is, for a trace's parts that open and close by themselves (the agent-trace decision, section 8, rules 3 and 4) ----
// A trace has no scroller of its own and takes no prop or provider for one: it reads the geometry of what scrolls it at the moment a part would open or
// close, as `RunTimeline` reads its own window, and nothing else (no remembered position, so a slow scroll back is read for what it is). What scrolls it is
// found then too (see `ownerOf`). A part that must wait registers here; while any part waits, the port listens for a scroll anywhere on the page and for a
// change of size of the trace or of what scrolls it, and tells the waiting parts when the reader is at the end. Made by the trace's root when it mounts and
// stopped when it unmounts; nothing runs at import.

/** How near the end, in px, still counts as at it (`useFollowEnd`'s). */
const NEAR = 2;

export interface TracePort {
  /** The reader is at the end of what scrolls the trace. */
  atEnd(): boolean;
  /** The element's top is at or below the bottom of what the scroller shows: opening it moves nothing in view. */
  below(el: Element): boolean;
  /** Calls `fn` the next time the reader is at the end (after a scroll, a jump, or a change of size), until the returned function is called. */
  whenAtEnd(fn: () => void): () => void;
}

const scrolls = (el: Element) => { const { overflowY } = getComputedStyle(el); return overflowY === "auto" || overflowY === "scroll" || overflowY === "overlay"; };
const range = (el: HTMLElement | null) => (el ? el.scrollHeight - el.clientHeight : document.documentElement.scrollHeight - window.innerHeight);

/**
 * What scrolls `node` now: the nearest ancestor that scrolls on the block axis and has a scroll range, else the window when it has one. An ancestor with no
 * scroll range is never the owner while one further out scrolls (a content-sized wrapper with `overflow: auto` inside a scrolling thread). When nothing
 * scrolls but the window, a port that can scroll and is not full yet (an ancestor whose block overflow is `auto` or `scroll` and whose inline overflow is not
 * hidden: a computed `auto` beside `overflow-x: hidden` is a wrapper, not a port) is the owner, with nothing to scroll: the reader is at its end.
 */
export function ownerOf(node: HTMLElement | null): HTMLElement | null {
  let idle: HTMLElement | null = null;
  for (let el = node?.parentElement ?? null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (!scrolls(el)) continue;
    if (range(el) > NEAR) return el;
    if (!idle) { const { overflowX } = getComputedStyle(el); if (overflowX !== "hidden" && overflowX !== "clip") idle = el; }
  }
  return idle;
}

/** A trace root's port: `start()` when the root mounts (it returns the stop). Reads `root()` at every decision. */
export function tracePort(root: () => HTMLElement | null): TracePort & { start(): () => void } {
  let started = false;
  const waiters = new Set<() => void>();
  const atEnd = () => {
    const owner = ownerOf(root());
    const top = owner ? owner.scrollTop : window.scrollY;
    return Math.max(0, range(owner)) - top <= NEAR;
  };
  let frame = 0;
  let sizes: ResizeObserver | null = null;
  // Read once a frame, and only while a part waits.
  const check = () => {
    if (!waiters.size || frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!waiters.size || !atEnd()) return;
      for (const fn of [...waiters]) fn();
    });
  };
  // While a part waits: every scroll on the page (the window's and any element's; scroll does not bubble, so it is caught on the way down), a change of the
  // window's size, and a change of size of the trace or of what scrolls it (a pane enlarged until its content fits ends its range with no scroll).
  const listen = () => {
    document.addEventListener("scroll", check, { capture: true, passive: true });
    window.addEventListener("resize", check, { passive: true });
    if (typeof ResizeObserver !== "undefined") {
      sizes = new ResizeObserver(check);
      const el = root();
      if (el) sizes.observe(el);
      sizes.observe(ownerOf(el) ?? document.documentElement);
    }
  };
  const quiet = () => {
    document.removeEventListener("scroll", check, { capture: true });
    window.removeEventListener("resize", check);
    sizes?.disconnect();
    sizes = null;
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };
  return {
    start() {
      started = true;
      if (waiters.size) listen();
      return () => {
        started = false;
        quiet();
        waiters.clear();
      };
    },
    // Before the root has mounted nothing has moved: the reader is where the page opened.
    atEnd: () => (started ? atEnd() : true),
    below: (el) => {
      if (!started) return false;
      const owner = ownerOf(root());
      return el.getBoundingClientRect().top >= viewTop(owner) + viewHeight(owner);
    },
    whenAtEnd(fn) {
      const first = !waiters.size;
      waiters.add(fn);
      if (first && started) listen();
      return () => {
        if (!waiters.delete(fn) || waiters.size) return;
        quiet();
      };
    },
  };
}
