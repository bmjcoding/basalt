import { Field as BaseField } from "@base-ui/react/field";
import { Input as BaseInput } from "@base-ui/react/input";
import * as React from "react";

import type { ControlSize } from "./button";
import { FieldGroupContext } from "./field-group";
import type { FieldGroup } from "./field-group";
import { formGridPlacement } from "./form-grid";
import { useCardForm, useControlSize } from "./layers";
import { ReserveErrorsContext } from "./field-reserve";
import type { FormGridPlacement } from "./form-grid";
import type { ChangeDetails, PartProps, ValidateActions } from "./types";
import { join, withClass } from "./utils";
import { useJoinedRef, useWriting } from "./wait";
import type { WritingEmpty } from "./wait";

export type InputProps = PartProps<"input"> & {
  /** Called with the new text, and why it changed. Prefer it to `onChange` inside a `Field`. */
  onValueChange?: (value: string, details: ChangeDetails) => void;
  /** Control height: 24 to 40px; md (32px) is the app default. */
  controlSize?: ControlSize;
  /**
   * Something else is writing into the field: an agent's draft, a summary written again (DECISIONS 260). It is read-only and `aria-busy` at
   * once, until the writing ends; after 300ms its words dim to secondary ink, its boundary turns dashed and its fill takes the skeleton's calm pulse, for at least 400ms. It is not disabled: the
   * size, the boundary and the focus stay, and nothing moves when it starts or ends. Empty, it shows the pulse alone. Each new `value` is
   * painted as it comes, and an empty `value` while writing keeps the text that was there, so the field never blanks between drafts (`writingEmpty`).
   */
  writing?: boolean;
  /** What an empty `value` shows while `writing`: `"keep"` (the default) keeps the text that was there; `"clear"` shows the field empty, the busy look kept. */
  writingEmpty?: WritingEmpty;
};

// Whether the `Field` an input sits in is required: the input then carries `required`, which is what a screen reader says.
const FieldRequiredContext = /* @__PURE__ */ React.createContext(false);

/**
 * Not exported from the package. How a control tells its `Field` about text that is not a value yet (a `NumberField`'s draft, micro-details m3 F3):
 * the words, and whether they show (after blur or a refused submit). The field shows them in its error seat, in place of its own `error`, and gives
 * the control a way to have it validated again when the draft ends on the value the field already held (Base UI validates only on a new value).
 */
export interface FieldDraft {
  report(words: string | null, shown: boolean): void;
  revalidate(): void;
  /** Validate the field now, whether or not it shows itself invalid (a `DateField`'s blur and change under `validationMode` "onBlur" and "onChange"). */
  validate(): void;
  /** A control's own hint, the field's description while the field has none of its own (a `DateField`'s pattern, then its date). `null` takes it away. */
  hint(words: string | null): void;
}
const FieldDraftContext = /* @__PURE__ */ React.createContext<FieldDraft | null>(null);

/** The `Field` a control sits in, for its draft's words, or null outside one. */
export function useFieldDraft(): FieldDraft | null {
  return React.useContext(FieldDraftContext);
}

/**
 * Runs `then` once a reset of the form `input` belongs to has gone through, and never for one that was canceled (`preventDefault()` on the `reset`
 * event). The reset is heard in the capture phase on the input's tree and matched against the input's form when it fires, so a `form` attribute that
 * changed after mount is followed. `when` says how long `then` waits:
 * - `"after"` (the default): until the event has finished dispatching and the browser has put the form's controls back (FileQueue's settle), for a
 *   control that reads what the reset left (a file input's emptied list, a box's restored text).
 * - `"decided"`: only until the cancel is known, at the end of the event's path (its bubble on the window), so `then` runs inside the reset itself, as
 *   a listener on the form did, and a script's `form.reset(); form.requestSubmit()` meets the settled control. An event that never reaches the window
 *   (stopped, or in a shadow root) settles as `"after"` does.
 */
