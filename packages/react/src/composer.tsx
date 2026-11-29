import * as React from "react";

import { IconButton } from "./button";
import { ComposerBandContext } from "./composer-context";
import type { ComposerBand } from "./composer-context";
import type { ComposerTrayImage, ComposerTrayWords } from "./composer-tray";
import type { TooltipProps } from "./display";
import { EARLY_ATTRIBUTE, readEarlyTextarea, restoreSelection } from "./early-text";
import { TextareaControl, useFitToText } from "./feedback";
import { FieldGroupContext } from "./field-group";
import { carriesFiles, useInputOff } from "./file-field";
import type { FileEntry, FileQueue } from "./file-queue";
import { useQueueInput } from "./file-queue-input";
import { useFieldsetDisabled } from "./fieldset-context";
import { StatusLine } from "./filter-result";
import { ArrowUpGlyph } from "./glyphs/arrow-up";
import { isComposingKey, useApplePlatform } from "./keyboard";
import { outOfCardForm } from "./layers";
import { isModKey } from "./platform";
import { ariaShortcut, shortcutKeys } from "./shortcut";
import { isThenable, useJoinedRef } from "./wait";
import { join } from "./utils";

// The composer (cimip-gaps-2, B3): where a person writes a message. A field with no visible label (its accessible name is `label`), the
// send action at the row's end, the app's own second actions at its start, and a status line under it (who is typing) that is always one
// line tall, so nothing moves when someone starts. The field grows with its text to `maxRows`, then scrolls. Enter sends (Shift+Enter is a
// new line), or Mod+Enter where `sendKey` says so; a key and a press are one send: the key presses the button, so the button's own wait
// (`waitForAnswer`) guards both and a second Enter while a message is out sends nothing. Nothing here runs at import.

type TrayModule = typeof import("./composer-tray");

// The tray's glyphs, its IconButtons and their morph engine arrive with the first composer that has a queue, not with the import: a composer that carries
// no files never loads them.
let trayChunk: Promise<TrayModule> | undefined;

function loadTray() {
  // A rejected promise is never kept, so the next attempt asks for the chunk again.
  trayChunk ??= import("./composer-tray").catch((error) => {
    trayChunk = undefined;
    throw error;
  });
  return trayChunk;
}

/** The tray's component once its chunk has loaded, asked for as soon as a composer has a queue; after a failed load, asked again when the set changes. */
function useTray(wanted: boolean, count: number): TrayModule["ComposerTray"] | null {
  const [Tray, setTray] = React.useState<TrayModule["ComposerTray"] | null>(null);
  React.useEffect(() => {
    if (!wanted || Tray) return undefined;
    let live = true;
    loadTray().then((module) => { if (live) setTray(() => module.ComposerTray); }, () => {});
    return () => { live = false; };
  }, [wanted, Tray, count]);
  return Tray;
}

// Send's tooltip, on demand: Base UI's tooltip and its positioning are most of a tooltip's cost, so the composer's own import stays as it was and the
// tooltip arrives once a composer has mounted (the rail's tooltip module, which is Tooltip alone). Until it is there Send stands alone, its key already on
// it as aria-keyshortcuts. Wrapping Send in the tooltip mounts a new button, so the swap waits while Send has focus or a send is out (a busy button
// that remounted would forget its wait and could send twice). Nothing runs when the module loads.
type TipComponent = React.ComponentType<TooltipProps>;
let tipChunk: Promise<TipComponent> | undefined;
function loadTip() {
  tipChunk ??= import("./rail-tooltip").then((module) => module.RailTooltip as TipComponent, (error) => {
    tipChunk = undefined;
    throw error;
  });
  return tipChunk;
}
function useSendTip(send: React.RefObject<HTMLButtonElement | null>): TipComponent | null {
  const [Tip, setTip] = React.useState<TipComponent | null>(null);
  React.useEffect(() => {
    let live = true;
    let timer = 0;
    loadTip().then((loaded) => {
      const swap = () => {
        if (!live) return;
        const button = send.current;
        if (button && (button === document.activeElement || button.getAttribute("aria-busy") === "true")) {
          timer = window.setTimeout(swap, 250);
          return;
        }
        setTip(() => loaded);
      };
      swap();
    }, () => {});
    return () => { live = false; window.clearTimeout(timer); };
  }, [send]);
  return Tip;
}

