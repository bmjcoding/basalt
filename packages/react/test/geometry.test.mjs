// Basalt geometry and placement contract for React (geometry council decision §1 & §7; DECISIONS 511–514; owner answers 1(a) capped,
// 2(a) side by side, 3(a) closed). Written from the rules table and C1–C9 checks before PR 3 merges; NOT run while tests are paused
// (DECISIONS 359).
//
// How to enable once PR 3 merges:
//   - Run with `BASALT_GEOMETRY_ENABLE=3 node --test packages/react/test/geometry.test.mjs` (or `BASALT_GEOMETRY_ENABLE=all`),
//     and remove the `waitsOn(...)` option on each test once geometry PR 3 is on main.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, describe, test } from "node:test";
import { pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { bundleFixture, pkg } from "./support.mjs";

const {
  GEOMETRY_TOLERANCES,
  checkGeometry,
  measureColumnToggle,
  measureDensityInvariance,
  measureGeometry,
  measureTouchFloor,
} = await import(pathToFileURL(path.join(pkg, "dist", "testing", "index.js")).href);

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

const distStyles = () => fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
const distFonts = () => fs.readFileSync(path.join(pkg, "dist", "fonts.css"), "utf8");
const fontFile = (name) => path.join(pkg, "dist", "fonts", name);

let browser;
async function getBrowser() {
  browser ??= await chromium.launch(launchOptions());
  return browser;
}
after(async () => { await browser?.close(); });

/** Route built stylesheets and Geist font files on a local test origin; asserts zero pageerrors and a non-empty React root. */
async function loadReactFixture(page, body, { theme = "dark" } = {}) {
  const errors = [];
  page.on("pageerror", (err) => errors.push(err.message));
  const script = await bundleFixture(body);
  const html = `<!doctype html><html lang="en" data-theme="${theme}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://basalt.test/fonts.css"><link rel="stylesheet" href="https://basalt.test/styles.css"><style>body{margin:0;background:var(--basalt-surface-page);color:var(--basalt-text-primary);font-family:var(--basalt-font-family-sans)}</style></head><body><div id="root"></div></body></html>`;
  await page.route("https://basalt.test/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname;
    if (pathname === "/") return route.fulfill({ contentType: "text/html; charset=utf-8", body: html });
    if (pathname === "/styles.css") return route.fulfill({ contentType: "text/css; charset=utf-8", body: distStyles() });
    if (pathname === "/fonts.css") return route.fulfill({ contentType: "text/css; charset=utf-8", body: distFonts() });
    if (pathname.startsWith("/fonts/")) {
      const file = fontFile(path.basename(pathname));
      if (fs.existsSync(file)) return route.fulfill({ contentType: "font/woff2", body: fs.readFileSync(file) });
    }
    return route.abort();
  });
  await page.goto("https://basalt.test/", { waitUntil: "networkidle" });
  await page.addScriptTag({ content: script });
  await page.evaluate(async () => {
    await document.fonts.ready;
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  });
  assert.deepEqual(errors, [], `React fixture threw pageerror(s): ${errors.join("; ")}`);
  const rootChildren = await page.evaluate(() => document.getElementById("root")?.childElementCount ?? 0);
  assert.ok(rootChildren > 0, "React fixture must render non-empty content into #root");
}

const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;

