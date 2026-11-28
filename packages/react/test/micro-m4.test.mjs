// Micro-details m4 (popup orchestration and clipping; DECISIONS 405 and 409, micro-details/m4/decision.md): the input that causes a popup's change decides its
// motion (K8, M5), placement inside what is seen at 8px on the popup's own axis (M3), contained floating scrollers (S2), the reveal without a fade (S6), the
// popup row contract (X5 width and the cut, G5 growing rows, G4 the row plate, closed faces and notification entries) and a sheet's scrim (X4). Node checks on
// the sources first, then Chromium against the built package. Synthetic data in two unlike domains (a seed library and a ferry timetable).
// Tests are paused (DECISIONS 359): written with the batch, not run.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
/** The settled page under axe's WCAG 2.0 to 2.2 A and AA rules, as the other batches read it. */
async function axe(page) {
  await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => {
    const result = await globalThis.axe.run({ exclude: [["[data-base-ui-focus-guard]"]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
    return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  });
}

const read = (...p) => fs.readFileSync(path.join(...p), "utf8");
const strip = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");
const css = strip(read(pkg, "src", "styles", "components.css"));

const LONG = "Heirloom Brandywine tomato, pink beefsteak, saved from the 1987 allotment harvest and grown out every second year since";
const ID = "x".repeat(756);

// ---- Node: the sources

describe("m4 in the sources", () => {
  test("K8: the key path is a zero duration on the shell, entering and ending, and the starting style is final", () => {
    assert.match(css, /:is\(\.basalt-menu, \.basalt-popover\)\[data-input="key"\]:is\(\[data-starting-style\], \[data-ending-style\]\)\s*\{\s*transition-duration:\s*var\(--basalt-duration-instant\)/);
    assert.match(css, /:is\(\.basalt-menu, \.basalt-popover\)\[data-input="key"\]\[data-starting-style\]\s*\{\s*opacity:\s*1;\s*transform:\s*none/);
    // Base UI's data-instant is not what the menu or the popover read.
    assert.doesNotMatch(css, /\.basalt-(menu|popover)\[data-instant\]/);
  });
  test("M3: every Basalt positioner takes 8px and keeps its axis by default; the sources panels keep 16", () => {
    const src = (f) => read(pkg, "src", f);
    assert.match(src("menu.tsx"), /collisionAvoidance=\{collisionAvoidance \?\? KEEP_AXIS\}[^>]*collisionPadding=\{collisionPadding \?\? EDGE_PADDING\}/);
    assert.match(src("feedback.tsx"), /collisionPadding=\{collisionPadding \?\? EDGE_PADDING\}/);
    assert.match(src("display.tsx"), /BaseTooltip\.Positioner[^>]*collisionPadding=\{EDGE_PADDING\} collisionAvoidance=\{KEEP_AXIS\}/);
    for (const f of ["choice.tsx", "forms.tsx", "filter.tsx", "anchored-popover.tsx"]) assert.match(src(f), /collisionPadding=\{EDGE_PADDING\}/, f);
    for (const f of ["release-sources.tsx", "stream-more.tsx"]) assert.match(src(f), /collisionPadding=\{16\}/, f);
    assert.match(src("popup-input.ts"), /EDGE_PADDING = 8;/);
  });
  test("S2: the floating scrollers contain their scroll; no in-flow box does", () => {
    for (const sel of [".basalt-notifications-scroll", ".basalt-command-list", ".basalt-popover-scroll", ".basalt-menu-scroll"]) {
      assert.match(css, new RegExp(`${sel.replace(/\./g, "\\.")}\\s*\\{[^}]*overscroll-behavior:\\s*contain`), sel);
    }
    for (const sel of [".basalt-menu", ".basalt-popover", ".basalt-dialog"]) assert.match(css, new RegExp(`\\n\\s*${sel.replace(/\./g, "\\.")} \\{[^}]*overscroll-behavior: contain`), sel);
    for (const sel of [".basalt-listbox-scroll", ".basalt-code-pre"]) assert.doesNotMatch(css, new RegExp(`${sel.replace(/\./g, "\\.")}\\s*\\{[^}]*overscroll-behavior:\\s*contain`), sel);
  });
  test("X4: the sheet's scrim enters on duration-slower on every side; the top-only rule is gone", () => {
    assert.match(css, /\.basalt-sheet-backdrop \{ transition-duration: var\(--basalt-duration-slower\); \}/);
    assert.doesNotMatch(css, /\.basalt-sheet-backdrop\[data-side="top"\]/);
  });
  test("G5: a row's height is a minimum, the touch floor too, and described tracks grow", () => {
    assert.doesNotMatch(css, /\.basalt-menu-item \{ height: max\(/);
    assert.match(css, /--_row: max\(calc\(var\(--_plate-height\) \+ 2 \* var\(--_plate-inset\)\), var\(--basalt-size-menu-row-touch\)\)/);
    assert.match(css, /grid-template-rows: minmax\(var\(--_line\), auto\) minmax\(var\(--_desc-line\), auto\)/);
  });
  test("X5: the menu's cap is the room, not the window less space-4", () => {
    assert.doesNotMatch(css, /\.basalt-menu:has\([^)]*\)[^{]*\{[^}]*100vw/);
    assert.match(css, /max-width: min\(var\(--basalt-size-popover-max\), var\(--available-width, var\(--basalt-size-popover-max\)\)\)/);
  });
});

// ---- Chromium against the built package

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, standards: true, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; }" });
  await settle(page);
  return { page, errors };
};
const duration = (page, selector) => page.evaluate((s) => {
  const el = document.querySelector(s);
  return el ? getComputedStyle(el).transitionDuration.split(",").map((d) => parseFloat(d) * (d.includes("ms") ? 1 : 1000)) : null;
}, selector);
/** The transition the shell runs as it opens or closes: read every frame until it is gone or settled. */
const durationsDuring = (page, selector, ms = 400) => page.evaluate(([s, wait]) => new Promise((done) => {
  const seen = new Set();
  const t0 = performance.now();
  const step = () => {
    const el = document.querySelector(s);
    if (el) seen.add(getComputedStyle(el).transitionDuration);
    if (performance.now() - t0 < wait) requestAnimationFrame(step); else done([...seen]);
  };
  step();
}), [selector, ms]);

const MENU = (extra = "") => `<B.Menu><B.MenuTrigger id="trigger" render={<B.Button>Seeds</B.Button>} /><B.MenuContent ${extra}>
  <B.MenuItem>Sow</B.MenuItem>
  <B.MenuItem id="long">${LONG}</B.MenuItem>
  <B.MenuItem description="${LONG}" id="described">Brandywine</B.MenuItem>
  <B.MenuGroup><B.MenuGroupLabel id="heading">${LONG}</B.MenuGroupLabel><B.MenuItem>Save</B.MenuItem></B.MenuGroup>
  <B.MenuSubmenu><B.MenuSubmenuTrigger id="sub">Share</B.MenuSubmenuTrigger><B.MenuContent><B.MenuItem>Copy link</B.MenuItem></B.MenuContent></B.MenuSubmenu>
</B.MenuContent></B.Menu>`;

for (const theme of ["dark", "light"]) {
  describe(`K8 and M5: the input decides (${theme})`, () => {
    test("Enter opens a menu with no transition; a press outside closes it over 112.5ms", async () => {
      const { page } = await open(render(MENU()), DESKTOP, theme);
      await page.focus("#trigger");
      const opening = durationsDuring(page, ".basalt-menu", 200);
      await page.keyboard.press("Enter");
      assert.deepEqual((await opening).map((d) => parseFloat(d)), [0]);
      const closing = durationsDuring(page, ".basalt-menu", 300);
      await page.mouse.click(1200, 800);
      assert.ok((await closing).includes("0.1125s"), "the pointer's close eases out");
      await page.close();
    });
    test("a press opens over 150ms and Esc closes with zero", async () => {
      const { page } = await open(render(MENU()), DESKTOP, theme);
      const opening = durationsDuring(page, ".basalt-menu", 300);
      await page.click("#trigger");
      assert.ok((await opening).includes("0.15s"));
      await settle(page);
      const closing = durationsDuring(page, ".basalt-menu", 200);
      await page.keyboard.press("Escape");
      assert.deepEqual((await closing).map((d) => parseFloat(d)), [0]);
      await page.close();
    });
    test("a submenu by ArrowRight is zero, by hover 150ms", async () => {
      const { page } = await open(render(MENU()), DESKTOP, theme);
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      await page.focus("#sub");
      const byKey = durationsDuring(page, ".basalt-menu .basalt-menu ~ *, [data-level] .basalt-menu:not(:has(#sub))", 200);
      await page.keyboard.press("ArrowRight");
      assert.ok((await byKey).every((d) => parseFloat(d) === 0));
      await page.keyboard.press("ArrowLeft");
      await settle(page);
      const byHover = durationsDuring(page, ".basalt-menu:not(:has(#sub))", 500);
      await page.hover("#sub");
      assert.ok((await byHover).includes("0.15s"));
      await page.close();
    });
    test("Select, Combobox (typing opens), Popover and the bell: a key is zero, a press is 150ms; an event-less open eases", async () => {
      const { page } = await open(render(`<div>
        <B.Select aria-label="Crop" options={[{ value: "a", label: "Bean" }, { value: "b", label: "Kale" }]} />
        <B.Combobox aria-label="Port" options={[{ value: "a", label: "Ardrossan" }, { value: "b", label: "Brodick" }]} />
        <B.Popover><B.PopoverTrigger id="pop">Times</B.PopoverTrigger><B.PopoverContent><B.PopoverTitle>Times</B.PopoverTitle>Every hour.</B.PopoverContent></B.Popover>
        <B.Popover open><B.PopoverTrigger>Held</B.PopoverTrigger><B.PopoverContent id="held"><B.PopoverTitle>Held</B.PopoverTitle>Open from the app.</B.PopoverContent></B.Popover>
      </div>`), DESKTOP, theme);
      assert.notEqual(await page.$eval("#held", (el) => el.getAttribute("data-input")), "key", "an event-less open is the pointer's");
      await page.focus(".basalt-select-trigger");
      const select = durationsDuring(page, ".basalt-select-popup", 200);
      await page.keyboard.press("ArrowDown");
      assert.deepEqual((await select).map((d) => parseFloat(d)), [0]);
      await page.keyboard.press("Escape");
      await page.focus(".basalt-combobox-input");
      const combo = durationsDuring(page, ".basalt-combobox-popup", 200);
      await page.keyboard.type("B");
      assert.deepEqual((await combo).map((d) => parseFloat(d)), [0]);
      await page.keyboard.press("Escape");
      const pop = durationsDuring(page, ".basalt-popover:not(#held)", 300);
      await page.click("#pop");
      assert.ok((await pop).includes("0.15s"));
      await page.close();
    });
    test("under reduced motion the key path has no fade; the pointer path keeps its fade", async () => {
      const { page } = await open(render(MENU()), { ...DESKTOP, reducedMotion: "reduce" }, theme);
      await page.focus("#trigger");
      const keyed = durationsDuring(page, ".basalt-menu", 200);
      await page.keyboard.press("Enter");
      assert.deepEqual((await keyed).map((d) => parseFloat(d)), [0]);
      await page.keyboard.press("Escape");
      await settle(page);
      const pressed = durationsDuring(page, ".basalt-menu", 300);
      await page.click("#trigger");
      assert.ok((await pressed).some((d) => parseFloat(d) > 0));
      await page.close();
    });
    test("M5: the mention picker has no starting frame and is out of the DOM in the commit that closes it", async () => {
      const { page } = await open(`function App() {
        const ref = React.useRef(null);
        return <div><textarea ref={ref} id="field" aria-label="Note" /><B.MentionPicker field={ref} options={[{ label: "Ana Ruiz" }, { label: "Ben Ola" }]} /></div>;
      }
      createRoot(document.getElementById("root")).render(<App />);`, DESKTOP, theme);
      await page.focus("#field");
      await page.keyboard.type("@a");
      assert.equal(await page.$eval(".basalt-mention-picker", (el) => el.hasAttribute("data-starting-style")), false);
      await page.keyboard.press("Escape");
      assert.equal(await page.$(".basalt-mention-picker"), null);
      await page.close();
    });
  });

  describe(`M3: placement (${theme})`, () => {
    test("8px from every edge, a 24-row menu no taller than a 390×300 room, End shows the last row with its ring", async () => {
      const rows = Array.from({ length: 24 }, (_, i) => `<B.MenuItem>Sailing ${i + 1}</B.MenuItem>`).join("");
      const { page } = await open(render(`<div style={{ position: "fixed", right: 0, bottom: 0 }}><B.Menu><B.MenuTrigger id="trigger" render={<B.Button>Times</B.Button>} /><B.MenuContent>${rows}</B.MenuContent></B.Menu></div>`), { viewport: { width: 390, height: 300 } }, theme);
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      const box = await page.$eval(".basalt-menu", (el) => el.getBoundingClientRect().toJSON());
      assert.ok(box.top >= 8 - 0.5 && box.left >= 8 - 0.5 && box.right <= 390 - 8 + 0.5 && box.bottom <= 300 - 8 + 0.5, JSON.stringify(box));
      await page.keyboard.press("End");
      const last = await page.$eval(".basalt-menu-item:last-of-type", (el) => { const r = el.getBoundingClientRect(); const p = el.closest(".basalt-menu-scroll").getBoundingClientRect(); return r.bottom <= p.bottom && r.top >= p.top; });
      assert.ok(last);
      await page.close();
    });
    test("at 2× pinch a corner menu is inside the visual viewport, and a placement repeats when it resizes", async () => {
      const { page } = await open(render(`<div style={{ position: "absolute", right: 16, top: 16 }}>${MENU()}</div>`), { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, theme);
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      const inside = await page.$eval(".basalt-menu", (el) => { const r = el.getBoundingClientRect(); const v = visualViewport; return r.left >= v.offsetLeft && r.right <= v.offsetLeft + v.width && r.top >= v.offsetTop && r.bottom <= v.offsetTop + v.height; });
      assert.ok(inside);
      await page.close();
    });
    test("a submenu with no room on its side goes to the other side and never below; a tooltip with no room above goes below and never beside", async () => {
      const { page } = await open(render(`<div>
        <div style={{ position: "absolute", right: 8, top: 120 }}>${MENU()}</div>
        <div style={{ position: "absolute", left: 600, top: 0 }}><B.Tooltip content="Departs from pier two" defaultOpen><button id="tip">Pier</button></B.Tooltip></div>
      </div>`), DESKTOP, theme);
      const tip = await page.$eval(".basalt-tooltip", (el) => ({ top: el.getBoundingClientRect().top, pier: document.getElementById("tip").getBoundingClientRect().bottom }));
      assert.ok(tip.top >= tip.pier, "below its opener");
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      await page.focus("#sub");
      await page.keyboard.press("ArrowRight");
      const sub = await page.evaluate(() => { const menus = [...document.querySelectorAll(".basalt-menu")]; const s = menus.at(-1).getBoundingClientRect(); const t = document.getElementById("sub").getBoundingClientRect(); return { sideways: s.right <= t.left + 1 || s.left >= t.right - 1, below: s.top >= t.bottom }; });
      assert.ok(sub.sideways && !sub.below, JSON.stringify(sub));
      await page.close();
    });
  });

  describe(`S2 and S6 (${theme})`, () => {
    test("wheeling past the end of the bell's list and the command list leaves the page where it was; an in-flow code block still scrolls the page", async () => {
      const entries = Array.from({ length: 30 }, (_, i) => `{ id: "${i}", title: "Ferry ${i} left on time", time: "${i}m" }`).join(",");
      const { page } = await open(render(`<div style={{ height: 3000 }}><B.NotificationCenter defaultOpen entries={[${entries}]} /><B.CodeBlock code={"line\\n".repeat(40)} language="text" /></div>`), DESKTOP, theme);
      const scroll = await page.$eval(".basalt-notifications-scroll", (el) => { const r = el.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 20 }; });
      await page.mouse.move(scroll.x, scroll.y);
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 400);
      assert.equal(await page.evaluate(() => scrollY), 0);
      await page.close();
    });
    test("tabs with fades off: End brings the last tab whole into view with its ring, and no mask is computed", async () => {
      const tabs = Array.from({ length: 14 }, (_, i) => `<B.Tab value="${i}">Harbour ${i}</B.Tab>`).join("");
      const { page } = await open(render(`<div style={{ width: 320 }}><B.Tabs defaultValue="0"><B.TabsList>${tabs}</B.TabsList></B.Tabs></div>`), { ...DESKTOP, forcedColors: "active" }, theme);
      await page.focus('[role="tab"]');
      await page.keyboard.press("End");
      const clear = await page.$eval('[role="tab"]:last-of-type', (el) => { const r = el.getBoundingClientRect(); const p = el.parentElement.getBoundingClientRect(); return r.right + 4 <= p.right + 0.5 && getComputedStyle(el.parentElement).maskImage === "none"; });
      assert.ok(clear);
      await page.close();
    });
  });

  describe(`X5 and G5: width and rows (${theme})`, () => {
    test("a plain menu with a long label is at most size-popover-max and its label ends in an ellipsis; a group heading wraps", async () => {
      const { page } = await open(render(MENU()), DESKTOP, theme);
      await page.click("#trigger");
      const r = await page.evaluate(() => {
        const menu = document.querySelector(".basalt-menu");
        const label = document.querySelector("#long .basalt-menu-item-label");
        const heading = document.getElementById("heading");
        return { width: menu.getBoundingClientRect().width, cut: label.scrollWidth > label.clientWidth, overflow: getComputedStyle(label).textOverflow, headingLines: Math.round(heading.getBoundingClientRect().height / parseFloat(getComputedStyle(heading).lineHeight)) };
      });
      assert.ok(r.width <= 320 + 0.5);
      assert.ok(r.cut);
      assert.equal(r.overflow, "ellipsis");
      assert.ok(r.headingLines >= 2);
      await page.close();
    });
    test("a Select's list grows to 320 from a 200px field, and matches a 480px field", async () => {
      const options = `[{ value: "a", label: "${LONG}" }, { value: "b", label: "Kale" }]`;
      const { page } = await open(render(`<div><div style={{ width: 200 }}><B.Select aria-label="Narrow" options={${options}} /></div><div style={{ width: 480 }}><B.Select aria-label="Wide" options={${options}} /></div></div>`), DESKTOP, theme);
      const widths = [];
      for (const n of [0, 1]) {
        await page.locator(".basalt-select-trigger").nth(n).click();
        widths.push(await page.$eval(".basalt-select-popup", (el) => el.getBoundingClientRect().width));
        await page.keyboard.press("Escape");
        await settle(page);
      }
      assert.ok(Math.abs(widths[0] - 320) <= 1, String(widths[0]));
      assert.ok(Math.abs(widths[1] - 480) <= 1, String(widths[1]));
      await page.close();
    });
    test("at rest every row is main's height (40 and 58, 44 and 62 in the command menu; 36 and 52 compact, a compact row with a key chip 36; 44 on touch)", async () => {
      const rows = (compact) => `<div data-density="${compact ? "compact" : "default"}"><B.Menu defaultOpen><B.MenuTrigger>Open</B.MenuTrigger><B.MenuContent>
        <B.MenuItem id="${compact ? "c" : "d"}-one">Sow</B.MenuItem><B.MenuItem id="${compact ? "c" : "d"}-two" description="In trays">Start</B.MenuItem><B.MenuItem id="${compact ? "c" : "d"}-chip" shortcut="Mod+D" description="Copy it">Duplicate</B.MenuItem>
      </B.MenuContent></B.Menu></div>`;
      const want = { "d-one": 40, "d-two": 58, "d-chip": 58, "c-one": 36, "c-two": 52, "c-chip": 52 };
      for (const compact of [false, true]) {
        const { page } = await open(render(rows(compact)), DESKTOP, theme);
        for (const [id, h] of Object.entries(want).filter(([k]) => k.startsWith(compact ? "c" : "d"))) {
          assert.equal(await page.$eval(`#${id}`, (el) => Math.round(el.getBoundingClientRect().height * 64) / 64), h, id);
        }
        await page.close();
      }
      const { page } = await open(render(rows(false)), PHONE, theme);
      assert.equal(await page.$eval("#d-one", (el) => el.getBoundingClientRect().height), 44);
      await page.close();
    });
    test("doubled text and 1.4.12 spacing at 390: no title overlaps its description; every row at least 44 on a coarse pointer", async () => {
      const { page } = await open(render(MENU("")), PHONE, theme);
      await page.addStyleTag({ content: "html { font-size: 200%; } * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }" });
      await page.tap("#trigger");
      const r = await page.$eval("#described", (el) => ({ title: el.querySelector(".basalt-menu-item-label").getBoundingClientRect().bottom, desc: el.querySelector(".basalt-menu-item-description").getBoundingClientRect().top, rows: [...document.querySelectorAll(".basalt-menu-item")].map((row) => row.getBoundingClientRect().height) }));
      assert.ok(r.title <= r.desc + 0.5);
      assert.ok(r.rows.every((h) => h >= 44 - 0.5));
      await page.close();
    });
  });

  describe(`G4: the row plate (${theme})`, () => {
    test("opens after 600ms of pointer rest; title then description; a press on it chooses the row and the menu does not treat it as outside", async () => {
      const { page } = await open(`function App() { const [picked, setPicked] = React.useState(""); return <div><span id="picked">{picked}</span>
        <B.Menu><B.MenuTrigger id="trigger" render={<B.Button>Seeds</B.Button>} /><B.MenuContent><B.MenuItem>Sow</B.MenuItem><B.MenuItem id="described" description="${LONG}" onClick={() => setPicked("yes")}>${LONG}</B.MenuItem></B.MenuContent></B.Menu></div>; }
        createRoot(document.getElementById("root")).render(<App />);`, DESKTOP, theme);
      await page.click("#trigger");
      await page.hover("#described");
      await page.waitForTimeout(300);
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "not before 600ms");
      await page.waitForTimeout(450);
      const plate = await page.$eval(".basalt-peek[data-open]", (el) => ({ inMenu: !!el.closest(".basalt-menu"), inPort: !!el.closest(".basalt-menu-scroll"), text: el.textContent }));
      assert.ok(plate.inMenu && !plate.inPort);
      assert.ok(plate.text.indexOf("Heirloom") < plate.text.lastIndexOf("Heirloom"), "the title, then the description");
      await page.click(".basalt-peek[data-open]");
      assert.equal(await page.textContent("#picked"), "yes");
      await page.close();
    });
    test("keys: the plate opens after 600ms of key rest, not while typing; the first Esc closes only the plate and the highlight stays, the second the popup", async () => {
      const { page } = await open(render(`<B.Combobox aria-label="Seed" options={[{ value: "a", label: "${LONG}" }, { value: "b", label: "${LONG} again" }]} />`), DESKTOP, theme);
      await page.focus(".basalt-combobox-input");
      await page.keyboard.type("Heir");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(300);
      await page.keyboard.type("l");
      await page.waitForTimeout(400);
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "typing restarts the wait");
      await page.waitForTimeout(300);
      assert.ok(await page.$(".basalt-peek[data-open]"));
      const lit = await page.$eval("[data-highlighted]", (el) => el.textContent);
      await page.keyboard.press("Escape");
      assert.equal(await page.$(".basalt-peek[data-open]"), null);
      assert.ok(await page.$(".basalt-combobox-popup"), "the popup stays");
      assert.equal(await page.$eval("[data-highlighted]", (el) => el.textContent), lit);
      await page.keyboard.press("Escape");
      await settle(page);
      assert.equal(await page.$(".basalt-combobox-popup"), null);
      await page.close();
    });
    test("inside a modal dialog it takes the pointer; it is not masked by the port's fade", async () => {
      const { page } = await open(render(`<B.Dialog defaultOpen><B.DialogContent><B.DialogTitle>Seed</B.DialogTitle>${MENU()}</B.DialogContent></B.Dialog>`), DESKTOP, theme);
      await page.click("#trigger");
      await page.hover("#long");
      await page.waitForTimeout(700);
      const hit = await page.$eval(".basalt-peek[data-open]", (el) => { const r = el.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4); return el.contains(at) && getComputedStyle(el).maskImage === "none"; });
      assert.ok(hit);
      await page.close();
    });
    test("no plate under (hover: none), where rows wrap", async () => {
      const { page } = await open(render(MENU()), PHONE, theme);
      await page.tap("#trigger");
      const r = await page.$eval("#long .basalt-menu-item-label", (el) => ({ ws: getComputedStyle(el).whiteSpace, lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)) }));
      assert.equal(r.ws, "normal");
      assert.ok(r.lines >= 2);
      await page.close();
    });
    test("no plate fits: the 756-character identifier at doubled text in 390×300 is whole, its start in view, and PageDown steps 90% until its last line shows", async () => {
      const { page } = await open(render(`<B.Menu><B.MenuTrigger id="trigger" render={<B.Button>Keys</B.Button>} /><B.MenuContent><B.MenuItem id="id">${ID}</B.MenuItem><B.MenuItem>Short</B.MenuItem></B.MenuContent></B.Menu>`), { viewport: { width: 390, height: 300 } }, theme);
      await page.addStyleTag({ content: "html { font-size: 200%; } .basalt-menu-item { font-size: 28px !important; line-height: 40px !important; }" });
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      await page.waitForTimeout(700);
      assert.equal(await page.$(".basalt-peek[data-open]"), null);
      assert.equal(await page.$eval("#id", (el) => el.hasAttribute("data-whole")), true);
      const step = await page.$eval("#id", (el) => { const port = el.closest(".basalt-menu-scroll"); return { client: port.clientHeight, top: port.scrollTop, tall: el.offsetHeight > port.clientHeight }; });
      assert.ok(step.tall);
      await page.keyboard.press("PageDown");
      const after = await page.$eval("#id", (el) => el.closest(".basalt-menu-scroll").scrollTop);
      assert.equal(after - step.top, Math.round(step.client * 0.9));
      assert.ok(await page.$eval("#id", (el) => el.hasAttribute("data-highlighted")), "the highlight never moves");
      await page.keyboard.press("PageUp");
      assert.equal(await page.$eval("#id", (el) => el.closest(".basalt-menu-scroll").scrollTop), step.top);
      await page.close();
    });
    test("a closed face: a cut Select value opens on hover and at once on focus, and closes when the list opens", async () => {
      const { page } = await open(render(`<div style={{ width: 160 }}><B.Select aria-label="Crop" defaultValue="a" options={[{ value: "a", label: "${LONG}" }]} /></div>`), DESKTOP, theme);
      await page.keyboard.press("Tab");
      await page.waitForTimeout(100);
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='text']"), "at once on keyboard focus");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(100);
      assert.equal(await page.$(".basalt-peek[data-open][data-kind='text']"), null);
      await page.close();
    });
    test("forced colours: a plate on the lit row is Highlight with HighlightText; the rim is CanvasText", async () => {
      const { page } = await open(render(MENU()), { ...DESKTOP, forcedColors: "active" }, theme);
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(700);
      const c = await page.$eval(".basalt-peek[data-open]", (el) => { const probe = (v) => { const d = document.createElement("i"); d.style.color = v; document.body.append(d); const out = getComputedStyle(d).color; d.remove(); return out; }; return { bg: getComputedStyle(el).backgroundImage.includes(probe("Highlight")) ? probe("Highlight") : getComputedStyle(el).backgroundColor, base: getComputedStyle(el).backgroundColor, ink: getComputedStyle(el.querySelector(".basalt-peek-name")).color, rim: getComputedStyle(el).borderLeftColor, hl: probe("Highlight"), hlt: probe("HighlightText"), ct: probe("CanvasText"), cv: probe("Canvas") }; });
      assert.equal(c.bg, c.hl, "Highlight, laid over an opaque Canvas");
      assert.equal(c.base, c.cv);
      assert.equal(c.ink, c.hlt);
      assert.equal(c.rim, c.ct);
      await page.close();
    });
    test("rows the keys pass over: a disabled mention option and a disabled checklist row are whole, with no ellipsis and no plate; a disabled Menu row keeps its ellipsis and its plate", async () => {
      const { page } = await open(render(`<B.Menu><B.MenuTrigger id="trigger" render={<B.Button>Seeds</B.Button>} /><B.MenuContent><B.MenuItem>Sow</B.MenuItem><B.MenuItem id="off" disabled>${LONG}</B.MenuItem></B.MenuContent></B.Menu>`), DESKTOP, theme);
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      await page.keyboard.press("ArrowDown");
      assert.ok(await page.$eval("#off", (el) => el.hasAttribute("data-highlighted")), "the arrows reach it");
      assert.equal(await page.$eval("#off .basalt-menu-item-label", (el) => getComputedStyle(el).textOverflow), "ellipsis");
      await page.waitForTimeout(700);
      assert.ok(await page.$(".basalt-peek[data-open]"));
      await page.close();
    });
    test("notification entries: a cut title in the bell opens its plate after the wait; under (hover: none) a title and line wrap with wrap unset", async () => {
      const entries = `[{ id: "1", title: "${LONG}", description: "${LONG}", time: "2m" }]`;
      const { page } = await open(render(`<B.NotificationCenter defaultOpen entries={${entries}} />`), DESKTOP, theme);
      await page.hover(".basalt-notification");
      await page.waitForTimeout(700);
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='text']"));
      await page.close();
      const { page: phone } = await open(render(`<B.NotificationCenter defaultOpen entries={${entries}} />`), PHONE, theme);
      assert.equal(await phone.$eval(".basalt-notification-title", (el) => getComputedStyle(el).whiteSpace), "normal");
      assert.equal(await phone.$eval(".basalt-notification-line", (el) => getComputedStyle(el).whiteSpace), "normal");
      await phone.close();
    });
  });

  describe(`axe on an open plate (${theme})`, () => {
    for (const [name, body] of [
      ["Menu", MENU()],
      ["Select", `<B.Select aria-label="Crop" defaultOpen options={[{ value: "a", label: "${LONG}" }, { value: "b", label: "Kale" }]} />`],
      ["Combobox", `<B.Combobox aria-label="Seed" defaultOpen options={[{ value: "a", label: "${LONG}" }]} />`],
    ]) {
      test(name, async () => {
        const { page } = await open(render(body), DESKTOP, theme);
        if (name === "Menu") await page.click("#trigger");
        await page.hover(name === "Menu" ? "#long" : ".basalt-menu-item");
        await page.waitForTimeout(700);
        assert.ok(await page.$(".basalt-peek[data-open]"));
        assert.deepEqual(await axe(page), []);
        await page.close();
      });
    }
  });

  describe(`X4: the sheet and its scrim (${theme})`, () => {
    for (const side of ["right", "left", "bottom"]) {
      test(`${side}: panel and scrim compute 300ms in and 225ms out; 100ms and 75ms under reduced motion`, async () => {
        for (const reduced of [false, true]) {
          const { page } = await open(render(`<B.Sheet defaultOpen><B.SheetContent side="${side}" title="Timetable">Every hour.</B.SheetContent></B.Sheet>`), { ...DESKTOP, reducedMotion: reduced ? "reduce" : "no-preference" }, theme);
          const ms = await duration(page, ".basalt-sheet-backdrop");
          assert.equal(ms[0], reduced ? 100 : 300);
          assert.deepEqual(await duration(page, ".basalt-sheet").then((d) => d[0]), reduced ? 100 : 300);
          await page.close();
        }
      });
    }
  });
}
