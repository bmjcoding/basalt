// Round 102's "before" pictures (chat round, PR 1; the decision's 5.1: "Before is the prototype's own capture"): the approved prototype `chat-a2` as its
// own built page draws it, in both themes at 2x, written as JPEGs under assets/round-102 with an index the round imports. A state the prototype's page
// cannot show as it stands (three short joined bubbles, a tall middle bubble, a portrait image, the thread in a 360px pane) is its own page with its text
// shortened, a bubble cloned or a size set in place, and its picture says so. The prototype's page lives in its own worktree, outside the repository; only
// the pictures are committed.
//   node tools/review/round102-before.mjs <path to the prototype's built index.html>
//   npm run review -- 102
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../scripts/chromium-launch.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "assets", "round-102");
const [PAGE] = process.argv.slice(2);
if (!PAGE) {
  process.stderr.write("usage: node tools/review/round102-before.mjs <prototype index.html>\n");
  process.exit(2);
}
const BASE = pathToFileURL(path.resolve(PAGE)).href;

// In-page edits, run before the shot. Each works on the prototype's own markup (its class names), so its own stylesheet draws the result.
const EDITS = {
  // The main thread's port.
  port: "document.querySelector('.ca-main-scroller .ca-scroller-port')",
  /** Three short joined bubbles a side: the text shortened, the first bubble cloned as a middle one. */
  short: `(() => {
    const port = document.querySelector('.ca-main-scroller .ca-scroller-port');
    const group = (firstId, lastId, words) => {
      const first = port.querySelector('[data-entry-id="' + firstId + '"]');
      const last = port.querySelector('[data-entry-id="' + lastId + '"]');
      for (const row of [first, last]) row.querySelectorAll('.ca-bubble-quote, .ca-bubble-media, .ca-bubble-attach-list, .ca-bubble-code, .ca-bubble-checks').forEach((n) => n.remove());
      const set = (row, text) => { const ps = row.querySelectorAll('.ca-bubble-p'); ps.forEach((p, i) => { if (i) p.remove(); else p.textContent = text; }); };
      set(first, words[0]); set(last, words[2]);
      const middle = first.cloneNode(true);
      middle.setAttribute('data-group-pos', 'middle');
      middle.querySelectorAll('[data-group-pos]').forEach((n) => n.setAttribute('data-group-pos', 'middle'));
      middle.querySelector('.ca-msg-sender-head')?.remove();
      set(middle, words[1]);
      last.before(middle);
      return first;
    };
    const top = group('m-2', 'm-3', ['Clear.', 'Lines fast.', 'OK?']);
    group('m-own-1', 'm-own-2', ['Yes.', 'Go.', 'Thanks.']);
    port.scrollTop = top.offsetTop - 16;
  })()`,
  /** The compact card's thread, its text shortened and its own bubbles made three. */
  shortSm: `(() => {
    const port = document.querySelector('.ca-desk-scroller .ca-scroller-port');
    const own = [...port.querySelectorAll('.ca-msg-row[data-side="own"]')];
    const theirs = port.querySelector('.ca-msg-row[data-side="other"]');
    const set = (row, text) => { const ps = row.querySelectorAll('.ca-bubble-p'); ps.forEach((p, i) => { if (i) p.remove(); else p.textContent = text; }); };
    if (theirs) set(theirs, 'Clear.');
    if (own.length >= 2) {
      set(own[0], 'Yes.'); set(own[own.length - 1], 'Thanks.');
      const middle = own[0].cloneNode(true);
      middle.setAttribute('data-group-pos', 'middle');
      middle.querySelectorAll('[data-group-pos]').forEach((n) => n.setAttribute('data-group-pos', 'middle'));
      set(middle, 'Go.');
      own[own.length - 1].before(middle);
    }
    port.scrollTop = 0;
    document.querySelector('.ca-desk-card').scrollIntoView({ block: 'start' });
  })()`,
  /** A tall middle bubble in Maren's group: the first bubble cloned as a middle one with a long text. */
  tall: `(() => {
    const port = document.querySelector('.ca-main-scroller .ca-scroller-port');
    const first = port.querySelector('[data-entry-id="m-2"]');
    const middle = first.cloneNode(true);
    middle.setAttribute('data-group-pos', 'middle');
    middle.setAttribute('data-wt-tall', '');
    middle.querySelectorAll('[data-group-pos]').forEach((n) => n.setAttribute('data-group-pos', 'middle'));
    middle.querySelector('.ca-msg-sender-head')?.remove();
    middle.querySelector('.ca-bubble-p').textContent = 'Phase load is balanced and ground-fault leakage is back below 30 mA after drying the seal. The breaker held through the morning test at 240 V, the relay answered every poll, and the meter log shows no trip since 05:40. Safe to plug Kestrel in as soon as lines are fast.';
    port.querySelector('[data-entry-id="m-3"]').before(middle);
    port.scrollTop = first.offsetTop - 16;
  })()`,
  /** The first image's size set to 850 by 1600 (a portrait photo), and scrolled to. */
  portrait: `(() => {
    const port = document.querySelector('.ca-main-scroller .ca-scroller-port');
    const frame = port.querySelector('.ca-bubble-media-frame');
    frame.style.aspectRatio = '850 / 1600';
    const img = frame.querySelector('img'); img.setAttribute('width', '850'); img.setAttribute('height', '1600');
    const dim = frame.closest('.ca-bubble-media').querySelector('.ca-bubble-media-dim'); if (dim) dim.textContent = '850 × 1600 · 4.2 KB';
    port.scrollTop = frame.closest('.ca-msg-row').offsetTop - 16;
  })()`,
  /** The main card drawn 360 wide, beside nothing, at 1440. */
  pane: `(() => {
    const panel = document.querySelector('.ca-main-scroller').closest('.ca-panel');
    panel.style.width = '360px'; panel.style.maxWidth = '360px';
    const port = document.querySelector('.ca-main-scroller .ca-scroller-port');
    port.scrollTop = 0;
  })()`,
  bottom: "(() => { const port = document.querySelector('.ca-main-scroller .ca-scroller-port'); port.scrollTop = port.scrollHeight; })()",
};