export interface ComposerProps extends Omit<React.ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  /** The field's accessible name ("Message the team", "Reply to Ana"). There is no visible label: say where the message goes in `placeholder` too. */
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Sends the message (trimmed of its outer space). Return a promise and the send waits for it: Send is busy and a second send does nothing until
   * it settles. On success the field is cleared, unless the text was changed meanwhile; return `false` (or resolve to it) to keep the text. A
   * rejection keeps the text and is passed on, as a button's is. With a `queue`, `files` are the files in it that have not failed (a message may be
   * files alone, with empty text); the queue is the app's, so the app clears it, or not, when its send is done.
   */
  onSend: (value: string, files: readonly FileEntry[]) => unknown;
  /** Which key sends from the field. "Enter" (Shift+Enter is a new line), or "Mod+Enter" (⌘↵ on Apple's systems, Ctrl+Enter elsewhere). Either is named in Send's tooltip and its `aria-keyshortcuts`, never as chips beside it. Default "Enter". */
  sendKey?: "Enter" | "Mod+Enter";
  /** Send's name and its tooltip's words (Send is an icon button, the core arrow up). Default "Send". */
  sendLabel?: string;
  /** Wait for a promise `onSend` returns. Default true. */
  waitForAnswer?: boolean;
  placeholder?: string;
  /** Lines the field shows when empty. Default 2, the textarea's own least. */
  rows?: number;
  /** Lines it grows to with its text before it scrolls. Default 8. */
  maxRows?: number;
  /**
   * The app's other actions, at the start of the row under the field: an attach button, a format toggle. Send is always the row's last. The first,
   * when it is a ghost control, takes `edge="start"`: its glyph goes on the text's start line, hung into the frame's own padding, the room the composer
   * says it has (take A′, item 5).
   */
  actions?: React.ReactNode;
  /**
   * Who is typing (`typingStatus`), a draft saved: in the actions row after the app's actions, on a row of its own under them when its words do not fit
   * beside them. A polite live region, always mounted; with no status no line is held. It is spoken while the reader is writing (`statusLive`).
   */
  status?: React.ReactNode;
  /**
   * When a change of `status` is spoken. `"focus"` (the default): while the field has focus, so "Ana is typing" reaches the person who is
   * writing and not one reading the page around it. `"always"`: whenever it changes, for a status every reader needs. `"off"`:
   * never; the line is still there to read.
   */
  statusLive?: "focus" | "always" | "off";
  /**
   * Names in the field: render the picker for the composer's field, `(field) => <MentionPicker field={field} options={people} />`. The app imports
   * `MentionPicker` itself, so a composer without names never carries it.
   */
  mentions?: (field: React.RefObject<HTMLTextAreaElement | null>) => React.ReactNode;
  disabled?: boolean;
  /**
   * The files the message will carry (the chat round, 2.7): a `useFileQueue`, drawn as a tray above the text inside the frame. An image is a 64px tile
   * (Preview, or Retry when it failed) and any other file a chip; each has Remove. The composer holds the queue's input (one surface a queue, so no
   * `FileDrop` holds it too): files pasted into the text or dropped on the frame join it, and the app's attach action opens its chooser through
   * `fileInputRef`. Send is enabled with text, or with a file that has not failed.
   */
  queue?: FileQueue;
  /** The types the queue's input takes, as the input's `accept` ("image/*,.pdf"). */
  accept?: string;
  /** The queue's input (hidden): the app's attach action calls its `click()` to open the chooser. */
  fileInputRef?: React.Ref<HTMLInputElement>;
  /** Names the tray's list. Default "Attached files", from the queue's noun. */
  trayLabel?: string;
  /** The tray's words and names (Preview, Retry, Remove, the states, a file's kind). */
  trayWords?: ComposerTrayWords;
  /** Opens the app's viewer from a ready tile: the image's object URL and its own size, read from the image, and the tile, for focus to return to. No Preview without it. */
  onPreview?: (entry: FileEntry, image: ComposerTrayImage, opener: HTMLButtonElement) => void;
  /** Called after Retry on a failed tile or chip: the entry is already `waiting` with no error, and focus is on its Remove. No Retry without it. */
  onRetry?: (entry: FileEntry) => void;
  /**
   * What the text is for while it is not a new message: a `ComposerContext` ("Editing message" and its time, or a reply and one line of the words it
   * answers), a band across the frame's top. Its Cancel and Esc in the text end it.
   */
  context?: React.ReactNode;
  /** The field's element. */
  inputRef?: React.Ref<HTMLTextAreaElement>;
  /** More for the field: `name`, `maxLength`, `autoFocus`, `id`, its own key handler (which sees `defaultPrevented` on a key the composer used). */
  textareaProps?: Omit<React.ComponentProps<"textarea">, "value" | "defaultValue" | "rows" | "placeholder" | "disabled" | "aria-label" | "className" | "ref">;
}

