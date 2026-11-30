import * as React from "react";

import { Button, IconButton } from "./button";
import { CALENDAR_WORDS, canShowMonth, changeDetails, holdMonth, settingOf, useToday } from "./calendar-parts";
import type { CalendarDay, CalendarWords } from "./calendar-parts";

export type { CalendarDay, CalendarWords } from "./calendar-parts";
import {
  addDays,
  addMonths,
  civilDateToISO,
  compareCivilDates,
  dateFormat,
  dayNumber,
  daysInMonth,
  deviceToday,
  formatBound,
  formatMonth,
  formatWith,
  fromDayNumber,
  isCivil,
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
import { ChevronLeftGlyph } from "./glyphs/chevron-left";
import { ChevronRightGlyph } from "./glyphs/chevron-right";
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
// width than seven targets it lists the month's days, one 44px row each. Nothing runs when the module loads.

export interface CalendarProps extends Omit<React.ComponentProps<"div">, "defaultValue" | "onChange" | "children"> {
  /** The calendar's name, and its sheet's title when it folds. */
  label: string;
  value?: CivilDate | null;
  defaultValue?: CivilDate | null;
  /** Called with the day chosen. A calendar never unchooses: pressing the chosen day keeps it. */
  onValueChange?: (date: CivilDate, details: ChangeDetails) => void;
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
  words?: Partial<CalendarWords>;
}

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
  chosen: boolean;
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
      const width = box.width;
      let next: { form: Form; room: Room | null };
      if (width >= need) next = { form: "grid", room: null };
      else {
        const room = roomOf(element, probe.current, box);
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

/** The inset a calendar may take back: its publisher's, when the calendar sits flush on the publisher's content box. */
function roomOf(element: HTMLElement, probe: HTMLElement | null, box: DOMRect): Room | null {
  const publisher = element.parentElement?.closest<HTMLElement>(PUBLISHERS);
  if (!publisher || !probe) return null;
  const style = getComputedStyle(publisher);
  const outer = publisher.getBoundingClientRect();
  const left = outer.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft);
  const right = outer.left + parseFloat(style.borderLeftWidth) + publisher.clientWidth - parseFloat(style.paddingRight);
  if (Math.abs(box.left - left) > 0.5 || Math.abs(box.right - right) > 0.5) return null;
  const reach = probe.getBoundingClientRect();
  const rtl = getComputedStyle(element).direction === "rtl";
  const start = Math.max(0, rtl ? reach.right - box.right : box.left - reach.left);
  const end = Math.max(0, rtl ? box.left - reach.left : reach.right - box.right);
  return start + end > 0 ? { start, end } : null;
}

/** The calendar's parts that a popup shares: everything but the value's and the month's state. */
export interface CalendarViewProps {
  label: string;
  value: CivilDate | null;
  onChoose: (date: CivilDate, event: Event) => void;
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
export function CalendarView({ label, value, onChoose, month: given, onMonth, locale, weekStart, today, min, max, day, marks, fill, words, place, root: rootProps }: CalendarViewProps) {
  const root = React.useRef<HTMLDivElement | null>(null);
  const probe = React.useRef<HTMLSpanElement | null>(null);
  const { form, room, had } = useForm(root, probe, place);
  // The month is held to the months that can be shown whenever the bounds or the app's month change (an app that moves min past the month shown).
  const month = holdMonth(given, min, max);
  const held = month.year !== given.year || month.month !== given.month;
  // The correction is asked for once per month asked and month shown: an uncontrolled calendar keeps it, and a controlled one is told once, not on every render.
  const told = React.useRef("");
  const correction = held ? `${given.year}-${given.month}>${month.year}-${month.month}` : "";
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
    short: dateFormat(locale, { weekday: "short", month: "short", day: "numeric" }),
  }), [locale]);
  const caption = formatMonth(month, locale);
  const cells = React.useMemo(() => sixWeeks(month, weekStart), [month, weekStart]);
  const inView = (date: CivilDate) => {
    const key = dayNumber(date.year, date.month, date.day);
    return key >= cells[0]!.key && key <= cells[41]!.key;
  };
  const showable = (m: CivilMonth) => canShowMonth(m, min, max);

  // What a day is, with the range's reason first.
  const stateOf = (date: CivilDate): DayState => {
    const own = day?.(date);
    const before = min && compareCivilDates(date, min) < 0;
    const after = max && compareCivilDates(date, max) > 0;
    const reason = before ? words.earliest(formatBound(min!, locale)) : after ? words.latest(formatBound(max!, locale)) : own?.unavailable;
    return {
      date,
      iso: civilDateToISO(date),
      outside: date.month !== month.month || date.year !== month.year,
      chosen: sameDay(date, value),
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
    ?? (inMonth(value) ? value : null)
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
  const lit = todayLit.focus || todayLit.pointer ? today : focused ?? hovered ?? (todayLit.pressed ? today : null) ?? value ?? today;
  const showsLine = Boolean(day || min || max);
  // The app's words (a reason, a fact) are isolated (bdi), so a fact in one script reads in its own order in a line of another (an English fact in a Hebrew calendar).
  const isolate = (text: string | undefined) => (text ? <bdi>{text}</bdi> : null);
  const lineOf = (state: DayState | null) => (state ? <DotLine><span>{formatWith(formats.short, state.date)}</span>{isolate(state.reason)}{isolate(state.fact)}</DotLine> : null);
  const lineKey = (state: DayState) => `${formatWith(formats.short, state.date)}|${state.reason ?? ""}|${state.fact ?? ""}`;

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
    onChoose(state.date, event.nativeEvent);
  };
  const dayHandlers = (state: DayState) => ({
    "data-date": state.iso,
    tabIndex: sameDay(state.date, roving) ? 0 : -1,
    onClick: (event: React.MouseEvent<HTMLButtonElement>) => press(state, event),
    onFocus: () => { setFocused(state.date); setActive(state.date); setTodayLit((was) => (was.pressed ? { ...was, pressed: false } : was)); },
    onBlur: () => setFocused((was) => (sameDay(was, state.date) ? null : was)),
    onPointerEnter: (event: React.PointerEvent) => { if (event.pointerType !== "touch") { setHovered(state.date); setTodayLit((was) => (was.pressed ? { ...was, pressed: false } : was)); } },
    onPointerLeave: () => setHovered((was) => (sameDay(was, state.date) ? null : was)),
  });
  const nameOf = (state: DayState) => [
    state.today ? words.today : null,
    formatWith(formats.long, state.date),
    state.chosen ? words.selected : null,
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

  const head = (
    <div className="basalt-calendar-head">
      {/* A caption, not a paragraph: no paragraph spacing a reader adds (WCAG 1.4.12) may open the head. */}
      <span id={captionId} className="basalt-calendar-caption">{caption}</span>
      <div className="basalt-calendar-turn">
        <IconButton size="sm" icon={ChevronLeftGlyph} label={words.previousMonth} disabled={!showable(shiftMonth(month, -1))} focusableWhenDisabled onClick={() => turn(-1)} />
        <IconButton size="sm" icon={ChevronRightGlyph} label={words.nextMonth} disabled={!showable(shiftMonth(month, 1))} focusableWhenDisabled onClick={() => turn(1)} />
      </div>
      <StatusLine sendId={said.id}>{said.text}</StatusLine>
    </div>
  );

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
      </>
    );
  } else {
    const names = weekdayNames(locale, weekStart);
    const litState = lit ? stateOf(lit) : null;
    const copies = new Map<string, DayState>();
    // Every line the foot can show: the 42 days in view, today, and the chosen day (which the line reads when nothing is lit, though its month may be away).
    if (showsLine) for (const state of [...days, today ? stateOf(today) : null, value ? stateOf(value) : null]) if (state) copies.set(lineKey(state), state);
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
                        data-today={state.today ? "" : undefined}
                        data-unavailable={state.reason ? "" : undefined}
                        {...dayHandlers(state)}
                      >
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
        {showsLine ? (
          <div className="basalt-calendar-line" aria-hidden="true">
            <span className="basalt-calendar-line-shown">{lineOf(litState)}</span>
            {[...copies.values()].map((state) => <span key={lineKey(state)} className="basalt-calendar-line-copy">{lineOf(state)}</span>)}
          </div>
        ) : null}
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
            view={{ label, value, onChoose: (date, event) => { onChoose(date, event); setCause(causeOf(event)); setOpen(false); }, month, onMonth, locale, weekStart, today, min, max, day, marks, fill: true, words }}
          />
        </React.Suspense>
      ) : null}
    </div>
  );
}

