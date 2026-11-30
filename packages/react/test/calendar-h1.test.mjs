// Blocks H1, the calendar (section 7's tests: the grid's keys, focus, stillness, targets, states, names, axe, the bundle). Driven in Chromium against the
// built package with the real stylesheet. Written by the builder; not run under the pause (DECISIONS 330 and 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import * as esbuild from "esbuild";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1280, height: 900 } };
// A phone as an app has it: mobile emulation and the device-width viewport tag, so the page lays out at the phone's own width (asserted in open()).
const PHONE = (width = 390, height = 844) => ({ viewport: { width, height }, hasTouch: true, isMobile: true, viewportMeta: true });
const render = (jsx) => `createRoot(document.getElementById("root")).render(<>${jsx}</>);`;
const open = async (jsx, options = {}) => {
  const { page, errors } = await fixturePage(browser, render(jsx), { ...DESKTOP, ...options });
  await settle(page);
  page.errors = errors;
  // The layout width is the window's: a phone under 720 is laid out as one (the media queries the calendar reads say so).
  if (options.viewport) assert.equal(await page.evaluate(() => document.documentElement.clientWidth), options.viewport.width, "the page lays out at the window's width");
  if (options.isMobile && options.viewport.width < 720) assert.ok(await page.evaluate(() => window.matchMedia("(width < 720px)").matches));
  return page;
};
const axeSource = fs.readFileSync(path.join(pkg, "..", "..", "node_modules", "axe-core", "axe.min.js"), "utf8");
const axe = async (page) => {
  // The page painted as an app paints it (blocks-h3 does the same): without it axe reads a dark theme's text against the browser's white.
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); }" });
  await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => {
    const result = await globalThis.axe.run({ exclude: [["[data-base-ui-focus-guard]"]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
    return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  });
};
const focusedDate = (page) => page.evaluate(() => document.activeElement?.getAttribute("data-date") ?? document.activeElement?.className);
const caption = (page, scope = "") => page.locator(`${scope} .basalt-calendar-caption`).first().textContent();
const cal = (props = "") => `<B.Calendar label="Berths" today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 10 }} ${props} />`;
const SP_SPACING = "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }";
const focusDay = (page, iso) => page.locator(`[data-date="${iso}"]`).first().focus();

describe("the grid's keys (2.1)", () => {
  test("every key, left to right: a day, a week, the row's ends, a month, a year", async () => {
    const page = await open(cal());
    await focusDay(page, "2026-12-10");
    const steps = [["ArrowRight", "2026-12-11"], ["ArrowLeft", "2026-12-10"], ["ArrowDown", "2026-12-17"], ["ArrowUp", "2026-12-10"], ["Home", "2026-12-06"], ["End", "2026-12-12"], ["PageDown", "2027-01-12"], ["PageUp", "2026-12-12"], ["Shift+PageDown", "2027-12-12"], ["Shift+PageUp", "2026-12-12"]];
    for (const [key, iso] of steps) {
      await page.keyboard.press(key);
      assert.equal(await focusedDate(page), iso, `${key}`);
    }
    await page.close();
  });

  test("right to left mirrors Left and Right, from the computed direction", async () => {
    const page = await open(`<div dir="rtl">${cal('locale="he-IL"')}</div>`);
    await focusDay(page, "2026-12-10");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await focusedDate(page), "2026-12-11");
    await page.keyboard.press("ArrowRight");
    assert.equal(await focusedDate(page), "2026-12-10");
    await page.close();
  });

  test("across a month, a year and a leap February (January 31 to February 28 or 29; February 29 to February 28)", async () => {
    const page = await open(`<B.Calendar label="Days" defaultValue={{ year: 2028, month: 1, day: 31 }} today={{ year: 2028, month: 1, day: 2 }} />`);
    await focusDay(page, "2028-01-31");
    await page.keyboard.press("PageDown");
    assert.equal(await focusedDate(page), "2028-02-29");
    await page.keyboard.press("Shift+PageDown");
    assert.equal(await focusedDate(page), "2029-02-28");
    await page.keyboard.press("ArrowRight");
    assert.equal(await focusedDate(page), "2029-03-01");
    assert.equal(await caption(page), "March 2029");
    await page.keyboard.press("Shift+PageUp");
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await focusedDate(page), "2028-02-28");
    await page.close();
  });

  test("Home and End by weekStart 0, 1 and 6", async () => {
    for (const [start, home, end] of [[0, "2026-12-06", "2026-12-12"], [1, "2026-12-07", "2026-12-13"], [6, "2026-12-05", "2026-12-11"]]) {
      const page = await open(cal(`weekStart={${start}}`));
      await focusDay(page, "2026-12-10");
      await page.keyboard.press("Home");
      assert.equal(await focusedDate(page), home, `weekStart ${start} Home`);
      await page.keyboard.press("End");
      assert.equal(await focusedDate(page), end, `weekStart ${start} End`);
      await page.close();
    }
  });

  test("the three landing rules at min and max, with every day in view reached; a move is never clamped", async () => {
    const page = await open(cal("min={{ year: 2026, month: 12, day: 2 }} max={{ year: 2026, month: 12, day: 30 }}"));
    // Rule 2: a neighbouring cell at the range's end (January 2, whose month cannot be shown) takes focus and the month stays.
    await focusDay(page, "2026-12-30");
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowRight");
    assert.equal(await focusedDate(page), "2027-01-01");
    assert.equal(await caption(page), "December 2026");
    // Rule 3: out of view and out of a month that can be shown: nothing.
    await page.keyboard.press("PageDown");
    assert.equal(await focusedDate(page), "2027-01-01");
    // Every cell in view is reachable, a day outside the range unavailable with the range's words.
    const names = await page.locator(".basalt-calendar-day").evaluateAll((days) => days.map((d) => d.getAttribute("aria-label")));
    assert.ok(names.some((name) => /Tuesday, December 1, 2026, unavailable, Earliest day is Dec 2, 2026/.test(name)));
    assert.ok(names.some((name) => /Thursday, December 31, 2026, unavailable, Latest day is Dec 30, 2026/.test(name)));
    await focusDay(page, "2026-12-02");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await focusedDate(page), "2026-12-01", "a move is not clamped to min");
    await page.close();
  });

  test("Enter on an unavailable day chooses nothing: focus stays and the reason is in the day line", async () => {
    const page = await open(cal(`day={(d) => (d.day === 13 ? { unavailable: "Closed Sundays and Mondays" } : undefined)}`));
    await focusDay(page, "2026-12-13");
    await page.keyboard.press("Enter");
    assert.equal(await focusedDate(page), "2026-12-13");
    assert.equal(await page.locator('[aria-selected="true"] [data-date]').getAttribute("data-date"), "2026-12-10");
    assert.match(await page.locator(".basalt-calendar-line-shown").textContent(), /Sun, Dec 13.*Closed Sundays and Mondays/);
    await page.close();
  });

  test("one tab stop in the grid; the calendar's stops are previous, next, the grid, Today", async () => {
    const page = await open(`<button id="before">Before</button>${cal()}`);
    assert.equal(await page.locator('.basalt-calendar-day[tabindex="0"]').count(), 1);
    await page.locator("#before").focus();
    const stops = [];
    for (let at = 0; at < 4; at++) {
      await page.keyboard.press("Tab");
      stops.push(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent));
    }
    assert.deepEqual(stops.map((s) => s.replace(/, .*/, "")), ["Previous month", "Next month", "Thursday", "Today"]);
    await page.close();
  });

  test("January 1000 and December 9999: six rows, the cells that are not civil dates empty and never passed to day, keys and the head's buttons stopping", async () => {
    for (const [month, first, last, edgeKey, button] of [[{ year: 1000, month: 1 }, "1000-01-01", null, "ArrowLeft", "Previous month"], [{ year: 9999, month: 12 }, null, "9999-12-31", "ArrowRight", "Next month"]]) {
      const page = await open(`<B.Calendar label="Ends" defaultMonth={${JSON.stringify(month)}} today={{ year: 2026, month: 12, day: 3 }} day={(d) => { window.seen = [...(window.seen ?? []), d.year]; return undefined; }} />`);
      assert.equal(await page.locator(".basalt-calendar-grid tbody tr").count(), 6);
      const empty = await page.locator(".basalt-calendar-grid tbody td:not(:has(button))").count();
      assert.ok(empty > 0, "the cells outside the civil years are empty");
      const years = await page.evaluate(() => window.seen);
      assert.ok(years.every((y) => y >= 1000 && y <= 9999), "day is never called outside the civil years");
      await focusDay(page, first ?? last);
      await page.keyboard.press(edgeKey);
      assert.equal(await focusedDate(page), first ?? last, "the key stops at the first or last date");
      assert.equal(await page.getByRole("button", { name: button }).getAttribute("aria-disabled"), "true");
      await page.close();
    }
  });
});

