// The look port, batch O4 (DECISIONS 492, 497, 498, 500): the Data Table's Columns menu in the still table's form, row actions and the selection bar;
// Resizable (a 1px border-divider line, a 3:1 grip, 24 or 44 of hit area, keys and a press that steps); Carousel (scroll-snap, the count, the joined
// arrows, size-carousel-peek); Scroll Area (the fade port made public). Driven in Chromium against the built package with the real stylesheet. Written,
// not run (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const AXE = { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] };
let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const WIDE = { viewport: { width: 1440, height: 900 } };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (jsx, options = {}, prelude = "") => {
  const { page, errors } = await fixturePage(browser, `${prelude}\n${render(jsx)}`, { ...WIDE, ...options });
  await page.addStyleTag({ content: "body { margin: 0; padding: 24px; background: var(--basalt-surface-page); color: var(--basalt-text-primary); font-family: var(--basalt-font-family-sans); }" });
  await settle(page);
  return { page, errors };
};
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; });
const token = (page, name) => page.evaluate((name) => { const probe = document.createElement("i"); probe.style.color = `var(${name})`; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }, name);
const axe = async (page) => {
  await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
  await page.addScriptTag({ content: axeSource });
  return (await page.evaluate((o) => window.axe.run({ exclude: [["[data-base-ui-focus-guard]"]] }, o), AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
};

/* ------------------------------------------------------------------ Resizable */

const PANES = (extra = "") => `<div style={{ width: 1000 }}><B.Resizable label="Resize the list" defaultSize={36} min={24} max={60} ${extra}><B.ResizablePane data-testid="start">Jobs</B.ResizablePane><B.ResizablePane data-testid="end">Detail</B.ResizablePane></B.Resizable></div>`;

describe("Resizable", () => {
  test("the handle is a named separator with its value, its limits and the start pane it controls", async () => {
    const { page, errors } = await open(PANES());
    const handle = page.getByRole("separator", { name: "Resize the list" });
    assert.equal(await handle.getAttribute("aria-orientation"), "vertical");
    assert.deepEqual([await handle.getAttribute("aria-valuenow"), await handle.getAttribute("aria-valuemin"), await handle.getAttribute("aria-valuemax")], ["36", "24", "60"]);
    assert.equal(await handle.getAttribute("aria-valuetext"), "36 percent");
    assert.equal(await handle.getAttribute("aria-controls"), await page.getByTestId("start").getAttribute("id"));
    assert.deepEqual(errors, []);
  });

  test("the start pane is the value's share of the group", async () => {
    const { page } = await open(PANES());
    assert.ok(Math.abs((await box(page.getByTestId("start"))).width - 360) <= 1);
  });

  test("the arrows move 2, Shift 10; Home and End go to the limits; each key commits", async () => {
    const { page } = await open(PANES("onSizeCommit={(n) => { window.committed = [...(window.committed ?? []), n]; }}"));
    const handle = page.getByRole("separator");
    await handle.focus();
    const now = async () => Number(await handle.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowRight");
    assert.equal(await now(), 38);
    await page.keyboard.press("Shift+ArrowLeft");
    assert.equal(await now(), 28);
    await page.keyboard.press("End");
    assert.equal(await now(), 60);
    await page.keyboard.press("ArrowRight");
    assert.equal(await now(), 60, "the maximum holds");
    await page.keyboard.press("Home");
    assert.equal(await now(), 24);
    assert.deepEqual(await page.evaluate(() => window.committed), [38, 28, 60, 60, 24]);
  });

  test("right to left, the left arrow widens the start pane", async () => {
    const { page } = await open(`<div dir="rtl">${PANES()}</div>`);
    const handle = page.getByRole("separator");
    await handle.focus();
    await page.keyboard.press("ArrowLeft");
    assert.equal(await handle.getAttribute("aria-valuenow"), "38");
  });

  test("a press with no drag steps to the default, the maximum and the minimum, and says the value (WCAG 2.5.7)", async () => {
    const { page } = await open(PANES());
    const handle = page.getByRole("separator");
    // The handle moves with each step, so it is measured again for every press.
    const press = async () => { const at = await box(handle); await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2); await page.mouse.down(); await page.mouse.up(); };
    await press();
    assert.equal(await handle.getAttribute("aria-valuenow"), "60", "from the default to the maximum");
    await page.waitForTimeout(500);
    assert.equal(await page.getByRole("status").textContent(), "60 percent");
    await press();
    assert.equal(await handle.getAttribute("aria-valuenow"), "24");
    await press();
    assert.equal(await handle.getAttribute("aria-valuenow"), "36");
  });

  test("a drag moves the handle with the pointer and commits once, at the end", async () => {
    const { page } = await open(PANES("onSizeCommit={(n) => { window.committed = [...(window.committed ?? []), n]; }}"));
    const handle = page.getByRole("separator");
    const at = await box(handle);
    await page.mouse.move(at.x + at.width / 2, at.y + 20);
    await page.mouse.down();
    await page.mouse.move(at.x + at.width / 2 + 100, at.y + 20, { steps: 5 });
    assert.equal(await page.locator(".basalt-resizable").getAttribute("data-dragging"), "");
    await page.mouse.up();
    assert.equal(await handle.getAttribute("aria-valuenow"), "46", "100px of 1000 is 10 percent");
    assert.deepEqual(await page.evaluate(() => window.committed), [46]);
  });

  for (const theme of THEMES) {
    test(`the line is 1px of border-divider and the grip the plate with a border-input edge, 8 by 24, round (${theme})`, async () => {
      const { page } = await open(PANES(), { theme });
      const line = await page.locator(".basalt-resizable-handle").evaluate((el) => { const s = getComputedStyle(el, "::before"); return { width: s.borderInlineStartWidth, colour: s.borderInlineStartColor }; });
      assert.deepEqual(line, { width: "1px", colour: await token(page, "--basalt-border-divider") });
      const grip = await page.locator(".basalt-resizable-grip").evaluate((el) => { const s = getComputedStyle(el); return { w: s.width, h: s.height, edge: s.borderTopColor, radius: s.borderTopLeftRadius }; });
      assert.deepEqual([grip.w, grip.h, grip.edge], ["8px", "24px", await token(page, "--basalt-border-input")]);
      assert.ok(parseFloat(grip.radius) >= 4);
      assert.deepEqual(await axe(page), []);
    });
  }

  test("the hit area is 24 wide on a fine pointer and 44 on touch", async () => {
    const fine = await open(PANES());
    assert.equal((await box(fine.page.getByRole("separator"))).width, 24);
    const touch = await open(PANES(), { viewport: { width: 1024, height: 768 }, hasTouch: true, isMobile: true, viewportMeta: true });
    assert.equal((await box(touch.page.getByRole("separator"))).width, 44);
  });

  test("focus is the +2 ring round the grip", async () => {
    const { page } = await open(PANES());
    await page.keyboard.press("Tab");
    const ring = await page.locator(".basalt-resizable-grip").evaluate((el) => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineOffset]; });
    assert.deepEqual(ring, ["solid", "2px", "2px"]);
  });

  test("under 720 the panes stack, full width, and there is no handle", async () => {
    const { page } = await open(`<B.Resizable label="Resize the list" defaultSize={36}><B.ResizablePane data-testid="start">Jobs</B.ResizablePane><B.ResizablePane data-testid="end">Detail</B.ResizablePane></B.Resizable>`, { viewport: { width: 390, height: 800 } });
    assert.equal(await page.getByRole("separator").count(), 0, "the handle is not drawn, so it is no stop");
    const [a, b] = [await box(page.getByTestId("start")), await box(page.getByTestId("end"))];
    assert.equal(a.width, b.width);
    assert.ok(b.y >= a.bottom);
  });
});

