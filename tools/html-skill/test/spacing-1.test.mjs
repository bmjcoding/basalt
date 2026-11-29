// Spacing round 1 in the HTML skill (DECISIONS 435; .review/council/spacing-1/decision.md): the boxed badge's 10px sides (O1), the tab panel's 16px top
// (O3a), round 90's tabs page with "Seed library" 32 under its readings (O3b), the popover title's 20px line and the body column's gaps (S1), the segmented
// track hugging its buttons (S3), the ordinary dialog's first block 16 under its head (S4), the form dialog's stack (S5) and the code head as React's band
// (36 on a fine pointer, 44 on touch, the terminal's head unchanged), measured against React's CodeBlock. The React half is
// packages/react/test/spacing-1.test.mjs. Synthetic data.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { fixturePage, launch as launchReact, settle } from "../../../packages/react/test/support.mjs";
import { skillPages90 } from "../../review/round90-pages.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
let reactBrowser;
before(async () => { [browser, reactBrowser] = await Promise.all([launch(), launchReact()]); });
after(async () => { await Promise.all([browser?.close(), reactBrowser?.close()]); });

const page = (body, options) => openHtml(browser, compose(`<title>Spacing</title><main class="page">${body}</main>`, { fonts: false }).html, options);
const box = (p, selector) => p.$eval(selector, (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; });
const words = (p, selector) => p.$eval(selector, (el) => {
  const range = document.createRange();
  const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
  range.setStartBefore(texts[0]);
  range.setEndAfter(texts.at(-1));
  const r = range.getBoundingClientRect();
  return { left: r.left, right: r.right };
});
const near = (actual, expected, label, tolerance = 0.5) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} against ${expected} (±${tolerance})`);

describe("O1: the boxed badge", () => {
  test("a .badge with a status dot is 22 tall, 10 from its outer edge to the dot and from its words to its end; a .status has no padding", async () => {
    const { page: p, context } = await page(`<p><span class="badge" id="b" data-status="success">14 of 19 proofed</span> <span class="badge" id="w">88 loaves</span> <span class="status" id="s" data-status="warning">Proofing</span></p>`);
    const b = await box(p, "#b");
    // The dot is the ::before, the first flex item: it starts at the border plus the padding.
    const dot = await p.$eval("#b", (el) => parseFloat(getComputedStyle(el).borderLeftWidth) + parseFloat(getComputedStyle(el).paddingLeft));
    near(b.height, 22, "the badge's height");
    near(dot, 10, "outer edge to the dot");
    near(b.right - (await words(p, "#b")).right, 10, "the words to the outer end");
    const w = await box(p, "#w");
    const ww = await words(p, "#w");
    near(ww.left - w.left, 10, "a word-only badge's start");
    near(w.right - ww.right, 10, "a word-only badge's end");
    assert.deepEqual(await p.$eval("#s", (el) => [getComputedStyle(el).paddingLeft, getComputedStyle(el).paddingRight]), ["0px", "0px"]);
    await context.close();
  });
});

describe("O3a: the tab panel's top", () => {
  test(".tabpanel's first line is 16 below the tab row", async () => {
    const { page: p, context } = await page(`<div data-tabs><div class="tabs-scroll"><div class="tabs" role="tablist" aria-label="Readings" id="row">
      <button class="tab" role="tab" id="t1" aria-controls="p1" aria-selected="true">Today</button><button class="tab" role="tab" id="t2" aria-controls="p2" aria-selected="false">This week</button>
    </div></div><div class="tabpanel" id="p1" role="tabpanel" aria-labelledby="t1"><p id="first">Reading 1: steady.</p></div><div class="tabpanel" id="p2" role="tabpanel" aria-labelledby="t2" hidden><p>Day 1.</p></div></div>`);
    near((await box(p, "#first")).top - (await box(p, ".tabs-scroll")).bottom, 16, "tab row to the first line");
    await context.close();
  });
});

describe("O3b: round 90's tabs page", () => {
  test('"Seed library" sits at least 32 under Reading 12, and the fragment target and the opener survive', async () => {
    const html = (await skillPages90())["90-tabs"].replaceAll("__THEME__", "light").replaceAll("__PRESS__", "no").replace('<base href="about:srcdoc">', "");
    const { page: p, context } = await openHtml(browser, html);
    const reading = await p.$eval("#p-today p:last-child", (el) => el.getBoundingClientRect().bottom);
    const seed = await p.$eval("#seed-library", (el) => el.getBoundingClientRect().top);
    assert.ok(seed - reading >= 32 - 0.5, `Reading 12 to "Seed library": ${seed - reading}`);
    assert.equal(await p.$eval("#p-today p:last-child", (el) => el.textContent.startsWith("Reading 12")), true);
    assert.ok(await p.$("#surge-notes"), "the fragment target");
    assert.equal(await p.$eval("#to-notes", (el) => el.getAttribute("href")), "#surge-notes", "the opener");
    assert.equal(await p.$$eval("#p-today p", (els) => els.length), 12, "the reading count");
    await context.close();
  });
});

describe("S1: the popover", () => {
  const POP = (body) => `<button class="btn" popovertarget="pop" id="opener">Details</button><div class="panel float popover" popover id="pop">${body}</div>`;
  const opened = async (body) => {
    const r = await page(POP(body));
    await r.page.click("#opener");
    await r.page.waitForFunction(() => document.getElementById("pop").matches(":popover-open"));
    await r.page.evaluate(() => new Promise((res) => setTimeout(res, 300)));
    return r;
  };

  test("a title is 20 tall on one line, and title to a plain body is 8", async () => {
    const { page: p, context } = await opened(`<h2 class="popover-title" id="title">Germination</h2><p id="body">Trays one to forty.</p>`);
    near((await box(p, "#title")).height, 20, "the title's line");
    near((await box(p, "#body")).top - (await box(p, "#title")).bottom, 8, "title to body");
    await context.close();
  });

  test("title to description stays 4; description to Close is 12 (usage/popover.md's sample)", async () => {
    const { page: p, context } = await opened(`<h2 class="popover-title" id="title">Region</h2><p class="popover-description" id="desc">Where it runs.</p><button class="btn" id="close" popovertarget="pop" popovertargetaction="hide">Close</button>`);
    near((await box(p, "#desc")).top - (await box(p, "#title")).bottom, 4, "title to description");
    near((await box(p, "#close")).top - (await box(p, "#desc")).bottom, 12, "description to Close");
    await context.close();
  });

  test("the notification centre's head: its count stays centred on its title, with no top margin (the rule is for direct children only)", async () => {
    const { page: p, context } = await page(`<div class="cluster" style="justify-content: flex-end"><span id="bell"></span></div>
