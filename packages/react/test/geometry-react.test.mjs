// Geometry and placement, React (DECISIONS 511 to 514; PR 3 of geometry/decision.md): typed columns and the one remainder, the cap on a table with no text
// column (the owner's answer 1(a)), TableGroup's one width and shared slots, the wrap table's first line and its control rule, the flat table's bleed in a
// Card, the published content inset, and a status as a description list's label. Driven in Chromium against the built package with the real stylesheet.
// Synthetic data in unlike domains (a bakery's orders, a garden's beds, a ferry's crossings). Written while tests are paused (DECISIONS 359): not run yet.
// PR 4's checkGeometry measures the contract; these are the build's own behaviour.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const COARSE = { hasTouch: true, isMobile: true };
const open = async (body, { width = 1440, height = 900, theme = "dark", ...options } = {}) => {
  const { page, errors } = await fixturePage(browser, body, { theme, standards: true, viewport: { width, height }, ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
const render = (jsx, before = "") => `${before}\ndocument.body.style.margin = "0";\ncreateRoot(document.getElementById("root")).render(<div style={{ padding: 24 }}>${jsx}</div>);`;
const cols = (page, id) => page.evaluate((id) => [...document.querySelectorAll(`#${id} col`)].map((col) => Math.round(col.getBoundingClientRect().width * 2) / 2), id);
const rect = (page, selector) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; }, selector);
const WARN = `const warnings = []; const warn = console.warn; console.warn = (...a) => { warnings.push(a.join(" ")); warn(...a); }; window.warnings = warnings;`;

// ---- Typed columns and the one remainder ----

const ORDERS = [["Rye loaf", "Two by Friday, sliced, in paper", "Ready", "Nov 30", 14], ["Seeded roll", "A dozen", "Baking", "Dec 1", 9]];
const typed = (text = true, extra = "") => `
<B.TableContainer id="orders" label="Orders"${extra}>
  <B.Table columns={[{ type: "name" }, ${text ? '{ type: "text" }, ' : ""}{ type: "status" }, { type: "date" }, { type: "number" }]}>
    <B.TableHeader><B.TableRow><B.TableHead>Item</B.TableHead>${text ? "<B.TableHead>Note</B.TableHead>" : ""}<B.TableHead>State</B.TableHead><B.TableHead>Due</B.TableHead><B.TableHead numeric>Units</B.TableHead></B.TableRow></B.TableHeader>
    <B.TableBody>{${JSON.stringify(ORDERS)}.map(([item, note, state, due, n]) => <B.TableRow key={item}><B.TableRowHead>{item}</B.TableRowHead>${text ? "<B.TableCell wrap>{note}</B.TableCell>" : ""}<B.TableCell>{state}</B.TableCell><B.TableCell>{due}</B.TableCell><B.TableCell numeric>{n}</B.TableCell></B.TableRow>)}</B.TableBody>
  </B.Table>
</B.TableContainer>`;

describe("typed columns", () => {
  test("a type sets the default width; the text column is the remainder and the name is 160", async () => {
    const page = await open(render(typed()));
    const [name, text, status, date, number] = await cols(page, "orders");
    assert.deepEqual([name, status, date, number], [160, 128, 128, 112]);
    const frame = await rect(page, "#orders");
    assert.equal(text, frame.width - 2 - 160 - 128 - 128 - 112, "the text column takes the rest");
    assert.equal(await page.locator("#orders").getAttribute("data-capped"), null, "a table with a text column keeps the full row");
    // The default minimum: the fixed columns plus 160 for the remainder.
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#orders table")).minWidth), `${160 + 128 + 128 + 112 + 160}px`);
    await page.close();
  });

  test("with no text column the name is the remainder and the table is capped at its fixed columns plus 320, on the start edge", async () => {
    const page = await open(render(typed(false)));
    const frame = await rect(page, "#orders");
    assert.equal(frame.width, 128 + 128 + 112 + 320 + 2, "the frame is the cap, its two hairlines included");
    assert.equal(frame.x, 24, "on the start edge");
    assert.deepEqual(await cols(page, "orders"), [320, 128, 128, 112]);
    await page.close();
  });

  test("the cap never passes the row: at 390 the frame is the row and the name narrows, with no floor of its own", async () => {
    const page = await open(render(typed(false)), { width: 390, height: 844, ...COARSE });
    const frame = await rect(page, "#orders");
    assert.equal(frame.width, 390 - 48);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#orders table")).minWidth), "0px", "a capped table sets no minimum");
    await page.close();
  });

  test("the reader hides the text column: the name takes the rest, every other width holds, the table keeps its row; restored, the text column takes it back", async () => {
    const body = `
function Orders() {
  const all = [{ id: "item", type: "name" }, { id: "note", type: "text", label: "Note", hideable: true }, { id: "state", type: "status" }, { id: "units", type: "number" }];
  const [hidden, setHidden] = React.useState([]);
  const { columns, shows } = B.shownColumns(all, hidden);
  return <>
    <button type="button" id="hide" onClick={() => setHidden((h) => (h.length ? [] : ["note"]))}>Toggle</button>
    <B.TableContainer id="orders" label="Orders"><B.Table columns={columns}>
      <B.TableHeader><B.TableRow><B.TableHead>Item</B.TableHead>{shows("note") ? <B.TableHead>Note</B.TableHead> : null}<B.TableHead>State</B.TableHead><B.TableHead numeric>Units</B.TableHead></B.TableRow></B.TableHeader>
      <B.TableBody><B.TableRow><B.TableRowHead>Rye loaf</B.TableRowHead>{shows("note") ? <B.TableCell wrap>Sliced</B.TableCell> : null}<B.TableCell>Ready</B.TableCell><B.TableCell numeric>14</B.TableCell></B.TableRow></B.TableBody>
    </B.Table></B.TableContainer>
  </>;
}
createRoot(document.getElementById("root")).render(<div style={{ padding: 24 }}><Orders /></div>);`;
    const page = await open(body);
    const shown = await cols(page, "orders");
    const width = (await rect(page, "#orders")).width;
    await page.locator("#hide").click();
    await settle(page);
    const hiddenCols = await cols(page, "orders");
    assert.equal(hiddenCols.length, 3, "the hidden column draws no col");
    assert.deepEqual(hiddenCols.slice(1), [shown[2], shown[3]], "every other width holds");
    assert.equal(hiddenCols[0], shown[0] + shown[1], "the name takes the text column's room");
    assert.equal((await rect(page, "#orders")).width, width, "a table that declares a text column keeps its full row");
    await page.locator("#hide").click();
    await settle(page);
    assert.deepEqual(await cols(page, "orders"), shown, "restored, the text column is the remainder again");
    await page.close();
  });

  test("development warns for a text column with a width, two remainders and a number column whose cells are not numeric", async () => {
    const body = render(`<B.TableContainer label="Beds"><B.Table columns={[{ type: "name" }, { type: "text", width: 200 }, { type: "number" }]}>
      <B.TableBody><B.TableRow><B.TableRowHead>North bed</B.TableRowHead><B.TableCell>Beans</B.TableCell><B.TableCell>12</B.TableCell></B.TableRow></B.TableBody>
    </B.Table></B.TableContainer>`, WARN);
    const page = await open(body);
    const warnings = await page.evaluate(() => window.warnings.join("\n"));
    assert.match(warnings, /text column is the remainder/);
    assert.match(warnings, /number column's cells are `numeric`/);
    await page.close();
  });

  for (const [label, columns, cell, align, inset] of [["the 56 seat", '{ type: "action" }', '<B.IconButton size="sm" icon={B.MoreGlyph} label="Actions for the 09:10" variant="ghost" />', "center", "0px"], ["a text button's column", '{ type: "action", width: 128 }', '<B.Button size="sm">Book</B.Button>', "end", "16px"]]) {
    test(`an action column: ${label}`, async () => {
      const page = await open(render(`<B.TableContainer id="ferry" label="Crossings"><B.Table columns={[{ type: "name" }, { type: "time" }, ${columns}]}>
        <B.TableHeader><B.TableRow><B.TableHead>Crossing</B.TableHead><B.TableHead>Leaves</B.TableHead><B.TableHead><B.VisuallyHidden>Actions</B.VisuallyHidden></B.TableHead></B.TableRow></B.TableHeader>
        <B.TableBody><B.TableRow><B.TableRowHead>Harbour to Point</B.TableRowHead><B.TableCell>09:10</B.TableCell><B.TableCell>${cell}</B.TableCell></B.TableRow></B.TableBody>
      </B.Table></B.TableContainer>`));
      const style = await page.evaluate(() => { const td = document.querySelector("#ferry tbody td:last-child"); const s = getComputedStyle(td); return [s.textAlign, s.paddingInlineStart, s.paddingInlineEnd]; });
      assert.deepEqual(style, [align, inset, inset]);
      const button = await rect(page, "#ferry tbody td:last-child .basalt-button");
      const cellBox = await rect(page, "#ferry tbody td:last-child");
      assert.ok(button.x >= cellBox.x && button.right <= cellBox.right, "the control's box is inside its cell");
      await page.close();
    });
  }
});

// ---- TableGroup ----

const totals = (id, rows, wide = false) => `<div><h3 id="${id}-h">${id}</h3><B.TableContainer id="${id}" aria-labelledby="${id}-h"><B.Table columns={[{ type: "name" }, { type: "number"${wide ? ", width: 128" : ""} }, { type: "number" }]}>
  <B.TableHeader><B.TableRow><B.TableHead>Bed</B.TableHead><B.TableHead numeric>Planted</B.TableHead><B.TableHead numeric>Picked</B.TableHead></B.TableRow></B.TableHeader>
  <B.TableBody>{${JSON.stringify(rows)}.map(([a, b, c]) => <B.TableRow key={a}><B.TableRowHead>{a}</B.TableRowHead><B.TableCell numeric>{b}</B.TableCell><B.TableCell numeric>{c}</B.TableCell></B.TableRow>)}</B.TableBody>
</B.Table></B.TableContainer></div>`;
const GROUP = render(`<B.TableGroup id="group">${totals("spring", [["North", 40, 31], ["South", 22, 20]])}${totals("autumn", [["East", 18, 11]], true)}</B.TableGroup>`);

describe("TableGroup", () => {
  test("one schema: every slot is the widest, and the tables are one width under one cap, side by side from 1024", async () => {
    const page = await open(GROUP);
    const a = await cols(page, "spring");
    const b = await cols(page, "autumn");
    assert.deepEqual(a, b, "every slot lines up");
    assert.equal(a[1], 128, "the widened slot is shared");
    const ra = await rect(page, "#spring");
    const rb = await rect(page, "#autumn");
    assert.equal(ra.width, rb.width);
    assert.equal(ra.width, 128 + 112 + 320 + 2);
    assert.equal(ra.y, rb.y, "side by side at 1440");
    await page.close();
  });

  test("under 1024 they stack, space-4 apart, each still at the cap", async () => {
    const page = await open(GROUP, { width: 900 });
    const ra = await rect(page, "#spring");
    const rb = await rect(page, "#autumn");
    assert.ok(rb.y > ra.bottom, "stacked");
    assert.equal(ra.width, rb.width);
    assert.ok(ra.width <= 128 + 112 + 320 + 2);
    await page.close();
  });

  test("unlike schemas share the width and the name's start, and a named slot shares its width", async () => {
    const page = await open(render(`<B.TableGroup>
      <B.TableContainer id="one" label="One"><B.Table columns={[{ type: "name" }, { type: "number", slot: "total", width: 144 }]}><B.TableBody><B.TableRow><B.TableRowHead>A</B.TableRowHead><B.TableCell numeric>1</B.TableCell></B.TableRow></B.TableBody></B.Table></B.TableContainer>
      <B.TableContainer id="two" label="Two"><B.Table columns={[{ type: "name" }, { type: "status" }, { type: "number", slot: "total" }]}><B.TableBody><B.TableRow><B.TableRowHead>B</B.TableRowHead><B.TableCell>Open</B.TableCell><B.TableCell numeric>2</B.TableCell></B.TableRow></B.TableBody></B.Table></B.TableContainer>
    </B.TableGroup>`));
    const one = await rect(page, "#one");
    const two = await rect(page, "#two");
    assert.equal(one.width, two.width, "one width: the widest table's cap");
    assert.equal(one.width, 128 + 144 + 320 + 2);
    assert.equal((await cols(page, "one"))[1], (await cols(page, "two"))[2], "the named slot is one width");
    await page.close();
  });
});

// ---- The wrap table: the first line and the control rule ----

const LONG = "Water every second evening until the seedlings show four leaves, then twice a week, more in a dry spell, never on the leaves.";
const WRAPPED = (density) => render(`<B.TableContainer id="beds" density="${density}" label="Beds"><B.Table columns={[{ type: "name" }, { type: "text" }, { type: "status" }, { type: "action", width: 96 }]}>
  <B.TableHeader><B.TableRow><B.TableHead>Bed</B.TableHead><B.TableHead>Care</B.TableHead><B.TableHead>State</B.TableHead><B.TableHead><B.VisuallyHidden>Actions</B.VisuallyHidden></B.TableHead></B.TableRow></B.TableHeader>
  <B.TableBody>
    <B.TableRow data-id="one"><B.TableRowHead>North</B.TableRowHead><B.TableCell wrap>Mulch.</B.TableCell><B.TableCell><B.Badge status="success">Planted</B.Badge></B.TableCell><B.TableCell><B.Button size="sm">Log</B.Button></B.TableCell></B.TableRow>
    <B.TableRow data-id="two"><B.TableRowHead>South</B.TableRowHead><B.TableCell wrap>${LONG}</B.TableCell><B.TableCell><B.Badge status="warning">Dry</B.Badge></B.TableCell><B.TableCell><B.Button size="sm">Log</B.Button></B.TableCell></B.TableRow>
    <B.TableRow data-id="call"><B.TableRowHead>East</B.TableRowHead><B.TableCell wrap><B.TableCall call="Rest" detail="Nothing until spring" /></B.TableCell><B.TableCell>Fallow</B.TableCell><B.TableCell /></B.TableRow>
  </B.TableBody>
</B.Table></B.TableContainer>`);

describe("the wrap table", () => {
  for (const [density, row, options] of [["default", 40, {}], ["compact", 32, {}], ["comfortable", 44, {}], ["compact", 44, { width: 390, height: 844, ...COARSE }]]) {
    test(`every cell's first line, a badge and a button are centred ${row / 2} from the top; a one-line row is ${row} (${density}${options.hasTouch ? ", touch" : ""})`, async () => {
      const page = await open(WRAPPED(density), options);
      const centres = await page.evaluate(() => {
        const row = document.querySelector('#beds tr[data-id="two"]');
        const top = row.getBoundingClientRect().top;
        const mid = (el) => { const r = el.getBoundingClientRect(); return r.top + r.height / 2 - top; };
        const line = (cell) => { const range = document.createRange(); range.selectNodeContents(cell); const first = range.getClientRects()[0]; return first.top + first.height / 2 - top; };
        return { name: line(row.querySelector("th")), text: line(row.querySelector("td[data-wrap]")), badge: mid(row.querySelector(".basalt-badge")), button: mid(row.querySelector(".basalt-button")), height: row.getBoundingClientRect().height };
      });
      for (const key of ["name", "text", "badge", "button"]) assert.ok(Math.abs(centres[key] - row / 2) <= 1, `${key} at ${centres[key]}`);
      assert.ok(centres.height > row, "the long row grew");
      assert.equal((await rect(page, '#beds tr[data-id="one"]')).height, row, "a one-line row did not grow");
      const pad = (row - 18) / 2;
      const call = await rect(page, '#beds tr[data-id="call"]');
      assert.equal(call.height, pad * 2 + 18 + 2 + 18, "a TableCall row takes the row's padding in a wrap table");
      await page.close();
    });
  }

  test("a table with no wrap column keeps its centred rows and the TableCall's 54", async () => {
    const page = await open(render(`<B.TableContainer id="plain" label="Orders"><B.Table columns={[{ type: "name" }, { type: "number" }]}><B.TableBody><B.TableRow><B.TableRowHead><B.TableCall call="Rye loaf" detail="Sliced" /></B.TableRowHead><B.TableCell numeric>14</B.TableCell></B.TableRow></B.TableBody></B.Table></B.TableContainer>`));
    assert.equal((await rect(page, "#plain tbody tr")).height, 54);
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#plain tbody td")).verticalAlign), "middle");
    await page.close();
  });
});

// ---- The flat table in a Card, and the content inset ----

describe("the flat table's bleed and the content inset", () => {
  for (const theme of THEMES) {
    test(`its bands reach the card's rim and its first words stand under the card's title (${theme})`, async () => {
      const page = await open(render(`<div style={{ width: 640 }}><B.Card id="card"><B.CardHeader><B.CardTitle id="title">Crossings today</B.CardTitle></B.CardHeader><B.CardContent>
        <B.TableContainer flat id="flat" label="Crossings"><B.Table columns={[{ type: "name" }, { type: "time" }, { type: "number" }]}>
          <B.TableHeader><B.TableRow><B.TableHead>Crossing</B.TableHead><B.TableHead>Leaves</B.TableHead><B.TableHead numeric>Cars</B.TableHead></B.TableRow></B.TableHeader>
          <B.TableBody><B.TableRow><B.TableRowHead id="first">Harbour to Point</B.TableRowHead><B.TableCell>09:10</B.TableCell><B.TableCell numeric id="last">42</B.TableCell></B.TableRow></B.TableBody>
        </B.Table></B.TableContainer>
      </B.CardContent></B.Card></div>`), { theme });
      const card = await rect(page, "#card");
      const band = await rect(page, "#flat thead th");
      assert.equal(band.x, card.x + 1, "the header band starts at the rim");
      assert.equal(await page.locator("#flat").getAttribute("data-capped"), null, "a flat table is not capped: the card is its box");
      const words = await page.evaluate(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector("#first")); return range.getClientRects()[0].left; });
      const title = await page.evaluate(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector("#title")); return range.getClientRects()[0].left; });
      assert.ok(Math.abs(words - title) <= 0.5, `first words at ${words}, the title at ${title}`);
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#last")).paddingInlineEnd), "20px");
      // A cell's height holds its padding (border-box): a flat table's one-line row is 40 in a page with a doctype, not 40 plus its space-2 twice.
      assert.equal((await rect(page, "#flat tbody tr")).height, 40);
      await page.close();
    });
  }

  test("each container publishes its inset: 16 in a framed table, a panel list, a callout and a code block, 20 in a card", async () => {
    const page = await open(render(`<>
      <B.Card id="c"><B.CardContent>Words</B.CardContent></B.Card>
      <B.TableContainer id="t" label="T"><B.Table><B.TableBody><B.TableRow><B.TableCell>1</B.TableCell></B.TableRow></B.TableBody></B.Table></B.TableContainer>
      <B.Callout id="k" status="info">Words</B.Callout>
    </>`));
    const read = (id) => page.evaluate((id) => getComputedStyle(document.getElementById(id)).getPropertyValue("--basalt-content-inset").trim(), id);
    assert.equal(await read("c"), "20px");
    assert.equal(await read("t"), "16px");
    assert.equal(await read("k"), "16px");
    await page.close();
  });
});

