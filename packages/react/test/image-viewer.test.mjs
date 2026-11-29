// The image viewer (the chat round, PR 3: Fable's decision 2.8, 6.2 B1 and section 5.2's "Viewer" list): Fit never over 100%, the steps, +, − and 0 only
// with focus in the stage and never with a modifier, the stage scrolling by keys, the arrows at Fit, the double press, the names at 390, focus returning,
// Download, and the diagram viewer's output unchanged by the shared controller. In Chromium against the built package. The implementation has not been
// reviewed; these tests are written and not run (DECISIONS 359): the first run is the next gate that runs browser tests.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, pkg } from "./support.mjs";

const P = "basalt-image-viewer";
const LADDER = [25, 33, 50, 67, 75, 100, 125, 150, 200, 300, 400];

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

// The host: three images (a wide one, a small one and a tall one, each an SVG of known size), three thumbnails that open the viewer, and
// `window.__set(props)` for the viewer's other props. `window.__log` records what the viewer asked for.
const HOST = `
const svg = (w, h, fill) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" fill="' + fill + '"/><rect x="10" y="10" width="20" height="20" fill="#fff"/></svg>');
const IMAGES = [
  { src: svg(1600, 850, "#123"), width: 1600, height: 850, alt: "A wide drawing", name: "wide-drawing.svg", facts: ["1600 × 850", "4.2 KB"], href: "/files/wide-drawing.svg" },
  { src: svg(200, 100, "#321"), width: 200, height: 100, alt: "A small drawing", name: "small-drawing.svg", facts: ["200 × 100"] },
  { src: svg(850, 1600, "#231"), width: 850, height: 1600, alt: "A tall drawing", name: "tall-drawing.svg", facts: ["850 × 1600"], href: "/files/tall-drawing.svg" },
];
window.__log = [];
function Host() {
  const [index, setIndex] = React.useState(null);
  const [extra, setExtra] = React.useState({});
  const [dir, setDir] = React.useState(undefined);
  const openers = [React.useRef(null), React.useRef(null), React.useRef(null)];
  const [from, setFrom] = React.useState(0);
  window.__set = (next) => flushSync(() => { if ("dir" in next) setDir(next.dir); const { dir: _d, ...rest } = next; setExtra((e) => ({ ...e, ...rest })); });
  window.__index = () => index;
  const images = extra.images ?? IMAGES;
  return (
    <div dir={dir} style={{ padding: 24 }}>
      {images.map((image, i) => <button key={image.name} id={"thumb-" + i} ref={openers[i]} type="button" onClick={() => { setFrom(i); setIndex(i); }}>{image.name}</button>)}
      <button id="elsewhere" type="button">Elsewhere</button>
      <B.ImageViewer images={images} index={index} onIndexChange={(i) => { window.__log.push(["index", i]); setIndex(i); }} onClose={() => { window.__log.push(["close"]); setIndex(null); }} opener={extra.noOpener ? undefined : openers[from]} onDownload={extra.withDownload ? (image, i) => window.__log.push(["download", image.name, i]) : undefined} />
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Host />);`;

const frames = (page, n = 3) => page.evaluate((n) => new Promise((resolve) => { let k = 0; const step = () => (++k >= n ? resolve() : requestAnimationFrame(step)); requestAnimationFrame(step); }), n);

async function viewerPage({ theme = "dark", width = 1440, height = 900, touch = false } = {}) {
  const { page, errors } = await fixturePage(browser, HOST, { theme, standards: true, viewport: { width, height }, hasTouch: touch, isMobile: touch });
  if (touch) await page.evaluate(() => { const meta = document.createElement("meta"); meta.name = "viewport"; meta.content = "width=device-width, initial-scale=1"; document.head.append(meta); });
  await frames(page, 4);
  return { page, errors };
}

/** Opens the viewer from thumbnail `i` and waits until the dialog is open, the image laid out and its entrance done. */
async function open(page, i = 0, { tap = false } = {}) {
  const thumb = page.locator(`#thumb-${i}`);
  if (tap) await thumb.tap(); else await thumb.click();
  await page.waitForSelector(`dialog.${P}[open] .${P}-img`);
  await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
  await frames(page, 3);
}
const level = async (page) => Number((await page.locator(`.${P}-level > span`).textContent()).replace("%", ""));
const zoomOf = (page) => page.evaluate((P) => { const m = /scale\(([\d.]+)\)/.exec(document.querySelector(`.${P}-layer`).style.transform); return m ? Number(m[1]) : 1; }, P);
const button = (page, name) => page.getByRole("button", { name, exact: true });

