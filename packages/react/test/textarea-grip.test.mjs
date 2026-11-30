// Build B, the textarea's grip (DECISIONS 463; Fable's spec, `picks-29nov/decision.md`, section 2, tests 1 to 6): the browser's own vertical resize bounded by
// `rows` and `maxRows` (16 by default), Basalt's Notches drawn over the handle, none where the field cannot be resized, on touch, in print or right to left,
// and a spanning cell of a FormGrid that only grows below its neighbours. Driven in Chromium against the built package and its stylesheet, and block 8 as it
// is written in blocks/. Written and not run: tests are paused (DECISIONS 359).
//
// The harness forces Chromium's Aura overlay scrollbars (scripts/chromium-launch.mjs). Under them a styled ::-webkit-resizer answers a press only within
// about 4px of the corner (measured 29 Nov 2026; 14px with the Mac's overlay or classic scrollbars, and in WebKit), so every drag here starts 2px inside it.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 1000 } };
const LAPTOP = { viewport: { width: 1024, height: 1000 } };
// A device-width viewport tag, so a phone lays out at 390 and not at 980 scaled down.
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(<>${jsx}</>);`;
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; }" });
  if (options.isMobile) {
    await page.evaluate(() => { const m = document.createElement("meta"); m.name = "viewport"; m.content = "width=device-width, initial-scale=1"; document.head.prepend(m); });
    assert.equal(await page.evaluate(() => window.innerWidth), options.viewport.width, "the page is laid out at the device's width");
  }
  await settle(page);
  return { page, errors };
};
const LONG = Array.from({ length: 30 }, (_, i) => `Line ${i + 1} of the report`).join("\\n");
const height = (page, selector = "#t") => page.locator(selector).evaluate((el) => el.getBoundingClientRect().height);
/** A drag on the field's own handle, from 2px inside its bottom end corner (the bottom left right to left), by `dy`. */
async function drag(page, dy, { selector = "#t", side = "end" } = {}) {
  const r = await page.locator(selector).boundingBox();
  const rtl = await page.locator(selector).evaluate((el) => getComputedStyle(el).direction === "rtl");
  const x = (side === "end") !== rtl ? r.x + r.width - 2 : r.x + 2;
  const y = r.y + r.height - 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy / 2, { steps: 5 });
  await page.mouse.move(x, y + dy, { steps: 5 });
  await page.mouse.up();
  await settle(page);
}
const grip = (page, selector = "#t") => page.locator(selector).evaluate((field) => {
  const g = field.parentElement.querySelector(":scope > .basalt-textarea-grip");
  if (!g) return null;
  const f = field.getBoundingClientRect();
  const r = g.getBoundingClientRect();
  const s = getComputedStyle(g);
  return { display: s.display, color: s.color, events: s.pointerEvents, hidden: g.getAttribute("aria-hidden"), w: r.width, h: r.height, end: f.right - r.right, start: r.left - f.left, bottom: f.bottom - r.bottom };
});
const ink = (page, token) => page.evaluate((t) => { const s = document.createElement("span"); s.style.color = `var(${t})`; document.body.append(s); const v = getComputedStyle(s).color; s.remove(); return v; }, token);

describe("1. the bounds: rows is the floor of a drag, maxRows its cap", () => {
  test("a rows={4} field drags from four lines to sixteen (its default cap), no further either way, and at the cap its text scrolls", async () => {
    const { page, errors } = await open(render(`<div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" rows={4} defaultValue={"${LONG}"} /></div>`));
    const style = await page.locator("#t").evaluate((el) => { const s = getComputedStyle(el); return { line: Number.parseFloat(s.lineHeight), pad: Number.parseFloat(s.paddingTop) + Number.parseFloat(s.paddingBottom), resize: s.resize }; });
    assert.equal(style.resize, "vertical");
    const lines = (n) => n * style.line + style.pad;
    assert.equal(await height(page), lines(4), "at rest: its rows");
    await drag(page, -200);
    assert.equal(await height(page), lines(4), "a drag up stops at its rows (it went to two lines before)");
    await drag(page, 1000);
    assert.equal(await height(page), lines(16), "a drag down stops at sixteen lines");
    assert.ok(await page.locator("#t").evaluate((el) => el.scrollHeight > el.clientHeight + 1), "at the cap the text scrolls");
    await drag(page, -1000);
    assert.equal(await height(page), lines(4), "and back to its rows, never under");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("maxRows sets the cap; maxRows under rows is read as rows (fixed)", async () => {
    const { page } = await open(render(`<div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" rows={3} maxRows={6} /><B.Textarea id="u" aria-label="Short" rows={5} maxRows={2} /></div>`));
    const line = await page.locator("#t").evaluate((el) => Number.parseFloat(getComputedStyle(el).lineHeight));
    const start = await height(page);
    await drag(page, 1000);
    assert.equal(await height(page), start + 3 * line, "six lines at most");
    assert.equal(await page.locator("#u").evaluate((el) => getComputedStyle(el).resize), "none", "a cap under the rows leaves no room to drag");
    await page.close();
  });

  test("a form's reset keeps the height the reader set", async () => {
    const { page } = await open(render(`<form id="f"><div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" rows={4} defaultValue="Kept" /></div></form>`));
    await drag(page, 100);
    const dragged = await height(page);
    await page.evaluate(() => document.getElementById("f").reset());
    await settle(page);
    assert.equal(await height(page), dragged);
    await page.close();
  });

  test("disabled, read-only and writing fields still resize; a disabled field's grip is in disabled ink", async () => {
    const { page } = await open(render(`<div style={{ width: 420, display: "grid", gap: 16 }}><B.Textarea id="d" aria-label="D" disabled /><B.Textarea id="r" aria-label="R" readOnly /><B.Textarea id="w" aria-label="W" writing /></div>`));
    for (const id of ["#d", "#r", "#w"]) {
      const start = await height(page, id);
      await drag(page, 60, { selector: id });
      assert.ok(await height(page, id) > start, `${id} grew`);
    }
    assert.equal((await grip(page, "#d")).color, await ink(page, "--basalt-text-disabled"));
    assert.equal((await grip(page, "#r")).color, await ink(page, "--basalt-text-secondary"));
    await page.close();
  });
});

