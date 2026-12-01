// Basalt geometry and placement contract for the HTML skill and review hub (geometry council decision §1 & §7; DECISIONS 511–514;
// owner answers 1(a) capped, 2(a) side by side, 3(a) closed). Written from the rules table and C1–C10 checks before PR 2 merges; NOT run
// while tests are paused (DECISIONS 359).
//
// How to enable once PR 2 merges:
//   - Run with `BASALT_GEOMETRY_ENABLE=2 node --test tools/html-skill/test/geometry.test.mjs` (or `BASALT_GEOMETRY_ENABLE=all`),
//     and remove the `waitsOn(...)` option on each test once geometry PR 2 is on main.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, describe, test } from "node:test";
import { fileURLToPath, pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { buildPage } from "../../review-hub/src/page.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(here, "..", "..", "..");
const testingUrl = pathToFileURL(path.join(repoRoot, "packages", "react", "dist", "testing", "index.js")).href;

const {
  GEOMETRY_TOLERANCES,
  checkGeometry,
  measureGeometry,
  measureTouchFloor,
} = await import(testingUrl);

const ENABLED = new Set(
  (process.env.BASALT_GEOMETRY_ENABLE ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean),
);
const waitsOn = (pr, what) =>
  ENABLED.has("all") || ENABLED.has(String(pr))
    ? {}
    : { skip: `waits on geometry PR ${pr} (${what}); enable with BASALT_GEOMETRY_ENABLE=${pr} or remove waitsOn after PR ${pr} merges` };

let browser;
async function getBrowser() {
  browser ??= await chromium.launch(launchOptions());
  return browser;
}
after(async () => { await browser?.close(); });

/** Route composed HTML on a fake HTTPS origin; asserts zero pageerrors and non-empty rendered content. */
async function loadHtml(page, html, { theme = "dark" } = {}) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  await page.route("https://basalt.test/**", (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
  );
  await page.goto("https://basalt.test/", { waitUntil: "networkidle" });
  await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  assert.deepEqual(errors, [], `HTML fixture threw pageerror(s): ${errors.join("; ")}`);
  const bodyChildren = await page.evaluate(() => document.body.childElementCount);
  assert.ok(bodyChildren > 0, "HTML fixture must render non-empty content");
}

/** Composed HTML-skill specimen exercising C1–C9 across `.pair`, `.dlist`, plain & typed tables, `.table-group`, `.card`, and compact density. */
function skillSpecimenHtml() {
  const body = `
<title>HTML skill geometry specimen</title>
<main class="page" id="page-row">
  <div class="stack" data-geometry-stack="" data-geometry-density="">
    <h1 class="pair" id="pair-heading">Release geometry <span class="badge" data-status="warning">In review</span></h1>

    <div class="pair" id="pair-badges">
      <span class="badge" data-status="success">Healthy</span>
      <span class="badge">Production</span>
    </div>

    <div class="pair" id="pair-controls">
      <button class="btn" data-variant="ghost" data-icon-only type="button" aria-label="Copy link"><span data-glyph="copy"></span></button>
      <button class="btn" type="button">Export</button>
    </div>

    <section class="section" aria-label="Tracks">
      <dl class="dlist" id="status-board" data-geometry-track-group="board" aria-label="Steps by when">
        <div><dt><span class="status" data-status="pending">Next</span></dt><dd>Rebuild the daily table from the snapshot.</dd></div>
        <div><dt><span class="status" data-status="neutral">With the scheduler, once the nightly job lands</span></dt><dd>Publish the fresh summary before morning.</dd></div>
        <div><dt><span class="status" data-status="success">Done</span></dt><dd>Archive the previous week.</dd></div>
      </dl>

      <dl class="dlist" id="plain-dlist" data-geometry-track-group="board" aria-label="Report facts">
        <div><dt>Window</dt><dd>Nov 16 to Nov 29</dd></div>
        <div><dt>Schedule</dt><dd>04:10 local time</dd></div>
        <div><dt>Owner</dt><dd>Nightly builder</dd></div>
      </dl>
    </section>

    <section class="section" aria-label="Untyped plain table">
      <div class="panel table-wrap" id="plain-table-wrap" role="region" aria-label="Plain notes" tabindex="0">
        <table id="plain-table">
          <thead><tr><th scope="col">Topic</th><th scope="col">Note</th></tr></thead>
          <tbody>
            <tr>
              <th scope="row"><span class="table-call"><span class="table-call-main">Long lead sessions</span><span class="table-call-detail">31,204 replies across the window, mostly shell checks.</span></span></th>
              <td>A plain table without a colgroup is a wrap table: every body cell takes the row's padding and aligns to the top.</td>
            </tr>
            <tr>
              <th scope="row">Short row</th>
              <td>One line.</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="section" aria-label="Typed wrap table">
      <div class="panel table-wrap" id="wrap-table-wrap" role="region" aria-label="Pull requests" tabindex="0">
        <table id="wrap-table" data-fixed data-pinned="1" data-wraps>
          <colgroup>
            <col data-type="text">
            <col data-type="status">
            <col data-type="action">
            <col data-type="action" style="width: 104px">
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Change</th>
              <th scope="col">State</th>
              <th scope="col" class="row-actions"><span class="visually-hidden">Copy link</span></th>
              <th scope="col" data-numeric><span class="visually-hidden">Open</span></th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row" data-wrap data-geometry-prose="">
                <span class="table-call">
                  <span class="table-call-main">Palettes and contrast checks</span>
                  <span class="table-call-detail">Six review passes; the final two found nothing blocking and the picture review is waiting.</span>
                </span>
              </th>
              <td><span class="badge" data-status="warning">In review</span></td>
              <td class="row-actions"><button class="btn" data-variant="ghost" data-size="sm" data-icon-only type="button" aria-label="Copy link to Palettes"><span data-glyph="copy"></span></button></td>
              <td data-numeric><button class="btn" data-variant="ghost" data-size="sm" type="button">Open<span class="visually-hidden"> Palettes</span></button></td>
            </tr>
            <tr>
              <th scope="row" data-wrap><span class="table-call"><span class="table-call-main">Calendar field</span></span></th>
              <td><span class="badge" data-status="success">Merged</span></td>
              <td class="row-actions"><button class="btn" data-variant="ghost" data-size="sm" data-icon-only type="button" aria-label="Copy link to Calendar"><span data-glyph="copy"></span></button></td>
              <td data-numeric><button class="btn" data-variant="ghost" data-size="sm" type="button">Open<span class="visually-hidden"> Calendar</span></button></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="section" aria-label="Typed non-wrap TableCall">
      <div class="panel table-wrap" id="non-wrap-table-wrap" data-no-text role="region" aria-label="Fixed jobs" tabindex="0">
        <table id="non-wrap-table" data-fixed data-pinned="1">
          <colgroup>
            <col data-type="name" data-rest>
            <col data-type="number">
          </colgroup>
          <thead><tr><th scope="col">Job</th><th scope="col" data-numeric>Duration</th></tr></thead>
          <tbody>
            <tr>
              <th scope="row"><span class="table-call"><span class="table-call-main">nightly-snapshot</span><span class="table-call-detail">Runs at 04:10</span></span></th>
              <td data-numeric>5m 12s</td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>

    <section class="section" aria-label="Table groups">
      <div class="table-group" id="same-schema-group">
        <div class="panel table-wrap" data-no-text role="region" aria-label="By project" tabindex="0">
          <table data-fixed data-pinned="1">
            <colgroup>
              <col data-type="name" data-rest>
              <col data-type="number" style="width: 128px">
              <col data-type="number">
            </colgroup>
            <thead><tr><th scope="col">Project</th><th scope="col" data-numeric>Last 14 days</th><th scope="col" data-numeric>All dates</th></tr></thead>
            <tbody>
              <tr><th scope="row">Orchard</th><td data-numeric>19.41 B</td><td data-numeric>28.91 B</td></tr>
              <tr><th scope="row">Harbor</th><td data-numeric>2.52 B</td><td data-numeric>2.52 B</td></tr>
            </tbody>
          </table>
        </div>
        <div class="panel table-wrap" data-no-text role="region" aria-label="By model" tabindex="0">
          <table data-fixed data-pinned="1">
            <colgroup>
              <col data-type="name" data-rest>
              <col data-type="number" style="width: 128px">
              <col data-type="number">
            </colgroup>
            <thead><tr><th scope="col">Model</th><th scope="col" data-numeric>Tokens</th><th scope="col" data-numeric>Share</th></tr></thead>
            <tbody>
              <tr><th scope="row">Builder 5</th><td data-numeric>18.42 B</td><td data-numeric>67.3%</td></tr>
              <tr><th scope="row">Decider 5</th><td data-numeric>2.97 B</td><td data-numeric>10.9%</td></tr>
            </tbody>
          </table>
        </div>
      </div>

      <div class="table-group" id="unlike-schema-group" data-shared-slots="0">
        <div class="panel table-wrap" data-no-text role="region" aria-label="Counts A" tabindex="0">
          <table data-fixed data-pinned="1">
            <colgroup>
              <col data-type="name" data-rest>
              <col data-type="number">
              <col data-type="number">
            </colgroup>
            <thead><tr><th scope="col">Cluster</th><th scope="col" data-numeric>Nodes</th><th scope="col" data-numeric>Active</th></tr></thead>
            <tbody><tr><th scope="row">East</th><td data-numeric>12</td><td data-numeric>12</td></tr></tbody>
          </table>
        </div>
        <div class="panel table-wrap" data-no-text role="region" aria-label="Counts B" tabindex="0">
          <table data-fixed data-pinned="1">
            <colgroup>
              <col data-type="name" data-rest>
              <col data-type="status">
              <col data-type="number">
            </colgroup>
            <thead><tr><th scope="col">Region</th><th scope="col">State</th><th scope="col" data-numeric>Jobs</th></tr></thead>
            <tbody><tr><th scope="row">West</th><td><span class="status" data-status="success">Ready</span></td><td data-numeric>8</td></tr></tbody>
          </table>
        </div>
      </div>
    </section>

    <section class="section" aria-label="Card with flat table and trailing icon seat">
      <div class="card" id="card-with-flat-table" style="max-width: 40rem">
        <div class="stack">
          <h3 class="pair" data-geometry-edge="head">Nightly report <span class="badge" data-status="neutral">Paused</span></h3>
          <form class="stack">
            <div class="field"><label class="label" for="report-name">Name</label><input class="input" id="report-name" value="Nightly report"></div>
          </form>
          <div class="table-wrap" data-flat data-no-text role="region" aria-label="Recent runs" tabindex="0">
            <table data-fixed data-pinned="1">
              <colgroup>
                <col data-type="name" data-rest>
                <col data-type="date">
                <col data-type="status">
                <col data-type="number">
                <col data-type="action">
              </colgroup>
              <thead><tr><th scope="col">Run</th><th scope="col">Started</th><th scope="col">Result</th><th scope="col" data-numeric>Took</th><th scope="col" class="row-actions"><span class="visually-hidden">Copy</span></th></tr></thead>
              <tbody>
                <tr>
                  <th scope="row">build-0141</th>
                  <td>Nov 29, 04:10</td>
                  <td><span class="status" data-status="success">Done</span></td>
                  <td data-numeric>5m 12s</td>
                  <td class="row-actions"><button class="btn" data-variant="ghost" data-size="sm" data-icon-only type="button" aria-label="Copy build-0141"><span data-glyph="copy"></span></button></td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </section>
  </div>
</main>
`;
  return compose(body, { fonts: true }).html;
}

/**
 * Build a valid 3-question review-hub page through `tools/review-hub/src/page.mjs` and `compose`:
 * - section kinds are strictly `"question"` and `"fyi"`;
 * - asks live on `section.question`, options use `{ label, recommended?: true }`;
 * - first `"fyi"` holds the open `status-board` decision table; remaining `"fyi"`s render as closed disclosure bands.
 */
function reviewHubHtml() {
  const hubSrc = path.join(repoRoot, "tools", "review-hub", "src");
  const client = fs.readFileSync(path.join(hubSrc, "client.js"), "utf8");
  const css = fs.readFileSync(path.join(hubSrc, "hub.css"), "utf8");
  const manifest = {
    title: "Release audit",
    lead: "Nov 16 to 29, 2026, from each runner's log. Numbers only.",
    figures: [
      { label: "Tokens", value: "27.36 B", note: "91% from cache" },
      { label: "Fix passes", value: "74", note: "Four times the week before" },
      { label: "Run hours", value: "612", note: "45% fewer per pull request" },
    ],
    sections: [
      {
        id: "home",
        kind: "question",
        title: "Where the nightly report lives",
        question: "Where should the nightly report code live?",
        ask: [{
          type: "radio",
          options: [
            { label: "In the tools repository, next to the scheduler.", recommended: true },
            { label: "In the operations repository." },
            { label: "In this repository for now." },
          ],
        }],
      },
      {
        id: "scope",
        kind: "question",
        title: "Which folders count",
        question: "Count only sessions inside the two work folders?",
        ask: [{
          type: "radio",
          options: [
            { label: "Yes, and check the repository owner.", recommended: true },
            { label: "Also count older copies." },
          ],
        }],
      },
      {
        id: "first",
        kind: "question",
        title: "Which changes to try first",
        question: "Tick the rules to enable first.",
        ask: [{
          type: "checkbox",
          options: [
            { label: "A fix pass starts a new thread with one brief." },
            { label: "A lead lasts one round." },
            { label: "Enforce the review limit." },
          ],
        }],
      },
      {
        id: "ranked",
        kind: "fyi",
        title: "Ranked improvements",
        blocks: [{
          type: "status-board",
          label: "Ranked improvements",
          columns: [
            { head: "Change", type: "text" },
            { head: "Expected saving", type: "status" },
          ],
          rows: [
            ["A fix pass starts a new thread with one brief that joins every open finding", { status: "success", text: "Up to 4.1 B" }],
            ["A lead lasts one round; shell work becomes one script call", { status: "success", text: "3.6 B" }],
          ],
        }],
      },
      {
        id: "totals",
        kind: "fyi",
        title: "Totals, counted once",
        summary: "2 tables · 27.36 B tokens",
        blocks: [{
          type: "status-board",
          label: "By project",
          columns: [
            { head: "Project", type: "name" },
            { head: "Last 14 days", type: "number" },
            { head: "All dates", type: "number" },
          ],
          rows: [
            ["Orchard", "19.41 B", "28.91 B"],
            ["Harbor", "2.52 B", "2.52 B"],
          ],
        }],
      },
    ],
  };
  const built = buildPage(manifest, { baseDir: hubSrc, client, css });
  return compose(built.body, { fonts: true }).html;
}

describe("shared geometry helper wiring (PR 4)", () => {
  test("HTML skill suite imports the exact shared checkGeometry module from packages/react/dist/testing", () => {
    assert.equal(typeof checkGeometry, "function");
    assert.equal(typeof measureGeometry, "function");
    assert.equal(typeof measureTouchFloor, "function");
    assert.equal(GEOMETRY_TOLERANCES.pairGap, 8);
    assert.equal(GEOMETRY_TOLERANCES.closedHeightRef.desktop, 2700);
    assert.equal(GEOMETRY_TOLERANCES.closedHeightRef.phone, 4220);
  });
});

describe("C1: HTML skill pairs (waits on PR 2)", () => {
  test("core .pair owns the 8 ± 0.5 gap via flex/grid with no child margin or inline whitespace node", waitsOn(2, "HTML skill core .pair"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, skillSpecimenHtml(), { theme: run.theme }),
      checks: ["C1"],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });

  test("C1 negative controls: 8px margin-only pair and 8px whitespace-separated inline pair both fail independently", waitsOn(2, "HTML skill core .pair"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      const html = compose(`
        <main class="page">
          <div id="margin-only" data-geometry-pair="" style="display:flex;gap:0;align-items:center">
            <span class="badge" data-status="success">Ready</span>
            <span class="badge" style="margin-inline-start:8px">Prod</span>
          </div>
          <p id="ws-only" data-geometry-pair="" style="word-spacing:5px">
            <span style="display:inline-block">Worker</span> <span style="display:inline-block">Ready</span>
          </p>
        </main>
      `, { fonts: true }).html;
      await loadHtml(page, html, { theme: "dark" });
      const mRes = await measureGeometry(page, { checks: ["C1"], pairs: ["#margin-only"], skipRaster: true });
      assert.equal(mRes.ok, false, "8px margin-only pair must fail C1");
      const wRes = await measureGeometry(page, { checks: ["C1"], pairs: ["#ws-only"], skipRaster: true });
      assert.equal(wRes.ok, false, "whitespace-only text node must fail C1 independently");
      assert.ok(wRes.failures.some((f) => f.message.includes("whitespace-only")));
    } finally {
      await ctx.close();
    }
  });
});

