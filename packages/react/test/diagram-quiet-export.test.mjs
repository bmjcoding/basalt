import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, test } from "node:test";
import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { openHtml } from "../../../tools/html-skill/test/support.mjs";
import { bundleFixture, fixturePage, launch, sourceStyles } from "./support.mjs";

const require = createRequire(import.meta.url);
const axe = fs.readFileSync(require.resolve("axe-core/axe.min.js"), "utf8");
const TITLE = 'Quiet <request> path';
const arch = {
  type: "architecture", title: TITLE, summary: "The client sends a request and receives a reply.", heading: 2,
  legend: { main: "Request path", dashed: "Background reply" },
  nodes: [{ id: "a", name: "Client <desk>", href: "#client", col: 1, row: 1 }, { id: "b", name: "Service", col: 2, row: 1 }],
  edges: [{ from: "a", to: "b", kind: "dashed", label: "Reply\nreceived" }],
};
const gutter = JSON.parse(fs.readFileSync(new URL("fixtures/diagram-stack-gutter.json", import.meta.url)));
const skillFigure = (spec) => `<figure class="diagram" id="test"><script type="application/json" data-diagram>${JSON.stringify(spec).replaceAll("<", "\\u003c")}</script></figure>`;
const skillPage = (spec) => compose(`<title>Diagrams</title><main><h1>Diagrams</h1>${skillFigure(spec)}<button id="after">After</button></main>`);
const architecture = (spec) => `<B.ArchitectureDiagram id="test" {...${JSON.stringify(spec)}} />`;
const reactPage = (spec) => `createRoot(document.getElementById("root")).render(<main><h1>Diagrams</h1>${architecture(spec)}<button id="after">After</button></main>);`;
let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

async function open(engine, spec, theme, options = {}) {
  const width = options.width ?? 1100;
  if (engine === "diagram") {
    const { page, context } = await openHtml(browser, skillPage(spec).html, { scheme: theme, width, touch: options.touch });
    return { page, close: () => context.close() };
  }
  const { page } = await fixturePage(browser, reactPage(spec), { theme, standards: true, viewport: { width, height: 850 }, hasTouch: options.touch });
  return { page, close: () => page.close() };
}

