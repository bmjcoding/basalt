// The messenger (chat round, PR 1; Fable's decision, final with its revisions after the final positions; section 5.2's list for PR 1): Messenger, Message,
// MessageBlock, MessageFile, MessageImage, useFollowEnd and JumpToLatest. Driven in Chromium against the built package and its stylesheet. Synthetic data in
// two unlike domains (a berth dispatch and a bakery's order desk). Tests are paused (DECISIONS 359): written with the PR, not run.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import * as esbuild from "esbuild";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const WIDE = { viewport: { width: 1440, height: 900 } };
const NARROW_FINE = { viewport: { width: 700, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true };
const COARSE_WIDE = { viewport: { width: 1440, height: 900 }, hasTouch: true };
const open = async (body, options = WIDE, theme = "dark", extra = {}) => {
  const { page, errors } = await fixturePage(browser, body, { theme, standards: true, ...options, ...extra });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; } button, input { font: inherit; }" });
  await settle(page);
  page.errors = errors;
  return page;
};
// Every fixture defines the app's action row (ACTIONS, below) at the top level, so it is one component across renders.
const render = (jsx, wrapper = "") => `${ACTIONS}
function App() { ${wrapper} return (${jsx}); }
createRoot(document.getElementById("root")).render(<App />);`;
/** The line boxes of the words in `selector`, text nodes only (never the corner control's seat), as rects. */
const textRects = (page, selector) => page.evaluate((s) => {
  const root = document.querySelector(s);
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest(".basalt-message-seat, .basalt-visually-hidden") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) });
  const out = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) { const range = document.createRange(); range.selectNodeContents(n); for (const r of range.getClientRects()) if (r.width > 0) out.push({ x: r.x, right: r.right, y: r.y, top: r.top, bottom: r.bottom }); }
  return out;
}, selector);
const box = (page, selector) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom, top: r.top, left: r.left } : null; }, selector);
const boxes = (page, selector) => page.evaluate((s) => [...document.querySelectorAll(s)].map((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom, top: r.top, left: r.left }; }), selector);
const overlap = (a, b) => Math.max(0, Math.min(a.right, b.right) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.y, b.y));
const style = (page, selector, property, pseudo = null) => page.evaluate(([s, p, ps]) => getComputedStyle(document.querySelector(s), ps).getPropertyValue(p), [selector, property, pseudo]);
const axe = async (page) => {
  // The fixture is a bare page: give it an app's title and language, so axe reads the thread and not the harness.
  await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => (await window.axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"], resultTypes: ["violations"] })).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`));
};
/** Parses a computed colour into [r, g, b, a] in 0..1, through a canvas, as the browser composites it. */
const rgba = (page, css) => page.evaluate((c) => {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data];
}, css);

// The app's actions: Basalt's example row (Edit, Copy, Copy link), each with a name that says whose message it is. `four` adds a fourth.
const ACTIONS = `function Acts({ who, own, four, text = "Words" }) {
  const copy = B.useCopyResult();
  const whose = own ? "your message" : "the message from " + who;
  return <>
    {own ? <B.Tooltip content="Edit"><B.IconButton icon={B.EditGlyph} label={"Edit " + whose} size="xs" className="act-edit" /></B.Tooltip> : null}
    <B.Tooltip content={copy.status || "Copy"}><B.IconButton icon={B.CopyGlyph} label={"Copy " + whose} size="xs" className="act-copy" done={copy.done} doneIcon={copy.doneIcon} onClick={() => { if (text) copy.copy(text); }} /></B.Tooltip>
    <B.Tooltip content="Copy link"><B.IconButton icon={B.CopyGlyph} label={"Copy a link to " + whose} size="xs" className="act-link" /></B.Tooltip>
    {four ? <B.Tooltip content="Edit"><B.IconButton icon={B.EditGlyph} label={"Edit, again, " + whose} size="xs" /></B.Tooltip> : null}
    {four && !own ? <B.Tooltip content="Copy"><B.IconButton icon={B.EditGlyph} label={"A fourth for " + whose} size="xs" /></B.Tooltip> : null}
    <B.StatusLine className="said">{copy.status}</B.StatusLine>
  </>;
}`;

const THREAD = (size = "md", dir = "ltr") => `<div dir="${dir}" style={{ padding: 24, maxWidth: 960 }}><B.Card><B.CardContent>
  <B.Messenger label="Berth dispatch" size="${size}" id="thread">
    <B.EventLogRule>Today</B.EventLogRule>
    <B.StreamNote id="note" time="8:02 AM" mark={<B.Icon icon={B.SettingsGlyph} size={16} />}>Slip B-14 reassigned from Osprey to Kestrel for the morning.</B.StreamNote>
    <B.Message id="t1" author="Maren Solberg" time="8:14 AM" join="first" meta={<B.Presence status="active" label="On watch" />} actions={<Acts who="Maren Solberg" />}>Hoist three is clear.</B.Message>
    <B.Message id="t2" author="Maren Solberg" time="8:15 AM" join="middle" actions={<Acts who="Maren Solberg" />}>Lift crew is ready when you are, and the forecast says the wind drops after nine, so the window is about two hours before the next squall line.</B.Message>
    <B.Message id="t3" author="Maren Solberg" time="8:15 AM" join="last" actions={<Acts who="Maren Solberg" />}>OK?</B.Message>
    <B.Message id="y1" own author="Theo Vance" time="8:16 AM" join="first" status="Sent" actions={<Acts who="Theo Vance" own />}>Good. Start with the <a id="link" href="#crane">north crane</a>.</B.Message>
    <B.Message id="y2" own author="Theo Vance" time="8:16 AM" join="last" status="Sent" actions={<Acts who="Theo Vance" own />}>Ready now.</B.Message>
    <B.Message id="alone" author="Kenji Sato" time="8:20 AM" actions={<Acts who="Kenji Sato" />}>Pedestal NP-B14 held at 240 V.</B.Message>
  </B.Messenger>
</B.CardContent></B.Card></div>`;

