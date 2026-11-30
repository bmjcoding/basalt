// The owner's two decisions after council round 2, driven in Chromium against the built package:
//   - Press: a colour step and nothing moves (DECISIONS 456, 29 Nov 2026, which removed the .98 scale of 7 Nov): a held Button or
//     IconButton keeps its rest box and takes its variant's press fill, and nothing in the stylesheet scales on :active.
//   - Glass: the sticky header bar (`basalt-chrome`) is the one smoked surface; every overlay stays solid, so a viewport
//     holds at most one backdrop-filter.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { bundleFixture, fixturePage, launch, pkg, settle, sourceStyles } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });


// ---- Stylesheet walkers ----
//
// These run in the page (so they are self-contained). They visit every rule and recurse into every rule's `cssRules`, whether it
// is a grouping rule (@media, @supports, @layer) or a style rule with nested rules, and they carry the enclosing style rule's
// selector down so a nested `&:hover` is reported as `.basalt-menu &:hover`. A walker that stopped at a rule with a
// `selectorText` was blind to nesting, and one that read only `transform` was blind to the individual `scale` property.
// Declarations written after a nested rule (`.a { &:hover {} scale: .98; }`) become a `CSSNestedDeclarations` rule with a
// style and no selector of its own; the walkers read those too, under the enclosing rule's selector.

/** Every rule that sets a backdrop-filter (either spelling) or a filter, as `[kind, full selector]`. */
function filteredRules() {
  const found = [];
  const walk = (list, parent) => {
    for (const rule of list) {
      const selector = rule.selectorText ? (parent ? `${parent} ${rule.selectorText}` : rule.selectorText) : parent;
      if ((rule.selectorText || rule instanceof CSSNestedDeclarations) && rule.style) {
        const backdrop = rule.style.backdropFilter || rule.style.getPropertyValue("-webkit-backdrop-filter");
        if (backdrop && backdrop !== "none") found.push(["backdrop-filter", selector]);
        if (rule.style.filter && rule.style.filter !== "none") found.push(["filter", selector]);
      }
      if (rule.cssRules) walk(rule.cssRules, selector);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules, "");
  return found;
}

/** Every rule that sets a transform or an individual `scale` while `:active` (its own selector or an ancestor's). */
function scalingOnActive() {
  const found = [];
  const set = (v) => v && v !== "none";
  const walk = (list, parent) => {
    for (const rule of list) {
      const selector = rule.selectorText ? (parent ? `${parent} ${rule.selectorText}` : rule.selectorText) : parent;
      if ((rule.selectorText || rule instanceof CSSNestedDeclarations) && rule.style && /:active/.test(selector) && (set(rule.style.transform) || set(rule.style.scale))) found.push(selector);
      if (rule.cssRules) walk(rule.cssRules, selector);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules, "");
  return found;
}

/** The selectors of every rule that sets `color` to text-tertiary, nested rules included. */
function tertiaryInk() {
  const found = [];
  const walk = (list, parent) => {
    for (const rule of list) {
      const selector = rule.selectorText ? (parent ? `${parent} ${rule.selectorText}` : rule.selectorText) : parent;
      if ((rule.selectorText || rule instanceof CSSNestedDeclarations) && rule.style && /text-tertiary/.test(rule.style.getPropertyValue("color"))) found.push(selector);
      if (rule.cssRules) walk(rule.cssRules, selector);
    }
  };
  for (const sheet of document.styleSheets) walk(sheet.cssRules, "");
  return found;
}

const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
/** An element's box, as four numbers, so a held box and a rest box compare exactly. */
const rect = (el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height }; };

/** Hold the element at `selector` in `:active` by Chromium's forced pseudo-state (no pointer, so no hover); returns the release. */
async function forceActive(page, selector) {
  const client = await page.context().newCDPSession(page);
  await client.send("DOM.enable");
  await client.send("CSS.enable");
  const { root } = await client.send("DOM.getDocument", { depth: -1 });
  const { nodeId } = await client.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  await client.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
  return async () => { await client.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] }); await client.detach(); };
}

/** The fill a variant documents for a press: primary action-primary-press; secondary its opaque plate under the selected wash
    (the button's own --_sec-press, read through a child probe so it resolves where the button is); the rest the selected wash. */
const pressFill = (page, selector, name) => name === "primary" ? resolve(page, "action-primary-press")
  : name === "secondary" ? page.locator(selector).evaluate((el) => {
    const probe = document.createElement("span");
    probe.style.cssText = "position:absolute;background:var(--_sec-press)";
    el.append(probe);
    const value = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return value;
  })
  : resolve(page, "state-selected");

/** What the browser resolves a colour token to, as getComputedStyle writes it, so two colours compare as strings. */
const resolve = (page, token, property = "backgroundColor") => page.evaluate(([token, property]) => {
  const probe = document.createElement("div");
  probe.style[property] = `var(--basalt-${token})`;
  document.body.append(probe);
  const value = getComputedStyle(probe)[property];
  probe.remove();
  return value;
}, [token, property]);

/** Hold the pointer down on `locator`, wait for the transition to land, read a computed style, release. */
async function pressed(page, locator, ...props) {
  const box = await locator.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await settle(page);
  const style = await locator.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])), props);
  await page.mouse.up();
  return style;
}

const buttons = `<div style={{ display: "flex", gap: 24, padding: 24 }}>
  <B.Button variant="primary" data-name="primary">Deploy</B.Button>
  <B.Button data-name="secondary">Cancel</B.Button>
  <B.Button variant="ghost" data-name="ghost">Preview</B.Button>
  <B.Button variant="danger" data-name="danger">Delete</B.Button>
  <B.Button variant="outline" data-name="outline">Review</B.Button>
  <B.IconButton icon={B.Icon} label="Copy" data-name="icon" />
  <B.Button variant="primary" disabled data-name="disabled">Disabled</B.Button>
  <B.Button variant="primary" loading data-name="loading">Saving</B.Button>
  <B.Card data-name="card" style={{ padding: 16 }}>A card</B.Card>
</div>`;
// IconButton needs a real icon component; a tiny one is enough to be a square button.
const fixture = `const Dot = () => <svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="4" fill="currentColor" /></svg>;
${render(buttons.replace("icon={B.Icon}", "icon={Dot}"))}`;

