// Audit fix PR 4 (DECISIONS 480, ranked.md item 11 and P2), the skill's share: the still table's plate says what its cell holds now and goes with a removed
// row, as React's cell-peek.ts. Synthetic data. Written while tests are paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const html = (body) => compose(`<title>Audit fix 4</title>${body}`, { fonts: false }).html;
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const FAILED = "Production deployment failed on the second replica after the schema migration timed out";
const SUCCEEDED = "Production deployment succeeded on the second replica after the schema migration was retried";
const TABLE = `<div class="panel table-wrap" role="region" aria-label="Deploys" tabindex="0" style="margin: 16px"><table data-fixed style="min-width: 520px"><colgroup><col style="width: 120px"><col style="width: 220px"><col></colgroup><thead><tr><th>Run</th><th>Message</th><th>Owner</th></tr></thead><tbody><tr id="a"><th scope="row">deploy-1</th><td id="msg">${FAILED}</td><td>Ana</td></tr><tr><th scope="row">deploy-2</th><td>Short</td><td>Ben</td></tr></tbody></table></div><button id="after">After</button>`;
const plate = (page) => page.evaluate(() => { const p = document.querySelector(".cell-peek"); return p ? { open: p.hasAttribute("data-open"), text: p.textContent } : null; });

test("a focused cut cell whose text changes shows the new text on its plate", async () => {
  const { page, context } = await openHtml(browser, html(TABLE), { scheme: "dark" });
  await frames(page);
  await page.focus("#msg");
  await page.waitForFunction(() => document.querySelector(".cell-peek")?.hasAttribute("data-open"));
  assert.equal((await plate(page)).text, FAILED);
  await page.evaluate((text) => { document.querySelector("#msg").textContent = text; }, SUCCEEDED);
  await frames(page);
  assert.equal(await page.getAttribute("#msg", "data-cut"), "", "still cut");
  assert.deepEqual(await plate(page), { open: true, text: SUCCEEDED });
  await context.close();
});

test("removing the focused cell's row closes its plate", async () => {
  const { page, context } = await openHtml(browser, html(TABLE), { scheme: "dark" });
  await frames(page);
  await page.focus("#msg");
  await page.waitForFunction(() => document.querySelector(".cell-peek")?.hasAttribute("data-open"));
  await page.evaluate(() => document.querySelector("#a").remove());
  await frames(page);
  assert.equal((await plate(page)).open, false);
  await page.waitForTimeout(700);
  assert.equal((await plate(page)).open, false, "and it does not come back");
  await context.close();
});

test("a hovered cell removed inside the tooltip's wait opens no plate", async () => {
  const { page, context } = await openHtml(browser, html(TABLE), { scheme: "dark" });
  await frames(page);
  await page.hover("#msg");
  await page.evaluate(() => document.querySelector("#a").remove());
  await page.waitForTimeout(800);
  const state = await plate(page);
  assert.ok(state === null || state.open === false);
  await context.close();
});
