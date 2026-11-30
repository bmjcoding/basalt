// Geometry PR 2 (DECISIONS 511 to 514; foundations, "Geometry and placement"): the wrap table and its first line, the still table's column types, the one
// remainder and the cap, the table group, the core's .pair, and a status as a description list's label. A page composed from a body, opened in Chromium.
// Written from the foundations' section; tests are paused (DECISIONS 359), so this file has not been run. Synthetic data only.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const LONG = "Six review passes; the last two found nothing blocking, and the picture review is still open, so this sentence runs to a second line.";
const BODY = `<main id="main" style="padding: 16px; max-width: 1104px">
  <div class="table-wrap" role="region" aria-label="Plain" tabindex="0"><table id="plain">
    <thead><tr><th scope="col">What</th><th scope="col">State</th><th scope="col">Cause</th><th scope="col"><span class="visually-hidden">Open</span></th></tr></thead>
    <tbody>
      <tr id="p1"><th scope="row">Lead sessions</th><td><span class="badge" data-status="warning">In review</span></td><td style="width: 240px">${LONG}</td><td><button class="btn" data-size="sm" type="button">Open</button></td></tr>
      <tr id="p2"><th scope="row">Fix passes</th><td><span class="badge" data-status="success">Done</span></td><td>One line.</td><td><button class="btn" data-size="sm" type="button">Open</button></td></tr>
      <tr id="p3"><th scope="row"><span class="table-call"><span class="table-call-main">Briefs</span><span class="table-call-detail">By hand</span></span></th><td>Queued</td><td>One line.</td><td></td></tr>
    </tbody></table></div>
  <div class="table-wrap" role="region" aria-label="Typed" tabindex="0"><table id="typed" data-fixed data-pinned="1">
    <colgroup><col data-type="name"><col data-type="status"><col data-type="text"><col data-type="number"><col data-type="action"></colgroup>
    <thead><tr><th scope="col">Pull request</th><th scope="col">State</th><th scope="col">What it changes</th><th scope="col" data-numeric>Passes</th><th scope="col" data-seat><span class="visually-hidden">Copy</span></th></tr></thead>
    <tbody>
      <tr id="t1"><th scope="row">Palettes</th><td><span class="badge" data-status="warning">In review</span></td><td data-wrap>${LONG} ${LONG}</td><td data-numeric>6</td><td data-seat><button class="btn" data-variant="ghost" data-size="sm" data-icon-only type="button" aria-label="Copy"><span data-glyph="copy"></span></button></td></tr>
      <tr id="t3"><th scope="row">In a span</th><td><label class="choice"><input type="checkbox"> Pick</label></td><td data-wrap>One line.</td><td data-numeric>2</td><td data-seat><span><button class="btn" data-variant="ghost" data-size="sm" data-icon-only type="button" aria-label="Copy"><span data-glyph="copy"></span></button></span></td></tr>
      <tr id="t4"><th scope="row">Two actions</th><td><span class="badge">Draft</span></td><td data-wrap>One line.</td><td data-numeric>1</td><td data-seat><span class="cluster"><button class="btn" data-variant="ghost" data-size="sm" data-icon-only type="button" aria-label="Copy"><span data-glyph="copy"></span></button></span></td></tr>
      <tr id="t2"><th scope="row">Calendar</th><td><span class="badge" data-status="success">Merged</span></td><td data-wrap>One line.</td><td data-numeric>5</td><td data-seat><button class="btn" data-variant="ghost" data-size="sm" data-icon-only type="button" aria-label="Copy"><span data-glyph="copy"></span></button></td></tr>
    </tbody></table></div>
  <div class="table-wrap" role="region" aria-label="Untyped still" tabindex="0"><table id="still" data-fixed><colgroup><col><col style="width: 120px"></colgroup>
    <thead><tr><th scope="col">Name</th><th scope="col">When</th></tr></thead>
    <tbody><tr><th scope="row"><span class="table-call"><span class="table-call-main">A call</span><span class="table-call-detail">Its detail</span></span></th><td>Nov 9</td></tr></tbody></table></div>
  <div class="table-wrap" role="region" aria-label="Lone totals" tabindex="0" id="lone"><table data-fixed data-pinned="1">
    <colgroup><col data-type="name"><col data-type="number"><col data-type="number"></colgroup>
    <thead><tr><th scope="col">Project</th><th scope="col" data-numeric>Tokens</th><th scope="col" data-numeric>Share</th></tr></thead>
    <tbody><tr><th scope="row">Orchard</th><td data-numeric>9.12 B</td><td data-numeric>44%</td></tr></tbody></table></div>
  <div class="table-group" id="group">
    <div><p class="small">By project</p><div class="table-wrap" role="region" aria-label="By project" tabindex="0"><table data-fixed data-pinned="1">
      <colgroup><col data-type="name"><col data-type="number" style="--plus: 1"><col data-type="number"></colgroup>
      <thead><tr><th scope="col">Project</th><th scope="col" data-numeric>Last 14 days</th><th scope="col" data-numeric>All dates</th></tr></thead>
      <tbody><tr><th scope="row">Orchard</th><td data-numeric>9.12 B</td><td data-numeric>31.40 B</td></tr></tbody></table></div></div>
    <div><p class="small">By model</p><div class="table-wrap" role="region" aria-label="By model" tabindex="0"><table data-fixed data-pinned="1">
      <colgroup><col data-type="name"><col data-type="number"><col data-type="number"></colgroup>
      <thead><tr><th scope="col">Model</th><th scope="col" data-numeric>Tokens</th><th scope="col" data-numeric>Share</th></tr></thead>
      <tbody><tr><th scope="row">Model one</th><td data-numeric>12.00 B</td><td data-numeric>44%</td></tr></tbody></table></div></div>
  </div>
  <div class="table-wrap" role="region" aria-label="Hidden text" tabindex="0"><table id="hidden-text" data-fixed data-pinned="1">
    <colgroup><col data-type="name"><col data-type="status"><col data-type="text"><col data-type="number"><col data-type="action"></colgroup>
    <thead><tr><th scope="col">Pull request</th><th scope="col">State</th><th scope="col">What it changes</th><th scope="col" data-numeric>Passes</th><th scope="col" data-seat><span class="visually-hidden">Copy</span></th></tr></thead>
    <tbody><tr><th scope="row">Palettes</th><td>In review</td><td data-wrap>Words.</td><td data-numeric>6</td><td data-seat></td></tr></tbody></table></div>
  <div class="table-group" id="small">
    <div class="table-wrap" role="region" aria-label="Small one" tabindex="0"><table data-fixed><colgroup><col data-type="name"><col data-type="number"></colgroup><thead><tr><th scope="col">A</th><th scope="col" data-numeric>N</th></tr></thead><tbody><tr><th scope="row">x</th><td data-numeric>1</td></tr></tbody></table></div>
    <div class="table-wrap" role="region" aria-label="Small two" tabindex="0"><table data-fixed><colgroup><col data-type="name"><col data-type="number"></colgroup><thead><tr><th scope="col">B</th><th scope="col" data-numeric>N</th></tr></thead><tbody><tr><th scope="row">y</th><td data-numeric>2</td></tr></tbody></table></div>
  </div>
  <h2 class="pair" id="pair">Needs your answer <span class="badge">2 of 3 answered</span></h2>
  <dl class="dlist" id="dl">
    <div><dt><span class="status" data-status="pending">With the review tool, once it ships</span></dt><dd>Tokens tied to a pull request go up</dd></div>
    <div><dt>Window</dt><dd>Nov 16 to Nov 29</dd></div>
  </dl>
</main>`;
const html = compose(BODY).html;

