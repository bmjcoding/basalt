import { Accordion as BaseAccordion } from "@base-ui/react/accordion";
import { Field as BaseField } from "@base-ui/react/field";
import { Popover as BasePopover } from "@base-ui/react/popover";
import { Progress as BaseProgress } from "@base-ui/react/progress";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { InfoIcon } from "@phosphor-icons/react/dist/csr/Info";
import { NotchesIcon } from "@phosphor-icons/react/dist/csr/Notches";
import { TerminalWindowIcon } from "@phosphor-icons/react/dist/csr/TerminalWindow";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import { XCircleIcon } from "@phosphor-icons/react/dist/csr/XCircle";
import * as React from "react";

import { ChevronDownGlyph } from "./glyphs/chevron-down";
import { ChevronRightGlyph } from "./glyphs/chevron-right";
import { MinusGlyph } from "./glyphs/minus";
import { PlusGlyph } from "./glyphs/plus";
import { CopyGlyph } from "./glyphs/copy";
import { useCopyResult } from "./copy-result";
import { IconButton } from "./button";
import { CodeLine, CodePrompt, codeLines, codeWords, continues, diffRuns, diffSentence, highlightedLines, highlightSentence, looksLikeDiffHeader, parseDiff } from "./code-lines";
import type { CodeHighlight, CodeLineMark } from "./code-lines";
import { loadFlight } from "./control-icon";
import { Icon } from "./icon";
import { codeLanguageStatus, highlightCode, loadCodeLanguage, MAX_CODE_LENGTH } from "./syntax";
import { blockLanguageMark, isLanguageMarkId, languageMarkName, languageMarkNow, languageMarkUrl, loadLanguageMark } from "./language-marks";
import type { LanguageMark, LanguageMarkId } from "./language-marks";
import type { CodeToken } from "./syntax";
import { inLevel, inPopupLevel, useControlSize, useFloatingLayer, usePanelLevel, usePopupLevel } from "./layers";
import { EDGE_PADDING, KEEP_AXIS, PopupInputContext, usePopupInput } from "./popup-input";
import type { Align, ChangeDetails, FocusTarget, OpenChangeDetails, PartProps, PlacementOffset, PlacementProps, PopoverHandle, PopupActions, Side } from "./types";
import { FadePort, popupName, Portless } from "./fade-port";
import { watchScrollFade } from "./scroll-fade";
import { join, withClass } from "./utils";
import { useInRequiredField } from "./field-group";
import { submitOnModEnter } from "./mod-enter";
import { useJoinedRef, useWriting } from "./wait";
import type { WritingEmpty } from "./wait";
import { usePortalScope } from "./palette-scope";
import { warnRun } from "./run-warn";

/** A block's mark once it has loaded (null until then, and for none), loading it after the first paint if it has not. */
function useLanguageMark(id: LanguageMarkId | undefined): LanguageMark | null {
  const [, setTick] = React.useState(0);
  const now = id ? languageMarkNow(id) : null;
  React.useEffect(() => {
    if (!id || id === "shell" || now) return;
    let live = true;
    loadLanguageMark(id).then((mark) => { if (mark && live) setTick((n) => n + 1); });
    return () => { live = false; };
  }, [id, now]);
  return now;
}

declare const process: { env: { NODE_ENV?: string } };

// ---- Textarea ----

export interface TextareaProps extends Omit<React.ComponentProps<"textarea">, "className"> {
  className?: string;
  /** The lines it shows, and the least it is ever drawn at: with `autosize` the rows it starts at, otherwise the floor of a drag. Default 4. */
  rows?: number;
  /**
   * The field grows with its text, a line at a time, from `rows` to `maxRows`, then scrolls, as `Composer`'s field does; it takes no resize handle,
   * since its height is the text's. Where the browser cannot size a field to its content (`field-sizing`), it is measured, within the same bounds.
   */
  autosize?: boolean;
  /**
   * The most lines it is drawn at before its text scrolls. With `autosize`, the lines it grows to: default 8. Otherwise the cap of a drag on its grip:
   * default 16. Never under `rows`; equal to `rows`, the field cannot be resized and has no grip.
   */
  maxRows?: number;
  /**
   * The reader can make the field taller, between `rows` and `maxRows`, by the browser's own vertical resize, with Basalt's grip drawn over its handle in
   * the bottom end corner (DECISIONS 463). `false`: fixed at `rows`, no grip. Default true; ignored with `autosize`, whose height is its text's.
   */
  resizable?: boolean;
  /**
   * Something else is writing into the field: an agent's draft, a summary written again (DECISIONS 260). It is read-only and `aria-busy` at
   * once, until the writing ends; after 300ms its words dim to secondary ink, its boundary turns dashed and its fill takes the skeleton's calm pulse, for at least 400ms. It is not disabled: the
   * size, the boundary and the focus stay, and nothing moves when it starts or ends. Empty, it shows the pulse alone. Each new `value` is
   * painted as it comes, and an empty `value` while writing keeps the text that was there, so the field never blanks between drafts (`writingEmpty`).
   */
  writing?: boolean;
  /** What an empty `value` shows while `writing`: `"keep"` (the default) keeps the text that was there; `"clear"` shows the field empty, the busy look kept. */
  writingEmpty?: WritingEmpty;
  /**
   * Mod+Enter (⌘↵ on Apple's systems, Ctrl Enter elsewhere) presses the form's action, as a press on it does: its own click handlers, validation and
   * the form's wait apply. Plain Enter stays a new line. With several submit buttons it presses the one an `ActionShortcut shortcut="Mod+Enter"` wraps.
   * Nothing is drawn: say the shortcut with that `ActionShortcut` beside the button. Off by default.
   */
  submitOnModEnter?: boolean;
}

/** Multi-line text. Inside a `Field` it takes the field's label, description and error, and, in a required field, `required`. */
/**
 * Follows a field's text with its height where the browser cannot size a field to its content (`field-sizing: content`): the stylesheet's least and
 * greatest heights bound it, and this sets the height the text needs, on every change of `value`, every keystroke and every change of width. Where the
 * browser can, it does nothing. Shared by `Textarea autosize` and `Composer`.
 * @internal
 */
