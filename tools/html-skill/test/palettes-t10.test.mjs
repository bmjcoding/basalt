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
  // A tinted scope takes the aliases, and so does a basalt scope at a boundary (compose's data-palette-under); no other basalt scope takes any (fix pass 4).
  assert.match(rules, /@layer basalt \{ %panel% %panel% \.palette-scope:not\(%panel%, \[data-palette="basalt"\]\), %panel% %panel% \.palette-scope\[data-palette="basalt"\]:is\(\[data-palette-under="tint"\], :root\[data-palette\]:not\(\[data-palette="basalt"\]\) \[data-palette-under="root"\]\):not\(%panel%\) \{ --panel-bg: var\(--basalt-surface-2\); \} \}/);
  assert.match(rules, /\.float\.modal \.palette-scope:not\(%panel%, \[data-palette="basalt"\]\)/);
  assert.ok(!rules.includes("_basalt-tinted") && !rules.includes("-up)"), "no flag and no stash");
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
  // A real tinted root (fix pass 2): haze is the only palette compose lists, so it is the default the head script resolves and writes on <html>; basalt
  // scopes still compose (Basalt's own block is always there). The live root is read after the scripts run.
  const hazeOnly = await loadPalettes([], { derive: ["id=haze,hue=245,strength=50"] });
  const body = `<div data-level="1"><div class="card" id="c2"><div class="palette-scope" data-palette="basalt" id="s2">Two</div></div></div>
<div class="panel float" id="f"><div class="palette-scope" data-palette="basalt" id="s1">One</div></div>
<dialog class="panel float modal" open id="m"><div class="card"><div class="palette-scope" data-palette="basalt" id="sm">Two</div></div></dialog>`;
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await page.setContent(compose(body, { fonts: false, palettes: hazeOnly }).html);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "haze", "the live root is haze after the head script");
  const tintSurface = (level) => page.evaluate((l) => { const i = document.createElement("i"); i.style.color = `var(--basalt-surface-${l})`; document.body.append(i); const c = getComputedStyle(i).color; i.remove(); return c; }, level);
  const fill = (id) => page.evaluate((i) => getComputedStyle(document.getElementById(i)).backgroundColor, id);
  const basaltSurface = (level) => page.evaluate((l) => { const i = document.createElement("i"); i.style.color = `var(--basalt-surface-${l})`; document.getElementById("s1").append(i); const c = getComputedStyle(i).color; i.remove(); return c; }, level);
  assert.equal(await fill("s2"), await basaltSurface(2), "inside [data-level=1] .card: level 2, Basalt's");
  assert.equal(await fill("s1"), await basaltSurface(1), "inside .float: level 1");
  assert.equal(await fill("sm"), await basaltSurface(2), "inside .float.modal .card: level 2");
  for (const [id, level] of [["s2", 2], ["s1", 1], ["sm", 2]]) assert.notEqual(await fill(id), await tintSurface(level), `${id}: Basalt's own level, not the tint's`);
  await page.close();
  // Basalt, then haze, then basalt under the haze root (fix pass 2): the nearest palette decides, so the innermost basalt scope is a boundary again.
  const both = await loadPalettes(["basalt"], { derive: ["id=haze,hue=245,strength=50"] });
  const nested = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await nested.setContent(compose('<div class="palette-scope" data-palette="basalt" id="o"><div class="palette-scope" data-palette="haze" id="h"><div class="palette-scope" data-palette="basalt" id="i"><p>Words</p></div></div></div>', { fonts: false, palettes: hazeOnly }).html);
  const css = (id, prop) => nested.evaluate(([i, p]) => getComputedStyle(document.getElementById(i))[p], [id, prop]);
  assert.notEqual(await css("i", "backgroundColor"), "rgba(0, 0, 0, 0)", "the innermost basalt scope paints: its nearest palette is haze");
  assert.equal(await css("i", "backgroundColor"), await css("o", "backgroundColor"));
  assert.equal(await css("i", "color"), await css("o", "color"));
  assert.notEqual(await css("i", "color"), await css("h", "color"));
  await nested.close();
  // A basalt scope with no tint above it is no boundary: it paints nothing (fix pass 1, finding 2).
  const plain = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await plain.setContent(compose('<div style="background: var(--basalt-surface-sunken); color: var(--basalt-text-secondary)" id="w"><div class="palette-scope" data-palette="basalt" id="b"><p id="t">Words</p></div></div>', { fonts: false, palettes: both }).html);
  assert.equal(await plain.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
  assert.equal(await plain.evaluate(() => getComputedStyle(document.getElementById("b")).backgroundColor), "rgba(0, 0, 0, 0)");
  assert.equal(await plain.evaluate(() => getComputedStyle(document.getElementById("t")).color), await plain.evaluate(() => getComputedStyle(document.getElementById("w")).color));
  await plain.close();
});

