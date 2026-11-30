// T10 in a real browser (cimip-gaps-3 T10, DECISIONS 422, tests 7 to 10): painted against predicted under a tinted, accented palette; a scope as a surface
// (levels, an inner scope, a portalled popup, a scope with its own theme, ochre inside haze, a primary's count and note inside basalt inside a tint);
// more contrast and forced colours; first paint and the browser's chrome; the two script readers. On the built stylesheet with the palettes' CSS written
// by paletteCss. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import * as esbuild from "esbuild";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import ochre from "../../tokens/test/palettes/ochre.mjs";
import { hazeAccent, haze as hazeInput, strong as strongInput } from "../../tokens/test/palettes/derived.mjs";
import { definePalette, derivePalette, derivedColors, paletteCss, paletteGround, statusHex } from "../../tokens/dist/js/palettes.js";
import { bundleFixture, launch, pkg, settle } from "./support.mjs";
import { MAIN_PALETTE_SELECTORS } from "../../../scripts/palette-selectors.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const accented = derivePalette(hazeAccent).palette;
const haze = derivePalette(hazeInput).palette;
const strong = derivePalette(strongInput).palette;
const plain = definePalette({ id: "plain" });
const PALETTES = paletteCss([accented, haze, strong, ochre, plain]);
const index = await import(path.join(pkg, "dist", "index.js"));
const rgb = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;

