// The palette proof's export case (T10 fix pass 2, Astra's second review, finding 7; the decision's test 7): a diagram exported with no palette, and
// under an explicit basalt root, is main's bytes. Renders one figure against a checkout's own dist and styles, calls its diagramToSvg in both themes,
// and writes each SVG. Compare two checkouts' files byte for byte:
//
//   node tools/review/palette-proof/export.mjs <repo> <outDir>
//   cmp <base>/export-dark-none.svg <cand>/export-dark-none.svg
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

const [repoArg, outArg] = process.argv.slice(2);
if (!repoArg || !outArg) {
  console.error("usage: export.mjs <repo> <outDir>");
  process.exit(2);
}
const repo = path.resolve(repoArg);
const out = path.resolve(outArg);
const dist = path.join(repo, "packages", "react", "dist");
const demo = path.join(repo, "packages", "react", ".demo");
if (!fs.existsSync(path.join(dist, "diagram-export.js")) || !fs.existsSync(demo)) throw new Error(`build ${repo} first (npm run build)`);
fs.mkdirSync(out, { recursive: true });
const site = fs.mkdtempSync(path.join(path.dirname(out), ".palette-proof-export-"));
const entry = path.join(site, "entry.jsx");
fs.writeFileSync(entry, `import * as React from "react";
import { createRoot } from "react-dom/client";
import { KanbanDiagram } from "@srasyndicate/basalt";
import { diagramToSvg } from "@srasyndicate/basalt/diagram-export";
createRoot(document.getElementById("root")).render(<KanbanDiagram title="Orders" summary="Three orders, one in each column." columns={[{ id: "a", label: "New" }, { id: "b", label: "Packed" }, { id: "c", label: "Sent" }]} cards={[{ id: "o1", column: "a", kind: "Order", name: "Rye" }, { id: "o2", column: "b", kind: "Order", name: "Spelt" }, { id: "o3", column: "c", kind: "Order", name: "Oats" }]} />);
window.__export = async () => (await diagramToSvg(document.querySelector(".basalt-diagram"))).text();
`);
await esbuild.build({
  entryPoints: [entry],
  outfile: path.join(site, "entry.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  alias: {
    "@srasyndicate/basalt/diagram-export": path.join(dist, "diagram-export.js"),
    "@srasyndicate/basalt": path.join(dist, "index.js"),
    react: path.dirname(require.resolve("react/package.json")),
    "react-dom": path.dirname(require.resolve("react-dom/package.json")),
  },
  logLevel: "warning",
});
fs.copyFileSync(path.join(demo, "styles.css"), path.join(site, "styles.css"));
fs.cpSync(path.join(demo, "fonts"), path.join(site, "fonts"), { recursive: true });
fs.writeFileSync(path.join(site, "index.html"), `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Export proof</title>
<script>(function(){var q=new URLSearchParams(location.search);var r=document.documentElement;r.setAttribute("data-theme",q.get("theme"));if(q.get("palette")==="basalt")r.setAttribute("data-palette","basalt");})();</script>
<link rel="stylesheet" href="styles.css"><style>body{margin:0;background:var(--basalt-surface-page);color:var(--basalt-text-primary);font-family:var(--basalt-font-family-sans)}#root{padding:24px}</style>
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
let files = 0;
for (const theme of ["dark", "light"]) {
  for (const palette of ["none", "basalt"]) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, colorScheme: theme });
    await page.goto(`${base}?theme=${theme}&palette=${palette}`);
    await page.locator(".basalt-diagram").waitFor();
    await page.evaluate(() => document.fonts.ready);
    fs.writeFileSync(path.join(out, `export-${theme}-${palette}.svg`), await page.evaluate(() => window.__export()));
    files += 1;
    await page.close();
  }
}
await browser.close();
server.close();
fs.rmSync(site, { recursive: true, force: true });
console.log(`palette proof (export): ${files} SVGs of ${repo} in ${out}`);
