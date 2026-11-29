// Forced-colours fixes on main in the HTML skill (the T10 decider's ruling 1, build-answers.md section 1), as React's: a checked filter chip and option
// chip keep Highlight through a press and ring in Highlight; the file field's icon takes the system colour of the text beside it, GrayText when
// disabled; a pressed toggle rings in Highlight. Composed pages in Chromium, both themes. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";

let browser;
before(async () => { browser = await chromium.launch(launchOptions()); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
async function open(body, theme) {
  const context = await browser.newContext({ forcedColors: "active", colorScheme: theme, viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const html = compose(`<main>${body}</main>`, { fonts: false }).html.replace("<html", `<html data-theme="${theme}"`);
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

const BODY = `
  <div class="filter" data-label="Status"><label><input type="checkbox" value="passed" checked> Passed</label><label><input type="checkbox" value="failed"> Failed</label><label><input type="checkbox" value="held" checked disabled> Held</label></div>
  <fieldset class="option-chips"><legend class="option-chips-legend">Flavour</legend><div class="option-chips-list"><label class="option-chip"><input class="option-chip-input" type="radio" name="f" value="v" checked><span class="option-chip-seat" aria-hidden="true"><span data-glyph="check"></span></span><span>Vanilla</span></label><label class="option-chip"><input class="option-chip-input" type="radio" name="f" value="c"><span class="option-chip-seat" aria-hidden="true"><span data-glyph="check"></span></span><span>Chocolate</span></label></div></fieldset>
  <fieldset class="option-chips"><legend class="option-chips-legend">Size</legend><div class="option-chips-list"><label class="option-chip"><input class="option-chip-input" type="radio" name="s" value="l" checked disabled><span class="option-chip-seat" aria-hidden="true"><span data-glyph="check"></span></span><span>Large</span></label></div></fieldset>
  <div id="on" class="field"><label for="photo">Photo</label><span class="file-field"><input type="file" id="photo" name="photo"></span></div>
  <div id="off" class="field"><label for="photo-off">Photo</label><span class="file-field"><input type="file" id="photo-off" name="photo" disabled></span></div>
  <button class="btn" id="held" aria-pressed="true">Pause</button>
  <div style="display: flex; padding-inline: 12px; --basalt-edge-room: 0px"><button class="btn" data-variant="ghost" data-edge="start" id="inset" aria-pressed="true">Pause</button></div>
  <div style="display: flex; padding-inline: 44px; --basalt-edge-room: 44px"><button class="btn" data-variant="ghost" data-edge="start" id="outset" aria-pressed="true">Pause</button></div>`;

const focusByKeys = async (page, selector) => {
  await page.keyboard.press("Shift");
  await page.locator(selector).first().focus();
  await settle(page);
};

describe("skill, forced colours: a checked chip rings in Highlight and keeps Highlight through a press", () => {
  for (const theme of THEMES) {
    for (const [chip, input] of [[".chip:has(> .chip-input:checked:not(:disabled))", ".chip-input:checked:not(:disabled)"], [".option-chip:has(> .option-chip-input:checked:not(:disabled))", ".option-chip-input:checked:not(:disabled)"]]) {
      test(`${theme}: ${chip}`, async () => {
        const { page, context } = await open(BODY, theme);
        const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
        // The ring first, before any press: releasing a press on a filter chip would uncheck it.
        await focusByKeys(page, input);
        assert.ok(await page.locator(input).first().evaluate((n) => n.matches(":focus-visible")), `${theme} ${input}: :focus-visible`);
        const ring = await paint(page, chip);
        assert.equal(ring.outlineStyle, "solid", `${theme} ${chip}: a drawn outline`);
        assert.equal(ring.outlineWidth, "2px", `${theme} ${chip}: the focus width`);
        assert.equal(ring.outline, highlight, `${theme} ${chip}: the ring is Highlight`);
        await page.locator(input).first().evaluate((n) => n.blur());
        const box = await page.locator(chip).first().boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await settle(page);
        const pressed = await paint(page, chip);
        assert.equal(pressed.bg, highlight, `${theme} ${chip}: Highlight while pressed`);
        assert.equal(pressed.border, highlight, `${theme} ${chip}: a Highlight border while pressed`);
        assert.equal(pressed.colour, text, `${theme} ${chip}: HighlightText while pressed`);
        await context.close();
      });
    }

    test(`${theme}: a checked chip and option chip that are disabled are GrayText on Canvas`, async () => {
      const { page, context } = await open(BODY, theme);
      const gray = await system(page, "GrayText");
      for (const chip of [".chip:has(> .chip-input:checked:disabled)", ".option-chip:has(> .option-chip-input:checked:disabled)"]) {
        const p = await paint(page, chip);
        assert.notEqual(p.bg, await page.evaluate(() => { const i = document.createElement("i"); i.style.cssText = "forced-color-adjust: none; background-color: Highlight"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; }), `${theme} ${chip}: no Highlight fill`);
        assert.equal(p.colour, gray, `${theme} ${chip}: GrayText`);
        for (const c of await page.locator(`${chip} svg`).evaluateAll((all) => all.map((n) => getComputedStyle(n).color))) assert.equal(c, gray, `${theme} ${chip}: its check is GrayText`);
      }
      await context.close();
    });

    test(`${theme}: the file field's icon inherits, GrayText when disabled; a pressed toggle rings in Highlight, at +2 and at -2`, async () => {
      const { page, context } = await open(BODY, theme);
      const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
      const on = await paint(page, "#on .file-field-face > svg");
      assert.equal(on.colour, on.parent, `${theme}: the icon is the colour of the text beside it`);
      assert.equal((await paint(page, "#off .file-field-face > svg")).colour, await system(page, "GrayText"), `${theme}: GrayText when disabled`);
      for (const id of ["held", "outset"]) {
        await focusByKeys(page, `#${id}`);
        const p = await paint(page, `#${id}`);
        assert.ok(p.focusVisible, `${theme} ${id}: :focus-visible`);
        assert.equal(p.outlineStyle, "solid", `${theme} ${id}: a drawn outline`);
        assert.equal(p.outlineWidth, "2px", `${theme} ${id}: the focus width`);
        assert.equal(p.outline, highlight, `${theme} ${id}: Highlight`);
      }
      await focusByKeys(page, "#inset");
      const inset = await paint(page, "#inset");
      assert.ok(inset.focusVisible, `${theme} inset: :focus-visible`);
      assert.equal(inset.outlineOffset, "-2px", `${theme} inset: the ring is inside`);
      assert.equal(inset.outlineWidth, "0px", `${theme} inset: no outline on the fill`);
      assert.ok(inset.shadow.includes(text) && inset.shadow.includes("inset") && /\b2px\b/.test(inset.shadow), `${theme} inset: a 2px HighlightText band (${inset.shadow})`);
      await context.close();
    });
  }
});
