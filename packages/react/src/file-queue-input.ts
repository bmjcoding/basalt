import * as React from "react";

import { viewOf } from "./file-queue";
import type { FileQueue, FileQueueView } from "./file-queue";

// The one native input a queue is written into, bound (blocks H3): what `FileDrop` did on its own, lifted here so the composer's tray (chat round, PR 2)
// binds its own hidden input the same way. Not exported from the package; nothing here runs when the module loads.

declare const process: { env: { NODE_ENV?: string } };

export interface QueueInput {
  /** The queue's reading for this render, or undefined for a value that is not a queue from `useFileQueue`. */
  view: FileQueueView | undefined;
  /** This surface lost the queue to another one that holds it: it binds nothing and publishes nothing. */
  ignored: boolean;
  /** The surface's `StatusLine`: once it has put a line on the page, the queue starts a new line for the next event. */
  line: React.RefObject<HTMLSpanElement | null>;
}

/**
 * Binds `input` to the queue for as long as the surface is mounted: the set is written into it, read at the input's own `input` (in the capture phase, on
 * `root`) and at a `change` with no `input` before it; files it already holds (a pick before hydration, a restored page) join through the same checks. A
 * second surface on the same queue is refused and publishes nothing (not its `accept`, not its disabled state). The form's reset and submit are read from
 * the input's tree and matched against the input's form when they fire. `who` names the surface in development's warning.
 */
export function useQueueInput(queue: FileQueue | undefined, input: React.RefObject<HTMLInputElement | null>, root: React.RefObject<HTMLElement | null>, accept: string | undefined, off: boolean, who: string): QueueInput {
  const view = queue ? viewOf(queue) : undefined;
  const binding = view?.binding;
  const [ignored, setIgnored] = React.useState(false);
  const token = React.useRef({});
  const line = React.useRef<HTMLSpanElement | null>(null);

  React.useLayoutEffect(() => {
    const element = input.current;
    const host = root.current;
    const by = token.current;
    if (!binding || !element || !host || ignored) return undefined;
    if (!binding.claim(by, element)) {
      if (process.env.NODE_ENV !== "production") console.warn(`Basalt ${who}: this queue is already bound to another surface; this one is ignored (one surface a queue)`);
      setIgnored(true);
      return undefined;
    }
    binding.setAccept(by, accept);
    const onInput = (event: Event) => { if (event.target === element) binding.reconcile("input"); };
    const onChange = (event: Event) => { if (event.target === element) binding.reconcile("change"); };
    host.addEventListener("input", onInput, true);
    host.addEventListener("change", onChange, true);
    // Added before the files already in the input are adopted, so an app that resets the form from `onAdd` is heard.
    const tree = element.getRootNode() as Document | ShadowRoot;
    const onReset = (event: Event) => { if (event.target === element.form) binding.resetStarted(event); };
    const onSubmit = (event: Event) => { if (event.target === element.form) binding.submitted(); };
    tree.addEventListener("reset", onReset, true);
    tree.addEventListener("submit", onSubmit, true);
    binding.reconcile("mount");
    return () => {
      host.removeEventListener("input", onInput, true);
      host.removeEventListener("change", onChange, true);
      tree.removeEventListener("reset", onReset, true);
      tree.removeEventListener("submit", onSubmit, true);
      binding.release(by);
    };
    // `accept` is kept current by the effect below, so the binding is not made again when it changes.
  }, [binding, ignored]);
  React.useLayoutEffect(() => {
    if (binding && !ignored) binding.setAccept(token.current, accept);
  }, [binding, accept, ignored]);
  // The rows' actions follow the input's own disabled state, whatever made it so.
  React.useLayoutEffect(() => {
    if (binding && !ignored) binding.setOff(token.current, off);
  }, [binding, off, ignored]);
  // The line is spoken once the live region has put it on the page: then the queue starts a new line for the next event (one clock, the region's).
  React.useEffect(() => {
    const region = line.current;
    if (!binding || !region || ignored) return undefined;
    const watch = new MutationObserver(() => binding.delivered(region.textContent ?? ""));
    watch.observe(region, { childList: true, characterData: true, subtree: true });
    return () => watch.disconnect();
  }, [binding, ignored]);

  return { view, ignored, line };
}