export function useFitToText(field: React.RefObject<HTMLTextAreaElement | null>, on: boolean, value: unknown) {
  const fitNow = React.useRef<(() => void) | null>(null);
  React.useLayoutEffect(() => {
    const element = field.current;
    if (!on || !element || typeof CSS === "undefined" || CSS.supports("field-sizing", "content")) return undefined;
    // The inline height the field had before it followed its text, given back when it stops (autosize turned off, or the field unmounting).
    const before = element.style.height;
    const fit = () => {
      element.style.height = "auto";
      element.style.height = `${element.scrollHeight + element.offsetHeight - element.clientHeight}px`;
    };
    fitNow.current = fit;
    fit();
    const resize = new ResizeObserver(() => fit());
    resize.observe(element);
    element.addEventListener("input", fit);
    return () => {
      fitNow.current = null;
      resize.disconnect();
      element.removeEventListener("input", fit);
      element.style.height = before;
    };
  }, [field, on]);
  // A new value from the app (no input event): fit again.
  React.useLayoutEffect(() => {
    fitNow.current?.();
  }, [value]);
}

/** The least and the most lines a field is drawn at, and whether the reader can drag between them (not autosize, not fixed, with room). */
function textareaBounds(rows: number, maxRows: number | undefined, autosize: boolean, resizable: boolean) {
  const most = Math.max(rows, maxRows ?? (autosize ? 8 : 16));
  return { most, grip: !autosize && resizable && most > rows };
}

/**
 * The field alone, with no box and no grip: `Textarea` draws it inside its box, and `Composer` draws it as its frame's own child, since its height is its
 * text's and its bottom end corner is Send's.
 * @internal
 */
export function TextareaControl({ className, rows = 4, autosize = false, maxRows, resizable = true, id, name, value, defaultValue, disabled, autoFocus, required, readOnly, writing = false, writingEmpty, submitOnModEnter: modEnter = false, onKeyDown, ref, style, "aria-describedby": describedBy, ...props }: TextareaProps) {
  const own = React.useRef<HTMLTextAreaElement | null>(null);
  const written = useWriting(writing, value, own, writingEmpty);
  const inRequiredField = useInRequiredField();
  // In a card's form its corner is a large field's (take A′, item 2): radius 8, 6 under compact. It names no size of its own.
  const large = useControlSize(undefined) === "lg";
  // The bounds are the stylesheet's, from the rows the component is given: the least it is drawn at and the cap of a drag (or of autosize's growth).
  const { most, grip } = textareaBounds(rows, maxRows, autosize, resizable);
  // A drag writes the field's inline height over the app's own. When the field stops being resizable (fixed, or autosize), the app's height is put back
  // (its `style.height`, or none, so its `blockSize` or the field's rows and text apply again). Before useFitToText, so it never keeps the drag as the height to give back.
  const resizedBefore = React.useRef(grip);
  const authored = style?.height === undefined ? "" : typeof style.height === "number" ? `${style.height}px` : String(style.height);
  React.useLayoutEffect(() => {
    const element = own.current;
    if (resizedBefore.current && !grip && element) element.style.height = authored;
    resizedBefore.current = grip;
  }, [grip, authored]);
  useFitToText(own, autosize, written.value);
  return (
    <BaseField.Control
      id={id}
      name={name}
      // A description of the caller's own (a composer's context band) goes to the control, not the rendered element: Base UI merges it there with the
      // Field's hint and error ids, where the element's own props are merged last and would replace them (Astra's red team of #196).
      aria-describedby={describedBy}
      value={written.value}
      defaultValue={defaultValue}
      disabled={disabled}
      autoFocus={autoFocus}
      required={required ?? (inRequiredField || undefined)}
      readOnly={written.busy || readOnly}
      className={join("basalt-input basalt-textarea", className)}
      render={<textarea rows={rows} data-card-form={large ? "" : undefined} {...props} onKeyDown={modEnter ? (event) => { onKeyDown?.(event); submitOnModEnter(event, written.busy); } : onKeyDown} style={{ "--_rows": rows, "--_max-rows": most, ...style } as React.CSSProperties} ref={useJoinedRef(ref, own)} aria-busy={written.busy ? true : props["aria-busy"]} data-writing={written.shown ? "" : undefined} data-autosize={autosize ? "" : undefined} data-fixed={!autosize && !grip ? "" : undefined} />}
    />
  );
}

export function Textarea({ rows = 4, autosize = false, maxRows, resizable = true, ref, ...props }: TextareaProps) {
  const own = React.useRef<HTMLTextAreaElement | null>(null);
  const box = React.useRef<HTMLSpanElement | null>(null);
  const { most, grip } = textareaBounds(rows, maxRows, autosize, resizable);
  useSpanRoom(box, own, grip);
  // The box is always there, so changing autosize, resizable or maxRows never remounts the field (its text, focus and selection stay). Without a grip it
  // is `display: contents` and the field is laid out as if it were the parent's own child. With one it holds the field and the glyph and draws and clips
  // nothing; the glyph takes no pointer events, so a press on it reaches the browser's handle under it. Not drawn on touch, in print, right to left, or
  // where the browser's own mark cannot be cleared (Firefox).
  return (
    <span ref={box} className="basalt-textarea-box" data-grip={grip ? "" : undefined} style={grip ? ({ "--_rows": rows, "--_max-rows": most } as React.CSSProperties) : undefined}>
      <TextareaControl {...props} rows={rows} autosize={autosize} maxRows={maxRows} resizable={resizable} ref={useJoinedRef(ref, own)} />
      {grip ? <Icon icon={NotchesIcon} slot="resize" size={16} className="basalt-textarea-grip" /> : null}
    </span>
  );
}

/**
 * A spanning cell of a `FormGrid` (DECISIONS 463): its box fills the tracks between its label and its hint and asks for no more, so the grid never sees a
 * drag. A field dragged past the box overflows it downward, and the overflow is written to the cell (`--_fg-grow`), where the last hint track takes it
 * (a spacer, and the field's own hint and error after it): the room opens below the cells beside it, never between a neighbour's label, control and hint.
 * The box's height never depends on the overflow, so the observer cannot loop. Outside a spanning cell it does nothing.
 */
function useSpanRoom(box: React.RefObject<HTMLSpanElement | null>, field: React.RefObject<HTMLTextAreaElement | null>, on: boolean) {
  React.useLayoutEffect(() => {
    const frame = box.current;
    const element = field.current;
    const cell = frame?.parentElement;
    if (!on || !frame || !element || !cell?.hasAttribute("data-span") || typeof ResizeObserver === "undefined") return undefined;
    const write = () => {
      const over = element.getBoundingClientRect().bottom - frame.getBoundingClientRect().bottom;
      if (over > 0.5) cell.style.setProperty("--_fg-grow", `${over}px`);
      else cell.style.removeProperty("--_fg-grow");
    };
    const watch = new ResizeObserver(write);
    watch.observe(frame);
    watch.observe(element);
    write();
    return () => {
      watch.disconnect();
      cell.style.removeProperty("--_fg-grow");
    };
  }, [box, field, on]);
}