describe("2. no room, no resize: resize none and no grip", () => {
  test("maxRows equal to rows, resizable={false}, autosize and the Composer's field", async () => {
    const { page } = await open(render(`<div style={{ width: 420, display: "grid", gap: 16 }}>
      <B.Textarea id="same" aria-label="Same" rows={4} maxRows={4} />
      <B.Textarea id="fixed" aria-label="Fixed" resizable={false} />
      <B.Textarea id="auto" aria-label="Auto" autosize />
      <B.Composer label="Message" onSend={() => {}} />
    </div>`));
    const state = (selector) => page.locator(selector).evaluate((el) => { const box = el.parentElement.closest(".basalt-textarea-box") === el.parentElement ? el.parentElement : null; return { resize: getComputedStyle(el).resize, boxed: Boolean(box), grip: box ? box.hasAttribute("data-grip") : null, box: box ? getComputedStyle(box).display : null, grips: el.parentElement.querySelectorAll(":scope > .basalt-textarea-grip").length }; });
    for (const selector of ["#same", "#fixed", "#auto"]) {
      assert.deepEqual(await state(selector), { resize: "none", boxed: true, grip: false, box: "contents", grips: 0 }, `${selector}: its box lays out as nothing and holds no grip`);
    }
    assert.deepEqual(await state(".basalt-composer-field"), { resize: "none", boxed: false, grip: null, box: null, grips: 0 }, "the composer's field is the bare control");
    assert.ok(await page.locator(".basalt-composer > .basalt-composer-field").count(), "the composer's field is still its frame's own child");
    await page.close();
  });

  test("a field with no grip lays out as it did before the box: the same place and size as a bare control of the same class, in a block, a flex row and a Field", async () => {
    const { page } = await open(render(`<div style={{ width: 420, display: "grid", gap: 24 }}>
      <div id="block-a"><B.Textarea id="a" aria-label="A" resizable={false} /></div>
      <div id="block-b"><textarea id="b" aria-label="B" rows={4} className="basalt-input basalt-textarea" style={{ "--_rows": 4, "--_max-rows": 16 }} data-fixed="" /></div>
      <div style={{ display: "flex", gap: 8 }} id="row-a"><B.Textarea id="c" aria-label="C" autosize /><span>x</span></div>
      <div style={{ display: "flex", gap: 8 }} id="row-b"><textarea id="d" aria-label="D" rows={4} className="basalt-input basalt-textarea" data-autosize="" style={{ "--_rows": 4, "--_max-rows": 8 }} /><span>x</span></div>
    </div>`));
    // Measured against the block it sits in: a field with no grip keeps its box as display: contents, which draws no box of its own to measure against.
    const r = (id) => page.locator(`#${id}`).evaluate((el) => { let parent = el.parentElement; while (parent && getComputedStyle(parent).display === "contents") parent = parent.parentElement; const b = el.getBoundingClientRect(), p = parent.getBoundingClientRect(); return [b.left - p.left, b.width, b.height, p.height]; });
    assert.deepEqual(await r("a"), await r("b"), "in a block: the line it sits on included");
    assert.deepEqual(await page.locator("#c").evaluate((el) => { const b = el.getBoundingClientRect(); return [b.width, b.height]; }), await page.locator("#d").evaluate((el) => { const b = el.getBoundingClientRect(); return [b.width, b.height]; }), "in a flex row");
    await page.close();
  });
});

