// Diagram motion and service marks (DECISIONS 292; review round 65), in Chromium against the built package with the real stylesheet. Section 7 of the
// decision is the list this file follows: still untouched, nothing ever missing, settling, measured again, the hold and the reader (all "first"), then
// one mover, geometry, timing as numbers, tracing and the modes. Time is driven by seeking the figure's own animations (every part of the entrance and
// of a loop is an animation on an element of the figure, the rests and the entrance's end included), never by waiting, and no test asserts a
// wall-clock duration (one waits a lower bound, which a slow machine cannot break). Written when test runs were paused (DECISIONS 271); fixed and run when
// the owner lifted the skip for diagrams (DECISIONS 298), with the checks Neon's review found missing added at the end.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

const P = "basalt-diagram";
const MOTION = JSON.parse(fs.readFileSync(path.join(pkg, "test", "fixtures", "diagram-motion.json"), "utf8"));
const MANIFEST = JSON.parse(fs.readFileSync(path.join(pkg, "marks", "manifest.json"), "utf8"));
const font = (file) => fs.readFileSync(path.join(pkg, "dist", "fonts", file)).toString("base64");
const FONTS = `@font-face{font-family:"Geist";src:url(data:font/woff2;base64,${font("Geist-Variable.woff2")}) format("woff2");font-weight:100 900}@font-face{font-family:"Geist Mono";src:url(data:font/woff2;base64,${font("GeistMono-Variable.woff2")}) format("woff2");font-weight:100 900}`;
const PAGE = `body{background:var(--basalt-surface-page);margin:0;padding:16px;box-sizing:border-box} #root{max-width:1104px;margin:0 auto}`;
const exportName = (id) => id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

// The host: `window.__set(list)` draws a list of { key, spec, gap } (a spec's `type` picks the component, the rest are its props); every figure has the id
// `fig-<key>`, and `gap` puts that much page above it (a figure below the fold). Marks are bundled ids, turned into their modules here, as an app imports them.
const HOST = `
import still from "./test/fixtures/cimip-diagrams.json";
import motion from "./test/fixtures/diagram-motion.json";
${MANIFEST.marks.map((m) => `import { ${exportName(m.id)} } from "./dist/marks/${m.id}.js";`).join("\n")}
const MARKS = { ${MANIFEST.marks.map((m) => `"${m.id}": ${exportName(m.id)}`).join(", ")} };
const C = { architecture: B.ArchitectureDiagram, flowchart: B.FlowchartDiagram, "data-flow": B.DataFlowDiagram, sequence: B.SequenceDiagram, schema: B.SchemaDiagram };
const animated = (key, extra = {}) => {
  const { flow = [], marks = {}, ...keys } = motion.cimip[key];
  const spec = { ...structuredClone(still[key]), ...keys, ...extra };
  if (spec.edges) spec.edges = spec.edges.map((e) => (flow.some(([f, t]) => f === e.from && t === e.to) ? { ...e, flow: true } : e));
  if (spec.nodes) spec.nodes = spec.nodes.map((n) => (marks[n.id] ? { ...n, mark: marks[n.id] } : n));
  return spec;
};
window.SPECS = { still, motion, animated, kit: () => structuredClone(motion.kit) };
const withMarks = (spec) => (spec.nodes ? { ...spec, nodes: spec.nodes.map((n) => (typeof n.mark === "string" ? { ...n, mark: MARKS[n.mark] } : n)) } : spec);
class Catch extends React.Component { constructor(p) { super(p); this.state = { error: null }; } static getDerivedStateFromError(error) { return { error }; } render() { return this.state.error ? <p id={"error-" + this.props.k}>{String(this.state.error.message)}</p> : this.props.children; } }
function Host() {
  const [list, setList] = React.useState([]);
  window.__set = (next) => flushSync(() => setList(next));
  return <div style={{ display: "grid" }}>{list.map(({ key, spec, gap = 0 }) => { const { type, ...props } = withMarks(spec); const X = C[type]; return <div key={key} style={{ marginTop: gap }}><Catch k={key}><X id={"fig-" + key} {...props} /></Catch></div>; })}</div>;
}
createRoot(document.getElementById("root")).render(<Host />);`;

const frames = (page, n = 3) => page.evaluate((n) => new Promise((resolve) => { let k = 0; const step = () => (++k >= n ? resolve() : requestAnimationFrame(step)); requestAnimationFrame(step); }), n);

async function motionPage({ theme = "dark", viewport = { width: 1440, height: 1000 }, fonts = true, ...rest } = {}) {
  const { page, errors } = await fixturePage(browser, HOST, { theme, viewport, standards: true, ...rest });
  const warnings = [];
  page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") warnings.push(m.text()); });
  await page.addStyleTag({ content: `${fonts ? FONTS : ""}${PAGE}` });
  if (fonts) await page.evaluate(() => document.fonts.ready);
  return { page, errors, warnings };
}
/**
 * The same host built as an app's development build (NODE_ENV "development"): the fixtures are production builds, where the development errors and
 * warnings (DECISIONS 292, 4.1) are dropped. The page and its stylesheet are the fixture page's; this bundle is built once and then reused.
 */
let devBundle;
async function devPage({ theme = "dark", viewport = { width: 1440, height: 1000 } } = {}) {
  const { page, errors } = await fixturePage(browser, "", { theme, viewport, standards: true });
  const warnings = [];
  page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") warnings.push(m.text()); });
  await page.addStyleTag({ content: `${FONTS}${PAGE}` });
  devBundle ??= (async () => {
    const esbuild = await import("esbuild");
    const built = await esbuild.build({
      stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import { flushSync } from "react-dom"; import * as B from "./dist/index.js"; ${HOST}`, resolveDir: pkg, loader: "tsx" },
      bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' },
    });
    return built.outputFiles[0].text;
  })();
  await page.addScriptTag({ content: await devBundle });
  await page.evaluate(() => document.fonts.ready);
  return { page, errors, warnings };
}
/** Draws figures: each item is [key, spec expression evaluated in the page, gap]. */
async function draw(page, items) {
  await page.evaluate((items) => window.__set(items.map(([key, expr, gap]) => ({ key, gap, spec: new Function("S", `return ${expr}`)(window.SPECS) }))), items);
  await frames(page, 4);
}
const state = (page, key) => page.evaluate((key) => document.getElementById(`fig-${key}`)?.getAttribute("data-entrance") ?? null, key);
/** Waits (in frames, not time) until a figure's entrance is in a state: the motion module is imported on demand. */
const until = (page, test, arg) => page.waitForFunction(test, arg, { timeout: 5000, polling: "raf" });
const untilState = (page, key, value) => until(page, ([key, value]) => document.getElementById(`fig-${key}`)?.getAttribute("data-entrance") === value, [key, value]);
/** Every animation of a figure's entrance and loops is on an element of the figure: seek them all to `ms` after the entrance's start, paused. */
const seek = (page, key, ms) => page.evaluate(([key, ms]) => {
  const fig = document.getElementById(`fig-${key}`);
  for (const a of fig.getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().iterations !== Infinity) { a.pause(); a.currentTime = ms; }
}, [key, ms]);
const running = (page, key) => page.evaluate((key) => document.getElementById(`fig-${key}`).getAnimations({ subtree: true }).filter((a) => a.playState === "running" || a.playState === "paused").length, key);

describe("still is untouched (first)", () => {
  test("with motion absent, no figure is pending, no motion part or control is drawn, and no line is masked", async () => {
    const { page, errors } = await motionPage();
    await draw(page, ["architecture", "flowchart", "dataFlow", "sequence", "schema"].map((k) => [k, `S.still.${k}`]));
    const seen = await page.evaluate(() => [...document.querySelectorAll("figure")].map((f) => ({
      entrance: f.getAttribute("data-entrance"), motion: f.getAttribute("data-motion"),
      parts: f.querySelectorAll(".basalt-diagram-flow, .basalt-diagram-bead, .basalt-diagram-packet, .basalt-diagram-motion-defs, .basalt-diagram-play, .basalt-diagram-pause, [mask^='url(#dg']").length,
      // "View as list" alone of the motion's concern: "Expand" (DECISIONS 310, 9.1) is every figure's and is not counted.
      foot: f.querySelectorAll(".basalt-diagram-foot > :not(.basalt-diagram-expand)").length,
    })));
    for (const s of seen) assert.deepEqual(s, { entrance: null, motion: null, parts: 0, foot: 1 });
    assert.deepEqual(errors, []);
  });

  test("animated under reduced motion draws the same pixels as still, in both themes", async () => {
    for (const theme of ["dark", "light"]) {
      for (const key of ["architecture", "dataFlow", "sequence"]) {
        const shots = [];
        // The same data, marks included, drawn still and drawn animated under reduced motion.
        for (const expr of [`{ ...S.animated("${key}"), motion: "still" }`, `S.animated("${key}")`]) {
          const { page } = await motionPage({ theme, reducedMotion: "reduce" });
          await draw(page, [[key, expr]]);
          // Drawn, and at rest: the drawing is there and every finite animation on the page has finished (no count of frames).
          await page.locator(`#fig-${key} .basalt-diagram-drawing`).waitFor();
          await settle(page);
          // The painted bytes, compared as they are: the same paint encodes to the same PNG (decoding every pixel to compare it cost most of the test's time).
          shots.push(await page.screenshot({ clip: await page.locator(`#fig-${key} .basalt-diagram-drawing`).boundingBox(), type: "png" }));
          await page.close();
        }
        assert.ok(shots[1].equals(shots[0]), `${theme} ${key}: reduced motion is the still drawing`);
      }
    }
  });

  test("a still diagram's export loads no motion code and no mark (the size gate is bundle.test.mjs's)", async () => {
    const { measureExport } = await import("./export-sizes.mjs");
    const esbuild = (await import("esbuild")).default ?? (await import("esbuild"));
    for (const name of ["ArchitectureDiagram", "DataFlowDiagram", "FlowchartDiagram", "SequenceDiagram", "SchemaDiagram"]) {
      const result = await esbuild.build({
        stdin: { contents: `import { ${name} } from "./dist/index.js"; console.log(${name});`, resolveDir: pkg, loader: "js" },
        bundle: true, minify: true, format: "esm", write: false, external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
        plugins: [{ name: "on-demand", setup(build) { build.onResolve({ filter: /.*/ }, (args) => (args.kind === "dynamic-import" ? { path: args.path, external: true } : undefined)); } }],
      });
      const code = result.outputFiles[0].text;
      assert.ok(!code.includes("Play the run") && !code.includes("speed-diagram-trace"), `${name} carries the motion code`);
      assert.ok(!code.includes("data:image/svg+xml"), `${name} carries a mark`);
      assert.ok(code.includes("diagram-motion"), `${name} imports the motion module on demand`);
      assert.ok((await measureExport(name)).bytes > 0);
    }
  });
});