describe("C2: HTML skill tracks and status-labelled dlist (waits on PR 2)", () => {
  test("status-labelled .dlist and plain .dlist share 176px value edge (merged over defaults), 16px grid gap, >= 16 text gap, line-1 ::before mark, and 2 ± 0.5 stacked gap", waitsOn(2, "HTML skill status as dlist label"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, skillSpecimenHtml(), { theme: run.theme }),
      checks: ["C2"],
      tracks: [
        { selector: "#status-board", group: "board", expectedValueEdge: 176 },
        { selector: "#plain-dlist", group: "board", expectedValueEdge: 176 },
      ],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });
});

describe("C3 & C4: plain table and typed wrap still-table clearance, controlled 2x raster per density, and first-line alignment (waits on PR 2)", () => {
  test("untyped plain table and typed wrap table pass C3 line-box clearance, 2x raster ink floors across default (40 -> >=10), compact (32 -> >=8), and touch (44 -> >=12), and C4 spread <= 1 + floor centre", waitsOn(2, "HTML skill table padding and first-line alignment"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, skillSpecimenHtml(), { theme: run.theme }),
      checks: ["C3", "C4"],
      proseCell: "[data-geometry-prose]",
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
    assert.ok(res.report.inkClearance.some((r) => r.density === "default" && r.topInk >= 10 && r.bottomInk >= 10), "default 2x raster verified");
    assert.ok(res.report.inkClearance.some((r) => r.density === "comfortable" && r.topInk >= 12 && r.bottomInk >= 12), "44px touch 2x raster verified");

    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadHtml(page, skillSpecimenHtml(), { theme: "dark" });
      await page.evaluate(() => {
        document.getElementById("wrap-table-wrap")?.setAttribute("data-row-density", "compact");
      });
      const compact = await measureGeometry(page, { checks: ["C3", "C4"], proseCell: "#wrap-table [data-geometry-prose]" });
      assert.ok(compact.ok, JSON.stringify(compact.failures, null, 2));
      const reading = compact.report.inkClearance.find((r) => r.density === "compact");
      assert.ok(reading && reading.topInk >= 8 && reading.bottomInk >= 8, "compact 2x raster verified");
    } finally {
      await ctx.close();
    }
  });
});