/** Each cell's first text line's centre, and its box's centre for a badge or button, from the row's top. */
const firstLines = (page, row) => page.locator(row).evaluate((tr) => {
  const top = tr.getBoundingClientRect().top;
  return [...tr.children].map((cell) => {
    const box = cell.querySelector(":scope > .badge, :scope > .btn");
    if (box) { const r = box.getBoundingClientRect(); return r.top + r.height / 2 - top; }
    const w = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT); let n;
    while ((n = w.nextNode())) {
      if (!n.textContent.trim() || n.parentElement.closest(".visually-hidden")) continue;
      const rg = document.createRange(); rg.selectNodeContents(n); const r = rg.getClientRects()[0];
      if (r) return r.top + r.height / 2 - top;
    }
    return null;
  }).filter((x) => x !== null);
});

describe("a wrap table: every cell padded by the row and on the first line", () => {
  for (const [width, touch, row] of [[1440, false, 40], [390, true, 44]]) {
    test(`the plain table at ${width}: one-line rows are ${row}, and a grown row keeps every first line on the floor`, async () => {
      const { page, context, errors } = await openHtml(browser, html, { width, touch });
      const pad = (row - 18) / 2;
      assert.equal(Math.round(await page.locator("#p2").evaluate((r) => r.getBoundingClientRect().height)), row, "a one-line row with a badge and a button is not grown");
      for (const c of await page.locator("#p1 > *").evaluateAll((cells) => cells.map((c) => [getComputedStyle(c).paddingTop, getComputedStyle(c).verticalAlign]))) {
        assert.deepEqual(c, [`${pad}px`, "top"]);
      }
      const centres = await firstLines(page, "#p1");
      assert.ok(Math.max(...centres) - Math.min(...centres) <= 1, `first lines within 1: ${centres}`);
      assert.ok(Math.abs(centres[0] - row / 2) <= 1, "on the row's floor");
      // A call cell in a wrap table takes the row's padding, not space-2.
      assert.equal(await page.locator("#p3 > th").evaluate((c) => getComputedStyle(c).paddingTop), `${pad}px`);
      assert.deepEqual(errors, []);
      await context.close();
    });
  }

  test("a typed table with a text column is a wrap table; an untyped still table with no wrap cell keeps the middle and its 54 call row", async () => {
    const { page, context } = await openHtml(browser, html);
    const centres = await firstLines(page, "#t1");
    assert.ok(Math.max(...centres) - Math.min(...centres) <= 1, `first lines within 1: ${centres}`);
    assert.equal(Math.round(await page.locator("#t2").evaluate((r) => r.getBoundingClientRect().height)), 40);
    assert.equal(await page.locator("#still tbody th").evaluate((c) => getComputedStyle(c).verticalAlign), "middle");
    assert.equal(Math.round(await page.locator("#still tbody tr").evaluate((r) => r.getBoundingClientRect().height)), 54);
    await context.close();
  });

  test("compact is 7 above and below, and 44 again under 720 with a fine pointer", async () => {
    const compact = html.replace('aria-label="Plain"', 'aria-label="Plain" data-row-density="compact"');
    for (const [width, row] of [[1440, 32], [700, 44]]) {
      const { page, context } = await openHtml(browser, compact, { width });
      assert.equal(await page.locator("#p1 > td").first().evaluate((c) => getComputedStyle(c).paddingTop), `${(row - 18) / 2}px`);
      await context.close();
    }
  });
});

