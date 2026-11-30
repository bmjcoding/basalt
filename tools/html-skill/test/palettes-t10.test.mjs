// T10 in the HTML skill (cimip-gaps-3 T10, DECISIONS 422, tests 8 and 11): plain parts carry no palette hook (so a plain page is the page before T10, byte
// for byte: the build measured it on every fixture against af3ade02), the generated scope rules give a scope the level it sits in, compose refuses a named
// palette without the class and composes the command menu's <script data-palette> unchanged, --derive-palette, a nested scope's own surfaces, and print
// under a palette. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose, loadPalettes, parseDeriveSpec } from "../../../.agent/skills/basalt-html/compose.mjs";
import { scopeAliasRules, withoutPaletteLines } from "../build.mjs";
import { samePaint } from "./support.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const parts = path.join(here, "..", "..", "..", ".agent", "skills", "basalt-html", "parts");
const fixture = (name) => fs.readFileSync(path.join(here, "fixtures", `${name}.body.html`), "utf8");

let browser;
let tint;
before(async () => {
  browser = await chromium.launch(launchOptions());
  tint = await loadPalettes([], { derive: ["id=haze,hue=245,strength=50,accent=255"] });
});
after(async () => { await browser?.close(); });

test("every plain part carries no palette hook, the art part included; the wrapped slices and palette-only lines have their twins", () => {
  for (const file of fs.readdirSync(parts).filter((f) => /\.(css|js)$/.test(f) && f !== "palette-rules.css")) {
    const text = fs.readFileSync(path.join(parts, file), "utf8");
    assert.ok(!text.includes("--basalt-palette-"), `${file} reads a token hook`);
    assert.ok(!text.includes("_basalt-palette-on-ink"), `${file} reads the on-ink`);
  }
  for (const twin of ["core.css", "art.css", "diagram-export.js"]) assert.ok(fs.existsSync(path.join(parts, "palettes", twin)), `parts/palettes/${twin}`);
  // The decider withdrew the theme copy (build answer 3): the tooltip and the diagram viewer copy their opener's palette only, as on main.
  for (const gone of ["tooltip.js", "diagram-zoom.js"]) assert.ok(!fs.existsSync(path.join(parts, "palettes", gone)), `parts/palettes/${gone} is gone`);
  assert.equal(withoutPaletteLines("a;\n  /* basalt:palettes */\n  b;\n  /* /basalt:palettes */\nc;"), "a;\nc;");
});

test("a plain page composes with no palette rule, a page with art and one with the command menu's <script data-palette> among them", () => {
  // #195 took the command list out of the skill and its fixture with it; the kitchen sink still holds a <script data-palette>.
  for (const name of ["art", "kitchen-sink", "rest"]) {
    const { html } = compose(fixture(name), { fonts: false });
    assert.ok(!html.includes("--basalt-palette-") && !html.includes("palette-scope"), `${name}: a palette rule on a plain page`);
  }
  assert.match(fixture("kitchen-sink"), /<script type="application\/json" data-palette>/);
});

test("compose refuses an element that names a palette without the scope class; an attribute with no value names none", () => {
  assert.throws(() => compose('<p data-palette="haze">Words</p>', { fonts: false }), /class="palette-scope"/);
  assert.doesNotThrow(() => compose('<div class="palette-scope" data-palette="haze"><p>Words</p></div>', { fonts: false }));
  assert.doesNotThrow(() => compose('<button data-open-palette>Open</button><script type="application/json" data-palette>{ "groups": [] }</script>', { fonts: false }));
});

