// Build B, the textarea's grip (DECISIONS 463; `picks-29nov/decision.md`, section 2, "The skill and Swift"): the skill's textarea keeps the browser's own
// handle and takes React's bounds. The script copies each `textarea.input`'s rows to the least it is drawn at, and `data-max-rows` (else 16) to the most;
// equal, it has no resize. Without the script the least is two lines. Basalt's glyph is React's alone: the skill writes no wrapper. Written and not run:
// tests are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";

let browser;
before(async () => { browser = await chromium.launch(launchOptions()); });
after(async () => { await browser?.close(); });

async function open(body, { script = true } = {}) {
  const context = await browser.newContext({ javaScriptEnabled: script });
  const page = await context.newPage();
  const html = compose(`<main>${body}</main>`, { fonts: false }).html;
  await page.route("https://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("https://basalt.test/");
  return { page, context };
}
const bounds = (page, id) => page.locator(`#${id}`).evaluate((el) => { const s = getComputedStyle(el); const line = Number.parseFloat(s.lineHeight); const pad = Number.parseFloat(s.paddingTop) + Number.parseFloat(s.paddingBottom); return { least: (Number.parseFloat(s.minHeight) - pad) / line, most: (Number.parseFloat(s.maxHeight) - pad) / line, resize: s.resize, wrapped: el.parentElement.tagName !== "MAIN" }; });

describe("the skill's textarea bounds", () => {
  test("its rows are the least, data-max-rows (else 16) the most; equal, no resize; no wrapper and no glyph", async () => {
    const { page, context } = await open(`<textarea class="input" id="a" rows="4" aria-label="A"></textarea><textarea class="input" id="b" rows="3" data-max-rows="6" aria-label="B"></textarea><textarea class="input" id="c" rows="5" data-max-rows="5" aria-label="C"></textarea>`);
    assert.deepEqual(await bounds(page, "a"), { least: 4, most: 16, resize: "vertical", wrapped: false });
    assert.deepEqual(await bounds(page, "b"), { least: 3, most: 6, resize: "vertical", wrapped: false });
    assert.deepEqual(await bounds(page, "c"), { least: 5, most: 5, resize: "none", wrapped: false });
    assert.equal(await page.locator("svg").count(), 0);
    await context.close();
  });

  test("without the script the least is two lines and the most 16", async () => {
    const { page, context } = await open(`<textarea class="input" id="a" rows="4" aria-label="A"></textarea>`, { script: false });
    assert.deepEqual(await bounds(page, "a"), { least: 2, most: 16, resize: "vertical", wrapped: false });
    await context.close();
  });
});