// Each picture: its name, the window's width, the query, an edit, and what to shoot: the window, or an element (a selector) with room round it.
const SHOTS = [
  { name: "thread", width: 1440, query: "scrollBottom=1" },
  { name: "thread", width: 390, query: "scrollBottom=1" },
  { name: "thread-top", width: 1440, query: "" },
  { name: "thread-top", width: 390, query: "" },
  { name: "rtl", width: 1440, query: "dir=rtl" },
  { name: "touch-actions", width: 390, query: "" },
  { name: "short-joined", width: 390, query: "", edit: "short", clip: ".ca-main-scroller" },
  { name: "short-joined-sm", width: 390, query: "", edit: "shortSm", clip: ".ca-desk-card" },
  { name: "tall-middle", width: 1440, query: "", edit: "tall", hover: "[data-wt-tall] .ca-bubble", clip: ".ca-main-scroller" },
  { name: "pane-360", width: 1440, query: "", edit: "pane", clip: ".ca-main-scroller" },
  { name: "portrait", width: 390, query: "", edit: "portrait", clip: ".ca-main-scroller" },
  { name: "note", width: 1440, query: "", clip: '.ca-main-scroller [data-entry-id="note-1"]' },
  { name: "note", width: 390, query: "", clip: '.ca-main-scroller [data-entry-id="note-1"]' },
  { name: "failed", width: 1440, query: "scrollBottom=1&errorPos=inset", clip: '.ca-main-scroller [data-entry-id="m-7"]' },
  { name: "failed", width: 390, query: "scrollBottom=1&errorPos=inset", clip: '.ca-main-scroller [data-entry-id="m-7"]' },
  { name: "failed-tooltip", width: 1440, query: "scrollBottom=1&errorPos=inset&errorTooltip=open", clip: '.ca-main-scroller [data-entry-id="m-7"]', room: 72 },
  { name: "failed-tooltip", width: 390, query: "scrollBottom=1&errorPos=inset&errorTooltip=open", clip: '.ca-main-scroller [data-entry-id="m-7"]', room: 72 },
  { name: "failed-popover", width: 1440, query: "scrollBottom=1&errorPos=inset&errorPopover=open", clip: '.ca-main-scroller [data-entry-id="m-7"]', room: 200 },
  { name: "failed-popover", width: 390, query: "scrollBottom=1&errorPos=inset&errorPopover=open", clip: '.ca-main-scroller [data-entry-id="m-7"]', room: 200 },
  { name: "jump", width: 1440, query: "", clip: ".ca-main-scroller" },
  { name: "jump", width: 390, query: "", clip: ".ca-main-scroller" },
  { name: "card-sm", width: 1440, query: "", clip: ".ca-desk-card" },
  { name: "card-sm", width: 390, query: "", clip: ".ca-desk-card" },
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(launchOptions());
const written = [];
for (const shot of SHOTS) {
  for (const theme of ["dark", "light"]) {
    const phone = shot.width < 720;
    const page = await browser.newPage({ viewport: { width: shot.width, height: phone ? 844 : 900 }, deviceScaleFactor: 2, hasTouch: phone, isMobile: phone });
    await page.goto(`${BASE}?theme=${theme}${shot.query ? `&${shot.query}` : ""}#bubbles`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    if (shot.edit) await page.evaluate(EDITS[shot.edit]);
    await page.waitForTimeout(300);
    if (shot.hover) { await page.hover(shot.hover); await page.waitForTimeout(300); }
    const file = `${shot.name}-${shot.width}-${theme}.jpg`;
    let box = null;
    if (shot.clip) {
      const el = page.locator(shot.clip).first();
      await el.scrollIntoViewIfNeeded();
      await page.waitForTimeout(150);
      const b = await el.boundingBox();
      const room = shot.room ?? 16;
      if (b) {
        const top = Math.max(0, b.y - room);
        box = { x: Math.max(0, b.x - 16), y: top, width: Math.min(shot.width, b.width + 32), height: Math.min((phone ? 844 : 900) - top, b.height + room + 16) };
      }
    }
    await page.screenshot({ path: path.join(OUT, file), type: "jpeg", quality: 72, ...(box ? { clip: box } : {}) });
    written.push({ key: `${shot.name}-${shot.width}-${theme}`, file, width: Math.round(box ? box.width : shot.width), full: !box });
    await page.close();
  }
}
await browser.close();

const ident = (key) => `p_${key.replace(/[^a-z0-9]/gi, "_")}`;
const index = [
  "// Written by tools/review/round102-before.mjs: the prototype's own pictures for round 102's \"before\" states, each with the CSS width it was taken at",
  "// and whether it is a whole window (`full`) or a part of one.",
  ...written.map((w) => `import ${ident(w.key)} from "./${w.file}";`),
  "",
  "export const PICTURES: Record<string, { src: string; width: number; full: boolean }> = {",
  ...written.map((w) => `  "${w.key}": { src: ${ident(w.key)}, width: ${w.width}, full: ${w.full} },`),
  "};",
  "",
].join("\n");
fs.writeFileSync(path.join(OUT, "index.ts"), index);
console.log(`${written.length} pictures in ${path.relative(process.cwd(), OUT)}`);
