// No selection on a choice, in the skill (DECISIONS 502, as React's choice-no-selection test). The skill draws no choice card, option chip or switch
// row (React's alone); its choices are the choice label (`.choice`) and the filter's chips (`.chip`), both user-select none already. This pins it: a
// press, a double click or a drag on a choice's words paints no selection, and the page's own words still select. Synthetic data. Tests are paused
// (DECISIONS 359): written, not run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const html = compose(`<title>no selection on a choice</title>
<main style="display: grid; gap: 24px; padding: 24px; width: 560px">
  <p id="prose">Wrapping is plain paper with no tag.</p>
  <label class="choice"><input type="checkbox" id="cb"> Heirloom seed only</label>
  <div class="filter" data-label="Format">
    <label><input type="checkbox" value="print"> Printed copy</label>
    <label><input type="checkbox" value="audio"> Audio book</label>
  </div>
  <p id="after">Pick-up is from the Station Road desk.</p>
</main>`, { fonts: false }).html;

const selected = (page) => page.evaluate(() => String(getSelection()));
const wordAt = (page, selector, word) => page.locator(selector).first().evaluate((el, w) => {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const i = n.data.indexOf(w);
    if (i < 0) continue;
    const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length);
    const b = r.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, left: b.left + 1, right: b.right - 1 };
  }
  throw new Error(`no "${w}"`);
}, word);

for (const scheme of ["dark", "light"]) {
  describe(`${scheme}: no selection on a choice (DECISIONS 502)`, () => {
    for (const [name, selector, word] of [["a choice label", ".choice", "Heirloom"], ["a filter chip", ".chip", "Printed"]]) {
      test(`${name}: a press, a double click and a drag paint no selection`, async () => {
        const { page, context } = await openHtml(browser, html, { scheme });
        const at = await wordAt(page, selector, word);
        await page.mouse.move(at.x, at.y); await page.mouse.down();
        assert.equal(await selected(page), "", `${name}: held`);
        await page.mouse.up();
        await page.mouse.dblclick(at.x, at.y);
        assert.equal(await selected(page), "", `${name}: a double click`);
        await page.mouse.move(at.left, at.y); await page.mouse.down(); await page.mouse.move(at.right, at.y, { steps: 8 }); await page.mouse.up();
        assert.equal(await selected(page), "", `${name}: a drag`);
        await context.close();
      });
    }
    test("the page's own words still select", async () => {
      const { page, context } = await openHtml(browser, html, { scheme });
      const a = await wordAt(page, "#prose", "plain");
      await page.mouse.dblclick(a.x, a.y);
      assert.equal((await selected(page)).trim(), "plain");
      const from = await wordAt(page, "#prose", "Wrapping"), to = await wordAt(page, "#after", "desk");
      await page.mouse.move(from.left, from.y); await page.mouse.down(); await page.mouse.move(to.right, to.y, { steps: 12 }); await page.mouse.up();
      assert.match(await selected(page), /Wrapping is plain paper[\s\S]*Station Road desk/);
      await context.close();
    });
  });
}
