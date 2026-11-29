// The skill's palettes (cimip-gaps-3 T9, DECISIONS 403, section 9): the head line is React's paletteBootstrap character for character, compose --palettes
// writes the metas, the CSS and the rule-4 sheet only for a palette page, a failing palette fails composition with its pairs, the command palette's
// detection narrowed to <script data-palette>, and a popup built outside its opener keeps the opener's palette. Written by the builder; not run (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { compose, loadPalettes, paletteInit } from "../../../.agent/skills/basalt-html/compose.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..", "..");
const react = await import(pathToFileURL(path.join(root, "packages", "react", "dist", "index.js")).href);
const OCHRE = path.join(root, "packages", "tokens", "test", "palettes", "ochre.mjs");
// Beryl is an example beside Ochre (Basalt ships no palette): compose takes it by its path, as an author's own.
const BERYL = path.join(root, "packages", "tokens", "test", "palettes", "beryl.mjs");

test("the head line is React's paletteBootstrap, character for character, for both URL policies", () => {
  for (const url of [true, false]) {
    const config = react.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }], default: "basalt", url });
    assert.equal(paletteInit(["basalt", "beryl"], "basalt", url), react.paletteBootstrap(config));
  }
});

test("compose --palettes writes the metas React's paletteMetas returns, the head line after the theme's, the palettes' CSS and the rule-4 sheet", async () => {
  const palettes = await loadPalettes(["basalt", BERYL, OCHRE], { url: false });
  const { html } = compose("<p>Tides.</p>", { fonts: false, palettes });
  const config = react.definePalettes({ palettes: ["basalt", "beryl", "ochre"].map((id) => ({ id, label: id })), url: false });
  for (const meta of react.paletteMetas(config)) assert.ok(html.includes(`<meta name="${meta.name}" content="${meta.content}">`), meta.name);
  assert.ok(html.indexOf(react.paletteBootstrap(config)) > html.indexOf("basalt-theme"), "after the theme's head line");
  assert.match(html, /\[data-palette="beryl"\] \{/);
  assert.match(html, /\[data-palette="ochre"\] \{/);
  assert.match(html, /\.palette-choice \[data-slide\] \[data-value="ochre"\]/);
  assert.match(html, /:where\(\[data-palette\]:not\(\[data-palette="?basalt"?\]\)\) \.btn\.btn\[data-variant="?primary"?\]/, "the rule-4 sheet");
  assert.ok(palettes.advisories.some((line) => /ochre \(advisory\)/.test(line)), "Ochre's status advisory is printed");
  const plain = compose("<p>Tides.</p>", { fonts: false }).html;
  assert.ok(!/data-palette/.test(plain), "a page with no --palettes carries none of it");
});

test("a failing palette fails composition with its pairs", async () => {
  // A file, as an author passes one (a data: URL is not a path compose resolves).
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-palette-"));
  const bad = path.join(dir, "pale.mjs");
  fs.writeFileSync(bad, 'export default { id: "pale", link: { ink: { light: "#eeeeee", dark: "#111111" } } };\n');
  try {
    await assert.rejects(loadPalettes(["basalt", bad]), /link\.ink on/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test("a page composed with --palettes is its default with no script, and carries the palettes' runtime and the hooked stylesheets; a plain page is main's to the byte", async () => {
  const palettes = await loadPalettes([BERYL, "basalt"]);
  const { html, modules } = compose("<p>Tides.</p>", { fonts: false, palettes });
  assert.match(html, /<html lang="en" data-palette="beryl">/);
  assert.ok(modules.includes("palettes"), "the runtime (another tab's choice, the link's palette)");
  assert.match(html, /var\(--basalt-link-ink, currentColor\)/, "the hooked core");
  const plain = compose("<p>Tides.</p>", { fonts: false }).html;
  assert.ok(!/--basalt-link-ink|--_field-edge|button-press-scale/.test(plain), "a plain page carries no hook");
  // DECISIONS 456: the press hook is gone from both builds, the hooked one included.
  assert.ok(!/button-press-scale/.test(html), "a palette page carries no press hook");
  for (const [name, page] of [["palette", html], ["plain", plain]]) assert.ok(!/:active[^{}]*\{[^}]*scale\(/.test(page), `no press scale on the ${name} build`);
});

test("the command palette comes with <script data-palette>, not with a palette scope's data-palette", () => {
  assert.ok(compose('<script type="application/json" data-palette>{"groups":[]}</script>', { fonts: false }).modules.includes("palette"));
  assert.ok(!compose('<div class="palette-scope" data-palette="beryl"><p>Scoped</p></div>', { fonts: false }).modules.includes("palette"));
  assert.ok(compose('<div class="palette-choice"><span class="palette-choice-label">Palette</span></div>', { fonts: false }).modules.includes("palettes"));
});

test("fix pass 1: the skill's primary edge skips a button disabled by its fieldset and keeps a busy one; a popup copies its opener's palette; another tab's clear is followed", () => {
  const rules = fs.readFileSync(path.join(root, "tools", "html-skill", "src", "palette-rules.css"), "utf8");
  assert.match(rules, /\.btn\.btn\[data-variant="primary"\]:not\(:disabled, \[aria-disabled="true"\]:not\(:where\(\[aria-busy="true"\]\)\)\)/);
  for (const file of ["tooltip.js", "diagram-zoom.js"]) assert.match(fs.readFileSync(path.join(root, "tools", "html-skill", "src", "modules", file), "utf8"), /closest\('\[data-palette\]'\)/, file);
  assert.match(fs.readFileSync(path.join(root, "tools", "html-skill", "src", "modules", "palettes.js"), "utf8"), /__paletteUnsaved \? B\.__palette : get\(/);
});

test("fix pass 2: a command-menu page composed with --palettes keeps its command menu; the command scrim copies the opener's theme too", async () => {
  const palettes = await loadPalettes(["basalt", BERYL]);
  const { html, modules } = compose('<button data-open-palette>Commands</button><script type="application/json" data-palette>{"groups":[{"label":"Go","items":[{"label":"Home","href":"#"}]}]}</script>', { fonts: false, palettes });
  assert.ok(modules.includes("palette") && modules.includes("palettes"));
  const choice = fs.readFileSync(path.join(root, "tools", "html-skill", "src", "modules", "palettes.js"), "utf8");
  assert.ok(!/__bhPalette(?![A-Za-z])/.test(choice), "the palettes runtime never takes the command menu's flag");
  assert.match(html, /__bhPaletteChoice/);
  assert.match(fs.readFileSync(path.join(root, "tools", "html-skill", "src", "modules", "palette.js"), "utf8"), /\['data-palette', 'data-theme'\]/);
});

test("fix pass 3: under a palette a primary a disabled fieldset turns off reads the disabled pair, falling back to what it draws today", () => {
  const rules = fs.readFileSync(path.join(root, "tools", "html-skill", "src", "palette-rules.css"), "utf8");
  // T10 build answer 2: not inside a basalt scope under a tint (the exclusion sits before the brace).
  assert.match(rules, /\.btn\.btn\[data-variant="primary"\]:disabled:not\(\[disabled\]\):not\(:where\(\[data-palette\]:not\(\[data-palette="basalt"\]\) \[data-palette="basalt"\] \*\)\) \{\s*background: var\(--basalt-button-primary-fill-disabled, var\(--basalt-button-primary-fill, var\(--basalt-action-primary\)\)\)/);
});

test("Basalt ships no palette: compose takes basalt or a path, and a bare id names the path to give", async () => {
  await assert.rejects(loadPalettes(["basalt", "beryl"]), /ships none but basalt/);
  assert.ok(!fs.existsSync(path.join(root, ".agent", "skills", "basalt-html", "parts", "palette-kit", "beryl.js")));
});