// ---- Popover ----

export interface PopoverProps<Payload = unknown> {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: OpenChangeDetails) => void;
  /** Called after the open or close transition has finished. */
  onOpenChangeComplete?: (open: boolean) => void;
  /** Imperative handle: `unmount()` ends a closing animation you ran yourself (call `details.preventUnmountOnClose()` first); `close()` closes. */
  actionsRef?: React.RefObject<PopupActions | null>;
  /** Which trigger the popover belongs to when it has several: the `id` of one `PopoverTrigger`. Use with `open`. */
  triggerId?: string | null;
  defaultTriggerId?: string | null;
  /** `true` locks scroll and makes the page inert; `"trap-focus"` traps focus only. Off by default. */
  modal?: boolean | "trap-focus";
  /**
   * One popover for many triggers: a handle from `createPopoverHandle()`, also given to each `PopoverTrigger`, which may then
   * sit anywhere, outside this `Popover` too.
   */
  handle?: PopoverHandle<Payload>;
  /** Content, or a function of the open trigger's `payload` (`undefined` while no trigger has opened it). */
  children?: React.ReactNode | ((arg: { payload: Payload | undefined }) => React.ReactNode);
}

/** Rich content anchored to a trigger: a short form, details, a confirmation. Esc or an outside click closes it. */
export function Popover<Payload = unknown>({ handle, onOpenChange, onOpenChangeComplete, ...props }: PopoverProps<Payload>) {
  // A key that opens or closes the popover runs no transition; a pointer runs the shipped one (micro-details m4, K8).
  const mark = usePopupInput<OpenChangeDetails>(onOpenChange, onOpenChangeComplete);
  // Our handle is Base UI's, declared with our own type so no declaration of theirs reaches an app.
  return (
    <PopupInputContext.Provider value={mark}>
      <BasePopover.Root<Payload> {...props} onOpenChange={(open, details) => mark.change(open, details as OpenChangeDetails)} onOpenChangeComplete={mark.complete} handle={handle as unknown as BasePopover.Handle<Payload> | undefined} />
    </PopupInputContext.Provider>
  );
}

/**
 * A handle that joins one `Popover` to any number of `PopoverTrigger`s, each with its own `payload`. Make it once, outside
 * render or in a `useRef`/`useState` initialiser, and pass it as `handle` to the `Popover` and to each trigger.
 */
export function createPopoverHandle<Payload = unknown>(): PopoverHandle<Payload> {
  return BasePopover.createHandle<Payload>() as unknown as PopoverHandle<Payload>;
}

export interface PopoverTriggerProps<Payload = unknown> extends PartProps<"button"> {
  /** The popover this trigger opens, when the trigger is not inside it. */
  handle?: PopoverHandle<Payload>;
  /** What the popover's content function receives while this trigger has it open. */
  payload?: Payload;
  nativeButton?: boolean;
  /** Open when hovered, as well as when pressed. */
  openOnHover?: boolean;
  delay?: number;
  closeDelay?: number;
}

export function PopoverTrigger<Payload = unknown>({ className, handle, ...props }: PopoverTriggerProps<Payload>) {
  return <BasePopover.Trigger<Payload> {...props} handle={handle as unknown as BasePopover.Handle<Payload> | undefined} className={withClass("basalt-popover-trigger", className)} />;
}

export interface PopoverContentProps extends PartProps<"div">, PlacementProps {
  side?: Side;
  align?: Align;
  /** Distance from the anchor, in pixels, or a function of the placement. 6 by default. */
  sideOffset?: PlacementOffset;
  /** What receives focus on open: `true` for the first control, `false` for none, an element, or a function that returns one. */
  initialFocus?: FocusTarget;
  finalFocus?: FocusTarget;
}

// A popover stays on the axis it was asked for: below its opener (or above, when that has more room), never beside it. Base UI's
// own default lets a popover taller than the room above and below jump to the opener's side; its dropdowns (Menu, Select,
// Combobox) already stay. The popup then fits the room it has and scrolls inside (`--available-height`). It sits 8px from every
// edge of what is seen (micro-details m4, M3; `KEEP_AXIS` and `EDGE_PADDING` from popup-input.ts).

export function PopoverContent({ side = "bottom", align = "start", sideOffset = 6, anchor, alignOffset, collisionAvoidance, collisionBoundary, collisionPadding, sticky, dir, className, children, ...props }: PopoverContentProps) {
  const portalScope = usePortalScope();
  const layer = useFloatingLayer();
  // CountNames and the notification centre hold their own port, so they draw no second one (cimip-gaps-3 t7).
  const portless = React.useContext(Portless);
  // One level above its opener (floor 1, cap 3).
  const level = usePopupLevel();
  const input = React.useContext(PopupInputContext)?.input;
  return (
    <BasePopover.Portal {...portalScope}>
      <BasePopover.Positioner side={side} align={align} sideOffset={sideOffset} anchor={anchor} alignOffset={alignOffset} collisionAvoidance={collisionAvoidance ?? KEEP_AXIS} collisionBoundary={collisionBoundary} collisionPadding={collisionPadding ?? EDGE_PADDING} sticky={sticky} dir={dir} style={layer} className="basalt-positioner">
        {/* A `dir` given (a portalled popup keeping its opener's direction) places and draws it in that direction; with none, the page's. */}
        <BasePopover.Popup {...props} dir={dir} data-level={level} data-input={input} className={withClass("basalt-popover", className)}>{portless ? inPopupLevel(level, children) : <FadePort className="basalt-popover-scroll" labelledBy={popupName}>{inPopupLevel(level, children)}</FadePort>}</BasePopover.Popup>
      </BasePopover.Positioner>
    </BasePopover.Portal>
  );
}

export function PopoverTitle({ className, ...props }: PartProps<"h2">) {
  return <BasePopover.Title {...props} className={withClass("basalt-popover-title", className)} />;
}

export function PopoverDescription({ className, ...props }: PartProps<"p">) {
  return <BasePopover.Description {...props} className={withClass("basalt-popover-description", className)} />;
}

export interface PopoverCloseProps extends PartProps<"button"> {
  nativeButton?: boolean;
}

export function PopoverClose(props: PopoverCloseProps) {
  return <BasePopover.Close {...props} />;
}

// ---- Callout ----

export type CalloutStatus = "info" | "success" | "warning" | "danger";

const CALLOUT_ICON = { info: InfoIcon, success: CheckCircleIcon, warning: WarningIcon, danger: XCircleIcon } as const;

