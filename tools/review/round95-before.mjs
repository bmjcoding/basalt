// Round 95's "before" (take A′ PR 1, Astra's review: main's real stylesheet, never a hand emulation). The PR's base commit is checked out in a temporary
// worktree (the repository's own node_modules linked in), its tokens, package and HTML skill are built there, and what the walkthrough draws with is read
// back: the tokens' generated CSS, components.css with its glyph masks written in by the base's own glyph-mask.mjs, and the skill page composed by the
// base's own compose.mjs from the same body as the "after". The worktree is removed afterwards. The PR changes no component markup or script, so the same
// fixture under the base's stylesheet is main's look.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { SKILL_BODY_95 } from "./round95-skill.mjs";

/** The PR's base: origin/main when PR 1 was rebased (spacing round 1 merged, #182). */
export const BASE_95 = "af3ade02";

export async function baseBuild95(repo) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-round95-base-"));
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    git("worktree", "add", "--detach", dir, BASE_95);
    fs.symlinkSync(path.join(repo, "node_modules"), path.join(dir, "node_modules"), "dir");
    for (const script of ["packages/tokens/build.mjs", "packages/react/build.mjs", "tools/html-skill/build.mjs"]) {
      execFileSync(process.execPath, [script], { cwd: dir, stdio: ["ignore", "ignore", "inherit"] });
    }
    const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
    const { withGlyphMasks } = await import(pathToFileURL(path.join(dir, "packages/react/glyph-mask.mjs")).href);
    const { compose } = await import(pathToFileURL(path.join(dir, ".agent/skills/basalt-html/compose.mjs")).href);
    return {
      tokens: read("packages/tokens/dist/css/tokens.css"),
      components: withGlyphMasks(read("packages/react/src/styles/components.css")),
      accents: read("packages/tokens/dist/css/accents.css"),
      paletteBase: read("packages/tokens/dist/css/palette-base.css"),
      skillPages: { "95-skill-before": compose(`<title>Round 95 buttons, before</title>${SKILL_BODY_95}`, { fonts: true }).html },
    };
  } finally {
    try { git("worktree", "remove", "--force", dir); } catch { fs.rmSync(dir, { recursive: true, force: true }); git("worktree", "prune"); }
  }
}
