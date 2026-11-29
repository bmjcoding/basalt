// The palette proof's scope cases (T10 fix pass 4, Astra's fourth review). Two parts, against one checkout:
//
// 1. Popups in scopes. The same page (an open menu with its second row lit by the pointer, an open select, an open popover and a tooltip) drawn five
//    ways, each in both themes at 1440 and 2x: "plain" (no palette), "basalt-scope" (inside a basalt PaletteScope on a plain page), "nested" (inside a
//    basalt PaletteScope under a haze root), "tint-root" (haze on the root) and "tint-scope" (inside a haze PaletteScope on a plain page). A scope fills
//    the viewport, so its ground is the page's. basalt-scope and nested must equal plain, and tint-scope must equal tint-root, pixel for pixel.
// 2. The condition. On a page with no tint anywhere (no palette and an explicit basalt root), React's stylesheet and the skill's palette rules hold T10
//    scope rules that must match no element, whatever basalt scopes the page holds: every style rule whose selector names a scope, its level or the
//    palette above it is run against the page, and the count it matches is printed. Every count must be 0.
//
//   node tools/review/palette-proof/scopes.mjs <repo> <outDir>
import fs from "node:fs";
import http from "node:http";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..", "..", "..");
const require = createRequire(path.join(root, "packages", "react", "package.json"));
const { chromium } = require("playwright");
const esbuild = require("esbuild");

