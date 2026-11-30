// Builds a review round's walkthrough and screenshots:
//
//   npm run build                          (tokens and components first)
//   node tools/review/build.mjs [round…] [--out dir]     default: every round, .review/
//
// For each round writes:
//   basalt-round-<n>-walkthrough.html  one self-contained, offline page: every component live,
//                                      both themes, what review decided and what to try
//   basalt-round-<n>-screenshots.zip   every step in dark and light at 2x, plus open states
//
// The rounds and their words are in rounds.tsx.

import { execFileSync } from "node:child_process";
import fs from "node:fs";

import { withGlyphMasks } from "../../packages/react/glyph-mask.mjs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { inlineScript } from "../inline-script.mjs";
import { launchOptions } from "../../scripts/chromium-launch.mjs";
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..", "..");
const reactPkg = path.join(repo, "packages", "react");
const require = createRequire(path.join(reactPkg, "package.json"));
const esbuild = require("esbuild");
const { chromium } = require("playwright");

const args = process.argv.slice(2);
const outAt = args.indexOf("--out");
const out = path.resolve(outAt >= 0 ? args[outAt + 1] : path.join(repo, ".review"));
// --still: shoot with every transition and animation at zero length and every loop held, so two builds of the same code give the same pixels
// (tools/review/pixel-proof.mjs compares them). It changes only the tooling's own clock: a shot of a mid-motion state is the end of that motion.
const still = args.includes("--still");
// --only a,b: shoot those steps alone (by id), into --out, keeping each step's number, so a re-shot picture has its round's name.
const onlyAt = args.indexOf("--only");
const only = onlyAt >= 0 ? new Set(args[onlyAt + 1].split(",")) : null;
// What a still takes out of a shot: the CSS transitions and animations (zero length); the JS glides, which read the duration tokens off the root (a number that rolls, a
// line that travels to its new value: 1ms, not zero, because a glide divides by it); a text caret, which blinks; and then, just before the shot, whatever finite animation
// is still running is finished, so a transition that began after the page loaded (a focus ring, a plate) is at its end and not near it.
const holdStill = async (page) => {
  await page.addStyleTag({ content: "*, *::before, *::after { transition-duration: 0s !important; transition-delay: 0s !important; animation-duration: 0s !important; animation-delay: 0s !important; caret-color: transparent !important; caret-animation: manual !important; } :root { --basalt-duration-fast: 1ms !important; --basalt-duration-base: 1ms !important; --basalt-duration-slow: 1ms !important; --basalt-duration-slower: 1ms !important; }" });
  await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
};
const finishStill = (page) => page.evaluate(async () => {
  const frames = () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
  await frames();
  for (const a of document.getAnimations()) if (a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity) a.finish();
  await frames();
});

// A readout the page writes from a timer ("Measured on this page", "measuring…", "Hover or focus the part" turning into what moved) is not there when the shot is taken if
// the shot only waits a fixed time: on a loaded machine the timer has not run, and on another it has. So the page's own short timers (up to one second: the readouts', not a
// toast's five) are counted from before it loads, and a shot waits until none is pending and the page's markup has held still for five frames. The wait is for the state, not for a length of
// time; it gives up after ten seconds and says so, so a page that never goes quiet is seen and not hung on. `--audit-gate` prints each still the wait changed.
const QUIET_SCRIPT = `(() => {
  const pending = new Set();
  const set = window.setTimeout.bind(window);
  const clear = window.clearTimeout.bind(window);
  window.setTimeout = function (handler, delay, ...rest) {
    if (typeof handler !== "function" || !(Number(delay || 0) <= 1000)) return set(handler, delay, ...rest);
    const id = set(function (...inner) { pending.delete(id); return handler.apply(this, inner); }, delay, ...rest);
    pending.add(id);
    return id;
  };
  window.clearTimeout = function (id) { pending.delete(id); return clear(id); };
  // A glide the page runs itself (a number that rolls, a line that travels) changes the page on every frame it runs, so a page whose markup has not changed for five frames has
  // finished them; the markup is watched from the first frame, and a change anywhere in it, an attribute, a style or a character, starts the count again.
  let changes = 0;
  const watch = () => new MutationObserver(() => { changes += 1; }).observe(document, { subtree: true, childList: true, attributes: true, characterData: true });
  if (document.documentElement) watch(); else document.addEventListener("DOMContentLoaded", watch, { once: true });
  window.__BASALT_QUIET__ = () => new Promise((resolve) => {
    let calm = 0;
    let seen = changes;
    const tick = () => { calm = pending.size || changes !== seen ? 0 : calm + 1; seen = changes; if (calm >= 5) resolve(true); else requestAnimationFrame(tick); };
    tick();
  });
})();`;
const audit = args.includes("--audit-gate");
const gateWarnings = [];
/** Install the timer count on a page, before it loads. */
const watchTimers = (page) => page.addInitScript(QUIET_SCRIPT);
/** Wait for the page's own short timers to be done; with --audit-gate, say whether the page's text changed while waiting. */
const untilQuiet = async (page, label) => {
  const text = () => page.evaluate(() => document.body.innerText);
  const before = audit ? await text() : null;
  const done = await page.evaluate(() => Promise.race([window.__BASALT_QUIET__?.() ?? true, new Promise((resolve) => window.setTimeout(() => resolve(false), 10000))]));
  if (!done) { gateWarnings.push(label); console.warn(`${label}: the page still had timers pending after 10s; shot anyway`); }
  if (audit && before !== (await text())) console.log(`GATE CHANGED ${label}`);
};
const wanted = args.filter((a, i) => !a.startsWith("--") && (outAt < 0 || i !== outAt + 1) && (onlyAt < 0 || i !== onlyAt + 1));
fs.mkdirSync(out, { recursive: true });

// ---- the page, once per round

