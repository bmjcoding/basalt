// The look port, M1 (DECISIONS 497): React's popup rows became the one popup row (a 32 plate in a 36 row, text space-2 in and from its glyph, plain
// keys, the command search a well), and the HTML skill keeps its shipped rows until its own port. parity.test.mjs compares only what still agrees; this
// file holds the skill's own shipped values for what the port staged, so they cannot drift unseen. Written, not run (DECISIONS 359). Synthetic data only.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const MENU = `<main style="padding: 16px"><h1 class="visually-hidden">Rows</h1>
  <button class="btn" id="b" popovertarget="m">Options</button>
  <div class="panel float menu" popover id="m">
    <button class="menu-item" role="menuitem"><i data-icon="Download"></i><span class="menu-item-label">Duplicate</span><span data-kbd="⌘ D"></span></button>
    <div role="group" aria-labelledby="g"><div class="menu-group-label" id="g">Sort by</div>
      <button class="menu-item" role="menuitemradio" aria-checked="true"><span class="menu-check"></span><span class="menu-item-label">Name</span></button></div>
  </div>
</main>`;

describe("the skill keeps its shipped popup rows until its own port (DECISIONS 497)", () => {
  for (const scheme of ["dark", "light"]) {
    test(`the menu: a 36 plate in a 40 row, text 12 in, 10 from its glyph, key chips, a group label past the column (${scheme})`, async () => {
      const { page, context, errors } = await openHtml(browser, compose(MENU, { fonts: false }).html, { scheme });
      await page.click("#b");
      await page.waitForTimeout(400);
      const m = await page.evaluate(() => {
        const row = document.querySelector(".menu-item");
        const s = getComputedStyle(row);
        const chip = document.querySelector(".menu-item .kbd");
        const label = (el) => { const r = document.createRange(); r.selectNodeContents(el); return Math.round(r.getBoundingClientRect().left); };
        return {
          row: row.getBoundingClientRect().height, plate: parseFloat(getComputedStyle(row, "::before").height), pad: s.paddingLeft, gap: s.columnGap,
          chip: chip ? [chip.getBoundingClientRect().height, getComputedStyle(chip).backgroundColor !== "rgba(0, 0, 0, 0)"] : null,
          heading: label(document.querySelector(".menu-group-label")), option: label(document.querySelectorAll(".menu-item-label")[1]),
        };
      });
      assert.deepEqual({ row: m.row, plate: m.plate, pad: m.pad, gap: m.gap }, { row: 40, plate: 36, pad: "12px", gap: "10px" });
      assert.deepEqual(m.chip, [20, true], "a key is a chip with its fill");
      assert.equal(m.heading, m.option, "the group label starts on the option text's line (DECISIONS 500)");
      assert.deepEqual(errors, []);
      await context.close();
    });

    test(`the palette: a 48 input band with a divider and 16px text, a 40 plate in a 44 row, text and glyph 12 apart, key chips (${scheme})`, async () => {
      const { page, context, errors } = await openHtml(browser, compose("<title>Rows</title><button class=\"btn\" data-open-palette>Open</button>", { fonts: false }).html, { scheme });
      await page.evaluate(() => window.Basalt.openPalette({ groups: [{ label: "Group", items: [{ label: "First", keys: ["Mod", "D"] }, { label: "Second" }] }] }));
      await page.locator(".palette .row").first().waitFor();
      const m = await page.evaluate(() => {
        const band = document.querySelector(".input-row");
        const row = document.querySelector(".palette .row");
        const chip = document.querySelector(".palette .row .kbd");
        return {
          band: [band.getBoundingClientRect().height, getComputedStyle(band).borderBottomWidth], input: getComputedStyle(band.querySelector("input")).fontSize,
          row: row.getBoundingClientRect().height, plate: parseFloat(getComputedStyle(row, "::before").height), pad: getComputedStyle(row).paddingLeft, gap: getComputedStyle(row).columnGap,
          chip: [chip.getBoundingClientRect().height, getComputedStyle(chip).backgroundColor !== "rgba(0, 0, 0, 0)"],
        };
      });
      assert.deepEqual(m, { band: [48, "1px"], input: "16px", row: 44, plate: 40, pad: "12px", gap: "12px", chip: [20, true] });
      assert.deepEqual(errors, []);
      await context.close();
    });
  }
});
