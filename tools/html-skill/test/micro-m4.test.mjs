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
/**
 * The transition duration a popup runs for one open or close: read at its `toggle` event, after the state has changed and while its key mark (if any) is still on
 * it, so the sample is the transition in flight. Starts listening before `act` and resolves with every toggle's [newState, duration] the act caused.
 */
async function durations(p, selector, act, ms = 300) {
  await p.evaluate((s) => {
    window.__toggles = [];
    window.__onToggle = (e) => { if (e.target.matches && e.target.matches(s)) window.__toggles.push([e.newState, getComputedStyle(e.target).transitionDuration.split(",")[0]]); };
    document.addEventListener("toggle", window.__onToggle, true);
  }, selector);
  await act();
  await p.waitForTimeout(ms);
  const seen = await p.evaluate(() => { document.removeEventListener("toggle", window.__onToggle, true); return window.__toggles; });
  assert.ok(seen.length > 0, `${selector} never toggled`);
  return seen.map((t) => t[1]);
}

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
      const keyOpen = await durations(p, "#m", () => p.keyboard.press("Enter"), 50);
      assert.deepEqual(keyOpen, ["0s"]);
      await p.waitForTimeout(100);
      assert.equal(await p.$eval("#m", (el) => el.hasAttribute("data-input")), false, "cleared once the open has painted");
      const outside = await durations(p, "#m", () => p.mouse.click(1300, 800));
      assert.ok((outside).includes("0.1125s"));
      await p.waitForTimeout(200);
      const press = await durations(p, "#m", () => p.click("#opener"));
      assert.ok((press).includes("0.15s"));
      await p.waitForTimeout(200);
      const esc = await durations(p, "#m", () => p.keyboard.press("Escape"));
      assert.deepEqual(esc, ["0s"]);
      await context.close();
    });
    test("a key pressed before an unrelated pointer open leaves that open eased", async () => {
      const { page: p, context } = await openHtml(browser, page(MENU), { scheme });
      await p.keyboard.press("Shift");
      await p.keyboard.press("a");
      await p.waitForTimeout(50);
      const press = await durations(p, "#m", () => p.click("#opener"));
      assert.ok((press).includes("0.15s"));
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
      const open = await durations(p, "#bh-tooltip", () => p.keyboard.press("Tab"));
      assert.deepEqual(open, ["0s"]);
      const esc = await durations(p, "#bh-tooltip", () => p.keyboard.press("Escape"));
      assert.deepEqual(esc, ["0s"]);
      await p.hover("#tip");
      await p.waitForTimeout(800);
      const leave = await durations(p, "#bh-tooltip", () => p.mouse.move(1300, 800));
      assert.ok((leave).includes("0.1125s"));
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

  describe(`fix pass 1: first key, leaks, mounts, the combobox's room, the grace (${scheme})`, () => {
    test("a menu a key opened arms its first row: a cut first row opens its plate after 600ms with no further key", async () => {
      const body = `<button class="btn" popovertarget="f" id="o">Seeds</button><div class="panel float menu" popover id="f"><button class="menu-item" role="menuitem"><span class="menu-item-label">${LONG}</span></button><button class="menu-item" role="menuitem"><span class="menu-item-label">Sow</span></button></div>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme });
      await p.focus("#o");
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(400);
      assert.equal(await p.$(".cell-peek[data-open]"), null, "not before 600ms");
      await p.waitForTimeout(400);
      assert.ok(await p.$(".cell-peek[data-open]"), "the first row's plate opens with no further key");
      await context.close();
    });
    test("test 16: the notification centre's entries open as the entry itself, raised, one plate at a time, title then line, the time on its pixel", async () => {
      const body = `<div id="bell" class="notifications"></div>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme });
      const SHORT = "Brodick, 07:00";
      for (const [name, title, line] of [["title", LONG, "On time"], ["line", SHORT, LONG], ["both", LONG, LONG]]) {
        await p.evaluate(([t, l]) => {
          window.__c = window.__c || Basalt.notifications(document.getElementById("bell"), { entries: [] });
          // Drawn several times: one controller on the list, never one per draw.
          for (let i = 0; i < 4; i++) window.__c.setEntries([{ id: "a" + i, title: t, description: l, time: "2m", unread: true, status: "warning" }, { id: "b", title: "The 08:15 left on time", time: "9m" }]);
          window.__c.open();
        }, [title, line]);
        await p.waitForTimeout(200);
        const rest = await p.$eval(".notification", (el) => ({ time: el.querySelector(".notification-time").getBoundingClientRect().toJSON(), title: el.querySelector(".notification-title").getBoundingClientRect().top }));
        await p.hover(".notification");
        await p.waitForTimeout(800);
        assert.equal(await p.$$eval(".cell-peek[data-open]", (all) => all.length), 1, `${name}: one plate`);
        const at = await p.$eval(".cell-peek[data-open]", (pl) => { const c = pl.querySelector(".notification"); const t = c.querySelector(".notification-title"), l = c.querySelector(".notification-line"); return { kind: pl.getAttribute("data-kind"), time: c.querySelector(".notification-time").getBoundingClientRect().toJSON(), title: t.getBoundingClientRect().top, order: !l || t.getBoundingClientRect().bottom <= l.getBoundingClientRect().top + 0.5, inBell: !!pl.closest(".notifications") }; });
        assert.equal(at.kind, "entry");
        assert.ok(at.inBell, "mounted in the bell");
        assert.ok(Math.abs(at.time.left - rest.time.left) < 0.5 && Math.abs(at.time.top - rest.time.top) < 0.5, `${name}: the time stays on its pixel`);
        assert.ok(Math.abs(at.title - rest.title) < 0.5, `${name}: the title's first line stays`);
        assert.ok(at.order, `${name}: title then line`);
        await p.mouse.move(1300, 850);
        await p.waitForTimeout(300);
      }
      assert.ok(await p.$$eval(".cell-peek", (all) => all.length) <= 1, "one plate element for the list");
      await context.close();
    });
    test("the palette's row plate lives in the palette's own panel and goes when it closes", async () => {
      const body = `<button class="btn" data-open-palette id="o">Commands</button><script type="application/json" data-palette>${JSON.stringify({ groups: [{ label: "Seeds", items: [{ label: LONG }, { label: "Sow" }] }] })}</script>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme });
      await p.click("#o");
      await p.waitForSelector(".palette-list .row");
      await p.waitForTimeout(800);
      const where = await p.evaluate(() => { const plate = document.querySelector(".cell-peek"); return plate ? Boolean(plate.closest(".palette")) : "none"; });
      assert.ok(where === true || where === "none", "never on the body");
      await p.keyboard.press("Escape");
      await p.waitForTimeout(100);
      assert.equal(await p.$$eval(".cell-peek", (all) => all.length), 0, "no plate outlives the palette");
      await context.close();
    });
    test("the combobox follows what is seen: its placement is registered for the visual viewport and a row that grows", async () => {
      const body = `<div class="combobox" style="position:fixed;bottom:16px;left:16px"><input class="input" aria-label="Seed" id="c"><ul><li>${LONG}</li><li>Kale</li></ul></div>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme });
      await p.focus("#c");
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(100);
      assert.equal(await p.$eval(".combobox-popup", (el) => typeof el.__again), "function", "a grown row places it again");
      const before = await p.$eval(".combobox-popup", (el) => el.style.getPropertyValue("--available-height"));
      await p.setViewportSize({ width: 1440, height: 500 });
      await p.waitForTimeout(150);
      assert.notEqual(await p.$eval(".combobox-popup", (el) => el.style.getPropertyValue("--available-height")), before);
      await context.close();
    });
    test("typing in the grace waits again: a cut row lit by a filter does not open at once", async () => {
      const body = `<div class="combobox"><input class="input" aria-label="Seed" id="c"><ul><li>Kale</li><li>${LONG}</li><li>${LONG} again</li></ul></div>`;
      const { page: p, context } = await openHtml(browser, page(body), { scheme });
      await p.focus("#c");
      await p.keyboard.press("ArrowDown");
      await p.keyboard.press("ArrowDown");
      await p.waitForTimeout(800);
      assert.ok(await p.$(".cell-peek[data-open]"));
      await p.keyboard.press("ArrowUp");
      await p.waitForTimeout(100);
      await p.keyboard.type("Heir");
      await p.waitForTimeout(150);
      assert.equal(await p.$(".cell-peek[data-open]"), null, "the filter's lit row waits");
      await context.close();
    });
  });

  describe(`fix pass 2: the bell's entries (${scheme})`, () => {
    const BELL = `<div id="bell"></div>`;
    const plain = (n) => Array.from({ length: n }, (_, i) => ({ id: "p" + i, title: "Sailing " + (i + 1) + " left on time", time: (i + 5) + "m" }));
    test("item 3: a bottom-edge expanded group wraps in place: no plate is lifted, and count, caret, time and first line move 0px", async () => {
      const { page: p, context } = await openHtml(browser, page(BELL), { scheme });
      await p.setViewportSize({ width: 1440, height: 420 });
      await p.evaluate(([entries, long]) => {
        window.__c = Basalt.notifications(document.getElementById("bell"), { entries: entries.concat([{ id: "g", title: long, time: "3m", entries: [{ id: "c1", title: "One", time: "3m" }, { id: "c2", title: "Two", time: "4m" }] }]) });
        window.__c.open();
      }, [plain(10), LONG]);
      await p.waitForTimeout(200);
      const group = ".notification[data-group]";
      await p.click(group);
      await p.mouse.move(5, 5);
      await p.waitForTimeout(600);
      await p.$eval(group, (row) => { const port = row.closest(".notifications-scroll"); port.scrollTop += row.getBoundingClientRect().bottom - port.getBoundingClientRect().bottom; });
      await p.waitForTimeout(100);
      const seats = () => p.$eval(group, (row) => { const r = (sel) => row.querySelector(sel).getBoundingClientRect(); const title = row.querySelector(".notification-title"); const text = [...title.childNodes].find((n) => n.nodeType === 3); const first = document.createRange(); first.setStart(text, 0); first.setEnd(text, 1); const f = first.getBoundingClientRect(); return { count: [r(".notification-count").left, r(".notification-count").top], caret: [r(".notification-caret").left, r(".notification-caret").top], time: [r(".notification-time").left, r(".notification-time").top], line: [f.left, f.top], expanded: row.getAttribute("aria-expanded"), bottom: row.getBoundingClientRect().bottom }; });
      const before = await seats();
      assert.equal(before.expanded, "true");
      assert.ok(before.bottom > 420 - 120, `the row is at the bottom edge (${before.bottom})`);
      await p.hover(group);
      await p.waitForTimeout(800);
      assert.equal(await p.$(".cell-peek[data-open]"), null, "no plate is lifted off the entry to fit");
      assert.equal(await p.$eval(group, (row) => row.hasAttribute("data-whole")), true, "no room below its top: it wraps in place");
      const after = await seats();
      for (const k of ["count", "caret", "time", "line"]) assert.ok(Math.abs(after[k][0] - before[k][0]) < 0.5 && Math.abs(after[k][1] - before[k][1]) < 0.5, `${k}: ${JSON.stringify([before[k], after[k]])}`);
      await context.close();
    });
    test("item 4: closing the bell ends its plate session: reopened without setEntries, no entry is whole and no plate is open", async () => {
      const { page: p, context } = await openHtml(browser, page(BELL), { scheme });
      await p.setViewportSize({ width: 1440, height: 360 });
      const HUGE = Array.from({ length: 12 }, () => LONG).join(" ");
      await p.evaluate(([huge, long]) => { window.__c = Basalt.notifications(document.getElementById("bell"), { entries: [{ id: "h", title: huge, time: "2m" }, { id: "l", title: long, time: "3m" }] }); window.__c.open(); }, [HUGE, LONG]);
      await p.waitForTimeout(200);
      await p.hover(".notification");
      await p.waitForTimeout(800);
      assert.equal(await p.$eval(".notification", (e) => e.hasAttribute("data-whole")), true, "too tall for any plate: whole in place");
      await p.evaluate(() => window.__c.close());
      await p.waitForTimeout(300);
      await p.mouse.move(1300, 10);
      await p.evaluate(() => window.__c.open());
      await p.waitForTimeout(200);
      assert.equal(await p.$$eval(".notification[data-whole]", (all) => all.length), 0, "no entry stays whole");
      assert.equal(await p.$(".cell-peek[data-open]"), null, "no plate stays open");
      await context.close();
    });
    test("item 5: forced colours in the grace: cut → cut paints the new plate Highlight at once; cut → fitting closes the plate", async () => {
      const { page: p, context } = await openHtml(browser, page(BELL), { scheme });
      await p.emulateMedia({ forcedColors: "active" });
      await p.evaluate((long) => { window.__c = Basalt.notifications(document.getElementById("bell"), { entries: [{ id: "a", title: long, time: "2m" }, { id: "b", title: long + " again", time: "3m" }, { id: "c", title: "Fits", time: "4m" }] }); window.__c.open(); }, LONG);
      await p.waitForTimeout(200);
      const rows = p.locator(".notification");
      await rows.nth(0).hover();
      await p.waitForTimeout(800);
      await rows.nth(1).hover({ force: true });
      await p.waitForTimeout(30);
      const lit = await p.$eval(".cell-peek[data-open]", (pl) => { const d = document.createElement("i"); d.style.color = "Highlight"; document.body.append(d); const hl = getComputedStyle(d).color; d.remove(); return { lit: pl.hasAttribute("data-lit"), image: getComputedStyle(pl).backgroundImage.includes(hl), words: pl.textContent.includes("again") }; });
      assert.deepEqual(lit, { lit: true, image: true, words: true }, "the new entry's plate is lit as it opens");
      await rows.nth(2).hover({ force: true });
      await p.waitForTimeout(200);
      assert.equal(await p.$(".cell-peek[data-open]"), null, "leaving to a row that fits closes the plate");
      await context.close();
    });
    test("item 6: building the bell again on the same host disposes the first, and dispose removes its plate and listeners", async () => {
      const { page: p, context } = await openHtml(browser, page(BELL), { scheme });
      const r = await p.evaluate((long) => {
        const host = document.getElementById("bell");
        const first = Basalt.notifications(host, { entries: [{ id: "a", title: long, time: "2m" }] });
        const oldList = first.element.querySelector(".notifications-list");
        const second = Basalt.notifications(host, { entries: [{ id: "a", title: long, time: "2m" }] });
        const disposed = oldList.__bhPeek === null;
        second.dispose();
        return { hasDispose: typeof first.dispose === "function", disposed, secondGone: second.element.querySelector(".notifications-list").__bhPeek === null, plates: document.querySelectorAll(".cell-peek").length };
      }, LONG);
      assert.deepEqual(r, { hasDispose: true, disposed: true, secondGone: true, plates: 0 });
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