export interface CalloutProps extends Omit<React.ComponentProps<"div">, "title"> {
  status?: CalloutStatus;
  /** One line saying what's wrong or what to know. */
  title: React.ReactNode;
  /**
   * Draws the title as a heading of this level (`h2` to `h6`), for callouts a reader moves between by heading (findings, updates). It looks the same:
   * the heading takes the title's type. Without it the title is not a heading.
   */
  heading?: 2 | 3 | 4 | 5 | 6;
  /**
   * A fact beside the title: a `Presence`, a `Badge`, a time. It sits after the title on its baseline, `space-2` from it, and goes whole to a line of
   * its own above the body when the two do not fit (only a `meta` wider than the callout itself wraps inside). Plain words in it are 13/18 at 400 in
   * secondary. With `heading`, the heading holds the title alone and `meta` is read after it. The status icon is never replaced.
   */
  meta?: React.ReactNode;
  /** What to do about it. */
  children?: React.ReactNode;
  /** Actions, usually one or two small buttons. */
  actions?: React.ReactNode;
  /**
   * Announce it when it appears: "polite" for information, "assertive" only for an error that
   * blocks the task. Omit for a message present when the page loads.
   */
  live?: "polite" | "assertive";
}

/**
 * An inline message that stays until the situation changes: a warning or error that needs a
 * decision, or information the reader shouldn't miss. Status is the icon's shape and colour plus
 * the words; the surface stays neutral. With no body it is one line (the look port, M4): the icon, the title and `actions` centred on it, the
 * actions at its end, wrapping under the title when the line is too narrow.
 */
export function Callout({ status = "info", title, heading, meta, children, actions, live, className, ...props }: CalloutProps) {
  const level = usePanelLevel();
  const Title = heading ? (`h${heading}` as const) : "div";
  const icon = <Icon icon={CALLOUT_ICON[status]} slot={`status-${status}`} size={16} className="basalt-callout-icon" />;
  const head = meta != null ? (
    <div className="basalt-callout-head">
      <Title className="basalt-callout-title">{title}</Title>
      <div className="basalt-callout-meta">{meta}</div>
    </div>
  ) : <Title className="basalt-callout-title">{title}</Title>;
  return (
    <div
      {...props}
      role={live === "assertive" ? "alert" : live === "polite" ? "status" : undefined}
      data-status={status}
      data-level={level}
      data-line={children ? undefined : ""}
      className={join("basalt-callout", className)}
    >
      {children ? (
        <>
          {icon}
          <div className="basalt-callout-body">
            {head}
            <div className="basalt-callout-text">{inLevel(level, children)}</div>
            {actions ? <div className="basalt-callout-actions">{inLevel(level, actions)}</div> : null}
          </div>
        </>
      ) : (
        // One line (the look port, M4): the icon and the title are one lead, so a wrapped line keeps the icon on the title's line.
        <div className="basalt-callout-line">
          <div className="basalt-callout-lead">{icon}{head}</div>
          {actions ? <div className="basalt-callout-actions">{inLevel(level, actions)}</div> : null}
        </div>
      )}
    </div>
  );
}

// ---- Progress ----

export interface ProgressProps extends Omit<PartProps<"div">, "children"> {
  /** How far along, from `min` to `max`. `null` while the end isn't known. */
  value: number | null;
  min?: number;
  max?: number;
  /** How the value is written, as `Intl.NumberFormat` options. */
  format?: Intl.NumberFormatOptions;
  locale?: string | string[];
  /** The spoken value, e.g. "3 of 5 steps". */
  getAriaValueText?: (formattedValue: string, value: number | null) => string;
  /** What is progressing: "Building image". Required: it names the progress bar. */
  label: React.ReactNode;
  /** Show the value (e.g. 42%) beside the label. */
  showValue?: boolean;
}

/** Progress of a task with a known end. Pass `value={null}` while the end isn't known yet. */
export function Progress({ label, showValue = true, className, ...props }: ProgressProps) {
  return (
    <BaseProgress.Root {...props} className={withClass("basalt-progress", className)}>
      <div className="basalt-progress-head">
        <BaseProgress.Label className="basalt-progress-label">{label}</BaseProgress.Label>
        {showValue ? <BaseProgress.Value className="basalt-progress-value" /> : null}
      </div>
      <BaseProgress.Track className="basalt-progress-track">
        <BaseProgress.Indicator className="basalt-progress-indicator" />
      </BaseProgress.Track>
    </BaseProgress.Root>
  );
}

export { Spinner } from "./spinner";
export type { SpinnerProps, SpinnerVariant } from "./spinner";

// ---- Skeleton ----

export interface SkeletonProps extends React.ComponentProps<"span"> {
  width?: number | string;
  height?: number | string;
  /** "text" rounds like a line of text; "block" like a card or image. */
  shape?: "text" | "block" | "circle";
}

/** A placeholder for content that's loading, in its final size so nothing jumps. Hidden from screen readers: announce loading once, elsewhere. */
export function Skeleton({ width = "100%", height, shape = "text", className, style, ...props }: SkeletonProps) {
  return (
    <span
      {...props}
      aria-hidden="true"
      data-shape={shape}
      className={join("basalt-skeleton", className)}
      style={{ width, height: height ?? (shape === "text" ? "0.8em" : 64), ...style }}
    />
  );
}

// ---- CodeBlock ----

