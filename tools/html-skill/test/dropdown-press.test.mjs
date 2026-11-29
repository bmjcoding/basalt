// The dropdowns' press in the HTML skill (DECISIONS 476, from the owner's B in 472 and no press colour on touch in 474; dropdown-press/decision.md): a
// dropdown's opener (a menu's opener in either form, the theme menu's button, the filter trigger, the combobox caret, the palette's button, a ghost menu
// opener in the bar) shows, held, exactly what it shows unheld: its hover under a hovering pointer, else its rest. The first press is covered: the script
// marks every invoker of a .menu with aria-haspopup="menu" at init, and the CSS also knows the documented form (a popovertarget button followed by its
// .menu) with no script. Controls that are not dropdown openers keep their press. Composed pages in Chromium, both themes, standard and more contrast.
// Synthetic data (a ferry timetable and a seed library).
// Tests are paused (DECISIONS 359): written with the batch, not run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const html = (body) => compose(`<title>dropdown press</title>${body}`, { fonts: false }).html;
const PROPS = ["background-color", "color", "box-shadow"];
const style = (p, selector) => p.evaluate(([s, k]) => { const cs = getComputedStyle(document.querySelector(s)); return Object.fromEntries(k.map((n) => [n, cs.getPropertyValue(n)])); }, [selector, PROPS]);
const frames = (p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
/** Two frames, then every finite transition and animation finishes: a colour step is 100ms, and a read mid-way compares two moving values. */
const settle = async (p) => { await frames(p); await p.evaluate(() => Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {})))); };

/** Forces pseudo-classes on an element through CDP (an empty list clears them). */
async function force(p, selector, classes) {
  const cdp = await p.context().newCDPSession(p);
  await cdp.send("DOM.enable"); await cdp.send("CSS.enable");
  const { root } = await cdp.send("DOM.getDocument");
  const { nodeId } = await cdp.send("DOM.querySelector", { nodeId: root.nodeId, selector });
  await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: classes });
  await settle(p);
  return async () => { await cdp.send("CSS.forcePseudoState", { nodeId, forcedPseudoClasses: [] }); await cdp.detach(); await settle(p); };
}
/** The element's paint unheld and held, in the same hover state: hovered (forced :hover, a pointer that hovers) or not. */
async function heldAndUnheld(p, selector, hovered) {
  let clear = hovered ? await force(p, selector, ["hover"]) : async () => {};
  const unheld = await style(p, selector);
  await clear();
  clear = await force(p, selector, hovered ? ["hover", "active"] : ["active"]);
  const held = await style(p, selector);
  await clear();
  return { unheld, held };
}
/** A real first press: the mouse moves onto the element and goes down, nothing has opened before, and the read is before release. */
async function firstPress(p, selector) {
  const box = await p.locator(selector).first().boundingBox();
  // Near the start edge, on the label: a value that can peek raises its plate under a pointer, which would take the hover off the opener.
  await p.mouse.move(box.x + Math.min(14, box.width / 2), box.y + box.height / 2);
  await settle(p);
  const hover = await style(p, selector);
  await p.mouse.down();
  await settle(p);
  const held = await style(p, selector);
  await p.mouse.up();
  await p.keyboard.press("Escape");
  await p.mouse.move(0, 0);
  await settle(p);
  return { hover, held };
}

// The menu #far is not its opener's next sibling, so only the script's init-time mark covers its first press. #near is the documented form.
const MENU = (id) => `<div class="panel float menu" popover id="${id}"><button class="menu-item" role="menuitem"><span class="menu-item-label">Duplicate</span></button></div>`;
const OPTIONS = ["Passed", "Failed", "Skipped", "Queued", "Running", "Cancelled", "Timed out"].map((v) => `<label><input type="checkbox" value="${v.toLowerCase()}"> ${v}</label>`).join("");
const BODY = `<header class="topbar"><div class="topbar-inner"><a class="brand" href="/" aria-label="Ferry home">Ferry</a><span class="spacer"></span>
    <button class="btn" data-variant="ghost" id="bar-opener" popovertarget="bar-menu">Sailings</button>${MENU("bar-menu")}
    <button class="btn" data-variant="ghost" id="bar-plain">Fares</button>
  </div></header>
  <main class="page"><div class="stack" style="width: 560px">
    <div class="cluster"><button class="btn" id="far-opener" popovertarget="far">Options</button><span>Timetable</span></div>
    <div class="cluster"><button class="btn" id="near-opener" popovertarget="near">Sort</button>${MENU("near")}</div>
    <div class="cluster"><button class="btn" data-variant="ghost" data-icon-only data-theme-menu popovertarget="theme-menu" aria-label="Theme: System"></button>
      <div class="panel float menu" popover id="theme-menu" aria-label="Theme"><div role="group" aria-label="Theme">
        <button class="menu-item" role="menuitemradio" aria-checked="true" data-value="system"><span class="menu-item-label">System</span></button>
        <button class="menu-item" role="menuitemradio" aria-checked="false" data-value="light"><span class="menu-item-label">Light</span></button>
        <button class="menu-item" role="menuitemradio" aria-checked="false" data-value="dark"><span class="menu-item-label">Dark</span></button>
      </div></div></div>
    <div class="filter" data-label="Status" id="status">${OPTIONS}</div>
    <div class="field"><label for="pier">Pier</label><div class="combobox" data-empty="No piers match."><input class="input" id="pier" placeholder="Search piers…"><ul><li data-value="n">North pier</li><li data-value="s">South pier</li></ul></div></div>
    <button class="btn" data-open-palette id="palette-opener">Search</button>
    <button class="btn" id="plain">Order seeds</button>
    <button class="btn" id="pop-opener" popovertarget="pop">Why late</button><div class="panel float popover" popover id="pop"><p>Tides.</p></div>
    <button class="btn" id="pop-hide" popovertarget="near" popovertargetaction="hide">Hide the sort menu</button>
    <button class="btn" id="dialog-opener" data-dialog-open="#d">Rename…</button><dialog class="panel float modal" id="d"><p>Rename</p><button class="btn" data-dialog-close>Close</button></dialog>
    <button class="btn" id="author" popovertarget="far" aria-haspopup="true">Also options</button>
    <button class="btn" id="command" commandfor="far" command="toggle-popover">Options by command</button>
  </div></main>
  ${MENU("far")}`;

