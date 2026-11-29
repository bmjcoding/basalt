// The confirmation ink (DECISIONS 468): confined to its readers. Deep cobalt paints the check of a finished action as it lands, glyph only, on the check
// alone, and nothing else may read it: no word, edge, fill, selection, status, primary or danger button, and no other glyph. These checks find every
// declaration that reads one of its three variables, directly or through an alias, in the React sheet and in the HTML skill's sources and built parts, and
// fail on any reader outside the list. Run with `npm test` (builds first). Written by the builder; not run (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import { test } from "node:test";

import { stripComments } from "./accent-readers.mjs";
import { ALLOWED, ALLOWED_SKILL, CONFIRM_CHAIN, confirmReaders } from "./confirm-readers.mjs";

const read = (rel) => fs.readFileSync(new URL(rel, import.meta.url), "utf8");
const components = read("../../react/src/styles/components.css");
const skillDir = "../../../tools/html-skill/src/";
const skill = [`${skillDir}core.css`, ...fs.readdirSync(new URL(`${skillDir}modules/`, import.meta.url)).filter((f) => f.endsWith(".css")).map((f) => `${skillDir}modules/${f}`)].map(read).join("\n");
const brief = (list) => list.map(({ selector, property }) => ({ selector, property }));

test("the reader finder can fail: a read in a word, an edge, a fill, a status, a primary button or through an alias is found", () => {
  const bad = [
    ".basalt-button-label { color: var(--basalt-confirm-glyph); }",
    ".x { box-shadow: 0 0 0 1px var(--basalt-confirm-glyph); }",
    ".x { background: var(--basalt-confirm-mark, red); }",
    '.basalt-badge[data-status="success"] { color: var(--basalt-confirm-glyph); }',
    '.basalt-button[data-variant="primary"][data-confirm="in"] > .basalt-button-swap { color: var(--basalt-confirm-glyph); }',
    ":root { --a: var(--basalt-confirm-mute); --b: var(--a); } .x { color: var(--b); }",
  ];
  for (const css of bad) assert.ok(confirmReaders(css).length > 0, css);
});

test("components.css: only the done seat (secondary, outline, ghost) and a landing file row's Sent mark read the confirmation ink, as colour, through the one chain", () => {
  const found = confirmReaders(components);
  assert.deepEqual(brief(found), ALLOWED);
  for (const d of found) assert.equal(d.value, CONFIRM_CHAIN, `${d.selector} reads ${d.value}`);
});

test("the HTML skill's sources: only the copy seat of a default, secondary, outline or ghost .btn reads it, through the one chain", () => {
  const found = confirmReaders(skill);
  assert.deepEqual(brief(found), ALLOWED_SKILL);
  for (const d of found) assert.equal(d.value, CONFIRM_CHAIN);
});

test("the built HTML skill: the ink is read in copy.css alone; a plain page (no --palettes) has the palette's mark taken out, the palette build keeps it", () => {
  const parts = "../../../.agent/skills/basalt-html/parts/";
  const built = fs.readdirSync(new URL(parts, import.meta.url)).filter((f) => f.endsWith(".css") && !f.startsWith("geist-"));
  const reading = built.filter((f) => /var\(--basalt-confirm-(glyph|mark|mute)/.test(read(parts + f)));
  assert.deepEqual(reading, ["copy.css"]);
  const plain = read(`${parts}copy.css`);
  assert.doesNotMatch(plain, /--basalt-confirm-mark/, "the palette hook is stripped from a plain page");
  assert.match(plain, /var\(--basalt-confirm-mute, ?var\(--basalt-confirm-glyph\)\)/);
  assert.match(read(`${parts}palettes/copy.css`), /var\(--basalt-confirm-mute, ?var\(--basalt-confirm-mark, ?var\(--basalt-confirm-glyph\)\)\)/);
});

test("every reader is inside @media not (forced-colors: active), and none names a primary or danger button", () => {
  for (const sheet of [components, skill].map(stripComments)) {
    const heads = [];
    let start = 0;
    for (let i = 0; i < sheet.length; i++) {
      const ch = sheet[i];
      if (ch === "{") {
        const head = sheet.slice(start, i).trim();
        heads.push(head);
        if (/--basalt-confirm/.test(sheet.slice(i, sheet.indexOf("}", i))) && !head.startsWith("@") && !/^--|^\[data-accent|^:root|^\[data-palette/.test(head)) {
          assert.ok(heads.some((h) => /@media not \(forced-colors: active\)/.test(h)), `${head} reads the ink outside the forced-colours guard`);
          assert.doesNotMatch(head, /primary|danger/, head);
        }
        start = i + 1;
      } else if (ch === "}") {
        heads.pop();
        start = i + 1;
      } else if (ch === ";") start = i + 1;
    }
  }
});

test("no component source or script names the confirmation's variables: the stylesheet alone paints it", () => {
  for (const f of fs.readdirSync(new URL("../../react/src/", import.meta.url)).filter((n) => /\.tsx?$/.test(n))) {
    assert.doesNotMatch(read(`../../react/src/${f}`), /--basalt-confirm/, `${f} names a confirmation variable`);
  }
  for (const f of fs.readdirSync(new URL(`${skillDir}modules/`, import.meta.url)).filter((n) => n.endsWith(".js"))) {
    assert.doesNotMatch(read(`${skillDir}modules/${f}`), /--basalt-confirm/, `${f} names a confirmation variable`);
  }
});
