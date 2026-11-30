// Basalt geometry and placement contract for React (geometry council decision §1 & §7; DECISIONS 513 and 514; owner answers 1(a) capped,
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

/** Route the built stylesheets and Geist font files on a local test origin so 2x raster and WCAG 1.4.12 use real Geist metrics. */
async function loadReactFixture(page, body, { theme = "dark" } = {}) {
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
                  <B.TableHead><B.VisuallyHidden>Actions</B.VisuallyHidden></B.TableHead>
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

          <B.TableGroup id="unlike-schema-group" sharedSlots={[0]}>
            <B.TableContainer aria-label="Counts A">
              <B.Table columns={[{ type: "name" }, { type: "number" }, { type: "number" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead>Cluster</B.TableHead>
                    <B.TableHead numeric>Nodes</B.TableHead>
                    <B.TableHead numeric>Active</B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow><B.TableRowHead>East</B.TableRowHead><B.TableCell numeric>12</B.TableCell><B.TableCell numeric>12</B.TableCell></B.TableRow>
                </B.TableBody>
              </B.Table>
            </B.TableContainer>
            <B.TableContainer aria-label="Counts B">
              <B.Table columns={[{ type: "name" }, { type: "status" }, { type: "number" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead>Region</B.TableHead>
                    <B.TableHead>State</B.TableHead>
                    <B.TableHead numeric>Jobs</B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow><B.TableRowHead>West</B.TableRowHead><B.TableCell><B.Badge variant="plain" status="success">Ready</B.Badge></B.TableCell><B.TableCell numeric>8</B.TableCell></B.TableRow>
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
              <B.Table columns={[{ type: "name" }, { type: "date" }, { type: "status" }, { type: "number" }]}>
                <B.TableHeader>
                  <B.TableRow>
                    <B.TableHead>Run</B.TableHead>
                    <B.TableHead>Started</B.TableHead>
                    <B.TableHead>Result</B.TableHead>
                    <B.TableHead numeric>Took</B.TableHead>
                  </B.TableRow>
                </B.TableHeader>
                <B.TableBody>
                  <B.TableRow>
                    <B.TableRowHead>build-0141</B.TableRowHead>
                    <B.TableCell>Nov 29, 04:10</B.TableCell>
                    <B.TableCell><B.Badge variant="plain" status="success">Done</B.Badge></B.TableCell>
                    <B.TableCell numeric>5m 12s</B.TableCell>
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
  test("BadgePair and Cluster measure facing border boxes at 8 ± 0.5 with no whitespace node between inline boxes", waitsOn(3, "React geometry alignment"), async () => {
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

  test("C1 fails when a whitespace-only text node sits between two inline boxes", waitsOn(3, "React geometry alignment"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(
        page,
        render(`<div data-geometry-pair="" style={{ display: "block", padding: 24 }}><span>Worker</span> <B.Badge status="success">Ready</B.Badge></div>`),
      );
      const res = await measureGeometry(page, { checks: ["C1"], skipRaster: true });
      assert.equal(res.ok, false, "word-spaced inline pair must fail C1");
      assert.ok(res.failures.some((f) => f.check === "C1"));
    } finally {
      await ctx.close();
    }
  });
});

describe("C2: tracks (waits on PR 3)", () => {
  test("DescriptionList and status-labelled DescriptionList share one 176px value edge, >= 16 gap, line-1 status mark, and 2 ± 0.5 stacked gap under 480", waitsOn(3, "React status label in DescriptionList"), async () => {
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
});

describe("C3 & C4: wrap-table text clearance, 2x raster ink clearance, and first-line alignment (waits on PR 3)", () => {
  test("wrap tables meet (row - 18)/2 - 0.5 text clearance, 2x raster ink floors (10 / 8 compact / 12 at 44), and <= 1px first-line spread across text, badges and controls", waitsOn(3, "React wrap Table first-line alignment and control rule"), async () => {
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
    assert.ok(res.report.inkClearance.length > 0, "C3 recorded controlled 2x raster ink readings");
  });

  test("compact wrap table meets 6.5px line-box clearance and >= 8px 2x raster ink clearance on desktop fine", waitsOn(3, "React compact wrap Table padding"), async () => {
    const b = await getBrowser();
    const ctx = await b.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2, colorScheme: "dark" });
    try {
      const page = await ctx.newPage();
      await loadReactFixture(page, REACT_SPECIMEN(), { theme: "dark" });
      await page.evaluate(() => {
        document.getElementById("wrap-table-wrap")?.setAttribute("data-row-density", "compact");
      });
      const res = await measureGeometry(page, { checks: ["C3", "C4"], proseCell: "#wrap-table [data-geometry-prose]" });
      assert.ok(res.ok, JSON.stringify(res.failures, null, 2));
      const compactReading = res.report.inkClearance.find((r) => r.density === "compact");
      assert.ok(compactReading, "measured compact 2x raster ink clearance");
      assert.ok(compactReading.topInk >= 8 && compactReading.bottomInk >= 8);
    } finally {
      await ctx.close();
    }
  });
});

describe("C5 & C6: typed columns, hide/restore text column, 1(a) cap, and WCAG 1.4.12 fit (waits on PR 3)", () => {
  test("typed tables obey fixed layout, one remainder, <= 1 wrap column, end-aligned tabular numbers, 1(a) cap, and hiding/restoring the text column", waitsOn(3, "React columns[].type, 1(a) cap and visible-remainder fallback"), async () => {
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
});

describe("C7: TableGroup (waits on PR 3)", () => {
  test("same-schema TableGroup shares width and every slot (± 0.5); unlike-schema group shares width and name start (one shared 1(a) cap)", waitsOn(3, "React TableGroup"), async () => {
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
});

describe("C8: content edges and flat table in Card (waits on PR 3)", () => {
  test("Card title, Field label and flat TableContainer first cell all sit at 20 ± 0.5 from the card's inner rim while thead reaches the rim", waitsOn(3, "React Card flat-table bleed and --basalt-content-inset"), async () => {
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
});

describe("C9: compact density invariance and three 44px floor cases (waits on PR 3)", () => {
  test("compact vs default keeps start edges, insets, column edges, value edges, and pair/track/group gaps within Δ 0 ± 0.5, and enforces >= 44px at 390 coarse, 390 fine and 1440 coarse", waitsOn(3, "React coordinated density and 44px floor"), async () => {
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
});

describe("full React matrix: dark/light, 1440 fine & 390 coarse, 200% text, forced colours (waits on PR 3)", () => {
  test("checkGeometry passes across both themes, 200% enlarged text (nothing clipped), and forced colours (every status mark has a visible edge)", waitsOn(3, "React geometry PR 3"), async () => {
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
});