/** Full React geometry specimen exercising C1–C9 across cards, wrap/non-wrap tables, TableGroup, DescriptionList and compact density. */
const REACT_SPECIMEN = () => `
function Specimen() {
  const [hidden, setHidden] = React.useState([]);
  const [sort, setSort] = React.useState(undefined);
  const toggleColumns = [
    { id: "name", type: "name", label: "Service" },
    { id: "notes", type: "text", label: "Notes", hideable: true },
    { id: "runs", type: "number", label: "Runs", hideable: true },
    { id: "state", type: "status", label: "State" },
    { id: "actions", type: "action", label: "Actions" },
  ];
  const shown = B.shownColumns(toggleColumns, hidden);

  return (
    <B.PageRow id="page-row" style={{ paddingBlock: 32 }}>
      <div className="basalt-stack" data-geometry-stack="" data-geometry-density="" style={{ display: "flex", flexDirection: "column", gap: "var(--basalt-space-4)" }}>
        <div id="pair-heading" className="basalt-cluster">
          <h1 style={{ margin: 0 }}>Release geometry</h1>
          <B.Badge status="warning">In review</B.Badge>
        </div>

        <B.BadgePair
          id="badge-pair"
          name="Checkout worker"
          status={<B.Badge status="success">Healthy</B.Badge>}
          fact={<B.Badge>Production</B.Badge>}
        />

        <B.Cluster id="control-pair">
          <B.IconButton icon={B.CopyGlyph} label="Copy link" />
          <B.Button variant="outline">Export</B.Button>
        </B.Cluster>

        <section aria-label="Tracks">
          <B.DescriptionList id="status-board" data-geometry-track-group="board" aria-label="Steps by when">
            <B.DescriptionItem term={<B.Badge variant="plain" status="pending">Next</B.Badge>}>
              Rebuild the daily table from the log snapshot.
            </B.DescriptionItem>
            <B.DescriptionItem term={<B.Badge variant="plain" status="neutral">With the scheduler, once the nightly job lands</B.Badge>}>
              Publish the fresh summary before morning.
            </B.DescriptionItem>
            <B.DescriptionItem term={<B.Badge variant="plain" status="success">Done</B.Badge>}>
              Archive the previous week.
            </B.DescriptionItem>
          </B.DescriptionList>

          <B.DescriptionList id="plain-dlist" data-geometry-track-group="board" aria-label="Report facts">
            <B.DescriptionItem term="Window">Nov 16 to Nov 29</B.DescriptionItem>
            <B.DescriptionItem term="Schedule">04:10 local time</B.DescriptionItem>
            <B.DescriptionItem term="Owner">Nightly builder</B.DescriptionItem>
          </B.DescriptionList>

          <B.DescriptionList id="narrow-line-dlist" narrow="line" style={{ maxWidth: 360 }} aria-label="Compact facts">
            <B.DescriptionItem term="Region">us-east-1</B.DescriptionItem>
            <B.DescriptionItem term="Queue">default</B.DescriptionItem>
          </B.DescriptionList>
        </section>

        <section aria-label="Wrap table and controls">
          <B.Cluster id="table-toolbar" style={{ marginBottom: "var(--basalt-space-5)" }}>
            <B.DataTableColumns
              columns={toggleColumns}
              hidden={hidden}
              onHiddenChange={setHidden}
            />
          </B.Cluster>
          <B.TableContainer id="wrap-table-wrap" aria-label="Services">
            <B.Table id="wrap-table" columns={shown.columns}>
              <B.TableHeader>
                <B.TableRow>
                  <B.TableHead>Service</B.TableHead>
                  {shown.shows("notes") ? <B.TableHead>Notes</B.TableHead> : null}
                  {shown.shows("runs") ? <B.TableHead numeric sort={sort} onSortChange={setSort}>Runs</B.TableHead> : null}
                  <B.TableHead>State</B.TableHead>
                  <B.TableHead className="basalt-row-actions"><B.VisuallyHidden>Actions</B.VisuallyHidden></B.TableHead>
                </B.TableRow>
              </B.TableHeader>
              <B.TableBody>
                <B.TableRow>
                  <B.TableRowHead>Checkout</B.TableRowHead>
                  {shown.shows("notes") ? (
                    <B.TableCell wrap data-geometry-prose="">
                      <B.TableCall
                        call="Six review passes on the queue worker"
                        detail="The final two passes found no blocking issues; waiting on release sign-off before promoting."
                      />
                    </B.TableCell>
                  ) : null}
                  {shown.shows("runs") ? <B.TableCell numeric>1,204</B.TableCell> : null}
                  <B.TableCell><B.Badge status="warning">In review</B.Badge></B.TableCell>
                  <B.TableCell className="basalt-row-actions">
                    <B.IconButton variant="ghost" size="sm" icon={B.CopyGlyph} label="Copy Checkout" />
                  </B.TableCell>
                </B.TableRow>
                <B.TableRow>
                  <B.TableRowHead>Billing</B.TableRowHead>
                  {shown.shows("notes") ? <B.TableCell wrap>One-line note.</B.TableCell> : null}
                  {shown.shows("runs") ? <B.TableCell numeric>842</B.TableCell> : null}
                  <B.TableCell><B.Badge status="success">Ready</B.Badge></B.TableCell>
                  <B.TableCell className="basalt-row-actions">
                    <B.IconButton variant="ghost" size="sm" icon={B.CopyGlyph} label="Copy Billing" />
                  </B.TableCell>
                </B.TableRow>
              </B.TableBody>
            </B.Table>
          </B.TableContainer>
        </section>

        <section aria-label="Text button action column">
          <B.TableContainer id="text-action-wrap" aria-label="Pull requests">
            <B.Table
              id="text-action-table"
              columns={[
                { type: "text" },
                { type: "status" },
                { type: "action", width: 104 },
              ]}
            >
              <B.TableHeader>
                <B.TableRow>
                  <B.TableHead>Change</B.TableHead>
                  <B.TableHead>State</B.TableHead>
                  <B.TableHead style={{ textAlign: "end" }}><B.VisuallyHidden>Open</B.VisuallyHidden></B.TableHead>
                </B.TableRow>
              </B.TableHeader>
              <B.TableBody>
                <B.TableRow>
                  <B.TableRowHead wrap>
                    <B.TableCall call="Calendar range" detail="Adds keyboard range selection and keeps touch targets at 44px across narrow widths." />
                  </B.TableRowHead>
                  <B.TableCell><B.Badge variant="plain" status="pending">Queued</B.Badge></B.TableCell>
                  <B.TableCell style={{ textAlign: "end" }}>
                    <B.Button variant="ghost" size="sm">Open</B.Button>
                  </B.TableCell>
                </B.TableRow>
              </B.TableBody>
            </B.Table>
          </B.TableContainer>
        </section>

        <section aria-label="Non-wrap TableCall">
          <B.TableContainer id="non-wrap-call" aria-label="Fixed jobs">
            <B.Table columns={[{ type: "name" }, { type: "number" }]}>
              <B.TableHeader>
                <B.TableRow>
                  <B.TableHead>Job</B.TableHead>
                  <B.TableHead numeric>Duration</B.TableHead>
                </B.TableRow>
              </B.TableHeader>
              <B.TableBody>
                <B.TableRow>
                  <B.TableRowHead>
                    <B.TableCall call="nightly-snapshot" detail="Runs at 04:10" />
                  </B.TableRowHead>
                  <B.TableCell numeric>5m 12s</B.TableCell>
                </B.TableRow>
              </B.TableBody>
            </B.Table>
          </B.TableContainer>
        </section>

        <section aria-label="Table groups">
          <B.TableGroup id="same-schema-group">
            <B.TableContainer aria-label="By project">
              <B.Table columns={[{ type: "name" }, { type: "number", width: 128 }, { type: "number" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead>Project</B.TableHead>
                    <B.TableHead numeric>Last 14 days</B.TableHead>
                    <B.TableHead numeric>All dates</B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow><B.TableRowHead>Orchard</B.TableRowHead><B.TableCell numeric>19.41 B</B.TableCell><B.TableCell numeric>28.91 B</B.TableCell></B.TableRow>
                  <B.TableRow><B.TableRowHead>Harbor</B.TableRowHead><B.TableCell numeric>2.52 B</B.TableCell><B.TableCell numeric>2.52 B</B.TableCell></B.TableRow>
                </B.TableBody>
              </B.Table>
            </B.TableContainer>
            <B.TableContainer aria-label="By model">
              <B.Table columns={[{ type: "name" }, { type: "number", width: 128 }, { type: "number" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead>Model</B.TableHead>
                    <B.TableHead numeric>Tokens</B.TableHead>
                    <B.TableHead numeric>Share</B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow><B.TableRowHead>Builder 5</B.TableRowHead><B.TableCell numeric>18.42 B</B.TableCell><B.TableCell numeric>67.3%</B.TableCell></B.TableRow>
                  <B.TableRow><B.TableRowHead>Decider 5</B.TableRowHead><B.TableCell numeric>2.97 B</B.TableCell><B.TableCell numeric>10.9%</B.TableCell></B.TableRow>
                </B.TableBody>
              </B.Table>
            </B.TableContainer>
          </B.TableGroup>

          <B.TableGroup id="select-leading-group">
            <B.TableContainer aria-label="Selectable A">
              <B.Table columns={[{ type: "select" }, { type: "name" }, { type: "number" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead><B.VisuallyHidden>Select</B.VisuallyHidden></B.TableHead>
                    <B.TableHead>Cluster</B.TableHead>
                    <B.TableHead numeric>Nodes</B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow>
                    <B.TableCell><B.Checkbox aria-label="Select East" /></B.TableCell>
                    <B.TableRowHead>East</B.TableRowHead>
                    <B.TableCell numeric>12</B.TableCell>
                  </B.TableRow>
                </B.TableBody>
              </B.Table>
            </B.TableContainer>
            <B.TableContainer aria-label="Selectable B">
              <B.Table columns={[{ type: "select" }, { type: "name" }, { type: "status" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead><B.VisuallyHidden>Select</B.VisuallyHidden></B.TableHead>
                    <B.TableHead>Region</B.TableHead>
                    <B.TableHead>State</B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow>
                    <B.TableCell><B.Checkbox aria-label="Select West" /></B.TableCell>
                    <B.TableRowHead>West</B.TableRowHead>
                    <B.TableCell><B.Badge variant="plain" status="success">Ready</B.Badge></B.TableCell>
                  </B.TableRow>
                </B.TableBody>
              </B.Table>
            </B.TableContainer>
          </B.TableGroup>
        </section>

        <B.Card id="card-with-flat-table" style={{ maxWidth: 640 }}>
          <B.CardHeader>
            <B.CardTitle>Nightly report</B.CardTitle>
            <B.CardDescription>Rebuilds the summary each morning.</B.CardDescription>
          </B.CardHeader>
          <B.CardContent>
            <B.Field label="Report name" id="report-name-field">
              <B.Input defaultValue="Nightly report" />
            </B.Field>
            <B.TableContainer flat aria-label="Recent runs">
              <B.Table columns={[{ type: "name" }, { type: "date" }, { type: "status" }, { type: "number" }, { type: "action" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead>Run</B.TableHead>
                    <B.TableHead>Started</B.TableHead>
                    <B.TableHead>Result</B.TableHead>
                    <B.TableHead numeric>Took</B.TableHead>
                    <B.TableHead className="basalt-row-actions"><B.VisuallyHidden>Copy</B.VisuallyHidden></B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow>
                    <B.TableRowHead>build-0141</B.TableRowHead>
                    <B.TableCell>Nov 29, 04:10</B.TableCell>
                    <B.TableCell><B.Badge variant="plain" status="success">Done</B.Badge></B.TableCell>
                    <B.TableCell numeric>5m 12s</B.TableCell>
                    <B.TableCell className="basalt-row-actions">
                      <B.IconButton variant="ghost" size="sm" icon={B.CopyGlyph} label="Copy build-0141" />
                    </B.TableCell>
                  </B.TableRow>
                </B.TableBody>
              </B.Table>
            </B.TableContainer>
          </B.CardContent>
        </B.Card>
      </div>
    </B.PageRow>
  );
}
${render("<Specimen />")}
`;