for (const theme of ["dark", "light"]) {
  describe(`press (${theme})`, () => {
    test("a held Button and IconButton keep their rest box exactly and take their variant's press fill, in every variant (DECISIONS 456)", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await settle(page);
      for (const name of ["primary", "secondary", "ghost", "danger", "outline", "icon"]) {
        const selector = `[data-name="${name}"]`;
        const button = page.locator(selector);
        const rest = await button.evaluate(rect);
        const release = await forceActive(page, selector);
        await settle(page);
        const held = await button.evaluate((el) => ({ transform: getComputedStyle(el).transform, after: getComputedStyle(el, "::after").content, fill: getComputedStyle(el).backgroundColor }));
        const box = await button.evaluate(rect);
        const expected = await pressFill(page, selector, name);
        await release();
        assert.deepEqual(box, rest, `${name}: the held box is the rest box`);
        assert.equal(held.transform, "none", `${name} has no transform while held`);
        assert.equal(held.after, "none", `${name} draws no pressed ::after (no hit-area extension)`);
        assert.equal(held.fill, expected, `${name} takes its documented press fill`);
      }
      await page.close();
    });

    test("a real press (pointer down) takes the press fill and moves nothing, and release returns the rest box", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await settle(page);
      for (const name of ["primary", "secondary", "ghost", "danger", "outline", "icon"]) {
        const selector = `[data-name="${name}"]`;
        const button = page.locator(selector);
        const rest = await button.evaluate(rect);
        const expected = await pressFill(page, selector, name);
        const style = await pressed(page, button, "transform", "backgroundColor");
        assert.equal(style.transform, "none", `${name} does not scale while pressed`);
        assert.equal(style.backgroundColor, expected, `${name} takes its colour step`);
        await settle(page);
        assert.deepEqual(await button.evaluate(rect), rest, `${name} is where it rested`);
      }
      await page.close();
    });

    test("the press is a 100ms colour step on Basalt's ease-out, and transform is not in the button's transition", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      const t = await page.locator('[data-name="primary"]').evaluate((el) => {
        const s = getComputedStyle(el);
        return { properties: s.transitionProperty.split(", "), duration: s.transitionDuration, timing: s.transitionTimingFunction };
      });
      assert.deepEqual(t.properties, ["background-color", "color", "box-shadow"], `the transitioned properties (${t.properties})`);
      assert.equal(t.duration, "0.1s", "duration-fast");
      assert.equal(t.timing, await page.evaluate(() => { const p = document.createElement("div"); p.style.transitionTimingFunction = "var(--basalt-ease-out)"; document.body.append(p); const v = getComputedStyle(p).transitionTimingFunction; p.remove(); return v; }));
      assert.equal(t.timing, "cubic-bezier(0.16, 1, 0.3, 1)");
      await page.close();
    });

    test("reduced motion keeps the colour step, and a held button never moves", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await page.emulateMedia({ reducedMotion: "reduce" });
      await settle(page);
      for (const name of ["primary", "secondary", "icon"]) {
        const button = page.locator(`[data-name="${name}"]`);
        const rest = await button.evaluate(rect);
        const style = await pressed(page, button, "transform", "backgroundColor");
        assert.equal(style.transform, "none", `${name} does not scale under reduced motion`);
        assert.equal(style.backgroundColor, await pressFill(page, `[data-name="${name}"]`, name), `${name} keeps its colour step`);
        assert.deepEqual(await button.evaluate(rect), rest, `${name} is where it rested`);
      }
      await page.close();
    });

    test("a disabled button and a loading button never take the press and never move", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await settle(page);
      for (const name of ["disabled", "loading"]) {
        const button = page.locator(`[data-name="${name}"]`);
        const rest = await button.evaluate(rect);
        const style = await pressed(page, button, "transform");
        assert.equal(style.transform, "none", `${name} stays at scale 1 when pressed`);
        assert.deepEqual(await button.evaluate(rect), rest, `${name} is where it rested`);
      }
      await page.close();
    });

    test("a menu row, a card and a command row never scale", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await settle(page);
      assert.equal((await pressed(page, page.locator('[data-name="card"]'), "transform")).transform, "none", "a card");
      await page.close();
      // An open menu is modal, so the rows get a page of their own.
      const menu = await fixturePage(browser, render(`<B.Menu defaultOpen><B.MenuTrigger>Actions</B.MenuTrigger><B.MenuContent><B.MenuItem data-name="row">Duplicate</B.MenuItem></B.MenuContent></B.Menu>`), { theme });
      await menu.page.locator('[data-name="row"]').waitFor();
      await settle(menu.page);
      assert.equal((await pressed(menu.page, menu.page.locator('[data-name="row"]'), "transform")).transform, "none", "a menu row");
      await menu.page.close();
      const command = await fixturePage(browser, `createRoot(document.getElementById("root")).render(<B.CommandMenu open onOpenChange={() => {}} groups={[{label:"Go",commands:[{id:"a",label:"Open sandbox",onSelect(){}}]}]} />);`, { theme });
      const row = command.page.locator(".basalt-command .basalt-menu-item").first();
      await row.waitFor();
      await settle(command.page);
      assert.equal((await pressed(command.page, row, "transform")).transform, "none", "a command row");
      await command.page.close();
    });

    test("the parts of a field keep the colour step and move nothing, as every IconButton does, except the Combobox caret, an opener, which shows its hover held (DECISIONS 476)", async () => {
      const { page } = await fixturePage(browser, `const Dot = () => <svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="4" fill="currentColor" /></svg>;
        ${render(`<div style={{ display: "flex", gap: 24, padding: 24 }}>
          <B.NumberField aria-label="Count" defaultValue={3} decrementLabel="Fewer" incrementLabel="More" />
          <B.Combobox aria-label="Zone" options={[{ value: "x", label: "X-ray" }]} />
          <B.IconButton icon={Dot} label="Plain" data-name="plain" />
        </div>`)}`, { theme });
      await settle(page);
      const parts = { Fewer: page.getByRole("button", { name: "Fewer" }), More: page.getByRole("button", { name: "More" }), "Show options": page.locator(".basalt-combobox-trigger"), Plain: page.locator('[data-name="plain"]') };
      const step = await resolve(page, "state-selected");
      const hoverWash = await resolve(page, "state-hover");
      const primary = await resolve(page, "text-primary", "color");
      for (const [name, button] of Object.entries(parts)) {
        const rest = await button.evaluate(rect);
        const box = await button.boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await settle(page);
        const held = await button.evaluate((el) => ({ transform: getComputedStyle(el).transform, fill: getComputedStyle(el).backgroundColor, ink: getComputedStyle(el).color, after: getComputedStyle(el, "::after").content }));
        const heldBox = await button.evaluate(rect);
        await page.mouse.up();
        await settle(page);
        assert.equal(held.transform, "none", `${name} does not scale while pressed`);
        if (name === "Show options") {
          // The caret opens its list on pointer-down; held under a hovering mouse it shows its hover, never the selected wash.
          assert.equal(held.fill, hoverWash, "the caret held shows its hover wash");
          assert.equal(held.ink, primary, "the caret held shows its hover ink");
        } else assert.equal(held.fill, step, `${name} keeps its colour step`);
        assert.equal(held.after, "none", `${name} has no pressed hit-area extension`);
        assert.deepEqual(heldBox, rest, `${name} keeps its rest box`);
      }
      await page.close();
    });

    test("a pressed ghost Button in the header takes primary ink on touch (hover: none), with the wash kept; outside the header it keeps secondary ink", async () => {
      // Council, 3-1. Where hover is unavailable the press is the only state, and secondary ink on the wash is 4.42:1 in dark.
      const { page } = await fixturePage(browser, `${render(`<div>
        <header className="basalt-chrome" style={{ display: "flex", alignItems: "center", padding: "0 24px", height: 56 }}><B.Button variant="ghost" data-name="in-bar">Docs</B.Button></header>
        <main style={{ padding: 24 }}><B.Button variant="ghost" data-name="outside">Docs</B.Button></main>
      </div>`)}`, { theme, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      await settle(page);
      assert.equal(await page.evaluate(() => matchMedia("(hover: none)").matches), true, "hover is unavailable");
      const primary = await resolve(page, "text-primary", "color");
      const secondary = await resolve(page, "text-secondary", "color");
      const wash = await resolve(page, "state-selected");
      const rest = await page.locator('[data-name="in-bar"]').evaluate((el) => getComputedStyle(el).color);
      assert.equal(rest, secondary, "a ghost rests at secondary ink");
      const inBar = await pressed(page, page.locator('[data-name="in-bar"]'), "color", "backgroundColor");
      assert.equal(inBar.color, primary, "pressed in the header: primary ink");
      assert.equal(inBar.backgroundColor, wash, "the wash stays");
      const outside = await pressed(page, page.locator('[data-name="outside"]'), "color", "backgroundColor");
      assert.equal(outside.color, secondary, "pressed outside the header: unchanged");
      assert.equal(outside.backgroundColor, wash);
      await page.close();
    });

    test("a ghost MenuTrigger in the header takes no wash on touch and keeps secondary ink; the ordinary ghost beside it keeps primary ink on its wash (DECISIONS 476)", async () => {
      const { page } = await fixturePage(browser, `${render(`<header className="basalt-chrome" style={{ display: "flex", gap: 24, alignItems: "center", padding: "0 24px", height: 56 }}>
        <B.Button variant="ghost" data-name="plain">Docs</B.Button>
        <B.Menu><B.MenuTrigger render={<B.Button variant="ghost" data-name="opener" />}>Theme</B.MenuTrigger><B.MenuContent><B.MenuItem>Dark</B.MenuItem></B.MenuContent></B.Menu>
      </header>`)}`, { theme, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      await settle(page);
      assert.equal(await page.evaluate(() => matchMedia("(hover: none)").matches), true, "hover is unavailable");
      const primary = await resolve(page, "text-primary", "color");
      const secondary = await resolve(page, "text-secondary", "color");
      const wash = await resolve(page, "state-selected");
      const opener = page.locator('[data-name="opener"]');
      const rest = await opener.evaluate((el) => ({ color: getComputedStyle(el).color, backgroundColor: getComputedStyle(el).backgroundColor }));
      // Forced :active on the closed trigger, so its pointer-down opening cannot race the read.
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
      const { root } = await cdp.send("DOM.getDocument");
      const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector: '[data-name="opener"]' });
      await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: ["active"] });
      await settle(page);
      const held = await opener.evaluate((el) => ({ color: getComputedStyle(el).color, backgroundColor: getComputedStyle(el).backgroundColor }));
      await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] });
      assert.deepEqual(held, rest, "the opener held equals it unheld");
      assert.equal(held.color, secondary, "its ink stays secondary");
      assert.notEqual(held.backgroundColor, wash, "no wash");
      const plain = await pressed(page, page.locator('[data-name="plain"]'), "color", "backgroundColor");
      assert.equal(plain.color, primary, "the ordinary ghost: primary ink");
      assert.equal(plain.backgroundColor, wash, "on its wash");
      await page.close();
    });

    test("a disabled or loading ghost Button in the header does not take the pressed ink", async () => {
      const { page } = await fixturePage(browser, render(`<header className="basalt-chrome" style={{ display: "flex", gap: 24, alignItems: "center", padding: "0 24px", height: 56 }}>
        <B.Button variant="ghost" disabled data-name="disabled">Docs</B.Button><B.Button variant="ghost" loading data-name="loading">Docs</B.Button></header>`), { theme, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
      await settle(page);
      const primary = await resolve(page, "text-primary", "color");
      for (const name of ["disabled", "loading"]) {
        const held = await pressed(page, page.locator(`[data-name="${name}"]`), "color");
        assert.notEqual(held.color, primary, `a ${name} ghost keeps its own ink when pressed`);
      }
      await page.close();
    });

    test("nothing in the stylesheet scales on :active, and there is no basalt-press utility (DECISIONS 456)", async () => {
      const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
      assert.ok(!/basalt-press/.test(css), "a basalt-press utility exists");
      assert.ok(!/inset:\s*-1\.03%/.test(css), "the pressed hit-area extension is gone");
      const { page } = await fixturePage(browser, fixture, { theme });
      const found = await page.evaluate(scalingOnActive);
      assert.deepEqual(found, [], `a rule sets a transform or scale under :active: ${found}`);
      assert.deepEqual(found.filter((s) => /basalt-button/.test(s)), [], "no .basalt-button rule transforms under :active");
      await page.close();
    });

    test("the :active guard catches a card that scales by the individual scale property, and a nested :active transform", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await page.addStyleTag({ content: ".basalt-card:active { scale: .98; }" });
      await page.addStyleTag({ content: ".basalt-menu-item { &:active { transform: scale(.98); } }" });
      await page.addStyleTag({ content: ".basalt-button:active { transform: scale(.98); }" });
      const found = await page.evaluate(scalingOnActive);
      assert.ok(found.includes(".basalt-card:active"), `scale on a card slipped past the guard: ${found}`);
      assert.ok(found.includes(".basalt-menu-item &:active"), `a nested :active transform slipped past the guard: ${found}`);
      assert.ok(found.includes(".basalt-button:active"), `a re-added button press scale slipped past the guard: ${found}`);
      assert.notDeepEqual(found, []);
      // and the mutation is real, not only visible to the walker: a card really shrinks
      const held = await pressed(page, page.locator('[data-name="card"]'), "scale");
      assert.equal(held.scale, "0.98", "the injected rule really scales the card");
      await page.close();
    });

    test("the guards catch declarations written after a nested rule, which have no selector of their own", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await page.addStyleTag({ content: ".basalt-card { &:hover { color: var(--basalt-text-primary); } backdrop-filter: blur(var(--basalt-blur-chrome)); }" });
      await page.addStyleTag({ content: ".basalt-card:active { &:hover { color: var(--basalt-text-primary); } scale: .98; }" });
      const filtered = (await page.evaluate(filteredRules)).map(([kind, selector]) => `${kind}: ${selector}`);
      assert.ok(filtered.includes("backdrop-filter: .basalt-card"), `a trailing backdrop-filter slipped past the guard: ${filtered}`);
      const scaling = await page.evaluate(scalingOnActive);
      assert.ok(scaling.includes(".basalt-card:active"), `a trailing scale slipped past the guard: ${scaling}`);
      // and both mutations are real: the card is blurred, and it shrinks while held
      const card = page.locator('[data-name="card"]');
      assert.equal(await card.evaluate((el) => getComputedStyle(el).backdropFilter), "blur(12px)", "the injected rule really blurs the card");
      const held = await pressed(page, card, "scale");
      assert.equal(held.scale, "0.98", "the injected rule really scales the card");
      await page.close();
    });

    test("a loading button never takes the press colour, in all four variants, and never moves", async () => {
      const { page } = await fixturePage(browser, render(`<div style={{ display: "flex", gap: 24, padding: 24 }}>
        <B.Button variant="primary" loading data-name="primary">Saving</B.Button>
        <B.Button variant="secondary" loading data-name="secondary">Saving</B.Button>
        <B.Button variant="ghost" loading data-name="ghost">Saving</B.Button>
        <B.Button variant="danger" loading data-name="danger">Saving</B.Button>
      </div>`), { theme });
      await settle(page);
      for (const name of ["primary", "secondary", "ghost", "danger"]) {
        const button = page.locator(`[data-name="${name}"]`);
        // The pointer is over the button either way, so the fill to compare with is the hovered one, not the rest one.
        const box = await button.boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await settle(page);
        const hovered = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
        const rest = await button.evaluate(rect);
        const held = await pressed(page, button, "backgroundColor", "transform");
        assert.equal(held.backgroundColor, hovered, `a loading ${name} button keeps its hovered fill when pressed`);
        assert.equal(held.transform, "none", `a loading ${name} button does not scale`);
        assert.deepEqual(await button.evaluate(rect), rest, `a loading ${name} button is where it rested`);
        const step = await resolve(page, name === "primary" ? "action-primary-press" : "state-selected");
        assert.notEqual(held.backgroundColor, step, `a loading ${name} button does not take the press colour`);
      }
      await page.close();
    });

    test("a press 1px inside the edge of a 342px button still clicks, and the held box is the rest box", async () => {
      const { page } = await fixturePage(browser, render(`<B.Button variant="primary" data-name="wide" style={{ width: 342 }} onClick={() => { window.clicks = (window.clicks || 0) + 1; }}>Continue</B.Button>`), { theme });
      await settle(page);
      const button = page.locator('[data-name="wide"]');
      const box = await button.boundingBox();
      const rest = await button.evaluate(rect);
      assert.equal(box.width, 342);
      let expected = 0;
      for (const x of [box.x + 1, box.x + box.width - 1]) {
        await page.mouse.move(x, box.y + box.height / 2);
        await page.mouse.down();
        await settle(page);
        assert.equal(await button.evaluate((el) => getComputedStyle(el).transform), "none", "the button is not scaled while held");
        assert.deepEqual(await button.evaluate(rect), rest, "the held box is the rest box");
        await page.mouse.up();
        expected += 1;
        assert.equal(await page.evaluate(() => window.clicks), expected, `a press ${x === box.x + 1 ? "1px inside the left edge" : "1px inside the right edge"} fires its click`);
        await settle(page);
      }
      await page.close();
    });

    for (const density of ["default", "compact"]) {
      test(`on touch (${density} density) a pressed Button and IconButton keep their full 44px target`, async () => {
        const { page } = await fixturePage(browser, `const Dot = () => <svg viewBox="0 0 16 16" width="16" height="16"><circle cx="8" cy="8" r="4" fill="currentColor" /></svg>;
          ${render(`<div style={{ display: "flex", gap: 24, padding: 24 }}><B.Button variant="primary" size="sm" data-name="primary">Deploy</B.Button><B.IconButton icon={Dot} label="Copy" size="xs" data-name="icon" /></div>`)}`, { theme, viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
        await page.evaluate((density) => { document.documentElement.dataset.density = density; }, density);
        await settle(page);
        assert.equal(await page.evaluate(() => matchMedia("(pointer: coarse)").matches), true, "the pointer is coarse");
        for (const name of ["primary", "icon"]) {
          const button = page.locator(`[data-name="${name}"]`);
          const rest = await button.evaluate(rect);
          assert.ok(rest.width >= 44 && rest.height >= 44, `${name} rests at ${rest.width}x${rest.height}`);
          // The four corners and four edge midpoints of the rest box, a tenth of a pixel inside. The corners fall outside the 8px rounding, so they
          // are not asserted to hit: what a press must do is hit exactly what the button hits at rest (DECISIONS 456 removed the rectangular extension).
          const inset = 0.1;
          const points = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5]].map(([fx, fy]) => [rest.x + inset + fx * (rest.width - 2 * inset), rest.y + inset + fy * (rest.height - 2 * inset)]);
          const hits = () => page.evaluate(([points, name]) => points.map(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest(`[data-name="${name}"]`))), [points, name]);
          const atRest = await hits();
          assert.deepEqual(atRest.slice(4), [true, true, true, true], `${name} (${density}): every edge midpoint of its 44px target hits it at rest`);
          await page.mouse.move(rest.x + rest.width / 2, rest.y + rest.height / 2);
          await page.mouse.down();
          await settle(page);
          assert.equal(await button.evaluate((el) => getComputedStyle(el).transform), "none", `${name} is not scaled while held`);
          assert.deepEqual(await button.evaluate(rect), rest, `${name} keeps its rest box while held`);
          const held = await hits();
          await page.mouse.up();
          assert.deepEqual(held, atRest, `${name} (${density}): a press hits exactly what the rest box hits`);
          assert.deepEqual(held.slice(4), [true, true, true, true], `${name} (${density}): every edge midpoint still hits while pressed`);
          await settle(page);
        }
        await page.close();
      });
    }

    test("a live switch to reduced motion while a button is held changes nothing: no transform, none in the transition list, the fill kept", async () => {
      const { page } = await fixturePage(browser, fixture, { theme });
      await settle(page);
      const button = page.locator('[data-name="primary"]');
      const box = await button.boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await settle(page);
      const before = await button.evaluate((el) => ({ transform: getComputedStyle(el).transform, fill: getComputedStyle(el).backgroundColor }));
      assert.equal(before.transform, "none");
      await page.emulateMedia({ reducedMotion: "reduce" });
      const after = await button.evaluate((el) => ({
        transform: getComputedStyle(el).transform,
        fill: getComputedStyle(el).backgroundColor,
        properties: getComputedStyle(el).transitionProperty.split(", "),
        running: el.getAnimations().filter((a) => a.transitionProperty === "transform").length,
      }));
      await page.mouse.up();
      assert.equal(after.transform, "none", "nothing scales");
      assert.equal(after.fill, await resolve(page, "action-primary-press"), "the press fill holds");
      assert.equal(after.fill, before.fill);
      assert.ok(!after.properties.includes("transform"), `transform is out of the transition list (${after.properties})`);
      assert.equal(after.running, 0, "no transform transition runs");
      await page.close();
    });
  });
}

