// derivePalette (cimip-gaps-3 T10, DECISIONS 422, tests 3 to 5): validation, determinism, the exact outcomes of the examples, the sweep, and the
// correction's rules. On the built module (npm run build first). Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { test } from "node:test";

import { PaletteInputError, derivePalette, hueOf, primarySelectionBand, verifyPalette } from "../dist/js/palettes.js";
import { haze, hazeAccent, refused, strong, warm } from "./palettes/derived.mjs";

const pair = (light, dark = light) => ({ light, dark });
const moves = (r) => r.moves.map((m) => [m.theme, m.path, m.steps]);

test("validation: every invalid input throws a PaletteInputError naming it, before any colour is converted", () => {
  const bad = [
    [{ id: "x", accent: Infinity }, "accent"],
    [{ id: "x", accent: Number.NaN }, "accent"],
    [{ id: "x", ground: { hue: Infinity, strength: 50 } }, "ground.hue"],
    [{ id: "x", ground: { hue: 245, strength: 500 } }, "ground.strength"],
    [{ id: "x", ground: { hue: 245, strength: -1 } }, "ground.strength"],
    [{ id: "x", ground: { hue: 245 } }, "ground.strength"],
    [{ id: "x", ground: { hue: 245, strength: 50, chroma: 1 } }, "ground.chroma"],
    [{ id: "x", overrides: {} }, "overrides"],
    [{ id: "Bad" }, "id"],
    [{ id: "basalt" }, "id"],
    [{ id: "x", pin: { link: { ink: pair("#12345") } } }, "pin"],
    [{ id: "x", pin: { status: { danger: { light: 1 } } } }, "pin"],
    [{ id: "x", pin: { neutral: { surface: { 0: pair("#ffffff") } } } }, "pin"],
    [{ id: "x", correct: "yes" }, "correct"],
    [{ id: "x", accentClass: "teal" }, "accentClass"],
  ];
  for (const [input, path] of bad) {
    assert.throws(() => derivePalette(input), (error) => error instanceof PaletteInputError && error.path === path, JSON.stringify(input));
  }
  // A hue wraps; a strength is never clamped.
  assert.equal(derivePalette({ id: "w", ground: { hue: 605, strength: 50 } }).input.ground.hue, 245);
});

test("an invalid input throws; a valid definition that fails returns ok: false (never the same result)", () => {
  const result = derivePalette(refused);
  assert.equal(result.ok, false);
  assert.ok(result.failures.length > 0);
});

test("determinism, strength 0 and the frozen output", () => {
  assert.deepEqual(derivePalette(hazeAccent), derivePalette(hazeAccent));
  const plain = derivePalette({ id: "plain", ground: { hue: 245, strength: 0 } });
  assert.equal(plain.palette.neutral, undefined, "strength 0 emits no neutral key");
  assert.equal(plain.ok, true);
  const r = derivePalette(haze);
  assert.ok(Object.isFrozen(r) && Object.isFrozen(r.palette) && Object.isFrozen(r.palette.neutral.surface["0"]) && Object.isFrozen(r.moves));
  assert.throws(() => { r.palette.neutral.surface["0"].light = "#000000"; });
  // ok, failures and advisories are the real verifier's on the final definition.
  assert.deepEqual(verifyPalette(r.palette).failures, []);
});

test("the exact outcomes: blue haze, the strong blue, a warm tint, and haze with 255°, 205° and 55° accents", () => {
  const expect = (input, want, ground) => {
    const r = derivePalette(input);
    assert.equal(r.ok, true, input.id);
    assert.deepEqual(moves(r), want, input.id);
    if (ground) assert.deepEqual(r.palette.neutral.surface["0"], ground, input.id);
  };
  expect(haze, [["light", "neutral.chart.litBase", -1], ["light", "status.warning", -1], ["dark", "neutral.text.primary", 1]], pair("#eff7fe", "#030b13"));
  expect(strong, [["light", "neutral.art.tone2", 1], ["light", "status.danger", -1], ["light", "status.warning", -2], ["dark", "neutral.chart.heat1", 1], ["dark", "status.danger", 7], ["dark", "neutral.text.primary", 2]], pair("#e7f4ff", "#041c2f"));
  expect(warm, [["light", "neutral.chart.litBase", -1], ["light", "status.warning", -2], ["dark", "status.danger", 2], ["dark", "neutral.text.primary", 1]], pair("#fdf3eb", "#170a03"));
  expect(hazeAccent, [["light", "neutral.chart.litBase", -1], ["light", "status.warning", -1], ["light", "button.primary.fill", -2], ["dark", "neutral.text.primary", 1]]);
  expect({ id: "haze-205", ground: { hue: 245, strength: 50 }, accent: 205 }, [["light", "neutral.chart.litBase", -1], ["light", "status.warning", -1], ["light", "button.primary.fill", -5], ["dark", "neutral.text.primary", 1]]);
  expect({ id: "haze-55", ground: { hue: 245, strength: 50 }, accent: 55 }, [["light", "neutral.chart.litBase", -1], ["light", "status.warning", -1], ["light", "button.primary.fill", -2], ["dark", "neutral.text.primary", 1]]);
  // The check's number: light warning on the selected wash over the strong well, 2.978 to 3.028.
  const warning = derivePalette(haze).moves.find((m) => m.path === "status.warning");
  const cleared = warning.cleared.find((c) => c.reader === "warning-washes");
  assert.ok(cleared.before < 2.98 && cleared.before > 2.97 && cleared.after > 3.02 && cleared.after < 3.03);
});

