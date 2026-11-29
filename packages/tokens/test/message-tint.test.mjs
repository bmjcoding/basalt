// The message tint (chat round, PR 4; Fable's decision, section 2.9 and 5.2's list for PR 4): every row of the pair table for every preset and for a sweep of
// hue (every 5°) by strength (every 5) in both themes; each preset's status distance; the selected-text band on every preset; determinism; `ok: false` and
// a hand-made result paint nothing; the emitter writes only the decided hooks. Run on the built kit (dist/js). Tests are paused (DECISIONS 359): written with
// the PR, not run.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const kit = (name) => import(path.join(here, "..", "dist", "js", name));

const HOOKS = [
  "--basalt-message-own-fill", "--basalt-message-own-ink", "--basalt-message-own-ink-muted", "--basalt-message-own-line", "--basalt-message-own-well",
  "--basalt-message-own-mark", "--basalt-message-own-failed-rim", "--basalt-message-own-selection", "--basalt-message-their-fill", "--basalt-message-their-well",
];

test("the presets: six, pinned, each passing every pair in both themes as pinned, none corrected, none within the status distance", async () => {
  const { messageTint, messageTintPresets } = await kit("message-tint.js");
  assert.deepEqual(messageTintPresets().map((p) => p.id), ["neutral", "cobalt", "slate", "stone", "pine", "plum"]);
  assert.deepEqual(messageTintPresets().map((p) => p.name), ["Neutral", "Cobalt", "Slate", "Stone", "Pine", "Plum"]);
  for (const preset of messageTintPresets()) {
    const r = messageTint({ preset: preset.id });
    assert.equal(r.ok, true, preset.id);
    assert.deepEqual(r.advisories, [], `${preset.id}: status distance`);
    for (const p of r.pairs) assert.ok(p.pass, `${preset.id} ${p.theme}: ${p.subject} on ${p.on} ${p.ratio}`);
    // A preset is Basalt's own colour and passes as pinned (the decider's ruling 2 on #206): nothing in `corrected`, Stone included.
    assert.deepEqual(r.corrected, [], preset.id);
  }
  // The pinned fills, as the decision gives them (Pine at 165°, one value in both themes).
  const fill = (id, theme) => messageTint({ preset: id }).colors[theme]["--basalt-message-own-fill"];
  assert.equal(fill("pine", "light"), "#00563c");
  assert.equal(fill("pine", "dark"), "#00563c");
  // Stone is pinned in light at #f5e4d3, three steps lighter than the curve's #f0dfce (success on its arrived fill 2.99:1 there, 3.13:1 here).
  assert.equal(fill("stone", "light"), "#f5e4d3");
  assert.ok(messageTint({ preset: "stone" }).pairs.find((p) => p.theme === "light" && p.subject === "status-success" && p.on === "your fill under the selected wash").ratio > 3.1);
  assert.equal(messageTint({ preset: "neutral" }).colors, null);
});

test("Pine moved from 154° to 165°: at 154° a light fill there is within the status distance of success; at 165° it is not", async () => {
  const { messageTint } = await kit("message-tint.js");
  const at154 = messageTint({ hue: 154, strength: 65 });
  assert.ok(at154.advisories.some((a) => a.theme === "light" && a.status === "status-success"), JSON.stringify(at154.advisories));
  assert.ok(!messageTint({ preset: "pine" }).advisories.length);
});

test("the sweep: hue every 5° by strength every 5, both themes: none refused, every row (the filled band's 1.5:1 included) at or over its floor as painted, corrections lightness only", async () => {
  const { messageTint } = await kit("message-tint.js");
  const { fromHex, toOklch } = await kit("color.js");
  let refused = 0;
  for (let hue = 0; hue <= 360; hue += 5) {
    for (let strength = 5; strength <= 100; strength += 5) {
      const r = messageTint({ hue, strength });
      if (!r.ok) { refused++; continue; }
      assert.equal(r.kind, strength <= 45 ? "quiet" : "filled");
      for (const p of r.pairs) assert.ok(p.ratio >= p.floor, `${hue}/${strength} ${p.theme}: ${p.subject} on ${p.on} ${p.ratio}`);
      for (const c of r.corrected) {
        // Hue held (chroma refitted): the corrected fill's hue is the chosen one, within the rounding of an 8-bit hex at low chroma.
        const [, chroma, h] = toOklch(fromHex(c.to.hex));
        if (chroma > 0.03) assert.ok(Math.abs(((h - hue + 540) % 360) - 180) < 4, `${hue}/${strength} ${c.theme}: hue ${h}`);
        assert.ok(c.to.lightness >= 0.24 - 1e-9 && c.to.lightness <= 0.95 + 1e-9);
        for (const p of c.pairs) assert.ok(p.chosen < p.floor && p.shown >= p.floor, `${hue}/${strength}: ${p.subject} ${p.chosen} to ${p.shown}`);
      }
    }
  }
  assert.equal(refused, 0, `${refused} choices refused`);
  // Every filled tint's band, on the fill, the well and the arrived fill, shows 1.5:1 or more (1.54:1 at worst on the decider's half-step sweep).
  for (let hue = 0; hue <= 360; hue += 5) for (let strength = 50; strength <= 100; strength += 5) for (const p of messageTint({ hue, strength }).pairs.filter((x) => x.row === "selection-band")) assert.ok(p.ratio >= 1.5, `${hue}/${strength} ${p.theme}: ${p.on} ${p.ratio}`);
});

