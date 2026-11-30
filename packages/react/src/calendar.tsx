import * as React from "react";

import { Button, IconButton } from "./button";
import { CALENDAR_WORDS, canShowMonth, changeDetails, formatRangeWith, holdMonth, noonOf, orderedRange, rangeFormat, rangeLength, settingOf, useToday } from "./calendar-parts";
import type { CalendarDay, CalendarPreset, CalendarWords, CivilDateRange } from "./calendar-parts";

export type { CalendarDay, CalendarPreset, CalendarWords, CivilDateRange } from "./calendar-parts";
import {
  addDays,
  addMonths,
  civilDateToISO,
  compareCivilDates,
  dateFormat,
  dayNumber,
  daysInMonth,
  deviceToday,
  FIRST_YEAR,
  formatBound,
  formatMonth,
  formatWith,
  fromDayNumber,
  isCivil,
  LAST_YEAR,
  localeDigits,
  localeNumber,
  monthOf,
  sameDay,
  sameMonth,
  shiftMonth,
  weekdayOf,
  weekStartOf,
} from "./civil-date";
import type { CivilDate, CivilMonth, Weekday } from "./civil-date";
import { DotLine } from "./dot-sep";
import { StatusLine } from "./filter-result";
import { ChevronDownGlyph } from "./glyphs/chevron-down";
import { ChevronLeftGlyph } from "./glyphs/chevron-left";
import { ChevronRightGlyph } from "./glyphs/chevron-right";
import { Icon } from "./icon";
import { ModalDepth, ModalHost, useFloatingLayer, usePopupLevel } from "./layers";
import { lazyDatePopup } from "./lazy-date-popup";
import { isComposingKey } from "./platform";
import { causeOf } from "./popup-input";
import type { PopupCause } from "./popup-input";
import { TextButton } from "./text-button";
import type { ChangeDetails } from "./types";
import { join } from "./utils";

// The calendar (blocks H1, decided by the council; the implementation hasn't been reviewed). A month always six weeks tall, one tab stop with a roving
// day, the chosen day on the inverse fill at 600 (the look port, M4), today a 2px bar under its numeral and the Today key, the word alone, in the
// foot. With less room than seven targets it first takes back its panel's inset, then folds to a button that opens the month; in a sheet with less safe
// width than seven targets it lists the month's days, one 44px row each. The look port's M5 adds a range (`mode="range"`), the month and year selects
// (`monthSelect`) and presets. Nothing runs when the module loads.

interface CalendarBaseProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** The calendar's name, and its sheet's title when it folds. */
  label: string;
  /** The month shown. Uncontrolled: `defaultMonth`, else the value's, else today's, held to the months that can be shown. */
  month?: CivilMonth;
  defaultMonth?: CivilMonth;
  onMonthChange?: (month: CivilMonth) => void;
  /** Default "en-US", never the runtime's, so a server and a client agree. */
  locale?: string | string[];
  /** The first day of the week (0 is Sunday). Default: the locale's region, from Basalt's own table. */
  weekStart?: Weekday;
  /** The app's today. Default: the device's date, read after mount (a server render draws no today mark). */
  today?: CivilDate;
  /** The first day that can be chosen, inclusive. */
  min?: CivilDate;
  /** The last day that can be chosen, inclusive. */
  max?: CivilDate;
  /** What a day carries: its mark, its fact and why it can't be chosen. Never called with a cell that is not a civil date. */
  day?: (date: CivilDate) => CalendarDay | undefined;
  /** This calendar's days carry marks: every numeral makes room for one. */
  marks?: boolean;
  /** Columns stretch with the container, up to 56 each. */
  fill?: boolean;
  /** The caption is a month select and a year select at the start edge (the look port, M5); previous and next stay at the end. */
  monthSelect?: boolean;
  words?: Partial<CalendarWords>;
}

/** A calendar that chooses one day (the default). */
export interface CalendarSingleProps extends CalendarBaseProps {
  mode?: "single";
  value?: CivilDate | null;
  defaultValue?: CivilDate | null;
  /** Called with the day chosen. A calendar never unchooses: pressing the chosen day keeps it. */
  onValueChange?: (date: CivilDate, details: ChangeDetails) => void;
  /** Days a press chooses at once ("Today", "In a week"), in a row under the day line. */
  presets?: readonly CalendarPreset<CivilDate>[];
}

/**
 * A calendar that chooses a range (the look port, M5): the first day picked is the calendar's own until the last is picked; only a whole range is sent.
 * A day before the first picked becomes the first; Escape drops the first picked.
 */
export interface CalendarRangeProps extends CalendarBaseProps {
  mode: "range";
  value?: CivilDateRange | null;
  defaultValue?: CivilDateRange | null;
  /** Called with the whole range, once its last day is picked (or a preset is pressed). */
  onValueChange?: (range: CivilDateRange, details: ChangeDetails) => void;
  /** Ranges a press chooses at once ("Next 7 days"), in a row under the day line. */
  presets?: readonly CalendarPreset<CivilDateRange>[];
}

export type CalendarProps = CalendarSingleProps | CalendarRangeProps;

/** What a cell of the six weeks holds: a civil date, or nothing (before January 1, 1000 or after December 31, 9999). */
interface Cell {
  date: CivilDate | null;
  key: number;
}

/** The six weeks of a month: 42 cells from the week's first day on or before the 1st. */
function sixWeeks(month: CivilMonth, weekStart: Weekday): Cell[] {
  const first = dayNumber(month.year, month.month, 1);
  const offset = (weekdayOf({ ...month, day: 1 }) - weekStart + 7) % 7;
  return Array.from({ length: 42 }, (_, at) => {
    const key = first - offset + at;
    const date = fromDayNumber(key);
    return { key, date: isCivil(date) ? date : null };
  });
}