describe("nothing is ever missing (first)", () => {
  test("print from the top of a page of unseen animated figures: every line, head and label present, every label at rest, no mover", async () => {
    const { page } = await motionPage();
    await draw(page, ["architecture", "flowchart", "dataFlow", "sequence", "schema"].map((k, i) => [k, `S.animated("${k}")`, i ? 1400 : 2000]));
    for (const k of ["architecture", "sequence"]) assert.equal(await state(page, k), "pending");
    await page.emulateMedia({ media: "print" });
    await frames(page, 4);
    const seen = await page.evaluate(() => [...document.querySelectorAll("figure")].map((f) => {
      const edges = f.querySelector(".basalt-diagram-edges");
      const primary = getComputedStyle(f).getPropertyValue("--basalt-text-primary").trim();
      const probe = document.createElement("span"); probe.style.color = primary; f.append(probe); const rest = getComputedStyle(probe).color; probe.remove();
      return {
        state: f.getAttribute("data-entrance"),
        edges: edges ? getComputedStyle(edges).visibility : "none",
        masked: [...f.querySelectorAll(".basalt-diagram-edge")].filter((g) => getComputedStyle(g).maskImage !== "none" && getComputedStyle(g).mask !== "none").length,
        labels: [...f.querySelectorAll(".basalt-diagram-mlabel")].filter((l) => getComputedStyle(l).color !== rest).length,
        movers: [...f.querySelectorAll(".basalt-diagram-flow, .basalt-diagram-bead, .basalt-diagram-packet")].filter((x) => getComputedStyle(x).display !== "none").length,
      };
    }));
    for (const s of seen) {
      assert.notEqual(s.state, "pending");
      if (s.edges !== "none") assert.equal(s.edges, "visible");
      assert.equal(s.masked, 0);
      assert.equal(s.labels, 0);
      assert.equal(s.movers, 0);
    }
  });

  test("the same in the print media with script stopped after the first paint: the stylesheet alone shows the lines", async () => {
    const { page } = await motionPage();
    await draw(page, [["sequence", `S.animated("sequence")`, 2000]]);
    assert.equal(await state(page, "sequence"), "pending");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#fig-sequence .basalt-diagram-edges")).visibility), "hidden", "pending hides the lines on screen");
    // Script stopped after the first paint: the page as painted, opened again with script off, so nothing can settle it. Only the print stylesheet stands
    // between the pending attribute and paper.
    const html = await page.evaluate(() => `<!doctype html>${document.documentElement.outerHTML}`);
    const context = await browser.newContext({ javaScriptEnabled: false, viewport: { width: 1440, height: 1000 } });
    const still = await context.newPage();
    await still.setContent(html);
    assert.equal(await still.evaluate(() => document.getElementById("fig-sequence").getAttribute("data-entrance")), "pending");
    await still.emulateMedia({ media: "print" });
    const seen = await still.evaluate(() => { const f = document.getElementById("fig-sequence"); return { edges: getComputedStyle(f.querySelector(".basalt-diagram-edges")).visibility, lines: [...f.querySelectorAll(".basalt-diagram-svg .basalt-diagram-line")].filter((l) => getComputedStyle(l).visibility !== "visible").length, labels: [...f.querySelectorAll(".basalt-diagram-mlabel")].filter((l) => getComputedStyle(l).visibility !== "visible").length }; });
    assert.deepEqual(seen, { edges: "visible", lines: 0, labels: 0 });
    await context.close();
  });

  test("in the print media every mark and every focal node, with a mark or without, compute print-color-adjust: exact (DECISIONS 298)", async () => {
    const { page } = await motionPage();
    await draw(page, [["kit", `{ ...S.kit(), nodes: S.kit().nodes.map((n) => (n.id === "github" ? { ...n, focal: true } : n)), legend: { ...S.kit().legend, focal: "The start" } }`], ["arch", `{ ...S.still.architecture }`]]);
    await page.emulateMedia({ media: "print" });
    const seen = await page.evaluate(() => ({
      marks: [...document.querySelectorAll(".basalt-diagram-mark")].map((m) => getComputedStyle(m).printColorAdjust),
      focalMarked: getComputedStyle(document.querySelector("#fig-kit .basalt-diagram-node[data-focal]")).printColorAdjust,
      focalBare: getComputedStyle(document.querySelector("#fig-arch .basalt-diagram-node[data-focal]")).printColorAdjust,
      lines: getComputedStyle(document.querySelector("#fig-kit .basalt-diagram-svg")).printColorAdjust,
    }));
    assert.ok(seen.marks.length >= 6 && seen.marks.every((v) => v === "exact"), JSON.stringify(seen.marks));
    assert.equal(seen.focalMarked, "exact");
    assert.equal(seen.focalBare, "exact");
    assert.equal(seen.lines, "exact");
  });

  test("a stacked sequence and a stacked schema at 390: no pending state, no motion control, every word present", async () => {
    const { page } = await motionPage({ viewport: { width: 390, height: 900 } });
    await draw(page, [["sequence", `S.animated("sequence")`], ["schema", `S.animated("schema")`]]);
    await frames(page, 10);
    for (const k of ["sequence", "schema"]) {
      const seen = await page.evaluate((k) => { const f = document.getElementById(`fig-${k}`); return { layout: f.dataset.layout, state: f.getAttribute("data-entrance"), controls: f.querySelectorAll(".basalt-diagram-play, .basalt-diagram-pause").length, hidden: [...f.querySelectorAll(".basalt-diagram-drawing *")].filter((e) => e.textContent.trim() && getComputedStyle(e).visibility === "hidden").length }; }, k);
      assert.deepEqual(seen, { layout: "stacked", state: null, controls: 0, hidden: 0 });
    }
  });

  test("from the frame the lines are first drawn to the entrance's end, no node, label, key or summary is under opacity 1, and no word is under 4.5:1", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`], ["sequence", `S.animated("sequence")`, 200]]);
    for (const key of ["architecture", "sequence"]) {
      // An entrance starts when two fifths of the figure is in view: the sequence is below the fold until it is scrolled to.
      await page.locator(`#fig-${key}`).scrollIntoViewIfNeeded();
      await untilState(page, key, "running");
      for (const ms of [0, 300, 900, 1800, 2600, 3400, 4300]) {
        await seek(page, key, ms);
        const seen = await page.evaluate((key) => {
          const f = document.getElementById(`fig-${key}`);
          const quiet = (el) => { for (let e = el; e && e !== f.parentElement; e = e.parentElement) if (Number(getComputedStyle(e).opacity) < 1) return true; return false; };
          const low = [...f.querySelectorAll(".basalt-diagram-node, .basalt-diagram-label, .basalt-diagram-key, .basalt-diagram-summary, .basalt-diagram-mlabel, .basalt-diagram-num")].filter(quiet).length;
          // Every word as painted at this moment (its colour, mid-lift included, and every opacity above it) against the ground it sits on: the
          // fills above it, translucent ones (a key chip's) laid over what is under them, on the page. Drawn into a pixel, so any colour space reads as
          // the sRGB the screen shows.
          const c = document.createElement("canvas"); c.width = c.height = 1; const ctx = c.getContext("2d", { willReadFrequently: true });
          const paint = (ground, ink, alpha) => { ctx.globalAlpha = 1; for (const layer of ground) { ctx.fillStyle = layer; ctx.fillRect(0, 0, 1, 1); } if (ink) { ctx.globalAlpha = alpha; ctx.fillStyle = ink; ctx.fillRect(0, 0, 1, 1); } return [...ctx.getImageData(0, 0, 1, 1).data.slice(0, 3)]; };
          const L = (rgb) => { const f2 = (v) => { const x = v / 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f2(rgb[0]) + 0.7152 * f2(rgb[1]) + 0.0722 * f2(rgb[2]); };
          const ratio = (a, b) => { const [x, y] = [L(a), L(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
          const groundOf = (el) => { const layers = []; for (let e = el; e; e = e.parentElement) { const bg = getComputedStyle(e).backgroundColor; if (bg && !/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) layers.unshift(bg); } return layers; };
          const words = [...f.querySelectorAll("*")].filter((el) => [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()) && el.getClientRects().length && el.getBoundingClientRect().width > 1 && el.getBoundingClientRect().height > 1 && getComputedStyle(el).visibility === "visible");
          const weak = [];
          for (const el of words) {
            let alpha = 1; for (let e = el; e && e !== f.parentElement; e = e.parentElement) alpha *= Number(getComputedStyle(e).opacity);
            const ground = groundOf(el);
            const r = ratio(paint(ground, getComputedStyle(el).color, alpha), paint(ground, null, 1));
            if (r < 4.5) weak.push(`${el.className || el.tagName} "${el.textContent.trim().slice(0, 24)}" ${r.toFixed(2)}`);
          }
          return { low, weak, words: words.length };
        }, key);
        assert.equal(seen.low, 0, `${key} at ${ms}ms`);
        assert.ok(seen.words > 10, `${key}: ${seen.words} words read`);
        assert.deepEqual(seen.weak, [], `${key} at ${ms}ms: words under 4.5:1`);
      }
    }
  });

  test("a server-rendered figure hydrated in view: nothing that was painted is hidden afterwards", async () => {
    // The server's HTML: the words and no lines. What it painted is every word; after hydration and the first draw, every one is still painted.
    const { createRequire } = await import("node:module");
    const require = createRequire(import.meta.url);
    const React = require("react");
    const { renderToString } = require("react-dom/server");
    const { pathToFileURL } = await import("node:url");
    const B = await import(pathToFileURL(path.join(pkg, "dist", "index.js")).href);
    const still = JSON.parse(fs.readFileSync(path.join(pkg, "test", "fixtures", "cimip-diagrams.json"), "utf8")).sequence;
    const { type, ...props } = { ...still, ...MOTION.cimip.sequence };
    const html = renderToString(React.createElement(B.SequenceDiagram, { id: "fig-ssr", ...props }));
    const { page, errors } = await fixturePage(browser, "", { theme: "dark", viewport: { width: 1440, height: 1000 }, standards: true });
    await page.addStyleTag({ content: `${FONTS}${PAGE}` });
    await page.evaluate((html) => { document.getElementById("root").innerHTML = html; }, html);
    await page.evaluate(() => document.fonts.ready);
    const WORDS = "#fig-ssr .basalt-diagram-mlabel, #fig-ssr .basalt-diagram-name, #fig-ssr .basalt-diagram-note, #fig-ssr .basalt-diagram-num, #fig-ssr .basalt-diagram-summary";
    const painted = (sel) => page.evaluate((sel) => [...document.querySelectorAll(sel)].map((e) => { let o = 1; for (let x = e; x; x = x.parentElement) o *= Number(getComputedStyle(x).opacity); return { text: e.textContent.trim(), shown: getComputedStyle(e).visibility === "visible" && o === 1 && e.getClientRects().length > 0 }; }), sel);
    const before = await painted(WORDS);
    assert.ok(before.length > 10 && before.every((w) => w.shown), "the server's HTML paints every word");
    const esbuild = await import("esbuild");
    const built = await esbuild.build({
      stdin: { contents: `import * as React from "react"; import { hydrateRoot } from "react-dom/client"; import * as B from "./dist/index.js"; window.recovered = []; hydrateRoot(document.getElementById("root"), <B.SequenceDiagram id="fig-ssr" {...${JSON.stringify(props)}} />, { onRecoverableError: (e) => window.recovered.push(String(e.message)) });`, resolveDir: pkg, loader: "tsx" },
      bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"production"' },
    });
    await page.addScriptTag({ content: built.outputFiles[0].text });
    await until(page, () => document.querySelector("#fig-ssr .basalt-diagram-svg .basalt-diagram-line"));
    // Through the entrance: its first frame, and seeked across it.
    for (const ms of [null, 0, 600, 2000, 4300]) {
      if (ms !== null) { await untilState(page, "ssr", "running"); await seek(page, "ssr", ms); }
      await frames(page, 2);
      const after = await painted(WORDS);
      assert.deepEqual(after.map((w) => w.text), before.map((w) => w.text), "the same words");
      assert.deepEqual(after.filter((w) => !w.shown).map((w) => w.text), [], `nothing painted is hidden${ms === null ? " at the first draw" : ` at ${ms}ms`}`);
    }
    assert.deepEqual(await page.evaluate(() => window.recovered), [], "hydration recovered from nothing");
    assert.deepEqual(errors, []);
  });
});

describe("settling (first)", () => {
  const triggers = {
    hover: (page) => page.hover("#fig-architecture [data-node='alb']"),
    focus: (page) => page.evaluate(() => document.querySelector("#fig-architecture [data-node][tabindex='0']").focus()),
    key: async (page) => { await page.evaluate(() => document.querySelector("#fig-architecture [data-node][tabindex='0']").focus()); await page.keyboard.press("ArrowRight"); },
    list: (page) => page.click("#fig-architecture .basalt-diagram-toggle"),
    pause: (page) => page.click("#fig-architecture .basalt-diagram-pause"),
    hold: (page) => page.evaluate(() => document.documentElement.setAttribute("data-loops", "held")),
    beforeprint: (page) => page.evaluate(() => window.dispatchEvent(new Event("beforeprint"))),
    print: (page) => page.emulateMedia({ media: "print" }),
    "reduced motion": (page) => page.emulateMedia({ reducedMotion: "reduce" }),
    "forced colours": (page) => page.emulateMedia({ forcedColors: "active" }),
    "new data": (page) => page.evaluate(() => window.__set([{ key: "architecture", spec: { ...window.SPECS.animated("architecture"), edges: [...window.SPECS.animated("architecture").edges, { from: "browser", to: "cw" }] } }])),
    "motion still": (page) => page.evaluate(() => window.__set([{ key: "architecture", spec: { ...window.SPECS.animated("architecture"), motion: "still" } }])),
  };
  for (const [name, act] of Object.entries(triggers)) {
    test(`mid-entrance, ${name} settles it in one frame with no animation of it left`, async () => {
      const { page } = await motionPage();
      await draw(page, [["architecture", `S.animated("architecture")`]]);
      await untilState(page, "architecture", "running");
      await seek(page, "architecture", 1000);
      await act(page);
      await frames(page, 2);
      const seen = await page.evaluate(() => { const f = document.getElementById("fig-architecture"); return { state: f.getAttribute("data-entrance"), masks: f.querySelectorAll(".basalt-diagram-edge[mask]").length, defs: f.querySelectorAll(".basalt-diagram-motion-defs").length }; });
      assert.notEqual(seen.state, "running", name);
      assert.notEqual(seen.state, "pending", name);
      assert.equal(seen.masks, 0, name);
      assert.equal(seen.defs, 0, name);
    });
  }

  test("a re-measure after settling starts no entrance", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`]]);
    await untilState(page, "architecture", "running");
    await page.hover("#fig-architecture [data-node='alb']");
    await page.setViewportSize({ width: 1300, height: 1000 });
    await frames(page, 6);
    assert.equal(await state(page, "architecture"), "done");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#fig-architecture .basalt-diagram-edge[mask]").length), 0);
  });
});

describe("measured again (first)", () => {
  // The faces are held back: the page asks for them from an address the test answers when it says, so the re-measure of document.fonts.ready lands then.
  async function heldFaces() {
    const { page, errors } = await motionPage({ fonts: false });
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    await page.route("https://faces.invalid/**", async (route) => { await gate; route.fulfill({ body: fs.readFileSync(path.join(pkg, "dist", "fonts", route.request().url().endsWith("mono") ? "GeistMono-Variable.woff2" : "Geist-Variable.woff2")), contentType: "font/woff2" }); });
    await page.addStyleTag({ content: `@font-face{font-family:"Geist";src:url(https://faces.invalid/sans) format("woff2");font-weight:100 900}@font-face{font-family:"Geist Mono";src:url(https://faces.invalid/mono) format("woff2");font-weight:100 900}` });
    return { page, errors, release: async () => { release(); await page.evaluate(() => document.fonts.ready); await frames(page, 6); } };
  }

  test("a figure below the fold is pending before the faces arrive and after; scrolled into view, it plays. On a page of the five, every one", async () => {
    const { page, release } = await heldFaces();
    const keys = ["architecture", "flowchart", "dataFlow", "sequence", "schema"];
    await draw(page, keys.map((k) => [k, `S.animated("${k}")`, 1600]));
    for (const k of keys) assert.equal(await state(page, k), "pending", `${k} before the faces`);
    await release();
    for (const k of keys) assert.equal(await state(page, k), "pending", `${k} after the faces`);
    for (const k of keys) {
      await page.evaluate((k) => document.getElementById(`fig-${k}`).scrollIntoView({ block: "center" }), k);
      await untilState(page, k, "running");
    }
  });

  test("a figure in view at load has started before the faces arrive, and is still running after, on the lines just drawn", async () => {
    const { page, release } = await heldFaces();
    await draw(page, [["dataFlow", `S.animated("dataFlow")`]]);
    await untilState(page, "dataFlow", "running");
    await page.evaluate(() => { for (const a of document.getElementById("fig-dataFlow").getAnimations({ subtree: true })) a.pause(); });
    await release();
    assert.equal(await state(page, "dataFlow"), "running");
    // Each masked line's reveal is a copy of the path drawn now.
    const same = await page.evaluate(() => [...document.querySelectorAll("#fig-dataFlow .basalt-diagram-edge[mask]")].every((g) => { const id = g.getAttribute("mask").slice(5, -1); const copy = document.getElementById(id)?.querySelector("path"); return copy && copy.getAttribute("d") === g.querySelector(".basalt-diagram-line").getAttribute("d"); }));
    assert.ok(same);
  });

  test("seeked mid-entrance, then 24px narrower: every whole line is whole, none is back at its start, the clock is where it was, and it ends inside the limit", async () => {
    const { page } = await motionPage();
    await page.setViewportSize({ width: 1440, height: 1000 });
    await draw(page, [["architecture", `S.animated("architecture")`]]);
    await untilState(page, "architecture", "running");
    await seek(page, "architecture", 1000);
    const read = () => page.evaluate(() => {
      const f = document.getElementById("fig-architecture");
      const edges = [...f.querySelectorAll(".basalt-diagram-edge")].map((g) => ({ i: g.dataset.edge, masked: g.hasAttribute("mask") }));
      const anims = f.getAnimations({ subtree: true });
      // Seeking pauses every animation (a paused animation has no start time), so the entrance's clock is read as each one's current time: one moment
      // for all of them, the one seeked to. Its end is each animation's end on that clock, which all share.
      return { edges, clock: [...new Set(anims.map((a) => Math.round(Number(a.currentTime))))], end: Math.max(...anims.map((a) => Number(a.effect.getComputedTiming().endTime))), progress: Object.fromEntries(anims.filter((a) => a.effect.target?.closest?.("mask")).map((a) => [a.effect.target.closest("mask").id, a.effect.getComputedTiming().progress])) };
    });
    const before = await read();
    await page.evaluate(() => { document.getElementById("root").style.maxWidth = `${document.getElementById("root").clientWidth - 24}px`; });
    await frames(page, 6);
    const after = await read();
    assert.equal(await state(page, "architecture"), "running");
    for (const e of before.edges) if (!e.masked) assert.ok(!after.edges.find((x) => x.i === e.i).masked, `line ${e.i} was whole`);
    for (const [id, p] of Object.entries(after.progress)) if (before.progress[id] > 0) assert.ok(p > 0, `${id} went back to its start`);
    assert.deepEqual(before.clock, [1000], "every part of the entrance was seeked to one moment");
    assert.deepEqual(after.clock, [1000], "the reveal built again is on the same clock, at the same moment");
    const limit = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--basalt-duration-diagram-limit")));
    assert.ok(after.end <= limit + 1, `ends at ${after.end}, the limit ${limit}`);
  });

  test("a re-measure that changes nothing: the line elements are the same nodes, and their animations the same objects", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`]]);
    await untilState(page, "architecture", "running");
    await page.evaluate(() => { const f = document.getElementById("fig-architecture"); window.__lines = [...f.querySelectorAll(".basalt-diagram-line")]; window.__anims = f.getAnimations({ subtree: true }); });
    // A parent's render with the same data, as a new object: the engine measures again and draws the same lines.
    await draw(page, [["architecture", `S.animated("architecture")`]]);
    const same = await page.evaluate(() => { const f = document.getElementById("fig-architecture"); const lines = [...f.querySelectorAll(".basalt-diagram-line")]; const anims = f.getAnimations({ subtree: true }); return lines.length === window.__lines.length && lines.every((l, k) => l === window.__lines[k]) && window.__anims.every((a) => anims.includes(a)); });
    assert.ok(same);
  });

  test("mid-entrance, narrowed to a layout with no lines: no pending state, no animation, no control", async () => {
    const { page } = await motionPage();
    await draw(page, [["sequence", `S.animated("sequence")`]]);
    await untilState(page, "sequence", "running");
    await page.setViewportSize({ width: 390, height: 900 });
    await frames(page, 8);
    // A participant's head becomes a chip in the stack, and its border's colour changes from the rim to the hairline over duration-fast, as a still
    // figure's does: a CSS transition of the layout, not motion. Sampled within its 100ms it was there (a flake, on main too): let it end first.
    await page.evaluate(() => Promise.all(document.getElementById("fig-sequence").getAnimations({ subtree: true }).filter((a) => a instanceof CSSTransition).map((a) => a.finished.catch(() => {}))));
    const seen = await page.evaluate(() => { const f = document.getElementById("fig-sequence"); return { state: f.getAttribute("data-entrance"), anims: f.getAnimations({ subtree: true }).length, controls: f.querySelectorAll(".basalt-diagram-play, .basalt-diagram-pause").length }; });
    assert.notEqual(seen.state, "pending");
    assert.notEqual(seen.state, "running");
    assert.equal(seen.anims, 0);
    assert.equal(seen.controls, 0);
  });

  test("a loop running, then the figure narrowed: the loop is on the new lines; a run in progress is on the message it was on", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`], ["sequence", `S.animated("sequence")`, 100]]);
    // Both entrances to their end, so the architecture's loops start and the sequence's run can play.
    const finish = (key) => page.evaluate((key) => { for (const a of document.getElementById(`fig-${key}`).getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); }, key);
    await untilState(page, "architecture", "running");
    await finish("architecture");
    await untilState(page, "architecture", "done");
    // A flow overlay persists, hidden, while the loops rest: wait for one that is shown and moving.
    const shownFlow = () => page.evaluate(() => { const f = document.getElementById("fig-architecture"); const flow = [...f.querySelectorAll(".basalt-diagram-flow")].find((x) => getComputedStyle(x).display !== "none"); return flow ? { running: flow.getAnimations({ subtree: true }).some((a) => a.playState === "running"), box: flow.getBoundingClientRect().toJSON() } : null; });
    await until(page, () => [...document.querySelectorAll("#fig-architecture .basalt-diagram-flow")].some((x) => getComputedStyle(x).display !== "none" && x.getAnimations({ subtree: true }).some((a) => a.playState === "running")));
    await page.evaluate(() => { window.__flow = document.querySelector("#fig-architecture .basalt-diagram-flow"); window.__svg = document.querySelector("#fig-architecture .basalt-diagram-svg"); });
    await page.evaluate(() => { document.getElementById("root").style.maxWidth = `${document.getElementById("root").clientWidth - 24}px`; });
    await frames(page, 6);
    const seen = await page.evaluate(() => {
      const f = document.getElementById("fig-architecture");
      const line = f.querySelector(".basalt-diagram-edge[data-from='svc'][data-to='agent'] .basalt-diagram-line").getBoundingClientRect().toJSON();
      return { layout: f.dataset.layout, redrawn: window.__svg !== f.querySelector(".basalt-diagram-svg"), line };
    });
    assert.equal(seen.layout, "drawn");
    assert.ok(seen.redrawn, "the narrower figure is a new drawing");
    const flow = await shownFlow();
    assert.ok(flow?.running, "a flow is shown and moving after the redraw");
    // On the new line: the overlay lies along the cimip service to sandbox line as it is drawn now (its pad is the line's width and a hairline).
    const near = (a, b) => Math.abs(a - b) <= 4;
    assert.ok(near(flow.box.left, seen.line.left) || near(flow.box.right, seen.line.right), `the flow ${JSON.stringify(flow.box)} is on the line ${JSON.stringify(seen.line)}`);
    assert.ok(flow.box.top <= seen.line.bottom && flow.box.bottom >= seen.line.top, "and spans it");

    // The run: played, then narrowed mid-run. The dot is on the same message's line afterwards, drawn on the new geometry.
    await page.locator("#fig-sequence").scrollIntoViewIfNeeded();
    await untilState(page, "sequence", "running");
    await finish("sequence");
    await untilState(page, "sequence", "done");
    await page.click("#fig-sequence .basalt-diagram-play");
    await until(page, () => document.querySelectorAll("#fig-sequence .basalt-diagram-msg")[2]?.hasAttribute("data-arrival"));
    await until(page, () => { const d = document.querySelector("#fig-sequence .basalt-diagram-packet"); return d && d.style.display !== "none" && !document.querySelectorAll("#fig-sequence .basalt-diagram-msg")[2].hasAttribute("data-arrival"); });
    // Which message the dot is on: the line whose drawn path starts where the dot's path starts.
    const on = () => page.evaluate(() => {
      const f = document.getElementById("fig-sequence");
      const start = (d) => d.match(/M\s*(-?[\d.]+)[ ,](-?[\d.]+)/).slice(1).map(Number);
      const dot = f.querySelector(".basalt-diagram-packet");
      const at = start(dot.style.offsetPath);
      const lines = [...f.querySelectorAll(".basalt-diagram-svg .basalt-diagram-edge")].sort((a, b) => a.dataset.edge - b.dataset.edge);
      return lines.findIndex((g) => { const p = start(g.querySelector(".basalt-diagram-line").getAttribute("d")); return Math.hypot(p[0] - at[0], p[1] - at[1]) < 1; });
    });
    const before = await on();
    assert.ok(before >= 3, `the run is on message ${before + 1}`);
    await page.evaluate(() => { window.__seqSvg = document.querySelector("#fig-sequence .basalt-diagram-svg"); document.getElementById("root").style.maxWidth = `${document.getElementById("root").clientWidth - 24}px`; });
    await frames(page, 6);
    assert.ok(await page.evaluate(() => window.__seqSvg !== document.querySelector("#fig-sequence .basalt-diagram-svg")), "the sequence is a new drawing");
    assert.equal(await page.textContent("#fig-sequence .basalt-diagram-play"), "Stop the run", "the run carries on");
    assert.equal(await on(), before, "on the message it was on, on the new lines");
  });
});

