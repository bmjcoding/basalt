// The two drawn pairs of DECISIONS 468: plus to check, and chevron-right to check with its forced reversal (R4), run on the shipped engine (dist),
// both ways. Pure arithmetic: no browser.
import assert from "node:assert/strict";
import path from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const { between, drawnPairs, endpointOf, prepare } = await import(pathToFileURL(path.join(here, "..", "dist", "glyph-motion.js")).href);
const B = await import(pathToFileURL(path.join(here, "..", "dist", "index.js")).href);

const ends = (s) => [[s[0], s[1]], [s[6], s[7]]];
const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) < 1e-6;
/** The drawing between two glyphs at eased progress e, as the engine runs it. */
function at(from, to, e) {
  const a = endpointOf(from.glyph, false);
  const b = endpointOf(to.glyph, false);
  const p = prepare(a, b);
  assert.equal(p.kind, "pair", `${from.glyph.name} → ${to.glyph.name} is a drawn pair`);
  return between(p.from, b, e, p.pair).slots.filter((s) => s[8] > 0);
}
/** The point two drawn strokes share, if they share one. */
function joint(slots) {
  assert.equal(slots.length, 2, "two drawn strokes");
  const [p, q] = slots.map(ends);
  for (const x of p) for (const y of q) if (near(x, y)) return x;
  return null;
}

describe("the drawn pairs of DECISIONS 468", () => {
  test("the table holds six pairs: the four of item 38 and the two new ones", () => {
    const keys = drawnPairs().map(([a, b]) => `${a}>${b}`).sort();
    assert.deepEqual(keys, ["chevron-down>download", "chevron-right>check", "copy>check", "menu>close", "play>pause", "plus>check"]);
  });

  for (const [from, to, label] of [[B.ChevronRightGlyph, B.CheckGlyph, "chevron-right to check"], [B.CheckGlyph, B.ChevronRightGlyph, "check to chevron-right"]]) {
    test(`${label}: the two strokes stay joined at the point the whole way (R4)`, () => {
      for (const e of [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1]) assert.ok(joint(at(from, to, e)), `joined at e = ${e}`);
      // Halfway, the joint is halfway from the chevron's point (15, 12) to the check's corner (10, 18), whichever way it runs.
      const mid = joint(at(from, to, 0.5));
      assert.ok(near(mid, [12.5, 15]), `the joint at e = 0.5 is (12.5, 15), not (${mid})`);
    });
  }

  test("chevron-right to check: the upper arm becomes the long arm and the lower arm the short leg", () => {
    const [upper, lower] = at(B.ChevronRightGlyph, B.CheckGlyph, 1);
    const long = (s) => Math.hypot(s[6] - s[0], s[7] - s[1]);
    assert.ok(long(upper) > long(lower), "the upper arm lands as the longer stroke");
    // The upper arm's free end (9, 6) goes to the long arm's tip (19, 7); the lower arm's (9, 18) to the short leg's (5, 13).
    assert.ok(ends(upper).some((p) => near(p, [19, 7])));
    assert.ok(ends(lower).some((p) => near(p, [5, 13])));
  });

  for (const [from, to, label] of [[B.PlusGlyph, B.CheckGlyph, "plus to check"], [B.CheckGlyph, B.PlusGlyph, "check to plus"]]) {
    test(`${label}: the bar's end and the upright's foot travel to the check's corner`, () => {
      const check = from === B.PlusGlyph ? 1 : 0;
      const [bar, upright] = at(from, to, check);
      // At the check, the corner (10, 18) is where the bar and the upright meet; at the plus, the bar's end (19, 12) and the upright's foot (12, 19).
      const corner = joint([bar, upright]);
      assert.ok(corner && near(corner, [10, 18]), "the two strokes meet at the corner on the check's side");
      const [bar0, upright0] = at(from, to, 1 - check);
      assert.ok(ends(bar0).some((p) => near(p, [19, 12])), "the bar's end");
      assert.ok(ends(upright0).some((p) => near(p, [12, 19])), "the upright's foot");
      // No stroke is reversed against its nearer ends: the bar's start (5, 12) stays near the short leg's (5, 13).
      assert.ok(ends(bar0).some((p) => near(p, [5, 12])) && ends(bar).some((p) => near(p, [5, 13])));
    });
  }

  test("minus is not paired (DECISIONS 468: minus to check is rejected)", () => {
    const p = prepare(endpointOf(B.MinusGlyph.glyph, false), endpointOf(B.CheckGlyph.glyph, false));
    assert.equal(p.kind, null);
  });
});