// Round 32 draws two pages composed by the HTML skill's own compose.mjs: composed here, only when that round is wanted, and handed to the bundle as a constant.
const skillPages = {
  ...(!wanted.length || wanted.includes("32") ? (await import("./round32-skill.mjs")).skillPages() : {}),
  ...(!wanted.length || wanted.includes("39") ? (await import("./round39-skill.mjs")).skillPages39() : {}),
  ...(!wanted.length || wanted.includes("47") ? (await import("./round47-skill.mjs")).skillPages47() : {}),
  ...(!wanted.length || wanted.includes("69") ? (await import("./round69-skill.mjs")).skillPages69() : {}),
  ...(!wanted.length || wanted.includes("83") ? (await import("./round83-skill.mjs")).skillPages83() : {}),
  ...(!wanted.length || wanted.includes("84") ? (await import("./round84-skill.mjs")).skillPages84() : {}),
  ...(!wanted.length || wanted.includes("85") ? (await import("./round85-skill.mjs")).skillPages85() : {}),
  ...(!wanted.length || wanted.includes("86") ? await (await import("./round86-skill.mjs")).skillPages86() : {}),
  ...(!wanted.length || wanted.includes("87") ? (await import("./round87-skill.mjs")).skillPages87() : {}),
  ...(!wanted.length || wanted.includes("88") ? (await import("./round88-skill.mjs")).skillPages88() : {}),
  ...(!wanted.length || wanted.includes("90") ? await (await import("./round90-pages.mjs")).skillPages90() : {}),
  ...(!wanted.length || wanted.includes("91") ? (await import("./round91-skill.mjs")).skillPages91() : {}),
  ...(!wanted.length || wanted.includes("89") ? (await import("./round89-skill.mjs")).skillPages89() : {}),
  ...(!wanted.length || wanted.includes("92") ? (await import("./round92-skill.mjs")).skillPages92() : {}),
  ...(!wanted.length || wanted.includes("93") ? (await import("./round93-skill.mjs")).skillPages93() : {}),
  ...(!wanted.length || wanted.includes("94") ? (await import("./round94-skill.mjs")).skillPages94() : {}),
  ...(!wanted.length || wanted.includes("95") ? (await import("./round95-skill.mjs")).skillPages95() : {}),
  ...(!wanted.length || wanted.includes("97") ? (await import("./round97-skill.mjs")).skillPages97() : {}),
};

// A round that names a base commit draws its "before" states with that commit's own stylesheet, the same fixture and framing (round 95, Astra's
// review: no hand emulation). Its loader builds the base in a temporary worktree and returns the base's generated CSS, its components and its skill pages.
const base95 = !wanted.length || wanted.includes("95") ? await (await import("./round95-before.mjs")).baseBuild95(repo) : null;
if (base95) Object.assign(skillPages, base95.skillPages);
const base97 = !wanted.length || wanted.includes("97") ? await (await import("./round97-before.mjs")).baseBuild97(repo) : null;
if (base97) Object.assign(skillPages, base97.skillPages);
const base99 = !wanted.length || wanted.includes("99") ? await (await import("./round99-before.mjs")).baseBuild99(repo) : null;
const base101 = !wanted.length || wanted.includes("101") ? await (await import("./round101-before.mjs")).baseBuild101(repo) : null;
const base121 = !wanted.length || wanted.includes("121") ? await (await import("./round121-before.mjs")).baseBuild121(repo) : null;

const bundle = await esbuild.build({
  entryPoints: [path.join(here, "walkthrough.tsx")],
  bundle: true,
  format: "iife",
  minify: true,
  jsx: "automatic",
  target: "es2020",
  write: false,
  // Round 34 shows the HTML skill's pinned table beside React's: the skill page is composed here and drawn in a frame.
  define: { "process.env.NODE_ENV": '"production"', __SKILL_PAGES__: JSON.stringify(skillPages), __ROUND34_SKILL_SEGMENT__: JSON.stringify(compose('<title>Skill segment</title><div style="margin: 16px; display: flex; flex-direction: column; gap: 12px"><div class="segment" role="group" aria-label="Range"><button type="button" aria-pressed="false">Day</button><button type="button" aria-pressed="true">Week</button><button type="button" aria-pressed="false">Month</button></div><div data-tabs><div class="tabs" role="tablist" aria-label="Views"><button class="tab" role="tab" id="t0" aria-controls="p0" aria-selected="false">Inbox</button><button class="tab" role="tab" id="t1" aria-controls="p1" aria-selected="true">Drafts</button></div><div class="tabpanel" id="p0" role="tabpanel" aria-labelledby="t0" hidden></div><div class="tabpanel" id="p1" role="tabpanel" aria-labelledby="t1"></div></div></div>', { fonts: true }).html), __ROUND34_SKILL_TABLE__: JSON.stringify(compose(`<title>Skill table</title><div style="width: 358px; margin: 16px"><div class="panel table-wrap" id="frame"><table data-fixed data-pinned="1" style="min-width: 560px"><colgroup><col style="width: 130px"><col style="width: 120px"><col style="width: 120px"><col></colgroup><thead><tr><th scope="col">Run</th><th scope="col">Status</th><th scope="col">Region</th><th scope="col">Duration</th></tr></thead><tbody><tr><th scope="row">run-0142</th><td>Ready</td><td>Frankfurt</td><td>4m 12s</td></tr><tr id="hovered-row" data-wt-force="hover"><th scope="row">run-0141</th><td>Building</td><td>Ashburn</td><td>2m 50s</td></tr><tr aria-selected="true"><th scope="row">run-0140</th><td>Error</td><td>Sydney</td><td>11m 03s</td></tr></tbody></table></div></div>`, { fonts: true }).html) },
  nodePaths: [path.join(repo, "node_modules")],
  // A block's stylesheet is read as text (round 99 draws it in a <style>), and a block's `@srasyndicate/basalt` is this build's source, so the page holds one Basalt.
  loader: { ".png": "dataurl", ".jpg": "dataurl", ".css": "text" },
  alias: { "@srasyndicate/basalt": path.join(reactPkg, "src", "index.ts") },
  logLevel: "warning",
});
const js = inlineScript(bundle.outputFiles[0].text);

