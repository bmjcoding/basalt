// A press, a click, a double click or a drag that starts on a choice card, an option chip or a switch row never starts a text selection: the
// control is the target, as a native label is (DECISIONS 502, the owner's screenshot: a press on "paper" in a card's description left "pa"
// highlighted under the focus ring). The description is still the input's accessible description, and a selection the reader makes in the page's
// own words still works, including one that runs across a card. Synthetic data. Tests are paused (DECISIONS 359): written with the fix, not run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const OPTIONS = `[{ value: "s", label: "Small" }, { value: "m", label: "Medium" }]`;
const JSX = `<div style={{ display: "grid", gap: 24, padding: 24, width: 560 }}>
  <p id="prose">Wrapping is plain paper with no tag, and a note is printed on the slip.</p>
  <B.ChoiceCardGroup multiple aria-label="Add-ons">
    <B.ChoiceCard multiple value="wrap" title="Gift wrap" description="Plain paper, no tag" id="wrap">Ready the same day</B.ChoiceCard>
    <B.ChoiceCard multiple value="note" title="A note" description="Printed on the slip" />
  </B.ChoiceCardGroup>
  <B.OptionChips legend="Size" options={${OPTIONS}} />
  <B.SwitchRowGroup aria-label="Sources"><B.SwitchRow value="w" kind="Watch">Wrist sensor</B.SwitchRow></B.SwitchRowGroup>
  <p id="after">Pick-up is from the Station Road desk.</p>
</div>`;
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (theme) => {
  const { page } = await fixturePage(browser, render(JSX), { theme, standards: true, viewport: { width: 1000, height: 900 } });
  await settle(page);
  return page;
};
const selected = (page) => page.evaluate(() => String(getSelection()));
/** The centre of the words in `selector`'s first text node, from a range, so the press lands on a glyph and not on padding. */
const wordAt = (page, selector, word) => page.locator(selector).first().evaluate((el, w) => {
  const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const i = n.data.indexOf(w);
    if (i < 0) continue;
    const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + w.length);
    const b = r.getBoundingClientRect();
    return { x: b.left + b.width / 2, y: b.top + b.height / 2, left: b.left + 1, right: b.right - 1 };
  }
  throw new Error(`no "${w}" in ${el.outerHTML.slice(0, 80)}`);
}, word);

// Each control's own words: a card's title, description and body, a chip's label, a switch row's name and kind.
const TARGETS = [
  ["a choice card's description", ".basalt-choice-card-description", "paper"],
  ["a choice card's title", ".basalt-choice-card-title", "wrap"],
  ["a choice card's body", ".basalt-choice-card-body", "same"],
  ["an option chip's label", '.basalt-option-chip:has-text("Medium")', "Medium"],
  ["a switch row's name", ".basalt-switch-row-name", "sensor"],
  ["a switch row's kind", ".basalt-switch-row-kind", "Watch"],
];

for (const theme of ["dark", "light"]) {
  describe(`${theme}: no selection on a choice (DECISIONS 502)`, () => {
    for (const [name, selector, word] of TARGETS) {
      test(`${name}: a press, a double click, a triple click and a drag paint no selection`, async () => {
        const page = await open(theme);
        const at = await wordAt(page, selector, word);
        // A press held, then released.
        await page.mouse.move(at.x, at.y); await page.mouse.down();
        assert.equal(await selected(page), "", `${name}: held, nothing is selected`);
        await page.mouse.up();
        assert.equal(await selected(page), "", `${name}: released`);
        // A double click selects a word in text; here it selects nothing (and toggles twice).
        await page.mouse.dblclick(at.x, at.y);
        assert.equal(await selected(page), "", `${name}: a double click`);
        await page.mouse.click(at.x, at.y, { clickCount: 3 });
        assert.equal(await selected(page), "", `${name}: a triple click`);
        // A drag across the word.
        await page.mouse.move(at.left, at.y); await page.mouse.down(); await page.mouse.move(at.right, at.y, { steps: 8 }); await page.mouse.up();
        assert.equal(await selected(page), "", `${name}: a drag across "${word}"`);
        await page.close();
      });
    }

    test("the description is still the card's accessible description, and the title its name", async () => {
      const page = await open(theme);
      const cdp = await page.context().newCDPSession(page);
      const { nodes } = await cdp.send("Accessibility.getFullAXTree");
      const box = nodes.find((n) => n.role?.value === "checkbox" && n.name?.value === "Gift wrap");
      assert.ok(box, "the card's input is a checkbox named by its title");
      assert.equal(box.description?.value, "Plain paper, no tag", "and described by its description");
      await cdp.detach();
      await page.close();
    });

    test("a selection the reader makes in the page's words still works, and one dragged across a card holds the page's words", async () => {
      const page = await open(theme);
      const a = await wordAt(page, "#prose", "plain");
      await page.mouse.dblclick(a.x, a.y);
      assert.equal((await selected(page)).trim(), "plain", "a double click selects a word in prose");
      const from = await wordAt(page, "#prose", "Wrapping"), to = await wordAt(page, "#after", "desk");
      await page.mouse.move(from.left, from.y); await page.mouse.down(); await page.mouse.move(to.right, to.y, { steps: 12 }); await page.mouse.up();
      const text = await selected(page);
      assert.match(text, /Wrapping is plain paper/, "the selection starts in the prose");
      assert.match(text, /Station Road desk/, "and reaches the words after the controls");
      assert.equal(await page.locator("#wrap").evaluate((el) => el.checked), false, "a drag that starts outside chooses nothing");
      await page.close();
    });
  });
}
