// Take A′ PR 1 in the HTML skill (the a2 council's decision, Astra's review of 95dd7b9b, the decider's filter-trigger ruling): the default .btn on its plate in
// combined states (hover never beats a ring, a disabled latched .btn and a fieldset's disabled .btn draw disabled, the latched rule keeps the disabled
// more-contrast edge), a pointer press on an outline paints the selected wash, and a filter trigger with values chosen takes the latched .btn's press fill.
// Synthetic data. Written while tests are paused (DECISIONS 330, 359): not run yet.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const BODY = `<main class="page stack">
  <div class="cluster">
    <button class="btn" id="rest">Export album</button>
    <button class="btn" id="ring" aria-busy="true"><span>Export album</span></button>
    <button class="btn" id="on" aria-pressed="true"><span class="btn-check" aria-hidden="true"></span><span>Hold parcels</span></button>
    <button class="btn" id="off-on" aria-pressed="true" disabled><span class="btn-check" aria-hidden="true"></span><span>Hold parcels</span></button>
    <button class="btn" id="aria-off-on" aria-pressed="true" aria-disabled="true"><span class="btn-check" aria-hidden="true"></span><span>Hold parcels</span></button>
    <button class="btn" id="outline" data-variant="outline">Back to cart</button>
    <button class="btn" id="on-ring" aria-pressed="true" aria-busy="true"><span class="btn-check" aria-hidden="true"></span><span>Hold parcels</span></button>
    <button class="btn" id="ghost-on-ring" data-variant="ghost" aria-pressed="true" aria-busy="true"><span class="btn-check" aria-hidden="true"></span><span>Hold parcels</span></button>
  </div>
  <fieldset disabled style="border: 0; padding: 0; margin: 0"><button class="btn" id="fs">Print label</button><button class="btn" id="fs-on" aria-pressed="true"><span class="btn-check" aria-hidden="true"></span><span>Hold</span></button></fieldset>
  <div class="filter" data-toolbar data-label="Carrier" id="carrier">
    <label><input type="checkbox" value="a" checked> Courier</label><label><input type="checkbox" value="b" checked> Post</label><label><input type="checkbox" value="c"> Freight</label>
  </div>
  <div class="filter" data-toolbar data-label="Region" id="region">
    <label><input type="checkbox" value="n"> North</label><label><input type="checkbox" value="s"> South</label>
  </div>
