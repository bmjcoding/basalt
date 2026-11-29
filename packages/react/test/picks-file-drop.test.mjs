// The owner's picks, 29 Nov, Build A (Fable's spec, picks-29nov/decision.md, sections 1 and 6): the file drop's plus (take B), the quiet dash (V1) on
// FileDrop, FileInput and the skill's file field, "Not sent:" as one danger phrase, Retry as a ghost icon button with its tooltip (R1), the default noun
// files, and the development warning for a surface with no hint (and that a described surface mounted first does not spend it). Driven in Chromium against the built package; the dash on the skill's file field is in
// tools/html-skill/test/blocks-h3.test.mjs, the contrast pairs in packages/tokens/test/contrast.test.mjs. Synthetic data only. Written and not run: tests
// are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import * as esbuild from "esbuild";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1200, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; }" });
  if (options.isMobile) {
    await page.evaluate(() => { const m = document.createElement("meta"); m.name = "viewport"; m.content = "width=device-width, initial-scale=1"; document.head.prepend(m); });
    assert.equal(await page.evaluate(() => window.innerWidth), options.viewport.width);
  }
  return { page, errors };
};
const give = (page, cell, names) => page.evaluate(([c, list]) => {
  const input = document.querySelector(`${c} input[type=file]`);
  const t = new DataTransfer();
  for (const [name, type] of list) t.items.add(new File([name], name, { type }));
  input.files = t.files;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}, [cell, names]);

const STATES = `
function Cell({ id, queue, off }) { return <div id={id}><B.Field label="Attachments" description="Choose or drop files. Up to 10 MB each." disabled={off} invalid={Boolean(queue.refusal)} error={queue.refusal}><B.FileDrop queue={queue} accept="image/jpeg" /></B.Field></div>; }
function App() {
  const q = [B.useFileQueue(), B.useFileQueue(), B.useFileQueue(), B.useFileQueue({ maxFiles: 1 }), B.useFileQueue()];
  window.q = q;
  return <main><h1>Attachments</h1>{q.map((queue, i) => <Cell key={i} id={"c" + i} queue={queue} off={i === 4} />)}</main>;
}
${render("<App />")}`;