/* ------------------------------------------------------------------ Carousel */

const SLIDES = `<B.Carousel title="Workshops" previousLabel="Previous workshops" nextLabel="Next workshops">{Array.from({ length: 6 }, (_, i) => <B.Card key={i} data-testid={"s" + i} style={{ height: 120 }}>Slide {i + 1}</B.Card>)}</B.Carousel>`;

describe("Carousel", () => {
  test("a carousel of slides, each a group labelled N of M, named by its title", async () => {
    const { page, errors } = await open(`<div style={{ width: 1180 }}>${SLIDES}</div>`);
    const region = page.locator("section.basalt-carousel");
    assert.equal(await region.getAttribute("aria-roledescription"), "carousel");
    // The section is a named group and the scrolling track the one region the title names (DECISIONS 522), so no two landmarks share a name.
    assert.equal(await region.getAttribute("role"), "group");
    assert.equal(await page.getByRole("group", { name: "Workshops" }).count(), 1, "the carousel is a group named by its title");
    assert.equal(await page.getByRole("region", { name: "Workshops" }).count(), 1, "one region, the track, is named by the title");
    const slides = page.locator('[aria-roledescription="slide"]');
    assert.equal(await slides.count(), 6);
    assert.equal(await slides.nth(2).getAttribute("aria-label"), "3 of 6");
    assert.deepEqual(errors, []);
  });

  test("three across from 1024, two from 720, size-carousel-peek under 720, space-4 apart", async () => {
    for (const [width, across] of [[1440, 3], [800, 2]]) {
      const { page } = await open(`<div style={{ width: ${width - 48} }}>${SLIDES}</div>`, { viewport: { width, height: 800 } });
      const [a, b] = [await box(page.getByTestId("s0")), await box(page.getByTestId("s1"))];
      assert.equal(Math.round(b.x - a.right), 16);
      const track = await box(page.locator(".basalt-carousel-track"));
      assert.ok(Math.abs(across * a.width + (across - 1) * 16 - (track.width - 8)) <= 2, `${across} across at ${width}`);
    }
    const { page } = await open(SLIDES, { viewport: { width: 390, height: 800 } });
    const track = await page.locator(".basalt-carousel-track").evaluate((el) => el.clientWidth - 8);
    assert.ok(Math.abs((await box(page.getByTestId("s0"))).width - track * 0.84) <= 1);
  });

  test("the count is 1–3 of 6; Previous is off at the start but keeps focus; Next scrolls by one slide; at the end Next is off", async () => {
    const { page } = await open(`<div style={{ width: 1180 }}>${SLIDES}</div>`, { reducedMotion: "reduce" });
    const count = page.locator(".basalt-carousel-count [data-on]");
    assert.equal(await count.textContent(), "1–3 of 6");
    const previous = page.getByRole("button", { name: "Previous workshops" });
    const next = page.getByRole("button", { name: "Next workshops" });
    assert.equal(await previous.getAttribute("aria-disabled"), "true");
    assert.equal(await page.getByRole("group", { name: "Scroll the carousel" }).count(), 1, "the joined pair is a named group");
    await next.click();
    await page.waitForFunction(() => document.querySelector(".basalt-carousel-count [data-on]")?.textContent === "2–4 of 6");
    await next.click();
    await next.click();
    await page.waitForFunction(() => document.querySelector(".basalt-carousel-count [data-on]")?.textContent === "4–6 of 6");
    assert.equal(await next.getAttribute("aria-disabled"), "true");
    assert.equal(await next.evaluate((el) => el === document.activeElement), true, "focus stays on the arrow that turned off");
  });

  test("the track has no scrollbar, snaps, and fades the edge that hides more", async () => {
    const { page } = await open(`<div style={{ width: 1180 }}>${SLIDES}</div>`);
    const track = page.locator(".basalt-carousel-track");
    const s = await track.evaluate((el) => { const c = getComputedStyle(el); return [c.scrollbarWidth, c.scrollSnapType]; });
    assert.deepEqual(s, ["none", "x mandatory"]);
    assert.equal(await track.getAttribute("data-fade"), "inline");
  });

  for (const theme of THEMES) {
    test(`axe finds nothing (${theme})`, async () => {
      const { page } = await open(`<div style={{ width: 1180 }}>${SLIDES}</div>`, { theme });
      assert.deepEqual(await axe(page), []);
    });
  }
});