export function useFormReset(input: React.RefObject<HTMLInputElement | null>, then: () => void, when: "after" | "decided" = "after") {
  const latest = React.useRef(then);
  latest.current = then;
  React.useEffect(() => {
    const element = input.current;
    if (!element) return undefined;
    const tree = element.getRootNode() as Document | ShadowRoot;
    const view = element.ownerDocument.defaultView;
    let live = true;
    const timers = new Set<number>();
    // Each reset heard and not yet settled; a settled one is never settled twice.
    const open = new Set<Event>();
    const settle = (event: Event) => {
      if (!live || !open.delete(event)) return;
      if (!event.defaultPrevented) latest.current();
    };
    const afterDispatch = (event: Event) => {
      if (!live || !open.has(event)) return;
      // Still dispatching (a reset a person pressed): another listener may yet cancel it, and the browser resets after the dispatch.
      if (event.eventPhase !== 0) {
        const timer = window.setTimeout(() => { timers.delete(timer); afterDispatch(event); });
        timers.add(timer);
        return;
      }
      settle(event);
    };
    const onReset = (event: Event) => {
      if (event.target !== element.form || event.target === null) return;
      open.add(event);
      queueMicrotask(() => afterDispatch(event));
    };
    const onDecided = (event: Event) => { if (open.has(event)) settle(event); };
    tree.addEventListener("reset", onReset, true);
    if (when === "decided") view?.addEventListener("reset", onDecided);
    return () => {
      live = false;
      for (const timer of timers) window.clearTimeout(timer);
      tree.removeEventListener("reset", onReset, true);
      view?.removeEventListener("reset", onDecided);
    };
  }, [input, when]);
}

/** A text input. Inside a `Field` it takes the field's label, description and error, and, in a required field, `required`. */
export function Input({ controlSize: ownSize, className, required, writing = false, writingEmpty, value, readOnly, ref, ...props }: InputProps) {
  const inRequiredField = React.useContext(FieldRequiredContext);
  const controlSize = useControlSize(ownSize);
  const own = React.useRef<HTMLInputElement | null>(null);
  const written = useWriting(writing, value, own, writingEmpty);
  return (
    <BaseInput
      {...props}
      ref={useJoinedRef(ref, own)}
      value={written.value}
      readOnly={written.busy || readOnly}
      aria-busy={written.busy ? true : props["aria-busy"]}
      data-writing={written.shown ? "" : undefined}
      required={required ?? (inRequiredField || undefined)}
      data-size={controlSize}
      className={withClass("basalt-input", className)}
    />
  );
}

export interface LabelProps extends React.ComponentPropsWithRef<"label"> {
  /** "Required" directly after the words, in tertiary ink, hidden from assistive technology: the control's own `required` is what is said. Never an asterisk. */
  required?: boolean;
  /** "Optional" directly after the words, where the author marks it. `required` wins if both are set. */
  optional?: boolean;
  /** The word after a required label, for translation. Default "Required". */
  requiredLabel?: string;
  /** The word after an optional label, for translation. Default "Optional". */
  optionalLabel?: string;
}

/**
 * A control's visible name, drawn as a `Field`'s label is (`basalt-field-label`: 14/20 at 500 in primary ink, as wide as its words), for a control that is
 * not in a `Field`. Name the control with `htmlFor`, or wrap it. Inside a `Field`, the field's own `label` is the label: don't add one.
 */
export function Label({ required, optional, requiredLabel = "Required", optionalLabel = "Optional", className, children, ...props }: LabelProps) {
  const necessity = required ? requiredLabel : optional ? optionalLabel : null;
  return (
    <label {...props} className={join("basalt-field-label", className)}>
      {children}
      {necessity ? <span className="basalt-field-necessity" aria-hidden="true">{necessity}</span> : null}
    </label>
  );
}

