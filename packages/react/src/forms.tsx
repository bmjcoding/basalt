import { Combobox as BaseCombobox } from "@base-ui/react/combobox";
import { Fieldset as BaseFieldset } from "@base-ui/react/fieldset";
import { Form as BaseForm } from "@base-ui/react/form";
import { NumberField as BaseNumberField } from "@base-ui/react/number-field";
import { Slider as BaseSlider } from "@base-ui/react/slider";
import { CaretUpDownIcon } from "@phosphor-icons/react/dist/csr/CaretUpDown";
import * as React from "react";

import { CheckGlyph } from "./glyphs/check";
import { MinusGlyph } from "./glyphs/minus";
import { PlusGlyph } from "./glyphs/plus";
import { IconButton, type ControlSize } from "./button";
import { useInRequiredField } from "./field-group";
import { ReserveErrorsContext } from "./field-reserve";
import { FieldsetDisabledProvider, useFieldsetDisabled } from "./fieldset-context";
import { Icon } from "./icon";
import { GlidePlate } from "./plate";
import { MenuPort } from "./fade-port";
import type { ChangeDetails, CommitDetails, HighlightDetails, OpenChangeDetails, PartProps, PopupActions, SubmitDetails, ValidateActions } from "./types";
import { useMirrorRef } from "./mirror";
import { useEarlyInput } from "./early-text";
import { numberShaped } from "./number-shape";
import { isComposingKey } from "./platform";
import { FormChecksContext, sameValue, useFieldDraft, useFormReset } from "./field";
import type { FormChecks } from "./field";
import { join, withClass } from "./utils";
import { outOfCardForm, useCardForm, useControlSize, useFloatingLayer, usePopupLevel } from "./layers";
import { EDGE_PADDING, usePopupInput } from "./popup-input";
import { formWaitChanged, isThenable, useJoinedRef, waitFor } from "./wait";
import { usePortalScope } from "./palette-scope";

export type FormProps<Values extends Record<string, unknown> = Record<string, unknown>> = PartProps<"form"> & {
  /** When fields first show their errors. */
  validationMode?: "onSubmit" | "onBlur" | "onChange";
  /** Errors from outside the form, e.g. a server response, keyed by field name. */
  errors?: Record<string, string | string[]>;
  /** Called with the values of every named control once the form is valid. */
  onFormSubmit?: (values: Values, details: SubmitDetails) => void;
  /** Validate every field, or one by name, on demand: `actionsRef.current?.validate()`. */
  actionsRef?: React.RefObject<ValidateActions | null>;
  /**
   * When `onSubmit` or `onFormSubmit` returns a promise, the form waits for it (DECISIONS 260): a second submit, by a button or by Enter in a
   * field, is ignored until it settles, and its submit buttons (inside it, or outside with `form="…"`) are busy, the ring after 300ms. A rejection
   * ends the wait and is raised again, so say why in the app. On by default; `false` submits every time.
   */
  waitForAnswer?: boolean;
  /** The default `reserveError` of the fields inside: each holds its error's room under the control, shared with its hint. A field's own `reserveError` (`false` included) wins. */
  reserveErrors?: boolean;
};

export function Form<Values extends Record<string, unknown> = Record<string, unknown>>({ reserveErrors, ...rest }: FormProps<Values>) {
  // In a card a form is one step up (take A′, item 2): what it holds takes lg where it names no size. A search form (role="search") is never a card form:
  // what it holds takes its ordinary size, as a SearchField's own form does (the decider's answer on PR 2; Astra's second review).
  const cardForm = useCardForm();
  const form = rest.role === "search" ? outOfCardForm(<FormBody<Values> {...rest} />) : cardForm.wrap(<FormBody<Values> {...rest} />);
  return reserveErrors === undefined ? form : <ReserveErrorsContext.Provider value={reserveErrors}>{form}</ReserveErrorsContext.Provider>;
}

/** A Field validator's promise that a submit started, and the value it was asked about. */
interface PendingCheck {
  value: unknown;
  answer: PromiseLike<unknown>;
  pass: number;
}

/**
 * The checks a Form runs its Fields' validators through (`FormChecks`): Base UI validates without waiting, so a submit that starts a validator's promise
 * is held here until every answer is in, then submitted again with the answers held, so the field answers at once and Base UI refuses or allows the
 * submit itself (DECISIONS 480, item 5).
 */
