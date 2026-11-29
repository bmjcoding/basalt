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
  <div class="card" id="card" style="width: 420px; max-width: 100%">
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
    <div class="field"><label for="plan-md">Kept at md</label><span class="file-field" data-size="md" id="ff-md"><input type="file" id="plan-md"></span></div>
    <div class="field"><label for="bare">A bare file input</label><input type="file" id="bare"></div>
    <form role="search" class="cluster" id="search-form"><input class="input" type="search" aria-label="Search the shelf" id="search"><button class="btn" id="search-go">Search</button></form>
  </div>
  <div class="field"><label for="out" id="out-label">Outside</label><input class="input" id="out"></div>
  <div style="display: flex; width: 120px"><span>A long line of words that has to wrap</span><button class="btn" data-icon-only aria-label="Copy" id="icon"><i data-icon="Copy"></i></button></div>
  <dialog open id="dlg" style="position: static"><div class="card" id="card-in-dialog"><div class="field"><label for="in-dlg" id="in-dlg-label">In a card in a dialog</label><input class="input" id="in-dlg"></div></div></dialog>
  <div class="card"><div class="field"><label for="d-open">Opens a dialog</label><input class="input" id="d-open"><dialog open style="position: static"><div class="field"><label for="dlg-in-card" id="dlg-in-card-label">In a dialog in a card's field</label><input class="input" id="dlg-in-card"></div></dialog></div></div>
  <dialog open id="dlg2" style="position: static"><div class="card"><div class="field"><label for="o2">Outer</label><input class="input" id="o2">
    <div class="panel float popover" popover id="pop2"><div class="card"><div class="field"><label for="deep" id="deep-label">Deep</label><input class="input" id="deep"></div></div><div class="field"><label for="beside" id="beside-label">Beside</label><input class="input" id="beside"></div></div></div></div></dialog>
  <div class="card"><div class="field"><label for="fin">On the input</label><span class="file-field" id="ff-in"><input type="file" id="fin" data-size="md"></span></div></div>
  <div class="card"><form onsubmit="return false"><button class="btn" id="nest-outer-bare">A</button><div class="field"><label for="x1">F</label><button class="btn" id="nest-outer-field">B</button></div>
    <div class="card"><button class="btn" id="nest-inner-bare">C</button><div class="field"><label for="x2">G</label><button class="btn" id="nest-inner-field">D</button></div></div></form></div>
  <div class="card"><form onsubmit="return false"><div class="field"><span class="label">Kept</span><div class="segment" data-size="md" role="group" aria-label="Kept" id="seg-md"><button type="button" aria-pressed="true">A</button><button type="button">B</button></div></div>
    <div class="field"><label for="nmd">Kept</label><span class="number-field" data-size="md" id="nf-md"><input class="input num" type="number" id="nmd" value="1"></span></div></form></div>
  <div class="field"><label for="nmd-page">On the page</label><span class="number-field" data-size="md" id="nf-md-page"><input class="input num" type="number" id="nmd-page" value="1"></span></div>
  <div class="card"><dialog open style="position: static"><form onsubmit="return false"><div class="card"><button class="btn" id="dlg-form-card-bare">Bare</button><div class="field"><label for="z">Z</label><button class="btn" id="dlg-form-card-field">In a field</button></div></div></form></dialog></div>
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

  // Astra's second review of PR 2.
  test("a card inside a dialog makes its own card form (36, label 14/20); a dialog inside a card's field does not (32, 13/18)", async () => {
    const { page: p, context } = await page();
    assert.equal((await box(p, "#in-dlg")).height, 36);
    assert.equal((await box(p, "#in-dlg-label")).font, "14px");
    assert.equal((await box(p, "#d-open")).height, 36, "the card's own field");
    assert.equal((await box(p, "#dlg-in-card")).height, 32);
    assert.equal((await box(p, "#dlg-in-card-label")).font, "13px");
    await context.close();
  });

  test("a file field before its script runs shows the native button at 36; a .file-field with data-size keeps 32; a bare file input's button is 36", async () => {
    const { page: p, context } = await page();
    const button = (sel) => p.locator(sel).evaluate((el) => parseFloat(getComputedStyle(el, "::file-selector-button").height));
    assert.equal(await button("#bare"), 36, "the bare input's button");
    assert.equal((await box(p, "#ff-md")).height, 32, "an explicit data-size on the wrapper wins");
    await p.locator("#ff").evaluate((el) => el.removeAttribute("data-ready"));
    assert.equal(await button("#plan"), 36, "before enhancement the visible control is the native button, one step up");
    await context.close();
  });

  // Astra's third review of PR 2.
  test("dialog > card > popover > card: the inner card's field is 36 with a 14/20 label; a plain field beside it in the popover is 32 and 13/18", async () => {
    const { page: p, context } = await page();
    await p.locator("#pop2").evaluate((el) => el.showPopover());
    await p.waitForTimeout(300);
    assert.equal((await box(p, "#o2")).height, 36, "the dialog's card's own field");
    assert.equal((await box(p, "#deep")).height, 36);
    assert.equal((await box(p, "#deep-label")).font, "14px");
    assert.equal((await box(p, "#beside")).height, 32);
    assert.equal((await box(p, "#beside-label")).font, "13px");
    await context.close();
  });

  test("a data-size on a file field's input is kept before and after enhancement", async () => {
    const { page: p, context } = await page();
    assert.equal((await box(p, "#ff-in")).height, 32, "after: the enhanced box keeps 32");
    await p.locator("#ff-in").evaluate((el) => el.removeAttribute("data-ready"));
    assert.equal(await p.locator("#fin").evaluate((el) => parseFloat(getComputedStyle(el, "::file-selector-button").height)), 32, "before: the native button keeps 32");
    await context.close();
  });

  // Astra's fourth review of PR 2.
  test(".card > form > .card: a bare .btn and one in a .field are 36 at both levels, as React draws them", async () => {
    const { page: p, context } = await page();
    for (const id of ["nest-outer-bare", "nest-outer-field", "nest-inner-bare", "nest-inner-field"]) assert.equal((await box(p, `#${id}`)).height, 36, id);
    await context.close();
  });

  test("an explicit data-size on a .segment or a .number-field keeps its own size in a card's form", async () => {
    const { page: p, context } = await page();
    assert.equal((await box(p, "#seg-md button")).height, 28, "the segment keeps 28 in its 32 track");
    const nf = await box(p, "#nf-md");
    assert.deepEqual([nf.height, nf.radius], [32, "6px"], "the number field keeps 32 and 6");
    await context.close();
  });

  test("on touch the card form's number field keeps its value square and its dividers straight", async () => {
    const { page: p, context } = await page({ width: 390, touch: true });
    assert.equal(await p.locator("#n").evaluate((el) => getComputedStyle(el).borderTopLeftRadius), "0px");
    assert.equal((await box(p, "#nf")).radius, "8px", "the group's outer corner");
    await context.close();
  });

  // Astra's fifth review of PR 2.
  test("a .number-field with data-size=\"md\" in a card's form matches the same field on the page: its steppers 32 wide, its whole rectangle", async () => {
    const { page: p, context } = await page();
    const steppers = (sel) => p.locator(`${sel} .btn`).evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().width)));
    assert.deepEqual(await steppers("#nf-md"), [32, 32]);
    const inCard = await box(p, "#nf-md");
    const onPage = await box(p, "#nf-md-page");
    assert.deepEqual([inCard.width, inCard.height, inCard.radius], [onPage.width, onPage.height, onPage.radius]);
    await context.close();
  });

  test(".card > dialog > form > .card: the inner card's bare .btn is 32 (the dialog's form is not a card form), its .field's .btn is 36, as React", async () => {
    const { page: p, context } = await page();
    assert.equal((await box(p, "#dlg-form-card-bare")).height, 32);
    assert.equal((await box(p, "#dlg-form-card-field")).height, 36);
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
