// The image viewer (the chat round, PR 3: Fable's decision 2.8, 6.2 B1 and section 5.2's "Viewer" list): Fit never over 100%, the steps, +, − and 0 only
// with focus in the stage and never with a modifier, the stage scrolling by keys, the arrows at Fit, the double press, the names at 390, focus returning,
// Download, and the diagram viewer's output unchanged by the shared controller. In Chromium against the built package. The implementation has not been
// reviewed; these tests are written and not run (DECISIONS 359): the first run is the next gate that runs browser tests.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import * as esbuild from "esbuild";

import { fixturePage, launch, pixels, pkg, sourceStyles } from "./support.mjs";

const P = "basalt-image-viewer";
const LADDER = [25, 33, 50, 67, 75, 100, 125, 150, 200, 300, 400];

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

// The host: three images (a wide one, a small one and a tall one, each an SVG of known size), three thumbnails that open the viewer, and
// `window.__set(props)` for the viewer's other props, `window.__close()` for a close the app makes itself. `window.__log` records what the viewer asked for,
// with the time. `host(true)` renders it under React's Strict Mode (its effects set up, clean up and set up again).
const host = (strict = false) => `
const svg = (w, h, fill) => "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '"><rect width="' + w + '" height="' + h + '" fill="' + fill + '"/><rect x="10" y="10" width="20" height="20" fill="#fff"/></svg>');
const IMAGES = [
  { src: svg(1600, 850, "#123"), width: 1600, height: 850, alt: "A wide drawing", name: "wide-drawing.svg", facts: ["1600 × 850", "4.2 KB"], href: "/files/wide-drawing.svg" },
  { src: svg(200, 100, "#321"), width: 200, height: 100, alt: "A small drawing", name: "small-drawing.svg", facts: ["200 × 100"] },
  { src: svg(850, 1600, "#231"), width: 850, height: 1600, alt: "A tall drawing", name: "tall-drawing.svg", facts: ["850 × 1600"], href: "/files/tall-drawing.svg" },
];
window.__log = [];
window.__IMAGES = IMAGES;
function Host() {
  const [index, setIndex] = React.useState(null);
  const [extra, setExtra] = React.useState({});
  const [dir, setDir] = React.useState(undefined);
  const openers = [React.useRef(null), React.useRef(null), React.useRef(null), React.useRef(null)];
  const [from, setFrom] = React.useState(0);
  window.__set = (next) => flushSync(() => { if ("dir" in next) setDir(next.dir); const { dir: _d, ...rest } = next; setExtra((e) => ({ ...e, ...rest })); });
  window.__index = () => index;
  window.__close = () => flushSync(() => setIndex(null));
  window.__open = (i) => flushSync(() => { setFrom(i); setIndex(i); });
  window.__setIndex = (i) => flushSync(() => setIndex(i));
  // A new list and index in one render, as an app that loads older attachments above the open one keeps it on screen.
  window.__both = (images, i) => flushSync(() => { setExtra((e) => ({ ...e, images })); setIndex(i); });
  const images = extra.images ?? IMAGES;
  return (
    <div dir={dir ?? extra.threadDir} style={{ padding: 24 }}>
      {images.map((image, i) => <button key={image.name} id={"thumb-" + i} data-name={image.name} ref={openers[i]} type="button" onClick={() => { setFrom(i); setIndex(i); }}>{image.name}</button>)}
      <button id="elsewhere" type="button">Elsewhere</button>
      <B.ImageViewer images={images} index={index} onIndexChange={(i) => { window.__log.push(["index", i]); setIndex(i); }} onClose={() => { window.__log.push(["close", performance.now()]); setIndex(null); }} opener={extra.noOpener ? undefined : openers[from]} onDownload={extra.withDownload ? (image, i) => window.__log.push(["download", image.name, i]) : undefined} />
    </div>
  );
}
createRoot(document.getElementById("root")).render(${strict ? "<React.StrictMode><Host /></React.StrictMode>" : "<Host />"});`;
const HOST = host();

