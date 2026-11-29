import { Input as BaseInput } from "@base-ui/react/input";
import * as React from "react";

import { FieldGroupContext, useInRequiredField } from "./field-group";
import { DropRing } from "./drop-ring";
import { carriesFiles, useInputOff } from "./file-field";
import type { FileInputProps } from "./file-input";
import { fullWords, viewOf } from "./file-queue";
import type { FileQueue } from "./file-queue";
import { StatusLine } from "./filter-result";
import { PlusGlyph } from "./glyphs/plus";
import { Icon } from "./icon";
import { join } from "./utils";
import { useJoinedRef } from "./wait";

export interface FileDropProps extends Omit<FileInputProps, "multiple" | "controlSize" | "onValueChange" | "chooseLabel" | "emptyLabel" | "clearLabel" | "filesLabel" | "formatSize"> {
  /** The set this surface writes into its input: `useFileQueue`'s. One surface a queue; a second is ignored (development warns). */
  queue: FileQueue;
  /** The first line while a drag that carries files is over the surface. Default "Drop to add them". */
  releaseLabel?: string;
  /** The second line under a drag. Default "They join the list below". */
  releaseHint?: string;
  /** The first line while the set is full. Default (n) => "12 files added", from the queue's noun. */
  fullLabel?: (count: number) => string;
  /** The second line while full. Default "Remove one to add another". */
  fullHint?: string;
  /** While the surface is mounted, a file dropped beside it on the page is refused, so it never opens in the tab and loses the form. Default true. */
  guardPage?: boolean;
}

declare const process: { env: { NODE_ENV?: string } };

let warnedNoHint = false;

// The page guard, counted across surfaces: added with the first guarded surface and removed with the last. Declared here, run only from an effect.
let guards = 0;

/** A file dropped beside every drop target: refused, so the page keeps the form. Only a drag that carries files, that nobody has handled, and that is not over an enabled file input (the browser's own drop target, ours or anyone's, in a shadow root or not). */
function guardMiss(event: DragEvent) {
  if (event.defaultPrevented || !carriesFiles(event)) return;
  // The event's own path, not its target: at the document a drag inside a shadow root is retargeted to the host, so the input it is over is found on the
  // path. Effectively enabled: an input in a disabled fieldset is not `disabled` itself but matches :disabled.
  for (const node of event.composedPath()) {
    if (node instanceof HTMLInputElement && node.type === "file" && !node.matches(":disabled")) return;
  }
  event.preventDefault();
  // Canceling alone would make the whole page look like a target: the cursor says the page takes no drop.
  if (event.dataTransfer) event.dataTransfer.dropEffect = "none";
}

function useGuard(on: boolean) {
  React.useEffect(() => {
    if (!on) return undefined;
    guards += 1;
    if (guards === 1) {
      document.addEventListener("dragover", guardMiss);
      document.addEventListener("drop", guardMiss);
    }
    return () => {
      guards -= 1;
      if (guards === 0) {
        document.removeEventListener("dragover", guardMiss);
        document.removeEventListener("drop", guardMiss);
      }
    };
  }, [on]);
}

/**
 * A drop surface (blocks H3; the owner's picks, 29 Nov): `FileInput`'s box drawn tall around one centred plus, with no words at rest, so the field's hint says
 * what it takes ("Choose or drop files. Up to 10 MB each."); under a drag the plus gives way to two lines and the edge turns to the quiet dash; full, to
 * the full words. Its native input covers the surface unseen and
 * stays the control: the one tab stop, the label's target, the keyboard path (Enter or Space opens the chooser) and the drop target, always `multiple`. It
 * is the one part that writes `input.files`: a pick or a drop is read as an addition at the input's own `input` event (in the capture phase, on this root),
 * checked, and the whole set written back before any bubbling listener for `input` or `change` runs, so every handler and the form see the set and never a
 * refused file. A capture-phase listener for either event on an ancestor (React's `onInputCapture`, `onChangeCapture`) runs first and sees the browser's
 * batch. Full, it stays in the tab order and opens nothing; disabled, it takes nothing. No Clear: the rows remove.
 */