// read the round list from the bundled module's source of truth, without running React
const roundIds = fs
  .readdirSync(here)
  .filter((f) => f.endsWith(".tsx"))
  .flatMap((f) => [...fs.readFileSync(path.join(here, f), "utf8").matchAll(/(?:export )?const ROUND_\w+: Round = \{\s*id: "([^"]+)"/g)].map((m) => m[1]))
  .sort();
const rounds = wanted.length ? roundIds.filter((r) => wanted.includes(r)) : roundIds;
if (!rounds.length) throw new Error(`no such round; rounds are ${roundIds.join(", ")}`);

const font = (file) => fs.readFileSync(path.join(reactPkg, "dist", "fonts", file)).toString("base64");
const sheet = (sources) => [
  `@font-face{font-family:"Geist";src:url(data:font/woff2;base64,${font("Geist-Variable.woff2")}) format("woff2");font-weight:100 900;font-display:swap}`,
  `@font-face{font-family:"Geist Mono";src:url(data:font/woff2;base64,${font("GeistMono-Variable.woff2")}) format("woff2");font-weight:100 900;font-display:swap}`,
  // The Geist Fallback faces, read from the package's own fonts.css, so the fallback the tokens name is the one the package ships.
  ...fs.readFileSync(path.join(reactPkg, "dist", "fonts.css"), "utf8").split("\n").filter((line) => line.startsWith('@font-face { font-family: "Geist Fallback"')),
  sources.tokens,
  // The page's own layout sits in a layer below `basalt`, so a rule here can never override a component:
  // an unlayered rule would beat @layer basalt, and once made correct breadcrumbs look broken. `review-options`
  // comes after `basalt` on purpose: it is where a round shows an option the owner has not decided ("Option, not
  // shipped"), scoped to a wrapper that says so.
  "@layer review, basalt, blocks, review-options;",
  // The source stylesheet, with its core-glyph masks written in, as the package's build writes them.
  sources.components,
  // The accent classes are generated with the tokens; Badge's accent tone reads them.
  sources.accents,
  // Basalt's own palette block and the palette choice's first-frame rules for basalt, as the React build appends them to components.css (cimip-gaps-3 T9).
  sources.paletteBase,
  // The blocks' own stylesheets (blocks/NAME/NAME.css), tokens only, as an app's own CSS beside Basalt's: after the basalt layer, so they win where they speak.
  sources.blocks ? `@layer blocks {\n${sources.blocks}\n}` : "",
  `@layer review {\n${fs.readFileSync(path.join(here, "walkthrough.css"), "utf8")}\n}`,
].join("\n");
const css = sheet({
  tokens: fs.readFileSync(path.join(repo, "packages/tokens/dist/css/tokens.css"), "utf8"),
  components: withGlyphMasks(fs.readFileSync(path.join(reactPkg, "src/styles/components.css"), "utf8")),
  accents: fs.readFileSync(path.join(repo, "packages/tokens/dist/css/accents.css"), "utf8"),
  paletteBase: fs.readFileSync(path.join(repo, "packages/tokens/dist/css/palette-base.css"), "utf8"),
  blocks: fs.existsSync(path.join(repo, "blocks")) ? fs.readdirSync(path.join(repo, "blocks"), { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => path.join(repo, "blocks", entry.name, `${entry.name}.css`)).filter((file) => fs.existsSync(file)).map((file) => fs.readFileSync(file, "utf8")).join("\n") : "",
});
const baseCss = { ...(base95 ? { 95: sheet(base95) } : {}), ...(base97 ? { 97: sheet(base97) } : {}), ...(base99 ? { 99: sheet(base99) } : {}), ...(base101 ? { 101: sheet(base101) } : {}), ...(base121 ? { 121: sheet(base121) } : {}) };

const pages = {};
for (const id of rounds) {
  const html = `<!doctype html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Basalt review · Round ${id}</title>
<style>${css}</style>
</head>
<body>
<div id="root"></div>
<script>window.__BASALT_ROUND__ = ${JSON.stringify(id)};${baseCss[id] ? ` window.__BASALT_BEFORE_CSS__ = ${JSON.stringify(baseCss[id]).replace(/</g, "\\u003c")};` : ""}</script>
<script>${js}</script>
</body>
</html>
`;
  const file = path.join(out, `basalt-round-${id}-walkthrough.html`);
  fs.writeFileSync(file, html);
  pages[id] = file;
  console.log(`${path.relative(repo, file)}  ${(html.length / 1024).toFixed(0)} KB`);
}

// ---- screenshots

/**
 * The press filmstrip: hold every `[data-wt-film]` button `:active` (Chromium's forced pseudo-state, so no pointer is
 * needed), then seek each button's own colour transition to the time on its attribute, and write the fill the browser
 * computed under the frame. The frames are the real transition, paused, not a drawing. Since DECISIONS 456 (29 Nov 2026)
 * a press is a colour step alone: every frame's scale is 1 and its box is the rest box.
 */
async function seekFilmstrip(page) {
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument", { depth: 0 });
  const { nodeIds } = await client.send("DOM.querySelectorAll", { nodeId: root.nodeId, selector: "[data-wt-film]" });
  if (!nodeIds.length) throw new Error("the press filmstrip has no buttons");
  const rests = await page.evaluate(() => [...document.querySelectorAll("[data-wt-film]")].map((el) => { const r = el.getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }));
  for (const nodeId of nodeIds) await client.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
  const frames = await page.evaluate((rests) => {
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    // The fill as hex with its alpha: a ghost's wash is translucent white or black, and without its alpha it would read as #ffffff.
    const hex = (css) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = css; ctx.fillRect(0, 0, 1, 1); const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data; return a === 0 ? "transparent" : `#${[r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("")}${a === 255 ? "" : ` at ${Math.round((a / 255) * 100)}%`}`; };
    // Measure every held frame first, then write the captions: a caption that changes length reflows the centred grid and would move the cells measured after it.
    const els = [...document.querySelectorAll("[data-wt-film]")];
    const measured = els.map((el, i) => {
      const time = Number(el.getAttribute("data-wt-film"));
      const running = el.getAnimations().filter((a) => a.transitionProperty === "background-color");
      for (const a of running) { a.pause(); a.currentTime = time; }
      const style = getComputedStyle(el);
      const scale = new DOMMatrix(style.transform === "none" ? undefined : style.transform).a;
      const r = el.getBoundingClientRect();
      const moved = [r.x, r.y, r.width, r.height].some((v, k) => Math.abs(v - rests[i][k]) > 1e-3);
      const fill = hex(style.backgroundColor);
      return { time, scale, moved, fill, transitions: running.length };
    });
    els.forEach((el, i) => { el.parentElement.querySelector("[data-wt-film-readout]").textContent = `${measured[i].time} ms\nfill ${measured[i].fill}`; });
    return measured;
  }, rests);
  if (frames.some((f) => f.transitions === 0 && f.time > 0)) throw new Error(`the press filmstrip has a button with no running transition: ${JSON.stringify(frames)}`);
  // A press is a colour step and nothing moves (DECISIONS 456): every frame's scale is 1 and its box is the rest box, and the colour runs.
  if (frames.some((f) => Math.abs(f.scale - 1) > 1e-6 || f.moved)) throw new Error(`the press filmstrip has a held button that moved or scaled: ${JSON.stringify(frames)}`);
  if (!frames.some((f) => f.transitions > 0)) throw new Error(`the press filmstrip runs no colour transition: ${JSON.stringify(frames)}`);
  return frames;
}

/**
 * The pressed ghost Button in the bar: hold every `[data-wt-pressed]` button `:active` (Chromium's forced pseudo-state,
 * reaching into the shadow root that holds today's stylesheet), then measure each frame: the button's own computed ink
 * over the real composite (plate, bar fill, the button's wash), and write the ratio under it. A frame whose ink is not the
 * one it claims fails the build, so the "before" and "after" cannot be mislabelled.
 */
async function measureGhostPress(page) {
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument", { depth: -1, pierce: true });
  const found = [];
  const walk = (node) => {
    const attrs = node.attributes ?? [];
    if (attrs.includes("data-wt-pressed")) found.push(node.nodeId);
    for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? []), ...(node.contentDocument ? [node.contentDocument] : [])]) walk(child);
  };
  walk(root);
  if (!found.length) throw new Error("the ghost press has no pressed buttons");
  for (const nodeId of found) await client.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
  await page.waitForTimeout(400);
  const frames = await page.evaluate(() => {
    const deepAll = (selector, scope = document) => [...scope.querySelectorAll(selector), ...[...scope.querySelectorAll("*")].flatMap((el) => (el.shadowRoot ? deepAll(selector, el.shadowRoot) : []))];
    const parent = (el) => el.parentElement ?? el.getRootNode().host ?? null;
    // Exact, unrounded sRGB (the contrast tests are exact too): parse what getComputedStyle writes, in any of the forms
    // Chromium uses for these tokens, rather than reading 8-bit pixels back from a canvas.
    const toSrgb = (css) => {
      const m = css.match(/^(oklab|oklch|rgba?|color)\(([^)]*)\)$/);
      if (!m) throw new Error(`cannot read the colour ${css}`);
      const [body, alpha = "1"] = m[2].split("/").map((x) => x.trim());
      const nums = body.replace(/^srgb\s+/, "").split(/[\s,]+/).map((x) => (x.endsWith("%") ? parseFloat(x) / 100 : parseFloat(x)));
      const a = parseFloat(alpha) / (alpha.endsWith("%") ? 100 : 1);
      const gamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
      if (m[1] === "rgb" || m[1] === "rgba") return { c: nums.slice(0, 3).map((v) => v / 255), a: nums[3] ?? a };
      if (m[1] === "color") return { c: nums.slice(0, 3), a };
      let [L, A, B] = nums;
      if (m[1] === "oklch") { const hue = (B * Math.PI) / 180; [A, B] = [nums[1] * Math.cos(hue), nums[1] * Math.sin(hue)]; }
      const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, mm = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, ss = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
      const lin = [4.0767416621 * l - 3.3077115913 * mm + 0.2309699292 * ss, -1.2684380046 * l + 2.6097574011 * mm - 0.3413193965 * ss, -0.0041960863 * l - 0.7034186147 * mm + 1.707614701 * ss];
      return { c: lin.map((v) => Math.min(1, Math.max(0, gamma(v)))), a };
    };
    const compose = (layers) => layers.reduce((under, css) => { const { c, a } = toSrgb(css); return under.map((u, i) => c[i] * a + u * (1 - a)); }, [0, 0, 0]);
    const channel = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const lum = ([r, g, b]) => 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    const ratio = (a, b) => { const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
    const resolveColor = (token) => { const probe = document.createElement("div"); probe.style.color = `var(--basalt-${token})`; document.body.append(probe); const v = getComputedStyle(probe).color; probe.remove(); return v; };
    const names = { [resolveColor("text-primary")]: "primary ink", [resolveColor("text-secondary")]: "secondary ink" };
    return deepAll("[data-wt-ghost]").map((button) => {
      const kind = button.getAttribute("data-wt-ghost");
      const layers = [];
      for (let el = button; el; el = parent(el)) layers.unshift(getComputedStyle(el).backgroundColor);
      const backdrop = compose(layers);
      const ink = getComputedStyle(button).color;
      const text = compose([...layers, ink]);
      let plate = button;
      while (plate && !plate.hasAttribute?.("data-wt-plate")) plate = parent(plate);
      const value = ratio(text, backdrop);
      const label = deepAll("[data-wt-ratio]", plate).find((n) => n.getAttribute("data-wt-ratio") === kind);
      return { kind, ink: names[ink] ?? ink, value, wash: layers.at(-1), plate: plate.querySelector(".wt-ghost-name").textContent, writeTo: !!label,
        write: (() => { const text = `${names[ink] ?? ink}: ${value.toFixed(2)}:1, ${value >= 4.5 ? "passes" : "fails"} AA`; if (label) label.textContent = text; return text; })() };
    });
  });
  const want = { rest: "secondary ink", before: "secondary ink", after: "primary ink" };
  for (const f of frames) {
    if (f.ink !== want[f.kind]) throw new Error(`the ghost press ${f.kind} frame shows ${f.ink}, not ${want[f.kind]}: ${JSON.stringify(f)}`);
    if (!f.writeTo) throw new Error(`no ratio label for the ${f.kind} frame`);
  }
  if (frames.length !== 6) throw new Error(`expected 3 frames on 2 plates, found ${frames.length}`);
  console.log(`ghost press (${await page.evaluate(() => document.documentElement.dataset.theme)}): ${frames.map((f) => `${f.plate} ${f.kind} ${f.write}`).join("; ")}`);
  return frames;
}