describe("the month and its bounds (section 2.1)", () => {
  test("a controlled month outside the bounds shows the held month and asks for it once, however many times the owner renders", async () => {
    const page = await fixturePage(browser, `
      function App() {
        const [asked, setAsked] = React.useState([]);
        window.asked = asked;
        return <B.Calendar label="Held" today={{ year: 2026, month: 12, day: 3 }} month={{ year: 2026, month: 11 }} min={{ year: 2026, month: 12, day: 1 }} onMonthChange={(m) => setAsked((was) => [...was, m])} />;
      }
      createRoot(document.getElementById("root")).render(<App />);`, DESKTOP);
    await settle(page.page);
    await page.page.waitForTimeout(100);
    assert.equal(await caption(page.page), "December 2026");
    assert.equal(await page.page.evaluate(() => window.asked.length), 1);
    await page.page.close();
  });

  test("bounds changed while shown: a correction is kept (uncontrolled) and told (controlled) every time it happens, the same one again included", async () => {
    for (const controlled of [false, true]) {
      const { page } = await fixturePage(browser, `
        const NOV = { year: 2026, month: 11 };
        function App() {
          const [min, setMin] = React.useState(null);
          const [month, setMonth] = React.useState(NOV);
          window.told = window.told ?? [];
          window.bound = (on) => setMin(on ? { year: 2026, month: 12, day: 1 } : null);
          window.back = () => setMonth(NOV);
          return <B.Calendar label="Held" today={{ year: 2026, month: 12, day: 3 }} ${controlled ? "month={month}" : "defaultMonth={NOV}"} min={min ?? undefined} onMonthChange={(m) => { window.told.push(m); ${controlled ? "setMonth(m);" : ""} }} />;
        }
        createRoot(document.getElementById("root")).render(<App />);`, DESKTOP);
      await settle(page);
      const step = async (run) => { await page.evaluate(run); await page.waitForTimeout(30); };
      assert.equal(await caption(page), "November 2026");
      await step(() => window.bound(true));
      assert.equal(await caption(page), "December 2026");
      await step(() => window.bound(false));
      assert.equal(await caption(page), "December 2026", "the correction was kept");
      if (controlled) await step(() => window.back());
      else await page.getByRole("button", { name: "Previous month" }).click();
      assert.equal(await caption(page), "November 2026");
      await step(() => window.bound(true));
      assert.equal(await caption(page), "December 2026");
      await step(() => window.bound(false));
      assert.equal(await caption(page), "December 2026", "the same correction, made a second time, was kept too");
      const told = await page.evaluate(() => window.told.filter((m) => m.month === 12).length);
      assert.equal(told, 2, "each correction was told once");
      await page.close();
    }
  });

  test("an uncontrolled calendar keeps its clamp when min moves past the month shown", async () => {
    const page = await open(`<B.Calendar label="Held" today={{ year: 2026, month: 12, day: 3 }} defaultMonth={{ year: 2026, month: 12 }} min={{ year: 2027, month: 2, day: 1 }} />`);
    assert.equal(await caption(page), "February 2027");
    assert.equal(await page.getByRole("button", { name: "Previous month" }).getAttribute("aria-disabled"), "true");
    assert.equal(await page.getByRole("button", { name: "Next month" }).getAttribute("aria-disabled"), null);
    await page.close();
  });
});

