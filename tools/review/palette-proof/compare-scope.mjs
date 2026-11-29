// The palette proof's interior comparison (cimip-gaps-3 T10, DECISIONS 422, section 12): the inside of a basalt scope within a tint against the same
// region of another shot. The fixture's #root has 24px of padding, so the scope is the box 24 CSS px in on every side (48 device px at 2x), as wide as the
// viewport less 48 CSS px. Outside that box is the tint's own ground (the frame, and content that overflows the scope at 390), which is not Basalt's
// to keep.
//
//   node tools/review/palette-proof/compare-scope.mjs <dirA> <dirB> [prefixA] [prefixB]
//
// compares every <dirA>/<prefixA>*.png with <dirB>/<prefixB>*.png (the rest of the name the same), pixel for pixel inside the box. The prefixes default to
// "nested-". Exits 1 if any image differs inside the box, or if none was compared. A pixel differs when any channel differs at all.
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const require = createRequire(path.join(here, "..", "..", "..", "packages", "react", "package.json"));
const { chromium } = require("playwright");

const [dirA, dirB, prefixA = "nested-", prefixB = "nested-"] = process.argv.slice(2);
if (!dirA || !dirB) {
  console.error("usage: compare-scope.mjs <dirA> <dirB> [prefixA] [prefixB]");
  process.exit(2);
}
const names = fs.readdirSync(dirA).filter((n) => n.startsWith(prefixA) && n.endsWith(".png")).sort();
if (!names.length) {
  console.error(`compare-scope: no ${prefixA}*.png in ${dirA}`);
  process.exit(1);
}
const browser = await chromium.launch(launchOptions());
const page = await browser.newPage();
let same = 0;
let bad = 0;
for (const name of names) {
  const other = prefixB + name.slice(prefixA.length);
  const fileB = path.join(dirB, other);
  if (!fs.existsSync(fileB)) { console.log(`MISSING  ${other}`); bad += 1; continue; }
  const width = name.includes("-1440-") ? 1440 : 390;
  const box = [48, 48, 48 + (width - 48) * 2];
  const result = await page.evaluate(async ([x, y, [left, top, right]]) => {
    const load = async (b64) => { const img = new Image(); img.src = `data:image/png;base64,${b64}`; await img.decode(); const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const ctx = c.getContext("2d"); ctx.drawImage(img, 0, 0); return { w: img.width, h: img.height, data: ctx.getImageData(0, 0, img.width, img.height).data }; };
    const p = await load(x);
    const q = await load(y);
    if (p.w !== q.w || p.h !== q.h) return { size: [p.w, p.h, q.w, q.h] };
    const bottom = p.h - top;
    let differing = 0;
    let total = 0;
    let [x0, y0, x1, y1] = [p.w, p.h, -1, -1];
    for (let row = top; row < bottom; row++) {
      for (let col = left; col < Math.min(right, p.w); col++) {
        total += 1;
        const i = (row * p.w + col) * 4;
        if (p.data[i] === q.data[i] && p.data[i + 1] === q.data[i + 1] && p.data[i + 2] === q.data[i + 2] && p.data[i + 3] === q.data[i + 3]) continue;
        differing += 1;
        if (col < x0) x0 = col; if (row < y0) y0 = row; if (col > x1) x1 = col; if (row > y1) y1 = row;
      }
    }
    return { differing, total, box: differing ? [x0, y0, x1, y1] : null };
  }, [fs.readFileSync(path.join(dirA, name)).toString("base64"), fs.readFileSync(fileB).toString("base64"), box]);
  if (result.size) { console.log(`SIZE     ${name}: ${result.size[0]}x${result.size[1]} against ${result.size[2]}x${result.size[3]}`); bad += 1; }
  else if (result.differing) { console.log(`DIFFERS  ${name} against ${other}: ${result.differing} of ${result.total} pixels inside the scope, within x ${result.box[0]}–${result.box[2]}, y ${result.box[1]}–${result.box[3]}`); bad += 1; }
  else same += 1;
}
await browser.close();
console.log(`${names.length} images: ${same} identical inside the scope (0 differing pixels), ${bad} not`);
if (bad) process.exitCode = 1;