export interface FieldProps extends Omit<PartProps<"div">, "children">, FormGridPlacement {
  /** Name the field is submitted and validated under. */
  name?: string;
  disabled?: boolean;
  /** Mark the field invalid yourself, e.g. from a server response. */
  invalid?: boolean;
  dirty?: boolean;
  touched?: boolean;
  /**
   * Return a message (or messages) when the value is invalid. It may return a promise, but a pending promise does not hold a submit: Base UI validates
   * without waiting, so while an answer is pending the field is not refused for it (a native failure, such as a missing required value, still refuses,
   * and outside `validationMode` "onSubmit" a custom error the field already shows is kept until the answer comes). `onSubmit` and `onFormSubmit`
   * can therefore run before a promise that then returns an error; its error shows when it arrives. Where an answer must gate the send, check again in
   * the app's own `onFormSubmit`.
   */
  validate?: (value: unknown, formValues: Record<string, unknown>) => string | string[] | null | void | Promise<string | string[] | null | void>;
  validationMode?: "onSubmit" | "onBlur" | "onChange";
  validationDebounceTime?: number;
  /** Validate this field on demand: `actionsRef.current?.validate()`. */
  actionsRef?: React.RefObject<ValidateActions | null>;
  /** The visible label. Every field has one; placeholder text is not a label. */
  label: React.ReactNode;
  /**
   * The field must be filled in: "Required" shows directly after the label, in tertiary ink, and the `Input` inside carries `required`,
   * which is what a screen reader says (the word is hidden from assistive technology, so it is not said twice). Never an asterisk.
   */
  required?: boolean;
  /**
   * The field may be left empty, and the author says so: "Optional" shows directly after the label. A field marked neither shows
   * nothing. `required` wins if both are set.
   */
  optional?: boolean;
  /**
   * A node at the end of the label's row, on the label track: a `TextButton` such as "Suggest a name" beside a Name field, or "Use my address". It is not inside the `<label>`, so a press on
   * it never focuses the control, and the label stays as wide as its words and "Required" (DECISIONS 233). In a `FormGrid` the row is the label track, so
   * it lines up with the fields beside it. It names its own action: give a button words that say what it does, beside this field's label.
   */
  labelAction?: React.ReactNode;
  /** The word after a required field's label, for translation. Default "Required". */
  requiredLabel?: string;
  /** The word after an optional field's label, for translation. Default "Optional". */
  optionalLabel?: string;
  /** Help shown under the control, linked to it for screen readers. */
  description?: React.ReactNode;
  /** An error message, shown and announced when the field is invalid. */
  error?: React.ReactNode;
  /**
   * Hold the error's room: the hint and the error share one seat under the control, so an error moves nothing (cimip-gaps-3 t4, item 1).
   * `true` holds the taller of the hint, one line, and the `error` given when it is a string. A list holds every known message too. Strings only:
   * a sizer is text and never an element. While the error shows, the hint does not (it leaves the control's description), so the error states
   * the fix and repeats any format the hint held. Not for a hint that must stay (a link, a control, a standing instruction): that field keeps
   * the two-line form. Off by default; a `Form`'s or a `FormGrid`'s `reserveErrors` sets it for the fields inside, and this, `false` included, wins.
   */
  reserveError?: boolean | readonly string[];
  /** The control, usually an `Input`. */
  children: React.ReactNode;
}

declare const process: { env: { NODE_ENV?: string } };
let warnedFocusableHint = false;
const FOCUSABLE = "a[href], button, input, select, textarea, iframe, summary, [tabindex], [contenteditable]";

interface FieldFootProps {
  /** Base UI's validity for the field: false while it fails. */
  valid: boolean | null;
  /** A control's draft words and whether they show (see `FieldDraft`). */
  draft: { words: string; shown: boolean } | null;
  id: string;
  description: React.ReactNode;
  error: React.ReactNode;
  invalid: boolean | undefined;
  disabled: boolean | undefined;
  reserve: true | readonly string[];
  required: boolean;
  requiredLabel: string;
  children: React.ReactNode;
}

/**
 * The reserved form of a field's foot: the description, the error and the sizers in one grid cell (`basalt-field-foot`). The one seen is the error while it
 * shows, else the description; the rest are unseen and keep their room. The unseen description is a plain span, so it leaves `aria-describedby`.
 */
