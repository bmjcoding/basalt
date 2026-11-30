import { Field as BaseField } from "@base-ui/react/field";
import { useFieldRootContext } from "@base-ui/react/internals/field-root-context";
import { useFormContext } from "@base-ui/react/internals/form-context";
import * as React from "react";
import { flushSync } from "react-dom";

import { IconButton } from "./button";
import type { ControlSize } from "./button";
import type { CalendarProps } from "./calendar";
import { CALENDAR_WORDS, changeDetails, formatRangeWith, holdMonth, orderedRange, rangeFormat, settingOf, useToday } from "./calendar-parts";
import type { CalendarPreset, CalendarWords, CivilDateRange } from "./calendar-parts";
import {
  civilDateToISO,
  compareCivilDates,
  datePattern,
  daysInMonth,
  deviceToday,
  formatBound,
  formatCivilDate,
  formatMonth,
  formatNumeric,
  monthOf,
  readDateText,
  sameDay,
  weekStartOf,
} from "./civil-date";
import type { CivilDate, CivilMonth, ReadText, Weekday } from "./civil-date";
import { useEarlyInput, restoreSelection } from "./early-text";
import { useFieldDraft, useFormReset } from "./field";
import { FieldGroupContext } from "./field-group";
import { CalendarGlyph } from "./glyphs/calendar";
import { Icon } from "./icon";
import { ModalDepth, ModalHost, useControlSize, useFloatingLayer, usePopupLevel } from "./layers";
import { lazyDatePopup } from "./lazy-date-popup";
import { isComposingKey } from "./platform";
import { causeOf } from "./popup-input";
import type { PopupCause } from "./popup-input";
import type { ChangeDetails, ValidateActions } from "./types";
import { join } from "./utils";
import { useJoinedRef } from "./wait";

// The date field (blocks H1, decided by the council; the implementation hasn't been reviewed). One box drawn as `Input` with the calendar's button inside
// its end. A form receives exactly one entry under the field's name: `YYYY-MM-DD`, or "" when empty. The box a person types in is unnamed; the named
// input is a twin, a visually hidden Base UI `Field.Control` carrying the ISO string, the name, `form`, `required` and `disabled`, as Base UI's own Select
// and NumberField carry theirs. Outside a `Field` the field draws its own bare field root on the element it already draws, so a Basalt `Form` lists and
// validates it. Text that is not a date that can be chosen is a draft (NumberField's rule): it stays as typed, the value stays the last date accepted,
// and both inputs carry the words as custom validity at once; what is seen waits for blur or a refused submit.

/** The date field's words, for translation: the calendar's and its own. */
export interface DateFieldWords extends CalendarWords {
  /** "Choose date": the button's name, after the field's label. */
  open: string;
  /** The pattern's letters: "YYYY", "MM", "DD". */
  letters: { year: string; month: string; day: string };
  /** "Enter a date as MM/DD/YYYY." */
  format: (pattern: string) => string;
  /** "Enter the year in full, as MM/DD/YYYY." */
  year: (pattern: string) => string;
  /** "There is no month 13. Enter a date as MM/DD/YYYY." */
  month: (typed: string, pattern: string) => string;
  /** "February 2027 has 28 days." */
  days: (month: string, count: number) => string;
  /** "Choose a day from Dec 1, 2026 to Jan 30, 2027." (with one bound: "Choose Dec 1, 2026 or a later day.", "Choose Jan 30, 2027 or an earlier day.") */
  range: (first: string | null, last: string | null) => string;
  /** "Sun, Dec 6: Closed Sundays and Mondays. Choose another day." */
  unavailableDay: (day: string, reason: string) => string;
}

/** The default words (US English). */
export const DATE_FIELD_WORDS: DateFieldWords = {
  ...CALENDAR_WORDS,
  open: "Choose date",
  letters: { year: "YYYY", month: "MM", day: "DD" },
  format: (pattern) => `Enter a date as ${pattern}.`,
  year: (pattern) => `Enter the year in full, as ${pattern}.`,
  month: (typed, pattern) => `There is no month ${typed}. Enter a date as ${pattern}.`,
  days: (month, count) => `${month} has ${count} days.`,
  range: (first, last) => (first && last ? `Choose a day from ${first} to ${last}.` : first ? `Choose ${first} or a later day.` : `Choose ${last} or an earlier day.`),
  unavailableDay: (day, reason) => `${day}: ${reason}. Choose another day.`,
};

export interface DateFieldProps {
  value?: CivilDate | null;
  defaultValue?: CivilDate | null;
  /** A date that exists and can be chosen, or null when the box is emptied. Never called with a draft. */
  onValueChange?: (date: CivilDate | null, details: ChangeDetails) => void;
  /** The name the ISO date is submitted under (a surrounding `Field`'s `name` wins, as Base UI orders them). */
  name?: string;
  /** The form the field belongs to, by its id: the entry, the box's validity and its focus go there. */
  form?: string;
  /** The text box's: a label's `for` and a query reach the box a person types in. */
  id?: string;
  required?: boolean;
  disabled?: boolean;
  readOnly?: boolean;
  /** The first day that can be chosen, inclusive. */
  min?: CivilDate;
  /** The last day that can be chosen, inclusive. */
  max?: CivilDate;
  day?: CalendarProps["day"];
  /** The app's today. Default: the device's date, read after mount. */
  today?: CivilDate;
  /** Default "en-US", never the runtime's. */
  locale?: string | string[];
  weekStart?: Weekday;
  /** The box's height, as `Input`'s: 32 at `md`; 44 on a coarse pointer and under 720. */
  controlSize?: ControlSize;
  /** Days a press in the calendar chooses at once ("Today", "In a week"): a row under its day line (the look port, M5). */
  presets?: readonly CalendarPreset<CivilDate>[];
  /** The calendar's caption is a month select and a year select (the look port, M5). */
  monthSelect?: boolean;
  "aria-label"?: string;
  /** The text box. */
  inputRef?: React.Ref<HTMLInputElement>;
  inputProps?: Omit<React.ComponentProps<"input">, "className" | "value" | "defaultValue" | "type" | "name" | "form" | "id">;
  className?: string;
  words?: Partial<DateFieldWords>;
}

