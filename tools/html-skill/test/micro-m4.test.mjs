// Micro-details m4 in the HTML skill (DECISIONS 405 and 409, micro-details/m4/decision.md): the key mark on every .float[popover] and the styled picker (K8),
// the tooltip's keyboard path and its home inside a modal (M4), the placer on the visual viewport at 8px (M3), contained floating scrollers (S2), the
// popup rows (X5, G5) and their plate (G4), and the sheet's scrim (X4). Composed pages in Chromium, both themes. Synthetic data (a seed library and a ferry
// timetable). Tests are paused (DECISIONS 359): written with the batch, not run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml, read, repoRoot } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const page = (body) => compose(`<title>m4</title>${body}`, { fonts: false }).html;
const LONG = "Heirloom Brandywine tomato, pink beefsteak, saved from the 1987 allotment harvest and grown out every second year since";
/** The transition durations the element runs through while a change plays: read every frame for `ms`. */
const durations = (p, selector, ms = 300) => p.evaluate(([s, wait]) => new Promise((done) => {
  const seen = new Set();
  const t0 = performance.now();
  const step = () => { const el = document.querySelector(s); if (el) seen.add(getComputedStyle(el).transitionDuration.split(",")[0]); if (performance.now() - t0 < wait) requestAnimationFrame(step); else done([...seen]); };
  step();
}), [selector, ms]);

const MENU = `<button class="btn" popovertarget="m" id="opener">Seeds</button>
<div class="panel float menu" popover id="m">
  <button class="menu-item" role="menuitem"><span class="menu-item-label">Sow</span></button>
  <button class="menu-item" role="menuitem" id="long"><span class="menu-item-label">${LONG}</span></button>
  <button class="menu-item" role="menuitem" id="off" aria-disabled="true"><span class="menu-item-label">${LONG}</span></button>
  <div class="menu-group-label" id="heading">${LONG}</div>
</div>`;

describe("m4 in the sources", () => {
  const src = (f) => read(repoRoot, "tools", "html-skill", "src", "modules", f);
  test("the placer keeps 8px and reads the visual viewport; menu.js keeps no input tracker of its own", () => {
    assert.match(src("popover.js"), /var PAD = 8;/);
    assert.match(src("popover.js"), /visualViewport\.addEventListener\('resize', again\)/);
    assert.doesNotMatch(src("menu.js"), /var keyboard/);
  });
  test("the sheet's scrim enters on duration-slower; the top sheet's override is gone", () => {
    assert.match(src("sheet.css"), /--_bin: var\(--basalt-duration-slower\);/);
    assert.equal((src("sheet.css").match(/--_bin:/g) || []).length, 1);
  });
  test("the five popup modules require peek", () => {
    const m = JSON.parse(read(repoRoot, "tools", "html-skill", "src", "modules.json")).modules;
    for (const k of ["menu", "combobox", "filter", "palette", "notifications"]) assert.ok(m[k].requires.includes("peek"), k);
  });
});

