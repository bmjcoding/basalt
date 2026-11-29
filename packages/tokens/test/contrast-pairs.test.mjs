// The pair table (cimip-gaps-3 T10, DECISIONS 422, test 1): every floor, order and step of contrast.test.mjs and accents.test.mjs is a row of its kind,
// with its modes, once, and Basalt passes it. contrast.test.mjs keeps its own assertions (those that pin a number or name an alias, and the floors as
// written); this file runs the rows on Basalt's base, the runner the verifier uses on a palette. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { test } from "node:test";

import { contrastRows, LEVELS, SURFACES } from "../dist/js/contrast-pairs.js";
import { ROW_FROM, rowFrom } from "../dist/js/contrast-pairs-from.js";
import { measurePalette, verifyBasalt } from "../dist/js/palettes.js";

const rows = contrastRows();
const byId = (id) => rows.find((r) => r.id === id);

test("every row is a floor, an order, a step or an equality, names the assertion it comes from and the modes it runs in", () => {
  assert.ok(rows.length > 120, `${rows.length} rows`);
  const ids = new Set();
  for (const row of rows) {
    assert.ok(["floor", "step", "order", "equal"].includes(row.kind), `${row.id}: ${row.kind}`);
    // The assertion a row comes from is in contrast-pairs-from.js (kept out of the verifier's bundle), by id; every row has one.
    assert.ok(typeof rowFrom(row.id) === "string" && rowFrom(row.id).length > 10, `${row.id} names no assertion`);
    assert.ok(row.modes.length && row.modes.every((m) => m === "rest" || m === "more"), `${row.id}: modes ${row.modes}`);
    assert.ok(!ids.has(row.id), `${row.id} twice`);
    ids.add(row.id);
  }
});

test("Basalt's own base passes every row in both themes and both modes (the tokens build gates on the same call)", () => {
  const { ok, failures } = verifyBasalt();
  assert.ok(ok, failures.map((f) => `${f.theme} ${f.mode} ${f.reader} ${f.subject} on ${f.on}: ${f.ratio}`).join("\n"));
});

test("the map from the tests to the rows names no row that does not exist", () => {
  const ids = new Set(rows.map((r) => r.id));
  for (const id of Object.keys(ROW_FROM)) assert.ok(ids.has(id), `ROW_FROM names ${id}, which is not a row`);
});

test("the ink order is strict at rest, and under more contrast tertiary equals secondary (a strict order there would fail Basalt itself)", () => {
  assert.equal(byId("ink-order").kind, "order");
  assert.deepEqual(byId("ink-order").modes, ["rest"]);
  assert.equal(byId("more-ink-equal").kind, "equal");
  assert.deepEqual(byId("more-ink-equal").modes, ["more"]);
  const results = measurePalette(null);
  assert.ok(results.filter((r) => r.reader === "more-ink-equal").every((r) => r.pass));
  assert.ok(results.filter((r) => r.reader === "ink-order").every((r) => r.pass && r.ratio > r.floor));
});

test("the five step rows are steps, with the floors the contrast tests hold", () => {
  for (const [id, floor] of [["menu-lift", 1.29], ["toggle-step", 1.5], ["unread-step", 1.5], ["observed-plan", 1.5], ["promotion-lift", 1]]) {
    assert.equal(byId(id).kind, "step", id);
    assert.equal(byId(id).floor, floor, id);
  }
  assert.ok(byId("promotion-lift").strict, "secondary over tertiary on the washes is strictly above 1");
});

test("the count and note rows gate a named palette and only report on Basalt (the known defect, logged for the lead)", () => {
  assert.equal(byId("primary-count").gate, "palette");
  const { reported, failures } = verifyBasalt();
  assert.ok(!failures.some((f) => f.reader === "primary-count"));
  const light = reported.filter((r) => r.reader === "primary-count" && r.theme === "light" && r.mode === "rest");
  assert.ok(light.some((r) => /the count \(text-primary\)/.test(r.subject) && r.ratio < 1.01), "the count is 1.00:1 in light on Basalt's own fill");
});

test("the rows the check named are covered: heat fills and the ring on each, lit stops on the picked day's plate, kbd on wells, plates and the chrome, the arrival rim under more contrast, the accent class", () => {
  for (const id of ["heat-marks", "heat-disc", "chart-lit", "kbd-everywhere", "kbd-rows", "kbd-plate", "arrival-rim-more", "quiet-limit-text", "quiet-limit-ring", "art-order", "selection-ink", "selection-inverse-ink", "primary-selection", "primary-selection-band", "accent-class"]) {
    assert.ok(byId(id), `no row ${id}`);
  }
  assert.equal(byId("accent-class").advisory, "accent");
  const kbd = byId("kbd-everywhere").pairs("dark");
  for (const n of ["plate-0", "plate-3", "the chrome over white", "surface-well-3"]) assert.ok(kbd.some((p) => p.on.includes(n)), `kbd text on ${n}`);
});

test("the grounds are the shipped tests' grounds: the eight role surfaces and wells, and levels 0 to 3", () => {
  assert.deepEqual(SURFACES, ["surface-page", "surface-raised", "surface-overlay", "surface-top", "surface-sunken", "surface-sunken-strong", "surface-well-2", "surface-well-3"]);
  assert.deepEqual(LEVELS, ["surface-0", "surface-1", "surface-2", "surface-3"]);
});

test("a code block's line bands are rows of the shared table, so every emitter's verifier proves them on a palette (DECISIONS 488, section 10)", () => {
  const text = byId("code-line-text");
  const signs = byId("code-line-signs");
  assert.equal(text.floor, 4.5);
  assert.equal(signs.floor, 3);
  for (const row of [text, signs]) assert.deepEqual(row.modes, ["rest", "more"]);
  for (const theme of ["light", "dark"]) {
    const grounds = new Set(text.pairs(theme).map((p) => p.on));
    assert.deepEqual([...grounds].sort(), ["code-line-added", "code-line-highlight", "code-line-removed"]);
    for (const ink of ["text-primary", "text-secondary", "syntax-keyword", "syntax-string", "syntax-constant", "syntax-function"]) {
      assert.equal(text.pairs(theme).filter((p) => p.fg[0] === ink).length, 3, `${ink} on each band`);
    }
    assert.deepEqual(signs.pairs(theme).map((p) => [p.fg[0], p.on]), [["status-success", "code-line-added"], ["status-danger", "code-line-removed"], ["text-secondary", "code-line-highlight"]]);
  }
  const results = measurePalette(null).filter((r) => r.reader === "code-line-text" || r.reader === "code-line-signs");
  assert.ok(results.length > 0 && results.every((r) => r.pass), "Basalt's own bands pass");
});