/** The host under React's development build (Strict Mode replays effects only there): bundled here with NODE_ENV "development", not the shared production fixture. */
async function devPage(body, { width = 1440, height = 900 } = {}) {
  const result = await esbuild.build({
    stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import { flushSync } from "react-dom"; import * as B from "./dist/index.js"; ${body}`, resolveDir: pkg, loader: "tsx" },
    bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' },
  });
  const page = await browser.newPage({ viewport: { width, height } });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(`<!doctype html><html data-theme="dark"><head><style>${sourceStyles()}</style></head><body><div id="root"></div></body></html>`);
  await page.addScriptTag({ content: result.outputFiles[0].text });
  return { page, errors };
}

const frames = (page, n = 3) => page.evaluate((n) => new Promise((resolve) => { let k = 0; const step = () => (++k >= n ? resolve() : requestAnimationFrame(step)); requestAnimationFrame(step); }), n);

async function viewerPage({ theme = "dark", width = 1440, height = 900, touch = false, strict = false } = {}) {
  const { page, errors } = await fixturePage(browser, strict ? host(true) : HOST, { theme, standards: true, viewport: { width, height }, hasTouch: touch, isMobile: touch });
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
  test("+, − and 0 zoom only while focus is in the stage, never with Ctrl, ⌘ or Alt, and never as a Shift chord on the number pad: each key alone, its default, then the level it settles at", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    // One key, dispatched on the stage: whether the viewer took it (its default prevented, read as the event is dispatched). The level is read after,
    // once React has drawn it, by `settled`.
    const key = (k, init = {}) => page.evaluate(({ P, k, init }) => {
      const event = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...init });
      document.querySelector(`.${P}-stage`).dispatchEvent(event);
      return event.defaultPrevented;
    }, { P, k, init });
    const settled = async (want) => {
      await page.waitForFunction(({ P, want }) => document.querySelector(`.${P}-level > span`).textContent === want, { P, want });
      await frames(page, 2);
      assert.equal(await page.locator(`.${P}-level > span`).textContent(), want);
    };
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      for (const k of ["+", "=", "-", "−"]) {
        assert.equal(await key(k, init), false, `${JSON.stringify(init)} ${k}`);
        await settled(`${fit}%`);
      }
    }
    // Away from Fit: a modified zero, and Shift with the number pad's minus and plus, are the browser's; the level stays.
    await button(page, "Actual size").click();
    await settled("100%");
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { altKey: true }]) {
      assert.equal(await key("0", init), false, JSON.stringify(init));
      await settled("100%");
    }
    assert.equal(await key("-", { shiftKey: true, code: "NumpadSubtract" }), false, "Shift+NumpadSubtract");
    await settled("100%");
    assert.equal(await key("+", { shiftKey: true, code: "NumpadAdd" }), false, "Shift+NumpadAdd");
    await settled("100%");
    // Shift that types a literal plus (Shift and the = key) is a plus.
    assert.equal(await key("+", { shiftKey: true, code: "Equal" }), true);
    await settled("125%");
    // Unmodified, each key alone does its one thing.
    assert.equal(await key("-", { code: "Minus" }), true);
    await settled("100%");
    assert.equal(await key("-", { code: "NumpadSubtract" }), true);
    await settled(`${Math.max(fit, 75)}%`);
    assert.equal(await key("0", { code: "Digit0" }), true);
    await settled(`${fit}%`);
    // Focus on a control: the keys are the control's, not the zoom's.
    await button(page, "Actual size").focus();
    await page.keyboard.press("+");
    await page.keyboard.press("0");
    await settled(`${fit}%`);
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
    // A link's own role and keys: a native anchor, no role="button", and it is in the links a screen reader lists.
    assert.deepEqual(await link.evaluate((a) => [a.tagName, a.getAttribute("role")]), ["A", null]);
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

describe("fix pass 1 (Astra's review of PR 192)", () => {
  test("under Strict Mode in React's development build (its effects run, clean up and run again) the viewer opens and stays open", async () => {
    const { page, errors } = await devPage(host(true));
    await frames(page, 4);
    await page.locator("#thumb-0").click();
    await page.waitForSelector(`dialog.${P}[open] .${P}-img`);
    await page.waitForTimeout(500);
    assert.equal(await page.locator(`dialog.${P}[open]`).count(), 1);
    assert.deepEqual(await page.evaluate(() => window.__log.filter((e) => e[0] === "close")), []);
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.__log.filter((e) => e[0] === "close").length === 1);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "thumb-0");
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("a close event queued before the dialog opened again is not a close: the dialog stays open and the app is not asked", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    // What an effect's cleanup and setup do in one task: close (which queues the event), then show again. The event arrives with the dialog open.
    await page.locator(`dialog.${P}`).evaluate((d) => { d.close(); d.showModal(); });
    await page.waitForTimeout(300);
    assert.equal(await page.locator(`dialog.${P}[open]`).count(), 1);
    assert.deepEqual(await page.evaluate(() => window.__log.filter((e) => e[0] === "close")), []);
    await page.close();
  });
  test("closed by the app (index set to null), focus returns to the opener given, not to what the browser would restore", async () => {
    const { page } = await viewerPage();
    // Focus on Elsewhere, and the thumbnail pressed without moving focus: the browser's own return would go to Elsewhere, the opener is thumb-1.
    await page.locator("#elsewhere").focus();
    await page.locator("#thumb-1").evaluate((b) => b.click());
    await page.waitForSelector(`dialog.${P}[open] .${P}-img`);
    await frames(page, 3);
    await button(page, "Fit").focus();
    await page.evaluate(() => window.__close());
    await frames(page);
    assert.equal(await page.locator(`dialog.${P}[open]`).count(), 0);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "thumb-1");
    await page.close();
  });
  test("the app is asked at once; the dialog stays drawn, closed, until its exit has run, then goes", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    // The exit's length, resolved from the dialog's own --_out (a calc) on a probe.
    const out = await page.locator(`dialog.${P}`).evaluate((d) => {
      const probe = document.createElement("span");
      probe.style.transitionDuration = getComputedStyle(d).getPropertyValue("--_out");
      d.append(probe);
      const ms = parseFloat(getComputedStyle(probe).transitionDuration) * 1000;
      probe.remove();
      return ms;
    });
    assert.ok(out > 0, `the exit lasts ${out}ms`);
    const t0 = await page.evaluate(() => performance.now());
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.__log.some((e) => e[0] === "close"));
    assert.equal(await page.locator(`dialog.${P}`).count(), 1, "drawn through its exit");
    await page.waitForFunction((P) => !document.querySelector(`dialog.${P}`), P);
    const gone = await page.evaluate(() => performance.now());
    assert.ok(gone - t0 >= out * 0.9, `gone after ${gone - t0}ms; the exit lasts ${out}ms`);
    await page.close();
  });
  /**
   * Closes the open viewer with Esc and holds its exit part-way: waits for the app to be asked, pauses every running transition on the dialog (the box and
   * the scrim), and returns a handle that finishes them. The dialog is then closed and still drawn.
   */
  const holdExit = async (page) => {
    await page.keyboard.press("Escape");
    await page.waitForFunction(() => window.__log.some((e) => e[0] === "close"));
    const held = await page.evaluate((P) => {
      const d = document.querySelector(`dialog.${P}`);
      window.__held = d.getAnimations({ subtree: true }).filter((a) => a.effect?.target === d);
      for (const a of window.__held) a.pause();
      return { count: window.__held.length, drawn: d.isConnected, open: d.open };
    }, P);
    assert.ok(held.count > 0, "the exit has transitions to hold");
    assert.deepEqual([held.drawn, held.open], [true, false], "closed, and still drawn through its exit");
    return { finish: () => page.evaluate(() => { for (const a of window.__held) a.finish(); }) };
  };
  /** Presses a thumbnail with the pointer, after proving it is what the pointer hits there (the closing dialog takes no press). */
  const pressThumb = async (page, i) => {
    const box = await page.locator(`#thumb-${i}`).boundingBox();
    const x = box.x + box.width / 2, y = box.y + box.height / 2;
    assert.equal(await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.id, { x, y }), `thumb-${i}`);
    await page.mouse.click(x, y);
  };
  test("a thumbnail pressed during the exit opens the viewer on its image, and the exit that was running never closes it", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const exit = await holdExit(page);
    await pressThumb(page, 1);
    await page.waitForSelector(`dialog.${P}[open]`);
    assert.equal(await page.evaluate(() => window.__index()), 1);
    // The first image's exit, released now, ends after the reopening: it must not close it.
    await exit.finish();
    await page.waitForTimeout(400);
    assert.equal(await page.locator(`dialog.${P}[open]`).count(), 1);
    assert.equal(await page.evaluate(() => window.__index()), 1);
    assert.equal(await page.locator(".basalt-dialog-title").textContent(), "small-drawing.svg");
    assert.equal(await page.evaluate(() => window.__log.filter((e) => e[0] === "close").length), 1);
    await page.close();
  });
  test("reopened during the exit, an opening starts as the first did: at Fit (not the last opening's zoom) and in the new opener's direction", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    await button(page, "Actual size").click();
    assert.equal(await level(page), 100);
    let exit = await holdExit(page);
    // The same thumbnail again: Fit, from the image's start.
    await pressThumb(page, 0);
    await page.waitForSelector(`dialog.${P}[open]`);
    await exit.finish();
    await frames(page, 3);
    assert.equal(await level(page), fit);
    assert.deepEqual(await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]), [0, 0]);
    assert.equal(await page.locator(`dialog.${P}`).getAttribute("dir"), "ltr");
    // Now the thread reads right to left, and a thumbnail is pressed during the exit: the reopened dialog reads right to left, words and arrows.
    exit = await holdExit(page);
    await page.evaluate(() => window.__set({ threadDir: "rtl" }));
    await pressThumb(page, 0);
    await page.waitForSelector(`dialog.${P}[open]`);
    await exit.finish();
    await frames(page, 3);
    assert.equal(await page.locator(`dialog.${P}`).getAttribute("dir"), "rtl");
    const keys = await page.locator(`.${P}-stage`).evaluate((s) => document.getElementById(s.getAttribute("aria-describedby").split(" ")[1]).textContent);
    assert.match(keys, /the right and left arrows/);
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(() => window.__index() === 1);
    await page.close();
  });
  test("closed by the app with no exit to run (no transitions), focus still returns to the opener given, not to what the browser restores", async () => {
    const { page } = await viewerPage();
    // No transitions at all: the dialog's exit is empty, so it is unmounted at once.
    await page.addStyleTag({ content: `dialog.${P}, dialog.${P}::backdrop { transition: none !important; }` });
    await page.locator("#elsewhere").focus();
    await page.locator("#thumb-1").evaluate((b) => b.click());
    await page.waitForSelector(`dialog.${P}[open] .${P}-img`);
    await frames(page, 3);
    await page.evaluate(() => window.__close());
    await frames(page, 3);
    assert.equal(await page.locator(`dialog.${P}`).count(), 0, "unmounted at once");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "thumb-1");
    await page.close();
  });
  for (const theme of ["dark", "light"]) {
    test(`${theme}: at 200% the stage's ring is drawn above the image, at the stage's edge`, async () => {
      const { page } = await viewerPage({ theme });
      // Opened from the keyboard, so the stage's focus is a keyboard focus and shows its ring.
      await page.locator("#thumb-0").focus();
      await page.keyboard.press("Enter");
      await page.waitForSelector(`dialog.${P}[open] .${P}-img`);
      await page.evaluate(() => Promise.all(document.getAnimations().map((a) => a.finished.catch(() => {}))));
      for (let i = 0; i < 12 && (await level(page)) < 200; i++) await page.keyboard.press("+");
      assert.equal(await level(page), 200);
      const { box, ring } = await page.evaluate((P) => {
        const port = document.querySelector(`.${P}-port`);
        const r = port.getBoundingClientRect();
        const probe = document.createElement("span");
        probe.style.color = getComputedStyle(port, "::after").outlineColor;
        document.body.append(probe);
        // The token is an oklch() colour: read as painted (one canvas pixel), not by its digits.
        const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d");
        x.fillStyle = getComputedStyle(probe).color; x.fillRect(0, 0, 1, 1);
        const rgb = [...x.getImageData(0, 0, 1, 1).data].slice(0, 3);
        probe.remove();
        return { box: { x: r.x, y: r.y, width: r.width, height: r.height }, ring: rgb };
      }, P);
      // The middle of the stage's top and start edges, one pixel in: the ring's colour, not the image's.
      for (const clip of [{ x: box.x + box.width / 2, y: box.y + 1, width: 1, height: 1 }, { x: box.x + 1, y: box.y + box.height / 2, width: 1, height: 1 }]) {
        const [[r, g, b]] = await pixels(page, clip);
        assert.ok(Math.abs(r - ring[0]) <= 8 && Math.abs(g - ring[1]) <= 8 && Math.abs(b - ring[2]) <= 8, `${[r, g, b]} against the ring ${ring}`);
      }
      await page.close();
    });
  }
  test("Download refuses a mail or phone address: it is not a file", async () => {
    const { page } = await viewerPage();
    await page.evaluate(() => window.__set({ images: [
      { src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", width: 10, height: 10, alt: "", name: "a.gif", href: "mailto:someone@example.com" },
      { src: "data:image/gif;base64,R0lGODlhAQABAAAAACw=", width: 10, height: 10, alt: "", name: "b.gif", href: "tel:+15555550100" },
    ] }));
    await open(page, 0);
    assert.equal(await page.locator(`dialog.${P} a`).count(), 0);
    await button(page, "Next image").click();
    await page.waitForFunction(() => window.__index() === 1);
    assert.equal(await page.locator(`dialog.${P} a`).count(), 0);
    await page.close();
  });
  test("a thumbnail reading left to right on a right-to-left page opens a left-to-right viewer: Right is the next image, the chevrons are not mirrored", async () => {
    const { page } = await viewerPage();
    await page.evaluate(() => { document.documentElement.dir = "rtl"; window.__set({ threadDir: "ltr" }); });
    await open(page, 0);
    assert.equal(await page.locator(`dialog.${P}`).evaluate((d) => getComputedStyle(d).direction), "ltr");
    assert.equal(await button(page, "Previous image").evaluate((b) => getComputedStyle(b.querySelector("svg")).transform), "none");
    await page.keyboard.press("ArrowRight");
    await page.waitForFunction(() => window.__index() === 1);
    await page.close();
  });
  test("at 390 with a fine pointer, the wrapped Previous's glyph is on Zoom out's line, as on touch", async () => {
    const { page } = await viewerPage({ width: 390, height: 844 });
    await open(page, 0);
    const [zoomOut, prev] = await page.evaluate((P) => [".basalt-button[aria-label='Zoom out'] svg", `.${P}-end .basalt-button svg`].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().left)), P);
    assert.equal(prev, zoomOut);
    await page.close();
  });
  test("a very long image fits under 1%: decoded and drawn, read as <1%, zoomable, and adding no scroll extent at Fit, with classic scrollbars", async () => {
    // Classic scrollbars: the shared launcher forces overlay ones, which take no room and would hide a scroll extent.
    const classic = await (await import("playwright")).chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
    try {
      const { page } = await fixturePage(classic, HOST, { theme: "dark", standards: true, viewport: { width: 390, height: 844 } });
      await frames(page, 4);
      // A strip that decodes: 40,000 by 100.
      await page.evaluate(() => {
        const svg = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40000" height="100"><rect width="40000" height="100" fill="#357"/></svg>');
        window.__set({ images: [{ src: svg, width: 40000, height: 100, alt: "A long strip", name: "strip.svg" }] });
      });
      await open(page, 0);
      await page.waitForFunction((P) => { const img = document.querySelector(`.${P}-img`); return img.complete && img.naturalWidth > 0; }, P);
      assert.equal(await page.locator(`.${P}-level > span`).textContent(), "<1%");
      const z = await zoomOf(page);
      assert.ok(z > 0 && z < 0.01, `${z}`);
      const drawn = await page.locator(`.${P}-img`).evaluate((img) => img.getBoundingClientRect().width);
      assert.ok(drawn > 300, `the strip is drawn ${drawn}px wide`);
      const extents = await page.locator(`.${P}-stage`).evaluate((s) => ({ classic: s.offsetWidth - s.clientWidth > 0 || s.offsetHeight - s.clientHeight > 0, x: s.scrollWidth - s.clientWidth, y: s.scrollHeight - s.clientHeight }));
      assert.deepEqual([extents.x, extents.y], [0, 0], JSON.stringify(extents));
      await button(page, "Zoom in").click();
      assert.equal(await level(page), 25);
      await page.close();
    } finally {
      await classic.close();
    }
  });
  test("the same image moved in the list (older attachments loaded above it, new ones added after) keeps the reader's zoom, place and element; another address opens at Fit", async () => {
    const { page } = await viewerPage();
    // The tall image, zoomed to Actual size and scrolled.
    await open(page, 2);
    await button(page, "Actual size").click();
    const stage = page.locator(`.${P}-stage`);
    await stage.evaluate((s) => { s.scrollTop = 120; s.querySelector("img").dataset.mark = "kept"; });
    const before = await stage.evaluate((s) => [s.scrollLeft, s.scrollTop]);
    // Prepend one older image and move the index with it, so the same image stays on screen.
    await page.evaluate(() => {
      const svg = "data:image/svg+xml;charset=utf-8," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"/>');
      window.__older = { src: svg, width: 300, height: 300, alt: "", name: "older.svg" };
      window.__both([window.__older, ...window.__IMAGES], 3);
    });
    await frames(page);
    assert.equal(await level(page), 100);
    assert.deepEqual(await stage.evaluate((s) => [s.scrollLeft, s.scrollTop]), before);
    assert.equal(await stage.evaluate((s) => s.querySelector("img").dataset.mark), "kept");
    assert.ok((await page.locator(`.${P}-facts`).textContent()).includes("4 of 4"));
    // Append one after it: still kept.
    await page.evaluate(() => window.__both([window.__older, ...window.__IMAGES, { ...window.__older, name: "newer.svg", src: window.__older.src + "#newer" }], 3));
    await frames(page);
    assert.equal(await level(page), 100);
    assert.equal(await stage.evaluate((s) => s.querySelector("img").dataset.mark), "kept");
    // Another address at the same index: a new image, at Fit.
    await page.evaluate(() => { const list = window.__IMAGES; window.__both([window.__older, list[0], list[1], { ...list[2], src: list[0].src, width: 1600, height: 850 }], 3); });
    await frames(page);
    assert.notEqual(await level(page), 100);
    await page.close();
  });
  test("a change of image is said once, with its level, and the last image's pending level never overwrites it", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    await button(page, "Actual size").click();
    await button(page, "Next image").click();
    await page.waitForTimeout(800);
    assert.equal(await page.locator(`.${P}-foot [role=status]`).textContent(), "small-drawing.svg, 2 of 3, zoom 100%");
    await page.close();
  });
  test("the stage carries the current level for a screen reader; zoomed, the arrows' hint keeps its room unseen", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    const described = () => page.locator(`.${P}-stage`).evaluate((s) => s.getAttribute("aria-describedby").split(" ").map((id) => document.getElementById(id).textContent).join(" "));
    assert.ok((await described()).startsWith(`Zoom ${fit}%`));
    const hint = page.locator(`.${P}-hint > span`).nth(2);
    const w0 = await hint.evaluate((e) => e.getBoundingClientRect().width);
    assert.equal(await hint.evaluate((e) => getComputedStyle(e).visibility), "visible");
    await button(page, "Actual size").click();
    assert.ok((await described()).startsWith("Zoom 100%"));
    assert.equal(await hint.evaluate((e) => getComputedStyle(e).visibility), "hidden");
    assert.equal(await hint.evaluate((e) => e.getBoundingClientRect().width), w0);
    await page.close();
  });
  test("opened with no opener and focus on the body of a right-to-left page, the words and the arrows agree: the left arrow is the next image, and the stage says so", async () => {
    const { page } = await viewerPage();
    await page.evaluate(() => { document.documentElement.dir = "rtl"; window.__set({ noOpener: true }); document.activeElement?.blur(); });
    await page.evaluate(() => window.__open(0));
    await page.waitForSelector(`dialog.${P}[open] .${P}-img`);
    await frames(page, 3);
    assert.equal(await page.locator(`dialog.${P}`).getAttribute("dir"), "rtl");
    const keys = await page.locator(`.${P}-stage`).evaluate((s) => document.getElementById(s.getAttribute("aria-describedby").split(" ")[1]).textContent);
    assert.match(keys, /the right and left arrows go to the previous and next image/);
    await page.keyboard.press("ArrowLeft");
    await page.waitForFunction(() => window.__index() === 1);
    await page.close();
  });
});

