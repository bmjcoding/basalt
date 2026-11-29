// Round 97's "before" (take A′ PR 2, cards), built as round 95's was: main's real stylesheet, never a hand emulation. The PR's base commit is checked out
// in a temporary worktree (the repository's own node_modules linked in), its tokens, package and HTML skill are built there, and what the walkthrough draws
// with is read back: the tokens' generated CSS, components.css with its glyph masks written in by the base's own glyph-mask.mjs, and the skill page
// composed by the base's own compose.mjs from the same body as the "after". The worktree is removed afterwards.
//
// This PR changes markup only where the card context reaches (a field's data-card-form, data-size="lg" on what a card's form holds, a header's action
// wrapper and divided flag, a footer's divided flag). The "before" fixture switches the context off inside each card (round97.tsx) and uses no new prop,
// so the markup under main's stylesheet is main's own.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

import { SKILL_BODY_97 } from "./round97-skill.mjs";

/** The PR's base: origin/main when PR 2 branched (take A′ PR 1 merged, #183). */
export const BASE_97 = "3ee1d58a";

export async function baseBuild97(repo) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-round97-base-"));
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    git("worktree", "add", "--detach", dir, BASE_97);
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
      skillPages: { "97-skill-before": compose(`<title>Round 97 cards, before</title>${SKILL_BODY_97}`, { fonts: true }).html },
    };
  } finally {
    try { git("worktree", "remove", "--force", dir); } catch { fs.rmSync(dir, { recursive: true, force: true }); git("worktree", "prune"); }
  }
}
