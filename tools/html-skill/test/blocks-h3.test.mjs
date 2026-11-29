// The HTML skill's part of blocks H3 (Fable's decision, revised after final positions): the forms module's file field takes React's drag edge, 2px of primary
// ink inside over the hover wash, and in forced colours a real 2px ButtonText border with the inline padding a hairline less, so nothing moves. React's own
// FileInput and FileDrop are proved in packages/react/test/blocks-h3.test.mjs. Synthetic data only (an incident desk). Written and not run: tests are paused
// (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const html = compose(`<main id="main" style="padding: 16px"><h1 class="visually-hidden">Report an incident</h1>
  <div class="field"><label for="photo">Photograph</label><span class="file-field"><input type="file" id="photo" name="photo"></span></div>
</main>`).html;

describe("the skill's file field under a drag", () => {
  const frame = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));
  for (const theme of ["dark", "light"]) {
    // The owner's picks (29 Nov, V1) replaced H3's 2px primary edge with the quiet dash: this test holds the new look.
    test(`under a drag the hairline is transparent and the dash ring shows (1px, 4 on 3, the resting edge's ink), invalid or not (${theme})`, async () => {
      const { page } = await openHtml(browser, html, { scheme: theme });
      const ink = await page.evaluate(() => { const s = document.createElement("span"); s.style.color = "var(--basalt-border-field)"; document.body.append(s); const v = getComputedStyle(s).color; s.remove(); return v; });
      for (const invalid of [false, true]) {
        if (invalid) await page.locator("#photo").evaluate((el) => el.setAttribute("aria-invalid", "true"));
        await page.locator(".file-field").evaluate((el) => el.setAttribute("data-drag", ""));
        await page.waitForTimeout(250);
        await frame(page);
        const got = await page.locator(".file-field").evaluate((el) => { const r = el.querySelector(":scope > .file-field-ring"); const e = r.querySelector("rect"); const cs = getComputedStyle(e); return { shadow: getComputedStyle(el).boxShadow, ring: getComputedStyle(r).opacity, width: cs.strokeWidth, dash: cs.strokeDasharray, stroke: cs.stroke }; });
        assert.match(got.shadow, /rgba\(0, 0, 0, 0\) 0px 0px 0px 1px inset/, `the hairline is transparent${invalid ? " over the danger one" : ""}`);
        assert.equal(got.ring, "1");
        assert.equal(got.width, "1px");
        assert.equal(got.dash, "4px, 3px");
        if (!invalid) assert.equal(got.stroke, ink);
      }
      await page.close();
    });
  }

  test("in forced colours a drag is a 2px dashed ButtonText border, with no ring, and the glyph does not move", async () => {
    const { page } = await openHtml(browser, html);
    await page.emulateMedia({ forcedColors: "active" });
    const glyph = () => page.locator(".file-field-face > svg").boundingBox();
    const before = await glyph();
    await page.locator(".file-field").evaluate((el) => el.setAttribute("data-drag", ""));
    await frame(page);
    assert.equal(await page.locator(".file-field").evaluate((el) => getComputedStyle(el).borderTopWidth), "2px");
    assert.equal(await page.locator(".file-field").evaluate((el) => getComputedStyle(el).borderTopStyle), "dashed");
    assert.equal(await page.locator(".file-field-ring").evaluate((el) => getComputedStyle(el).display), "none");
    const after = await glyph();
    assert.ok(Math.abs(after.x - before.x) < 0.01 && Math.abs(after.y - before.y) < 0.01, "nothing moves");
    await page.close();
  });
});
