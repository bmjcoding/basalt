// The look port, batch M5 (DECISIONS 492, 497, 498, 500; the behaviour note `.review/council/shadcn-looks/m5-behaviour.md`): the calendar's range (`mode="range"`),
// the month and year selects, presets, and the button trigger (`DatePicker`). Written, not run (DECISIONS 359). Driven in Chromium against the built package
// with the real stylesheet, in both themes where a paint is read.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
const style = (locator, ...props) => locator.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])), props);
const before_ = (locator, ...props) => locator.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el, "::before")[p]])), props);
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; });
const resolve = (page, token, property = "color") => page.evaluate(([token, property]) => {
  const probe = document.createElement("div");
  probe.style[property] = `var(--basalt-${token})`;
  document.body.append(probe);
  const value = getComputedStyle(probe)[property];
  probe.remove();
  return value;
}, [token, property]);
const open = async (body, options = {}) => {
  const { page, errors } = await fixturePage(browser, `createRoot(document.getElementById("root")).render(${body});`, { ...DESKTOP, ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
const near = (actual, expected, message, tolerance = 0.5) => assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} (expected ${expected})`);
const day = (page, iso) => page.locator(`[data-date="${iso}"]`).first();
const nameOf = (page, iso) => day(page, iso).getAttribute("aria-label");
const line = (page) => page.locator(".basalt-calendar-line-shown").textContent();
const focused = (page) => page.evaluate(() => document.activeElement?.getAttribute("data-date") ?? document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.tagName);
const sent = (page) => page.evaluate(() => window.sent ?? []);

const T = "today={{ year: 2026, month: 11, day: 29 }}";
// A range calendar that records each onValueChange (as ISO strings and the reason) in window.sent.
const RANGE = (props = "") => `<B.Calendar label="Stay" mode="range" ${T} onValueChange={(r, d) => { window.sent = [...(window.sent ?? []), [B.civilDateToISO(r.start) + "/" + B.civilDateToISO(r.end), d.reason]]; }} ${props} />`;
const HELD = `defaultValue={{ start: { year: 2026, month: 11, day: 12 }, end: { year: 2026, month: 11, day: 18 } }}`;

describe("the look port, M5: a range", () => {
  test("the first pick waits and is drawn and named as the start; the last sends the whole range once", async () => {
    const page = await open(RANGE());
    await day(page, "2026-11-12").click();
    assert.deepEqual(await sent(page), [], "the first day picked is the calendar's own");
    assert.equal(await day(page, "2026-11-12").getAttribute("data-chosen"), "");
    assert.equal(await day(page, "2026-11-12").getAttribute("data-range"), null, "a pending start alone has no band");
    assert.match(await nameOf(page, "2026-11-12"), /Thursday, November 12, 2026, selected, start of range$/);
    assert.equal(await line(page), "Thu, Nov 12, Choose the last day", "the pending day's line (as text: the dot is drawn, its comma read)");
    await day(page, "2026-11-18").click();
    assert.deepEqual(await sent(page), [["2026-11-12/2026-11-18", "day-press"]]);
    assert.equal(page.errors.length, 0, page.errors.join("\n"));
    await page.close();
  });

  test("the ends are the inverse fill at 600, the days between a flush band of the plate, and each says where it is", async () => {
    for (const theme of ["dark", "light"]) {
      const page = await open(RANGE(HELD), { theme });
      const fill = await resolve(page, "action-primary", "backgroundColor");
      for (const [date, edge] of [["2026-11-12", "start"], ["2026-11-18", "end"]]) {
        const end = day(page, date);
        assert.equal(await end.getAttribute("data-range"), edge);
        assert.equal((await before_(end, "backgroundColor")).backgroundColor, fill);
        assert.equal((await style(end.locator(".basalt-calendar-digits"), "fontWeight")).fontWeight, "600");
        assert.equal(await end.evaluate((el) => el.closest("td").getAttribute("aria-selected")), "true");
      }
      assert.match(await nameOf(page, "2026-11-12"), /, selected, start of range$/);
      assert.match(await nameOf(page, "2026-11-18"), /, selected, end of range$/);
      // The start's plate has square inner corners; the end's too, on its start side.
      const start = await before_(day(page, "2026-11-12"), "borderTopLeftRadius", "borderTopRightRadius", "borderBottomRightRadius");
      assert.deepEqual([start.borderTopLeftRadius, start.borderTopRightRadius, start.borderBottomRightRadius], ["6px", "0px", "0px"]);
      const end = await before_(day(page, "2026-11-18"), "borderTopLeftRadius", "borderBottomLeftRadius", "borderTopRightRadius");
      assert.deepEqual([end.borderTopLeftRadius, end.borderBottomLeftRadius, end.borderTopRightRadius], ["0px", "0px", "6px"]);
      // A day between: the band is the level's plate, the plate's height, the cell's whole width; no aria-selected, "in range" in its name.
      const mid = day(page, "2026-11-15");
      assert.equal(await mid.getAttribute("data-range"), "between");
      assert.equal(await mid.evaluate((el) => el.closest("td").getAttribute("aria-selected")), null);
      assert.match(await nameOf(page, "2026-11-15"), /Sunday, November 15, 2026, in range$/);
      const band = await box(mid.locator(".basalt-calendar-band"));
      const cell = await box(mid);
      near(band.width, cell.width, "the band spans the cell");
      near(band.height, 32, "the band is the plate's height");
      assert.equal((await style(mid.locator(".basalt-calendar-band"), "backgroundColor")).backgroundColor, await mid.evaluate((el) => { const i = document.createElement("i"); i.style.color = "var(--basalt-plate)"; el.append(i); const v = getComputedStyle(i).color; i.remove(); return v; }));
      // The band is flush: each week's band meets its neighbour's edge to edge, and an end's band meets its plate's inner edge.
      const next = await box(day(page, "2026-11-16").locator(".basalt-calendar-band"));
      near(next.x, band.right, "bands meet");
      const startBand = await box(day(page, "2026-11-12").locator(".basalt-calendar-band"));
      const startCell = await box(day(page, "2026-11-12"));
      near(startBand.x, startCell.x + startCell.width / 2 + 16, "the start's band begins at its plate's inner edge");
      near(startBand.right, startCell.right, "and runs to the cell's end edge");
      await page.close();
    }
  });

  test("a day before the pending start takes its place; a press on a whole range starts again; one day twice is a one-day range", async () => {
    const page = await open(RANGE(HELD));
    await day(page, "2026-11-20").click();
    assert.equal(await day(page, "2026-11-15").getAttribute("data-range"), null, "the held range is not drawn while a start is pending");
    await day(page, "2026-11-05").click();
    assert.equal(await day(page, "2026-11-05").getAttribute("data-chosen"), "");
    assert.equal(await day(page, "2026-11-20").getAttribute("data-chosen"), null);
    await day(page, "2026-11-05").click();
    assert.deepEqual(await sent(page), [["2026-11-05/2026-11-05", "day-press"]]);
    assert.match(await nameOf(page, "2026-11-05"), /, selected, start of range, end of range$/);
    assert.equal(await day(page, "2026-11-05").getAttribute("data-range"), null, "a one-day range has no band");
    await page.close();
  });

  test("Escape drops a pending start and draws the held range again; focus stays on the day", async () => {
    const page = await open(RANGE(HELD));
    await day(page, "2026-11-20").focus();
    await page.keyboard.press("Enter");
    assert.equal(await day(page, "2026-11-20").getAttribute("data-chosen"), "");
    await page.keyboard.press("Escape");
    assert.equal(await day(page, "2026-11-20").getAttribute("data-chosen"), null);
    assert.equal(await day(page, "2026-11-12").getAttribute("data-range"), "start");
    assert.equal(await focused(page), "2026-11-20");
    assert.deepEqual(await sent(page), []);
    await page.close();
  });

  test("Page Down carries a pending start across months: Nov 25, Enter, Page Down, Enter is Nov 25 to Dec 25", async () => {
    const page = await open(RANGE());
    await day(page, "2026-11-25").focus();
    await page.keyboard.press("Enter");
    await page.keyboard.press("PageDown");
    assert.equal(await focused(page), "2026-12-25");
    assert.equal(await page.locator(".basalt-calendar-caption").textContent(), "December 2026");
    await page.keyboard.press("Enter");
    assert.deepEqual(await sent(page), [["2026-11-25/2026-12-25", "day-press"]]);
    // Days of December's neighbouring weeks in view that are in the range are drawn in it.
    assert.equal(await day(page, "2026-11-29").getAttribute("data-range"), "between");
    await page.close();
  });

  test("the day line says the range in words, and while a start waits it reads the range a lit day would end", async () => {
    const page = await open(RANGE(HELD));
    // Intl writes a range with its own spaces round the dash (thin ones in current ICU).
    assert.match(await line(page), /^Thu, Nov 12\s–\sWed, Nov 18, 7 days$/);
    await day(page, "2026-11-20").click();
    await day(page, "2026-11-24").hover();
    assert.match(await line(page), /^Fri, Nov 20\s–\sTue, Nov 24, 5 days$/);
    // The line's room is held by its copies: lighting other days never moves what is under it.
    const today = await box(page.locator(".basalt-calendar-today"));
    for (const date of ["2026-11-21", "2026-11-03", "2026-12-05"]) {
      await day(page, date).hover();
      assert.deepEqual(await box(page.locator(".basalt-calendar-today")), today, date);
    }
    await page.close();
  });

  test("forced colours: the range is one Highlight band, its ends 600, the ring round a day between CanvasText", async () => {
    const page = await open(RANGE(HELD));
    await page.emulateMedia({ forcedColors: "active" });
    await settle(page);
    const system = await page.evaluate(() => { const i = document.createElement("i"); document.body.append(i); const read = (c) => { i.style.color = c; return getComputedStyle(i).color; }; const out = { h: read("Highlight"), t: read("HighlightText"), c: read("CanvasText") }; i.remove(); return out; });
    assert.equal((await style(day(page, "2026-11-15").locator(".basalt-calendar-band"), "backgroundColor")).backgroundColor, system.h);
    assert.equal((await style(day(page, "2026-11-15"), "color")).color, system.t);
    assert.equal((await before_(day(page, "2026-11-12"), "backgroundColor")).backgroundColor, system.h);
    await day(page, "2026-11-12").focus();
    await page.keyboard.press("ArrowRight");
    assert.equal((await before_(day(page, "2026-11-13"), "outlineColor")).outlineColor, system.c);
    await page.close();
  });

  test("a range in a popup: the first pick keeps it open, its own Escape keeps it open, the next Escape closes it and focus returns to the button", async () => {
    const page = await open(`<B.DatePicker aria-label="Stay" mode="range" ${T} />`);
    const button = page.locator(".basalt-date-picker-button");
    await button.focus();
    await page.keyboard.press("Enter");
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 1, "the first pick keeps it open");
    await page.keyboard.press("Escape");
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 1, "the pending start's Escape is the calendar's");
    assert.equal(await page.locator(".basalt-calendar-popover [data-chosen]").count(), 0);
    await page.keyboard.press("Escape");
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-date-picker-button")), true);
    await page.close();
  });
});

describe("the look port, M5: the month and year selects", () => {
  const SELECTS = (props = "") => `<B.Calendar label="Delivery" monthSelect ${T} defaultValue={{ year: 2026, month: 11, day: 14 }} min={{ year: 2026, month: 3, day: 1 }} ${props} />`;

  test("two selects in the caption's place at the start edge, named, the arrows at the end; the grid is still named by the month", async () => {
    const page = await open(SELECTS());
    const month = page.getByRole("combobox", { name: "Month" });
    const year = page.getByRole("combobox", { name: "Year" });
    assert.equal(await month.inputValue(), "11");
    assert.equal(await year.inputValue(), "2026");
    assert.equal(await month.getAttribute("name"), null, "unnamed: no form gets it");
    const head = await box(page.locator(".basalt-calendar-head"));
    near((await box(month)).x, head.x, "the month select starts on the calendar's start edge");
    const next = await box(page.getByRole("button", { name: "Next month" }));
    near(next.right, head.right, "the arrows stay at the end");
    assert.ok((await box(year)).right <= (await box(page.getByRole("button", { name: "Previous month" }))).x, "the selects never run under the arrows");
    const grid = page.getByRole("grid");
    assert.match(await grid.evaluate((el) => el.getAttribute("aria-labelledby").split(" ").map((id) => document.getElementById(id).textContent).join(" ")), /Delivery November 2026/);
    // A month before min (March 2026) is a disabled option; the year list starts at min's year.
    assert.equal(await month.locator('option[value="2"]').evaluate((el) => el.disabled), true);
    assert.equal(await year.locator("option").first().getAttribute("value"), "2026");
    await page.close();
  });

  test("choosing a month shows it and changes nothing else: focus stays, the value stays, the widths do not move", async () => {
    for (const viewport of [DESKTOP, PHONE]) {
      const page = await open(SELECTS(), viewport);
      const month = page.getByRole("combobox", { name: "Month" });
      const widths = async () => Promise.all([box(month), box(page.getByRole("combobox", { name: "Year" })), box(page.getByRole("button", { name: "Previous month" }))]);
      const was = await widths();
      for (const value of ["5", "9", "12"]) {
        await month.selectOption(value);
        assert.deepEqual(await widths(), was, `month ${value}: the selects and arrows hold still`);
      }
      assert.equal(await page.locator(".basalt-calendar-head .basalt-visually-hidden").first().textContent(), "December 2026");
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Month");
      assert.equal(await day(page, "2026-11-14").count(), 0, "November is no longer shown");
      await page.getByRole("combobox", { name: "Year" }).selectOption("2027");
      assert.equal(await page.locator('[data-date="2027-12-14"]').count(), 1, "the roving day kept its number");
      await page.close();
    }
  });

  test("on touch and under 720 the selects are 44 tall", async () => {
    const page = await open(SELECTS(), PHONE);
    near((await box(page.getByRole("combobox", { name: "Month" }))).height, 44, "month");
    near((await box(page.getByRole("combobox", { name: "Year" }))).height, 44, "year");
    await page.close();
  });
});

describe("the look port, M5: presets", () => {
  test("a preset chooses its day at once, shows its month and keeps focus; one that cannot be chosen says why", async () => {
    const page = await open(`<B.Calendar label="Delivery" ${T} max={{ year: 2026, month: 12, day: 31 }} defaultValue={{ year: 2026, month: 11, day: 3 }} presets={[{ label: "In a week", value: { year: 2026, month: 12, day: 6 } }, { label: "Next year", value: { year: 2027, month: 1, day: 4 } }]} onValueChange={(d, details) => { window.sent = [...(window.sent ?? []), [d.year + "-" + d.month + "-" + d.day, details.reason]]; }} />`);
    const group = page.getByRole("group", { name: "Presets" });
    await group.getByRole("button", { name: "In a week" }).click();
    assert.deepEqual(await sent(page), [["2026-12-6", "preset-press"]]);
    assert.equal(await page.locator(".basalt-calendar-caption").textContent(), "December 2026");
    assert.equal(await day(page, "2026-12-06").getAttribute("data-chosen"), "");
    assert.equal(await page.evaluate(() => document.activeElement?.textContent), "In a week");
    const late = group.getByRole("button", { name: /^Next year, unavailable, Latest day is/ });
    assert.equal(await late.getAttribute("aria-disabled"), "true");
    await late.click({ force: true });
    assert.equal((await sent(page)).length, 1, "an unavailable preset chooses nothing");
    await page.close();
  });

  test("a range preset sends the whole range and drops a pending start", async () => {
    const page = await open(RANGE(`presets={[{ label: "This weekend", value: { start: { year: 2026, month: 12, day: 5 }, end: { year: 2026, month: 12, day: 6 } } }]}`));
    await day(page, "2026-11-10").click();
    await page.getByRole("button", { name: "This weekend" }).click();
    assert.deepEqual(await sent(page), [["2026-12-05/2026-12-06", "preset-press"]]);
    assert.equal(await page.locator("[data-chosen]").count(), 2);
    await page.close();
  });
});

describe("the look port, M5: the button trigger (DatePicker)", () => {
  // A Basalt Form (id "f"): window.values is each onFormSubmit's value for `name`, window.data each submit's FormData entries for it.
  const FORM = (picker) => `<B.Form id="f" onSubmit={(event) => { window.data = [...(window.data ?? []), new FormData(event.currentTarget).getAll("stay")]; event.preventDefault(); }} onFormSubmit={(values) => { window.values = [...(window.values ?? []), values.stay]; }}>${picker}<button id="go">Send</button></B.Form>`;

  test("one entry under its name: the day as YYYY-MM-DD, a range as the ISO interval, the same in onFormSubmit and FormData", async () => {
    for (const [picker, entry] of [
      [`<B.Field label="Stay" name="stay"><B.DatePicker ${T} defaultValue={{ year: 2026, month: 12, day: 3 }} /></B.Field>`, "2026-12-03"],
      [`<B.Field label="Stay" name="stay"><B.DatePicker mode="range" ${T} ${HELD} /></B.Field>`, "2026-11-12/2026-11-18"],
      [`<B.Field label="Stay" name="stay"><B.DatePicker mode="range" ${T} /></B.Field>`, ""],
    ]) {
      const page = await open(FORM(picker));
      await page.locator("#go").click();
      assert.deepEqual(await page.evaluate(() => window.data), [[entry]]);
      assert.deepEqual(await page.evaluate(() => window.values), [entry]);
      await page.close();
    }
  });

  test("required and empty refuses the submit and puts focus on the button", async () => {
    const page = await open(FORM(`<B.Field label="Stay" name="stay" required><B.DatePicker mode="range" ${T} /></B.Field>`));
    await page.locator("#go").click();
    assert.equal(await page.evaluate(() => window.values), undefined);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-date-picker-button")), true);
    await page.close();
  });

  test("drawn as Input, named by its label and the words it shows; tertiary while empty", async () => {
    for (const theme of ["dark", "light"]) {
      const page = await open(`<B.Field label="Check-in"><B.DatePicker ${T} /></B.Field>`, { theme });
      const button = page.getByRole("button", { name: "Check-in Pick a date" });
      assert.equal(await button.getAttribute("aria-haspopup"), "dialog");
      assert.equal(await button.getAttribute("aria-expanded"), "false");
      const look = await style(button, "height", "boxShadow", "backgroundColor");
      assert.equal(look.height, "32px");
      assert.ok(look.boxShadow.includes(await resolve(page, "border-field")), look.boxShadow);
      assert.equal(look.backgroundColor, await resolve(page, "surface-raised", "backgroundColor"));
      assert.equal((await style(button.locator(".basalt-date-picker-text"), "color")).color, await resolve(page, "text-tertiary"));
      await page.close();
    }
    const phone = await open(`<B.Field label="Check-in"><B.DatePicker ${T} /></B.Field>`, PHONE);
    near((await box(phone.locator(".basalt-date-picker-button"))).height, 44, "44 on touch");
    await phone.close();
  });

  test("choosing a day closes the popover and writes the medium form; focus returns to the button", async () => {
    const page = await open(`<B.Field label="Check-in"><B.DatePicker ${T} /></B.Field>`);
    await page.locator(".basalt-date-picker-button").click();
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    await day(page, "2026-12-03").click();
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0);
    assert.equal(await page.locator(".basalt-date-picker-text").textContent(), "Thu, Dec 3, 2026");
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-date-picker-button")), true);
    await page.close();
  });

  test("a range reads with the locale's own range form", async () => {
    const page = await open(`<B.DatePicker aria-label="Stay" mode="range" ${T} ${HELD} />`);
    assert.match(await page.locator(".basalt-date-picker-text").textContent(), /^Nov 12\s–\s18, 2026$/);
    assert.match(await page.locator(".basalt-date-picker-button").getAttribute("aria-label"), /^Stay, Nov 12\s–\s18, 2026$/);
    await page.close();
  });
});
