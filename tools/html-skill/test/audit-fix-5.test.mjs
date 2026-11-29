// Audit fix PR 5 (DECISIONS 480, ranked.md item 22), the skill's share: the filter's checklist reads the focused row from its own root, as React's
// MultiSelect does, so its arrows move on from that row inside a shadow root. The script wires the document's filters; a page that then moves one into a
// shadow root (a widget of its own) keeps the wiring. Synthetic data. Written while tests are paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const html = (body) => compose(`<title>Audit fix 5</title>${body}`, { fonts: false }).html;
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const WOODS = ["Ash", "Birch", "Cedar", "Elm", "Fir", "Hazel", "Larch", "Oak", "Pine"];
// Nine values: a trigger and a checklist, with no search band (that starts at ten).
const FILTER = `<div id="host"></div><div class="filter" id="wood" data-label="Wood">${WOODS.map((w) => `<label><input type="checkbox" value="${w.toLowerCase()}"> ${w}</label>`).join("")}</div>`;

test("inside a shadow root, ArrowDown moves on from the focused row", async () => {
  const { page, context } = await openHtml(browser, html(FILTER), { scheme: "dark" });
  await frames(page);
  await page.evaluate(() => {
    const shadow = document.querySelector("#host").attachShadow({ mode: "open" });
    shadow.append(document.querySelector("#wood"));
    window.shadow = shadow;
    shadow.querySelector(".filter-popup").showPopover();
  });
  await frames(page);
  const row = () => page.evaluate(() => window.shadow.activeElement?.value ?? null);
  await page.evaluate(() => window.shadow.querySelector(".filter-rows input").focus());
  assert.equal(await row(), "ash");
  await page.keyboard.press("ArrowDown");
  await page.keyboard.press("ArrowDown");
  assert.equal(await row(), "cedar", "two rows on, not the first row again");
  await page.keyboard.press("End");
  assert.equal(await row(), "pine");
  await page.keyboard.press("ArrowUp");
  assert.equal(await row(), "oak");
  await context.close();
});

test("in the document the arrows are as before", async () => {
  const { page, context } = await openHtml(browser, html(FILTER), { scheme: "dark" });
  await frames(page);
  await page.evaluate(() => document.querySelector("#wood .filter-popup").showPopover());
  await page.evaluate(() => document.querySelector("#wood .filter-rows input").focus());
  await page.keyboard.press("ArrowDown");
  assert.equal(await page.evaluate(() => document.activeElement?.value), "birch");
  await context.close();
});