function useFormChecks() {
  return React.useState(() => {
    // The submit now being validated: each submit's capture phase starts a new pass, so a promise started by an earlier validation (on change, on blur) is not held.
    let pass = 0;
    const pending = new Map<object, PendingCheck>();
    let held: Map<object, { value: unknown; answer: unknown }> | null = null;
    const checks: FormChecks = {
      run(field, value, validate) {
        const answer = held?.get(field);
        if (answer && sameValue(answer.value, value)) return answer.answer as ReturnType<typeof validate>;
        const result = validate();
        if (isThenable(result)) pending.set(field, { value, answer: result, pass });
        else pending.delete(field);
        return result;
      },
    };
    return {
      checks,
      begin() { pass += 1; },
      /** The promises the submit now being validated started, taken out of the list. */
      take(): Array<[object, PendingCheck]> {
        const now = [...pending].filter(([, check]) => check.pass === pass);
        for (const [field] of now) pending.delete(field);
        return now;
      },
      /** Run `submit` with these answers held, so the fields asked the same question answer at once. */
      replay(answers: Map<object, { value: unknown; answer: unknown }>, submit: () => void) {
        held = answers;
        try { submit(); } finally { held = null; }
      },
    };
  })[0];
}

function FormBody<Values extends Record<string, unknown> = Record<string, unknown>>({ className, onSubmit, onFormSubmit, onSubmitCapture, waitForAnswer = true, ref, children, ...props }: Omit<FormProps<Values>, "reserveErrors">) {
  const own = React.useRef<HTMLFormElement | null>(null);
  const checks = useFormChecks();
  // A submit held for a validator's answer: a second one meanwhile is refused (it would be sent twice once the answers are in).
  const holding = React.useRef(false);
  const [waiting, setWaiting] = React.useState(0);
  const now = React.useRef(0);
  // A submit refused while the form waits is refused whole: Base UI calls `onFormSubmit` straight after `onSubmit`, in the same task.
  const refused = React.useRef(false);
  // Whether the form now waits for this result: the caller then cancels the native submit (Base UI cancels it only for `onFormSubmit`).
  const track = (result: unknown) => {
    if (!waitForAnswer || !isThenable(result)) return false;
    waitFor(result, (step) => setWaiting((now.current += step)));
    return true;
  };
  // The submit buttons read the wait from their own form when any form says its wait changed, so one outside the form (`form="…"`) hears it as well
  // as one inside, and a form that is replaced or removed (a keyed Form remounted mid-wait) says so too and frees them.
  React.useLayoutEffect(() => {
    formWaitChanged();
    // On unmount, once the form has left the page (a microtask after the commit), so a button reads the form it now belongs to, or none.
    return () => queueMicrotask(formWaitChanged);
  }, [waiting]);
  return (
    <BaseForm
      {...props}
      ref={useJoinedRef(ref, own)}
      data-waiting={waiting > 0 ? "" : undefined}
      className={withClass("basalt-form", className)}
      onSubmitCapture={(event) => {
        checks.begin();
        onSubmitCapture?.(event);
      }}
      onSubmit={(event) => {
        refused.current = now.current > 0 || holding.current;
        if (refused.current) {
          event.preventDefault();
          return;
        }
        // Base UI let the submit through with a validator's answer still pending (it counts as valid): nothing is sent until every answer is in.
        const waiting = checks.take();
        if (waiting.length) {
          event.preventDefault();
          refused.current = true;
          holding.current = true;
          const form = event.currentTarget;
          const submitter = (event.nativeEvent as SubmitEvent).submitter ?? null;
          void Promise.allSettled(waiting.map(([, check]) => check.answer)).then((outcomes) => {
            // A task later, so Base UI's own wait for each answer (which shows the field's error) has run first.
            window.setTimeout(() => {
              holding.current = false;
              // A validator that failed to answer sends nothing (Base UI keeps the field's last verdict); nor does a form that has left the page.
              if (!form.isConnected || outcomes.some((outcome) => outcome.status === "rejected")) return;
              const answers = new Map(waiting.map(([field, check], index) => [field, { value: check.value, answer: (outcomes[index] as PromiseFulfilledResult<unknown>).value }]));
              checks.replay(answers, () => {
                const from = submitter instanceof HTMLElement && submitter.isConnected && (submitter as HTMLButtonElement).form === form ? submitter : null;
                try {
                  form.requestSubmit(from);
                } catch {
                  form.requestSubmit();
                }
              });
            });
          });
          return;
        }
        // An `onSubmit` that returns a promise is the app's own submit, waited for here: the page must not also submit and navigate.
        if (track(onSubmit?.(event))) event.preventDefault();
      }}
      onFormSubmit={onFormSubmit ? (values, details) => {
        if (refused.current) return;
        track(onFormSubmit(values as Values, details));
      } : undefined}
    >
      <FormChecksContext.Provider value={checks.checks}>{children}</FormChecksContext.Provider>
    </BaseForm>
  );
}