describe("focus (section 7)", () => {
  test("a month turned by keys keeps focus in the grid; the head's buttons keep focus at the bounds", async () => {
    const page = await open(cal("min={{ year: 2026, month: 11, day: 1 }} max={{ year: 2027, month: 1, day: 31 }}"));
    await focusDay(page, "2026-12-10");
    await page.keyboard.press("PageDown");
    assert.equal(await focusedDate(page), "2027-01-10");
    const next = page.getByRole("button", { name: "Next month" });
    await next.focus();
    await next.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Next month", "the button at the bound keeps focus");
    assert.equal(await next.getAttribute("aria-disabled"), "true");
    await page.close();
  });

  test("choosing, Esc, Close and the scrim return focus to the box, the button or the folded button, whichever opened; never to body", async () => {
    const body = `<B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`;
    // From 720: the popover.
    let page = await open(body);
    const box = page.locator(".basalt-date-field-input");
    await box.focus();
    await page.keyboard.press("Alt+ArrowDown");
    await page.locator(".basalt-calendar-popover").waitFor();
    assert.equal(await focusedDate(page), "2026-12-10", "focus goes to the roving day");
    await page.keyboard.press("Escape");
    // Focus comes back as the popover closes: read once it has gone, as for choosing below.
    await page.locator(".basalt-calendar-popover").waitFor({ state: "detached" });
    assert.ok(await box.evaluate((el) => el === document.activeElement), "Esc returns focus to the box that Alt+Down opened from");
    await page.locator(".basalt-date-field-open").click();
    await page.locator('.basalt-calendar-popover [data-date="2026-12-11"]').click();
    // Focus comes back as the popover closes, as it does from the sheet below.
    await settle(page);
    assert.ok(await page.locator(".basalt-date-field-open").evaluate((el) => el === document.activeElement), "choosing returns focus to the button");
    assert.equal(await box.inputValue(), "12/11/2026");
    await page.close();
    // Under 720: the sheet, its Close and its scrim.
    for (const how of ["close", "scrim", "choose"]) {
      page = await open(body, PHONE());
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-sheet").waitFor();
      if (how === "close") await page.getByRole("button", { name: "Close" }).click();
      if (how === "scrim") await page.mouse.click(10, 10);
      if (how === "choose") await page.locator('.basalt-calendar-sheet [data-date="2026-12-11"]').click();
      await settle(page);
      assert.ok(await page.locator(".basalt-date-field-open").evaluate((el) => el === document.activeElement), `${how} returns focus to the button`);
      assert.notEqual(await page.evaluate(() => document.activeElement?.tagName), "BODY");
      await page.close();
    }
  });

  test("the folded calendar's button opens the month and gets focus back", async () => {
    const page = await open(`<div style={{ width: 280 }}>${cal()}</div>`, PHONE(320, 700));
    const fold = page.locator(".basalt-calendar-fold .basalt-button");
    assert.equal(await fold.getAttribute("aria-label"), "Berths, December 2026, Show the month");
    await fold.click();
    await page.locator(".basalt-calendar-sheet").waitFor();
    await page.getByRole("button", { name: "Close" }).click();
    await settle(page);
    assert.ok(await fold.evaluate((el) => el === document.activeElement));
    await page.close();
  });
});

describe("stillness (section 7; the assertion matches the recorded limit)", () => {
  const facts = `day={(d) => (d.day % 3 === 0 ? { mark: true, fact: "1 arrival" } : d.day % 7 === 0 ? { unavailable: "Closed" } : undefined)}`;
  const boxes = (page) => page.evaluate(() => [".basalt-calendar-head", ".basalt-calendar-line", ".basalt-calendar-today"].map((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.top, r.height, r.left, r.width]; }));

  for (const spacing of [false, true]) {
    test(`the head and the foot move 0px while the pointer and keys cross every day of a month${spacing ? ", at WCAG 1.4.12 spacing" : ""}`, async () => {
      const page = await open(`${spacing ? `<style>{"* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }"}</style>` : ""}${cal(`marks ${facts}`)}`);
      const start = await boxes(page);
      for (const day of await page.locator(".basalt-calendar-day").all()) {
        await day.hover();
        assert.deepEqual(await boxes(page), start);
      }
      await focusDay(page, "2026-12-01");
      for (let at = 0; at < 30; at++) {
        await page.keyboard.press("ArrowRight");
        assert.deepEqual(await boxes(page), start);
      }
      await page.close();
    });
  }

  test("WCAG 1.4.12 paragraph spacing opens nothing in the head: the caption is no paragraph, and the head and the weekday row keep their places", async () => {
    const read = (page) => page.evaluate(() => {
      const head = document.querySelector(".basalt-calendar-head").getBoundingClientRect();
      const weekday = document.querySelector(".basalt-calendar-weekday").getBoundingClientRect();
      const caption = document.querySelector(".basalt-calendar-caption");
      const button = document.querySelector(".basalt-calendar-turn .basalt-button").getBoundingClientRect();
      const box = caption.getBoundingClientRect();
      return { tag: caption.tagName, gap: weekday.top - head.bottom, centred: Math.abs((box.top + box.bottom) / 2 - (button.top + button.bottom) / 2) };
    });
    let page = await open(cal());
    const plain = await read(page);
    await page.close();
    page = await open(`<style>{"${SP_SPACING}"}</style>${cal()}`);
    const spaced = await read(page);
    assert.notEqual(spaced.tag, "P");
    assert.equal(spaced.gap, plain.gap, "no paragraph margin opens between the head and the weekday row");
    assert.ok(spaced.centred < 1, "the caption stays on the buttons' centre line");
    await page.close();
  });

  test("0px across twelve months for one-line facts; a month whose reason wraps changes the foot's height only at that month's change", async () => {
    let page = await open(cal(`marks ${facts}`));
    const start = await boxes(page);
    for (let at = 0; at < 12; at++) {
      await page.getByRole("button", { name: "Next month" }).click();
      assert.deepEqual(await boxes(page), start, `month ${at + 1}`);
    }
    await page.close();
    page = await open(`<div style={{ width: 252 }}>${cal(`defaultValue={{ year: 2026, month: 12, day: 2 }} day={(d) => (d.month === 1 && d.day === 20 ? { unavailable: "Closed for the long winter survey of every berth on the north wall and the south quay" } : undefined)}`)}</div>`);
    const december = await boxes(page);
    await page.getByRole("button", { name: "Next month" }).click();
    const january = await boxes(page);
    assert.notEqual(january[1][1], december[1][1], "the line's room grows at the change to the month whose reason wraps");
    for (const day of await page.locator(".basalt-calendar-day").all()) {
      await day.hover();
      assert.deepEqual(await boxes(page), january, "and never inside the month");
    }
    await page.close();
  });

  test("a chosen day in another month with a long reason: its line is reserved, so hovering a short day inside the month shown moves nothing", async () => {
    const page = await open(`<div style={{ width: 252 }}><B.Calendar label="Berths" today={{ year: 2026, month: 12, day: 3 }} value={{ year: 2027, month: 3, day: 10 }} month={{ year: 2026, month: 12 }} day={(d) => (d.year === 2027 && d.month === 3 && d.day === 10 ? { unavailable: "Closed for the long spring survey of every berth on the north wall and the south quay" } : d.day === 8 ? { fact: "1 arrival" } : undefined)} /></div>`);
    const start = await boxes(page);
    for (const day of await page.locator(".basalt-calendar-day").all()) {
      await day.hover();
      assert.deepEqual(await boxes(page), start);
    }
    await page.close();
  });

  test("block 16's agenda heading moves 0px as the month's days are chosen", async () => {
    const page = await open(`<div style={{ width: 360 }}><B.Card><B.CardContent>${cal("marks fill")}<h3 id="agenda">Thursday, December 10, 2026</h3></B.CardContent></B.Card></div>`);
    const top = await page.locator("#agenda").evaluate((el) => el.getBoundingClientRect().top);
    for (const day of await page.locator(".basalt-calendar-day:not([data-unavailable])").all()) {
      await day.click();
      assert.equal(await page.locator("#agenda").evaluate((el) => el.getBoundingClientRect().top), top);
    }
    await page.close();
  });
});

