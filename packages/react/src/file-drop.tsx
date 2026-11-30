import { Input as BaseInput } from "@base-ui/react/input";
import * as React from "react";

import { FieldGroupContext, useInRequiredField } from "./field-group";
import { DropRing } from "./drop-ring";
import { FileFormValue, carriesFiles, useInputOff } from "./file-field";
import type { FileInputProps } from "./file-input";
import { fullWords } from "./file-queue";
import { useQueueInput } from "./file-queue-input";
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
  const inRequiredField = useInRequiredField();
  const root = React.useRef<HTMLSpanElement | null>(null);
  const input = React.useRef<HTMLInputElement | null>(null);
  const [drag, setDrag] = React.useState(false);
  const fullId = React.useId();
  const inputOff = useInputOff(input);
  const joinedRef = useJoinedRef(ref, input);
  const off = Boolean(disabled) || inputOff;
  // The binding (file-queue-input.ts): this surface's input is the one the set is written into; a second surface on the same queue is ignored.
  const { view, ignored, line } = useQueueInput(queue, input, root, accept, off, "FileDrop");
  const full = Boolean(view?.full);
  useGuard(guardPage && !ignored);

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
        } else if (!blocked && carriesFiles(event) && !event.defaultPrevented) {
          // Chromium does a file input's own drop only in the document's tree: inside a shadow root the drop reaches the input and no file joins. There
          // the surface does what the browser does in the document: the batch is put in the input, then `input` and `change`, which the binding reads.
          const element = input.current;
          if (element && element.getRootNode() instanceof ShadowRoot && event.dataTransfer.files.length > 0) {
            event.preventDefault();
            element.files = event.dataTransfer.files;
            element.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
            element.dispatchEvent(new Event("change", { bubbles: true }));
          }
        }
        setDrag(false);
      }}
    >
      <FileFormValue input={input}>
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
      </FileFormValue>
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
