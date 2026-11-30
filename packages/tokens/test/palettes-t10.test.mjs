// T10's verifier, CSS and routes (cimip-gaps-3 T10, DECISIONS 422, tests 2, 6 and 11): the built token sheet's wrappers, every palette block's 83
// properties, the scope rule's list, the verifier's failures by name, and every emitter refusing a failing palette under one policy. On the built
// module (npm run build first). Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import ochre from "./palettes/ochre.mjs";
import { haze, hazeAccent, strong } from "./palettes/derived.mjs";
import { HOOKS, ON_INK, SELECTION_FILL, assertPalette, basaltPaletteCss, definePalette, derivePalette, measurePalette, paletteCss, paletteDeclarations, paletteGround, paletteJson, paletteSwift, primarySelectionBand, stripPaletteHooks, verifyPalette } from "../dist/js/palettes.js";
import { NEUTRAL_HOOKS, STATUS_HOOKS, FOLLOWERS, DERIVED_TOKENS, hookName } from "../dist/js/palette-hooks.js";
import { scope } from "../dist/js/palette-base.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const tokensCss = fs.readFileSync(path.join(here, "..", "dist", "css", "tokens.css"), "utf8");
const pair = (light, dark = light) => ({ light, dark });
const readers = (r) => new Set(r.failures.map((f) => f.reader));