/** What a day is, read once a render: its own facts, and the range's reason before its own. */
interface DayState {
  date: CivilDate;
  iso: string;
  outside: boolean;
  /** The chosen day, or an end of the range (the pending first day included): the inverse fill at 600. */
  chosen: boolean;
  /** The range's first and last days, and the days between (the band). */
  rangeStart: boolean;
  rangeEnd: boolean;
  between: boolean;
  /** Where the band runs in this cell: from its centre to its end edge, its start edge to its centre, or across. */
  band: "start" | "end" | "between" | undefined;
  today: boolean;
  mark: boolean;
  fact: string | undefined;
  reason: string | undefined;
}

type Form = "grid" | "inset" | "fold" | "list";
interface Room { start: number; end: number }

const PUBLISHERS = ".basalt-card-content, .basalt-calendar-popover, .basalt-sheet-body";
const TOUCH = "(pointer: coarse), (width < 720px)";

/**
 * Which step fits (2.5): the calendar reads its own width before first paint. A grid needs seven targets (252 on a fine pointer from 720, 308 on touch or
 * under 720). It takes back its panel's inset when the panel publishes one (`--_inset-back-start` and `-end`, read by the probe) and the calendar sits flush
 * on the panel's content box; else it folds (inline) or lists the month (a sheet).
 */
function useForm(root: React.RefObject<HTMLDivElement | null>, probe: React.RefObject<HTMLSpanElement | null>, place: "inline" | "popover" | "sheet") {
  const [state, setState] = React.useState<{ form: Form; room: Room | null }>({ form: "grid", room: null });
  // Whether focus was inside the calendar when it was last measured: a change of form can unmount the focused element, and the calendar then hands focus on.
  const had = React.useRef(false);
  React.useLayoutEffect(() => {
    const element = root.current;
    if (!element) return undefined;
    const media = window.matchMedia(TOUCH);
    const measure = () => {
      const active = (element.getRootNode() as Document | ShadowRoot).activeElement;
      had.current = Boolean(active && element.contains(active));
      const target = media.matches ? 44 : 36;
      const need = 7 * target;
      const box = element.getBoundingClientRect();
      // A popup measures while its entry scales it (0.98): every length is read at layout scale, so the room is the one it will have at rest.
      const laid = parseFloat(getComputedStyle(element).width);
      const scale = laid > 0 && box.width > 0 ? box.width / laid : 1;
      const width = box.width / scale;
      let next: { form: Form; room: Room | null };
      if (width >= need) next = { form: "grid", room: null };
      else {
        const room = roomOf(element, probe.current, box, scale);
        if (room && width + room.start + room.end >= need) next = { form: "inset", room };
        else if (place === "sheet") next = { form: "list", room: null };
        else if (place === "inline") next = { form: "fold", room: null };
        else next = { form: room ? "inset" : "grid", room };
      }
      setState((was) => (was.form === next.form && was.room?.start === next.room?.start && was.room?.end === next.room?.end ? was : next));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(element);
    media.addEventListener("change", measure);
    return () => {
      watch.disconnect();
      media.removeEventListener("change", measure);
    };
  }, [root, probe, place]);
  return { ...state, had };
}

/** The inset a calendar may take back: its publisher's, when the calendar sits flush on the publisher's content box. `scale` is the transform it is
 * drawn under (a popup's entry), which the publisher's own border and padding are read through for the flush check. */
function roomOf(element: HTMLElement, probe: HTMLElement | null, box: DOMRect, scale = 1): Room | null {
  const publisher = element.parentElement?.closest<HTMLElement>(PUBLISHERS);
  if (!publisher || !probe) return null;
  const style = getComputedStyle(publisher);
  const outer = publisher.getBoundingClientRect();
  const left = outer.left + (parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft)) * scale;
  const right = outer.left + (parseFloat(style.borderLeftWidth) + publisher.clientWidth - parseFloat(style.paddingRight)) * scale;
  if (Math.abs(box.left - left) > 0.5 || Math.abs(box.right - right) > 0.5) return null;
  // The probe reaches past each side by the inset the panel publishes: read as its own logical insets, so a transform (a popup's entry) and the
  // reading direction change nothing.
  const reach = getComputedStyle(probe);
  const start = Math.max(0, -parseFloat(reach.insetInlineStart) || 0);
  const end = Math.max(0, -parseFloat(reach.insetInlineEnd) || 0);
  return start + end > 0 ? { start, end } : null;
}

/** The calendar's parts that a popup shares: everything but the value's and the month's state. */
export interface CalendarViewProps {
  label: string;
  value: CivilDate | null;
  /** A day chosen (by a press, or a preset's: `reason` is "day-press" or "preset-press"). */
  onChoose: (date: CivilDate, event: Event, reason: string) => void;
  /** Range mode: the whole range held, and its choosing. With it, `value` and `onChoose` are not used. */
  range?: { value: CivilDateRange | null; onChoose: (range: CivilDateRange, event: Event, reason: string) => void };
  presets?: readonly CalendarPreset<CivilDate | CivilDateRange>[];
  monthSelect?: boolean;
  month: CivilMonth;
  onMonth: (month: CivilMonth) => void;
  locale: string | string[] | undefined;
  weekStart: Weekday;
  today: CivilDate | null;
  min?: CivilDate;
  max?: CivilDate;
  day?: (date: CivilDate) => CalendarDay | undefined;
  marks: boolean;
  fill: boolean;
  words: CalendarWords;
  place: "inline" | "popover" | "sheet";
  root?: React.ComponentProps<"div">;
}