for (const engine of ["basalt-diagram", "diagram"]) {
  for (const theme of ["dark", "light"]) test(`${engine} ${theme}: quiet drawing, structured equivalent, and roving focus`, async () => {
    const { page, close } = await open(engine, arch, theme);
    try {
      const fig = page.locator("#test");
      const list = fig.locator(`:scope > .${engine}-list`);
      await fig.locator(`.${engine}-node[tabindex="0"]`).waitFor();
      assert.equal(await fig.locator(`:scope > :is(.${engine}-head, .${engine}-key, .${engine}-hint, .${engine}-foot)`).count(), 0);
      assert.equal(await fig.locator('span[id$="-title"]').textContent(), TITLE);
      assert.equal(await fig.locator("figcaption").textContent(), arch.summary);
      assert.equal(await list.locator("h2").count(), 2);
      assert.equal(await list.getAttribute("hidden"), null);
      assert.equal(await list.locator("a").getAttribute("tabindex"), "-1");
      assert.match(await fig.ariaSnapshot(), /heading "Connections"/);
      assert.match(await fig.ariaSnapshot(), /Background reply/);
      await fig.locator(`.${engine}-node[tabindex="0"]`).focus();
      await page.keyboard.press("ArrowRight");
      assert.equal(await page.locator(":focus").getAttribute("data-node"), "b");
      assert.match(await page.locator(":focus").getAttribute("aria-label"), /Background reply/);
      await page.keyboard.press("Tab");
      assert.equal(await page.locator(":focus").getAttribute("id"), "after");
      await page.addScriptTag({ content: axe });
      assert.deepEqual(await page.evaluate(async () => (await window.axe.run("#test", { runOnly: ["wcag2a", "wcag2aa", "wcag22aa"] })).violations.map((v) => v.id)), []);
    } finally { await close(); }
  });

  test(`${engine}: quiet touch stays in place and looping motion keeps its pause button`, async () => {
    const quiet = await open(engine, arch, "dark", { touch: true });
    try {
      const fig = quiet.page.locator("#test");
      const card = fig.locator('[data-node="b"]');
      await card.locator("xpath=..").waitFor();
      const before = await fig.boundingBox();
      await card.tap();
      assert.equal(await card.getAttribute("aria-pressed"), "true");
      assert.equal(await fig.locator(`.${engine}-foot`).count(), 0);
      assert.deepEqual(await fig.boundingBox(), before);
    } finally { await quiet.close(); }

    const animated = { ...arch, motion: "animated", edges: [{ from: "a", to: "b", label: "Calls", flow: true }] };
    const loop = await open(engine, animated, "dark", { touch: true });
    try {
      const foot = loop.page.locator(`#test > .${engine}-foot`);
      await foot.getByRole("button", { name: /Pause animations/ }).waitFor();
      assert.equal(await foot.getByRole("button", { name: /Clear highlight/ }).count(), 1);
    } finally { await loop.close(); }
  });

  test(`${engine}: a bare fallback shows its list and explanation without adding a foot`, async () => {
    const spec = { ...gutter.fiveLanes, type: "architecture", chrome: false, zoom: false, nodes: gutter.fiveLanes.nodes.map((node, i) => i ? node : { ...node, href: "#first" }) };
    const { page, close } = await open(engine, spec, "light", { width: 390 });
    try {
      await page.waitForSelector("#test[data-bare]");
      assert.equal(await page.locator(`#test > .${engine}-list`).getAttribute("data-quiet"), null);
      assert.equal(await page.locator(`#test > .${engine}-list a`).getAttribute("tabindex"), null);
      assert.equal(await page.locator(`#test > .${engine}-bare-note`).isVisible(), true);
      assert.equal(await page.locator(`#test > .${engine}-foot`).count(), 0);
    } finally { await close(); }
  });

  test(`${engine}: without scripting the fallback links use native tab order`, async () => {
    let html;
    if (engine === "diagram") html = skillPage(arch).html;
    else {
      const React = require("react");
      const { renderToString } = require("react-dom/server");
      const { ArchitectureDiagram } = await import("../dist/index.js");
      html = `<!doctype html><html data-theme="dark"><head><style>${sourceStyles()}</style></head><body><main>${renderToString(React.createElement(ArchitectureDiagram, { ...arch, id: "test" }))}</main></body></html>`;
    }
    const context = await browser.newContext({ javaScriptEnabled: false });
    try {
      await context.route("https://diagram.test/", (route) => route.fulfill({ contentType: "text/html", body: html }));
      const page = await context.newPage();
      await page.goto("https://diagram.test/");
      const list = page.locator(`#test noscript .${engine}-list`);
      assert.equal(await list.isVisible(), true);
      assert.equal(await page.locator(`#test > .${engine}-list`).isVisible(), false);
      assert.equal(await list.locator("a").getAttribute("tabindex"), null);
      assert.equal(await list.locator("a").textContent(), "Client <desk>");
      assert.equal(await list.locator("desk").count(), 0);
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      assert.equal(await list.locator("a").evaluate((a) => a === document.activeElement), true);
      assert.equal(await page.locator(`#test > .${engine}-bare-note`).isVisible(), true);
    } finally { await context.close(); }
  });
}

test("React hydrates a quiet diagram while retaining its structured equivalent", async () => {
  const React = require("react");
  const { renderToString } = require("react-dom/server");
  const { ArchitectureDiagram } = await import("../dist/index.js");
  const ssr = renderToString(React.createElement(ArchitectureDiagram, { ...arch, id: "test" }));
  const page = await browser.newPage();
  try {
    await page.setContent(`<!doctype html><html data-theme="light"><head><style>${sourceStyles()}</style></head><body><main id="root">${ssr}</main></body></html>`);
    await page.addScriptTag({ content: await bundleFixture(`
      import { hydrateRoot } from "react-dom/client";
      window.hydrationErrors = [];
      hydrateRoot(document.getElementById("root"), ${architecture(arch)}, {
        onRecoverableError(error) { window.hydrationErrors.push(error.message); },
      });
    `) });
    await page.locator("#test[data-measured]").waitFor();
    assert.deepEqual(await page.evaluate(() => window.hydrationErrors), []);
    assert.equal(await page.locator("#test > .basalt-diagram-list a").getAttribute("tabindex"), "-1");
  } finally { await page.close(); }
});