const OPENERS = ["#far-opener", "#near-opener", "[data-theme-menu]", "#status .filter-trigger", ".combobox-trigger", "#palette-opener", "#bar-opener"];
const STEPPERS = ["#plain", "#pop-opener", "#pop-hide", "#dialog-opener"];

describe("the skill marks every menu's opener at init (DECISIONS 476)", () => {
  test("after init every invoker of a .menu has aria-haspopup=\"menu\"; an author's own value is kept; a hide button and a plain popover's invoker are not marked", async () => {
    const { page: p, context } = await openHtml(browser, html(BODY));
    const has = (sel) => p.locator(sel).getAttribute("aria-haspopup");
    for (const sel of ["#far-opener", "#near-opener", "#bar-opener", "#command"]) assert.equal(await has(sel), "menu", sel);
    assert.equal(await has("#author"), "true", "an author's own value is kept");
    assert.equal(await has("#pop-hide"), null, "a hide button is not an opener");
    assert.equal(await has("#pop-opener"), null, "a plain popover's invoker is not marked before it opens");
    await context.close();
  });
});

for (const scheme of ["dark", "light"]) {
  for (const contrast of ["no-preference", "more"]) {
    describe(`the dropdowns' press (${scheme}, contrast ${contrast})`, () => {
      test("held, each opener shows what it shows unheld, hovered (a fine pointer) and not (touch)", async () => {
        for (const touch of [false, true]) {
          const { page: p, context } = await openHtml(browser, html(BODY), { scheme, touch, width: touch ? 390 : 1440 });
          await p.emulateMedia({ contrast });
          for (const sel of OPENERS) {
            if (!(await p.locator(sel).first().isVisible())) continue;
            for (const hovered of touch ? [false] : [false, true]) {
              const { unheld, held } = await heldAndUnheld(p, sel, hovered);
              assert.deepEqual(held, unheld, `${sel} (${touch ? "touch" : "fine"}, ${hovered ? "hovered" : "not hovered"}): held equals unheld`);
            }
          }
          await context.close();
        }
      });

      test("a fresh page's first press of a menu opener paints its hover, never a press: the far form (the script's mark), the near form with its mark taken off (the CSS net), the theme menu, the empty filter, the caret, the palette's button and the bar's ghost", async () => {
        const { page: p, context } = await openHtml(browser, html(BODY), { scheme });
        await p.emulateMedia({ contrast });
        await p.locator("#near-opener").evaluate((el) => el.removeAttribute("aria-haspopup"));
        for (const sel of OPENERS) {
          const { hover, held } = await firstPress(p, sel);
          assert.deepEqual(held, hover, `${sel}: the first press paints its hover`);
        }
        await context.close();
      });

      test("controls that are not dropdown openers keep their press: a plain .btn, a plain popover's invoker, a hide button, a dialog's opener, and the bar's plain ghost", async () => {
        const { page: p, context } = await openHtml(browser, html(BODY), { scheme });
        await p.emulateMedia({ contrast });
        for (const sel of [...STEPPERS, "#bar-plain"]) {
          const { unheld, held } = await heldAndUnheld(p, sel, true);
          assert.notEqual(held["background-color"], unheld["background-color"], `${sel} still steps`);
        }
        await context.close();
      });

      test("on touch the bar's ghost menu opener takes no wash and keeps secondary ink; the plain ghost beside it takes primary ink on its wash", async () => {
        const { page: p, context } = await openHtml(browser, html(BODY), { scheme, touch: true, width: 390 });
        await p.emulateMedia({ contrast });
        const ink = (name) => p.evaluate((n) => { const d = document.createElement("div"); d.style.color = `var(${n})`; document.body.append(d); const c = getComputedStyle(d).color; d.remove(); return c; }, name);
        const opener = await heldAndUnheld(p, "#bar-opener", false);
        assert.deepEqual(opener.held, opener.unheld);
        assert.equal(opener.held.color, await ink("--basalt-text-secondary"));
        const plain = await heldAndUnheld(p, "#bar-plain", false);
        assert.equal(plain.held.color, await ink("--basalt-text-primary"));
        assert.notEqual(plain.held["background-color"], plain.unheld["background-color"]);
        await context.close();
      });
    });
  }
}