test("built CSS: every wrapper's fallback is the declaration before T10, and the sheet with them off has no hook left", () => {
  const plain = stripPaletteHooks(tokensCss);
  assert.ok(!plain.includes("--basalt-palette-"));
  // Each wrapped declaration is var(--basalt-palette-<a hooked token or a followed one>, <its own declaration>).
  const hooked = new Set([...NEUTRAL_HOOKS, ...STATUS_HOOKS].map(([, t]) => t).concat(DERIVED_TOKENS));
  // A follower can follow a different token in each theme (surface-placeholder follows surface-sunken-strong in light, surface-3 in dark), so each
  // wrapper is read against its own block's theme: the dark blocks are the [data-theme="dark"] rule and the prefers-color-scheme: dark query.
  const darkRanges = [/\n\[data-theme="dark"\], \.dark \{\n/, /\n@media \(prefers-color-scheme: dark\) \{\n/].map((re) => {
    const at = tokensCss.search(re);
    assert.ok(at >= 0, `the dark block ${re}`);
    return [at, tokensCss.indexOf("\n}\n", at + 1)];
  });
  const themeAt = (index) => (darkRanges.some(([from, to]) => index > from && index < to) ? "dark" : "light");
  for (const m of tokensCss.matchAll(/(--basalt-[\w-]+): var\(--basalt-palette-([\w-]+), /g)) {
    const [, prop, hook] = m;
    const token = prop.slice("--basalt-".length);
    const theme = themeAt(m.index);
    assert.ok(hooked.has(token) ? hook === token : FOLLOWERS[theme][token] === hook, `${theme}: ${prop} reads ${hook}`);
  }
  for (const token of hooked) assert.ok(tokensCss.includes(`--basalt-${token}: var(${hookName(token)}, `), `${token} is wrapped`);
  assert.match(tokensCss, /--basalt-shadow-hairline: 0px 0px 0px 1px oklch\(0 0 0 \/ 0\.08\), 0px 0px 0px 1px var\(--basalt-palette-surface-0, oklch\(0\.9851 0 0\)\);/);
});

test("built CSS: every palette block names all 83 properties (the press scale hook is gone, DECISIONS 456; ten language marks, DECISIONS 488); Basalt's declares each initial; no private copy of a token exists", () => {
  assert.equal(HOOKS.length, 83);
  for (const def of [ochre, derivePalette(hazeAccent).palette]) {
    const lines = paletteDeclarations(def);
    assert.deepEqual(lines.map(([n]) => n), [...HOOKS]);
  }
  for (const [, value] of paletteDeclarations(undefined)) assert.equal(value, "initial");
  const own = basaltPaletteCss();
  for (const name of HOOKS) assert.ok(own.includes(`${name}: initial;`), name);
  // The private properties are the edge duration and the on-ink, each declared by every block; nothing copies a token into a private name.
  const privates = [...new Set([...own.matchAll(/(--_[\w-]+):/g)].map((m) => m[1]))].sort();
  assert.deepEqual(privates, ["--_basalt-palette-count-edge-hover", "--_basalt-palette-edge-duration", ON_INK].sort());
  // The on-ink of a named palette is its button ink, else its action ink as a light-dark pair; the band property is initial while both themes keep the inverse.
  const ochreLines = Object.fromEntries(paletteDeclarations(ochre));
  assert.match(ochreLines[ON_INK], /^var\(--basalt-button-primary-ink, var\(--basalt-palette-action-primary-text, light-dark\(var\(--basalt-neutral-100\), var\(--basalt-neutral-0\)\)\)\)$/);
  assert.equal(ochreLines[SELECTION_FILL], "light-dark(var(--basalt-black-24), var(--basalt-black-24))", "Ochre: the ordinary band in light, the inverse in dark");
  assert.equal(Object.fromEntries(paletteDeclarations(derivePalette(haze).palette))[SELECTION_FILL], "initial");
});

test("built CSS: the scope rule lists exactly the graph's closure, each as a light-dark pair of the two blocks' declarations, and its more-contrast twin", () => {
  const names = scope.rule.map(([n]) => n.slice("--basalt-".length));
  for (const token of [...NEUTRAL_HOOKS, ...STATUS_HOOKS].map(([, t]) => t).concat(DERIVED_TOKENS, Object.keys(FOLLOWERS.light), Object.keys(FOLLOWERS.dark))) assert.ok(names.includes(token), `${token} is restated`);
  for (const follower of ["surface-page", "surface-raised", "chart-observed", "syntax-comment", "diagram-focal", "selection-ink", "art-quiet-limit"]) assert.ok(names.includes(follower), `${follower} follows a hooked token`);
  for (const independent of ["state-hover", "state-selected", "border-input", "border-rim", "selection-fill", "surface-kbd"]) assert.ok(!names.includes(independent), `${independent} reads no hook`);
  const light = Object.fromEntries([...tokensCss.match(/:root, \[data-theme="light"\], \.light \{([\s\S]*?)\n\}/)[1].matchAll(/(--basalt-[\w-]+): ([^;]+);/g)].map((m) => [m[1], m[2]]));
  // Each is the light block's declaration, a light-dark pair of the two, or (when both read one hook) that hook round the pair of their fallbacks.
  const hooked = /^var\((--basalt-palette-[\w-]+), (.*)\)$/;
  for (const [name, value] of scope.rule) {
    if (name.endsWith("shadow-hairline")) continue;
    const once = hooked.exec(light[name] ?? "");
    assert.ok(value === light[name] || value.startsWith(`light-dark(${light[name]}, `) || (once && (value === light[name] || value.startsWith(`var(${once[1]}, light-dark(${once[2]}, `))), `${name}: ${value}`);
  }
  assert.ok(scope.more.some(([n, v]) => n === "--basalt-text-tertiary" && v === "var(--basalt-ink-contrast)"));
  assert.ok(scope.more.some(([n, v]) => n === "--basalt-border-hover" && v === "var(--basalt-text-secondary)"));
  const css = basaltPaletteCss();
  // build answer 6: the scope rule and its more-contrast twin name a palette but basalt (never the bare attribute, never an empty one).
  const SCOPE = '[data-palette]:where(:not([data-palette="basalt"], [data-palette=""])) {';
  assert.ok(css.indexOf(SCOPE) > css.indexOf('[data-palette="basalt"] {') && css.includes("@media (prefers-contrast: more) {"));
  assert.equal(css.split(SCOPE).length - 1, 2, "the rule and its more-contrast twin");
  assert.ok(!/\[data-palette\] \{/.test(css), "never on the bare attribute");
});

test("verifier failures by name: fixed chart marks on a strong pinned ground, a mid-grey ground, levels out of order", () => {
  const surfaces = derivePalette(strong).palette.neutral.surface;
  const fixed = readers(verifyPalette(definePalette({ id: "fixed", neutral: { surface: surfaces } })));
  for (const reader of ["heat-marks", "chart-lit"]) assert.ok(fixed.has(reader), `Basalt's fixed ${reader} on the strong ground`);
  const grey = Object.fromEntries(["0", "1", "2", "3", "sunken", "sunkenStrong"].map((k) => [k, pair("#808080")]));
  assert.equal(verifyPalette(definePalette({ id: "grey", neutral: { surface: grey } })).ok, false);
  const flip = structuredClone(derivePalette(haze).palette);
  flip.id = "flip";
  [flip.neutral.surface["1"].dark, flip.neutral.surface["3"].dark] = [flip.neutral.surface["3"].dark, flip.neutral.surface["1"].dark];
  assert.ok(readers(verifyPalette(definePalette(flip))).has("depth-dark"));
});

test("verifier failures by name: a status written as a colour, a step with no surface, 13 steps, a step larger than needed", () => {
  const surface = derivePalette(haze).palette.neutral.surface;
  assert.throws(() => definePalette({ id: "x", neutral: { surface }, status: { danger: { light: "#ff0000" } } }), /status colours are never a palette's/);
  assert.throws(() => definePalette({ id: "x", status: { danger: { light: 2 } } }), /needs neutral\.surface/);
  assert.throws(() => definePalette({ id: "x", neutral: { surface }, status: { danger: { light: 13 } } }), /-12 to 12/);
  assert.throws(() => definePalette({ id: "x", neutral: { surface }, status: { danger: { light: 1.5 } } }), /whole number/);
  const big = definePalette({ ...structuredClone(derivePalette(haze).palette), id: "big", status: { warning: { light: -3 } } });
  assert.ok(verifyPalette(big).failures.some((f) => f.kind === "guard" && f.reader === "status-step" && f.subject === "status.warning"));
});

test("verifier: an accent class is an advisory, and a failure when the caller names it; primary fills on which neither band holds fail with both bands' numbers", () => {
  // A dark ground lifted to the accent's own lightness: cobalt cannot read on it.
  const lifted = structuredClone(derivePalette(haze).palette);
  lifted.id = "lifted";
  for (const k of Object.keys(lifted.neutral.surface)) lifted.neutral.surface[k].dark = "#5a6a8a";
  const def = definePalette(lifted);
  assert.ok(verifyPalette(def).advisories.some((a) => a.reader === "accent-class"));
  assert.ok(!verifyPalette(def).failures.some((a) => a.reader === "accent-class"));
  assert.ok(verifyPalette(def, { accentClass: "cobalt" }).failures.some((a) => a.reader === "accent-class"));
  const grey = pair("#8a8a8a");
  const neither = definePalette({ id: "neither", button: { primary: { fill: grey, fillHover: grey, fillPress: grey, ink: pair("#000000") } } });
  const band = verifyPalette(neither).failures.filter((f) => f.kind === "band");
  assert.equal(band.length, 2);
  assert.ok(band[0].worst.inverse.show < 1.5 && band[0].worst.ordinary.ink < 4.5);
  assert.equal(primarySelectionBand(neither, "light").band, null);
});

test("a finding names the theme, the mode, the reader, both sides' layers and composited hex, the value and the floor, and keeps T9's subject and on", () => {
  const off = derivePalette({ ...haze, id: "off", correct: false });
  const f = off.failures.find((x) => x.reader === "warning-washes");
  assert.equal(f.theme, "light");
  assert.equal(f.mode, "rest");
  assert.equal(f.subject, "status-warning");
  assert.equal(f.on, "state-selected over surface-sunken-strong");
  assert.deepEqual(f.bg.layers, ["state-selected", "surface-sunken-strong"]);
  assert.match(f.bg.hex, /^#[0-9a-f]{6}$/);
  assert.equal(f.floor, 3);
});

test("routes: every emitter refuses a failing palette under the same policy; the JSON records the policy, the ground and the engine", () => {
  const failing = derivePalette({ ...haze, id: "failing", correct: false }).palette;
  for (const emit of [() => paletteCss([failing]), () => paletteSwift(failing), () => paletteJson(failing), () => assertPalette(failing)]) assert.throws(emit, /fails/);
  const good = derivePalette(hazeAccent).palette;
  const json = JSON.parse(paletteJson(good, { own: false }));
  assert.deepEqual(json.ground, paletteGround(good));
  assert.deepEqual(json.policy, { own: false, accentClass: null });
  assert.match(json.engine, /T10/);
  assert.match(paletteSwift(good), /surface0: Basalt\.ThemedColor\(/);
  assert.match(paletteSwift(good), /statusWarning: Basalt\.ThemedColor\(light: Basalt\.RGBA\([^)]*\), dark: Basalt\.Colors\.statusWarning\.dark\)/, "the side that did not move is Basalt's own token");
  assert.equal(paletteGround(ochre), null);
});

test("the CLI: --derive writes the three files, exits 1 and writes nothing on a failing palette, 2 on an invalid input", () => {
  const bin = path.join(here, "..", "bin", "basalt-palette.mjs");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "t10-cli-"));
  execFileSync(process.execPath, [bin, "--derive", "--id", "haze", "--hue", "245", "--strength", "50", "--accent", "255", "--out", path.join(dir, "haze"), "--swift"]);
  for (const f of ["haze.css", "haze.palette.json", "haze.swift"]) assert.ok(fs.existsSync(path.join(dir, f)), f);
  const run = (args) => {
    try { execFileSync(process.execPath, [bin, ...args], { stdio: "pipe" }); return 0; } catch (error) { return error.status; }
  };
  assert.equal(run(["--derive", "--id", "bad", "--hue", "245", "--strength", "50", "--no-correct", "--out", path.join(dir, "bad")]), 1);
  assert.ok(!fs.existsSync(path.join(dir, "bad.css")), "a failing palette writes nothing");
  assert.equal(run(["--derive", "--id", "bad", "--hue", "245", "--strength", "500", "--out", path.join(dir, "x")]), 2);
  assert.equal(run(["--derive", "--id", "Bad", "--out", path.join(dir, "x")]), 2);
  // Fix pass 2 (Astra's second review, finding 5): a valued option with no operand is an invalid input, and nothing is written.
  assert.equal(run(["--derive", "--id", "x", "--out", path.join(dir, "dangling"), "--hue"]), 2);
  assert.ok(!fs.existsSync(path.join(dir, "dangling.css")), "a dangling option writes nothing");
  // Two ids that give one Swift member (blue and blue-) are diagnosed before any file is written.
  const two = path.join(dir, "two.mjs");
  fs.writeFileSync(two, `import { derivePalette } from ${JSON.stringify(pathToFileURL(path.join(here, "..", "dist", "js", "palettes.js")).href)};
import { haze } from ${JSON.stringify(pathToFileURL(path.join(here, "palettes", "derived.mjs")).href)};
const p = derivePalette(haze).palette;
export default [{ ...p, id: "blue" }, { ...p, id: "blue-" }];
`);
  assert.equal(run([two, "--swift", "--out", path.join(dir, "two.css")]), 2);
  for (const f of ["two.css", "blue.swift", "blue-.swift"]) assert.ok(!fs.existsSync(path.join(dir, f)), `${f}: nothing written on a Swift name collision`);
  fs.rmSync(dir, { recursive: true, force: true });
});

test("fix pass 2: the ink step reads the resting Ghost's ink as painted, and advice on a pinned value searches the whole lightness range", () => {
  // A Ghost whose authored ink is the palette's primary ink has no ink step: 1.000, refused, with a suggestion for the pinned ink.
  // The pin is the primary ink before correction: the corrected palette lifts dark primary one step for menu-lift, a move the correction can no longer
  // make once the Ghost holds the primary ink (the toggle step it would also need is out of reach, so no move clears all of primary's failures).
  const seedPrimary = derivePalette({ ...hazeAccent, correct: false }).palette.neutral.text.primary;
  const r = derivePalette({ ...hazeAccent, id: "flat-ghost", pin: { button: { ghost: { ink: seedPrimary } } } });
  assert.deepEqual({ ...r.palette.neutral.text.primary }, { ...seedPrimary }, "the palette's primary ink is the pinned Ghost ink");
  assert.equal(r.ok, false);
  const steps = r.failures.filter((f) => f.reader === "toggle-step");
  assert.ok(steps.length > 0, "the ink step fails");
  for (const f of steps) {
    assert.ok(Math.abs(f.ratio - 1) < 1e-9, `${f.theme} ${f.on}: ${f.ratio}`);
    assert.equal(f.suggestion?.path, "button.ghost.ink", "the suggestion is for the pinned resting ink");
  }
  // Fix pass 3 (Astra's third review, finding 3): primary ink and the Ghost ink pinned to the same pair (black in light, white in dark, even as one object). The
  // primary ink is already at the step's largest numerator, so the advice moves on to the other pinned value and proves it on the pair as painted.
  const bw = { light: "#000000", dark: "#ffffff" };
  const flat = derivePalette({ id: "flat-inks", pin: { neutral: { text: { ...derivePalette(haze).palette.neutral.text, primary: bw } }, button: { ghost: { ink: bw } } } });
  const flatSteps = flat.failures.filter((f) => f.reader === "toggle-step");
  assert.ok(flatSteps.length > 0);
  for (const f of flatSteps) {
    assert.equal(f.suggestion?.path, "button.ghost.ink", `${f.theme} ${f.on}: the reachable correction is the Ghost ink's`);
    assert.notEqual(f.suggestion.hex, bw[f.theme]);
  }
  // Ochre authors its Ghost ink, and its ink step still holds.
  assert.ok(!measurePalette(ochre, { own: true }).some((m) => m.reader === "toggle-step" && !m.pass));
  // A white underline pinned on white: the nearest passing lightness lies past the 60 steps a correction may take, and the advice still finds it.
  const u = derivePalette({ id: "white-underline", pin: { link: { underline: { light: "#ffffff", dark: "#ffffff" } } } });
  const light = u.failures.filter((f) => f.theme === "light" && f.suggestion?.path === "link.underline");
  assert.ok(light.length > 0, "the light underline's failures carry a suggestion");
  assert.ok(light.some((f) => f.suggestion.lightness < 1 - 60 * 0.005), "at least one suggestion lies past the correction's reach");
});

test("the shipped verifier carries no row descriptions and reads the colour table's leaves only (the trims after #183's merge)", () => {
  const dist = (name) => fs.readFileSync(path.join(here, "..", "dist", "js", name), "utf8");
  for (const name of ["palettes.js", "contrast-pairs.js", "derive.js", "palette-base.js"]) assert.ok(!dist(name).includes("text meets 4.5:1 on every surface (1.4.3)"), `${name} carries a row's sentence`);
  assert.ok(!dist("palettes.js").includes("contrast-pairs-from"), "the verifier does not load the map from the tests to the rows");
  assert.match(dist("palettes.js"), /import \{ leaves as BASALT,/);
  assert.match(dist("palette-base.js"), /export const base = \/\* @__PURE__ \*\/ expandBase\(\);/);
});

test("T10 build answer 4: the Secondary's hover pill edge is secondary ink under a palette with its own surfaces, the input boundary everywhere else", async () => {
  const { COUNT_EDGE_HOVER, measurePalette, definePalette: define } = await import("../dist/js/palettes.js");
  assert.equal(HOOKS.length, 83);
  const value = (def) => Object.fromEntries(paletteDeclarations(def))[COUNT_EDGE_HOVER];
  const hazeDef = derivePalette(haze).palette;
  assert.equal(value(hazeDef), "var(--basalt-palette-text-secondary, light-dark(var(--basalt-neutral-30), var(--basalt-neutral-73)))");
  for (const def of [ochre, undefined]) assert.equal(value(def), "initial");
  const beryl = (await import("./palettes/beryl.mjs")).default;
  assert.equal(value(beryl), "initial");
  const pairsOf = (def) => measurePalette(def).filter((r) => r.reader.startsWith("secondary-pill"));
  for (const def of [derivePalette(strong).palette, hazeDef]) {
    const rows = pairsOf(def);
    assert.ok(!rows.some((r) => r.reader === "secondary-pill-hover"), `${def.id}: no input boundary on a hover fill`);
    const ink = rows.filter((r) => r.reader === "secondary-pill-hover-ink");
    assert.ok(ink.length > 0 && ink.every((r) => r.ratio >= 3), `${def.id}: secondary ink on the hover fills at 3:1`);
  }
  for (const def of [null, ochre]) {
    const rows = pairsOf(def);
    assert.ok(rows.some((r) => r.reader === "secondary-pill-hover"), "the input boundary on the hover fill, as #183 has it");
    assert.ok(!rows.some((r) => r.reader === "secondary-pill-hover-ink"));
  }
  // A palette with surfaces and its own Secondary fill is measured in secondary ink on its hover fill; with no surfaces, in the input boundary.
  const fill = { light: "#eef2f6", dark: "#1a2530" };
  const ink = { light: "#111111", dark: "#f2f2f2" };
  const own = define({ ...structuredClone(hazeDef), id: "own", button: { secondary: { fill, ink } } });
  assert.ok(measurePalette(own).some((r) => r.reader === "hook:the count pill's edge on the hover fill (text-secondary)"));
  assert.ok(!measurePalette(own).some((r) => r.reader === "hook:the input boundary on the Secondary's hover fill"));
  const bare = define({ id: "bare", button: { secondary: { fill, ink } } });
  assert.ok(measurePalette(bare).some((r) => r.reader === "hook:the input boundary on the Secondary's hover fill"));
  // A pinned ground on which the rest edge fails is still refused, with that pair named.
  const grey = Object.fromEntries(["0", "1", "2", "3", "sunken", "sunkenStrong"].map((k) => [k, { light: "#9a9a9a", dark: "#5a5a5a" }]));
  assert.ok(verifyPalette(define({ id: "dimrest", neutral: { surface: grey } })).failures.some((f) => f.reader === "secondary-pill" && f.subject === "border-input"));
});

test("build answer 6: the palette selector inventory accepts a selector only when it requires a palette but basalt, or is main's own", async () => {
  const { MAIN_PALETTE_SELECTORS, paletteSelectorFaults, requiresTint } = await import("../../../scripts/palette-selectors.mjs");
  for (const selector of ["[data-palette]", ".x:not([data-palette]:not([data-palette=basalt]) *)", ".basalt-palette-scope", "[data-palette] .y:not([data-palette=basalt])", ".palette-scope:where([data-palette])", '[data-palette=""]']) {
    assert.equal(requiresTint(selector), false, selector);
  }
  for (const selector of ['[data-palette="haze"]', ':where([data-palette]:not([data-palette="basalt"])) .x', '[data-palette]:where(:not([data-palette="basalt"], [data-palette=""]))', '.palette-scope:not(.card, [data-palette="basalt"], [data-palette=""]):where([data-palette])']) {
    assert.equal(requiresTint(selector), true, selector);
  }
  assert.deepEqual(paletteSelectorFaults('[data-palette="basalt"] { --x: initial; } [data-palette-note][hidden] { display: none; }', MAIN_PALETTE_SELECTORS).faults, []);
  assert.deepEqual(paletteSelectorFaults("[data-palette] { --x: 1; }", MAIN_PALETTE_SELECTORS).faults, ["[data-palette]"]);
  // The tokens package's own sheets pass, as the build asserts.
  const sheet = (name) => fs.readFileSync(path.join(here, "..", "dist", "css", name), "utf8");
  assert.deepEqual(paletteSelectorFaults(`${sheet("tokens.css")}\n${sheet("shadcn.css")}\n${sheet("palette-base.css")}`, MAIN_PALETTE_SELECTORS).faults, []);
});

test("T10 build answer 7, closed by chat PR 4: selected text in a bubble is a gate under every palette, fixed in the bubble's band, never in primary ink", async () => {
  const { verifyBasalt } = await import("../dist/js/palettes.js");
  // Basalt's own base holds both rows, the ink on the band and the band from its ground.
  assert.ok(verifyBasalt().ok);
  for (const reader of ["messenger-selection", "messenger-selection-band"]) assert.ok(measurePalette(null).filter((m) => m.reader === reader).length && measurePalette(null).filter((m) => m.reader === reader).every((m) => m.pass), reader);
  // The rows gate: no row is held any more, and none is an advisory.
  const derived = await import("./palettes/derived.mjs");
  for (const input of [derived.strong, derived.warm, haze]) {
    const r = derivePalette(input);
    assert.equal(r.ok, true, input.id);
    assert.ok(!r.advisories.some((a) => a.reader?.startsWith("messenger-selection")), `${input.id}: no advisory`);
    assert.ok(!r.failures.some((f) => f.reader?.startsWith("messenger-selection")), `${input.id}: no failure`);
  }
  // The answer's proof: none of the 480 grounds and none of the 24 accents refused; dark primary ink moves three steps at most (109, 276, 92, 3, as built);
  // every swept ground holds primary ink at 4.5:1 on the band (4.90:1 at worst) and the band 1.5:1 from its ground (1.63:1 at worst).
  const steps = {};
  let ink = Infinity;
  let band = Infinity;
  for (const strength of [25, 50, 75, 100]) {
    for (let i = 0; i < 120; i++) {
      const r = derivePalette({ id: "s", ground: { hue: i * 3, strength } });
      assert.equal(r.ok, true, `${i * 3}° at ${strength}`);
      const moved = r.moves.find((m) => m.theme === "dark" && m.path === "neutral.text.primary")?.steps ?? 0;
      steps[moved] = (steps[moved] ?? 0) + 1;
      for (const m of measurePalette(r.palette)) {
        if (m.reader === "messenger-selection") ink = Math.min(ink, m.ratio);
        if (m.reader === "messenger-selection-band") band = Math.min(band, m.ratio);
      }
    }
  }
  for (let i = 0; i < 24; i++) assert.equal(derivePalette({ id: "a", ground: { hue: 245, strength: 100 }, accent: i * 15 }).ok, true, `accent ${i * 15}°`);
  assert.deepEqual(steps, { 0: 109, 1: 276, 2: 92, 3: 3 });
  assert.ok(ink > 4.89, `ink ${ink} (the floor is 4.5; the answer measured 4.90)`);
  assert.ok(band > 1.62, `band ${band} (the floor is 1.5; the answer measured 1.63)`);
  // Haze, strong blue and warm keep their moves: primary ink 1, 2 and 1 steps in dark, and no move clears a selection row.
  const primary = (input) => derivePalette(input).moves.find((m) => m.theme === "dark" && m.path === "neutral.text.primary")?.steps;
  assert.deepEqual([primary(haze), primary(derived.strong), primary(derived.warm)], [1, 2, 1]);
  assert.ok(!derivePalette(derived.strong).moves.some((m) => m.cleared.some((c) => c.reader.startsWith("messenger-selection"))));
});

// A code block's language marks under a palette (DECISIONS 488, section 10; PR 2). Written while tests are paused (DECISIONS 359): not yet run.
test("language marks: one line a mark in every palette block; Basalt's initial, a palette with no surfaces draws all, one with its own wells draws only the marks whose every ink holds 3:1 on them", async () => {
  const { LANGUAGE_MARK_HOOKS, languageMarksUnder } = await import("../dist/js/palettes.js");
  const { LANGUAGE_MARK_INKS } = await import("../dist/js/language-marks.js");
  assert.deepEqual(LANGUAGE_MARK_HOOKS, ["typescript", "javascript", "python", "rust", "css", "html", "json", "yaml", "markdown", "react"].map((id) => `--basalt-palette-lang-${id}`));
  for (const name of LANGUAGE_MARK_HOOKS) assert.ok(HOOKS.includes(name), name);
  const lines = (def) => Object.fromEntries(paletteDeclarations(def).filter(([n]) => n.startsWith("--basalt-palette-lang-")));
  for (const v of Object.values(lines(undefined))) assert.equal(v, "initial");
  for (const v of Object.values(lines(ochre))) assert.equal(v, "block", "Ochre sets no surfaces: every mark passes as on Basalt's own");
  // Haze sets its own surfaces: Python's light inks are measured like any other (its exception is Basalt's grounds only), and YAML's red falls under 3:1 on
  // Haze's dark level-3 well.
  const hazeDef = derivePalette(haze).palette;
  const verdict = languageMarksUnder(hazeDef);
  assert.equal(lines(hazeDef)["--basalt-palette-lang-python"], "none");
  assert.ok(verdict.python.failures.some((f) => f.theme === "light" && f.ink === "#FFD43B"));
  for (const [id, { drawn, failures }] of Object.entries(verdict)) {
    assert.equal(lines(hazeDef)[`--basalt-palette-lang-${id}`], drawn ? "block" : "none", id);
    assert.equal(drawn, failures.length === 0);
    for (const f of failures) assert.ok(f.ratio < 3 && LANGUAGE_MARK_INKS[id][f.theme].includes(f.ink), `${id}: ${JSON.stringify(f)}`);
  }
  // The emitted CSS carries the line, so a palette file written before the marks (no line) is told apart by components.css.
  assert.match(paletteCss([hazeDef]), /--basalt-palette-lang-python: none;/);
  assert.match(basaltPaletteCss(), /--basalt-palette-lang-python: initial;/);
});