</main>`;

const page = async (scheme, extra = {}) => {
  const { html } = compose(`<title>A′ buttons</title>${BODY}`, { fonts: false });
  const opened = await openHtml(browser, html, { scheme, ...extra });
  if (extra.contrast) await opened.page.emulateMedia({ contrast: extra.contrast });
  if (extra.forcedColors) await opened.page.emulateMedia({ forcedColors: extra.forcedColors });
  return opened;
};
const settle = (p) => p.evaluate(async () => { await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))); await Promise.all(document.getAnimations().filter((a) => a.effect?.getComputedTiming().iterations !== Infinity).map((a) => a.finished.catch(() => {}))); });
const painted = (p, sel) => p.locator(sel).first().evaluate((n) => { const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d"); x.fillStyle = getComputedStyle(n).backgroundColor; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].join(","); });
const probe = (p, css, prop = "color") => p.evaluate(([css, prop]) => { const i = document.createElement("i"); i.style[prop] = css; document.body.append(i); const v = getComputedStyle(i)[prop]; i.remove(); return v; }, [css, prop]);
const shadow = (p, sel) => p.locator(sel).first().evaluate((n) => getComputedStyle(n).boxShadow);

describe("A′ PR 1, the skill's .btn in combined states", () => {
  for (const scheme of ["dark", "light"]) {
    test(`${scheme}: hover never beats a ring: a hovered aria-busy .btn keeps its resting fill (and under more contrast its resting edge)`, async () => {
      for (const contrast of ["no-preference", "more"]) {
        const { page: p, context } = await page(scheme, { contrast });
        await p.locator("#ring").hover();
        await settle(p);
        assert.equal(await painted(p, "#ring"), await painted(p, "#rest"), `${contrast}: the resting fill`);
        if (contrast === "more") assert.ok(!(await shadow(p, "#ring")).includes(await probe(p, "var(--basalt-border-hover)")), "never the hover edge");
        await context.close();
      }
    });

    test(`${scheme}: a disabled latched .btn (disabled, aria-disabled or a fieldset's) draws disabled, never the press fill, and keeps the disabled more-contrast edge`, async () => {
      for (const contrast of ["no-preference", "more"]) {
        const { page: p, context } = await page(scheme, { contrast });
        const on = await painted(p, "#on");
        const half = await probe(p, "color-mix(in oklch, var(--basalt-border-hairline) 50%, transparent)");
        for (const id of ["#off-on", "#aria-off-on", "#fs-on"]) {
          assert.notEqual(await painted(p, id), on, `${contrast} ${id}: never the press fill`);
          assert.equal(await p.locator(id).evaluate((n) => getComputedStyle(n).color), await probe(p, "var(--basalt-text-disabled)"), `${contrast} ${id}: disabled ink`);
          if (contrast === "more") assert.ok((await shadow(p, id)).includes(half), `${id}: the disabled edge survives the latched rule (${await shadow(p, id)})`);
        }
        await context.close();
      }
    });

    test(`${scheme}: a .btn disabled by a native fieldset is the hover wash with disabled ink and takes no hover`, async () => {
      const { page: p, context } = await page(scheme);
      const wash = await probe(p, "var(--basalt-state-hover)", "backgroundColor");
      assert.equal(await p.locator("#fs").evaluate((n) => getComputedStyle(n).backgroundColor), wash);
      assert.equal(await p.locator("#fs").evaluate((n) => getComputedStyle(n).color), await probe(p, "var(--basalt-text-disabled)"));
      const before = await painted(p, "#fs");
      await p.locator("#fs").hover({ force: true });
      await settle(p);
      assert.equal(await painted(p, "#fs"), before);
      await context.close();
    });

    test(`${scheme}: a pointer press on an outline paints the selected wash, with the border-hover edge`, async () => {
      const { page: p, context } = await page(scheme);
      await p.locator("#outline").hover();
      await p.mouse.down();
      await settle(p);
      assert.equal(await p.locator("#outline").evaluate((n) => getComputedStyle(n).backgroundColor), await probe(p, "var(--basalt-state-selected)", "backgroundColor"));
      assert.ok((await shadow(p, "#outline")).includes(await probe(p, "var(--basalt-border-hover)")));
      await p.mouse.up();
      await context.close();
    });

    test(`${scheme}: a filter trigger with values chosen is the latched .btn's press fill at rest, hovered and pressed, never aria-pressed; without values a resting .btn; under more contrast border-hover`, async () => {
      for (const contrast of ["no-preference", "more"]) {
        const { page: p, context } = await page(scheme, { contrast });
        const on = "#carrier .filter-trigger";
        assert.equal(await p.locator(on).getAttribute("data-active"), "");
        assert.equal(await p.locator(on).getAttribute("aria-pressed"), null);
        const latched = await painted(p, "#on");
        assert.equal(await painted(p, on), latched, `${contrast}: rest`);
        assert.equal(await painted(p, "#region .filter-trigger"), await painted(p, "#rest"), `${contrast}: nothing chosen is a resting .btn`);
        await p.locator(on).hover();
        await settle(p);
        assert.equal(await painted(p, on), latched, `${contrast}: hovered`);
        await p.mouse.down();
        await settle(p);
        assert.equal(await painted(p, on), latched, `${contrast}: pressed`);
        await p.mouse.up();
        await p.keyboard.press("Escape");
        if (contrast === "more") assert.ok((await shadow(p, on)).includes(await probe(p, "var(--basalt-border-hover)")), "more contrast: border-hover");
        await context.close();
      }
    });
  }

  for (const scheme of ["dark", "light"]) {
    test(`${scheme}: a latched .btn showing its ring (a static aria-busy) keeps its resting fill and edge and aria-pressed (Astra's re-review)`, async () => {
      for (const contrast of ["no-preference", "more"]) {
        const { page: p, context } = await page(scheme, { contrast });
        assert.equal(await p.locator("#on-ring").getAttribute("aria-pressed"), "true");
        assert.equal(await painted(p, "#on-ring"), await painted(p, "#rest"), `${contrast}: the resting plate`);
        assert.notEqual(await painted(p, "#on-ring"), await painted(p, "#on"), `${contrast}: never the press fill while ringed`);
        assert.equal(await p.locator("#ghost-on-ring").evaluate((n) => getComputedStyle(n).backgroundColor), "rgba(0, 0, 0, 0)", `${contrast}: a ringed latched ghost has no fill`);
        if (contrast === "more") {
          const edge = await shadow(p, "#on-ring");
          assert.ok(edge.includes(await probe(p, "var(--basalt-border-hairline)")), `more contrast: the resting edge (${edge})`);
          assert.ok(!edge.includes(await probe(p, "var(--basalt-border-hover)")), "never the latched edge");
        }
        await context.close();
      }
    });
  }
});
