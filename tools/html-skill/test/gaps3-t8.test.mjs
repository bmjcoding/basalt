// cimip-gaps-3, topic t8 in the HTML skill (DECISIONS 407), beside packages/react/test/gaps3-t8.test.mjs: a placeholder wider than its room ends in an
// ellipsis on a bare `.input[type="search"]`, whose words keep their plain cut. The search dialog's half left with the search module (the HTML skill
// audit, 29 Nov 2026: live-app parts are React's alone). Synthetic data (a ferry timetable). Written and not run: tests are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const LONG = "Ferry from Harbour Quay to North Island, weekday sailings after six, and the Sunday boat that calls at the lighthouse pier";
const BODY = `<div class="field" style="width: 200px"><label class="label" for="bare">Find a pier</label><input class="input" id="bare" type="search" placeholder="Pier, island or operator, by name or by code"></div>`;
const frame = (p) => p.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

for (const scheme of ["dark", "light"]) {
  describe(`a bare search input (${scheme})`, () => {
    test("a placeholder wider than its room ends in an ellipsis; the input's words are never masked", async () => {
      const { page } = await openHtml(browser, compose(`<title>Search</title>${BODY}`, { fonts: true }).html, { scheme });
      assert.equal(await page.evaluate(() => getComputedStyle(document.getElementById("bare")).textOverflow), "ellipsis");
      await page.evaluate((v) => { const el = document.getElementById("bare"); el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }, LONG);
      await frame(page);
      const bare = await page.evaluate(() => { const el = document.getElementById("bare"); return { overflow: getComputedStyle(el).textOverflow, fade: el.getAttribute("data-fade"), mask: getComputedStyle(el).maskImage }; });
      assert.deepEqual(bare, { overflow: "clip", fade: null, mask: "none" }, "one box that draws its own boundary keeps its plain cut");
      await page.close();
    });
  });
}