describe("the dialog", () => {
  for (const theme of ["dark", "light"]) {
    test(`${theme}: at 1440 by 900 the window less 16, radius 12; it opens with focus on the stage; Esc closes it and focus returns to the thumbnail`, async () => {
      const { page, errors } = await viewerPage({ theme });
      await open(page, 0);
      const box = await page.locator(`dialog.${P}`).evaluate((d) => { const r = d.getBoundingClientRect(); return [Math.round(r.x), Math.round(r.y), Math.round(r.width), Math.round(r.height), getComputedStyle(d).borderTopLeftRadius]; });
      assert.deepEqual(box, [16, 16, 1408, 868, "12px"]);
      assert.equal(await page.evaluate((P) => document.activeElement?.classList.contains(`${P}-stage`), P), true);
      assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).overflow), "hidden");
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => window.__log.some((e) => e[0] === "close"));
      assert.equal(await page.evaluate(() => document.activeElement?.id), "thumb-0");
      assert.deepEqual(errors, []);
      await page.close();
    });
  }
  test("Close and a press on the scrim close it; with no opener given, focus returns to what held it as it opened", async () => {
    const { page } = await viewerPage();
    await page.evaluate(() => window.__set({ noOpener: true }));
    await open(page, 2);
    await button(page, "Close").click();
    await page.waitForFunction(() => window.__log.filter((e) => e[0] === "close").length === 1);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "thumb-2");
    await open(page, 0);
    await page.mouse.click(4, 4);
    await page.waitForFunction(() => window.__log.filter((e) => e[0] === "close").length === 2);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "thumb-0");
    await page.close();
  });
  test("the head holds the name, the facts and the count, each isolated; the image is bare in a level-2 stage", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const head = await page.evaluate((P) => {
      const d = document.querySelector(`dialog.${P}`);
      const img = d.querySelector(`.${P}-img`);
      const stage = d.querySelector(`.${P}-stage`);
      return {
        title: d.querySelector(".basalt-dialog-title").textContent, titled: d.getAttribute("aria-labelledby") === d.querySelector(".basalt-dialog-title").id,
        bdis: [...d.querySelectorAll(`.${P}-facts bdi`)].map((b) => b.textContent), named: d.querySelector(".basalt-dialog-title bdi") !== null,
        radius: getComputedStyle(img).borderTopLeftRadius, border: getComputedStyle(img).borderTopWidth, level: stage.getAttribute("data-level"), dialogLevel: d.getAttribute("data-level"),
      };
    }, P);
    assert.equal(head.title, "wide-drawing.svg");
    assert.ok(head.titled && head.named);
    assert.deepEqual(head.bdis, ["1600 × 850", "4.2 KB", "1 of 3"]);
    assert.deepEqual([head.radius, head.border, head.level, head.dialogLevel], ["0px", "0px", "2", "1"]);
    await page.close();
  });
});

describe("Fit and the steps", () => {
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    test(`at ${w} by ${h}: Fit never enlarges an image past 100%; a large image opens at the largest whole per cent that shows it whole`, async () => {
      const { page } = await viewerPage({ width: w, height: h, touch: w < 720 });
      await open(page, 1, { tap: w < 720 });
      // The small image (200 by 100) fits at far more than 100%: Fit is 100%, and Fit, Actual size and Zoom out have nothing to do.
      assert.equal(await level(page), 100);
      assert.equal(await zoomOf(page), 1);
      for (const name of ["Fit", "Actual size", "Zoom out"]) assert.equal(await button(page, name).getAttribute("aria-disabled"), "true", name);
      await page.keyboard.press("Escape");
      await page.waitForFunction(() => window.__index() === null);
      await open(page, 0, { tap: w < 720 });
      const fit = await page.evaluate((P) => {
        const stage = document.querySelector(`.${P}-stage`), sizer = document.querySelector(`.${P}-sizer`);
        const pad = parseFloat(getComputedStyle(sizer).paddingTop);
        return { cw: stage.clientWidth - 2 * pad, ch: stage.clientHeight - 2 * pad };
      }, P);
      const want = Math.min(100, Math.floor(Math.min(fit.cw / 1600, fit.ch / 850) * 100 + 1e-6));
      assert.equal(await level(page), want);
      assert.ok(want < 100);
      assert.equal(await button(page, "Fit").getAttribute("aria-disabled"), "true");
      assert.equal(await button(page, "Actual size").getAttribute("aria-disabled"), null);
      await page.close();
    });
  }
  test("Zoom in steps through the ladder above Fit to 400% and stops; Zoom out steps back to Fit; Actual size is 100%; neither Fit nor Actual size is ever pressed", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    const seen = [];
    for (let i = 0; i < 12; i++) {
      if (await button(page, "Zoom in").getAttribute("aria-disabled") === "true") break;
      await button(page, "Zoom in").click();
      seen.push(await level(page));
    }
    assert.deepEqual(seen, LADDER.filter((s) => s > fit));
    assert.equal(await zoomOf(page), 4);
    for (let i = 0; i < 12; i++) {
      if (await button(page, "Zoom out").getAttribute("aria-disabled") === "true") break;
      await button(page, "Zoom out").click();
    }
    assert.equal(await level(page), fit);
    await button(page, "Actual size").click();
    assert.equal(await level(page), 100);
    assert.equal(await page.locator(`dialog.${P} [aria-pressed]`).count(), 0);
    await page.close();
  });
  test("the level is spoken once it rests, in the one polite line", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    await button(page, "Actual size").click();
    await page.waitForFunction((P) => document.querySelector(`.${P}-foot [role=status]`)?.textContent === "Zoom 100%", P);
    await page.close();
  });
});

