// The confirmation ink (DECISIONS 468): the check that lands when the reader's own action finishes takes deep cobalt as it lands, then goes back to its ink.
// Readers: Button's and IconButton's done seat on secondary, outline and ghost while it shows the core check (so CodeBlock's and Terminal's copy), and a
// FileRows row that reaches Sent on screen. Not readers: primary and danger, a refusal's close, any other done glyph, a row mounted already sent. Muted
// under a cobalt accent; none in forced colours. Driven in Chromium on Playwright's virtual clock. Written by the builder; not run (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const PRELUDE = `
import { loadFlight } from "./dist/control-icon.js";
window.loadFlight = loadFlight;
// React's scheduler runs on a MessageChannel, which the virtual clock leaves alone: a state set when the engine arrives has been drawn after this.
window.idle = async () => { for (let i = 0; i < 4; i++) await new Promise((resolve) => { const c = new MessageChannel(); c.port1.onmessage = () => resolve(); c.port2.postMessage(0); }); };
const pick = (x) => (typeof x === "string" ? B[x] : x);
const root = createRoot(document.getElementById("root"));
window.mount = (kind, props, wrap) => flushSync(() => {
  const el = React.createElement(B[kind], { ...props, icon: pick(props.icon), doneIcon: pick(props.doneIcon) }, props.children);
  root.render(wrap ? React.createElement("div", wrap, el) : el);
});
// A colour as the page resolves it, for comparison: a probe with the given colour value, inside the given wrapper attributes.
window.resolved = (value, wrap = {}) => {
  const host = document.createElement("div");
  for (const [k, v] of Object.entries(wrap)) host.setAttribute(k, v);
  const probe = document.createElement("span");
  probe.style.color = value;
  host.appendChild(probe);
  document.body.appendChild(host);
  const got = getComputedStyle(probe).color;
  host.remove();
  return got;
};
// An IconButton with done under an icon set that replaces the check with its own drawing (marked data-replaced), mounted inside the fixture, where React,
// flushSync and the root are in scope (a page.evaluate callback has none of them: Astra's review of #200).
window.mountReplaced = () => flushSync(() => {
  const Other = (props) => React.createElement("svg", { ...props, className: "basalt-icon", viewBox: "0 0 24 24", width: 16, height: 16, "data-replaced": "" });
  root.render(React.createElement(B.IconProvider, { icons: { check: Other } }, React.createElement(B.IconButton, { icon: B.CopyGlyph, label: "Copy", done: true })));
});
// Every running colour transition jumped to its end, so a read is the colour it is going to.
window.ended = () => { for (const a of document.getAnimations()) if (a.transitionProperty === "color") a.finish(); };
`;

const open = (body = "", options = {}) => fixturePage(browser, `${PRELUDE}\n${body}`, { clock: true, ...options });
const mount = (page, kind, props, wrap) => page.evaluate(([k, p, w]) => window.mount(k, p, w), [kind, props, wrap]);
const confirmOf = (page) => page.locator(".basalt-button").getAttribute("data-confirm");
const seatInk = (page) => page.evaluate(() => { window.ended(); return getComputedStyle(document.querySelector(".basalt-button-swap")).color; });
const buttonInk = (page) => page.evaluate(() => getComputedStyle(document.querySelector(".basalt-button")).color);
const blue = (page, wrap) => page.evaluate((w) => window.resolved("var(--basalt-confirm-glyph)", w), wrap);

for (const theme of ["light", "dark"]) {
  describe(`${theme}: the done seat`, () => {
    test("IconButton (ghost): the core check lands in the confirmation ink, then 'out' for duration-slow, then nothing; the ink goes back to the button's", async () => {
      const { page, errors } = await open("", { theme });
      const props = (done) => ({ icon: "CopyGlyph", label: "Copy address", done });
      await mount(page, "IconButton", props(false));
      assert.equal(await confirmOf(page), null, "no attribute at rest");
      assert.notEqual(await page.locator(".basalt-button-swap").evaluate((el) => getComputedStyle(el).transitionProperty), "color", "no colour transition at rest, so a hover never lags");
      await mount(page, "IconButton", props(true));
      assert.equal(await confirmOf(page), "in");
      assert.equal(await seatInk(page), await blue(page));
      await mount(page, "IconButton", props(false));
      assert.equal(await confirmOf(page), "out");
      assert.equal(await seatInk(page), await buttonInk(page), "the ink goes back to the button's");
      await page.clock.runFor(250);
      assert.equal(await confirmOf(page), null, "gone after duration-slow");
      assert.deepEqual(errors, []);
    });

    test("secondary and outline Buttons with words read it too; primary and danger keep their ink", async () => {
      const { page } = await open("", { theme });
      for (const variant of ["secondary", "outline", "ghost"]) {
        await mount(page, "Button", { variant, icon: "CopyGlyph", done: true, children: "Copy" });
        assert.equal(await confirmOf(page), "in", variant);
        assert.equal(await seatInk(page), await blue(page), `${variant} reads the ink`);
      }
      for (const variant of ["primary", "danger"]) {
        await mount(page, "Button", { variant, icon: "CopyGlyph", done: true, children: "Copy" });
        assert.equal(await seatInk(page), await buttonInk(page), `${variant} keeps its ink`);
      }
    });

    test("a refusal's close is never blue, and a check that becomes a close unlights at once (no 'out')", async () => {
      const { page } = await open("", { theme });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "CloseGlyph" });
      assert.equal(await confirmOf(page), null);
      assert.equal(await seatInk(page), await buttonInk(page));
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: false, doneIcon: "CloseGlyph" });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "CheckGlyph" });
      assert.equal(await confirmOf(page), "in");
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "CloseGlyph" });
      assert.equal(await confirmOf(page), null, "at once");
    });

    test("any other done glyph keeps the button's ink; the check is decided by name, before the icon set's lookup", async () => {
      const { page } = await open("", { theme });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "DownloadGlyph" });
      assert.equal(await confirmOf(page), null);
      // A set that replaces the check keeps the ink.
      await page.evaluate(() => window.mountReplaced());
      assert.equal(await page.locator(".basalt-button-swap > [data-replaced]").count(), 1, "the set's own check is drawn in the done slot");
      assert.equal(await confirmOf(page), "in");
      assert.equal(await page.locator(".basalt-button-swap > [data-replaced]").evaluate((el) => { window.ended(); return getComputedStyle(el).color; }), await blue(page), "and it takes the confirmation ink");
    });

    test("a toggle keeps its own ink: a pressed IconButton with done (by pressed, or by aria-pressed) never takes the confirmation ink", async () => {
      const { page } = await open("", { theme });
      for (const toggle of [{ pressed: true }, { pressed: false }, { "aria-pressed": "true" }]) {
        for (const variant of ["ghost", "secondary"]) {
          await mount(page, "IconButton", { variant, icon: "CopyGlyph", label: "Copy", done: true, ...toggle });
          assert.equal(await confirmOf(page), null, `${variant} ${JSON.stringify(toggle)}`);
          assert.equal(await seatInk(page), await buttonInk(page), `${variant} ${JSON.stringify(toggle)} keeps its ink`);
        }
      }
      // Still pressed: the toggle's semantics are untouched.
      await mount(page, "IconButton", { variant: "ghost", icon: "CopyGlyph", label: "Copy", done: true, pressed: true });
      assert.equal(await page.locator(".basalt-button").getAttribute("aria-pressed"), "true");
    });

    test("a refused copy retried within its window: the close and the check crossfade over 100ms, and the colour comes with them over 100ms", async () => {
      const { page } = await open("", { theme });
      const seat = () => page.locator(".basalt-button-swap").evaluate((el) => ({ morph: el.hasAttribute("data-morph"), duration: getComputedStyle(el).transitionDuration, confirm: el.parentElement.getAttribute("data-confirm") }));
      const animations = () => page.locator(".basalt-button-swap").evaluate((el) => [...el.children].map((c) => ({ cls: c.getAttribute("class"), names: c.getAnimations().map((a) => a.animationName), duration: getComputedStyle(c).animationDuration })));
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: false, doneIcon: "CloseGlyph" });
      await page.evaluate(async () => { await window.loadFlight(); await window.idle(); });
      // The write is refused: the close shows, in the button's ink.
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "CloseGlyph" });
      await page.clock.runFor(300);
      assert.equal((await seat()).confirm, null);
      // Retried and written before the close's time is up: done stays on, the done glyph changes from close to check.
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "CheckGlyph" });
      assert.deepEqual(await seat(), { morph: false, duration: "0.1s", confirm: "in" }, "close to check is no drawn pair: the colour takes the crossfade's 100ms");
      const fades = await animations();
      const arriving = fades.find((c) => /basalt-button-swap-arriving/.test(c.cls));
      const leaving = fades.find((c) => /basalt-button-swap-leaving/.test(c.cls));
      assert.ok(arriving && arriving.names.includes("basalt-fade-in") && arriving.duration === "0.1s", JSON.stringify(fades));
      assert.ok(leaving && leaving.names.includes("basalt-glyph-fade-out") && leaving.duration === "0.1s", JSON.stringify(fades));
      assert.equal(await page.locator(".basalt-glyph-frame").count(), 0, "no morph frame");
      // And the other way: a check that becomes a close unlights at once and the two crossfade.
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "CloseGlyph" });
      assert.equal((await seat()).confirm, null);
      assert.ok((await animations()).some((c) => /basalt-button-swap-leaving/.test(c.cls)));
      // The ordinary landing still morphs at duration-slow.
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: false, doneIcon: "CheckGlyph" });
      await page.clock.runFor(300);
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true, doneIcon: "CheckGlyph" });
      assert.deepEqual(await seat(), { morph: true, duration: "0.2s", confirm: "in" });
    });

    test("muted inside data-accent=\"cobalt\": the check keeps the button's ink; outside it, and inside data-accent=\"none\", the blue shows", async () => {
      const { page } = await open("", { theme });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true }, { "data-accent": "cobalt" });
      assert.equal(await seatInk(page), await buttonInk(page), "muted under cobalt");
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true }, { "data-accent": "none" });
      assert.equal(await seatInk(page), await blue(page));
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true });
      assert.equal(await seatInk(page), await blue(page));
    });

    test("the colour takes the glyph's time from the same commit as data-confirm: duration-slow where the pair morphs (data-morph), 100ms with the crossfade", async () => {
      const { page } = await open("", { theme });
      const seat = () => page.locator(".basalt-button-swap").evaluate((el) => ({ morph: el.hasAttribute("data-morph"), duration: getComputedStyle(el).transitionDuration, confirm: el.parentElement.getAttribute("data-confirm") }));
      // Copy and Check morph once the engine is in hand: the seat says so while rendering, in the commit that sets data-confirm.
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: false });
      await page.evaluate(async () => { await window.loadFlight(); await window.idle(); });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true });
      assert.deepEqual(await seat(), { morph: true, duration: "0.2s", confirm: "in" });
      // On the way out too.
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: false });
      assert.deepEqual(await seat(), { morph: true, duration: "0.2s", confirm: "out" });
      // Download and Check are no pair: the 100ms crossfade, and the colour with it.
      await page.clock.runFor(300);
      await mount(page, "IconButton", { icon: "DownloadGlyph", label: "Save", done: false });
      await mount(page, "IconButton", { icon: "DownloadGlyph", label: "Save", done: true });
      assert.deepEqual(await seat(), { morph: false, duration: "0.1s", confirm: "in" });
    });

    test("reduced motion: the colour rides the 100ms crossfade (duration-slow is 100ms there)", async () => {
      const { page } = await open("", { theme, reducedMotion: "reduce" });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: false });
      await page.evaluate(async () => { await window.loadFlight(); await window.idle(); });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true });
      assert.equal(await page.locator(".basalt-button-swap").evaluate((el) => getComputedStyle(el).transitionDuration), "0.1s");
    });

    test("forced colours: no confirmation ink", async () => {
      const { page } = await open("", { theme, forcedColors: "active" });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true });
      assert.equal(await confirmOf(page), "in");
      assert.equal(await seatInk(page), await buttonInk(page));
    });

    test("more contrast: no step (the same value)", async () => {
      const { page } = await open("", { theme, contrast: "more" });
      await mount(page, "IconButton", { icon: "CopyGlyph", label: "Copy", done: true });
      const { page: plain } = await open("", { theme });
      assert.equal(await seatInk(page), await blue(plain));
    });
  });

  describe(`${theme}: FileRows`, () => {
    const APP = `
