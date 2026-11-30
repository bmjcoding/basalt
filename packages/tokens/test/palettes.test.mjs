// Palettes (cimip-gaps-3 T9, DECISIONS 403, tests 2, 3 and 6): the definer, the verifier and the emitter, on the built module (npm run build first).
// Ratios are raw, never rounded up. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

import beryl from "./palettes/beryl.mjs";
import ochre from "./palettes/ochre.mjs";
import { COLOR_HOOKS, HOOKS, MORE_CONTRAST_RESET, assertPalette, basaltPaletteCss, definePalette, paletteCss, paletteDeclarations, paletteSwift, verifyPalette } from "../dist/js/palettes.js";

const failsOn = (def, options) => verifyPalette(def, options).failures;
const pairKey = (p) => `${p.theme} ${p.subject} on ${p.on}`;

test("Beryl and Ochre pass; Beryl passes as Basalt's own (the status distance a failure), Ochre raises the status advisory and still passes", () => {
  assert.deepEqual(failsOn(beryl, { own: true }), []);
  const result = verifyPalette(ochre);
  assert.equal(result.ok, true, result.failures.map(pairKey).join("\n"));
  assert.ok(result.advisories.some((p) => p.kind === "status" && p.subject === "link.underline" && p.theme === "light" && p.on === "status-warning"), "the warm underline sits near warning");
  assert.ok(!verifyPalette(ochre, { own: true }).ok, "as Basalt's own, Ochre's status distances would fail");
});

test("Beryl's decided numbers: the light underline 4.44:1 at worst, the status distances 0.1603 (light) and 0.1801 (dark) against floors of 0.1470 and 0.1747", () => {
  const strict = { ...beryl, link: { ...beryl.link, underline: { light: "#386b7b", dark: "#3f8e98" } } };
  assert.deepEqual(failsOn(strict, { own: true }), []);
  // The first decision's light underline, #4a7f89, fails the status distance (0.1428 from success).
  const old = { ...beryl, link: { ...beryl.link, underline: { light: "#4a7f89", dark: "#3f8e98" } }, field: { ...beryl.field, edgeHover: { light: "#4a7f89", dark: "#3f8e98" } } };
  const failures = failsOn(old, { own: true });
  assert.ok(failures.some((p) => p.kind === "status" && p.subject === "link.underline" && p.theme === "light" && p.on === "status-success" && p.ratio < 0.147 && p.ratio > 0.142), failures.map(pairKey).join("\n"));
});

test("a fixture with a white resting underline, B's press fill and a pale primary with no edge fails on exactly those pairs", () => {
  const bad = definePalette({
    id: "bad",
    link: { underline: { light: "#ffffff", dark: "#3f8e98" } },
    button: { primary: { fill: { light: "#f3e3c5", dark: "#deb45b" }, fillHover: { light: "#f3e3c5", dark: "#eac675" }, fillPress: { light: "#c49642", dark: "#ca9f48" }, ink: { light: "#181008", dark: "#0f0904" } } },
  });
  const subjects = new Set(failsOn(bad).map((p) => p.subject));
  assert.ok(subjects.has("link.underline"), "the white underline");
  assert.ok(subjects.has("button.primary.ink at 0.72"), "B's press fill: the amount at 0.72 under 4.5");
  assert.ok(subjects.has("button.primary.fill"), "a pale primary with no edge is under 3:1 on the page");
  // T10 adds three subjects on the same fills: selected text on them, where neither band holds (the inverse band 1.059:1 from the pale fill, the ordinary
  // band's ink 4.237:1), as the band failure (button.primary) and its pairs (primary-band); and the press fill, which T10's primary-fills row measures on
  // every ground (light #c49642 is 2.0 to 2.7:1 there).
  assert.ok(failsOn(bad).some((p) => p.kind === "band" && p.subject === "button.primary" && p.theme === "light"), "no selection band holds on the light fills");
  for (const s of subjects) assert.ok(["link.underline", "button.primary.ink at 0.72", "button.primary.fill", "button.primary.fillHover", "button.primary.fillPress", "button.primary", "primary-band"].includes(s), `unexpected failure: ${s}`);
});