describe("geometry helper module (PR 4)", () => {
  test("checkGeometry ships from @srasyndicate/basalt/testing and never enters the root export", () => {
    const dist = path.join(pkg, "dist");
    assert.ok(fs.existsSync(path.join(dist, "testing", "geometry.js")));
    assert.ok(fs.existsSync(path.join(dist, "testing", "geometry.d.ts")));
    assert.ok(fs.existsSync(path.join(dist, "testing", "index.js")));
    assert.ok(fs.existsSync(path.join(dist, "testing", "index.d.ts")));
    assert.equal(typeof checkGeometry, "function");
    assert.equal(typeof measureGeometry, "function");
    assert.equal(typeof measureColumnToggle, "function");
    assert.equal(typeof measureDensityInvariance, "function");
    assert.equal(typeof measureTouchFloor, "function");
    assert.equal(GEOMETRY_TOLERANCES.pairGap, 8);
    assert.equal(GEOMETRY_TOLERANCES.trackGapMin, 16);
    assert.equal(GEOMETRY_TOLERANCES.firstLineSpread, 1);
    assert.equal(GEOMETRY_TOLERANCES.touchFloor, 44);
    for (const file of fs.readdirSync(dist).filter((f) => f.endsWith(".js"))) {
      assert.doesNotMatch(fs.readFileSync(path.join(dist, file), "utf8"), /testing\/geometry|data-basalt-geometry-wcag/, `${file} reaches the geometry helper`);
    }
  });
});