describe("the hold and the reader (first)", () => {
  test("under the hold: no cut, bead or dot and no arrival step; the run starts and finishes; a send moves nothing and the last stop steps; releasing starts the loops", async () => {
    const { page } = await motionPage();
    await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
    await draw(page, [["architecture", `S.animated("architecture")`], ["sequence", `S.animated("sequence")`, 80], ["send", `{ ...S.animated("dataFlow"), packet: { path: ["send", "append", "row", "hear", "see"], send: 1 } }`, 80]]);
    await frames(page, 10);
    const parts = () => page.evaluate(() => [...document.querySelectorAll(".basalt-diagram-flow, .basalt-diagram-bead, .basalt-diagram-packet")].filter((x) => getComputedStyle(x).display !== "none").length + document.querySelectorAll("[data-arrival]").length);
    assert.equal(await parts(), 0);
    await page.click("#fig-sequence .basalt-diagram-play");
    assert.equal(await page.textContent("#fig-sequence .basalt-diagram-play"), "Stop the run");
    for (let k = 0; k < 60 && (await page.textContent("#fig-sequence .basalt-diagram-play")) === "Stop the run"; k++) { await page.evaluate(() => { for (const a of document.getElementById("fig-sequence").getAnimations({ subtree: true })) if (a.playState === "running") a.finish(); }); await frames(page, 1); }
    assert.equal(await page.textContent("#fig-sequence .basalt-diagram-play"), "Play the run");
    await page.evaluate(() => window.__set([{ key: "send", spec: { ...window.SPECS.animated("dataFlow"), packet: { path: ["send", "append", "row", "hear", "see"], send: 2 } } }]));
    await frames(page, 3);
    assert.equal(await page.evaluate(() => document.querySelectorAll("#fig-send .basalt-diagram-packet").length ? getComputedStyle(document.querySelector("#fig-send .basalt-diagram-packet")).display : "none"), "none");
    assert.ok(await page.evaluate(() => document.querySelector("#fig-send [data-node='see']").hasAttribute("data-arrival")));
    await page.evaluate(() => document.documentElement.removeAttribute("data-loops"));
  });

  test("the pause control is present exactly when it may be, is named Pause animations with aria-pressed, and is 44px on touch", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`], ["flowchart", `S.animated("flowchart")`, 80], ["sequence", `S.animated("sequence")`, 80], ["still", `S.still.architecture`, 80]]);
    await until(page, () => document.querySelector("#fig-architecture .basalt-diagram-pause"));
    const seen = await page.evaluate(() => Object.fromEntries(["architecture", "flowchart", "sequence", "still"].map((k) => [k, document.querySelectorAll(`#fig-${k} .basalt-diagram-pause`).length])));
    assert.deepEqual(seen, { architecture: 1, flowchart: 0, sequence: 0, still: 0 });
    const pause = page.locator("#fig-architecture .basalt-diagram-pause");
    assert.equal((await pause.textContent()).trim(), "Pause animations");
    assert.equal(await pause.getAttribute("aria-pressed"), "false");
    await pause.click();
    assert.equal(await pause.getAttribute("aria-pressed"), "true");
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-loops")), "held");
    await page.emulateMedia({ reducedMotion: "reduce" });
    await frames(page, 3);
    assert.equal(await page.evaluate(() => document.querySelectorAll("#fig-architecture .basalt-diagram-pause").length), 0, "not under reduced motion");
    const touch = await motionPage({ hasTouch: true, isMobile: true, viewport: { width: 1100, height: 900 } });
    await draw(touch.page, [["architecture", `S.animated("architecture")`]]);
    await until(touch.page, () => document.querySelector("#fig-architecture .basalt-diagram-pause"));
    assert.ok((await touch.page.locator("#fig-architecture .basalt-diagram-pause").boundingBox()).height >= 44);
  });
});