describe("2b. changing the props never remounts the field", () => {
  test("autosize, resizable and maxRows on and off: the same element, its typed text, its focus and its caret stay", async () => {
    const { page, errors } = await open(`
function App() {
  const [p, setP] = React.useState({});
  window.setP = setP;
  return <div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" rows={4} {...p} /></div>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    await page.evaluate(() => { window.first = document.getElementById("t"); });
    await page.focus("#t");
    await page.keyboard.type("Typed before any change");
    await page.evaluate(() => document.getElementById("t").setSelectionRange(5, 5));
    for (const props of [{ autosize: true }, {}, { resizable: false }, { maxRows: 4 }, { maxRows: 12 }, {}]) {
      await page.evaluate((next) => window.setP(next), props);
      await settle(page);
      const now = await page.evaluate(() => { const t = document.getElementById("t"); return { same: t === window.first, value: t.value, focused: document.activeElement === t, caret: t.selectionStart, grip: t.parentElement.hasAttribute("data-grip") }; });
      const grip = !props.autosize && props.resizable !== false && (props.maxRows ?? 16) > 4;
      assert.deepEqual(now, { same: true, value: "Typed before any change", focused: true, caret: 5, grip }, JSON.stringify(props));
    }
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("2c. a drag is let go when the field stops being resizable", () => {
  for (const [name, next] of [["resizable={false}", { resizable: false }], ["autosize", { autosize: true }]]) {
    test(`dragged, then ${name}: the drag's height goes; the field is its rows${name === "autosize" ? ", then grows with its text" : ""}`, async () => {
      const { page, errors } = await open(`
function App() {
  const [p, setP] = React.useState({});
  window.setP = setP;
  return <div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" rows={4} defaultValue="Short" {...p} /></div>;
}
createRoot(document.getElementById("root")).render(<App />);`);
      const rest = await height(page);
      await drag(page, 60);
      assert.ok(await height(page) > rest, "dragged taller");
      await page.evaluate((n) => window.setP(n), next);
      await settle(page);
      assert.equal(await page.locator("#t").evaluate((el) => el.style.height), "", "no inline height is left");
      assert.equal(await height(page), rest, "back to its rows");
      if (next.autosize) {
        await page.focus("#t");
        await page.keyboard.press("End");
        for (let i = 0; i < 5; i++) { await page.keyboard.press("Shift+Enter"); await page.keyboard.type("Another line"); }
        assert.ok(await height(page) > rest, "and it follows its text");
      }
      assert.deepEqual(errors, []);
      await page.close();
    });
  }

  for (const [name, next] of [["resizable={false}", { resizable: false }], ["autosize", { autosize: true }]]) {
    test(`an app's own height (150), dragged to 210, then ${name}: the app's 150 comes back`, async () => {
      const { page } = await open(`
function App() {
  const [p, setP] = React.useState({});
  window.setP = setP;
  return <div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" rows={4} style={{ height: 150 }} {...p} /></div>;
}
createRoot(document.getElementById("root")).render(<App />);`);
      assert.equal(await height(page), 150);
      await drag(page, 60);
      assert.equal(await height(page), 210, "the drag wrote 210 over the app's 150");
      await page.evaluate((n) => window.setP(n), next);
      await settle(page);
      assert.equal(await page.locator("#t").evaluate((el) => el.style.height), "150px");
      await page.close();
    });
  }
});

