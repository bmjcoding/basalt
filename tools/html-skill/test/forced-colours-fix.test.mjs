// Forced-colours fixes on main in the HTML skill (the T10 decider's ruling 1, build-answers.md section 1), as React's: a checked filter chip and option
// chip keep Highlight through a press and ring in Highlight; the file field's icon takes the system colour of the text beside it, GrayText when
// disabled; a pressed toggle rings in Highlight, a latched ghost one hung at an edge at +2 or as a HighlightText band at -2; a checked chip that is disabled or
// unavailable is GrayText on Canvas; the palette choice's chosen word rings at +2 in Highlight, and at -2 in HighlightText while its track scrolls. Composed pages in Chromium, both themes. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { compose, loadPalettes } from "../../../.agent/skills/basalt-html/compose.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..", "..");

let browser;
before(async () => { browser = await chromium.launch(launchOptions()); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
async function open(body, theme, options = {}) {
  const context = await browser.newContext({ forcedColors: "active", colorScheme: theme, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const html = compose(`<main style="background: Canvas">${body}</main>`, { fonts: false, ...options }).html.replace("<html", `<html data-theme="${theme}"`);
  await page.route("https://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("https://basalt.test/");
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return { page, context };
}
const system = (page, keyword) => page.evaluate((k) => {
  const i = document.createElement("i");
  i.style.cssText = `forced-color-adjust: none; color: ${k}`;
  document.body.append(i);
  const v = getComputedStyle(i).color;
  i.remove();
  return v;
}, keyword);
const paint = (page, selector) => page.locator(selector).first().evaluate((n) => {
  const s = getComputedStyle(n);
  return { bg: s.backgroundColor, colour: s.color, border: s.borderTopColor, outline: s.outlineColor, outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineOffset: s.outlineOffset, shadow: s.boxShadow, focusVisible: n.matches(":focus-visible"), parent: getComputedStyle(n.parentElement).color };
});
const settle = (page) => page.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))));

const chip = (name, value, label, extra = "") => `<label class="option-chip"><input class="option-chip-input" type="radio" name="${name}" value="${value}" ${extra}><span class="option-chip-seat" aria-hidden="true"><span data-glyph="check"></span></span><span>${label}</span></label>`;
const edge = (id, side, start, end, dir = "ltr") => `<div dir="${dir}" style="display: flex; justify-content: ${side === "start" ? "flex-start" : "flex-end"}; padding-inline: 44px; --basalt-edge-room-start: ${start}px; --basalt-edge-room-end: ${end}px"><button class="btn" data-variant="ghost" data-edge="${side}" id="${id}" aria-pressed="true">Pause</button></div>`;
const BODY = `
  <div class="filter" data-label="Status"><label><input type="checkbox" value="passed" checked> Passed</label><label><input type="checkbox" value="failed"> Failed</label><label><input type="checkbox" value="held" checked disabled> Held</label></div>
  <fieldset class="option-chips"><legend class="option-chips-legend">Flavour</legend><div class="option-chips-list">${chip("f", "v", "Vanilla", "checked")}${chip("f", "c", "Chocolate")}</div></fieldset>
  <fieldset class="option-chips"><legend class="option-chips-legend">Size</legend><div class="option-chips-list">${chip("s", "l", "Large", "checked disabled")}</div></fieldset>
  <fieldset class="option-chips"><legend class="option-chips-legend">Finish</legend><div class="option-chips-list">${chip("u", "m", "Matte", 'checked aria-disabled="true"')}${chip("u", "g", "Gloss")}</div></fieldset>
  <div id="on" class="field"><label for="photo">Photo</label><span class="file-field"><input type="file" id="photo" name="photo"></span></div>
  <div id="off" class="field"><label for="photo-off">Photo</label><span class="file-field"><input type="file" id="photo-off" name="photo" disabled></span></div>
  <button class="btn" id="held" aria-pressed="true">Pause</button>
  <div style="width: 600px">${edge("start-in", "start", 0, 44)}${edge("start-out", "start", 44, 0)}${edge("end-in", "end", 44, 0)}${edge("end-out", "end", 0, 44)}${edge("rtl-in", "start", 0, 44, "rtl")}${edge("rtl-out", "start", 44, 0, "rtl")}</div>`;

const focusByKeys = async (page, selector) => {
  await page.keyboard.press("Shift");
  await page.locator(selector).first().focus();
  await settle(page);
};
const canvasOf = (page) => page.evaluate(() => { const i = document.createElement("i"); i.style.cssText = "forced-color-adjust: none; background-color: Canvas"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; });
/** The first opaque background at or above the element: what it is seen on. */
const ground = (page, selector) => page.locator(selector).first().evaluate((n) => { let e = n; while (e && getComputedStyle(e).backgroundColor === "rgba(0, 0, 0, 0)") e = e.parentElement; return e ? getComputedStyle(e).backgroundColor : ""; });

describe("skill, forced colours: a checked chip rings in Highlight and keeps Highlight through a press", () => {
  for (const theme of THEMES) {
    for (const [box, input] of [[".chip:has(> .chip-input:checked:not(:disabled))", ".chip-input:checked:not(:disabled)"], ['.option-chip:has(> .option-chip-input[name="f"]:checked)', '.option-chip-input[name="f"]:checked']]) {
      test(`${theme}: ${box}`, async () => {
        const { page, context } = await open(BODY, theme);
        const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
        // The ring first, before any press: releasing a press on a filter chip would uncheck it.
        await focusByKeys(page, input);
        assert.ok(await page.locator(input).first().evaluate((n) => n.matches(":focus-visible")), `${theme} ${input}: :focus-visible`);
        const ring = await paint(page, box);
        assert.equal(ring.outlineStyle, "solid", `${theme} ${box}: a drawn outline`);
        assert.equal(ring.outlineWidth, "2px", `${theme} ${box}: the focus width`);
        assert.equal(ring.outline, highlight, `${theme} ${box}: the ring is Highlight`);
        await page.locator(input).first().evaluate((n) => n.blur());
        const rect = await page.locator(box).first().boundingBox();
        await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
        await page.mouse.down();
        await settle(page);
        const pressed = await paint(page, box);
        assert.equal(pressed.bg, highlight, `${theme} ${box}: Highlight while pressed`);
        assert.equal(pressed.border, highlight, `${theme} ${box}: a Highlight border while pressed`);
        assert.equal(pressed.colour, text, `${theme} ${box}: HighlightText while pressed`);
        await context.close();
      });
    }

    test(`${theme}: a checked chip that is disabled, and a checked option chip that is disabled or unavailable, are GrayText on Canvas with their check`, async () => {
      const { page, context } = await open(BODY, theme);
      const [gray, canvas] = [await system(page, "GrayText"), await canvasOf(page)];
      for (const [box, label] of [
        [".chip:has(> .chip-input:checked:disabled)", ".chip-label"],
        [".option-chip:has(> .option-chip-input:checked:disabled)", ":scope > span:last-child"],
        ['.option-chip:has(> .option-chip-input[aria-disabled="true"]:checked)', ":scope > span:last-child"],
      ]) {
        assert.equal(await page.locator(box).count(), 1, `${box}: drawn`);
        assert.equal(await ground(page, box), canvas, `${theme} ${box}: on Canvas, no Highlight fill`);
        const p = await paint(page, box);
        assert.equal(p.border, gray, `${theme} ${box}: a GrayText border`);
        assert.equal(await page.locator(box).first().evaluate((n, s) => getComputedStyle(n.querySelector(s)).color, label), gray, `${theme} ${box}: a GrayText label`);
        const checks = await page.locator(`${box} svg`).evaluateAll((all) => all.map((n) => ({ colour: getComputedStyle(n).color, opacity: getComputedStyle(n).opacity, width: n.getBoundingClientRect().width })));
        const shown = checks.filter((c) => c.opacity === "1" && c.width > 0);
        assert.ok(shown.length >= 1, `${theme} ${box}: its check is drawn`);
        for (const c of shown) assert.equal(c.colour, gray, `${theme} ${box}: its check is GrayText`);
      }
      // The unavailable one is still reached by the keys, and keeps its Highlight ring.
      await focusByKeys(page, '.option-chip-input[aria-disabled="true"]');
      const ring = await paint(page, '.option-chip:has(> .option-chip-input[aria-disabled="true"])');
      assert.equal(ring.outlineStyle, "solid");
      assert.equal(ring.outlineWidth, "2px");
      assert.equal(ring.outline, await system(page, "Highlight"), `${theme}: the unavailable chosen chip's ring`);
      await context.close();
    });

    test(`${theme}: the file field's icon inherits, GrayText when disabled; a pressed toggle rings in Highlight`, async () => {
      const { page, context } = await open(BODY, theme);
      const on = await paint(page, "#on .file-field-face > svg");
      assert.equal(on.colour, on.parent, `${theme}: the icon is the colour of the text beside it`);
      assert.equal((await paint(page, "#off .file-field-face > svg")).colour, await system(page, "GrayText"), `${theme}: GrayText when disabled`);
      await focusByKeys(page, "#held");
      const p = await paint(page, "#held");
      assert.ok(p.focusVisible, `${theme} held: :focus-visible`);
      assert.equal(p.outlineStyle, "solid");
      assert.equal(p.outlineWidth, "2px");
      assert.equal(p.outline, await system(page, "Highlight"));
      await context.close();
    });

    test(`${theme}: a latched ghost toggle hung at an edge: +2 a Highlight outline and no band, -2 a HighlightText band and no outline; start, end, right to left`, async () => {
      const { page, context } = await open(BODY, theme);
      const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
      for (const id of ["start-out", "end-out", "rtl-out"]) {
        await focusByKeys(page, `#${id}`);
        const p = await paint(page, `#${id}`);
        assert.ok(p.focusVisible, `${theme} ${id}: :focus-visible`);
        assert.equal(p.outlineStyle, "solid", `${theme} ${id}: a drawn outline`);
        assert.equal(p.outlineWidth, "2px", `${theme} ${id}: the focus width`);
        assert.equal(p.outlineOffset, "2px", `${theme} ${id}: outside`);
        assert.equal(p.outline, highlight, `${theme} ${id}: Highlight`);
        assert.ok(p.shadow === "none" || /\b0px 0px 0px 0px\b/.test(p.shadow), `${theme} ${id}: no band (${p.shadow})`);
      }
      for (const id of ["start-in", "end-in", "rtl-in"]) {
        await focusByKeys(page, `#${id}`);
        const p = await paint(page, `#${id}`);
        assert.ok(p.focusVisible, `${theme} ${id}: :focus-visible`);
        assert.equal(p.outlineOffset, "-2px", `${theme} ${id}: inside`);
        assert.equal(p.outlineWidth, "0px", `${theme} ${id}: no outline on the fill`);
        assert.ok(p.shadow.includes(text) && p.shadow.includes("inset") && /\b2px\b/.test(p.shadow), `${theme} ${id}: a 2px HighlightText band (${p.shadow})`);
      }
      await context.close();
    });

    test(`${theme}: the palette choice's chosen word rings at +2 in Highlight when its track fits, and at -2 in HighlightText while it scrolls`, async () => {
      const palettes = await loadPalettes(["basalt", path.join(root, "packages", "tokens", "test", "palettes", "beryl.mjs"), path.join(root, "packages", "tokens", "test", "palettes", "ochre.mjs")], { url: false });
      const choice = (id, width) => `<div style="width: ${width}px"><div class="palette-choice" id="${id}"><span class="palette-choice-label" id="${id}-l">Palette</span><div class="segment" role="radiogroup" aria-labelledby="${id}-l"><button type="button" role="radio" data-value="basalt"><span data-label="Basalt">Basalt</span></button><button type="button" role="radio" data-value="beryl"><span data-label="Beryl">Beryl</span></button><button type="button" role="radio" data-value="ochre"><span data-label="Ochre">Ochre</span></button></div></div></div>`;
      const { page, context } = await open(`${choice("wide", 600)}${choice("narrow", 96)}`, theme, { palettes });
      const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
      assert.equal(await page.locator("#wide .segment").getAttribute("data-overflow"), null, "the wide track fits");
      assert.notEqual(await page.locator("#narrow .segment").getAttribute("data-overflow"), null, "the narrow track scrolls");
      for (const [id, colour, offset] of [["wide", highlight, "2px"], ["narrow", text, "-2px"]]) {
        const chosen = `#${id} button:is([aria-checked="true"], [aria-pressed="true"])`;
        assert.equal(await page.locator(chosen).count(), 1, `${id}: one chosen word`);
        await focusByKeys(page, chosen);
        const p = await paint(page, chosen);
        assert.ok(p.focusVisible, `${theme} ${id}: :focus-visible`);
        assert.equal(p.outlineStyle, "solid", `${theme} ${id}: a drawn outline`);
        assert.equal(p.outlineWidth, "2px", `${theme} ${id}: the focus width`);
        assert.equal(p.outlineOffset, offset, `${theme} ${id}: the offset`);
        assert.equal(p.outline, colour, `${theme} ${id}: the colour`);
      }
      await context.close();
    });
  }
});