export interface FieldsetProps extends PartProps<"fieldset"> {
  legend: React.ReactNode;
  disabled?: boolean;
}

/** A named group of related fields. Disabling the group disables its controls. */
export function Fieldset({ legend, children, className, disabled = false, ...props }: FieldsetProps) {
  const disabledByParent = useFieldsetDisabled();
  return (
    <BaseFieldset.Root {...props} disabled={disabled || disabledByParent} className={withClass("basalt-fieldset", className)}>
      <FieldsetDisabledProvider value={disabled || disabledByParent}>
        <BaseFieldset.Legend className="basalt-fieldset-legend">{legend}</BaseFieldset.Legend>
        {children}
      </FieldsetDisabledProvider>
    </BaseFieldset.Root>
  );
}

export interface ComboboxOption {
  value: string;
  label: string;
  /** A second line under the label (13/18, tertiary, one line). Use it only when the label can't tell options apart. It is searched too, after the label. */
  description?: string;
  disabled?: boolean;
}

export interface ComboboxProps {
  options: readonly ComboboxOption[];
  value?: string | null;
  defaultValue?: string | null;
  onValueChange?: (value: string | null, details: ChangeDetails) => void;
  inputValue?: string;
  defaultInputValue?: string;
  onInputValueChange?: (value: string, details: ChangeDetails) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: OpenChangeDetails) => void;
  onOpenChangeComplete?: (open: boolean) => void;
  /** Called as the highlight moves; the value is `undefined` when nothing is highlighted. */
  onItemHighlighted?: (value: string | undefined, details: HighlightDetails) => void;
  /** Imperative handle: `unmount()` ends a closing animation you ran yourself (call `details.preventUnmountOnClose()` first); `close()` closes. */
  actionsRef?: React.RefObject<PopupActions | null>;
  name?: string;
  form?: string;
  id?: string;
  /** The browser's autofill hint for the field ("street-address"). Default "off": the field filters a list, and a browser's own list would cover it. */
  autoComplete?: string;
  /** Your own match test, over the option values: return false to hide one. `null` turns filtering off. */
  filter?: null | ((value: string, query: string, itemToString?: (value: string) => string) => boolean);
  required?: boolean;
  readOnly?: boolean;
  disabled?: boolean;
  /** Open the list when the input is clicked, not only when it is typed in. */
  openOnInputClick?: boolean;
  /** Highlight the first match as you type, so Enter chooses it. */
  autoHighlight?: boolean;
  highlightItemOnHover?: boolean;
  loopFocus?: boolean;
  /** Show at most this many matches. */
  limit?: number;
  modal?: boolean;
  locale?: string | string[];
  inputRef?: React.Ref<HTMLInputElement>;
  placeholder?: string;
  emptyMessage?: string;
  controlSize?: ControlSize;
  className?: string;
  "aria-label"?: string;
  inputProps?: Omit<React.ComponentProps<"input">, "className" | "value" | "defaultValue" | "children">;
}

