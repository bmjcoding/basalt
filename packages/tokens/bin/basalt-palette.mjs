#!/usr/bin/env node
// basalt-palette: verifies palettes and writes them (cimip-gaps-3 T9, DECISIONS 403; T10, DECISIONS 422). Every file it writes comes from one
// verified definition under one policy: it exits 1 and writes nothing when a palette fails, and 2 on an invalid input.
//
//   basalt-palette <file.mjs> [--out file.css] [--json] [--swift] [--own] [--accent-class NAME]
//       the palettes a module exports (its default export, one definition or a list): their CSS to the file (or standard output); with --json
//       and --swift, <id>.palette.json and <id>.swift beside it
//   basalt-palette --derive --id haze --hue 245 --strength 50 [--accent 255] [--pin file.mjs] [--no-correct] [--own] [--accent-class NAME]
//                  --out src/palettes/haze [--swift]
//       derives one palette and writes haze.css, haze.palette.json (the frozen definition, its ground, the moves, the advisories, the policy) and,
//       with --swift, haze.swift. Prints every move and advisory.
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { PaletteInputError, derivePalette, describePair, paletteCss, paletteJson, paletteSwift, verifyPalette } from "../dist/js/palettes.js";

// Swift's reserved words, which a member must escape with backticks (an id is lowercase letters, digits and hyphens, so nothing else can clash).
const SWIFT_KEYWORDS = new Set(["associatedtype", "class", "deinit", "enum", "extension", "fileprivate", "func", "import", "init", "inout", "internal", "let", "open", "operator", "private", "precedencegroup", "protocol", "public", "rethrows", "static", "struct", "subscript", "typealias", "var", "break", "case", "catch", "continue", "default", "defer", "do", "else", "fallthrough", "for", "guard", "if", "in", "repeat", "return", "throw", "switch", "where", "while", "as", "any", "false", "is", "nil", "self", "super", "throws", "true", "try"]);
const USAGE = "usage: basalt-palette <file.mjs> [--out file.css] [--json] [--swift] [--own] [--accent-class NAME]\n       basalt-palette --derive --id ID --hue DEG --strength 0-100 [--accent DEG] [--pin file.mjs] [--no-correct] [--own] [--accent-class NAME] --out PREFIX [--swift]";
const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const option = (name) => {
  const at = args.indexOf(name);
  return at >= 0 ? args[at + 1] : undefined;
};
const VALUED = new Set(["--out", "--id", "--hue", "--strength", "--accent", "--pin", "--accent-class"]);
const FLAGS = new Set(["--derive", "--no-correct", "--own", "--swift", "--json"]);
const positional = [];
for (let i = 0; i < args.length; i++) {
  if (VALUED.has(args[i])) {
    // A valued option needs its operand (fix pass 2): a dangling `--hue` is an invalid input, never an option left out.
    if (i + 1 >= args.length || args[i + 1].startsWith("--")) {
      console.error(`basalt-palette: ${args[i]} needs a value\n${USAGE}`);
      process.exit(2);
    }
    i++;
  }
  else if (FLAGS.has(args[i])) continue;
  else if (args[i].startsWith("--")) {
    console.error(`basalt-palette: unknown option ${args[i]}\n${USAGE}`);
    process.exit(2);
  } else positional.push(args[i]);
}
const policy = { own: flag("--own"), ...(option("--accent-class") ? { accentClass: option("--accent-class") } : {}) };
const number = (name) => {
  const raw = option(name);
  if (raw === undefined) return undefined;
  const n = Number(raw);
  if (raw.trim() === "" || !Number.isFinite(n)) {
    console.error(`basalt-palette: ${name} ${JSON.stringify(raw)} is not a number`);
    process.exit(2);
  }
  return n;
};
const report = (id, result) => {
  for (const pair of result.failures) console.error(`${id}: ${describePair(pair)}${pair.suggestion ? ` (nearest passing: ${pair.suggestion.hex})` : ""}`);
  for (const pair of result.advisories) console.log(`${id} (advisory): ${describePair(pair)}`);
};