// ---- Geometry ----
describe("the join, the sides and the widths", () => {
  for (const dir of ["ltr", "rtl"]) {
    test(`${dir}: a group's corners are 2 on the sender's side and 12 elsewhere, and its bubbles stand 2 apart`, async () => {
      const page = await open(render(THREAD("md", dir)));
      const radii = await page.evaluate(() => Object.fromEntries(["t1", "t2", "t3", "y1", "y2", "alone"].map((id) => {
        const s = getComputedStyle(document.querySelector(`#${id} .basalt-message-bubble`));
        return [id, [s.borderTopLeftRadius, s.borderTopRightRadius, s.borderBottomRightRadius, s.borderBottomLeftRadius]];
      })));
      // Theirs join on the start side, yours on the end side; right to left mirrors both.
      const start = dir === "ltr" ? [0, 3] : [1, 2];
      const end = dir === "ltr" ? [1, 2] : [0, 3];
      const at = (r, corner) => r[corner];
      assert.equal(at(radii.t1, start[1]), "2px", "a first bubble of theirs: its block-end start corner");
      assert.equal(at(radii.t1, start[0]), "12px");
      assert.deepEqual([at(radii.t2, start[0]), at(radii.t2, start[1])], ["2px", "2px"], "a middle bubble: both start corners");
      assert.equal(at(radii.t3, start[0]), "2px", "a last bubble: its block-start start corner");
      assert.equal(at(radii.t3, start[1]), "12px");
      assert.equal(at(radii.y1, end[1]), "2px", "a first bubble of yours: its block-end end corner");
      assert.equal(at(radii.y2, end[0]), "2px", "a last bubble of yours: its block-start end corner");
      for (const r of [...end.map((c) => at(radii.t2, c)), ...start.map((c) => at(radii.y1, c)), ...radii.alone]) assert.equal(r, "12px");
      const seams = await page.evaluate(() => [["t1", "t2"], ["t2", "t3"], ["y1", "y2"]].map(([a, b]) => document.querySelector(`#${b} .basalt-message-bubble`).getBoundingClientRect().top - document.querySelector(`#${a} .basalt-message-bubble`).getBoundingClientRect().bottom));
      assert.deepEqual(seams, [2, 2, 2]);
      // Theirs stand on the start side, yours on the end.
      const t = await box(page, "#t3 .basalt-message-bubble");
      const y = await box(page, "#y2 .basalt-message-bubble");
      const list = await box(page, "#thread");
      if (dir === "ltr") { assert.ok(t.left < list.left + 60); assert.ok(Math.abs(y.right - list.right) < 1); } else { assert.ok(t.right > list.right - 60); assert.ok(Math.abs(y.left - list.left) < 1); }
      assert.deepEqual(page.errors, []);
    });
  }

  test("widths: at most 75% or 54ch of the track at 1440 and in a 640 container; 48px free for More at 390, in a container under 640 and in sm", async () => {
    const long = "Lift crew is ready when you are, and the forecast says the wind drops after nine, so the window is about two hours before the next squall line comes through the outer harbour.";
    const cases = [
      { options: WIDE, width: 900, size: "md", rule: "wide" },
      { options: WIDE, width: 640, size: "md", rule: "wide" },
      { options: WIDE, width: 600, size: "md", rule: "seat" },
      { options: PHONE, width: 358, size: "md", rule: "seat" },
      { options: WIDE, width: 360, size: "sm", rule: "seat" },
    ];
    for (const c of cases) {
      const page = await open(render(`<div style={{ width: ${c.width} }}><B.Messenger label="x" size="${c.size}"><B.Message id="m" author="Maren Solberg" time="8:15 AM">${long}</B.Message><B.Message id="o" own author="Theo" time="8:16 AM">${long}</B.Message></B.Messenger></div>`), c.options);
      const r = await page.evaluate((size) => {
        const track = document.querySelector("#m .basalt-message-track").getBoundingClientRect().width;
        const bubble = document.querySelector("#m .basalt-message-bubble").getBoundingClientRect().width;
        const own = document.querySelector("#o .basalt-message-bubble").getBoundingClientRect();
        const list = document.querySelector(".basalt-messenger").getBoundingClientRect();
        // The measure itself, in the words' own ch, read from a probe of that width (never one "0" multiplied, which drifts by subpixels across font backends).
        const measure = (() => { const s = document.createElement("span"); s.style.cssText = `display: inline-block; width: ${size === "sm" ? 44 : 54}ch`; document.querySelector("#m .basalt-message-text").append(s); const w = s.getBoundingClientRect().width; s.remove(); return w; })();
        return { track, bubble, ownWidth: own.width, ownTrack: document.querySelector("#o .basalt-message-track").getBoundingClientRect().width, measure, ownRight: own.right, listRight: list.right };
      }, c.size);
      const measure = r.measure;
      const cap = c.rule === "wide" ? Math.min(0.75 * r.track, measure) : Math.min(r.track - 48, measure);
      assert.ok(Math.abs(r.bubble - cap) <= 1, `${c.width} ${c.size}: theirs is ${r.bubble}, the rule says ${cap}`);
      assert.ok(Math.abs(r.ownWidth - (c.rule === "wide" ? Math.min(0.75 * r.ownTrack, measure) : Math.min(r.ownTrack - 48, measure))) <= 1, `${c.width}: yours`);
      assert.ok(Math.abs(r.ownRight - r.listRight) < 1, "yours ends on the thread's end edge");
      await page.close();
    }
  });

  test("the sender row's name starts on the words' line (0px), space-1-5 above the bubble", async () => {
    const page = await open(render(THREAD()));
    const r = await page.evaluate(() => {
      const author = document.querySelector("#t1 .basalt-message-author").getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("#t1 .basalt-message-text"));
      const words = range.getClientRects()[0];
      return { name: author.left, words: words.left, gap: document.querySelector("#t1 .basalt-message-bubble").getBoundingClientRect().top - document.querySelector("#t1 .basalt-message-sender").getBoundingClientRect().bottom };
    });
    assert.equal(r.name, r.words);
    assert.equal(r.gap, 6);
  });

  test("nothing moves when the actions show, in the foot and in the lane; the More seat is laid out at rest; a focus changes no box", async () => {
    for (const options of [WIDE, PHONE]) {
      const page = await open(render(THREAD()), options);
      const all = () => boxes(page, ".basalt-message-bubble, .basalt-message-foot, .basalt-message-side, .basalt-message-said");
      const rest = await all();
      await page.hover("#t2 .basalt-message-bubble");
      await settle(page);
      assert.deepEqual(await all(), rest, "hovering a middle bubble moves nothing");
      await page.hover("#t3 .basalt-message-bubble");
      await settle(page);
      assert.deepEqual(await all(), rest, "hovering a last bubble moves nothing");
      await page.keyboard.press("Tab");
      for (let i = 0; i < 6; i++) await page.keyboard.press("Tab");
      assert.deepEqual(await all(), rest, "a focus moves nothing");
      if (options === PHONE) {
        const seats = await boxes(page, ".basalt-message-side");
        for (const s of seats) assert.equal(s.width, 48, "the More seat is 48 wide beside every bubble");
      }
      await page.close();
    }
  });

  test("the lane at a container of exactly 640 with four actions and 12:59 PM, and again under WCAG 1.4.12 spacing: no overlap, no wrap, nothing outside the row", async () => {
    const body = `<div id="box" style={{ width: 640 }}><B.Messenger label="x">
      <B.Message id="a" author="Maren Solberg" time="12:59 PM" join="first" actions={<Acts who="Maren Solberg" four />}>Lift crew is ready when you are, and the forecast says the wind drops after nine, so the window is about two hours before the next squall line comes through.</B.Message>
      <B.Message id="b" author="Maren Solberg" time="12:59 PM" join="last" actions={<Acts who="Maren Solberg" four />}>OK?</B.Message>
    </B.Messenger></div>`;
    for (const spacing of [false, true]) {
      const page = await open(render(body));
      if (spacing) await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-bottom: 2em !important; }" });
      await page.hover("#a .basalt-message-bubble");
      await settle(page);
      const r = await page.evaluate(() => {
        const lane = document.querySelector("#a .basalt-message-lane");
        const buttons = [...lane.querySelectorAll(".basalt-message-actions > button")];
        const kids = [lane.querySelector(".basalt-message-time"), ...buttons].map((el) => el.getBoundingClientRect());
        const row = document.querySelector("#a .basalt-message-track").getBoundingClientRect();
        const bubble = document.querySelector("#a .basalt-message-bubble").getBoundingClientRect();
        return { buttons: buttons.length, lane: lane.getBoundingClientRect(), kids: kids.map((k) => ({ x: k.x, right: k.right, y: k.y, bottom: k.bottom, centre: (k.top + k.bottom) / 2 })), row: { x: row.x, right: row.right }, bubble: { right: bubble.right }, shown: getComputedStyle(lane).opacity };
      });
      assert.equal(r.shown, "1");
      assert.equal(r.buttons, 4, "four actions");
      // The 16px time and the 24px buttons are centred on one line: one row has one centre (the tops differ on purpose).
      for (const k of r.kids) assert.ok(Math.abs(k.centre - r.kids[0].centre) <= 0.5, "the lane is one row: nothing wraps");
      for (let i = 1; i < r.kids.length; i++) assert.ok(r.kids[i].x >= r.kids[i - 1].right - 0.5, "no two parts of the lane overlap");
      assert.ok(r.lane.right <= r.row.right + 0.5 && r.lane.x >= r.row.x - 0.5, "the lane is inside the row");
      assert.ok(r.lane.x >= r.bubble.right, "the lane is beside the bubble, never over it");
      await page.close();
    }
  });

  test("a window of 700 with a fine pointer is touch size: More at 44 beside every bubble, no lane, a foot of words", async () => {
    const page = await open(render(THREAD()), NARROW_FINE);
    assert.equal(await style(page, "#t2 .basalt-message-lane", "display"), "none");
    const more = await boxes(page, ".basalt-message-more .basalt-stream-more");
    assert.equal(more.length, 6, "one More beside every bubble, the last of a group included");
    for (const m of more) { assert.equal(m.width, 44); assert.equal(m.height, 44); }
    assert.equal(await style(page, "#t3 .basalt-message-foot > .basalt-message-actions", "display"), "none", "the foot holds words only");
    await page.close();
  });

  for (const size of ["md", "sm"]) {
    test(`${size}: three one-line joined bubbles at touch size are each at least 44 tall, the seam 2px, and no two More boxes meet`, async () => {
      const body = `<B.Messenger label="x" size="${size}">
        <B.Message id="a" author="Rosa Lindqvist" time="6:02 AM" join="first" actions={<Acts who="Rosa Lindqvist" />}>Rye is up.</B.Message>
        <B.Message id="b" author="Rosa Lindqvist" time="6:02 AM" join="middle" actions={<Acts who="Rosa Lindqvist" />}>Oven two.</B.Message>
        <B.Message id="c" author="Rosa Lindqvist" time="6:03 AM" join="last" actions={<Acts who="Rosa Lindqvist" />}>Done?</B.Message>
      </B.Messenger>`;
      const page = await open(render(body), PHONE);
      const bubbles = await boxes(page, ".basalt-message-bubble");
      for (const b of bubbles) assert.ok(b.height >= 44, `a bubble is ${b.height} tall`);
      assert.deepEqual([bubbles[1].top - bubbles[0].bottom, bubbles[2].top - bubbles[1].bottom], [2, 2]);
      const more = await boxes(page, ".basalt-message-more .basalt-stream-more");
      for (let i = 1; i < more.length; i++) assert.equal(overlap(more[i - 1], more[i]), 0);
      for (let i = 0; i < more.length; i++) assert.ok(Math.abs(more[i].bottom - bubbles[i].bottom) < 0.5, "More's box ends on its bubble's bottom edge");
      await page.close();
    });
  }
});

// ---- Targets ----
describe("targets at touch size", () => {
  for (const options of [PHONE, COARSE_WIDE]) {
    test(`${options === PHONE ? "under 720" : "a coarse pointer"}: More, every action in its popover and the corner control are 44 by 44; no two boxes overlap; the foot holds no control`, async () => {
      const body = `<div style={{ maxWidth: 720 }}><B.Messenger label="x">
        <B.Message id="t" author="Maren Solberg" time="8:14 AM" actions={<Acts who="Maren Solberg" />}>Hoist three is clear.</B.Message>
        <B.Message id="f" own author="Theo Vance" time="8:29 AM" failed={{ reason: "The relay timed out.", actions: <><B.Button size="sm" variant="primary">Retry</B.Button><B.Button size="sm" variant="outline">Edit</B.Button></> }} actions={<Acts who="Theo Vance" own />}>Holding the <a id="flink" href="#gate">north gate</a> open for the crew until 09:30 and setting the secondary spring lines.</B.Message>
      </B.Messenger></div>`;
      const page = await open(render(body), options);
      const corner = await box(page, "#f .basalt-message-failed-control");
      assert.deepEqual([corner.width, corner.height], [44, 44]);
      const bubble = await box(page, "#f .basalt-message-bubble");
      assert.ok(Math.abs(corner.top - (bubble.top - 4)) < 0.5 && Math.abs(corner.right - (bubble.right + 4)) < 0.5, "the corner control's box reaches 4px outside the corner");
      // Its box covers no link and no word.
      const words = await textRects(page, "#f .basalt-message-text");
      for (const w of words) assert.equal(overlap(corner, w), 0, "no word lies under the corner control");
      assert.equal(overlap(corner, await box(page, "#flink")), 0);
      const more = await boxes(page, ".basalt-message-more .basalt-stream-more");
      for (const m of more) assert.deepEqual([m.width, m.height], [44, 44]);
      assert.equal(await page.evaluate(() => [...document.querySelectorAll(".basalt-message-foot")].some((f) => [...f.querySelectorAll("button, a")].some((c) => c.getClientRects().length))), false, "the foot holds no control");
      await page.tap("#t .basalt-stream-more");
      await page.waitForSelector(".basalt-stream-more-popup");
      await settle(page);
      const popup = await boxes(page, ".basalt-stream-more-popup button");
      assert.ok(popup.length >= 2);
      for (const b of popup) assert.ok(b.width >= 44 && b.height >= 44, "every action in the popover is 44");
      for (let i = 1; i < popup.length; i++) assert.equal(overlap(popup[i - 1], popup[i]), 0);
      await page.close();
    });
  }
});