describe("one mover (then)", () => {
  const cases = {
    "a pulse id that is no node": `{ ...S.animated("architecture"), pulse: ["browser", "nowhere"] }`,
    "two ids no line joins that way": `{ ...S.animated("architecture"), pulse: ["svc", "alb"] }`,
    "both a pulse and a packet": `{ ...S.animated("architecture"), packet: { path: ["browser", "alb"] } }`,
    "flow on the mover's line": `{ ...S.animated("architecture"), edges: S.animated("architecture").edges.map((e) => (e.from === "alb" ? { ...e, flow: true } : e)) }`,
  };
  for (const [name, expr] of Object.entries(cases)) {
    test(`a development build throws on ${name}`, async () => {
      const { page } = await devPage();
      await draw(page, [["bad", expr]]);
      await until(page, () => document.getElementById("error-bad"));
      assert.match(await page.textContent("#error-bad"), /Basalt ArchitectureDiagram:/);
    });
  }

  // Flow on a dashed line is allowed (DECISIONS 306, 1.5): its own dashes march toward the head, one period at speed-diagram-flow; no error.
  test("a dashed line that flows marches its own dashes, with no error", async () => {
    const { page, warnings } = await devPage();
    await draw(page, [["arch", `{ ...S.animated("architecture"), pulse: undefined, edges: S.animated("architecture").edges.map((e) => (e.kind === "dashed" ? { ...e, flow: true } : e)) }`]]);
    await until(page, () => document.querySelector("#fig-arch .basalt-diagram-pause"));
    await page.evaluate(() => { const f = document.getElementById("fig-arch"); f.setAttribute("data-entrance", "done"); f.dispatchEvent(new Event("basalt-diagram-settle")); });
    await until(page, () => [...document.querySelectorAll('#fig-arch .basalt-diagram-line[data-kind="dashed"]')].some((l) => l.getAnimations().length > 0));
    assert.equal(await page.locator("#error-arch").count(), 0);
    assert.ok(!warnings.some((w) => /dashed and flows/.test(w)));
  });

  test("a flow line with no label warns", async () => {
    const { page, warnings } = await devPage();
    await draw(page, [["arch", `{ ...S.animated("architecture"), edges: S.animated("architecture").edges.map((e) => (e.from === "svc" && e.to === "s3" ? { ...e, flow: true, label: undefined } : e)) }`]]);
    await until(page, () => document.querySelector("#fig-arch .basalt-diagram-pause"));
    assert.ok(warnings.some((w) => /flows but has no label/.test(w)));
  });

  test("no frame holds a bead and a dot; no flow cut is on an edge of the mover's path", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`], ["dataFlow", `S.animated("dataFlow")`, 80]]);
    for (const k of ["architecture", "dataFlow"]) await page.evaluate((k) => { const f = document.getElementById(`fig-${k}`); f.setAttribute("data-entrance", "done"); f.dispatchEvent(new Event("basalt-diagram-settle")); }, k);
    for (let n = 0; n < 40; n++) {
      await frames(page, 3);
      const both = await page.evaluate(() => [...document.querySelectorAll("figure")].some((f) => f.querySelector(".basalt-diagram-bead:not([style*='none'])") && f.querySelector(".basalt-diagram-packet:not([style*='none'])")));
      assert.ok(!both);
    }
  });
});

describe("geometry (then)", () => {
  for (const width of [1440, 390]) for (const theme of ["dark", "light"]) {
    test(`at ${width} in ${theme}: a dot never covers a head, a bead is at most two fifths of its line, no cut is near a line's end, and a mover is never above a node`, async () => {
      const { page } = await motionPage({ theme, viewport: { width, height: 1400 } });
      await draw(page, [["architecture", `S.animated("architecture")`], ["dataFlow", `S.animated("dataFlow")`, 80]]);
      for (const k of ["architecture", "dataFlow"]) await page.evaluate((k) => { const f = document.getElementById(`fig-${k}`); f.setAttribute("data-entrance", "done"); f.dispatchEvent(new Event("basalt-diagram-settle")); }, k);
      for (let n = 0; n < 30; n++) {
        await frames(page, 4);
        const bad = await page.evaluate(() => {
          const out = [];
          for (const f of document.querySelectorAll("figure")) {
            const dot = f.querySelector(".basalt-diagram-packet");
            if (dot && getComputedStyle(dot).display !== "none" && Number(getComputedStyle(dot).opacity) > 0.5) {
              const d = dot.getBoundingClientRect();
              for (const tip of f.querySelectorAll(".basalt-diagram-tip")) { const t = tip.getBoundingClientRect(); if (d.left < t.right - 0.5 && d.right > t.left + 0.5 && d.top < t.bottom - 0.5 && d.bottom > t.top + 0.5) out.push("dot over head"); }
              if (getComputedStyle(dot).zIndex !== "auto" && Number(getComputedStyle(dot).zIndex) > 0) out.push("dot above nodes");
            }
            for (const svg of f.querySelectorAll(".basalt-diagram-bead")) {
              const path = svg.querySelector("path");
              const bead = parseFloat(path.getAttribute("stroke-dasharray"));
              if (bead > 0.4 * path.getTotalLength() + 0.5) out.push(`bead ${bead} on ${path.getTotalLength()}`);
            }
          }
          return out;
        });
        assert.deepEqual(bad, []);
      }
    });
  }

  test("two lines on one bus are each hidden until their own start", async () => {
    const { page } = await motionPage();
    await draw(page, [["schema", `S.animated("schema")`]]);
    await untilState(page, "schema", "running");
    await seek(page, "schema", 0);
    // Every line has its own mask: no edge group shares a mask with another.
    const masks = await page.evaluate(() => [...document.querySelectorAll("#fig-schema .basalt-diagram-edge[mask]")].map((g) => g.getAttribute("mask")));
    assert.equal(new Set(masks).size, masks.length);
  });
});

