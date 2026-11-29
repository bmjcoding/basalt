import * as React from "react";

import { ActionShortcut } from "./action-shortcut";
import { Button } from "./button";
import { TextareaControl, useFitToText } from "./feedback";
import { EARLY_ATTRIBUTE, readEarlyTextarea, restoreSelection } from "./early-text";
import { FieldGroupContext } from "./field-group";
import { useFieldsetDisabled } from "./fieldset-context";
import { isComposingKey } from "./keyboard";
import { outOfCardForm } from "./layers";
import { isModKey } from "./platform";
import { isThenable, useJoinedRef } from "./wait";
import { join } from "./utils";

// The composer (cimip-gaps-2, B3): where a person writes a message. A field with no visible label (its accessible name is `label`), the
// send action at the row's end, the app's own second actions at its start, and a status line under it (who is typing) that is always one
// line tall, so nothing moves when someone starts. The field grows with its text to `maxRows`, then scrolls. Enter sends (Shift+Enter is a
// new line), or Mod+Enter where `sendKey` says so; a key and a press are one send: the key presses the button, so the button's own wait
// (`waitForAnswer`) guards both and a second Enter while a message is out sends nothing. Nothing here runs at import.

export interface ComposerProps extends Omit<React.ComponentProps<"div">, "onChange" | "defaultValue" | "children"> {
  /** The field's accessible name ("Message the team", "Reply to Ana"). There is no visible label: say where the message goes in `placeholder` too. */
  label: string;
  value?: string;
  defaultValue?: string;
  onValueChange?: (value: string) => void;
  /**
   * Sends the message (trimmed of its outer space). Return a promise and the send waits for it: Send is busy and a second send does nothing until
   * it settles. On success the field is cleared, unless the text was changed meanwhile; return `false` (or resolve to it) to keep the text. A
   * rejection keeps the text and is passed on, as a button's is.
   */
  onSend: (value: string) => unknown;
  /** Which key sends from the field. "Enter" (Shift+Enter is a new line), or "Mod+Enter" (⌘↵ on Apple's systems, Ctrl+Enter elsewhere), shown as chips beside Send. Default "Enter". */
  sendKey?: "Enter" | "Mod+Enter";
  /** Send's words. Default "Send". */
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
export function Composer({ label, value, defaultValue = "", onValueChange, onSend, sendKey = "Enter", sendLabel = "Send", waitForAnswer = true, placeholder, rows = 2, maxRows = 8, actions, status, statusLive = "focus", mentions, disabled = false, inputRef, textareaProps, className, style, ...props }: ComposerProps) {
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
  // Send is drawn as the server drew it until the hydrating commit is over (its own attributes must match), and from the text after.
  const empty = (adopting ? (value !== undefined ? value : defaultValue) : text).trim() === "";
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
    if (!message || textOff()) return undefined;
    const result = onSend(message);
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

  const onKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    textareaProps?.onKeyDown?.(event);
    if (event.defaultPrevented || event.key !== "Enter" || isComposingKey(event.nativeEvent)) return;
    const sends = sendKey === "Enter" ? !event.shiftKey && !event.altKey : isModKey(event.nativeEvent) && !event.shiftKey && !event.altKey;
    if (!sends || textOff()) return;
    event.preventDefault();
    // The key presses Send, so the button's wait is the one guard for both.
    send.current?.click();
  };

  const button = (
    <Button
      ref={send}
      variant="primary"
      disabled={off || empty}
      waitForAnswer={waitForAnswer}
      onClick={press}
      // A press keeps focus (and a phone's keyboard) in the field.
      onMouseDown={(event) => { if (document.activeElement === own.current) event.preventDefault(); }}
      aria-keyshortcuts={sendKey === "Enter" ? "Enter" : undefined}
      className="basalt-composer-send"
    >
      {sendLabel}
    </Button>
  );
  // A composer resets the card's form (take A′, item 2): what it holds takes the size it takes outside a card (Send at md, the app's actions as written).
  return outOfCardForm(
    <div
      {...props}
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
    >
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
        enterKeyHint={sendKey === "Enter" ? "send" : undefined}
        className="basalt-composer-field"
        onChange={(event) => { textareaProps?.onChange?.(event); change(event.currentTarget.value); }}
        onKeyDown={onKeyDown}
        onFocus={(event) => { textareaProps?.onFocus?.(event); setWriting(true); }}
        onBlur={(event) => { textareaProps?.onBlur?.(event); setWriting(false); }}
      />
      {mentions ? mentions(own) : null}
      <div className="basalt-composer-actions">
        {/* The app's actions, then the status, beside them while its words fit and on a row of its own under them when they do not; Send stays on the
            first row. No line is held when there is no status, and the polite region is always mounted (DECISIONS 336, Q4). */}
        <div className="basalt-composer-start">
          {actions ? <div className="basalt-composer-extra">{actions}</div> : null}
          <p className="basalt-composer-status" aria-live={live ? "polite" : "off"}>{status}</p>
        </div>
        {sendKey === "Mod+Enter" ? <ActionShortcut shortcut="Mod+Enter" className="basalt-composer-send-group">{button}</ActionShortcut> : button}
      </div>
    </div>,
  );
}
