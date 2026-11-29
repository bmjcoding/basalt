// Round 106's "before" pictures (chat round, PR 4, the bubble colors; the decision's 5.1: "Before is the prototype's own capture"): the approved prototype
// `chat-a2` as its own built page draws its colour setting and a tinted thread, in both themes at 2x, written as JPEGs under assets/round-106 with an
// index the round imports. The prototype's page lives in its own worktree, outside the repository; only the pictures are committed.
//   node tools/review/round106-before.mjs <path to the prototype's built index.html>
//   npm run review -- 106
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../scripts/chromium-launch.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const OUT = path.join(HERE, "assets", "round-106");
const [PAGE] = process.argv.slice(2);
if (!PAGE) {
  process.stderr.write("usage: node tools/review/round106-before.mjs <prototype index.html>\n");
  process.exit(2);
}
const BASE = pathToFileURL(path.resolve(PAGE)).href;

const SHOTS = [
  // The setting at rest (Neutral), and with the decision's correction (hue 85°, strength 95%).
  { name: "setting", width: 1440, query: "popover=open", clip: ".ca-color-popover", room: 16 },
  { name: "setting", width: 390, query: "popover=open", clip: ".ca-color-popover", room: 16 },
  { name: "corrected", width: 1440, query: "hue=85&strength=95&popover=open", clip: ".ca-color-popover", room: 16 },
  { name: "corrected", width: 390, query: "hue=85&strength=95&popover=open", clip: ".ca-color-popover", room: 16 },
  // Hue moved from Neutral: the prototype jumps Strength to 60 (a filled bubble with white ink on the first pixel of a drag).
  { name: "hue-from-neutral", width: 1440, query: "hue=264&strength=60&popover=open", clip: ".ca-color-popover", room: 16 },
  // Pine at 154° on the thread, and the other presets the prototype draws.
  { name: "thread-pine", width: 1440, query: "preset=pine&scrollBottom=1", clip: ".ca-main-scroller" },
  { name: "thread-cobalt", width: 1440, query: "preset=cobalt&scrollBottom=1", clip: ".ca-main-scroller" },
  // Stone on the prototype's curve (#f0dfce in light), which this build pins three steps lighter (the decider's ruling 2 on #206).
  { name: "thread-stone", width: 1440, query: "preset=stone&scrollBottom=1", clip: ".ca-main-scroller" },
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
    const file = `${shot.name}-${shot.width}-${theme}.jpg`;
    let box = null;
    if (shot.clip) {
      const el = page.locator(shot.clip).first();
      await el.waitFor({ state: "visible", timeout: 5000 });
      await page.waitForTimeout(150);
      const b = await el.boundingBox();
      const room = shot.room ?? 16;
      if (b) {
        const top = Math.max(0, b.y - room);
        const left = Math.max(0, b.x - 16);
        box = { x: left, y: top, width: Math.min(shot.width - left, b.width + 32), height: Math.min((phone ? 844 : 900) - top, b.height + room + 16) };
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
  "// Written by tools/review/round106-before.mjs: the prototype's own pictures for round 106's \"before\" states, each with the CSS width it was taken at",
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