describe("C1: pairs (waits on PR 3)", () => {
  test("BadgePair and Cluster own the 8 ± 0.5 gap via parent flex/grid with no child margin or inline whitespace node", waitsOn(3, "React geometry alignment"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(page, REACT_SPECIMEN(), { theme: "dark" });
      const res = await measureGeometry(page, { checks: ["C1"], skipRaster: true });
      assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
    } finally {
      await ctx.close();
    }
  });

  test("C1 negative controls: 8px child-margin pair (zero parent gap) and 8px whitespace-separated inline pair both fail independently", waitsOn(3, "React geometry alignment"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <div style={{ padding: 24 }}>
            <div id="margin-only" data-geometry-pair="" style={{ display: "flex", gap: 0, alignItems: "center" }}>
              <B.Badge status="success">Healthy</B.Badge>
              <B.Badge style={{ marginInlineStart: 8 }}>Production</B.Badge>
            </div>
            <div id="ws-spaced" data-geometry-pair="" style={{ display: "block", wordSpacing: 5 }}>
              <span style={{ display: "inline-block" }}>Worker</span> <span style={{ display: "inline-block" }}>Ready</span>
            </div>
          </div>
        `),
      );
      const marginRes = await measureGeometry(page, { checks: ["C1"], pairs: ["#margin-only"], skipRaster: true });
      assert.equal(marginRes.ok, false, "8px margin-only pair must fail C1");
      assert.ok(marginRes.failures.some((f) => f.message.includes("margin") || f.message.includes("parent")));

      const wsRes = await measureGeometry(page, { checks: ["C1"], pairs: ["#ws-spaced"], skipRaster: true });
      assert.equal(wsRes.ok, false, "whitespace-only text node between inline boxes must fail C1");
      assert.ok(wsRes.failures.some((f) => f.message.includes("whitespace-only")));
    } finally {
      await ctx.close();
    }
  });
});

describe("C2: tracks (waits on PR 3)", () => {
  test("DescriptionList and status-labelled DescriptionList share 176px value edge (merged over defaults), 16px grid gap, >= 16 text gap, line-1 status mark, and 2 ± 0.5 stacked gap", waitsOn(3, "React status label in DescriptionList"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadReactFixture(page, REACT_SPECIMEN(), { theme: run.theme }),
      checks: ["C2"],
      tracks: [
        { selector: "#status-board", group: "board", expectedValueEdge: 176 },
        { selector: "#plain-dlist", group: "board", expectedValueEdge: 176 },
        { selector: "#narrow-line-dlist", expectedValueEdge: 96 },
      ],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });

  test("C2 negative controls: 144+16 track (value edge 160) and overlapping label/value both fail", waitsOn(3, "React status label in DescriptionList"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <div style={{ padding: 24 }}>
            <dl id="bad-edge" className="basalt-description-list">
              <div style={{ display: "grid", gridTemplateColumns: "144px 1fr", columnGap: 16 }}>
                <dt>Window</dt><dd style={{ margin: 0 }}>Nov 16</dd>
              </div>
            </dl>
            <dl id="overlap-track" className="basalt-description-list">
              <div style={{ position: "relative" }}>
                <dt style={{ position: "absolute", left: 0, width: 120 }}>Label</dt>
                <dd style={{ margin: 0, marginLeft: 40 }}>Overlapping value</dd>
              </div>
            </dl>
          </div>
        `),
      );
      const res = await measureGeometry(page, {
        checks: ["C2"],
        tracks: [{ selector: "#bad-edge", expectedValueEdge: 176 }, { selector: "#overlap-track" }],
        skipRaster: true,
      });
      assert.equal(res.ok, false);
      assert.ok(res.failures.some((f) => f.target?.includes("bad-edge")));
      assert.ok(res.failures.some((f) => f.message.includes("overlap")));
    } finally {
      await ctx.close();
    }
  });
});

