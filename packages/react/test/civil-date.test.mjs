// Blocks H1: the civil date (section 7, "Civil dates" and "Reading text"). Unit tests on the built module, no browser. Written by the builder; not run
// under the pause (DECISIONS 330 and 359).
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { pathToFileURL } from "node:url";

import { pkg } from "./support.mjs";

const C = await import(pathToFileURL(path.join(pkg, "dist", "civil-date.js")).href);
const D = { year: 2026, month: 12, day: 3 };

describe("civil dates", () => {
  test("February 29 is a date in 2028 and 2000, and not in 2027, 2100 or 1900", () => {
    assert.deepEqual(C.civilDate(2028, 2, 29), { year: 2028, month: 2, day: 29 });
    assert.deepEqual(C.civilDate(2000, 2, 29), { year: 2000, month: 2, day: 29 });
    for (const year of [2027, 2100, 1900]) assert.equal(C.civilDate(year, 2, 29), null, `${year}`);
  });

  test("every month's last day is a date and the day after it is not", () => {
    for (const year of [2026, 2028]) {
      for (let month = 1; month <= 12; month++) {
        const last = C.daysInMonth(year, month);
        assert.ok(C.civilDate(year, month, last), `${year}-${month}-${last}`);
        assert.equal(C.civilDate(year, month, last + 1), null, `${year}-${month}-${last + 1}`);
      }
    }
  });

  test("years 999 and 10000 are refused; month 0 and 13, day 0 and a fraction too", () => {
    assert.equal(C.civilDate(999, 12, 31), null);
    assert.equal(C.civilDate(10000, 1, 1), null);
    assert.equal(C.civilDate(2026, 0, 1), null);
    assert.equal(C.civilDate(2026, 13, 1), null);
    assert.equal(C.civilDate(2026, 1, 0), null);
    assert.equal(C.civilDate(2026, 1, 1.5), null);
  });

  test("January 1, 1000 is a Wednesday and December 31, 9999 a Friday", () => {
    assert.equal(C.weekdayOf({ year: 1000, month: 1, day: 1 }), 3);
    assert.equal(C.weekdayOf({ year: 9999, month: 12, day: 31 }), 5);
  });

  test("the ISO form round-trips, and nothing is rolled forward", () => {
    assert.equal(C.civilDateToISO(D), "2026-12-03");
    assert.deepEqual(C.civilDateFromISO("2026-12-03"), D);
    assert.equal(C.civilDateFromISO("2027-02-30"), null);
    assert.equal(C.civilDateFromISO("2026-12-3"), null);
    assert.equal(C.civilDateFromISO("20261203"), null);
    assert.equal(C.civilDateToISO({ year: 1000, month: 1, day: 1 }), "1000-01-01");
  });

  test("weekdays of known dates across centuries match the integer arithmetic", () => {
    const known = [[1066, 10, 14, 0], [1776, 7, 4, 4], [1969, 7, 20, 0], [2000, 1, 1, 6], [2026, 11, 28, 6], [2100, 3, 1, 1], [9999, 12, 31, 5]];
    for (const [year, month, day, weekday] of known) assert.equal(C.weekdayOf({ year, month, day }), weekday, `${year}-${month}-${day}`);
  });

  test("a date before 1583 has an Intl weekday name that agrees with the integer weekday (if an engine of the floor disagrees, the first year rises to 1583 and the builder reports it)", () => {
    const names = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
    for (const date of [{ year: 1000, month: 1, day: 1 }, { year: 1066, month: 10, day: 14 }, { year: 1500, month: 6, day: 15 }, { year: 1582, month: 10, day: 10 }]) {
      const said = C.formatWith(C.dateFormat("en-US", { weekday: "long" }), date);
      assert.equal(said, names[C.weekdayOf(date)], `${C.civilDateToISO(date)}`);
    }
  });

  test("compareCivilDates orders by year, month, then day", () => {
    assert.ok(C.compareCivilDates({ year: 2026, month: 12, day: 3 }, { year: 2027, month: 1, day: 1 }) < 0);
    assert.ok(C.compareCivilDates({ year: 2026, month: 12, day: 3 }, { year: 2026, month: 11, day: 30 }) > 0);
    assert.equal(C.compareCivilDates(D, { ...D }), 0);
  });

  test("months and years are held to the month's length (January 31 to February 28; February 29 to February 28)", () => {
    assert.deepEqual(C.addMonths({ year: 2026, month: 1, day: 31 }, 1), { year: 2026, month: 2, day: 28 });
    assert.deepEqual(C.addMonths({ year: 2028, month: 2, day: 29 }, 12), { year: 2029, month: 2, day: 28 });
    assert.equal(C.addDays({ year: 9999, month: 12, day: 31 }, 1), null);
    assert.equal(C.addDays({ year: 1000, month: 1, day: 1 }, -1), null);
  });

  test("the week starts by the locale's region from Basalt's own table: en-US 0, en-GB 1, de-DE 1, he-IL 0, ar-EG 6", () => {
    assert.deepEqual(["en-US", "en-GB", "de-DE", "he-IL", "ar-EG"].map((locale) => C.weekStartOf(locale)), [0, 1, 1, 0, 6]);
  });

  test("the words: long, medium and short forms; the pattern", () => {
    assert.equal(C.formatCivilDate(D), "Thursday, December 3, 2026");
    assert.equal(C.formatCivilDate(D, { form: "medium" }), "Thu, Dec 3, 2026");
    assert.equal(C.formatCivilDate(D, { form: "short" }), "Thu, Dec 3");
    assert.equal(C.datePattern("en-US"), "MM/DD/YYYY");
    assert.equal(C.datePattern("de-DE"), "DD.MM.YYYY");
    assert.equal(C.datePattern("ja-JP"), "YYYY/MM/DD");
  });

  test("the module runs nothing when it loads: it holds no formatter or table at module scope", async () => {
    const fs = await import("node:fs");
    const source = fs.readFileSync(path.join(pkg, "src", "civil-date.ts"), "utf8");
    assert.doesNotMatch(source, /^(?:export )?const \w+ = new Intl\./m);
    assert.doesNotMatch(source, /^"use client"/m);
  });
});