/* ------------------------------------------------------------------ Scroll Area */

const LOG = `<B.ScrollArea aria-label="Log" data-testid="frame" style={{ maxHeight: 160, width: 320 }}>{Array.from({ length: 30 }, (_, i) => <p key={i} style={{ margin: 0 }}>Line {i + 1}</p>)}</B.ScrollArea>`;

describe("Scroll Area", () => {
  test("the port fills the frame's height, scrolls and fades at the edge that hides more", async () => {
    const { page } = await open(LOG);
    const port = page.locator(".basalt-scroll-area-port");
    assert.equal((await box(port)).height, 160);
    assert.equal(await port.getAttribute("data-fade"), "block");
    const thin = await port.evaluate((el) => [getComputedStyle(el).scrollbarWidth, getComputedStyle(el).overflowY]);
    assert.deepEqual(thin, ["thin", "auto"]);
  });

  test("holding nothing focusable, the port is a named stop and the frame draws the +2 ring, unmasked", async () => {
    const { page } = await open(LOG);
    await page.keyboard.press("Tab");
    const port = page.getByRole("region", { name: "Log" });
    assert.equal(await port.evaluate((el) => el === document.activeElement), true);
    const ring = await page.getByTestId("frame").evaluate((el) => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineOffset, s.maskImage]; });
    assert.deepEqual(ring, ["solid", "2px", "2px", "none"]);
  });

  test("flush in a Card, the ring is drawn inside at −2 and follows the card's bottom corners; standalone it stays +2", async () => {
    const { page } = await open(`<B.Card style={{ padding: 0, overflow: "hidden", width: 320 }}><B.CardHeader divided><B.CardTitle level={4}>Log</B.CardTitle></B.CardHeader>${LOG}</B.Card>`);
    await page.keyboard.press("Tab");
    const ring = await page.getByTestId("frame").evaluate((el) => { const s = getComputedStyle(el); return [s.outlineStyle, s.outlineWidth, s.outlineOffset, s.borderEndStartRadius, s.borderStartStartRadius]; });
    assert.deepEqual(ring.slice(0, 3), ["solid", "2px", "-2px"]);
    assert.equal(ring[3], await page.locator(".basalt-card").evaluate((el) => getComputedStyle(el).borderTopLeftRadius), "the last child follows the card's corner");
    assert.equal(ring[4], "0px", "a frame under the card's head keeps square top corners");
  });

  test("under more contrast the edge is a plain cut", async () => {
    const { page } = await open(LOG, { contrast: "more" });
    assert.equal(await page.locator(".basalt-scroll-area-port").evaluate((el) => getComputedStyle(el).maskImage), "none");
  });
});

