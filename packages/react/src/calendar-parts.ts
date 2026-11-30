import * as React from "react";

import { compareCivilDates, dateFormat, dayNumber, daysInMonth, deviceToday, FIRST_YEAR, LAST_YEAR, monthOf } from "./civil-date";
import type { CivilDate, CivilMonth } from "./civil-date";
import type { ChangeDetails } from "./types";

// What the calendar and the date field share (blocks H1): the words, a day's facts, which months can be shown, and today. A module of its own, so a
// DateField's import carries none of the grid (the grid loads with the popup). Nothing runs when the module loads.

/** What one day carries. */
export interface CalendarDay {
  /** The day's one mark, a dot; what it means is the fact's words. */
  mark?: boolean;
  /** One short fact, in the day's name and the day line: "3 arrivals, 1 invoice due". */
  fact?: string;
  /** Why it can't be chosen, with no full stop: "Closed Sundays and Mondays". */
  unavailable?: string;
}

/** A range of days, both ends inclusive: `start` is never after `end`, and a one-day range has both the same (the look port, M5). */
export interface CivilDateRange {
  start: CivilDate;
  end: CivilDate;
}

/** A preset: its words and what a press chooses (a day, or in range mode a range). */
export interface CalendarPreset<Value = CivilDate> {
  label: string;
  value: Value;
}

/** The calendar's words, for translation. */
export interface CalendarWords {
  /** "Today". */
  today: string;
  /** "Previous month". */
  previousMonth: string;
  /** "Next month". */
  nextMonth: string;
  /** "unavailable", in a day's name. */
  unavailable: string;
  /** "selected", in the chosen day's name. */
  selected: string;
  /** "Earliest day is Dec 1, 2026". */
  earliest: (day: string) => string;
  /** "Latest day is Jan 30, 2027". */
  latest: (day: string) => string;
  /** "Show the month": the folded calendar's button. */
  showMonth: string;
  /** "Close": the sheet's close button. */
  close: string;
  /** "start of range", in a range's first day's name. */
  rangeStart: string;
  /** "end of range", in a range's last day's name. */
  rangeEnd: string;
  /** "in range", in the name of a day between a range's ends. */
  inRange: string;
  /** "Choose the last day", in the day line while a range's first day is picked. */
  chooseEnd: string;
  /** "7 days": a range's length, in the day line. */
  dayCount: (count: number) => string;
  /** "Presets": the presets' group. */
  presets: string;
  /** "Month": the month select's name. */
  monthSelect: string;
  /** "Year": the year select's name. */
  yearSelect: string;
}

/** The default words (US English). */
export const CALENDAR_WORDS: CalendarWords = {
  today: "Today",
  previousMonth: "Previous month",
  nextMonth: "Next month",
  unavailable: "unavailable",
  selected: "selected",
  earliest: (day) => `Earliest day is ${day}`,
  latest: (day) => `Latest day is ${day}`,
  showMonth: "Show the month",
  close: "Close",
  rangeStart: "start of range",
  rangeEnd: "end of range",
  inRange: "in range",
  chooseEnd: "Choose the last day",
  dayCount: (count) => (count === 1 ? "1 day" : `${count} days`),
  presets: "Presets",
  monthSelect: "Month",
  yearSelect: "Year",
};

/** A range's length in days, both ends counted. */
export function rangeLength(range: CivilDateRange): number {
  return dayNumber(range.end.year, range.end.month, range.end.day) - dayNumber(range.start.year, range.start.month, range.start.day) + 1;
}

/** A range with its ends in order. */
export function orderedRange(start: CivilDate, end: CivilDate): CivilDateRange {
  return compareCivilDates(start, end) <= 0 ? { start, end } : { start: end, end: start };
}

/** Noon UTC on a civil date, the instant `Intl` is asked about (its zone is UTC, its calendar Gregorian). */
export function noonOf(date: CivilDate): Date {
  const value = new Date(0);
  value.setUTCFullYear(date.year, date.month - 1, date.day);
  value.setUTCHours(12, 0, 0, 0);
  return value;
}

/** A range in the locale's own words ("Thu, Nov 12 – Wed, Nov 18"; "Nov 12 – 18, 2026"), one day as that day alone. */
export function formatRangeWith(format: Intl.DateTimeFormat, range: CivilDateRange): string {
  return format.formatRange(noonOf(range.start), noonOf(range.end));
}

/** A formatter for ranges and days, read once per locale and form. */
export function rangeFormat(locale: string | string[] | undefined, form: "short" | "medium"): Intl.DateTimeFormat {
  return dateFormat(locale, form === "short" ? { weekday: "short", month: "short", day: "numeric" } : { year: "numeric", month: "short", day: "numeric" });
}

/** A plain `ChangeDetails` for a change Basalt makes itself. */
export function changeDetails(reason: string, event: Event): ChangeDetails {
  let canceled = false;
  return {
    reason,
    event,
    get isCanceled() { return canceled; },
    trigger: event.target instanceof Element ? event.target : undefined,
    cancel() { canceled = true; },
    allowPropagation() {},
  };
}

/** Whether a month can be shown: one of its days is from `min` to `max`, and it is from January 1000 to December 9999. */
export function canShowMonth(month: CivilMonth, min?: CivilDate, max?: CivilDate): boolean {
  if (month.year < FIRST_YEAR || month.year > LAST_YEAR) return false;
  const first = { ...month, day: 1 };
  const last = { ...month, day: daysInMonth(month.year, month.month) };
  if (min && compareCivilDates(last, min) < 0) return false;
  if (max && compareCivilDates(first, max) > 0) return false;
  return true;
}

/** A month held to the months that can be shown. */
export function holdMonth(month: CivilMonth, min?: CivilDate, max?: CivilDate): CivilMonth {
  if (canShowMonth(month, min, max)) return month;
  const lowest = min ? monthOf(min) : { year: FIRST_YEAR, month: 1 };
  const highest = max ? monthOf(max) : { year: LAST_YEAR, month: 12 };
  const index = (m: CivilMonth) => m.year * 12 + m.month;
  return index(month) < index(lowest) ? lowest : highest;
}

/** The device's date after mount (null during a server render and the first client render), unless the app gives its own. */
export function useToday(given: CivilDate | undefined): CivilDate | null {
  const [device, setDevice] = React.useState<CivilDate | null>(null);
  React.useEffect(() => { if (!given) setDevice(deviceToday()); }, [given]);
  return given ?? device;
}


/** The opener's reading direction and language, so the portalled calendar keeps them (a right-to-left subtree on a left-to-right page). */
export function settingOf(opener: HTMLElement): { dir: "ltr" | "rtl"; lang: string | undefined } {
  return { dir: getComputedStyle(opener).direction === "rtl" ? "rtl" : "ltr", lang: opener.closest<HTMLElement>("[lang]")?.lang || undefined };
}
