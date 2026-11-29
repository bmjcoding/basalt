// A day on the calendar, with no time and no zone (blocks H1, section 1). Basalt's own value type for `Calendar` and `DateField`: no `Date` and no
// third-party type in a signature, and no module-scope state (every formatter is built on use). Month lengths and weekdays are integer arithmetic on
// the proleptic Gregorian calendar; `Intl` is asked only for names and digits, from a `Date` built with `setUTCFullYear` at noon UTC and formatted with
// `timeZone: "UTC"` and `calendar: "gregory"`, so a Thai or Persian locale still writes Gregorian parts. Years 1000 to 9999, fixed.

/** A day on the calendar: no time, no zone. Month 1 to 12. Year 1000 to 9999, proleptic Gregorian. */
export interface CivilDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** A month on the calendar. Month 1 to 12. */
export interface CivilMonth {
  readonly year: number;
  readonly month: number;
}

/** A day of the week: 0 is Sunday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** The first and last years a civil date may have. */
export const FIRST_YEAR = 1000;
export const LAST_YEAR = 9999;

const isLeap = (year: number) => (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;

/** The days in a month (internal). */
export function daysInMonth(year: number, month: number): number {
  return month === 2 ? (isLeap(year) ? 29 : 28) : [4, 6, 9, 11].includes(month) ? 30 : 31;
}

/** The date, or null for a date that does not exist (February 30, month 13, year 999 or 10000, a fraction). */
export function civilDate(year: number, month: number, day: number): CivilDate | null {
  if (![year, month, day].every(Number.isInteger)) return null;
  if (year < FIRST_YEAR || year > LAST_YEAR || month < 1 || month > 12 || day < 1 || day > daysInMonth(year, month)) return null;
  return { year, month, day };
}

/** "2026-11-28" only: four digits, two, two. Nothing is rolled forward: "2027-02-30" is null. */
export function civilDateFromISO(text: string): CivilDate | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  return match ? civilDate(Number(match[1]), Number(match[2]), Number(match[3])) : null;
}

const pad = (value: number, length: number) => String(value).padStart(length, "0");

/** "2026-11-28". */
export function civilDateToISO(date: CivilDate): string {
  return `${pad(date.year, 4)}-${pad(date.month, 2)}-${pad(date.day, 2)}`;
}

/** Negative when `a` is before `b`, 0 on the same day, positive after. */
export function compareCivilDates(a: CivilDate, b: CivilDate): number {
  return a.year - b.year || a.month - b.month || a.day - b.day;
}

// ---- Day numbers (internal): days from 1970-01-01, on the proleptic Gregorian calendar (H. Hinnant's days_from_civil and its inverse). ----

/** The day number of a year, month and day (any year; the day may pass the month's end, as the arithmetic below needs). */
export function dayNumber(year: number, month: number, day: number): number {
  const y = month <= 2 ? year - 1 : year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** The year, month and day of a day number: a plain triple, which may lie outside the civil years (December 999, January 10000). */
export function fromDayNumber(days: number): { year: number; month: number; day: number } {
  const z = days + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: yoe + era * 400 + (month <= 2 ? 1 : 0), month, day };
}

/** The weekday of a date (0 is Sunday). 1970-01-01 was a Thursday. */
export function weekdayOf(date: { year: number; month: number; day: number }): Weekday {
  return ((((dayNumber(date.year, date.month, date.day) + 4) % 7) + 7) % 7) as Weekday;
}

/** Whether a triple is a civil date: its year is 1000 to 9999 (the triple is otherwise always a real day, from `fromDayNumber`). */
export function isCivil(date: { year: number }): boolean {
  return date.year >= FIRST_YEAR && date.year <= LAST_YEAR;
}

/** The date `count` days on, or null past the civil years. */
export function addDays(date: CivilDate, count: number): CivilDate | null {
  const next = fromDayNumber(dayNumber(date.year, date.month, date.day) + count);
  return isCivil(next) ? next : null;
}

/** The same day `count` months on, held to that month's length (January 31 to February 28), or null past the civil years. */
export function addMonths(date: CivilDate, count: number): CivilDate | null {
  const index = date.year * 12 + (date.month - 1) + count;
  const year = Math.floor(index / 12);
  const month = (index % 12) + 1;
  return civilDate(year, month, Math.min(date.day, daysInMonth(year, month)));
}

