// Round 99's "before" (blocks H3): FileInput's drag edge as main draws it, with main's own stylesheet, never a hand emulation (the method round 95 set).
// The PR's base commit is checked out in a temporary worktree (the repository's own node_modules linked in), its tokens and package are built there, and
// the stylesheet the walkthrough draws with is read back. The worktree is removed afterwards. Round 99's "before" step uses FileInput alone, whose markup
// and script this PR leaves as they were (its disabled watching and size formatter moved to shared modules unchanged), so the same fixture under the base's
// stylesheet is main's look.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** The PR's base: origin/main when the branch was cut. */
export const BASE_99 = "3ee1d58a";

export async function baseBuild99(repo) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-round99-base-"));
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    git("worktree", "add", "--detach", dir, BASE_99);
    fs.symlinkSync(path.join(repo, "node_modules"), path.join(dir, "node_modules"), "dir");
    for (const script of ["packages/tokens/build.mjs", "packages/react/build.mjs"]) {
      execFileSync(process.execPath, [script], { cwd: dir, stdio: ["ignore", "ignore", "inherit"] });
    }
    const read = (file) => fs.readFileSync(path.join(dir, file), "utf8");
    const { withGlyphMasks } = await import(pathToFileURL(path.join(dir, "packages/react/glyph-mask.mjs")).href);
    return {
      tokens: read("packages/tokens/dist/css/tokens.css"),
      components: withGlyphMasks(read("packages/react/src/styles/components.css")),
      accents: read("packages/tokens/dist/css/accents.css"),
      paletteBase: read("packages/tokens/dist/css/palette-base.css"),
    };
  } finally {
    try { git("worktree", "remove", "--force", dir); } catch { fs.rmSync(dir, { recursive: true, force: true }); git("worktree", "prune"); }
  }
}
