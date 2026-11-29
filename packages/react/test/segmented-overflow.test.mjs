// A SegmentedControl that fits never shows its overflow state; one that does not fit scrolls (the owner, 29 Nov 2026: two controls in a wide flex row drew a
// scrollbar at their end). Found: the measure compared rects (the page's pixels) with a computed padding (the control's own), so under an ancestor's zoom below 1
// a control that fits read as too wide; a control mounted while not laid out (display: none) read as too wide (every rect 0, the padding alone); and a label's
// unseen 600 copy hung 8px below the track, which the port, once it scrolled, scrolled on the block axis too and could draw a classic scrollbar for. Driven in
// Chromium against the built package, with overlay and with classic scrollbars, in the owner's layout (a flex row that wraps) at three widths: the control's
// own width (fits), one pixel short, and 0.7 of it (truly overflows). Synthetic data (a bakery). Written and not run: tests are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { fixturePage, launch, settle } from "./support.mjs";

let overlay;
let classic;
before(async () => {
  overlay = await launch();
  // Classic scrollbars take room: launched without headless Chromium's --hide-scrollbars and without the overlay setting (see scripts/chromium-launch.mjs).
  classic = await chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
});
after(async () => { await overlay?.close(); await classic?.close(); });

const ROW = `
function App() {
  return <div>
    <div id="col" style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "center" }}>
      <B.SegmentedControl aria-label="Crust" defaultValue="thin"><B.Segment value="thin">Thin</B.Segment><B.Segment value="deep">Deep</B.Segment></B.SegmentedControl>
      <B.SegmentedControl aria-label="Bake" defaultValue="light"><B.Segment value="light">Lightly baked (pale)</B.Segment><B.Segment value="well">Well done</B.Segment><B.Segment value="dark">Dark bake with a charred edge</B.Segment></B.SegmentedControl>
      <label><input type="checkbox" /> Show the oven times</label>
    </div>
    <div id="later" hidden><B.SegmentedControl aria-label="Later" defaultValue="rye"><B.Segment value="rye">Rye</B.Segment><B.Segment value="spelt">Spelt</B.Segment></B.SegmentedControl></div>
    <div id="zoomed" style={{ zoom: 0.8 }}><B.SegmentedControl aria-label="Zoomed" defaultValue="rye"><B.Segment value="rye">Rye loaf</B.Segment><B.Segment value="spelt">Spelt loaf</B.Segment><B.Segment value="wheat">Wheat loaf</B.Segment></B.SegmentedControl></div>
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

const open = async (browser, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, ROW, { theme, standards: true, viewport: { width: 1280, height: 600 } });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; font-family: var(--basalt-font-family-sans); }" });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  return { page, errors };
};

/** The control's state: data-overflow, its overflow, whether its port draws a scrollbar on either axis, and how far the port scrolls on each. */
const state = (page, label) => page.evaluate((name) => {
  const host = document.querySelector(`.basalt-segmented[aria-label="${name}"]`);
  const port = host.querySelector(".basalt-segmented-scroll");
  const style = getComputedStyle(port);
  const segments = [...host.querySelectorAll(".basalt-segment")].map((s) => s.getBoundingClientRect());
  const box = host.getBoundingClientRect();
  return {
    overflow: host.hasAttribute("data-overflow"),
    port: `${style.overflowX} ${style.overflowY}`,
    bars: { vertical: port.offsetWidth - port.clientWidth, horizontal: port.offsetHeight - port.clientHeight },
    inline: port.scrollWidth - port.clientWidth,
    block: port.scrollHeight - port.clientHeight,
    width: box.width,
    lastInside: segments.at(-1).right <= box.right + 0.5,
  };
}, label);

const setColumn = async (page, width) => {
  await page.evaluate((w) => { document.getElementById("col").style.width = w === null ? "" : `${w}px`; }, width);
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
};

for (const [name, which] of [["overlay scrollbars", () => overlay], ["classic scrollbars", () => classic]]) {
  describe(`SegmentedControl overflow (${name})`, () => {
    test("in a wide flex row neither control is in its overflow state, draws a scrollbar or scrolls; each is as wide as its segments", async () => {
      const { page, errors } = await open(which());
      for (const label of ["Crust", "Bake"]) {
        const got = await state(page, label);
        assert.deepEqual({ overflow: got.overflow, port: got.port, bars: got.bars, inline: got.inline, block: got.block, lastInside: got.lastInside },
          { overflow: false, port: "visible visible", bars: { vertical: 0, horizontal: 0 }, inline: 0, block: 0, lastInside: true }, label);
      }
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("at its own width it fits; one pixel short it overflows and scrolls inline only, with no scrollbar; at 0.7 of its width it scrolls to its last segment; wide again it fits", async () => {
      const { page, errors } = await open(which());
      const natural = (await state(page, "Bake")).width;
      await setColumn(page, natural);
      const fits = await state(page, "Bake");
      assert.equal(fits.overflow, false, "fits at its own width");
      assert.equal(fits.port, "visible visible");
      assert.ok(Math.abs(fits.width - natural) < 0.01, `the same width: ${fits.width} against ${natural}`);

      await setColumn(page, natural - 1);
      const short = await state(page, "Bake");
      assert.equal(short.overflow, true, "one pixel short overflows");
      assert.equal(short.port, "auto hidden", "scrolls inline, never on the block axis");
      assert.deepEqual(short.bars, { vertical: 0, horizontal: 0 }, "no scrollbar drawn");
      assert.ok(short.inline >= 1, `it scrolls inline: ${short.inline}`);
      assert.equal(short.block, 0, "nothing hangs below the track");

      // 0.7 of its width still overflows (about 310 of 440px) and leaves room for the last segment, about 206px, with the 24px scroll margin on each side (revealIn
      // keeps an item clear of both fades; at half, about 220px, the last segment plus 48 would not fit and its start would win, leaving its end past the port).
      await setColumn(page, Math.round(natural * 0.7));
      const narrow = await state(page, "Bake");
      assert.equal(narrow.overflow, true);
      assert.deepEqual(narrow.bars, { vertical: 0, horizontal: 0 });
      assert.equal(narrow.block, 0);
      await page.locator('.basalt-segmented[aria-label="Bake"] .basalt-segment').first().focus({ focusVisible: true });
      await page.keyboard.press("End");
      await settle(page);
      const last = await page.evaluate(() => {
        const port = document.querySelector('.basalt-segmented[aria-label="Bake"] .basalt-segmented-scroll').getBoundingClientRect();
        const at = document.activeElement.getBoundingClientRect();
        return { name: document.activeElement.textContent, inside: at.left >= port.left - 0.5 && at.right <= port.right + 0.5 };
      });
      assert.deepEqual(last, { name: "Dark bake with a charred edge", inside: true });

      await setColumn(page, null);
      const wide = await state(page, "Bake");
      assert.equal(wide.overflow, false, "wide again, it fits");
      assert.equal(wide.port, "visible visible");
      assert.deepEqual(wide.bars, { vertical: 0, horizontal: 0 });
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("under an ancestor's zoom of 0.8 a control that fits is not in its overflow state", async () => {
      const { page } = await open(which());
      const got = await state(page, "Zoomed");
      assert.equal(got.overflow, false);
      assert.deepEqual(got.bars, { vertical: 0, horizontal: 0 });
      await page.close();
    });

    test("mounted while hidden it is not in its overflow state, and shown it fits", async () => {
      const { page } = await open(which());
      assert.equal(await page.evaluate(() => document.querySelector('.basalt-segmented[aria-label="Later"]').hasAttribute("data-overflow")), false, "hidden");
      await page.evaluate(() => { document.getElementById("later").hidden = false; });
      await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
      const got = await state(page, "Later");
      assert.equal(got.overflow, false, "shown");
      assert.equal(got.port, "visible visible");
      await page.close();
    });
  });
}

describe("the label's unseen 600 copy in a segment", () => {
  test("keeps the segment as wide as its label at 600 and hangs nothing below the label, chosen or not", async () => {
    const { page } = await open(overlay);
    const got = await page.evaluate(() => [...document.querySelectorAll('.basalt-segmented[aria-label="Bake"] .basalt-segment')].map((segment) => {
      const label = segment.querySelector("[data-label]");
      const copy = getComputedStyle(label, "::after");
      return { pressed: segment.hasAttribute("data-pressed"), height: copy.height, below: label.scrollHeight - label.clientHeight };
    }));
    for (const one of got) assert.deepEqual({ height: one.height, below: one.below }, { height: "0px", below: 0 }, JSON.stringify(one));
    // Choosing another segment moves nothing: each segment already holds its label's 600 width.
    const before = await page.evaluate(() => [...document.querySelectorAll('.basalt-segmented[aria-label="Bake"] .basalt-segment')].map((s) => s.getBoundingClientRect().width));
    await page.locator('.basalt-segmented[aria-label="Bake"] .basalt-segment').nth(2).click();
    await settle(page);
    const after_ = await page.evaluate(() => [...document.querySelectorAll('.basalt-segmented[aria-label="Bake"] .basalt-segment')].map((s) => s.getBoundingClientRect().width));
    assert.deepEqual(after_, before);
    await page.close();
  });
});