// ---- The smoked header ----

const headerPage = (extra = "") => `
  createRoot(document.getElementById("root")).render(
    <div style={{ height: 2400 }}>
      <header className="basalt-chrome" data-name="chrome" style={{ display: "flex", alignItems: "center", gap: 16, padding: "0 24px", height: 56 }}>
        <B.Text weight="medium">Basalt</B.Text>
        <B.Text tone="secondary" size="sm">Secondary</B.Text>
        <B.Text tone="tertiary" size="sm" data-name="tertiary">Tertiary</B.Text>
        <span className="basalt-preview-kicker" data-name="kicker">Kicker</span>
        <B.Button variant="ghost" size="sm">Docs</B.Button>
      </header>
      <main style={{ padding: 24 }}><B.Heading level={1}>Page</B.Heading><span className="basalt-preview-kicker" data-name="kicker-outside">Kicker</span>${extra}</main>
    </div>);`;

for (const theme of ["dark", "light"]) {
  describe(`the smoked header (${theme})`, () => {
    const chrome = (page) => page.locator('[data-name="chrome"]');
    const read = (page, ...props) => chrome(page).evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])), props);

    test("it is sticky, filled with surface-chrome, blurred 12px with nothing else, and ruled below by the hairline", async () => {
      const { page, errors } = await fixturePage(browser, headerPage(), { theme });
      await settle(page);
      const s = await read(page, "position", "top", "zIndex", "backgroundColor", "backdropFilter", "borderBottomColor", "borderBottomWidth", "borderBottomStyle", "color", "borderTopWidth");
      assert.equal(s.position, "sticky");
      assert.equal(s.top, "0px");
      assert.equal(s.zIndex, "100", "layer-sticky");
      assert.equal(s.backgroundColor, await resolve(page, "surface-chrome"));
      assert.equal(s.backdropFilter, "blur(12px)", "blur-chrome, with no saturate and no brightness");
      // Chromium folds the prefixed property into the standard one, so the prefix is proved in the shipped source.
      const css = sourceStyles();
      const rule = css.match(/\.basalt-chrome \{[^}]*\}/)?.[0] ?? "";
      assert.match(rule, /-webkit-backdrop-filter: blur\(var\(--basalt-blur-chrome\)\);\s*backdrop-filter: blur\(var\(--basalt-blur-chrome\)\);/);
      assert.ok(!/saturate|brightness/.test(css.match(/backdrop-filter:[^;]*;/g).join("")), "no saturate or brightness in any backdrop-filter");
      assert.equal(s.borderBottomWidth, "1px");
      assert.equal(s.borderBottomStyle, "solid");
      assert.equal(s.borderBottomColor, await resolve(page, "border-hairline", "borderBottomColor"), "the bar's line is the hairline");
      assert.equal(s.borderTopWidth, "0px", "only a bottom line");
      assert.equal(s.color, await resolve(page, "text-primary", "color"), "the class sets primary ink");
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("the bar's bottom line is white 14.5% in dark and black 8% in light, brighter than a divider in dark and the same in light", async () => {
      // Council, 3-1: the exception to "a divider is never brighter than the rim", because the bar has no rim.
      const { page } = await fixturePage(browser, headerPage(), { theme });
      const line = (await read(page, "borderBottomColor")).borderBottomColor;
      const divider = await resolve(page, "border-divider", "borderBottomColor");
      // Chromium writes the token as oklab(L a b / alpha): L 1 is white and L 0 is black, both with no chroma.
      const [r, g, b, a] = line.match(/[\d.]+/g).map(Number);
      if (theme === "dark") {
        assert.deepEqual([r, g, b], [1, 0, 0]);
        assert.ok(Math.abs(a - 0.145) < 0.01, `white at 14.5% (${line})`);
        assert.notEqual(line, divider, "brighter than the divider in dark");
      } else {
        assert.deepEqual([r, g, b], [0, 0, 0]);
        assert.ok(Math.abs(a - 0.08) < 0.01, `black at 8% (${line})`);
        assert.equal(line, divider, "light is the same either way");
      }
      await page.close();
    });

    test("under a dialog's scrim the bar is still filtered, and it is the only filtered element", async () => {
      // Council, 4-0: nothing built for this; it is what is built.
      const { page } = await fixturePage(browser, `createRoot(document.getElementById("root")).render(<div><header className="basalt-chrome" data-name="chrome" style={{ height: 56 }}>Basalt</header><B.Dialog defaultOpen><B.DialogContent><B.DialogTitle>Dialog</B.DialogTitle><B.DialogDescription>Held</B.DialogDescription></B.DialogContent></B.Dialog></div>);`, { theme });
      await page.locator(".basalt-dialog").waitFor();
      await settle(page);
      assert.equal((await read(page, "backdropFilter")).backdropFilter, "blur(12px)");
      const scrim = await page.locator(".basalt-dialog-backdrop").evaluate((el) => getComputedStyle(el).backdropFilter);
      assert.equal(scrim, "none", "the scrim is unblurred");
      await page.close();
    });

    test("it sticks while the page scrolls under it", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      await page.evaluate(() => window.scrollTo(0, 1200));
      const y = await top(page);
      assert.equal(y, 0, "the bar stays at the top of the viewport");
      await page.close();
    });

    test("tertiary text inside the bar is promoted to secondary, so only primary and secondary ink sits on it", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      const ink = await page.locator('[data-name="tertiary"]').evaluate((el) => getComputedStyle(el).color);
      assert.equal(ink, await resolve(page, "text-secondary", "color"));
      await page.close();
    });

    test("a preview kicker inside the bar is promoted too, and outside the bar it stays tertiary", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      const ink = (name) => page.locator(`[data-name="${name}"]`).evaluate((el) => getComputedStyle(el).color);
      assert.equal(await ink("kicker"), await resolve(page, "text-secondary", "color"), "promoted inside the bar");
      assert.equal(await ink("kicker-outside"), await resolve(page, "text-tertiary", "color"), "unchanged outside it");
      await page.close();
    });

    test("every part that draws tertiary ink is either promoted inside the bar or sits on a fill of its own", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      const found = [...new Set(await page.evaluate(tertiaryInk))].sort();
      // Promoted by the bar: it has no fill of its own.
      const promoted = [".basalt-chart-hint", ".basalt-chart-not-observed", ".basalt-chart-source", ".basalt-chart-value [data-missing]", ".basalt-chart-seat [data-missing]", ".basalt-chip-seat", ".basalt-description-details[data-missing]", ".basalt-field-necessity", ".basalt-filter-count", ".basalt-framed-credit", ".basalt-link-tile-details", ".basalt-option-chips-count", ".basalt-preview-kicker", ".basalt-profile-handle", ".basalt-sparkline-axis", ".basalt-stat-source", ".basalt-switch-row-seat", ".basalt-table-hint", '.basalt-text[data-tone="tertiary"]', ".basalt-text-button[data-quiet][data-loading]", ".basalt-refreshing", ".basalt-breadcrumbs-separator"];
      // Draws tertiary ink only on a fill of its own (an input, a select trigger, the command menu's panel and its level-2
      // input band, the group labels of a popup, and the notification centre's secondary lines and times, which all sit on the popup's
      // own level fill; the sort seat of a table header, which sits on the header band's own fill; "Not observed" in a table cell, which sits on the
      // table container's own level fill; and the group labels of a navigation,
      // a sidebar that sits on the page and never inside the bar, and the site footer's legal line (DECISIONS 146 A), which is the last thing on the page and never inside the bar; and the gutter of a code block or a terminal and a replay's "Press Play" sentence, whose well is its own fill; and, from DECISIONS 103, a popup row's description, which sits on the popup's own level fill like the group labels, and the checklist's search band and its placeholder, which sit on the band's own fill).
      // DECISIONS 155 (overlays and search): the search dialog's count, field, placeholder, and result detail sit on the dialog's own level fill, a sheet's count under its head on the
      // sheet's, the listbox's headers, details and trailing cells and the opening list's labels, end words and filtered rows on the panel they sit in (a level above the page, never
      // the bar). The search trigger in the bar draws primary and secondary ink only.
      const overlaysAndSearch = [".basalt-listbox-detail", ".basalt-listbox-heading", ".basalt-listbox-trailing", ".basalt-open-into", ".basalt-open-list-label", ".basalt-search-count", ".basalt-search-detail", ".basalt-search-field", ".basalt-search-input::placeholder", ".basalt-sheet-head .basalt-dialog-description"];
      // DECISIONS 162 (logs, status and forms): a command block's meta, an event line's time, second line and rule word, a source stamp, the age beside a date and an inline row's label and placeholder are
      // page content and never go inside the bar; the status bar is the page's foot and has its own opaque surface-page fill.
      const logsStatusForms = [".basalt-command-block-meta", ".basalt-date-age-age", ".basalt-event-detail", ".basalt-event-rule", ".basalt-event-time", ".basalt-inline-control::placeholder", ".basalt-inline-label", ".basalt-source-stamp", ".basalt-status-bar"];
      // cimip-gaps-2 and the diagrams (DECISIONS 265, 281): the composer's status line (B3), the stream's meta, time and quote's cite, ActivityList's and DisclosureRow's
      // meta (B2), a search passage's meta (B7) and a diagram's kinds, numbers, notes, hints, key and source are page content and never go inside the bar; the
      // search field's glyph and placeholder (B7) sit on the field's own fill, as an input's placeholder does. LoadingShape's Refreshing, made for a bar, is promoted.
      const pageContent = [".basalt-activity-meta", ".basalt-composer-status", ".basalt-diagram-ctype", ".basalt-diagram-key-letters", ".basalt-diagram-keyseat", ".basalt-diagram-kind", ".basalt-diagram-more", ".basalt-diagram-note", ".basalt-diagram-num", ".basalt-diagram-source", ".basalt-disclosure-meta", ".basalt-passage-meta", ".basalt-search-box-glyph", ".basalt-search-box-input::placeholder", ".basalt-stream-meta", ".basalt-stream-quote-cite", ".basalt-stream-time"];
      const ownFill = [".basalt-sort-seat", ".basalt-table td[data-not-observed]", ".basalt-command [cmdk-group-heading]", ".basalt-command-input::placeholder", ".basalt-command-search", ".basalt-code-gutter", ".basalt-terminal-hint", ".basalt-command-slot", ".basalt-input::placeholder", ".basalt-menu-group-label", ".basalt-menu-item-description", ".basalt-filter-band", ".basalt-filter-band-input::placeholder", ".basalt-nav-group-label", ".basalt-site-footer-legal", ".basalt-notification-line", ".basalt-notification-time", ".basalt-select-value[data-placeholder]", ...overlaysAndSearch];
      // Since the pause (tests resume, DECISIONS 517), on a fill of their own: a field's placeholder, empty value, count and option group (Combobox's chips,
      // the native select, DatePicker, InputGroup, FileInput); a popup's or the command panel's plain keys, unavailable reason and text row (DECISIONS 497);
      // and a code block's or a terminal's numbers, hint and receded lines, in their well.
      const ownFillLater = [".basalt-combobox-chips-input::placeholder", ".basalt-input.basalt-native-select optgroup", '.basalt-input.basalt-native-select:has(> option:checked[value=""])', '.basalt-date-picker-button[data-empty]:not(:disabled) > .basalt-date-picker-text', ".basalt-input-group-count", ".basalt-file-input-line[data-empty]", ".basalt-file-input-size",
        '.basalt-command .basalt-command-list[data-idle] .basalt-menu-item[data-selected="true"]:not(:active, [data-pressing]) > .basalt-kbd[data-plain]', ".basalt-command .basalt-menu-item[data-unavailable] > .basalt-menu-item-description.basalt-command-reason", ".basalt-kbd[data-plain]", ".basalt-menu-text",
        ".basalt-code-hint", ".basalt-code-number", '.basalt-terminal .basalt-code-line[data-kind="stage"]:is([data-state="skipped"], [data-state="canceled"]) .basalt-terminal-mark', '.basalt-terminal .basalt-code-line[data-kind="stage"]:is([data-state="skipped"], [data-state="canceled"])', ".basalt-terminal .basalt-code-line[data-receded], .basalt-terminal .basalt-code-line[data-receded] :is(.basalt-code-gutter, .basalt-terminal-mark, .basalt-code-text, .basalt-log-field, .basalt-terminal-duration .basalt-run-timer)", ".basalt-terminal-duration .basalt-run-timer"];
      // Since the pause, page content that never goes inside the bar: the app shell's footnote, the calendar's weekdays and neighbouring days, the composer's
      // context band, CountNames, the diagrams' and the image viewer's words, a file row's size, the form preview's heading, the heatmap's notes, the chat
      // bubble's meta and foot, an option chip's figure, the palette choice's note, release notes, the run family's and the trace's quiet words and clock, a
      // stage's place, a stat's missing value, the stream's time link and the tint swatches' words.
      const pageContentLater = [".basalt-app-footnote-detail", ".basalt-calendar-day[data-outside]", ".basalt-calendar-weekday", ".basalt-composer-context-excerpt", ".basalt-composer-context-time", ".basalt-count-names-detail", ".basalt-count-names-foot",
        ".basalt-diagram-artifact-detail", ".basalt-diagram-empty", ".basalt-diagram-fword", ".basalt-diagram-gantt-corner", ".basalt-diagram-journey-slot", ".basalt-diagram-kanban-more", ".basalt-diagram-kanban-note", ".basalt-diagram-sched-k", ".basalt-diagram-story-count", ".basalt-diagram-story-left-out", ".basalt-diagram-tap-hint",
        '.basalt-diagram-text :is([data-ink="life"], [data-ink="num"], [data-ink="note"], [data-ink="frame"], [data-ink="band"])', '.basalt-diagram-text [data-n][data-ahead] :is([data-ink="main"], [data-ink="plain"]), .basalt-diagram[data-motion="animated"][data-entrance="pending"] .basalt-diagram-text [data-n] :is([data-ink="main"], [data-ink="plain"])', ".basalt-diagram-tl-gap", ":is(.basalt-diagram-hint, .basalt-image-viewer-hint)" /* the diagram's hint, now one rule with the image viewer's */,
        ".basalt-file-row-size", ".basalt-form-preview-heading", ".basalt-heatmap-cut", ".basalt-heatmap-why", ".basalt-message-foot", ".basalt-message-meta", ".basalt-message-time", ".basalt-option-chip-figure", ".basalt-palette-choice-note", ".basalt-release-count", ".basalt-release-index-link time",
        ".basalt-run-clock", '.basalt-run-mark-face:is([data-state="idle"], [data-state="skipped"], [data-state="canceled"])', ".basalt-run-stage-detail-body small", ".basalt-run-stage-meta", ".basalt-run-stage-status .basalt-run-stage-word", '.basalt-run-stage:is([data-state="idle"], [data-state="queued"], [data-state="skipped"], [data-state="canceled"]) .basalt-run-stage-word', ".basalt-run-step-meta", '.basalt-run-step:is([data-state="idle"], [data-state="skipped"], [data-state="canceled"]) .basalt-run-step-word', ".basalt-run-step[data-tail] .basalt-run-step-line", ".basalt-run-steps-window:is(:hover, :focus-within, [data-reading]) .basalt-run-steps > .basalt-run-step[data-tail] > .basalt-run-step-line", ".basalt-run-timer, .basalt-trace-clock",
        ".basalt-stage-place-count", ".basalt-stat-missing", ".basalt-stream-time-link", ".basalt-tint-caption", ".basalt-tint-label", '.basalt-trace-step[data-form="plain"] > .basalt-disclosure > .basalt-disclosure-row:active > .basalt-disclosure-meta', '.basalt-trace-step[data-form="plain"] > .basalt-disclosure > .basalt-disclosure-row:hover > .basalt-disclosure-meta', '.basalt-trace-word:is([data-state="idle"], [data-state="skipped"], [data-state="canceled"])'];
      // The breadcrumbs' separator is promoted in the bar (DECISIONS 522), in `promoted` above.
      assert.deepEqual(found, [...promoted, ...ownFill, ...logsStatusForms, ...pageContent, ...ownFillLater, ...pageContentLater].sort(), "a part draws tertiary ink that is neither promoted in the bar nor on a fill of its own: promote it in .basalt-chrome or list it here with the reason");
      const css = sourceStyles();
      const list = css.match(/(?:\.basalt-chrome [^{;]*,\s*)+\.basalt-chrome [^{;]*\{\s*color: var\(--basalt-text-secondary\);/)?.[0] ?? "";
      for (const selector of promoted) assert.ok(list.includes(`.basalt-chrome ${selector}`), `${selector} is promoted in the bar`);
      await page.close();
    });

    test("it is opaque surface-page, with no filter, when the browser has no backdrop-filter", async () => {
      // Make the @supports test fail the way it does in a browser without the property, by renaming the property it probes.
      const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
      const probe = /@supports not \(\(backdrop-filter: blur\(1px\)\) or \(-webkit-backdrop-filter: blur\(1px\)\)\)/;
      assert.ok(probe.test(css), "the @supports fallback is in the stylesheet");
      const page = await browser.newPage();
      await page.setContent(`<html data-theme="${theme}"><head><style>${css.replace(probe, "@supports not ((x-backdrop-filter: blur(1px)) or (-webkit-x-backdrop-filter: blur(1px)))")}</style></head><body><div id="root"></div></body></html>`);
      await page.addScriptTag({ content: await bundleFixture(headerPage()) });
      const bg = await fill(page);
      assert.equal(bg, await resolve(page, "surface-page"), "opaque page colour");
      await page.close();
    });

    test("prefers-reduced-transparency: opaque surface-page and no filter", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      const cdp = await page.context().newCDPSession(page);
      await cdp.send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-transparency", value: "reduce" }] });
      assert.ok(await page.evaluate(() => matchMedia("(prefers-reduced-transparency: reduce)").matches), "the query is emulated");
      const s = await read(page, "backgroundColor", "backdropFilter");
      assert.equal(s.backgroundColor, await resolve(page, "surface-page"));
      assert.equal(s.backdropFilter, "none");
      await page.close();
    });

    test("forced colours: Canvas and CanvasText, a real border, no filter", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      await page.emulateMedia({ forcedColors: "active" });
      const s = await read(page, "backgroundColor", "color", "backdropFilter", "borderBottomStyle", "borderBottomWidth", "borderBottomColor");
      const canvas = await page.evaluate(() => { const p = document.createElement("div"); p.style.cssText = "background: Canvas; color: CanvasText"; document.body.append(p); const v = [getComputedStyle(p).backgroundColor, getComputedStyle(p).color]; p.remove(); return v; });
      assert.equal(s.backgroundColor, canvas[0]);
      assert.equal(s.color, canvas[1]);
      assert.equal(s.borderBottomColor, canvas[1]);
      assert.equal(s.borderBottomStyle, "solid");
      assert.equal(s.borderBottomWidth, "1px");
      assert.equal(s.backdropFilter, "none");
      await page.close();
    });

    test("print: opaque surface-page and no filter", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      await page.emulateMedia({ media: "print" });
      const s = await read(page, "backgroundColor", "backdropFilter");
      assert.equal(s.backgroundColor, await resolve(page, "surface-page"));
      assert.equal(s.backdropFilter, "none");
      await page.close();
    });
  });
}

