// The HTML skill's half of cimip-gaps-2 batch B5 (no-council path, DECISIONS 226 and 265; Astra's fix pass 1): links stacked in a column never take each
// other's taps. The toast stack (DECISIONS 274) left with the toast module (the HTML skill audit, 29 Nov 2026). The React half is
// packages/react/test/phone-pinned.test.mjs. Synthetic data. Written while test runs were paused (DECISIONS 271).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const html = (body) => compose(`<title>B5</title>${body}`, { fonts: false }).html;

describe("links stacked one per line", () => {
  const STACK = `<div class="stack" style="--gap: 0; padding: 16px"><a href="#draft">Open the draft</a><a href="#comments">Read the 4 comments</a><a href="#history">See the version history</a></div>`;
  for (const [name, options] of [["a mouse under 720", { width: 390 }], ["a finger", { width: 390, touch: true }]]) {
    test(`two bare links on consecutive lines (${name}): every point of a link's own words is that link's, and the lines do not move`, async () => {
      const { page, context } = await openHtml(browser, html(STACK), options);
      const got = await page.evaluate(() => {
        const links = [...document.querySelectorAll(".stack > a")];
        const misses = [];
        for (const a of links) {
          const range = document.createRange();
          range.selectNodeContents(a);
          const r = range.getBoundingClientRect();
          for (let y = Math.ceil(r.top) + 1.5; y < r.bottom - 1; y += 1) {
            const hit = document.elementFromPoint(r.left + r.width / 2, y)?.closest("a");
            if (hit !== a) misses.push(`${a.textContent}@${y}:${hit?.textContent}`);
          }
        }
        const lh = parseFloat(getComputedStyle(links[0]).lineHeight);
        const tops = links.map((a) => { const range = document.createRange(); range.selectNodeContents(a); return range.getBoundingClientRect().top; });
        return { misses, lh, steps: tops.slice(1).map((t, i) => t - tops[i]) };
      });
      assert.deepEqual(got.misses, []);
      for (const step of got.steps) assert.ok(Math.abs(step - got.lh) <= 0.5, `one line apart: ${got.steps} (line ${got.lh})`);
      await context.close();
    });
  }

  test("links side by side in a row keep their whole 44px boxes (the trim is the column's only)", async () => {
    const { page, context } = await openHtml(browser, html(`<nav aria-label="Footer" style="display: flex; gap: 16px; padding: 16px"><a href="#a">Privacy</a><a href="#b">Terms</a></nav>`), { width: 390, touch: true });
    const heights = await page.evaluate(() => [...document.querySelectorAll("nav a")].map((a) => a.getBoundingClientRect().height));
    for (const h of heights) assert.ok(h >= 44, `a 44px box: ${heights}`);
    await context.close();
  });
});
