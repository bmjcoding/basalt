// CIMIP's re-vendor, stages 4 and 5, in the HTML skill (item 6): a `.menu-text` after a separator takes a group label's top room, as React's MenuText does.
// Synthetic data (a recipe box).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { settle } from "../../../packages/react/test/support.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

test(".menu-text after a separator sits as far below it as a group label does; under its label it keeps no top room", async () => {
  const body = `<button class="btn" popovertarget="m">Recipes</button><div class="panel float menu" popover id="m">
    <div role="group" aria-labelledby="g1"><div class="menu-group-label" id="g1">Bake</div><p class="menu-text" id="under">Timers start when the oven is ready.</p><button class="menu-item" role="menuitem"><span class="menu-item-label">Sourdough</span></button></div>
    <div class="menu-separator" role="separator" id="sep-1"></div>
    <div role="group" aria-labelledby="g2"><div class="menu-group-label" id="g2">Proof</div><button class="menu-item" role="menuitem"><span class="menu-item-label">Overnight</span></button></div>
    <div class="menu-separator" role="separator" id="sep-2"></div>
    <p class="menu-text" id="text">Doughs proofed past 18 hours are flagged.</p>
  </div>`;
  for (const scheme of ["dark", "light"]) {
    const { page, context } = await openHtml(browser, compose(`<title>gaps</title>${body}`, { fonts: false }).html, { scheme });
    await settle(page);
    await page.locator("[popovertarget=m]").click();
    await page.waitForSelector("#m:popover-open");
    const seen = await page.evaluate(() => {
      const box = (id) => document.getElementById(id).getBoundingClientRect();
      const pad = (id) => getComputedStyle(document.getElementById(id)).paddingTop;
      return { label: box("g2").top - box("sep-1").bottom, text: box("text").top - box("sep-2").bottom, labelPad: pad("g2"), textPad: pad("text"), under: pad("under") };
    });
    assert.ok(Math.abs(seen.text - seen.label) < 0.01, `${scheme}: the same gap after the line: ${JSON.stringify(seen)}`);
    assert.equal(seen.textPad, seen.labelPad);
    assert.equal(seen.textPad, "8px");
    assert.equal(seen.under, "0px", "under its group's label the line keeps no top room");
    await context.close();
  }
});