export interface CodeBlockProps {
  /** The code, as text. */
  code: string;
  /** A language or common alias (e.g. "typescript", "tsx", "sh", "swift"). Omit for plain text. */
  language?: string;
  /** A file name or language shown above the code, e.g. "terminal" or "Package.swift". */
  title?: string;
  /**
   * The language's mark before the title (DECISIONS 488): 16px, in its owner's colours, a form for dark grounds and one for light. By default it is the
   * `language`'s (`ts`, `tsx` and `typescript` take TypeScript's; `js`, `jsx` JavaScript's; `py`, `rs`, `css`, `html`, `json`, `yml`, `md` their own;
   * `bash`, `sh`, `zsh`, `shell` take a terminal glyph in secondary ink, DECISIONS 503), never read from the title; a mark id names one (`"react"`);
   * `false` draws none. Read only with `title`; a block with a `prompt` takes none unless it names one. Go, Swift and other languages show the title alone. The mark is hidden from assistive technology and the code region is named with the
   * language in words ("deploy.ts, TypeScript code"). Its 16px seat is in the first frame; the mark paints into it when its module arrives.
   */
  mark?: LanguageMarkId | false;
  /** Show a copy button. On by default. */
  copyable?: boolean;
  /**
   * A shell prompt such as `"$"`. It puts every line in the gutter (16px plus `space-2`), and a line after one that ends in a
   * backslash gets an empty gutter. The prompt is chrome: a selection and a screen reader skip it, and copy takes `code`
   * exactly as given.
   */
  prompt?: string;
  /**
   * Wrap long lines instead of scrolling sideways, so a command can be read whole in a narrow column. Lines break only at a space: each run of
   * characters between spaces is kept whole (a flag, a path, a hyphenated name), and a word longer than the line still scrolls. A wrapped line's
   * continuation is indented 2ch (beside a prompt, it starts at the text's edge), so it never reads as a new line. Copy is unchanged.
   */
  wrap?: boolean;
  /**
   * Number every source line (CRLF and blank lines inside included, no number for a final newline) in a column of its own: Geist Mono 13/20,
   * tertiary, end-aligned, at least 24px and as wide as the widest number, `space-4` before the text (or the prompt, when there is one). The
   * numbers are never copied or read. With `wrap`, a number sits on its line's first row. Off by default.
   */
  lineNumbers?: boolean;
  /** The first line's number, an integer, read by `lineNumbers`, `highlight` and `diff` (a diff counts its new side from it). 1 by default. */
  startLine?: number;
  /**
   * Lines to point to, by the numbers a reader sees (counted from `startLine`, with or without `lineNumbers`): `121`, or `[121, [125, 127]]` for a line
   * and an inclusive range. A highlighted line is a neutral band with the core chevron-right in its gutter (named "Highlighted"), and with numbers on its
   * number lifts to primary ink; every line keeps one 16px seat, so marking a line moves no text. A number outside the block is ignored and a range is
   * clipped to it. The block is described by one hidden sentence ("Lines 121 and 125 to 127 are highlighted."). Ignored with `diff` or `prompt`.
   */
  highlight?: CodeHighlight;
  /**
   * `code` is a diff body: each line's first character is its marker, `+` added, `-` removed, a space unchanged (a line that starts with anything else,
   * or is empty, is unchanged and keeps every character). Headers (`--- a/x`, `+++ b/x`, `@@`) are not parsed: pass the hunk's body. An added line is a
   * band with the core plus in the gutter in the success colour, a removed line a band with the core minus in the danger colour, named "Added" and
   * "Removed"; the marker itself is never drawn, selected or copied. The two sides are coloured apart. With `lineNumbers` the numbers are the new side's,
   * from `startLine`, and a removed line has none. Copy is "Copy updated code" and takes the new side with each line's own ending; a diff with no new side
   * has no Copy button. Ignored with `prompt`.
   */
  diff?: boolean;
  /** Whether a page translator may translate the code: `"no"` by default (code is left as written, m2 I3); `"yes"` to let it. */
  translate?: "yes" | "no";
  className?: string;
}

/** The line under a block whose lines are wider than its box. */
const SCROLL_HINT = "Scroll sideways to see the long lines";

/** Code longer than this (UTF-16 code units) is, in a browser, coloured once its plain text has painted; shorter code is coloured in the render. */
const COLOUR_LATER_FROM = 10_000;

/** What a block's colour is: the code's tokens, or a diff's new side (`main`) and old side (`old`), tokenised apart. */
type Painted = { main: CodeToken[] | null; old: CodeToken[] | null };

/** A marked line's sign: the core plus, minus and chevron-right at 16 in the gutter seat, named for assistive technology; no word is drawn beside it. */
const SIGNS = {
  added: { icon: PlusGlyph, name: "Added" },
  removed: { icon: MinusGlyph, name: "Removed" },
  highlighted: { icon: ChevronRightGlyph, name: "Highlighted" },
} as const;

/** `useSyncExternalStore` with nothing to subscribe to: false in the browser, true on the server and in the hydrating render. */
const noSubscription = () => () => {};

/**
 * A hand copy of a CodeBlock holds only the code (CIMIP's re-vendor, item 4). No line holds a newline: the browser writes one for each line's box. When a
 * selection runs past the last line's text (a triple click on it in any browser, or a range that ends on the code element, after which WebKit writes a
 * newline for the last line's box), the copy would end in a line break, and a command pasted into a terminal would run at once. When the selection starts
 * in the block and selects nothing a reader sees past the code's last character, the copy is the code from where the selection starts, its lines joined by
 * line breaks, as plain text. A selection that ends inside the code, or holds words after it, is left to the browser. The text is read from the lines
 * themselves: WebKit's own reading of the selection, asked during a copy, is not what it copies.
 */
function trimCopy(box: HTMLPreElement, event: ClipboardEvent): void {
  const doc = box.ownerDocument;
  const selection = doc.getSelection();
  const code = box.querySelector(":scope > code");
  if (event.defaultPrevented || !event.clipboardData || !selection || selection.rangeCount !== 1 || !code) return;
  const range = selection.getRangeAt(0);
  if (!box.contains(range.startContainer)) return;
  // A selection that crosses a shadow root is the browser's own: its light-DOM range stops at the host and would lose the words selected inside.
  const composed = (selection as Selection & { getComposedRanges?: () => readonly AbstractRange[] }).getComposedRanges?.()[0];
  if (composed && (composed.startContainer !== range.startContainer || composed.startOffset !== range.startOffset || composed.endContainer !== range.endContainer || composed.endOffset !== range.endOffset)) return;
  // The code's own text, line by line: each line's text (no number, no prompt), each row of a wrapped block, or the whole code.
  const found = [...code.querySelectorAll(":scope > * > .basalt-code-text, :scope > .basalt-code-row")];
  const parts = found.length ? found : [code];
  const whole = doc.createRange();
  whole.selectNodeContents(parts[parts.length - 1]!);
  whole.collapse(false);
  if (range.compareBoundaryPoints(Range.END_TO_END, whole) <= 0) return;
  const after = range.cloneRange();
  after.setStart(whole.endContainer, whole.endOffset);
  if (holdsWords(after)) return;
  // Where the selection starts: the line it starts in (or the next line, from a number or a prompt) and how far into it.
  const part = doc.createRange();
  for (let i = 0; i < parts.length; i++) {
    part.selectNodeContents(parts[i]!);
    // END_TO_START: this range's start against the line's end.
    // A selection that starts at a line's end (an empty line's too) starts on that line: the break after it is selected.
    if (range.compareBoundaryPoints(Range.END_TO_START, part) > 0) continue;
    let offset = 0;
    if (range.compareBoundaryPoints(Range.START_TO_START, part) > 0) {
      part.setEnd(range.startContainer, range.startOffset);
      offset = part.toString().length;
    }
    const text = [parts[i]!.textContent!.slice(offset), ...parts.slice(i + 1).map((line) => line.textContent ?? "")].join("\n");
    if (!text) return;
    event.clipboardData.setData("text/plain", text);
    event.preventDefault();
    return;
  }
}