describe("3. where the grip is drawn", () => {
  test("fields of different heights side by side (a FormGrid row, a flex row): each is as tall as the row, as before the box, and each glyph is on its own field's corner, over its handle", async () => {
    const { page } = await open(render(`<div style={{ width: 900 }}>
      <B.FormGrid><B.Field column={1} row={1} label="Short"><B.Textarea id="a" rows={4} /></B.Field><B.Field column={2} row={1} label="Tall"><B.Textarea id="b" rows={8} /></B.Field></B.FormGrid>
      <B.FormGrid><B.Field column={1} row={1} label="Capped"><B.Textarea id="e" rows={4} maxRows={6} /></B.Field><B.Field column={2} row={1} label="Tall"><B.Textarea id="f" rows={8} /></B.Field></B.FormGrid>
      <div style={{ display: "flex", gap: 8, marginTop: 16 }}><B.Textarea id="c" aria-label="C" rows={4} /><B.Textarea id="d" aria-label="D" rows={8} /></div>
    </div>`));
    for (const [short, tall] of [["#a", "#b"], ["#c", "#d"]]) {
      assert.equal(await height(page, short), await height(page, tall), `${short} is stretched to its row, as it was as the parent's own child`);
      for (const id of [short, tall]) {
        const g = await grip(page, id);
        assert.deepEqual([g.end, g.bottom], [2, 2], `${id}'s glyph is space-0-5 inside its own corner`);
        const hit = await page.evaluate((s) => { const g = document.querySelector(s).parentElement.querySelector(".basalt-textarea-grip").getBoundingClientRect(); return "#" + document.elementFromPoint(g.left + g.width / 2, g.top + g.height / 2)?.id; }, id);
        assert.equal(hit, id, `a press on ${id}'s glyph lands on ${id}`);
      }
      const start = await height(page, short);
      await drag(page, 80, { selector: short });
      assert.ok(await height(page, short) > start, `dragging ${short} from its glyph's corner resizes it`);
    }
    // A field capped under its row's height (six rows beside eight): it stops at its cap, and its glyph stays on its own corner, over its handle.
    const line = await page.locator("#e").evaluate((el) => { const s = getComputedStyle(el); return { line: Number.parseFloat(s.lineHeight), pad: Number.parseFloat(s.paddingTop) + Number.parseFloat(s.paddingBottom) }; });
    assert.equal(await height(page, "#e"), 6 * line.line + line.pad, "the capped field is six rows");
    assert.ok(await height(page, "#f") > await height(page, "#e"), "its neighbour is taller");
    const capped = await grip(page, "#e");
    assert.deepEqual([capped.end, capped.bottom], [2, 2], "the capped field's glyph is on its own corner");
    const hit = await page.evaluate(() => { const g = document.querySelector("#e").parentElement.querySelector(".basalt-textarea-grip").getBoundingClientRect(); return document.elementFromPoint(g.left + g.width / 2, g.top + g.height / 2)?.id; });
    assert.equal(hit, "e", "a press on its glyph lands on it");
    await page.close();
  });

  test("at the bottom end corner, space-0-5 inside the field's edge, 16 by 16 in secondary ink, paint only", async () => {
    const { page } = await open(render(`<div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" /></div>`));
    const g = await grip(page);
    assert.deepEqual({ display: g.display, w: g.w, h: g.h, end: g.end, bottom: g.bottom, events: g.events, hidden: g.hidden }, { display: "block", w: 16, h: 16, end: 2, bottom: 2, events: "none", hidden: "true" });
    assert.equal(g.color, await ink(page, "--basalt-text-secondary"));
    await page.mouse.move(...(await page.locator("#t").evaluate((el) => { const r = el.getBoundingClientRect(); return [r.right - 8, r.bottom - 8]; })));
    assert.equal((await grip(page)).color, g.color, "it does not answer hover (the cursor does)");
    await page.close();
  });

  test("right to left the browser keeps its own handle at the bottom left, uncleared, and Basalt's is not drawn; the bounds and the drag stay", async () => {
    const { page } = await open(render(`<div dir="rtl" style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" rows={4} /></div>`));
    assert.equal((await grip(page)).display, "none");
    const start = await height(page);
    await drag(page, 100);
    assert.ok(await height(page) > start, "dragged from the bottom left");
    await page.close();
  });

  test("on a coarse pointer and in print there is no resize at all, so neither Basalt's grip nor the browser's handle; on screen both come back", async () => {
    const resize = (page) => page.locator("#t").evaluate((el) => getComputedStyle(el).resize);
    const phone = await open(render(`<B.Textarea id="t" aria-label="Notes" />`), PHONE);
    assert.equal((await grip(phone.page)).display, "none", "touch: no grip");
    assert.equal(await resize(phone.page), "none", "touch: no browser handle");
    await phone.page.close();
    const { page } = await open(render(`<B.Textarea id="t" aria-label="Notes" />`));
    await page.emulateMedia({ media: "print" });
    assert.equal((await grip(page)).display, "none", "print: no grip");
    assert.equal(await resize(page), "none", "print: no browser handle");
    await page.emulateMedia({ media: "screen" });
    assert.equal((await grip(page)).display, "block");
    assert.equal(await resize(page), "vertical");
    await page.close();
  });

  test("forced colours: ButtonText, GrayText when disabled; more contrast changes nothing", async () => {
    const { page } = await open(render(`<div style={{ width: 420, display: "grid", gap: 16 }}><B.Textarea id="t" aria-label="Notes" /><B.Textarea id="d" aria-label="Off" disabled /></div>`));
    const resting = (await grip(page)).color;
    await page.emulateMedia({ contrast: "more" });
    assert.equal((await grip(page)).color, resting, "more contrast: secondary does not step");
    await page.emulateMedia({ contrast: "no-preference", forcedColors: "active" });
    const system = (keyword) => page.evaluate((k) => { const s = document.createElement("span"); s.style.color = k; document.body.append(s); const v = getComputedStyle(s).color; s.remove(); return v; }, keyword);
    assert.equal((await grip(page)).color, await system("ButtonText"));
    assert.equal((await grip(page, "#d")).color, await system("GrayText"));
    await page.close();
  });
});

