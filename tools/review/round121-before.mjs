// Round 121's "before" (geometry PR 3, React): main's own stylesheet, never a hand emulation (the method round 95 set). The PR's base commit
// is checked out in a temporary worktree (the repository's own node_modules linked in), its tokens and package are built there, and the stylesheet the
// walkthrough draws with is read back. The worktree is removed afterwards. The tables' markup this PR adds (a col's type, data-action, data-capped, a
// group's wrapper) draws nothing under main's stylesheet, so a fixture that writes main's own widths, drawn with main's sheet, is main's look.
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";

/** The PR's base: origin/main when the branch was cut. */
export const BASE_121 = "6f7f281b";

export async function baseBuild121(repo) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-round121-base-"));
  const git = (...args) => execFileSync("git", ["-C", repo, ...args], { stdio: ["ignore", "ignore", "inherit"] });
  try {
    fs.rmSync(dir, { recursive: true, force: true });
    git("worktree", "add", "--detach", dir, BASE_121);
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
