// Text typed before the page is ready is kept (micro-details m3, F11; DECISIONS 405, 409). Not exported: Composer, SearchField and CommandList use it.
// A field holds early text when `value !== defaultValue`; a newer controlled value from the app, with nothing typed, leaves the two equal, so an app's
// own update is never taken for typing. Plain functions and one hook; nothing runs at import.
import * as React from "react";

/** What was typed, and where the caret or selection was. */
export interface EarlyText {
  text: string;
  start: number;
  end: number;
  direction: "forward" | "backward" | "none";
}

function earlyOf(field: HTMLInputElement | HTMLTextAreaElement | null): EarlyText | null {
  if (!field || field.value === field.defaultValue) return null;
  return { text: field.value, start: field.selectionStart ?? field.value.length, end: field.selectionEnd ?? field.value.length, direction: field.selectionDirection ?? "none" };
}

/** The attribute a server-rendered textarea carries so its own first render can find it: its `useId`. */
export const EARLY_ATTRIBUTE = "data-basalt-early";

/**
 * A textarea's early text, read during the component's first render, before React reaches the node: hydration writes a textarea's server text back
 * to `.value` before any effect runs, so a later read would find it gone. Finds the server-rendered textarea by `EARLY_ATTRIBUTE`; on a client-only mount
 * it finds nothing. Reads the document and writes nothing.
 */
export function readEarlyTextarea(id: string): EarlyText | null {
  if (typeof document === "undefined") return null;
  const found = document.querySelector(`textarea[${EARLY_ATTRIBUTE}="${CSS.escape(id)}"]`);
  return found instanceof HTMLTextAreaElement ? earlyOf(found) : null;
}

/** An input's early text, read once in a mount layout effect (hydration writes no value to an input, so what was typed is still there). */
export function useEarlyInput(field: React.RefObject<HTMLInputElement | null>, adopt: (early: EarlyText) => void): void {
  const latest = React.useRef(adopt);
  latest.current = adopt;
  React.useLayoutEffect(() => {
    const early = earlyOf(field.current);
    if (early) latest.current(early);
  }, [field]);
}

/** Puts a selection back where it was, if a write moved it. */
export function restoreSelection(field: HTMLInputElement | HTMLTextAreaElement | null, early: EarlyText | null): void {
  if (!field || !early) return;
  if (field.selectionStart === early.start && field.selectionEnd === early.end && field.selectionDirection === early.direction) return;
  field.setSelectionRange(early.start, early.end, early.direction);
}
