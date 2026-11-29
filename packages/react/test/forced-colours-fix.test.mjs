// Forced-colours fixes on main (the T10 decider's ruling 1, build-answers.md section 1): every reader here painted an author colour in forced colours
// on the plain page. Heatmap levels 1 to 3 stand on Canvas; FileInput's icon and SearchField's glyph take the system colour of the text beside them
// (GrayText when disabled); the current page keeps Highlight, HighlightText and its Highlight border through hover and press; a checked option chip,
// filter chip and switch row keep Highlight through hover and press and ring in Highlight; a pressed toggle rings in Highlight.
// Driven in Chromium against the built package with the real stylesheet, in both themes. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const render = (jsx) => `createRoot(document.getElementById("root")).render(<>${jsx}</>);`;
const open = async (jsx, theme) => {
  const { page, errors } = await fixturePage(browser, render(jsx), { viewport: { width: 1280, height: 900 }, theme, forcedColors: "active" });
  await settle(page);
  return { page, errors };
};

/** A system colour keyword as this page resolves it. */
const system = (page, keyword) => page.evaluate((k) => {
  const i = document.createElement("i");
  i.style.cssText = `forced-color-adjust: none; color: ${k}`;
  document.body.append(i);
  const v = getComputedStyle(i).color;
  i.remove();
  return v;
}, keyword);
/** The computed paint of the first element matching `selector`. */
const paint = (page, selector) => page.locator(selector).first().evaluate((n) => {
  const s = getComputedStyle(n);
  return { bg: s.backgroundColor, colour: s.color, border: s.borderTopColor, outline: s.outlineColor, parent: getComputedStyle(n.parentElement).color };
});
const press = async (page, selector) => {
  const box = await page.locator(selector).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await settle(page);
};
const ringByKeys = async (page, selector) => {
  await page.keyboard.press("Shift");
  await page.locator(selector).first().focus();
  await settle(page);
};

describe("forced colours: the heatmap's levels 1 to 3 stand on Canvas", () => {
  const days = "Array.from({ length: 70 }, (_, i) => ({ date: new Date(Date.UTC(2025, 10, 27) + i * 86400000).toISOString().slice(0, 10), value: i % 9 }))";
  for (const theme of THEMES) {
    test(`${theme}: cells and key swatches at 1 to 3 are Canvas, 4 is CanvasText`, async () => {
      const { page } = await open(`<B.Heatmap title="Batches a day" summary="Batches baked each day." format={(v) => \`\${v} batches\`} days={${days}} />`, theme);
      const canvas = await page.evaluate(() => { const i = document.createElement("i"); i.style.cssText = "forced-color-adjust: none; background-color: Canvas"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; });
      const ink = await page.evaluate(() => { const i = document.createElement("i"); i.style.cssText = "forced-color-adjust: none; background-color: CanvasText"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; });
      for (const kind of ["cell", "swatch"]) {
        for (const level of ["1", "2", "3"]) {
          const fills = await page.locator(`.basalt-heatmap-${kind}[data-level="${level}"]`).evaluateAll((all) => all.map((n) => getComputedStyle(n).backgroundColor));
          assert.ok(fills.length, `${kind} ${level}: drawn`);
          for (const fill of fills) assert.equal(fill, canvas, `${theme} ${kind} level ${level}: Canvas`);
        }
        const four = await page.locator(`.basalt-heatmap-${kind}[data-level="4"]`).evaluateAll((all) => all.map((n) => getComputedStyle(n).backgroundColor));
        for (const fill of four) assert.equal(fill, ink, `${theme} ${kind} level 4: CanvasText, unchanged`);
      }
      await page.close();
    });
  }
});