const browser = await chromium.launch(launchOptions());
for (const id of rounds) {
  const dir = path.join(out, `basalt-round-${id}-screenshots`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const url = (q) => `file://${pages[id]}?${new URLSearchParams(q)}`;
  const errors = [];

  // the walkthrough itself, first step, both themes
  for (const theme of ["dark", "light"]) {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 2 });
    page.on("pageerror", (e) => errors.push(e.message));
    await watchTimers(page);
    await page.goto(url({ theme }));
    if (still) await holdStill(page);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    await untilQuiet(page, `round ${id}/00-walkthrough/${theme}`);
    await page.screenshot({ path: path.join(dir, `00-walkthrough-${theme}.png`), fullPage: true });
    await page.close();
  }

  // each step: the steps and their extra states, read from the page
  const probe = await browser.newPage();
  await probe.goto(url({ theme: "dark" }));
  const meta = await probe.evaluate(() => window.__BASALT_STEPS__);
  const steps = await probe.evaluate(() => [...document.querySelectorAll(".wt-rail-item")].map((b) => b.textContent));
  await probe.close();
  if (meta.length !== steps.length) throw new Error(`round ${id}: ${meta.length} steps, page shows ${steps.length}`);

  // Every step and state at the desktop width and at a phone's 390px, in both themes.
  let n = 1;
  for (const step of meta) {
    if (only && !only.has(step.id)) { n++; continue; }
    for (const stateFull of ["default", ...step.states]) {
      // "name@1024" is a state shot at that one width. A step may also set `widths`, `scales` (1 for 1x, 2 for 2x) and `height`.
      const state = stateFull.split("@")[0];
      const at = stateFull.split("@")[1];
      const widths = at ? [[Number(at), `-${at}`]] : (step.widths ?? [960, 390]).map((w) => [w, w === 960 ? "" : `-${w}`]);
      for (const [width, tag] of widths) {
       for (const scale of step.scales ?? [2]) {
        for (const theme of ["dark", "light"]) {
          const overlay = !step.pages && !state.startsWith("nav-") && !state.startsWith("chart-") && !state.startsWith("cmd-") && !["default", "film", "ghost", "frames", "reduced-motion", "forced-colours", "forced-mixed", "hover", "focus", "sorted-asc", "one-row", "empty", "scrolled", "chips-on", "clear-focus", "reduced-transparency", "print", "more-contrast"].includes(state) && !(id === "34" && state === "touch"); // these are pages, not open overlays (round 34's "touch" is a page; round 30's keeps the overlay's wait, which its hit-box readout needs)
          // Media states are real emulations. "forced-mixed" puts the opposite palette under the authored theme. A state that
          // ends in one of them (an open menu "menu-forced-colours-lit") takes the same emulation, with or without "-lit".
          const mode = state.replace(/-lit$/, "");
          const media = mode.endsWith("forced-colours") ? { forcedColors: "active", colorScheme: theme } : mode.endsWith("forced-mixed") ? { forcedColors: "active", colorScheme: theme === "dark" ? "light" : "dark" } : mode.endsWith("reduced-motion") ? { reducedMotion: "reduce" } : mode.endsWith("more-contrast") ? { contrast: "more" } : {};
          const page = await browser.newPage({ viewport: { width, height: step.heights?.[`${state}@${width}`] ?? step.height ?? (overlay ? 640 : 400) }, deviceScaleFactor: scale, hasTouch: state.startsWith("chart-touch") || state === "touch" || (id === "69" && state.startsWith("touch")) || Boolean(step.touch && width < 720), isMobile: (id === "48" && state === "touch") || (id === "69" && state.startsWith("touch")) || Boolean(step.touch && width < 720), ...media });
          page.on("pageerror", (e) => errors.push(`${step.id}/${state}/${theme}: ${e.message}`));
          // Round 25's framed art: one address that never answers (the loading state, held) and one that is refused (the failed state).
          if (id === "25") {
            await page.route(/basalt\.invalid\/hold/, () => new Promise(() => {}));
            await page.route(/basalt\.invalid\/fail/, (route) => route.abort());
          }
          // Reduced transparency is emulated through the protocol: Playwright's own option does not apply it. Print is the print media.
          if (state.endsWith("reduced-transparency")) await (await page.context().newCDPSession(page)).send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
          // Enabling the CSS agent (the filmstrip needs it to hold :active) makes the inspector re-read the page's own file:
          // stylesheet, which Chromium logs as an unsafe file: load. It is the tooling's, not the page's, so only that is skipped.
          // A capture that holds parts with the inspector (round 34, and from round 56 a page with [data-wt-force]) sets `inspected` before it enables the CSS agent.
          let inspected = id === "34";
          const inspectorNoise = (text) => (state === "film" || state === "ghost" || inspected) && /^Unsafe attempt to load URL file:/.test(text);
          // Round 34 draws the skill's page with the script off, in a frame that may not run scripts: the browser says so, once for each script it blocked (the timer count this file installs in every frame is one of them, in the frame's `about:blank` first).
          const scriptsOff = (text) => id === "34" && /^Blocked script execution in 'about:(srcdoc|blank)'/.test(text);
          const refused = (text) => id === "25" && /basalt\.invalid|ERR_FAILED|ERR_BLOCKED/.test(text);
          page.on("console", (m) => m.type() === "error" && !inspectorNoise(m.text()) && !scriptsOff(m.text()) && !refused(m.text()) && errors.push(`${step.id}/${state}/${theme}: ${m.text()}`));
          await watchTimers(page);
          await page.goto(url({ step: step.id, theme, state, shot: "1" }));
          // The states that hold a motion part-way are timed by what they show: they are left running (and say so in the proof).
          const stilled = still && !/-glide$|-fade$|-opening|^centre-travel|^nav-|^film$|^ghost$/.test(state);
          if (stilled) await holdStill(page);
          await page.evaluate(() => document.fonts.ready);
          await page.waitForTimeout(overlay ? 700 : 300);
          // A step that measures (round 32's list) sets window.__BASALT_READY__ to a promise and the shot waits for it.
          await page.evaluate(() => window.__BASALT_READY__ ?? null);
          // "forced" is Windows forced-colours mode; a state ending in "-lit" (or "forced") hovers the second row of the first
          // popup, because the plate and the lift are what a pointer holds and a screenshot cannot.
          if (state === "forced") await page.emulateMedia({ forcedColors: "active" });
          if (state.endsWith("-lit") || state === "forced") {
            await page.locator(".basalt-menu-item, [cmdk-item], .basalt-notification").nth(1).hover();
            await page.waitForTimeout(250);
          }
          // "-glide": the pointer rests on the first row, then moves to the fourth; the plate's move is held 60ms into its 150ms.
          // "-fade": the pointer rests on the third row and leaves the popup; the fade is held 40ms into its 100ms. These are the
          // real transitions, paused, not drawings.
          if (state.endsWith("-glide") || state.endsWith("-fade")) {
            const rows = page.locator(".basalt-menu-item, [cmdk-item]");
            await rows.nth(state.endsWith("-glide") ? 0 : 2).hover();
            await page.waitForTimeout(300);
            if (state.endsWith("-glide")) await rows.nth(3).hover();
            else await page.mouse.move(2, 2);
            await page.waitForTimeout(state.endsWith("-glide") ? 20 : 15);
            const held = await page.evaluate((kind) => {
              const plate = document.querySelector(".basalt-plate");
              const property = kind === "glide" ? "transform" : "opacity";
              const running = plate.getAnimations().filter((a) => a.transitionProperty === property);
              for (const a of running) { a.pause(); a.currentTime = kind === "glide" ? 60 : 40; }
              return running.length;
            }, state.endsWith("-glide") ? "glide" : "fade");
            if (!held) throw new Error(`${step.id}/${state}: the plate has no ${state.endsWith("-glide") ? "move" : "fade"} to hold`);
          }
          // "press-menu" opens the site header's narrow menu and "press-more" the tab bar's More, by a real click;
          // "press-menu-opening" holds the sheet 50ms into its unroll, the real transitions, paused.
          if (state.startsWith("press-")) {
            // "-opening" holds the unroll 50ms in. The page's animation timeline is stopped (the DevTools protocol's Animation.setPlaybackRate, at 0) before the click,
            // so every transition the open starts stays at its first instant however long this machine takes to get to it; then the shot waits for the state itself (the
            // popup open, its starting style gone, two frames) and sets every finite animation to 50ms. Waiting a fixed 25ms and pausing what had started by then caught the
            // trigger's glyph at a different frame each time.
            const opening = state.includes("-opening");
            if (opening) { const client = await page.context().newCDPSession(page); await client.send("Animation.enable"); await client.send("Animation.setPlaybackRate", { playbackRate: 0 }); }
            await page.locator(state.startsWith("press-more") ? ".basalt-tabbar-more" : ".basalt-site-menu-trigger").click();
            if (opening) {
              await page.waitForFunction(() => document.querySelector(".basalt-sheet[data-open]:not([data-starting-style]), .basalt-menu[data-open]:not([data-starting-style])"));
              await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
              await page.evaluate(() => { for (const a of document.getAnimations()) { if (a.effect?.getComputedTiming().iterations === Infinity) continue; a.pause(); a.currentTime = 50; } });
            } else await page.waitForTimeout(700);
          }
          // Round 34: every element that marks itself `data-wt-force="hover"` or `"focus"` is held in that state with Chromium's forced
          // pseudo-classes (no pointer or key is needed), so one page can show many parts hovered and focused at once.
          // Round 56 (and any later round) marks its own held rows the same way. Round 87 adds `"active"`: a press held the same way, so one page shows
          // every pressed control at once with the real :active rules.
          // The gate looks in every frame, not the outer document only: a skill page drawn in an iframe (round 95's) marks its parts inside the frame,
          // and the walk below already enters frames.
          const forced = async () => { for (const frame of page.frames()) if ((await frame.locator("[data-wt-force]").count().catch(() => 0)) > 0) return true; return false; };
          if (id === "34" || (Number(id) >= 56 && (await forced()))) {
            await page.waitForTimeout(700);
            // The movement readouts click each control through in turn: the shot waits until every one has written its answer.
            await page.waitForFunction(() => ![...document.querySelectorAll("[data-wt-movement]")].some((el) => el.textContent === "measuring"), undefined, { timeout: 60000 });
            inspected = true;
            const client = await page.context().newCDPSession(page);
            await client.send("DOM.enable");
            await client.send("CSS.enable");
            // The walk goes into frames (the skill's table is drawn in one), so a part marks itself in either document.
            const { root } = await client.send("DOM.getDocument", { depth: -1, pierce: true });
            const marked = { hover: [], focus: [], active: [] };
            const walk = (node) => {
              const attrs = node.attributes ?? [];
              const at = attrs.indexOf("data-wt-force");
              if (at >= 0) for (const kind of attrs[at + 1].split(/\s+/)) if (marked[kind]) marked[kind].push(node.nodeId);
              for (const child of [...(node.children ?? []), ...(node.shadowRoots ?? []), ...(node.contentDocument ? [node.contentDocument] : [])]) walk(child);
            };
            walk(root);
            // A node may hold more than one ("hover active", a mouse press: the pointer is over what it presses), so its classes are gathered and forced at once.
            const held = new Map();
            for (const kind of ["hover", "focus", "active"]) for (const nodeId of marked[kind]) held.set(nodeId, [...(held.get(nodeId) ?? []), ...(kind === "focus" ? ["focus", "focus-visible"] : [kind])]);
            for (const [nodeId, forcedPseudoClasses] of held) await client.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses });
            await page.waitForTimeout(300);
          }
          // Round 87 (micro-details m1), "finger": a still finger on the row that marks itself `data-wt-finger`, a real touch through the protocol, held 250ms and
          // never lifted before the shot, so the row shows what the touch mark (data-pressing) paints under it.
          if (state === "finger" || state.startsWith("finger-")) {
            const client = await page.context().newCDPSession(page);
            await client.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
            const b = await page.locator("[data-wt-finger]").first().boundingBox();
            if (!b) throw new Error(`${step.id}/${state}: no [data-wt-finger] to touch`);
            await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
            await page.waitForTimeout(250);
            if (!(await page.locator("[data-pressing]").count())) throw new Error(`${step.id}/${state}: the touched row took no data-pressing`);
          }
          // Round 48 (the peek plate), "touch": a phone is emulated (build.mjs turns `isMobile` on, so the page has a coarse pointer and no hover), and a finger is put down on the row that
          // marks itself `data-wt-hold` and held for 800ms, longer than the 500ms the open list waits before it opens its plate. The release is left to the page: it opens nothing.
          if (id === "48" && state === "touch") {
            const hold = page.locator("[data-wt-hold]");
            if (await hold.count()) {
              const box = await hold.first().boundingBox();
              const client = await page.context().newCDPSession(page);
              await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + 60, y: box.y + 12 }] });
              await page.waitForTimeout(800);
            }
          }
          // Round 89 (micro-details m4): "plate" rests a real pointer on the cut row (marked `data-wt-peek`, else a popup's second row) past the 600ms wait;
          // "keys-esc" and "keys-outside" open the menu with Enter, then stop the page's animation clock and close it with Esc or a press outside, and hold every
          // running animation 50ms in; "scrim-" stops the clock, opens the sheet with a press and holds it 100ms in. These are the real transitions, paused.
          if (id === "89" && state.startsWith("plate")) {
            // (The skill's page drives its own keys in its frame: the shot only waits.)
            const marked = page.locator("[data-wt-peek]");
            const rows = page.locator(".basalt-menu-item");
            if (await marked.count()) await marked.first().hover();
            else if ((await rows.count()) > 1) await rows.nth(1).hover();
            else if (await page.locator(".basalt-select-trigger").count()) await page.locator(".basalt-select-trigger").first().hover();
            await page.waitForTimeout(1200);
          }
          // "entry-": the bell's first entry, by the pointer (rested past the wait), by the keys (focused with the pointer elsewhere), or both.
          // "entry-bottom-group" opens the group on the bottom edge with a press, moves the pointer off past the grace, then rests it on the group's row.
          if (id === "89" && state === "entry-bottom-group") {
            const group = page.locator(".basalt-notification[data-group]");
            await group.click();
            await page.mouse.move(4, 4);
            await page.waitForTimeout(700);
            await group.hover();
            await page.waitForTimeout(1000);
          } else if (id === "89" && state.startsWith("entry-")) {
            const entry = page.locator(".basalt-notification").first();
            if (state.includes("keys")) { await page.keyboard.press("Shift"); await entry.focus(); await page.waitForTimeout(900); }
            else { await entry.hover(); await page.waitForTimeout(1000); }
            if (state.includes("both-forced")) { await page.keyboard.press("Shift"); await entry.focus(); await page.waitForTimeout(250); }
          }
          if (id === "89" && (state.startsWith("keys-") || state.startsWith("scrim-"))) {
            const client = await page.context().newCDPSession(page);
            await client.send("Animation.enable");
            if (state.startsWith("keys-")) {
              await page.locator("[data-wt-trigger]").focus();
              await page.keyboard.press("Enter");
              await page.waitForTimeout(600);
              await client.send("Animation.setPlaybackRate", { playbackRate: 0 });
              if (state.startsWith("keys-esc")) await page.keyboard.press("Escape"); else await page.mouse.click(width - 4, 396);
            } else {
              await client.send("Animation.setPlaybackRate", { playbackRate: 0 });
              await page.locator("[data-wt-open]").click();
              await page.waitForFunction(() => document.querySelector(".basalt-sheet"));
            }
            await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
            await page.evaluate((at) => { for (const a of document.getAnimations()) { if (a.effect?.getComputedTiming().iterations === Infinity) continue; a.pause(); a.currentTime = at; } }, state.startsWith("keys-") ? 50 : 100);
          }
          // Round 55 (the column explainer): "explain-hover" rests a real pointer on the header that marks itself `data-wt-explain` past the 600ms wait,
          // "explain-focus" reaches it from the keyboard (Tab from the header marked `data-wt-before`), and "explain-touch" holds a finger on it for 750ms,
          // longer than the 500ms long press, and lifts it. Each then waits for the card's entry to end.
          if ((id === "55" || id === "61") && state.startsWith("explain-")) {
            const target = page.locator("[data-wt-explain]").first();
            if (state.startsWith("explain-hover")) {
              await target.hover();
              await page.waitForTimeout(900);
            } else if (state.startsWith("explain-focus")) {
              await page.locator("[data-wt-before] button").first().focus();
              await page.keyboard.press("Tab");
              await page.waitForTimeout(400);
            } else if (state.startsWith("explain-touch")) {
              // The table scrolled so the header starts just after the pinned name column, as a reader's own scroll would leave it.
              await target.evaluate((el) => { const frame = el.closest(".basalt-table-container"); const pin = el.parentElement.firstElementChild.getBoundingClientRect(); frame.scrollLeft += el.getBoundingClientRect().left - pin.right; });
              const b = await target.boundingBox();
              const client = await page.context().newCDPSession(page);
              await client.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: b.x + b.width / 2, y: b.y + b.height / 2 }] });
              await page.waitForTimeout(750);
              await client.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
              await page.waitForTimeout(400);
            }
            if (!(await page.locator(".basalt-explainer[data-open]").count())) throw new Error(`${id}/${state}: the explainer did not open`);
          }
          // "hover" puts a real pointer on the element that marks itself `data-wt-hover` (round 17's Region header).
          if (/^((tab|open)-)?hover(-forced-colours|-reduced-motion)?$/.test(state)) {
            await page.locator("[data-wt-hover]").first().hover();
            await page.waitForTimeout(250);
            // Round 99's hover is the cut name's plate: the shot fails if it did not open.
            // Round 105's Retry step: the tooltip on the Retry the pointer rests on.
            if (id === "105" && step.id === "retry") {
              await page.waitForSelector("[role=tooltip]", { timeout: 3000 }).catch(() => {});
              if (!(await page.locator("[role=tooltip]").count())) throw new Error(`round ${id}/${step.id}/${state}/${theme}/${width}: Retry's tooltip did not open`);
            } else if (id === "99" || id === "105") {
              await page.waitForSelector(".basalt-peek[data-kind=text][data-open]", { timeout: 3000 }).catch(() => {});
              if (!(await page.locator(".basalt-peek[data-kind=text][data-open]").count())) throw new Error(`round ${id}/${step.id}/${state}/${theme}/${width}: the cut name's plate did not open`);
            }
          }
          // Charts (round 23): "chart-hover" puts a real pointer on a day of the chart that marks itself `data-wt-chart`, "chart-gap" on a day
          // with a missing series, "chart-touch" taps a day with a finger, "chart-keys" tabs into the plot and moves focus three days back
          // (so the control ring shows), and "chart-table" opens the table.
          if (state.startsWith("chart-")) {
            const kind = state.replace(/^chart-/, "").replace(/-(reduced-motion|forced-colours)$/, "");
            // Size the viewport to the page first: a full-page capture resizes it, and a resize ends a pointer's hover.
            await page.setViewportSize({ width, height: Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 6000) });
            await page.waitForTimeout(150);
            const days = page.locator("[data-wt-chart] .basalt-chart-day");
            const count = await days.count();
            const gap = async () => { const names = await days.evaluateAll((els) => els.map((e) => e.getAttribute("aria-label"))); const i = names.findIndex((t) => /not observed/.test(t)); return i < 0 ? Math.floor(count / 2) : i; };
            if (kind === "hover" || kind === "gap" || kind === "touch") {
              const target = days.nth(kind === "gap" ? await gap() : Math.max(0, count - 9));
              await target.scrollIntoViewIfNeeded();
              const b = await target.boundingBox();
              if (kind === "touch") await page.touchscreen.tap(b.x + b.width / 2, b.y + b.height / 2);
              else await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
              await page.waitForTimeout(200);
            }
            if (kind === "keys") {
              await days.nth(count - 1).focus();
              for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowLeft");
              await page.waitForTimeout(200);
            }
            if (kind === "table") {
              await page.locator("[data-wt-chart] .basalt-chart-toggle").click();
              await page.waitForTimeout(250);
            }
          }
          // The in-page command list (round 24): "cmd-focus" focuses the field and moves one row down, "cmd-filter" and "cmd-empty" type a
          // query that finds some and none, "cmd-pick" presses the second row of the split (the list marked `data-wt-split`), and
          // "cmd-push" presses ↵ in the pushed list (marked `data-wt-push`), which replaces it with its detail.
          if (state.startsWith("cmd-")) {
            const kind = state.replace(/^cmd-/, "").replace(/-(reduced-motion|forced-colours)$/, "");
            const field = (scope) => page.locator(`${scope} .basalt-command-input`).first();
            await page.setViewportSize({ width, height: Math.min(await page.evaluate(() => document.documentElement.scrollHeight), 6000) });
            if (kind === "focus" || kind === "filter" || kind === "empty") {
              await field("body").focus();
              if (kind === "focus") await page.keyboard.press("ArrowDown");
              if (kind === "filter") await page.keyboard.type("sand");
              if (kind === "empty") await page.keyboard.type("zzz");
            }
            if (kind === "pick") await page.locator("[data-wt-split] [cmdk-item]").nth(1).click();
            if (kind === "push") { await field("[data-wt-push]").focus(); await page.keyboard.press("Enter"); }
            await page.waitForTimeout(400);
          }
          // The checklist (round 24): "t2-open" opens it, "t2-filter" types a query that finds some values, "t2-empty" one that finds none.
          if (state.startsWith("t2-")) {
            const kind = state.replace(/^t2-/, "").replace(/-(reduced-motion|forced-colours)$/, "");
            await page.locator(".basalt-filter-trigger").click();
            await page.waitForTimeout(300);
            if (kind === "filter") await page.keyboard.type("ga");
            if (kind === "empty") await page.keyboard.type("zzz");
            await page.waitForTimeout(200);
          }
          // The notification centre (round 24): "centre-travel" rests the pointer on the first entry and moves it to the second, held
          // 60ms into the plate's 150ms move; "centre-keys" tabs to an entry (the demo does); "centre-open" only opens it.
          if (state.startsWith("centre-travel")) {
            const entries = page.locator(".basalt-notification");
            await entries.nth(0).hover();
            await page.waitForTimeout(300);
            await entries.nth(2).hover();
            await page.waitForTimeout(20);
            const held = await page.evaluate(() => {
              const plate = document.querySelector(".basalt-notifications-scroll .basalt-plate");
              const running = plate.getAnimations().filter((a) => a.transitionProperty === "transform");
              for (const a of running) { a.pause(); a.currentTime = 60; }
              return running.length;
            });
            if (!held) throw new Error(`${step.id}/${state}: the plate has no move to hold`);
          }
          // Navigation: "nav-hover" hovers the sidebar's second item, "nav-rail-hover" the rail's second (and its tooltip opens),
          // "nav-current-hover" the current one; "nav-focus" tabs to the first item (the glide hides, the ring shows);
          // "nav-moving" and "nav-fading" hold the pill's move and its fade, the real transitions, paused.
          if (state.startsWith("nav-")) {
            const items = page.locator(".basalt-nav-item");
            const count = await items.count();
            const side = count / 2;
            const kind = state.replace(/^nav-/, "").replace(/-(reduced-motion|forced-colours)$/, "");
            if (kind === "hover") { await items.nth(1).hover(); await page.waitForTimeout(250); }
            if (kind === "current-hover") { await items.nth(0).hover(); await page.waitForTimeout(250); }
            if (kind === "rail-hover") { await items.nth(side + 1).hover(); await page.waitForTimeout(900); }
            if (kind === "focus") {
              for (let i = 0; i < 12 && !(await page.evaluate(() => document.activeElement?.classList.contains("basalt-nav-item"))); i++) await page.keyboard.press("Tab");
              await page.waitForTimeout(250);
            }
            if (kind === "moving" || kind === "fading") {
              await items.nth(kind === "moving" ? 0 : 2).hover();
              await page.waitForTimeout(300);
              if (kind === "moving") await items.nth(3).hover(); else await page.mouse.move(2, 2);
              await page.waitForTimeout(kind === "moving" ? 20 : 15);
              const held = await page.evaluate((what) => {
                const glide = document.querySelector(".basalt-nav > .basalt-plate");
                const property = what === "moving" ? "transform" : "opacity";
                const running = glide.getAnimations().filter((a) => a.transitionProperty === property);
                for (const a of running) { a.pause(); a.currentTime = what === "moving" ? 60 : 40; }
                return running.length;
              }, kind);
              if (!held) throw new Error(`${step.id}/${state}: the pill has no ${kind === "moving" ? "move" : "fade"} to hold`);
            }
          }
          if (state === "print") { await page.emulateMedia({ media: "print" }); await page.waitForTimeout(100); }
          if (state === "film") await seekFilmstrip(page);
          if (state === "ghost") await measureGhostPress(page);
          await untilQuiet(page, `round ${id}/${step.id}/${state}/${theme}/${width}`);
          // Round 100 (blocks H1): a page that scrolls sideways fails its shot, so a 390 shot is exactly 780 px wide at 2x and nothing is cut.
          if (Number(id) >= 100) {
            const wide = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
            if (wide > 0) throw new Error(`round ${id}/${step.id}/${state}/${theme}/${width}: the page scrolls sideways by ${wide}px`);
          }
          if (stilled) await finishStill(page);
          const name = `${String(n).padStart(2, "0")}-${step.id}${stateFull === "default" ? "" : `-${state}`}${tag}${scale === 1 ? "-1x" : ""}-${theme}.png`;
          // A step that must fit its width (round 97): nothing on the page reaches past it, and the picture is the width at its scale.
          if (step.fit) {
            const wide = await page.evaluate(() => document.documentElement.scrollWidth);
            if (wide > width) errors.push(`${step.id}/${state}/${theme}/${width}: the page is ${wide} px wide`);
          }
          // From round 99 a shot at 390 is the phone's width exactly (780px at 2x): a page that scrolls sideways fails the shot.
          if (Number(id) >= 99 && width === 390) {
            const wide = await page.evaluate(() => document.documentElement.scrollWidth);
            if (wide > width) throw new Error(`round ${id}/${step.id}/${state}/${theme}: the page scrolls sideways at 390 (${wide}px wide)`);
          }
          await page.screenshot({ path: path.join(dir, name), fullPage: !overlay });
          if (step.fit) {
            const head = fs.readFileSync(path.join(dir, name)).subarray(16, 20).readUInt32BE(0);
            if (head !== width * scale) errors.push(`${name}: ${head} px wide, not ${width * scale}`);
          }
          await page.close();
        }
       }
      }
    }
    n++;
  }
  if (errors.length) throw new Error(`round ${id}: page errors:\n${errors.join("\n")}`);

  // Round 25: the headroom check, run on the walkthrough's own stages. The paired scene passes in each theme at 390 and 1440, at 1x and 2x;
  // the night-only scene passes in dark and fails in light; the busy scene fails everywhere. A round whose stages don't do that does not build.
  if (id === "25") {
    const { checkHeadroom } = await import(path.join(reactPkg, "dist", "testing", "headroom.js"));
    const run = (step, themes) => checkHeadroom(browser, { themes, load: async (page, r) => { await page.goto(url({ step, theme: r.theme, shot: "1" })); await page.evaluate(() => document.fonts.ready); await page.evaluate(() => Promise.all([...document.images].map((i) => i.decode().catch(() => {})))); } });
    const paired = await run("stage-paired", ["dark", "light"]);
    const night = await run("stage-night", ["dark"]);
    const nightLight = await run("stage-night", ["light"]);
    const busy = await run("stage-busy", ["dark", "light"]);
    const worst = (r) => [...new Set(r.failures.map((f) => `${f.theme}: ${f.worst.color}`))].join(", ");
    console.log(`headroom check: paired ${paired.ok ? "passes" : "FAILS"} (${paired.runs} runs, ${paired.checked} pixels); night-only passes in dark: ${night.ok}, fails in light: ${!nightLight.ok} (${worst(nightLight)}); busy fails: ${!busy.ok} (${worst(busy)})`);
    if (!paired.ok) throw new Error(`round 25: the paired stage fails its own headroom check: ${JSON.stringify(paired.failures)}`);
    if (!night.ok) throw new Error(`round 25: the night-only stage should pass in dark: ${JSON.stringify(night.failures)}`);
    if (nightLight.ok) throw new Error("round 25: the night-only stage should fail in light");
    if (busy.ok || busy.failures.length !== busy.runs) throw new Error("round 25: the busy stage should fail every run");
  }

  const zip = `${dir}.zip`;
  fs.rmSync(zip, { force: true });
  execFileSync("python3", ["-I", "-c", "import sys,zipfile,os\nd=sys.argv[1]\nwith zipfile.ZipFile(sys.argv[2],'w',zipfile.ZIP_DEFLATED) as z:\n  [z.write(os.path.join(d,f),os.path.join(os.path.basename(d),f)) for f in sorted(os.listdir(d))]", dir, zip]);
  console.log(`${path.relative(repo, zip)}  ${fs.readdirSync(dir).length} screenshots`);
}
await browser.close();