test("a brand outline ink fails at 0.72; a chosen ink with no fill fails on the hovered page and the strong well though it passes the pill", () => {
  const outline = failsOn(definePalette({ id: "o", button: { outline: { ink: { light: "#1e7985", dark: "#5ccfdd" } } } }));
  assert.ok(outline.some((p) => p.subject === "button.outline.ink at 0.72"));
  const chosen = failsOn(definePalette({ id: "c", chosen: { ink: { light: "#1e7985", dark: "#5ccfdd" } } }));
  assert.ok(chosen.some((p) => p.subject === "chosen.ink" && /state-hover over/.test(p.on)), chosen.map(pairKey).join("\n"));
  assert.ok(chosen.some((p) => p.subject === "chosen.ink" && /surface-sunken-strong/.test(p.on)));
  assert.ok(!chosen.some((p) => p.on === "the pill"), "it passes the pill");
});

test("the sets that come together throw: a secondary fill with no ink, a hover or press fill with no fill, a primary ink with no fill, a checked fill with no ink", () => {
  const pair = { light: "#101010", dark: "#f0f0f0" };
  // Take A′, PR 1: a Secondary fill needs its ink; its hover and press steps are each optional and each needs the fill.
  assert.throws(() => definePalette({ id: "a", button: { secondary: { fill: pair } } }), /button\.secondary\.fill needs button\.secondary\.ink/);
  assert.throws(() => definePalette({ id: "a2", button: { secondary: { fillHover: pair, ink: pair } } }), /fillHover needs button\.secondary\.fill/);
  assert.throws(() => definePalette({ id: "a3", button: { secondary: { fillPress: pair, ink: pair } } }), /fillPress needs button\.secondary\.fill/);
  assert.doesNotThrow(() => definePalette({ id: "a4", button: { secondary: { fill: pair, ink: pair } } }), "a fill and its ink are enough: hover and press are derived");
  assert.throws(() => definePalette({ id: "b", button: { primary: { ink: pair } } }), /all four or none/);
  assert.throws(() => definePalette({ id: "c", checked: { fill: pair } }), /both or neither/);
  assert.throws(() => definePalette({ id: "d", button: { danger: { fill: pair } } }), /danger has no hook/);
  assert.throws(() => definePalette({ id: "e", link: { ink: { light: "#10101080", dark: "#f0f0f0" } } }), /opaque/);
  assert.throws(() => definePalette({ id: "basalt" }), /reserved/);
  assert.throws(() => definePalette({ id: "Bad" }), /must match/);
  assert.throws(() => definePalette({ id: "f", field: { radius: "full" } }), /may not be "full"/);
  assert.throws(() => definePalette({ id: "g", button: { radius: [8, 4] } }), /above its second/);
});

test("a primary disabled pair identical to the enabled pair fails", () => {
  const p = { ...beryl, id: "same", button: { ...beryl.button, primary: { ...beryl.button.primary, fillDisabled: beryl.button.primary.fill, inkDisabled: beryl.button.primary.ink } } };
  assert.ok(failsOn(p).some((x) => x.kind === "identical"));
});

