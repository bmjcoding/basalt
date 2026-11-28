import * as React from "react";

import type { PeekController } from "./peek-plate";
import { lastInputWasKey } from "./popup-input";

// The row plate of a popup's rows (micro-details m4, G4): its own lazy file (peek-popup.ts), loaded at once when a popup's rows mount (the popup is open, and
// its keys may rest on a cut row before the page is idle). A part with only cut text uses use-peek.ts and never references this file or the popup's.

type PopupPeekModule = typeof import("./peek-popup");

let loading: Promise<PopupPeekModule> | undefined;

function load() {
  // A rejected promise is never kept, so every attempt asks for the chunk again.
  loading ??= import("./peek-popup").catch((error) => {
    loading = undefined;
    throw error;
  });
  return loading;
}

/**
 * Attaches the row plate to the element that holds a popup's rows, for as long as it is mounted. `entries`: the root is a notification list, whose entries
 * open as the entry itself raised (one controller for the list).
 */
export function usePeekRows(root: React.RefObject<HTMLElement | null>, options: { entries?: boolean } = {}) {
  const entries = Boolean(options.entries);
  React.useEffect(() => {
    const element = root.current;
    if (!element) return undefined;
    const doc = element.ownerDocument;
    const win = doc.defaultView;
    if (!win) return undefined;
    let live = true;
    let controller: PeekController | undefined;
    // Whether a key opened the popup (the last input, or focus in the field that types into it), read now, before anything moves the pointer: then the
    // row the keys are on starts its wait as soon as the plate is attached.
    const active = doc.activeElement;
    const byKeys = lastInputWasKey(doc) || (active !== null && /^(INPUT|TEXTAREA)$/.test(active.tagName));
    const timer = win.setTimeout(() => {
      load().then((run) => {
        if (!live) return;
        // A key heard while the file loaded (a Tab into the list) counts too.
        const keyed = byKeys || lastInputWasKey(doc);
        controller = entries ? run.attachEntriesPeek(element, keyed) : run.attachPopupPeek(element, undefined, keyed);
        controller.sync();
      }, () => {});
    }, 0);
    return () => {
      live = false;
      win.clearTimeout(timer);
      controller?.stop();
    };
  }, [root, entries]);
}

/**
 * The row plate of a popup's rows: render it inside the popup, given the element that holds the rows (the filter checklist's rows, the command list, the
 * mention picker's list). It draws nothing.
 */
export function PeekRows({ rows }: { rows: React.RefObject<HTMLElement | null> }): null {
  usePeekRows(rows);
  return null;
}
