// The palette proof's HTML skill case (T10 fix pass 1 and 2, Astra's findings 2): an existing caller's markup on a palette-enabled page, a basalt-only
// `.palette-scope` inside a well painted surface-sunken in secondary ink and themed basalt scopes in cards (dark and light, at two levels), and (fix pass 3) cards, a panel and a well that are themselves basalt scopes basalt scopes nested one to three deep in cards, and (fix pass 4) a section the page paints with its own @layer reset rule holding basalt scopes, composed by a checkout's own compose.mjs with `--palettes basalt,<Ochre>` and
// shot in both themes at 1440 and 390, at 2x, at rest and hovered. Compare two checkouts' shots with `pixel-proof.mjs compare`.
//
//   node tools/review/palette-proof/skill.mjs <repo> <outDir>
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..", "..");
const require = createRequire(path.join(root, "packages", "react", "package.json"));
const { chromium } = require("playwright");

const [repoArg, outArg] = process.argv.slice(2);
if (!repoArg || !outArg) {
  console.error("usage: skill.mjs <repo> <outDir>");
  process.exit(2);
}
const repo = path.resolve(repoArg);
const out = path.resolve(outArg);
fs.mkdirSync(out, { recursive: true });
const { compose, loadPalettes } = await import(pathToFileURL(path.join(repo, ".agent", "skills", "basalt-html", "compose.mjs")).href);
const palettes = await loadPalettes(["basalt", path.join(root, "packages", "tokens", "test", "palettes", "ochre.mjs")]);
const body = `<h1>A well</h1>
<div style="background: var(--basalt-surface-sunken); color: var(--basalt-text-secondary); padding: 16px; border-radius: 8px" id="well">
  <div class="palette-scope" data-palette="basalt"><p>Words in a basalt scope inside a well</p><button class="btn" data-variant="secondary" id="b">Inside the well</button></div>
</div>
${["dark", "light"].map((theme) => `<div class="card"><div class="palette-scope" data-palette="basalt" data-theme="${theme}"><p>A ${theme} basalt scope in a card</p><button class="btn" data-variant="secondary">Save</button> <button class="btn" data-variant="ghost" aria-pressed="true">Held</button></div></div>
<div data-level="1"><div class="card"><div class="palette-scope" data-palette="basalt" data-theme="${theme}"><button class="btn" data-variant="secondary">Save</button></div></div></div>
<div class="card palette-scope" data-palette="basalt" data-theme="${theme}"><p>A ${theme} card that is a basalt scope</p><button class="btn" data-variant="secondary">Save</button></div>`).join("\n")}
<div class="card palette-scope" data-palette="basalt"><p>A card that is a basalt scope</p><button class="btn" data-variant="secondary">Save</button></div>
<div data-level="1"><div class="card palette-scope" data-palette="basalt"><button class="btn" data-variant="secondary">Save</button></div></div>
<div class="panel palette-scope" data-palette="basalt"><p>A panel that is a basalt scope</p></div>
<div class="code palette-scope" data-palette="basalt">a well that is a basalt scope</div>
<div class="card"><div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="basalt"><button class="btn" data-variant="secondary">Nested</button> <input class="input" aria-label="Name" value="Rye"></div></div></div>
<div class="card"><div class="palette-scope" data-palette="basalt"><div><div class="palette-scope" data-palette="basalt"><button class="btn" data-variant="secondary">Through a div</button></div></div></div></div>
<div class="card"><div class="card"><div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="basalt"><div class="palette-scope" data-palette="basalt"><button class="btn" data-variant="secondary">Three deep</button></div></div></div></div></div>
<style>@layer reset { #r > div { background-color: var(--basalt-surface-raised); color: var(--basalt-text-secondary); padding: 12px; } }</style>
<section id="r"><div>A plain div under the page's own @layer reset rule</div><div class="palette-scope" data-palette="basalt">A basalt scope under the same rule</div><div class="palette-scope" data-palette="basalt" data-theme="dark">A themed basalt scope under the same rule</div></section>`;
const html = compose(body, { fonts: true, palettes }).html;
const browser = await chromium.launch(launchOptions());
let shots = 0;
for (const theme of ["dark", "light"]) {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({ viewport: { width, height: 600 }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: "reduce" });
    const page = await context.newPage();
    await page.setContent(html.replace(/<html lang="en"/, `<html lang="en" data-theme="${theme}"`));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `skill-${theme}-${width}-rest.png`), fullPage: true, animations: "disabled" });
    await page.hover("#b");
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(out, `skill-${theme}-${width}-hover.png`), fullPage: true, animations: "disabled" });
    shots += 2;
    await context.close();
  }
}
await browser.close();
console.log(`palette proof (skill): ${shots} shots of ${repo} in ${out}`);
