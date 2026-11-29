// The dropdowns' press (DECISIONS 476, from the owner's B in 472 and no press colour on touch in 474; dropdown-press/decision.md): a dropdown's opener
// takes no press step. Held, a Select, the Combobox caret, a Menu's trigger in any render, the filter trigger, the search trigger and a stream's or a
// message's More show exactly what they show unheld in the same hover state: their hover under a hovering pointer, else their rest, on touch too. The
// rows inside keep their press, and so does every control that is not a dropdown's opener. Node checks the stylesheet first (the guard, with a
// counterexample that must trip it), then Chromium against the built package: a closed opener is held with CDP's forcePseudoState, so an opener that
// opens on pointer-down cannot race the read, and a real mouse.down holds the openers that open on release. Synthetic data (a ferry timetable and a seed
// library).
// Tests are paused (DECISIONS 359): written with the batch, not run.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

// ---- Node: the stylesheet guard

const EXCLUSION = ":not(:where(.basalt-menu-trigger, .basalt-filter-trigger, .basalt-combobox-trigger))";

/** Splits a list at its top-level commas (a comma inside :is(), :where() or :not() stays). */
const splitList = (text) => {
  const out = []; let depth = 0; let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (text[i] === "," && depth === 0) { out.push(text.slice(start, i).trim()); start = i + 1; }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
};
/** Every style rule in a sheet's text, as `{ selectors, at }`, where `at` is the list of at-rule preludes around it. No dependency: braces, strings and comments. */
function styleRules(cssText) {
  const text = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = []; const stack = []; let from = 0; let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === "\\") i++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === ";") { from = i + 1; continue; }
    if (c === "{") {
      const prelude = text.slice(from, i).trim();
      const at = prelude.startsWith("@");
      if (!at) rules.push({ selectors: splitList(prelude), at: stack.filter((p) => p.startsWith("@")) });
      stack.push(prelude); from = i + 1;
    } else if (c === "}") { stack.pop(); from = i + 1; }
  }
  return rules;
}

