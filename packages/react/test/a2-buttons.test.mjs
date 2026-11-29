// Take A′ into Basalt, PR 1 (the a2 council's decision, revised after final positions): Secondary on the plate, a quieter Outline, latched toggles one rung
// up, the count pill's edge on the press fill, more contrast and forced colours, Back to top over the plate, and a palette's Secondary and Outline hooks.
// Driven in Chromium against the built package with the real stylesheet, in both themes, at levels 0 to 3. Colours that come from a color-mix are compared
// as painted (one canvas pixel), since their computed text is not always rgb(). Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { definePalette, paletteCss } from "../../tokens/dist/js/palettes.js";
import { fixturePage, launch, pkg, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const DESKTOP = { viewport: { width: 1280, height: 900 } };
const render = (jsx) => `createRoot(document.getElementById("root")).render(<>${jsx}</>);`;
const open = async (jsx, options = {}) => {
  const { page, errors } = await fixturePage(browser, render(jsx), { ...DESKTOP, ...options });
  await settle(page);
  return { page, errors };
};

/** Every level, a row of Secondary buttons in each state: rest, disabled, loading, latched, and a latched ghost. */
const LEVELS = [0, 1, 2, 3].map((level) => {
  const wrap = (inner) => (level === 0 ? inner : `<div data-level="${level}" style={{ padding: 12, background: "var(--_surface)" }}>${inner}</div>`);
  return wrap(`<B.Button id="rest-${level}">Export</B.Button><B.Button id="hover-${level}">Export</B.Button><B.Button id="press-${level}">Export</B.Button><B.Button id="off-${level}" disabled>Export</B.Button><B.Button id="busy-${level}" loading>Export</B.Button><B.Button id="sec-on-${level}" pressed icon={B.PauseGlyph}>Pause</B.Button><B.Button id="ghost-on-${level}" variant="ghost" pressed icon={B.PauseGlyph}>Pause</B.Button><B.Button id="count-${level}" count={0}>Replies</B.Button><B.Button id="count-on-${level}" count={3} pressed icon={B.PauseGlyph}>Held</B.Button>`);
}).join("");

/** The page's own reads: a colour as painted, a token as painted where `id` sits, and an element's computed paint. */
const reads = (page) => ({
  /** `css` painted in the context of `#id`'s parent (its level, its theme), as an "r,g,b,a" string. */
  probe: (id, css) => page.locator(`#${id}`).evaluate((node, css) => {
    const i = document.createElement("i");
    i.style.cssText = `forced-color-adjust: none; background-color: ${css}`;
    node.parentElement.append(i);
    const value = getComputedStyle(i).backgroundColor;
    i.remove();
    const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d");
    x.fillStyle = value; x.fillRect(0, 0, 1, 1);
    return [...x.getImageData(0, 0, 1, 1).data].join(",");
  }, css),
  /** `#id`'s background as painted, its box-shadow, its colour. */
  paint: (id) => page.locator(`#${id}`).evaluate((node) => {
    const s = getComputedStyle(node);
    const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d");
    x.fillStyle = s.backgroundColor; x.fillRect(0, 0, 1, 1);
    return { bg: [...x.getImageData(0, 0, 1, 1).data].join(","), raw: s.backgroundColor, shadow: s.boxShadow, colour: s.color, border: `${s.borderTopWidth} ${s.borderTopStyle}` };
  }),
  colour: (css) => page.evaluate((value) => { const i = document.createElement("i"); i.style.cssText = `forced-color-adjust: none; color: ${value}`; document.body.append(i); const out = getComputedStyle(i).color; i.remove(); return out; }, css),
});
/** The CSS a press fill and a hover fill are, from the plate where the button sits. */
const UNDER = (wash) => wash === "hover"
  ? "light-dark(color-mix(in srgb, var(--basalt-neutral-0) 4%, var(--basalt-plate)), color-mix(in srgb, var(--basalt-neutral-100) 6%, var(--basalt-plate)))"
  : "light-dark(color-mix(in srgb, var(--basalt-neutral-0) 7%, var(--basalt-plate)), color-mix(in srgb, var(--basalt-neutral-100) 9%, var(--basalt-plate)))";
/** A shadow that draws nothing: none, or every layer transparent. */
const invisible = (shadow) => shadow === "none" || shadow.split(/,(?![^(]*\))/).every((layer) => /rgba\(0, 0, 0, 0\)/.test(layer));

describe("A′ PR 1: Secondary on the plate", () => {
  for (const theme of THEMES) {
    test(`${theme}: at levels 0 to 3 a Secondary rests on its level's plate with primary ink and no edge; hover and press are the plate under the hover and selected washes`, async () => {
      const { page, errors } = await open(LEVELS, { theme });
      const r = reads(page);
      const primary = await r.colour("var(--basalt-text-primary)");
      for (const level of [0, 1, 2, 3]) {
        const rest = await r.paint(`rest-${level}`);
        assert.equal(rest.bg, await r.probe(`rest-${level}`, "var(--basalt-plate)"), `level ${level}: the plate`);
        assert.equal(rest.colour, primary, `level ${level}: primary ink`);
        assert.ok(invisible(rest.shadow), `level ${level}: no edge (${rest.shadow})`);
        await page.locator(`#hover-${level}`).hover();
        await settle(page);
        assert.equal((await r.paint(`hover-${level}`)).bg, await r.probe(`hover-${level}`, UNDER("hover")), `level ${level}: hover is the plate under the hover wash`);
        assert.ok(invisible((await r.paint(`hover-${level}`)).shadow), `level ${level}: no edge on hover`);
        await page.locator(`#press-${level}`).hover();
        await page.mouse.down();
        await settle(page);
        assert.equal((await r.paint(`press-${level}`)).bg, await r.probe(`press-${level}`, UNDER("press")), `level ${level}: a press is the plate under the selected wash`);
        await page.mouse.up();
        await page.mouse.move(0, 0);
      }
      assert.deepEqual(errors, []);
      await page.close();
    });

    test(`${theme}: disabled is the hover wash with disabled ink and no edge; loading keeps the resting fill and ink`, async () => {
      const { page } = await open(LEVELS, { theme });
      const r = reads(page);
      for (const level of [0, 1, 2, 3]) {
        const off = await r.paint(`off-${level}`);
        assert.equal(off.raw, await page.evaluate(() => { const i = document.createElement("i"); i.style.backgroundColor = "var(--basalt-state-hover)"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; }), `level ${level}: the hover wash`);
        assert.equal(off.colour, await r.colour("var(--basalt-text-disabled)"));
        assert.ok(invisible(off.shadow), `level ${level}: no edge when disabled (${off.shadow})`);
        assert.notEqual(off.bg, (await r.paint(`rest-${level}`)).bg, `level ${level}: never the enabled plate`);
        const busy = await r.paint(`busy-${level}`);
        assert.equal(busy.bg, (await r.paint(`rest-${level}`)).bg, `level ${level}: loading is the resting fill`);
        assert.equal(busy.colour, await r.colour("var(--basalt-text-primary)"));
      }
      await page.close();
    });

    test(`${theme}: a latched toggle is the press fill, for secondary and ghost alike, with no edge, one rung above a resting secondary`, async () => {
      const { page } = await open(LEVELS, { theme });
      const r = reads(page);
      for (const level of [0, 1, 2, 3]) {
        for (const id of [`sec-on-${level}`, `ghost-on-${level}`]) {
          const on = await r.paint(id);
          assert.equal(on.bg, await r.probe(id, UNDER("press")), `${id}: the press fill`);
          assert.ok(invisible(on.shadow), `${id}: no edge (${on.shadow})`);
          assert.equal(on.colour, await r.colour("var(--basalt-text-primary)"));
          assert.notEqual(on.bg, (await r.paint(`rest-${level}`)).bg, `${id}: never a resting secondary`);
        }
        // Hover never takes a latched toggle off its rung.
        await page.locator(`#sec-on-${level}`).hover();
        await settle(page);
        assert.equal((await r.paint(`sec-on-${level}`)).bg, await r.probe(`sec-on-${level}`, UNDER("press")), `level ${level}: a hovered latched secondary keeps the press fill`);
        await page.mouse.move(0, 0);
      }
      await page.close();
    });

    test(`${theme}: the count pill's edge is the input boundary at rest and on hover, and secondary ink on the press fill (pressed, latched, a latched ghost), a zero count's too`, async () => {
      const { page } = await open(`${LEVELS}<B.Button id="ghost-count" variant="ghost" pressed count={0} icon={B.PauseGlyph}>Held</B.Button>`, { theme });
      const r = reads(page);
      const input = await r.colour("var(--basalt-border-input)");
      const secondary = await r.colour("var(--basalt-text-secondary)");
      const pill = (id) => page.locator(`#${id} .basalt-button-count > span`).evaluate((n) => getComputedStyle(n).boxShadow);
      for (const level of [0, 1, 2, 3]) {
        assert.ok((await pill(`count-${level}`)).includes(input), `level ${level}: rest, border-input`);
        await page.locator(`#count-${level}`).hover();
        await settle(page);
        assert.ok((await pill(`count-${level}`)).includes(input), `level ${level}: hover, border-input`);
        await page.mouse.down();
        await settle(page);
        assert.ok((await pill(`count-${level}`)).includes(secondary), `level ${level}: pressed, text-secondary on the zero count's pill`);
        await page.mouse.up();
        await page.mouse.move(0, 0);
        assert.ok((await pill(`count-on-${level}`)).includes(secondary), `level ${level}: latched, text-secondary`);
      }
      assert.ok((await pill("ghost-count")).includes(secondary), "a latched ghost's pill: text-secondary");
      await page.close();
    });
  }
});

describe("A′ PR 1: more contrast", () => {
  for (const theme of THEMES) {
    test(`${theme}: a Secondary gains an inset edge in every state: the hairline at rest and loading, border-hover on hover, press and latched, the hairline at 50% when disabled; a latched ghost gains none`, async () => {
      const { page } = await open(LEVELS, { theme, contrast: "more" });
      const r = reads(page);
      const line = await r.colour("var(--basalt-border-hairline)");
      const hover = await r.colour("var(--basalt-border-hover)");
      assert.equal(line, await r.colour("var(--basalt-border-input)"), "the mode draws the hairline as the input boundary");
      assert.equal(hover, await r.colour("var(--basalt-text-secondary)"), "and border-hover as secondary ink");
      const half = await page.evaluate(() => { const i = document.createElement("i"); i.style.color = "color-mix(in oklch, var(--basalt-border-hairline) 50%, transparent)"; document.body.append(i); const v = getComputedStyle(i).color; i.remove(); return v; });
      for (const level of [0, 1, 2, 3]) {
        const edge = async (id) => (await r.paint(id)).shadow;
        assert.ok((await edge(`rest-${level}`)).includes(line) && (await edge(`rest-${level}`)).includes("inset"), `level ${level}: rest`);
        assert.ok((await edge(`busy-${level}`)).includes(line), `level ${level}: loading keeps the resting edge`);
        assert.ok((await edge(`off-${level}`)).includes(half), `level ${level}: disabled, the hairline at 50% (${await edge(`off-${level}`)})`);
        assert.ok((await edge(`sec-on-${level}`)).includes(hover), `level ${level}: a latched secondary keeps the variant's edge at border-hover`);
        assert.ok(invisible(await edge(`ghost-on-${level}`)), `level ${level}: a latched ghost gains no edge (${await edge(`ghost-on-${level}`)})`);
        await page.locator(`#hover-${level}`).hover();
        await settle(page);
        assert.ok((await edge(`hover-${level}`)).includes(hover), `level ${level}: hover`);
        await page.locator(`#press-${level}`).hover();
        await page.mouse.down();
        await settle(page);
        assert.ok((await edge(`press-${level}`)).includes(hover), `level ${level}: press`);
        await page.mouse.up();
        await page.mouse.move(0, 0);
      }
      await page.close();
    });
  }
});

describe("A′ PR 1: forced colours", () => {
  test("a Secondary keeps its ButtonText border in every state, and a latched toggle is Highlight with HighlightText", async () => {
    const { page } = await open(LEVELS, { theme: "dark", forcedColors: "active" });
    const r = reads(page);
    for (const level of [0, 1, 2, 3]) {
      assert.equal((await r.paint(`rest-${level}`)).border, "1px solid", `level ${level}: rest`);
      assert.equal((await r.paint(`off-${level}`)).border, "1px solid", `level ${level}: disabled`);
      for (const id of [`sec-on-${level}`, `ghost-on-${level}`]) {
        const on = await page.locator(`#${id}`).evaluate((n) => ({ bg: getComputedStyle(n).backgroundColor, colour: getComputedStyle(n).color, shadow: getComputedStyle(n).boxShadow }));
        assert.equal(on.bg, await page.evaluate(() => { const i = document.createElement("i"); i.style.cssText = "forced-color-adjust: none; background-color: Highlight"; document.body.append(i); const v = getComputedStyle(i).backgroundColor; i.remove(); return v; }), `${id}: Highlight`);
        assert.equal(on.colour, await r.colour("HighlightText"), `${id}: HighlightText`);
        assert.equal(on.shadow, "none", `${id}: no shadow edge over Highlight`);
      }
    }
    await page.close();
  });

  test("more contrast and forced colours together: a latched toggle stays Highlight with no inset edge", async () => {
    const { page } = await open(LEVELS, { theme: "light", forcedColors: "active", contrast: "more" });
    for (const id of ["sec-on-1", "ghost-on-2"]) assert.equal(await page.locator(`#${id}`).evaluate((n) => getComputedStyle(n).boxShadow), "none", id);
    await page.close();
  });
});

describe("A′ PR 1: Outline", () => {
  for (const theme of THEMES) {
    test(`${theme}: Outline's edge is the hairline at rest, as when loading, and it steps under more contrast`, async () => {
      const jsx = `<B.Button id="o" variant="outline">Back to cart</B.Button><B.Button id="o-busy" variant="outline" loading>Back to cart</B.Button>`;
      for (const contrast of ["no-preference", "more"]) {
        const { page } = await open(jsx, { theme, contrast });
        const r = reads(page);
        const line = await r.colour("var(--basalt-border-hairline)");
        for (const id of ["o", "o-busy"]) assert.ok((await r.paint(id)).shadow.includes(line), `${theme} ${contrast}: ${id}`);
        if (contrast === "more") assert.equal(line, await r.colour("var(--basalt-border-input)"));
        await page.close();
      }
    });
  }
});

describe("A′ PR 1: Back to top over the plate", () => {
  test("it keeps its hairline and shadow-overlay over the plate, at rest and hovered, and the secondary's own edges never replace them", async () => {
    const { page } = await open(`<div style={{ height: 3000 }}><button type="button" id="btt" className="basalt-button basalt-back-to-top" data-variant="secondary" data-size="sm" data-shown="">Back to top</button></div>`, { theme: "dark" });
    const r = reads(page);
    const overlay = await page.evaluate(() => { const i = document.createElement("i"); i.style.boxShadow = "var(--basalt-shadow-overlay)"; document.body.append(i); const v = getComputedStyle(i).boxShadow; i.remove(); return v; });
    const rest = await r.paint("btt");
    assert.equal(rest.bg, await r.probe("btt", "var(--basalt-plate)"), "the plate");
    assert.ok(rest.shadow.endsWith(overlay) || rest.shadow.includes(overlay.split(/,(?![^(]*\))/)[0]), `the overlay shadow: ${rest.shadow}`);
    assert.ok(rest.shadow.includes(await r.colour("var(--basalt-border-hairline)")), `the hairline: ${rest.shadow}`);
    await page.locator("#btt").hover();
    await settle(page);
    const hovered = (await r.paint("btt")).shadow;
    assert.ok(hovered.includes(await r.colour("var(--basalt-border-hover)")) && hovered.includes(overlay.split(/,(?![^(]*\))/)[0]), `hovered: ${hovered}`);
    await page.close();
  });
});

describe("A′ PR 1: a palette's Secondary hooks", () => {
  const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
  const fill = { light: "#e6e6e3", dark: "#2b2b2e" };
  const ink = { light: "#111111", dark: "#f2f2f2" };
  const pal = definePalette({ id: "slate", button: { secondary: { fill, fillHover: { light: "#dcdcd9", dark: "#333336" }, ink }, outline: { edge: { light: "#dcdcdc", dark: "#2e2e2e" }, edgeHover: { light: "#c8c8c8", dark: "#3c3c3c" } } } });
  const rest = definePalette({ id: "rest", button: { secondary: { fill, ink } } });
  const PAL = paletteCss([pal, rest]);
  const paletted = async (id, options) => {
    const page = await browser.newPage({ ...DESKTOP, ...options });
    await page.setContent(`<!doctype html><html data-theme="${options.theme ?? "light"}" data-palette="${id}"><head><style>${css}</style><style>${PAL}</style></head><body><button type="button" id="s" class="basalt-button" data-variant="secondary" data-size="md">Export</button><button type="button" id="o" class="basalt-button" data-variant="outline" data-size="md">Back</button></body></html>`);
    return page;
  };
  const rgb = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
  for (const theme of THEMES) {
    test(`${theme}: the hover hook paints on hover; with it unset the hover is the palette's fill under the hover wash`, async () => {
      const page = await paletted("slate", { theme });
      assert.equal(await page.locator("#s").evaluate((n) => getComputedStyle(n).backgroundColor), rgb(fill[theme]));
      await page.locator("#s").hover();
      assert.equal(await page.locator("#s").evaluate((n) => getComputedStyle(n).backgroundColor), rgb(theme === "dark" ? "#333336" : "#dcdcd9"));
      await page.close();
      const derived = await paletted("rest", { theme });
      await derived.locator("#s").hover();
      const [got, want] = await derived.evaluate((t) => {
        const px = (v) => { const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d"); x.fillStyle = v; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].join(","); };
        const i = document.createElement("i"); i.style.backgroundColor = t === "dark" ? "color-mix(in srgb, var(--basalt-neutral-100) 6%, var(--basalt-button-secondary-fill))" : "color-mix(in srgb, var(--basalt-neutral-0) 4%, var(--basalt-button-secondary-fill))"; document.body.append(i);
        return [px(getComputedStyle(document.getElementById("s")).backgroundColor), px(getComputedStyle(i).backgroundColor)];
      }, theme);
      assert.equal(got, want, "the fill under state-hover");
      await derived.close();
    });

    test(`${theme}: a palette's quiet Outline edge is drawn, and under more contrast it is Basalt's (the hairline's stepped value)`, async () => {
      const page = await paletted("slate", { theme });
      assert.ok((await page.locator("#o").evaluate((n) => getComputedStyle(n).boxShadow)).includes(rgb(theme === "dark" ? "#2e2e2e" : "#dcdcdc")));
      await page.close();
      const more = await paletted("slate", { theme, contrast: "more" });
      const [shadow, input] = await more.evaluate(() => { const i = document.createElement("i"); i.style.color = "var(--basalt-border-input)"; document.body.append(i); return [getComputedStyle(document.getElementById("o")).boxShadow, getComputedStyle(i).color]; });
      assert.ok(shadow.includes(input), `the palette's edge is reset: ${shadow}`);
      await more.close();
    });
  }
});

describe("A′ PR 1, found in review: forced colours, a latched toggle's count", () => {
  test("the count pill on a latched (Highlight) toggle is HighlightText, edge and number, a zero count too", async () => {
    const { page } = await open(`<B.Button id="c3" pressed icon={B.PauseGlyph} count={3}>Held</B.Button><B.Button id="c0" variant="ghost" pressed icon={B.PauseGlyph} count={0}>Held</B.Button>`, { theme: "light", forcedColors: "active" });
    const ink = await reads(page).colour("HighlightText");
    for (const id of ["c3", "c0"]) {
      const s = await page.locator(`#${id} .basalt-button-count > span`).evaluate((n) => ({ border: getComputedStyle(n).borderTopColor, colour: getComputedStyle(n).color }));
      assert.deepEqual([s.border, s.colour], [ink, ink], id);
    }
    await page.close();
  });
});