function App() {
  const queue = B.useFileQueue();
  const [rows, setRows] = React.useState(true);
  window.queue = queue;
  window.setRows = (on) => flushSync(() => setRows(on));
  return <form id="f"><B.Field label="Photos"><B.FileDrop queue={queue} name="labels" /></B.Field>{rows ? <B.FileRows queue={queue} label="Photos" /> : null}</form>;
}
createRoot(document.getElementById("root")).render(<App />);`;
    const add = (page, name) => page.evaluate((n) => {
      const input = document.querySelector("input[type=file]");
      const t = new DataTransfer();
      t.items.add(new File(["x"], n, { type: "image/jpeg" }));
      input.files = t.files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    }, name);
    const rowOf = (page) => page.locator(".basalt-file-row").first();
    const markInk = (page) => page.evaluate(() => { window.ended(); return getComputedStyle(document.querySelector(".basalt-file-row-state > .basalt-icon")).color; });
    const wordInk = (page) => page.evaluate(() => getComputedStyle(document.querySelector(".basalt-file-row-state")).color);

    test("a row that reaches Sent in view lights, fades in by a keyframe, holds for duration-confirm, then 'out' and settles to secondary; the word stays secondary", async () => {
      const { page, errors } = await open(APP, { theme });
      await add(page, "a.jpg");
      await page.waitForSelector(".basalt-file-row");
      await page.evaluate(() => window.queue.update(window.queue.entries[0].id, { state: "sending", progress: 0.5 }));
      assert.equal(await rowOf(page).getAttribute("data-confirming"), null);
      await page.evaluate(() => window.queue.update(window.queue.entries[0].id, { state: "sent" }));
      assert.equal(await rowOf(page).getAttribute("data-confirming"), "in");
      assert.equal(await page.locator(".basalt-file-row-state > .basalt-icon").evaluate((el) => el.getAnimations().map((a) => a.animationName)).then((n) => n.includes("basalt-confirm-arrive")), true, "the check circle fades in by its keyframe");
      assert.equal(await markInk(page), await blue(page));
      const secondary = await page.evaluate(() => window.resolved("var(--basalt-text-secondary)"));
      assert.equal(await wordInk(page), secondary, "the word stays secondary");
      await page.clock.runFor(1500);
      assert.equal(await rowOf(page).getAttribute("data-confirming"), "out");
      assert.equal(await markInk(page), secondary);
      await page.clock.runFor(250);
      assert.equal(await rowOf(page).getAttribute("data-confirming"), null);
      assert.deepEqual(errors, []);
    });

    test("a row mounted already sent never lights", async () => {
      const { page } = await open(APP, { theme });
      await add(page, "a.jpg");
      await page.waitForSelector(".basalt-file-row");
      // The rows unmount, the entry is sent while they are gone, and they mount again with it already sent.
      await page.evaluate(() => window.setRows(false));
      await page.evaluate(() => window.queue.update(window.queue.entries[0].id, { state: "sent" }));
      await page.evaluate(() => window.setRows(true));
      assert.equal(await rowOf(page).getAttribute("data-confirming"), null);
      await page.clock.runFor(2000);
      assert.equal(await rowOf(page).getAttribute("data-confirming"), null);
    });
  });
}