/** The month `count` months on (any year; the caller checks the range). */
export function shiftMonth(month: CivilMonth, count: number): CivilMonth {
  const index = month.year * 12 + (month.month - 1) + count;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

export const sameDay = (a: CivilDate | null | undefined, b: CivilDate | null | undefined) => Boolean(a && b && a.year === b.year && a.month === b.month && a.day === b.day);
export const sameMonth = (a: CivilMonth, b: CivilMonth) => a.year === b.year && a.month === b.month;
export const monthOf = (date: CivilDate): CivilMonth => ({ year: date.year, month: date.month });

// ---- Names, digits and patterns (internal unless exported from the index) ----

/** A `Date` for `Intl` only: noon UTC on the day, set with `setUTCFullYear` so a year under 100 is never read as 19xx. */
function intlDate(date: { year: number; month: number; day: number }): Date {
  const value = new Date(0);
  value.setUTCFullYear(date.year, date.month - 1, date.day);
  value.setUTCHours(12, 0, 0, 0);
  return value;
}

/** A Gregorian, UTC formatter for a locale (built on use). */
export function dateFormat(locale: string | string[] | undefined, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat {
  return new Intl.DateTimeFormat(locale ?? "en-US", { ...options, timeZone: "UTC", calendar: "gregory" });
}

/** A day's words in a formatter. */
export function formatWith(format: Intl.DateTimeFormat, date: { year: number; month: number; day: number }): string {
  return format.format(intlDate(date));
}

const FORMS: Record<"long" | "medium" | "short", Intl.DateTimeFormatOptions> = {
  long: { weekday: "long", year: "numeric", month: "long", day: "numeric" },
  medium: { weekday: "short", year: "numeric", month: "short", day: "numeric" },
  short: { weekday: "short", month: "short", day: "numeric" },
};

/** A day in words: long "Thursday, December 3, 2026", medium "Thu, Dec 3, 2026", short "Thu, Dec 3". Default long, "en-US". */
export function formatCivilDate(date: CivilDate, options?: { locale?: string | string[]; form?: "long" | "medium" | "short" }): string {
  return formatWith(dateFormat(options?.locale, FORMS[options?.form ?? "long"]), date);
}

/** A bound's words: "Dec 1, 2026" (internal: the range's words and an unavailable day's reason). */
export function formatBound(date: CivilDate, locale?: string | string[]): string {
  return formatWith(dateFormat(locale, { year: "numeric", month: "short", day: "numeric" }), date);
}

/** A month's words: "December 2026" (the caption, and the field's "February 2027 has 28 days."). */
export function formatMonth(month: CivilMonth, locale?: string | string[]): string {
  return formatWith(dateFormat(locale, { year: "numeric", month: "long" }), { ...month, day: 1 });
}

// Bidi and other format marks a locale puts round its parts (Arabic's RLM, the isolates): ignored when reading text back.
const MARKS = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

/**
 * The locale's own ten digits, as its dates write them, each its own string (a digit may be two UTF-16 units: `en-u-nu-mathbold` writes 𝟏), so a
 * digit is never read by its offset in one joined string.
 */
export function localeDigits(locale?: string | string[]): string[] {
  const numberingSystem = dateFormat(locale, { day: "numeric" }).resolvedOptions().numberingSystem;
  const format = new Intl.NumberFormat(locale ?? "en-US", { numberingSystem, useGrouping: false });
  return Array.from({ length: 10 }, (_, digit) => format.format(digit));
}

/** A whole number in the locale's own digits. */
export function localeNumber(value: number, digits: readonly string[]): string {
  return String(value).replace(/\d/g, (digit) => digits[Number(digit)]!);
}

/**
 * The numeric form's parts in the locale's order, the literals between them, and a literal after the last part, if the locale writes one (Korean's
 * "2026. 12. 03."); bidi marks taken off.
 */
function numericParts(locale?: string | string[]): { order: ("year" | "month" | "day")[]; between: string[]; suffix: string } {
  const parts = dateFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(intlDate({ year: 2026, month: 12, day: 3 }));
  const order: ("year" | "month" | "day")[] = [];
  const between: string[] = [];
  let suffix = "";
  parts.forEach((part, at) => {
    if (part.type === "year" || part.type === "month" || part.type === "day") order.push(part.type);
    else if (part.type === "literal") {
      const literal = part.value.replace(MARKS, "");
      if (at === parts.length - 1) suffix = literal.trim();
      else if (order.length > 0) between.push(literal);
    }
  });
  return { order, between, suffix };
}

/** The pattern a person types: "MM/DD/YYYY" in en-US, "DD.MM.YYYY" in de-DE, "YYYY/MM/DD" in ja-JP. `letters` translate the letters. */
export function datePattern(locale?: string | string[], letters: { year: string; month: string; day: string } = { year: "YYYY", month: "MM", day: "DD" }): string {
  const parts = dateFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(intlDate({ year: 2026, month: 12, day: 3 }));
  return parts.map((part) => (part.type === "year" || part.type === "month" || part.type === "day" ? letters[part.type] : part.type === "literal" ? part.value.replace(MARKS, "") : "")).join("");
}

/** The date in the box: the locale's numeric order, two-digit day and month and a four-digit year, in the locale's digits ("12/03/2026"). */
export function formatNumeric(date: CivilDate, locale?: string | string[]): string {
  return formatWith(dateFormat(locale, { year: "numeric", month: "2-digit", day: "2-digit" }), date);
}

/** What typed text is (internal: DateField's reader). */
export type ReadText =
  | { kind: "empty" }
  | { kind: "date"; date: CivilDate }
  | { kind: "format" }
  | { kind: "year" }
  | { kind: "month"; typed: string }
  | { kind: "days"; year: number; month: number };

/**
 * Reads typed text (B's narrow grammar): the locale's numeric order with the locale's own separator, or any of `/ . -` or a space, between the parts; and
 * `YYYY-MM-DD` in every locale. One or two digits for day and month, four for the year. The locale's digits and ASCII digits are both read; bidi marks and
 * outer white space are ignored. Month names, two-digit years and eight run-together digits are not read, and nothing is rolled forward.
 */
export function readDateText(text: string, locale?: string | string[]): ReadText {
  const digits = localeDigits(locale);
  let plain = text.replace(MARKS, "");
  digits.forEach((digit, value) => { if (digit !== String(value)) plain = plain.split(digit).join(String(value)); });
  plain = plain.trim();
  if (plain === "") return { kind: "empty" };
  const iso = /^(\d+)-(\d+)-(\d+)$/.exec(plain);
  const { order, between, suffix } = numericParts(locale);
  let fields: Record<"year" | "month" | "day", string> | null = null;
  if (iso && iso[1]!.length === 4) fields = { year: iso[1]!, month: iso[2]!, day: iso[3]! };
  else {
    // The locale's own separators, then any of / . - or white space. Only a literal the locale writes after its last part (Korean's "2026. 12. 03.") is
    // taken off the end: a separator typed after an accepted date ("12/03/2026/") leaves a fourth, empty piece, and is a draft.
    const own = [...new Set(between.map((literal) => literal.trim()).filter(Boolean))];
    let body = plain;
    if (suffix && body.endsWith(suffix)) body = body.slice(0, -suffix.length).trim();
    const escaped = own.map((literal) => literal.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const separator = new RegExp(`(?:${[...escaped, "[\\s/.\\-]"].join("|")})+`);
    const pieces = body.split(separator);
    if (pieces.length !== 3 || !pieces.every((piece) => /^\d+$/.test(piece)) || order.length !== 3) return { kind: "format" };
    fields = { year: "", month: "", day: "" };
    order.forEach((part, at) => { fields![part] = pieces[at]!; });
  }
  if (fields.month.length > 2 || fields.day.length > 2) return { kind: "format" };
  if (fields.year.length !== 4 || Number(fields.year) < FIRST_YEAR) return { kind: "year" };
  const year = Number(fields.year);
  const month = Number(fields.month);
  const day = Number(fields.day);
  if (month < 1 || month > 12) return { kind: "month", typed: String(month) };
  if (day < 1) return { kind: "format" };
  if (day > daysInMonth(year, month)) return { kind: "days", year, month };
  return { kind: "date", date: { year, month, day } };
}

// ---- Week start ----

// The first day of the week by region, from CLDR 46's supplemental weekData (`firstDay`): the Sunday, Saturday and Friday regions; every other region
// starts on Monday. Basalt's own table, so every runtime gives one answer (`Intl.Locale#getWeekInfo` is not called).
const SUNDAY = "AG AS BD BR BS BT BW BZ CA CN CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW";
const SATURDAY = "AE AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY";
const FRIDAY = "MV";

/** The locale's first day of the week, by its region: en-US 0, en-GB 1, de-DE 1, he-IL 0, ar-EG 6. */
export function weekStartOf(locale?: string | string[]): Weekday {
  let region: string | undefined;
  try {
    const resolved = new Intl.DateTimeFormat(locale ?? "en-US").resolvedOptions().locale;
    region = new Intl.Locale(resolved).maximize().region;
  } catch {
    region = undefined;
  }
  if (!region) return 0;
  if (SUNDAY.split(" ").includes(region)) return 0;
  if (SATURDAY.split(" ").includes(region)) return 6;
  if (FRIDAY.split(" ").includes(region)) return 5;
  return 1;
}

/** Today on this device, read when called (never during a server render: the components read it after mount). */
export function deviceToday(): CivilDate {
  const now = new Date();
  return { year: now.getFullYear(), month: now.getMonth() + 1, day: now.getDate() };
}
