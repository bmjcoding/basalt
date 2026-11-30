// Focus moved to a row by the feed or by a load (the event-trace decision, sections 5 and 6): a module of its own, so a trace's oldest-first windowing
// carries it without the newest-first feed. Nothing here runs at import.

/** Focuses a row's control; a plain row (a `div`) takes tabindex -1, which draws no ring. */
export function focusRow(target: HTMLElement, preventScroll = false) {
  if (!target.hasAttribute("tabindex") && !target.matches("a[href], button, input, select, textarea")) target.tabIndex = -1;
  target.focus(preventScroll ? { preventScroll: true } : undefined);
}