test("the scope alias rules are generated from every rule that sets a panel alias, inside the same at-rules", () => {
  const rules = scopeAliasRules(['@layer basalt { %panel% %panel% { --panel-bg: var(--basalt-surface-2); background: red; } .float.modal { --panel-well: var(--basalt-surface-sunken); } @supports not (color: light-dark(white, black)) { %panel% { --panel-plate: x; } } }']);
  // A scope in a palette but basalt takes the aliases; the rule names the scope's own palette (build answer 6).
  assert.match(rules, /@layer basalt \{ %panel% %panel% \.palette-scope:not\(%panel%, \[data-palette="basalt"\], \[data-palette=""\]\):where\(\[data-palette\]\) \{ --panel-bg: var\(--basalt-surface-2\); \} \}/);
  assert.match(rules, /\.float\.modal \.palette-scope:not\(%panel%, \[data-palette="basalt"\], \[data-palette=""\]\):where\(\[data-palette\]\)/);
  assert.match(rules, /@supports not \(color: light-dark\(white, black\)\) \{ %panel% \.palette-scope/);
  assert.ok(!rules.includes("background: red"), "only the alias declarations");
});

test("--derive-palette: the spec is parsed, a failing one fails composition, and the page's chrome and head line take the verified ground", async () => {
  assert.deepEqual(parseDeriveSpec("id=haze,hue=245,strength=50,accent=255,correct=false"), { id: "haze", ground: { hue: 245, strength: 50 }, accent: 255, correct: false });
  assert.throws(() => parseDeriveSpec("id=haze,hue=245"), /hue and strength together/);
  await assert.rejects(loadPalettes([], { derive: ["id=bad,hue=245,strength=50,correct=false"] }), /fails/);
  const { html } = compose("<h1>Tinted</h1>", { fonts: false, palettes: tint });
  assert.match(html, /<html lang="en" data-palette="haze">/);
  assert.match(html, /<meta name="theme-color" media="\(prefers-color-scheme: light\)" content="#eff7fe" data-basalt-theme-color>/);
  assert.match(html, /<meta name="basalt-palette-grounds" content="haze:#eff7fe:#030b13">/);
  assert.match(html, /,\{"haze":\["#eff7fe","#030b13"\]\}\);/);
});

// A page with basalt scopes is composed with palettes that set no neutral group (build answer 6: beside one that does, compose refuses a basalt scope).
const OCHRE = path.join(here, "..", "..", "..", "packages", "tokens", "test", "palettes", "ochre.mjs");