/** The focused element, followed into open shadow roots. */
function focusedIn(doc: Document): Element | null {
  let element = doc.activeElement;
  while (element?.shadowRoot?.activeElement) element = element.shadowRoot.activeElement;
  return element;
}

/**
 * Whether a control is disabled now, whatever made it so (the prop, a disabled Field or Fieldset, a native fieldset), read from the page (`:disabled`): the
 * twin follows, so Base UI unregisters it exactly when FormData drops it (FileInput's watch; a fieldset the control is moved into after mount is not
 * watched). Shared by DateField's box and DatePicker's button.
 */
function usePageDisabled(control: React.RefObject<HTMLInputElement | HTMLButtonElement | null>, form: string | undefined): boolean {
  // The Basalt Form the control is rendered in (by the React tree), for its submit: Base UI's own form context, a published export.
  const formContext = useFormContext();
  const [pageDisabled, setPageDisabled] = React.useState(false);
  const disabledNow = React.useRef(false);
  disabledNow.current = pageDisabled;
  React.useLayoutEffect(() => {
    const element = control.current;
    if (!element) return undefined;
    const read = () => setPageDisabled(element.matches(":disabled"));
    read();
    const watch = new MutationObserver(read);
    watch.observe(element, { attributes: true, attributeFilter: ["disabled"] });
    for (let set = element.closest("fieldset"); set; set = set.parentElement?.closest("fieldset") ?? null) watch.observe(set, { attributes: true, attributeFilter: ["disabled"] });
    // A fieldset disabled (or enabled) in the same task as a submit is seen by FormData at once, before the observer runs: the form's submit is heard at the form
    // itself, before the page's handlers, and the twin's registration is brought in line synchronously, so the callback lists the field exactly when FormData does.
    // Every form that can read the field is heard: the one the control belongs to (`form="…"` may name another), the one it sits in, and the Basalt Form it is
    // rendered in by the React tree (which a portal can put anywhere in the page). The document hears a submit first, in its capture phase, before any form's
    // own handlers.
    const doc = element.ownerDocument;
    const beforeSubmit = (event: Event) => {
      const target = event.target;
      if (target !== element.form && target !== element.closest("form") && target !== formContext.elementRef.current) return;
      const now = element.matches(":disabled");
      if (now !== disabledNow.current) flushSync(() => setPageDisabled(now));
    };
    doc.addEventListener("submit", beforeSubmit, true);
    return () => {
      watch.disconnect();
      doc.removeEventListener("submit", beforeSubmit, true);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the form attribute is the only cause; the context's ref is stable
  }, [form]);
  return pageDisabled;
}

/**
 * A date typed or chosen from a calendar (blocks H1, decided by the council; the implementation hasn't been reviewed). One box with the calendar's button
 * inside its end; from 720 the calendar opens in a popover, under 720 in a bottom sheet, and focus returns to what opened it. It reads the locale's numeric
 * order and `YYYY-MM-DD`, refuses a date that does not exist in words ("February 2027 has 28 days.") and never rolls one forward; emptying the box is the
 * clear. A form receives one `YYYY-MM-DD`, or "", under its name. Label it with `Field`; outside one it draws its own field root.
 */
export function DateField(props: DateFieldProps) {
  const field = useFieldDraft();
  const actions = React.useRef<ValidateActions | null>(null);
  const wrapper = React.useRef<HTMLDivElement | null>(null);
  const className = join("basalt-date-field", props.className);
  // The box takes the size the context gives where the app names none: `lg` (36, radius 8) in a card's form, as `Input` does.
  const size = useControlSize(props.controlSize);
  if (field) return <div ref={wrapper} className={className} data-size={size}><DateFieldBody {...props} controlSize={size} wrapper={wrapper} validateNow={() => field.validate()} /></div>;
  // Outside a Field: a bare field root on the element the field already draws (no label, no foot, no new element, no pixel), so Base UI registers the twin.
  return (
    <BaseField.Root ref={wrapper} actionsRef={actions} className={className} data-size={size}>
      <DateFieldBody {...props} controlSize={size} wrapper={wrapper} validateNow={() => actions.current?.validate()} />
    </BaseField.Root>
  );
}

function DateFieldBody({
  value: valueProp,
  defaultValue = null,
  onValueChange,
  name,
  form,
  id,
  required: requiredProp,
  disabled = false,
  readOnly = false,
  min,
  max,
  day,
  today: todayProp,
  locale,
  weekStart,
  controlSize = "md",
  presets,
  monthSelect = false,
  "aria-label": ariaLabel,
  inputRef,
  inputProps = {},
  words: wordsProp,
  validateNow,
  wrapper,
}: DateFieldProps & { validateNow: () => void; wrapper: React.RefObject<HTMLDivElement | null> }) {
  const field = useFieldDraft();
  const group = React.useContext(FieldGroupContext);
  const root = useFieldRootContext();
  const words: DateFieldWords = { ...DATE_FIELD_WORDS, ...wordsProp };
  const pattern = datePattern(locale, words.letters);
  const required = requiredProp ?? (group?.required || undefined);
  const today = useToday(todayProp);

  const [own, setOwn] = React.useState<CivilDate | null>(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  const valueRef = React.useRef(value);
  valueRef.current = value;
  // The date a form receives: what the twin holds.
  const iso = value ? civilDateToISO(value) : "";
  const [text, setText] = React.useState(() => (value ? formatNumeric(value, locale) : ""));
  // A draft: the words of text that is not a date that can be chosen, and whether they are said (after blur, or a refused native submit).
  const [draft, setDraft] = React.useState<{ words: string; said: boolean } | null>(null);
  const draftNow = React.useRef(false);
  draftNow.current = draft !== null;

  const box = React.useRef<HTMLInputElement | null>(null);
  const twin = React.useRef<HTMLInputElement | null>(null);
  // The task in which the box reported its message: a focus that comes back through the twin then only hands focus on.
  const reporting = React.useRef(false);
  const button = React.useRef<HTMLButtonElement | null>(null);

  const pageDisabled = usePageDisabled(box, form);
  const boxDisabled = disabled || Boolean(root.disabled);
  const off = boxDisabled || pageDisabled;
  const stopped = React.useRef(false);
  stopped.current = off || readOnly;

  // Why a date cannot be chosen, in the field's words: the range first, then the day's own reason.
  const judge = (date: CivilDate): string | null => {
    if ((min && compareCivilDates(date, min) < 0) || (max && compareCivilDates(date, max) > 0)) return words.range(min ? formatBound(min, locale) : null, max ? formatBound(max, locale) : null);
    const reason = day?.(date)?.unavailable;
    return reason ? words.unavailableDay(formatCivilDate(date, { locale, form: "short" }), reason) : null;
  };
  const wordsFor = (read: Exclude<ReadText, { kind: "empty" } | { kind: "date" }>): string => {
    if (read.kind === "year") return words.year(pattern);
    if (read.kind === "month") return words.month(read.typed, pattern);
    if (read.kind === "days") return words.days(formatMonth({ year: read.year, month: read.month }, locale), daysInMonth(read.year, read.month));
    return words.format(pattern);
  };
  // A value the app sets that is out of range or unavailable is shown as given, and the field is invalid with the words a typed one gets, at once.
  const appRefusal = !draft && value ? judge(value) : null;
  const refusal = draft?.words ?? appRefusal;
  const shown = Boolean(draft?.said) || appRefusal !== null;

  // Custom validity (the audit's table is in the PR). The date field's own refusal (a draft's words, or a value the app set that cannot be chosen) is "ours".
  // - The twin carries ours while there is one, so a Basalt Form and a native form refuse a submit. When ours ends it is taken off the twin, by a flag that
  //   says the twin's message is ours (never by reading `validationMessage`, which a disabled input hides), and a field Base UI holds invalid is validated
  //   again after the commit: a Field validator's refusal that ours displaced comes back, and a refusal that was only ours goes. That validation waits
  //   while the field is disabled and runs when it is enabled.
  // - The field remembers the last refusal it did not write for the date it holds (a Field validator's, or a missing value): `known`. It lasts until a
  //   fresh verdict for that date arrives, so it holds while a validator's promise is pending, across a disabled spell, and while ours covered it.
  // - The box is the date field's alone and is written on every render: ours, else what the twin refuses, else what is known. So the box refuses a native
  //   submit as soon as it can be submitted, even in the task that enables a fieldset, before the twin's own state has caught up.
  const twinMine = React.useRef(false);
  const revalidateAfter = React.useRef(false);
  const ourWords = React.useRef<Set<string> | null>(null);
  const known = React.useRef<{ iso: string; message: string } | null>(null);
  const applyValidity = React.useCallback((ours: string | null) => {
    const shadow = twin.current;
    const element = box.current;
    if (shadow) {
      if (ours) {
        (ourWords.current ??= new Set()).add(ours);
        shadow.setCustomValidity(ours);
        twinMine.current = true;
      } else if (twinMine.current) {
        shadow.setCustomValidity("");
        twinMine.current = false;
        revalidateAfter.current = true;
      }
    }
    if (element) {
      const carried = !ours && shadow && shadow.willValidate && !shadow.validity.valid ? shadow.validationMessage : "";
      element.setCustomValidity(ours ?? (carried || known.current?.message || ""));
    }
  }, []);
  const setValidity = React.useCallback((message: string) => applyValidity(message || null), [applyValidity]);
  // The latest verdict Base UI reached (kept while the field is disabled, and while a validator's promise is pending): a refusal of the date held, in words
  // the date field did not write, is what is known; a pass for that date, or another date, ends it.
  const verdict = root.validityData;
  if (known.current && known.current.iso !== iso) known.current = null;
  if (verdict.value === iso && verdict.state.valid === true) known.current = null;
  // Only a custom refusal is remembered (a Field validator's words): a native one (a missing value) is the inputs' own and follows `required` as it is now.
  else if (verdict.value === iso && verdict.state.valid === false && verdict.state.customError && verdict.error && !ourWords.current?.has(verdict.error)) known.current = { iso, message: verdict.error };
  React.useLayoutEffect(() => {
    applyValidity(refusal);
    // A validation owed since ours came off runs once the field can be validated (not while it is disabled).
    if (revalidateAfter.current && !off) {
      revalidateAfter.current = false;
      if (verdict.state.valid === false || known.current || root.invalid === true) validatePending.current = true;
    }
  });

  // The words reach the Field this field sits in, and whether they show; the hint is the pattern while empty and the date in the medium form once set.
  React.useEffect(() => { field?.report(refusal, shown); }, [field, refusal, shown]);
  React.useEffect(() => () => field?.report(null, false), [field]);
  const hint = value ? formatCivilDate(value, { locale, form: "medium" }) : pattern;
  React.useEffect(() => { field?.hint(hint); }, [field, hint]);
  React.useEffect(() => () => field?.hint(null), [field]);

  // validationMode onBlur and onChange act on the box's blur and change, after the change has been committed (the twin holds the new value and the
  // date field's own words are what the committed state says), so validation never reads an obsolete refusal.
  const validatePending = React.useRef(false);
  const reconcileAfter = React.useRef(false);
  const [, bump] = React.useState(0);
  React.useLayoutEffect(() => {
    if (reconcileAfter.current) {
      reconcileAfter.current = false;
      reconcile();
      return;
    }
    if (!validatePending.current) return;
    validatePending.current = false;
    validateNow();
    // Validation may have put a Field validator's words on the twin: the box carries them at once (before a key can submit).
    applyValidity(refusal);
  });

  const commit = (date: CivilDate | null, event: Event, reason: string) => {
    if (sameDay(date, valueRef.current) || (date === null && valueRef.current === null)) return;
    const details = changeDetails(reason, event);
    onValueChange?.(date, details);
    if (!details.isCanceled && valueProp === undefined) setOwn(date);
  };
  const toDraft = (message: string) => {
    draftNow.current = true;
    setValidity(message);
    setDraft((was) => ({ words: message, said: Boolean(was?.said) && was?.words === message ? true : false }));
  };
  const endDraft = () => {
    draftNow.current = false;
    setDraft(null);
  };
  const readText = (next: string, event: Event) => {
    appChanged.current = false;
    setText(next);
    const read = readDateText(next, locale);
    if (read.kind === "empty") {
      endDraft();
      setValidity("");
      commit(null, event, "input-clear");
    } else if (read.kind === "date") {
      const refused = judge(read.date);
      if (refused) toDraft(refused);
      else {
        endDraft();
        setValidity("");
        commit(read.date, event, "input-change");
      }
    } else toDraft(wordsFor(read));
    if (root.shouldValidateOnChange()) validatePending.current = true;
  };

  // A new controlled value while the box is not focused replaces the text and ends a draft; while it is focused the typed text stays until blur.
  // The text a person sees is brought back to the accepted value: the box shows the value in the locale's form, and a draft ends.
  const reconcile = () => {
    appChanged.current = false;
    setText(valueRef.current ? formatNumeric(valueRef.current, locale) : "");
    endDraft();
  };
  const appChanged = React.useRef(false);
  const firstIso = React.useRef(true);
  React.useEffect(() => {
    if (firstIso.current) {
      firstIso.current = false;
      return;
    }
    const element = box.current;
    // While the box is focused the typed text stays; the app's value wins at blur (below), and a value the person typed in this change is already shown.
    if (element && focusedIn(element.ownerDocument) === element) {
      // A value the box's own text says is the person's change, not the app's.
      const read = readDateText(element.value, locale);
      const typed = read.kind === "date" ? sameDay(read.date, valueRef.current) : read.kind === "empty" && valueRef.current === null;
      if (!typed) appChanged.current = true;
      return;
    }
    reconcile();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- a new value from the app is the only cause
  }, [iso]);
  // A new locale writes the value in its own form (and its own digits), and ends a draft read in the old one.
  const localeKey = JSON.stringify(locale ?? null);
  const firstLocale = React.useRef(localeKey);
  React.useEffect(() => {
    if (firstLocale.current === localeKey) return;
    firstLocale.current = localeKey;
    reconcile();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the locale is the only cause
  }, [localeKey]);
  // Disabled or read-only ends a draft (the box shows the value again, so what is seen is what a submit sends) and closes an open picker.
  React.useEffect(() => {
    if (!off && !readOnly) return;
    if (draftNow.current || (box.current && box.current.value !== (valueRef.current ? formatNumeric(valueRef.current, locale) : ""))) reconcile();
    setOpen(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the two flags are the only cause
  }, [off, readOnly]);
  // Reset (of the form the field belongs to when the reset fires): an uncontrolled field returns to its defaultValue; a controlled one keeps the app's value.
  // A draft ends. A reset the page cancels (`preventDefault()`) changes nothing: it is settled once its event has finished dispatching and the browser has
  // put the form's controls back.
  const defaultRef = React.useRef(defaultValue);
  useFormReset(box, () => {
    const back = valueProp === undefined ? defaultRef.current : valueRef.current;
    if (valueProp === undefined) setOwn(back);
    const shownText = back ? formatNumeric(back, locale) : "";
    setText(shownText);
    if (box.current) box.current.value = shownText;
    endDraft();
  });
  // A refused native submit fires `invalid` on the box: the words show.
  React.useEffect(() => {
    const inputs = [box.current, twin.current].filter((input): input is HTMLInputElement => input !== null);
    // A refused native submit: a draft's words show; with no draft (an empty required field) the Field validates, so its own error shows and describes the box.
    const say = () => {
      if (draftNow.current) setDraft((was) => (was ? { ...was, said: true } : was));
      else if (group) {
        root.setTouched(true);
        validateNow();
      }
    };
    for (const input of inputs) input.addEventListener("invalid", say);
    return () => { for (const input of inputs) input.removeEventListener("invalid", say); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the listeners read the field through stable callbacks
  }, [group !== null]);
  // Text typed before hydration is taken as typed.
  useEarlyInput(box, (early) => {
    const element = box.current;
    if (!element) return;
    readText(early.text, new Event("input"));
    queueMicrotask(() => restoreSelection(element, early));
  });

  // The popup (2.4): the button, or Alt+Down in the box. Read-only opens nothing; disabled has both off.
  const [open, setOpen] = React.useState(false);
  const [ever, setEver] = React.useState(false);
  if (open && !ever) setEver(true);
  const opener = React.useRef<HTMLElement | null>(null);
  const [mode, setMode] = React.useState<"popover" | "sheet">("popover");
  const [title, setTitle] = React.useState("");
  const [cause, setCause] = React.useState<PopupCause | undefined>(undefined);
  const [setting, setSetting] = React.useState<{ dir: "ltr" | "rtl"; lang: string | undefined }>({ dir: "ltr", lang: undefined });
  const [month, setMonth] = React.useState<CivilMonth>(() => holdMonth(value ? monthOf(value) : monthOf(todayProp ?? deviceToday()), min, max));
  const level = usePopupLevel();
  const layer = useFloatingLayer();
  const depth = React.useContext(ModalDepth);
  const host = React.useContext(ModalHost);
  const Popup = ever ? lazyDatePopup() : null;
  const openFrom = (from: HTMLElement | null, event: Event) => {
    if (readOnly || off || !from) return;
    opener.current = from;
    setCause(causeOf(event));
    setSetting(settingOf(from));
    setMode(window.matchMedia("(width >= 720px)").matches ? "popover" : "sheet");
    setTitle(labelText());
    setMonth(holdMonth(value ? monthOf(value) : today ? monthOf(today) : min ? monthOf(min) : monthOf(deviceToday()), min, max));
    setOpen(true);
  };
  // The popup's title is the field's label, read from the label as drawn (its "Required" taken off), else the field's own name.
  const labelText = () => {
    // The Field's label, else a native label of the box (its `id` and a <label for>), else the field's own name.
    const label = group ? box.current?.ownerDocument.getElementById(group.labelId) : box.current?.labels?.[0] ?? null;
    if (label) {
      const copy = label.cloneNode(true) as HTMLElement;
      for (const necessity of copy.querySelectorAll(".basalt-field-necessity")) necessity.remove();
      const text = copy.textContent?.trim();
      if (text) return text;
    }
    return ariaLabel ?? words.open;
  };
  // Outside a Field, a native label names the button too ("Collection day, Choose date"): read after mount and when the box's labels change.
  const [nativeLabel, setNativeLabel] = React.useState<string | null>(null);
  React.useLayoutEffect(() => {
    if (group) return;
    const text = box.current?.labels?.[0]?.textContent?.trim() || null;
    if (text !== nativeLabel) setNativeLabel(text);
  });

  const ids = React.useId();
  const openId = `${ids}o`;
  const invalid = shown || root.state.valid === false || root.invalid === true;
  const describedBy = group ? (group.errorId ?? group.descriptionId) : undefined;
  const boxProps = inputProps;
  return (
    <>
        <input
          autoComplete="off"
          autoCorrect="off"
          autoCapitalize="off"
          spellCheck={false}
          {...boxProps}
          ref={useJoinedRef(inputRef, box)}
          type="text"
          id={id}
          form={form}
          value={text}
          required={required}
          disabled={boxDisabled}
          readOnly={readOnly}
          aria-label={ariaLabel ?? boxProps["aria-label"]}
          aria-labelledby={group ? group.labelId : boxProps["aria-labelledby"]}
          aria-describedby={describedBy ?? boxProps["aria-describedby"]}
          aria-invalid={invalid ? true : boxProps["aria-invalid"]}
          data-invalid={invalid ? "" : undefined}
          data-disabled={off ? "" : undefined}
          data-size={controlSize}
          className="basalt-input basalt-date-field-input"
          onChange={(event) => { boxProps.onChange?.(event); readText(event.currentTarget.value, event.nativeEvent); }}
          onKeyDown={(event) => {
            boxProps.onKeyDown?.(event);
            if (isComposingKey(event.nativeEvent) || event.defaultPrevented) return;
            if (event.altKey && event.key === "ArrowDown") {
              event.preventDefault();
              openFrom(box.current, event.nativeEvent);
            }
          }}
          onBlur={(event) => {
            boxProps.onBlur?.(event);
            root.setTouched(true);
            const validating = root.validationMode === "onBlur";
            // The app changed the value while the box had focus: its value wins now, and a draft typed meanwhile ends; validation waits for that render.
            if (appChanged.current) {
              if (validating) validatePending.current = true;
              reconcile();
              bump((n) => n + 1);
              return;
            }
            if (draftNow.current) setDraft((was) => (was ? { ...was, said: true } : was));
            // A date, or white space alone (which is empty), is written back in the locale's form.
            else setText(valueRef.current ? formatNumeric(valueRef.current, locale) : "");
            if (validating) validateNow();
          }}
        />
        <span id={openId} className="basalt-visually-hidden">{words.open}</span>
        <IconButton
          ref={button}
          className="basalt-date-field-open"
          size="xs"
          icon={CalendarGlyph}
          label={(ariaLabel ?? nativeLabel) ? `${ariaLabel ?? nativeLabel}, ${words.open}` : words.open}
          aria-labelledby={group ? `${group.labelId} ${openId}` : undefined}
          aria-describedby={group?.descriptionId}
          aria-haspopup="dialog"
          aria-expanded={open}
          disabled={off || readOnly}
          focusableWhenDisabled={readOnly && !off}
          onClick={(event) => {
            // The button toggles: a press while the popup is open closes it (a key's press with no transition).
            if (open) {
              setCause(causeOf(event.nativeEvent));
              setOpen(false);
              return;
            }
            openFrom(button.current, event.nativeEvent);
          }}
        />
        {/* The twin: the one named input, the ISO date. Focus that reaches it (a Basalt Form's refused submit, the Field's label) goes to the box. */}
        <BaseField.Control
          ref={twin}
          aria-hidden="true"
          tabIndex={-1}
          className="basalt-visually-hidden"
          value={iso}
          onValueChange={() => {}}
          name={name}
          form={form}
          required={required}
          disabled={off}
          onFocus={() => {
            const element = box.current;
            if (!element) return;
            element.focus();
            element.select();
            // A Basalt Form shows no words of its own outside a Field: the box asks the browser to show its message, once per refusal. Base UI's form
            // focuses the twin and then selects it, which focuses it again in the same task; that second arrival only hands focus on.
            if (!group && !element.validity.valid && !reporting.current) {
              reporting.current = true;
              window.setTimeout(() => { reporting.current = false; });
              element.reportValidity();
            }
          }}
        />
      {Popup ? (
        <React.Suspense fallback={null}>
          <Popup
            open={open}
            onOpenChange={setOpen}
            cause={cause}
            dir={setting.dir}
            lang={setting.lang}
            mode={mode}
            anchor={wrapper}
            trigger={button}
            opener={opener}
            label={title}
            closeLabel={words.close}
            level={level}
            layer={layer}
            depth={depth}
            host={host}
            view={{
              label: title,
              value,
              onChoose: (date, event, reason) => {
                setCause(causeOf(event));
                // A field disabled or made read-only while its picker was open takes no day from it (the picker is closing).
                if (stopped.current || box.current?.matches(":disabled")) {
                  setOpen(false);
                  return;
                }
                // The box is not written ahead of the owner: the choice is offered, and once it has been committed (or cancelled, or kept out by a controlled
                // value) the box shows the date actually accepted, which is what a submit sends.
                commit(date, event, reason);
                reconcileAfter.current = true;
                bump((n) => n + 1);
                setOpen(false);
              },
              presets,
              monthSelect,
              month,
              onMonth: setMonth,
              locale,
              weekStart: weekStart ?? weekStartOf(locale),
              today,
              min,
              max,
              day,
              marks: false,
              // The columns stretch with the popup (up to 56): the popover is as wide as the field (the owner, 29 Nov), the sheet as its body.
              fill: true,
              words,
            }}
          />
        </React.Suspense>
      ) : null}
    </>
  );
}

/** The date picker's words, for translation: the calendar's and its own. */
export interface DatePickerWords extends CalendarWords {
  /** "Pick a date": the button's words while it holds no day. */
  pick: string;
  /** "Pick dates": the button's words while it holds no range. */
  pickRange: string;
  /** "Required": the button's description when it is required (a Field's own words win). */
  required: string;
}

const DATE_PICKER_WORDS: DatePickerWords = { ...CALENDAR_WORDS, pick: "Pick a date", pickRange: "Pick dates", required: "Required" };

interface DatePickerBaseProps {
  /** The name the value is submitted under (a surrounding `Field`'s `name` wins, as Base UI orders them). */
  name?: string;
  /** The form the picker belongs to, by its id. */
  form?: string;
  /** The button's. */
  id?: string;
  required?: boolean;
  disabled?: boolean;
  /** The first day that can be chosen, inclusive. */
  min?: CivilDate;
  /** The last day that can be chosen, inclusive. */
  max?: CivilDate;
  day?: CalendarProps["day"];
  /** The app's today. Default: the device's date, read after mount. */
  today?: CivilDate;
  /** Default "en-US", never the runtime's. */
  locale?: string | string[];
  weekStart?: Weekday;
  /** The button's height, as `Input`'s: 32 at `md`; 44 on a coarse pointer and under 720. */
  controlSize?: ControlSize;
  /** The calendar's caption is a month select and a year select. */
  monthSelect?: boolean;
  "aria-label"?: string;
  buttonRef?: React.Ref<HTMLButtonElement>;
  className?: string;
  words?: Partial<DatePickerWords>;
}

/** A date picker that holds one day (the default). */
export interface DatePickerSingleProps extends DatePickerBaseProps {
  mode?: "single";
  value?: CivilDate | null;
  defaultValue?: CivilDate | null;
  onValueChange?: (date: CivilDate, details: ChangeDetails) => void;
  presets?: readonly CalendarPreset<CivilDate>[];
}

/** A date picker that holds a range: its form entry is the ISO interval, `YYYY-MM-DD/YYYY-MM-DD`. */
export interface DatePickerRangeProps extends DatePickerBaseProps {
  mode: "range";
  value?: CivilDateRange | null;
  defaultValue?: CivilDateRange | null;
  /** Called with the whole range, once its last day is picked (or a preset is pressed). */
  onValueChange?: (range: CivilDateRange, details: ChangeDetails) => void;
  presets?: readonly CalendarPreset<CivilDateRange>[];
}

export type DatePickerProps = DatePickerSingleProps | DatePickerRangeProps;

type LooseDatePickerProps = DatePickerBaseProps & {
  mode?: "single" | "range";
  value?: CivilDate | CivilDateRange | null;
  defaultValue?: CivilDate | CivilDateRange | null;
  onValueChange?: (value: CivilDate & CivilDateRange, details: ChangeDetails) => void;
  presets?: readonly CalendarPreset<CivilDate | CivilDateRange>[];
};

/**
 * A day, or with `mode="range"` a range, chosen from a calendar that a button opens (the look port, M5, DECISIONS 492, 497; decided by the council, the
 * implementation hasn't been reviewed). The button is drawn as `Input`: the core calendar glyph at 16, then the value in the medium form ("Thu, Dec 3, 2026",
 * "Nov 12 – 18, 2026") or "Pick a date" in tertiary. From 720 the calendar opens in a popover as wide as the button, under 720 in a bottom sheet; focus returns to
 * the button. A form receives one entry under its name: `YYYY-MM-DD`, the range as `YYYY-MM-DD/YYYY-MM-DD`, or "" when empty. Label it with `Field`; outside
 * one it draws its own field root. For a date a person types, use `DateField`.
 */
export function DatePicker(props: DatePickerProps) {
  const field = useFieldDraft();
  const actions = React.useRef<ValidateActions | null>(null);
  const wrapper = React.useRef<HTMLDivElement | null>(null);
  const className = join("basalt-date-picker", props.className);
  const size = useControlSize(props.controlSize);
  if (field) return <div ref={wrapper} className={className}><DatePickerBody {...(props as LooseDatePickerProps)} controlSize={size} wrapper={wrapper} validateNow={() => field.validate()} /></div>;
  return (
    <BaseField.Root ref={wrapper} actionsRef={actions} className={className}>
      <DatePickerBody {...(props as LooseDatePickerProps)} controlSize={size} wrapper={wrapper} validateNow={() => actions.current?.validate()} />
    </BaseField.Root>
  );
}

function DatePickerBody({
  mode,
  value: valueProp,
  defaultValue = null,
  onValueChange,
  name,
  form,
  id,
  required: requiredProp,
  disabled = false,
  min,
  max,
  day,
  today: todayProp,
  locale,
  weekStart,
  controlSize = "md",
  monthSelect = false,
  presets,
  "aria-label": ariaLabel,
  buttonRef,
  words: wordsProp,
  wrapper,
  validateNow,
}: LooseDatePickerProps & { wrapper: React.RefObject<HTMLDivElement | null>; validateNow: () => void }) {
  const ranged = mode === "range";
  const group = React.useContext(FieldGroupContext);
  const root = useFieldRootContext();
  const words: DatePickerWords = { ...DATE_PICKER_WORDS, ...wordsProp };
  const required = requiredProp ?? (group?.required || undefined);
  const today = useToday(todayProp);
  const [own, setOwn] = React.useState<CivilDate | CivilDateRange | null>(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  const span = value ? ("start" in value ? orderedRange(value.start, value.end) : { start: value, end: value }) : null;
  // What a form receives: the day, the range as an ISO interval, or "".
  const iso = !span ? "" : ranged ? `${civilDateToISO(span.start)}/${civilDateToISO(span.end)}` : civilDateToISO(span.start);
  const shown = !span ? (ranged ? words.pickRange : words.pick) : ranged ? formatRangeWith(rangeFormat(locale, "medium"), span) : formatCivilDate(span.start, { locale, form: "medium" });

  const button = React.useRef<HTMLButtonElement | null>(null);
  const twin = React.useRef<HTMLInputElement | null>(null);
  // Disabled is read from the page as DateField reads it (the prop, a disabled Field or Fieldset, a native fieldset), so the twin leaves FormData and the
  // Form's callback together.
  const pageDisabled = usePageDisabled(button, form);
  // The button carries only its own and the Field's disabled (a fieldset's reaches it natively); `off` adds the page's, read back from it.
  const buttonDisabled = disabled || Boolean(root.disabled);
  const off = buttonDisabled || pageDisabled;
  const stopped = React.useRef(false);
  stopped.current = off;
  const defaultRef = React.useRef(defaultValue);
  useFormReset(twin, () => { if (valueProp === undefined) setOwn(defaultRef.current); });

  // Validation as DateField's: after a pick has been committed (the twin holds the new value) when the Field validates on change (as it does once a submit
  // was refused), on blur under validationMode onBlur, and on a refused native submit, which shows the Field's error.
  const validatePending = React.useRef(false);
  const [, bump] = React.useState(0);
  React.useLayoutEffect(() => {
    if (!validatePending.current) return;
    validatePending.current = false;
    validateNow();
  });
  React.useEffect(() => {
    const input = twin.current;
    if (!input) return undefined;
    const say = () => {
      root.setTouched(true);
      validateNow();
    };
    input.addEventListener("invalid", say);
    return () => input.removeEventListener("invalid", say);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the listener reads the field through stable callbacks
  }, []);

  const commit = (next: CivilDate | CivilDateRange, event: Event, reason: string) => {
    // A picker disabled while its popup was open takes nothing from it (the popup is closing).
    if (stopped.current || button.current?.matches(":disabled")) return;
    const details = changeDetails(reason, event);
    (onValueChange as ((value: CivilDate | CivilDateRange, details: ChangeDetails) => void) | undefined)?.(next, details);
    if (!details.isCanceled && valueProp === undefined) setOwn(next);
    if (root.shouldValidateOnChange() || root.state.valid === false || root.invalid === true) validatePending.current = true;
    bump((n) => n + 1);
  };

  // The popup (as DateField's): the button, or Alt+Down on it.
  const [open, setOpen] = React.useState(false);
  const [ever, setEver] = React.useState(false);
  if (open && !ever) setEver(true);
  const [popupMode, setPopupMode] = React.useState<"popover" | "sheet">("popover");
  const [cause, setCause] = React.useState<PopupCause | undefined>(undefined);
  const [setting, setSetting] = React.useState<{ dir: "ltr" | "rtl"; lang: string | undefined }>({ dir: "ltr", lang: undefined });
  const [month, setMonth] = React.useState<CivilMonth>(() => holdMonth(span ? monthOf(span.start) : monthOf(todayProp ?? deviceToday()), min, max));
  const [title, setTitle] = React.useState("");
  const level = usePopupLevel();
  const layer = useFloatingLayer();
  const depth = React.useContext(ModalDepth);
  const host = React.useContext(ModalHost);
  const Popup = ever ? lazyDatePopup() : null;
  const labelText = () => {
    const label = group ? button.current?.ownerDocument.getElementById(group.labelId) : button.current?.labels?.[0] ?? null;
    if (label) {
      const copy = label.cloneNode(true) as HTMLElement;
      for (const necessity of copy.querySelectorAll(".basalt-field-necessity")) necessity.remove();
      const text = copy.textContent?.trim();
      if (text) return text;
    }
    return ariaLabel ?? (ranged ? words.pickRange : words.pick);
  };
  const openFrom = (event: Event) => {
    const from = button.current;
    if (off || !from) return;
    setCause(causeOf(event));
    setSetting(settingOf(from));
    setPopupMode(window.matchMedia("(width >= 720px)").matches ? "popover" : "sheet");
    setTitle(labelText());
    setMonth(holdMonth(span ? monthOf(span.start) : today ? monthOf(today) : min ? monthOf(min) : monthOf(deviceToday()), min, max));
    setOpen(true);
  };
  const close = (event: Event) => {
    setCause(causeOf(event));
    setOpen(false);
  };
  // Disabled closes an open popup.
  React.useEffect(() => { if (off) setOpen(false); }, [off]);

  const ids = React.useId();
  const textId = `${ids}t`;
  const requiredId = `${ids}r`;
  const invalid = root.state.valid === false || root.invalid === true;
  // The required constraint sits on the hidden twin and the Field's "Required" is hidden from assistive technology: the button says it in its description.
  const describedBy = [required ? requiredId : null, group ? (group.errorId ?? group.descriptionId) : null].filter(Boolean).join(" ") || undefined;
  return (
    <>
      <button
        ref={useJoinedRef(buttonRef, button)}
        type="button"
        id={id}
        className="basalt-input basalt-date-picker-button"
        data-size={controlSize}
        data-empty={span ? undefined : ""}
        data-invalid={invalid ? "" : undefined}
        data-disabled={off ? "" : undefined}
        disabled={buttonDisabled}
        aria-label={group ? undefined : ariaLabel ? `${ariaLabel}, ${shown}` : undefined}
        aria-labelledby={group ? `${group.labelId} ${textId}` : undefined}
        aria-describedby={describedBy}
        // oxlint-disable-next-line jsx-a11y/role-supports-aria-props -- the trigger is the field's control: focus lands here after a refused submit, and its invalid state is read here (ARIA 1.2 keeps aria-invalid off button, but assistive technology still reads it; the error stays in the description)
        aria-invalid={invalid ? true : undefined}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={(event) => {
          // The button toggles: a press while the popup is open closes it.
          if (open) close(event.nativeEvent);
          else openFrom(event.nativeEvent);
        }}
        onKeyDown={(event) => {
          if (isComposingKey(event.nativeEvent) || event.defaultPrevented) return;
          if (event.altKey && event.key === "ArrowDown" && !open) {
            event.preventDefault();
            openFrom(event.nativeEvent);
          }
        }}
        onBlur={() => {
          root.setTouched(true);
          if (root.validationMode === "onBlur") validateNow();
        }}
      >
        <Icon icon={CalendarGlyph} size={16} className="basalt-date-picker-glyph" />
        <span id={textId} className="basalt-date-picker-text">{shown}</span>
      </button>
      {required ? <span id={requiredId} className="basalt-visually-hidden">{group?.requiredLabel ?? words.required}</span> : null}
      {/* The twin: the one named input. Focus that reaches it (a refused submit, the Field's label) goes to the button. */}
      <BaseField.Control
        ref={twin}
        aria-hidden="true"
        tabIndex={-1}
        className="basalt-visually-hidden"
        value={iso}
        onValueChange={() => {}}
        name={name}
        form={form}
        required={required}
        disabled={off}
        onFocus={() => button.current?.focus()}
      />
      {Popup ? (
        <React.Suspense fallback={null}>
          <Popup
            open={open}
            onOpenChange={setOpen}
            cause={cause}
            dir={setting.dir}
            lang={setting.lang}
            mode={popupMode}
            anchor={wrapper}
            trigger={button}
            opener={button}
            label={title}
            closeLabel={words.close}
            level={level}
            layer={layer}
            depth={depth}
            host={host}
            view={{
              label: title,
              value: ranged || !span ? null : span.start,
              onChoose: (date, event, reason) => { commit(date, event, reason); close(event); },
              range: ranged ? { value: span, onChoose: (next, event, reason) => { commit(next, event, reason); close(event); } } : undefined,
              presets,
              monthSelect,
              month,
              onMonth: setMonth,
              locale,
              weekStart: weekStart ?? weekStartOf(locale),
              today,
              min,
              max,
              day,
              marks: false,
              fill: true,
              words,
            }}
          />
        </React.Suspense>
      ) : null}
    </>
  );
}
