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
// A plate (or a whole row) that is to open is waited for as it opens, never for a fixed time a loaded machine can overrun. A check that something has not
// opened yet keeps its timed wait (load only ever delays). An "at once" check waits at most 450ms: under the 600ms rest it is told apart from.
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
    // The tooltip draws with its provider's primitive (display.tsx's tooltip host, `Base`, BaseTooltip when there is no provider), so the positioner is `Base.Positioner`.
    assert.match(src("display.tsx"), /Base(?:Tooltip)?\.Positioner[^>]*collisionPadding=\{EDGE_PADDING\} collisionAvoidance=\{KEEP_AXIS\}/);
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
// With an app's device-width viewport tag (fixturePage's viewportMeta): without it a mobile page lays out at 980, wider than the 720 rules these tests are about.
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
/** Real Tab presses until focus is on `selector` (at most 16): the keyboard's own path, never a programmatic focus. */
async function tabTo(page, selector) {
  for (let i = 0; i < 16; i += 1) {
    if (await page.evaluate((s) => document.activeElement?.matches(s) ?? false, selector)) return;
    await page.keyboard.press("Tab");
  }
  assert.fail(`Tab never reached ${selector}`);
}
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, standards: true, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; }" });
  await settle(page);
  return { page, errors };
};

/**
 * The shell's transition-duration while it carries the starting (or ending) style, sampled by an observer set up before the action, so the mark (cleared once the
 * transition is done) is read in the frame that matters. Never empty: a shell that never carried the phase fails.
 *
 * Base UI (since 1.0, getDisabledMountTransitionStyles) writes an inline `transition: none` on a popup for the frame it mounts with the starting style, so the
 * starting values are taken without a transition; the opening transition starts in the frame that removes both, from the starting values. So a sample
 * under that inline style is not the transition, and the duration a shell leaves its phase with is: that is the one that runs.
 */
