// The colour readers check (cimip-gaps-3 T10, DECISIONS 422, test 11): a script that reads a colour token's text outside the named readers fails the lint.
// Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { test } from "node:test";

import { ALLOWED, colourReaderFaults, colours } from "../../../scripts/check-colour-readers.mjs";

test("a new script reader of a colour token fails; a length or a named reader passes", () => {
  const bad = colourReaderFaults('const c = getComputedStyle(el).getPropertyValue("--basalt-surface-page");', "packages/react/src/new-reader.ts", colours);
  assert.equal(bad.length, 1);
  assert.match(bad[0], /new-reader\.ts:1: reads the colour token --basalt-surface-page/);
  assert.deepEqual(colourReaderFaults('getPropertyValue("--basalt-space-1-5")', "packages/react/src/x.ts", colours), []);
  assert.deepEqual(colourReaderFaults('getPropertyValue("--basalt-surface-page")', "packages/react/src/diagram-export.ts", colours), []);
  assert.deepEqual(Object.keys(ALLOWED).sort(), ["packages/react/src/diagram-export.ts", "packages/react/src/diagram-motion-core.ts", "packages/react/src/testing/headroom.ts"]);
});