describe("the delivered blocks (section 5)", () => {
  const blocks = (name) => `import { BerthCalendar } from "../../blocks/berth-calendar/berth-calendar"; import { BookARepair } from "../../blocks/book-a-repair/book-a-repair"; import { ReserveSeed } from "../../blocks/reserve-seed/reserve-seed"; createRoot(document.getElementById("root")).render(<${name} />);`;
  const openBlock = async (name, options = {}) => {
    const { page, errors } = await fixturePage(browser, blocks(name), { ...DESKTOP, ...options });
    await settle(page);
    page.errors = errors;
    return page;
  };

  for (const spacing of [false, true]) {
    test(`block 16 (the real block): its agenda follows the chosen day and its heading moves 0px across the month${spacing ? ", at WCAG 1.4.12 spacing" : ""}`, async () => {
      // The shipped block with its own stylesheet, in a stacked card (a phone's width), the agenda under the month.
      const page = await openBlock("BerthCalendar", PHONE(390));
      await page.addStyleTag({ content: fs.readFileSync(path.join(pkg, "..", "..", "blocks", "berth-calendar", "berth-calendar.css"), "utf8") });
      if (spacing) await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }" });
      await settle(page);
      const heading = page.locator(".berth-calendar-heading");
      const line = page.locator(".basalt-calendar-line-shown");
      assert.equal(await heading.textContent(), "Thursday, December 3, 2026");
      const top = await heading.evaluate((el) => el.getBoundingClientRect().top);
      // Hover lights each day in turn (nothing is focused), and the day line follows while the agenda holds still.
      const seen = new Set();
      for (const day of await page.locator(".basalt-calendar-day").all()) {
        await day.hover();
        seen.add(await line.textContent());
        assert.equal(await heading.evaluate((el) => el.getBoundingClientRect().top), top);
      }
      assert.ok(seen.size > 1, "hover changes the line");
      // Then the keys: the day line follows the keyboard's day, and the agenda holds still.
      await page.mouse.move(0, 0);
      await page.locator('[data-date="2026-12-03"]').focus();
      for (let at = 0; at < 20; at++) {
        await page.keyboard.press("ArrowRight");
        assert.equal(await heading.evaluate((el) => el.getBoundingClientRect().top), top);
      }
      assert.match(await line.textContent(), /Dec 23/);
      await page.locator('[data-date="2026-12-10"]').click();
      assert.equal(await heading.textContent(), "Thursday, December 10, 2026");
      assert.match(await page.locator(".berth-calendar-agenda").textContent(), /Lantern Rock arrives at berth 3/);
      await page.locator('[data-date="2026-12-11"]').click();
      assert.equal(await page.locator(".berth-calendar-empty").textContent(), "Nothing is scheduled for this day.");
      await page.close();
    });
  }

  for (const theme of ["dark", "light"]) {
    test(`${theme}: axe finds nothing on the three blocks`, async () => {
      for (const name of ["BerthCalendar", "BookARepair", "ReserveSeed"]) {
        const page = await openBlock(name, { theme });
        assert.deepEqual(await axe(page), [], name);
        await page.close();
      }
    });
  }
});

