// The HTML skill's menu: a group's label starts where the option text does (the owner, DECISIONS 500), past the check seat in a menu of checks, and at the
// row's text edge in a menu with no column. Written, not run (DECISIONS 359). Synthetic data only.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const menu = (rows) => `<main style="padding: 16px">
  <h1 class="visually-hidden">View</h1>
  <button class="btn" id="opener" popovertarget="m">View</button>
  <div class="panel float menu" popover id="m">
    <div role="group" aria-labelledby="cols"><div class="menu-group-label" id="cols">Columns</div>${rows}</div>
  </div>
</main>`;
const CHECKS = `<button class="menu-item" role="menuitemcheckbox" aria-checked="true"><span class="menu-check"><svg viewBox="0 0 16 16" width="16" height="16"></svg></span><span class="menu-item-label">Region</span></button>
  <button class="menu-item" role="menuitemcheckbox" aria-checked="false"><span class="menu-check"><svg viewBox="0 0 16 16" width="16" height="16"></svg></span><span class="menu-item-label">Status</span></button>`;
const PLAIN = `<button class="menu-item" role="menuitem"><span class="menu-item-label">Rename</span></button><button class="menu-item" role="menuitem"><span class="menu-item-label">Archive</span></button>`;

const starts = (page) => page.evaluate(() => {
  const text = (el) => { const r = document.createRange(); r.selectNodeContents(el); return Math.round(r.getBoundingClientRect().left); };
  return { label: text(document.querySelector(".menu-group-label")), option: text(document.querySelector(".menu-item-label")) };
});

describe("a menu's group label starts on the option text's line (DECISIONS 500)", () => {
  for (const [name, rows] of [["past the check seat", CHECKS], ["at the row's text edge with no column", PLAIN]]) {
    for (const width of [1440, 390]) {
      test(`${name}, at ${width}`, async () => {
        const { page, context, errors } = await openHtml(browser, compose(menu(rows)).html, { width });
        await page.click("#opener");
        await page.waitForTimeout(300);
        const m = await starts(page);
        assert.equal(m.label, m.option);
        assert.deepEqual(errors, []);
        await context.close();
      });
    }
  }
});