/* ------------------------------------------------------------------ Data Table */

const TABLE = `
function Jobs({ start = [], hiddenAtFirst = [] }) {
  const rows = [{ id: "J-1", bike: "Gravel", owner: "Ana", quote: 240 }, { id: "J-2", bike: "Cargo", owner: "Ben", quote: 615 }];
  const [hidden, setHidden] = React.useState(hiddenAtFirst);
  const selection = B.useRowSelection(rows.map((r) => r.id), { defaultSelected: start });
  const columns = [{ id: "select", width: 44 }, { id: "job", width: 96 }, { id: "bike" }, { id: "owner", label: "Owner", width: 144, hideable: true }, { id: "quote", label: "Quote", width: 104, hideable: true }, B.rowActionsColumn()];
  const shown = B.shownColumns(columns, hidden);
  return (
    <div style={{ width: 900 }}>
      <B.DataTableColumns columns={columns} hidden={hidden} onHiddenChange={setHidden} />
      <B.ListBand total={2} page={1} pageSize={25} noun="Jobs" backToTop={false} selected={selection.count} selectionActions={<B.Button>Print tags</B.Button>} onClearSelection={selection.clear}>
        <B.TableContainer label="Jobs">
          <B.Table columns={shown.columns} minWidth={720} pinned={2}>
            <B.TableHeader><B.TableRow>
              <B.TableHead><B.Checkbox {...selection.allProps} /></B.TableHead>
              <B.TableHead data-testid="h-job">Job</B.TableHead>
              <B.TableHead data-testid="h-bike">Bike</B.TableHead>
              {shown.shows("owner") ? <B.TableHead data-testid="h-owner">Owner</B.TableHead> : null}
              {shown.shows("quote") ? <B.TableHead numeric data-testid="h-quote">Quote</B.TableHead> : null}
              <B.TableHead data-testid="h-actions"><B.VisuallyHidden>Actions</B.VisuallyHidden></B.TableHead>
            </B.TableRow></B.TableHeader>
            <B.TableBody>
              {rows.map((r) => (
                <B.TableRow key={r.id} selected={selection.isSelected(r.id)}>
                  <B.TableCell><B.Checkbox {...selection.rowProps(r.id, r.id)} /></B.TableCell>
                  <B.TableRowHead>{r.id}</B.TableRowHead>
                  <B.TableCell>{r.bike}</B.TableCell>
                  {shown.shows("owner") ? <B.TableCell>{r.owner}</B.TableCell> : null}
                  {shown.shows("quote") ? <B.TableCell numeric>{r.quote}</B.TableCell> : null}
                  <B.TableCell><B.DataTableRowActions label={"Actions for " + r.id}><B.MenuItem>Edit</B.MenuItem><B.MenuItem danger>Delete…</B.MenuItem></B.DataTableRowActions></B.TableCell>
                </B.TableRow>
              ))}
            </B.TableBody>
          </B.Table>
        </B.TableContainer>
      </B.ListBand>
    </div>
  );
}`;

