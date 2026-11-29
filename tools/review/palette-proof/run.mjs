// The palette pixel proof (cimip-gaps-3 T9, DECISIONS 403, test 1): the default must not move a pixel.
//
//   node tools/review/palette-proof/run.mjs shoot <repo> <outDir>    bundle fixture.tsx against <repo>/packages/react/dist (npm run build there first)
//                                                                   and shoot it with no palette attribute, with data-palette="basalt", and "nested" (an
//                                                                   explicit basalt scope inside Ochre), dark and light, 1440 and 390 wide, at 2x, with
//                                                                   reduced motion and with motion on; at rest, hovered, pressed and focused (every control
//                                                                   at once, by the DevTools protocol's forced pseudo-classes) on screen, under more
//                                                                   contrast and in forced colours
//   node tools/review/pixel-proof.mjs compare <dirA> <dirB>         then compare main's shots with the branch's, pixel for pixel
//
// React and React DOM come from this checkout for both bundles, so only the package under test differs.
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..", "..");
const require = createRequire(path.join(root, "packages", "react", "package.json"));
const { chromium } = require("playwright");
const esbuild = require("esbuild");

const [command, repoArg, outArg] = process.argv.slice(2);
if (command !== "shoot" || !repoArg || !outArg) {
  console.error("usage: run.mjs shoot <repo> <outDir>");
  process.exit(2);
}
const repo = path.resolve(repoArg);
const out = path.resolve(outArg);
const demo = path.join(repo, "packages", "react", ".demo");
if (!fs.existsSync(path.join(repo, "packages", "react", "dist", "index.js")) || !fs.existsSync(demo)) throw new Error(`build ${repo} first (npm run build)`);
fs.mkdirSync(out, { recursive: true });
const site = fs.mkdtempSync(path.join(path.dirname(out), ".palette-proof-site-"));