/** A searchable Select. The chosen value must come from the supplied options. Label it with Field; in a required field it carries `required`. */
export function Combobox({ options, placeholder = "Search…", emptyMessage = "No options match.", controlSize: ownSize, className, inputProps, modal = false, inputRef, autoComplete = "off", "aria-label": label, onOpenChange, onOpenChangeComplete, ...props }: ComboboxProps) {
  const controlSize = useControlSize(ownSize);
  const portalScope = usePortalScope();
  // Typing or a key that opens or closes the list runs no transition; a pointer runs the shipped one (micro-details m4, K8).
  const mark = usePopupInput<OpenChangeDetails>(onOpenChange, onOpenChangeComplete);
  const mirror = useMirrorRef(inputRef);
  const layer = useFloatingLayer();
  const level = usePopupLevel();
  const byValue = new Map(options.map((option) => [option.value, option]));
  // A description is a search keyword: with none given, a typed query also finds the words under a label.
  const described = options.some((option) => option.description);
  const inRequiredField = useInRequiredField();
  const describedFilter = (value: string, query: string) => {
    const needle = query.trim().toLowerCase();
    if (!needle) return true;
    const option = byValue.get(value);
    return `${option?.label ?? value}`.toLowerCase().includes(needle) || (option?.description?.toLowerCase().includes(needle) ?? false);
  };
  return (
    <BaseCombobox.Root {...(described && props.filter === undefined ? { filter: describedFilter } : null)} {...props} onOpenChange={(open, details) => mark.change(open, details as OpenChangeDetails)} onOpenChangeComplete={mark.complete} autoComplete={autoComplete} required={props.required ?? (inRequiredField || undefined)} inputRef={mirror} modal={modal} items={options.map((option) => option.value)} itemToStringLabel={(value) => byValue.get(value)?.label ?? value}>
      <BaseCombobox.InputGroup className={join("basalt-combobox", className)}>
        {/* Its text is matched, not read: the browser's correction is off unless the caller's inputProps say otherwise (m3 F5). */}
        <BaseCombobox.Input autoComplete={autoComplete} autoCorrect="off" autoCapitalize="off" spellCheck={false} {...inputProps} aria-label={label ?? inputProps?.["aria-label"]} placeholder={placeholder} data-size={controlSize} className="basalt-input basalt-combobox-input" />
        <BaseCombobox.Trigger render={<IconButton icon={CaretUpDownIcon} iconSlot="select-caret" label="Show options" size={controlSize} />} className="basalt-combobox-trigger" />
      </BaseCombobox.InputGroup>
      <BaseCombobox.Portal {...portalScope}>
        <BaseCombobox.Positioner sideOffset={6} collisionPadding={EDGE_PADDING} style={layer} className="basalt-positioner">
          <BaseCombobox.Popup data-level={level} data-input={mark.input} className="basalt-menu basalt-combobox-popup">
            <MenuPort field>
            <GlidePlate />
            <BaseCombobox.Empty className="basalt-combobox-empty">{emptyMessage}</BaseCombobox.Empty>
            <BaseCombobox.List>
              {(value: string) => (
                <BaseCombobox.Item key={value} value={value} disabled={byValue.get(value)?.disabled} data-described={byValue.get(value)?.description ? "" : undefined} data-lead="" className="basalt-menu-item">
                  <span className="basalt-menu-check"><BaseCombobox.ItemIndicator className="basalt-select-check"><Icon icon={CheckGlyph} size={16} /></BaseCombobox.ItemIndicator></span>
                  <span className="basalt-menu-item-label">{byValue.get(value)?.label ?? value}</span>
                  {byValue.get(value)?.description ? <span className="basalt-menu-item-description">{byValue.get(value)?.description}</span> : null}
                </BaseCombobox.Item>
              )}
            </BaseCombobox.List>
            </MenuPort>
          </BaseCombobox.Popup>
        </BaseCombobox.Positioner>
      </BaseCombobox.Portal>
    </BaseCombobox.Root>
  );
}