describe("timing as numbers (then)", () => {
  test("each line takes its length at the trace speed, clamped; lines start the stagger apart; the CIMIP totals are the decision's; the schema goes top to bottom", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`], ["sequence", `S.animated("sequence")`, 80], ["schema", `S.animated("schema")`, 80]]);
    const tokens = await page.evaluate(() => { const cs = getComputedStyle(document.documentElement); const n = (x) => parseFloat(cs.getPropertyValue(`--basalt-${x}`)); return { min: n("duration-diagram-line-min"), max: n("duration-diagram-line-max"), stagger: n("duration-diagram-stagger"), speed: n("speed-diagram-trace"), step: n("duration-diagram-step"), arrow: n("duration-diagram-arrow") }; });
    assert.deepEqual(tokens, { min: 400, max: 900, stagger: 220, speed: 300, step: 320, arrow: 500 });
    await untilState(page, "architecture", "running");
    const lines = await page.evaluate(() => [...document.querySelectorAll("#fig-architecture .basalt-diagram-motion-defs mask")].map((m) => { const p = m.querySelector("path"); const t = p.getAnimations()[0].effect.getComputedTiming(); return { len: p.getTotalLength(), delay: t.delay, duration: t.duration }; }));
    lines.forEach((l, k) => {
      assert.ok(Math.abs(l.duration - Math.min(900, Math.max(400, (l.len / 300) * 1000))) < 1, `line ${k}`);
      assert.ok(Math.abs(l.delay - k * 220) < 1, `line ${k} starts at ${l.delay}`);
    });
    const last = lines.at(-1);
    assert.ok(last.delay + last.duration > 2400 && last.delay + last.duration < 2800, "the architecture's last line ends near 2.6s");
    await page.evaluate(() => document.getElementById("fig-sequence").scrollIntoView());
    await untilState(page, "sequence", "running");
    const seqEnd = await page.evaluate(() => Math.max(...document.getElementById("fig-sequence").getAnimations({ subtree: true }).map((a) => Number(a.effect.getComputedTiming().endTime))));
    assert.ok(seqEnd > 4200 && seqEnd < 4400, `the sequence ends at ${seqEnd}`);
    await page.evaluate(() => document.getElementById("fig-schema").scrollIntoView());
    await untilState(page, "schema", "running");
    const starts = await page.evaluate(() => [...document.querySelectorAll("#fig-schema .basalt-diagram-motion-defs mask")].map((m) => ({ id: m.id.split("-reveal-")[1], delay: m.querySelector("path").getAnimations()[0].effect.getComputedTiming().delay, y: Number(m.querySelector("path").getAttribute("d").match(/^M\s*-?[\d.]+[ ,](-?[\d.]+)/)[1]) })).sort((a, b) => a.delay - b.delay));
    assert.ok(starts.length > 3 && starts.every((x) => Number.isFinite(x.y)), JSON.stringify(starts));
    for (let k = 1; k < starts.length; k++) assert.ok(starts[k].y >= starts[k - 1].y - 0.5, `top to bottom: ${JSON.stringify(starts)}`);
  });

  test("an entrance of 40 lines ends inside duration-diagram-limit", async () => {
    const { page } = await motionPage();
    const nodes = Array.from({ length: 41 }, (_, k) => ({ id: `n${k}`, name: `Node ${k}`, col: (k % 6) + 1, row: Math.floor(k / 6) + 1 }));
    const edges = nodes.slice(1).map((n, k) => ({ from: `n${k}`, to: n.id }));
    await draw(page, [["many", JSON.stringify({ type: "architecture", motion: "animated", title: "Forty lines", summary: "A chain.", nodes, edges })]]);
    const drawn = await page.evaluate(() => document.querySelectorAll("#fig-many .basalt-diagram-edge").length);
    if (drawn) {
      await untilState(page, "many", "running");
      const end = await page.evaluate(() => Math.max(...document.getElementById("fig-many").getAnimations({ subtree: true }).map((a) => Number(a.effect.getComputedTiming().endTime))));
      assert.ok(end <= 5000 + 1, `ends at ${end}`);
    }
  });
});

describe("tracing (then)", () => {
  test("while a node is traced: no cut, bead, dot or arrival step; a run ends", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`], ["sequence", `S.animated("sequence")`, 80]]);
    await page.evaluate(() => { const f = document.getElementById("fig-architecture"); f.setAttribute("data-entrance", "done"); f.dispatchEvent(new Event("basalt-diagram-settle")); });
    await until(page, () => document.querySelector("#fig-architecture .basalt-diagram-flow"));
    await page.hover("#fig-architecture [data-node='aurora']");
    await frames(page, 2);
    const shown = await page.evaluate(() => [...document.querySelectorAll("#fig-architecture :is(.basalt-diagram-flow, .basalt-diagram-bead, .basalt-diagram-packet)")].filter((x) => getComputedStyle(x).display !== "none").length + document.querySelectorAll("#fig-architecture [data-arrival]").length);
    assert.equal(shown, 0);
    await page.click("#fig-sequence .basalt-diagram-play");
    await page.hover("#fig-sequence [data-node='ecs']");
    await frames(page, 2);
    assert.equal(await page.textContent("#fig-sequence .basalt-diagram-play"), "Play the run");
  });
});

describe("modes (then)", () => {
  for (const theme of ["dark", "light"]) {
    test(`forced colours in ${theme}: no entrance, no loop, no pause control, no mark and no padding for one`, async () => {
      const { page } = await motionPage({ theme, forcedColors: "active" });
      await draw(page, [["architecture", `S.animated("architecture")`]]);
      await frames(page, 10);
      const seen = await page.evaluate(() => { const f = document.getElementById("fig-architecture"); return { state: f.getAttribute("data-entrance"), loops: f.querySelectorAll(".basalt-diagram-flow, .basalt-diagram-bead").length, pause: f.querySelectorAll(".basalt-diagram-pause").length, marks: [...f.querySelectorAll(".basalt-diagram-mark")].filter((m) => getComputedStyle(m).display !== "none").length, pad: [...f.querySelectorAll(".basalt-diagram-node[data-mark] > .basalt-diagram-kind")].map((k) => getComputedStyle(k).paddingInlineEnd) }; });
      assert.deepEqual({ ...seen, pad: [...new Set(seen.pad)] }, { state: "done", loops: 0, pause: 0, marks: 0, pad: ["0px"] });
    });
    test(`more contrast in ${theme}: a card's arrival rim is primary ink, and not a traced neighbour's rim`, async () => {
      const { page } = await motionPage({ theme, contrast: "more" });
      await draw(page, [["architecture", `S.animated("architecture")`]]);
      const seen = await page.evaluate(() => {
        const n = document.querySelector("#fig-architecture [data-node='alb']");
        n.setAttribute("data-arrival", "");
        n.style.transition = "none";
        const rim = getComputedStyle(n).borderTopColor;
        const probe = document.createElement("span"); probe.style.color = "var(--basalt-text-primary)"; n.append(probe); const primary = getComputedStyle(probe).color; probe.style.color = "var(--basalt-border-hover)"; const hover = getComputedStyle(probe).color; probe.remove();
        return { rim, primary, hover };
      });
      assert.equal(seen.rim, seen.primary);
      assert.notEqual(seen.rim, seen.hover);
    });
  }
  test("reduced motion: the run lifts each number in order and stops on its button", async () => {
    const { page } = await motionPage({ reducedMotion: "reduce" });
    await draw(page, [["sequence", `S.animated("sequence")`]]);
    await page.click("#fig-sequence .basalt-diagram-play");
    const order = [];
    for (let k = 0; k < 200 && order.length < 3; k++) {
      await page.evaluate(() => { for (const a of document.getElementById("fig-sequence").getAnimations({ subtree: true })) if (a.playState === "running") a.finish(); });
      await frames(page, 1);
      const lit = await page.evaluate(() => [...document.querySelectorAll("#fig-sequence .basalt-diagram-msg")].findIndex((m) => m.hasAttribute("data-arrival")));
      if (lit >= 0 && order.at(-1) !== lit) order.push(lit);
    }
    assert.deepEqual(order, [0, 1, 2]);
    assert.equal(await page.evaluate(() => document.querySelectorAll("#fig-sequence .basalt-diagram-packet:not([style*='none'])").length), 0, "no traveller");
    await page.click("#fig-sequence .basalt-diagram-play");
    assert.equal(await page.textContent("#fig-sequence .basalt-diagram-play"), "Play the run");
  });
});