test("the HTML skill bundles only the requested controls and forwards the export theme and alpha options", async () => {
  assert.ok(!skillPage(arch).modules.includes("diagram-zoom"));
  assert.ok(!skillPage({ ...arch, chrome: true }).modules.includes("diagram-zoom"));
  assert.ok(skillPage({ ...arch, zoom: true }).modules.includes("diagram-zoom"));
  const result = skillPage({ ...arch, export: { theme: "light", background: "transparent" } });
  assert.ok(result.modules.includes("diagram-export"));
  const { page, context } = await openHtml(browser, result.html, { scheme: "dark" });
  try {
    const pending = page.waitForEvent("download");
    await page.getByRole("button", { name: /Download SVG/ }).click();
    const download = await pending;
    assert.equal(download.suggestedFilename(), "quiet-request-path.svg");
    const svg = fs.readFileSync(await download.path(), "utf8");
    assert.match(svg, /<title>Quiet &lt;request&gt; path<\/title>/);
    assert.match(svg, /<desc>The client sends a request and receives a reply.<\/desc>/);
    assert.doesNotMatch(svg, /<\/style><rect width=/);
    assert.doesNotMatch(svg, /<text[^>]*>Quiet<\/text>/);
    assert.match(svg, /fill="oklch\(0.*/);
  } finally { await context.close(); }
});

const EXPORT_HOST = `
import { diagramToSvg, diagramToPng } from "./dist/diagram-export.js";
import extended from "./test/fixtures/cimip-diagrams-b.json";
import planning from "./test/fixtures/diagrams-d1.json";
import gutter from "./test/fixtures/diagram-stack-gutter.json";
window.files = async (id, options) => {
  const fig = document.getElementById(id);
  const svg = await (await diagramToSvg(fig, { ...options, fonts: "name" })).text();
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (parsed.querySelector("parsererror")) throw new Error(parsed.querySelector("parsererror").textContent);
  return parsed.documentElement;
};
window.png = async (id, options) => {
  const png = await diagramToPng(document.getElementById(id), { ...options, scale: 2 });
  const image = await createImageBitmap(png);
  const canvas = document.createElement("canvas");
  canvas.width = image.width; canvas.height = image.height;
  const context = canvas.getContext("2d");
  context.drawImage(image, 0, 0);
  image.close();
  return (x, y) => context.getImageData(Math.floor(x * 2), Math.floor(y * 2), 1, 1).data[3];
};
const twoLine = ${JSON.stringify({ ...arch, nodes: [arch.nodes[0], { ...arch.nodes[1], col: 1, row: 2 }] })};
const crossing = {
  title: "Crossing", summary: "Two end lines that cross.",
  nodes: ["a", "b", "c", "d"].map((id, k) => ({ id, name: id, col: 1, row: k + 1 })),
  edges: [{ from: "a", to: "c" }, { from: "d", to: "b" }],
};
createRoot(document.getElementById("root")).render(<main>
  <div style={{ width: 390 }}><B.ArchitectureDiagram id="label" {...twoLine} /></div>
  <div style={{ width: 390 }}><B.ArchitectureDiagram id="group" {...gutter.nestedTrunk} /></div>
  <B.ArchitectureDiagram id="crossing" {...crossing} />
  <B.SequenceDiagram id="sequence" {...extended.sequence} />
  <B.SchemaDiagram id="schema" {...extended.schema} />
  <B.JourneyDiagram id="journey" {...planning.journey} chrome />
  <B.FlowchartDiagram id="flowchart" {...extended.flowchart} />
</main>);`;

for (const theme of ["dark", "light"]) test(`${theme}: transparent export cuts all eight ground plates and preserves the opaque ink`, async () => {
  const { page, errors } = await fixturePage(browser, EXPORT_HOST, { standards: true, viewport: { width: 1440, height: 900 } });
  try {
    await page.locator("#label[data-measured]").waitFor();
    assert.equal(await page.locator("#label [data-on][data-lines='2']").count(), 1,
      JSON.stringify({ errors, labels: await page.locator("#label .basalt-diagram-label").evaluateAll((els) => els.map((el) => el.outerHTML)) }));
    const got = await page.evaluate(async (theme) => {
      const options = { background: "transparent", theme };
      const solid = { background: "surface", theme };
      const number = (el, attr) => Number(el.getAttribute(attr));
      const svg = await window.files("label", options);
      const svgSolid = await window.files("label", solid);
      const shaft = svg.querySelector('[data-edge="0"] > path[data-kind="dashed"]');
      const drawing = shaft.closest("svg");
      const maskFor = (el, root) => root.querySelector(el.getAttribute("mask").slice(4, -1));
      const hole = maskFor(shaft, drawing).querySelector('[fill="black"]');
      const x = number(drawing, "x") + number(hole, "x") + 1;
      const y = number(drawing, "y") + number(hole, "y") + 1;
      const png = await window.png("label", options);
      const pngSolid = await window.png("label", solid);
      const card = [...svg.querySelectorAll(":scope > rect")].find((r) => number(r, "rx") > 0);
      const crossing = await window.files("crossing", options);
      const group = await window.files("group", options);
      const sequence = await window.files("sequence", options);
      const sequenceFigure = document.querySelector("#sequence");
      const sequenceSvg = sequence.querySelector("svg:has(path[mask])");
      const boxPlates = [...sequenceFigure.querySelectorAll(".basalt-diagram-said, .basalt-diagram-note, .basalt-diagram-ftab, .basalt-diagram-flabel, .basalt-diagram-fword, .basalt-diagram-band > span")]
        .filter((el) => el.getBoundingClientRect().width && el.getBoundingClientRect().height);
      const band = sequenceFigure.querySelector(".basalt-diagram-band");
      const seqDraw = sequenceFigure.querySelector(".basalt-diagram-drawing");
      const seqTop = Math.min(seqDraw.getBoundingClientRect().top, sequenceFigure.querySelector(".basalt-diagram-head").getBoundingClientRect().top) - 16;
      const bandY = band.getBoundingClientRect().top + band.getBoundingClientRect().height / 2 - seqTop + 0.5;
      const schema = await window.files("schema", options);
      const ringShafts = [...schema.querySelectorAll("svg path[mask]")].filter((p) => maskFor(p, p.closest("svg")).querySelector("circle"));
      const ring = ringShafts[0];
      const ringSvg = ring.closest("svg");
      const circle = maskFor(ring, ringSvg).querySelector("circle");
      const schemaAlpha = await window.png("schema", options);
      const journey = await window.files("journey", options);
      const flow = await window.files("flowchart", options);
      return {
        canvases: [svg, svgSolid].map((s) => Boolean(s.querySelector(":scope > rect[width='" + s.getAttribute("width") + "'][height='" + s.getAttribute("height") + "']"))),
        alpha: [png(0, 0), png(x, y), pngSolid(0, 0), pngSolid(x, y), png(number(card, "x") + 9, number(card, "y") + 8)],
        labelHeight: number(hole, "height"),
        dashed: shaft.getAttribute("stroke-dasharray"),
        headMask: shaft.nextElementSibling.getAttribute("mask"),
        crossing: Boolean(crossing.querySelector('mask[id*="-cut-"] rect + rect')),
        hasGroupCut: Boolean(group.querySelector(":scope > rect[mask][stroke-dasharray]")),
        groupShafts: group.querySelectorAll("svg [data-edge] > path[mask]").length,
        lifelineHoles: sequenceSvg.querySelectorAll('mask rect[fill="black"]').length,
        sequencePlates: boxPlates.length,
        bandPieces: [...sequence.querySelectorAll(":scope > line")].filter((line) => Math.abs(number(line, "y1") - bandY) < 1 && line.getAttribute("y1") === line.getAttribute("y2")).length,
        tabEdges: [...sequence.querySelectorAll(":scope > line")].filter((line) => line.getAttribute("x1") === line.getAttribute("x2")).length,
        rings: ringShafts.length,
        swatchRing: ringShafts.some((p) => p.closest("svg").hasAttribute("data-card")),
        ringFill: ring.parentElement.querySelector("circle").getAttribute("fill"),
        ringAlpha: schemaAlpha(number(ringSvg, "x") + number(circle, "cx"), number(ringSvg, "y") + number(circle, "cy")),
        halos: journey.querySelectorAll('mask circle[r="6"][fill="black"]').length,
        haloPaint: journey.querySelectorAll('circle[r="6"]:not(mask circle)').length,
        journeyStrokes: journey.querySelectorAll("path[mask]").length,
        hollowShapes: flow.querySelectorAll('svg[data-shape]:not([data-shape="focal"]) > [fill="none"]').length,
      };
    }, theme);
    assert.deepEqual(got.canvases, [false, true]);
    assert.deepEqual(got.alpha, [0, 0, 255, 255, 255]);
    assert.equal(got.labelHeight, 32);
    assert.notEqual(got.dashed, "none");
    assert.equal(got.headMask, null);
    assert.equal(got.crossing, true);
    assert.equal(got.hasGroupCut, true);
    assert.ok(got.groupShafts > 0, JSON.stringify(got));
    assert.ok(got.sequencePlates >= 6);
    assert.equal(got.lifelineHoles, got.sequencePlates);
    assert.equal(got.bandPieces, 2);
    assert.ok(got.tabEdges > 0);
    assert.ok(got.rings > 1);
    assert.equal(got.swatchRing, true);
    assert.equal(got.ringFill, "none");
    assert.equal(got.ringAlpha, 0);
    assert.ok(got.halos > 1);
    assert.equal(got.haloPaint, 0);
    assert.ok(got.journeyStrokes > 2);
    assert.ok(got.hollowShapes > 0);
    assert.deepEqual(errors, []);
  } finally { await page.close(); }
});