describe("4. a press on the grip reaches the field", () => {
  test("the point under the glyph's middle is the textarea, and a drag that starts on the glyph's corner pixels resizes it", async () => {
    const { page } = await open(render(`<div style={{ width: 420 }}><B.Textarea id="t" aria-label="Notes" /></div>`));
    const hit = await page.evaluate(() => { const g = document.querySelector(".basalt-textarea-grip").getBoundingClientRect(); return document.elementFromPoint(g.left + g.width / 2, g.top + g.height / 2)?.id; });
    assert.equal(hit, "t");
    const start = await height(page);
    await drag(page, 80);
    assert.ok(await height(page) > start);
    await page.close();
  });
});

// ---- 5. A cell that spans rows in a FormGrid: it fills until dragged, then only grows, and the room opens below the cells beside it ----

const BLOCK8 = `window.mk = (n) => new File([n], n, { type: "image/jpeg" });
import { ReportIncident } from "../../blocks/report-incident/report-incident.tsx";
${render("<main><ReportIncident /></main>")}`;
const pickInto = (page, names) => page.evaluate((list) => {
  const input = document.querySelector("input[type=file]");
  const t = new DataTransfer();
  for (const n of list) t.items.add(window.mk(n));
  input.files = t.files;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}, names);
/** Every part of every cell of a grid that does not hold `textarea`: label, control, hint and error, by place, in the document's coordinates. */
const neighbours = (page, grid) => page.evaluate((g) => {
  const root = typeof g === "number" ? document.querySelectorAll(".basalt-form-grid")[g] : document.querySelector(g);
  const field = root.querySelector("textarea");
  const out = {};
  [...root.children].filter((cell) => !cell.contains(field)).forEach((cell, i) => [...cell.children].forEach((part, j) => {
    const r = part.getBoundingClientRect();
    out[`${i}.${j} ${part.className}`] = [r.left + scrollX, r.top + scrollY, r.width, r.height];
  }));
  return out;
}, grid);
const spanning = (page) => page.evaluate(() => {
  const t = document.querySelector(".basalt-form-grid [data-span] textarea");
  const cell = t.closest("[data-span]");
  const box = t.parentElement.getBoundingClientRect();
  const r = t.getBoundingClientRect();
  const g = cell.querySelector(".basalt-textarea-grip").getBoundingClientRect();
  return { top: r.top + scrollY, bottom: r.bottom + scrollY, h: r.height, fill: box.height, grow: cell.style.getPropertyValue("--_fg-grow"), gripBottom: r.bottom - g.bottom };
});