async function top(page) {
  return page.locator('[data-name="chrome"]').evaluate((el) => Math.round(el.getBoundingClientRect().top));
}
async function fill(page) {
  return page.locator('[data-name="chrome"]').evaluate((el) => getComputedStyle(el).backgroundColor);
}

// ---- At most one backdrop-filter in a viewport ----

const overlays = `function Show(){const t=B.useToast();React.useEffect(()=>{t.show({title:"Saved",timeout:0})},[t]);return null}
  const commands=[{label:"Go",commands:[{id:"a",label:"Open",onSelect(){}}]}];
  createRoot(document.getElementById("root")).render(
    <B.ToastProvider><B.TooltipProvider>
      <header className="basalt-chrome" data-name="chrome" style={{ height: 56 }}>Basalt</header>
      <B.Card style={{ margin: 24 }}>
        <B.Menu defaultOpen><B.MenuTrigger>Actions</B.MenuTrigger><B.MenuContent data-overlay="menu"><B.MenuItem>Duplicate</B.MenuItem></B.MenuContent></B.Menu>
        <B.Popover defaultOpen><B.PopoverTrigger>Details</B.PopoverTrigger><B.PopoverContent data-overlay="popover">A popover</B.PopoverContent></B.Popover>
        <B.Tooltip defaultOpen content="Tip"><B.Button>Hover</B.Button></B.Tooltip>
        <B.Select aria-label="Region" defaultOpen options={[{value:"a",label:"Alpha"}]} />
        <B.Combobox aria-label="Zone" defaultOpen options={[{value:"x",label:"X-ray"}]} />
      </B.Card>
      <B.Dialog defaultOpen><B.DialogContent data-overlay="dialog"><B.DialogTitle>Dialog</B.DialogTitle><B.DialogDescription>Held</B.DialogDescription></B.DialogContent></B.Dialog>
      <B.AlertDialog defaultOpen><B.AlertDialogContent data-overlay="alert"><B.AlertDialogTitle>Delete?</B.AlertDialogTitle><B.AlertDialogDescription>Gone</B.AlertDialogDescription><B.AlertDialogActions><B.AlertDialogCancel>Cancel</B.AlertDialogCancel></B.AlertDialogActions></B.AlertDialogContent></B.AlertDialog>
      <B.Sheet defaultOpen><B.SheetContent data-overlay="sheet"><B.SheetTitle>Sheet</B.SheetTitle><B.SheetDescription>Side</B.SheetDescription></B.SheetContent></B.Sheet>
      <B.CommandMenu open onOpenChange={() => {}} groups={commands} />
      <Show />
    </B.TooltipProvider></B.ToastProvider>);`;