function ReservedField({ valid, draft, id, description, error: own, invalid, disabled, reserve, required, requiredLabel, children }: FieldFootProps) {
  // A draft's words stand in place of the app's own error only while they show: after blur, or once a submit was refused for that draft (the control
  // says which). A fresh draft waits for blur even where an earlier submit failed.
  const drafting = Boolean(draft?.shown);
  const error = drafting ? draft!.words : own;
  // What Base UI's error shows for: the app's `invalid`, or a failed validation while the field is enabled. With no `error` there is nothing to show, and the hint stays.
  const erring = drafting || (Boolean(error) && (invalid === true || (valid === false && !disabled)));
  // The incoming line fades in, but only after the first swap: a page's first paint does not fade its hints in.
  const [initial] = React.useState(erring);
  const [swapped, setSwapped] = React.useState(false);
  if (!swapped && erring !== initial) setSwapped(true);
  const group = React.useMemo(() => ({
    labelId: `${id}-label`,
    descriptionId: description && !erring ? `${id}-description` : undefined,
    errorId: erring ? `${id}-error` : undefined,
    required,
    requiredLabel,
    invalid: Boolean(invalid),
    disabled: Boolean(disabled),
  }), [id, description, erring, invalid, disabled, required, requiredLabel]);
  const sizers = [...new Set([...(typeof error === "string" && !erring ? [error] : []), ...(Array.isArray(reserve) ? reserve : [])])];
  const foot = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" || warnedFocusableHint) return;
    if (foot.current?.querySelector(".basalt-field-description")?.querySelector(FOCUSABLE)) {
      warnedFocusableHint = true;
      console.warn("Basalt Field: a `reserveError` field's description holds a link or a control, which the error would hide; give that field the two-line form (no `reserveError`)");
    }
  });
  return (
    <>
      <FieldGroupContext.Provider value={group}>
        <FieldRequiredContext.Provider value={required}>{children}</FieldRequiredContext.Provider>
      </FieldGroupContext.Provider>
      <div ref={foot} className="basalt-field-foot" data-swapped={swapped ? "" : undefined}>
        {description ? (
          erring
            ? <span className="basalt-field-description" data-unseen="" aria-hidden="true" inert>{description}</span>
            : <BaseField.Description id={group.descriptionId} className="basalt-field-description">{description}</BaseField.Description>
        ) : null}
        {error ? <BaseField.Error id={`${id}-error`} className="basalt-field-error" match={invalid || drafting ? true : undefined}>{error}</BaseField.Error> : null}
        {sizers.map((text) => <span key={text} className="basalt-field-sizer" aria-hidden="true" inert>{text}</span>)}
      </div>
    </>
  );
}

/** The group context of the two-line form, built once per validity, so a control's context changes only when what it is described by does. */
function GroupFor({ group, failed, children }: { group: (failed: boolean) => FieldGroup; failed: boolean; children: React.ReactNode }) {
  const value = React.useMemo(() => group(failed), [group, failed]);
  return <FieldGroupContext.Provider value={value}>{children}</FieldGroupContext.Provider>;
}

/** Whether a submit was refused for the draft now in the control: the field's validity failed with the draft's own words as its custom error. */
function DraftRefusal({ words, onRefused }: { words: string; onRefused: (refused: boolean) => void }) {
  return <BaseField.Validity>{(state) => <Refused refused={state.validity.valid === false && state.validity.customError && state.errors.includes(words)} onRefused={onRefused} />}</BaseField.Validity>;
}
function Refused({ refused, onRefused }: { refused: boolean; onRefused: (refused: boolean) => void }) {
  React.useEffect(() => {
    onRefused(refused);
    return () => onRefused(false);
  }, [refused, onRefused]);
  return null;
}

/**
 * A labelled form field: label, control, description and error, wired together. A control that is a group (a `SegmentedControl`) is named by the label, with "Required" said after
 * it in a required field, and described by the description and, while the field is `invalid`, the error. In a `FormGrid` it takes `column`, `row` and `rows`.
 */
