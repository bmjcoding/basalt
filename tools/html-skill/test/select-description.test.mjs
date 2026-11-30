// The styled native picker's option description, read whole (the look port's red team, Astra's item 1). No plate can be mounted on a native option, so
// where React's Select cuts a row and its plate answers, the skill's option wraps: its label and its description, each in a track that grows. A short
// described row keeps its 54 (parity.test.mjs compares its visible geometry with React's); a long one, at a phone's width, shows every word. A group's
// heading starts on its options' words, past the check's seat, in both directions (Astra's item 2, DECISIONS 500).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const LONG = "A long description that names the only difference between two choices, with words enough to run past the picker at a phone's width";
const page = (dir) => compose(`<title>Select</title><main dir="${dir}" style="padding: 16px"><span class="select"><select class="input" id="r" aria-label="Region">
  <button><selectedcontent></selectedcontent></button>
  <optgroup label="Regions">
    <option value="n">North<span class="option-description">${LONG}</span></option>
    <option value="s">South<span class="option-description">Short</span></option>
  </optgroup>
</select></span></main>`, { fonts: false }).html;

const open = async (p) => {
  await p.locator("select#r").click();
  await p.waitForFunction(() => document.querySelector("select#r").matches(":open"));
  await p.waitForTimeout(300);
};

describe("the styled picker's option description", () => {
  for (const [width, touch] of [[390, true], [1440, false]]) {
    test(`at ${width}${touch ? " on touch" : ""}: a long description is whole and wraps in its own track; a short described row is 54 at least`, async () => {
      const { page: p, context, errors } = await openHtml(browser, page("ltr"), { width, touch });
      await open(p);
      const r = await p.evaluate(() => {
        const read = (value) => {
          const option = document.querySelector(`option[value=${value}]`);
          const desc = option.querySelector(".option-description");
          const s = getComputedStyle(desc);
          return { row: option.getBoundingClientRect().height, lines: Math.round(desc.getBoundingClientRect().height / parseFloat(s.lineHeight)), cut: desc.scrollWidth > desc.clientWidth + 1 || desc.scrollHeight > desc.clientHeight + 1, inside: desc.getBoundingClientRect().bottom <= option.getBoundingClientRect().bottom + 0.5 };
        };
        return { long: read("n"), short: read("s") };
      });
      assert.equal(r.long.cut, false, "no word of the long description is cut");
      assert.ok(r.long.inside, "the long description is inside its row");
      if (width === 390) assert.ok(r.long.lines >= 2, `it wraps at a phone's width (${r.long.lines} lines)`);
      assert.equal(r.short.lines, 1);
      assert.ok(r.short.row >= 54 - 0.5, `a short described row is ${r.short.row}`);
      assert.deepEqual(errors, []);
      await context.close();
    });
  }

  for (const dir of ["ltr", "rtl"]) {
    test(`a group's heading starts on its options' words (${dir})`, async () => {
      const { page: p, context } = await openHtml(browser, page(dir), { width: 1440 });
      await open(p);
      const r = await p.evaluate(() => {
        const group = document.querySelector("optgroup");
        const gs = getComputedStyle(group);
        const g = group.getBoundingClientRect();
        const label = document.querySelector("option[value=n]").firstChild;
        const range = document.createRange();
        range.selectNodeContents(label);
        const words = range.getBoundingClientRect();
        const rtl = gs.direction === "rtl";
        // Chromium draws the heading itself, half the group's font size in from its padding edge: where the heading starts, from the group's own box.
        const heading = rtl ? g.right - parseFloat(gs.paddingRight) - parseFloat(gs.fontSize) / 2 : g.left + parseFloat(gs.paddingLeft) + parseFloat(gs.fontSize) / 2;
        return { heading, words: rtl ? words.right : words.left };
      });
      assert.ok(Math.abs(r.heading - r.words) <= 1, `heading ${r.heading}, words ${r.words}`);
      await context.close();
    });
  }
});