describe("reading typed text", () => {
  const read = (text, locale = "en-US") => C.readDateText(text, locale);

  test("every row of the words table, in en-US, en-GB, de-DE and ja-JP", () => {
    const rows = {
      "en-US": { date: "12/03/2026", format: "12/03", year: "12/03/26", month: "13/03/2026", days: "02/30/2027" },
      "en-GB": { date: "03/12/2026", format: "03/12", year: "03/12/26", month: "03/13/2026", days: "30/02/2027" },
      "de-DE": { date: "03.12.2026", format: "03.12", year: "03.12.26", month: "03.13.2026", days: "30.02.2027" },
      "ja-JP": { date: "2026/12/03", format: "2026/12", year: "26/12/03", month: "2026/13/03", days: "2027/02/30" },
    };
    for (const [locale, row] of Object.entries(rows)) {
      assert.deepEqual(read(row.date, locale), { kind: "date", date: D }, `${locale} date`);
      assert.equal(read(row.format, locale).kind, "format", `${locale} format`);
      assert.equal(read(row.year, locale).kind, "year", `${locale} year`);
      assert.deepEqual(read(row.month, locale), { kind: "month", typed: "13" }, `${locale} month`);
      assert.deepEqual(read(row.days, locale), { kind: "days", year: 2027, month: 2 }, `${locale} days`);
    }
  });

  test("ISO is read in each locale", () => {
    for (const locale of ["en-US", "en-GB", "de-DE", "ja-JP", "ar-EG", "fa-IR", "he-IL", "th-TH"]) assert.deepEqual(read("2026-12-03", locale), { kind: "date", date: D }, locale);
  });

  test("format then read round-trips in ar-EG, fa-IR, he-IL and th-TH (the locale's digits, bidi marks, Gregorian parts)", () => {
    for (const locale of ["ar-EG", "fa-IR", "he-IL", "th-TH"]) {
      const text = C.formatNumeric(D, locale);
      assert.deepEqual(read(text, locale), { kind: "date", date: D }, `${locale}: ${JSON.stringify(text)}`);
    }
    assert.match(C.formatNumeric(D, "th-TH"), /2026/, "a Thai date writes the Gregorian year");
  });

  test("any of / . - or a space separates the parts; outer white space is ignored", () => {
    for (const text of ["12/03/2026", "12.03.2026", "12-03-2026", "12 03 2026", "  12/3/2026  ", "12/3/2026"]) assert.deepEqual(read(text), { kind: "date", date: D }, text);
  });

  test("month names, two-digit years and eight run-together digits are not read", () => {
    assert.equal(read("Dec 3, 2026").kind, "format");
    assert.equal(read("12/03/26").kind, "year");
    assert.equal(read("12032026").kind, "format");
  });

  test("nothing is rolled forward: 02/30 never becomes 03/02, 11/31 never 12/01", () => {
    assert.deepEqual(read("02/30/2027"), { kind: "days", year: 2027, month: 2 });
    assert.deepEqual(read("11/31/2026"), { kind: "days", year: 2026, month: 11 });
    assert.deepEqual(read("02/29/2027"), { kind: "days", year: 2027, month: 2 });
  });

  test("a separator typed after an accepted date makes a draft; only a literal the locale writes after its last part is taken off", () => {
    assert.equal(read("12/03/2026/").kind, "format");
    assert.equal(read("12/03/2026.").kind, "format");
    assert.equal(read("/12/03/2026").kind, "format");
    assert.equal(read("03.12.2026.", "de-DE").kind, "format");
  });

  test("digits outside the Basic Multilingual Plane round-trip (en-u-nu-mathbold: each digit is two UTF-16 units)", () => {
    const locale = "en-u-nu-mathbold";
    const digits = C.localeDigits(locale);
    assert.equal(digits.length, 10);
    assert.ok(digits.every((digit) => digit.length === 2), "each digit is its own string of two units");
    const text = C.formatNumeric(D, locale);
    assert.deepEqual(read(text, locale), { kind: "date", date: D }, JSON.stringify(text));
    assert.equal(C.localeNumber(12, digits), `${digits[1]}${digits[2]}`);
  });

  test("empty and white space alone are empty", () => {
    assert.equal(read("").kind, "empty");
    assert.equal(read("   ").kind, "empty");
  });
});