export function Field({ label, required, optional, requiredLabel = "Required", optionalLabel = "Optional", labelAction, description: ownDescription, error: ownError, reserveError: reserveOwn, actionsRef, children, className, style, column, row, rows, ...props }: FieldProps) {
  // A control's draft (a NumberField's text that is not a number): its words, and whether they show (after blur), or a submit was refused for it:
  // Base UI's form reads validity without firing `invalid`, so the field sees the refusal in its own validity, which then fails on the draft's words.
  const [reported, setDraft] = React.useState<{ words: string; shown: boolean } | null>(null);
  // A control's own hint (a DateField's pattern or date), shown only while the app gives no `description` of its own.
  const [hint, setHint] = React.useState<string | null>(null);
  const description = ownDescription !== undefined && ownDescription !== null ? ownDescription : hint;
  const [refused, setRefused] = React.useState(false);
  // Only a submit refuses: `actionsRef.current.validate()` fails the same validity without anyone pressing anything, so the field also waits for a
  // submit attempt (the form's `submit`, or a native `invalid`) after the draft began, and forgets it when the draft ends.
  const [attempted, setAttempted] = React.useState(false);
  const drafting = reported !== null;
  React.useEffect(() => {
    if (!drafting) {
      setAttempted(false);
      return undefined;
    }
    const form = root.current?.closest("form");
    if (!form) return undefined;
    const attempt = () => setAttempted(true);
    form.addEventListener("submit", attempt, true);
    form.addEventListener("invalid", attempt, true);
    return () => {
      form.removeEventListener("submit", attempt, true);
      form.removeEventListener("invalid", attempt, true);
    };
  }, [drafting]);
  const draft = reported && (reported.shown || (refused && attempted)) ? { words: reported.words, shown: true } : reported;
  const actions = React.useRef<ValidateActions | null>(null);
  const root = React.useRef<HTMLDivElement | null>(null);
  React.useImperativeHandle(actionsRef, () => ({ validate: (fieldName?: string) => actions.current?.validate(fieldName) }), []);
  const drafts = React.useMemo<FieldDraft>(() => ({
    report: (words, shown) => setDraft((was) => (words === null ? null : was?.words === words && was.shown === shown ? was : { words, shown })),
    // Only a field that shows itself invalid is validated again: a draft that ends while nobody was told of it changes nothing.
    revalidate: () => { if (root.current?.hasAttribute("data-invalid")) actions.current?.validate(); },
    // Unguarded: a DateField's blur and change under onBlur and onChange can make a valid field invalid (NumberField keeps the guarded one).
    validate: () => { actions.current?.validate(); },
    hint: (words) => setHint(words),
  }), []);
  // Outside the reserved form the draft's words replace the app's own error while they show (after blur, or a refused submit); while a person is still
  // typing, the app's own error stays as it was.
  const error = draft?.shown ? draft.words : ownError;
  const reserveDefault = React.useContext(ReserveErrorsContext);
  const reserve = reserveOwn ?? reserveDefault ?? false;
  const necessity = required ? requiredLabel : optional ? optionalLabel : null;
  const id = React.useId();
  const groupFor = React.useCallback((failed: boolean) => ({
    labelId: `${id}-label`,
    descriptionId: description ? `${id}-description` : undefined,
    // Any error that shows describes a group control (blocks H1): the app's `invalid`, a shown draft, or a failed validation while the field is enabled.
    errorId: error && (props.invalid || draft?.shown || (failed && !props.disabled)) ? `${id}-error` : undefined,
    required: Boolean(required),
    requiredLabel,
    invalid: Boolean(props.invalid),
    disabled: Boolean(props.disabled),
  }), [id, description, error, props.invalid, props.disabled, draft?.shown, required, requiredLabel]);
  const labelElement = (
    <BaseField.Label id={`${id}-label`} className="basalt-field-label">
      {label}
      {necessity ? <span className="basalt-field-necessity" aria-hidden="true">{necessity}</span> : null}
    </BaseField.Label>
  );
  const place = formGridPlacement({ column, row, rows });
  // In a card the field is one step up (take A′, item 2): its label 14/20 (the stylesheet, by data-card-form) and its control lg where none is named.
  const cardForm = useCardForm();
  return (
    <FieldDraftContext.Provider value={drafts}>
    <BaseField.Root {...props} ref={useJoinedRef(props.ref, root)} actionsRef={actions} {...place} data-card-form={cardForm.inCard ? "" : undefined} style={typeof style === "function" ? (state) => ({ ...place.style, ...style(state) }) : { ...place.style, ...style }} className={withClass("basalt-field", className)}>
      {cardForm.wrap(<>
      {labelAction ? <div className="basalt-field-label-row">{labelElement}{labelAction}</div> : labelElement}
      {reported ? <DraftRefusal words={reported.words} onRefused={setRefused} /> : null}
      {reserve !== false ? (
        <BaseField.Validity>
          {(state) => (
            <ReservedField valid={state.validity.valid} draft={draft} id={id} description={description} error={ownError} invalid={props.invalid} disabled={props.disabled} reserve={reserve} required={Boolean(required)} requiredLabel={requiredLabel}>
              {children}
            </ReservedField>
          )}
        </BaseField.Validity>
      ) : <>
      <BaseField.Validity>
        {(state) => (
          <GroupFor group={groupFor} failed={state.validity.valid === false}>
            <FieldRequiredContext.Provider value={Boolean(required)}>{children}</FieldRequiredContext.Provider>
          </GroupFor>
        )}
      </BaseField.Validity>
      {description ? <BaseField.Description id={`${id}-description`} className="basalt-field-description">{description}</BaseField.Description> : null}
      {error ? <BaseField.Error id={`${id}-error`} className="basalt-field-error" match={props.invalid || draft?.shown ? true : undefined}>{error}</BaseField.Error> : null}
      </>}
      </>)}
    </BaseField.Root>
    </FieldDraftContext.Provider>
  );
}