describe("5. a cell that spans rows in a FormGrid (block 8's \"What happened\")", () => {
  for (const [width, viewport] of [["1440", DESKTOP], ["1024", LAPTOP]]) {
    for (const files of [0, 3]) {
      test(`${width}, ${files} photographs: dragged to its cap, every neighbour's label, control and hint is 0px from where it was; up again, it fills`, async () => {
        const { page, errors } = await open(BLOCK8, viewport);
        if (files) { await pickInto(page, ["north-stair.jpg", "breaker.jpg", "pan.jpg"]); await settle(page); }
        const before = await neighbours(page, 1);
        const rest = await spanning(page);
        assert.equal(rest.h, rest.fill, "at rest it fills from its label to the last track it spans, as before");
        // The resting height is main's, before any drag (Astra's red team: a minimum on the box drew it 15px taller with no photographs). Under the
        // photograph column's own height it is its four rows; beside three photographs it is as tall as the column, from the drop's top to the rows' bottom.
        const column = await page.evaluate(() => { const g = document.querySelectorAll(".basalt-form-grid")[1]; const parts = [...g.querySelectorAll(".basalt-file-drop, .report-incident-rows")].map((el) => el.getBoundingClientRect()); return { top: Math.min(...parts.map((r) => r.top)) + scrollY, bottom: Math.max(...parts.map((r) => r.bottom)) + scrollY }; });
        const rowsHeight = await page.locator(".basalt-form-grid [data-span] textarea").evaluate((el) => { const s = getComputedStyle(el); return 4 * Number.parseFloat(s.lineHeight) + Number.parseFloat(s.paddingTop) + Number.parseFloat(s.paddingBottom); });
        if (files) assert.equal(rest.bottom, column.bottom, "beside three photographs it ends with their rows");
        else assert.equal(rest.h, rowsHeight, "with none it is its four rows, not a pixel more");
        const actions = await page.locator(".report-incident-actions").evaluate((el) => el.getBoundingClientRect().top + scrollY);
        await drag(page, 600, { selector: ".basalt-form-grid [data-span] textarea" });
        const dragged = await spanning(page);
        const line = await page.locator(".basalt-form-grid [data-span] textarea").evaluate((el) => Number.parseFloat(getComputedStyle(el).lineHeight));
        assert.equal(dragged.h, Math.max(rest.fill, 16 * line + 16), "taller, to its cap (or its fill, if that is taller)");
        assert.equal(dragged.top, rest.top, "its top stays");
        assert.deepEqual(await neighbours(page, 1), before, "the cells beside it: 0px");
        assert.equal(dragged.gripBottom, 2, "the grip follows the field's bottom");
        assert.equal(Number.parseFloat(dragged.grow || "0"), Math.max(0, dragged.h - dragged.fill), "the overflow is written to the cell");
        const after = await page.locator(".report-incident-actions").evaluate((el) => el.getBoundingClientRect().top + scrollY);
        assert.ok(Math.abs(after - actions - Math.max(0, dragged.h - dragged.fill)) < 0.5, "the room opens below the grid, by the overflow");
        await drag(page, -1200, { selector: ".basalt-form-grid [data-span] textarea" });
        const back = await spanning(page);
        assert.equal(back.h, rest.fill, "a drag up stops at the fill: never shorter than the control beside it");
        assert.equal(back.grow, "");
        assert.deepEqual(await neighbours(page, 1), before);
        assert.deepEqual(errors, []);
        await page.close();
      });
    }
  }

  test("a spanning field's own hint and error start below its dragged bottom; the neighbour's label, control and hint stay", async () => {
    const { page } = await open(render(`<B.FormGrid id="g">
      <B.Field column={1} row={1} rows={2} label="What happened" description="Say where and when." invalid error="Write at least ten characters."><B.Textarea id="t" rows={4} /></B.Field>
      <B.Field column={2} row={1} label="Location" description="A room or a floor."><B.Input /></B.Field>
      <B.Field column={2} row={2} label="Reported by" invalid error="Choose who reported it." description="Their name."><B.Input /></B.Field>
    </B.FormGrid>`));
    const before = await neighbours(page, "#g");
    await drag(page, 400);
    const parts = await page.evaluate(() => {
      const cell = document.getElementById("t").closest(".basalt-field");
      const b = (s) => cell.querySelector(s).getBoundingClientRect();
      return { field: document.getElementById("t").getBoundingClientRect().bottom, hint: b(".basalt-field-description").top, error: b(".basalt-field-error").top, gap: Number.parseFloat(getComputedStyle(cell.querySelector(".basalt-field-description")).marginTop) };
    });
    assert.ok(parts.hint >= parts.field + 6 - 0.5, `the hint starts space-1-5 under the field (${parts.hint} against ${parts.field})`);
    assert.ok(parts.error > parts.hint, "the error after the hint");
    const after = await neighbours(page, "#g");
    for (const key of Object.keys(before).filter((k) => !/basalt-field-error/.test(k))) assert.deepEqual(after[key], before[key], key);
    await page.close();
  });

  test("at one column (390) the box wraps the field: a drag grows it in the flow, and nothing is written to the cell", async () => {
    const { page } = await open(BLOCK8, { viewport: { width: 390, height: 844 } });
    const field = ".basalt-form-grid [data-span] textarea";
    const start = await height(page, field);
    await drag(page, 100, { selector: field });
    assert.ok(await height(page, field) > start);
    assert.equal((await spanning(page)).grow, "");
    await page.close();
  });
});