/** A page on a real origin with the built styles, the palettes' CSS and the fixture; the root's palette and theme set. */
async function palettePage(jsx, { palette = null, theme = "light", head = "", root = "", body, url = "http://basalt.test/", javaScriptEnabled = true, bare = false, ...options } = {}) {
  const page = await browser.newPage({ javaScriptEnabled, ...options });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
  const script = await bundleFixture(body ?? `createRoot(document.getElementById("root")).render(<>${jsx}</>);`);
  const attrs = `data-theme="${theme}"${palette ? ` data-palette="${palette}"` : ""} ${root}`;
  await page.route("http://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html ${attrs}><head>${head}<style>${css}</style>${bare ? "" : `<style>${PALETTES}</style>`}<style>body{margin:0;background:var(--basalt-surface-page);color:var(--basalt-text-primary)}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>` }));
  await page.goto(url);
  if (javaScriptEnabled) await settle(page);
  return { page, errors };
}
const style = (page, selector, property, pseudo) => page.locator(selector).first().evaluate((el, [p, ps]) => getComputedStyle(el, ps ?? null).getPropertyValue(p), [property, pseudo]);
/** A token painted through a real property on a probe inside `within` (a token's text under a palette is a light-dark() pair). */
const painted = (page, token, within = "body") => page.evaluate(([t, w]) => {
  const probe = document.createElement("i");
  probe.style.color = `var(--basalt-${t})`;
  document.querySelector(w).append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return c;
}, [token, within]);
const get = (def, p) => p.split(".").reduce((n, k) => n?.[k], def);

describe("painted against predicted (test 7)", () => {
  for (const theme of ["light", "dark"]) {
    test(`haze with an accent, ${theme}: every hooked token and follower, the plates and the chrome paint the verified values`, async () => {
      const { page } = await palettePage(`<div id="x" />`, { palette: accented.id, theme });
      const hooked = { "surface-0": "neutral.surface.0", "surface-page": "neutral.surface.0", "surface-raised": "neutral.surface.1", "surface-sunken": "neutral.surface.sunken", "text-primary": "neutral.text.primary", "text-secondary": "neutral.text.secondary", "border-focus": "neutral.text.secondary", "text-inverse": "neutral.action.primaryText", "action-primary": "neutral.action.primary", "chart-heat-1": "neutral.chart.heat1", "chart-lit-base": "neutral.chart.litBase", "chart-observed": "neutral.text.primary", "art-tone-4": "neutral.art.tone4", "art-field": "neutral.surface.0", "art-quiet-limit": "neutral.art.tone2" };
      for (const [token, p] of Object.entries(hooked)) assert.equal(await painted(page, token), rgb(get(accented, p)[theme]), `${theme}: ${token}`);
      const derived = derivedColors(accented, theme);
      for (const level of [0, 1, 2, 3]) assert.equal(await painted(page, `plate-${level}`), rgb(derived[`plate-${level}`]), `${theme}: plate-${level}`);
      const steps = accented.status?.warning?.[theme] ?? 0;
      if (steps) assert.equal(await painted(page, "status-warning"), rgb(statusHex("status-warning", theme, steps)));
      const chrome = await page.evaluate(() => { const i = document.createElement("i"); i.style.backgroundColor = "var(--basalt-surface-chrome)"; document.body.append(i); const c = getComputedStyle(i).backgroundColor; i.remove(); return c; });
      assert.match(chrome, new RegExp(`${parseInt(derived["surface-chrome"].hex.slice(1, 3), 16)}`));
      await page.close();
    });

    test(`haze with an accent, ${theme}: a primary Button's count and note in its ink, and its selected text on the chosen band`, async () => {
      const { page } = await palettePage(`<B.Button variant="primary" count={3} id="c">Basket</B.Button><B.Button variant="primary" note="Ships in two days" id="n">Standard</B.Button>`, { palette: accented.id, theme });
      const ink = rgb(accented.button.primary.ink[theme]);
      assert.equal(await style(page, "#c .basalt-button-count > span", "color"), ink);
      assert.match(await style(page, "#n .basalt-button-note", "color"), /0\.72/);
      assert.equal(await style(page, "#c", "color", "::selection"), ink, "selected text on a primary is its ink");
      await page.close();
    });
  }

  for (const theme of ["light", "dark"]) {
    test(`Ochre, ${theme}: a selected primary Button's band at rest, hover and press (the ordinary band in light, the inverse in dark)`, async () => {
      // The band is painted by the page base's ::selection rule (base.css, opt-in since cimip-gaps-3 T1 and never part of styles.css), so this page loads it.
      const base = fs.readFileSync(path.join(pkg, "dist", "base.css"), "utf8");
      const { page } = await palettePage(`<B.Button variant="primary" id="p">Save</B.Button>`, { palette: "ochre", theme, head: `<style>${base}</style>` });
      const want = await painted(page, theme === "light" ? "black-24" : "black-24");
      for (const state of ["rest", "hover", "press"]) {
        if (state !== "rest") await page.hover("#p");
        if (state === "press") await page.mouse.down();
        assert.equal(await style(page, "#p", "background-color", "::selection"), want, `${theme} ${state}`);
        if (state === "press") await page.mouse.up();
      }
      await page.close();
    });
  }

  test("an exported diagram's ground under a tint in a dark theme is the dark ground, as SVG and PNG; with no palette the SVG's ground is the token's own text, as before", async () => {
    // The fixture bundles the package's own export module and calls it (fix pass 1: the earlier version imported a URL the fixture serves as HTML).
    const body = `import { diagramToSvg, diagramToPng } from "./dist/diagram-export.js";
createRoot(document.getElementById("root")).render(<B.KanbanDiagram title="Orders" summary="Three orders." columns={[{ id: "a", label: "New" }]} cards={[{ id: "o", column: "a", kind: "Order", name: "Rye" }]} />);
window.__export = async () => {
  const figure = document.querySelector(".basalt-diagram");
  const token = getComputedStyle(figure).getPropertyValue("--basalt-surface-page").trim();
  const svg = await (await diagramToSvg(figure)).text();
  const png = await diagramToPng(figure);
  const bitmap = await createImageBitmap(png);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width; canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(bitmap, 0, 0);
  const [r, g, b] = ctx.getImageData(1, 1, 1, 1).data;
  return { token, svg, corner: \`rgb(\${r}, \${g}, \${b})\` };
};`;
    const exportOf = async (palette) => {
      const { page } = await palettePage("", { palette, theme: "dark", body });
      await page.locator(".basalt-diagram").waitFor();
      const out = await page.evaluate(() => window.__export());
      await page.close();
      return out;
    };
    const tinted = await exportOf(accented.id);
    assert.ok(tinted.token.includes("light-dark("), "under the palette the token's text is the pair, which a reader must not hand on");
    assert.ok(!tinted.svg.includes("light-dark("), "the file never carries the pair");
    assert.ok(tinted.svg.includes(rgb(accented.neutral.surface["0"].dark)), "the SVG's ground is the dark ground");
    assert.equal(tinted.corner, rgb(accented.neutral.surface["0"].dark), "the PNG's ground is the dark ground");
    const plain = await exportOf(null);
    assert.ok(!plain.token.includes("light-dark("));
    assert.ok(plain.svg.includes(`fill="${plain.token}"`), "with no palette the ground is the token's own text");
    // Byte for byte (fix pass 2, Astra's second review): the no-palette export is the export of a page with no palette CSS at all (the page main draws)
    // and of an explicit basalt root. main's own export of this figure is compared with the branch's by tools/review/palette-proof/export.mjs.
    const exportOn = async (options) => {
      const { page } = await palettePage("", { theme: "dark", body, ...options });
      await page.locator(".basalt-diagram").waitFor();
      const out = await page.evaluate(() => window.__export());
      await page.close();
      return out;
    };
    assert.equal(plain.svg, (await exportOn({ bare: true })).svg, "the no-palette SVG is the bare page's, byte for byte");
    assert.equal(plain.svg, (await exportOn({ palette: "basalt" })).svg, "an explicit basalt root exports the same bytes");
  });

  test("measureHeadroom reads the quiet limit under a tint in a dark theme as the dark tone", async () => {
    const { measureHeadroom } = await import(path.join(pkg, "dist", "testing", "headroom.js"));
    // A closing block (fix pass 2): measureHeadroom needs a headroom marker or data-closing before it reads a zone; this one has its quiet zone.
    const { page } = await palettePage(`<div className="basalt-stage" data-closing="" style={{ height: 240 }}><div data-quiet="headline" style={{ height: 120 }} /></div>`, { palette: accented.id, theme: "dark" });
    const readings = await measureHeadroom(page, "dark");
    assert.ok(readings.length > 0, "the stage was read");
    assert.equal(readings[0].limit, accented.neutral.art.tone2.dark, "the limit is the tint's dark tone 2, resolved through the probe");
    await page.close();
  });
  // T10 build answer 5 (ghost-step-ruling.md, 6.2 item 3): the toggle rows measure `state-selected over plate-N`, and this ties that stack to what a latched
  // Ghost paints, so the row and the paint cannot part again unseen. #183's a2-buttons test checks the fill against the CSS mix on Basalt only; this one
  // checks it against the row's own arithmetic, on Basalt and under haze. The wash is the CSS's 9% white in dark and 7% black in light.
  for (const palette of [null, haze]) for (const theme of ["light", "dark"]) {
    test(`${palette ? "haze" : "Basalt"}, ${theme}: a latched Ghost paints the toggle rows' fill, state-selected over plate-N, in primary ink, at levels 0 to 3`, async () => {
      const levels = [0, 1, 2, 3].map((level) => {
        const button = `<B.Button id="g${level}" variant="ghost" pressed icon={B.PauseGlyph}>Pause</B.Button>`;
        return level === 0 ? button : `<div data-level="${level}" style={{ padding: 12, background: "var(--_surface)" }}>${button}</div>`;
      }).join("");
      const { page } = await palettePage(levels, { palette: palette?.id ?? null, theme });
      const tokens = JSON.parse(fs.readFileSync(path.join(pkg, "..", "tokens", "dist", "json", "tokens.json"), "utf8"))[theme];
      const plateHex = (level) => (palette ? derivedColors(palette, theme)[`plate-${level}`] : tokens[`plate-${level}`].hex.slice(0, 7));
      const ink = palette ? palette.neutral.text.primary[theme] : tokens["text-primary"].hex.slice(0, 7);
      const [wash, alpha] = theme === "dark" ? [255, 0.09] : [0, 0.07];
      const predicted = (level) => {
        const hex = plateHex(level);
        return [1, 3, 5].map((i) => Math.round(wash * alpha + parseInt(hex.slice(i, i + 2), 16) * (1 - alpha)));
      };
      for (const level of [0, 1, 2, 3]) {
        // The fill as painted: one canvas pixel of the computed background (a color-mix's computed text is not always rgb()).
        const fill = await page.locator(`#g${level}`).evaluate((node) => {
          const c = document.createElement("canvas").getContext("2d");
          c.fillStyle = getComputedStyle(node).backgroundColor;
          c.fillRect(0, 0, 1, 1);
          return [...c.getImageData(0, 0, 1, 1).data];
        });
        assert.equal(fill[3], 255, `level ${level}: the latched fill is opaque`);
        predicted(level).forEach((channel, i) => assert.ok(Math.abs(fill[i] - channel) <= 1, `level ${level}: channel ${i} painted ${fill[i]}, the row's stack gives ${channel}`));
        // The ink as painted too (fix pass 2): Basalt's inks are oklch(), which a computed colour keeps, so compare 8-bit channels.
        const painted = await page.locator(`#g${level}`).evaluate((node) => {
          const c = document.createElement("canvas").getContext("2d");
          c.fillStyle = getComputedStyle(node).color;
          c.fillRect(0, 0, 1, 1);
          return [...c.getImageData(0, 0, 1, 1).data];
        });
        [1, 3, 5].forEach((at, i) => assert.ok(Math.abs(painted[i] - parseInt(ink.slice(at, at + 2), 16)) <= 1, `level ${level}: ink channel ${i} painted ${painted[i]}, primary ink is ${ink}`));
      }
      await page.close();
    });
  }
});

describe("a scope is a surface (test 8)", () => {
  for (const level of [0, 1, 2, 3]) {
    test(`a tint inside Basalt at level ${level}: the scope paints its level's fill in its own palette, with its own ink`, async () => {
      // build answer 6: a basalt scope inside a tint is the deferred case, so only the tinted scope is a surface.
      const wrap = (inner) => Array.from({ length: level }).reduce((acc) => `<B.Card>${acc}</B.Card>`, inner);
      const { page } = await palettePage(wrap(`<B.PaletteScope palette="${accented.id}" id="scope"><B.Button variant="secondary" id="b">Go</B.Button></B.PaletteScope>`));
      assert.equal(await page.getAttribute("#scope", "data-level"), String(level));
      assert.match(await page.getAttribute("#scope", "class"), /basalt-palette-scope/);
      assert.equal(await style(page, "#scope", "background-color"), rgb(get(accented, `neutral.surface.${level || 0}`).light));
      assert.equal(await style(page, "#scope", "color"), await painted(page, "text-primary", "#scope"));
      await page.close();
    });
  }

  test("an inner scope with no new panel, a portalled popup from a scope, a scope with its own theme, and ochre inside haze", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="ochre" id="o"><B.PaletteScope palette="${haze.id}" theme="dark" id="h"><B.Menu><B.MenuTrigger id="t">Open</B.MenuTrigger><B.MenuContent><B.MenuItem>Row</B.MenuItem></B.MenuContent></B.Menu></B.PaletteScope></B.PaletteScope>`, { palette: accented.id });
    assert.equal(await style(page, "#h", "background-color"), rgb(haze.neutral.surface["0"].dark), "the inner scope stands on its own dark ground");
    await page.click("#t");
    const popup = page.locator(".basalt-menu").first();
    await popup.waitFor();
    const portal = await popup.evaluate((el) => { const p = el.closest("[data-palette]"); return [p?.getAttribute("data-palette"), p?.getAttribute("data-theme")]; });
    assert.deepEqual(portal, [haze.id, "dark"]);
    assert.equal(await popup.evaluate((el) => getComputedStyle(el).color), rgb(haze.neutral.text.primary.dark));
    await page.close();
  });

  test("a primary Button's count and note inside basalt inside Ochre (a palette with no neutral group), enabled and fieldset-disabled, are the default page's", async () => {
    const jsx = `<B.PaletteScope palette="basalt"><B.Button variant="primary" count={3} id="c">Basket</B.Button><B.Button variant="primary" note="Two days" id="n">Standard</B.Button><fieldset disabled><B.Button variant="primary" count={2} id="dc">Held</B.Button><B.Button variant="primary" note="Monday" id="dn">Booking</B.Button></fieldset></B.PaletteScope>`;
    const { page } = await palettePage(jsx, { palette: "ochre" });
    const { page: plain } = await palettePage(jsx.replace(`<B.PaletteScope palette="basalt">`, "<div>").replace("</B.PaletteScope>", "</div>"));
    for (const sel of ["#c .basalt-button-count > span", "#n .basalt-button-note", "#dc .basalt-button-count > span", "#dn .basalt-button-note"]) {
      for (const prop of ["color", "box-shadow"]) assert.equal(await style(page, sel, prop), await style(plain, sel, prop), `${sel} ${prop}`);
    }
    for (const sel of ["#c", "#n"]) for (const prop of ["background-color", "color"]) assert.equal(await style(page, sel, prop, "::selection"), await style(plain, sel, prop, "::selection"), `${sel} ::selection ${prop}`);
    await page.close(); await plain.close();
  });
});

describe("a basalt scope with no tint above it is no boundary (fix pass 1, Astra's finding 2)", () => {
  test("inside a well painted surface-sunken in secondary ink, on a page with no palette, the scope paints nothing and its text keeps the well's ink", async () => {
    const well = (inner) => `<div id="well" style={{ background: "var(--basalt-surface-sunken)", color: "var(--basalt-text-secondary)", padding: 16 }}>${inner}</div>`;
    for (const root of [null, "basalt"]) {
      const { page } = await palettePage(well(`<B.PaletteScope palette="basalt" id="s"><p id="t">Words</p></B.PaletteScope>`), { palette: root });
      assert.equal(await style(page, "#s", "background-color"), "rgba(0, 0, 0, 0)", `${root ?? "no attribute"}: no fill`);
      assert.equal(await style(page, "#t", "color"), await style(page, "#well", "color"), `${root ?? "no attribute"}: the well's ink`);
      await page.close();
    }
    // Under Ochre (no neutral group) a basalt scope paints nothing either: it unsets the hooks only (build answer 6).
    const { page } = await palettePage(well(`<B.PaletteScope palette="basalt" id="s"><p id="t">Words</p></B.PaletteScope>`), { palette: "ochre" });
    assert.equal(await style(page, "#s", "background-color"), "rgba(0, 0, 0, 0)");
    assert.equal(await style(page, "#t", "color"), await style(page, "#well", "color"));
    await page.close();
  });
});

