// Basalt geometry and placement contract for the HTML skill and review hub (geometry council decision §1 & §7; DECISIONS 513 and 514;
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

/** Route composed HTML on a fake HTTPS origin so fonts, storage and keyboard flows run as on a real page. */
async function loadHtml(page, html, { theme = "dark" } = {}) {
  await page.route("https://basalt.test/**", (route) =>
    route.fulfill({ contentType: "text/html; charset=utf-8", body: html }),
  );
  await page.goto("https://basalt.test/", { waitUntil: "networkidle" });
  await page.evaluate((t) => { document.documentElement.dataset.theme = t; }, theme);
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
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

    <section class="section" aria-label="Card with flat table">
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
              </colgroup>
              <thead><tr><th scope="col">Run</th><th scope="col">Started</th><th scope="col">Result</th><th scope="col" data-numeric>Took</th></tr></thead>
              <tbody>
                <tr><th scope="row">build-0141</th><td>Nov 29, 04:10</td><td><span class="status" data-status="success">Done</span></td><td data-numeric>5m 12s</td></tr>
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

/** Build a 3-question review-hub page through `tools/review-hub/src/page.mjs` and `compose` for C10 verification. */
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
        ask: [{
          prompt: "Where should the nightly report code live?",
          type: "radio",
          recommended: 0,
          options: [
            "In the tools repository, next to the scheduler.",
            "In the operations repository.",
            "In this repository for now.",
          ],
        }],
      },
      {
        id: "scope",
        kind: "question",
        title: "Which folders count",
        ask: [{
          prompt: "Count only sessions inside the two work folders?",
          type: "radio",
          recommended: 0,
          options: [
            "Yes, and check the repository owner.",
            "Also count older copies.",
          ],
        }],
      },
      {
        id: "first",
        kind: "question",
        title: "Which changes to try first",
        ask: [{
          prompt: "Tick the rules to enable first.",
          type: "checkbox",
          options: [
            "A fix pass starts a new thread with one brief.",
            "A lead lasts one round.",
            "Enforce the review limit.",
          ],
        }],
      },
      {
        id: "ranked",
        kind: "decision-table",
        title: "Ranked improvements",
        blocks: [{
          type: "table",
          label: "Ranked improvements",
          columns: [
            { head: "Change", type: "text" },
            { head: "Expected saving", type: "status" },
          ],
          rows: [
            ["A fix pass starts a new thread with one brief that joins every open finding", { tone: "success", text: "Up to 4.1 B" }],
            ["A lead lasts one round; shell work becomes one script call", { tone: "success", text: "3.6 B" }],
          ],
        }],
      },
      {
        id: "totals",
        kind: "supporting",
        title: "Totals, counted once",
        summary: "2 tables · 27.36 B tokens",
        blocks: [{
          type: "table",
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
    assert.equal(GEOMETRY_TOLERANCES.pairGap, 8);
    assert.equal(GEOMETRY_TOLERANCES.closedHeightRef.desktop, 2700);
    assert.equal(GEOMETRY_TOLERANCES.closedHeightRef.phone, 4220);
  });
});