/** What breaks the rule in a stylesheet's text, as a list of `[fault, selector]`. */
function faults(cssText) {
  const found = [];
  for (const rule of styleRules(cssText)) {
    const forced = rule.at.some((p) => /forced-colors:\s*active/.test(p));
    for (const selector of rule.selectors) {
      const pressing = /:active|\[data-pressing\]/.test(selector);
      if (pressing && /\.basalt-(select|search)-trigger\b/.test(selector)) found.push(["a press on the select or search trigger", selector]);
      if (/\.basalt-stream-more\b[^\s,]*:active/.test(selector)) found.push(["a press on More", selector]);
      // A variant's or TextButton's press, outside forced colours and the latched, current and Back to top paints: it must carry the exclusion, in :where().
      const compound = selector.split(/\s+(?![^(]*\))|>|\+|~/).find((part) => /:active/.test(part)) ?? "";
      const buttonPress = /^\.basalt-button\[data-variant=/.test(compound) || /^\.basalt-text-button\b/.test(compound);
      if (buttonPress && !forced && !/aria-current|aria-pressed|back-to-top/.test(selector)) {
        if (!selector.includes(EXCLUSION)) found.push(["a button's press without the opener exclusion", selector]);
        if (/:not\(\.basalt-(menu|filter|combobox)-trigger/.test(selector)) found.push(["an exclusion outside :where(), which makes the rule heavier", selector]);
      }
    }
  }
  return found;
}

describe("the stylesheet guard (DECISIONS 476)", () => {
  const css = fs.readFileSync(path.join(pkg, "src", "styles", "components.css"), "utf8");
  test("no :active or [data-pressing] rule matches the select or the search trigger, More has no :active rule, and every Button and TextButton press carries the exclusion inside :where()", () => {
    assert.deepEqual(faults(css), []);
  });
  test("the exclusion adds no weight: inside :where() it is (0,0,0), so each press rule's specificity equals main's", () => {
    assert.ok(css.includes(EXCLUSION));
    assert.doesNotMatch(css, /:not\(\.basalt-(menu|filter|combobox)-trigger/);
  });
  test("an injected counterexample trips it", () => {
    const bad = `${css}
      .basalt-select-trigger:active:not([data-disabled]) { background: var(--basalt-state-selected); }
      .basalt-search-trigger:active { background: var(--basalt-state-selected); }
      .basalt-stream-more:active { color: var(--basalt-text-primary); }
      .basalt-button[data-variant="ghost"]:active:not([data-disabled]) { background: var(--basalt-state-selected); }
      .basalt-button[data-variant="secondary"]:active:not(.basalt-menu-trigger) { background: var(--basalt-state-selected); }`;
    const kinds = faults(bad).map(([kind]) => kind);
    assert.equal(kinds.filter((k) => k === "a press on the select or search trigger").length, 2);
    assert.ok(kinds.includes("a press on More"));
    assert.equal(kinds.filter((k) => k === "a button's press without the opener exclusion").length, 2);
    assert.ok(kinds.includes("an exclusion outside :where(), which makes the rule heavier"));
  });
});

// ---- Chromium

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const CONTRASTS = ["no-preference", "more"];
const FINE = { viewport: { width: 1440, height: 900 } };
const NARROW = { viewport: { width: 390, height: 844 } };
// The device-width viewport tag, so the phone lays out at 390 and not at Chromium's 980 default (the < 720 forms are the ones under test).
const COARSE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
const PROPS = ["background-color", "color", "box-shadow"];

const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options, theme, contrast = "no-preference") => {
  const { page } = await fixturePage(browser, render(body), { theme, standards: true, ...options });
  await page.emulateMedia({ contrast });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; }" });
  await settle(page);
  return page;
};
const frames = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
/** The paint that matters: the box's fill, ink and edge, and a count pill's edge when there is one. */
const paint = (page, selector) => page.evaluate(([s, props]) => {
  const el = document.querySelector(s);
  const cs = getComputedStyle(el);
  const out = Object.fromEntries(props.map((p) => [p, cs.getPropertyValue(p)]));
  const pill = el.querySelector(".basalt-button-count > span");
  if (pill) out.count = getComputedStyle(pill).boxShadow;
  return out;
}, [selector, PROPS]);
/** Forces pseudo-classes on an element through CDP; returns the clear. */
async function force(page, selector, classes) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: classes });
  // Every transition lands before a read: a colour step is 100ms, and a read mid-way compares two moving values.
  await settle(page);
  return async () => { await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] }); await cdp.detach(); await settle(page); };
}
/** Unheld and held, in the same hover state. */
async function heldAndUnheld(page, selector, hovered) {
  let clear = hovered ? await force(page, selector, ["hover"]) : async () => {};
  const unheld = await paint(page, selector);
  await clear();
  clear = await force(page, selector, hovered ? ["hover", "active"] : ["active"]);
  const held = await paint(page, selector);
  await clear();
  return { unheld, held };
}
/** A real mouse press, read before release: for an opener that opens on release. */
async function mouseHeld(page, selector) {
  const el = page.locator(selector).first();
  // In view first: a pointer moved outside the viewport hovers and presses nothing, and the comparison would pass with nothing held.
  await el.scrollIntoViewIfNeeded();
  const box = await el.boundingBox();
  // Near the start edge, on the label: a pointer over a filter trigger's value raises its peek plate, which takes the hover off the trigger.
  await page.mouse.move(box.x + Math.min(14, box.width / 2), box.y + box.height / 2);
  await settle(page);
  const hover = await paint(page, selector);
  await page.mouse.down();
  await settle(page);
  const held = await paint(page, selector);
  const active = await el.evaluate((n) => n.matches(":active"));
  await page.mouse.up();
  assert.equal(active, true, `${selector} is held (:active) while the mouse is down`);
  await page.keyboard.press("Escape");
  await page.mouse.move(0, 0);
  await settle(page);
  return { hover, held };
}