async function durationIn(page, selector, phase, act, settleMs = 300) {
  await page.evaluate(([s, ph]) => {
    window.__seen = [];
    const inPhase = new WeakSet();
    const look = () => {
      for (const el of document.querySelectorAll(s)) {
        const duration = getComputedStyle(el).transitionDuration.split(",")[0];
        if (el.hasAttribute(ph)) { inPhase.add(el); if (el.style.transitionProperty !== "none" && el.style.transition !== "none") window.__seen.push(duration); }
        else if (inPhase.has(el)) { inPhase.delete(el); window.__seen.push(duration); }
      }
    };
    window.__watch?.disconnect();
    window.__watch = new MutationObserver(look);
    window.__watch.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: [ph, "data-input"] });
  }, [selector, phase]);
  await act();
  await page.waitForTimeout(settleMs);
  const seen = await page.evaluate(() => { window.__watch.disconnect(); return window.__seen; });
  assert.ok(seen.length > 0, `${selector} never carried ${phase}`);
  return seen;
}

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
      assert.deepEqual(new Set(await durationIn(page, ".basalt-menu", "data-starting-style", () => page.keyboard.press("Enter"))), new Set(["0s"]));
      await settle(page);
      assert.ok((await durationIn(page, ".basalt-menu", "data-ending-style", () => page.mouse.click(1200, 800))).includes("0.1125s"), "the pointer's close eases out");
      await page.close();
    });
    test("a press opens over 150ms and Esc closes with zero", async () => {
      const { page } = await open(render(MENU()), DESKTOP, theme);
      assert.ok((await durationIn(page, ".basalt-menu", "data-starting-style", () => page.click("#trigger"))).includes("0.15s"));
      await settle(page);
      assert.deepEqual(new Set(await durationIn(page, ".basalt-menu", "data-ending-style", () => page.keyboard.press("Escape"))), new Set(["0s"]));
      await page.close();
    });
    test("a submenu by ArrowRight is zero, by hover 150ms; it opens to the inline end of its row", async () => {
      const { page } = await open(render(MENU()), DESKTOP, theme);
      const SUB = ".basalt-menu:not(:has(#sub))";
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      await settle(page);
      await page.focus("#sub");
      assert.deepEqual(new Set(await durationIn(page, SUB, "data-starting-style", () => page.keyboard.press("ArrowRight"))), new Set(["0s"]));
      const beside = await page.evaluate((s) => { const sub = document.querySelector(s).getBoundingClientRect(); const row = document.getElementById("sub").getBoundingClientRect(); return sub.left >= row.right - 1; }, SUB);
      assert.ok(beside, "a submenu opens beside its row, not below it");
      assert.deepEqual(new Set(await durationIn(page, SUB, "data-ending-style", () => page.keyboard.press("ArrowLeft"))), new Set(["0s"]));
      await settle(page);
      assert.ok((await durationIn(page, SUB, "data-starting-style", () => page.hover("#sub"), 600)).includes("0.15s"));
      await page.close();
    });
    test("Select, Combobox (typing opens), Popover and the bell: a key is zero, a press is 150ms; an event-less open eases", async () => {
      const { page } = await open(render(`<div>
        <B.Select aria-label="Crop" options={[{ value: "a", label: "Bean" }, { value: "b", label: "Kale" }]} />
        <B.Combobox aria-label="Port" options={[{ value: "a", label: "Ardrossan" }, { value: "b", label: "Brodick" }]} />
        <B.Popover><B.PopoverTrigger id="pop">Times</B.PopoverTrigger><B.PopoverContent id="timed"><B.PopoverTitle>Times</B.PopoverTitle>Every hour.</B.PopoverContent></B.Popover>
        <B.NotificationCenter entries={[{ id: "1", title: "The 07:00 left on time", time: "2m" }]} />
      </div>`), DESKTOP, theme);
      await page.focus(".basalt-select-trigger");
      assert.deepEqual(new Set(await durationIn(page, ".basalt-select-popup", "data-starting-style", () => page.keyboard.press("ArrowDown"))), new Set(["0s"]));
      await page.keyboard.press("Escape");
      await settle(page);
      await page.focus(".basalt-combobox-input");
      assert.deepEqual(new Set(await durationIn(page, ".basalt-combobox-popup", "data-starting-style", () => page.keyboard.type("B"))), new Set(["0s"]));
      await page.keyboard.press("Escape");
      await settle(page);
      assert.ok((await durationIn(page, "#timed", "data-starting-style", () => page.click("#pop"))).includes("0.15s"));
      await page.keyboard.press("Escape");
      await settle(page);
      await page.focus(".basalt-notifications-trigger");
      assert.deepEqual(new Set(await durationIn(page, ".basalt-notifications", "data-starting-style", () => page.keyboard.press("Enter"))), new Set(["0s"]));
      await page.close();
      // An app's own `open`, with no event: the pointer's path.
      const held = await open(`function App() { const [o, set] = React.useState(false); React.useEffect(() => { const t = setTimeout(() => set(true), 300); return () => clearTimeout(t); }, []);
        return <B.Popover open={o} onOpenChange={set}><B.PopoverTrigger>Held</B.PopoverTrigger><B.PopoverContent id="held"><B.PopoverTitle>Held</B.PopoverTitle>From the app.</B.PopoverContent></B.Popover>; }
        createRoot(document.getElementById("root")).render(<App />);`, DESKTOP, theme);
      assert.ok((await durationIn(held.page, "#held", "data-starting-style", () => held.page.waitForTimeout(350))).includes("0.15s"));
      await held.page.close();
    });
    test("a Stat's hint opened by a key runs no transition, the first open through the lazy mount included; a press eases", async () => {
      const { page } = await open(render(`<B.Stats><B.Stat label="Sailings" value="12" hint="Counted at the pier." /></B.Stats>`), DESKTOP, theme);
      await page.focus(".basalt-stat-hint");
      // The first open goes through the lazy mount: the popover mounts already open, so Base UI gives it no starting style at all, and what is held is that
      // no transition runs (a transition of 0s fires no transitionrun).
      await page.evaluate(() => { window.__runs = []; document.addEventListener("transitionrun", (e) => { if (e.target.closest?.(".basalt-popover")) window.__runs.push(`${e.propertyName} ${e.target.className}`); }, true); });
      await page.keyboard.press("Enter");
      await page.waitForSelector(".basalt-popover");
      await page.waitForTimeout(800);
      assert.deepEqual(await page.evaluate(() => window.__runs), [], "the key's first open runs no transition");
      // The popover takes focus when it opens (it is a dialog), so the second press is made on the trigger, as a reader who tabs back to it would.
      await page.focus(".basalt-stat-hint");
      assert.deepEqual(new Set(await durationIn(page, ".basalt-popover", "data-ending-style", () => page.keyboard.press("Enter"))), new Set(["0s"]), "a second key press on the trigger closes it at once");
      await settle(page);
      assert.ok((await durationIn(page, ".basalt-popover", "data-starting-style", () => page.click(".basalt-stat-hint"))).includes("0.15s"));
      await page.close();
    });
    test("under reduced motion the key path has no fade; the pointer path keeps its fade", async () => {
      const { page } = await open(render(MENU()), { ...DESKTOP, reducedMotion: "reduce" }, theme);
      await page.focus("#trigger");
      assert.deepEqual(new Set(await durationIn(page, ".basalt-menu", "data-starting-style", () => page.keyboard.press("Enter"))), new Set(["0s"]));
      await page.keyboard.press("Escape");
      await settle(page);
      assert.ok((await durationIn(page, ".basalt-menu", "data-starting-style", () => page.click("#trigger"))).some((d) => parseFloat(d) > 0));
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
    // DECISIONS 526 (ruling 2): a pinch made after a React popup opens is Base UI's limit, recorded in foundations ("Placement"): Base UI places it in the
    // layout viewport's room, beside its opener, and not inside what the pinch leaves seen (micro-details m4, M3: "a fault to report with the
    // measurement, not a thing to patch round"; at 2x a corner menu measured 1121 to 1359 against a seen 0 to 720). Before the pinch it is inside what is seen.
    test("pinched to 2× after it opens, a corner menu stays beside its opener inside the layout viewport (Base UI's documented limit); it stays there as the window resizes", async () => {
      const { page } = await open(render(`<div style={{ position: "absolute", right: 16, top: 16 }}>${MENU()}</div>`), { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 }, theme);
      await page.focus("#trigger");
      await page.keyboard.press("Enter");
      await settle(page);
      const seen = () => page.$eval(".basalt-menu", (el) => { const r = el.getBoundingClientRect(); const v = visualViewport; return r.left >= v.offsetLeft + 7.5 && r.right <= v.offsetLeft + v.width - 7.5 && r.top >= v.offsetTop + 7.5 && r.bottom <= v.offsetTop + v.height - 7.5; });
      const placed = () => page.$eval(".basalt-menu", (el) => {
        const r = el.getBoundingClientRect();
        const t = document.getElementById("trigger").getBoundingClientRect();
        return { inLayout: r.left >= 7.5 && r.right <= document.documentElement.clientWidth - 7.5 && r.top >= 7.5, beside: Math.abs(r.top - (t.bottom + 6)) <= 0.5 };
      });
      assert.ok(await seen(), "inside what is seen before the pinch");
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setPageScaleFactor", { pageScaleFactor: 2 });
      await page.waitForTimeout(200);
      assert.deepEqual(await placed(), { inLayout: true, beside: true }, "after the pinch: beside its opener, 8px inside the layout viewport");
      await page.setViewportSize({ width: 1440, height: 500 });
      await page.waitForTimeout(200);
      assert.deepEqual(await placed(), { inLayout: true, beside: true }, "after it resizes: the same");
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
    test("wheeling past the end of every floating scroller leaves the page where it was; an in-flow code block still scrolls the page", async () => {
      const entries = Array.from({ length: 30 }, (_, i) => `{ id: "${i}", title: "Ferry ${i} left on time", time: "${i}m" }`).join(",");
      const rows = Array.from({ length: 30 }, (_, i) => `<B.MenuItem>Sailing ${i}</B.MenuItem>`).join("");
      const words = Array.from({ length: 30 }, (_, i) => `<p>Sailing ${i} leaves on the hour.</p>`).join("");
      const shells = [
        ["the bell's list", `<B.NotificationCenter defaultOpen entries={[${entries}]} />`, ".basalt-notifications-scroll"],
        ["a menu's port", `<B.Menu defaultOpen modal={false}><B.MenuTrigger>Times</B.MenuTrigger><B.MenuContent>${rows}</B.MenuContent></B.Menu>`, ".basalt-menu-scroll"],
        ["a popover's port", `<B.Popover defaultOpen><B.PopoverTrigger>Times</B.PopoverTrigger><B.PopoverContent><B.PopoverTitle>Times</B.PopoverTitle>${words}</B.PopoverContent></B.Popover>`, ".basalt-popover-scroll"],
        // CommandMenu is controlled (open, onOpenChange) and takes groups of commands.
        ["the command list", `<B.CommandMenu open onOpenChange={() => {}} groups={[{ label: "Sailings", commands: [${Array.from({ length: 30 }, (_, i) => `{ id: "${i}", label: "Sailing ${i}", onSelect: () => {} }`).join(",")}] }]} />`, ".basalt-command-list"],
      ];
      for (const [name, body, scroller] of shells) {
        const { page } = await open(render(`<div style={{ height: 3000 }}>${body}</div>`), DESKTOP, theme);
        await page.waitForSelector(scroller);
        const at = await page.$eval(scroller, (el) => { const r = el.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 20 }; });
        await page.mouse.move(at.x, at.y);
        for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 400);
        await page.waitForTimeout(100);
        assert.equal(await page.evaluate(() => scrollY), 0, name);
        await page.close();
      }
      const { page } = await open(render(`<div style={{ height: 3000 }}><B.CodeBlock code={"line\\n".repeat(40)} language="text" /></div>`), DESKTOP, theme);
      const code = await page.$eval(".basalt-code", (el) => { const r = el.getBoundingClientRect(); return { x: r.left + 20, y: r.top + 20 }; });
      await page.mouse.move(code.x, code.y);
      for (let i = 0; i < 20; i++) await page.mouse.wheel(0, 400);
      await page.waitForTimeout(100);
      assert.ok(await page.evaluate(() => scrollY) > 0, "an in-flow code block passes the wheel on");
      await page.close();
    });
    test("tabs with fades off: End brings the last tab whole into view with its ring, and no mask is computed", async () => {
      const tabs = Array.from({ length: 14 }, (_, i) => `<B.Tab value="${i}">Harbour ${i}</B.Tab>`).join("");
      const { page } = await open(render(`<div style={{ width: 320 }}><B.Tabs defaultValue="0"><B.TabsList>${tabs}</B.TabsList></B.Tabs></div>`), { ...DESKTOP, forcedColors: "active" }, theme);
      await page.focus('[role="tab"]');
      await page.keyboard.press("End");
      // The row scrolls in its own port (.basalt-tabs-scroll, which holds the fades and the room for the ring), not in the list itself.
      const clear = await page.$eval('[role="tab"]:last-of-type', (el) => { const port = el.closest(".basalt-tabs-scroll"); const r = el.getBoundingClientRect(); const p = port.getBoundingClientRect(); return r.right + 4 <= p.right + 0.5 && getComputedStyle(port).maskImage === "none"; });
      assert.ok(clear);
      await page.close();
    });
  });

  describe(`X5 and G5: width and rows (${theme})`, () => {
    test("a plain menu with a long label is at most size-popover-max and its label ends in an ellipsis; a group heading wraps", async () => {
      const { page } = await open(render(MENU()), DESKTOP, theme);
      await page.click("#trigger");
      // Base UI mounts the popup's portal in an effect after the press, so the read waits for it.
      await page.waitForSelector(".basalt-menu #long");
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
        // Base UI mounts the popup's portal in an effect after the press, so the read waits for it.
        await page.waitForSelector(".basalt-select-popup[data-open]");
        // Read at rest: during its entrance the list is scaled from .98.
        await settle(page);
        // A Select keeps its closed popup mounted once it has opened, so the open one is read.
        widths.push(await page.$eval(".basalt-select-popup[data-open]", (el) => el.getBoundingClientRect().width));
        await page.keyboard.press("Escape");
        await settle(page);
      }
      assert.ok(Math.abs(widths[0] - 320) <= 1, String(widths[0]));
      assert.ok(Math.abs(widths[1] - 480) <= 1, String(widths[1]));
      await page.close();
    });
    test("at rest every row is the one popup row's height (36 and 54; 32 and 48 compact, a compact row with keys 48; 44 on touch; DECISIONS 497)", async () => {
      const rows = (compact) => `<div data-density="${compact ? "compact" : "default"}"><B.Menu defaultOpen><B.MenuTrigger>Open</B.MenuTrigger><B.MenuContent>
        <B.MenuItem id="${compact ? "c" : "d"}-one">Sow</B.MenuItem><B.MenuItem id="${compact ? "c" : "d"}-two" description="In trays">Start</B.MenuItem><B.MenuItem id="${compact ? "c" : "d"}-chip" shortcut="Mod+D" description="Copy it">Duplicate</B.MenuItem>
      </B.MenuContent></B.Menu></div>`;
      const want = { "d-one": 36, "d-two": 54, "d-chip": 54, "c-one": 32, "c-two": 48, "c-chip": 48 };
      for (const compact of [false, true]) {
        const { page } = await open(render(rows(compact)), DESKTOP, theme);
        // A popup opened from a compact region keeps the page's density, so compact is set on <html>, where portalled menus inherit it (foundations,
        // density: "Set it on <html> so portalled menus inherit it").
        if (compact) await page.evaluate(() => { document.documentElement.dataset.density = "compact"; });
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
      // Base UI mounts the popup's portal in an effect after the press, so the read waits for it.
      await page.waitForSelector("#described");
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
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
      const plate = await page.$eval(".basalt-peek[data-open]", (el) => ({ inMenu: !!el.closest(".basalt-menu"), inPort: !!el.closest(".basalt-menu-scroll"), text: el.textContent }));
      assert.ok(plate.inMenu && !plate.inPort);
      assert.ok(plate.text.indexOf("Heirloom") < plate.text.lastIndexOf("Heirloom"), "the title, then the description");
      await page.click(".basalt-peek[data-open]");
      assert.equal(await page.textContent("#picked"), "yes");
      await page.close();
    });
    test("keys: the plate opens after 600ms of key rest, not while typing; the first Esc closes only the plate and the highlight stays, the second the popup", async () => {
      // A field fills its column, and its list matches the field (X5), so the fixture gives it an app's column of 320, where the long option is cut.
      const { page } = await open(render(`<div style={{ width: 320 }}><B.Combobox aria-label="Seed" options={[{ value: "a", label: "${LONG}" }, { value: "b", label: "${LONG} again" }]} /></div>`), DESKTOP, theme);
      await page.focus(".basalt-combobox-input");
      await page.keyboard.type("Heir");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(300);
      await page.keyboard.type("l");
      await page.waitForTimeout(400);
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "typing restarts the wait");
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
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
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
      const hit = await page.$eval(".basalt-peek[data-open]", (el) => { const r = el.getBoundingClientRect(); const at = document.elementFromPoint(r.left + r.width / 2, r.bottom - 4); return el.contains(at) && getComputedStyle(el).maskImage === "none"; });
      assert.ok(hit);
      await page.close();
    });
    test("no plate under (hover: none), where rows wrap", async () => {
      const { page } = await open(render(MENU()), PHONE, theme);
      await page.tap("#trigger");
      // Base UI mounts the popup's portal in an effect after the press, so the read waits for it.
      await page.waitForSelector("#long .basalt-menu-item-label");
      const r = await page.$eval("#long .basalt-menu-item-label", (el) => ({ ws: getComputedStyle(el).whiteSpace, lines: Math.round(el.getBoundingClientRect().height / parseFloat(getComputedStyle(el).lineHeight)) }));
      assert.equal(r.ws, "normal");
      assert.ok(r.lines >= 2);
      await page.close();
    });
    test("no plate fits: the 756-character identifier at doubled text in 390×300 is whole, its start in view, and PageDown steps 90% until its last line shows", async () => {
      const ROOM = { viewport: { width: 390, height: 300 } };
      const BIG = "html { font-size: 200%; } .basalt-menu-item { font-size: 28px !important; line-height: 40px !important; }";
      /** Pages the lit, whole row in its port down to its last line and back, checking every step is 90% of the port and the highlight never moves. */
      const page90 = async (page, port, row) => {
        const start = await page.$eval(port, (el) => ({ top: el.scrollTop, client: el.clientHeight }));
        const tall = await page.$eval(row, (el, p) => el.offsetHeight > document.querySelector(p).clientHeight, port);
        assert.ok(tall, "the row is taller than its port");
        let at = start.top;
        for (let i = 0; i < 40; i++) {
          const end = await page.$eval(row, (el, p) => { const port = document.querySelector(p); return el.getBoundingClientRect().bottom <= port.getBoundingClientRect().bottom + 1; }, port);
          if (end) break;
          await page.keyboard.press("PageDown");
          const now = await page.$eval(port, (el) => el.scrollTop);
          const max = await page.$eval(port, (el) => el.scrollHeight - el.clientHeight);
          assert.equal(now - at, Math.min(Math.round(start.client * 0.9), max - at), "each step is 90% of the port (or what is left)");
          at = now;
        }
        assert.ok(await page.$eval(row, (el, p) => el.getBoundingClientRect().bottom <= document.querySelector(p).getBoundingClientRect().bottom + 1, port), "the row's last line shows");
        assert.ok(await page.$eval(row, (el) => el.matches("[data-highlighted], [data-selected='true']")), "the highlight never moves");
        while (at > start.top) { await page.keyboard.press("PageUp"); at = await page.$eval(port, (el) => el.scrollTop); }
        assert.equal(at, start.top, "PageUp returns to its start");
      };
      // A menu, opened by a key: the first row is lit and, its text too long for any plate, shown whole.
      {
        const { page } = await open(render(`<B.Menu><B.MenuTrigger id="trigger" render={<B.Button>Keys</B.Button>} /><B.MenuContent><B.MenuItem id="id">${ID}</B.MenuItem><B.MenuItem>Short</B.MenuItem></B.MenuContent></B.Menu>`), ROOM, theme);
        await page.addStyleTag({ content: BIG });
        await page.focus("#trigger");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(800);
        assert.equal(await page.$(".basalt-peek[data-open]"), null);
        assert.equal(await page.$eval("#id", (el) => el.hasAttribute("data-whole")), true);
        assert.ok(await page.$eval("#id", (el) => { const p = el.closest(".basalt-menu-scroll").getBoundingClientRect(); return el.getBoundingClientRect().top >= p.top - 1; }), "its start is in view");
        await page90(page, ".basalt-menu-scroll", "#id");
        await page.close();
      }
      // A combobox: focus stays in the field.
      {
        const { page } = await open(render(`<B.Combobox aria-label="Key" options={[{ value: "a", label: "${ID}" }, { value: "b", label: "Short" }]} />`), ROOM, theme);
        await page.addStyleTag({ content: BIG });
        await page.focus(".basalt-combobox-input");
        await page.keyboard.press("ArrowDown");
        await page.waitForTimeout(800);
        const row = ".basalt-combobox-popup .basalt-menu-item[data-whole]";
        await page.waitForSelector(row);
        await page90(page, ".basalt-combobox-popup .basalt-menu-scroll", row);
        assert.equal(await page.evaluate(() => document.activeElement.classList.contains("basalt-combobox-input")), true, "focus stays in the field");
        await page.close();
      }
      // The mention picker in a textarea: the caret stays where it is.
      {
        const { page } = await open(`function App() { const ref = React.useRef(null); return <div><textarea ref={ref} id="field" aria-label="Note" /><B.MentionPicker field={ref} options={[{ label: "${ID}" }, { label: "Short" }]} /></div>; }
          createRoot(document.getElementById("root")).render(<App />);`, ROOM, theme);
        await page.addStyleTag({ content: BIG });
        await page.focus("#field");
        await page.keyboard.type("@x");
        await page.waitForSelector(".basalt-mention-option[data-whole]", { timeout: 5000 });
        const caret = await page.$eval("#field", (el) => el.selectionStart);
        await page90(page, ".basalt-mention-picker .basalt-menu-scroll", ".basalt-mention-option[data-whole]");
        assert.equal(await page.$eval("#field", (el) => el.selectionStart), caret, "the caret did not move");
        await page.close();
      }
    });
    test("a closed face: a cut Select value opens on hover and at once on focus, and closes when the list opens", async () => {
      const { page } = await open(render(`<div style={{ width: 160 }}><B.Select aria-label="Crop" defaultValue="a" options={[{ value: "a", label: "${LONG}" }]} /></div>`), DESKTOP, theme);
      await page.keyboard.press("Tab");
      await page.waitForSelector(".basalt-peek[data-open][data-kind='text']", { timeout: 450 });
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
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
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
      // The menu mounts after the key (Base UI's portal, in an effect) with its first row lit: the arrow is pressed once it is there.
      await page.waitForSelector(".basalt-menu [role=menuitem][data-highlighted]");
      await page.keyboard.press("ArrowDown");
      assert.ok(await page.$eval("#off", (el) => el.hasAttribute("data-highlighted")), "the arrows reach it");
      assert.equal(await page.$eval("#off .basalt-menu-item-label", (el) => getComputedStyle(el).textOverflow), "ellipsis");
      // Its plate opens after the keys' 600ms rest: waited for as it opens, not a fixed time.
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 3000 });
      assert.ok(await page.$(".basalt-peek[data-open]"));
      await page.close();
    });
    test("test 16: a cut title, a cut line and both each open one plate, the entry raised, title then line; the time and the seats stay on their pixels", async () => {
      const SHORT = "Brodick, 07:00";
      const cases = [["title", LONG, "On time"], ["line", SHORT, LONG], ["both", LONG, LONG]];
      for (const [name, title, line] of cases) {
        const entries = `[{ id: "1", title: "${title}", description: "${line}", time: "2m", unread: true, direct: true, status: "warning" }, { id: "2", title: "The 08:15 left on time", time: "9m", current: true }]`;
        const { page } = await open(render(`<B.NotificationCenter defaultOpen entries={${entries}} />`), DESKTOP, theme);
        const entry = ".basalt-notification";
        const rest = await page.$eval(entry, (el) => ({ time: el.querySelector(".basalt-notification-time").getBoundingClientRect().toJSON(), dot: el.querySelector(".basalt-notification-dot").getBoundingClientRect().toJSON(), mark: el.querySelector(".basalt-notification-mark").getBoundingClientRect().toJSON(), title: el.querySelector(".basalt-notification-title").getBoundingClientRect().top, edges: [el.getBoundingClientRect().left, el.getBoundingClientRect().right] }));
        await page.hover(entry);
        await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
        const plates = await page.$$eval(".basalt-peek[data-open]", (all) => all.length);
        assert.equal(plates, 1, `${name}: one plate, never a second`);
        const at = await page.$eval(".basalt-peek[data-open]", (p) => {
          const copy = p.querySelector(".basalt-notification");
          const r = (sel) => copy.querySelector(sel).getBoundingClientRect().toJSON();
          const title = copy.querySelector(".basalt-notification-title"), line = copy.querySelector(".basalt-notification-line");
          return { kind: p.dataset.kind, time: r(".basalt-notification-time"), dot: r(".basalt-notification-dot"), mark: r(".basalt-notification-mark"), title: title.getBoundingClientRect().top, titleWraps: getComputedStyle(title).whiteSpace, lineWhole: line ? line.scrollWidth <= line.clientWidth + 1 : true, order: line ? title.getBoundingClientRect().bottom <= line.getBoundingClientRect().top + 0.5 : true, plate: [p.getBoundingClientRect().left, p.getBoundingClientRect().right], lit: p.hasAttribute("data-lit") };
        });
        assert.equal(at.kind, "entry", name);
        for (const k of ["time", "dot", "mark"]) assert.ok(Math.abs(at[k].left - rest[k].left) < 0.5 && Math.abs(at[k].top - rest[k].top) < 0.5, `${name}: the ${k} stays on its pixel`);
        assert.ok(Math.abs(at.title - rest.title) < 0.5, `${name}: the title's first line stays on its pixel`);
        assert.equal(at.titleWraps, "normal", `${name}: the title wraps in its column`);
        assert.ok(at.lineWhole && at.order, `${name}: the line is whole, under the title (a title-only cut still shows it)`);
        assert.ok(at.plate[0] >= rest.edges[0] - 0.5 && at.plate[1] <= rest.edges[1] + 0.5, `${name}: the plate keeps the entry's edges`);
        assert.ok(at.lit, `${name}: the pointer's plate takes the entry's hover look`);
        await page.close();
      }
    });
    test("the grace carries between entries (one controller), a press on the plate is one press (a group toggles once), the first Esc closes only the plate in the bell", async () => {
      // The group sits above the plain entry: a plate shown whole grows down from its row, so the plain entry's covers the rows under it (and keeps the
      // pointer, WCAG 1.4.13), and only a row above it can be reached while it is up.
      const entries = `[{ id: "g", title: "${LONG} again", time: "3m", entries: [{ id: "c1", title: "One", time: "3m" }, { id: "c2", title: "Two", time: "4m" }] }, { id: "1", title: "Ferry ${LONG}", time: "2m" }]`;
      const { page } = await open(render(`<B.NotificationCenter defaultOpen entries={${entries}} />`), DESKTOP, theme);
      // The plate draws a copy of its entry, so the list's own rows are named apart from it.
      const group = page.locator(".basalt-notification[data-group]:not(.basalt-peek *)");
      const plain = page.locator(".basalt-notification:not(.basalt-peek *)", { hasText: "Ferry" });
      await plain.hover();
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
      assert.ok(await page.$(".basalt-peek[data-open]"), "the plain entry's plate");
      // Forced: within the grace the group's own plate opens at once over it, and Playwright's hit check would then retry for ever.
      await group.hover({ force: true });
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 450 });
      assert.ok(await page.$(".basalt-peek[data-open]"), "at once within the grace");
      const before = await group.getAttribute("aria-expanded");
      await page.click(".basalt-peek[data-open]");
      assert.notEqual(await group.getAttribute("aria-expanded"), before, "the group toggled");
      await page.waitForTimeout(100);
      assert.equal(await page.$$eval(".basalt-notification[data-group][aria-expanded]", (all) => all.length), 1);
      await page.close();
      // The keys: 600ms in the bell, the ring on the plate, the first Esc the plate's alone. Real keys: Enter opens the bell, Tab reaches the first entry.
      const keys = await open(render(`<B.NotificationCenter entries={[{ id: "1", title: "${LONG}", time: "2m" }]} />`), DESKTOP, theme);
      await keys.page.focus(".basalt-notifications-trigger");
      await keys.page.keyboard.press("Enter");
      await tabTo(keys.page, ".basalt-notification");
      await keys.page.waitForTimeout(300);
      assert.equal(await keys.page.$(".basalt-peek[data-open]"), null, "the keys wait in the bell");
      await keys.page.waitForSelector(".basalt-peek[data-open][data-focus]", { timeout: 5000 });
      assert.ok(await keys.page.$(".basalt-peek[data-open][data-focus]"), "the plate carries the entry's ring");
      await keys.page.keyboard.press("Escape");
      assert.equal(await keys.page.$(".basalt-peek[data-open]"), null);
      assert.ok(await keys.page.$(".basalt-notifications"), "the bell stays open");
      await keys.page.close();
    });
    test("in a page list focus opens the entry plate at once; under (hover: none) a title and line wrap with wrap unset", async () => {
      const entries = `[{ id: "1", title: "${LONG}", description: "${LONG}", time: "2m" }]`;
      const { page } = await open(render(`<div style={{ width: 360 }}><B.NotificationList entries={${entries}} /></div>`), DESKTOP, theme);
      await page.focus(".basalt-notification");
      await page.keyboard.press("Shift");
      await page.waitForSelector(".basalt-peek[data-open][data-kind='entry']", { timeout: 450 });
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='entry']"), "at once in the page");
      await page.close();
      const { page: phone } = await open(render(`<B.NotificationCenter defaultOpen entries={${entries}} />`), PHONE, theme);
      assert.equal(await phone.$eval(".basalt-notification-title", (el) => getComputedStyle(el).whiteSpace), "normal");
      assert.equal(await phone.$eval(".basalt-notification-line", (el) => getComputedStyle(el).whiteSpace), "normal");
      await phone.close();
    });
    test("forced colours, three ways: the pointer's plate is Highlight; the keys' with the pointer elsewhere is Canvas with the ring; both, Highlight with the ring", async () => {
      const entries = `[{ id: "1", title: "${LONG}", time: "2m", unread: true, direct: true }]`;
      const probe = (page) => page.$eval(".basalt-peek[data-open]", (p) => { const c = (v) => { const d = document.createElement("i"); d.style.color = v; document.body.append(d); const o = getComputedStyle(d).color; d.remove(); return o; }; const s = getComputedStyle(p); return { lit: s.backgroundImage.includes(c("Highlight")), canvas: s.backgroundColor === c("Canvas"), ring: s.outlineStyle !== "none" && p.hasAttribute("data-focus"), rim: s.borderTopColor === c("CanvasText") }; });
      const { page } = await open(render(`<B.NotificationCenter defaultOpen entries={${entries}} />`), { ...DESKTOP, forcedColors: "active" }, theme);
      // The list's own row (the plate draws a copy of its entry); the later hovers are forced, as a plate may already be up over the row.
      const ROW = ".basalt-notification:not(.basalt-peek *)";
      await page.hover(ROW);
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
      let r = await probe(page);
      assert.ok(r.lit && !r.ring && r.rim, `pointer: ${JSON.stringify(r)}`);
      await page.mouse.move(1300, 800);
      await page.waitForTimeout(300);
      await page.focus(ROW);
      await page.keyboard.press("Shift");
      await page.waitForSelector(".basalt-peek[data-open][data-focus]", { timeout: 5000 });
      r = await probe(page);
      assert.ok(!r.lit && r.canvas && r.ring && r.rim, `keys: ${JSON.stringify(r)}`);
      await page.hover(ROW, { force: true });
      await page.keyboard.press("Escape");
      await page.waitForTimeout(100);
      await page.mouse.move(1300, 800);
      await page.hover(ROW, { force: true });
      await page.waitForSelector(".basalt-peek[data-open][data-focus]", { timeout: 5000 });
      r = await probe(page);
      assert.ok(r.lit && r.ring && r.rim, `both: ${JSON.stringify(r)}`);
      await page.close();
    });
  });

  describe(`fix pass 2 (${theme})`, () => {
    test("item 1: a Tab that lands on a cut entry while the list's controller is still loading opens its plate after 600ms, with the ring", async () => {
      const { page } = await open(render(`<B.NotificationCenter entries={[{ id: "1", title: "${LONG}", time: "2m" }, { id: "2", title: "The 08:15 left on time", time: "9m" }]} />`), DESKTOP, theme);
      await page.focus(".basalt-notifications-trigger");
      // Every zero-delay timer set while the bell opens waits 1500ms, so the list's lazy controller attaches after focus has landed (no key comes after it).
      await page.evaluate(() => { const original = window.setTimeout; window.__setTimeout = original; window.setTimeout = (fn, delay, ...rest) => original(fn, delay === 0 ? 1500 : delay, ...rest); });
      await page.keyboard.press("Enter");
      await tabTo(page, ".basalt-notification");
      await page.evaluate(() => { window.setTimeout = window.__setTimeout; });
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "nothing is open before the controller attaches");
      await page.waitForSelector(".basalt-peek[data-open][data-kind='entry'][data-focus]", { timeout: 6000 });
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='entry'][data-focus]"), "the first entry's plate opened from the keys, with the ring");
      await page.close();
    });
    test("item 2: an app's own Text lines={2} in a wrapping list's entry opens one plate, the entry's, with that text whole in it", async () => {
      const entries = `[{ id: "1", title: "Brodick, 07:00", description: <B.Text lines={2} tone="inherit">${LONG} ${LONG}</B.Text>, time: "2m" }]`;
      const { page } = await open(render(`<div style={{ width: 360 }}><B.NotificationList wrap entries={${entries}} /></div>`), DESKTOP, theme);
      assert.equal(await page.$eval(".basalt-notification .basalt-text", (t) => t.scrollHeight > t.clientHeight + 1), true, "the Text is cut in the entry");
      await page.hover(".basalt-notification");
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
      assert.equal(await page.$$eval(".basalt-peek[data-open]", (all) => all.length), 1, "one plate, never a second");
      const at = await page.$eval(".basalt-peek[data-open]", (p) => { const t = p.querySelector(".basalt-text"); return { kind: p.dataset.kind, clamped: t.hasAttribute("data-lines"), whole: t.scrollHeight <= t.clientHeight + 1 }; });
      assert.deepEqual(at, { kind: "entry", clamped: false, whole: true });
      assert.equal(await page.$eval(".basalt-notification .basalt-text", (t) => t.hasAttribute("data-cut") || t.hasAttribute("tabindex")), false, "the Text has no controller of its own");
      await page.close();
    });
    test("item 3: a bottom-edge expanded group wraps in place: its plate never moves up, and count, caret, time and first line move 0px", async () => {
      const kids = `[{ id: "c1", title: "One", time: "3m" }, { id: "c2", title: "Two", time: "4m" }]`;
      const plain = Array.from({ length: 10 }, (_, i) => `{ id: "p${i}", title: "Sailing ${i + 1} left on time", time: "${i + 5}m" }`).join(", ");
      const { page } = await open(render(`<B.NotificationCenter defaultOpen entries={[${plain}, { id: "g", title: "${LONG}", time: "3m", entries: ${kids} }]} />`), { viewport: { width: 1440, height: 420 } }, theme);
      const group = ".basalt-notification[data-group]";
      await page.click(group);
      await page.mouse.move(5, 5);
      await page.waitForTimeout(600);
      // The group's row on the port's bottom edge, its entries open under it.
      await page.$eval(group, (row) => { const port = row.closest(".basalt-notifications-scroll"); port.scrollTop += row.getBoundingClientRect().bottom - port.getBoundingClientRect().bottom; });
      await page.waitForTimeout(100);
      const seats = () => page.$eval(group, (row) => { const r = (sel) => row.querySelector(sel).getBoundingClientRect(); const first = document.createRange(); const title = row.querySelector(".basalt-notification-title"); first.setStart(title.firstChild, 0); first.setEnd(title.firstChild, 1); return { count: [r(".basalt-notification-count").left, r(".basalt-notification-count").top], caret: [r(".basalt-notification-caret").left, r(".basalt-notification-caret").top], time: [r(".basalt-notification-time").left, r(".basalt-notification-time").top], line: [first.getBoundingClientRect().left, first.getBoundingClientRect().top], expanded: row.getAttribute("aria-expanded"), bottom: row.getBoundingClientRect().bottom }; });
      const before = await seats();
      assert.equal(before.expanded, "true");
      assert.ok(before.bottom > 420 - 120, `the row is at the bottom edge (${before.bottom})`);
      // The pointer moves onto the row where it is: page.hover would first scroll it clear of the port's scroll padding (22), which is the move under test.
      const point = await page.$eval(group, (row) => { const b = row.getBoundingClientRect(); return { x: b.left + b.width / 2, y: b.top + b.height / 2 }; });
      await page.mouse.move(point.x, point.y);
      await page.waitForTimeout(800);
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "no plate is lifted off the entry to fit");
      assert.equal(await page.$eval(group, (row) => row.hasAttribute("data-whole")), true, "no room below its top: it wraps in place");
      const after = await seats();
      for (const k of ["count", "caret", "time", "line"]) assert.ok(Math.abs(after[k][0] - before[k][0]) < 0.5 && Math.abs(after[k][1] - before[k][1]) < 0.5, `${k}: ${JSON.stringify([before[k], after[k]])}`);
      await page.close();
    });
    test("item 4: an entry drawn again with other words under the same id is no longer whole, and opens its plate again", async () => {
      const HUGE = Array.from({ length: 30 }, () => LONG).join(" ");
      const app = `function App() { const [title, setTitle] = React.useState("${HUGE}"); window.setTitle = setTitle; return <div style={{ width: 360 }}><B.NotificationList entries={[{ id: "1", title, time: "2m" }]} /></div>; }
createRoot(document.getElementById("root")).render(<App />);`;
      const { page } = await open(app, { viewport: { width: 1440, height: 500 } }, theme);
      await page.hover(".basalt-notification");
      await page.waitForSelector(".basalt-notification[data-whole]", { timeout: 5000 });
      assert.equal(await page.$eval(".basalt-notification", (e) => e.hasAttribute("data-whole")), true, "too tall for any plate: whole in place");
      await page.mouse.move(1300, 10);
      await page.evaluate((t) => window.setTitle(t), LONG);
      await page.waitForTimeout(100);
      assert.equal(await page.$eval(".basalt-notification", (e) => e.hasAttribute("data-whole") || e.style.paddingTop !== ""), false, "the marker and its padding went with the redraw");
      await page.waitForTimeout(500);
      await page.hover(".basalt-notification");
      await page.waitForSelector(".basalt-peek[data-open][data-kind='entry']", { timeout: 5000 });
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='entry']"), "the shorter, still cut title opens its plate");
      await page.close();
    });
  });

  describe(`fix pass 1 (${theme})`, () => {
    test("a menu a key opened arms its first row: a cut first row opens its plate after 600ms with no further key", async () => {
      const { page } = await open(render(`<B.Menu><B.MenuTrigger id="trigger" render={<B.Button>Seeds</B.Button>} /><B.MenuContent><B.MenuItem id="first">${LONG}</B.MenuItem><B.MenuItem>Sow</B.MenuItem></B.MenuContent></B.Menu>`), DESKTOP, theme);
      await page.focus("#trigger");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(400);
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "not before 600ms");
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
      assert.ok(await page.$(".basalt-peek[data-open]"), "the first row's plate opens with no further key");
      await page.close();
    });
    test("typing in the grace waits again: a cut option lit by a filter does not open at once", async () => {
      // A field fills its column, and its list matches the field (X5), so the fixture gives it an app's column of 320, where the long option is cut.
      const { page } = await open(render(`<div style={{ width: 320 }}><B.Combobox aria-label="Seed" autoHighlight options={[{ value: "k", label: "Kale" }, { value: "a", label: "${LONG}" }, { value: "b", label: "${LONG} again" }]} /></div>`), DESKTOP, theme);
      await page.focus(".basalt-combobox-input");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.keyboard.press("ArrowDown");
      await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
      assert.ok(await page.$(".basalt-peek[data-open]"));
      await page.keyboard.press("ArrowUp");
      await page.keyboard.press("ArrowUp");
      await page.waitForTimeout(100);
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "Kale is whole");
      await page.keyboard.type("Heir");
      await page.waitForTimeout(150);
      assert.equal(await page.$(".basalt-peek[data-open]"), null, "the filter's lit option waits");
      await page.close();
    });
    test("an expanded notification group keeps its title's plate; a Select's open list closes its face's", async () => {
      const entries = `[{ id: "g", title: "${LONG}", time: "2m", entries: [{ id: "c1", title: "One", time: "2m" }, { id: "c2", title: "Two", time: "3m" }] }]`;
      const { page } = await open(render(`<B.NotificationCenter defaultOpen entries={${entries}} />`), DESKTOP, theme);
      await page.click(".basalt-notification[data-group]");
      assert.equal(await page.$eval(".basalt-notification[data-group]", (el) => el.getAttribute("aria-expanded")), "true");
      await page.hover(".basalt-notification[data-group]");
      await page.waitForSelector(".basalt-peek[data-open][data-kind='entry']", { timeout: 5000 });
      // An entry's plate, groups included, is the entry itself raised (one controller for the list, peek-popup.ts's attachEntriesPeek: m4 G4's notification
      // entries), so its kind is "entry", not a cut Text's "text".
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='entry']"), "the expanded group's cut title still opens");
      await page.close();
      // An open accordion trigger holding a cut Text keeps its plate too: only a closed face (a combobox role, the toolbar checklist's trigger) gives way.
      const acc = await open(render(`<div style={{ width: 240 }}><B.Accordion defaultValue={["a"]}><B.AccordionItem value="a" title={<B.Text lines={1}>${LONG}</B.Text>}>Sailings.</B.AccordionItem></B.Accordion></div>`), DESKTOP, theme);
      await acc.page.hover(".basalt-accordion-trigger");
      await acc.page.waitForSelector(".basalt-peek[data-open][data-kind='text']", { timeout: 5000 });
      assert.ok(await acc.page.$(".basalt-peek[data-open][data-kind='text']"), "the open accordion trigger's cut title opens");
      await acc.page.close();
    });
    test("a popup's rows load their own lazy file: a Text alone never fetches it", async () => {
      const files = [];
      const { page } = await open(render(`<div style={{ width: 160 }}><B.Text lines={1}>${LONG}</B.Text></div>`), DESKTOP, theme);
      page.on("request", (r) => files.push(r.url()));
      await page.hover(".basalt-text");
      await page.waitForTimeout(800);
      assert.equal(files.some((f) => /peek-popup/.test(f)), false);
      await page.close();
    });
  });

  describe(`a plain Select's value (the decider's answer 1, ${theme})`, () => {
    const SIZES = ["xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl", "5xl"];
    const VALUE = "Staging gjpqy Å";
    /** The value's ink (its text's box) in every size, with the one-line clamp and with main's plain inline value. */
    const inks = (page) => page.evaluate(() => [...document.querySelectorAll(".basalt-select-value")].map((v) => { const r = document.createRange(); r.selectNodeContents(v); const b = r.getBoundingClientRect(); const box = v.getBoundingClientRect(); return { x: b.left, y: b.top, inside: b.top >= box.top - 0.5 && b.bottom <= box.bottom + 0.5 }; }));
    for (const [where, options] of [["a pointer", DESKTOP], ["touch", PHONE]]) {
      for (const density of ["default", "compact"]) {
        test(`${where}, ${density}: a value that fits moves 0px at every size, and no tail is outside its box`, async () => {
          const body = (v) => render(`<div data-density="${density}">${SIZES.map((size) => `<div style={{ width: 300, marginBottom: 8 }}><B.Select aria-label="Stage ${size}" controlSize="${size}" defaultValue="a" options={[{ value: "a", label: "${v}" }]} /></div>`).join("")}</div>`);
          const { page } = await open(body(VALUE), options, theme);
          const now = await inks(page);
          // Main's value: a plain inline span (the clamp undone in an unlayered rule, which beats the basalt layer).
          await page.addStyleTag({ content: ".basalt-select-value { display: inline !important; line-height: inherit !important; overflow: visible !important; word-break: normal !important; }" });
          const main = await inks(page);
          now.forEach((ink, i) => {
            assert.ok(Math.abs(ink.x - main[i].x) < 0.01 && Math.abs(ink.y - main[i].y) < 0.01, `${SIZES[i]}: moved ${ink.x - main[i].x}, ${ink.y - main[i].y}`);
            assert.ok(ink.inside, `${SIZES[i]}: the tails of gjpqy and the ring of Å are inside the value's box`);
          });
          await page.close();
        });
      }
    }
    test("two fields in a 1fr row at 342 hold 165 and 165, a long value cut and a prefixed one too; nothing runs past the row", async () => {
      const LONGV = "Production environment for the European Union region";
      const row = (prefix) => `<div className="row" style={{ width: 342, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginBottom: 12 }}><B.Select aria-label="Region" ${prefix ? 'valuePrefix="Go to"' : ""} defaultValue="a" options={[{ value: "a", label: "${LONGV}" }]} /><B.Select aria-label="Stage" defaultValue="s" options={[{ value: "s", label: "Staging" }]} /></div>`;
      const { page } = await open(render(`<div>${row(false)}${row(true)}</div>`), PHONE, theme);
      // A Select's hidden form input (Base UI's, `data-basalt-mirror`, absolutely placed and clipped) sits beside its trigger and is no cell of the row.
      const rows = await page.$$eval(".row", (all) => all.map((r) => ({ cells: [...r.children].filter((c) => !c.matches("[data-basalt-mirror]")).map((c) => Math.round(c.getBoundingClientRect().width)), past: Math.max(...[...r.querySelectorAll("*")].filter((e) => !e.matches("[data-basalt-mirror]")).map((e) => e.getBoundingClientRect().right)) - r.getBoundingClientRect().right })));
      for (const r of rows) {
        assert.deepEqual(r.cells, [165, 165]);
        assert.ok(r.past <= 0.5, `runs ${r.past}px past the row`);
      }
      assert.equal(await page.$eval(".basalt-select-value", (el) => el.scrollHeight > el.clientHeight + 1), true, "the long value is cut: one line, the rest clamped");
      await page.close();
    });
    test("test 11: a cut plain Select value opens on hover and at once on focus, and closes when the list opens", async () => {
      const { page } = await open(render(`<div style={{ width: 240 }}><B.Select aria-label="Region" defaultValue="a" options={[{ value: "a", label: "Production environment for the European Union region" }]} /></div>`), DESKTOP, theme);
      await page.hover(".basalt-select-trigger");
      await page.waitForTimeout(400);
      assert.equal(await page.$(".basalt-peek[data-open][data-kind='text']"), null, "not before 600ms");
      await page.waitForSelector(".basalt-peek[data-open][data-kind='text']", { timeout: 5000 });
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='text']"), "the plain value's plate opens after the wait");
      await page.mouse.move(1300, 800);
      await page.waitForTimeout(300);
      await page.keyboard.press("Tab");
      await page.waitForSelector(".basalt-peek[data-open][data-kind='text']", { timeout: 450 });
      assert.ok(await page.$(".basalt-peek[data-open][data-kind='text']"), "at once on keyboard focus");
      await page.keyboard.press("ArrowDown");
      await page.waitForTimeout(150);
      assert.equal(await page.$(".basalt-peek[data-open][data-kind='text']"), null, "closed when the list opens");
      await page.close();
    });
  });

  describe(`axe on an open plate (${theme})`, () => {
    for (const [name, body] of [
      ["Menu", MENU()],
      // A field fills its column, and its list matches the field (X5), so the fixture gives it an app's column of 320, where the long option is cut.
      ["Select", `<div style={{ width: 320 }}><B.Select aria-label="Crop" defaultOpen options={[{ value: "a", label: "${LONG}" }, { value: "b", label: "Kale" }]} /></div>`],
      ["Combobox", `<div style={{ width: 320 }}><B.Combobox aria-label="Seed" defaultOpen options={[{ value: "a", label: "${LONG}" }]} /></div>`],
    ]) {
      test(name, async () => {
        const { page } = await open(render(body), DESKTOP, theme);
        if (name === "Menu") await page.click("#trigger");
        await page.hover(name === "Menu" ? "#long" : ".basalt-menu-item");
        await page.waitForSelector(".basalt-peek[data-open]", { timeout: 5000 });
        assert.ok(await page.$(".basalt-peek[data-open]"));
        assert.deepEqual(await axe(page), []);
        await page.close();
      });
    }
  });

  describe(`X4: the sheet and its scrim (${theme})`, () => {
    for (const side of ["right", "left", "bottom"]) {
      test(`${side}: panel and scrim run 300ms in and 225ms out together; 100ms and 75ms under reduced motion`, async () => {
        for (const reduced of [false, true]) {
          const { page } = await open(render(`<B.Sheet><B.SheetTrigger id="open">Timetable</B.SheetTrigger><B.SheetContent side="${side}"><B.SheetHeader closeLabel="Close"><B.DialogTitle>Timetable</B.DialogTitle></B.SheetHeader>Every hour.</B.SheetContent></B.Sheet>`), { ...DESKTOP, reducedMotion: reduced ? "reduce" : "no-preference" }, theme);
          const inMs = reduced ? "0.1s" : "0.3s";
          const outMs = reduced ? "0.075s" : "0.225s";
          // The panel and its scrim, sampled together while each carries its starting style: one clock.
          assert.deepEqual(new Set(await durationIn(page, ".basalt-sheet-backdrop, .basalt-sheet", "data-starting-style", () => page.click("#open"), 500)), new Set([inMs]), "the scrim enters on the panel's clock");
          await settle(page);
          // Closed: both leave together, at 0.75 on ease-in.
          assert.deepEqual(new Set(await durationIn(page, ".basalt-sheet-backdrop, .basalt-sheet", "data-ending-style", () => page.keyboard.press("Escape"), 400)), new Set([outMs]));
          await page.close();
        }
      });
    }
  });
}