describe("a control keeps its whole target on the first line", () => {
  for (const [width, touch, row] of [[1440, false, 40], [390, true, 44]]) {
    test(`at ${width}: a button in a span, a choice and a group of actions neither grow the row nor leave the first line`, async () => {
      const { page, context } = await openHtml(browser, html, { width, touch });
      for (const id of ["#t3", "#t4"]) {
        const r = await page.locator(id).evaluate((tr) => {
          const top = tr.getBoundingClientRect().top;
          return { h: tr.getBoundingClientRect().height, centres: [...tr.querySelectorAll(".btn, .choice, .badge")].map((b) => { const x = b.getBoundingClientRect(); return [x.top + x.height / 2 - top, x.height]; }), cells: [...tr.cells].map((c) => [c.getBoundingClientRect().top, c.getBoundingClientRect().bottom]) };
        });
        assert.equal(Math.round(r.h), row, `${id} is ${r.h}`);
        for (const [c, h] of r.centres) {
          assert.ok(Math.abs(c - row / 2) <= 1, `${id}: centred on the first line (${c})`);
          if (touch) assert.ok(h >= 44 || h === 22, `${id}: the whole 44 target (${h})`);
        }
      }
      await context.close();
    });
  }
});

describe("column types and the one remainder", () => {
  test("each type has its width, the text column takes the rest, and the 56 seat centres its button with no inset", async () => {
    const { page, context } = await openHtml(browser, html);
    const widths = await page.locator("#typed thead th").evaluateAll((ths) => ths.map((th) => Math.round(th.getBoundingClientRect().width)));
    assert.equal(widths[0], 160); assert.equal(widths[1], 128); assert.equal(widths[3], 112); assert.equal(widths[4], 56);
    const table = await page.locator("#typed").evaluate((t) => t.getBoundingClientRect().width);
    assert.equal(Math.round(widths[2]), Math.round(table - 160 - 128 - 112 - 56));
    const seat = await page.locator("#t2 > td[data-seat]").evaluate((c) => { const b = c.querySelector(".btn").getBoundingClientRect(), r = c.getBoundingClientRect(); return [getComputedStyle(c).paddingLeft, Math.round(b.left - r.left), Math.round(r.right - b.right)]; });
    assert.equal(seat[0], "0px"); assert.equal(seat[1], seat[2]);
    assert.equal(await page.locator("#typed thead th[data-seat]").getAttribute("data-cut"), null, "a hidden header in the seat is no focus stop");
    await context.close();
  });

  test("a table with no text column is capped at its fixed columns plus 320, on the start edge; its name is the remainder", async () => {
    const { page, context } = await openHtml(browser, html);
    const lone = await page.locator("#lone").evaluate((w) => [w.getBoundingClientRect().width, getComputedStyle(w).getPropertyValue("--_fixed").trim()]);
    assert.equal(lone[1], "224px");
    assert.equal(Math.round(lone[0]), 224 + 320 + 2);
    assert.equal(Math.round(await page.locator("#lone thead th").first().evaluate((th) => th.getBoundingClientRect().width)), 320);
    await context.close();
  });

  test("hiding the text column gives the rest to the name and holds every fixed width; showing it takes the rest back", async () => {
    const { page, context } = await openHtml(browser, html);
    const widths = () => page.locator("#hidden-text thead th").evaluateAll((ths) => ths.map((th) => Math.round(th.getBoundingClientRect().width)));
    const before = await widths();
    await page.evaluate(() => { const t = document.getElementById("hidden-text"); t.querySelectorAll("col")[2].hidden = true; t.querySelectorAll("tr > :nth-child(3)").forEach((c) => { c.hidden = true; }); });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    const hidden = (await widths()).filter((w, i) => i !== 2);
    assert.deepEqual([hidden[1], hidden[2], hidden[3]], [before[1], before[3], before[4]], "128, 112 and 56 hold");
    assert.ok(hidden[0] > before[0], "the name takes the rest");
    await page.evaluate(() => { const t = document.getElementById("hidden-text"); t.querySelectorAll("col")[2].hidden = false; t.querySelectorAll("tr > :nth-child(3)").forEach((c) => { c.hidden = false; }); });
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
    assert.deepEqual(await widths(), before);
    await context.close();
  });

  test("a group of small tables stacks under 1024 even where two would fit", async () => {
    const { page, context } = await openHtml(browser, html, { width: 1000 });
    const tops = await page.locator("#small > *").evaluateAll((xs) => xs.map((x) => Math.round(x.getBoundingClientRect().top)));
    assert.notEqual(tops[0], tops[1]);
    await context.close();
  });

  test("a table group is one width under one cap; slots of one schema share their edges (the widest a slot needs); under 1024 they stack at the cap", async () => {
    for (const width of [1440, 900]) {
      const { page, context } = await openHtml(browser, html, { width });
      const tables = await page.locator("#group table").evaluateAll((ts) => ts.map((t) => { const x = t.getBoundingClientRect().left; return [t.getBoundingClientRect().width, ...[...t.tHead.rows[0].cells].map((c) => c.getBoundingClientRect().right - x)]; }));
      assert.deepEqual(tables[0].map(Math.round), tables[1].map(Math.round));
      assert.ok(Math.round(tables[0][0]) <= 240 + 320, `capped: ${tables[0][0]}`);
      const tops = await page.locator("#group > *").evaluateAll((xs) => xs.map((x) => Math.round(x.getBoundingClientRect().top)));
      if (width < 1024) assert.notEqual(tops[0], tops[1], "stacked under 1024");
      await context.close();
    }
  });
});