const ITEMS = `<B.MenuContent><B.MenuItem>Duplicate</B.MenuItem></B.MenuContent>`;
const trigger = (name, element) => `<B.Menu><B.MenuTrigger render={${element}} data-name="${name}">Sailings</B.MenuTrigger>${ITEMS}</B.Menu>`;
const SAILINGS = `[{ value: "a", label: "07:40" }, { value: "b", label: "09:10" }, { value: "c", label: "11:30" }]`;
const OPENERS_BODY = `<div style={{ display: "grid", gap: 16, width: "min(640px, 100%)" }}>
  <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
    ${["primary", "secondary", "ghost", "danger", "outline"].map((v) => trigger(`menu-${v}`, `<B.Button variant="${v}" />`)).join("\n    ")}
    ${trigger("menu-icon", `<B.IconButton icon={B.PauseGlyph} label="More sailings" />`)}
    ${trigger("menu-text", `<B.TextButton quiet />`)}
    <B.Menu><B.MenuTrigger render={<B.Button count={3} />} data-name="menu-count">Replies</B.MenuTrigger>${ITEMS}</B.Menu>
    <B.ThemeMenu />
  </div>
  <B.Toolbar aria-label="Timetable"><B.Menu><B.MenuTrigger render={<B.ToolbarButton />} data-name="menu-toolbar">View</B.MenuTrigger>${ITEMS}</B.Menu></B.Toolbar>
  <div id="empty"><B.MultiSelect toolbar label="Pier" options={${SAILINGS}} /></div>
  <div id="chosen"><B.MultiSelect toolbar label="Sailing" options={${SAILINGS}} defaultValue={["a"]} /></div>
  <B.Combobox aria-label="Zone" options={[{ value: "x", label: "Harbour" }]} />
  <B.Select aria-label="Pier" placeholder="Choose a pier" options={[{ value: "n", label: "North pier" }]} />
  <B.SearchTrigger />
  <B.Stream label="Crossing 4821"><B.StreamMessage id="sm" author="Jules Ferreira" time="4:12 PM" quietActions={<B.Button variant="ghost">Reply</B.Button>}>The 07:40 is late.</B.StreamMessage></B.Stream>
  <B.Messenger label="Crew"><B.Message id="mm" author="Maren Solberg" time="8:14 AM" actions={<B.Button variant="ghost">Copy</B.Button>}>Hoist three is clear.</B.Message></B.Messenger>
</div>`;
const OPENERS = [
  ...["primary", "secondary", "ghost", "danger", "outline", "icon", "text", "count", "toolbar"].map((n) => `[data-name="menu-${n}"]`),
  ".basalt-theme-menu .basalt-menu-trigger, .basalt-menu-trigger[aria-label^=\"Theme\"]",
  "#empty .basalt-filter-trigger", "#chosen .basalt-filter-trigger", ".basalt-combobox-trigger", ".basalt-select-trigger", ".basalt-search-trigger",
  "#sm .basalt-stream-more", "#mm .basalt-stream-more",
];