test("fix pass 3: a card that is itself a basalt scope keeps the card's paint; two directly nested basalt scopes in a card keep the card's plate", async () => {
  const both = await loadPalettes(["basalt"], { derive: ["id=haze,hue=245,strength=50"] });
  for (const scheme of ["dark", "light"]) {
    const page = await (await browser.newContext({ colorScheme: scheme })).newPage();
    await page.setContent(compose(`<div class="card" id="plain">Words</div><div class="card palette-scope" data-palette="basalt" id="scoped">Words</div>
<div class="card"><button class="btn" data-variant="secondary" id="ref">Save</button></div>
<div class="card"><div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="basalt"><button class="btn" data-variant="secondary" id="nested">Save</button></div></div></div>`, { fonts: false, palettes: both }).html);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
    const css = (id, prop) => page.evaluate(([i, p]) => getComputedStyle(document.getElementById(i))[p], [id, prop]);
    for (const prop of ["backgroundColor", "color"]) assert.equal(await css("scoped", prop), await css("plain", prop), `${scheme}: a basalt card-scope keeps the card's ${prop}`);
    assert.equal(await css("nested", "backgroundColor"), await css("ref", "backgroundColor"), `${scheme}: the nested scopes pass the card's plate through`);
    await page.close();
  }
  // Under a haze root the same card-scope is the card in Basalt's palette: its own level-1 fill, Basalt's, never the tint's.
  const hazeOnly = await loadPalettes([], { derive: ["id=haze,hue=245,strength=50"] });
  const tinted = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await tinted.setContent(compose('<div class="card" id="tc">Words</div><div class="card palette-scope" data-palette="basalt" id="bc">Words</div>', { fonts: false, palettes: hazeOnly }).html);
  assert.equal(await tinted.evaluate(() => document.documentElement.getAttribute("data-palette")), "haze");
  const fill = (id) => tinted.evaluate((i) => getComputedStyle(document.getElementById(i)).backgroundColor, id);
  const basaltRaised = await tinted.evaluate(() => { const i = document.createElement("i"); i.style.color = "var(--basalt-surface-1)"; document.getElementById("bc").append(i); const c = getComputedStyle(i).color; i.remove(); return c; });
  assert.equal(await fill("bc"), basaltRaised, "the card-scope's fill is Basalt's level 1");
  assert.notEqual(await fill("bc"), await fill("tc"), "and not the tint's card");
  await tinted.close();
});

test("fix pass 4: compose marks each scope with the palette above it; with no tint on the page no scope rule matches; a page's own @layer reset rule keeps its paint", async () => {
  const marked = compose('<div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="haze"><div><div class="palette-scope" data-palette="basalt">x</div></div></div><div class="palette-scope" data-palette="basalt">y</div></div>', { fonts: false }).html;
  assert.deepEqual([...marked.matchAll(/data-palette-under="(\w+)"/g)].map((m) => m[1]), ["root", "basalt", "tint", "basalt"]);
  assert.throws(() => compose('<section class="palette-scope" data-palette="basalt">x</section>', { fonts: false }), /a scope is a <div/);
  assert.throws(() => compose('<div class="palette-scope" data-palette="basalt" data-palette-under="tint">x</div>', { fonts: false }), /compose writes/);
  const both = await loadPalettes(["basalt"], { derive: ["id=haze,hue=245,strength=50"] });
  const body = `<style>@layer reset { #r > div { background-color: rgb(1, 2, 3); color: rgb(4, 5, 6); } }</style>
<section id="r"><div id="plain">A</div><div class="palette-scope" data-palette="basalt" id="s">B</div><div class="palette-scope" data-palette="basalt" data-theme="dark" id="t">C</div></section>
<div class="card"><div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="basalt">D</div></div></div><div class="card palette-scope" data-palette="basalt">E</div>`;
  const page = await (await browser.newContext({ colorScheme: "dark" })).newPage();
  await page.setContent(compose(body, { fonts: false, palettes: both }).html);
  assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
  const css = (id, prop) => page.evaluate(([i, p]) => getComputedStyle(document.getElementById(i))[p], [id, prop]);
  for (const id of ["s", "t"]) for (const prop of ["backgroundColor", "color"]) assert.equal(await css(id, prop), await css("plain", prop), `${id} ${prop}`);
  const hits = await page.evaluate(() => {
    const found = [];
    const walk = (rules) => { for (const rule of rules) { if (rule.cssRules && !(rule instanceof CSSStyleRule)) walk(rule.cssRules); if (rule instanceof CSSStyleRule && /palette-scope|palette-under/.test(rule.selectorText) && document.querySelectorAll(rule.selectorText).length) found.push(rule.selectorText); } };
    for (const sheet of document.styleSheets) walk(sheet.cssRules);
    return found;
  });
  assert.deepEqual(hits, [], "no scope rule matches with no tint on the page");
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