<script>window.centre = Basalt.notifications("#bell", { entries: [
  { id: "a", title: "Proof finished", description: "Walk-in room, rack two", time: "4:41\u00a0AM", status: "success", unread: true },
  { id: "b", title: "North gauge read low", description: "Outer harbour", time: "3:10\u00a0AM", status: "warning", unread: true }
], onMarkAllRead: function () {} });</script>`);
    await p.locator("#bell button").first().click();
    await p.waitForSelector(".notifications-head .popover-title", { state: "visible" });
    await p.waitForFunction(() => /unread/.test(document.querySelector(".notifications-count")?.textContent ?? ""));
    await p.evaluate(() => new Promise((res) => setTimeout(res, 300)));
    const title = await box(p, ".notifications-head .popover-title");
    const count = await box(p, ".notifications-count");
    near((count.top + count.bottom) / 2, (title.top + title.bottom) / 2, "count centre against title centre");
    assert.equal(await p.$eval(".notifications-count", (el) => getComputedStyle(el).marginTop), "0px", "the count takes no top margin");
    await context.close();
  });

  test("an explainer's own gaps are unchanged: 4 under its title, 8 between its lines", async () => {
    const { page: p, context } = await page(`<table><thead><tr><th scope="col"><button class="th-sort">Yield</button><div class="explainer"><p class="explainer-title" id="et">Yield</p><p id="e1">Grams a tray.</p><p id="e2">Weighed dry.</p></div></th></tr></thead><tbody><tr><td>12</td></tr></tbody></table>`);
    assert.equal(await p.$eval("#e2", (el) => getComputedStyle(el).marginBlockStart), "8px", "the explainer's body gap");
    assert.equal(await p.$eval("#e1", (el) => getComputedStyle(el).marginBlockStart), "4px", "the explainer's title gap");
    await context.close();
  });
});

describe("S3: the segmented track", () => {
  test("a .segment in a .stack is its buttons plus its padding, and the footer's theme choice keeps its own width rule", async () => {
    const { page: p, context } = await page(`<div class="stack" style="width: 900px"><div class="segment" role="group" aria-label="Range" id="seg"><button aria-pressed="true">Day</button><button aria-pressed="false">Week</button><button aria-pressed="false">Month</button></div></div>`);
    const track = await box(p, "#seg");
    const last = await p.$eval("#seg button:last-of-type", (el) => el.getBoundingClientRect().right);
    near(track.right - last, 2, "the last button to the track's end");
    assert.ok(track.width < 300, `the track no longer stretches: ${track.width}`);
    await context.close();
  });
});

describe("S4: the ordinary dialog's head", () => {
  const DIALOG = (inner, attrs = "") => `<dialog class="panel modal dialog" id="d" ${attrs} aria-labelledby="title">${inner}</dialog><script>document.getElementById("d").showModal()</script>`;
  const FIELD = `<div class="field" id="block"><label class="label" for="name">Name</label><input class="input" id="name"></div>`;

  test("title to a field 16; description to a field 16; title to description 8", async () => {
    let { page: p, context } = await page(DIALOG(`<h2 class="dialog-title" id="title">Rename the lot</h2>${FIELD}`));
    near((await box(p, "#block")).top - (await box(p, "#title")).bottom, 16, "title to the field");
    await context.close();
    ({ page: p, context } = await page(DIALOG(`<h2 class="dialog-title" id="title">Rename the lot</h2><p class="dialog-description" id="desc">The old name stays in the log.</p>${FIELD}`)));
    near((await box(p, "#desc")).top - (await box(p, "#title")).bottom, 8, "title to description");
    near((await box(p, "#block")).top - (await box(p, "#desc")).bottom, 16, "description to the field");
    await context.close();
  });

  test("description to the actions stays 24; an alert dialog and a hidden title take none of it", async () => {
    let { page: p, context } = await page(DIALOG(`<h2 class="dialog-title" id="title">Discard the draft?</h2><p class="dialog-description" id="desc">It has not been saved.</p><div class="dialog-actions" id="actions"><button class="btn">Cancel</button></div>`));
    near((await box(p, "#actions")).top - (await box(p, "#desc")).bottom, 24, "description to the actions");
    await context.close();
    ({ page: p, context } = await page(DIALOG(`<h2 class="dialog-title" id="title">Delete the lot?</h2><p class="dialog-description">This cannot be undone.</p><p id="after">Twelve trays go with it.</p>`, 'role="alertdialog"')));
    assert.equal(await p.$eval("#after", (el) => getComputedStyle(el).marginTop), "0px", "the alert dialog's block");
    await context.close();
    ({ page: p, context } = await page(DIALOG(`<h2 class="dialog-title visually-hidden" id="title">Search</h2><form id="after"><input class="input" aria-label="Search"></form>`)));
    assert.equal(await p.$eval("#after", (el) => getComputedStyle(el).marginTop), "0px", "under a visually hidden title");
    await context.close();
  });
});

describe("S5: the form dialog's body", () => {
  test("description to the answers 20, the answers to the field 16, and the body's block padding 20", async () => {
    const { page: p, context } = await page(`<dialog class="panel modal dialog" data-form id="d" aria-labelledby="t"><form class="sheet-form" method="dialog">
      <div class="sheet-head"><h2 class="dialog-title" id="t">Log a tray</h2></div>
      <div class="sheet-body" id="body"><p class="dialog-description" id="desc">Each tray is weighed dry.</p><div class="cluster" id="answers"><button type="button" class="btn">12 g</button><button type="button" class="btn">18 g</button></div><div class="field" id="field"><label class="label" for="g">Grams</label><input class="input" id="g"></div></div>
      <div class="sheet-foot"><div class="dialog-actions"><button class="btn">Cancel</button><button class="btn" data-variant="primary">Save</button></div></div>
    </form></dialog><script>document.getElementById("d").showModal()</script>`);
    near((await box(p, "#answers")).top - (await box(p, "#desc")).bottom, 20, "description to the answers");
    near((await box(p, "#field")).top - (await box(p, "#answers")).bottom, 16, "the answers to the field");
    assert.deepEqual(await p.$eval("#body", (el) => [getComputedStyle(el).paddingTop, getComputedStyle(el).paddingBottom]), ["20px", "20px"]);
    await context.close();
  });
});

describe("The code head: React's band", () => {
  const SKILL = `<div class="code"><div class="code-head"><span>estimate.json</span><span class="spacer"></span><button class="btn" data-variant="ghost" data-size="sm" data-edge="end" data-copy="#json"><span data-glyph="copy"></span><span>Copy</span></button></div><pre class="code-body" tabindex="0"><code id="json">{ "trays": 40 }</code></pre></div>`;
  const REACT = `createRoot(document.getElementById("root")).render(<div style={{ padding: 24, width: 600 }}><B.CodeBlock title="estimate.json" code={'{ "trays": 40 }'} language="json" /></div>);`;

  for (const [label, width, touch] of [["1440 with a fine pointer", 1440, false], ["390 on touch", 390, true]]) {
    test(`at ${label} the skill's .code-head equals React's .basalt-code-title (±0.5), and the copy target is 44 on touch in both`, async () => {
      const { page: s, context } = await page(SKILL, { width, touch });
      const { page: r } = await fixturePage(reactBrowser, REACT, { standards: true, viewport: { width, height: 900 }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
      await r.waitForSelector(".basalt-code-title");
      await settle(r);
      const skillHead = (await box(s, ".code-head")).height;
      const reactHead = (await box(r, ".basalt-code-title")).height;
      near(skillHead, reactHead, "the head's height");
      near(skillHead, touch ? 44 : 36, "the band");
      if (touch) {
        near((await box(s, ".code-head > [data-copy]")).height, 44, "the skill's copy target");
        near((await box(r, ".basalt-code-title .basalt-code-copy")).height, 44, "React's copy target");
      }
      await context.close();
      await r.close();
    });
  }

  // terminal.css is untouched by this round and its head sets its own band (size-control-sm, 4 above and below, the inset divider, border 0): the head is its
  // padding plus its actions' row, 36 on a fine pointer (28px buttons) and 52 on touch (44px buttons), as on main.
  for (const [label, width, touch, expected] of [["1440 with a fine pointer", 1440, false, 36], ["390 on touch", 390, true, 52]]) {
    test(`a terminal's head measures as on main at ${label}: ${expected}`, async () => {
      const { page: p, context } = await page(`<figure class="code terminal" data-prompt="$">
  <figcaption>Proof the rye</figcaption>
  <pre class="code-body" tabindex="0"><code>
<span data-kind="command">bake --proof rye</span>
<span data-kind="output">rack two, twelve loaves</span>
<span data-kind="done">Proofed in 14 h</span></code></pre>
</figure>`, { width, touch });
      await p.waitForSelector(".terminal .code-head .terminal-actions");
      const head = await box(p, ".terminal .code-head");
      near(head.height, expected, "the terminal's head");
      const style = await p.$eval(".terminal .code-head", (el) => [getComputedStyle(el).paddingTop, getComputedStyle(el).paddingBottom, getComputedStyle(el).borderBottomWidth]);
      assert.deepEqual(style, ["4px", "4px", "0px"], "the terminal's padding and no border");
      await context.close();
    });
  }
});