// ---- Failed ----
describe("a message that was not sent", () => {
  const FAILED = (first = "Holding the north gate open for the crew until 09:30 and setting the secondary spring lines on B-14 so the stern swings clear.") => `<div style={{ padding: 24, maxWidth: 720 }}><B.Card><B.CardContent><B.Messenger label="x">
    <B.Message id="ok" own author="Theo Vance" time="8:28 AM" status="Sent">Sent fine.</B.Message>
    <B.Message id="f" own author="Theo Vance" time="8:29 AM" failed={{ reason: "The relay timed out.", actions: <><B.Button size="sm" variant="primary" id="retry">Retry</B.Button><B.Button size="sm" variant="outline">Edit</B.Button></> }}>${first}</B.Message>
    <B.Message id="other" author="Maren Solberg" time="8:30 AM" actions={<B.Tooltip content="Copy" defaultOpen><B.IconButton icon={B.CopyGlyph} label="Copy" size="xs" id="other-copy" /></B.Tooltip>}>Copy that.</B.Message>
  </B.Messenger></B.CardContent></B.Card></div>`;

  for (const theme of ["dark", "light"]) {
    test(`${theme}: the fill is the unfailed one; the rim is danger at 45% over the bubble's own fill on every side; the glyph is danger; the foot says Not sent`, async () => {
      const page = await open(render(FAILED()), WIDE, theme);
      const r = await page.evaluate(() => {
        const f = getComputedStyle(document.querySelector("#f .basalt-message-bubble"));
        const ok = getComputedStyle(document.querySelector("#ok .basalt-message-bubble"));
        const probe = document.createElement("span");
        probe.style.color = `color-mix(in srgb, var(--basalt-status-danger) 45%, ${ok.backgroundColor})`;
        document.querySelector("#ok .basalt-message-bubble").append(probe);
        const mix = getComputedStyle(probe).color;
        probe.style.color = "var(--basalt-status-danger)";
        const danger = getComputedStyle(probe).color;
        probe.remove();
        return { fill: f.backgroundColor, okFill: ok.backgroundColor, sides: [f.borderTopColor, f.borderRightColor, f.borderBottomColor, f.borderLeftColor], mix, danger, glyph: getComputedStyle(document.querySelector("#f .basalt-message-failed-control")).color, word: document.querySelector("#f .basalt-message-failed-word").textContent, wordInk: getComputedStyle(document.querySelector("#f .basalt-message-failed-word")).color };
      });
      assert.equal(r.fill, r.okFill, "never a red fill");
      assert.deepEqual(await Promise.all(r.sides.map((c) => rgba(page, c))), await Promise.all([r.mix, r.mix, r.mix, r.mix].map((c) => rgba(page, c))));
      assert.equal(r.glyph, r.danger);
      assert.equal(r.word, "Not sent");
      assert.equal(r.wordInk, r.danger);
      await page.close();
    });
  }

  test("under more contrast the rim is full danger on the plate, and the fill stays the unfailed one", async () => {
    const page = await open(render(FAILED()), WIDE, "dark", { contrast: "more" });
    const r = await page.evaluate(() => {
      const f = getComputedStyle(document.querySelector("#f .basalt-message-bubble"));
      const probe = document.createElement("span");
      probe.style.color = "var(--basalt-status-danger)";
      document.body.append(probe);
      const danger = getComputedStyle(probe).color;
      probe.remove();
      return { rim: [f.borderTopColor, f.borderLeftColor], danger, fill: f.backgroundColor, okFill: getComputedStyle(document.querySelector("#ok .basalt-message-bubble")).backgroundColor };
    });
    assert.deepEqual(r.rim, [r.danger, r.danger]);
    assert.equal(r.fill, r.okFill);
    await page.close();
  });

  // The decider's answer on #193: every line the control's box reaches wraps short of it. One line in md on a fine pointer; two in sm and at touch size.
  for (const [name, size, options, short] of [["md, a fine pointer", "md", WIDE, 1], ["sm, a fine pointer", "sm", WIDE, 2], ["md at touch size", "md", PHONE, 2], ["sm at touch size", "sm", PHONE, 2]]) {
    test(`${name}: the first ${short === 1 ? "line" : "two lines"} wrap short of the control, and the next runs the full width`, async () => {
      // Short words only, so every line ends within a word of the room it has: with long words ("twenty-seven") a full-width line can end short of the
      // seat because its next word did not fit, and the test would read a word's width as the control's.
      const words = Array.from({ length: 160 }, () => "ok").join(" ");
      const page = await open(render(FAILED(words).replace('<B.Messenger label="x">', `<B.Messenger label="x" size="${size}">`)), options);
      const rows = new Map();
      for (const r of await textRects(page, "#f .basalt-message-text")) { const key = Math.round(r.top); rows.set(key, Math.max(rows.get(key) ?? 0, r.right)); }
      const lines = { ends: [...rows.values()], seatLeft: (await box(page, "#f .basalt-message-seat")).left };
      assert.ok(lines.ends.length > short + 1);
      for (let i = 0; i < short; i++) assert.ok(lines.ends[i] <= lines.seatLeft, `line ${i + 1} wraps short of the seat`);
      assert.ok(lines.ends[short] > lines.seatLeft, `line ${short + 1} runs the full width`);
      await page.close();
    });
  }

  test("sm, a fine pointer: no line box and no link meets the control's box, and its +2 ring meets no line box", async () => {
    const page = await open(render(`<div style={{ maxWidth: 360 }}><B.Messenger label="x" size="sm"><B.Message id="f" own author="Theo Vance" time="8:30 AM" failed={{ reason: "The relay timed out." }}>Holding the north gate open for the crew until half past nine, per the <a id="log" href="#log">gate log</a>, and the stern swings clear of the fuel dock at the turn.</B.Message></B.Messenger></div>`));
    const control = await box(page, "#f .basalt-message-failed-control");
    const ring = { x: control.x - 4, right: control.right + 4, y: control.y - 4, bottom: control.bottom + 4 };
    for (const line of await textRects(page, "#f .basalt-message-text")) {
      assert.equal(overlap(control, line), 0, "no word under the control");
      assert.equal(overlap(ring, line), 0, "the ring crosses no word");
    }
    for (const part of await page.evaluate(() => [...document.querySelector("#log").getClientRects()].map((r) => ({ x: r.x, right: r.right, y: r.y, bottom: r.bottom })))) assert.equal(overlap(control, part), 0, "no link under the control");
    await page.close();
  });

  for (const [size, options] of [["sm", WIDE], ["md", WIDE], ["sm", PHONE]]) {
    test(`${size}${options === PHONE ? " at touch size" : ""}: a one-line failed bubble is as tall as an unfailed one`, async () => {
      const page = await open(render(`<B.Messenger label="x" size="${size}"><B.Message id="ok" own author="Theo Vance" time="8:27 AM" status="Sent">Holding the gate.</B.Message><B.Message id="f" own author="Theo Vance" time="8:28 AM" failed={{ reason: "The relay timed out." }}>Holding the gate.</B.Message></B.Messenger>`), options);
      assert.equal((await box(page, "#f .basalt-message-bubble")).height, (await box(page, "#ok .basalt-message-bubble")).height);
      await page.close();
    });
  }

  test("a block that begins a failed message starts at the bottom edge of the control's box, at its full width (30 below the bubble's inner top edge)", async () => {
    for (const [size, options, below] of [["md", WIDE, 30], ["sm", WIDE, 30], ["md", PHONE, 40], ["sm", PHONE, 40]]) {
      const page = await open(render(FAILED(`<B.StreamQuote id="q" cite="Maren Solberg">Kestrel is ten minutes out.</B.StreamQuote>`).replace('<B.Messenger label="x">', `<B.Messenger label="x" size="${size}">`)), options);
      const r = await page.evaluate(() => ({ quote: document.querySelector("#q").getBoundingClientRect(), text: document.querySelector("#f .basalt-message-text").getBoundingClientRect(), bubble: document.querySelector("#f .basalt-message-bubble").getBoundingClientRect(), rim: parseFloat(getComputedStyle(document.querySelector("#f .basalt-message-bubble")).borderTopWidth), control: document.querySelector("#f .basalt-message-failed-control").getBoundingClientRect() }));
      assert.equal(r.quote.width, r.text.width, "the quote is the words' full width");
      assert.ok(r.quote.top >= r.control.bottom - 0.5, "it starts under the control's box");
      assert.equal(Math.round(r.quote.top - (r.bubble.top + r.rim)), below, `${size}: ${below} below the bubble's inner top edge`);
      await page.close();
    }
  });

  test("its tooltip opens on hover; a press opens the popover at level 3 in a card; only its own tooltip closes; Esc returns focus", async () => {
    const page = await open(render(FAILED()));
    await page.hover("#f .basalt-message-failed-control");
    await page.waitForSelector(".basalt-tooltip:has-text('Not sent · The relay timed out.')");
    assert.match(await page.getAttribute("#f .basalt-message-failed-control", "aria-label"), /^Not sent: The relay timed out\.$/);
    // Pressed from the keyboard, with the pointer still on it: a pointer press anywhere on the page is an outside press to every other open tooltip, and
    // Base UI closes those itself, so only a key press shows whether this control closes anything but its own.
    await page.focus("#f .basalt-message-failed-control");
    await page.keyboard.press("Enter");
    await page.waitForSelector(".basalt-message-failed-popover");
    await settle(page);
    assert.equal(await page.getAttribute(".basalt-message-failed-popover", "data-level"), "3");
    assert.equal(await page.locator(".basalt-tooltip:has-text('Not sent')").count(), 0, "its own tooltip is closed");
    assert.equal(await page.getAttribute("#f .basalt-message-failed-control", "aria-describedby"), null, "and its description cleared");
    assert.equal(await page.locator(".basalt-tooltip:has-text('Copy')").count(), 1, "another message's tooltip is untouched");
    assert.equal(await page.textContent(".basalt-message-failed-title"), "Not sent");
    assert.equal(await page.textContent(".basalt-message-failed-reason"), "The relay timed out.");
    await page.keyboard.press("Escape");
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-message-failed-control")), true);
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});

// ---- Semantics ----
describe("semantics", () => {
  test("the hidden prefix; no aria-label and never tabindex 0 on a bubble; Tab skips every bubble; action names; bdi on times and names", async () => {
    const page = await open(render(THREAD()));
    const r = await page.evaluate(() => ({
      theirs: document.querySelector("#t1 .basalt-message-bubble > .basalt-visually-hidden").textContent,
      yours: document.querySelector("#y1 .basalt-message-bubble > .basalt-visually-hidden").textContent,
      labels: [...document.querySelectorAll(".basalt-message-bubble")].map((b) => b.getAttribute("aria-label")),
      tabs: [...document.querySelectorAll(".basalt-message-bubble")].map((b) => b.getAttribute("tabindex")),
      bdi: [...document.querySelectorAll(".basalt-message-foot bdi.basalt-message-time, .basalt-message-lane bdi.basalt-message-time, bdi.basalt-message-author")].length,
      names: [...document.querySelectorAll("#y2 .basalt-message-foot .basalt-message-actions button")].map((b) => b.getAttribute("aria-label")),
      more: document.querySelector("#t2 .basalt-stream-more")?.getAttribute("aria-label"),
      list: document.querySelector("#thread").getAttribute("role"),
    }));
    assert.equal(r.theirs, "Maren Solberg, 8:14 AM. ");
    assert.equal(r.yours, "You, 8:16 AM, Sent. ");
    assert.ok(r.labels.every((l) => l === null));
    assert.ok(r.tabs.every((t) => t === null));
    assert.ok(r.bdi >= 6);
    assert.deepEqual(r.names, ["Edit your message", "Copy your message", "Copy a link to your message"]);
    assert.equal(r.more, "Actions for the message from Maren Solberg, 8:15 AM");
    assert.equal(r.list, "list");
    for (let i = 0; i < 30; i++) {
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-message-bubble")), false, "Tab never stops on a bubble");
    }
    assert.deepEqual(await axe(page), []);
    await page.close();
  });

  test("after an arrival the bubble is focused with tabindex -1 and no ring, washed inside its rim, its word's room kept; it stays focused once the mark clears", async () => {
    const page = await open(render(`<B.Messenger label="x">
      <B.Message id="a" author="Maren Solberg" time="8:14 AM">One.</B.Message>
      <B.Message id="b" author="Maren Solberg" time="8:15 AM" arrived>Two.</B.Message>
    </B.Messenger>`));
    await settle(page);
    const r = await page.evaluate(() => {
      const b = document.querySelector("#b .basalt-message-bubble");
      const a = document.querySelector("#a .basalt-message-bubble");
      return { focused: document.activeElement === b, tab: b.getAttribute("tabindex"), outline: getComputedStyle(b).outlineStyle, fill: getComputedStyle(b).backgroundColor, rest: getComputedStyle(a).backgroundColor, rim: getComputedStyle(b).borderTopColor, restRim: getComputedStyle(a).borderTopColor, word: document.querySelector("#b .basalt-stream-word")?.textContent, row: document.querySelector("#b .basalt-message-sender, #b .basalt-message-word").getBoundingClientRect().height };
    });
    assert.equal(r.focused, true);
    assert.equal(r.tab, "-1");
    assert.equal(r.outline, "none");
    assert.notEqual(r.fill, r.rest, "the wash is on its fill");
    assert.equal(r.rim, r.restRim, "inside its rim: the rim is unchanged");
    assert.equal(r.word, "Linked");
    // A key that does not read around the entry ends the mark and leaves focus where it is.
    await page.keyboard.press("x");
    await settle(page);
    const after = await page.evaluate(() => ({ focused: document.activeElement === document.querySelector("#b .basalt-message-bubble"), arrived: document.querySelector("#b .basalt-message-bubble").hasAttribute("data-arrived"), tab: document.querySelector("#b .basalt-message-bubble").getAttribute("tabindex"), row: document.querySelector("#b .basalt-message-sender, #b .basalt-message-word").getBoundingClientRect().height }));
    assert.equal(after.arrived, false, "the mark has cleared");
    assert.equal(after.focused, true, "the bubble still holds focus");
    assert.equal(after.tab, "-1");
    assert.equal(after.row, r.row, "the word's room is kept");
    await page.close();
  });

  test("Jump to latest: shown away from the end; a press goes to the end and focuses the first new message with tabindex -1; the count is isolated", async () => {
    const page = await open(render(`<div ref={port} id="port" style={{ height: 240, overflowY: "auto" }}>
      <B.Messenger label="x">{items.map((n) => <B.Message key={n} id={"m" + n} author="Rosa Lindqvist" time={"6:" + String(n).padStart(2, "0") + " AM"}>Loaf {n} is out of oven two and cooling on the rack by the door.</B.Message>)}</B.Messenger>
      <B.JumpToLatest follow={follow} />
    </div>`, `const port = React.useRef(null); const follow = B.useFollowEnd(port); const [items, setItems] = React.useState([1, 2, 3, 4, 5, 6, 7, 8]); window.add = () => setItems((now) => [...now, now.length + 1]);`));
    const atEnd = await page.evaluate(() => { const p = document.querySelector("#port"); return p.scrollHeight - p.clientHeight - p.scrollTop; });
    assert.ok(atEnd <= 2, "it opens at the end");
    assert.equal(await page.getAttribute(".basalt-jump-to-latest", "data-shown"), null);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await settle(page);
    await page.evaluate(() => { window.add(); window.add(); });
    await settle(page);
    assert.equal(await page.getAttribute(".basalt-jump-to-latest", "data-shown"), "");
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "2 new messages");
    assert.equal(await page.locator(".basalt-jump-to-latest bdi").textContent(), "2");
    await page.click(".basalt-jump-to-latest");
    await settle(page);
    const r = await page.evaluate(() => ({ focused: document.activeElement === document.querySelector("#m9 .basalt-message-bubble"), tab: document.querySelector("#m9 .basalt-message-bubble").getAttribute("tabindex"), end: (() => { const p = document.querySelector("#port"); return p.scrollHeight - p.clientHeight - p.scrollTop; })() }));
    assert.equal(r.focused, true, "the first new message");
    assert.equal(r.tab, "-1");
    assert.ok(r.end <= 2);
    await page.close();
  });

  test("copy: one result and one status line outside the actions, through the foot and through More: Copied after a write, Copy failed after a refusal", async () => {
    // The app keeps the copy's result per message and one status line outside the actions, so More closing on the press loses nothing.
    const body = `<><B.Messenger label="x"><B.Message id="m" author="Maren Solberg" time="8:14 AM" actions={<B.Tooltip content="Copy"><B.IconButton icon={B.CopyGlyph} label="Copy the message from Maren Solberg" size="xs" className="act-copy" done={copy.done} doneIcon={copy.doneIcon} onClick={() => copy.copy("Hoist three is clear.")} /></B.Tooltip>}>Hoist three is clear.</B.Message></B.Messenger><B.StatusLine id="said">{copy.status}</B.StatusLine></>`;
    for (const options of [WIDE, PHONE]) {
      for (const allowed of [true, false]) {
        const page = await open(render(body, "const copy = B.useCopyResult();"), options);
        await page.evaluate((ok) => { Object.defineProperty(navigator, "clipboard", { value: { writeText: () => (ok ? Promise.resolve() : Promise.reject(new Error("refused"))) } }); }, allowed);
        if (options === WIDE) {
          await page.hover("#m .basalt-message-bubble");
          await page.click("#m .basalt-message-foot .act-copy");
        } else {
          await page.tap("#m .basalt-stream-more");
          await page.waitForSelector(".basalt-stream-more-popup .act-copy");
          await page.tap(".basalt-stream-more-popup .act-copy");
        }
        await page.waitForFunction(() => document.querySelector("#said")?.textContent !== "");
        assert.equal(await page.textContent("#said"), allowed ? "Copied" : "Copy failed", "said once, in the line that stays mounted");
        if (options === WIDE) assert.equal(await page.getAttribute("#m .basalt-message-foot .act-copy", "data-done"), "");
        await page.close();
      }
    }
  });

  test("copy of empty text writes nothing and shows nothing", async () => {
    const page = await open(render(`<><B.IconButton icon={B.CopyGlyph} label="Copy" id="c" done={copy.done} onClick={() => copy.copy("")} /><B.StatusLine id="said">{copy.status}</B.StatusLine></>`, "const copy = B.useCopyResult();"));
    await page.evaluate(() => { window.writes = 0; Object.defineProperty(navigator, "clipboard", { value: { writeText: () => { window.writes += 1; return Promise.resolve(); } } }); });
    await page.click("#c");
    await page.waitForTimeout(200);
    assert.equal(await page.evaluate(() => window.writes), 0);
    assert.equal(await page.textContent("#said"), "");
    assert.equal(await page.getAttribute("#c", "data-done"), null);
    await page.close();
  });

  test("an earlier bubble with no actions keeps its time reachable everywhere else: More holds it", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="a" author="Rosa Lindqvist" time="6:02 AM" join="first">Rye is up.</B.Message><B.Message id="b" author="Rosa Lindqvist" time="6:03 AM" join="last">Done?</B.Message></B.Messenger>`), PHONE);
    assert.equal(await page.locator("#a .basalt-stream-more").count(), 1, "the earlier bubble draws More for its time");
    assert.equal(await page.locator("#b .basalt-stream-more").count(), 0, "the last one's time is in its foot");
    await page.tap("#a .basalt-stream-more");
    await page.waitForSelector(".basalt-stream-more-popup");
    assert.match(await page.textContent(".basalt-stream-more-popup"), /6:02 AM/);
    await page.close();
  });
});

// ---- The note, the image and the file ----
describe("what a thread and a bubble hold", () => {
  test("a note is centred, its mark secondary on the sentence's first line", async () => {
    const page = await open(render(THREAD()), PHONE);
    const r = await page.evaluate(() => {
      const note = document.querySelector("#note");
      const mark = note.querySelector(".basalt-stream-gutter").getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(note.querySelector(".basalt-stream-note-text"));
      const first = range.getClientRects()[0];
      const list = document.querySelector("#thread").getBoundingClientRect();
      const n = note.getBoundingClientRect();
      return { markTop: mark.top, firstTop: first.top, firstBottom: first.bottom, center: Math.abs((n.left + n.right) / 2 - (list.left + list.right) / 2), ink: getComputedStyle(note.querySelector(".basalt-stream-gutter")).color, secondary: getComputedStyle(note).color };
    });
    // The mark's box and the first line's glyph box differ by the line's leading: compare against the line box (13/18), not the glyph box.
    assert.ok(r.markTop >= r.firstTop - 4 && r.markTop < r.firstBottom, "the mark is on the sentence's first line");
    assert.ok(r.center < 1, "centred");
    assert.equal(r.ink, r.secondary);
    await page.close();
  });

  test("an image is at most 360 on its longer side, keeps its ratio before it loads, and has a name at every width", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="m" author="Nadia Osei" time="8:31 AM">
      <B.MessageImage id="tall" src="data:," alt="A bow line" width={850} height={1600} name="bow-line.jpg" facts="3.9 KB · 850 × 1600" onOpen={() => {}} />
      <B.MessageImage id="wide" src="data:," alt="An approach" width={1600} height={850} name="approach.svg" facts="4.2 KB · 1600 × 850" onOpen={() => {}} />
      <B.MessageFile id="file" name="berth-b14-survey-november-morning-watch.pdf" size="420 KB" kind="PDF" onDownload={() => {}} />
    </B.Message></B.Messenger>`), PHONE);
    const r = await page.evaluate(() => ({ tall: document.querySelector("#tall .basalt-message-image-frame").getBoundingClientRect(), wide: document.querySelector("#wide .basalt-message-image-frame").getBoundingClientRect(), name: document.querySelector("#tall .basalt-message-image-open").getAttribute("aria-label"), download: document.querySelector("#file button")?.getAttribute("aria-label"), fileLevel: document.querySelector("#file").getAttribute("data-level"), bubbleLevel: document.querySelector("#m .basalt-message-bubble").getAttribute("data-level") }));
    assert.ok(Math.abs(r.tall.height - 360) < 1 && Math.abs(r.tall.width - 360 * 850 / 1600) < 1, `the portrait is ${r.tall.width} by ${r.tall.height}`);
    assert.ok(r.wide.width <= 360 + 0.5);
    assert.equal(r.name, "Open image bow-line.jpg");
    assert.equal(r.download, "Download berth-b14-survey-november-morning-watch.pdf");
    assert.equal(Number(r.fileLevel), Number(r.bubbleLevel) + 1, "a file is a panel at the bubble's level plus one");
    await page.close();
  });

  test("no tertiary ink inside your bubble: it is drawn as secondary", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="m" own author="Theo Vance" time="8:31 AM"><B.StreamQuote id="q" cite="Maren Solberg" time="8:14 AM">Clear.</B.StreamQuote><p>Copy.</p></B.Message></B.Messenger>`), WIDE, "light");
    const r = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "var(--basalt-text-secondary)";
      document.body.append(probe);
      const secondary = getComputedStyle(probe).color;
      probe.remove();
      return { cite: getComputedStyle(document.querySelector("#q .basalt-stream-quote-cite")).color, secondary };
    });
    assert.equal(r.cite, r.secondary);
    await page.close();
  });
});

// ---- Astra's review of #193 (fix pass 1) ----
describe("fix pass 1", () => {
  test("forced colours: the wide thread's actions (foot and lane) are shown and take a pointer at rest; a you-mention in yours is Mark", async () => {
    const page = await open(render(`${THREAD().replace("Ready now.", "Ready now, <B.Mention you id=\"you\">Theo Vance</B.Mention>.")}`), { ...WIDE, forcedColors: "active" });
    await page.mouse.move(2, 2);
    const r = await page.evaluate(() => ({
      foot: [getComputedStyle(document.querySelector("#t3 .basalt-message-foot > .basalt-message-actions")).opacity, getComputedStyle(document.querySelector("#t3 .basalt-message-foot > .basalt-message-actions")).pointerEvents],
      lane: [getComputedStyle(document.querySelector("#t2 .basalt-message-lane")).opacity, getComputedStyle(document.querySelector("#t2 .basalt-message-lane")).pointerEvents],
      mention: getComputedStyle(document.querySelector("#you")).backgroundColor,
      mark: (() => { const probe = document.createElement("span"); probe.style.backgroundColor = "Mark"; document.body.append(probe); const c = getComputedStyle(probe).backgroundColor; probe.remove(); return c; })(),
    }));
    assert.deepEqual(r.foot, ["1", "auto"]);
    assert.deepEqual(r.lane, ["1", "auto"]);
    assert.equal(r.mention, r.mark);
    await page.close();
  });

  test("light: your quote is on surface-raised (white) and theirs on the shipped quote's surface-sunken-strong", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="t" author="Maren Solberg" time="8:14 AM"><B.StreamQuote id="tq" cite="Theo Vance">Ready.</B.StreamQuote><p>Copy.</p></B.Message><B.Message id="y" own author="Theo Vance" time="8:15 AM"><B.StreamQuote id="yq" cite="Maren Solberg">Clear.</B.StreamQuote><p>Go.</p></B.Message></B.Messenger>`), WIDE, "light");
    const r = await page.evaluate(() => {
      const probe = (v) => { const p = document.createElement("span"); p.style.backgroundColor = v; document.body.append(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; };
      return { yours: getComputedStyle(document.querySelector("#yq")).backgroundColor, theirs: getComputedStyle(document.querySelector("#tq")).backgroundColor, raised: probe("var(--basalt-surface-raised)"), strong: probe("var(--basalt-surface-sunken-strong)") };
    });
    assert.equal(r.yours, r.raised);
    assert.equal(r.theirs, r.strong);
    await page.close();
  });

  test("selected text: words bare on your fill and in a quote read the messenger's band; a file's name and code (panels) keep the standard pair", async () => {
    const page = await open(render(`<B.Messenger label="x" style={{ "--basalt-message-own-selection": "rgb(1, 2, 3)" }}><B.Message id="y" own author="Theo Vance" time="8:15 AM">Direct words.<B.StreamQuote id="q" cite="Maren Solberg">Quoted.</B.StreamQuote><B.MessageFile id="f" name="manifest.pdf" /><B.CodeBlock code="let a = 1;" /></B.Message></B.Messenger>`));
    const r = await page.evaluate(() => {
      const sel = (el) => getComputedStyle(el, "::selection").backgroundColor;
      const probe = document.createElement("span");
      probe.style.backgroundColor = "var(--basalt-selection-fill)";
      document.body.append(probe);
      const standard = getComputedStyle(probe).backgroundColor;
      probe.remove();
      return { direct: sel(document.querySelector("#y .basalt-message-text")), quote: sel(document.querySelector("#q .basalt-stream-quote-text")), file: sel(document.querySelector("#f .basalt-message-file-name")), code: sel(document.querySelector("#y .basalt-code code, #y .basalt-code pre")), standard };
    });
    assert.equal(r.direct, "rgb(1, 2, 3)", "direct words of the text");
    assert.equal(r.quote, "rgb(1, 2, 3)", "a quote is bare on the fill");
    assert.equal(r.file, r.standard, "a file is a panel");
    assert.equal(r.code, r.standard, "code is a panel");
    await page.close();
  });

  test("unread: only messages added after the last one count; older ones put above and a moved message never count; a port mounted later is followed", async () => {
    const page = await open(render(`<div>{shown ? <div ref={port} id="port" style={{ height: 200, overflowY: "auto" }}>
      <B.Messenger label="x">{items.map((n) => <B.Message key={n} id={"m" + n} author="Rosa Lindqvist" time={"6:" + String(Math.abs(n)).padStart(2, "0") + " AM"}>Loaf {n} is out of oven two and cooling on the rack by the door.</B.Message>)}</B.Messenger>
      <B.JumpToLatest follow={follow} />
    </div> : <p>Loading</p>}</div>`, `const port = React.useRef(null); const follow = B.useFollowEnd(port); const [shown, setShown] = React.useState(false); const [items, setItems] = React.useState([1, 2, 3, 4, 5, 6]);
      React.useEffect(() => { const t = setTimeout(() => setShown(true), 50); return () => clearTimeout(t); }, []);
      window.older = () => setItems((now) => [now[0] - 1, ...now]); window.move = () => setItems((now) => [...now.slice(1, -1), now[0], now.at(-1)]); window.add = () => setItems((now) => [...now, Math.max(...now) + 1]);`));
    await page.waitForSelector("#port");
    await settle(page);
    const gap = () => page.evaluate(() => { const p = document.querySelector("#port"); return p.scrollHeight - p.clientHeight - p.scrollTop; });
    assert.ok((await gap()) <= 2, "a port that mounts after the first render opens at the end");
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await settle(page);
    await page.evaluate(() => window.older());
    await settle(page);
    await page.evaluate(() => window.move());
    await settle(page);
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "Jump to latest", "history and a move are not new");
    await page.evaluate(() => window.add());
    await settle(page);
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "1 new message");
    await page.close();
  });

  test("the port is a tab stop while it overflows and holds nothing focusable, and becomes one when its last control is disabled", async () => {
    const page = await open(render(`<div ref={port} id="port" style={{ height: 120, overflowY: "auto" }}>
      <B.Messenger label="x">{[1, 2, 3, 4, 5].map((n) => <B.Message key={n} own author="Rosa" time="6:00 AM" status="Sent">Loaf {n} is out of oven two and cooling on the rack by the door.</B.Message>)}</B.Messenger>
      <button id="only" disabled={off}>Only control</button>
    </div>`, `const port = React.useRef(null); B.useFollowEnd(port); const [off, setOff] = React.useState(false); window.off = () => setOff(true);`));
    assert.equal(await page.getAttribute("#port", "tabindex"), null, "it holds a control");
    await page.evaluate(() => window.off());
    await settle(page);
    assert.equal(await page.getAttribute("#port", "tabindex"), "0", "with nothing focusable left it is a stop");
    await page.close();
  });

  test("Jump by the keyboard with the first new message off screen: the port ends at the end and the first new message holds focus", async () => {
    const page = await open(render(`<div ref={port} id="port" style={{ height: 200, overflowY: "auto" }}>
      <B.Messenger label="x">{items.map((n) => <B.Message key={n} id={"m" + n} author="Rosa Lindqvist" time="6:00 AM">Loaf {n} is out of oven two and cooling on the rack by the door, under the window.</B.Message>)}</B.Messenger>
      <B.JumpToLatest follow={follow} />
    </div>`, `const port = React.useRef(null); const follow = B.useFollowEnd(port); const [items, setItems] = React.useState([1, 2, 3]); window.add = (k) => setItems((now) => [...now, ...Array.from({ length: k }, (_, i) => now.length + i + 1)]);`));
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await settle(page);
    await page.evaluate(() => window.add(8));
    await settle(page);
    await page.focus(".basalt-jump-to-latest");
    await page.keyboard.press("Enter");
    await settle(page);
    const r = await page.evaluate(() => { const p = document.querySelector("#port"); const b = document.querySelector("#m4 .basalt-message-bubble"); return { gap: p.scrollHeight - p.clientHeight - p.scrollTop, focused: document.activeElement === b, offscreen: b.getBoundingClientRect().bottom < p.getBoundingClientRect().top }; });
    assert.equal(r.focused, true);
    assert.ok(r.gap <= 2, `the port is ${r.gap}px from its end`);
    assert.equal(r.offscreen, true, "the first new message is above what is shown");
    await page.close();
  });

  test("Tooltip disabled: an open tooltip closes, and stays closed when enabled again until a new hover", async () => {
    const page = await open(render(`<B.Tooltip content="Copy" defaultOpen disabled={off}><B.IconButton icon={B.CopyGlyph} label="Copy" id="c" /></B.Tooltip>`, `const [off, setOff] = React.useState(false); window.set = setOff;`));
    assert.equal(await page.locator(".basalt-tooltip").count(), 1);
    await page.evaluate(() => window.set(true));
    await settle(page);
    assert.equal(await page.locator(".basalt-tooltip").count(), 0);
    assert.equal(await page.getAttribute("#c", "aria-describedby"), null);
    await page.mouse.move(2, 2);
    await page.evaluate(() => window.set(false));
    await settle(page);
    assert.equal(await page.locator(".basalt-tooltip").count(), 0, "re-enabled, it does not reopen by itself");
    await page.close();
  });

  for (const [size, options, want] of [["md", { viewport: { width: 1440, height: 900 } }, 28], ["sm", WIDE, 24]]) {
    test(`a supplied avatar (a photo) takes the thread's size: ${want} in ${size}${size === "md" ? " in a 360px container" : ""}`, async () => {
      const page = await open(render(`<div style={{ width: 360 }}><B.Messenger label="x" size="${size}"><B.Message id="m" author="Maren Solberg" time="8:14 AM" avatar={<B.Avatar name="Maren Solberg" src="data:," />}>Clear.</B.Message></B.Messenger></div>`), options);
      const r = await page.evaluate(() => ({ face: document.querySelector("#m .basalt-avatar").getBoundingClientRect(), gutter: document.querySelector("#m .basalt-message-avatar").getBoundingClientRect() }));
      assert.equal(r.face.width, want);
      assert.equal(r.face.height, want);
      assert.ok(r.face.right <= r.gutter.right + 0.5, "it stays in its gutter");
      await page.close();
    });
  }

  test("an image with no opener is a still picture (no button, no cue); with one it is a button that calls it", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="m" author="Nadia Osei" time="8:31 AM"><B.MessageImage id="still" src="data:," alt="A bow line" width={850} height={1600} /><B.MessageImage id="open" src="data:," alt="A bow line" width={850} height={1600} name="bow.jpg" onOpen={() => { window.opened = true; }} /></B.Message></B.Messenger>`));
    assert.equal(await page.locator("#still button").count(), 0);
    assert.equal(await page.locator("#still .basalt-message-image-cue").count(), 0);
    await page.click("#open button");
    assert.equal(await page.evaluate(() => window.opened), true);
    await page.close();
  });

  test("a failed message's control is drawn at once with its name, and keeps a focus it holds when its popups load", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="f" own author="Theo Vance" time="8:29 AM" failed={{ reason: "The relay timed out." }}>Holding the gate.</B.Message></B.Messenger>`));
    assert.equal(await page.getAttribute("#f .basalt-message-failed-control", "aria-label"), "Not sent: The relay timed out.");
    await page.focus("#f .basalt-message-failed-control");
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-message-failed-control")), true);
    await page.close();
  });

  test("at touch size a one-line failed message is 44 tall with its words centred", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="f" own author="Theo Vance" time="8:29 AM" failed={{ reason: "The relay timed out." }}>Holding the gate.</B.Message></B.Messenger>`), PHONE);
    const bubble = await box(page, "#f .basalt-message-bubble");
    const words = (await textRects(page, "#f .basalt-message-text"))[0];
    assert.equal(bubble.height, 44);
    assert.ok(Math.abs((words.top - bubble.top) - (bubble.bottom - words.bottom)) <= 2, "the words are centred");
    await page.close();
  });

  test("right to left: an English sentence keeps its full stop at its end, and the bubble stays on its side", async () => {
    const page = await open(render(`<div dir="rtl"><B.Messenger label="x"><B.Message id="m" author="Maren Solberg" time="8:14 AM"><p id="p">Attached the survey for Dock B.</p></B.Message></B.Messenger></div>`));
    const r = await page.evaluate(() => {
      const p = document.querySelector("#p");
      const text = p.firstChild;
      const range = document.createRange();
      range.setStart(text, text.length - 1); range.setEnd(text, text.length);
      const stop = range.getBoundingClientRect();
      range.setStart(text, text.length - 2); range.setEnd(text, text.length - 1);
      const b = range.getBoundingClientRect();
      const bubble = document.querySelector("#m .basalt-message-bubble").getBoundingClientRect();
      const list = document.querySelector(".basalt-messenger").getBoundingClientRect();
      return { stopLeft: stop.left, lastLetterRight: b.right, bubbleRight: bubble.right, listRight: list.right };
    });
    assert.ok(r.stopLeft >= r.lastLetterRight - 0.5, "the full stop follows its last word");
    assert.ok(r.bubbleRight > r.listRight - 80, "theirs stays on the start side, the right in right to left");
    await page.close();
  });
});

test("an image in a narrow bubble at 390 stays inside the bubble, its ratio kept", async () => {
  const page = await open(render(`<B.Messenger label="x"><B.Message id="m" own author="Theo Vance" time="8:17 AM"><p>Staged the layout.</p><B.MessageImage src="data:," alt="A diagram" width={1600} height={850} onOpen={() => {}} /></B.Message></B.Messenger>`), PHONE);
  const r = await page.evaluate(() => ({ frame: document.querySelector("#m .basalt-message-image-frame").getBoundingClientRect(), bubble: document.querySelector("#m .basalt-message-bubble").getBoundingClientRect() }));
  assert.ok(r.frame.right <= r.bubble.right - 1, "inside the bubble's rim and padding");
  assert.ok(Math.abs(r.frame.width / r.frame.height - 1600 / 850) < 0.02);
  await page.close();
});

// ---- Astra's second review of #193 (fix pass 2) ----
/** A colour as [r, g, b] in 0..1 and the WCAG ratio of two, read in the page. */
const ratioIn = (page, fg, bg) => page.evaluate(([a, b]) => {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  const read = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
  const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  const lum = ([r, g, bb]) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(bb);
  const back = read(b);
  const front = read(a);
  // A translucent line is drawn over the ground first, as the browser composites it.
  const alpha = front[3] / 255;
  const mixed = front.slice(0, 3).map((v, i) => v * alpha + back[i] * (1 - alpha));
  const [hi, lo] = [lum(mixed), lum(back)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}, [fg, bg]);

describe("fix pass 2", () => {
  test("dark: Basalt's Link and a plain link in your arrived message on plate-2 draw an underline of 3:1 or more", async () => {
    const page = await open(render(`<div style={{ padding: 24 }}><B.Card><B.CardContent><B.Card><B.CardContent><B.Messenger label="x">
      <B.Message id="m" own author="Theo Vance" time="8:16 AM" arrived>Read the <B.Link id="link" href="#log">log</B.Link> and the <a id="plain" href="#sheet">sheet</a>.</B.Message>
    </B.Messenger></B.CardContent></B.Card></B.CardContent></B.Card></div>`), WIDE, "dark");
    const r = await page.evaluate(() => ({ link: getComputedStyle(document.querySelector("#link")).textDecorationColor, plain: getComputedStyle(document.querySelector("#plain")).textDecorationColor, fill: getComputedStyle(document.querySelector("#m .basalt-message-bubble")).backgroundColor, arrived: document.querySelector("#m .basalt-message-bubble").hasAttribute("data-arrived"), level: document.querySelector("#m .basalt-message-bubble").getAttribute("data-level") }));
    assert.equal(r.arrived, true);
    assert.equal(r.level, "3", "the thread sits on level 2, so yours is plate-2");
    assert.equal(r.link, r.plain, "both forms draw the bubble's line");
    assert.ok((await ratioIn(page, r.link, r.fill)) >= 3, `the underline is ${(await ratioIn(page, r.link, r.fill)).toFixed(3)}:1`);
    await page.close();
  });

  test("a one-line failed message that holds a link stays 44 tall at touch size; a leading quote still clears the control", async () => {
    const page = await open(render(`<B.Messenger label="x">
      <B.Message id="f" own author="Theo Vance" time="8:29 AM" failed={{ reason: "The relay timed out." }}>Go to <a href="#log">log</a>.</B.Message>
      <B.Message id="q" own author="Theo Vance" time="8:30 AM" failed={{ reason: "The relay timed out." }}><B.StreamQuote id="quote" cite="Maren Solberg">Out.</B.StreamQuote><p>Go.</p></B.Message>
    </B.Messenger>`), PHONE);
    assert.equal((await box(page, "#f .basalt-message-bubble")).height, 44);
    const control = await box(page, "#q .basalt-message-failed-control");
    assert.ok((await box(page, "#quote")).top >= control.bottom - 0.5, "the leading quote starts under the control's box");
    await page.close();
  });

  test("unread: removing the newest message and then putting older ones above counts none of them; a port a child mounts later is attached through follow.ref", async () => {
    const page = await open(render(`<Late follow={follow} items={items} />`, `const follow = B.useFollowEnd({ current: null }); const [items, setItems] = React.useState([1, 2, 3, 4, 5, 6]);
      window.drop = () => setItems((now) => now.slice(0, -1)); window.older = () => setItems((now) => [now[0] - 2, now[0] - 1, ...now]); window.add = () => setItems((now) => [...now, Math.max(...now) + 1]);`).replace("function App()", `function Late({ follow, items }) {
        const [shown, setShown] = React.useState(false);
        React.useEffect(() => { const t = setTimeout(() => setShown(true), 50); return () => clearTimeout(t); }, []);
        return shown ? <div ref={follow.ref} id="port" style={{ height: 200, overflowY: "auto" }}><B.Messenger label="x">{items.map((n) => <B.Message key={n} id={"m" + n} author="Rosa Lindqvist" time="6:00 AM">Loaf {n} is out of oven two and cooling on the rack by the door.</B.Message>)}</B.Messenger><B.JumpToLatest follow={follow} /></div> : <p>Loading</p>;
      }
      function App()`));
    await page.waitForSelector("#port");
    await settle(page);
    const gap = () => page.evaluate(() => { const p = document.querySelector("#port"); return p.scrollHeight - p.clientHeight - p.scrollTop; });
    assert.ok((await gap()) <= 2, "the child's port, mounted from its own state, opens at the end");
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await settle(page);
    await page.evaluate(() => window.drop());
    await settle(page);
    await page.evaluate(() => window.older());
    await settle(page);
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "Jump to latest", "history after a removed tail is not new");
    await page.evaluate(() => window.add());
    await settle(page);
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "1 new message");
    await page.close();
  });

  test("right to left: a note's time and a quote's time read in their own order, and a sentence keeps its full stop at its end", async () => {
    const page = await open(render(`<div dir="rtl"><B.Messenger label="x">
      <B.StreamNote id="note" time="4:45 PM">Slip B-14 reassigned to Kestrel.</B.StreamNote>
      <B.Message id="m" author="Maren Solberg" time="8:14 AM"><B.StreamQuote id="q" cite="Theo Vance" time="8:12 AM">Ready.</B.StreamQuote><p>Copy that.</p></B.Message>
    </B.Messenger></div>`));
    const r = await page.evaluate(() => {
      const order = (root, first, second) => {
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const a = n.data.indexOf(first), b = n.data.indexOf(second);
          if (a < 0 || b < 0) continue;
          const range = document.createRange();
          range.setStart(n, a); range.setEnd(n, a + first.length); const ra = range.getBoundingClientRect();
          range.setStart(n, b); range.setEnd(n, b + second.length); const rb = range.getBoundingClientRect();
          return rb.left >= ra.right - 0.5;
        }
        return null;
      };
      return {
        noteTime: order(document.querySelector("#note time"), "4:45", "PM"),
        quoteTime: order(document.querySelector("#q time"), "8:12", "AM"),
        noteStop: order(document.querySelector("#note .basalt-stream-note-text"), "Kestrel", "."),
        isolated: [document.querySelector("#note time").parentElement.tagName, document.querySelector("#q time").parentElement.tagName],
      };
    });
    assert.equal(r.noteTime, true, "4:45 then PM");
    assert.equal(r.quoteTime, true, "8:12 then AM");
    assert.equal(r.noteStop, true, "the full stop follows Kestrel");
    assert.deepEqual(r.isolated, ["BDI", "BDI"]);
    await page.close();
  });

  test("a recovery popover whose action opens a popup: that popup stands one level above the recovery popover", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="f" own author="Theo Vance" time="8:29 AM" failed={{ reason: "The relay timed out.", actions: <B.Popover><B.PopoverTrigger render={<B.Button size="sm" id="more">More</B.Button>} /><B.PopoverContent id="inner">Details</B.PopoverContent></B.Popover> }}>Holding the gate.</B.Message></B.Messenger>`));
    await page.click("#f .basalt-message-failed-control");
    await page.waitForSelector(".basalt-message-failed-popover");
    await page.click("#more");
    await page.waitForSelector("#inner");
    const r = await page.evaluate(() => ({ outer: Number(document.querySelector(".basalt-message-failed-popover").getAttribute("data-level")), inner: Number(document.querySelector("#inner").getAttribute("data-level")), port: Boolean(document.querySelector(".basalt-message-failed-popover > .basalt-popover-scroll")) }));
    assert.equal(r.inner, Math.min(3, r.outer + 1));
    assert.equal(r.port, true, "the reason and actions are in the popover's scroll port, with its cut-edge fade");
    await page.close();
  });
});