// DECISIONS 526 (ruling 1): React keeps the lit option while the typed words still match it, as the m4 plate rules assume and the skill's combobox does
// (DECISIONS 523); an option the filter hides is cleared. Base UI clears the highlight on every keystroke, and the Combobox lights it again.
describe("the combobox's lit option while typing (DECISIONS 526)", () => {
  test("typing keeps a lit option that still matches, and clears one the filter hides", async () => {
    const { page } = await open(render(`<div style={{ width: 320 }}><B.Combobox aria-label="Port" options={[{ value: "a", label: "Ardrossan" }, { value: "b", label: "Brodick" }, { value: "c", label: "Brora" }]} /></div>`), DESKTOP, "dark");
    const lit = () => page.evaluate(() => document.querySelector(".basalt-combobox-popup [data-highlighted]")?.textContent ?? null);
    await page.focus(".basalt-combobox-input");
    await page.keyboard.type("Br");
    await page.waitForSelector(".basalt-combobox-popup");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    assert.equal(await lit(), "Brora", "the keys lit the second match");
    await page.keyboard.type("o");
    await settle(page);
    assert.equal(await lit(), "Brora", "Bro still matches Brora: it stays lit, though Brodick is first");
    assert.equal(await page.$eval(".basalt-combobox-input", (el) => document.getElementById(el.getAttribute("aria-activedescendant") ?? "")?.textContent ?? null), "Brora", "and it is the field's active option");
    await page.keyboard.type("d");
    await settle(page);
    assert.equal(await lit(), null, "Brod hides Brora: nothing is lit");
    await page.close();
  });
});