describe("the surface: the plus", () => {
  test("one height at rest, under a drag, refused, full and disabled (its padding and its centred cell); at rest the plus shows and no words", async () => {
    const { page } = await open(STATES);
    await give(page, "#c2", [["x.txt", "text/plain"]]);
    await give(page, "#c3", [["a.jpg", "image/jpeg"]]);
    await page.locator("#c1 .basalt-file-drop").evaluate((el) => el.setAttribute("data-drag", ""));
    await settle(page);
    const heights = await page.evaluate(() => [...document.querySelectorAll(".basalt-file-drop")].map((el) => el.getBoundingClientRect().height));
    const byContent = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); const v = (n) => parseFloat(s.getPropertyValue(n)); return 2 * v("--basalt-space-5") + v("--basalt-text-sm-line-height") + v("--basalt-text-xs-line-height"); });
    for (const h of heights) assert.equal(h, byContent, `one height: ${heights}`);
    const rest = await page.locator("#c0 .basalt-file-drop-face").evaluate((face) => [...face.children].map((c) => ({ for: c.dataset.for, shown: getComputedStyle(c).visibility === "visible" && getComputedStyle(c).opacity === "1" })));
    assert.deepEqual(rest, [{ for: "rest", shown: true }, { for: "release", shown: false }, { for: "full", shown: false }], "the plus alone at rest");
    assert.equal(await page.locator("#c0 .basalt-file-drop-plus .basalt-icon").count(), 1);
    assert.equal(await page.locator("#c1 .basalt-file-drop-face > [data-for=release]").evaluate((el) => getComputedStyle(el).opacity), "1", "the words under a drag");
    assert.equal(await page.locator("#c3 .basalt-file-drop-face > [data-for=full]").evaluate((el) => getComputedStyle(el).opacity), "1", "the full words when full");
    await page.close();
  });

  test("with no noun the words read files", async () => {
    const { page } = await open(STATES);
    await give(page, "#c3", [["a.jpg", "image/jpeg"]]);
    await settle(page);
    assert.equal(await page.locator("#c3 .basalt-file-drop-face > [data-for=full] [data-line='1']").textContent(), "1 file added");
    assert.equal(await page.locator("#c0 .basalt-file-drop-face > [data-for=release] [data-line='1']").textContent(), "Drop to add them");
    await page.close();
  });

  test("the ring's corner follows a palette's field radius", async () => {
    const { page } = await open(`function App() { const q = B.useFileQueue(); return <main><h1>A</h1><div data-palette="test" style={{ "--basalt-field-radius-lg": "12px", "--basalt-field-radius": "10px" }}><B.Field label="Photos" description="Choose or drop photos."><B.FileDrop queue={q} /></B.Field><B.Field label="Photo" description="Choose or drop a photo."><B.FileInput /></B.Field></div></main>; } ${render("<App />")}`);
    const rx = await page.evaluate(() => [...document.querySelectorAll(".basalt-drop-ring-edge")].map((r) => getComputedStyle(r).rx));
    assert.deepEqual(rx, ["11.5px", "9.5px"], "the radius less half a hairline, for the drop (radius-lg) and the md file input (radius)");
    await page.close();
  });

  test("under reduced motion nothing transitions: the box, the ring and the face", async () => {
    const { page } = await open(STATES, { ...DESKTOP, reducedMotion: "reduce" });
    await page.locator("#c0 .basalt-file-drop").evaluate((el) => el.setAttribute("data-drag", ""));
    const durations = await page.evaluate(() => {
      const box = document.querySelector("#c0 .basalt-file-drop");
      return [box, box.querySelector(".basalt-drop-ring"), ...box.querySelectorAll(".basalt-file-drop-face > *")].map((el) => getComputedStyle(el).transitionDuration);
    });
    for (const d of durations) assert.match(d, /^0s(, 0s)*$/, `no transition: ${d}`);
    await page.close();
  });

  test("a FileDrop with no description warns in development, once", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(`<div id="root"></div>`);
      const warnings = [];
      page.on("console", (m) => { if (m.type() === "warning" && /plus and no words/.test(m.text())) warnings.push(m.text()); });
      const built = await esbuild.build({
        stdin: { contents: `import * as React from 'react'; import {createRoot} from 'react-dom/client'; import * as B from './dist/index.js'; function App(){ const a = B.useFileQueue(); const b = B.useFileQueue(); return <main><B.Field label="A"><B.FileDrop queue={a} /></B.Field><B.Field label="B"><B.FileDrop queue={b} /></B.Field></main>; } createRoot(document.getElementById('root')).render(<App/>);`, resolveDir: pkg, loader: "tsx" },
        bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' },
      });
      await page.addScriptTag({ content: built.outputFiles[0].text });
      await page.waitForTimeout(300);
      assert.equal(warnings.length, 1, "one warning for two surfaces with no hint");
    } finally { await page.close(); }
  });

  // Astra's red team of #197: on a first mount Base UI links the Field's description to the input after FileDrop's effect has run, so a described surface
  // mounted first must not spend the one warning; a surface described by its own aria-describedby must not either. Two undescribed surfaces mounted
  // afterwards still warn, once in all.
  test("a described FileDrop mounted first does not warn or spend the warning; two undescribed ones after it warn once", async () => {
    const page = await browser.newPage();
    try {
      await page.setContent(`<div id="first"></div><div id="second"></div>`);
      const warnings = [];
      page.on("console", (m) => { if (m.type() === "warning" && /plus and no words/.test(m.text())) warnings.push(m.text()); });
      const built = await esbuild.build({
        stdin: { contents: `import * as React from 'react'; import {createRoot} from 'react-dom/client'; import * as B from './dist/index.js';
function Described(){ const a = B.useFileQueue(); const b = B.useFileQueue(); return <main><B.Field label="Labels" description="Choose or drop label photos. Up to 10 MB each."><B.FileDrop queue={a} /></B.Field><p id="own-hint">Choose or drop receipts.</p><B.Field label="Receipts"><B.FileDrop queue={b} aria-describedby="own-hint" /></B.Field></main>; }
function Bare(){ const a = B.useFileQueue(); const b = B.useFileQueue(); return <section><B.Field label="A"><B.FileDrop queue={a} /></B.Field><B.Field label="B"><B.FileDrop queue={b} /></B.Field></section>; }
window.mountBare = () => createRoot(document.getElementById('second')).render(<Bare/>);
createRoot(document.getElementById('first')).render(<Described/>);`, resolveDir: pkg, loader: "tsx" },
        bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' },
      });
      await page.addScriptTag({ content: built.outputFiles[0].text });
      await page.waitForTimeout(300);
      // The scenario is real: once registration has finished, the Field's description is linked to the first input.
      const linked = await page.evaluate(() => {
        const input = document.querySelector("#first input[type=file]");
        return (input.getAttribute("aria-describedby") ?? "").split(/\s+/).some((id) => document.getElementById(id)?.textContent.includes("label photos"));
      });
      assert.ok(linked, "the Field's description describes the first input after registration");
      assert.equal(warnings.length, 0, "a described surface, by its Field or by its own aria-describedby, does not warn");
      await page.evaluate(() => window.mountBare());
      await page.waitForTimeout(300);
      assert.equal(warnings.length, 1, "the two undescribed surfaces mounted later warn, once in all");
    } finally { await page.close(); }
  });
});

