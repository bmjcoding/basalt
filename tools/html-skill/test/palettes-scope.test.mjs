// Palettes, fix pass 3 (cimip-gaps-3 T9, DECISIONS 403; t9/fix-3.md items 1 and 2), in Chromium:
// 1. The cut-text plate mounts under body: it takes its opener's palette scope and theme, so a label cut in a light Beryl scope on a dark Basalt page is read on a
//    light plate at 4.5:1 or more, never 1:1 on the dark one. Under a palette the plate's words are its own primary ink in that scope, not the label's (fix
//    pass 4): a label cut in a light Beryl primary button (white ink) reads at 4.5:1 or more on the white plate.
// 2. The command scrim takes its scope from the opener the event came from: a click on a scoped trigger while focus is on the body keeps the trigger's
//    palette and theme; the shortcut takes the scope of the element it fired in.
// Written by the builder; not run (DECISIONS 359).
import assert from "node:assert/strict";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose, loadPalettes } from "../../../.agent/skills/basalt-html/compose.mjs";

let browser;
let palettes;
before(async () => {
  browser = await chromium.launch(launchOptions());
  // Beryl, the tests' example (Basalt ships no palette), by its path as an author's own.
  palettes = await loadPalettes(["basalt", path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "..", "packages", "tokens", "test", "palettes", "beryl.mjs")]);
});
after(async () => { await browser?.close(); });

async function open(body, theme = "dark") {
  const context = await browser.newContext({ colorScheme: theme, viewport: { width: 800, height: 600 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(compose(body, { fonts: false, palettes }).html);
  return { page, context, errors };
}

// The plate's attributes and the contrast of its words on its fill as the page paints them (a canvas resolves any colour syntax to sRGB).
const plateSeen = (p) => {
  const rgb = (c) => { const x = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); x.fillStyle = "#000"; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255); };
  const lum = (c) => { const [r, g, b] = rgb(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
  const s = getComputedStyle(p);
  const [a, b] = [lum(s.color), lum(s.backgroundColor)].sort((m, n) => n - m);
  return { palette: p.getAttribute("data-palette"), theme: p.getAttribute("data-theme"), ratio: (a + 0.05) / (b + 0.05) };
};

test("1: a label cut in a light Beryl scope on a dark Basalt page opens a light Beryl plate, its ink at 4.5:1 or more on the plate's fill", async () => {
  const { page, context, errors } = await open(
    `<main><div class="palette-scope" data-palette="beryl" data-theme="light" style="width:160px;padding:16px;background:var(--basalt-surface-page);color:var(--basalt-text-primary)"><p data-lines="1">A long label that is cut well before it ends</p></div></main>`,
  );
  await page.locator("[data-lines][data-cut]").waitFor();
  await page.keyboard.press("Tab");
  const plate = page.locator(".cell-peek[data-open]");
  await plate.waitFor();
  const seen = await plate.evaluate(plateSeen);
  assert.equal(seen.palette, "beryl");
  assert.equal(seen.theme, "light");
  assert.ok(seen.ratio >= 4.5, `the plate's words are ${seen.ratio.toFixed(2)}:1 on its fill`);
  // The plate opened from a label with no scope of its own takes the page's (no attribute copied).
  await page.keyboard.press("Escape");
  assert.deepEqual(errors, []);
  await context.close();
});

test("1 (fix pass 4): a label cut in a light Beryl primary button on a dark page reads at 4.5:1 or more on its plate, in the plate's own ink", async () => {
  const { page, context, errors } = await open(
    `<main><div class="palette-scope" data-palette="beryl" data-theme="light" style="padding:16px;background:var(--basalt-surface-page);color:var(--basalt-text-primary)"><button type="button" class="btn" data-variant="primary" style="width:140px"><span data-lines="1">A long label that is cut well before it ends</span></button></div></main>`,
  );
  await page.locator("[data-lines][data-cut], .btn [data-lines]").first().waitFor();
  await page.hover(".btn");
  const plate = page.locator(".cell-peek[data-open]");
  await plate.waitFor();
  const seen = await plate.evaluate(plateSeen);
  assert.equal(seen.palette, "beryl");
  assert.equal(seen.theme, "light");
  assert.ok(seen.ratio >= 4.5, `the plate's words are ${seen.ratio.toFixed(2)}:1 on its fill`);
  assert.deepEqual(errors, []);
  await context.close();
});

test("1: a label on the page itself opens a plate with no scope attribute (the page's own)", async () => {
  const { page, context } = await open(`<main><p data-lines="1" style="width:160px">A long label that is cut well before it ends</p></main>`);
  await page.locator("[data-lines][data-cut]").waitFor();
  await page.keyboard.press("Tab");
  const plate = page.locator(".cell-peek[data-open]");
  await plate.waitFor();
  assert.deepEqual(await plate.evaluate((p) => [p.hasAttribute("data-palette"), p.hasAttribute("data-theme")]), [false, false]);
  await context.close();
});

const MENU = `<script type="application/json" data-palette>{"groups":[{"label":"Go","items":[{"label":"Home","href":"#"}]}]}</script>`;

test("2: a click on a scoped trigger with focus on the body keeps the trigger's palette and theme", async () => {
  const { page, context, errors } = await open(`<main><div class="palette-scope" data-palette="beryl" data-theme="light"><button type="button" data-open-palette>Commands</button></div></main>${MENU}`);
  await page.evaluate(() => {
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    document.querySelector("[data-open-palette]").click();
  });
  const scrim = page.locator(".palette-scrim");
  await scrim.waitFor();
  assert.deepEqual(await scrim.evaluate((s) => [s.getAttribute("data-palette"), s.getAttribute("data-theme")]), ["beryl", "light"]);
  assert.deepEqual(errors, []);
  await context.close();
});

test("2: the shortcut takes the scope of the element it fired in, not of another element holding no focus", async () => {
  const { page, context } = await open(
    `<main><div class="palette-scope" data-palette="beryl" data-theme="light"><button type="button" data-open-palette>Commands</button></div><input aria-label="Search" id="plain"></main>${MENU}`,
  );
  await page.locator("#plain").focus();
  await page.keyboard.press("ControlOrMeta+K");
  const scrim = page.locator(".palette-scrim");
  await scrim.waitFor();
  assert.deepEqual(await scrim.evaluate((s) => [s.hasAttribute("data-palette"), s.hasAttribute("data-theme")]), [false, false]);
  await context.close();
});
