import { viewHeight, viewTop } from "./scroll-owner";

// ---- Where the reader is, for a trace's parts that open and close by themselves (the agent-trace decision, section 8, rules 3 and 4) ----
// A trace has no scroller of its own and takes no prop or provider for one: it reads the geometry of what scrolls it at the moment a part would open or
// close, as `RunTimeline` reads its own window. What scrolls it is found then too: the nearest ancestor that scrolls on the block axis, else the window
// (an ancestor whose block overflow only computes to auto, beside a hidden inline axis, is passed by while it does not overflow). Only the
// reader leaves the end, by scrolling back: content that grows under a reader who is following (a step arriving, a follower that has not caught up yet)
// leaves them at it, as `useFollowEnd` reads its port. A part that must wait registers here and is told when the reader is back at the end. Made by the
// trace's root when it mounts and stopped when it unmounts; nothing runs at import.

/** How near the end, in px, still counts as at it (`useFollowEnd`'s). */
const NEAR = 2;

export interface TracePort {
  /** The reader is at the end of what scrolls the trace. */
  atEnd(): boolean;
  /** The element's top is at or below the bottom of what the scroller shows: opening it moves nothing in view. */
  below(el: Element): boolean;
  /** Calls `fn` the next time the reader is at the end (after a scroll of theirs, or a jump), until the returned function is called. */
  whenAtEnd(fn: () => void): () => void;
}

/**
 * What scrolls `node` now: the nearest ancestor that scrolls on the block axis, or `null` for the window. A port that does not overflow yet is still the
 * port (the reader is at its end). One whose block overflow is auto only because its inline overflow is hidden (`overflow-x: hidden` makes a visible
 * `overflow-y` compute to auto) is a wrapper sized by its content, and is passed by unless it does overflow.
 */
function ownerOf(node: HTMLElement | null): HTMLElement | null {
  for (let el = node?.parentElement ?? null; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    const { overflowY, overflowX } = getComputedStyle(el);
    if (overflowY !== "auto" && overflowY !== "scroll" && overflowY !== "overlay") continue;
    if (el.scrollHeight > el.clientHeight + 1 || (overflowX !== "hidden" && overflowX !== "clip")) return el;
  }
  return null;
}

/** A trace root's port: `start()` when the root mounts (it returns the stop). Reads `root()` then and at every decision. */
export function tracePort(root: () => HTMLElement | null): TracePort & { start(): () => void } {
  let started = false;
  // The scroller last read, and where the reader was in it: a new scroller (a port that has just begun to overflow) is read from its geometry alone.
  const s = { owner: undefined as HTMLElement | null | undefined, atEnd: true, top: 0 };
  const waiters = new Set<() => void>();
  const read = () => {
    const owner = ownerOf(root());
    const top = owner ? owner.scrollTop : window.scrollY;
    const max = owner ? owner.scrollHeight - owner.clientHeight : document.documentElement.scrollHeight - window.innerHeight;
    const left = Math.max(0, max) - top;
    const following = s.owner === owner && s.atEnd && top >= s.top - NEAR;
    s.owner = owner;
    s.atEnd = following || left <= NEAR;
    s.top = top;
    return s.atEnd;
  };
  let frame = 0;
  // Every scroll on the page, the window's and any element's (scroll does not bubble; it is caught on the way down), read once a frame.
  const onScroll = () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      if (!read() || !waiters.size) return;
      for (const fn of [...waiters]) fn();
    });
  };
  return {
    start() {
      started = true;
      s.owner = undefined;
      read();
      document.addEventListener("scroll", onScroll, { capture: true, passive: true });
      return () => {
        document.removeEventListener("scroll", onScroll, { capture: true });
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        started = false;
        waiters.clear();
      };
    },
    // Before the root has mounted nothing has moved: the reader is where the page opened.
    atEnd: () => (started ? read() : true),
    below: (el) => {
      if (!started) return false;
      const owner = ownerOf(root());
      return el.getBoundingClientRect().top >= viewTop(owner) + viewHeight(owner);
    },
    whenAtEnd(fn) {
      waiters.add(fn);
      return () => { waiters.delete(fn); };
    },
  };
}
