import * as React from "react";

import { compareCivilDates, daysInMonth, deviceToday, FIRST_YEAR, LAST_YEAR, monthOf } from "./civil-date";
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
};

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
