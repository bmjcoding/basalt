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
  return { bg: s.backgroundColor, colour: s.color, border: s.borderTopColor, outline: s.outlineColor, outlineStyle: s.outlineStyle, outlineWidth: s.outlineWidth, outlineOffset: s.outlineOffset, shadow: s.boxShadow, focusVisible: n.matches(":focus-visible"), parent: getComputedStyle(n.parentElement).color };
});
const press = async (page, selector) => {
  const box = await page.locator(selector).first().boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await settle(page);
};
/** The ring as drawn: the element matches :focus-visible, and its outline is solid, as wide as the focus width, in `colour`. */
const assertRing = async (page, selector, colour, label) => {
  const p = await paint(page, selector);
  assert.ok(p.focusVisible, `${label}: :focus-visible`);
  assert.equal(p.outlineStyle, "solid", `${label}: a drawn outline`);
  assert.equal(p.outlineWidth, "2px", `${label}: the focus width`);
  assert.equal(p.outline, colour, `${label}: its colour`);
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
      test(`${theme}: ${selector} rings in Highlight, and is Highlight with a Highlight border at rest, hovered and pressed`, async () => {
        const { page } = await open(JSX, theme);
        const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
        // The ring first, before any press: releasing a press on a filter chip or a switch row would uncheck it.
        await ringByKeys(page, selector);
        await assertRing(page, selector, highlight, `${theme} ${selector}`);
        await page.locator(selector).first().evaluate((n) => n.blur());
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
        await page.close();
      });
    }
    test(`${theme}: a pressed toggle's ring is Highlight`, async () => {
      const { page } = await open(JSX, theme);
      const highlight = await system(page, "Highlight");
      for (const id of ["held", "held-ghost"]) {
        await ringByKeys(page, `#${id}`);
        await assertRing(page, `#${id}`, highlight, `${theme} ${id}`);
      }
      await page.close();
    });
  }
});

describe("forced colours: a latched ghost toggle hung at an edge keeps a ring at +2 and at -2", () => {
  // Each side reads its own room. Every case gives the other side the opposite room, so a forced rule that read the wrong side's room would draw the
  // wrong one of the two rings: start inset (start room 0, end 44), start outset (44, 0), end inset (end 0, start 44), end outset (44, 0), and the
  // start edge in right to left, where it is the right-hand edge.
  const row = (id, edge, start, end, dir = "ltr") => `<div dir="${dir}" style={{ display: "flex", justifyContent: "${edge === "start" ? "flex-start" : "flex-end"}", paddingInline: 44, ["--basalt-edge-room-start"]: "${start}px", ["--basalt-edge-room-end"]: "${end}px" }}><B.Button id="${id}" variant="ghost" edge="${edge}" pressed>Pause</B.Button></div>`;
  const JSX = `<div style={{ display: "grid", gap: 24, padding: 24, width: 600 }}>
    ${row("start-in", "start", 0, 44)}${row("start-out", "start", 44, 0)}${row("end-in", "end", 44, 0)}${row("end-out", "end", 0, 44)}${row("rtl-in", "start", 0, 44, "rtl")}${row("rtl-out", "start", 44, 0, "rtl")}
  </div>`;
  for (const theme of THEMES) {
    test(`${theme}: -2 is a HighlightText band on the fill and no outline; +2 is a Highlight outline and no band; start, end and right to left`, async () => {
      const { page } = await open(JSX, theme);
      const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
      for (const id of ["start-in", "end-in", "rtl-in"]) {
        await ringByKeys(page, `#${id}`);
        const inset = await paint(page, `#${id}`);
        assert.ok(inset.focusVisible, `${theme} ${id}: :focus-visible`);
        assert.equal(inset.outlineOffset, "-2px", `${theme} ${id}: the ring is inside`);
        assert.equal(inset.outlineWidth, "0px", `${theme} ${id}: no outline on the fill`);
        assert.ok(inset.shadow.includes(text) && inset.shadow.includes("inset") && /\b2px\b/.test(inset.shadow), `${theme} ${id}: a 2px HighlightText band (${inset.shadow})`);
      }
      for (const id of ["start-out", "end-out", "rtl-out"]) {
        await ringByKeys(page, `#${id}`);
        await assertRing(page, `#${id}`, highlight, `${theme} ${id}`);
        const outset = await paint(page, `#${id}`);
        assert.equal(outset.outlineOffset, "2px", `${theme} ${id}: the ring is outside`);
        assert.ok(outset.shadow === "none" || /\b0px 0px 0px 0px\b/.test(outset.shadow), `${theme} ${id}: no band (${outset.shadow})`);
      }
      await page.close();
    });
  }
});

