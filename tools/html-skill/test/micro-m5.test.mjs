// micro-details m5 in the HTML skill (DECISIONS 405, 409): the busy .btn's look (busy is not disabled, no press look while busy, the ring at once on a
// static aria-busy, an arc in forced colours). Held to React's micro-m5 test. Decided by the council (micro-details/m5/decision.md, Opus deciding); the
// implementation has not been reviewed. Synthetic data only. Basalt.wait, toast.promise and the toast's waiting action (cases 8 to 10) left with the
// wait and toast modules (the HTML skill audit, 29 Nov 2026: live-app parts are React's alone); a static aria-busy is what a page sets now.
//
// 11  Forced colours: the busy .btn's ring and .spinner are an arc, ButtonText on transparent sides, in both themes, held and under reduced motion.
// 12  A static aria-busy .btn shows the ring at once, with no press look and a progress cursor.
//
// Written while tests are paused (DECISIONS 330, 359): not run yet.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const BODY = `<main class="page stack">
  <h1>Pantry and builds</h1>
  <div class="cluster">
    <button class="btn" id="static" aria-busy="true"><span>Save</span></button>
    <span class="spinner" role="status" aria-label="Loading"></span>
  </div>
</main>
<!-- basalt:use spinner loops -->`;
const html = compose(`<title>m5</title>${BODY}`, { fonts: false }).html;

/** openHtml's page with Playwright's clock installed before the page loads, so every timer the page sets is on it. */
async function open({ scheme = "light", width = 1440, reducedMotion = "no-preference", forcedColors = "none", held = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: width === 390 ? 844 : 900 }, colorScheme: scheme, reducedMotion, forcedColors });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.clock.install({ time: 0 });
  await context.route("https://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("https://basalt.test/");
  if (held) await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
  return { page, context, errors };
}
const css = (page, sel, props, pseudo = null) => page.evaluate(([sel, props, pseudo]) => { const s = getComputedStyle(document.querySelector(sel), pseudo); return Object.fromEntries(props.map((p) => [p, s[p]])); }, [sel, props, pseudo]);

describe("12: a static aria-busy .btn", () => {
  test("no press look on a static aria-busy; the cursor is progress", async () => {
    const { page, context } = await open();
    try {
      // The pointer rests on the button until its hover has settled (a busy button keeps its hover), then presses at the same point: the settled
      // press is read against the settled hover, so only a press look could tell them apart. Transitions run in real time.
      const b = await page.locator("#static").boundingBox();
      await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
      await page.waitForTimeout(250);
      const hover = await css(page, "#static", ["transform", "backgroundColor", "boxShadow"]);
      await page.mouse.down();
      await page.waitForTimeout(250);
      const out = await css(page, "#static", ["transform", "backgroundColor", "boxShadow", "cursor"]);
      await page.mouse.up();
      assert.equal(out.transform, "none", "no scale");
      assert.equal(out.backgroundColor, hover.backgroundColor, "no colour step from the hover");
      assert.equal(out.boxShadow, hover.boxShadow, "the edge as hovered");
      assert.equal(out.cursor, "progress", "progress");
    } finally { await context.close(); }
  });

  test("12: a static aria-busy .btn shows the ring at once, its label hidden", async () => {
    const { page, context } = await open();
    try {
      const ring = await css(page, "#static", ["content", "borderTopStyle"], "::after");
      assert.notEqual(ring.content, "none");
      assert.equal(ring.borderTopStyle, "solid");
      assert.equal((await css(page, "#static > span", ["opacity"])).opacity, "0");
    } finally { await context.close(); }
  });
});

describe("11: forced colours draw the ring as an arc", () => {
  for (const scheme of ["light", "dark"]) {
    for (const [name, options] of [["running", {}], ["held", { held: true }], ["reduced motion", { reducedMotion: "reduce" }]]) {
      test(`${scheme}, ${name}: the busy .btn's ring and the .spinner are ButtonText on top and transparent on the other sides`, async () => {
        const { page, context } = await open({ scheme, forcedColors: "active", ...options });
        try {
          const system = await page.evaluate(() => { const p = document.createElement("p"); p.style.color = "ButtonText"; p.style.forcedColorAdjust = "none"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; });
          for (const [sel, pseudo] of [["#static", "::after"], [".spinner", null]]) {
            const s = await css(page, sel, ["borderTopColor", "borderRightColor", "borderBottomColor", "borderLeftColor", "forcedColorAdjust"], pseudo);
            assert.equal(s.forcedColorAdjust, "none", `${sel}: its own colours`);
            assert.equal(s.borderTopColor, system, `${sel}: the arc`);
            for (const side of ["borderRightColor", "borderBottomColor", "borderLeftColor"]) assert.equal(s[side], "rgba(0, 0, 0, 0)", `${sel}: ${side} transparent`);
          }
        } finally { await context.close(); }
      });
    }
  }
});
