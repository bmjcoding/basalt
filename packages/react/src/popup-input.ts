import * as React from "react";

// How an anchored popup is placed and how it moves (micro-details m4, DECISIONS 405 and 409).
//
// Placement (M3): 8px (`space-2`) from every edge of what is seen, on every Basalt positioner, unless an app or a part passes its own; a popup stays on
// the axis it was asked for, so a submenu with no room on its side goes to the other side and never below, and a tooltip with no room above goes below
// and never beside.
//
// Motion (K8): the input that causes an anchored popup to open or close decides whether that one transition animates. A key (Enter or Space on the
// trigger, a click with `detail === 0`, the arrows, typing that opens a combobox, Esc, Tab leaving) runs none, in or out; a pointer, a touch, or no event
// at all (an app setting `open`) runs the shipped motion. The popup's shell carries `data-input="key"` for the transition in flight, written in the same
// commit as the state that starts it, and cleared once that transition has finished, so a later press outside still eases out. No prop, no opt-out.
//
// Nothing runs at import: the last-input listener is attached by the first popup that mounts.

/** The collision padding of every Basalt positioner, in pixels: `space-2`. A value an app or a part passes stays. */
export const EDGE_PADDING = 8;

/** A popup keeps the axis it was asked for (DECISIONS 268): it flips to the other side of it, never to the other axis. */
export const KEEP_AXIS = { fallbackAxisSide: "none" } as const;

export type PopupInput = "key" | undefined;

/** A modifier alone is not an input: Shift on its way to a click is the pointer's. */
const isModifier = (key: string) => key === "Shift" || key === "Control" || key === "Alt" || key === "Meta" || key === "CapsLock" || key === "Fn";

/** The last input in each document (a key, or a pointer), made on first use: nothing is allocated when the module loads. */
let documents: WeakMap<Document, { key: boolean }> | undefined;

/** Hears the last input in a document (capture, passive), so a focus leaving the popup is judged by what moved it. Attached once per document. */
export function listenForInput(doc: Document): { key: boolean } {
  documents ??= new WeakMap();
  let state = documents.get(doc);
  if (state) return state;
  const own = { key: false };
  state = own;
  documents.set(doc, own);
  doc.addEventListener("keydown", (event) => { if (!isModifier(event.key)) own.key = true; }, { capture: true, passive: true });
  doc.addEventListener("pointerdown", () => { own.key = false; }, { capture: true, passive: true });
  return own;
}

/** Whether the last input in a document was a key (false before anything is heard). */
export function lastInputWasKey(doc: Document): boolean {
  return documents?.get(doc)?.key ?? false;
}

const docOf = (event: Event): Document | null => {
  const target = event.target;
  if (target && typeof (target as Node).nodeType === "number") return (target as Node).nodeType === 9 ? (target as Document) : (target as Node).ownerDocument;
  return (event as UIEvent).view?.document ?? null;
};

/**
 * Whether the event that caused a popup's change was a key. A key event, a click with no press count (Enter or Space on a button), typing in a field,
 * or a focus that left while the keys were in use (in the event's own document). Base UI's own event-less change (`base-ui`) and every pointer event are
 * the pointer's.
 */
export function byKey(event: Event | undefined, reason?: string): boolean {
  if (!event) return false;
  const type = event.type;
  if (type === "keydown" || type === "keyup" || type === "keypress") return true;
  if (type === "click") return (event as MouseEvent).detail === 0;
  // A context menu opened from the keyboard (Shift+F10, the context-menu key) comes as a contextmenu event; the last input says whose it was.
  if (type === "contextmenu") {
    const doc = docOf(event);
    return doc ? lastInputWasKey(doc) : false;
  }
  if (type === "input" || type === "beforeinput" || type === "change" || type === "compositionend") return true;
  if (type === "focusout" || type === "blur" || type === "focusin" || type === "focus" || reason === "focus-out") {
    const doc = docOf(event);
    return doc ? lastInputWasKey(doc) : false;
  }
  return false;
}

/** The cause of a change an app makes to a controlled popup's `open` from its own trigger: a fresh object for each change, so a popup judges it once. */
export interface PopupCause {
  readonly key: boolean;
}

/** The cause of a press on an app's own trigger, to carry with the controlled `open` it sets (`AnchoredPopover`'s `cause`). */
export const causeOf = (event: Event | undefined): PopupCause => ({ key: byKey(event) });

interface ChangeLike {
  readonly event?: Event;
  readonly reason?: string;
  readonly isCanceled?: boolean;
}

/** What a popup root hands its parts: the mark for its shell, and a ref of it for a submenu (which closes as its parent does). */
export interface PopupInputValue {
  readonly input: PopupInput;
  readonly ref: React.RefObject<PopupInput>;
}

export const PopupInputContext = /* @__PURE__ */ React.createContext<PopupInputValue | null>(null);

/**
 * The mark of one popup root. `change` wraps its `onOpenChange` (the app's handler runs first; a change it cancels marks nothing), `complete` wraps its
 * `onOpenChangeComplete`, and `input` goes on the popup's shell as `data-input`.
 */
export function usePopupInput<D extends ChangeLike>(
  onOpenChange?: (open: boolean, details: D) => void,
  onOpenChangeComplete?: (open: boolean) => void,
): PopupInputValue & {
  change: (open: boolean, details: D) => void;
  complete: (open: boolean) => void;
} {
  const [input, setInput] = React.useState<PopupInput>(undefined);
  const ref = React.useRef<PopupInput>(undefined);
  const parent = React.useContext(PopupInputContext);
  React.useEffect(() => { listenForInput(document); }, []);
  const own = React.useRef({ onOpenChange, onOpenChangeComplete });
  own.current = { onOpenChange, onOpenChangeComplete };
  const change = React.useCallback((open: boolean, details: D) => {
    own.current.onOpenChange?.(open, details);
    if (details.isCanceled) return;
    // The popup's own document is heard too (a popup in a frame), so a later focus-out there is judged by its own last input. Heard from now, that document
    // takes the opening event as its last input (its key or its press has already passed the capture), so its rows read the key that opened them.
    const event = details.event;
    const doc = event ? docOf(event) : null;
    if (event && doc) {
      const state = listenForInput(doc);
      const type = event.type;
      if (/^(pointer|mouse|touch)/.test(type) || (type === "click" && (event as MouseEvent).detail > 0)) state.key = false;
      else if (byKey(event) && !/^(focus|blur)/.test(type)) state.key = true;
    }
    // A submenu that closes with its parent goes as the parent does.
    const next: PopupInput = byKey(details.event, details.reason) || (!open && parent?.ref.current === "key") ? "key" : undefined;
    ref.current = next;
    setInput(next);
  }, [parent]);
  const complete = React.useCallback((open: boolean) => {
    own.current.onOpenChangeComplete?.(open);
    // The transition has finished: the next one is judged on its own.
    ref.current = undefined;
    setInput(undefined);
  }, []);
  return React.useMemo(() => ({ input, ref, change, complete }), [input, change, complete]);
}