if (flag("--derive")) {
  const out = option("--out");
  if (!out) {
    console.error(`basalt-palette: --derive needs --out PREFIX\n${USAGE}`);
    process.exit(2);
  }
  const hue = number("--hue");
  const strength = number("--strength");
  const accent = number("--accent");
  // A ground is a hue and a strength together, as the API and compose require (fix pass 1): one without the other is an invalid input, never a guess.
  if ((hue === undefined) !== (strength === undefined)) {
    console.error(`basalt-palette: a ground is --hue and --strength together; give both or neither`);
    process.exit(2);
  }
  let pin;
  if (option("--pin")) pin = (await import(pathToFileURL(path.resolve(option("--pin"))).href)).default;
  let result;
  try {
    result = derivePalette({
      id: option("--id"),
      ...(hue !== undefined ? { ground: { hue, strength } } : {}),
      ...(accent !== undefined ? { accent } : {}),
      ...(pin ? { pin } : {}),
      correct: !flag("--no-correct"),
      ...policy,
    });
  } catch (error) {
    if (error instanceof PaletteInputError) {
      console.error(error.message);
      process.exit(2);
    }
    throw error;
  }
  for (const move of result.moves) console.log(`${result.palette.id} (move): ${move.theme} ${move.path} ${move.from} -> ${move.to} (${move.steps} step${Math.abs(move.steps) === 1 ? "" : "s"}), clearing ${move.cleared.map((c) => `${c.reader} on ${c.on} ${c.before.toFixed(3)} -> ${c.after?.toFixed(3)}`).join("; ")}`);
  for (const entry of result.exhausted) console.error(`${result.palette.id} (exhausted): ${entry.theme} ${entry.path}: ${entry.why}${entry.best ? `, best ${entry.best.ratio.toFixed(3)} against ${entry.best.floor} (${entry.best.reader} on ${entry.best.on})` : ""}`);
  report(result.palette.id, result);
  if (!result.ok) process.exit(1);
  const files = {
    [`${out}.css`]: paletteCss([result.palette], policy),
    [`${out}.palette.json`]: paletteJson(result.palette, policy, { moves: result.moves, input: result.input }),
    ...(flag("--swift") ? { [`${out}.swift`]: `// Generated by basalt-palette from ${path.basename(out)}.palette.json. Do not edit.\nimport BasaltTokens\n\nextension Basalt.Palette {\n  static let ${camel(result.palette.id)} = ${paletteSwift(result.palette, policy).replace(/\n/g, "\n  ")}\n}\n` } : {}),
  };
  fs.mkdirSync(path.dirname(path.resolve(out)), { recursive: true });
  for (const [file, text] of Object.entries(files)) fs.writeFileSync(file, text);
  console.log(`basalt-palette: wrote ${Object.keys(files).join(", ")}`);
} else {
  const file = positional[0];
  if (!file) {
    console.error(USAGE);
    process.exit(2);
  }
  const loaded = (await import(pathToFileURL(path.resolve(file)).href)).default;
  const defs = Array.isArray(loaded) ? loaded : [loaded];
  let failed = false;
  for (const def of defs) {
    let result;
    try {
      result = verifyPalette(def, policy);
    } catch (error) {
      console.error(error.message);
      process.exit(2);
    }
    report(def.id, result);
    if (!result.ok) failed = true;
  }
  if (failed) process.exit(1);
  // Two palettes whose ids give one Swift member (`blue` and `blue-`) would redeclare it in one extension (fix pass 2): diagnosed before anything is written.
  if (flag("--swift")) {
    const seen = new Map();
    for (const def of defs) {
      const name = camel(def.id);
      if (seen.has(name)) {
        console.error(`basalt-palette: ${seen.get(name)} and ${def.id} both become Swift's Basalt.Palette.${name}; rename one`);
        process.exit(2);
      }
      seen.set(name, def.id);
    }
  }
  const out = option("--out");
  const css = paletteCss(defs, policy);
  const extra = {};
  const dir = out ? path.dirname(path.resolve(out)) : process.cwd();
  for (const def of defs) {
    if (flag("--json")) extra[path.join(dir, `${def.id}.palette.json`)] = paletteJson(def, policy);
    if (flag("--swift")) extra[path.join(dir, `${def.id}.swift`)] = `// Generated by basalt-palette from ${path.basename(file)}. Do not edit.\nimport BasaltTokens\n\nextension Basalt.Palette {\n  static let ${camel(def.id)} = ${paletteSwift(def, policy).replace(/\n/g, "\n  ")}\n}\n`;
  }
  if (out) fs.writeFileSync(out, css);
  else process.stdout.write(css);
  for (const [name, text] of Object.entries(extra)) fs.writeFileSync(name, text);
}


/** A palette id as a valid Swift member: camel case across its hyphens (a trailing one dropped), backticked if it is a reserved word (fix pass 1). */
function camel(id) {
  const name = id.split("-").filter(Boolean).map((part, i) => (i === 0 ? part : part[0].toUpperCase() + part.slice(1))).join("");
  return SWIFT_KEYWORDS.has(name) ? `\`${name}\`` : name;
}