describe("keys", () => {
  test("+, − and 0 zoom only while focus is in the stage, and never with Ctrl, ⌘ or Alt", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    for (const mod of ["Control", "Meta", "Alt"]) {
      await page.keyboard.press(`${mod}+=`);
      await page.keyboard.press(`${mod}+-`);
      assert.equal(await level(page), fit, mod);
    }
    await page.keyboard.press("+");
    const up = await level(page);
    assert.ok(up > fit);
    await page.keyboard.press("-");
    assert.equal(await level(page), fit);
    await page.keyboard.press("+");
    await page.keyboard.press("0");
    assert.equal(await level(page), fit);
    // Focus on a control: the keys are the control's, not the zoom's.
    await button(page, "Actual size").focus();
    await page.keyboard.press("+");
    await page.keyboard.press("0");
    assert.equal(await level(page), fit);
    await page.close();
  });
  test("zoomed, the arrows scroll the stage and keep the image; at Fit the inline arrows go to the next and previous image, wrapping", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => window.__index() === 1);
    await page.keyboard.press("ArrowLeft");
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(() => window.__index() === 2);
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => window.__index() === 0);
    await frames(page);
    assert.equal(await page.locator(".basalt-dialog-title").textContent(), "wide-drawing.svg");
    // Zoomed: the arrows scroll, as a scrolling box's do.
    await button(page, "Actual size").click();
    await page.locator(`.${P}-stage`).focus();
    const s0 = await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]);
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("ArrowDown");
    await frames(page, 6);
    const s1 = await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]);
    assert.ok(s1[0] > s0[0] && s1[1] > s0[1], `${s0} to ${s1}`);
    assert.equal(await page.evaluate(() => window.__index()), 0);
    await page.close();
  });
  test("right to left the arrows at Fit mirror: the left arrow is the next image; the dialog takes the opener's direction; Previous points right", async () => {
    const { page } = await viewerPage();
    await page.evaluate(() => window.__set({ dir: "rtl" }));
    await open(page, 0);
    assert.equal(await page.locator(`dialog.${P}`).evaluate((d) => getComputedStyle(d).direction), "rtl");
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(() => window.__index() === 1);
    const prev = await button(page, "Previous image").evaluate((b) => getComputedStyle(b.querySelector("svg")).transform);
    assert.match(prev, /^matrix\(-1, 0, 0, 1/);
    await page.close();
  });
  test("a new image opens at Fit from its start, whatever the last was zoomed to", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    await button(page, "Zoom in").click();
    await button(page, "Zoom in").click();
    await button(page, "Next image").click();
    await page.waitForFunction(() => window.__index() === 1);
    await frames(page);
    assert.equal(await level(page), 100);
    await button(page, "Previous image").click();
    await page.waitForFunction(() => window.__index() === 0);
    await frames(page);
    assert.equal(await level(page), fit);
    assert.deepEqual(await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]), [0, 0]);
    await page.close();
  });
});

describe("pan and the double press", () => {
  test("a double press goes from Fit to Actual size about the pointer and back; a drag past space-1 pans and never toggles", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    const r = await page.locator(`.${P}-img`).boundingBox();
    await page.mouse.dblclick(r.x + r.width / 4, r.y + r.height / 4);
    assert.equal(await level(page), 100);
    const before = await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]);
    await page.mouse.move(700, 450);
    await page.mouse.down();
    await page.mouse.move(600, 400, { steps: 5 });
    await page.mouse.up();
    const panned = await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]);
    assert.ok(panned[0] > before[0] && panned[1] > before[1], `${before} to ${panned}`);
    assert.equal(await level(page), 100);
    await page.mouse.dblclick(700, 450);
    assert.equal(await level(page), fit);
    await page.close();
  });
});

