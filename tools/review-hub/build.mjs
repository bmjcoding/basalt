// Writes the review-hub skill (.agent/skills/review-hub/) from its sources in tools/review-hub/src/: the scripts and the page's CSS and
// script, copied as they are, and examples/. SKILL.md is written by hand in the skill folder. A test fails if the copies drift.
//
//   node tools/review-hub/build.mjs              write the files (npm run build runs it)
//   node tools/review-hub/build.mjs --check      exit 1, naming each file, when the skill folder differs from the sources

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
export const srcDir = path.join(here, "src");
export const skillDir = path.resolve(here, "..", "..", ".agent", "skills", "review-hub");
export const FILES = ["hub.mjs", "page.mjs", "server.mjs", "client.js", "hub.css"];

function walk(dir, base = dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const f = path.join(dir, e.name);
    return e.isDirectory() ? walk(f, base) : [path.relative(base, f)];
  });
}

/** Every file the skill folder gets, as [relative path in the skill, source file]. */
export function plan() {
  return [...FILES.map((f) => [f, path.join(srcDir, f)]), ...walk(path.join(srcDir, "examples")).map((f) => [path.join("examples", f), path.join(srcDir, "examples", f)])];
}

/** The files that differ (missing, changed, or left over in the skill's examples/). */
export function drift() {
  const want = plan();
  const out = want.filter(([to, from]) => { const t = path.join(skillDir, to); return !fs.existsSync(t) || !fs.readFileSync(t).equals(fs.readFileSync(from)); }).map(([to]) => to);
  const ex = path.join(skillDir, "examples");
  if (fs.existsSync(ex)) {
    const known = new Set(want.map(([to]) => to));
    for (const f of walk(ex)) if (!known.has(path.join("examples", f))) out.push(path.join("examples", f));
  }
  return out;
}

export function write() {
  fs.rmSync(path.join(skillDir, "examples"), { recursive: true, force: true });
  for (const [to, from] of plan()) {
    const t = path.join(skillDir, to);
    fs.mkdirSync(path.dirname(t), { recursive: true });
    fs.copyFileSync(from, t);
  }
}

const isMain = process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  if (process.argv.includes("--check")) {
    const d = drift();
    if (d.length) { console.error(`review-hub: the skill folder differs from tools/review-hub/src (run node tools/review-hub/build.mjs):\n  ${d.join("\n  ")}`); process.exitCode = 1; }
    else console.log("review-hub: the skill folder matches its sources");
  } else {
    write();
    console.log(`review-hub: wrote ${plan().length} files to ${path.relative(process.cwd(), skillDir) || skillDir}`);
  }
}