describe("C1: HTML skill pairs (waits on PR 2)", () => {
  test("core .pair spaces heading+badge, badge+badge, and control+control at 8 ± 0.5 with no whitespace text node between inline boxes", waitsOn(2, "HTML skill core .pair"), async () => {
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

  test("C1 fails on word-spaced inline pair markup", waitsOn(2, "HTML skill core .pair"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      const html = compose(`<main class="page"><p data-geometry-pair=""><span>Worker</span> <span class="badge" data-status="success">Ready</span></p></main>`, { fonts: true }).html;
      await loadHtml(page, html, { theme: "dark" });
      const res = await measureGeometry(page, { checks: ["C1"], skipRaster: true });
      assert.equal(res.ok, false, "whitespace-separated inline boxes must fail C1");
    } finally {
      await ctx.close();
    }
  });
});

describe("C2: HTML skill tracks and status-labelled dlist (waits on PR 2)", () => {
  test("status-labelled .dlist and plain .dlist share the 176px value edge, >= 16 gap, line-1 status mark, and 2 ± 0.5 stacked gap under 480", waitsOn(2, "HTML skill status as dlist label"), async () => {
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

describe("C3 & C4: plain table and typed wrap still-table clearance, 2x raster ink, and first-line alignment (waits on PR 2)", () => {
  test("untyped plain table and typed wrap table pass C3 line-box clearance, 2x raster ink floors (10 / 8 compact / 12 at 44), and C4 <= 1px first-line spread", waitsOn(2, "HTML skill table padding and first-line alignment"), async () => {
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
    assert.ok(res.report.inkClearance.length > 0, "C3 recorded controlled 2x raster ink readings");
  });

  test("compact wrap table passes 6.5px line-box clearance and >= 8px 2x raster ink clearance on desktop fine", waitsOn(2, "HTML skill compact wrap table padding"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadHtml(page, skillSpecimenHtml(), { theme: "dark" });
      await page.evaluate(() => {
        document.getElementById("wrap-table-wrap")?.setAttribute("data-row-density", "compact");
      });
      const res = await measureGeometry(page, { checks: ["C3", "C4"], proseCell: "#wrap-table [data-geometry-prose]" });
      assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
      const compactReading = res.report.inkClearance.find((r) => r.density === "compact");
      assert.ok(compactReading && compactReading.topInk >= 8 && compactReading.bottomInk >= 8);
    } finally {
      await ctx.close();
    }
  });
});

describe("C5 & C6: typed still-table columns, 1(a) cap, and WCAG 1.4.12 fit (waits on PR 2)", () => {
  test("typed still-tables pass fixed layout, col spans, 1 remainder, <= 1 wrap column, tabular end-aligned numbers, 1(a) cap, and WCAG 1.4.12 fit including 56px icon seat and text-button insets", waitsOn(2, "HTML skill still-table column types and 1(a) cap"), async () => {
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
  test("same-schema .table-group shares width and every slot (± 0.5); unlike-schema group shares width and name start under one 1(a) cap", waitsOn(2, "HTML skill .table-group"), async () => {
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

describe("C8: content edge and flat table in .card (waits on PR 2)", () => {
  test(".card heading, .field label and flat table first cell sit at 20 ± 0.5 from the card's inner rim while thead reaches the rim", waitsOn(2, "HTML skill flat table bleed in .card and --basalt-content-inset"), async () => {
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

describe("C9: compact density invariance and three 44px floor cases (waits on PR 2)", () => {
  test("compact vs default keeps start edges, insets, column edges, value edges, and pair/track/group gaps within Δ 0 ± 0.5, and enforces >= 44px at 390 coarse, 390 fine and 1440 coarse", waitsOn(2, "HTML skill coordinated density and 44px floor"), async () => {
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
  test("review-hub page passes C1–C10, first-screen membership at 1440 and 390, keyboard-reachable notes and Copy controls, no sideways scroll, closed height report, 200% text, and forced colours", waitsOn(2, "review hub index grid, typed boards, closed bands, notes on demand and Copy in head"), async () => {
    const b = await getBrowser();
    const html = reviewHubHtml();
    const res = await checkGeometry(b, {
      load: (page, run) => loadHtml(page, html, { theme: run.theme }),
      checks: ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9", "C10"],
      tracks: [
        { selector: ".hub-asks, .g-asks", row: ":scope > li", label: "a", value: ".status" },
      ],
      review: {
        title: "h1",
        lead: ".lead",
        indexItems: ".hub-asks li, .g-asks li",
        indexStates: ".hub-asks .status, .g-asks .status",
        figures: ".stats .stat",
        questionAsks: "section[data-kind='question'] .hub-ask, .hub-q .hub-ask, .g-q .g-ask",
        questionChoices: "section[data-kind='question'] .choice, .hub-q .choice, .g-q .choice",
        firstQuestionAsk: "section[data-kind='question'] p, .hub-q .hub-ask, .g-q .g-ask",
        firstQuestionChoices: "section[data-kind='question']:first-of-type .choice, .hub-q:first-of-type .choice, .g-q:first-of-type .choice",
        supportingDetails: "details[data-kind='supporting'], .hub-details details:not([data-answers])",
        answerTextDetails: "details[data-answers], details#answers",
        noteTriggers: "[data-note-toggle], [data-note]",
        copyButtons: "[data-copy-answers], #hub-copy",
      },
      check200: true,
      checkForcedColors: true,
      checkDensity: true,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
    // Closed height is reported (not failed) against the 2,700 / 4,220 references.
    assert.ok(res.report.closedHeight.length > 0, "C10 reported closed heights");
  });
});