test("the selected-text band on every preset: black at 60% on a filled tint (the hook), 1.5:1 from every ground, the bubble's own band elsewhere; the ink at 4.5:1 on it everywhere", async () => {
  const { messageTint, messageTintPresets } = await kit("message-tint.js");
  for (const preset of messageTintPresets().filter((p) => p.id !== "neutral")) {
    const r = messageTint({ preset: preset.id });
    for (const theme of ["light", "dark"]) assert.equal(r.colors[theme]["--basalt-message-own-selection"], r.kind === "filled" ? "rgb(0 0 0 / 0.6)" : null, `${preset.id} ${theme}`);
    const rows = r.pairs.filter((p) => p.row === "selection");
    assert.equal(rows.length, 12, preset.id);
    for (const p of rows) assert.ok(p.ratio >= 4.5, `${preset.id} ${p.theme}: ${p.on} ${p.ratio}`);
    // The band shows 1.5:1 from every ground it is drawn over, a filled tint's black at 60% included (the decider's ruling 1 on #206: at 24% it was the
    // well's own colour, 1.22:1 to 1.44:1); every row gates, and nothing is held.
    const bands = r.pairs.filter((x) => x.row === "selection-band");
    assert.equal(bands.length, 12, preset.id);
    for (const p of bands) assert.ok(p.pass, `${preset.id} ${p.theme}: ${p.on} ${p.ratio}`);
  }
});

test("the failure glyph and the failed rim under more contrast come from one measurement: danger where it holds 3:1 on the fill and under the wash", async () => {
  const { messageTint } = await kit("message-tint.js");
  const cobalt = messageTint({ preset: "cobalt" });
  assert.equal(cobalt.marks.light.danger, false);
  assert.equal(cobalt.colors.light["--basalt-message-own-mark"], cobalt.colors.light["--basalt-message-own-ink"]);
  assert.equal(cobalt.colors.light["--basalt-message-own-failed-rim"], "var(--basalt-border-input)");
  const stone = messageTint({ preset: "stone" });
  for (const theme of ["light", "dark"]) {
    assert.equal(stone.marks[theme].danger, true, theme);
    assert.equal(stone.colors[theme]["--basalt-message-own-mark"], "var(--basalt-status-danger)");
    assert.equal(stone.colors[theme]["--basalt-message-own-failed-rim"], "var(--basalt-status-danger)");
  }
});

test("a quiet tint keeps Basalt's inks and lines: no ink, muted ink, line or band hook is written", async () => {
  const { messageTint } = await kit("message-tint.js");
  const r = messageTint({ preset: "slate" });
  for (const theme of ["light", "dark"]) for (const hook of ["--basalt-message-own-ink", "--basalt-message-own-ink-muted", "--basalt-message-own-line", "--basalt-message-own-selection"]) assert.equal(r.colors[theme][hook], null, `${theme} ${hook}`);
});