describe("C3 & C4: wrap-table line-box clearance, controlled 2x raster per density, and first-line alignment (waits on PR 3)", () => {
  test("wrap tables meet CSS line-box clearance, 2x raster ink floors across default (40 -> >=10), compact (32 -> >=8), and touch (44 -> >=12), and C4 spread <= 1 + floor centre", waitsOn(3, "React wrap Table first-line alignment and control rule"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadReactFixture(page, REACT_SPECIMEN(), { theme: run.theme }),
      checks: ["C3", "C4"],
      proseCell: "[data-geometry-prose]",
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
    assert.ok(res.report.inkClearance.some((r) => r.density === "default" && r.topInk >= 10 && r.bottomInk >= 10), "default 2x raster verified");
    assert.ok(res.report.inkClearance.some((r) => r.density === "comfortable" && r.topInk >= 12 && r.bottomInk >= 12), "44px touch 2x raster verified");

    // Explicitly verify compact density at desktop 1440 fine DPR 2.
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(page, REACT_SPECIMEN(), { theme: "dark" });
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

  test("C3/C4 negative controls: missing prose cell fails C3; whole row shifted down fails C4 floor centre", waitsOn(3, "React wrap Table first-line alignment"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <table data-wraps="" style={{ width: 600, tableLayout: "fixed" }}>
            <colgroup><col data-type="name" style={{ width: 160 }} /><col data-type="text" /></colgroup>
            <thead><tr><th>Name</th><th>Notes</th></tr></thead>
            <tbody>
              <tr>
                <th scope="row" style={{ paddingTop: 22, paddingBottom: 11, verticalAlign: "top" }}>Row</th>
                <td data-wrap="" style={{ paddingTop: 22, paddingBottom: 11, verticalAlign: "top" }}>Shifted down together so spread is 0 but floor centre is wrong.</td>
              </tr>
            </tbody>
          </table>
        `),
      );
      const missingProse = await measureGeometry(page, { checks: ["C3"], proseCell: "#does-not-exist" });
      assert.equal(missingProse.ok, false, "missing designated prose cell must fail C3");

      const shifted = await measureGeometry(page, { checks: ["C4"], skipRaster: true });
      assert.equal(shifted.ok, false, "shifted first-line floor centre must fail C4 even with 0 spread");
      assert.ok(shifted.failures.some((f) => f.message.includes("floor centre")));
    } finally {
      await ctx.close();
    }
  });
});

describe("C5 & C6: typed columns, hide/restore text column, 1(a) cap, and WCAG 1.4.12 fit (waits on PR 3)", () => {
  test("typed tables obey fixed layout, one visible remainder, <= 1 wrap column, end-aligned tabular numbers, 1(a) cap, and hiding/restoring the text column", waitsOn(3, "React columns[].type, 1(a) cap and visible-remainder fallback"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadReactFixture(page, REACT_SPECIMEN(), { theme: run.theme }),
      checks: ["C5", "C6"],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
      columnToggle: {
        table: "#wrap-table",
        async hideText(page) {
          await page.evaluate(() => {
            const trigger = [...document.querySelectorAll("button")].find((btn) => btn.textContent?.includes("Columns"));
            trigger?.click();
          });
          await page.evaluate(() => {
            const item = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((el) => el.textContent?.includes("Notes"));
            item?.click();
          });
        },
        async restoreText(page) {
          await page.evaluate(() => {
            const item = [...document.querySelectorAll('[role="menuitemcheckbox"]')].find((el) => el.textContent?.includes("Notes"));
            item?.click();
          });
        },
      },
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });

  test("C5 & C6 negative controls: all-fixed table (zero remainders) fails C5; narrow header and text action overflowing into padding fail C6", waitsOn(3, "React columns[].type and WCAG 1.4.12 fit"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <div style={{ padding: 24 }}>
            <table id="no-rem" style={{ width: 320, tableLayout: "fixed" }}>
              <colgroup><col data-type="name" style={{ width: 160 }} /><col data-type="number" style={{ width: 160 }} /></colgroup>
              <thead><tr><th>Name</th><th data-numeric="">Count</th></tr></thead>
              <tbody><tr><th scope="row">A</th><td data-numeric="" style={{ textAlign: "end", fontVariantNumeric: "tabular-nums" }}>12</td></tr></tbody>
            </table>
            <table id="pad-intrude" style={{ width: 400, tableLayout: "fixed" }}>
              <colgroup><col data-type="text" /><col data-type="action" style={{ width: 72 }} /></colgroup>
              <thead><tr><th>Item</th><th style={{ paddingInline: 16, whiteSpace: "nowrap" }}>Actions</th></tr></thead>
              <tbody>
                <tr>
                  <td data-wrap="">Note</td>
                  <td style={{ paddingInline: 16, textAlign: "end" }}><B.Button variant="ghost" size="sm">Open</B.Button></td>
                </tr>
              </tbody>
            </table>
          </div>
        `),
      );
      const c5 = await measureGeometry(page, { checks: ["C5"], skipRaster: true });
      assert.equal(c5.ok, false, "all-fixed table with zero remainders must fail C5");

      const c6 = await measureGeometry(page, { checks: ["C6"], skipRaster: true });
      assert.equal(c6.ok, false, "text/button intruding into 16px cell padding under WCAG 1.4.12 must fail C6");
      assert.ok(c6.failures.some((f) => f.check === "C6"));
    } finally {
      await ctx.close();
    }
  });
});