for (const theme of THEMES) {
  for (const contrast of CONTRASTS) {
    describe(`the dropdowns' openers (${theme}, contrast ${contrast})`, () => {
      test("held, each opener's fill, ink, edge and count edge equal it unheld, hovered (a fine pointer) and not (hover: none), at 1440 and 390", async () => {
        for (const [options, hovers] of [[FINE, true], [NARROW, true], [COARSE, false]]) {
          const page = await open(OPENERS_BODY, options, theme, contrast);
          if (!hovers) assert.equal(await page.evaluate(() => matchMedia("(hover: none)").matches), true);
          assert.equal(await page.evaluate(() => matchMedia("(width < 720px)").matches), options.viewport.width < 720, "the layout viewport is the one asked for");
          for (const sel of OPENERS) {
            const el = page.locator(sel).first();
            if (!(await el.count()) || !(await el.isVisible())) continue;
            const one = await el.evaluate((n) => { n.setAttribute("data-probe", ""); return true; });
            assert.ok(one);
            for (const hovered of hovers ? [false, true] : [false]) {
              const { unheld, held } = await heldAndUnheld(page, "[data-probe]", hovered);
              assert.deepEqual(held, unheld, `${sel} at ${options.viewport.width}${options.hasTouch ? " (touch)" : ""}, ${hovered ? "hovered" : "not hovered"}`);
            }
            await el.evaluate((n) => n.removeAttribute("data-probe"));
          }
          await page.close();
        }
      });

      test("the search trigger at 390 and 1440, and a message's More at 390 on touch, are there to be held (the sweep above did not skip them)", async () => {
        for (const options of [COARSE, FINE]) {
          const page = await open(OPENERS_BODY, options, theme, contrast);
          assert.ok(await page.locator(".basalt-search-trigger").isVisible(), `search trigger at ${options.viewport.width}`);
          if (options === COARSE) assert.ok(await page.locator("#mm .basalt-stream-more").isVisible(), "a message's More at 390");
          await page.close();
        }
      });

      test("a real mouse down on the empty filter trigger and on More (each opens on release): before release, the paint equals the hover", async () => {
        const page = await open(OPENERS_BODY, NARROW, theme, contrast);
        for (const sel of ["#empty .basalt-filter-trigger", "#mm .basalt-stream-more", "#sm .basalt-stream-more"]) {
          if (!(await page.locator(sel).first().isVisible())) continue;
          const { hover, held } = await mouseHeld(page, sel);
          assert.deepEqual(held, hover, `${sel}: held before release equals its hover`);
        }
        await page.close();
      });

      test("More takes primary ink once it is open (its open state), and secondary before", async () => {
        const page = await open(OPENERS_BODY, COARSE, theme, contrast);
        const ink = (n) => page.evaluate((name) => { const d = document.createElement("div"); d.style.color = `var(${name})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }, n);
        const more = page.locator("#sm .basalt-stream-more");
        assert.equal(await more.evaluate((el) => getComputedStyle(el).color), await ink("--basalt-text-secondary"));
        await more.tap();
        await page.waitForSelector(".basalt-stream-more-popup");
        await settle(page);
        assert.equal(await more.evaluate((el) => getComputedStyle(el).color), await ink("--basalt-text-primary"));
        await page.close();
      });
    });
  }

  describe(`what still presses (${theme})`, () => {
    const BODY = `<div style={{ display: "grid", gap: 16, width: 640 }}>
      <B.Button data-name="plain">Order seeds</B.Button>
      <B.Dialog><B.DialogTrigger render={<B.Button data-name="dialog" />}>Rename</B.DialogTrigger><B.DialogContent><B.DialogTitle>Rename</B.DialogTitle></B.DialogContent></B.Dialog>
      <B.Popover><B.PopoverTrigger render={<B.Button data-name="popover" />}>Why late</B.PopoverTrigger><B.PopoverContent><B.PopoverTitle>Tides</B.PopoverTitle></B.PopoverContent></B.Popover>
      <B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} /></B.Field>
      <div style={{ display: "flex", gap: 2 }}><B.Button data-name="split-main">Save</B.Button>${trigger("split-menu", `<B.IconButton icon={B.PauseGlyph} label="More ways to save" />`)}</div>
    </div>`;
    test("a plain Button, a Button opening a Dialog, a PopoverTrigger Button, DateField's open button and a split button's main half still step; its menu half does not", async () => {
      const page = await open(BODY, FINE, theme);
      for (const sel of ['[data-name="plain"]', '[data-name="dialog"]', '[data-name="popover"]', ".basalt-date-field-open", '[data-name="split-main"]']) {
        const { unheld, held } = await heldAndUnheld(page, sel, true);
        assert.notDeepEqual(held, unheld, `${sel} still steps`);
      }
      const half = await heldAndUnheld(page, '[data-name="split-menu"]', true);
      assert.deepEqual(half.held, half.unheld, "the menu half is an opener");
      await page.close();
    });

    test("in an open menu a submenu trigger row and a row under data-pressing keep their press", async () => {
      const page = await open(`<B.Menu defaultOpen><B.MenuTrigger render={<B.Button />}>Sailings</B.MenuTrigger><B.MenuContent>
        <B.MenuItem data-name="row">Duplicate</B.MenuItem>
        <B.MenuSubmenu><B.MenuSubmenuTrigger data-name="sub">Move to</B.MenuSubmenuTrigger><B.MenuContent><B.MenuItem>Pier two</B.MenuItem></B.MenuContent></B.MenuSubmenu>
      </B.MenuContent></B.Menu>`, FINE, theme);
      await page.waitForSelector('[data-name="row"]');
      const sub = await heldAndUnheld(page, '[data-name="sub"]', false);
      assert.notDeepEqual(sub.held, sub.unheld, "the submenu trigger row keeps its press");
      const rest = await paint(page, '[data-name="row"]');
      await page.locator('[data-name="row"]').evaluate((el) => el.setAttribute("data-pressing", ""));
      await settle(page);
      assert.notDeepEqual(await paint(page, '[data-name="row"]'), rest, "a row under the touch mark keeps its press");
      await page.close();
    });
  });
}