test("determinism, validation and the emitter: the same choice gives the same result; bad input throws; only a proved result paints, and only the decided hooks", async () => {
  const { messageTint, messageTintStyle, MessageTintInputError, MESSAGE_TINT_HOOKS, isMessageTintChoice } = await kit("message-tint.js");
  assert.deepEqual(JSON.stringify(messageTint({ hue: 123, strength: 77 })), JSON.stringify(messageTint({ hue: 123, strength: 77 })));
  assert.ok(Object.isFrozen(messageTint({ preset: "plum" })));
  assert.deepEqual([...MESSAGE_TINT_HOOKS], HOOKS);
  for (const bad of [null, [], {}, { preset: "teal" }, { hue: -1, strength: 50 }, { hue: 10, strength: 101 }, { hue: Number.NaN, strength: 5 }, { hue: 10 }, { hue: 10, strength: 5, extra: 1 }, { preset: "cobalt", hue: 3 }]) {
    assert.throws(() => messageTint(bad), MessageTintInputError, JSON.stringify(bad));
    assert.equal(isMessageTintChoice(bad), false);
  }
  // Strength 0 is Neutral: proved, and nothing painted.
  assert.equal(messageTint({ hue: 200, strength: 0 }).kind, "neutral");
  assert.deepEqual(messageTintStyle(messageTint({ preset: "neutral" })), {});
  // A hand-made result, even a copy of a proved one, paints nothing; nor does a result that is not ok.
  const proved = messageTint({ preset: "cobalt" });
  assert.deepEqual(messageTintStyle(Object.freeze({ ...proved })), {});
  assert.deepEqual(messageTintStyle({ ok: true, colors: proved.colors }), {});
  assert.deepEqual(messageTintStyle(null), {});
  const style = messageTintStyle(proved);
  for (const name of Object.keys(style)) assert.ok(HOOKS.includes(name), name);
  for (const value of Object.values(style)) assert.match(value, /^light-dark\((#[0-9a-f]{6}|var\(--basalt-[a-z0-9-]+\)|rgb\(0 0 0 \/ 0\.6\)), (#[0-9a-f]{6}|var\(--basalt-[a-z0-9-]+\)|rgb\(0 0 0 \/ 0\.6\))\)$/);
});

test("the hue's scale: twelve stops from 0° to 360°, each the fill shown at strength 65 in each theme", async () => {
  const { messageTint, messageTintStrip } = await kit("message-tint.js");
  const strip = messageTintStrip();
  assert.equal(strip.length, 12);
  assert.equal(strip[0].hue, 0);
  assert.equal(strip[11].hue, 360);
  for (const stop of strip) {
    const r = messageTint({ hue: stop.hue, strength: 65 });
    assert.equal(stop.light, r.colors.light["--basalt-message-own-fill"]);
    assert.equal(stop.dark, r.colors.dark["--basalt-message-own-fill"]);
  }
});

test("the engine imports the colour arithmetic and Basalt's resolved colours only, never the palette verifier; palettes.js re-exports the same functions", async () => {
  const source = fs.readFileSync(path.join(here, "..", "dist", "js", "message-tint.js"), "utf8");
  const imports = [...source.matchAll(/from "(\.\/[^"]+)"/g)].map((m) => m[1]).sort();
  assert.deepEqual(imports, ["./color.js", "./message-tint-style.js", "./palette-base.js"]);
  const palettes = await kit("palettes.js");
  const color = await kit("color.js");
  for (const name of ["contrast", "deltaEok", "fitChroma", "fromHex", "oklchToHex", "toHex", "toOklch"]) assert.equal(palettes[name], color[name], name);
  const tint = await kit("message-tint.js");
  assert.equal(palettes.messageTint, tint.messageTint);
});

test("nothing runs at import: no module-scope Map, Set or call in the engine, its emitter or the colour arithmetic (they ship in React's dist)", () => {
  for (const name of ["message-tint.mjs", "message-tint-style.mjs", "color.mjs"]) {
    const source = fs.readFileSync(path.join(here, "..", "src", name), "utf8");
    // A top-level declaration's value is a literal, a function or an arrow, never a constructed collection.
    for (const line of source.split("\n").filter((l) => /^(const|let|var|export const|export let) /.test(l))) assert.doesNotMatch(line, /=\s*(\{[^}]*)?new (Map|Set|WeakMap|WeakSet)\b/, `${name}: ${line}`);
  }
});

test("a trace in their bubble (the agent trace, PR 3): what a trace draws on their fill holds on every tint, at rest and under the selected wash, in both themes", async () => {
  // A trace paints Basalt's public inks on their fill (in a MessageBlock, which draws nothing there). The pair table proves primary and secondary ink, the
  // input boundary, the ring and the status dots on their fill; a trace also draws tertiary words (a not started, skipped or canceled row, a result),
  // "Failed" in status-danger at 500 and the warning triangle in status-warning. Their fill is a whisper at a fixed lightness, so this sweep covers every
  // choice. Under the wash tertiary is drawn as secondary (the arrival rule), so only secondary is checked there.
  const { messageTint, messageTintPresets } = await kit("message-tint.js");
  const { contrast, fromHex, over } = await kit("color.js");
  const { leaves, graph } = await kit("palette-base.js");
  const ink = (theme, name) => { let leaf = name; for (let i = 0; i < 8 && graph[theme][leaf]; i++) leaf = graph[theme][leaf]; return leaves[theme][leaf]; };
  const wash = (theme) => ink(theme, "state-selected");
  const rows = [
    ["text-tertiary", 4.5, false],
    ["text-secondary", 4.5, true],
    ["status-danger", 4.5, true],
    ["status-warning", 3, true],
  ];
  const check = (label, r) => {
    for (const theme of ["light", "dark"]) {
      const fill = fromHex(r.colors[theme]["--basalt-message-their-fill"]);
      for (const [name, floor, washed] of rows) {
        const grounds = washed ? [["their fill", fill], ["their fill under the selected wash", over(wash(theme), fill)]] : [["their fill", fill]];
        for (const [on, ground] of grounds) {
          const ratio = contrast(ink(theme, name), ground);
          assert.ok(ratio >= floor, `${label} ${theme}: ${name} on ${on} ${ratio.toFixed(2)}`);
        }
      }
    }
  };
  for (const preset of messageTintPresets()) if (preset.id !== "neutral") check(preset.id, messageTint({ preset: preset.id }));
  for (let hue = 0; hue <= 360; hue += 5) for (let strength = 5; strength <= 100; strength += 5) { const r = messageTint({ hue, strength }); if (r.ok) check(`${hue}/${strength}`, r); }
});