describe("marks (first for the first three)", () => {
  test("each generated mark draws the same pixels as its owner's file framed to its artwork, form for form", async () => {
    const { forms } = await import("../marks/generate.mjs");
    const { dataUri } = await import("../marks/clean.mjs");
    const page = await browser.newPage();
    await page.setContent("<!doctype html><canvas></canvas>");
    for (const mark of MANIFEST.marks) {
      const made = forms(mark);
      for (const form of ["light", "dark"]) {
        const file = mark.forms[form] === "swapped" ? mark.forms.light : mark.forms[form];
        let source = fs.readFileSync(path.join(pkg, "marks", "source", file), "utf8");
        if (mark.forms[form] === "swapped") source = source.replace(new RegExp(mark.swap.from, "gi"), mark.swap.to);
        // The owner's file, untouched, nested whole in a frame of the recorded box: both are then one SVG document drawn the same way, so an edge is
        // rasterised alike in both and any difference is the file's own (a path, a colour, a crop), never where drawImage put a fractional offset. The
        // nested viewport does not clip (Chromium snaps a nested clip to whole pixels; the generated file's only edge is its fitted box, as here).
        const vb = source.match(/<svg\b[^>]*\bviewBox="([^"]+)"/)[1].split(/[\s,]+/).map(Number);
        const inner = source.replace(/<\?xml[\s\S]*?\?>/, "").replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(x|y|width|height)="[^"]*"/g, "").replace(/^<svg/, `<svg x="${vb[0]}" y="${vb[1]}" width="${vb[2]}" height="${vb[3]}" overflow="visible"`));
        const box = mark.viewBox[form];
        const framed = `<svg xmlns="http://www.w3.org/2000/svg" width="${box[2]}" height="${box[3]}" viewBox="${box.join(" ")}">${inner}</svg>`;
        const diff = await page.evaluate(async ({ a, b, box }) => {
          const draw = async (uri) => {
            const img = new Image(); img.src = uri; await img.decode();
            const c = document.createElement("canvas"); c.width = c.height = 64; const ctx = c.getContext("2d");
            const s = 64 / Math.max(box[2], box[3]);
            ctx.drawImage(img, (64 - box[2] * s) / 2, (64 - box[3] * s) / 2, box[2] * s, box[3] * s);
            return ctx.getImageData(0, 0, 64, 64).data;
          };
          const x = await draw(a), y = await draw(b);
          let worst = 0; for (let k = 0; k < x.length; k++) worst = Math.max(worst, Math.abs(x[k] - y[k]));
          return worst;
        }, { a: dataUri(made[form]), b: `data:image/svg+xml,${encodeURIComponent(framed)}`, box });
        assert.ok(diff <= 8, `${mark.id} ${form}: ${diff}`);
      }
    }
    await page.close();
  });

  test("no mark module is reachable from the package's index; an app that imports one diagram and one mark loads one mark", async () => {
    const esbuild = await import("esbuild");
    const result = await esbuild.build({
      stdin: { contents: `import { ArchitectureDiagram } from "./dist/index.js"; import { awsEcsService } from "./dist/marks/aws-ecs-service.js"; console.log(ArchitectureDiagram, awsEcsService);`, resolveDir: pkg, loader: "js" },
      bundle: true, write: false, metafile: true, format: "esm", external: ["react", "react-dom", "react/jsx-runtime", "@base-ui/react", "@base-ui/react/*", "@phosphor-icons/react", "@phosphor-icons/react/*", "cmdk", "shiki", "shiki/*"], logLevel: "silent",
    });
    // CodeBlock's language marks (DECISIONS 488, dist/marks/lang-*.js) are not a diagram's: CodeBlock imports each on demand, and this build, which does
    // not split, takes a dynamic import into its graph. They are left out; no diagram mark may be reached.
    const inputs = Object.keys(result.metafile.inputs).filter((f) => f.includes("dist/marks/") && !path.basename(f).startsWith("lang-"));
    assert.deepEqual(inputs.map((f) => path.basename(f)), ["aws-ecs-service.js"]);
    assert.ok(!fs.readFileSync(path.join(pkg, "dist", "index.js"), "utf8").includes("marks/"));
  });

  test("every mark's ink, read from the manifest, is 3:1 on levels 1 to 3 in both themes; on the focal fills too, but for the four recorded inks (DECISIONS 292) and the multi-colour exceptions named here (DECISIONS 303)", async () => {
    const tokens = JSON.parse(fs.readFileSync(path.join(pkg, "..", "tokens", "dist", "json", "tokens.json"), "utf8"));
    const hex = (theme, name) => tokens[theme][name].hex.slice(0, 7);
    const lum = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
    const RECORDED = { "#ED7100": 2.58, "#7AA116": 2.59, "#01A88D": 2.57, "#FF570A": 2.71, "#D97757": 2.67 };
    // DECISIONS 303: a multi-colour mark may fall under the floor on its principal ink, and only these do. Each is named here, so no other mark can
    // slip under; its manifest entry records the decision and the ratio on every ground that is under 3:1, and the test holds it to those values.
    const MULTI_COLOUR = new Set(["azure-functions", "azure-storage-account", "azure-cosmos-db", "azure-sql-database", "azure-aks", "azure-service-bus", "azure-event-hubs", "azure-key-vault", "azure-front-door", "azure-api-management", "azure-entra-id", "gcp-compute-engine", "gcp-cloud-storage", "gcp-bigquery", "gcp-vertex-ai", "gcp-pubsub", "gcp-cloud-functions", "gemini"]);
    const exceptions = MANIFEST.marks.filter((m) => m.floorException).map((m) => m.id);
    assert.deepEqual([...exceptions].sort(), [...MULTI_COLOUR].sort(), "the marks with a recorded exception are the ones named in this test");
    for (const mark of MANIFEST.marks) {
      // Every ground the floor reads, by name: the card levels of each theme, and the focal fill (which takes the other theme's form).
      const seen = {};
      for (const theme of ["dark", "light"]) {
        const ink = (theme === "dark" ? mark.ink.dark : mark.ink.light).toUpperCase();
        for (const level of ["surface-1", "surface-2", "surface-3"]) seen[`${theme} ${level}`] = ratio(ink, hex(theme, level));
        const focalInk = (theme === "dark" ? mark.ink.light : mark.ink.dark).toUpperCase();
        seen[`${theme} focal`] = ratio(focalInk, hex(theme, "diagram-focal"));
        if (theme === "dark" && RECORDED[focalInk] && !MULTI_COLOUR.has(mark.id)) assert.ok(Math.abs(seen["dark focal"] - RECORDED[focalInk]) < 0.015, `${mark.id} on the dark focal card is ${seen["dark focal"].toFixed(2)}, recorded ${RECORDED[focalInk]}`);
        else if (!MULTI_COLOUR.has(mark.id)) assert.ok(seen[`${theme} focal`] >= 3, `${mark.id} on the ${theme} focal card: ${seen[`${theme} focal`].toFixed(2)}`);
      }
      if (!MULTI_COLOUR.has(mark.id)) { for (const [ground, r] of Object.entries(seen)) if (!(ground === "dark focal" && RECORDED[mark.ink.light.toUpperCase()])) assert.ok(r >= 3, `${mark.id} on ${ground}: ${r.toFixed(2)}`); continue; }
      // A multi-colour exception: the entry says so, names its ink, and records each ground under 3:1 at its measured ratio; no other ground is under it.
      const fe = mark.floorException;
      assert.equal(fe.decision, "DECISIONS 303", mark.id);
      assert.equal(fe.ink.toUpperCase(), mark.ink.light.toUpperCase(), `${mark.id}: the recorded ink is the mark's ink`);
      assert.ok(mark.ink.light.toUpperCase() === mark.ink.dark.toUpperCase());
      const recorded = {};
      for (const [ground, r] of Object.entries(fe.below)) { recorded[ground] = r; if (ground === "light surface-1") { recorded["light surface-2"] = r; recorded["light surface-3"] = r; } }
      const under = Object.fromEntries(Object.entries(seen).filter(([, r]) => r < 3));
      assert.deepEqual(Object.keys(under).sort(), Object.keys(recorded).sort(), `${mark.id}: the grounds under 3:1 are the recorded ones`);
      for (const [ground, r] of Object.entries(under)) assert.ok(Math.abs(r - recorded[ground]) < 0.015, `${mark.id} on ${ground} is ${r.toFixed(2)}, recorded ${recorded[ground]}`);
    }
  });

  test("the form drawn is right on all four grounds, and on the focal card in both themes", async () => {
    for (const theme of ["dark", "light"]) {
      const { page } = await motionPage({ theme });
      await draw(page, [["kit", `{ ...S.kit(), nodes: S.kit().nodes.map((n) => (n.id === "github" ? { ...n, focal: true } : n)), legend: { ...S.kit().legend, focal: "The start" } }`]]);
      const seen = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll("#fig-kit .basalt-diagram-node[data-mark]")].map((n) => { const m = n.querySelector(".basalt-diagram-mark"); const cs = getComputedStyle(m); return [n.dataset.node, { image: cs.backgroundImage, light: cs.getPropertyValue("--_ml").trim(), dark: cs.getPropertyValue("--_md").trim() }]; })));
      // A computed url() is serialised as a CSS string, which escapes what it must (Temporal's style rule's ";" comes back as "\3b "): unescape it.
      const url = (v) => v.replace(/^url\(["']?|["']?\)$/g, "").replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
      for (const [id, s] of Object.entries(seen)) {
        const focal = id === "github";
        const want = (theme === "dark") !== focal ? s.dark : s.light;
        assert.equal(url(s.image), url(want), `${theme} ${id}`);
      }
      await page.close();
    }
  });

  test("a card with a mark and no kind: the name does not overlap the mark", async () => {
    const { page } = await motionPage();
    await draw(page, [["arch", `{ ...S.animated("architecture"), nodes: S.animated("architecture").nodes.map((n) => ({ ...n, kind: undefined, name: n.id === "s3" ? "Simple Storage Service bucket" : n.name })) }`]]);
    const bad = await page.evaluate(() => [...document.querySelectorAll("#fig-arch .basalt-diagram-node[data-mark]")].filter((n) => {
      const m = n.querySelector(".basalt-diagram-mark").getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(n.querySelector(".basalt-diagram-name"));
      return [...range.getClientRects()].some((r) => r.left < m.right && r.right > m.left && r.top < m.bottom && r.bottom > m.top);
    }).map((n) => n.dataset.node));
    assert.deepEqual(bad, []);
  });

  test("the manifest: every entry has every field, each source file's hash matches, no file is unlisted, THIRD-PARTY-MARKS.md names every owner", async () => {
    const { FIELDS } = await import("../marks/generate.mjs");
    const crypto = await import("node:crypto");
    const listed = new Set();
    assert.equal(MANIFEST.marks.length, 109);
    for (const mark of MANIFEST.marks) {
      for (const field of FIELDS) assert.ok(mark[field] !== undefined, `${mark.id}: ${field}`);
      for (const [file, hash] of Object.entries(mark.sha256)) {
        assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(pkg, "marks", "source", file))).digest("hex"), hash, file);
        listed.add(file);
      }
    }
    // The language marks' files share the folder (DECISIONS 488); code-marks-488.test.mjs checks their entries.
    for (const mark of MANIFEST.languageMarks ?? []) for (const file of Object.keys(mark.sha256)) listed.add(file);
    const files = fs.readdirSync(path.join(pkg, "marks", "source"), { recursive: true }).filter((f) => fs.statSync(path.join(pkg, "marks", "source", f)).isFile()).map((f) => f.split(path.sep).join("/"));
    assert.deepEqual(files.filter((f) => !listed.has(f)), []);
    const notice = fs.readFileSync(path.join(pkg, "THIRD-PARTY-MARKS.md"), "utf8");
    for (const owner of new Set(MANIFEST.marks.map((m) => m.owner))) assert.ok(notice.includes(owner), owner);
    assert.ok(JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8")).files.includes("THIRD-PARTY-MARKS.md"));
  });

  test("axe in both themes with marks and motion on, and the node sentences equal the still figure's", async () => {
    for (const theme of ["dark", "light"]) {
      const { page } = await motionPage({ theme });
      await draw(page, [["architecture", `S.animated("architecture")`], ["still", `S.still.architecture`, 40]]);
      await until(page, () => document.querySelector("#fig-architecture .basalt-diagram-pause"));
      const sentences = await page.evaluate(() => ["architecture", "still"].map((k) => [...document.querySelectorAll(`#fig-${k} .basalt-diagram-node`)].map((n) => n.getAttribute("aria-label"))));
      assert.deepEqual(sentences[0], sentences[1]);
      await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
      const require = (await import("node:module")).createRequire(import.meta.url);
      await page.addScriptTag({ content: fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8") });
      // axe's experimental label-content-name-mismatch is left out (DECISIONS 524, as the lead's ruling at 38537513): a card is named by its sentence, which
      // begins with its own visible name (DECISIONS 391), what a speech user says and voice control matches; the rule compares the card's whole visible text in
      // screen order (the kind drawn above the name) and flags the order. The spoken order is kept.
      const violations = await page.evaluate(() => window.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, rules: { "label-content-name-mismatch": { enabled: false } } }).then((r) => r.violations.map((v) => v.id)));
      assert.deepEqual(violations, []);
      await page.close();
    }
  });
});

