// Audit fix PR 3 in the HTML skill (DECISIONS 480, ranked.md item 7): More's sheet in the tab-bar module closes when the window widens past 720, as React's
// TabBarMore does, and focus goes to the shell's current link (else its brand), never to the hidden More. Synthetic data (a bakery). Written while tests are
// paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { settle } from "../../../packages/react/test/support.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const html = (body) => compose(`<title>audit fix 3</title>${body}`, { fonts: false }).html;
const item = (href, label, current) => `<li><a class="nav-item" href="${href}"${current ? ' aria-current="page"' : ""}><span class="nav-pill"><span data-glyph="home"></span><span class="nav-label">${label}</span></span></a></li>`;
const tab = (href, label, current) => `<li><a class="tab-bar-item" href="${href}"${current ? ' aria-current="page"' : ""}><span class="tab-bar-glyph"><span data-glyph="home"></span></span><span class="tab-bar-label">${label}</span></a></li>`;
const BAR = (current) => `<nav class="tab-bar" aria-label="Primary"><ul class="tab-bar-list">${["ovens", "loaves", "orders", "flour"].map((id) => tab(`#${id}`, id, id === current)).join("")}
  <li><button class="tab-bar-item" type="button" data-dialog-open="#more" aria-label="More"><span class="tab-bar-glyph"><span data-glyph="more-nav" data-size="24"></span></span><span class="tab-bar-label">More</span></button></li></ul></nav>`;
const SHEET = (current) => `<dialog class="panel float modal sheet" id="more" data-side="bottom"><div class="tab-bar-sheet-head"><h2 class="dialog-title">More</h2><button class="btn" data-variant="ghost" data-icon-only data-edge="end" aria-label="Close more" data-dialog-close><span data-glyph="close"></span></button></div><nav class="nav" aria-label="More"><ul class="nav-list">${item("#rota", "rota", current === "rota")}</ul></nav></dialog>`;
// The bar (and with `sheetInShell` the sheet) inside the shell, as usage/app-shell.md writes it; `barOutside` puts the bar after the shell instead.
const PAGE = ({ current = "ovens", brandOnly = false, barOutside = false, sheetInShell = false } = {}) => `
<div class="app-shell" data-tabbar>
  <aside class="app-sidebar">
    <div class="app-brand"><a class="brand" href="/" aria-label="Bakery home"><span class="brand-full">Bakery</span><span class="brand-rail">B</span></a></div>
    <div class="app-nav"><nav class="nav" aria-label="Primary"><ul class="nav-list">${brandOnly ? "" : ["ovens", "loaves", "orders", "flour", "rota"].map((id) => item(`#${id}`, id, id === current)).join("")}</ul></nav></div>
  </aside>
  <div class="app-column">
    <header class="app-header"><div class="app-bar"><h1 class="app-title">Ovens</h1><span class="spacer"></span></div></header>
    <main class="app-main" id="main"><p>Synthetic oven readings.</p></main>
  </div>
  ${barOutside ? "" : BAR(current)}${sheetInShell ? SHEET(current) : ""}
</div>
${barOutside ? BAR(current) : ""}${sheetInShell ? "" : SHEET(current)}`;

/** Opens More at 390, widens to 1000, and says where focus went. */
async function widen(options) {
  const { page, context, errors } = await openHtml(browser, html(PAGE(options)), { width: 390, touch: true, scheme: "dark" });
  await settle(page);
  await page.click(".tab-bar-item[data-dialog-open]");
  await settle(page);
  assert.equal(await page.evaluate(() => document.getElementById("more").open), true, "More's sheet is open");
  await page.setViewportSize({ width: 1000, height: 900 });
  await settle(page);
  assert.equal(await page.evaluate(() => document.getElementById("more").open), false, "the sheet closed");
  const landed = await page.evaluate(() => { const a = document.activeElement; return { text: a?.textContent?.trim(), label: a?.getAttribute("aria-label") ?? null, drawn: Boolean(a && a.getClientRects().length > 0), inBar: Boolean(a?.closest(".tab-bar")), inSheet: Boolean(a?.closest("#more")) }; });
  await context.close();
  return { landed, errors };
}

describe("the tab bar's More sheet across 720", () => {
  test("widening with the sheet open closes it; focus goes to the shell's current link, drawn and outside the bar", async () => {
    for (const current of ["ovens", "rota"]) {
      const { landed, errors } = await widen({ current });
      assert.deepEqual(landed, { text: current, label: null, drawn: true, inBar: false, inSheet: false });
      assert.deepEqual(errors, []);
    }
  });

  test("a bar written after the shell, not in it, still finds the shell", async () => {
    const { landed } = await widen({ current: "loaves", barOutside: true });
    assert.deepEqual(landed, { text: "loaves", label: null, drawn: true, inBar: false, inSheet: false });
  });

  test("with no current link in the sidebar, focus goes to the brand", async () => {
    const { landed } = await widen({ brandOnly: true });
    assert.equal(landed.label, "Bakery home");
  });

  test("a sheet inside the shell whose own link is current is never the target: focus goes to the brand", async () => {
    const { landed } = await widen({ brandOnly: true, current: "rota", sheetInShell: true });
    assert.equal(landed.inSheet, false);
    assert.equal(landed.label, "Bakery home");
  });

  test("narrow, closing the sheet still sends focus back to More", async () => {
    const { page, context } = await openHtml(browser, html(PAGE()), { width: 390, touch: true, scheme: "dark" });
    await settle(page);
    await page.click(".tab-bar-item[data-dialog-open]");
    await settle(page);
    await page.keyboard.press("Escape");
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "More");
    await context.close();
  });
});
