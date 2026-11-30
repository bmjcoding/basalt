import * as React from "react";

import { inOpenOverlay, isOverlayOpen } from "./overlay-open";
import type { FocusPlace } from "./route-focus";

export interface UseFocusNetOptions {
  /** Whether the net is up. Default true. */
  enabled?: boolean;
}

/**
 * An opt-in focus net for the whole app. When the control that had focus is removed by the app's own state (a row decided, a form answered, a
 * callout dismissed, a dialog whose opener has gone) and focus falls to nothing (the document's body) with no dialog, sheet or menu open, focus lands
 * on the page's landing place: usually its title (`AppHeader`'s `titleRef`), the same place `useRouteFocus` lands on. A reader who clicks the
 * page's background, or a focus the app moves itself, is left alone: only a focus lost with its control, while the control held it, is caught (a control
 * left on purpose and removed later is not). A control that lets go of focus just before it goes still counts as removed: one removed in the same task
 * as its blur or the next, and one inside a popup over the page (a dialog, sheet or menu that `isOverlayOpen` counts, never an in-flow listbox or menu)
 * that blurred it with no press of the pointer, as WebKit does on Escape in a dialog (the blur, then the removal once the closing has run); a press on the
 * page after that blur forgets it. Use it once, in the shell.
 */
export function useFocusNet(target: FocusPlace, { enabled = true }: UseFocusNetOptions = {}): void {
  const aim = React.useRef(target);
  aim.current = target;
  React.useEffect(() => {
    if (!enabled) return undefined;
    const doc = document;
    // The last element that had focus, and so the one whose removal drops it.
    let last: Element | null = doc.activeElement && doc.activeElement !== doc.body ? doc.activeElement : null;
    let frame = 0;
    const timers = new Set<number>();
    const later = (run: () => void) => {
      const id = window.setTimeout(() => { timers.delete(id); run(); }, 0);
      timers.add(id);
    };
    // A pointer press in this task: a blur it causes is the reader's. A press that finds focus already gone from the last control (a popup's control kept
    // after its blur) is the reader choosing somewhere else: that control is forgotten.
    let pressing = false;
    let pressTimer = 0;
    const press = () => {
      pressing = true;
      if (last !== null && doc.activeElement !== last) last = null;
      window.clearTimeout(pressTimer);
      timers.delete(pressTimer);
      pressTimer = window.setTimeout(() => { timers.delete(pressTimer); pressing = false; }, 0);
      timers.add(pressTimer);
    };
    const track = (event: FocusEvent) => {
      if (event.target instanceof Element) last = event.target;
    };
    // Focus left the control for nothing: a press on the page's background. (A window losing focus keeps its active element, so it is not this.) Once the
    // events have settled (this task and the next, so a removal that follows its blur by a task is still a removal), a control still in the document was
    // left on purpose, and its later removal is not a lost focus: it is forgotten. A control removed while it held focus is gone by then, and is kept for
    // the catch. So is one in a popup that blurred it with no press (WebKit's Escape in a dialog): the popup's closing removes it, after its animation.
    const left = (event: FocusEvent) => {
      const control = last;
      if (event.relatedTarget !== null || control === null || event.target !== control) return;
      if (!pressing && inOpenOverlay(control)) return;
      later(() => later(() => {
        if (last === control && control.isConnected && doc.activeElement !== control) last = null;
      }));
    };
    const lost = () => {
      const active = doc.activeElement;
      return (active === null || active === doc.body) && last !== null && !last.isConnected;
    };
    const catchIt = () => {
      frame = 0;
      // Checked again a frame on: a control that moves focus itself on removal (a dialog's own return) has done so by now.
      if (!lost() || isOverlayOpen(doc)) return;
      const place = typeof aim.current === "function" ? aim.current() ?? null : aim.current.current;
      if (!place || !place.isConnected) return;
      last = null;
      place.focus({ preventScroll: true });
    };
    const watch = new MutationObserver(() => {
      if (frame === 0 && lost()) frame = requestAnimationFrame(catchIt);
    });
    watch.observe(doc.body, { childList: true, subtree: true });
    doc.addEventListener("focusin", track, true);
    doc.addEventListener("focusout", left, true);
    doc.addEventListener("pointerdown", press, true);
    return () => {
      cancelAnimationFrame(frame);
      for (const id of timers) window.clearTimeout(id);
      watch.disconnect();
      doc.removeEventListener("focusin", track, true);
      doc.removeEventListener("focusout", left, true);
      doc.removeEventListener("pointerdown", press, true);
    };
  }, [enabled]);
}