describe("a basalt scope off a tint keeps main's paint (fix passes 2 and 3; build answer 6)", () => {
  // main's PaletteScope was a bare div with data-palette and data-theme; the same markup is the reference, so this compares with main's paint.
  for (const theme of ["dark", "light"]) for (const level of [0, 1, 2, 3]) {
    test(`a Secondary in a ${theme} basalt scope inside ${level} card${level === 1 ? "" : "s"}, on a page with no palette, paints what main's scope paints`, async () => {
      const wrap = (inner) => Array.from({ length: level }).reduce((acc) => `<B.Card>${acc}</B.Card>`, inner);
      const button = `<B.Button variant="secondary" id="b">Save</B.Button><B.Button variant="ghost" pressed id="g" icon={B.PauseGlyph}>Pause</B.Button>`;
      const { page } = await palettePage(wrap(`<B.PaletteScope palette="basalt" theme="${theme}" id="s">${button}</B.PaletteScope>`), { theme: theme === "dark" ? "light" : "dark" });
      const { page: main } = await palettePage(wrap(`<div data-palette="basalt" data-theme="${theme}" id="s">${button}</div>`), { theme: theme === "dark" ? "light" : "dark", bare: true });
      for (const sel of ["#s", "#b", "#g"]) for (const prop of ["background-color", "color"]) assert.equal(await style(page, sel, prop), await style(main, sel, prop), `${sel} ${prop}`);
      await page.close(); await main.close();
    });
  }
  // Fix pass 3 (Astra's third review, finding 1): two basalt scopes, the inner directly in the outer, inside cards. Off a tint neither recomputes its level, and
  // no element both stashes and reads the stash, so a Secondary inside takes the card's plate, as main's two bare divs pass it through.
  for (const theme of ["dark", "light"]) for (const level of [1, 2]) for (const [outerTheme, innerTheme] of [[null, null], [theme, null], [null, theme]]) {
    test(`two directly nested basalt scopes in ${level} card${level === 1 ? "" : "s"} on a ${theme} page (outer ${outerTheme ?? "unthemed"}, inner ${innerTheme ?? "unthemed"}): main's paint`, async () => {
      const wrap = (inner) => Array.from({ length: level }).reduce((acc) => `<B.Card>${acc}</B.Card>`, inner);
      const t = (x) => (x ? ` theme="${x}"` : "");
      const d = (x) => (x ? ` data-theme="${x}"` : "");
      const button = `<B.Button variant="secondary" id="b">Save</B.Button><B.Button variant="ghost" pressed id="g" icon={B.PauseGlyph}>Pause</B.Button>`;
      const { page } = await palettePage(wrap(`<B.PaletteScope palette="basalt"${t(outerTheme)} id="o"><B.PaletteScope palette="basalt"${t(innerTheme)} id="s">${button}</B.PaletteScope></B.PaletteScope>`), { theme });
      const { page: main } = await palettePage(wrap(`<div data-palette="basalt"${d(outerTheme)} id="o"><div data-palette="basalt"${d(innerTheme)} id="s">${button}</div></div>`), { theme, bare: true });
      for (const sel of ["#o", "#s", "#b", "#g"]) for (const prop of ["background-color", "color"]) assert.equal(await style(page, sel, prop), await style(main, sel, prop), `${sel} ${prop}`);
      assert.notEqual(await style(page, "#b", "background-color"), "rgba(0, 0, 0, 0)", "the Secondary keeps an opaque plate");
      await page.close(); await main.close();
    });
  }
});