for (const theme of ["dark", "light"]) {
  describe(`one backdrop-filter per viewport (${theme})`, () => {
    test("with a Dialog, an AlertDialog, a Sheet, the command menu, a Menu, a Popover, a Select, a Combobox, a Tooltip and a Toast open, only the header is filtered", async () => {
      const { page, errors } = await fixturePage(browser, overlays, { theme });
      // Each modal inerts the ones below it, so they are found by what they are, not by role.
      for (const selector of ['[data-overlay="dialog"]', '[data-overlay="alert"]', '[data-overlay="sheet"]', '[data-overlay="menu"]', '[data-overlay="popover"]', ".basalt-toast", ".basalt-tooltip", ".basalt-command"]) {
        await page.locator(selector).first().waitFor({ state: "attached" });
      }
      await settle(page);
      const found = await page.evaluate(() => {
        const filtered = [];
        const label = (el, pseudo) => `${el.tagName.toLowerCase()}${el.className && typeof el.className === "string" ? "." + el.className.trim().split(/\s+/).join(".") : ""}${pseudo}`;
        for (const el of document.querySelectorAll("*")) {
          for (const pseudo of ["", "::before", "::after"]) {
            const s = getComputedStyle(el, pseudo || null);
            const value = s.backdropFilter || s.getPropertyValue("-webkit-backdrop-filter");
            if (value && value !== "none") filtered.push(label(el, pseudo));
          }
        }
        return { filtered, backdrops: document.querySelectorAll(".basalt-backdrop, [class*='basalt-'][class*='backdrop']").length };
      });
      assert.deepEqual(found.filtered, ["header.basalt-chrome"], "the header is the only element with a backdrop-filter");
      assert.ok(found.backdrops > 0, "the modals' scrims are in the page, and unfiltered");
      assert.deepEqual(errors, []);
      await page.close();
    });

    test("no Basalt rule other than .basalt-chrome sets a backdrop-filter, and none sets a filter on an overlay", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      const rules = await page.evaluate(filteredRules);
      assert.deepEqual([...new Set(rules.map(([kind, selector]) => `${kind}: ${selector}`))], ["backdrop-filter: .basalt-chrome"]);
      await page.close();
    });

    test("the filter guard catches a backdrop-filter nested in another rule, and a filter on an overlay", async () => {
      const { page } = await fixturePage(browser, headerPage(), { theme });
      await page.addStyleTag({ content: ".basalt-menu { &:hover { backdrop-filter: blur(var(--basalt-blur-chrome)); } }" });
      await page.addStyleTag({ content: "@media (min-width: 1px) { .basalt-dialog { filter: blur(1px); } }" });
      const found = (await page.evaluate(filteredRules)).map(([kind, selector]) => `${kind}: ${selector}`);
      assert.ok(found.includes("backdrop-filter: .basalt-menu &:hover"), `a nested backdrop-filter slipped past the guard: ${found}`);
      assert.ok(found.includes("filter: .basalt-dialog"), `a filter inside @media slipped past the guard: ${found}`);
      assert.notDeepEqual([...new Set(found)], ["backdrop-filter: .basalt-chrome"]);
      await page.close();
    });
  });
}
