// The file drop's paperclip in forced colours (found by T10's proof after blocks H3 merged): the glyph keeps the system colour of the words beside it at
// rest, on hover, pressed and under a drag. Its lift to primary ink on hover and under a drag is an author colour and is written under
// `@media (forced-colors: none)`; outside forced colours nothing moves. FileInput's paperclip, which has no such lift, is checked beside it. Driven in Chromium
// against the built package. Synthetic data only. Written and not run: tests are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const BODY = `
function App() {
  const queue = B.useFileQueue();
  return <main><h1>Labels</h1>
    <div id="drop"><B.Field label="Label photos"><B.FileDrop queue={queue} /></B.Field></div>
    <div id="input"><B.Field label="Photo"><B.FileInput /></B.Field></div>
  </main>;
}
createRoot(document.getElementById("root")).render(<App />);`;

/** The glyph's computed colour beside the colour its face draws its words in. */
const colours = (page, cell) => page.evaluate((c) => {
  const root = document.querySelector(`#${c} .basalt-file-input`);
  const icon = root.querySelector(".basalt-icon");
  const face = icon.parentElement;
  return { icon: getComputedStyle(icon).color, face: getComputedStyle(face).color };
}, cell);

describe("the paperclip in forced colours", () => {
  for (const theme of ["dark", "light"]) {
    test(`FileDrop's and FileInput's paperclip is the face's system text colour at rest, on hover, pressed and under a drag (${theme})`, async () => {
      const { page, errors } = await fixturePage(browser, BODY, { theme, viewport: { width: 1000, height: 700 }, forcedColors: "active", colorScheme: theme });
      await settle(page);
      for (const cell of ["drop", "input"]) {
        const box = await page.locator(`#${cell} .basalt-file-input`).boundingBox();
        const at = { x: box.x + 12, y: box.y + box.height / 2 };
        const check = async (state) => {
          const { icon, face } = await colours(page, cell);
          assert.equal(icon, face, `${cell}, ${state}: the glyph (${icon}) is the face's system colour (${face})`);
        };
        await page.mouse.move(1, 1);
        await settle(page);
        await check("at rest");
        await page.mouse.move(at.x, at.y);
        await settle(page);
        await check("on hover");
        await page.mouse.down();
        await check("pressed");
        await page.mouse.up();
        await page.keyboard.press("Escape");
        await page.mouse.move(1, 1);
        await page.locator(`#${cell} .basalt-file-input`).evaluate((el) => el.setAttribute("data-drag", ""));
        await settle(page);
        await check("under a drag");
        await page.locator(`#${cell} .basalt-file-input`).evaluate((el) => el.removeAttribute("data-drag"));
      }
      assert.deepEqual(errors, []);
      await page.close();
    });
  }

  // The owner's picks (29 Nov, take B): the glyph is the plus, which the drag words replace (it has no drag lift now); this test holds the new look.
  test("outside forced colours FileDrop's plus is primary on hover, and under a drag it gives way to the words", async () => {
    const { page } = await fixturePage(browser, BODY, { theme: "dark", viewport: { width: 1000, height: 700 } });
    await settle(page);
    const primary = await page.evaluate(() => { const s = document.createElement("span"); s.style.color = "var(--basalt-text-primary)"; document.body.append(s); const v = getComputedStyle(s).color; s.remove(); return v; });
    const drop = page.locator("#drop .basalt-file-input");
    await drop.evaluate((el) => el.setAttribute("data-drag", ""));
    await settle(page);
    assert.equal(await page.locator("#drop .basalt-file-drop-plus").evaluate((el) => getComputedStyle(el).opacity), "0", "under a drag the plus is not shown");
    await drop.evaluate((el) => el.removeAttribute("data-drag"));
    const box = await drop.boundingBox();
    await page.mouse.move(box.x + 12, box.y + box.height / 2);
    await settle(page);
    assert.equal((await colours(page, "drop")).icon, primary, "on hover");
    await page.close();
  });
});

// Neon's review of PR 197: a disabled FileDrop's plus is an SVG inside a span, and FileInput's disabled rule colours every .basalt-icon in the box, so in
// forced colours the SVG itself is named GrayText; the box's border is GrayText too. Written and not run (DECISIONS 359).
describe("a disabled FileDrop in forced colours", () => {
  for (const theme of ["dark", "light"]) {
    test(`its plus is GrayText, as its border (${theme})`, async () => {
      const body = `function App() { const q = B.useFileQueue(); return <main><h1>Labels</h1><div id="off"><B.Field label="Label photos" description="Choose or drop label photos." disabled><B.FileDrop queue={q} /></B.Field></div></main>; } createRoot(document.getElementById("root")).render(<App />);`;
      const { page, errors } = await fixturePage(browser, body, { theme, viewport: { width: 1000, height: 700 }, forcedColors: "active", colorScheme: theme });
      await settle(page);
      const got = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "GrayText";
        document.body.append(probe);
        const gray = getComputedStyle(probe).color;
        probe.remove();
        const box = document.querySelector("#off .basalt-file-drop");
        return { gray, icon: getComputedStyle(box.querySelector(".basalt-file-drop-plus > .basalt-icon")).color, border: getComputedStyle(box).borderTopColor };
      });
      assert.equal(got.icon, got.gray, `the plus (${got.icon}) is GrayText (${got.gray})`);
      assert.equal(got.border, got.gray, "the border is GrayText");
      assert.deepEqual(errors, []);
      await page.close();
    });
  }
});