/**
 * Whether a range holds words a reader sees and may select: text whose selected part is drawn (its own boxes, so text in a `display: contents` element
 * counts), visible and not `user-select: none`; or any element with a shadow root, whose words a light-DOM walk cannot see.
 */
function holdsWords(range: Range): boolean {
  const root = range.commonAncestorContainer;
  const doc = root.ownerDocument ?? (root as Document);
  const walker = doc.createTreeWalker(root.nodeType === Node.TEXT_NODE ? root.parentNode! : root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  const slice = doc.createRange();
  for (let node = walker.nextNode(); node; node = walker.nextNode()) {
    if (range.comparePoint(node, 0) > 0) break;
    if (!range.intersectsNode(node)) continue;
    if (node.nodeType === Node.ELEMENT_NODE) {
      if ((node as Element).shadowRoot) return true;
      continue;
    }
    const text = node as Text;
    const from = text === range.startContainer ? range.startOffset : 0;
    const to = text === range.endContainer ? range.endOffset : text.length;
    const element = text.parentElement;
    if (!element || !text.data.slice(from, to).trim()) continue;
    slice.setStart(text, from);
    slice.setEnd(text, to);
    const style = getComputedStyle(element);
    const select = style.getPropertyValue("user-select") || style.getPropertyValue("-webkit-user-select");
    if (slice.getClientRects().length && style.visibility === "visible" && select !== "none") return true;
  }
  return false;
}

/** Code, commands or logs, in mono on a sunken surface, scrolling sideways rather than wrapping (`wrap` breaks long lines at spaces instead). */
export function CodeBlock({ code, language, title, mark, copyable = true, prompt, wrap = false, lineNumbers = false, startLine = 1, highlight, diff = false, translate = "no", className }: CodeBlockProps) {
  // A well: level 1 on the page, one deeper inside a card, and so on up to 3.
  const level = usePanelLevel();
  // One seat and one band a row (DECISIONS 488): a prompt has the seat, so it draws neither of the others; a diff ignores highlight.
  const marking = prompt !== undefined ? null : diff ? "diff" : highlight !== undefined ? "highlight" : null;
  if (process.env.NODE_ENV !== "production") {
    if (prompt !== undefined && (diff || highlight !== undefined)) warnRun("CodeBlock", "a prompt is drawn, and `diff` and `highlight` are ignored beside it.");
    else if (diff && highlight !== undefined) warnRun("CodeBlock", "a diff is drawn, and `highlight` is ignored beside it.");
    if (marking === "diff" && looksLikeDiffHeader(code)) warnRun("CodeBlock", "`diff` reads a hunk's body, not its headers: `---`, `+++` and `@@` lines draw as removed, added and unchanged lines.");
    if (mark !== undefined && mark !== false && !isLanguageMarkId(mark)) warnRun("CodeBlock", `\`mark\` names no mark Basalt ships ("${String(mark)}"): the title stands alone.`);
  }
  // The language's mark (DECISIONS 488, sections 6 and 12): which one is known in the render, so its seat is in the first frame, on the server too; the
  // drawing paints into the seat when its module has loaded, and a mark that fails to load leaves the seat.
  const markId = blockLanguageMark({ title, language, mark, prompt });
  const drawn = useLanguageMark(markId);
  const parsed = React.useMemo(() => (marking === "diff" ? parseDiff(code) : null), [marking, code]);
  // The code renders as plain text at once; colour follows when its grammar has loaded, with
  // no change in layout. Languages loaded earlier (or preloaded for SSR) colour immediately.
  const [loaded, setLoaded] = React.useState(0);
  const status = codeLanguageStatus(language);
  React.useEffect(() => {
    if (status !== "loading" || !language) return;
    let live = true;
    loadCodeLanguage(language).then((ok) => { if (ok && live) setLoaded((n) => n + 1); });
    return () => { live = false; };
  }, [language, status]);
  // A long block is coloured after its plain text has painted, not inside the render that mounts it: highlighting is the cost, and it
  // grows with the code (a 99,000-character block took 0.6s of the main thread on a slow device). A short one is coloured at once, as before.
  // That holds only where an effect will run. On the server, in static markup and in the hydrating render a long block is coloured in
  // the render exactly as it always was (a language preloaded for the server colours every block up to the cap, and hydration must find
  // the same spans), and the page keeps those colours: nothing turns plain after hydration.
  const late = code.length > COLOUR_LATER_FROM;
  const serverRender = React.useSyncExternalStore(noSubscription, () => false, () => true);
  // What is coloured: the code, or a diff's two sides apart (each without its markers), so a removed comment opener never colours the lines that stay.
  // Over the cap a diff is still cut and marked; only the colour is skipped.
  const paint = React.useCallback((): Painted | null => {
    if (!parsed) {
      const one = highlightCode(code, language);
      return one ? { main: one, old: null } : null;
    }
    if (code.length > MAX_CODE_LENGTH) return null;
    const main = highlightCode(parsed.newSide, language);
    const old = highlightCode(parsed.oldSide, language);
    return main || old ? { main, old } : null;
  }, [parsed, code, language]);
  const [coloured, setColoured] = React.useState<{ code: string; diff: boolean; language: string | undefined; tokens: Painted | null } | null>(null);
  const kept = React.useRef<{ code: string; diff: boolean; language: string | undefined; tokens: Painted } | null>(null);
  const now = React.useMemo(() => (status === "ready" && (!late || serverRender) ? paint() : null), [paint, status, loaded, late, serverRender]);
  if (now) kept.current = { code, diff: Boolean(parsed), language, tokens: now };
  const same = (entry: { code: string; diff: boolean; language: string | undefined } | null) => Boolean(entry && entry.code === code && entry.diff === Boolean(parsed) && entry.language === language);
  const held = same(kept.current) ? kept.current!.tokens : null;
  React.useEffect(() => {
    if (!late || serverRender || held || status !== "ready") return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const frame = requestAnimationFrame(() => {
      timer = setTimeout(() => setColoured({ code, diff: Boolean(parsed), language, tokens: paint() }), 0);
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [late, serverRender, held, code, parsed, language, status, loaded, paint]);
  const painted = now ?? held ?? (late && coloured && same(coloured) ? coloured.tokens : null);
  const tokens = parsed ? null : painted?.main ?? null;
  // Preserve the original whitespace, including CRLF and trailing newlines. Token offsets
  // locate spans in the source; source text is rendered by React, never injected as HTML.
  const content = React.useMemo(() => {
    let cursor = 0;
    const nodes = tokens?.map((token, i) => {
      const gap = code.slice(cursor, token.offset);
      cursor = token.offset + token.content.length;
      return <React.Fragment key={i}>{gap}<span style={{ color: token.color }}>{token.content}</span></React.Fragment>;
    });
    return { nodes, rest: code.slice(cursor) };
  }, [tokens, code]);
  // With a prompt, every line has a gutter, so the text is cut into lines; without one the block is a single run of text.
  // A block that wraps is cut into lines too, each a row of words that break only at a space.
  // A marked block is cut into lines too: every line has the one seat, and a diff's lines are its rows without their markers.
  const lines = React.useMemo(
    () => (parsed ? diffRuns(parsed, painted?.old ?? null, painted?.main ?? null) : prompt === undefined && !wrap && !lineNumbers && !marking ? null : codeLines(code, tokens)),
    [parsed, painted, prompt, wrap, lineNumbers, marking, code, tokens],
  );
  const first = Number.isInteger(startLine) ? startLine : 1;
  // Each line's mark and number: a diff numbers its new side and leaves a removed line's seat empty; a highlight points by the numbers a reader sees.
  const marks = React.useMemo((): { mark?: CodeLineMark; number: number | null }[] | null => {
    if (!lines || !marking) return null;
    if (parsed) {
      let n = first;
      return parsed.lines.map((line) => (line.state === "removed" ? { mark: "removed", number: null } : { mark: line.state, number: n++ }));
    }
    const lit = highlightedLines(highlight, first, lines.length);
    return lines.map((_, i) => ({ mark: lit.has(i) ? "highlighted" : undefined, number: first + i }));
  }, [lines, marking, parsed, highlight, first]);
  const described = parsed ? diffSentence(parsed.added, parsed.removed) : marks ? highlightSentence(highlightedLines(highlight, first, marks.length), first) : "";
  const describedId = React.useId();
  // The sideways cue: a line of words under the code while the pre is wider than its box, measured before the first paint in the browser (on a
  // server-drawn page it arrives at hydration) and never changed while it scrolls.
  const pre = React.useRef<HTMLPreElement>(null);
  const [overflows, setOverflows] = React.useState(false);
  React.useLayoutEffect(() => {
    const box = pre.current;
    if (!box) return undefined;
    const measure = () => setOverflows(box.scrollWidth > box.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    if (box.firstElementChild) observer.observe(box.firstElementChild);
    return () => observer.disconnect();
    // The code changing changes what overflows without resizing the pre.
  }, [code, Boolean(lines), wrap, lineNumbers, marking]);
  // Each side that hides code fades (cimip-gaps-3 t7); the line of words stays. The ring is the figure's (the pre is masked, and a mask erases its own outline).
  // An untitled block's Copy button hangs over the code's corner: on the whole rows its box touches, the end band ends at the button's start edge (alpha 0
  // under the button, then the ramp inward over what is hidden at the end), mirrored from the button's real rect in right to left. The button has no backing.
  const figure = React.useRef<HTMLElement>(null);
  // A diff copies its new side; one with no new side (a deletion only) has no button, since a button that copies nothing and says it copied is false.
  const copyText = parsed ? parsed.copy : code;
  const hasCopy = copyable && !(parsed && parsed.copy === "");
  const untitledCopy = hasCopy && !title;
  React.useLayoutEffect(() => {
    const box = pre.current;
    if (!box) return undefined;
    const fade = watchScrollFade(box, { axis: "inline" });
    const button = untitledCopy ? figure.current?.querySelector<HTMLElement>(":scope > .basalt-code-copy") : null;
    if (!button) return () => fade.stop();
    const rows = () => {
      const at = button.getBoundingClientRect();
      const port = box.getBoundingClientRect();
      const style = getComputedStyle(box);
      const top = parseFloat(style.paddingTop) || 0;
      const line = parseFloat(style.lineHeight) || 20;
      // Whole rows: a row is never divided by the layer's edge.
      const height = top + Math.max(0, Math.ceil((at.bottom - port.top - top) / line)) * line;
      const rtl = style.direction === "rtl";
      box.style.setProperty("--_copy-h", `${height}px`);
      box.style.setProperty("--_copy-in", `${Math.max(0, rtl ? at.right - port.left : port.right - at.left)}px`);
      box.setAttribute("data-fade-copy", rtl ? "left" : "right");
    };
    rows();
    const sizes = new ResizeObserver(rows);
    sizes.observe(button);
    sizes.observe(box);
    return () => {
      sizes.disconnect();
      fade.stop();
      box.removeAttribute("data-fade-copy");
      box.style.removeProperty("--_copy-h");
      box.style.removeProperty("--_copy-in");
    };
  }, [untitledCopy]);
  // What the last copy did, held for CONFIRM_MS: the check, or the close for a refused write (copy-result.ts; DECISIONS 336, the open items' ruling).
  const copyResult = useCopyResult();
  // The copy glyph is one that changes (Copy, then Check): the morph's engine is on its way before the first click.
  React.useEffect(() => {
    if (hasCopy) loadFlight();
  }, [hasCopy]);
  const copy = () => copyResult.copy(copyText);
  // A hand copy holds only the code (CIMIP's re-vendor, item 4; `trimCopy`). WebKit sends a copy to the focused element, not to the selection, so the
  // block listens on its document and acts only on a selection that starts inside it.
  React.useEffect(() => {
    const box = pre.current;
    if (!box) return undefined;
    const onCopy = (event: ClipboardEvent) => trimCopy(box, event);
    const doc = box.ownerDocument;
    doc.addEventListener("copy", onCopy);
    return () => doc.removeEventListener("copy", onCopy);
  }, []);
  const copyButton = hasCopy ? (
    <span className="basalt-code-copy">
      <IconButton size="sm" edge={title ? "end" : undefined} icon={CopyGlyph} done={copyResult.done} doneIcon={copyResult.doneIcon} label={parsed ? "Copy updated code" : "Copy code"} onClick={copy} />
      <span className="basalt-visually-hidden" role="status">{copyResult.status}</span>
    </span>
  ) : null;
  return (
    <figure ref={figure} className={join("basalt-code", className)} data-titled={title ? "" : undefined} data-wrap={wrap ? "" : undefined} data-marked={marking ? "" : undefined} data-level={level}>
      {title ? (
        <figcaption className="basalt-code-title" data-mark={markId}>
          {markId ? (
            <span className="basalt-code-name">
              {/* Decoration: hidden from assistive technology, the region's name says the language. The style holds the forms once loaded (a server that
                  preloaded the mark sends them; a client that has not loaded it yet matches the seat and paints when it has), and the palette's verdict. */}
              {markId === "shell" ? (
                // A shell block's glyph (DECISIONS 503): Phosphor's TerminalWindow at 16 in secondary ink, in the same seat; not a third-party mark, so no
                // palette verdict and nothing to load.
                <Icon icon={TerminalWindowIcon} size={16} className="basalt-code-glyph" />
              ) : (
                <span
                  className="basalt-code-mark"
                  aria-hidden="true"
                  suppressHydrationWarning
                  style={{ "--_lm": `var(--basalt-palette-lang-${markId})`, ...(drawn ? { "--_ml": languageMarkUrl(drawn.onLight), "--_md": languageMarkUrl(drawn.onDark) } : null) } as React.CSSProperties}
                />
              )}
              <span>{title}</span>
            </span>
          ) : (
            <span>{title}</span>
          )}
          {copyButton}
        </figcaption>
      ) : null}
      {/* a scrollable region must be reachable by keyboard */}
      {/* The code is left as written by a page translator (m2 I3); the caption, the buttons and the state words still translate. */}
      <pre ref={pre} className="basalt-code-pre" translate={translate} tabIndex={0} role="region" aria-label={title ? (markId ? `${title}, ${languageMarkName(markId)} code` : `${title} code`) : "Code"} aria-describedby={described ? describedId : undefined}>
        {lines && marks ? (
          // A marked block (diff or highlight): one seat on every line, after the numbers' column, holding the line's sign or nothing.
          <code data-language={language} className="basalt-code-lines" data-numbered={lineNumbers ? "" : undefined} data-marked="">
            {lines.map((line, i) => {
              const { mark, number } = marks[i] ?? { number: null };
              return (
                <CodeLine key={i} mark={mark} number={lineNumbers ? number : undefined} gutter={mark ? <Icon icon={SIGNS[mark].icon} size={16} label={SIGNS[mark].name} className="basalt-code-sign" /> : null}>
                  {wrap ? codeWords(line) : line.length === 1 && line[0] && !line[0].color ? line[0].text : line.map((run, j) => (run.color ? <span key={j} style={{ color: run.color }}>{run.text}</span> : <React.Fragment key={j}>{run.text}</React.Fragment>))}
                </CodeLine>
              );
            })}
          </code>
        ) : lines && (prompt !== undefined || lineNumbers) ? (
          <code data-language={language} className="basalt-code-lines" data-numbered={lineNumbers ? "" : undefined} data-prompted={prompt !== undefined ? "" : undefined}>
            {lines.map((line, i) => (
              // A line after a trailing backslash keeps its number; only its prompt's seat is empty.
              <CodeLine key={i} number={lineNumbers ? first + i : undefined} bare={prompt === undefined} gutter={prompt === undefined || (i > 0 && continues(lines[i - 1])) ? null : <CodePrompt>{prompt}</CodePrompt>}>
                {/* A line that is one plain run is passed as a string. React hydrates a string child by its text alone, so a cold
                    client (grammar not loaded yet) matches a server that sent coloured spans for the same line. */}
                {wrap ? codeWords(line) : line.length === 1 && line[0] && !line[0].color ? line[0].text : line.map((run, j) => (run.color ? <span key={j} style={{ color: run.color }}>{run.text}</span> : <React.Fragment key={j}>{run.text}</React.Fragment>))}
              </CodeLine>
            ))}
          </code>
        ) : lines ? (
          // A block that wraps, with no prompt: one row a line, its continuation indented so it never reads as a line of its own.
          <code data-language={language} className="basalt-code-rows">
            {lines.map((line, i) => <span key={i} className="basalt-code-row">{codeWords(line)}</span>)}
          </code>
        ) : (
          <code data-language={language}>{tokens ? <>{content.nodes}{content.rest}</> : code}</code>
        )}
      </pre>
      {/* Hidden from assistive technology: the pre is already a named, focusable region. */}
      <p className="basalt-code-hint" aria-hidden="true" hidden={!overflows}>{SCROLL_HINT}</p>
      {/* The marked block's one sentence, read as the region's description. */}
      {described ? <span id={describedId} hidden>{described}</span> : null}
      {title ? null : copyButton}
    </figure>
  );
}

// ---- Accordion ----

/** Sections that expand one at a time or several at once. For a page's secondary detail, not its main content. */
export interface AccordionProps extends PartProps<"div", "defaultValue"> {
  /** The values of the open items. */
  value?: string[];
  defaultValue?: string[];
  onValueChange?: (value: string[], details: ChangeDetails) => void;
  /** Allow several items open at once. Off by default. */
  multiple?: boolean;
  disabled?: boolean;
  loopFocus?: boolean;
  orientation?: "horizontal" | "vertical";
  /** Keep closed panels in the document, so the browser's find-in-page can open them. */
  hiddenUntilFound?: boolean;
  keepMounted?: boolean;
}

export function Accordion({ className, ...props }: AccordionProps) {
  return <BaseAccordion.Root {...props} className={withClass("basalt-accordion", className)} />;
}

export interface AccordionItemProps extends Omit<PartProps<"div", "title">, "children"> {
  /** Names the item in `value`. Generated when omitted. */
  value?: string;
  disabled?: boolean;
  onOpenChange?: (open: boolean, details: ChangeDetails) => void;
  /** The always-visible header. */
  title: React.ReactNode;
  /** The header's heading level in the page outline, 3 by default; its size stays the same at every level. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  children: React.ReactNode;
}

export function AccordionItem({ title, headingLevel = 3, children, className, ...props }: AccordionItemProps) {
  return (
    <BaseAccordion.Item {...props} className={withClass("basalt-accordion-item", className)}>
      <BaseAccordion.Header className="basalt-accordion-header" render={headingLevel === 3 ? undefined : React.createElement(`h${headingLevel}`)}>
        <BaseAccordion.Trigger className="basalt-accordion-trigger">
          <span className="basalt-accordion-title">{title}</span>
          <Icon icon={ChevronDownGlyph} size={16} className="basalt-accordion-caret" />
        </BaseAccordion.Trigger>
      </BaseAccordion.Header>
      <BaseAccordion.Panel className="basalt-accordion-panel">
        <div className="basalt-accordion-content">{children}</div>
      </BaseAccordion.Panel>
    </BaseAccordion.Item>
  );
}