describe("targets (2.5)", () => {
  const dayBoxes = (page, scope = "") => page.locator(`${scope} .basalt-calendar-day`).evaluateAll((days) => days.map((d) => { const r = d.getBoundingClientRect(); return [r.width, r.height, r.left, r.right]; }));

  for (const width of [390, 375, 360, 320]) {
    test(`every day is at least 44 by 44 on touch at ${width} (inline, in a card on a 16 gutter)`, async () => {
      const page = await open(`<div style={{ padding: 16 }}><B.Card><B.CardContent>${cal("fill")}</B.CardContent></B.Card></div>`, PHONE(width));
      const form = await page.locator(".basalt-calendar").getAttribute("data-form");
      if (form === "fold") assert.ok(width <= 320, `${width}: folds only at 320`);
      else for (const [w, h] of await dayBoxes(page)) assert.ok(w >= 44 && h >= 44, `${width}: a day is ${w} by ${h}`);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), 0, `${width}: nothing scrolls sideways`);
      await page.close();
    });
  }

  test("the container at 308 fits; at 307 and at 307.75 it takes the inset back (in a card) or folds (bare): no fraction of a pixel is granted", async () => {
    for (const [wrap, width, expected] of [["bare", 308, "grid"], ["bare", 307, "fold"], ["bare", 307.75, "fold"], ["card", 307, "inset"]]) {
      // A card's content is its width less its two insets (the card's own, 20) and its two 1px rims: the card is sized so the content measures `width`.
      const inner = wrap === "card" ? `<B.Card id="card" style={{ width: ${width} + 2 * 20 + 2 }}><B.CardContent>${cal()}</B.CardContent></B.Card>` : `<div style={{ width: ${width} }}>${cal()}</div>`;
      const page = await open(inner, PHONE(600));
      if (wrap === "card") {
        const content = await page.locator(".basalt-card-content").evaluate((el) => { const s = getComputedStyle(el); return el.getBoundingClientRect().width - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); });
        assert.equal(content, width, "the card's content box measures the width under test");
      }
      assert.equal(await page.locator(".basalt-calendar").getAttribute("data-form"), expected, `${wrap} at ${width}`);
      if (wrap === "card") {
        // Taking the inset back runs the grid edge to edge inside the card's rims: both of the grid's edges are on the card's inner edges.
        const [grid, card] = await page.evaluate(() => [document.querySelector(".basalt-calendar-grid").getBoundingClientRect(), document.querySelector("#card").getBoundingClientRect()].map((r) => [r.left, r.right]));
        assert.deepEqual(grid, [card[0] + 1, card[1] - 1]);
      }
      await page.close();
    }
  });

  test("the open sheet at 320: each day's rectangle is a 44 target, the ring whole at both edges", async () => {
    const page = await open(`<B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 6 }} /></B.Field>`, PHONE(320, 700));
    await page.locator(".basalt-date-field-open").click();
    await page.locator(".basalt-calendar-sheet").waitFor();
    await settle(page);
    const rows = await dayBoxes(page, ".basalt-calendar-sheet");
    assert.equal(rows.length, 42, "the sheet's grid draws six weeks of day buttons");
    for (const [w, h, left, right] of rows) {
      assert.ok(w >= 44 && h >= 44, `a day is ${w} by ${h}`);
      assert.ok(left >= 0 && right <= 320, "the cell (plate and ring) is whole inside the window");
    }
    await page.close();
  });

  for (const [label, width, inset, expected] of [["308 of content", 348, 0, "grid"], ["307 of content", 347, 0, "inset"], ["a safe width of 307 (a 320 window with 13 of side inset)", 320, 13, "list"], ["a 300 window", 300, 0, "list"]]) {
    test(`the sheet's body at ${label}: ${expected}`, async () => {
      const page = await open(`${inset ? `<style>{":root { --_inset-left: ${inset / 2}px !important; --_inset-right: ${inset - inset / 2}px !important; }"}</style>` : ""}<B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 17 }} /></B.Field>`, PHONE(width, 700));
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-sheet").waitFor();
      await settle(page);
      assert.equal(await page.locator(".basalt-calendar-sheet .basalt-calendar").getAttribute("data-form"), expected);
      // First focus, read before anything else is focused: the chosen day (mid-month), in view.
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-date")), "2026-12-17");
      assert.ok(await page.evaluate(() => { const row = document.activeElement.getBoundingClientRect(); const body = document.querySelector(".basalt-sheet-body").getBoundingClientRect(); return row.top >= body.top && row.bottom <= body.bottom; }), "the first focus is in view");
      const targets = await page.locator(".basalt-calendar-sheet :is(.basalt-calendar-day, .basalt-calendar-row, .basalt-button)").evaluateAll((els) => els.map((e) => { const r = e.getBoundingClientRect(); return [r.width, r.height]; }));
      assert.ok(targets.length >= (expected === "list" ? 28 : 42) + 3, `${targets.length} targets`);
      for (const [w, h] of targets) assert.ok(w >= 44 && h >= 44, `a target is ${w} by ${h}`);
      // Each edge's ring is whole: focus the first and the last target of the grid or list and read the ring's box against the window.
      for (const which of ["first", "last"]) {
        const target = page.locator(".basalt-calendar-sheet :is(.basalt-calendar-day, .basalt-calendar-row)")[which]();
        await target.focus();
        const box = await target.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width, `${which}: the focused target is whole inside the window`);
      }
      if (expected === "list") {
        // Up and Down move a day, Home and End to the month's ends; Left and Right do nothing.
        await page.locator('.basalt-calendar-row[tabindex="0"]').focus();
        const start = await page.evaluate(() => document.activeElement.getAttribute("data-date"));
        await page.keyboard.press("ArrowRight");
        assert.equal(await page.evaluate(() => document.activeElement.getAttribute("data-date")), start);
        await page.keyboard.press("End");
        assert.match(await page.evaluate(() => document.activeElement.getAttribute("data-date")), /-12-31$/);
        await page.keyboard.press("Home");
        assert.match(await page.evaluate(() => document.activeElement.getAttribute("data-date")), /-12-01$/);
        await page.keyboard.press("ArrowDown");
        assert.match(await page.evaluate(() => document.activeElement.getAttribute("data-date")), /-12-02$/);
        assert.ok(await page.evaluate(() => { const row = document.activeElement.getBoundingClientRect(); const body = document.querySelector(".basalt-sheet-body").getBoundingClientRect(); return row.top >= body.top && row.bottom <= body.bottom; }), "the focused row is in view");
      }
      await page.close();
    });
  }

  for (const width of [600, 700]) {
    test(`the sheet at ${width}: the caption's start edge is on the title's`, async () => {
      const page = await open(`<B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} /></B.Field>`, PHONE(width, 900));
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-sheet").waitFor();
      await settle(page);
      const [title, captionLeft] = await page.evaluate(() => [document.querySelector(".basalt-calendar-sheet .basalt-dialog-title").getBoundingClientRect().left, document.querySelector(".basalt-calendar-sheet .basalt-calendar-caption").getBoundingClientRect().left]);
      assert.equal(captionLeft, title);
      await page.close();
    });
  }

  test("the fine popover is as wide as its field (the owner, 29 Nov): at least 278 with a 252 grid, at most 418 with columns of 56; the head and the grid take its inner width; a long reason never widens it; the coarse popover is 320 across", async () => {
    const field = (width) => `<div style={{ width: ${width} }}><B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} day={(d) => (d.day === 4 ? { unavailable: "Closed for the long winter survey of every berth on the north wall and the south quay" } : undefined)} /></B.Field></div>`;
    for (const [width, popover, grid] of [[200, 278, 252], [320, 320, 294], [360, 360, 334], [600, 418, 392]]) {
      const page = await open(field(width));
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-popover").waitFor();
      await settle(page);
      const [pop, grd, head, box] = await page.evaluate(() => [".basalt-calendar-popover", ".basalt-calendar-popover .basalt-calendar-grid", ".basalt-calendar-popover .basalt-calendar-head", ".basalt-date-field"].map((s) => document.querySelector(s).getBoundingClientRect().width));
      assert.equal(pop, popover, `a ${width} field: the popover`);
      assert.equal(grd, grid, `a ${width} field: the grid`);
      assert.equal(head, grid, `a ${width} field: the head takes the grid's width`);
      if (width >= 278 && width <= 418) assert.equal(pop, box, "the popover matches the field");
      // Seven columns, equal, never narrower than a fine target.
      const columns = await page.locator(".basalt-calendar-popover .basalt-calendar-weekday").evaluateAll((heads) => heads.map((h) => h.getBoundingClientRect().width));
      assert.ok(columns.every((c) => Math.abs(c - grid / 7) < 0.5 && c >= 36 && c <= 56), columns.join(", "));
      await page.close();
    }
    const page = await open(field(320), { viewport: { width: 1024, height: 900 }, hasTouch: true });
    await page.locator(".basalt-date-field-open").click();
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").evaluate((el) => el.getBoundingClientRect().width), 320);
    assert.equal(await page.locator(".basalt-calendar-popover .basalt-calendar-grid").evaluate((el) => el.getBoundingClientRect().width), 318);
    await page.close();
  });

  test("the Today key is the word alone (the owner, 29 Nov): no legend bar beside it; today's own day keeps its bar under its numeral", async () => {
    const page = await open(cal());
    assert.equal(await page.locator(".basalt-calendar-today .basalt-text-button").count(), 1);
    assert.equal(await page.locator(".basalt-calendar-today").evaluate((el) => el.textContent.trim()), "Today");
    assert.equal(await page.locator(".basalt-calendar-today > * > :not(.basalt-text-button)").count(), 0, "nothing but the word");
    const bar = await page.locator('[data-date="2026-12-03"] .basalt-calendar-bar-seat').evaluate((el) => getComputedStyle(el, "::after").borderTopWidth);
    assert.equal(bar, "2px");
    await page.close();
  });
});