describe("forced colours: a field's icon is the system colour of its text", () => {
  for (const theme of THEMES) {
    test(`${theme}: FileInput's icon and SearchField's glyph inherit, and are GrayText when disabled`, async () => {
      const { page } = await open(`<div id="on"><B.Field label="Photo"><B.FileInput name="photo" /></B.Field><B.SearchField label="Search" value="" onValueChange={() => {}} /></div>
        <div id="off"><B.Field label="Photo" disabled><B.FileInput name="photo" /></B.Field><B.SearchField label="Search" value="" onValueChange={() => {}} disabled /></div>`, theme);
      const gray = await system(page, "GrayText");
      for (const selector of [".basalt-file-input-face > .basalt-icon", ".basalt-search-box-glyph"]) {
        const on = await paint(page, `#on ${selector}`);
        assert.equal(on.colour, on.parent, `${theme} ${selector}: the colour of the text beside it`);
        assert.equal((await paint(page, `#off ${selector}`)).colour, gray, `${theme} ${selector}: GrayText when disabled`);
      }
      await page.close();
    });
  }
});

describe("forced colours: the current page keeps Highlight through hover and press", () => {
  for (const theme of THEMES) {
    for (const [form, jsx] of [["buttons", `<B.Pagination page={3} pageCount={7} onPageChange={() => {}} />`], ["links", `<B.Pagination page={3} pageCount={7} hrefForPage={(n) => "#p" + n} />`]]) {
      test(`${theme}, ${form}: Highlight, HighlightText and a Highlight border at rest, hovered and pressed`, async () => {
        const { page } = await open(jsx, theme);
        const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
        const current = '.basalt-pagination-pages [aria-current="page"]';
        const check = async (state) => {
          const p = await paint(page, current);
          assert.equal(p.bg, highlight, `${theme} ${form} ${state}: Highlight fill`);
          assert.equal(p.colour, text, `${theme} ${form} ${state}: HighlightText`);
          assert.equal(p.border, highlight, `${theme} ${form} ${state}: Highlight border`);
        };
        await check("rest");
        await page.hover(current);
        await settle(page);
        await check("hovered");
        await press(page, current);
        await check("pressed");
        await page.mouse.up();
        await page.close();
      });
    }
  }
});

describe("forced colours: a checked chip keeps Highlight through hover and press, and rings in Highlight", () => {
  const OPTIONS = `[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }, { value: "c", label: "Gamma" }]`;
  const JSX = `<div style={{ display: "grid", gap: 24, padding: 24, width: 480 }}>
    <B.OptionChips legend="Flavour" options={${OPTIONS}} defaultValue="a" />
    <B.MultiSelect label="Carrier" options={${OPTIONS}} defaultValue={["a"]} />
    <B.SwitchRowGroup aria-label="Sources" defaultValue={["a"]}><B.SwitchRow value="a" kind="Kind">Alpha</B.SwitchRow><B.SwitchRow value="b" kind="Kind">Beta</B.SwitchRow></B.SwitchRowGroup>
    <B.Button id="held" pressed>Pause</B.Button><B.Button id="held-ghost" variant="ghost" pressed>Pause</B.Button>
  </div>`;
  for (const theme of THEMES) {
    for (const selector of [".basalt-option-chip[data-checked]", ".basalt-chip[data-checked]", ".basalt-switch-row[data-checked]"]) {
      test(`${theme}: ${selector} is Highlight with a Highlight border at rest, hovered and pressed, and its ring is Highlight`, async () => {
        const { page } = await open(JSX, theme);
        const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
        const check = async (state) => {
          const p = await paint(page, selector);
          assert.equal(p.bg, highlight, `${theme} ${selector} ${state}: Highlight fill`);
          assert.equal(p.border, highlight, `${theme} ${selector} ${state}: Highlight border`);
          assert.equal(p.colour, text, `${theme} ${selector} ${state}: HighlightText`);
        };
        await check("rest");
        await page.hover(selector);
        await settle(page);
        await check("hovered");
        await press(page, selector);
        await check("pressed");
        await page.mouse.up();
        await page.mouse.move(0, 0);
        await ringByKeys(page, selector);
        assert.equal((await paint(page, selector)).outline, highlight, `${theme} ${selector}: the ring is Highlight`);
        await page.close();
      });
    }
    test(`${theme}: a pressed toggle's ring is Highlight`, async () => {
      const { page } = await open(JSX, theme);
      const highlight = await system(page, "Highlight");
      for (const id of ["held", "held-ghost"]) {
        await ringByKeys(page, `#${id}`);
        assert.equal((await paint(page, `#${id}`)).outline, highlight, `${theme} ${id}`);
      }
      await page.close();
    });
  }
});
