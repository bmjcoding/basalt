// Reserved room in the HTML skill (DECISIONS 336), in a browser, beside packages/react/test/reserved-room.test.mjs: the heads the skill hangs by itself
// (the panel head, the code head, the terminal's compact copy, a card's row of 20px marks). The toast's targets, the search dialog's held top and the
// selection column left with their modules (the HTML skill audit, 29 Nov 2026). The data is synthetic.
// WRITTEN, NOT RUN: browser tests are paused (DECISIONS 330).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { settle } from "../../../packages/react/test/support.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const DIRS = ["ltr", "rtl"];
const hit = `(el) => { const r = el.getBoundingClientRect(); const s = el.offsetWidth ? r.width / el.offsetWidth : 1; const b = getComputedStyle(el, "::before"); if (b.content === "none" || b.position !== "absolute") return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height }; const n = (v) => (v === "auto" ? 0 : parseFloat(v)) * s; const x = { left: r.left + n(b.left), top: r.top + n(b.top), right: r.right - n(b.right), bottom: r.bottom - n(b.bottom) }; return { ...x, width: x.right - x.left, height: x.bottom - x.top }; }`;
const page = async (body, { theme = "dark", dir = "ltr", width = 1440, touch = false } = {}) => {
  const { page: p, errors } = await openHtml(browser, compose(`<title>Reserved room</title>${body}`, { fonts: true }).html, { scheme: theme, width, touch });
  await p.evaluate(([theme, dir]) => { document.documentElement.setAttribute("data-theme", theme); document.documentElement.dir = dir; }, [theme, dir]);
  await p.addScriptTag({ content: `window.__hit = ${hit};` });
  await settle(p);
  p.errors = errors;
  assert.equal(await p.evaluate(() => innerWidth), width);
  return p;
};

/** As React's: what the control shows from the head's inner edge on its side, its box to that edge, its hang, and its focused ring. */
const line = (p, head, control, side) => p.evaluate(([head, control, side]) => {
  const visible = (root, sel) => [...root.querySelectorAll(sel)].find((el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== "hidden");
  const h = visible(document, head);
  const c = visible(h, control);
  const hs = getComputedStyle(h); const hr = h.getBoundingClientRect(); const rtl = hs.direction === "rtl";
  const innerStart = rtl ? hr.right - parseFloat(hs.borderRightWidth) : hr.left + parseFloat(hs.borderLeftWidth);
  const innerEnd = rtl ? hr.left + parseFloat(hs.borderLeftWidth) : hr.right - parseFloat(hs.borderRightWidth);
  const glyph = c.querySelector("svg");
  const range = document.createRange(); range.selectNodeContents(c);
  const shownRect = glyph && !c.textContent.trim() ? glyph.getBoundingClientRect() : range.getBoundingClientRect();
  const cr = c.getBoundingClientRect();
  const at = (x) => (side === "end" ? Math.abs(innerEnd - x) : Math.abs(x - innerStart));
  const shown = side === "end" ? at(rtl ? shownRect.left : shownRect.right) : at(rtl ? shownRect.right : shownRect.left);
  const clear = side === "end" ? at(rtl ? cr.left : cr.right) : at(rtl ? cr.right : cr.left);
  const cs = getComputedStyle(c);
  const hang = -parseFloat(side === "end" ? cs.marginInlineEnd : cs.marginInlineStart);
  c.focus({ focusVisible: true });
  const fs = getComputedStyle(c);
  return { shown, clear, hang, focused: document.activeElement === c, ring: parseFloat(fs.outlineOffset), outline: [fs.outlineStyle, parseFloat(fs.outlineWidth)], box: [cr.left, cr.top, cr.right, cr.bottom], head: [hr.left, hr.top, hr.right, hr.bottom] };
}, [head, control, side]);
const ringIsWhole = (m, want) => {
  assert.ok(m.focused);
  assert.equal(m.ring, want);
  assert.deepEqual(m.outline, ["solid", 2]);
  const reach = m.ring + 2;
  assert.ok(m.box[0] - reach >= m.head[0] - 0.5 && m.box[2] + reach <= m.head[2] + 0.5 && m.box[1] - reach >= m.head[1] - 0.5 && m.box[3] + reach <= m.head[3] + 0.5, "the ring is inside the head");
};

const MARKS = `<ul class="links" data-icon-only data-size="20" aria-label="Elsewhere"><li><a class="btn" data-variant="ghost" data-icon-only href="#g" aria-label="GitHub"><i data-icon="GithubLogo"></i></a></li><li><a class="btn" data-variant="ghost" data-icon-only href="#x" aria-label="X"><i data-icon="XLogo"></i></a></li></ul>`;
// [name, body, head, control, side, widths: { width: [shown, ring, hang] }]
// Take A′ PR 2: a panel head's sides and a card's inset are 20 (the decider kept the head at 20, unscoped), so the line moves from 16 to 20.
const SITES = [
  ["the core's panel head", `<main class="page"><div class="panel"><div class="panel-head"><span>A panel head</span><span class="spacer"></span><button class="btn" data-variant="ghost" data-size="sm">Edit</button></div><div class="panel-pad">Body.</div></div></main>`, ".panel-head", ".btn", "end", { 1440: [20, 2, 10] }],
  ["the code head's Copy", `<main class="page"><div class="code"><div class="code-head"><span>alerts.json</span><span class="spacer"></span><button class="btn" data-variant="ghost" data-size="sm" data-edge="end" data-copy="#c1"><span data-glyph="copy"></span><span>Copy</span></button></div><pre class="code-body" tabindex="0"><code id="c1">{ "alerts": 3 }</code></pre></div></main>`, ".code-head", ".btn", "end", { 1440: [16, 2, 10] }],
  ["the terminal's compact copy", `<main class="page"><figure class="code terminal"><figcaption>Deploy</figcaption><pre class="code-body" tabindex="0"><code><span data-kind="command">npm ci</span></code></pre></figure></main>`, ".terminal figcaption, .terminal .code-head", ".btn[data-icon-only]", "end", { 390: [16, -2, 14] }],
  ["a card's row of 20px marks", `<main class="page"><div class="card" style="width: 280px"><p style="margin: 0 0 12px">Ada Byron</p>${MARKS}</div></main>`, ".card", ".links .btn", "start", { 1440: [20, 2, 6], 390: [20, 2, 12] }],
];

describe("The heads the skill hangs by itself", () => {
  for (const [name, body, head, control, side, widths] of SITES) {
    for (const [width, [shown, ring, hang]] of Object.entries(widths)) {
      for (const dir of DIRS) {
        for (const theme of THEMES) {
          test(`${name}, ${width}, ${dir}, ${theme}: on the head's line, hung ${hang}, its ring at ${ring} and whole`, async () => {
            const p = await page(body, { theme, dir, width: Number(width), touch: width === "390" });
            const m = await line(p, head, control, side);
            assert.ok(Math.abs(m.shown - shown) <= 0.5, `shown ${m.shown}, want ${shown}`);
            assert.ok(Math.abs(m.hang - hang) <= 0.5, `hang ${m.hang}, want ${hang}`);
            ringIsWhole(m, ring);
            assert.deepEqual(p.errors, []);
            await p.close();
          });
        }
      }
    }
  }
});