describe("C7: TableGroup (waits on PR 3)", () => {
  test("same-schema TableGroup shares width and every slot (± 0.5); select-leading unlike group shares actual name start and one shared 1(a) cap", waitsOn(3, "React TableGroup"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadReactFixture(page, REACT_SPECIMEN(), { theme: run.theme }),
      checks: ["C7"],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });

  test("C7 negative controls: two equally over-wide full-row totals tables and a drifting repeated number slot both fail C7", waitsOn(3, "React TableGroup"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <div style={{ padding: 24 }}>
            <div className="basalt-table-group" id="too-wide-group" style={{ width: 1100 }}>
              <table style={{ width: 1100, tableLayout: "fixed" }}>
                <colgroup><col data-type="name" /><col data-type="number" style={{ width: 128 }} /><col data-type="number" style={{ width: 112 }} /></colgroup>
                <thead><tr><th>Project</th><th>Last 14</th><th>All</th></tr></thead>
                <tbody><tr><th scope="row">Orchard</th><td>19.4 B</td><td>28.9 B</td></tr></tbody>
              </table>
              <table style={{ width: 1100, tableLayout: "fixed" }}>
                <colgroup><col data-type="name" /><col data-type="number" style={{ width: 112 }} /><col data-type="number" style={{ width: 128 }} /></colgroup>
                <thead><tr><th>Model</th><th>Tokens</th><th>Share</th></tr></thead>
                <tbody><tr><th scope="row">Builder</th><td>18.4 B</td><td>67%</td></tr></tbody>
              </table>
            </div>
          </div>
        `),
      );
      const res = await measureGeometry(page, { checks: ["C7"], skipRaster: true });
      assert.equal(res.ok, false, "over-wide group and drifting number slot must fail C7");
      assert.ok(res.failures.some((f) => f.message.includes("1(a) cap")));
      assert.ok(res.failures.some((f) => f.message.includes("shared slot")));
    } finally {
      await ctx.close();
    }
  });
});

describe("C8: content edges, scrollable flat table in Card, and trailing zero-inset seat (waits on PR 3)", () => {
  test("Card title, Field label and flat TableContainer first cell sit at 20 ± 0.5 from inner rim, thead reaches rim (including phone scroll end), and trailing 56px icon seat keeps 0 inset", waitsOn(3, "React Card flat-table bleed and --basalt-content-inset"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadReactFixture(page, REACT_SPECIMEN(), { theme: run.theme }),
      checks: ["C8"],
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: false,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });

  test("C8 negative control: card changing both --basalt-content-inset and padding to 16 fails independent 20px expectation", waitsOn(3, "React Card --basalt-content-inset"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <div style={{ padding: 24 }}>
            <div className="basalt-card" id="bad-card" style={{ ["--basalt-content-inset"]: "16px", padding: 16, border: "1px solid currentColor" }}>
              <h3 className="basalt-card-title" style={{ margin: 0 }}>Wrong inset</h3>
            </div>
          </div>
        `),
      );
      const res = await measureGeometry(page, { checks: ["C8"], skipRaster: true });
      assert.equal(res.ok, false, "card at 16px must fail independent 20px C8 contract");
    } finally {
      await ctx.close();
    }
  });
});