describe("C5 & C6: typed still-table columns, 1(a) cap, and WCAG 1.4.12 fit (waits on PR 2)", () => {
  test("typed still-tables pass fixed layout, expanded col spans, 1 remainder, <= 1 wrap column, tabular end-aligned numbers, 1(a) cap, and WCAG 1.4.12 fit including 56px icon seat and text-button insets", waitsOn(2, "HTML skill still-table column types and 1(a) cap"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, skillSpecimenHtml(), { theme: run.theme }),
      checks: ["C5", "C6"],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });
});

describe("C7: .table-group (waits on PR 2)", () => {
  test("same-schema .table-group shares width and every slot (± 0.5); unlike-schema group shares actual name start under one shared 1(a) cap", waitsOn(2, "HTML skill .table-group"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, skillSpecimenHtml(), { theme: run.theme }),
      checks: ["C7"],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });
});

describe("C8: content edge, scrollable flat table in .card, and trailing zero-inset seat (waits on PR 2)", () => {
  test(".card heading, .field label and flat table first cell sit at 20 ± 0.5 from inner rim, thead reaches rim (including phone scroll end), and trailing 56px icon seat keeps 0 inset", waitsOn(2, "HTML skill flat table bleed in .card and --basalt-content-inset"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, skillSpecimenHtml(), { theme: run.theme }),
      checks: ["C8"],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });
});