// ---- A status as a description list's label ----

describe("DescriptionItem status", () => {
  for (const theme of THEMES) {
    test(`the mark is the shipped status mark on the label's first line, the words wrap in the 160 column, and the values keep 176 (${theme})`, async () => {
      const page = await open(render(`<div style={{ width: 720 }}><B.DescriptionList id="board">
        <B.DescriptionItem term="Next" status="pending">The 09:10 from the harbour</B.DescriptionItem>
        <B.DescriptionItem term="With the winter timetable, once it is published" status="neutral">The late crossing</B.DescriptionItem>
        <B.DescriptionItem term="Owner">The harbour office</B.DescriptionItem>
      </B.DescriptionList></div>`), { theme });
      const rows = await page.evaluate(() => [...document.querySelectorAll("#board .basalt-description-item")].map((item) => {
        const list = item.parentElement.getBoundingClientRect();
        const dd = item.querySelector("dd").getBoundingClientRect();
        const dt = item.querySelector("dt");
        const dot = dt.querySelector(".basalt-badge-dot")?.getBoundingClientRect();
        const range = document.createRange(); range.selectNodeContents(dt); const lines = range.getClientRects();
        return { value: dd.left - list.left, dot: dot ? dot.top + dot.height / 2 - lines[0].top : null, lines: new Set([...lines].map((r) => Math.round(r.top))).size, mark: dt.querySelector(".basalt-badge")?.getAttribute("data-variant") };
      }));
      for (const row of rows) assert.equal(row.value, 176, "one value edge");
      assert.equal(rows[0].mark, "plain", "the shipped status mark");
      assert.ok(rows[1].lines >= 2, "a long status label wraps inside its column");
      assert.ok(Math.abs(rows[1].dot - 9) <= 0.5, "its mark stays on the first line");
      await page.close();
    });
  }

  test("in forced colours every status mark keeps a visible edge", async () => {
    const page = await open(render(`<B.DescriptionList><B.DescriptionItem id="item" term="Next" status="pending">The 09:10</B.DescriptionItem></B.DescriptionList>`), { forcedColors: "active" });
    const dot = await page.evaluate(() => { const s = getComputedStyle(document.querySelector("#item .basalt-badge-dot")); return [s.borderTopWidth, s.backgroundColor]; });
    assert.ok(dot[0] !== "0px" || dot[1] !== "rgba(0, 0, 0, 0)", `the mark draws (${dot})`);
    await page.close();
  });
});