describe("states and names (sections 3 and 4)", () => {
  test("all days unavailable; chosen, today and marked in every combination, on an unavailable day too; today's bar the same width chosen and not", async () => {
    const page = await open(`<B.Calendar label="All" marks today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 3 }} day={(d) => ({ mark: d.day % 2 === 1, unavailable: d.day === 3 || d.day > 20 ? "Closed" : undefined })} /><B.Calendar label="None" today={{ year: 2026, month: 12, day: 3 }} day={() => ({ unavailable: "Closed" })} />`);
    const today = page.locator('[aria-label="All"] [data-date="2026-12-03"]');
    assert.ok(await today.evaluate((el) => el.hasAttribute("data-chosen") && el.hasAttribute("data-today") && el.hasAttribute("data-unavailable")));
    assert.equal(await today.locator(".basalt-calendar-dot[data-on]").count(), 1);
    const barChosen = await today.evaluate((el) => getComputedStyle(el.querySelector(".basalt-calendar-bar-seat"), "::after").width);
    await page.locator('[aria-label="All"] [data-date="2026-12-05"]').click();
    const barRest = await today.evaluate((el) => getComputedStyle(el.querySelector(".basalt-calendar-bar-seat"), "::after").width);
    assert.equal(barChosen, barRest, "choosing today does not widen its bar");
    const none = await page.locator('[aria-label="None"] .basalt-calendar-day:not([data-outside])').evaluateAll((days) => days.every((d) => d.getAttribute("aria-disabled") === "true"));
    assert.ok(none, "all days unavailable are all aria-disabled and reachable");
    await page.close();
  });

  test("a day's name: Today, the long date, selected, unavailable and its reason, its fact; aria-selected on the cell, aria-current and aria-disabled on the button", async () => {
    const page = await open(cal(`day={(d) => (d.day === 10 ? { fact: "3 arrivals, 1 invoice due" } : d.day === 3 ? { unavailable: "Closed for the survey" } : undefined)}`));
    const chosen = page.locator('[data-date="2026-12-10"]');
    assert.equal(await chosen.getAttribute("aria-label"), "Thursday, December 10, 2026, selected, 3 arrivals, 1 invoice due");
    assert.equal(await chosen.evaluate((el) => el.closest("td").getAttribute("aria-selected")), "true");
    const today = page.locator('[data-date="2026-12-03"]');
    assert.equal(await today.getAttribute("aria-label"), "Today, Thursday, December 3, 2026, unavailable, Closed for the survey");
    assert.equal(await today.getAttribute("aria-current"), "date");
    assert.equal(await today.getAttribute("aria-disabled"), "true");
    assert.equal(await page.locator(".basalt-calendar-grid").getAttribute("role"), "grid");
    assert.equal(await page.locator(".basalt-calendar").getAttribute("role"), "group");
    await page.close();
  });

  test("the Today key: plain Today when it can go; Today, unavailable, and the earliest or latest day's words when it cannot, by focus, the pointer and a press", async () => {
    let page = await open(cal());
    assert.equal(await page.locator(".basalt-calendar-today .basalt-text-button").getAttribute("aria-label"), null);
    assert.equal((await page.locator(".basalt-calendar-today .basalt-text-button").textContent()).trim(), "Today");
    await page.close();
    for (const [props, words] of [
      ["today={{ year: 2026, month: 10, day: 20 }} min={{ year: 2026, month: 12, day: 1 }}", "Today, unavailable, Earliest day is Dec 1, 2026"],
      ["today={{ year: 2026, month: 12, day: 20 }} max={{ year: 2026, month: 9, day: 30 }}", "Today, unavailable, Latest day is Sep 30, 2026"],
    ]) {
      page = await open(`<B.Calendar label="Range" defaultValue={{ year: 2026, month: ${props.includes("max") ? 9 : 12}, day: 15 }} ${props} />`);
      const key = page.locator(".basalt-calendar-today .basalt-text-button");
      assert.equal(await key.getAttribute("aria-label"), words);
      assert.equal(await key.getAttribute("aria-disabled"), "true");
      const reason = words.replace("Today, unavailable, ", "");
      await key.focus();
      assert.match(await page.locator(".basalt-calendar-line-shown").textContent(), new RegExp(reason));
      await key.blur();
      await key.hover();
      assert.match(await page.locator(".basalt-calendar-line-shown").textContent(), new RegExp(reason));
      await page.mouse.move(0, 0);
      assert.doesNotMatch(await page.locator(".basalt-calendar-line-shown").textContent(), new RegExp(reason), "before the press the line reads the chosen day");
      await page.close();
      // A tap with a finger (no hover, and Safari's tap gives no focus): the reason stays in the line with neither, until another day is lit.
      page = await open(`<B.Calendar label="Range" defaultValue={{ year: 2026, month: ${props.includes("max") ? 9 : 12}, day: 15 }} ${props} />`, { ...DESKTOP, hasTouch: true });
      const tapped = page.locator(".basalt-calendar-today .basalt-text-button");
      const box = await tapped.boundingBox();
      await page.touchscreen.tap(box.x + box.width / 2, box.y + box.height / 2);
      await page.evaluate(() => document.activeElement?.blur?.());
      await page.mouse.move(0, 0);
      assert.match(await page.locator(".basalt-calendar-line-shown").textContent(), new RegExp(reason), "after a tap, with no hover and no focus");
      await page.locator('[data-date$="-16"]').first().focus();
      assert.doesNotMatch(await page.locator(".basalt-calendar-line-shown").textContent(), new RegExp(reason), "another day lit replaces it");
      await page.close();
    }
  });

  test("translated words reach every name", async () => {
    const page = await open(`<B.Calendar label="Liegeplätze" locale="de-DE" today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 10 }} words={{ today: "Heute", previousMonth: "Voriger Monat", nextMonth: "Nächster Monat", selected: "ausgewählt", unavailable: "nicht verfügbar" }} />`);
    assert.equal(await page.locator('[data-date="2026-12-10"]').getAttribute("aria-label"), "Donnerstag, 10. Dezember 2026, ausgewählt");
    assert.ok(await page.getByRole("button", { name: "Voriger Monat" }).count());
    assert.match(await page.locator('[data-date="2026-12-03"]').getAttribute("aria-label"), /^Heute, /);
    await page.close();
  });

  test("one StatusLine for a button's month change and none for a key's", async () => {
    const page = await open(cal());
    const status = page.locator('.basalt-calendar [role="status"]');
    assert.equal(await status.count(), 1);
    await page.getByRole("button", { name: "Next month" }).click();
    await page.waitForTimeout(450);
    assert.equal(await status.textContent(), "January 2027");
    await focusDay(page, "2027-01-10");
    await page.keyboard.press("PageDown");
    await page.waitForTimeout(450);
    assert.equal(await status.textContent(), "January 2027", "a key's month change is not said");
    await page.close();
  });
});