describe("fix pass 2 (Astra's second review of PR 192): the diagram's controller is the one it was", () => {
  // The controller itself, bundled from its source into a page, on a plain host: a layer 100 by 80,000 in a stage 600 tall (a long gantt's shape).
  const CONTROLLER = `
import { attachZoom } from "./src/diagram-zoom-core.ts";
window.__make = (options) => {
  const stage = document.createElement("div"); stage.style.cssText = "width:800px;height:600px;overflow:auto;display:flex";
  const sizer = document.createElement("div"); sizer.style.cssText = "position:relative;flex:none;margin:auto";
  const layer = document.createElement("div"); layer.style.cssText = "position:absolute;top:0;left:0;transform-origin:0 0;width:100px;height:80000px";
  const status = document.createElement("span");
  sizer.append(layer); stage.append(sizer, status); document.body.append(stage);
  const z = attachZoom({ stage, sizer, layer, status, rest: 0, onChange: () => {}, ...options });
  z.size(100, 80000);
  return new Promise((resolve) => { z.zoomIn(); z.fit(); setTimeout(() => resolve({ fit: z.state().fit, level: z.state().level, said: status.textContent }), 50); });
};`;
  test("with the default host (a diagram's), Fit under 1% is the whole per cent as before, 0, and is said as before; only the image's host takes the fraction", async () => {
    const { page, errors } = await fixturePage(browser, CONTROLLER, { theme: "dark", standards: true, viewport: { width: 1000, height: 800 } });
    const diagram = await page.evaluate(() => window.__make({}));
    assert.deepEqual(diagram, { fit: 0, level: 0, said: "Zoom 0%" });
    const image = await page.evaluate(() => window.__make({ fitCap: 1, fractionalFit: true }));
    assert.ok(image.fit > 0.007 && image.fit < 0.008, JSON.stringify(image));
    assert.equal(image.said, "Zoom under 1%");
    assert.deepEqual(errors, []);
    await page.close();
  });
  test("with the default host, Shift with the number pad's minus is a zoom key, as it always was; only the image's host leaves it to the browser", async () => {
    const { page } = await fixturePage(browser, CONTROLLER, { theme: "dark", standards: true, viewport: { width: 1000, height: 800 } });
    const taken = await page.evaluate(async () => {
      const out = [];
      for (const options of [{}, { takesKey: (e) => !(e.shiftKey && e.code.startsWith("Numpad")) }]) {
        await window.__make(options);
        const stage = document.body.lastElementChild;
        const event = new KeyboardEvent("keydown", { key: "-", code: "NumpadSubtract", shiftKey: true, bubbles: true, cancelable: true });
        stage.dispatchEvent(event);
        out.push(event.defaultPrevented);
      }
      return out;
    });
    assert.deepEqual(taken, [true, false]);
    await page.close();
  });
});

