// CIMIP's re-vendor at 35694441, batch 3 (its port onto Messenger and the agent trace; evidence in CIMIP's `docs/basalt-gaps.md`): two faults, each fixed
// as engineering inside the agreed design. (1) The tray's phone sheet closes the seat of a row the reader pressed when it leaves, however late the answer
// (case 3), and a row that leaves on its own keeps its seat; (3) `MentionPicker` counts what is pinned at the bottom (marked bars, the tab bar, a fixed or
// sticky bar on the window's bottom edge) and opens above the field when they cover the room under it. Items 2 (`Textarea autosize` with the grip) and 4
// (the fold's zero count) were not built: foundations decides both as they ship. Driven against the built package and its stylesheet, on a development
// build so React's own errors are seen, in Chromium and WebKit. Synthetic data in two unlike domains (a bakery and a tide gauge).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { webkit } from "playwright";

import { launch, pkg } from "./support.mjs";

let browser;
let webkitBrowser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); await webkitBrowser?.close(); });

const ENGINES = ["chromium", "webkit"];
const PHONE = { width: 390, height: 844 };

/** The fixture as an app's development build bundles it, on a page of `engine`'s with the real stylesheet; the console's errors are collected. */
async function devPage(engine, body, { viewport = { width: 1000, height: 800 }, touch = false } = {}) {
  const { build } = await import("esbuild");
  const host = engine === "webkit" ? (webkitBrowser ??= await webkit.launch()) : browser;
  const page = await host.newPage({ viewport, hasTouch: touch });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
  await page.setContent(`<!doctype html><html data-theme="dark" lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><style>body { margin: 0; background: var(--basalt-surface-page); color: var(--basalt-text-primary); } button, input, textarea { font: inherit; }</style></head><body><div id="root"></div></body></html>`);
  const script = (await build({
    stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import * as B from "./dist/index.js"; ${body}`, resolveDir: pkg, loader: "tsx" },
    bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' },
  })).outputFiles[0].text;
  await page.addScriptTag({ content: script });
  return { page, errors };
}

const center = async (page, selector) => { const box = await page.locator(selector).boundingBox(); return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
const height = (page, selector) => page.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().height), selector);
const top = (page, selector) => page.evaluate((s) => Math.round(document.querySelector(s).getBoundingClientRect().top), selector);

// ---- 1. The tray's sheet, case 3
describe("1: a row the reader pressed in the tray's sheet closes its seat when it leaves, however late", () => {
  // A review row (tall, as CIMIP's review of an action is) above two that wait. Decide answers a network round trip later (window.delay); window.drop
  // takes a row away with no press of the reader's.
  const TRAY = `
function App() {
  const [rows, setRows] = React.useState(["review", "a", "b"]);
  window.drop = (k) => setRows((r) => r.filter((x) => x !== k));
  const decide = (k) => setTimeout(() => setRows((r) => r.filter((x) => x !== k)), window.delay ?? 400);
  return <div style={{ padding: 16 }}><B.Tray label="Waiting on you" summary={(n) => n + " waiting"} open onOpenChange={() => {}}>
    {rows.map((k) => <B.TrayRow key={k} actions={<B.Button size="sm" id={"decide-" + k} onClick={() => decide(k)}>{k === "review" ? "Approve" : "Admit"}</B.Button>}>
      {k === "review" ? <div style={{ height: 320 }}>Rye levain, batch 0412: raise the proof to 26 degrees</div> : "Order " + k + " needs a second proof"}
    </B.TrayRow>)}
  </B.Tray></div>;
}
createRoot(document.getElementById("root")).render(<App />);`;
  const state = (page) => page.evaluate(() => ({
    rows: [...document.querySelectorAll(".basalt-tray-sheet [data-tray-key]")].map((r) => r.getAttribute("data-tray-key")),
    seats: [...document.querySelectorAll(".basalt-tray-sheet [data-tray-seat]")].map((r) => r.getAttribute("data-tray-seat")),
  }));

  for (const engine of ENGINES) {
    test(`${engine}: at 390 by 844 with a mouse resting on the sheet, Approve answered 400ms later closes the review's seat; the sheet holds only the rows that wait`, async () => {
      const { page, errors } = await devPage(engine, TRAY, { viewport: PHONE });
      try {
        await page.waitForSelector(".basalt-tray-sheet #decide-review");
        await page.waitForTimeout(400);
        const reviewHeight = await height(page, '.basalt-tray-sheet [data-tray-key="review"]');
        const rowsHeight = await height(page, ".basalt-tray-sheet-rows");
        const at = await center(page, ".basalt-tray-sheet #decide-review");
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        await page.mouse.up();
        // Well past the press's two tasks: the answer is the network's.
        await page.waitForTimeout(150);
        assert.deepEqual((await state(page)).rows, ["review", "a", "b"], "the answer has not landed yet");
        await page.waitForFunction(() => !document.querySelector('.basalt-tray-sheet [data-tray-key="review"]'));
        await page.waitForTimeout(50);
        const after = await state(page);
        assert.deepEqual(after.seats, [], "no empty seat stands where the decided review was");
        assert.deepEqual(after.rows, ["a", "b"]);
        // The sheet stands on the window's foot: the review's room is gone from its rows (the sheet is shorter by it), and no empty box is left.
        const left = await height(page, ".basalt-tray-sheet-rows");
        assert.ok(Math.abs(left - (rowsHeight - reviewHeight)) <= 1, `the rows that wait are all the sheet holds (${rowsHeight} less the review's ${reviewHeight}, within its divider: ${left})`);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });

    test(`${engine}: a row that leaves with no press of the reader's keeps its seat under the pointer, as before; the seat closes when the pointer leaves`, async () => {
      const { page, errors } = await devPage(engine, TRAY, { viewport: PHONE });
      try {
        await page.waitForSelector(".basalt-tray-sheet #decide-b");
        await page.waitForTimeout(400);
        const bTop = await top(page, '.basalt-tray-sheet [data-tray-key="b"]');
        const at = await center(page, ".basalt-tray-sheet #decide-b");
        await page.mouse.move(at.x, at.y);
        await page.waitForTimeout(50);
        await page.evaluate(() => window.drop("a"));
        await page.waitForTimeout(100);
        assert.deepEqual((await state(page)).seats, ["a"], "the row that left on its own keeps its seat");
        assert.equal(await top(page, '.basalt-tray-sheet [data-tray-key="b"]'), bTop, "the row under the pointer moved 0px");
        await page.mouse.move(at.x, 2);
        await page.waitForTimeout(100);
        assert.deepEqual((await state(page)).seats, [], "the pointer left the rows: the seat closes");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });

    test(`${engine}: a pressed row closes its seat; another row that leaves on its own in the same wait keeps its own`, async () => {
      const { page, errors } = await devPage(engine, TRAY, { viewport: PHONE });
      try {
        await page.waitForSelector(".basalt-tray-sheet #decide-review");
        await page.waitForTimeout(400);
        await page.evaluate(() => { window.delay = 300; });
        const at = await center(page, ".basalt-tray-sheet #decide-review");
        await page.mouse.move(at.x, at.y);
        await page.mouse.down();
        await page.mouse.up();
        await page.waitForTimeout(100);
        await page.evaluate(() => window.drop("b"));
        await page.waitForTimeout(50);
        assert.deepEqual((await state(page)).seats, ["b"], "b left with no press: its seat is held");
        await page.waitForFunction(() => !document.querySelector('.basalt-tray-sheet [data-tray-key="review"]'));
        await page.waitForTimeout(50);
        const after = await state(page);
        assert.deepEqual(after.rows, ["a"]);
        assert.deepEqual(after.seats, ["b"], "the review's seat closed; b's is still held under the pointer");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
});

// ---- 3. The mention picker below pinned bars
describe("3: MentionPicker opens above the field when what is pinned at the bottom covers the room under it", () => {
  const OPTIONS = `[{ label: "Ana Ruiz", value: "ana" }, { label: "Ben Ola", value: "ben" }]`;
  const PAGE = (body) => `
function App() {
  const ref = React.useRef(null);
  return <>{${body}}<B.MentionPicker field={ref} options={${OPTIONS}} label="Mention someone" /></>;
}
createRoot(document.getElementById("root")).render(<App />);`;
  // A composer docked at the window's foot (marked, as AppShell's foot is), its action row under the field, and the tab bar under it.
  const DOCKED = PAGE(`<><div style={{ height: 1600 }}>Gauge 14, outer harbour</div>
    <div data-pinned-edge="bottom" id="dock" style={{ position: "fixed", insetInline: 0, bottom: 0, padding: 16, background: "var(--basalt-surface-page)" }}>
      <B.Textarea ref={ref} id="field" aria-label="Note" rows={1} />
      <div id="actions" style={{ height: 44, marginBlockEnd: 120 }}>Attach, Send</div>
    </div></>`);
  // A field in the flow over an app's own fixed bar, unmarked.
  const UNMARKED = PAGE(`<><div style={{ height: 560 }} /><div style={{ paddingInline: 16 }}><B.Textarea ref={ref} id="field" aria-label="Note" rows={1} /></div>
    <div id="bar" style={{ position: "fixed", insetInline: 0, bottom: 0, height: 200, background: "var(--basalt-surface-page)" }}>Readings</div></>`);
  // A field over Basalt's own tab bar.
  const TABS = PAGE(`<><div style={{ height: 680 }} /><div style={{ paddingInline: 16 }}><B.Textarea ref={ref} id="field" aria-label="Note" rows={1} /></div>
    <B.TabBar id="bar"><B.TabBarItem href="#a" icon={B.HomeGlyph} current>Tides</B.TabBarItem><B.TabBarItem href="#b" icon={B.HomeGlyph}>Gauges</B.TabBarItem><B.TabBarItem href="#c" icon={B.HomeGlyph}>Alerts</B.TabBarItem></B.TabBar></>`);
  // Nothing pinned below: the picker opens under the trigger's line, as before.
  const OPEN = PAGE(`<><div style={{ height: 560 }} /><div style={{ paddingInline: 16 }}><B.Textarea ref={ref} id="field" aria-label="Note" rows={1} /></div><div style={{ height: 400 }} /></>`);

  const type = async (page) => {
    await page.click("#field");
    await page.keyboard.type("Swell @");
    await page.waitForSelector('[role="listbox"]');
    await page.waitForTimeout(100);
  };
  const boxes = (page, ...selectors) => page.evaluate((list) => list.map((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { top: r.top, bottom: r.bottom } : null; }), selectors);
  const side = (page) => page.evaluate(() => document.querySelector(".basalt-mention-positioner")?.dataset.side);

  for (const engine of ENGINES) {
    test(`${engine}: at 390 by 844, a composer docked at the foot: the picker opens above the field, never over the action row`, async () => {
      const { page, errors } = await devPage(engine, DOCKED, { viewport: PHONE });
      try {
        await type(page);
        const [list, field, actions] = await boxes(page, '[role="listbox"]', "#field", "#actions");
        assert.equal(await side(page), "top", "above the field");
        assert.ok(list.bottom <= field.top, `the list (${list.top} to ${list.bottom}) ends above the field (${field.top})`);
        assert.ok(list.bottom <= actions.top, "and so never over the action row");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });

    for (const [name, body] of [["an app's own fixed bar, unmarked", UNMARKED], ["the tab bar", TABS]]) {
      test(`${engine}: at 390 by 844, a field over ${name}: the list fits above the window's edge but not above the bar, so it opens above the field`, async () => {
        const { page, errors } = await devPage(engine, body, { viewport: PHONE });
        try {
          await type(page);
          const [list, field, bar] = await boxes(page, '[role="listbox"]', "#field", "#bar, .basalt-tabbar");
          assert.ok(bar.top > field.bottom, `the bar is under the field (${bar.top}, ${field.bottom})`);
          assert.ok(list.bottom - list.top < 844 - field.bottom, "the list would fit between the field and the window's edge");
          assert.equal(await side(page), "top");
          assert.ok(list.bottom <= field.top && list.bottom <= bar.top, `the list (${list.top} to ${list.bottom}) covers neither the field nor the bar (${bar.top})`);
          assert.deepEqual(errors, []);
        } finally { await page.close(); }
      });
    }

    test(`${engine}: with nothing pinned below, the picker still opens under the trigger's line`, async () => {
      const { page, errors } = await devPage(engine, OPEN, { viewport: PHONE });
      try {
        await type(page);
        const [list, field] = await boxes(page, '[role="listbox"]', "#field");
        assert.equal(await side(page), "bottom");
        assert.ok(list.top >= field.top, "below the trigger's line");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
});