describe("axe, forced colours, more contrast, reduced motion", () => {
  for (const theme of ["dark", "light"]) {
    test(`${theme}: no violations on an inline calendar, the popover and the sheet`, async () => {
      let page = await open(`<main>${cal("marks")}<B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} /></B.Field></main>`, { theme });
      assert.deepEqual(await axe(page), []);
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-popover").waitFor();
      // Read at rest: mid-entrance the popover's fade lowers every contrast axe measures.
      await settle(page);
      assert.deepEqual(await axe(page), []);
      await page.close();
      page = await open(`<main><B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} /></B.Field></main>`, { theme, ...PHONE() });
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-sheet").waitFor();
      await settle(page);
      assert.deepEqual(await axe(page), []);
      await page.close();
    });
  }

  test("forced colours: chosen is Highlight with HighlightText; an unavailable chosen day too, the line kept; pressable days CanvasText; unavailable GrayText", async () => {
    const page = await open(cal(`defaultValue={{ year: 2026, month: 12, day: 18 }} day={(d) => (d.day === 18 || d.day === 19 ? { unavailable: "Closed" } : undefined)}`), { colorScheme: "dark", forcedColors: "active" });
    const paint = (iso) => page.locator(`[data-date="${iso}"]`).evaluate((el) => ({ colour: getComputedStyle(el).color, plate: getComputedStyle(el, "::before").backgroundColor, line: getComputedStyle(el.querySelector(".basalt-calendar-digits")).textDecorationLine }));
    const system = await page.evaluate(() => { const read = (c) => { const i = document.createElement("i"); i.style.color = c; document.body.append(i); const v = getComputedStyle(i).color; i.remove(); return v; }; return { Highlight: read("Highlight"), HighlightText: read("HighlightText"), CanvasText: read("CanvasText"), GrayText: read("GrayText") }; });
    const chosen = await paint("2026-12-18");
    assert.equal(chosen.colour, system.HighlightText);
    assert.equal(chosen.plate, system.Highlight);
    assert.equal(chosen.line, "line-through");
    assert.equal((await paint("2026-12-11")).colour, system.CanvasText);
    assert.equal((await paint("2027-01-01")).colour, system.CanvasText, "a neighbouring day is CanvasText");
    assert.equal((await paint("2026-12-19")).colour, system.GrayText);
    // The ring is a system colour: Highlight round a day, CanvasText round the chosen one (its plate is Highlight).
    await page.locator('[data-date="2026-12-11"]').focus();
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.locator('[data-date="2026-12-11"]').evaluate((el) => getComputedStyle(el, "::before").outlineColor), system.Highlight);
    await page.keyboard.press("PageDown");
    await page.keyboard.press("PageUp");
    await page.locator('[data-date="2026-12-18"]').focus();
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.locator('[data-date="2026-12-18"]').evaluate((el) => getComputedStyle(el, "::before").outlineColor), system.CanvasText);
    await page.close();
  });

  test("forced colours, a system palette opposite the page's theme, the 280 day list: a chosen row's reason is HighlightText, its ring a system colour", async () => {
    const page = await open(`<B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} value={{ year: 2026, month: 12, day: 18 }} day={(d) => (d.day === 18 ? { unavailable: "Berths closed for dredging" } : undefined)} /></B.Field>`, { ...PHONE(280, 700), theme: "light", colorScheme: "dark", forcedColors: "active" });
    await page.locator(".basalt-date-field-open").click();
    await page.locator(".basalt-calendar-sheet").waitFor();
    await settle(page);
    // The sheet's first focus is the chosen row; the keys move away and back, so focus is the keyboard's (focus-visible).
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowUp");
    const row = page.locator('.basalt-calendar-row[data-date="2026-12-18"]');
    const read = await row.evaluate((el) => {
      const sys = (c) => { const i = document.createElement("i"); i.style.color = c; document.body.append(i); const v = getComputedStyle(i).color; i.remove(); return v; };
      const style = getComputedStyle(el);
      return { active: document.activeElement === el, visible: el.matches(":focus-visible"), words: getComputedStyle(el.querySelector(".basalt-calendar-row-words")).color, outline: [style.outlineStyle, style.outlineWidth, style.outlineColor], system: { HighlightText: sys("HighlightText"), CanvasText: sys("CanvasText") } };
    });
    assert.ok(read.active && read.visible, "the chosen row has keyboard focus");
    assert.equal(read.words, read.system.HighlightText);
    assert.deepEqual(read.outline, ["solid", "2px", read.system.CanvasText], "a painted 2px ring in the system's colour");
    await page.close();
  });

  test("more contrast: the chosen day's inverse fill is unchanged (no hairline, DECISIONS 497) and tertiary steps to secondary", async () => {
    const page = await open(cal(), { theme: "dark", contrast: "more" });
    const [edge, fill, primary, tertiary, secondary] = await page.evaluate(() => {
      const day = document.querySelector('[data-date="2026-12-10"]');
      const read = (v) => { const i = document.createElement("i"); i.style.color = v; day.parentElement.append(i); const out = getComputedStyle(i).color; i.remove(); return out; };
      return [getComputedStyle(day, "::before").boxShadow, getComputedStyle(day, "::before").backgroundColor, read("var(--basalt-action-primary)"), getComputedStyle(document.querySelector(".basalt-calendar-weekday")).color, read("var(--basalt-text-secondary)")];
    });
    assert.equal(edge, "none");
    assert.equal(fill, primary);
    assert.equal(tertiary, secondary);
    await page.close();
  });

  test("reduced motion: nothing in the calendar moves; the popover and the sheet keep their shipped motion", async () => {
    const page = await open(cal(), { reducedMotion: "reduce" });
    await page.getByRole("button", { name: "Next month" }).click();
    // The pressed chevron button's own colour step (a 100ms fade of its ink and fill, which reduced motion keeps) is not movement: only motion counts.
    const STILL = new Set(["color", "background-color", "border-color", "box-shadow", "opacity"]);
    const moving = await page.evaluate((still) => document.querySelector(".basalt-calendar").getAnimations({ subtree: true }).filter((a) => !still.includes(a.transitionProperty)).map((a) => a.transitionProperty ?? a.animationName), [...STILL]);
    assert.deepEqual(moving, []);
    await page.close();
  });
});