describe("C9: compact density invariance and three 44px floor cases across both themes (waits on PR 2)", () => {
  test("compact vs default keeps start edges, insets, column edges, value edges, and pair/track/group gaps within Δ 0 ± 0.5, and enforces exact >= 44px at 390 coarse, 390 fine and 1440 coarse", waitsOn(2, "HTML skill coordinated density and 44px floor"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, skillSpecimenHtml(), { theme: run.theme }),
      checks: ["C9"],
      density: {
        regions: ["[data-geometry-density]", ".table-wrap"],
        stacks: ["[data-geometry-stack]"],
      },
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: true,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });
});

describe("C10 & full review-hub matrix (waits on PR 2)", () => {
  test("review-hub page satisfies preconditions, passes C1–C10, per-question first-screen membership at 1440 & 390, real Tab+Enter reachability for notes and both Copy controls, closed height report, 200% text, and forced colours", waitsOn(2, "review hub index grid, typed boards, closed bands, notes on demand and Copy in head"), async () => {
    const b = await getBrowser();
    const html = reviewHubHtml();
    const reviewConfig = {
      title: "h1",
      lead: ".lead",
      indexItems: ".hub-asks li, .g-asks li",
      indexStates: ".hub-asks .status, .g-asks .status",
      figures: ".stats .stat",
      questionSections: 'section[data-kind="question"]',
      expectedQuestions: 3,
      questionAsk: ".hub-q",
      questionChoices: ".choice",
      decisionTable: 'section[data-kind="fyi"] table',
      supportingDetails: "details:not([data-hub-answers]):not(#answers)",
      minSupportingDetails: 1,
      answerTextDetails: "[data-hub-answers] details, details[data-hub-answers], details#answers",
      noteTriggers: "[data-note-open]",
      noteFields: "textarea[data-note]",
      copyButtons: "[data-copy-answers], #hub-copy",
    };

    const res = await checkGeometry(b, {
      load: async (page, run) => {
        await loadHtml(page, html, { theme: run.theme });
        // Preconditions: ensure the hub rendered every expected question, choice, note trigger, Copy control, decision table, and disclosure before measuring.
        const counts = await page.evaluate((cfg) => ({
          questions: document.querySelectorAll(cfg.questionSections).length,
          choices: document.querySelectorAll(`${cfg.questionSections} ${cfg.questionChoices}`).length,
          noteTriggers: document.querySelectorAll(cfg.noteTriggers).length,
          copyButtons: document.querySelectorAll(cfg.copyButtons).length,
          decisionTables: document.querySelectorAll(cfg.decisionTable).length,
          supporting: document.querySelectorAll(cfg.supportingDetails).length,
          answers: document.querySelectorAll(cfg.answerTextDetails).length,
        }), reviewConfig);
        assert.equal(counts.questions, 3, "hub rendered 3 questions");
        assert.ok(counts.choices >= 8, "hub rendered all question choices");
        assert.equal(counts.noteTriggers, 3, "hub rendered 3 Add note triggers");
        assert.ok(counts.copyButtons >= 2, "hub rendered both Copy controls");
        assert.ok(counts.decisionTables >= 1, "hub rendered open decision table");
        assert.ok(counts.supporting >= 1, "hub rendered supporting disclosure band");
        assert.ok(counts.answers >= 1, "hub rendered answer-text disclosure");
      },
      checks: ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"],
      tracks: [
        { selector: ".hub-asks, .g-asks", row: ":scope > li", label: "a", value: ".status", checkGridGap: false },
      ],
      review: reviewConfig,
      check200: true,
      checkForcedColors: true,
      checkDensity: true,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
    assert.ok(res.report.closedHeight.length > 0, "C10 reported closed heights (informational)");
  });

  test("C10 negative control: hiding question 3's ask or placing Copy inside an inert ancestor fails C10", waitsOn(2, "review hub generator"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      const html = compose(`
        <main class="page">
          <h1>Audit</h1>
          <p class="lead">Lead line.</p>
          <div inert><button id="copy-1" data-copy-answers type="button">Copy answers</button></div>
          <button id="copy-2" data-copy-answers type="button">Copy answers</button>
          <section data-kind="question"><p class="hub-q">Ask 1</p><label class="choice"><input type="radio" name="q1"> A</label><label class="choice"><input type="radio" name="q1"> B</label></section>
          <section data-kind="question"><p class="hub-q">Ask 2</p><label class="choice"><input type="radio" name="q2"> A</label><label class="choice"><input type="radio" name="q2"> B</label></section>
          <section data-kind="question"><p class="hub-q" hidden>Ask 3</p><label class="choice"><input type="radio" name="q3"> A</label><label class="choice"><input type="radio" name="q3"> B</label></section>
        </main>
      `, { fonts: true }).html;
      await loadHtml(page, html, { theme: "dark" });
      const res = await measureGeometry(page, {
        checks: ["C10"],
        review: {
          title: "h1",
          lead: ".lead",
          questionSections: 'section[data-kind="question"]',
          expectedQuestions: 3,
          questionAsk: ".hub-q",
          questionChoices: ".choice",
          noteTriggers: "[data-note-open]",
          copyButtons: "[data-copy-answers]",
        },
        skipRaster: true,
      });
      assert.equal(res.ok, false);
      assert.ok(res.failures.some((f) => f.target?.includes("question #3 ask")));
      assert.ok(res.failures.some((f) => f.message.includes("inert") || f.message.includes("Tab")));
      assert.ok(res.failures.some((f) => f.target === "noteTriggers"));
    } finally {
      await ctx.close();
    }
  });
});