describe("C9: compact density invariance and three 44px floor cases across both themes (waits on PR 3)", () => {
  test("compact vs default keeps start edges, insets, column edges, value edges, and pair/track/group gaps within Δ 0 ± 0.5, and enforces exact >= 44px at 390 coarse, 390 fine and 1440 coarse", waitsOn(3, "React coordinated density and 44px floor"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadReactFixture(page, REACT_SPECIMEN(), { theme: run.theme }),
      checks: ["C9"],
      density: {
        regions: ["[data-geometry-density]", ".basalt-table-container"],
        stacks: ["[data-geometry-stack]"],
      },
      skipRaster: true,
      check200: false,
      checkForcedColors: false,
      checkDensity: true,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });

  test("C9 negative/positive controls: 43.5px row and 24×44 button fail; valid 44×44 pseudo-element hit area passes; pre-existing density attrs are restored", waitsOn(3, "React coordinated density and 44px floor"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: false, isMobile: false, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <div data-density="comfortable" id="region" style={{ padding: 16 }}>
            <style>{".small-hit { position: relative; width: 20px; height: 20px; padding: 0; border: 0; } .small-hit::before { content: ''; position: absolute; inset: -12px; width: 44px; height: 44px; }"}</style>
            <table><tbody><tr style={{ height: 43.5 }}><td>Short row</td></tr></tbody></table>
            <button type="button" style={{ width: 24, height: 44, padding: 0 }}>x</button>
            <button type="button" className="small-hit" aria-label="Pseudo hit">•</button>
          </div>
        `),
      );
      const res = await measureTouchFloor(page, { density: { regions: ["#region"] } });
      assert.equal(res.ok, false);
      assert.ok(res.failures.some((f) => f.message.includes("43.5")));
      assert.ok(res.failures.some((f) => f.message.includes("hit width is 24")));
      assert.ok(!res.failures.some((f) => f.target?.includes("Pseudo hit")), "44×44 pseudo-element hit area must pass");
      assert.equal(await page.evaluate(() => document.getElementById("region")?.getAttribute("data-density")), "comfortable", "pre-existing density attr restored");
    } finally {
      await ctx.close();
    }
  });
});

describe("full React matrix: both themes, 200% text (applied once, ancestor clip check), and forced colours (waits on PR 3)", () => {
  test("checkGeometry passes across dark & light, 1440 fine & 390 coarse, 200% enlarged text, and forced colours", waitsOn(3, "React geometry PR 3"), async () => {
    const b = await getBrowser();
    const res = await checkGeometry(b, {
      load: (page, run) => loadReactFixture(page, REACT_SPECIMEN(), { theme: run.theme }),
      checks: ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C9"],
      proseCell: "[data-geometry-prose]",
      density: { regions: ["[data-geometry-density]", ".basalt-table-container"] },
      check200: true,
      checkForcedColors: true,
      checkDensity: true,
    });
    assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
  });

  test("forced-colours negative control: absent status mark and unrelated descendant SVG both fail", waitsOn(3, "React geometry PR 3"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark", forcedColors: "active" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`
          <div style={{ padding: 24 }}>
            <span data-geometry-status="" id="no-mark">Done</span>
            <span data-geometry-status="" id="unrelated-svg"><svg width="12" height="12"><circle cx="6" cy="6" r="5" /></svg>Done</span>
          </div>
        `),
      );
      const res = await measureGeometry(page, { checks: ["forced-colors"], forcedColors: true, skipRaster: true });
      assert.equal(res.ok, false);
      assert.ok(res.failures.some((f) => f.target?.includes("no-mark")));
      assert.ok(res.failures.some((f) => f.target?.includes("unrelated-svg")));
    } finally {
      await ctx.close();
    }
  });
});