// A press on the corner control while its popups are still loading is kept and replayed; a failed load lets the next press ask again. Served as a split
// bundle (as an app's bundler would split it), so the failure module is its own file whose response the test holds or refuses.
describe("the recovery popups load on demand", () => {
  async function splitPage() {
    const built = await esbuild.build({
      stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import * as B from "./dist/index.js";
        createRoot(document.getElementById("root")).render(<B.Messenger label="x"><B.Message id="f" own author="Theo Vance" time="8:29 AM" failed={{ reason: "The relay timed out.", actions: <B.Button size="sm">Retry</B.Button> }}>Holding the gate.</B.Message></B.Messenger>);`, resolveDir: pkg, loader: "tsx" },
      bundle: true, format: "esm", splitting: true, chunkNames: "[name]-[hash]", outdir: path.join(pkg, ".split-check"), write: false, jsx: "automatic", platform: "browser", logLevel: "silent",
      define: { "process.env.NODE_ENV": '"production"' },
    });
    const files = new Map(built.outputFiles.map((file) => [`/${path.basename(file.path)}`, file.text]));
    const entry = [...files.keys()].find((name) => /^\/stdin/.test(name));
    const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
    const page = await browser.newPage({ viewport: { width: 1000, height: 700 } });
    const gate = { mode: "hold", release: null };
    await page.route("https://basalt.test/**", async (route) => {
      const name = new URL(route.request().url()).pathname;
      if (name === "/") return route.fulfill({ contentType: "text/html", body: `<!doctype html><html data-theme="dark"><head><style>${css}</style></head><body><div id="root"></div><script type="module" src="${entry}"></script></body></html>` });
      const text = files.get(name);
      if (text === undefined) return route.fulfill({ status: 404, body: "" });
      // The failure module is the chunk that holds the recovery popover's class.
      if (text.includes("basalt-message-failed-popover")) {
        if (gate.mode === "refuse") { gate.mode = "serve"; return route.fulfill({ status: 503, body: "" }); }
        if (gate.mode === "hold") await new Promise((resolve) => { gate.release = resolve; });
      }
      return route.fulfill({ contentType: "text/javascript", body: text });
    });
    return { page, gate };
  }

  test("a press made while the module loads opens the popover once it arrives, and Esc returns focus to the control", async () => {
    const { page, gate } = await splitPage();
    await page.goto("https://basalt.test/");
    await page.waitForSelector("#f .basalt-message-failed-control");
    assert.equal(await page.getAttribute("#f .basalt-message-failed-control", "aria-label"), "Not sent: The relay timed out.", "named while loading");
    await page.focus("#f .basalt-message-failed-control");
    await page.keyboard.press("Enter");
    assert.equal(await page.locator(".basalt-message-failed-popover").count(), 0, "still loading");
    // Serve at once from here, so a module that is asked for only now (after the press) is never held.
    gate.mode = "serve";
    gate.release?.();
    await page.waitForSelector(".basalt-message-failed-popover");
    await page.keyboard.press("Escape");
    await page.waitForTimeout(300);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-message-failed-control")), true);
    await page.close();
  });

  // DECISIONS 519 (a): Chromium never fetches a refused module URL again (it stays in the document's module map), so a refused recovery module needs a
  // reload. What the test holds is that the press after a failure is harmless: no error, the control keeps focus and its name, and no broken popover.
  test("a load that fails leaves the next press harmless: no error, focus stays on the control (a refused module needs a reload, DECISIONS 519)", async () => {
    const { page, gate } = await splitPage();
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    gate.mode = "refuse";
    await page.goto("https://basalt.test/");
    await page.waitForSelector("#f .basalt-message-failed-control");
    await page.waitForTimeout(300);
    await page.click("#f .basalt-message-failed-control");
    await page.waitForTimeout(300);
    await page.focus("#f .basalt-message-failed-control");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(300);
    assert.deepEqual(errors, [], "a refused load and the press after it throw nothing");
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-message-failed-control")), true, "focus stays on the control");
    assert.equal(await page.getAttribute("#f .basalt-message-failed-control", "aria-label"), "Not sent: The relay timed out.", "the control keeps its name");
    assert.equal(await page.locator(".basalt-message-failed-popover").count(), 0, "no popover is drawn without its module");
    await page.close();
  });
});

// ---- Neon's review of #193 (fix pass 3) ----
describe("fix pass 3", () => {
  test("MessageFile: an empty or unsafe href draws no link; with onDownload it is a button; a safe href is a download link", async () => {
    const page = await open(render(`<B.Messenger label="x"><B.Message id="m" author="Nadia Osei" time="8:31 AM">
      <B.MessageFile id="empty" name="a.pdf" href="" />
      <B.MessageFile id="script" name="b.pdf" href="javascript:alert(1)" />
      <B.MessageFile id="data" name="c.pdf" href="data:text/html,hi" onDownload={() => { window.downloaded = true; }} />
      <B.MessageFile id="safe" name="d.pdf" href="/files/d.pdf" />
    </B.Message></B.Messenger>`));
    const r = await page.evaluate(() => ({
      empty: document.querySelectorAll("#empty a, #empty button").length,
      script: document.querySelectorAll("#script a, #script button").length,
      dataLink: document.querySelectorAll("#data a").length,
      dataButton: document.querySelectorAll("#data button").length,
      safe: document.querySelector("#safe a")?.getAttribute("href"),
    }));
    assert.equal(r.empty, 0);
    assert.equal(r.script, 0);
    assert.equal(r.dataLink, 0, "a data: address is never drawn");
    assert.equal(r.dataButton, 1, "the app's onDownload stands in");
    assert.equal(r.safe, "/files/d.pdf");
    await page.click("#data button");
    assert.equal(await page.evaluate(() => window.downloaded), true);
    await page.close();
  });

  test("follow.ref: a port that unmounts lets go (null), and a new port with an arrived entry starts with nothing unread", async () => {
    const page = await open(render(`<Swap follow={follow} />`, `const follow = B.useFollowEnd(); window.follow = follow;`).replace("function App()", `function Swap({ follow }) {
        // Each port has its own key: two unkeyed divs in one place are one element to React, and the port would never unmount.
        const [which, setWhich] = React.useState("a"); const [items, setItems] = React.useState([1, 2, 3, 4, 5, 6]);
        window.swap = () => setWhich("b"); window.add = () => setItems((now) => [...now, now.length + 1]);
        return which === "a"
          ? <div key="a" ref={follow.ref} id="port-a" style={{ height: 160, overflowY: "auto" }}><B.Messenger label="a">{items.map((n) => <B.Message key={n} id={"a" + n} author="Rosa" time="6:00 AM">Loaf {n} is out of oven two and cooling on the rack by the door.</B.Message>)}</B.Messenger><B.JumpToLatest follow={follow} /></div>
          : <div key="b" ref={follow.ref} id="port-b" style={{ height: 160, overflowY: "auto" }}><B.Messenger label="b">{[1, 2, 3, 4, 5, 6].map((n) => <B.Message key={n} id={"b" + n} author="Rosa" time="6:00 AM" arrived={n === 2}>Order {n} is packed and waiting at the counter for pickup.</B.Message>)}</B.Messenger><B.JumpToLatest follow={follow} /></div>;
      }
      function App()`));
    await page.evaluate(() => { document.querySelector("#port-a").scrollTop = 0; });
    await settle(page);
    await page.evaluate(() => { window.add(); window.add(); });
    await settle(page);
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "2 new messages");
    await page.evaluate(() => window.swap());
    await settle(page);
    assert.equal(await page.textContent("#port-b .basalt-jump-to-latest"), "Jump to latest", "the old port's count is gone");
    // The new port is the one followed: jump lands in it.
    await page.click("#port-b .basalt-jump-to-latest");
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.closest("#port-b") !== null), true);
    await page.close();
  });

  test("jump: the control goes and the count clears at once, and a message arriving before the next frame is followed, not counted", async () => {
    const page = await open(render(`<div ref={port} id="port" style={{ height: 200, overflowY: "auto" }}>
      <B.Messenger label="x">{items.map((n) => <B.Message key={n} id={"m" + n} author="Rosa" time="6:00 AM">Loaf {n} is out of oven two and cooling on the rack by the door.</B.Message>)}</B.Messenger>
      <B.JumpToLatest follow={follow} />
    </div>`, `const port = React.useRef(null); const follow = B.useFollowEnd(port); const [items, setItems] = React.useState([1, 2, 3, 4, 5, 6]); window.follow = follow; window.add = () => setItems((now) => [...now, now.length + 1]);`));
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await settle(page);
    await page.evaluate(() => window.add());
    await settle(page);
    const r = await page.evaluate(() => new Promise((resolve) => {
      document.querySelector(".basalt-jump-to-latest").click();
      // In the same task: a message arrives before any frame has run.
      window.add();
      queueMicrotask(() => requestAnimationFrame(() => requestAnimationFrame(() => {
        const p = document.querySelector("#port");
        resolve({ shown: document.querySelector(".basalt-jump-to-latest").getAttribute("data-shown"), text: document.querySelector(".basalt-jump-to-latest").textContent, gap: p.scrollHeight - p.clientHeight - p.scrollTop });
      })));
    }));
    assert.equal(r.shown, null, "the control is gone");
    assert.equal(r.text, "Jump to latest", "nothing counted");
    assert.ok(r.gap <= 2, "the new message was followed to the end");
    await page.close();
  });

  test("390, right to left: the message a link opened stays in its port, its word in view, across a resize of the window", async () => {
    const page = await open(render(`<div dir="rtl"><div ref={port} id="port" style={{ height: 400, overflowY: "auto", paddingInline: 6 }}><B.Messenger label="x">{[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => <B.Message key={n} id={"m" + n} author="Rosa Lindqvist" time="6:00 AM" arrived={n === 5}>Loaf {n} is out of oven two and cooling on the rack by the door, under the window on the north side.</B.Message>)}</B.Messenger><B.JumpToLatest follow={follow} /></div></div>`, `const port = React.useRef(null); const follow = B.useFollowEnd(port);`), PHONE);
    await settle(page);
    const place = () => page.evaluate(() => { const p = document.querySelector("#port").getBoundingClientRect(); const w = document.querySelector("#m5 .basalt-stream-word").getBoundingClientRect(); const b = document.querySelector("#m5 .basalt-message-bubble").getBoundingClientRect(); return { inside: w.top >= p.top && b.bottom <= p.bottom, top: Math.round(b.top - p.top) }; });
    const before = await place();
    assert.equal(before.inside, true, "the word and the bubble are in the port");
    await page.setViewportSize({ width: 4, height: 4 });
    await page.setViewportSize({ width: 390, height: 844 });
    await settle(page);
    assert.deepEqual(await place(), before, "a resize there and back moves nothing");
    assert.equal(await page.getAttribute(".basalt-jump-to-latest", "data-shown"), "", "not at the end");
    await page.close();
  });

  test("a centred note with no time is centred to the pixel; with a time, the time stands space-1-5 after the sentence", async () => {
    const page = await open(render(`<div style={{ width: 600 }}><B.Messenger label="x" id="t"><B.StreamNote id="bare">Slip B-14 reassigned.</B.StreamNote><B.StreamNote id="timed" time="4:45 PM">Slip B-14 reassigned.</B.StreamNote></B.Messenger></div>`));
    const r = await page.evaluate(() => {
      const list = document.querySelector("#t").getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(document.querySelector("#bare .basalt-stream-note-text"));
      const words = range.getBoundingClientRect();
      const text = document.querySelector("#timed .basalt-stream-note-text").getBoundingClientRect();
      const time = document.querySelector("#timed time").getBoundingClientRect();
      return { off: (words.left + words.right) / 2 - (list.left + list.right) / 2, gap: time.left - text.right, margin: getComputedStyle(document.querySelector("#bare .basalt-stream-note-text")).marginInlineEnd };
    });
    assert.ok(Math.abs(r.off) <= 0.5, `the bare note is ${r.off}px off centre`);
    assert.equal(r.margin, "0px");
    assert.ok(Math.abs(r.gap - 6) <= 0.5, `the time stands ${r.gap}px after`);
    await page.close();
  });
});