describe("the bundle (section 7)", () => {
  const measure = async (code) => {
    const result = await esbuild.build({ stdin: { contents: code, resolveDir: pkg, loader: "js" }, bundle: true, minify: true, format: "esm", write: false, external: ["react", "react-dom", "react/jsx-runtime"], plugins: [{ name: "lazy", setup(build) { build.onResolve({ filter: /.*/ }, (args) => (args.kind === "dynamic-import" ? { path: args.path, external: true } : undefined)); } }], logLevel: "silent", metafile: true });
    return result;
  };

  test("an app importing neither component pays nothing for them (no byte of their sources in the emitted file)", async () => {
    // Bundled from the sources (src/index.ts), so every emitted byte is attributed to the source file that wrote it, whatever chunk the built package
    // would have carried it in.
    const result = await esbuild.build({ stdin: { contents: `import { Button } from "./src/index.ts"; console.log(Button);`, resolveDir: pkg, loader: "ts" }, bundle: true, minify: true, format: "esm", write: false, jsx: "automatic", loader: { ".css": "empty" }, external: ["react", "react-dom", "react/jsx-runtime", "@base-ui/react", "@base-ui/react/*", "@phosphor-icons/react", "@phosphor-icons/react/*"], plugins: [{ name: "lazy", setup(build) { build.onResolve({ filter: /.*/ }, (args) => (args.kind === "dynamic-import" ? { path: args.path, external: true } : undefined)); } }], logLevel: "silent", metafile: true });
    const [output] = Object.values(result.metafile.outputs);
    const contributed = Object.entries(output.inputs).filter(([, input]) => input.bytesInOutput > 0).map(([file]) => file);
    assert.ok(contributed.some((file) => /src\/button\.tsx$/.test(file)), "the measure attributes bytes to sources");
    assert.ok(!contributed.some((file) => /src\/(calendar|calendar-parts|date-field|date-popup|civil-date|lazy-date-popup)\.tsx?$/.test(file)), contributed.filter((f) => /calendar|date/.test(f)).join(", "));
  });

  test("an inline calendar loads no popup code: Base UI's popover and dialog arrive only with the popup", async () => {
    const result = await measure(`import { Calendar } from "./dist/index.js"; console.log(Calendar);`);
    const inputs = Object.keys(result.metafile.inputs);
    // What the one emitted file holds: its contributing inputs, read from the output (not from every input parsed), and its dynamic edges.
    const [output] = Object.values(result.metafile.outputs);
    const contributed = Object.keys(output.inputs);
    assert.ok(!contributed.some((file) => /@base-ui\/react\/(esm\/)?(popover|dialog)/.test(file) || /dist\/date-popup\.js$/.test(file)), contributed.filter((f) => /popover|dialog|date-popup/.test(f)).join(", "));
    assert.ok(output.imports.some((edge) => edge.kind === "dynamic-import" && /date-popup\.js$/.test(edge.path)), "the popup is a dynamic edge of the calendar's bundle");
  });

  test("the size table lists Calendar, DateField and the civil-date helpers", () => {
    const table = JSON.parse(fs.readFileSync(path.join(pkg, "test", "export-sizes.json"), "utf8"));
    for (const name of ["Calendar", "DateField", "civilDate", "civilDateFromISO", "civilDateToISO", "compareCivilDates", "datePattern", "formatCivilDate"]) assert.ok(table.exports[name] > 0, name);
  });
});
