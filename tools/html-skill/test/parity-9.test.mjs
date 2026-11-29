// The ninth parity PR (step 7 of batch 7, DECISIONS 103 and 108: commands), in a browser: two-line rows in the palette and `.rows`, the palette's ranking, and
// `size-list-width` in place of `.split`'s raw 20rem, held to what React gives them. The command list set in the page (and list plus preview, its ⌘K, its
// motion, forced colours, touch and axe) left with its module (the HTML skill audit, 29 Nov 2026). The data is synthetic.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { settle } from "../../../packages/react/test/support.mjs";
import { launch, openHtml, skillDir } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];

const html = (body) => compose(`<title>Commands</title>${body}`, { fonts: false }).html;
async function open({ scheme = "dark", width = 1440, touch = false, reducedMotion = "no-preference", forced = false, body } = {}) {
  const opened = await openHtml(browser, html(body), { scheme, width, touch, reducedMotion });
  if (forced) await opened.page.emulateMedia({ forcedColors: "active" });
  await settle(opened.page);
  return opened;
}
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, w: r.width, h: r.height, right: r.right, bottom: r.bottom }; });
const css = (locator, ...props) => locator.evaluate((el, names) => { const s = getComputedStyle(el); return Object.fromEntries(names.map((n) => [n, s[n]])); }, props);
/** A system colour (or any value) as the browser resolves it, through a probe. */
const resolve = (page, value, prop = "color") => page.evaluate(([v, p]) => { const probe = document.createElement("div"); probe.style.setProperty(p, v); document.body.append(probe); const out = getComputedStyle(probe)[p === "color" ? "color" : "backgroundColor"]; probe.remove(); return out; }, [value, prop]);

// Title matches rank above keyword and description matches (DECISIONS 103), as cmdk ranks them: each tier keeps its order, and a group sits by its best row.
const RANKED = [
  { label: "Files", items: [{ id: "backup", label: "Back up", description: "Copy everything to the archive" }, { id: "paste", label: "Paste", keywords: ["copy"] }, { id: "copyfile", label: "Copy file" }] },
  { label: "Text", items: [{ id: "other", label: "Other", description: "Does not match" }, { id: "dupe", label: "Duplicate", description: "Copy the current one" }, { id: "copytext", label: "Copy text" }] },
  { label: "Tools", items: [{ id: "tool", label: "Tool", description: "Make a copy of a tool" }] },
];
describe("a title match ranks above a description or keyword match in the palette", () => {
  for (const theme of THEMES) {
    test(`the palette ranks the same way (${theme})`, async () => {
      const palette = { groups: RANKED.map((g) => ({ label: g.label, items: g.items })) };
      const { page, context, errors } = await open({ scheme: theme, body: `<button class="btn" data-open-palette>Open</button><script type="application/json" data-palette>${JSON.stringify(palette)}</script>` });
      await page.locator("button[data-open-palette]").click();
      await page.locator(".palette .row").first().waitFor();
      const shown = () => page.evaluate(() => [...document.querySelectorAll(".palette .row")].map((r) => r.querySelector(".row-label").textContent));
      await page.keyboard.type("copy");
      assert.deepEqual(await shown(), ["Copy file", "Back up", "Paste", "Copy text", "Duplicate", "Tool"]);
      assert.equal(await page.evaluate(() => document.querySelector(".palette .row[aria-selected='true'] .row-label").textContent), "Copy file");
      assert.deepEqual(errors, []);
      await context.close();
    });
  }
});

describe("rows: two lines, and the palette's description", () => {
  for (const theme of THEMES) {
    test(`a described palette row is two lines with its description searched, and a hint is still the inline one (${theme})`, async () => {
      const palette = { groups: [{ label: "Go", items: [{ label: "Save", icon: "ArrowRight", keys: ["⌘", "S"], description: "Writes the draft" }, { label: "Plain", hint: "inline" }, { label: "Bare" }] }] };
      const { page, context, errors } = await open({ scheme: theme, body: `<button class="btn" data-open-palette>Open</button><script type="application/json" data-palette>${JSON.stringify(palette)}</script>` });
      await page.locator("button[data-open-palette]").click();
      await page.locator(".palette .row").first().waitFor();
      await settle(page);
      const rows = await page.evaluate(() => [...document.querySelectorAll(".palette .row")].map((r) => ({ label: r.querySelector(".row-label").textContent, h: r.getBoundingClientRect().height, described: r.hasAttribute("data-described"), description: r.querySelector(".row-description")?.textContent ?? null, hint: r.querySelector(".row-hint")?.textContent ?? null })));
      assert.deepEqual(rows, [{ label: "Save", h: 62, described: true, description: "Writes the draft", hint: null }, { label: "Plain", h: 44, described: false, description: null, hint: "inline" }, { label: "Bare", h: 44, described: false, description: null, hint: null }]);
      await page.keyboard.type("draft");
      assert.equal(await page.locator(".palette .row").count(), 1, "the description is searched");
      assert.deepEqual(errors, []);
      await context.close();
    });
  }

  test("a standalone .rows list takes data-described and .row-description, in the core's own stack", async () => {
    const body = `<div class="panel" style="width: 420px"><div class="rows"><div class="row" data-described><span class="row-label">Alpha</span><span class="row-description">A second line</span></div><div class="row"><span class="row-label">Beta</span></div></div></div>`;
    const { page, context } = await open({ body });
    const heights = await page.evaluate(() => [...document.querySelectorAll(".row")].map((r) => r.getBoundingClientRect().height));
    assert.deepEqual(heights, [62, 44]);
    assert.equal((await css(page.locator(".row-description"), "color")).color, await resolve(page, "var(--basalt-text-tertiary)"));
    await context.close();
  });
});

describe("size-list-width replaces .split's raw 20rem", () => {
  test(".split.aside's first column is 320px (the token's own length) at 1440, and the source names the token", async () => {
    const body = `<div class="page"><div class="split aside" id="s"><div id="a">Aside</div><div>Main</div></div></div>`;
    const { page, context } = await open({ body });
    assert.equal((await box(page.locator("#a"))).w, 320);
    assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--basalt-size-list-width").trim()), "320px");
    await context.close();
    const css = fs.readFileSync(`${skillDir}/parts/core.css`, "utf8");
    assert.match(css, /\.split\.aside\{grid-template-columns:minmax\(0,var\(--basalt-size-list-width\)\)/, "the core names the token");
    assert.ok(!/20rem/.test(css), "and no raw 20rem is left in it");
  });
});