describe("at 390, on touch", () => {
  test("every control has its name (Download with the file's), is at least 44 by 44, and nothing overflows the window", async () => {
    const { page, errors } = await viewerPage({ width: 390, height: 844, touch: true });
    await open(page, 0, { tap: true });
    for (const name of ["Close", "Zoom out", "Zoom in", "Fit", "Actual size", "Previous image", "Next image", "Download wide-drawing.svg"]) {
      const role = name.startsWith("Download") ? "link" : "button";
      const b = await page.getByRole(role, { name, exact: true }).boundingBox();
      assert.ok(b && b.width >= 44 && b.height >= 44, `${name}: ${JSON.stringify(b)}`);
      assert.ok(b.x >= 0 && b.x + b.width <= 390, `${name} is cut`);
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390);
    // The end group on a row of its own: Previous's glyph on Zoom out's line.
    const [zoomOut, prev] = await page.evaluate((P) => [".basalt-button[aria-label='Zoom out'] svg", `.${P}-end .basalt-button svg`].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)), P);
    assert.equal(prev, zoomOut);
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("Download", () => {
  test("a link only to a destination safeHref passes; with none, no Download unless the app gives onDownload, which every image then has", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const link = page.getByRole("link", { name: "Download wide-drawing.svg", exact: true });
    assert.equal(await link.getAttribute("href"), "/files/wide-drawing.svg");
    assert.equal(await link.getAttribute("download"), "wide-drawing.svg");
    await button(page, "Next image").click();
    await page.waitForFunction(() => window.__index() === 1);
    // The small image's only address is a data: address: no link.
    assert.equal(await page.locator(`dialog.${P} [aria-label^="Download"]`).count(), 0);
    await page.evaluate(() => window.__set({ withDownload: true }));
    await button(page, "Download small-drawing.svg").click();
    assert.deepEqual(await page.evaluate(() => window.__log.filter((e) => e[0] === "download")), [["download", "small-drawing.svg", 1]]);
    await page.close();
  });
  test("a hostile name and facts are drawn as text", async () => {
    const { page } = await viewerPage();
    await page.evaluate(() => window.__set({ images: [{ src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", width: 10, height: 10, alt: "", name: "<img src=x onerror=window.__hit=1>", facts: ["<b>bold</b>"], href: "javascript:window.__hit=1" }] }));
    await open(page, 0);
    assert.equal(await page.locator(".basalt-dialog-title").textContent(), "<img src=x onerror=window.__hit=1>");
    assert.equal(await page.locator(`.${P}-facts b`).count(), 0);
    assert.equal(await page.locator(`dialog.${P} a`).count(), 0);
    assert.equal(await page.evaluate(() => window.__hit), undefined);
    await page.close();
  });
});

describe("the diagram viewer, unchanged by the shared controller", () => {
  test("every rule the image viewer shares names the diagram's class first, in a list the skill's build reduces to the diagram's selector", () => {
    const css = fs.readFileSync(path.join(pkg, "src", "styles", "components.css"), "utf8");
    const lists = css.match(/:is\([^)]*basalt-image-viewer[^)]*\)/g) ?? [];
    assert.ok(lists.length > 10);
    for (const list of lists) assert.match(list, /^:is\(\.basalt-diagram[\w-]*, \.basalt-image-viewer[\w-]*\)$/, list);
  });
  test("the skill's diagram stylesheets name no image viewer", () => {
    const parts = path.join(pkg, "..", "..", ".agent", "skills", "basalt-html", "parts");
    for (const file of fs.readdirSync(parts).filter((f) => f.startsWith("diagram"))) assert.ok(!fs.readFileSync(path.join(parts, file), "utf8").includes("image-viewer"), file);
  });
  test("with no cap given, Fit is still the diagram's 200% at most (diagram-viewer.test.mjs measures it on every CIMIP figure), and the image viewer alone sets a cap of 1", () => {
    // The controller's source, which both viewers' chunks inline.
    const source = fs.readFileSync(path.join(pkg, "src", "diagram-zoom-core.ts"), "utf8");
    assert.match(source, /const FIT_CAP = 2;/);
    assert.match(source, /const fitCap = host\.fitCap \?\? FIT_CAP;/);
    const dialog = fs.readFileSync(path.join(pkg, "src", "image-viewer-dialog.tsx"), "utf8");
    assert.match(dialog, /attachZoom\(\{[^}]*fitCap: 1/);
    const diagram = fs.readFileSync(path.join(pkg, "src", "diagram-viewer.tsx"), "utf8");
    assert.ok(!/fitCap/.test(diagram), "the diagram viewer sets no cap of its own");
  });
});