/** A day list row's date, its numeral wrapped so today's bar sits under it ("Thu, Dec 3"). */
function RowDate({ date, format }: { date: CivilDate; format: Intl.DateTimeFormat }) {
  const parts = format.formatToParts(noon(date));
  return <span className="basalt-calendar-row-text">{parts.map((part, at) => (part.type === "day" ? <span key={at} className="basalt-calendar-row-day">{part.value}</span> : part.value))}</span>;
}

function noon(date: CivilDate): Date {
  const value = new Date(0);
  value.setUTCFullYear(date.year, date.month - 1, date.day);
  value.setUTCHours(12, 0, 0, 0);
  return value;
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

/**
 * A month always six weeks tall, with the chosen day on the inverse fill at 600 (blocks H1; the look port, M4, DECISIONS 497, decided by the council; the implementation hasn't
 * been reviewed). One tab stop with a roving day: the arrows move a day or a week (mirrored right to left), Home and End the week's ends, Page Up and Down a month,
 * with Shift a year; Enter or Space chooses. Neighbouring days can be chosen; unavailable days are reachable and say why. Today is a bar under its
 * numeral and the Today key in the foot. With less room than seven targets it takes back its panel's inset, then folds to a button that opens the month.
 */
export function Calendar({ label, value: valueProp, defaultValue = null, onValueChange, month: monthProp, defaultMonth, onMonthChange, locale, weekStart, today: todayProp, min, max, day, marks = false, fill = false, words: wordsProp, ...props }: CalendarProps) {
  const [own, setOwn] = React.useState<CivilDate | null>(defaultValue);
  const value = valueProp !== undefined ? valueProp : own;
  const today = useToday(todayProp);
  // With no month, value or today of the app's, the default is the device's month, read after mount (as today is), so a server and a client render the same
  // markup: until then the month is drawn unseen (it keeps its six weeks' room), on the first month the bounds allow.
  const [ownMonth, setOwnMonth] = React.useState<CivilMonth | null>(() => {
    const known = defaultMonth ?? (value ? monthOf(value) : todayProp ? monthOf(todayProp) : null);
    return known ? holdMonth(known, min, max) : null;
  });
  React.useLayoutEffect(() => { if (ownMonth === null && monthProp === undefined) setOwnMonth(holdMonth(monthOf(deviceToday()), min, max)); });
  const pending = monthProp === undefined && ownMonth === null;
  const month = monthProp ?? ownMonth ?? holdMonth(min ? monthOf(min) : max ? monthOf(max) : { year: 2000, month: 1 }, min, max);
  const words = { ...CALENDAR_WORDS, ...wordsProp };
  return (
    <CalendarView
      label={label}
      value={value}
      onChoose={(date, event) => {
        const details = changeDetails("day-press", event);
        onValueChange?.(date, details);
        if (!details.isCanceled && valueProp === undefined) setOwn(date);
      }}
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
      root={pending ? { ...props, "data-pending": "" } as React.ComponentProps<"div"> : props}
    />
  );
}