await esbuild.build({
  entryPoints: [path.join(here, "fixture.tsx")],
  outfile: path.join(site, "fixture.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  alias: {
    "@srasyndicate/basalt": path.join(repo, "packages", "react", "dist", "index.js"),
    react: path.dirname(require.resolve("react/package.json")),
    "react-dom": path.dirname(require.resolve("react-dom/package.json")),
  },
  logLevel: "warning",
});
fs.copyFileSync(path.join(demo, "styles.css"), path.join(site, "styles.css"));
// "nested": the fixture inside <PaletteScope palette="basalt"> inside Ochre, a palette with no neutral group (build answer 6: a basalt scope inside a
// palette that tints the ground is not supported in v1). "tint" uses blue haze with a 255° accent, derived by the checkout's own engine (a checkout
// without derivePalette, such as T9's base, uses Ochre, and one with no verifier draws it plain). Every pixel must be Basalt's: a palette's hooks,
// its token hooks and its rule-4 rules never reach through a basalt scope, popups included. "tint" (T10, forced colours only): the page in the tint with no
// scope, compared with the page with no palette, since forced colours must not differ under a palette.
let tint = "ochre";
{
  const kit = path.join(repo, "packages", "tokens", "dist", "js", "palettes.js");
  const ochre = (await import(path.join(root, "packages", "tokens", "test", "palettes", "ochre.mjs"))).default;
  let css = "";
  if (fs.existsSync(kit)) {
    const engine = await import(kit);
    if (engine.derivePalette) {
      const { hazeAccent } = await import(path.join(root, "packages", "tokens", "test", "palettes", "derived.mjs"));
      const derived = engine.derivePalette(hazeAccent);
      if (!derived.ok) throw new Error("the proof's tint fails its own verifier");
      css = engine.paletteCss([derived.palette, ochre]);
      tint = derived.palette.id;
    } else css = engine.paletteCss([ochre]);
  }
  fs.writeFileSync(path.join(site, "palettes.css"), css);
}
fs.cpSync(path.join(demo, "fonts"), path.join(site, "fonts"), { recursive: true });
fs.writeFileSync(
  path.join(site, "index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Palette proof</title>
<script>(function(){var q=new URLSearchParams(location.search);var r=document.documentElement;r.setAttribute("data-theme",q.get("theme"));var p=q.get("palette");if(p==="basalt")r.setAttribute("data-palette","basalt");if(p==="nested")r.setAttribute("data-palette","ochre");if(p==="tint")r.setAttribute("data-palette",${JSON.stringify(tint)});r.setAttribute("data-loops","held");})();</script>
<style>@layer reset, basalt;</style><link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="palettes.css"><style>body{margin:0;background:var(--basalt-surface-page);color:var(--basalt-text-primary);font-family:var(--basalt-font-family-sans)}#root{padding:24px}@layer reset{#t10-reset>div{background-color:var(--basalt-surface-raised);color:var(--basalt-text-secondary);padding:12px}}</style>
</head><body><div id="root"></div><script type="module" src="fixture.js"></script></body></html>`,
);

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!file.startsWith(site) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/`;

// Every control a state can reach. Forced on all at once: a hover, a press and a focus each paint where they paint.
const TARGETS = "button, a[href], input, textarea, .basalt-select-trigger, .basalt-number-group, .basalt-search-box, .basalt-file-input, .basalt-option-chip, .basalt-choice-card, .basalt-tab, .basalt-segment, .basalt-link-tab, .basalt-page-link, [data-proof-row]";
const STATES = { rest: [], hover: ["hover"], press: ["hover", "active"], focus: ["focus", "focus-visible", "focus-within"] };

const browser = await chromium.launch(launchOptions());
let shots = 0;
if (process.env.STYLES_OF) {
  // A diagnosis: every computed style of the elements a selector matches, for comparing two checkouts.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(`${base}?theme=light&palette=none`);
  await page.locator(".basalt-search-box").waitFor();
  const styles = await page.evaluate((selector) => [...document.querySelectorAll(selector)].map((el) => { const cs = getComputedStyle(el); const o = {}; for (const k of cs) o[k] = cs.getPropertyValue(k); const r = el.getBoundingClientRect(); o.rect = [r.x, r.y, r.width, r.height].join(","); return o; }), process.env.STYLES_OF);
  fs.writeFileSync(path.join(out, "styles.json"), JSON.stringify(styles, null, 1));
  await browser.close(); server.close(); process.exit(0);
}
const tinted = process.env.PROOF_TINT === "1";
for (const palette of ["none", "basalt", "nested", ...(tinted ? ["tint"] : [])]) {
  for (const theme of ["dark", "light"]) {
    for (const width of [1440, 390]) {
     for (const motion of palette === "tint" ? ["reduce"] : ["reduce", "no-preference"]) {
      for (const mode of palette === "tint" ? ["forced"] : ["screen", "contrast", "forced"]) {
        const context = await browser.newContext({
          viewport: { width, height: 900 },
          deviceScaleFactor: 2,
          reducedMotion: motion,
          colorScheme: theme,
          ...(mode === "forced" ? { forcedColors: "active" } : {}),
          ...(mode === "contrast" ? { contrast: "more" } : {}),
        });
        const page = await context.newPage();
        await page.goto(`${base}?theme=${theme}&palette=${palette}`);
        await page.locator(".basalt-search-box").waitFor();
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(400);
        // A real pointer on a popup row the fixture marks (fix pass 4): the row the menu highlights, as a reader's pointer or arrow keys make it.
        const lit = page.locator("[data-proof-highlight]");
        if (await lit.count()) { await lit.first().hover(); await page.waitForTimeout(300); }
        // Every state in every mode: hover, press and focus under more contrast and in forced colours too.
        const states = Object.keys(STATES);
        const cdp = await context.newCDPSession(page);
        await cdp.send("DOM.enable");
        await cdp.send("CSS.enable");
        for (const state of states) {
          const { root: doc } = await cdp.send("DOM.getDocument", { depth: -1 });
          const { nodeIds } = await cdp.send("DOM.querySelectorAll", { nodeId: doc.nodeId, selector: TARGETS });
          for (const nodeId of nodeIds) await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: STATES[state] });
          await page.waitForTimeout(350);
          await page.screenshot({ path: path.join(out, `${palette}-${theme}-${width}-${motion === "reduce" ? "still" : "motion"}-${mode}-${state}.png`), fullPage: true, animations: "disabled" });
          shots += 1;
        }
        await context.close();
      }
     }
    }
  }
}
await browser.close();
server.close();
if (!process.env.KEEP_SITE) fs.rmSync(site, { recursive: true, force: true });
else console.log(`site kept: ${site}`);
console.log(`palette proof: ${shots} shots of ${repo} in ${out}`);