/**
 * A message field with its send action, in one frame (take A′, item 5): the frame is the field (its edge, its fill, its ring while the text has focus),
 * and the text, the actions and Send sit inside it with no second box. A press on the frame's own padding puts the caret in the text. The field has an accessible name and no visible label; it grows with its text up to `maxRows` and
 * then scrolls. The row under it holds the app's `actions`, the `status` (a polite live region while the field has focus) and Send (primary, the row's last). A key sends by pressing Send, so a send is guarded by the button's own wait. With `mentions`, the
 * trigger opens a picker of names while focus stays in the field.
 */
export function Composer({ label, value, defaultValue = "", onValueChange, onSend, sendKey = "Enter", sendLabel = "Send", waitForAnswer = true, placeholder, rows = 2, maxRows = 8, actions, status, statusLive = "focus", mentions, disabled = false, queue, accept, fileInputRef, trayLabel, trayWords, onPreview, onRetry, context, inputRef, textareaProps, className, style, ref, ...props }: ComposerProps) {
  // Text typed into a server-rendered composer before it hydrated (m3 F11): read during this first render, before hydration writes the server's text
  // back, so the field is given what the person typed (a replaced draft, or one they cleared) and keeps its selection.
  const earlyId = React.useId();
  const [early] = React.useState(() => readEarlyTextarea(earlyId));
  const [adopting, setAdopting] = React.useState(early !== null);
  const [inner, setInner] = React.useState(early ? early.text : defaultValue);
  const text = value !== undefined ? (adopting && early ? early.text : value) : inner;
  const own = React.useRef<HTMLTextAreaElement | null>(null);
  const joined = useJoinedRef(inputRef, own);
  const send = React.useRef<HTMLButtonElement | null>(null);
  // The text's own state decides what the composer does, not only its own prop (Astra's second review of PR 3): a disabled Field, or Basalt's disabled
  // Fieldset, disables the text, so Send is disabled with it. A native <fieldset disabled> is not in React's context; the text matches :disabled under
  // it, read at the moment of a key or a press (its native Send button is disabled by the fieldset already).
  const fieldDisabled = React.useContext(FieldGroupContext)?.disabled ?? false;
  const fieldsetDisabled = useFieldsetDisabled();
  const off = disabled || fieldDisabled || fieldsetDisabled;
  const textOff = () => off || (own.current !== null && own.current.matches(":disabled, [data-disabled]"));
  const latest = React.useRef(text);
  latest.current = text;
  // The queue's input (the chat round, 2.7): hidden, bound as a FileDrop binds its own, so a pick, a paste and a drop are one path through the queue's checks.
  const root = React.useRef<HTMLDivElement | null>(null);
  const joinedRoot = useJoinedRef(ref, root);
  const files = React.useRef<HTMLInputElement | null>(null);
  const joinedFiles = useJoinedRef(fileInputRef, files);
  const filesOff = useInputOff(files);
  const { view, ignored, line } = useQueueInput(queue, files, root, accept, off || filesOff, "Composer");
  const tray = queue && view && !ignored ? queue : undefined;
  // What a send carries besides its text: every file that has not failed. Send is enabled by one of them, with or without text.
  const carried = tray ? tray.entries.filter((entry) => entry.state !== "failed") : [];
  const Tray = useTray(tray !== undefined, tray?.entries.length ?? 0);
  const carriedRef = React.useRef(carried);
  carriedRef.current = carried;
  // The context band (B6): its words describe the text, and its cancel answers Esc there.
  const [band, setBand] = React.useState<{ describedBy: string; cancel: (() => void) | undefined } | null>(null);
  const bandValue = React.useMemo<ComposerBand>(() => ({ register: setBand, focusText: () => own.current?.focus() }), []);
  // Send is drawn as the server drew it until the hydrating commit is over (its own attributes must match), and from the text after.
  const empty = (adopting ? (value !== undefined ? value : defaultValue) : text).trim() === "" && carried.length === 0;
  // Whether the field has focus: the status is spoken only then, by default.
  const [writing, setWriting] = React.useState(false);
  const live = statusLive === "always" || (statusLive === "focus" && writing);
  const min = Math.max(1, rows);
  const max = Math.max(min, maxRows);

  const change = (next: string) => {
    if (value === undefined) setInner(next);
    onValueChange?.(next);
  };
  // Cleared only if the field still holds what was sent: words typed while it was out stay.
  const sent = (what: string, kept: unknown) => {
    if (kept === false || latest.current !== what) return;
    change("");
  };
  const press = () => {
    const what = latest.current;
    const message = what.trim();
    const carriedNow = carriedRef.current;
    if ((!message && !carriedNow.length) || textOff()) return undefined;
    const result = onSend(message, carriedNow);
    const back = () => { if (document.activeElement === send.current) own.current?.focus(); };
    if (waitForAnswer && isThenable(result)) {
      return Promise.resolve(result).then((kept) => { sent(what, kept); back(); });
    }
    if (isThenable(result)) {
      // Not waited for: each send runs, and the text goes when it is answered.
      void Promise.resolve(result).then((kept) => sent(what, kept), () => {});
      return undefined;
    }
    sent(what, result);
    back();
    return undefined;
  };

  // The field grows with its text where the browser can size it (field-sizing); elsewhere it is measured, within the same bounds (Textarea's own measure).
  useFitToText(own, true, text);
  // A controlled composer tells the app of the early text once (once under Strict Mode too); from then on the app's value is shown, as its state is its own.
  const told = React.useRef(false);
  React.useLayoutEffect(() => {
    if (!early || told.current) return;
    told.current = true;
    if (value !== undefined) onValueChange?.(early.text);
    setAdopting(false);
    restoreSelection(own.current, early);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, at mount
  }, []);

  // Files pasted into the text, or dropped on the frame, join the queue as a pick does: written into its input, which sends one bubbling `change` that the
  // binding reads as an addition (the queue's checks, its refusals and its line all apply). A pasted image keeps its own size: nothing here sizes it.
  const addFiles = (list: FileList | null | undefined) => {
    const input = files.current;
    if (!tray || !input || !list || !list.length || textOff() || input.matches(":disabled")) return false;
    try {
      const transfer = new DataTransfer();
      for (const file of Array.from(list)) transfer.items.add(file);
      input.files = transfer.files;
    } catch {
      return false;
    }
    input.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  };
  const onPaste = (event: React.ClipboardEvent<HTMLTextAreaElement>) => {
    textareaProps?.onPaste?.(event);
    if (event.defaultPrevented || !tray) return;
    const pasted = event.clipboardData?.files;
    if (pasted && pasted.length && addFiles(pasted)) event.preventDefault();
  };
  // The first of the app's actions (the attach button), else the text: where focus goes when the tray's last item is removed.
  const firstAction = () => root.current?.querySelector<HTMLElement>(".basalt-composer-extra :is(button, [href], input, select, textarea, [tabindex]):not(:disabled, [tabindex=\"-1\"], [hidden])") ?? own.current;

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    textareaProps?.onKeyDown?.(event);
    if (event.defaultPrevented || isComposingKey(event.nativeEvent)) return;
    // Esc ends the context (an edit, a reply). The Esc is the band's: a dialog round the composer stays open (a mention picker's own Esc is taken first).
    if (event.key === "Escape" && band?.cancel && !event.shiftKey && !event.altKey && !event.metaKey && !event.ctrlKey) {
      event.preventDefault();
      // Native, not React's alone: a Dialog, Sheet or Popover round the composer listens for Esc on the document, and only the native event reaches it.
      event.nativeEvent.stopPropagation();
      event.stopPropagation();
      band.cancel();
      return;
    }
    if (event.key !== "Enter") return;
    const sends = sendKey === "Enter" ? !event.shiftKey && !event.altKey : isModKey(event.nativeEvent) && !event.shiftKey && !event.altKey;
    if (!sends || textOff()) return;
    event.preventDefault();
    // The key presses Send, so the button's wait is the one guard for both.
    send.current?.click();
  };

  // Send is a square primary icon button, the core arrow up, named by `sendLabel` (the owner's pick, 29 Nov: Build C). Its key is in its tooltip in both
  // modes ("Send ⌘↵", "Send Enter"), never chips beside it; the tooltip writes `aria-keyshortcuts` on it.
  const apple = useApplePlatform();
  const Tip = useSendTip(send);
  const sendButton = (
    <IconButton
      ref={send}
      variant="primary"
      icon={ArrowUpGlyph}
      label={sendLabel}
      disabled={off || empty}
      waitForAnswer={waitForAnswer}
      onClick={press}
      // A press keeps focus (and a phone's keyboard) in the field.
      onMouseDown={(event) => { if (document.activeElement === own.current) event.preventDefault(); }}
      aria-keyshortcuts={ariaShortcut(shortcutKeys(sendKey, apple, true))}
      className="basalt-composer-send"
    />
  );
  const button = Tip ? <Tip content={sendLabel} shortcut={sendKey}>{sendButton}</Tip> : sendButton;
  // A composer resets the card's form (take A′, item 2): what it holds takes the size it takes outside a card (Send and the app's actions at their own sizes: md on a pointer, 44 on touch).
  return outOfCardForm(
    <div
      {...props}
      ref={joinedRoot}
      className={join("basalt-composer", className)}
      style={{ ...style, "--_rows": min, "--_max-rows": max } as React.CSSProperties}
      data-disabled={disabled ? "" : undefined}
      // The frame is the field: a primary press on its own padding (not on the text or an action) puts the caret in the text, as a press on a field's
      // edge does. A secondary, middle or modified press, one the app cancelled, and a text that is disabled (by the composer, a Field or a fieldset, native
      // or Basalt's: its effective :disabled, never its own property alone) are left alone, the browser's default included (Astra's reviews of PR 3).
      onMouseDown={(event) => {
        props.onMouseDown?.(event);
        if (event.defaultPrevented || event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        if (event.target !== event.currentTarget || !own.current || textOff()) return;
        event.preventDefault();
        own.current.focus();
      }}
      // A drag that carries files is taken anywhere on the frame while there is a queue: it joins the queue, and never opens the file in the tab.
      onDragOver={(event) => {
        props.onDragOver?.(event);
        if (event.defaultPrevented || !tray || !carriesFiles(event)) return;
        event.preventDefault();
        event.dataTransfer.dropEffect = textOff() ? "none" : "copy";
      }}
      onDrop={(event) => {
        props.onDrop?.(event);
        if (event.defaultPrevented || !tray || !carriesFiles(event)) return;
        event.preventDefault();
        addFiles(event.dataTransfer.files);
      }}
    >
      {context ? <ComposerBandContext.Provider value={bandValue}>{context}</ComposerBandContext.Provider> : null}
      {tray && view && Tray ? <Tray queue={tray} view={view} label={trayLabel ?? `Attached ${view.noun[1]}`} words={trayWords} onPreview={onPreview} onRetry={onRetry} fallback={firstAction} /> : null}
      <TextareaControl
        {...textareaProps}
        {...{ [EARLY_ATTRIBUTE]: earlyId }}
        ref={joined}
        value={text}
        rows={min}
        maxRows={max}
        // Its height is its text's, and the frame's bottom end corner is Send's: the bare field, its frame's own child, with no resize and no grip (DECISIONS 463).
        resizable={false}
        placeholder={placeholder}
        disabled={disabled}
        aria-label={label}
        {...(band && context ? { "aria-describedby": join(textareaProps?.["aria-describedby"], band.describedBy) } : {})}
        enterKeyHint={sendKey === "Enter" ? "send" : undefined}
        className="basalt-composer-field"
        onChange={(event) => { textareaProps?.onChange?.(event); change(event.currentTarget.value); }}
        onKeyDown={onKeyDown}
        onPaste={onPaste}
        onFocus={(event) => { textareaProps?.onFocus?.(event); setWriting(true); }}
        onBlur={(event) => { textareaProps?.onBlur?.(event); setWriting(false); }}
      />
      {mentions ? mentions(own) : null}
      {queue ? (
        <>
          {/* The queue's input: hidden, out of the tab order, opened by the app's attach action (fileInputRef). The tray is what a reader uses. */}
          <input ref={joinedFiles} type="file" multiple accept={accept} disabled={off} tabIndex={-1} aria-hidden="true" className="basalt-visually-hidden basalt-composer-files" />
          {view && !ignored ? <StatusLine ref={line} sendId={view.said.id}>{view.said.text}</StatusLine> : null}
        </>
      ) : null}
      <div className="basalt-composer-actions">
        {/* The app's actions, then the status, beside them while its words fit and on a row of its own under them when they do not; Send stays on the
            first row. No line is held when there is no status, and the polite region is always mounted (DECISIONS 336, Q4). */}
        <div className="basalt-composer-start">
          {actions ? <div className="basalt-composer-extra">{actions}</div> : null}
          <p className="basalt-composer-status" aria-live={live ? "polite" : "off"}>{status}</p>
        </div>
        {button}
      </div>
    </div>,
  );
}
