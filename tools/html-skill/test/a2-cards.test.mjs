// Take A′ PR 2 in the HTML skill (the a2 council's decision, item 2): .card and .panel-pad inset 20 (a .panel-head 20 at its sides, .lg 24 from 720), an
// icon-only .btn that never shrinks, and a .field or a form in a .card one step up: its label 14/20 at 500, its controls without data-size 36 with radius 8
// (a textarea's corner, a number field's group, 32px segments in a 36px track), an explicit data-size kept, and 44 on touch. Synthetic data. Written while
// tests are paused (DECISIONS 330, 359): not run yet.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const BODY = `<main class="page stack">
  <div class="panel"><div class="panel-head" id="ph">Shelves</div><div class="panel-pad" id="pp"><p>Twelve shelves.</p></div></div>
  <div class="card" id="card" style="width: 420px">
    <form class="stack">
      <div class="field"><label for="name" id="label">Name</label><input class="input" id="name"></div>
      <div class="field"><label for="note">Note</label><textarea class="input" id="note"></textarea></div>
      <div class="field"><label for="big">Big</label><select class="input" id="big" data-size="xl"><option>Riverside</option></select></div>
      <div class="field"><label for="n">Guests</label><span class="number-field" id="nf"><input class="input num" type="number" id="n" value="2"></span></div>
      <div class="field"><span class="label">Length</span><div class="segment" role="group" aria-label="Length" id="seg"><button type="button" aria-pressed="true">Hour</button><button type="button" aria-pressed="false">Day</button></div></div>
      <div class="filter" data-label="Format" id="formats"><label><input type="checkbox" value="p" checked> Print</label><label><input type="checkbox" value="a"> Audio</label><label><input type="checkbox" value="l"> Large print</label></div>
      <div class="cluster"><button class="btn" id="go">Book</button><button class="btn" id="sized" data-size="sm">Later</button><button class="btn" type="button" popovertarget="pop" id="opener">Details</button>
        <div class="panel float popover" popover id="pop"><h2 class="popover-title">Branch</h2><p class="popover-description">Where the books wait.</p><button class="btn" type="button" popovertarget="pop" popovertargetaction="hide" id="pop-close">Close</button></div></div>
    </form>
    <div class="cluster"><button class="btn" id="toolbar">Refresh</button></div>
    <div class="field"><label for="plan">Floor plan</label><span class="file-field" id="ff"><input type="file" id="plan"></span></div>
    <form role="search" class="cluster" id="search-form"><input class="input" type="search" aria-label="Search the shelf" id="search"><button class="btn" id="search-go">Search</button></form>
  </div>
  <div class="field"><label for="out" id="out-label">Outside</label><input class="input" id="out"></div>
  <div style="display: flex; width: 120px"><span>A long line of words that has to wrap</span><button class="btn" data-icon-only aria-label="Copy" id="icon"><i data-icon="Copy"></i></button></div>
</main>`;

const page = async (extra = {}) => {
  const { html } = compose(`<title>A′ cards</title>${BODY}`, { fonts: false });
  return openHtml(browser, html, extra);
};
const box = (p, sel) => p.locator(sel).first().evaluate((n) => {
  const r = n.getBoundingClientRect();
  const s = getComputedStyle(n);
  return { width: r.width, height: r.height, padding: [s.paddingTop, s.paddingRight, s.paddingBottom, s.paddingLeft], radius: s.borderTopLeftRadius, font: s.fontSize, line: s.lineHeight, weight: s.fontWeight };
});

describe("A′ PR 2 in the skill: the inset", () => {
  test(".card and .panel-pad are 20; a .panel-head is 20 at its sides", async () => {
    const { page: p, context } = await page();
    assert.deepEqual((await box(p, "#card")).padding, ["20px", "20px", "20px", "20px"]);
    assert.deepEqual((await box(p, "#pp")).padding, ["20px", "20px", "20px", "20px"]);
    const head = (await box(p, "#ph")).padding;
    assert.deepEqual([head[1], head[3]], ["20px", "20px"]);
    await context.close();
  });

  test("an icon-only .btn keeps its square in a row whose words wrap", async () => {
    const { page: p, context } = await page();
    const icon = await box(p, "#icon");
    assert.deepEqual([icon.width, icon.height], [32, 32]);
    await context.close();
  });
});

describe("A′ PR 2 in the skill: a form in a card", () => {
  test("its label is 14/20 at 500 and its unsized controls are 36 with radius 8; a sized control and a toolbar .btn keep theirs", async () => {
    const { page: p, context, errors } = await page();
    const label = await box(p, "#label");
    assert.deepEqual([label.font, label.line, label.weight], ["14px", "20px", "500"]);
    for (const id of ["#name", "#go"]) {
      const b = await box(p, id);
      assert.deepEqual([b.height, b.radius], [36, "8px"], id);
    }
    assert.equal((await box(p, "#note")).radius, "8px", "a textarea takes the corner");
    assert.equal((await box(p, "#nf")).height, 36, "the number field's group is 36");
    assert.equal((await box(p, "#nf")).radius, "8px");
    assert.equal((await box(p, "#seg button")).height, 32, "32px segments");
    assert.equal((await box(p, "#seg")).height, 36, "in a 36px track");
    assert.equal((await box(p, "#big")).height, 40, "a select with data-size xl keeps 40 (the skill sizes a select, not an input)");
    assert.equal((await box(p, "#sized")).height, 28, "data-size sm keeps 28");
    assert.equal((await box(p, "#toolbar")).height, 32, "a .btn in the card outside a form keeps 32");
    assert.equal((await box(p, "#out")).height, 32, "a field on the page keeps 32");
    assert.equal((await box(p, "#out-label")).font, "13px", "and its label 13/18");
    assert.deepEqual(errors, []);
    await context.close();
  });

  test("chips (six or fewer values) take the card's step, as the seven-or-more trigger does: 36, radius 8 (Astra's review of PR 2)", async () => {
    const { page: p, context } = await page();
    const chip = await box(p, "#formats .chip");
    assert.deepEqual([chip.height, chip.radius], [36, "8px"]);
    await context.close();
  });

  test("an unsized .btn in a native popover opened from a card's form is not in the card: it keeps 32", async () => {
    const { page: p, context } = await page();
    await p.locator("#opener").click();
    await p.locator("#pop").waitFor({ state: "visible" });
    const close = await box(p, "#pop-close");
    assert.deepEqual([close.height, close.radius], [32, "6px"]);
    assert.equal((await box(p, "#opener")).height, 36, "the opener is in the form");
    await context.close();
  });

  // The decider's answers on PR 2 (Fable, ruled alone; not reviewed by the seats).
  test("a .file-field in a .card's .field is 36 with radius 8", async () => {
    const { page: p, context } = await page();
    const ff = await box(p, "#ff");
    assert.deepEqual([ff.height, ff.radius], [36, "8px"]);
    await context.close();
  });

  test("a form[role=search] in a .card is never a card form: its .input and .btn stay 32", async () => {
    const { page: p, context } = await page();
    assert.equal((await box(p, "#search")).height, 32);
    assert.equal((await box(p, "#search-go")).height, 32);
    await context.close();
  });

  test("on touch at 390 the card's form keeps 44", async () => {
    const { page: p, context } = await page({ width: 390, touch: true });
    assert.equal((await box(p, "#name")).height, 44);
    assert.equal((await box(p, "#name")).font, "16px");
    assert.ok((await box(p, "#go")).height >= 44);
    await context.close();
  });
});
