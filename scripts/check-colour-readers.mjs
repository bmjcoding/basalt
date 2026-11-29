// The colour readers check (cimip-gaps-3 T10, DECISIONS 422, section 2.4): under a palette a hooked colour token's text is a light-dark() pair, and a
// script that takes that text from getPropertyValue and uses it outside the element's own colour scheme gets the light side. So every script read of a
// colour token's text in packages/react/src and tools/html-skill/src is one of the named readers below; a new one fails until it resolves the colour
// through a real property (as diagram-export.ts and testing/headroom.ts do) and is named here with its reason.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { isMain } from "./is-main.mjs";

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
/**
 * Every colour token's name, read from the tracked DTCG sources (fix pass 1: lint runs straight after `npm ci`, before any build, so it never reads dist).
 * A colour is a token whose own or inherited `$type` is `color`; its name is the path, less a leading `color`, joined by hyphens, as the build names it.
 */
function colourNames() {
  const names = new Set();
  const walk = (node, at, type) => {
    if (!node || typeof node !== "object") return;
    const own = node.$type ?? type;
    if ("$value" in node) {
      if (own === "color") names.add((at[0] === "color" ? at.slice(1) : at).join("-"));
      return;
    }
    for (const [key, child] of Object.entries(node)) if (!key.startsWith("$")) walk(child, [...at, key], own);
  };
  const dir = path.join(root, "packages", "tokens", "tokens");
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".tokens.json"))) walk(JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")), [], undefined);
  return names;
}
export const colours = colourNames();

/** The named readers: file (from the repository root) → the colour tokens it may read, and why. */
export const ALLOWED = {
  "packages/react/src/diagram-export.ts": { tokens: ["surface-page"], why: "the exported file's ground: resolved through a probe when the text is a light-dark() pair" },
  "packages/react/src/testing/headroom.ts": { tokens: ["art-quiet-limit"], why: "handed to an offscreen canvas: resolved through a probe when the text is a light-dark() pair" },
  "packages/react/src/diagram-motion-core.ts": { tokens: ["text-secondary", "text-primary", "text-tertiary"], why: "handed to a keyframe on the element itself, which resolves the pair in its own scheme" },
};

/** The faults in one file's text: each read of a colour token's text that is not a named reader's. */
export function colourReaderFaults(text, rel, colours, allowed = ALLOWED) {
  const faults = [];
  for (const m of text.matchAll(/getPropertyValue\(\s*["'`]--basalt-([\w-]+)["'`]\s*\)/g)) {
    const name = m[1];
    if (!colours.has(name)) continue;
    if (allowed[rel]?.tokens.includes(name)) continue;
    const line = text.slice(0, m.index).split("\n").length;
    faults.push(`${rel}:${line}: reads the colour token --basalt-${name} as text; under a palette that is a light-dark() pair. Resolve it through a real property and name the reader in scripts/check-colour-readers.mjs.`);
  }
  return faults;
}

const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx|js|mjs)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) files.push(full);
  }
};
for (const dir of ["packages/react/src", "tools/html-skill/src"]) walk(path.join(root, dir));

if (isMain(import.meta.url)) {
  const faults = files.flatMap((file) => colourReaderFaults(fs.readFileSync(file, "utf8"), path.relative(root, file).split(path.sep).join("/"), colours));
  if (faults.length) {
    console.error(faults.join("\n"));
    process.exit(1);
  }
  console.log(`colour readers: ${Object.keys(ALLOWED).length} named readers, no other script reads a colour token's text`);
}