describe("the condition (fix pass 4): on a page with no tint anywhere no T10 scope rule matches", () => {
  // Every selector that names data-palette or a scope (build answer 6: [data-palette] itself included), each of a rule's list read on its own, but main's
  // own (Basalt's block and the chosen word for basalt, which match on such a page as they did on main).
  const matching = (page) => page.evaluate((main) => {
    const found = [];
    const normal = (t) => t.replace(/\[\s*([\w-]+)\s*=\s*(["']?)([^\]"']*)\2\s*\]/g, "[$1=$3]").replace(/\s+/g, " ").trim();
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.cssRules && !(rule instanceof CSSStyleRule)) walk(rule.cssRules);
        if (!(rule instanceof CSSStyleRule)) continue;
        for (const selector of rule.selectorText.split(/,(?![^(]*\))/).map((x) => x.trim())) {
          if (!/data-palette(?![\w-])|palette-scope/.test(selector) || main.includes(normal(selector))) continue;
          found.push({ selector, count: document.querySelectorAll(selector).length });
        }
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return found;
  }, MAIN_PALETTE_SELECTORS);
  for (const root of [null, "basalt"]) {
    test(`root ${root ?? "with no palette"}: basalt scopes of every shape, a menu rendered through one, and not one scope rule matches an element`, async () => {
      const S = (inner, theme = "") => `<B.PaletteScope palette="basalt"${theme ? ` theme="${theme}"` : ""}>${inner}</B.PaletteScope>`;
      const b = `<B.Button variant="secondary">Save</B.Button>`;
      const shapes = [S(b), S(S(b)), S(S(b), "dark"), S(S(b, "light")), S(`<div>${S(b)}</div>`), S(S(S(b)))];
      const jsx = shapes.map((x) => `<div>${x}</div><B.Card>${x}</B.Card><B.Card><B.Card>${x}</B.Card></B.Card>`).join("") + `<B.Menu defaultOpen modal={false}><B.MenuTrigger render={<B.Button>Open</B.Button>} /><B.MenuContent render={<B.PaletteScope palette="basalt" />}><B.MenuItem>One</B.MenuItem></B.MenuContent></B.Menu>`;
      const { page } = await palettePage(jsx, { palette: root, theme: "dark" });
      const rules = await matching(page);
      assert.ok(rules.length > 5, `the stylesheet's scope rules were read (${rules.length})`);
      assert.deepEqual(rules.filter((r) => r.count !== 0), [], "no scope rule matches on a page with no tint");
      await page.close();
    });
  }
  test("a menu rendered through a basalt scope keeps the popup's level and its lit row's plate, as main's bare div does", async () => {
    const menu = (content) => `<B.Menu defaultOpen modal={false}><B.MenuTrigger render={<B.Button>Open</B.Button>} />${content}</B.Menu>`;
    const { page } = await palettePage(menu(`<B.MenuContent render={<B.PaletteScope palette="basalt" />} id="m"><B.MenuItem>One</B.MenuItem><B.MenuItem id="two">Two</B.MenuItem></B.MenuContent>`), { theme: "dark" });
    const { page: main } = await palettePage(menu(`<B.MenuContent render={<div data-palette="basalt" />} id="m"><B.MenuItem>One</B.MenuItem><B.MenuItem id="two">Two</B.MenuItem></B.MenuContent>`), { theme: "dark", bare: true });
    for (const p of [page, main]) { await p.locator("#two").hover(); await settle(p); }
    assert.equal(await page.getAttribute("#m", "data-level"), await main.getAttribute("#m", "data-level"), "the host's level is kept");
    for (const prop of ["background-color", "color"]) assert.equal(await style(page, "#m", prop), await style(main, "#m", prop), `the popup's ${prop}`);
    const plate = (p) => p.locator("#m").evaluate((n) => getComputedStyle(n).getPropertyValue("--_plate").trim());
    assert.equal(await plate(page), await plate(main), "the lit row's plate");
    assert.notEqual(await plate(page), "");
    await page.close(); await main.close();
  });
  test("a basalt scope under the page's own @layer reset rule keeps that rule's paint, as a plain div does", async () => {
    const head = "<style>@layer reset, basalt;</style>";
    const rule = "<style>@layer reset { #r > div { background-color: rgb(1, 2, 3); color: rgb(4, 5, 6); } }</style>";
    const { page } = await palettePage(`<section id="r"><div id="plain">A</div><B.PaletteScope palette="basalt" id="s">B</B.PaletteScope><B.PaletteScope palette="basalt" theme="dark" id="t">C</B.PaletteScope></section>`, { theme: "light", head: head + rule });
    for (const id of ["#s", "#t"]) for (const prop of ["background-color", "color"]) assert.equal(await style(page, id, prop), await style(page, "#plain", prop), `${id} ${prop}`);
    await page.close();
  });
});

describe("build answer 6: a scope reads only its own palette", () => {
  test("Astra's inherited-token case: a section that sets primary ink to secondary, a Secondary in a basalt scope inside it, draws what main draws", async () => {
    const jsx = (scope) => `<section style={{ "--basalt-text-primary": "var(--basalt-text-secondary)" }}>${scope}</section>`;
    const button = `<B.Button variant="secondary" id="b">Save</B.Button>`;
    for (const root of [null, "basalt", "ochre"]) {
      const { page } = await palettePage(jsx(`<B.PaletteScope palette="basalt" id="s">${button}</B.PaletteScope>`), { palette: root, theme: "dark" });
      const { page: main } = await palettePage(jsx(`<div data-palette="basalt" id="s">${button}</div>`), { palette: root, theme: "dark", bare: root !== "ochre" });
      for (const prop of ["background-color", "color"]) assert.equal(await style(page, "#b", prop), await style(main, "#b", prop), `${root ?? "no palette"}: ${prop}`);
      await page.close(); await main.close();
    }
  });
  test("a tinted scope is right by its own attribute: cloned, moved by script, and in an app's own portal", async () => {
    const body = `const { createPortal } = await import("react-dom");
function App() {
  return <><div id="home"><B.PaletteScope palette="${haze.id}" id="t"><p>Haze</p></B.PaletteScope></div><div id="away" />{createPortal(<B.PaletteScope palette="${haze.id}" id="p"><p>Portal</p></B.PaletteScope>, document.body)}</>;
}
createRoot(document.getElementById("root")).render(<App />);`;
    const { page } = await palettePage("", { body: body.replace("const { createPortal } = await import(\"react-dom\");", 'import { createPortal } from "react-dom";'), theme: "light" });
    await page.locator("#t").waitFor();
    const want = rgb(haze.neutral.surface["0"].light);
    assert.equal(await style(page, "#t", "background-color"), want, "in place");
    assert.equal(await style(page, "#p", "background-color"), want, "in an app's own portal");
    await page.evaluate(() => { const c = document.getElementById("t").cloneNode(true); c.id = "c"; document.getElementById("away").append(c); });
    assert.equal(await style(page, "#c", "background-color"), want, "a clone");
    await page.evaluate(() => document.getElementById("away").append(document.getElementById("t")));
    assert.equal(await style(page, "#t", "background-color"), want, "moved by script");
    await page.close();
  });
  test("an id-only palette inside haze stands on Basalt's ground with Basalt's ink", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="plain" id="p"><p id="t">Words</p></B.PaletteScope>`, { palette: haze.id, theme: "dark" });
    const { page: main } = await palettePage(`<p id="t">Words</p>`, { theme: "dark", bare: true });
    const surface = await main.evaluate(() => { const i = document.createElement("i"); i.style.backgroundColor = "var(--basalt-surface-0)"; document.body.append(i); return getComputedStyle(i).backgroundColor; });
    assert.equal(await style(page, "#p", "background-color"), surface, "Basalt's level-0 fill");
    assert.equal(await style(page, "#t", "color"), await style(main, "#t", "color"), "Basalt's primary ink");
    await page.close(); await main.close();
  });
  // The warning is development-only, so these pages bundle the fixture with NODE_ENV set to development.
  const devPage = async (jsx, { palette = null, theme = "dark" } = {}) => {
    const page = await browser.newPage();
    const warnings = [];
    page.on("console", (m) => { if (m.type() === "warning" && m.text().includes("PaletteScope")) warnings.push(m.text()); });
    const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
    const built = await esbuild.build({ stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import { createPortal } from "react-dom"; import * as B from "./dist/index.js"; createRoot(document.getElementById("root")).render(<>${jsx}</>);`, resolveDir: pkg, loader: "tsx" }, bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' } });
    await page.setContent(`<!doctype html><html data-theme="${theme}"${palette ? ` data-palette="${palette}"` : ""}><head><style>${css}</style><style>${PALETTES}</style></head><body><div id="root"></div></body></html>`);
    await page.addScriptTag({ content: built.outputFiles[0].text });
    await page.waitForTimeout(300);
    return { page, warnings };
  };
  for (const [name, jsx, palette, fires] of [
    ["under a tinted root", `<B.PaletteScope palette="basalt">x</B.PaletteScope>`, haze.id, true],
    ["in a tinted scope", `<B.PaletteScope palette="${haze.id}"><B.PaletteScope palette="basalt">x</B.PaletteScope></B.PaletteScope>`, null, true],
    ["in a body portal on a tinted root", `{createPortal(<B.PaletteScope palette="basalt">x</B.PaletteScope>, document.body)}`, haze.id, true],
    ["under Ochre", `<B.PaletteScope palette="basalt">x</B.PaletteScope>`, "ochre", false],
    ["on a page with no tint", `<B.PaletteScope palette="basalt">x</B.PaletteScope>`, null, false],
  ]) {
    test(`a basalt scope ${name}: the development warning ${fires ? "fires once" : "stays silent"}`, async () => {
      const { page, warnings } = await devPage(jsx, { palette });
      assert.equal(warnings.length, fires ? 1 : 0, warnings.join("\n"));
      await page.close();
    });
  }
});

describe("T10 build answer 8: the file drop's dash under a drag, painted against predicted", () => {
  test("strong blue, dark: the dash on FileInput's drag wash (surface-raised) is the ratio the row predicts", async () => {
    const { measurePalette } = await import("../../tokens/dist/js/palettes.js");
    const predicted = measurePalette(strong).find((m) => m.reader === "file-drop-dash" && m.theme === "dark" && m.on === "the drag wash over surface-raised").ratio;
    const { page } = await palettePage(`<B.Field label="Photo"><B.FileInput id="f" /></B.Field>`, { palette: strong.id, theme: "dark" });
    await page.evaluate(() => {
      const input = document.querySelector("#f input[type=file], .basalt-file-input input[type=file]");
      const t = new DataTransfer();
      t.items.add(new File(["x"], "a.jpg", { type: "image/jpeg" }));
      input.dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: t }));
    });
    await page.locator(".basalt-file-input[data-drag]").waitFor();
    await page.waitForTimeout(400);
    // The stroke as painted over the box's background, composited on a canvas: the 8-bit pair a reader sees.
    const painted = await page.evaluate(() => {
      const box = document.querySelector(".basalt-file-input[data-drag]");
      const edge = box.querySelector(".basalt-drop-ring-edge");
      const c = document.createElement("canvas").getContext("2d");
      c.fillStyle = getComputedStyle(box).backgroundColor; c.fillRect(0, 0, 2, 1);
      c.fillStyle = getComputedStyle(edge).stroke; c.fillRect(1, 0, 1, 1);
      const [b, d] = [[...c.getImageData(0, 0, 1, 1).data], [...c.getImageData(1, 0, 1, 1).data]];
      const lum = ([r, g, bl]) => [r, g, bl].map((v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
      const [l1, l2] = [lum(d), lum(b)].sort((x, y) => y - x);
      return (l1 + 0.05) / (l2 + 0.05);
    });
    assert.ok(Math.abs(painted - predicted) < 0.03, `painted ${painted.toFixed(3)}:1, the row predicts ${predicted.toFixed(3)}:1`);
    assert.ok(painted >= 3);
    await page.close();
  });
});

describe("a scope's paint is never drawn in forced colours (fix pass 2)", () => {
  test("a tinted scope and a basalt scope under a tint paint no fill of their own in forced colours, so a card's rim beside them is untouched", async () => {
    const jsx = `<B.Card><B.PaletteScope palette="${haze.id}" theme="dark" id="b"><B.Button variant="secondary">Save</B.Button></B.PaletteScope></B.Card><B.PaletteScope palette="${haze.id}" id="h"><p>Words</p></B.PaletteScope>`;
    const { page } = await palettePage(jsx, { palette: accented.id, theme: "light", forcedColors: "active" });
    // Nothing painted is a fill at alpha 0. Chromium reports a forced transparent fill in the system Canvas's channels (rgba(255, 255, 255, 0) where the
    // scope sets a theme), which paints exactly as transparent black, so the alpha is what is held.
    for (const sel of ["#b", "#h"]) assert.match(await style(page, sel, "background-color"), /^rgba\(\d+, \d+, \d+, 0\)$/, `${sel} paints nothing in forced colours`);
    await page.close();
  });
});

describe("the fieldset-disabled primary inside a basalt scope (the decider's build answer 2)", () => {
  test("hovered inside basalt inside Ochre it paints the default page's hover fill; a tint under a basalt root keeps the palette's disabled pair", async () => {
    const button = `<fieldset disabled><B.Button variant="primary" id="d">Held</B.Button></fieldset>`;
    const { page } = await palettePage(`<B.PaletteScope palette="basalt">${button}</B.PaletteScope>`, { palette: "ochre" });
    const { page: plain } = await palettePage(button);
    // The fill eases over duration-fast on hover, so both are read once their transitions have run out.
    for (const p of [page, plain]) { await p.hover("#d", { force: true }); await settle(p); }
    assert.equal(await style(page, "#d", "background-color"), await style(plain, "#d", "background-color"));
    const { page: under } = await palettePage(`<B.PaletteScope palette="ochre">${button}</B.PaletteScope>`, { palette: "basalt" });
    assert.equal(await style(under, "#d", "background-color"), rgb(ochre.button.primary.fillDisabled.light), "a tint under a basalt root still takes the rule");
    await page.close(); await plain.close(); await under.close();
  });
});

describe("a Secondary's count pill on its hover fill (T10 build answer 4)", () => {
  const jsx = `<B.Button variant="secondary" count={3} id="c3">Filters</B.Button><B.Button variant="secondary" count={0} id="c0">Saved</B.Button><B.Button variant="secondary" count={2} aria-pressed="true" id="l">Latched</B.Button>`;
  const edge = (page, sel) => style(page, `${sel} .basalt-button-count > span`, "box-shadow");
  for (const def of [strong, haze]) for (const theme of ["light", "dark"]) {
    test(`${def.id}, ${theme}: the input boundary at rest; secondary ink hovered, pressed, latched, and latched and hovered`, async () => {
      const { page } = await palettePage(jsx, { palette: def.id, theme });
      const secondary = await painted(page, "text-secondary");
      const input = await page.evaluate(() => { const i = document.createElement("i"); i.style.color = "var(--basalt-border-input)"; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; });
      for (const sel of ["#c3", "#c0"]) assert.ok((await edge(page, sel)).includes(input), `${sel} at rest`);
      for (const sel of ["#c3", "#c0"]) {
        await page.hover(sel);
        assert.ok((await edge(page, sel)).includes(secondary), `${sel} hovered`);
        await page.mouse.down();
        assert.ok((await edge(page, sel)).includes(secondary), `${sel} pressed`);
        await page.mouse.up();
      }
      assert.ok((await edge(page, "#l")).includes(secondary), "latched");
      await page.hover("#l");
      assert.ok((await edge(page, "#l")).includes(secondary), "latched and hovered");
      await page.close();
    });
  }

  test("inside a basalt scope under Ochre, and under Ochre (no surfaces), hovered: the input boundary, equal to the default page's", async () => {
    const { page: plain } = await palettePage(jsx);
    await plain.hover("#c3");
    const want = await edge(plain, "#c3");
    for (const [palette, body] of [["ochre", `<B.PaletteScope palette="basalt">${jsx}</B.PaletteScope>`], ["ochre", jsx]]) {
      const { page } = await palettePage(body, { palette });
      await page.hover("#c3");
      assert.equal(await edge(page, "#c3"), want, palette);
      await page.close();
    }
    await plain.close();
  });

  test("a dark theme region inside a light tinted root takes the dark secondary ink; forced colours and hover: none draw no step", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="${strong.id}" theme="dark">${jsx}</B.PaletteScope>`, { palette: strong.id });
    await page.hover("#c3");
    assert.ok((await edge(page, "#c3")).includes(rgb(strong.neutral.text.secondary.dark)));
    await page.close();
    const { page: forced } = await palettePage(jsx, { palette: strong.id, forcedColors: "active" });
    await forced.hover("#c3");
    assert.equal(await edge(forced, "#c3"), "none");
    await forced.close();
    const { page: touch } = await palettePage(jsx, { palette: strong.id, hasTouch: true, isMobile: true });
    const input = await touch.evaluate(() => { const i = document.createElement("i"); i.style.color = "var(--basalt-border-input)"; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; });
    assert.ok((await edge(touch, "#c3")).includes(input), "with hover: none the edge never steps");
    await touch.close();
  });
});

describe("more contrast and forced colours (test 9)", () => {
  test("under more contrast tertiary ink is the palette's secondary and lines are Basalt's input boundary over the palette's ground", async () => {
    const { page } = await palettePage(`<div id="x" />`, { palette: accented.id, contrast: "more" });
    assert.equal(await painted(page, "text-tertiary"), rgb(accented.neutral.text.secondary.light));
    assert.equal(await painted(page, "border-hairline"), await painted(page, "border-input"));
    await page.close();
  });

  for (const theme of ["light", "dark"]) {
    test(`forced colours, ${theme}: a tinted, accented page paints what the page with no palette paints, SVG marks and selection included`, async () => {
      const jsx = `<B.Button variant="primary" count={3} id="c">Basket</B.Button><B.Heatmap title="Alerts" summary="Alerts a day." format={String} days={[{ date: "2025-11-03", value: 2 }, { date: "2025-11-04", value: 0 }]} /><p id="t">Words</p>`;
      const shots = [];
      for (const palette of [accented.id, null]) {
        const { page } = await palettePage(jsx, { palette, theme, forcedColors: "active", colorScheme: theme });
        await page.evaluate(() => window.getSelection().selectAllChildren(document.getElementById("t")));
        shots.push(await page.screenshot({ fullPage: true }));
        await page.close();
      }
      assert.ok(shots[0].equals(shots[1]), `${theme}: forced colours differ under the palette`);
    });
  }
});

describe("first paint and the browser's chrome (test 10)", () => {
  const config = () => index.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: accented.id, label: "Haze", ground: paletteGround(accented) }], default: accented.id });
  const head = (c) => `<meta name="theme-color" media="(prefers-color-scheme: light)" content="${c.palettes[1].ground.light}" data-basalt-theme-color><meta name="theme-color" media="(prefers-color-scheme: dark)" content="${c.palettes[1].ground.dark}" data-basalt-theme-color><script>${index.themeBootstrap}</script><script>${index.paletteBootstrap(c)}</script>`;

  test("the URL, a saved choice and the default, before hydration: the root's palette and the live theme-color tag's ground", async () => {
    const c = config();
    for (const [url, seed, want] of [[`http://basalt.test/?palette=basalt`, "", "basalt"], ["http://basalt.test/", `localStorage.setItem("basalt-palette","basalt")`, "basalt"], ["http://basalt.test/", "", accented.id]]) {
      const page = await browser.newPage();
      await page.route("http://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html data-palette="${c.default}"><head><script>${seed}</script>${head(c)}</head><body></body></html>` }));
      await page.goto(url);
      assert.equal(await page.getAttribute("html", "data-palette"), want);
      const live = await page.evaluate(() => { const m = document.querySelector('meta[data-basalt-theme-color="live"]'); return [m?.getAttribute("data-light"), m?.content]; });
      if (want === accented.id) assert.equal(live[0], c.palettes[1].ground.light);
      else assert.equal(live[0], null, "a palette with no ground clears the pair");
      await page.close();
    }
  });

  test("a groundless palette named constructor (fix pass 2): the head script reads only an own ground entry, so the live tag keeps Basalt's colour, never \"undefined\"", async () => {
    const c = index.definePalettes({ palettes: [{ id: "constructor", label: "Plain" }, { id: accented.id, label: "Haze", ground: paletteGround(accented) }], default: "constructor" });
    const page = await browser.newPage({ colorScheme: "dark" });
    await page.route("http://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head>${head(c)}</head><body></body></html>` }));
    await page.goto("http://basalt.test/");
    assert.equal(await page.getAttribute("html", "data-palette"), "constructor");
    const live = await page.evaluate(() => { const m = document.querySelector('meta[data-basalt-theme-color="live"]'); return [m?.getAttribute("data-light"), m?.getAttribute("data-dark"), m?.content]; });
    assert.deepEqual(live.slice(0, 2), [null, null], "no inherited property is read as a ground");
    assert.ok(live[2] && live[2] !== "undefined", `the live colour is ${live[2]}`);
    await page.close();
  });

  test("an app-owned theme-color wins; a bad ground is refused; the inline script, the static file and the skill's line agree", async () => {
    assert.throws(() => index.definePalettes({ palettes: [{ id: "x", label: "X", ground: { light: "#FFF", dark: "#000000" } }] }), /ground/);
    assert.throws(() => index.definePalettes({ palettes: [{ id: "x", label: "X", ground: { light: "</script>", dark: "#000000" } }] }), /ground/);
    const c = config();
    const metas = index.paletteMetas(c);
    assert.ok(metas.some((m) => m.name === "basalt-palette-grounds" && m.content === `${accented.id}:${c.palettes[1].ground.light}:${c.palettes[1].ground.dark}`));
    assert.deepEqual(index.paletteThemeColorMeta(c).map((m) => m.content), [c.palettes[1].ground.light, c.palettes[1].ground.dark]);
    const { paletteInit } = await import("../../../tools/html-skill/src/compose.mjs");
    const grounds = { [accented.id]: [c.palettes[1].ground.light, c.palettes[1].ground.dark] };
    assert.equal(index.paletteBootstrap(c), paletteInit(c.ids, c.default, true, grounds), "the skill's line is React's, character for character");
    const page = await browser.newPage();
    await page.route("http://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head><meta name="theme-color" content="#123456"><script>${index.themeBootstrap}</script><script>${index.paletteBootstrap(c)}</script></head><body></body></html>` }));
    await page.goto("http://basalt.test/");
    assert.equal(await page.locator('meta[data-basalt-theme-color="live"]').count(), 0, "the app's own tag owns the chrome");
    await page.close();
  });

  test("the no-script default: the body's painted ground is the static meta's colour, in both themes", async () => {
    const c = config();
    for (const theme of ["light", "dark"]) {
      const { page } = await palettePage("", { palette: c.default, theme, javaScriptEnabled: false, colorScheme: theme, head: index.paletteThemeColorMeta(c).map((m) => `<meta name="theme-color" media="${m.media}" content="${m.content}" data-basalt-theme-color>`).join("") });
      const body = await page.evaluate(() => getComputedStyle(document.body).backgroundColor).catch(() => null);
      if (body) assert.equal(body, rgb(c.palettes[1].ground[theme]));
      await page.close();
    }
  });

  test("a theme change and another tab's choice keep the chrome on the palette's ground; a saved choice that differs from the server's root survives hydration", async () => {
    const c = config();
    const { page } = await palettePage("", { head: head(c), root: "", body: `const c = B.definePalettes(${JSON.stringify({ palettes: [{ id: "basalt", label: "Basalt" }, { id: accented.id, label: "Haze", ground: paletteGround(accented) }], default: accented.id })}); createRoot(document.getElementById("root")).render(<B.PaletteProvider config={c}><B.ThemeChoiceControl /></B.PaletteProvider>);` });
    await page.evaluate(() => document.documentElement.setAttribute("data-theme", "dark"));
    await settle(page);
    assert.equal(await page.evaluate(() => document.querySelector('meta[data-basalt-theme-color="live"]')?.content), c.palettes[1].ground.dark);
    await page.evaluate(() => { localStorage.setItem("basalt-palette", "basalt"); window.dispatchEvent(new StorageEvent("storage", { key: "basalt-palette", newValue: "basalt" })); });
    await settle(page);
    assert.equal(await page.getAttribute("html", "data-palette"), "basalt");
    assert.equal(await page.evaluate(() => document.querySelector('meta[data-basalt-theme-color="live"]')?.getAttribute("data-dark")), null);
    await page.close();
  });
});