// Section 7's checks the first draft of this file left out (Neon's finding 8 in round 65's code review), added when the owner lifted the test skip.
describe("section 7's remaining checks", () => {
  test("every motion token is the decision's value", async () => {
    const { page } = await motionPage();
    const seen = await page.evaluate(() => {
      const cs = getComputedStyle(document.documentElement);
      const names = ["duration-diagram-line-min", "duration-diagram-line-max", "duration-diagram-stagger", "duration-diagram-step", "duration-diagram-arrow", "duration-diagram-limit", "duration-diagram-leg-min", "duration-diagram-leg-max", "duration-diagram-rest", "duration-diagram-pause", "duration-diagram-repeat", "speed-diagram-trace", "speed-diagram-packet", "speed-diagram-pulse", "speed-diagram-flow", "size-diagram-bead", "size-diagram-flow"];
      return Object.fromEntries(names.map((n) => [n, parseFloat(cs.getPropertyValue(`--basalt-${n}`))]));
    });
    assert.deepEqual(seen, {
      "duration-diagram-line-min": 400, "duration-diagram-line-max": 900, "duration-diagram-stagger": 220, "duration-diagram-step": 320, "duration-diagram-arrow": 500,
      "duration-diagram-limit": 5000, "duration-diagram-leg-min": 500, "duration-diagram-leg-max": 1100, "duration-diagram-rest": 400, "duration-diagram-pause": 1200,
      "duration-diagram-repeat": 4000, "speed-diagram-trace": 300, "speed-diagram-packet": 250, "speed-diagram-pulse": 120, "speed-diagram-flow": 16,
      "size-diagram-bead": 24, "size-diagram-flow": 12,
    });
  });

  test("a development build warns when a card's words do not say what its mark stands for", async () => {
    const { page, warnings } = await devPage();
    await draw(page, [["arch", `{ ...S.animated("architecture"), nodes: S.animated("architecture").nodes.map((n) => (n.id === "browser" ? { ...n, mark: "temporal" } : n)) }`]]);
    await until(page, () => document.querySelector("#fig-arch .basalt-diagram-svg .basalt-diagram-line"));
    assert.ok(warnings.some((w) => /browser's mark stands for Temporal, and none of its words say so/.test(w)), JSON.stringify(warnings));
  });

  test("a sequence of 40 messages draws, runs and ends inside duration-diagram-limit", async () => {
    const { page } = await motionPage();
    const steps = Array.from({ length: 40 }, (_, k) => ({ from: k % 2 ? "b" : "a", to: k % 2 ? "a" : "b", label: `Message ${k + 1}` }));
    await draw(page, [["forty", JSON.stringify({ type: "sequence", motion: "animated", title: "Forty messages", summary: "Back and forth.", participants: [{ id: "a", name: "A" }, { id: "b", name: "B" }], steps })]]);
    assert.equal(await page.evaluate(() => document.getElementById("fig-forty").dataset.layout), "drawn");
    assert.equal(await page.evaluate(() => document.querySelectorAll("#fig-forty .basalt-diagram-svg .basalt-diagram-edge").length), 40);
    await untilState(page, "forty", "running");
    const end = await page.evaluate(() => Math.max(...document.getElementById("fig-forty").getAnimations({ subtree: true }).map((a) => Number(a.effect.getComputedTiming().endTime))));
    assert.ok(end <= 5000 + 1, `ends at ${end}`);
  });

  test("a trace: the node's lines take the traced ink; the loops rest through it and for duration-diagram-pause after, then start again", async () => {
    const { page } = await motionPage();
    await draw(page, [["architecture", `S.animated("architecture")`]]);
    await untilState(page, "architecture", "running");
    await page.evaluate(() => { for (const a of document.getElementById("fig-architecture").getAnimations({ subtree: true })) if (a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); });
    const moving = () => page.evaluate(() => [...document.querySelectorAll("#fig-architecture .basalt-diagram-flow")].some((x) => getComputedStyle(x).display !== "none" && x.getAnimations({ subtree: true }).some((a) => a.playState === "running")));
    await until(page, () => [...document.querySelectorAll("#fig-architecture .basalt-diagram-flow")].some((x) => getComputedStyle(x).display !== "none"));
    await page.hover("#fig-architecture [data-node='svc']");
    await frames(page, 2);
    const ink = await page.evaluate(() => {
      const f = document.getElementById("fig-architecture");
      const probe = document.createElement("span"); probe.style.color = "var(--basalt-diagram-edge-main)"; f.append(probe); const main = getComputedStyle(probe).color; probe.remove();
      return { main, lit: [...f.querySelectorAll(".basalt-diagram-edge[data-lit] .basalt-diagram-line")].map((p) => getComputedStyle(p).stroke) };
    });
    assert.ok(ink.lit.length > 0 && ink.lit.every((s) => s === ink.main), JSON.stringify(ink));
    assert.equal(await moving(), false, "no flow while traced");
    await page.mouse.move(0, 0);
    await frames(page, 2);
    assert.equal(await moving(), false, "none at once when the trace ends");
    // Half the pause later, still none (a lower bound: a slow machine only makes the timer later).
    await page.waitForTimeout(600);
    assert.equal(await moving(), false, "none half the pause after");
    await until(page, () => [...document.querySelectorAll("#fig-architecture .basalt-diagram-flow")].some((x) => getComputedStyle(x).display !== "none" && x.getAnimations({ subtree: true }).some((a) => a.playState === "running")));
  });

  for (const theme of ["dark", "light"]) {
    test(`forced colours under a saved ${theme} theme: the run's dot is Highlight with a Canvas ring`, async () => {
      const { page } = await motionPage({ theme, forcedColors: "active" });
      await draw(page, [["sequence", `S.animated("sequence")`]]);
      await page.click("#fig-sequence .basalt-diagram-play");
      await until(page, () => { const d = document.querySelector("#fig-sequence .basalt-diagram-packet"); return d && d.style.display !== "none"; });
      const seen = await page.evaluate(() => {
        const sys = (name) => { const s = document.createElement("i"); s.style.color = name; document.body.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };
        const d = getComputedStyle(document.querySelector("#fig-sequence .basalt-diagram-packet"));
        return { fill: d.backgroundColor, ring: [d.boxShadow, d.outlineColor, d.borderTopColor].join(" "), highlight: sys("Highlight"), canvas: sys("Canvas") };
      });
      assert.equal(seen.fill, seen.highlight);
      assert.ok(seen.ring.includes(seen.canvas), `the ring is Canvas: ${seen.ring}`);
    });
  }

  for (const theme of ["dark", "light"]) {
    test(`printed from the ${theme} theme, each card's mark is the form for the ground it prints on, the focal card's too`, async () => {
      const { page } = await motionPage({ theme });
      await draw(page, [["kit", `{ ...S.kit(), nodes: S.kit().nodes.map((n) => (n.id === "github" ? { ...n, focal: true } : n)), legend: { ...S.kit().legend, focal: "The start" } }`]]);
      await page.emulateMedia({ media: "print" });
      const seen = await page.evaluate(() => {
        const c = document.createElement("canvas"); c.width = c.height = 1; const ctx = c.getContext("2d", { willReadFrequently: true });
        const light = (color) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = color; ctx.fillRect(0, 0, 1, 1); const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data; return (r + g + b) / 3 > 128; };
        const ground = (el) => { for (let e = el; e; e = e.parentElement) { const bg = getComputedStyle(e).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(bg)) return bg; } return "white"; };
        const url = (v) => v.trim().replace(/^url\(["']?|["']?\)$/g, "").replace(/\\([0-9a-fA-F]{1,6}) ?/g, (_, h) => String.fromCodePoint(parseInt(h, 16))).replace(/\\(.)/g, "$1");
        return [...document.querySelectorAll("#fig-kit .basalt-diagram-node[data-mark]")].map((n) => {
          const m = n.querySelector(".basalt-diagram-mark"); const cs = getComputedStyle(m);
          const onLight = url(cs.getPropertyValue("--_ml")), onDark = url(cs.getPropertyValue("--_md") || cs.getPropertyValue("--_ml"));
          const want = light(ground(n)) ? onLight : onDark;
          return { id: n.dataset.node, right: url(cs.backgroundImage) === want };
        });
      });
      assert.equal(seen.length, 9);
      assert.deepEqual(seen.filter((s) => !s.right).map((s) => s.id), []);
    });
  }
});

// The checks round 66's PR listed as not yet written (Neon's item 7 of round 65's code review), added in batch A of the backlog (DECISIONS 301).
describe("section 7's checks, batch A", () => {
  /** Finishes every finite animation running on a figure, frame by frame, `n` times, calling `look` after each frame. */
  const runOut = async (page, key, n, look) => {
    for (let k = 0; k < n; k++) {
      await page.evaluate((key) => { for (const a of document.getElementById(`fig-${key}`).getAnimations({ subtree: true })) if (a.playState === "running" && a.effect?.getComputedTiming().iterations !== Infinity) a.finish(); }, key);
      await frames(page, 1);
      await look?.();
    }
  };
  const settleNow = (page, key) => page.evaluate((key) => { const f = document.getElementById(`fig-${key}`); f.setAttribute("data-entrance", "done"); f.dispatchEvent(new Event("basalt-diagram-settle")); }, key);

  test("with a packet in flight, one send waits and a second is dropped: two messages go, each to the last stop, then nothing", async () => {
    const { page } = await motionPage();
    const spec = (send) => `{ ...S.animated("dataFlow"), packet: { path: ["send", "append", "row", "hear", "see"], send: ${send} } }`;
    await draw(page, [["send", spec(0)]]);
    await until(page, () => document.querySelector("#fig-send .basalt-diagram-pause") || document.querySelector("#fig-send").getAttribute("data-entrance"));
    await settleNow(page, "send");
    await frames(page, 2);
    const dotShown = () => page.evaluate(() => { const d = document.querySelector("#fig-send .basalt-diagram-packet"); return Boolean(d && getComputedStyle(d).display !== "none"); });
    // The first render sends none.
    assert.equal(await dotShown(), false);
    await draw(page, [["send", spec(1)]]);
    await until(page, () => { const d = document.querySelector("#fig-send .basalt-diagram-packet"); return d && getComputedStyle(d).display !== "none"; });
    // Two more sends while the first dot flies: the first of them waits, the second is dropped.
    await draw(page, [["send", spec(2)]]);
    await draw(page, [["send", spec(3)]]);
    // Count the messages that land: the last stop lifts once a message. The legs, the rests and the fades are animations on the figure, run out here.
    let landed = 0, lit = false, quiet = 0;
    await runOut(page, "send", 400, async () => {
      const now = await page.evaluate(() => document.querySelector("#fig-send [data-node='see']").hasAttribute("data-arrival"));
      if (now && !lit) landed++;
      lit = now;
      const busy = await page.evaluate(() => document.getElementById("fig-send").getAnimations({ subtree: true }).some((a) => a.playState === "running"));
      quiet = busy || (await dotShown()) ? 0 : quiet + 1;
    });
    assert.equal(landed, 2, "the first message and the one that waited");
    assert.ok(quiet > 10, "and then nothing moves");
    // A later send, with nothing in flight, goes at once.
    await draw(page, [["send", spec(4)]]);
    await until(page, () => { const d = document.querySelector("#fig-send .basalt-diagram-packet"); return d && getComputedStyle(d).display !== "none"; });
  });

  test("a flow line's cuts stop space-1 short of its head; a flow line with under 48px showing has none, one with more has them", async () => {
    const { page } = await motionPage();
    // A stream into the card below (a 48px row gap: 40px of it shows past the head) and one into the card beside (a 64px column gap: 56px shows).
    await draw(page, [["short", JSON.stringify({ type: "architecture", motion: "animated", title: "Streams", summary: "Two streams.", nodes: [
      { id: "a", name: "A", kind: "part", col: 1, row: 1 }, { id: "b", name: "B", kind: "part", col: 2, row: 1 }, { id: "c", name: "C", kind: "part", col: 1, row: 2 }],
      edges: [{ from: "a", to: "b", flow: true }, { from: "a", to: "c", flow: true }] })], ["architecture", `S.animated("architecture")`, 80]]);
    for (const key of ["short", "architecture"]) await settleNow(page, key);
    await until(page, () => [...document.querySelectorAll("#fig-short .basalt-diagram-flow, #fig-architecture .basalt-diagram-flow")].filter((x) => getComputedStyle(x).display !== "none").length >= 2);
    await frames(page, 4);
    const seen = await page.evaluate(() => [...document.querySelectorAll("figure")].flatMap((f) => [...f.querySelectorAll(".basalt-diagram-svg .basalt-diagram-edge")].map((g) => {
      const i = g.dataset.edge;
      const line = g.querySelector(".basalt-diagram-line"), tip = g.querySelector(".basalt-diagram-tip");
      const nums = (d) => d.match(/-?[\d.]+/g).map(Number);
      const t = nums(tip.getAttribute("d"));
      const tipAt = { x: t[0], y: t[1] };
      // The line's path stops under its head, 7 short of the tip (size-diagram-head less 1): what shows of it runs to the head's base, 8 short.
      const len = line.getTotalLength();
      // Its flow overlay, if it has one shown: the overlay's path starts where the line does.
      const start = nums(line.getAttribute("d"));
      const flow = [...f.querySelectorAll(".basalt-diagram-flow")].find((x) => { const p = nums(x.querySelector("path").getAttribute("d")); return Math.hypot(p[0] - start[0], p[1] - start[1]) < 1 && getComputedStyle(x).display !== "none"; });
      let cutEnd = null;
      if (flow) { const p = nums(flow.querySelector("path").getAttribute("d")); cutEnd = { x: p.at(-2), y: p.at(-1) }; }
      return { fig: f.id, from: g.dataset.from, to: g.dataset.to, visible: len - 1, on: [...f.querySelectorAll(`.basalt-diagram-label[data-edge="${i}"][data-on]`)].map((x) => x.getBoundingClientRect().width), tip: tipAt, cutEnd };
    })));
    const short = seen.find((s) => s.fig === "fig-short" && s.to === "c"), long = seen.find((s) => s.fig === "fig-short" && s.to === "b");
    assert.ok(short.visible < 48 && short.on.length === 0, JSON.stringify(short));
    assert.equal(short.cutEnd, null, "under 48px showing: solid");
    assert.ok(long.visible >= 48 && long.cutEnd, JSON.stringify(long));
    const cut = seen.filter((s) => s.cutEnd);
    assert.ok(cut.length >= 2, JSON.stringify(seen));
    for (const s of cut) {
      // The head is size-diagram-head (8) long: its base is 8 from the tip, and the cuts end at least space-1 (4) before it.
      const fromTip = Math.hypot(s.cutEnd.x - s.tip.x, s.cutEnd.y - s.tip.y);
      assert.ok(fromTip >= 8 + 4 - 0.5, `${s.fig} ${s.from} to ${s.to}: the cuts end ${fromTip.toFixed(1)} from the tip`);
      // And a line that flows shows at least 48px (its plates taken off).
      assert.ok(s.visible - s.on.reduce((a, b) => a + b, 0) >= 48, `${s.fig} ${s.from} to ${s.to} flows with ${s.visible}px showing`);
    }
  });

  test("the data flow's, the flowchart's and the schema's totals are the decision's (1.3): 2.0s, 2.4s and 2.66s to the last line, 0.14s more at most to the last head", async () => {
    const { page } = await motionPage();
    const want = { dataFlow: 2000, flowchart: 2400, schema: 2660 };
    for (const key of Object.keys(want)) {
      await draw(page, [[key, `S.animated("${key}")`]]);
      await untilState(page, key, "running");
      const t = await page.evaluate((key) => {
        const f = document.getElementById(`fig-${key}`);
        const end = (a) => Number(a.effect.getComputedTiming().endTime);
        // Each line's reveal is the first path of its own mask (as the architecture's total above reads it); its head fades in on the elements after.
        const lines = [...f.querySelectorAll(".basalt-diagram-motion-defs mask")].map((m) => end(m.querySelector("path").getAnimations()[0]));
        return { lines: Math.max(...lines), all: Math.max(...f.getAnimations({ subtree: true }).filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map(end)) };
      }, key);
      assert.ok(Math.abs(t.lines - want[key]) <= 50, `${key}: the last line ends at ${t.lines}`);
      assert.ok(t.all - t.lines <= 140 + 1, `${key}: the last head ends ${t.all - t.lines}ms after it`);
    }
  });

  for (const [theme, scheme] of [["light", "dark"], ["dark", "light"]]) {
    test(`more contrast under a ${theme} theme chosen with the toggle (the system ${scheme}): a card's arrival rim is the theme's primary ink, not a traced neighbour's`, async () => {
      const { page } = await motionPage({ theme, colorScheme: scheme, contrast: "more" });
      await draw(page, [["architecture", `S.animated("architecture")`]]);
      const seen = await page.evaluate(() => {
        const f = document.getElementById("fig-architecture");
        const n = f.querySelector("[data-node='alb']");
        n.style.transition = "none";
        n.setAttribute("data-arrival", "");
        const rim = getComputedStyle(n).borderTopColor;
        const probe = (v) => { const s = document.createElement("span"); s.style.color = v; f.append(s); const c = getComputedStyle(s).color; s.remove(); return c; };
        const near = f.querySelector(".basalt-diagram-node:not([data-focal]):not([data-node='alb'])");
        near.style.transition = "none";
        near.setAttribute("data-near", "");
        const traced = getComputedStyle(near).borderTopColor;
        // Luminance of the rim, read through a canvas, so an oklch() value compares as a colour.
        const c = document.createElement("canvas"); c.width = c.height = 1; const ctx = c.getContext("2d", { willReadFrequently: true });
        ctx.fillStyle = rim; ctx.fillRect(0, 0, 1, 1); const [r, g, b] = ctx.getImageData(0, 0, 1, 1).data;
        return { rim, primary: probe("var(--basalt-text-primary)"), traced, light: (r + g + b) / 3 > 128, system: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light", more: matchMedia("(prefers-contrast: more)").matches };
      });
      assert.equal(seen.system, scheme);
      assert.ok(seen.more);
      assert.equal(seen.rim, seen.primary);
      assert.notEqual(seen.rim, seen.traced);
      // The theme's own primary ink: light on the dark theme, dark on the light one, whatever the system says.
      assert.equal(seen.light, theme === "dark");
    });
  }

  test("the fit rule counts a mark's padding: a card whose widest word is its name, with a mark and no kind, is drawn from space-6 a column later", async () => {
    const { page } = await motionPage();
    const word = "Supercalifragilisticexpialidocious";
    const spec = (mark) => JSON.stringify({ type: "architecture", title: "Wide", summary: "A wide name.", nodes: [{ id: "a", name: word, col: 1, row: 1, ...(mark ? { mark: "aws-s3-bucket" } : {}) }, ...["b", "c", "d"].map((id, k) => ({ id, name: id.toUpperCase(), col: k + 2, row: 1 }))], edges: [{ from: "a", to: "b" }] });
    await page.addStyleTag({ content: "#root{max-width:none;width:var(--w)}" });
    const first = async (mark) => {
      await draw(page, [["wide", spec(mark)]]);
      let lo = 640, hi = 1400;
      const drawnAt = async (w) => { await page.evaluate((w) => document.getElementById("root").style.setProperty("--w", `${w}px`), w); await frames(page, 3); return (await page.getAttribute("#fig-wide", "data-layout")) === "drawn"; };
      assert.ok(await drawnAt(hi) && !(await drawnAt(lo)));
      while (hi - lo > 1) { const mid = (lo + hi) >> 1; if (await drawnAt(mid)) hi = mid; else lo = mid; }
      return hi;
    };
    const plain = await first(false), marked = await first(true);
    // Four columns, each track at least the widest word: the name's space-6 (24) seat is in every track's minimum.
    assert.ok(Math.abs(marked - plain - 4 * 24) <= 4, `drawn from ${plain} without the mark and ${marked} with it`);
    // At its first drawn width, the name keeps clear of the mark.
    const clear = await page.evaluate(() => {
      const n = document.querySelector("#fig-wide [data-node='a']"), m = n.querySelector(".basalt-diagram-mark").getBoundingClientRect();
      const range = document.createRange(); range.selectNodeContents(n.querySelector(".basalt-diagram-name"));
      return [...range.getClientRects()].every((r) => r.right <= m.left || r.left >= m.right || r.bottom <= m.top || r.top >= m.bottom);
    });
    assert.ok(clear);
  });

  test("the motion code fails to load: the figure settles, every line whole as still, with no motion control and no error", async () => {
    // An app's own build, split: the motion module is a chunk of its own, loaded on demand, which this page cannot fetch.
    const built = await (await import("esbuild")).build({
      stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import { flushSync } from "react-dom"; import * as B from "./dist/index.js"; ${HOST}`, resolveDir: pkg, loader: "tsx" },
      bundle: true, format: "esm", splitting: true, outdir: path.join(pkg, ".motion-fail"), write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"production"' },
      entryNames: "main", chunkNames: "[name]-[hash]",
    });
    const files = new Map(built.outputFiles.map((f) => [`/${path.basename(f.path)}`, f.text]));
    const motion = [...files.keys()].filter((name) => name !== "/main.js" && files.get(name).includes("Play the run"));
    assert.equal(motion.length, 1, `the motion code is one chunk: ${[...files.keys()].join(", ")}`);
    const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
    let refused = 0;
    await page.route("http://basalt.test/**", (route) => {
      const name = new URL(route.request().url()).pathname;
      if (name === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><html data-theme="dark"><head><style>${css}${FONTS}${PAGE}</style></head><body><div id="root"></div><script type="module" src="/main.js"></script></body></html>` });
      if (motion.includes(name)) { refused++; return route.abort("failed"); }
      if (files.has(name)) return route.fulfill({ contentType: "text/javascript", body: files.get(name) });
      return route.fulfill({ status: 404, body: "" });
    });
    await page.goto("http://basalt.test/");
    await page.waitForFunction(() => typeof window.__set === "function");
    await draw(page, [["architecture", `S.animated("architecture")`], ["dataFlow", `S.animated("dataFlow")`, 80]]);
    await until(page, () => ["architecture", "dataFlow"].every((k) => document.getElementById(`fig-${k}`)?.getAttribute("data-entrance") === "done"));
    await frames(page, 4);
    assert.ok(refused >= 1, "the motion chunk was asked for and refused");
    const seen = await page.evaluate(() => [...document.querySelectorAll("figure")].map((f) => ({
      edges: getComputedStyle(f.querySelector(".basalt-diagram-edges")).visibility,
      masked: f.querySelectorAll(".basalt-diagram-edge[mask], .basalt-diagram-motion-defs").length,
      parts: f.querySelectorAll(".basalt-diagram-flow, .basalt-diagram-bead, .basalt-diagram-packet, .basalt-diagram-play, .basalt-diagram-pause").length,
      // "View as list" alone of the motion's concern: "Expand" (DECISIONS 310, 9.1) is every figure's and is not counted.
      foot: f.querySelectorAll(".basalt-diagram-foot > :not(.basalt-diagram-expand)").length,
      lines: f.querySelectorAll(".basalt-diagram-svg .basalt-diagram-line").length,
      animations: f.getAnimations({ subtree: true }).length,
    })));
    for (const s of seen) assert.deepEqual({ ...s, lines: s.lines > 0 }, { edges: "visible", masked: 0, parts: 0, foot: 1, lines: true, animations: 0 });

    // A figure that mounts hidden (an unselected tab, a closed disclosure) is not measured and has no entrance when the load fails. Shown later, its
    // lines are drawn then, and settled in that frame: never left pending behind a module that will not come (Neon's blocking finding 2 on #126).
    const hide = await page.addStyleTag({ content: "#root > div > div:nth-child(3) { display: none; }" });
    await draw(page, [["architecture", `S.animated("architecture")`], ["dataFlow", `S.animated("dataFlow")`, 80], ["late", `S.animated("architecture")`, 80]]);
    await until(page, () => document.getElementById("fig-late") !== null);
    // The browser keeps the failed module: the hidden figure's import is refused without a second request. Give it a moment to reject.
    await page.waitForTimeout(300);
    assert.deepEqual(await page.evaluate(() => { const f = document.getElementById("fig-late"); return { entrance: f.getAttribute("data-entrance"), measured: f.hasAttribute("data-measured") }; }), { entrance: null, measured: false }, "hidden: not measured, no entrance");
    await hide.evaluate((s) => s.remove());
    await until(page, () => document.querySelector("#fig-late .basalt-diagram-edges"));
    await frames(page, 4);
    const shown = await page.evaluate(() => { const f = document.getElementById("fig-late"); return { entrance: f.getAttribute("data-entrance"), edges: getComputedStyle(f.querySelector(".basalt-diagram-edges")).visibility, lines: f.querySelectorAll(".basalt-diagram-svg .basalt-diagram-line").length > 0, parts: f.querySelectorAll(".basalt-diagram-play, .basalt-diagram-pause").length }; });
    assert.deepEqual(shown, { entrance: "done", edges: "visible", lines: true, parts: 0 });
    assert.deepEqual(errors, []);
    await page.close();
  });
});