/** The calendar itself: its head, its six weeks (or its day list, or its folded form) and its foot. */
export function CalendarView({ label, value, onChoose, range, presets, monthSelect = false, month: given, onMonth, locale, weekStart, today, min, max, day, marks, fill, words, place, root: rootProps }: CalendarViewProps) {
  const root = React.useRef<HTMLDivElement | null>(null);
  const probe = React.useRef<HTMLSpanElement | null>(null);
  const { form, room, had } = useForm(root, probe, place);
  // The month is held to the months that can be shown whenever the bounds or the app's month change (an app that moves min past the month shown).
  const month = holdMonth(given, min, max);
  const corrected = month.year !== given.year || month.month !== given.month;
  // The correction is asked for once per month asked and month shown: an uncontrolled calendar keeps it, and a controlled one is told once, not on every render.
  const told = React.useRef("");
  const correction = corrected ? `${given.year}-${given.month}>${month.year}-${month.month}` : "";
  React.useEffect(() => {
    // A month in bounds ends the correction: the same one, asked again later (a bound applied, relaxed and applied again), is a new correction and is told.
    if (!correction) {
      told.current = "";
      return;
    }
    if (told.current === correction) return;
    told.current = correction;
    onMonth(month);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the correction is the only cause
  }, [correction]);
  const ids = React.useId();
  const labelId = `${ids}l`;
  const captionId = `${ids}c`;
  const digits = React.useMemo(() => localeDigits(locale), [locale]);
  const numeral = (n: number) => localeNumber(n, digits);
  const formats = React.useMemo(() => ({
    long: dateFormat(locale, { weekday: "long", year: "numeric", month: "long", day: "numeric" }),
    short: rangeFormat(locale, "short"),
  }), [locale]);
  const caption = formatMonth(month, locale);
  const cells = React.useMemo(() => sixWeeks(month, weekStart), [month, weekStart]);
  const inView = (date: CivilDate) => {
    const key = dayNumber(date.year, date.month, date.day);
    return key >= cells[0]!.key && key <= cells[41]!.key;
  };
  const showable = (m: CivilMonth) => canShowMonth(m, min, max);

  // Range mode (M5): the first day picked is the calendar's own (`pending`) until the last is picked; the range drawn is the pending day alone, else the
  // range held. A new range from the app drops a pending day.
  const ranged = range !== undefined;
  const held = range?.value ?? null;
  const [pending, setPending] = React.useState<CivilDate | null>(null);
  const heldKey = held ? `${civilDateToISO(held.start)}/${civilDateToISO(held.end)}` : "";
  const [heldWas, setHeldWas] = React.useState(heldKey);
  if (heldWas !== heldKey) {
    setHeldWas(heldKey);
    setPending(null);
  }
  // Why a day cannot be chosen: the range's reason first, then its own (read from `own`, else asked of `day`).
  const reasonOf = (date: CivilDate, own: CalendarDay | undefined = day?.(date)): string | undefined => {
    if (min && compareCivilDates(date, min) < 0) return words.earliest(formatBound(min, locale));
    if (max && compareCivilDates(date, max) > 0) return words.latest(formatBound(max, locale));
    return own?.unavailable;
  };

  // What a day is, with the range's reason first.
  const stateOf = (date: CivilDate): DayState => {
    const own = day?.(date);
    const reason = reasonOf(date, own);
    let chosen = false;
    let rangeStart = false;
    let rangeEnd = false;
    let between = false;
    if (!ranged) chosen = sameDay(date, value);
    else if (pending) rangeStart = chosen = sameDay(date, pending);
    else if (held) {
      const from = compareCivilDates(date, held.start);
      const to = compareCivilDates(date, held.end);
      rangeStart = from === 0;
      rangeEnd = to === 0;
      chosen = rangeStart || rangeEnd;
      between = from > 0 && to < 0;
    }
    const band = between ? "between" : held && !pending && !sameDay(held.start, held.end) ? (rangeStart ? "start" : rangeEnd ? "end" : undefined) : undefined;
    return {
      date,
      iso: civilDateToISO(date),
      outside: date.month !== month.month || date.year !== month.year,
      chosen,
      rangeStart,
      rangeEnd,
      between,
      band,
      today: sameDay(date, today),
      mark: Boolean(own?.mark),
      fact: own?.fact,
      reason,
    };
  };
  const days = cells.map((cell) => (cell.date ? stateOf(cell.date) : null));

  // The roving day: the day last focused (while it is in view), else the chosen day, today, the first available day or the 1st, each only in the month shown.
  const [active, setActive] = React.useState<CivilDate | null>(null);
  const inMonth = (date: CivilDate | null | undefined): date is CivilDate => Boolean(date && date.month === month.month && date.year === month.year);
  const listed = form === "list";
  const roving: CivilDate = (active && (listed ? inMonth(active) : inView(active)) ? active : null)
    ?? (ranged ? (inMonth(pending) ? pending : inMonth(held?.start) ? held!.start : inMonth(held?.end) ? held!.end : null) : inMonth(value) ? value : null)
    ?? (inMonth(today) ? today : null)
    ?? days.find((state) => state && !state.outside && !state.reason)?.date
    ?? { ...month, day: 1 };
  const focusNext = React.useRef(false);
  const scrollTop = React.useRef(false);
  React.useLayoutEffect(() => {
    if (focusNext.current) {
      focusNext.current = false;
      root.current?.querySelector<HTMLElement>(`[data-date="${civilDateToISO(roving)}"]`)?.focus();
    }
    if (scrollTop.current) {
      scrollTop.current = false;
      const body = root.current?.closest<HTMLElement>(".basalt-sheet-body");
      if (body) body.scrollTop = 0;
    }
  });

  // What the day line reads (2.2): the Today key while it has focus or the pointer, the day the keyboard is on, the day under the pointer, today after a
  // press on a Today key that cannot go, the chosen day, today.
  const [focused, setFocused] = React.useState<CivilDate | null>(null);
  const [hovered, setHovered] = React.useState<CivilDate | null>(null);
  const [todayLit, setTodayLit] = React.useState({ focus: false, pointer: false, pressed: false });
  // Which input lit a day last (M5): in range mode the pointer's day reads the line while it moved last, so hovering an end after picking a start previews
  // the range; a key, or focus the pointer did not bring, takes the line back. Single mode keeps the shipped order (focus first).
  const [litBy, setLitBy] = React.useState<"key" | "pointer">("key");
  const litDay = ranged && litBy === "pointer" ? hovered ?? focused : focused ?? hovered;
  const pointed = todayLit.focus || todayLit.pointer ? today : litDay ?? (todayLit.pressed ? today : null);
  const lit = pointed ?? value ?? today;
  // A range always draws the line: it says the range in words (M5).
  const showsLine = Boolean(day || min || max || ranged);
  // The app's words (a reason, a fact) are isolated (bdi), so a fact in one script reads in its own order in a line of another (an English fact in a Hebrew calendar).
  const isolate = (text: string | undefined) => (text ? <bdi>{text}</bdi> : null);
  // A line: its first words (a day, or a range), Basalt's own words after them (a count, "Choose the last day"), then the app's (a reason, a fact).
  interface Line { head: string; ours?: string; reason?: string; fact?: string }
  const dayLine = (state: DayState): Line => ({ head: formatWith(formats.short, state.date), reason: state.reason, fact: state.fact });
  const spanLine = (span: CivilDateRange, state?: DayState): Line => ({ head: formatRangeWith(formats.short, span), ours: words.dayCount(rangeLength(span)), reason: state?.reason, fact: state?.fact });
  const pendingLine = (first: CivilDate): Line => ({ head: formatWith(formats.short, first), ours: words.chooseEnd });
  const drawLine = (line: Line | null) => (line ? <DotLine><span>{line.head}</span>{line.ours ? <span>{line.ours}</span> : null}{isolate(line.reason)}{isolate(line.fact)}</DotLine> : null);
  const lineKey = (line: Line) => `${line.head}|${line.ours ?? ""}|${line.reason ?? ""}|${line.fact ?? ""}`;
  // What the line reads in range mode: the day the keys or the pointer are on (the range it would end, while a first day is pending; the range, on one of its
  // ends); with nothing lit, the pending day, else the range, else today.
  const rangeLineOf = (on: CivilDate | null): Line | null => {
    if (on) {
      const state = stateOf(on);
      if (pending && sameDay(on, pending)) return pendingLine(pending);
      if (pending && !state.reason && compareCivilDates(on, pending) > 0) return spanLine({ start: pending, end: on });
      if (!pending && held && (state.rangeStart || state.rangeEnd)) return spanLine(held, state);
      return dayLine(state);
    }
    if (pending) return pendingLine(pending);
    if (held) return spanLine(held);
    return today ? dayLine(stateOf(today)) : null;
  };

  // A month turned by a head button is said once, after 400ms; a month turned from the grid is not (the day's name carries it).
  const [said, setSaid] = React.useState({ text: "", id: 0 });
  const turn = (by: number) => {
    const next = shiftMonth(month, by);
    if (!showable(next)) return;
    const from = roving;
    setActive({ ...next, day: Math.min(from.day, daysInMonth(next.year, next.month)) });
    onMonth(next);
    setSaid((was) => ({ text: formatMonth(next, locale), id: was.id + 1 }));
    if (listed) scrollTop.current = true;
  };

  // The month and year selects (M5) show the month chosen and change nothing else: focus stays on the select, the roving day keeps its number (held to the
  // month's length), the value and a pending day stay, nothing is said (the select speaks its own value).
  const show = (next: CivilMonth) => {
    const target = holdMonth(next, min, max);
    if (sameMonth(target, month)) return;
    setActive({ ...target, day: Math.min(roving.day, daysInMonth(target.year, target.month)) });
    onMonth(target);
    if (listed) scrollTop.current = true;
  };

  // Presets (M5): a press chooses the preset's day or range at once (a pending day dropped), shows its month and puts the roving day on it. A preset whose
  // day, or either end, cannot be chosen is aria-disabled and focusable, its reason in its name.
  const presetOf = (value: CivilDate | CivilDateRange): CivilDateRange => ("start" in value ? orderedRange(value.start, value.end) : { start: value, end: value });
  const presetReason = (value: CivilDate | CivilDateRange) => {
    const span = presetOf(value);
    return reasonOf(span.start) ?? reasonOf(span.end);
  };
  const choosePreset = (value: CivilDate | CivilDateRange, event: React.MouseEvent<HTMLButtonElement>) => {
    if (presetReason(value)) return;
    const span = presetOf(value);
    setPending(null);
    const m = monthOf(span.start);
    if (!sameMonth(m, month) && showable(m)) onMonth(m);
    setActive(span.start);
    if (range) range.onChoose(span, event.nativeEvent, "preset-press");
    else onChoose(span.start, event.nativeEvent, "preset-press");
  };
  const presetRow = presets?.length ? (
    <div role="group" aria-label={words.presets} className="basalt-calendar-presets">
      {presets.map((preset, at) => {
        const reason = presetReason(preset.value);
        return (
          <Button
            key={at}
            size="xs"
            variant="ghost"
            edge={at === 0 ? "start" : undefined}
            disabled={Boolean(reason)}
            focusableWhenDisabled
            aria-label={reason ? `${preset.label}, ${words.unavailable}, ${reason}` : undefined}
            onClick={(event) => choosePreset(preset.value, event)}
          >
            {preset.label}
          </Button>
        );
      })}
    </div>
  ) : null;

  // Where a key may land (2.1): a date whose month can be shown shows it; a date in view whose month cannot be shown takes focus and the month stays;
  // anything else (out of view and out of range, or not a civil date) does nothing.
  const land = (target: CivilDate | null) => {
    if (!target) return;
    const m = monthOf(target);
    if (showable(m)) {
      if (!sameMonth(m, month)) onMonth(m);
    } else if (!inView(target) || listed) return;
    setActive(target);
    focusNext.current = true;
  };
  const keyDown = (event: React.KeyboardEvent<HTMLElement>) => {
    if (isComposingKey(event.nativeEvent)) return;
    if (litBy !== "key") setLitBy("key");
    const button = (event.target as HTMLElement).closest<HTMLElement>("[data-date]");
    if (!button) return;
    const [y, m, d] = button.dataset.date!.split("-").map(Number) as [number, number, number];
    const from: CivilDate = { year: y, month: m, day: d };
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    let target: CivilDate | null | undefined;
    switch (event.key) {
      case "ArrowLeft": if (!listed) target = addDays(from, rtl ? 1 : -1); break;
      case "ArrowRight": if (!listed) target = addDays(from, rtl ? -1 : 1); break;
      case "ArrowUp": target = addDays(from, listed ? -1 : -7); break;
      case "ArrowDown": target = addDays(from, listed ? 1 : 7); break;
      case "Home": target = listed ? { ...month, day: 1 } : addDays(from, -((weekdayOf(from) - weekStart + 7) % 7)); break;
      case "End": target = listed ? { ...month, day: daysInMonth(month.year, month.month) } : addDays(from, 6 - ((weekdayOf(from) - weekStart + 7) % 7)); break;
      case "PageUp": target = addMonths(from, event.shiftKey ? -12 : -1); break;
      case "PageDown": target = addMonths(from, event.shiftKey ? 12 : 1); break;
      default: return;
    }
    event.preventDefault();
    if (target === undefined) return;
    land(target);
  };
  const press = (state: DayState, event: React.MouseEvent<HTMLButtonElement>) => {
    // A tap that does not focus its button (Safari on iOS) leaves real focus where it was: the day takes it, so the keys go on from it.
    if (event.currentTarget.ownerDocument.activeElement !== event.currentTarget) event.currentTarget.focus({ preventScroll: true });
    setActive(state.date);
    setTodayLit((was) => (was.pressed ? { ...was, pressed: false } : was));
    if (state.reason) {
      // Nothing is chosen: focus stays and the reason is in the day line (and in the day's name, said on arrival).
      setFocused(state.date);
      return;
    }
    const m = monthOf(state.date);
    if (!sameMonth(m, month) && showable(m)) {
      onMonth(m);
      focusNext.current = true;
    }
    if (!range) {
      onChoose(state.date, event.nativeEvent, "day-press");
      return;
    }
    // A range: the first day picked waits (a day before it takes its place); a day on or after it ends the range, which is sent whole.
    // A waiting first day that can no longer be chosen (the bounds or the day's rules changed) never completes: this pick starts a fresh range.
    if (!pending || reasonOf(pending) || compareCivilDates(state.date, pending) < 0) {
      setPending(state.date);
      return;
    }
    setPending(null);
    range.onChoose({ start: pending, end: state.date }, event.nativeEvent, "day-press");
  };
  // Escape while a first day is pending drops it and draws the range held again; it is the calendar's, so a popup stays open (its next Escape closes it).
  const escape = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== "Escape" || !pending || isComposingKey(event.nativeEvent)) return;
    event.preventDefault();
    // The native event too: Base UI's dismiss listens on the document, past React's own propagation.
    event.nativeEvent.stopPropagation();
    event.stopPropagation();
    setPending(null);
  };
  const dayHandlers = (state: DayState) => ({
    "data-date": state.iso,
    tabIndex: sameDay(state.date, roving) ? 0 : -1,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => press(state, event),
    onFocus: () => { setFocused(state.date); setActive(state.date); if (!sameDay(hovered, state.date)) setLitBy("key"); setTodayLit((was) => (was.pressed ? { ...was, pressed: false } : was)); },
    onBlur: () => setFocused((was) => (sameDay(was, state.date) ? null : was)),
    onPointerEnter: (event: React.PointerEvent) => { if (event.pointerType !== "touch") { setHovered(state.date); setLitBy("pointer"); setTodayLit((was) => (was.pressed ? { ...was, pressed: false } : was)); } },
    onPointerLeave: () => setHovered((was) => (sameDay(was, state.date) ? null : was)),
  });
  const nameOf = (state: DayState) => [
    state.today ? words.today : null,
    formatWith(formats.long, state.date),
    state.chosen ? words.selected : null,
    state.rangeStart ? words.rangeStart : null,
    state.rangeEnd ? words.rangeEnd : null,
    state.between ? words.inRange : null,
    state.reason ? `${words.unavailable}, ${state.reason}` : null,
    state.fact ?? null,
  ].filter(Boolean).join(", ");

  // Today's key: it shows today's month and moves focus to today; it chooses nothing. When today's month cannot be shown and today is not in view it is
  // aria-disabled and focusable, its reason in its own name.
  const todayCan = today ? showable(monthOf(today)) || inView(today) : false;
  const todayReason = today && !todayCan
    ? min && compareCivilDates(today, min) < 0 ? words.earliest(formatBound(min, locale)) : max ? words.latest(formatBound(max, locale)) : undefined
    : undefined;
  const goToday = () => {
    if (!today) return;
    if (!todayCan) {
      setTodayLit((was) => ({ ...was, pressed: true }));
      return;
    }
    land(today);
  };

  // The folded form's popup (2.5, step 3).
  const [open, setOpen] = React.useState(false);
  const [ever, setEver] = React.useState(false);
  if (open && !ever) setEver(true);
  const opener = React.useRef<HTMLButtonElement | null>(null);
  // A change of form (a grid folding as its container narrows, zoom or rotation; the fold opening out again) can take the focused element away, and focus
  // would fall to the page. When it has, it goes to what now stands in its place: the fold's button, or the roving day. Focus that is still in the calendar,
  // or that has moved somewhere else, is left where it is.
  const formWas = React.useRef(form);
  React.useLayoutEffect(() => {
    if (formWas.current === form) return;
    formWas.current = form;
    const element = root.current;
    if (!element || !had.current) return;
    had.current = false;
    const active = (element.getRootNode() as Document | ShadowRoot).activeElement;
    if (active && active !== element.ownerDocument.body) return;
    if (form === "fold") setFocused(null);
    const next = form === "fold" ? opener.current : element.querySelector<HTMLElement>(`[data-date="${civilDateToISO(roving)}"]`);
    next?.focus({ preventScroll: true });
  });
  const [mode, setMode] = React.useState<"popover" | "sheet">("popover");
  const [cause, setCause] = React.useState<PopupCause | undefined>(undefined);
  const [setting, setSetting] = React.useState<{ dir: "ltr" | "rtl"; lang: string | undefined }>({ dir: "ltr", lang: undefined });
  const level = usePopupLevel();
  const layer = useFloatingLayer();
  const depth = React.useContext(ModalDepth);
  const host = React.useContext(ModalHost);
  const Popup = place === "inline" && ever ? lazyDatePopup() : null;

  // The month and year selects (M5): the locale's short month names, so both fit beside the arrows over seven targets (the unseen caption names the month
  // in full; a month that cannot be shown is a disabled option), and the years from min's (else 100 before the year shown) to max's (else 100 after),
  // within 1000 to 9999.
  const selects = monthSelect ? (() => {
    const names = dateFormat(locale, { month: "short" });
    const months = Array.from({ length: 12 }, (_, at) => ({ value: String(at + 1), label: formatWith(names, { year: month.year, month: at + 1, day: 1 }), disabled: !showable({ year: month.year, month: at + 1 }) }));
    const first = Math.max(FIRST_YEAR, min ? min.year : month.year - 100);
    const last = Math.min(LAST_YEAR, max ? max.year : month.year + 100);
    const years = Array.from({ length: last - first + 1 }, (_, at) => ({ value: String(first + at), label: numeral(first + at), disabled: false }));
    return (
      <div className="basalt-calendar-selects">
        <CalendarSelect label={words.monthSelect} value={String(month.month)} options={months} widths={months.map((m) => m.label)} level={level} onPick={(m) => show({ year: month.year, month: Number(m) })} />
        <CalendarSelect label={words.yearSelect} value={String(month.year)} options={years} widths={[years[0]!.label, years[years.length - 1]!.label]} level={level} onPick={(y) => show({ year: Number(y), month: month.month })} />
      </div>
    );
  })() : null;

  const head = (
    <div className="basalt-calendar-head">
      {/* A caption, not a paragraph: no paragraph spacing a reader adds (WCAG 1.4.12) may open the head. With the selects it is unseen and still names the grid. */}
      <span id={captionId} className={selects ? "basalt-visually-hidden" : "basalt-calendar-caption"}>{caption}</span>
      {selects}
      <div className="basalt-calendar-turn">
        <IconButton size="sm" icon={ChevronLeftGlyph} label={words.previousMonth} disabled={!showable(shiftMonth(month, -1))} focusableWhenDisabled onClick={() => turn(-1)} />
        <IconButton size="sm" icon={ChevronRightGlyph} label={words.nextMonth} disabled={!showable(shiftMonth(month, 1))} focusableWhenDisabled onClick={() => turn(1)} />
      </div>
      <StatusLine sendId={said.id}>{said.text}</StatusLine>
    </div>
  );

  // The day line (the grid's foot; in range mode the day list's too, before its presets, so a narrow sheet still says the range in words).
  const lineBlock = () => {
    if (!showsLine) return null;
    const shownLine = ranged ? rangeLineOf(pointed) : lit ? dayLine(stateOf(lit)) : null;
    const copies = new Map<string, Line>();
    // Every line the foot can show: the 42 days in view, today, and the chosen day (which the line reads when nothing is lit, though its month may be away);
    // in range mode what each of those reads (a range it would end, the range on an end), the pending day's and the range's own.
    const add = (line: Line | null) => { if (line) copies.set(lineKey(line), line); };
    const seen = [...days.map((state) => state?.date ?? null), today, ranged ? null : value];
    for (const date of seen) if (date) add(ranged ? rangeLineOf(date) : dayLine(stateOf(date)));
    if (ranged) {
      add(rangeLineOf(null));
      if (held) add(spanLine(held));
    }
    return (
      <div className="basalt-calendar-line" aria-hidden="true">
        <span className="basalt-calendar-line-shown">{drawLine(shownLine)}</span>
        {[...copies.values()].map((line) => <span key={lineKey(line)} className="basalt-calendar-line-copy">{drawLine(line)}</span>)}
      </div>
    );
  };

  let body: React.ReactNode;
  if (form === "fold") {
    body = (
      <div className="basalt-calendar-fold">
        <span className="basalt-calendar-caption">{caption}</span>
        <Button
          ref={opener}
          aria-label={`${label}, ${caption}, ${words.showMonth}`}
          aria-haspopup="dialog"
          aria-expanded={open}
          onClick={(event) => {
            setCause(causeOf(event.nativeEvent));
            // The button toggles: a press while the month is open closes it.
            if (open) {
              setOpen(false);
              return;
            }
            setMode(window.matchMedia("(width >= 720px)").matches ? "popover" : "sheet");
            setSetting(settingOf(event.currentTarget));
            setOpen(true);
          }}
        >
          {words.showMonth}
        </Button>
      </div>
    );
  } else if (listed) {
    const own = days.filter((state): state is DayState => Boolean(state && !state.outside));
    body = (
      <>
        {head}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the day list is the grid's one column (blocks H1, 2.5): a table whose role is grid, its rows' cells gridcells holding the day buttons */}
        <table role="grid" aria-labelledby={`${labelId} ${captionId}`} className="basalt-calendar-list" onKeyDown={keyDown}>
          <tbody>
            {own.map((state) => (
              <tr key={state.iso}>
                <td role="gridcell" aria-selected={state.chosen ? true : undefined}>
                  <button
                    type="button"
                    className="basalt-calendar-row"
                    aria-label={nameOf(state)}
                    aria-current={state.today ? "date" : undefined}
                    aria-disabled={state.reason ? true : undefined}
                    data-chosen={state.chosen ? "" : undefined}
                    data-range={state.band}
                    data-today={state.today ? "" : undefined}
                    data-unavailable={state.reason ? "" : undefined}
                    {...dayHandlers(state)}
                  >
                    <span className="basalt-calendar-row-date" aria-hidden="true">
                      {state.today ? <DotLine><span>{words.today}</span><RowDate date={state.date} format={formats.short} /></DotLine> : <RowDate date={state.date} format={formats.short} />}
                    </span>
                    {state.reason || state.fact ? <span className="basalt-calendar-row-words" aria-hidden="true"><DotLine>{isolate(state.reason)}{isolate(state.fact)}</DotLine></span> : null}
                    {state.mark ? <span className="basalt-calendar-dot" data-on="" aria-hidden="true" /> : null}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {ranged ? lineBlock() : null}
        {presetRow}
      </>
    );
  } else {
    const names = weekdayNames(locale, weekStart);
    body = (
      <>
        {head}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-to-interactive-role -- the month is a table whose role is grid (blocks H1, section 4): one tab stop, a roving day, the arrow keys */}
        <table role="grid"
          aria-labelledby={`${labelId} ${captionId}`}
          className="basalt-calendar-grid"
          onKeyDown={keyDown}
          style={form === "inset" && room ? { marginInline: `${-room.start}px ${-room.end}px`, width: `calc(100% + ${room.start + room.end}px)` } : undefined}
        >
          <thead>
            <tr>
              {names.map((name) => (
                <th key={name.long} scope="col" abbr={name.long} className="basalt-calendar-weekday">
                  <span aria-hidden="true">{name.short}</span>
                  <span className="basalt-visually-hidden">{name.long}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {Array.from({ length: 6 }, (_, row) => (
              <tr key={row}>
                {days.slice(row * 7, row * 7 + 7).map((state, at) => (
                  <td key={cells[row * 7 + at]!.key} role="gridcell" aria-selected={state?.chosen ? true : undefined}>
                    {state ? (
                      <button
                        type="button"
                        className="basalt-calendar-day"
                        aria-label={nameOf(state)}
                        aria-current={state.today ? "date" : undefined}
                        aria-disabled={state.reason ? true : undefined}
                        data-outside={state.outside ? "" : undefined}
                        data-chosen={state.chosen ? "" : undefined}
                        data-range={state.band}
                        data-today={state.today ? "" : undefined}
                        data-unavailable={state.reason ? "" : undefined}
                        {...dayHandlers(state)}
                      >
                        {state.band ? <span className="basalt-calendar-band" aria-hidden="true" /> : null}
                        <span className="basalt-calendar-stack" aria-hidden="true">
                          <span className="basalt-calendar-numeral">
                            <span className="basalt-calendar-digits">{numeral(state.date.day)}</span>
                            {state.today ? <span className="basalt-calendar-bar-seat">{numeral(state.date.day)}</span> : null}
                          </span>
                          {marks ? <span className="basalt-calendar-dot" data-on={state.mark ? "" : undefined} /> : null}
                        </span>
                      </button>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        {lineBlock()}
        {presetRow}
        <div className="basalt-calendar-today" onClickCapture={() => { if (!todayCan) setTodayLit((was) => ({ ...was, pressed: true })); }}>
          {/* The Today key is the word alone (the owner, 29 Nov): today's own day keeps its bar under its numeral. */}
          <span className="basalt-calendar-today-key">
            <TextButton
              quiet
              disabled={!today || !todayCan}
              aria-label={todayReason ? `${words.today}, ${words.unavailable}, ${todayReason}` : undefined}
              onClick={goToday}
              onFocus={() => setTodayLit((was) => ({ ...was, focus: true }))}
              onBlur={() => setTodayLit((was) => ({ ...was, focus: false }))}
              onPointerEnter={(event) => { if (event.pointerType !== "touch") setTodayLit((was) => ({ ...was, pointer: true })); }}
              onPointerLeave={() => setTodayLit((was) => ({ ...was, pointer: false }))}
            >
              {words.today}
            </TextButton>
          </span>
        </div>
      </>
    );
  }

  return (
    <div
      role="group"
      aria-label={label}
      {...rootProps}
      onKeyDown={(event) => { rootProps?.onKeyDown?.(event); if (!event.defaultPrevented) escape(event); }}
      ref={root}
      className={join("basalt-calendar", typeof rootProps?.className === "string" ? rootProps.className : undefined)}
      data-form={form}
      data-place={place}
      data-fill={fill || place === "sheet" ? "" : undefined}
      data-marks={marks ? "" : undefined}
    >
      <span ref={probe} className="basalt-calendar-probe" aria-hidden="true" />
      <span id={labelId} className="basalt-visually-hidden">{label}</span>
      {body}
      {Popup ? (
        <React.Suspense fallback={null}>
          <Popup
            open={open}
            onOpenChange={setOpen}
            cause={cause}
            dir={setting.dir}
            lang={setting.lang}
            mode={mode}
            anchor={opener}
            opener={opener}
            trigger={opener}
            label={label}
            closeLabel={words.close}
            level={level}
            layer={layer}
            depth={depth}
            host={host}
            view={{
              label,
              value,
              onChoose: (date, event, reason) => { onChoose(date, event, reason); setCause(causeOf(event)); setOpen(false); },
              range: range ? { value: range.value, onChoose: (span, event, reason) => { range.onChoose(span, event, reason); setCause(causeOf(event)); setOpen(false); } } : undefined,
              presets,
              monthSelect,
              month,
              onMonth,
              locale,
              weekStart,
              today,
              min,
              max,
              day,
              marks,
              fill: true,
              words,
            }}
          />
        </React.Suspense>
      ) : null}
    </div>
  );
}

/**
 * One of the head's selects (M5): a real `select` drawn as `NativeSelect` at `sm`, unnamed (no form gets it), and as wide as its widest option, held by
 * unseen copies of the widest words, so a new month moves nothing. Not `NativeSelect` itself: that is a Field's control, and the calendar sits in a date
 * field's Field.
 */
function CalendarSelect({ label, value, options, widths, level, onPick }: { label: string; value: string; options: { value: string; label: string; disabled: boolean }[]; widths: string[]; level: number; onPick: (value: string) => void }) {
  // Which of the pointer and the keys moved last: the styled list lights that one's row, as NativeSelect does.
  const moved = (select: HTMLSelectElement, by: "key" | "pointer") => { if (select.getAttribute("data-input") !== by) select.setAttribute("data-input", by); };
  return (
    <span className="basalt-calendar-select">
      <span className="basalt-native-select-box">
        <select
          aria-label={label}
          className="basalt-input basalt-native-select"
          data-size="sm"
          data-picker-level={level}
          value={value}
          onChange={(event) => onPick(event.currentTarget.value)}
          onKeyDown={(event) => moved(event.currentTarget, "key")}
          onPointerDown={(event) => moved(event.currentTarget, "pointer")}
          onPointerMove={(event) => moved(event.currentTarget, "pointer")}
        >
          {options.map((option) => <option key={option.value} value={option.value} disabled={option.disabled}>{option.label}</option>)}
        </select>
        <Icon icon={ChevronDownGlyph} size={16} className="basalt-native-select-glyph" />
      </span>
      <span className="basalt-calendar-select-widths" aria-hidden="true">
        {widths.map((words, at) => <span key={at} className="basalt-input basalt-native-select" data-size="sm">{words}</span>)}
      </span>
    </span>
  );
}

/** A day list row's date, its numeral wrapped so today's bar sits under it ("Thu, Dec 3"). */
function RowDate({ date, format }: { date: CivilDate; format: Intl.DateTimeFormat }) {
  const parts = format.formatToParts(noonOf(date));
  return <span className="basalt-calendar-row-text">{parts.map((part, at) => (part.type === "day" ? <span key={at} className="basalt-calendar-row-day">{part.value}</span> : part.value))}</span>;
}

/** The weekday heads, from `weekStart`: the short names, or the narrow ones where a short name passes four characters; the full name for `abbr`. */
function weekdayNames(locale: string | string[] | undefined, weekStart: Weekday) {
  const short = dateFormat(locale, { weekday: "short" });
  const narrow = dateFormat(locale, { weekday: "narrow" });
  const long = dateFormat(locale, { weekday: "long" });
  // November 29, 2026 is a Sunday.
  const days = Array.from({ length: 7 }, (_, at) => ({ year: 2026, month: 11, day: 29 + ((weekStart + at) % 7) }));
  const fixed = (d: { year: number; month: number; day: number }) => (d.day > 30 ? { year: 2026, month: 12, day: d.day - 30 } : d);
  const shorts = days.map((d) => formatWith(short, fixed(d)));
  const useNarrow = shorts.some((name) => Array.from(name).length > 4);
  return days.map((d, at) => ({ short: useNarrow ? formatWith(narrow, fixed(d)) : shorts[at]!, long: formatWith(long, fixed(d)) }));
}

/** Calendar's props read once, whichever mode: the value either a day or a range. */
type LooseCalendarProps = CalendarBaseProps & {
  mode?: "single" | "range";
  value?: CivilDate | CivilDateRange | null;
  defaultValue?: CivilDate | CivilDateRange | null;
  onValueChange?: (value: CivilDate & CivilDateRange, details: ChangeDetails) => void;
  presets?: readonly CalendarPreset<CivilDate | CivilDateRange>[];
};

/**
 * A month always six weeks tall, with the chosen day on the inverse fill at 600 (blocks H1; the look port, M4, DECISIONS 497, decided by the council; the implementation hasn't
 * been reviewed). One tab stop with a roving day: the arrows move a day or a week (mirrored right to left), Home and End the week's ends, Page Up and Down a month,
 * with Shift a year; Enter or Space chooses. Neighbouring days can be chosen; unavailable days are reachable and say why. Today is a bar under its
 * numeral and the Today key in the foot. With less room than seven targets it takes back its panel's inset, then folds to a button that opens the month.
 * `mode="range"` chooses a range (its ends on the inverse fill, the days between on a band), `monthSelect` puts a month and a year select in the caption's
 * place, and `presets` adds a row of days or ranges a press chooses (the look port, M5).
 */
export function Calendar(props: CalendarProps) {
  const { label, mode, value: valueProp, defaultValue = null, onValueChange, month: monthProp, defaultMonth, onMonthChange, locale, weekStart, today: todayProp, min, max, day, marks = false, fill = false, monthSelect = false, presets, words: wordsProp, ...rest } = props as LooseCalendarProps;
  const ranged = mode === "range";
  const [own, setOwn] = React.useState<CivilDate | CivilDateRange | null>(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  const first = value ? ("start" in value ? value.start : value) : null;
  const today = useToday(todayProp);
  // With no month, value or today of the app's, the default is the device's month, read after mount (as today is), so a server and a client render the same
  // markup: until then the month is drawn unseen (it keeps its six weeks' room), on the first month the bounds allow.
  const [ownMonth, setOwnMonth] = React.useState<CivilMonth | null>(() => {
    const known = defaultMonth ?? (first ? monthOf(first) : todayProp ? monthOf(todayProp) : null);
    return known ? holdMonth(known, min, max) : null;
  });
  React.useLayoutEffect(() => { if (ownMonth === null && monthProp === undefined) setOwnMonth(holdMonth(monthOf(deviceToday()), min, max)); });
  const pending = monthProp === undefined && ownMonth === null;
  const month = monthProp ?? ownMonth ?? holdMonth(min ? monthOf(min) : max ? monthOf(max) : { year: 2000, month: 1 }, min, max);
  const words = { ...CALENDAR_WORDS, ...wordsProp };
  const choose = (next: CivilDate | CivilDateRange, event: Event, reason: string) => {
    const details = changeDetails(reason, event);
    (onValueChange as ((value: CivilDate | CivilDateRange, details: ChangeDetails) => void) | undefined)?.(next, details);
    if (!details.isCanceled && valueProp === undefined) setOwn(next);
  };
  return (
    <CalendarView
      label={label}
      value={ranged || !value || "start" in value ? null : value}
      onChoose={choose}
      range={ranged ? { value: value && "start" in value ? orderedRange(value.start, value.end) : null, onChoose: choose } : undefined}
      presets={presets}
      monthSelect={monthSelect}
      month={month}
      onMonth={(next) => {
        if (monthProp === undefined) setOwnMonth(next);
        onMonthChange?.(next);
      }}
      locale={locale}
      weekStart={weekStart ?? weekStartOf(locale)}
      today={today}
      min={min}
      max={max}
      day={day}
      marks={marks}
      fill={fill}
      words={words}
      place="inline"
      root={pending ? { ...rest, "data-pending": "" } as React.ComponentProps<"div"> : rest}
    />
  );
}