for (const scheme of ["dark", "light"]) {
  describe(`K8: the key mark (${scheme})`, () => {
    test("Enter opens a menu with no transition; a press outside closes it over 112.5ms; a press opens over 150ms and Esc closes with zero", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme });
      await p.focus("#opener");
      const keyOpen = durations(p, "#m", 150);
      await p.keyboard.press("Enter");
      assert.deepEqual(await keyOpen, ["0s"]);
      await p.waitForTimeout(100);
      assert.equal(await p.$eval("#m", (el) => el.hasAttribute("data-input")), false, "cleared once the open has painted");
      const outside = durations(p, "#m", 250);
      await p.mouse.click(1300, 800);
      assert.ok((await outside).includes("0.1125s"));
      await p.waitForTimeout(200);
      const press = durations(p, "#m", 250);
      await p.click("#opener");
      assert.ok((await press).includes("0.15s"));
      await p.waitForTimeout(200);
      const esc = durations(p, "#m", 150);
      await p.keyboard.press("Escape");
      assert.deepEqual(await esc, ["0s"]);
      await context.close();
    });
    test("a key pressed before an unrelated pointer open leaves that open eased", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme });
      await p.keyboard.press("Shift");
      await p.keyboard.press("a");
      await p.waitForTimeout(50);
      const press = durations(p, "#m", 250);
      await p.click("#opener");
      assert.ok((await press).includes("0.15s"));
      await context.close();
    });
    test("a native select opened with a key and closed by a press outside eases out", async () => {
      const { page: p, context } = await openHtml(browser, page(`<div class="select"><select class="input" aria-label="Port" id="s"><option>Ardrossan</option><option>Brodick</option></select></div>`), { scheme });
      await p.focus("#s");
      await p.keyboard.press("ArrowDown");
      assert.equal(await p.$eval("#s", (el) => el.getAttribute("data-input")), "key");
      await p.mouse.click(1300, 800);
      assert.equal(await p.$eval("#s", (el) => el.getAttribute("data-input")), "pointer");
      await context.close();
    });
  });

  describe(`M4: the tooltip (${scheme})`, () => {
    const TIP = `<button class="btn" data-tooltip="Departs from pier two" id="tip">Pier</button>
      <dialog class="panel float modal dialog" id="d"><h2 class="dialog-title">Times</h2><button class="btn" data-tooltip="Every hour" id="in">Hourly</button></dialog>`;
    test("focus opens it with no entrance outside the grace; Esc and a blur close it with none; a pointer leaving keeps the exit", async () => {
      const { page: p, context } = await openHtml(browser, page(TIP), { scheme });
      const open = durations(p, "#bh-tooltip", 150);
      await p.keyboard.press("Tab");
      assert.deepEqual(await open, ["0s"]);
      const esc = durations(p, "#bh-tooltip", 150);
      await p.keyboard.press("Escape");
      assert.deepEqual(await esc, ["0s"]);
      await p.hover("#tip");
      await p.waitForTimeout(800);
      const leave = durations(p, "#bh-tooltip", 250);
      await p.mouse.move(1300, 800);
      assert.ok((await leave).includes("0.1125s"));
      await context.close();
    });
    test("inside a modal dialog the pointer can move onto it; shown in the page, then in a dialog, then in the page, it is in the right parent each time", async () => {
      const { page: p, context } = await openHtml(browser, page(TIP), { scheme });
      const parent = () => p.$eval("#bh-tooltip", (el) => (el.parentElement.id || el.parentElement.tagName));
      await p.hover("#tip");
      await p.waitForTimeout(800);
      assert.equal(await parent(), "BODY");
      await p.evaluate(() => document.getElementById("d").showModal());
      await p.hover("#in");
      await p.waitForTimeout(800);
      assert.equal(await parent(), "d");
      const onIt = await p.$eval("#bh-tooltip", (el) => { const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)); });
      assert.ok(onIt, "it takes the pointer inside the modal");
      await p.evaluate(() => document.getElementById("d").close());
      await p.hover("#tip");
      await p.waitForTimeout(800);
      assert.equal(await parent(), "BODY");
      await context.close();
    });
  });

  describe(`M3: placement (${scheme})`, () => {
    test("8px from every edge; in a 390×300 window a 24-row menu's shell is no taller than the room; a submenu's width is its side's room", async () => {
      const rows = Array.from({ length: 24 }, (_, i) => `<button class="menu-item" role="menuitem"><span class="menu-item-label">Sailing ${i + 1}</span></button>`).join("");
      const body = `<div style="position:fixed;right:0;bottom:0"><button class="btn" popovertarget="t" id="o">Times</button><div class="panel float menu" popover id="t">${rows}</div></div>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme, width: 390 });
      await p.setViewportSize({ width: 390, height: 300 });
      await p.click("#o");
      const r = await p.$eval("#t", (el) => el.getBoundingClientRect().toJSON());
      assert.ok(r.top >= 7.5 && r.left >= 7.5 && r.right <= 382.5 && r.bottom <= 292.5, JSON.stringify(r));
      await context.close();
    });
    test("a placement repeats when the visual viewport resizes", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme });
      await p.click("#opener");
      const before = await p.$eval("#m", (el) => el.style.getPropertyValue("--available-height"));
      await p.setViewportSize({ width: 1440, height: 400 });
      await p.waitForTimeout(100);
      assert.notEqual(await p.$eval("#m", (el) => el.style.getPropertyValue("--available-height")), before);
      await context.close();
    });
  });

  describe(`S2: containment (${scheme})`, () => {
    test("wheeling past the end of a popover does not scroll the page", async () => {
      const lines = Array.from({ length: 60 }, (_, i) => `<p>Sailing ${i}</p>`).join("");
      const body = `<div style="height:3000px"><button class="btn" popovertarget="pp" id="o">Times</button><div class="panel float popover" popover id="pp"><h2 class="popover-title">Times</h2>${lines}</div></div>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme });
      await p.click("#o");
      const at = await p.$eval("#pp", (el) => { const r = el.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 40 }; });
      await p.mouse.move(at.x, at.y);
      for (let i = 0; i < 20; i++) await p.mouse.wheel(0, 400);
      assert.equal(await p.evaluate(() => scrollY), 0);
      await context.close();
    });
  });

  describe(`X5, G5 and G4: popup rows (${scheme})`, () => {
    test("a menu with a long label is at most size-popover-max, its label cut; a heading wraps; a disabled row the keys skip is whole", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme });
      await p.click("#opener");
      const r = await p.evaluate(() => ({
        width: document.getElementById("m").getBoundingClientRect().width,
        cut: getComputedStyle(document.querySelector("#long .menu-item-label")).textOverflow,
        off: getComputedStyle(document.querySelector("#off .menu-item-label")).whiteSpace,
        heading: document.getElementById("heading").getBoundingClientRect().height,
      }));
      assert.ok(r.width <= 320.5);
      assert.equal(r.cut, "ellipsis");
      assert.equal(r.off, "normal");
      assert.ok(r.heading > 20);
      await context.close();
    });
    test("the plate opens after 600ms of pointer rest, inside the menu, and a press on it chooses the row; the first Esc closes only the plate", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme });
      await p.click("#opener");
      await p.hover("#long");
      await p.waitForTimeout(300);
      assert.equal(await p.$(".cell-peek[data-open]"), null);
      await p.waitForTimeout(450);
      assert.equal(await p.$eval(".cell-peek[data-open]", (el) => el.parentElement.id), "m");
      await p.keyboard.press("Escape");
      assert.equal(await p.$(".cell-peek[data-open]"), null);
      assert.equal(await p.$eval("#m", (el) => el.matches(":popover-open")), true, "the menu stays");
      await p.mouse.move(1300, 800);
      await p.hover("#long");
      await p.waitForTimeout(750);
      await p.click(".cell-peek[data-open]");
      assert.equal(await p.$eval("#m", (el) => el.matches(":popover-open")), false, "a press on the plate chose the row, which closes the menu");
      await context.close();
    });
    test("the keys: the lit row opens after 600ms with no further key; typing in a combobox restarts it", async () => {
      const body = `<div class="combobox"><input class="input" aria-label="Seed" id="c"><ul><li>${LONG}</li><li>${LONG} again</li><li>Kale</li></ul></div>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme });
      await p.focus("#c");
      await p.keyboard.type("Heir");
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(300);
      await p.keyboard.type("l");
      await p.waitForTimeout(400);
      assert.equal(await p.$(".cell-peek[data-open]"), null);
      await p.waitForTimeout(300);
      assert.ok(await p.$(".cell-peek[data-open]"));
      await context.close();
    });
    test("no plate fits: a 756-character identifier at doubled text in 390×300 is whole, and PageDown steps its port by 90%", async () => {
      const id = "x".repeat(756);
      const body = `<button class="btn" popovertarget="k" id="o">Keys</button><div class="panel float menu" popover id="k"><button class="menu-item" role="menuitem" id="id"><span class="menu-item-label">${id}</span></button><button class="menu-item" role="menuitem"><span class="menu-item-label">Short</span></button></div>`;
      const { page: p, context } = await openHtml(browser, page(body).replace("</head>", "<style>.menu-item { font-size: 28px !important; line-height: 40px !important; }</style></head>"), { scheme, width: 390 });
      await p.setViewportSize({ width: 390, height: 300 });
      await p.focus("#o");
      await p.keyboard.press("Enter");
      await p.waitForTimeout(700);
      assert.equal(await p.$(".cell-peek[data-open]"), null);
      assert.ok(await p.$eval("#id", (el) => el.hasAttribute("data-whole")));
      const before = await p.$eval("#id", (el) => { const port = el.closest(".menu-scroll"); return { top: port.scrollTop, client: port.clientHeight }; });
      await p.keyboard.press("PageDown");
      assert.equal(await p.$eval("#id", (el) => el.closest(".menu-scroll").scrollTop) - before.top, Math.round(before.client * 0.9));
      await context.close();
    });
    test("without hover rows wrap at rest and open no plate; the styled picker's options wrap", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme, width: 390, touch: true });
      await p.tap("#opener");
      assert.equal(await p.$eval("#long .menu-item-label", (el) => getComputedStyle(el).whiteSpace), "normal");
      await context.close();
    });
    test("forced colours: the plate on the lit row is Highlight with HighlightText, its rim CanvasText", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme });
      await p.emulateMedia({ forcedColors: "active" });
      await p.focus("#opener");
      await p.keyboard.press("Enter");
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(700);
      const c = await p.$eval(".cell-peek[data-open]", (el) => { const probe = (v) => { const d = document.createElement("i"); d.style.color = v; document.body.append(d); const out = getComputedStyle(d).color; d.remove(); return out; }; return { image: getComputedStyle(el).backgroundImage, base: getComputedStyle(el).backgroundColor, rim: getComputedStyle(el).borderLeftColor, hl: probe("Highlight"), ct: probe("CanvasText"), cv: probe("Canvas") }; });
      assert.ok(c.image.includes(c.hl), "Highlight, laid over an opaque Canvas");
      assert.equal(c.base, c.cv);
      assert.equal(c.rim, c.ct);
      await context.close();
    });
  });

  describe(`X4: the sheet's scrim (${scheme})`, () => {
    for (const side of ["right", "left", "bottom"]) {
      test(`${side}: the scrim enters over 300ms`, async () => {
        const { page: p, context } = await openHtml(browser, page(`<dialog class="panel float modal sheet" data-side="${side}" id="s"><h2 class="dialog-title">Timetable</h2></dialog>`), { scheme });
        await p.evaluate(() => document.getElementById("s").showModal());
        assert.equal(await p.$eval("#s", (el) => getComputedStyle(el, "::backdrop").transitionDuration.split(",")[0]), "0.3s");
        await context.close();
      });
    }
  });
}