describe("Data Table", () => {
  // Geometry PR 3 (DECISIONS 511, Astra's #233 review): a hidden column stays in the list marked `hidden`, so the table keeps its declared minimum and cap.
  test("shownColumns marks a hidden hideable column hidden and keeps one that cannot be hidden", async () => {
    const { page: p2 } = await open(`<Probe />`, {}, `
function Probe() {
  const cols = [{ id: "job", width: 96 }, { id: "bike" }, { id: "owner", label: "Owner", width: 144, hideable: true }, { id: "pinned", label: "Pinned", width: 80 }];
  const a = B.shownColumns(cols, ["owner", "pinned", "bike"]);
  return <output data-testid="o">{a.columns.map((c) => c.id + (c.hidden ? " hidden" : "")).join(",")}|{String(a.shows("owner"))}|{String(a.shows("pinned"))}</output>;
}`);
    assert.equal(await p2.getByTestId("o").textContent(), "job,bike,owner hidden,pinned|false|true");
  });

  test("hiding a column gives its width to the remainder column; every other column keeps its width and alignment", async () => {
    const { page } = await open(`<Jobs />`, {}, TABLE);
    const widths = async () => ({ job: (await box(page.getByTestId("h-job"))).width, bike: (await box(page.getByTestId("h-bike"))).width, quote: (await box(page.getByTestId("h-quote"))).width, actions: (await box(page.getByTestId("h-actions"))).width });
    const at = await widths();
    const quoteAlign = await page.getByTestId("h-quote").evaluate((el) => getComputedStyle(el).textAlign);
    await page.getByRole("button", { name: "Columns" }).click();
    await page.getByRole("menuitemcheckbox", { name: "Owner" }).click();
    await page.keyboard.press("Escape");
    assert.equal(await page.getByTestId("h-owner").count(), 0);
    const now = await widths();
    assert.equal(now.job, at.job);
    assert.equal(now.quote, at.quote);
    assert.equal(now.actions, 56, "the action seat is size-control-5xl");
    assert.equal(now.bike, at.bike + 144, "the remainder column takes the hidden width");
    assert.equal(await page.getByTestId("h-quote").evaluate((el) => getComputedStyle(el).textAlign), quoteAlign);
  });

  test("the Columns menu lists only the columns the reader may hide, checked while they show", async () => {
    const { page } = await open(`<Jobs hiddenAtFirst={["quote"]} />`, {}, TABLE);
    await page.getByRole("button", { name: "Columns" }).click();
    const items = page.getByRole("menuitemcheckbox");
    // The menu opens a frame or more after the press: its rows are read once they are there.
    await items.first().waitFor();
    assert.deepEqual(await items.allTextContents(), ["Owner", "Quote"]);
    assert.equal(await items.nth(0).getAttribute("aria-checked"), "true");
    assert.equal(await items.nth(1).getAttribute("aria-checked"), "false");
  });

  test("a row's actions are a ghost sm More button named for the row, centred in its seat, opening a menu", async () => {
    const { page } = await open(`<Jobs />`, {}, TABLE);
    const more = page.getByRole("button", { name: "Actions for J-2" });
    assert.equal((await box(more)).height, 28);
    const [cell, button] = [await box(page.getByTestId("h-actions")), await box(more)];
    assert.ok(Math.abs(button.x - cell.x - (cell.width - button.width) / 2) <= 1);
    await more.click();
    await page.getByRole("menuitem").first().waitFor();
    assert.equal(await page.getByRole("menuitem", { name: "Delete…" }).count(), 1);
  });

  test("a selection takes the band's row in place: the bar shows, the row is inert, and the table does not move", async () => {
    const { page } = await open(`<Jobs />`, {}, TABLE);
    const table = page.locator(".basalt-table-container");
    const at = await box(table);
    await page.getByRole("checkbox", { name: "Select J-1" }).click();
    await page.getByRole("checkbox", { name: "Select J-2" }).click();
    assert.equal(await page.locator(".basalt-list-band-selected").textContent(), "2 selected");
    assert.equal(await page.locator(".basalt-list-band-part").first().getAttribute("inert"), "");
    assert.equal(await page.getByRole("combobox", { name: "Jobs per page" }).count(), 0, "the band's row is out of the tree while inert");
    assert.deepEqual(await box(table), at, "the table stays where it was");
    await page.waitForTimeout(500);
    assert.ok((await page.getByRole("status").allTextContents()).includes("2 selected"), "the count is said politely");
  });

  test("Clear ends the selection and takes focus to the select-all box", async () => {
    const { page } = await open(`<Jobs start={["J-1"]} />`, {}, TABLE);
    await page.getByRole("button", { name: "Clear" }).focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(".basalt-list-band-selection").getAttribute("inert"), "");
    assert.equal(await page.getByRole("checkbox", { name: "Select all rows" }).evaluate((el) => el === document.activeElement), true);
  });

  for (const theme of THEMES) {
    test(`axe finds nothing with a selection (${theme})`, async () => {
      const { page } = await open(`<Jobs start={["J-1"]} />`, { theme }, TABLE);
      assert.deepEqual(await axe(page), []);
    });
  }
});
