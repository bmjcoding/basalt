// The HTML skill's option chips with data-equal-width (blocks H1, fix pass 6; picks-29nov/decision.md, sections 4 and 6, Block 17 test 5): the script puts
// every other option's label, unseen, in each chip's .option-chip-label, so every chip is one width; the label is centred in tabular figures; an unavailable
// chip's note is read and not drawn, and the script says each reason on a line under the group, which describes it; the count is left out of the markup.
// A page composed from a body, opened in Chromium. Synthetic data (a bike co-op's drop-off times). Written and not run: tests are paused (DECISIONS 330, 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const TIMES = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];
const chip = (time, taken) => `<label class="option-chip"><input class="option-chip-input" type="radio" name="time" value="${time}"${taken ? ' aria-disabled="true"' : ""}><span class="option-chip-seat" aria-hidden="true"><span data-glyph="check"></span></span><span class="option-chip-label">${time}</span>${taken ? `<span class="option-chip-note"><span class="dot-sep" data-spaced><span class="visually-hidden">, </span></span>${taken}</span>` : ""}</label>`;
const group = (id, taken = {}) => `<fieldset class="option-chips" id="${id}" data-equal-width><legend class="option-chips-legend">Drop-off time</legend><div class="option-chips-list">${TIMES.map((t) => chip(t, taken[t])).join("")}</div></fieldset>`;
const BODY = `<main id="main" style="padding: 16px">
  <h1 class="visually-hidden">Drop-off times</h1>
  ${group("open")}
  ${group("three", { "8:00 AM": "Taken", "9:00 AM": "Taken", "10:00 AM": "Taken while you were choosing" })}
</main>`;
const html = compose(BODY).html;
const settle = (page) => page.evaluate(() => new Promise((r) => setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(r)), 450)));
const boxes = (page, id) => page.locator(`#${id} .option-chip`).evaluateAll((chips) => chips.map((c) => { const r = c.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height }; }));

describe("option chips with data-equal-width (the skill)", () => {
  for (const width of [1440, 390]) {
    for (const scheme of ["dark", "light"]) {
      test(`every chip is one width to the pixel, with no taken time and with three (${width}, ${scheme})`, async () => {
        const { page, errors } = await openHtml(browser, html, { width, scheme, touch: width === 390 });
        await settle(page);
        for (const id of ["open", "three"]) {
          const all = await boxes(page, id);
          assert.equal(all.length, 8);
          for (const box of all) assert.equal(box.w, all[0].w, `#${id}: every chip ${all[0].w} wide, one is ${box.w}`);
          const list = await page.locator(`#${id} .option-chips-list`).evaluate((el) => el.getBoundingClientRect().width);
          assert.ok(all[0].w < list, "a chip hugs its widest label, never the row");
        }
        // A taken time widens nothing: the group with three taken is drawn at the open group's width, chip for chip.
        assert.deepEqual((await boxes(page, "three")).map((b) => [b.x, b.w]), (await boxes(page, "open")).map((b) => [b.x, b.w]), "the two groups' chips line up");
        const label = page.locator("#open .option-chip-label").nth(1);
        assert.equal(await label.evaluate((el) => getComputedStyle(el).fontVariantNumeric), "tabular-nums");
        const sides = await label.evaluate((el) => { const cell = el.getBoundingClientRect(); const live = el.querySelector(":scope > [data-live]").getBoundingClientRect(); return [live.left - cell.left, cell.right - live.right]; });
        assert.ok(sides[0] > 0 && Math.abs(sides[0] - sides[1]) <= 0.5, `9:00 AM is centred in its cell: ${sides.join(" and ")}`);
        const seat = page.locator("#open .option-chip-label-seat").first();
        assert.deepEqual(await seat.evaluate((el) => [getComputedStyle(el).visibility, getComputedStyle(el).userSelect, el.getAttribute("aria-hidden")]), ["hidden", "none", "true"]);
        assert.equal(await page.locator("#open .option-chip-label").first().locator(".option-chip-label-seat").count(), 7, "every other option's label, once");
        assert.deepEqual(errors, []);
        await page.close();
      });
    }
  }

  test("making a time taken moves no chip, and the line follows it", async () => {
    const { page, errors } = await openHtml(browser, html);
    await settle(page);
    const before = await boxes(page, "open");
    assert.equal(await page.locator("#open .option-chips-reasons").count(), 0, "nothing taken: no line");
    await page.evaluate(() => {
      const input = document.querySelector('#open .option-chip-input[value="1:00 PM"]');
      input.setAttribute("aria-disabled", "true");
      const note = document.createElement("span");
      note.className = "option-chip-note";
      note.textContent = "Taken";
      input.closest(".option-chip").append(note);
    });
    await settle(page);
    assert.deepEqual(await boxes(page, "open"), before, "no chip moved or changed size");
    assert.equal(await page.locator("#open .option-chips-reasons").textContent(), "Taken: 1:00 PM.");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("a taken chip's name ends with its reason, and the line under the group names it and describes the group", async () => {
    const { page, errors } = await openHtml(browser, html);
    await settle(page);
    for (const time of ["8:00 AM", "9:00 AM"]) assert.equal(await page.locator("#three").getByRole("radio", { name: `${time}, Taken`, exact: true }).count(), 1, `${time}'s name`);
    assert.equal(await page.locator("#three").getByRole("radio", { name: "10:00 AM, Taken while you were choosing", exact: true }).count(), 1);
    assert.equal(await page.locator("#three").getByRole("radio", { name: "11:00 AM", exact: true }).count(), 1, "an open time's name is its label alone");
    const note = page.locator("#three .option-chip-note").first();
    assert.ok(await note.evaluate((el) => el.getBoundingClientRect().width <= 1), "the note is read, not drawn");
    const reasons = page.locator("#three .option-chips-reasons");
    assert.deepEqual(await reasons.locator("p").allTextContents(), ["Taken: 8:00 AM, 9:00 AM.", "Taken while you were choosing: 10:00 AM."]);
    const described = await page.locator("#three").evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(" "));
    assert.ok(described.includes(await reasons.getAttribute("id")), "the group is described by the line");
    assert.deepEqual(await reasons.evaluate((el) => [getComputedStyle(el).fontSize, getComputedStyle(el).lineHeight]), ["13px", "18px"]);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("no count in the legend", async () => {
    const { page, errors } = await openHtml(browser, html);
    await settle(page);
    assert.equal(await page.locator(".option-chips-count").count(), 0);
    for (const id of ["open", "three"]) assert.equal(await page.locator(`#${id} .option-chips-legend`).textContent(), "Drop-off time");
    assert.deepEqual(errors, []);
    await page.close();
  });
});