export function FileDrop({
  queue,
  releaseLabel,
  releaseHint,
  fullLabel,
  fullHint = "Remove one to add another",
  guardPage = true,
  className,
  style,
  required,
  disabled,
  accept,
  onClick,
  ref,
  ...props
}: FileDropProps) {
  const view = viewOf(queue);
  const inRequiredField = useInRequiredField();
  const root = React.useRef<HTMLSpanElement | null>(null);
  const input = React.useRef<HTMLInputElement | null>(null);
  const [drag, setDrag] = React.useState(false);
  const [ignored, setIgnored] = React.useState(false);
  const token = React.useRef({});
  const fullId = React.useId();
  const binding = view?.binding;
  const inputOff = useInputOff(input);
  const joinedRef = useJoinedRef(ref, input);
  const off = Boolean(disabled) || inputOff;
  const full = Boolean(view?.full);
  useGuard(guardPage && !ignored);

  // The binding: this surface's input is the one the set is written into, read at `input` (the browser's order is `input`, then `change`) and at a
  // `change` with no `input` before it; files it already holds (a pick before hydration, a restored page) join through the same checks. A second surface
  // on the same queue is refused here and publishes nothing (not its `accept`, not its disabled state). The form's reset and submit are read from the
  // input's tree and matched against the input's form when they fire, so a `form` attribute that changes is followed.
  React.useLayoutEffect(() => {
    const element = input.current;
    const host = root.current;
    const by = token.current;
    if (!binding || !element || !host || ignored) return undefined;
    if (!binding.claim(by, element)) {
      if (process.env.NODE_ENV !== "production") console.warn("Basalt FileDrop: this queue is already bound to another FileDrop; this one is ignored (one surface a queue)");
      setIgnored(true);
      return undefined;
    }
    binding.setAccept(by, accept);
    const onInput = (event: Event) => { if (event.target === element) binding.reconcile("input"); };
    const onChange = (event: Event) => { if (event.target === element) binding.reconcile("change"); };
    host.addEventListener("input", onInput, true);
    host.addEventListener("change", onChange, true);
    // The form's reset and submit, heard on the input's own tree (the document, or the shadow root it is in: neither event leaves its tree) and matched
    // against the input's form when they fire. Added before the files already in the input are adopted, so an app that resets the form from `onAdd` is heard.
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
  const line = React.useRef<HTMLSpanElement | null>(null);
  React.useEffect(() => {
    const region = line.current;
    if (!binding || !region || ignored) return undefined;
    const watch = new MutationObserver(() => binding.delivered(region.textContent ?? ""));
    watch.observe(region, { childList: true, characterData: true, subtree: true });
    return () => watch.disconnect();
  }, [binding, ignored]);

  // A plus alone tells a sighted reader too little: the field's hint says what the surface takes. Development warns once when the input has no description.
  // On a first mount Base UI links the Field's description to the input only after this effect has run (the description registers its id in a layout
  // effect whose update renders later), so the Field's own description id is read from Basalt's field context, beside any `aria-describedby` the input
  // already carries (a caller's own). Ids are looked up in the input's root, so a drop inside a shadow root finds its hint.
  const fieldDescription = React.useContext(FieldGroupContext)?.descriptionId;
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" || warnedNoHint || ignored) return;
    const element = input.current;
    if (!element) return;
    const root = element.getRootNode() as Document | ShadowRoot;
    const ids = (element.getAttribute("aria-describedby") ?? "").split(/\s+/).filter((id) => id && id !== fullId);
    if (fieldDescription) ids.push(fieldDescription);
    const said = ids.some((id) => ((root.getElementById ? root.getElementById(id) : element.ownerDocument.getElementById(id))?.textContent ?? "").trim());
    if (!said) {
      warnedNoHint = true;
      console.warn("Basalt FileDrop: the surface draws a plus and no words at rest, so give its Field a description that says what it takes (\"Choose or drop files. Up to 10 MB each.\")");
    }
  }, [fullId, ignored, fieldDescription]);

  if (!view) {
    if (process.env.NODE_ENV !== "production") console.warn("Basalt FileDrop: `queue` is not a queue from useFileQueue");
    return null;
  }
  if (ignored) return null;

  const one = view.maxFiles === 1;
  const release = [releaseLabel ?? (one ? "Drop to add it" : "Drop to add them"), releaseHint ?? (one ? "It joins the list below" : "They join the list below")];
  const fullWordsNow = [fullLabel ? fullLabel(queue.entries.length) : fullWords(queue.entries.length, view.noun), fullHint];
  // A surface that is off or full answers a drag with no drop effect and takes no drop.
  const blocked = off || full;
  const dragIn = (event: React.DragEvent<HTMLSpanElement>) => {
    if (!carriesFiles(event)) return;
    if (blocked) {
      event.preventDefault();
      event.dataTransfer.dropEffect = "none";
      return;
    }
    setDrag(true);
  };
  const describedBy = join(props["aria-describedby"], full ? fullId : undefined) || undefined;
  const words = (lines: readonly string[], state: "release" | "full") => (
    <span className="basalt-file-drop-words" data-for={state}>
      <span className="basalt-file-drop-line" data-line="1">{lines[0]}</span>
      <span className="basalt-file-drop-line" data-line="2">{lines[1]}</span>
    </span>
  );
  return (
    <span
      ref={root}
      className={join("basalt-input basalt-file-input basalt-file-drop", typeof className === "string" ? className : undefined)}
      style={typeof style === "object" ? style : undefined}
      data-drag={drag && !blocked ? "" : undefined}
      data-full={full ? "" : undefined}
      data-disabled={off ? "" : undefined}
      onDragEnter={dragIn}
      onDragOver={dragIn}
      onDragLeave={() => setDrag(false)}
      // After a drop the browser sends no dragleave, so the look is reset here. The drop itself is the browser's: it puts the batch in the input and fires
      // `input`, which the binding reads. Only a blocked surface cancels it.
      onDrop={(event: React.DragEvent<HTMLSpanElement>) => {
        if (blocked && carriesFiles(event)) {
          event.preventDefault();
          event.dataTransfer.dropEffect = "none";
        }
        setDrag(false);
      }}
    >
      <BaseInput
        {...props}
        ref={joinedRef}
        type="file"
        multiple
        accept={accept}
        disabled={disabled}
        required={required ?? (inRequiredField || undefined)}
        aria-disabled={full ? true : props["aria-disabled"]}
        aria-describedby={describedBy}
        className={typeof className === "function" ? (state) => join("basalt-file-input-native", className(state)) : "basalt-file-input-native"}
        style={typeof style === "function" ? style : undefined}
        // While full a press, Enter, Space and the label open no chooser: the click is canceled, and the input keeps its place in the tab order.
        onClick={(event: React.MouseEvent<HTMLInputElement>) => {
          if (full) event.preventDefault();
          onClick?.(event);
        }}
        onBlur={(event: React.FocusEvent<HTMLInputElement>) => {
          props.onBlur?.(event);
          setDrag(false);
        }}
      />
      {/* One centred cell holding three things, one shown: the plus at rest, the release words under a drag, the full words when full. The field's hint
          says what the surface takes. */}
      <span className="basalt-file-drop-face" aria-hidden="true">
        <span className="basalt-file-drop-plus" data-for="rest"><Icon icon={PlusGlyph} size={24} /></span>
        {words(release, "release")}
        {words(fullWordsNow, "full")}
      </span>
      <DropRing />
      {/* The face is hidden from assistive technology, so the full words describe the input, ahead of the field's hint or error. */}
      <span id={fullId} hidden>{`${fullWordsNow[0]}. ${fullWordsNow[1]}.`}</span>
      <StatusLine ref={line} sendId={view.said.id}>{view.said.text}</StatusLine>
    </span>
  );
}