export interface NumberFieldProps extends PartProps<"div", "onChange" | "defaultValue" | "children" | "value"> {
  value?: number | null;
  defaultValue?: number;
  min?: number;
  max?: number;
  step?: number | "any";
  /** Step used with Alt held. */
  smallStep?: number;
  /** Step used with Shift held or Page Up and Down. */
  largeStep?: number;
  /**
   * Keep a typed number that is outside `min` and `max` rather than bring it to the nearer bound at blur. Off by default: a typed 180 with a maximum
   * of 120 becomes 120 at blur, in the box the person is looking at. Turn it on for a number where a silent clamp costs (a dose, a price), with the
   * field's own error words for the range.
   */
  allowOutOfRange?: boolean;
  allowWheelScrub?: boolean;
  snapOnStep?: boolean;
  /** How the number is written, as `Intl.NumberFormat` options. */
  format?: Intl.NumberFormatOptions;
  locale?: string | string[];
  id?: string;
  name?: string;
  form?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** Called with each number the field accepts. Text that is not a number (a draft) never calls it. */
  onValueChange?: (value: number | null, details: ChangeDetails) => void;
  /** Called when a number is settled (blur, a step). Not called while the box holds text that is not a number. */
  onValueCommitted?: (value: number | null, details: CommitDetails) => void;
  inputRef?: React.Ref<HTMLInputElement>;
  controlSize?: ControlSize;
  "aria-label"?: string;
  decrementLabel?: string;
  incrementLabel?: string;
  /**
   * The words said when the box holds text that is not a number ("85 PSI", "--5", an English "1,5"): shown at blur or at a refused submit, in a
   * `Field`'s error seat, and the input's `validationMessage` outside one. Default "Enter a number."
   */
  invalidNumberMessage?: string;
  inputProps?: Omit<React.ComponentProps<"input">, "className" | "value" | "defaultValue">;
}

type BaseUIEvent<E> = E & { preventBaseUIHandler?: () => void };

