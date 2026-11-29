// T10 in the HTML skill (cimip-gaps-3 T10, DECISIONS 422, tests 8 and 11): plain parts carry no palette hook (so a plain page is the page before T10, byte
// for byte: the build measured it on every fixture against af3ade02), the generated scope rules give a scope the level it sits in, compose refuses a named
// palette without the class and composes the command menu's <script data-palette> unchanged, --derive-palette, a nested scope's own surfaces, and print
// under a palette. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, test } from "node:test";
import { fileURLToPath } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose, loadPalettes, parseDeriveSpec } from "../../../.agent/skills/basalt-html/compose.mjs";
import { scopeAliasRules, withoutPaletteLines } from "../build.mjs";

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
  for (const name of ["art", "commands", "kitchen-sink", "rest"]) {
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
  assert.match(rules, /@layer basalt \{ %panel% %panel% \.palette-scope:not\(%panel%\) \{ --panel-bg: var\(--basalt-surface-2\); \} \}/);
  assert.match(rules, /\.float\.modal \.palette-scope:not\(%panel%\)/);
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

test("a scope inside [data-level=\"1\"] .card is level 2, inside .float is level 1, inside .float.modal .card level 2, each in its own palette", async () => {
  const both = await loadPalettes(["basalt"], { derive: ["id=haze,hue=245,strength=50"] });
  const body = `<div data-level="1"><div class="card" id="c2"><div class="palette-scope" data-palette="basalt" id="s2">Two</div></div></div>
<div class="panel float" id="f"><div class="palette-scope" data-palette="basalt" id="s1">One</div></div>
<dialog class="panel float modal" open id="m"><div class="card"><div class="palette-scope" data-palette="basalt" id="sm">Two</div></div></dialog>`;
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  // A real tinted root (fix pass 1): the page is haze, so each basalt scope is a boundary, and its fill must differ from the tint's own level.
  const html = compose(body, { fonts: false, palettes: both }).html.replace(/<html lang="en" data-palette="basalt">/, '<html lang="en" data-palette="haze" data-theme="dark">');
  assert.match(html, /<html lang="en" data-palette="haze" data-theme="dark">/);
  await page.setContent(html);
  const tintSurface = (level) => page.evaluate((l) => { const i = document.createElement("i"); i.style.color = `var(--basalt-surface-${l})`; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; }, level);
  const fill = (id) => page.evaluate((i) => getComputedStyle(document.getElementById(i)).backgroundColor, id);
  const basaltSurface = (level) => page.evaluate((l) => { const i = document.createElement("i"); i.style.color = `var(--basalt-surface-${l})`; document.getElementById("s1").append(i); const c = getComputedStyle(i).color; i.remove(); return c; }, level);
  assert.equal(await fill("s2"), await basaltSurface(2), "inside [data-level=1] .card: level 2, Basalt's");
  assert.equal(await fill("s1"), await basaltSurface(1), "inside .float: level 1");
  assert.equal(await fill("sm"), await basaltSurface(2), "inside .float.modal .card: level 2");
  for (const [id, level] of [["s2", 2], ["s1", 1], ["sm", 2]]) assert.notEqual(await fill(id), await tintSurface(level), `${id}: Basalt's own level, not the tint's`);
  // A basalt scope with no tint above it is no boundary: it paints nothing (fix pass 1, finding 2).
  const plain = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await plain.setContent(compose('<div style="background: var(--basalt-surface-sunken); color: var(--basalt-text-secondary)" id="w"><div class="palette-scope" data-palette="basalt" id="b"><p id="t">Words</p></div></div>', { fonts: false, palettes: both }).html);
  assert.equal(await plain.evaluate(() => getComputedStyle(document.getElementById("b")).backgroundColor), "rgba(0, 0, 0, 0)");
  assert.equal(await plain.evaluate(() => getComputedStyle(document.getElementById("t")).color), await plain.evaluate(() => getComputedStyle(document.getElementById("w")).color));
  await plain.close();
  await page.close();
});

test("print under a palette: a nested explicit dark scope prints dark, as the skill's print path does today", async () => {
  const page = await browser.newPage();
  await page.setContent(compose('<div data-theme="dark" id="d"><p>Dark words</p></div>', { fonts: false, palettes: tint }).html);
  await page.emulateMedia({ media: "print" });
  const dark = await page.evaluate(() => getComputedStyle(document.getElementById("d")).colorScheme);
  assert.equal(dark, "dark", "the skill drops the token sheet's print block; unifying the two print paths is backlog");
  await page.close();
});