describe("the pair and a status as a label", () => {
  test("a pair is 8 apart, with no space character drawn between", async () => {
    const { page, context } = await openHtml(browser, html);
    const gap = await page.locator("#pair").evaluate((h) => {
      const rg = document.createRange(); rg.selectNodeContents(h.firstChild);
      const rects = [...rg.getClientRects()]; return h.querySelector(".badge").getBoundingClientRect().left - rects.at(-1).right;
    });
    assert.ok(Math.abs(gap - 8) <= 0.5, `gap ${gap}`);
    await context.close();
  });

  test("a status label keeps its mark on the first line, and the value sits on the label's first baseline at 176", async () => {
    const { page, context } = await openHtml(browser, html);
    const r = await page.locator("#dl > div").first().evaluate((row) => {
      const dt = row.querySelector("dt"), dd = row.querySelector("dd"), st = dt.querySelector(".status");
      const rg = document.createRange(); rg.selectNodeContents(st.firstChild);
      const first = rg.getClientRects()[0], value = (() => { const v = document.createRange(); v.selectNodeContents(dd.firstChild); return v.getClientRects()[0]; })();
      const dot = parseFloat(getComputedStyle(st, "::before").marginTop);
      return { lines: rg.getClientRects().length, valueX: dd.getBoundingClientRect().left - row.getBoundingClientRect().left, firstBottom: first.bottom, valueBottom: value.bottom, dot };
    });
    assert.ok(r.lines >= 2, "the long label wraps in its column");
    assert.equal(Math.round(r.valueX), 176);
    assert.ok(Math.abs(r.firstBottom - r.valueBottom) <= 3, "the value is on the label's first line, not its middle");
    await context.close();
  });
});