describe("the owner's try (29 Nov 2026): the exit keeps still, and a press on the image zooms", () => {
  /** Closes the open viewer with Esc (on touch, with its Close: a key there is a hardware key, which shows the key legend) and reads the dialog, its image
   * and its title on every frame until it is gone. */
  const throughExit = (page, touch = false) => page.evaluate(([P, touch]) => new Promise((resolve) => {
    const d = document.querySelector(`dialog.${P}`);
    const out = [];
    const read = () => {
      const box = d.getBoundingClientRect(), img = d.querySelector("img").getBoundingClientRect(), title = d.querySelector(".basalt-dialog-title").getBoundingClientRect();
      out.push({ box: [box.x, box.y, box.width, box.height], img: [img.x, img.y, img.width, img.height], title: [title.x, title.y], opacity: Number(getComputedStyle(d).opacity), locked: getComputedStyle(document.documentElement).overflow === "hidden" });
    };
    read();
    if (touch) d.querySelector(".basalt-sheet-close").click();
    else {
      d.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));
      d.close();
    }
    const step = () => { if (!d.isConnected) return resolve(out); read(); requestAnimationFrame(step); };
    requestAnimationFrame(step);
  }), [P, touch]);
  const still = (frames) => {
    assert.ok(frames.length > 3, `${frames.length} frames through the exit`);
    const [first] = frames;
    // While the dialog is seen: a last frame read at opacity 0 (the exit done, the dialog not yet unmounted) is already gone to the eye.
    for (const f of frames.filter((frame) => frame.opacity > 0)) {
      for (const k of ["box", "img", "title"]) f[k].forEach((v, i) => assert.ok(Math.abs(v - first[k][i]) < 0.01, `${k} moved: ${JSON.stringify(first[k])} to ${JSON.stringify(f[k])}`));
      assert.ok(f.locked, "the page is locked while the dialog is seen");
    }
    for (let i = 1; i < frames.length; i++) assert.ok(frames[i].opacity <= frames[i - 1].opacity + 1e-6, "only fading");
    assert.ok(frames.at(-1).opacity < 1, "it fades");
  };
  for (const [w, h] of [[1440, 900], [390, 844]]) {
    test(`at ${w}: through the exit the box, the image and the title keep their places to the pixel, only the opacity changes, and the page stays locked`, async () => {
      const { page } = await viewerPage({ width: w, height: h, touch: w < 720 });
      await open(page, 0, { tap: w < 720 });
      still(await throughExit(page, w < 720));
      await page.close();
    });
  }
  test("at 1440 with classic scrollbars on a page that scrolls: the page's scrollbar does not come back until the box is gone", async () => {
    const classic = await (await import("playwright")).chromium.launch({ ignoreDefaultArgs: ["--hide-scrollbars"] });
    try {
      const { page } = await fixturePage(classic, HOST, { theme: "dark", standards: true, viewport: { width: 1440, height: 900 } });
      await page.addStyleTag({ content: "body { min-height: 3000px; }" });
      await frames(page, 4);
      await open(page, 0);
      const frames_ = await throughExit(page);
      still(frames_);
      await page.close();
    } finally {
      await classic.close();
    }
  });
  test("a press on the image zooms about the pointer: at Fit to Actual size, zoomed back to Fit; the cursor says which; a press beside it does nothing", async () => {
    const { page } = await viewerPage();
    await open(page, 0);
    const fit = await level(page);
    const img = page.locator(`.${P}-img`);
    assert.equal(await img.evaluate((e) => getComputedStyle(e).cursor), "zoom-in");
    const r = await img.boundingBox();
    const at = { x: r.x + r.width * 0.3, y: r.y + r.height * 0.6 };
    // The image's point under the pointer, as a fraction of the image, before and after.
    const under = () => page.evaluate(({ P, at }) => { const b = document.querySelector(`.${P}-img`).getBoundingClientRect(); return [(at.x - b.x) / b.width, (at.y - b.y) / b.height]; }, { P, at });
    const before = await under();
    await page.mouse.click(at.x, at.y);
    assert.equal(await level(page), 100);
    const after = await under();
    assert.ok(Math.abs(after[0] - before[0]) < 0.01 && Math.abs(after[1] - before[1]) < 0.01, `${before} to ${after}`);
    assert.equal(await img.evaluate((e) => getComputedStyle(e).cursor), "zoom-out");
    await page.waitForTimeout(500);
    await page.mouse.click(at.x, at.y);
    assert.equal(await level(page), fit);
    // On the stage's padding, beside the image: nothing.
    const stage = await page.locator(`.${P}-stage`).boundingBox();
    await page.waitForTimeout(500);
    await page.mouse.click(stage.x + 6, stage.y + 6);
    assert.equal(await level(page), fit);
    await page.close();
  });
  test("a small image (Fit is 100%) zooms one step in at a press; a double press is one toggle; a drag pans and never zooms", async () => {
    const { page } = await viewerPage();
    await open(page, 1);
    assert.equal(await level(page), 100);
    const r = await page.locator(`.${P}-img`).boundingBox();
    await page.mouse.click(r.x + r.width / 2, r.y + r.height / 2);
    assert.equal(await level(page), 125);
    await page.keyboard.press("Escape");
    await page.waitForFunction((P) => !document.querySelector(`dialog.${P}`), P);
    await open(page, 0);
    const fit = await level(page);
    const box = await page.locator(`.${P}-img`).boundingBox();
    await page.mouse.dblclick(box.x + box.width / 2, box.y + box.height / 2);
    assert.equal(await level(page), 100, "a double press from Fit ends at Actual size, not back at Fit");
    await page.waitForTimeout(500);
    const s0 = await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]);
    await page.mouse.move(700, 450);
    await page.mouse.down();
    await page.mouse.move(640, 420, { steps: 5 });
    await page.mouse.up();
    assert.equal(await level(page), 100, "a drag is a pan");
    assert.notDeepEqual(await page.locator(`.${P}-stage`).evaluate((s) => [s.scrollLeft, s.scrollTop]), s0);
    assert.ok(fit < 100);
    await page.close();
  });
});