/** The focused element, followed into open shadow roots, as Base UI finds it: a field inside a shadow root is focused when its host's root says so. */
function focusedIn(doc: Document): Element | null {
  let element = doc.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

/**
 * Numeric entry with locale-aware formatting and bounded keyboard/button stepping. Nothing typed, pasted or dropped is blocked: text that is not a
 * number stays in the box as it was entered (a draft), the field keeps the last number it accepted, and the draft is invalid at once (Enter and a
 * submit are refused) and said at blur ("Enter a number."). A step, a reset, or a new value from the app while the field is not focused ends it.
 */
export function NumberField({ controlSize: ownSize, className, inputProps, "aria-label": label, decrementLabel = "Decrease value", incrementLabel = "Increase value", inputRef, invalidNumberMessage = "Enter a number.", onValueChange, onValueCommitted, ...props }: NumberFieldProps) {
  const controlSize = useControlSize(ownSize);
  const hidden = React.useRef<HTMLInputElement | null>(null);
  const visible = React.useRef<HTMLInputElement | null>(null);
  const mirror = useMirrorRef(inputRef);
  const hiddenRef = React.useCallback((input: HTMLInputElement | null) => { hidden.current = input; mirror(input); }, [mirror]);
  const field = useFieldDraft();
  // `shown` is the text the box shows in place of Base UI's own: a draft, or a number typed with white space round it. `draft` says which.
  const [box, setBox] = React.useState<{ shown: string | null; draft: boolean; said: boolean }>({ shown: null, draft: false, said: false });
  const draftNow = React.useRef(false);
  draftNow.current = box.draft;
  // A change Basalt let through to Base UI, held as a draft until Base UI takes it as a number (rule 1): Base UI calls onValueChange inside its own
  // change handler when it does, so the verdict is reached on the input itself, whatever an app's handler does to the event's bubbling.
  const pending = React.useRef<{ text: string; trimmed: string; wasDraft: boolean } | null>(null);

  const setValidity = React.useCallback((words: string) => {
    visible.current?.setCustomValidity(words);
    hidden.current?.setCustomValidity(words);
  }, []);
  // The ref follows at once, not at the next render: a blur or a commit in the same task as the change (a script, a fast hand) reads it.
  const toDraft = React.useCallback((text: string) => {
    draftNow.current = true;
    setValidity(invalidNumberMessage);
    setBox((was) => ({ shown: text, draft: true, said: was.draft && was.said }));
  }, [invalidNumberMessage, setValidity]);
  const endDraft = React.useCallback((shown: string | null = null, again = draftNow.current) => {
    draftNow.current = false;
    setValidity("");
    setBox({ shown, draft: false, said: false });
    // A draft that ends on the number the field already held changes no value, so Base UI would not validate again: the field is asked to.
    if (again) field?.revalidate();
  }, [field, setValidity]);

  // The words reach the Field this control sits in, and whether they show at blur (a submit Base UI's form refused for this draft is the Field's to see).
  const shows = box.draft && box.said;
  React.useEffect(() => {
    field?.report(box.draft ? invalidNumberMessage : null, shows);
  }, [field, box.draft, shows, invalidNumberMessage]);
  React.useEffect(() => () => field?.report(null, false), [field]);

  // The app's value wins once focus is out: a new controlled value, `disabled` or `readOnly` ends a draft; so does a form's reset.
  const controlled = props.value;
  React.useEffect(() => {
    if (draftNow.current && visible.current && focusedIn(visible.current.ownerDocument) !== visible.current) endDraft();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new value from the app is the only cause
  }, [controlled]);
  React.useEffect(() => {
    if ((props.disabled || props.readOnly) && draftNow.current) endDraft();
  }, [props.disabled, props.readOnly, endDraft]);
  // A reset that goes through ends a draft; one the page cancels leaves the draft as it is (the form the box belongs to when the reset fires).
  useFormReset(visible, () => { if (draftNow.current) endDraft(); });
  // A typed number the app vetoed in `onValueChange` (`details.cancel()`): the field keeps the number it held, and the typed text stays while the person
  // types (Base UI puts the held number back at blur). A submit before then first puts the held number back in the box, by the path a keystroke takes,
  // so what is seen is what is sent. Heard in the capture phase on the box's tree, for the form the box belongs to.
  const vetoed = React.useRef(false);
  React.useEffect(() => {
    const element = visible.current;
    if (!element) return undefined;
    const tree = element.getRootNode() as Document | ShadowRoot;
    const onSubmit = (event: Event) => {
      if (!vetoed.current || event.target !== element.form || event.target === null) return;
      vetoed.current = false;
      const held = hidden.current && hidden.current.value !== "" ? Number(hidden.current.value) : null;
      const text = held === null || Number.isNaN(held) ? "" : new Intl.NumberFormat(props.locale, props.format).format(held);
      if (element.value === text) return;
      element.value = element.defaultValue;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(element, text);
      element.dispatchEvent(new Event("input", { bubbles: true }));
    };
    tree.addEventListener("submit", onSubmit, true);
    return () => tree.removeEventListener("submit", onSubmit, true);
  }, [props.locale, props.format]);
  // A refused native submit fires `invalid` on the box: the words show. (Base UI's form reads validity without the event; `refused` covers it.)
  React.useEffect(() => {
    const inputs = [visible.current, hidden.current].filter((input): input is HTMLInputElement => input !== null);
    const say = () => { if (draftNow.current) setBox((was) => ({ ...was, said: true })); };
    for (const input of inputs) input.addEventListener("invalid", say);
    return () => { for (const input of inputs) input.removeEventListener("invalid", say); };
  }, []);

  // Text typed before the page hydrated (m3 F11): React would write Base UI's value over it on the next render, so it is taken as typed, by the same
  // path a keystroke takes (an input event: a number, a draft or a number with white space round it).
  useEarlyInput(visible, (early) => {
    // Once the hydrating commit is over (an event dispatched inside it is not handled as a keystroke): React's change tracker saw the typed text at
    // hydration, so it is shown the server's value first (the element's own setter), then the typed text is put back past it (the prototype's setter),
    // as a keystroke would leave it, and the input event reaches onChange.
    queueMicrotask(() => {
      const input = visible.current;
      if (!input) return;
      input.value = input.defaultValue;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, early.text);
      input.setSelectionRange(early.start, early.end, early.direction);
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
  });

  const own = inputProps ?? {};
  const keyDown = (event: BaseUIEvent<React.KeyboardEvent<HTMLInputElement>>) => {
    own.onKeyDown?.(event);
    // A key an input method is composing with is its own (m3 X1): Base UI's handler, which tests only `which`, does not see it, and nothing is prevented.
    if (isComposingKey(event.nativeEvent)) {
      event.preventBaseUIHandler?.();
      return;
    }
    // A printable key always reaches the box: Base UI would refuse one outside its alphabet. What it makes is judged as a change.
    if (Array.from(event.key).length === 1 && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventBaseUIHandler?.();
      return;
    }
    // A step, and Home or End onto a bound, replace a draft; Base UI steps from the last number the field read.
    pending.current = null;
    const steps = event.key === "ArrowUp" || event.key === "ArrowDown" || (event.key === "Home" && props.min != null) || (event.key === "End" && props.max != null);
    if (steps && draftNow.current && !props.readOnly && !props.disabled) endDraft();
  };
  const paste = (event: BaseUIEvent<React.ClipboardEvent<HTMLInputElement>>) => {
    own.onPaste?.(event);
    // The browser inserts what was pasted, and it arrives as a change: Base UI's own paste would read "85 PSI" as 85 and say nothing.
    event.preventBaseUIHandler?.();
  };
  const change = (event: BaseUIEvent<React.ChangeEvent<HTMLInputElement>>) => {
    own.onChange?.(event);
    const text = event.currentTarget.value;
    const trimmed = text.trim();
    pending.current = null;
    vetoed.current = false;
    if (trimmed === "") {
      endDraft();
      return;
    }
    if (!numberShaped(trimmed, props.locale)) {
      // Rules 2 and 3: not a number in this language. Base UI is not given it.
      event.preventBaseUIHandler?.();
      toDraft(text);
      return;
    }
    // It may be a number. It is a draft until Base UI says otherwise (its onValueChange, below, inside its own handler), so nothing between could read
    // it as valid; Base UI reads the text with its white space taken off. A pending verdict lasts only for this event.
    pending.current = { text, trimmed, wasDraft: draftNow.current };
    toDraft(text);
    queueMicrotask(() => { pending.current = null; });
    if (trimmed !== text) Object.defineProperty(event, "currentTarget", { value: { value: trimmed }, configurable: true, writable: true });
  };
  const blur = (event: React.FocusEvent<HTMLInputElement>) => {
    own.onBlur?.(event);
    pending.current = null;
    // Base UI puts a vetoed number's held value back in the box at blur.
    vetoed.current = false;
    if (draftNow.current) setBox((was) => ({ ...was, said: true }));
    // A number typed with white space round it: Base UI writes the number at blur, and the box shows it.
    else if (box.shown !== null) setBox({ shown: null, draft: false, said: false });
  };

  // A stepper press replaces a draft too (Base UI steps from the last number the field read).
  const stepEnds = () => { pending.current = null; if (draftNow.current && !props.readOnly && !props.disabled) endDraft(); };
  // So does a wheel scrub, and only a scrub: the same test Base UI's own listener makes (focused, not a pinch, not a horizontal gesture unless Shift swaps
  // the axis), in the capture phase on the input, so the draft has ended before Base UI's listener steps and commits.
  const scrubs = Boolean(props.allowWheelScrub) && !props.disabled && !props.readOnly;
  React.useEffect(() => {
    const input = visible.current;
    if (!input || !scrubs) return undefined;
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || focusedIn(input.ownerDocument) !== input) return;
      const horizontal = Math.abs(event.deltaX) > Math.abs(event.deltaY);
      const delta = event.shiftKey && horizontal ? event.deltaX : event.deltaY;
      if (delta === 0 || (!event.shiftKey && horizontal)) return;
      stepEnds();
    };
    input.addEventListener("wheel", wheel, { capture: true, passive: true });
    return () => input.removeEventListener("wheel", wheel, { capture: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- stepEnds reads refs and the props named here
  }, [scrubs]);
  return (
    <BaseNumberField.Root
      {...props}
      inputRef={hiddenRef}
      onValueChange={(value, details) => {
        // Base UI read the text this change brought as a number: the draft it was held as ends (a number typed with white space round it shows as typed).
        // The app's verdict is settled first: a veto (`details.cancel()`) leaves the held number as the field's value, and a submit puts it back in the box.
        const was = pending.current;
        pending.current = null;
        onValueChange?.(value, details as ChangeDetails);
        if (was) {
          vetoed.current = details.isCanceled;
          endDraft(was.text === was.trimmed ? null : was.text, was.wasDraft);
        }
      }}
      onValueCommitted={(value, details) => {
        // A commit Base UI reports at blur while the box holds a draft is held back: the number it names is not what the box says.
        if (draftNow.current) return;
        onValueCommitted?.(value, details as CommitDetails);
      }}
      className={withClass("basalt-number", className)}
    >
      <BaseNumberField.Group className="basalt-number-group" data-size={controlSize} {...(shows ? { "data-invalid": "" } : null)}>
        <BaseNumberField.Decrement aria-label={decrementLabel} render={<IconButton icon={MinusGlyph} label={decrementLabel} size={controlSize} />} onPointerDown={stepEnds} onClick={stepEnds} />
        <BaseNumberField.Input
          {...own}
          ref={visible}
          {...(box.shown !== null ? { value: box.shown } : null)}
          {...(shows ? { "aria-invalid": true } : null)}
          onKeyDown={keyDown}
          onPaste={paste}
          onChange={change}
          onBlur={blur}
          aria-label={label ?? own["aria-label"]}
          className="basalt-input basalt-number-input"
          data-size={controlSize}
        />
        <BaseNumberField.Increment aria-label={incrementLabel} render={<IconButton icon={PlusGlyph} label={incrementLabel} size={controlSize} />} onPointerDown={stepEnds} onClick={stepEnds} />
      </BaseNumberField.Group>
    </BaseNumberField.Root>
  );
}

export type SliderProps<Value extends number | readonly number[] = number> = PartProps<"div", "defaultValue" | "value" | "children"> & {
  value?: Value;
  defaultValue?: Value;
  min?: number;
  max?: number;
  step?: number;
  largeStep?: number;
  /** The least distance allowed between range thumbs. */
  minStepsBetweenValues?: number;
  orientation?: "horizontal" | "vertical";
  /** Whether a thumb's edge or its centre stops at the ends of the track. */
  thumbAlignment?: "center" | "edge" | "edge-client-only";
  /** What range thumbs do when one meets another. */
  thumbCollisionBehavior?: "push" | "swap" | "none";
  disabled?: boolean;
  name?: string;
  form?: string;
  format?: Intl.NumberFormatOptions;
  locale?: string | string[];
  onValueChange?: (value: Value extends number ? number : Value, details: ChangeDetails) => void;
  onValueCommitted?: (value: Value extends number ? number : Value, details: CommitDetails) => void;
  label: string;
  showValue?: boolean;
  /** Names for each range thumb, e.g. ["Minimum budget", "Maximum budget"]. */
  thumbLabels?: readonly string[];
  /** The spoken value of a thumb, e.g. "$20". */
  getValueText?: (formattedValue: string, value: number, index: number) => string;
};

/**
 * The slider's printed value is `aria-hidden` (the thumb says its own value), and Base UI still marks its `output` `aria-live="off"`.
 * An element holding any `aria-live` stays in the accessibility tree behind an open modal, so the attribute is dropped here.
 */
function withoutLive({ "aria-live": _live, ...props }: React.ComponentProps<"output">) {
  return <output {...props} />;
}

/** A bounded scalar or range; arrow keys step, Home/End jump to bounds. */
export function Slider<Value extends number | readonly number[]>({ label, showValue = true, thumbLabels, getValueText, className, ...props }: SliderProps<Value>) {
  const labelId = React.useId();
  const value = props.value ?? props.defaultValue ?? 0;
  const count = Array.isArray(value) ? value.length : 1;
  return (
    <BaseSlider.Root {...props} className={withClass("basalt-slider", className)}>
      <div className="basalt-progress-head">
        <span id={labelId} className="basalt-progress-label">{label}</span>
        {showValue ? <BaseSlider.Value className="basalt-progress-value" aria-hidden="true" render={withoutLive} /> : null}
      </div>
      <BaseSlider.Control className="basalt-slider-control">
        <BaseSlider.Track className="basalt-slider-track">
          <BaseSlider.Indicator className="basalt-slider-indicator" />
          {Array.from({ length: count }, (_, index) => (
            <BaseSlider.Thumb key={index} index={index} className="basalt-slider-thumb" aria-labelledby={count === 1 && !thumbLabels ? labelId : undefined} getAriaLabel={thumbLabels || count > 1 ? () => thumbLabels?.[index] ?? `${label} ${index + 1}` : undefined} getAriaValueText={getValueText} />
          ))}
        </BaseSlider.Track>
      </BaseSlider.Control>
    </BaseSlider.Root>
  );
}
