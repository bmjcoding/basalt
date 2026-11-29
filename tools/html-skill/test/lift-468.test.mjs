// The icon lift in the skill (DECISIONS 468, PR 3; Astra's red team of #204, item 4): a head's icon-only buttons lift only when they sit beside the title.
// A .panel-head is a flex row and lifts; a plain .section-head is a block, its button on a line of its own under the title, and stays; a .section-head
// that is also a .cluster lays them side by side and lifts. A text button in the head, or an h1 to h3 title, keeps every button where it is. Written and
// not run: tests are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";

let browser;
before(async () => { browser = await chromium.launch(launchOptions()); });
after(async () => { await browser?.close(); });

async function open(body) {
  const context = await browser.newContext();
  const page = await context.newPage();
  const html = compose(`<main>${body}</main>`, { fonts: false }).html;
  await page.route("https://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("https://basalt.test/");
  return { page, context };
}
const lift = (page, id) => page.locator(`#${id} > .btn`).first().evaluate((el) => getComputedStyle(el).translate);
const button = '<button class="btn" data-variant="ghost" data-icon-only aria-label="More"><i data-icon="Trash"></i></button>';

describe("the skill's head lift", () => {
  test("beside the title it lifts; on a line of its own under the title it stays", async () => {
    const { page, context } = await open(`
      <div class="panel"><div class="panel-head" id="panel"><h4>Loans</h4><span class="spacer"></span>${button}</div></div>
      <div class="section-head" id="stacked"><h4>Loans</h4>${button}</div>
      <div class="section-head cluster" id="row"><h4>Loans</h4><span class="spacer"></span>${button}</div>
      <div class="panel"><div class="panel-head" id="large"><h3>Loans</h3><span class="spacer"></span>${button}</div></div>
      <div class="panel"><div class="panel-head" id="mixed"><h4>Loans</h4><span class="spacer"></span><button class="btn" data-variant="ghost">History</button>${button}</div></div>`);
    assert.equal(await lift(page, "panel"), "0px -1.5px", "a panel head's button is beside its title");
    assert.equal(await lift(page, "stacked"), "none", "a plain section head stacks: the button is on its own line");
    const [title, btn] = await page.locator("#stacked > *").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top));
    assert.ok(btn > title, "the stacked button is under its title");
    assert.equal(await lift(page, "row"), "0px -1.5px", "a section head laid out as a row lifts");
    assert.equal(await lift(page, "large"), "none", "an h3 title is larger than the glyph");
    assert.equal(await page.locator("#mixed > .btn[data-icon-only]").evaluate((el) => getComputedStyle(el).translate), "none", "a text button keeps the group still");
    await context.close();
  });
});