test("every palette block declares every hook, inside one @supports block, and resets the stepping lines under more contrast", () => {
  const css = paletteCss([beryl]);
  assert.match(css, /@layer basalt \{\n {2}@supports \(color: light-dark\(white, black\)\) \{/);
  const block = css.slice(css.indexOf('[data-palette="beryl"] {'), css.indexOf("}", css.indexOf('[data-palette="beryl"] {')));
  for (const hook of HOOKS) assert.ok(block.includes(`${hook}:`), `beryl's block names ${hook}`);
  assert.equal(paletteDeclarations(undefined).length, HOOKS.length);
  for (const [, value] of paletteDeclarations(undefined)) assert.equal(value, "initial");
  for (const name of MORE_CONTRAST_RESET) assert.match(css, new RegExp(`prefers-contrast: more\\) \\{ \\[data-palette="beryl"\\] \\{[^}]*${name}: initial`));
  assert.equal(COLOR_HOOKS.length, 32, "take A′, PR 1, adds button-secondary-fill-hover; DECISIONS 468 adds confirm.mark");
  // T10 (DECISIONS 422): T9's 36, the 28 token hooks, the 5 derived properties (the plates and the chrome) and the 2 computed for the primary Button.
  // T10 build answer 4: the Secondary's hover pill edge, a 72nd. The press scale hook is gone (DECISIONS 456). DECISIONS 468: the confirmation mark, a 73rd.
  // DECISIONS 488: one line a language mark, ten more, so 83.
  assert.equal(HOOKS.length, 83, "32 colours, 4 corners, the private duration, 28 token hooks, 5 derived, 3 computed and 10 language marks (the press scale hook is gone, DECISIONS 456; confirm.mark, DECISIONS 468; the language marks, DECISIONS 488)");
  assert.ok(!HOOKS.includes("--basalt-button-press-scale"), "no press hook");
  // Basalt's own block: every hook initial.
  const own = basaltPaletteCss();
  for (const hook of HOOKS) assert.ok(own.includes(`${hook}: initial;`));
});

test("paletteCss verifies first and throws on a failure, listing the pairs; the private duration is set only for a palette that sets a field's hover or active edge", () => {
  assert.throws(() => paletteCss([definePalette({ id: "x", link: { underline: { light: "#ffffff", dark: "#000000" } } })]), /link\.underline/);
  assert.throws(() => assertPalette(definePalette({ id: "x", link: { ink: { light: "#ffffff", dark: "#000000" } } })), /fails/);
  assert.match(paletteCss([beryl]), /--_basalt-palette-edge-duration: var\(--basalt-duration-fast\)/);
  const noEdge = paletteCss([definePalette({ id: "y", link: beryl.link })]);
  assert.match(noEdge, /--_basalt-palette-edge-duration: initial/);
});

test("button.press is deprecated and ignored (DECISIONS 456): scale and none validate, a typo still fails, and nothing is emitted for it", () => {
  for (const press of ["scale", "none"]) {
    const def = definePalette({ id: `p-${press}`, link: beryl.link, button: { press } });
    assert.equal(verifyPalette(def).ok, true, `press: "${press}" validates`);
    const css = paletteCss([def]);
    assert.ok(!css.includes("--basalt-button-press-scale"), `press: "${press}" emits no press hook`);
    const block = css.slice(css.indexOf(`[data-palette="p-${press}"] {`), css.indexOf("}", css.indexOf(`[data-palette="p-${press}"] {`)));
    for (const hook of HOOKS) assert.ok(block.includes(`${hook}:`), `the p-${press} scope is whole: it names ${hook}`);
    assert.ok(!paletteSwift(def).includes("pressScale"), `press: "${press}" writes no pressScale: into Swift`);
  }
  assert.throws(() => definePalette({ id: "bounce", button: { press: "bounce" } }), /button\.press is "scale" or "none"/);
  assert.ok(!paletteSwift(ochre).includes("pressScale"), "Ochre (press: none) writes no pressScale:");
  assert.ok(!basaltPaletteCss().includes("--basalt-button-press-scale"), "Basalt's own block names no press hook");
});

test("paletteSwift writes a Basalt.Palette with the same values", () => {
  const swift = paletteSwift(beryl);
  assert.match(swift, /^Basalt\.Palette\(/);
  assert.match(swift, /id: "beryl"/);
  assert.match(swift, /buttonRadius: 4,\n {2}buttonRadiusLarge: 6/);
  // Qualified names since T9 fix pass 1 (Astra's review of 7a396e1d: "Swift emits qualified names", so an app's own type named ThemedColor cannot shadow it).
  assert.match(swift, /linkInk: Basalt\.ThemedColor\(light: Basalt\.RGBA\(red: 0\.035294/);
});

test("fix pass 1: a palette that sets only the disabled primary pair, equal to Basalt's enabled pair, fails", async () => {
  const { base } = await import("../dist/js/palette-base.js");
  const hex = (c) => `#${c.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;
  const pair = (name) => ({ light: hex(base.light[name]), dark: hex(base.dark[name]) });
  const def = definePalette({ id: "same", button: { primary: { fillDisabled: pair("action-primary"), inkDisabled: pair("action-primary-text") } } });
  assert.ok(failsOn(def).some((p) => p.kind === "identical"));
});

// ---- Take A′, PR 1 (the a2 council's decision, revised after final positions): Secondary on the plate, a quieter Outline ----

/** The wash `name` over `c`, opaque, as the CSS mixes it (color-mix in srgb at the wash's own alpha). */
const washOver = (base, theme, name, c) => {
  const w = base[theme][name];
  return [0, 1, 2].map((i) => w[i] * w[3] + c[i] * (1 - w[3])).concat(1);
};
const toHex = (c) => `#${c.slice(0, 3).map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("")}`;

test("A′ PR 1: the new hook button-secondary-fill-hover is a colour hook, after the fill and before the press, and Swift's palette names it", () => {
  const at = COLOR_HOOKS.findIndex(([path]) => path === "button.secondary.fillHover");
  assert.ok(at > 0, "the hook exists");
  assert.deepEqual(COLOR_HOOKS[at], ["button.secondary.fillHover", "--basalt-button-secondary-fill-hover"]);
  assert.equal(COLOR_HOOKS[at - 1][0], "button.secondary.fill");
  assert.equal(COLOR_HOOKS[at + 1][0], "button.secondary.fillPress");
  const pair = { light: "#e4e4e4", dark: "#2a2a2a" };
  const swift = paletteSwift(definePalette({ id: "h", button: { secondary: { fill: pair, fillHover: { light: "#dddddd", dark: "#303030" }, ink: { light: "#111111", dark: "#f2f2f2" } } } }));
  assert.match(swift, /buttonSecondaryFillHover: Basalt\.ThemedColor\(/);
});

test("A′ PR 1: a palette that sets only the resting Secondary fill (and its ink) is proved on three fills, the hover and press fills derived from Basalt's washes", async () => {
  const { base } = await import("../dist/js/palette-base.js");
  const pair = { light: "#e6e6e6", dark: "#2b2b2b" };
  const def = definePalette({ id: "rest", button: { secondary: { fill: pair, ink: { light: "#111111", dark: "#f2f2f2" } } } });
  const result = verifyPalette(def);
  assert.equal(result.ok, true, result.failures.map(pairKey).join("\n"));
  // A dark fill that leaves secondary ink under 4.5:1 fails, and the derived press fill (the fill under 9% white) is among the fills it fails on.
  const fragile = definePalette({ id: "fragile", button: { secondary: { fill: { light: "#e6e6e6", dark: "#4a4a4a" }, ink: { light: "#111111", dark: "#f2f2f2" } } } });
  const failures = failsOn(fragile);
  assert.ok(failures.some((p) => p.theme === "dark" && p.subject === "text-secondary" && p.on === "the fill under state-selected"), failures.map(pairKey).join("\n"));
  // The derived fills are the fill under the wash at the wash's own alpha.
  const dark = [0x4a / 255, 0x4a / 255, 0x4a / 255, 1];
  const press = washOver(base, "dark", "state-selected", dark);
  assert.ok(failures.some((p) => p.on === "the fill under state-selected" && Math.abs(p.ratio - contrastOf(base.dark["text-secondary"], press)) < 1e-9));
});

/** The raw WCAG ratio, as the verifier measures it. */
function contrastOf(a, b) {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

test("A′ PR 1: the count pill's edge is the input boundary on the rest and hover fills and secondary ink on the press fill, so a press fill that drops the input boundary under 3:1 passes", async () => {
  const { base } = await import("../dist/js/palette-base.js");
  // Basalt's own dark plate-2 as the palette's fill: its derived press fill holds border-input at 2.97:1, which a pill no longer draws there.
  const plate2 = base.dark["plate-2"];
  const fill = { light: toHex(base.light["plate-2"]), dark: toHex(plate2) };
  const def = definePalette({ id: "pill", button: { secondary: { fill, ink: { light: "#171717", dark: "#f3f3f3" } } } });
  const failures = failsOn(def);
  assert.ok(!failures.some((p) => p.subject === "border-input"), failures.map(pairKey).join("\n"));
  assert.ok(!failures.some((p) => /count pill/.test(p.subject)), failures.map(pairKey).join("\n"));
  // The pill's edge on the press fill is measured: a press fill that leaves secondary ink under 3:1 fails on it.
  const dim = definePalette({ id: "dim", button: { secondary: { fill, fillPress: { light: "#5a5a5a", dark: "#8a8a8a" }, ink: { light: "#ffffff", dark: "#000000" } } } });
  assert.ok(failsOn(dim).some((p) => /count pill/.test(p.subject)), failsOn(dim).map(pairKey).join("\n"));
});

test("A′ PR 1: a palette that sets only a Secondary ink is proved on plate-0 to plate-3 and their derived hover and press fills, not on surface-raised", () => {
  const def = definePalette({ id: "ink", button: { secondary: { ink: { light: "#1e7985", dark: "#5ccfdd" } } } });
  const ons = new Set(verifyPalette(def).failures.filter((p) => p.subject.startsWith("button.secondary.ink")).map((p) => p.on));
  for (const on of ons) assert.match(on, /^(state-(hover|selected) over )?plate-[0-3]$/, `measured on ${on}`);
  // A quiet ink fails on a plate, so the plates are where it is measured.
  const quiet = definePalette({ id: "quiet", button: { secondary: { ink: { light: "#8a8a8a", dark: "#6a6a6a" } } } });
  const on = verifyPalette(quiet).failures.filter((p) => p.subject.startsWith("button.secondary.ink")).map((p) => p.on);
  assert.ok(on.includes("plate-1") && on.includes("state-selected over plate-2"), on.join(", "));
  assert.ok(!on.includes("surface-raised"), "no longer measured on surface-raised");
});

test("A′ PR 1: Outline's edges are decorative (a 1.2:1 edge passes) and step under more contrast: reset in the CSS and dropped by Swift's resolver", () => {
  const quiet = definePalette({ id: "quiet-outline", button: { outline: { edge: { light: "#dcdcdc", dark: "#2e2e2e" }, edgeHover: { light: "#c8c8c8", dark: "#3c3c3c" } } } });
  const result = verifyPalette(quiet, { own: false });
  assert.ok(!result.failures.some((p) => p.subject.startsWith("button.outline.edge")), result.failures.map(pairKey).join("\n"));
  assert.ok(MORE_CONTRAST_RESET.includes("--basalt-button-outline-edge"));
  assert.ok(MORE_CONTRAST_RESET.includes("--basalt-button-outline-edge-hover"));
  const css = paletteCss([quiet]);
  assert.match(css, /prefers-contrast: more\) \{ \[data-palette="quiet-outline"\] \{[^}]*--basalt-button-outline-edge: initial;[^}]*--basalt-button-outline-edge-hover: initial;/);
  // Swift: steppingLines (Basalt+SwiftUI.swift) names the two hooks, so `value(_:contrast: .increased)` is nil for them.
  const swift = readFileSync(new URL("../../../Sources/BasaltTokens/Basalt+SwiftUI.swift", import.meta.url), "utf8");
  // The initializer, not the type: `steppingLines: [KeyPath<…>] = [ … ]`, read from its "= [" to the bracket that closes it.
  const open = swift.indexOf("= [", swift.indexOf("static let steppingLines"));
  assert.ok(open > 0, "steppingLines has an initializer");
  const lines = swift.slice(open, swift.indexOf("]", open + 3));
  for (const name of ["buttonOutlineEdge", "buttonOutlineEdgeHover"]) assert.match(lines, new RegExp(`\\\\\\.${name}\\b`));
});

// ---- The confirmation mark (DECISIONS 468, question 8) ----

test("confirm.mark is a hook a palette may set: proved as a glyph at 3:1 on every level, well and wash, and on the Secondary plates at rest, hovered and pressed", () => {
  assert.ok(COLOR_HOOKS.some(([path, name]) => path === "confirm.mark" && name === "--basalt-confirm-mark"));
  assert.ok(HOOKS.includes("--basalt-confirm-mark"));
  // Basalt's own deep cobalt passes as a palette's mark (it is proved on the same grounds by the contrast tests).
  const own = definePalette({ id: "own-mark", confirm: { mark: { light: "#1d43b5", dark: "#618df3" } } });
  assert.deepEqual(failsOn(own).filter((p) => p.subject === "confirm.mark" && p.kind === "contrast"), []);
  // A mark that passes 3:1 on the levels and washes but not on a pressed Secondary plate fails there: S.secondaryPlates is measured.
  const thin = definePalette({ id: "thin-mark", confirm: { mark: { light: "#1d43b5", dark: "#5276d0" } } });
  const failures = failsOn(thin).filter((p) => p.subject === "confirm.mark" && p.theme === "dark");
  assert.ok(failures.some((p) => /^state-selected over plate-[0-3]$/.test(p.on)), failures.map(pairKey).join("\n"));
  // Its floor is 3:1 and never 4.5:1: it is never text.
  assert.ok(failures.every((p) => p.floor === 3));
});

test("confirm.mark is measured on the palette's own Secondary fills where it sets them, not on Basalt's plates", () => {
  const ink = { light: "#111111", dark: "#f2f2f2" };
  // The thin mark above fails on Basalt's pressed plates in dark; on a palette whose own Secondary fills are darker it passes, so those plates were not measured.
  const def = definePalette({ id: "own-fills", button: { secondary: { fill: { light: "#e6e6e6", dark: "#1a1a1a" }, ink } }, confirm: { mark: { light: "#1d43b5", dark: "#5276d0" } } });
  const ons = verifyPalette(def).failures.filter((p) => p.subject === "confirm.mark").map((p) => p.on);
  assert.deepEqual(ons, [], `measured on ${ons.join(", ")} though the palette sets its own fills`);
  // A mark too faint on the palette's own press fill fails there by that name.
  const faint = definePalette({ id: "faint", button: { secondary: { fill: { light: "#e6e6e6", dark: "#3a3a3a" }, fillPress: { light: "#cfcfcf", dark: "#5a5a5a" }, ink } }, confirm: { mark: { light: "#1d43b5", dark: "#2f4f9f" } } });
  assert.ok(failsOn(faint).some((p) => p.subject === "confirm.mark" && p.on === "button.secondary.fillPress"));
});

test("confirm.mark meets the status distance like every other hook", () => {
  const green = definePalette({ id: "green-mark", confirm: { mark: { light: "#1f7a3a", dark: "#4cc271" } } });
  assert.ok(verifyPalette(green).advisories.some((p) => p.kind === "status" && p.subject === "confirm.mark" && p.on === "status-success"));
  assert.ok(failsOn(green, { own: true }).some((p) => p.kind === "status" && p.subject === "confirm.mark"));
});

test("a palette that leaves confirm.mark unset writes currentColor (its check keeps its own ink); Basalt's own block writes initial (Basalt's blue)", () => {
  const block = Object.fromEntries(paletteDeclarations(definePalette({ id: "no-mark" })));
  assert.equal(block["--basalt-confirm-mark"], "currentColor");
  // Every other unset colour hook is still initial (the computed ones, like the action ink, are T10's own).
  for (const [, name] of COLOR_HOOKS) if (name !== "--basalt-confirm-mark") assert.equal(block[name], "initial", name);
  assert.equal(Object.fromEntries(paletteDeclarations(undefined))["--basalt-confirm-mark"], "initial");
  assert.match(basaltPaletteCss(), /--basalt-confirm-mark: initial;/);
  const set = Object.fromEntries(paletteDeclarations(definePalette({ id: "mark", confirm: { mark: { light: "#1D43B5", dark: "#618DF3" } } })));
  assert.equal(set["--basalt-confirm-mark"], "light-dark(#1d43b5, #618df3)");
  // Not in the more-contrast reset: it is a glyph's ink, not a line that steps.
  assert.ok(!MORE_CONTRAST_RESET.includes("--basalt-confirm-mark"));
  assert.throws(() => definePalette({ id: "x", confirm: { ink: { light: "#000000", dark: "#ffffff" } } }), /unknown key confirm\.ink/);
});

test("the Swift palette does not carry confirm.mark: nothing in the Swift package draws a done state", () => {
  const swift = paletteSwift(definePalette({ id: "mark", confirm: { mark: { light: "#1d43b5", dark: "#618df3" } } }));
  assert.doesNotMatch(swift, /confirm/i);
  const tokensSwift = readFileSync(new URL("../../../Sources/BasaltTokens/Tokens.swift", import.meta.url), "utf8");
  // The palette's own members end where T10's resolver begins (DECISIONS 422, 469): its Token enum lists every colour token Basalt's views paint,
  // confirm-glyph included, and resolves that one to the generated colour in both themes, never to a palette member.
  const struct = tokensSwift.indexOf("public struct Palette");
  const resolver = tokensSwift.indexOf("public enum Token", struct);
  assert.ok(struct >= 0 && resolver > struct);
  assert.doesNotMatch(tokensSwift.slice(struct, resolver), /confirm/i);
  const rest = tokensSwift.slice(resolver, tokensSwift.indexOf("public enum Palettes"));
  assert.deepEqual([...rest.matchAll(/case \.confirmGlyph: return (.+)/g)].map((m) => m[1]), ["Colors.confirmGlyph.light", "Colors.confirmGlyph.dark"]);
  // The colour itself is generated, as every theme colour is.
  assert.match(tokensSwift, /public static let confirmGlyph = ThemedColor\(/);
});