const [repoArg, outArg] = process.argv.slice(2);
if (!repoArg || !outArg) {
  console.error("usage: scopes.mjs <repo> <outDir>");
  process.exit(2);
}
const repo = path.resolve(repoArg);
const out = path.resolve(outArg);
const dist = path.join(repo, "packages", "react", "dist");
const demo = path.join(repo, "packages", "react", ".demo");
fs.mkdirSync(out, { recursive: true });
const site = fs.mkdtempSync(path.join(path.dirname(out), ".palette-proof-scopes-"));
const engine = await import(pathToFileURL(path.join(repo, "packages", "tokens", "dist", "js", "palettes.js")).href);
const { hazeAccent } = await import(pathToFileURL(path.join(root, "packages", "tokens", "test", "palettes", "derived.mjs")).href);
const haze = engine.derivePalette(hazeAccent).palette;
const ochre = (await import(pathToFileURL(path.join(root, "packages", "tokens", "test", "palettes", "ochre.mjs")).href)).default;
fs.writeFileSync(path.join(site, "palettes.css"), engine.paletteCss([haze, ochre]));
fs.writeFileSync(path.join(site, "entry.jsx"), `import * as React from "react";
import { createRoot } from "react-dom/client";
import { Button, Card, Menu, MenuContent, MenuItem, MenuTrigger, PaletteScope, Popover, PopoverContent, PopoverTrigger, Select, Tooltip } from "@srasyndicate/basalt";
const mode = new URLSearchParams(location.search).get("mode");
const row = { display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-start" };
const regions = [{ value: "n", label: "North" }, { value: "s", label: "South" }];
const popups = (
  <div style={{ padding: 24, display: "grid", gap: 24 }}>
    <div style={{ ...row, columnGap: 160, minHeight: 220 }}>
      <Menu defaultOpen modal={false}><MenuTrigger render={<Button variant="secondary">Actions</Button>} /><MenuContent><MenuItem>Duplicate</MenuItem><MenuItem data-proof-highlight="">Rename</MenuItem></MenuContent></Menu>
      <div style={{ width: 200 }}><Select aria-label="Region" open options={regions} defaultValue="n" /></div>
      <Popover open><PopoverTrigger render={<Button variant="secondary">Popover</Button>} /><PopoverContent><p style={{ margin: 0 }}>Words in a popover.</p></PopoverContent></Popover>
    </div>
    <div style={{ paddingTop: 40 }}><Tooltip content="A tooltip" defaultOpen><Button variant="secondary">Tip</Button></Tooltip></div>
  </div>
);
// Basalt scopes of every shape, for the condition: direct and through a div, one to three deep, themed either way, in cards and wells.
const S = ({ theme, children }) => <PaletteScope palette="basalt" theme={theme}>{children}</PaletteScope>;
const b = <Button variant="secondary">Save</Button>;
const shapes = (
  <div style={{ padding: 24, display: "grid", gap: 12 }}>
    {[<S>{b}</S>, <S><S>{b}</S></S>, <S theme="dark"><S>{b}</S></S>, <S><S theme="light">{b}</S></S>, <S><div><S>{b}</S></div></S>, <S><S><S>{b}</S></S></S>].flatMap((shape, i) => [
      <div key={"p" + i}>{shape}</div>, <Card key={"c" + i}>{shape}</Card>, <Card key={"cc" + i}><Card>{shape}</Card></Card>, <div key={"w" + i} style={{ background: "var(--basalt-surface-sunken)" }}>{shape}</div>,
    ])}
    <Menu defaultOpen modal={false}><MenuTrigger render={<Button variant="secondary">Through a scope</Button>} /><MenuContent render={<PaletteScope palette="basalt" />}><MenuItem>One</MenuItem></MenuContent></Menu>
  </div>
);
const full = { minHeight: "100vh" };
const page = mode === "shapes" ? shapes
  : mode === "basalt-scope" || mode === "nested" ? <PaletteScope palette="basalt" style={full}>{popups}</PaletteScope>
  : mode === "tint-scope" ? <PaletteScope palette="${haze.id}" style={full}>{popups}</PaletteScope>
  : popups;
createRoot(document.getElementById("root")).render(page);
`);
await esbuild.build({
  entryPoints: [path.join(site, "entry.jsx")], outfile: path.join(site, "entry.js"), bundle: true, format: "esm", platform: "browser", target: "es2022", jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  alias: { "@srasyndicate/basalt": path.join(dist, "index.js"), react: path.dirname(require.resolve("react/package.json")), "react-dom": path.dirname(require.resolve("react-dom/package.json")) },
  logLevel: "warning",
});
fs.copyFileSync(path.join(demo, "styles.css"), path.join(site, "styles.css"));
fs.cpSync(path.join(demo, "fonts"), path.join(site, "fonts"), { recursive: true });
fs.writeFileSync(path.join(site, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Scope proof</title>
<script>(function(){var q=new URLSearchParams(location.search);var r=document.documentElement;r.setAttribute("data-theme",q.get("theme"));var m=q.get("mode");if(m==="nested")r.setAttribute("data-palette","ochre");if(m==="tint-root")r.setAttribute("data-palette",${JSON.stringify(haze.id)});if(q.get("root")==="basalt")r.setAttribute("data-palette","basalt");r.setAttribute("data-loops","held");})();</script>
<link rel="stylesheet" href="styles.css"><link rel="stylesheet" href="palettes.css"><style>body{margin:0;background:var(--basalt-surface-page);color:var(--basalt-text-primary);font-family:var(--basalt-font-family-sans)}</style>
</head><body><div id="root"></div><script type="module" src="entry.js"></script></body></html>`);
const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".woff2": "font/woff2" };
const server = http.createServer((req, res) => {
  const file = path.join(site, decodeURIComponent(new URL(req.url, "http://x").pathname).replace(/\/$/, "/index.html"));
  if (!file.startsWith(site) || !fs.existsSync(file)) return res.writeHead(404).end();
  res.writeHead(200, { "content-type": TYPES[path.extname(file)] ?? "application/octet-stream" }).end(fs.readFileSync(file));
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await chromium.launch(launchOptions());

// The condition's check, run in a page: every selector (each of a rule's list, inside @media, @supports and @layer too) that names data-palette or a
// scope, but main's own, and how many elements it matches.
const { MAIN_PALETTE_SELECTORS } = await import(pathToFileURL(path.join(root, "scripts", "palette-selectors.mjs")).href);
const matching = (page) => page.evaluate((main) => {
  const found = [];
  const normal = (t) => t.replace(/\[\s*([\w-]+)\s*=\s*(["']?)([^\]"']*)\2\s*\]/g, "[$1=$3]").replace(/\s+/g, " ").trim();
  const walk = (rules) => {
    for (const rule of rules) {
      if (rule.cssRules && !(rule instanceof CSSStyleRule)) walk(rule.cssRules);
      if (!(rule instanceof CSSStyleRule)) continue;
      for (const selector of rule.selectorText.split(/,(?![^(]*\))/).map((x) => x.trim())) {
        if (!/data-palette(?![\w-])|palette-scope/.test(selector) || main.includes(normal(selector))) continue;
        let count = 0;
        try { count = document.querySelectorAll(selector).length; } catch { count = -1; }
        found.push({ selector, count });
      }
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules);
  return found;
}, MAIN_PALETTE_SELECTORS);

let failures = 0;
const report = [];
for (const theme of ["dark", "light"]) {
  for (const mode of ["plain", "basalt-scope", "nested", "tint-root", "tint-scope"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: "reduce" });
    await page.goto(`${base}?theme=${theme}&mode=${mode}`);
    await page.locator(".basalt-menu-popup, [role=menu]").first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    await page.locator("[data-proof-highlight]").first().hover();
    await page.waitForTimeout(400);
    await page.screenshot({ path: path.join(out, `popups-${theme}-${mode}.png`), animations: "disabled" });
    await page.close();
  }
  // The condition: React, on a page with no palette and on an explicit basalt root.
  for (const rootPalette of ["none", "basalt"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    await page.goto(`${base}?theme=${theme}&mode=shapes&root=${rootPalette}`);
    await page.locator(".basalt-palette-scope").first().waitFor();
    await page.waitForTimeout(300);
    const scopes = await page.locator(".basalt-palette-scope").count();
    const rules = await matching(page);
    const hits = rules.filter((r) => r.count !== 0);
    failures += hits.length;
    report.push(`React, ${theme}, root ${rootPalette}: ${scopes} scopes, ${rules.length} palette selectors (main's own aside), ${hits.length} matching${hits.length ? `: ${hits.map((h) => `${h.selector} (${h.count})`).join("; ")}` : ""}`);
    await page.close();
  }
}
// The condition in the skill: a palette-enabled page with Basalt active and every shape of scope, its own scope rules run against it.
const { compose, loadPalettes } = await import(pathToFileURL(path.join(repo, ".agent", "skills", "basalt-html", "compose.mjs")).href);
// Basalt and Ochre (no neutral group): beside a palette that tints the ground compose refuses a basalt scope (build answer 6).
const palettes = await loadPalettes(["basalt", path.join(root, "packages", "tokens", "test", "palettes", "ochre.mjs")]);
const scope = (inner, extra = "") => `<div class="palette-scope" data-palette="basalt"${extra}>${inner}</div>`;
const btn = '<button class="btn" data-variant="secondary">Save</button>';
const skillShapes = [scope(btn), scope(scope(btn)), scope(scope(btn), ' data-theme="dark"'), scope(`<div>${scope(btn)}</div>`), scope(scope(scope(btn)))]
  .flatMap((shape) => [shape, `<div class="card">${shape}</div>`, `<div data-level="1"><div class="card">${shape}</div></div>`, `<div class="code">${shape}</div>`])
  .concat(['<div class="card palette-scope" data-palette="basalt">A card that is a scope</div>', '<div class="panel palette-scope" data-palette="basalt">A panel</div>', '<div class="code palette-scope" data-palette="basalt">A well</div>'])
  .join("\n");
for (const theme of ["dark", "light"]) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
  await page.setContent(compose(skillShapes, { fonts: false, palettes }).html.replace(/<html lang="en"/, `<html lang="en" data-theme="${theme}"`));
  const active = await page.evaluate(() => document.documentElement.getAttribute("data-palette"));
  const rules = await matching(page);
  const hits = rules.filter((r) => r.count !== 0);
  failures += hits.length + (active === "basalt" ? 0 : 1);
  report.push(`skill, ${theme}, root ${active}: ${await page.locator(".palette-scope").count()} scopes, ${rules.length} palette selectors (main's own aside), ${hits.length} matching${hits.length ? `: ${hits.map((h) => `${h.selector} (${h.count})`).join("; ")}` : ""}`);
  await page.close();
}
await browser.close();
server.close();
fs.rmSync(site, { recursive: true, force: true });

// The popup comparisons: the same encoder writes the same bytes for the same pixels, so equal files are equal pixels (a pair that differs is then
// counted with pixel-proof.mjs compare).
const differ = (a, b) => (fs.readFileSync(path.join(out, a)).equals(fs.readFileSync(path.join(out, b))) ? 0 : 1);
for (const theme of ["dark", "light"]) {
  for (const [a, b] of [["basalt-scope", "plain"], ["nested", "plain"], ["tint-scope", "tint-root"]]) {
    const n = differ(`popups-${theme}-${a}.png`, `popups-${theme}-${b}.png`);
    if (n) failures++;
    report.push(`popups, ${theme}: ${a} vs ${b}: ${n === 0 ? "identical (byte for byte)" : "differ (count them with pixel-proof.mjs compare)"}`);
  }
}
console.log(report.join("\n"));
console.log(failures ? `palette proof (scopes): ${failures} failing` : "palette proof (scopes): every check holds");
process.exitCode = failures ? 1 : 0;