describe("6. the wrapper adds no name, role or stop", () => {
  for (const theme of ["dark", "light"]) {
    test(`axe finds nothing, and Tab goes from the field to the next control (${theme})`, async () => {
      // In a page's main with its heading, so axe's page-level rules (one main, a first-level heading, content in a landmark) are met as an app's page meets them.
      const { page } = await open(render(`<main><h1>Report</h1><B.Field label="What happened"><B.Textarea id="t" /></B.Field><B.Textarea id="d" aria-label="Disabled" disabled /><button id="next">Next</button></main>`), DESKTOP, theme);
      await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () => (await globalThis.axe.run({ runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }, resultTypes: ["violations"] })).violations.map((v) => v.id));
      assert.deepEqual(violations, []);
      const box = await page.evaluate(() => { const b = document.querySelector(".basalt-textarea-box"); return { role: b.getAttribute("role"), label: b.getAttribute("aria-label"), tab: b.tabIndex, svg: b.querySelector("svg").getAttribute("aria-hidden"), focusable: b.querySelector("svg").getAttribute("focusable") }; });
      assert.deepEqual(box, { role: null, label: null, tab: -1, svg: "true", focusable: "false" });
      await page.focus("#t");
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement.id), "next", "the grip is not a stop (the disabled field is skipped)");
      const snapshot = await page.locator("body").ariaSnapshot();
      assert.ok(!/img|graphics/.test(snapshot), "nothing of the grip is in the accessibility tree");
      await page.close();
    });
  }
});