test("a tinted scope inside [data-level=\"1\"] .card is level 2, inside .float is level 1, inside .float.modal .card level 2, each in its own palette", async () => {
  const both = await loadPalettes(["basalt"], { derive: ["id=haze,hue=245,strength=50"] });
  const body = `<div data-level="1"><div class="card" id="c2"><div class="palette-scope" data-palette="haze" id="s2">Two</div></div></div>
<div class="panel float" id="f"><div class="palette-scope" data-palette="haze" id="s1">One</div></div>
<dialog class="panel float modal" open id="m"><div class="card"><div class="palette-scope" data-palette="haze" id="sm">Two</div></div></dialog>`;
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await page.setContent(compose(body, { fonts: false, palettes: both }).html);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
  const fill = (id) => page.evaluate((i) => getComputedStyle(document.getElementById(i)).backgroundColor, id);
  const surface = (within, level) => page.evaluate(([w, l]) => { const i = document.createElement("i"); i.style.color = `var(--basalt-surface-${l})`; document.getElementById(w).append(i); const c = getComputedStyle(i).color; i.remove(); return c; }, [within, level]);
  assert.equal(await fill("s2"), await surface("s2", 2), "inside [data-level=1] .card: level 2, haze's");
  assert.equal(await fill("s1"), await surface("s1", 1), "inside .float: level 1");
  assert.equal(await fill("sm"), await surface("sm", 2), "inside .float.modal .card: level 2");
  assert.notEqual(await fill("s2"), await surface("c2", 2), "haze's level, not Basalt's");
  await page.close();
  // A basalt scope with no tint above it paints nothing (fix pass 1, finding 2), on a page composed with Basalt and Ochre.
  const noTint = await loadPalettes(["basalt", OCHRE]);
  const plain = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await plain.setContent(compose('<div style="background: var(--basalt-surface-sunken); color: var(--basalt-text-secondary)" id="w"><div class="palette-scope" data-palette="basalt" id="b"><p id="t">Words</p></div></div>', { fonts: false, palettes: noTint }).html);
  assert.equal(await plain.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
  assert.equal(await plain.evaluate(() => getComputedStyle(document.getElementById("b")).backgroundColor), "rgba(0, 0, 0, 0)");
  assert.equal(await plain.evaluate(() => getComputedStyle(document.getElementById("t")).color), await plain.evaluate(() => getComputedStyle(document.getElementById("w")).color));
  await plain.close();
});

test("a card that is itself a basalt scope keeps the card's paint; two directly nested basalt scopes in a card keep the card's plate", async () => {
  const noTint = await loadPalettes(["basalt", OCHRE]);
  for (const scheme of ["dark", "light"]) {
    for (const root of ["basalt", "ochre"]) {
      const page = await (await browser.newContext({ colorScheme: scheme })).newPage();
      await page.setContent(compose(`<div class="card" id="plain">Words</div><div class="card palette-scope" data-palette="basalt" id="scoped">Words</div>
<div class="card"><button class="btn" data-variant="secondary" id="ref">Save</button></div>
<div class="card"><div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="basalt"><button class="btn" data-variant="secondary" id="nested">Save</button></div></div></div>`, { fonts: false, palettes: noTint }).html);
      await page.evaluate((r) => document.documentElement.setAttribute("data-palette", r), root);
      const css = (id, prop) => page.evaluate(([i, p]) => getComputedStyle(document.getElementById(i))[p], [id, prop]);
      for (const prop of ["backgroundColor", "color"]) assert.equal(await css("scoped", prop), await css("plain", prop), `${scheme}, ${root}: a basalt card-scope keeps the card's ${prop}`);
      // One colour, which the two paths may write in two notations (srgb from the scope's mix, oklab from the card's): compared as painted.
      const [nested, ref] = [await css("nested", "backgroundColor"), await css("ref", "backgroundColor")];
      assert.ok(nested === ref || samePaint(nested, ref), `${scheme}, ${root}: the nested scopes pass the card's plate through (${nested}, ${ref})`);
      await page.close();
    }
  }
});

test("build answer 6: a scope on any element, tag-looking text in an attribute value, a page's own @layer reset rule, and no scope rule matching with no tint", async () => {
  const noTint = await loadPalettes(["basalt", OCHRE]);
  // A scope is any element with the class and a named palette, a section included; text inside an attribute value that looks like a tag is never read.
  assert.doesNotThrow(() => compose('<section class="palette-scope" data-palette="ochre">x</section>', { fonts: false, palettes: noTint }));
  const copy = '<button class="btn" data-copy=\'<span data-palette="haze">x</span>\'>Copy</button>';
  assert.ok(compose(copy, { fonts: false }).html.includes('data-copy=\'<span data-palette="haze">x</span>\''), "composes unchanged");
  assert.doesNotThrow(() => compose('<p CLASS="palette-scope" DATA-PALETTE="ochre">x</p>', { fonts: false, palettes: noTint }), "upper-case attribute names are read");
  assert.throws(() => compose('<p DATA-PALETTE="ochre">x</p>', { fonts: false }), /without class="palette-scope"/);
  const body = `<style>@layer reset { #r > div { background-color: rgb(1, 2, 3); color: rgb(4, 5, 6); } }</style>
<section id="r"><div id="plain">A</div><div class="palette-scope" data-palette="basalt" id="s">B</div><div class="palette-scope" data-palette="basalt" data-theme="dark" id="t">C</div></section>
<div class="card"><div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="basalt">D</div></div></div><div class="card palette-scope" data-palette="basalt">E</div>`;
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await page.setContent(compose(body, { fonts: false, palettes: noTint }).html);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
  const css = (id, prop) => page.evaluate(([i, p]) => getComputedStyle(document.getElementById(i))[p], [id, prop]);
  for (const id of ["s", "t"]) for (const prop of ["backgroundColor", "color"]) assert.equal(await css(id, prop), await css("plain", prop), `${id} ${prop}`);
  // Every selector naming data-palette or a scope but main's own matches no element on this page.
  const { MAIN_PALETTE_SELECTORS } = await import("../../../scripts/palette-selectors.mjs");
  const hits = await page.evaluate((main) => {
    const found = [];
    const normal = (t) => t.replace(/\[\s*([\w-]+)\s*=\s*(["']?)([^\]"']*)\2\s*\]/g, "[$1=$3]").replace(/\s+/g, " ").trim();
    const walk = (rules) => {
      for (const rule of rules) {
        if (rule.cssRules && !(rule instanceof CSSStyleRule)) walk(rule.cssRules);
        if (!(rule instanceof CSSStyleRule)) continue;
        for (const sel of rule.selectorText.split(/,(?![^(]*\))/).map((x) => x.trim())) if (/data-palette(?![\w-])|palette-scope/.test(sel) && !main.includes(normal(sel)) && document.querySelectorAll(sel).length) found.push(sel);
      }
    };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return found;
  }, MAIN_PALETTE_SELECTORS);
  assert.deepEqual(hits, [], "no scope rule matches with no tint on the page");
  await page.close();
});

test("build answer 6: beside a palette that tints the ground, compose refuses a basalt scope, in the body and in a template, and names the route", async () => {
  const tinting = await loadPalettes(["basalt"], { derive: ["id=haze,hue=245,strength=50"] });
  assert.equal(tinting.tints, true);
  assert.equal((await loadPalettes(["basalt", OCHRE])).tints, false);
  assert.throws(() => compose('<div class="palette-scope" data-palette="basalt">x</div>', { fonts: false, palettes: tinting }), /not supported yet[\s\S]*an id alone/);
  assert.throws(() => compose('<template><div class="palette-scope" data-palette="basalt">x</div></template>', { fonts: false, palettes: tinting }), /not supported yet/);
  assert.throws(() => compose('<template><p data-palette="haze">x</p></template>', { fonts: false, palettes: tinting }), /without class="palette-scope"/);
  assert.doesNotThrow(() => compose('<div class="palette-scope" data-palette="haze">x</div><template><div class="palette-scope" data-palette="haze">y</div></template>', { fonts: false, palettes: tinting }));
});

test("T10 build answer 8: strong blue, dark: the skill file field's dash on its drag wash (surface-1) is the ratio the row predicts", async () => {
  const strongOnly = await loadPalettes([], { derive: ["id=strong,hue=245,strength=100"] });
  const kit = await import("../../../.agent/skills/basalt-html/parts/palette-kit/palettes.js");
  const def = kit.derivePalette({ id: "strong", ground: { hue: 245, strength: 100 } }).palette;
  const predicted = kit.measurePalette(def).find((m) => m.reader === "file-drop-dash" && m.theme === "dark" && m.on === "the drag wash over surface-1").ratio;
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await page.setContent(compose('<div class="field"><label for="p">Photo</label><div class="file-field"><input type="file" id="p"></div></div>', { fonts: false, palettes: strongOnly }).html);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "strong");
  await page.waitForSelector(".file-field[data-ready]");
  await page.evaluate(() => {
    const t = new DataTransfer();
    t.items.add(new File(["x"], "a.jpg", { type: "image/jpeg" }));
    document.querySelector(".file-field input").dispatchEvent(new DragEvent("dragenter", { bubbles: true, cancelable: true, dataTransfer: t }));
  });
  await page.waitForSelector(".file-field[data-drag]");
  await page.waitForTimeout(400);
  const painted = await page.evaluate(() => {
    const box = document.querySelector(".file-field[data-drag]");
    const edge = box.querySelector(".file-field-ring-edge");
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

test("a groundless default palette named constructor (fix pass 2): no static theme-color pair is read from an inherited property", async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "t10-constructor-"));
  fs.writeFileSync(path.join(dir, "constructor.mjs"), "export default { id: \"constructor\" };\n");
  const palettes = await loadPalettes([path.join(dir, "constructor.mjs")], { derive: ["id=haze,hue=245,strength=50"] });
  assert.equal(palettes.default, "constructor");
  assert.equal(palettes.themeColor, null, "the default has no ground, so compose writes no static pair");
  const { html } = compose("<p>Plain</p>", { fonts: false, palettes });
  assert.ok(!html.includes('content="undefined"'));
  const page = await browser.newPage({ colorScheme: "dark" });
  await page.setContent(html);
  const content = await page.evaluate(() => document.querySelector('meta[data-basalt-theme-color="live"]')?.content ?? null);
  assert.ok(content === null || content !== "undefined", `the live colour is ${content}`);
  await page.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

test("print under a palette: a nested explicit dark scope prints dark, as the skill's print path does today", async () => {
  const page = await browser.newPage();
  await page.setContent(compose('<div data-theme="dark" id="d"><p>Dark words</p></div>', { fonts: false, palettes: tint }).html);
  await page.emulateMedia({ media: "print" });
  const dark = await page.evaluate(() => getComputedStyle(document.getElementById("d")).colorScheme);
  assert.equal(dark, "dark", "the skill drops the token sheet's print block; unifying the two print paths is backlog");
  await page.close();
});
