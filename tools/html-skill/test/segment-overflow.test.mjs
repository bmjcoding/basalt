// The HTML skill's segment: a control that fits never shows its overflow state; one that does not fit scrolls (as React's, the owner's 29 Nov 2026 report). The
// measure compared rects with a computed padding, so under an ancestor's zoom below 1 a control that fits read as too wide, and one wired while not laid out
// (display: none) read as too wide; the port, once it scrolled, could scroll on the block axis. A page composed from a body, opened in Chromium with overlay and
// with classic scrollbars, at three widths: the control's own width (fits), one pixel short, and 0.7 of it (truly overflows). Synthetic data only (a bakery). Written
// and not run: tests are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let overlay;
let classic;
before(async () => {
  overlay = await launch();
  // Classic scrollbars take room: launched without headless Chromium's --hide-scrollbars and without the overlay setting (see scripts/chromium-launch.mjs).
  classic = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
});
after(async () => { await overlay?.close(); await classic?.close(); });

const BODY = `<main id="main" style="padding: 24px">
  <h1 class="visually-hidden">Bakes</h1>
  <div id="col" style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center">
    <div class="segment" role="group" aria-label="Crust"><button aria-pressed="true">Thin</button><button aria-pressed="false">Deep</button></div>
    <div class="segment" role="group" aria-label="Bake"><button aria-pressed="true">Lightly baked (pale)</button><button aria-pressed="false">Well done</button><button aria-pressed="false">Dark bake with a charred edge</button></div>
    <label><input type="checkbox"> Show the oven times</label>
  </div>
  <div id="later" hidden><div class="segment" role="group" aria-label="Later"><button aria-pressed="true">Rye</button><button aria-pressed="false">Spelt</button></div></div>
  <div style="zoom: 0.8"><div class="segment" role="group" aria-label="Zoomed"><button aria-pressed="true">Rye loaf</button><button aria-pressed="false">Spelt loaf</button><button aria-pressed="false">Wheat loaf</button></div></div>
</main>`;
const html = compose(BODY).html;
const frames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

const state = (page, label) => page.evaluate((name) => {
  const host = document.querySelector(`.segment[aria-label="${name}"]`);
  const port = host.querySelector(".segment-scroll");
  const style = getComputedStyle(port);
  const buttons = [...host.querySelectorAll("button")].map((b) => b.getBoundingClientRect());
  const box = host.getBoundingClientRect();
  return {
    overflow: host.hasAttribute("data-overflow"),
    port: `${style.overflowX} ${style.overflowY}`,
    bars: { vertical: port.offsetWidth - port.clientWidth, horizontal: port.offsetHeight - port.clientHeight },
    inline: port.scrollWidth - port.clientWidth,
    block: port.scrollHeight - port.clientHeight,
    width: box.width,
    lastInside: buttons.at(-1).right <= box.right + 0.5,
  };
}, label);

const setColumn = async (page, width) => {
  await page.evaluate((w) => { document.getElementById("col").style.width = w === null ? "" : `${w}px`; }, width);
  await frames(page);
};

for (const [name, which] of [["overlay scrollbars", () => overlay], ["classic scrollbars", () => classic]]) {
  describe(`the segment's overflow (${name})`, () => {
    test("in a wide flex row neither control is in its overflow state, draws a scrollbar or scrolls", async () => {
      const { page, context, errors } = await openHtml(which(), html, { scheme: "dark", width: 1280 });
      for (const label of ["Crust", "Bake"]) {
        const got = await state(page, label);
        assert.deepEqual({ overflow: got.overflow, port: got.port, bars: got.bars, inline: got.inline, block: got.block, lastInside: got.lastInside },
          { overflow: false, port: "visible visible", bars: { vertical: 0, horizontal: 0 }, inline: 0, block: 0, lastInside: true }, label);
      }
      assert.deepEqual(errors, []);
      await context.close();
    });

    test("at its own width it fits; one pixel short it overflows and scrolls inline only, with no scrollbar; at 0.7 of its width it scrolls to its last button; wide again it fits", async () => {
      const { page, context, errors } = await openHtml(which(), html, { scheme: "dark", width: 1280 });
      const natural = (await state(page, "Bake")).width;
      await setColumn(page, natural);
      const fits = await state(page, "Bake");
      assert.equal(fits.overflow, false, "fits at its own width");
      assert.equal(fits.port, "visible visible");

      await setColumn(page, natural - 1);
      const short = await state(page, "Bake");
      assert.equal(short.overflow, true, "one pixel short overflows");
      assert.equal(short.port, "auto hidden", "scrolls inline, never on the block axis");
      assert.deepEqual(short.bars, { vertical: 0, horizontal: 0 }, "no scrollbar drawn");
      assert.ok(short.inline >= 1, `it scrolls inline: ${short.inline}`);
      assert.equal(short.block, 0);

      // 0.7 of its width still overflows (about 310 of 440px) and leaves room for the last button, about 206px, with the 24px scroll margin on each side (revealIn
      // keeps an item clear of both fades; at half, about 220px, the last button plus 48 would not fit and its start would win, leaving its end past the port).
      await setColumn(page, Math.round(natural * 0.7));
      await page.locator('.segment[aria-label="Bake"] button').last().focus({ focusVisible: true });
      await frames(page);
      const last = await page.evaluate(() => {
        const port = document.querySelector('.segment[aria-label="Bake"] .segment-scroll').getBoundingClientRect();
        const at = document.activeElement.getBoundingClientRect();
        return at.left >= port.left - 0.5 && at.right <= port.right + 0.5;
      });
      assert.equal(last, true, "the last button is brought into view");

      await setColumn(page, null);
      const wide = await state(page, "Bake");
      assert.equal(wide.overflow, false, "wide again, it fits");
      assert.deepEqual(wide.bars, { vertical: 0, horizontal: 0 });
      assert.deepEqual(errors, []);
      await context.close();
    });

    test("under an ancestor's zoom of 0.8 a control that fits is not in its overflow state", async () => {
      const { page, context } = await openHtml(which(), html, { scheme: "dark", width: 1280 });
      assert.equal((await state(page, "Zoomed")).overflow, false);
      await context.close();
    });

    test("wired while hidden it is not in its overflow state, and shown it fits", async () => {
      const { page, context } = await openHtml(which(), html, { scheme: "dark", width: 1280 });
      assert.equal(await page.evaluate(() => document.querySelector('.segment[aria-label="Later"]').hasAttribute("data-overflow")), false, "hidden");
      await page.evaluate(() => { document.getElementById("later").hidden = false; });
      await frames(page);
      const got = await state(page, "Later");
      assert.equal(got.overflow, false, "shown");
      assert.equal(got.port, "visible visible");
      await context.close();
    });
  });
}