describe("forced colours: the header's pressed ghost ink, and a checked chip that is disabled", () => {
  const OPTIONS = `[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }]`;
  const JSX = `<div className="basalt-chrome" style={{ padding: 12 }}><B.Pagination page={3} pageCount={7} onPageChange={() => {}} /><B.Button id="bar-held" variant="ghost" pressed>Pause</B.Button></div>
    <div style={{ display: "grid", gap: 24, padding: 24, width: 480, background: "Canvas" }}>
      <B.MultiSelect label="Carrier" options={${OPTIONS}} defaultValue={["a"]} disabled />
      <B.OptionChips legend="Flavour" options={${OPTIONS}} defaultValue="a" disabled />
      <B.SwitchRowGroup aria-label="Sources" defaultValue={["a"]}><B.SwitchRow value="a" kind="Kind" disabled>Alpha</B.SwitchRow></B.SwitchRowGroup>
    </div>`;
  for (const theme of THEMES) {
    test(`${theme}: in the header, the pressed current page and latched ghost toggle keep HighlightText on Highlight`, async () => {
      const { page } = await open(JSX, theme);
      const [highlight, text] = [await system(page, "Highlight"), await system(page, "HighlightText")];
      for (const selector of ['.basalt-chrome .basalt-pagination-pages [aria-current="page"]', "#bar-held"]) {
        await press(page, selector);
        const p = await paint(page, selector);
        assert.equal(p.bg, highlight, `${theme} ${selector}: Highlight`);
        assert.equal(p.colour, text, `${theme} ${selector}: HighlightText`);
        await page.mouse.up();
        await page.mouse.move(0, 0);
      }
      await page.close();
    });
    test(`${theme}: a checked chip, option chip and switch row that are disabled are GrayText on Canvas, label and check`, async () => {
      const { page } = await open(JSX, theme);
      const gray = await system(page, "GrayText");
      const canvas = await page.evaluate(() => { const i = document.createElement("i"); i.style.cssText = "forced-color-adjust: none; background-color: Canvas"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; });
      // Forced colours keep a transparent fill's alpha but swap its colour (rgba(255, 255, 255, 0)): any fill at alpha 0 is see-through.
      for (const [box, parts] of [
        [".basalt-chip[data-checked][data-disabled]", [".basalt-chip-label", ".basalt-chip-seat", ".basalt-icon"]],
        [".basalt-option-chip[data-checked][data-disabled]", [".basalt-option-chip-label", ".basalt-option-chip-seat", ".basalt-icon"]],
        [".basalt-switch-row[data-checked][data-disabled]", [".basalt-switch-row-name", ".basalt-switch-row-seat", ".basalt-icon"]],
      ]) {
        const fill = await page.locator(box).first().evaluate((n) => { const clear = (c) => /^rgba\(.*,\s*0\)$/.test(c); let e = n; while (e && clear(getComputedStyle(e).backgroundColor)) e = e.parentElement; return e ? getComputedStyle(e).backgroundColor : ""; });
        assert.equal(fill, canvas, `${theme} ${box}: on Canvas, no Highlight fill`);
        for (const part of parts) {
          const colours = await page.locator(`${box} ${part}`).evaluateAll((all) => all.map((n) => getComputedStyle(n).color));
          assert.ok(colours.length, `${theme} ${box} ${part}: drawn`);
          for (const c of colours) assert.equal(c, gray, `${theme} ${box} ${part}: GrayText`);
        }
      }
      await page.close();
    });
  }
});

describe("forced colours: a checked option that becomes unavailable is GrayText on Canvas and keeps its ring", () => {
  // A controlled value stays chosen while its option takes an unavailable reason: the chip is aria-disabled, still reachable by the keys.
  const JSX = `<div style={{ padding: 24, width: 480, background: "Canvas" }}>
    <B.OptionChips legend="Size" value="l" onValueChange={() => {}} options={[{ value: "l", label: "Large", count: 4, unavailable: "Sold out" }, { value: "m", label: "Medium", count: 12 }]} />
  </div>`;
  for (const theme of THEMES) {
    test(`${theme}: no Highlight fill, its label, reason, count and check GrayText, and a Highlight ring from the keys`, async () => {
      const { page } = await open(JSX, theme);
      const [gray, highlight] = [await system(page, "GrayText"), await system(page, "Highlight")];
      const chip = ".basalt-option-chip[data-checked][data-unavailable]";
      assert.equal(await page.locator(chip).count(), 1, "the chosen value is the unavailable one");
      const canvas = await page.evaluate(() => { const i = document.createElement("i"); i.style.cssText = "forced-color-adjust: none; background-color: Canvas"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; });
      const fill = await page.locator(chip).evaluate((n) => { const clear = (c) => /^rgba\(.*,\s*0\)$/.test(c); let e = n; while (e && clear(getComputedStyle(e).backgroundColor)) e = e.parentElement; return e ? getComputedStyle(e).backgroundColor : ""; });
      assert.equal(fill, canvas, `${theme}: on Canvas, no Highlight fill`);
      const p = await paint(page, chip);
      assert.equal(p.border, gray, `${theme}: a GrayText border`);
      for (const part of [".basalt-option-chip-label", ".basalt-option-chip-note", ".basalt-option-chip-figure", ".basalt-option-chip-seat", ".basalt-option-chip-seat > .basalt-icon"]) {
        assert.equal(await page.locator(`${chip} ${part}`).count(), 1, `${part}: drawn`);
        assert.equal((await paint(page, `${chip} ${part}`)).colour, gray, `${theme} ${part}: GrayText`);
      }
      assert.equal(await page.locator(`${chip} .basalt-option-chip-seat > .basalt-icon`).evaluate((n) => getComputedStyle(n).opacity), "1", "the check shows");
      await ringByKeys(page, chip);
      await assertRing(page, chip, highlight, `${theme} unavailable and chosen`);
      await page.close();
    });
  }
});
