// micro-e7 in the HTML skill (DECISIONS 405, audit rows C2 and M4): engineering that restores what Basalt's docs already promise, held to React.
// C2 (the toast's swipe) left with the toast module (the HTML skill audit, 29 Nov 2026).
// M4: a tooltip opened within the grace of another's close is there at once (a zero transition), while one opened after the wait keeps the normal
// entrance and the hover bridge, and its exit is the ordinary 0.75 ease-in. Synthetic data in two unlike domains (a recipe box and a build server). Written while tests are paused (DECISIONS
// 359): not yet run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { freezeAnimations } from "../../../packages/react/test/support.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const BODY = `<main class="page stack">
  <h1>Kitchen and builds</h1>
  <div class="cluster">
    <button class="btn" id="tip-a" data-tooltip="Add a recipe">Add</button>
    <button class="btn" id="tip-b" data-tooltip="Retry the build">Retry</button>
    <button class="btn" id="plain">Plain</button>
  </div>
</main>`;
const html = compose(`<title>e7</title>${BODY}`, { fonts: false }).html;
const rect = (page, sel) => page.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { left: r.left, top: r.top, width: r.width, height: r.height }; }, sel);

describe("the skill's tooltip grace reopen is instant (M4)", () => {
  const shown = (page) => page.evaluate(() => document.getElementById("bh-tooltip")?.matches(":popover-open") ?? false);
  const timing = (page) => page.evaluate(() => { const t = document.getElementById("bh-tooltip"); const c = getComputedStyle(t); return { instant: t.hasAttribute("data-instant"), duration: c.transitionDuration, opacity: c.opacity, transform: c.transform }; });

  test("after the 600ms wait it enters over duration-base; reopened within the 400ms grace it is there at once, with no entrance", async () => {
    const { page, context } = await openHtml(browser, html, { scheme: "dark", width: 1440 });
    const clock = await freezeAnimations(page);
    await page.hover("#tip-a");
    await clock.advance(500);
    assert.equal(await shown(page), false, "the configured wait holds");
    await clock.advance(120);
    const first = await timing(page);
    assert.equal(first.instant, false);
    assert.ok(first.duration.split(",").every((d) => parseFloat(d) > 0), `the normal entrance runs (${first.duration})`);
    await clock.advance(400);
    await page.mouse.move(5, 600);
    await clock.advance(50);
    assert.equal(await shown(page), false);
    // Within the grace: no wait, and no entrance either.
    await page.hover("#tip-b");
    await clock.advance(0);
    assert.equal(await shown(page), true, "no wait within the grace");
    const again = await timing(page);
    assert.equal(again.instant, true);
    assert.ok(again.duration.split(",").every((d) => parseFloat(d) === 0), `the reopen is a zero transition, not ${again.duration}`);
    assert.equal(again.opacity, "1");
    assert.equal(again.transform, "none");
    // The hover bridge still holds it: onto the tooltip and it stays.
    const tip = await rect(page, "#bh-tooltip");
    await page.mouse.move(tip.left + tip.width / 2, tip.top + tip.height / 2);
    await clock.advance(100);
    assert.equal(await shown(page), true);
    // Leaving it closes it with the ordinary exit, 0.75 of duration-base (112.5ms) on ease-in: data-instant stays on the closed tooltip, and
    // the zero is the open state's alone (fix pass 1).
    await page.mouse.move(5, 600);
    await clock.advance(0);
    assert.equal(await shown(page), false);
    const exit = await page.evaluate(() => {
      const t = document.getElementById("bh-tooltip"); const c = getComputedStyle(t);
      const probe = document.createElement("div"); probe.style.transitionTimingFunction = "var(--basalt-ease-in)"; document.body.append(probe);
      const easeIn = getComputedStyle(probe).transitionTimingFunction; probe.remove();
      return { instant: t.hasAttribute("data-instant"), duration: c.transitionDuration, timing: c.transitionTimingFunction, easeIn };
    });
    assert.equal(exit.instant, true, "the attribute is still there, so the open-only rule is what keeps the exit");
    assert.ok(exit.duration.split(",").every((d) => Math.abs(parseFloat(d) * 1000 - 112.5) < 0.01), `the exit is 112.5ms, not ${exit.duration}`);
    assert.ok(exit.timing.split(/,(?![^(]*\))/).every((f) => f.trim() === exit.easeIn), `the exit eases in (${exit.timing})`);
    await clock.thaw();
    await context.close();
  });

  test("past the grace, the wait and the normal entrance come back", async () => {
    const { page, context } = await openHtml(browser, html, { scheme: "light", width: 1440 });
    const clock = await freezeAnimations(page);
    await page.hover("#tip-a");
    await clock.advance(700);
    await page.mouse.move(5, 600);
    await clock.advance(500);
    await page.hover("#tip-b");
    await clock.advance(300);
    assert.equal(await shown(page), false, "the wait again");
    await clock.advance(400);
    const t = await timing(page);
    assert.equal(t.instant, false);
    assert.ok(t.duration.split(",").every((d) => parseFloat(d) > 0));
    await clock.thaw();
    await context.close();
  });
});
