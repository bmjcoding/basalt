// Round 104's "before" pictures (chat round, PR 2, the composer's tray; the decision's 5.1: "Before is the prototype's own capture"): the approved prototype
// `chat-a2` as its own built page draws its composer, in both themes at 2x, written as JPEGs under assets/round-104 with an index the round imports. The
// prototype's page lives in its own worktree, outside the repository; only the pictures are committed. A state its page shows only after a press (the edit
// band, the typing field focused, the sending demo) is pressed in place, and its picture says so.
//   node tools/review/round104-before.mjs <path to the prototype's built index.html>
//   npm run review -- 104
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../scripts/chromium-launch.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "assets", "round-104");
const [PAGE] = process.argv.slice(2);
if (!PAGE) {
  process.stderr.write("usage: node tools/review/round104-before.mjs <prototype index.html>\n");
  process.exit(2);
}
const BASE = pathToFileURL(path.resolve(PAGE)).href;

const STATES = 'section[aria-labelledby="composer-states-heading"]';
// In-page actions, run before the shot, on the prototype's own markup (its class names and ids), so its own stylesheet draws the result.
const ACTIONS = {
  /** The typing field focused (the frame's ring) and the sending demo switched on. */
  states: async (page) => {
    const sending = page.locator(`${STATES} .ca-state-card`).filter({ hasText: "Sending" }).getByRole("button", { name: "Sending" });
    if (await sending.count()) await sending.first().click();
    await page.locator("#state-typing-composer textarea").focus();
  },
  /** Edit pressed on the failed own message: the composer's edit band. */
  editing: async (page) => {
    const m7 = page.locator('.ca-main-scroller [data-entry-id="m-7"]');
    await m7.scrollIntoViewIfNeeded();
    await m7.hover();
    await page.waitForTimeout(150);
    const edit = m7.locator('[data-action="edit"]');
    if (await edit.count()) await edit.first().click({ force: true });
    await page.waitForTimeout(300);
  },
};

// Each picture: its name, the window's width, the query, an action, and the element to shoot with room round it.
const SHOTS = [
  { name: "states", width: 1440, query: "", action: "states", clip: STATES },
  { name: "states", width: 390, query: "", action: "states", clip: STATES },
  { name: "full", width: 1440, query: "", clip: "#state-full-composer-card" },
  { name: "full", width: 390, query: "", clip: "#state-full-composer-card" },
  { name: "full-rtl", width: 390, query: "dir=rtl", clip: "#state-full-composer-card" },
  { name: "rtl", width: 1440, query: "dir=rtl", clip: STATES },
  { name: "editing", width: 1440, query: "scrollBottom=1", action: "editing", clip: "#main-bubbles-composer" },
  { name: "editing", width: 390, query: "scrollBottom=1", action: "editing", clip: "#main-bubbles-composer" },
];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });
const browser = await chromium.launch(launchOptions());
const written = [];
for (const shot of SHOTS) {
  for (const theme of ["dark", "light"]) {
    const phone = shot.width < 720;
    const height = phone ? 844 : 900;
    const page = await browser.newPage({ viewport: { width: shot.width, height }, deviceScaleFactor: 2, hasTouch: phone, isMobile: phone });
    await page.goto(`${BASE}?theme=${theme}&layout=both&fill=neutral${shot.query ? `&${shot.query}` : ""}#bubbles`);
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(900);
    if (shot.action) await ACTIONS[shot.action](page);
    const el = page.locator(shot.clip).first();
    await el.scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);
    const b = await el.boundingBox();
    const file = `${shot.name}-${shot.width}-${theme}.jpg`;
    const room = 16;
    const box = b ? { x: Math.max(0, b.x - room), y: Math.max(0, b.y - room), width: Math.min(shot.width - Math.max(0, b.x - room), b.width + 2 * room), height: Math.min(height - Math.max(0, b.y - room), b.height + 2 * room) } : null;
    await page.screenshot({ path: path.join(OUT, file), type: "jpeg", quality: 72, ...(box ? { clip: box } : {}) });
    written.push({ key: `${shot.name}-${shot.width}-${theme}`, file, width: Math.round(box ? box.width : shot.width) });
    await page.close();
  }
}
await browser.close();

const ident = (key) => `p_${key.replace(/[^a-z0-9]/gi, "_")}`;
const index = [
  "// Written by tools/review/round104-before.mjs: the prototype's own pictures for round 104's \"before\" states, each with the CSS width it was drawn at.",
  ...written.map((w) => `import ${ident(w.key)} from "./${w.file}";`),
  "",
  "export const PICTURES: Record<string, { src: string; width: number }> = {",
  ...written.map((w) => `  "${w.key}": { src: ${ident(w.key)}, width: ${w.width} },`),
  "};",
  "",
].join("\n");
fs.writeFileSync(path.join(OUT, "index.ts"), index);
console.log(`${written.length} pictures in ${path.relative(process.cwd(), OUT)}`);