const ROWS = `
function App() {
  const queue = B.useFileQueue({ initialState: "waiting" });
  window.queue = queue;
  return <main><h1>Labels</h1><B.Field label="Photos" description="Choose or drop photos."><B.FileDrop queue={queue} /></B.Field><B.FileRows queue={queue} label="Photos" onRetry={(e) => { window.retried = [e.file.name, e.state]; }} /></main>;
}
${render("<App />")}`;

describe("a failed row", () => {
  test("\"Not sent:\" is one danger phrase, its colon inside; with no reason there is no colon", async () => {
    const { page } = await open(ROWS);
    await give(page, "main", [["a.jpg", "image/jpeg"], ["b.jpg", "image/jpeg"]]);
    await settle(page);
    await page.evaluate(() => { const [a, b] = window.queue.entries; window.queue.update(a.id, { state: "failed", error: "the connection dropped" }); window.queue.update(b.id, { state: "failed" }); });
    await settle(page);
    const phrases = await page.evaluate(() => [...document.querySelectorAll(".basalt-file-row")].map((row) => ({ danger: row.querySelector(".basalt-file-row-not-sent").textContent, reason: row.querySelector(".basalt-file-row-reason")?.textContent ?? null })));
    assert.deepEqual(phrases, [{ danger: "Not sent:", reason: " the connection dropped" }, { danger: "Not sent", reason: null }]);
    await page.close();
  });

  for (const [name, options] of [["1440", DESKTOP], ["390", PHONE]]) {
    test(`Retry is a ghost icon button named "Retry {name}" whose tooltip reads Retry; Remove's reads Remove; pressing Retry focuses the row's Remove and the entry waits; on touch both are 44 (${name})`, async () => {
      const { page } = await open(ROWS, options);
      await give(page, "main", [["scarlet-runner-bean.jpg", "image/jpeg"]]);
      await settle(page);
      await page.evaluate(() => window.queue.update(window.queue.entries[0].id, { state: "failed", error: "the connection dropped" }));
      await settle(page);
      const retry = page.getByRole("button", { name: "Retry scarlet-runner-bean.jpg", exact: true });
      assert.equal(await retry.count(), 1);
      assert.equal(await retry.getAttribute("data-variant"), "ghost");
      assert.equal(await retry.evaluate((el) => el.hasAttribute("data-icon-only")), true, "icon only");
      if (options === DESKTOP) {
        await retry.hover();
        await page.locator("[role=tooltip]").waitFor();
        assert.equal((await page.locator("[role=tooltip]").textContent()).trim(), "Retry");
        await page.getByRole("button", { name: "Remove scarlet-runner-bean.jpg", exact: true }).hover();
        await page.locator("[role=tooltip]:has-text('Remove')").waitFor();
      } else {
        for (const box of await page.locator(".basalt-file-row-actions button").evaluateAll((els) => els.map((el) => el.getBoundingClientRect()))) assert.ok(box.width >= 44 && box.height >= 44, `${box.width} by ${box.height}`);
      }
      await retry.click();
      await settle(page);
      assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Remove scarlet-runner-bean.jpg");
      assert.deepEqual(await page.evaluate(() => window.retried), ["scarlet-runner-bean.jpg", "waiting"]);
      await page.close();
    });
  }
});