test("the sweep: 120 hues at 25, 50, 75 and 100, and 24 accents on a strong ground, all pass; primary ink at most three steps lighter in dark", () => {
  let worst = 0;
  for (const strength of [25, 50, 75, 100]) {
    for (let i = 0; i < 120; i++) {
      const r = derivePalette({ id: "s", ground: { hue: i * 3, strength } });
      assert.equal(r.ok, true, `${i * 3}° at ${strength}`);
      for (const m of r.moves) {
        if (m.path === "neutral.text.primary" && m.theme === "dark") worst = Math.max(worst, m.steps);
        if (m.path.startsWith("status.")) assert.ok(Math.abs(m.steps) <= 12);
      }
    }
  }
  assert.ok(worst <= 3, `primary ink moved ${worst} steps`);
  for (let i = 0; i < 24; i++) assert.equal(derivePalette({ id: "a", ground: { hue: 245, strength: 100 }, accent: i * 15 }).ok, true, `accent ${i * 15}°`);
});

test("correction: lightness only, the smallest step from the seed, one direction, the before and after of each pair it cleared", () => {
  const r = derivePalette(haze);
  const lit = r.moves.find((m) => m.path === "neutral.chart.litBase");
  assert.equal(lit.steps, -1, "the first passing step, darker (away from the light plate)");
  assert.equal(lit.lightness, -0.005);
  for (const move of r.moves) for (const c of move.cleared) assert.ok(c.after >= c.floor && c.before < c.floor, `${move.path}: ${c.reader}`);
  // A failing step row moves the ink in its numerator (primary, lighter in dark) and never the ink in its denominator.
  const primary = r.moves.find((m) => m.path === "neutral.text.primary");
  assert.equal(primary.theme, "dark");
  assert.ok(primary.steps > 0);
  assert.ok(!r.moves.some((m) => m.path === "neutral.text.secondary"));
});

test("correction: correct: false moves nothing and lists every failure; a pinned value is never moved and carries its suggestion", () => {
  const off = derivePalette({ ...haze, id: "off", correct: false });
  assert.equal(off.moves.length, 0);
  assert.equal(off.ok, false);
  assert.ok(off.failures.some((f) => f.reader === "warning-washes"));
  const pinned = derivePalette({ ...refused, id: "pinned", correct: true });
  assert.equal(pinned.palette.link.underline.light, "#dbeafe", "the pale underline is the author's, not moved");
  const underline = pinned.failures.find((f) => f.subject === "link.underline" && f.suggestion);
  assert.ok(underline, "the pinned underline fails with the nearest passing lightness");
  assert.match(underline.suggestion.hex, /^#[0-9a-f]{6}$/);
  // Pinned inks that fail a step row fail with the suggestion.
  const inks = derivePalette({ id: "inks", ground: { hue: 245, strength: 100 }, pin: { neutral: { text: { primary: pair("#1a1f24", "#e9f2fb"), secondary: pair("#3f4a55", "#b4c2d0"), tertiary: pair("#5a6876", "#8fa0b1"), disabled: pair("#98a6b4", "#5f6c79") } } } });
  assert.ok(inks.failures.some((f) => f.kind === "step" && f.reader === "menu-lift" && f.suggestion));
  assert.ok(!inks.moves.some((m) => m.path.startsWith("neutral.text")));
});

test("correction: an exhausted value stays at its seed with why and its best ratio; a mid-grey ground is refused", () => {
  const surfaces = Object.fromEntries(["0", "1", "2", "3", "sunken", "sunkenStrong"].map((k) => [k, pair("#808080")]));
  const r = derivePalette({ id: "mid", ground: { hue: 245, strength: 50 }, pin: { neutral: { surface: surfaces } } });
  assert.equal(r.ok, false);
  assert.ok(r.exhausted.length > 0);
  for (const e of r.exhausted) {
    assert.ok(["reach", "opposed", "guard"].includes(e.why), e.why);
    assert.ok(!r.moves.some((m) => m.theme === e.theme && m.path === e.path), `${e.path} moved though exhausted`);
  }
});

test("correction: a status never moves for a pair on a palette's own fill; no move changes the chosen selection band", () => {
  const cf = derivePalette({ id: "cf", ground: { hue: 245, strength: 50 }, pin: { chosen: { fill: pair("#d9a54a", "#30363c"), ink: pair("#111111", "#f5f5f5") } } });
  assert.equal(cf.ok, false, "a pinned chosen fill the status marks cannot read on fails");
  assert.deepEqual(cf.moves.filter((m) => m.path.startsWith("status.")).map((m) => [m.theme, m.path, m.steps]), [["light", "status.warning", -1]], "only the ground's own correction");
  assert.ok(cf.failures.some((f) => f.reader === "hook:marks on the chosen fill" && f.subject === "status-warning"));
  for (const input of [hazeAccent, { id: "a205", ground: { hue: 245, strength: 50 }, accent: 205 }]) {
    const r = derivePalette(input);
    const seeds = derivePalette({ ...input, correct: false }).palette;
    for (const theme of ["light", "dark"]) assert.equal(primarySelectionBand(r.palette, theme).band, primarySelectionBand(seeds, theme, { visibleOnly: true }).band ?? "inverse", `${input.id} ${theme}`);
  }
});

test("hueOf reads a colour's OKLCH hue", () => {
  assert.ok(Math.abs(hueOf("#2563eb") - 262.9) < 1);
  assert.throws(() => hueOf("blue"), PaletteInputError);
});
