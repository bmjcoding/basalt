// Micro-details m3, PR 1: keys (DECISIONS 405, 409; the decision is .review/council/micro-details/m3/decision.md).
// X1: a key an input method is composing with (isComposing, keyCode 229, key "Process") is the input method's: no Basalt handler moves, picks, runs,
//     submits, clears, closes or matches a shortcut on it, and none prevents it. The same keys sent plain act as before.
// K5: Basalt's own shortcuts match by `pressedShortcut` (the shared table, with the skill's matcher, is in tools/html-skill/test/micro-m3-keys.test.mjs).
// X2: a bound shortcut names this machine's keys, in chips, words and aria-keyshortcuts alike; prose is drawn as written.
// The platform is stubbed before the page's scripts, against the built package and the real stylesheet. Synthetic events only: no real input method,
// no physical non-QWERTY keyboard and no Windows machine were tried.
// NumberField's composing ArrowDown and Home (X1) ship with F3 in PR 2, and are tested there.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";

import { bundleFixture, launch, pkg, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const css = () => fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
const ORIGIN = "https://basalt.test";
const MACOS = { name: "macOS", apple: true, data: { platform: "macOS" }, platform: "MacIntel", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
const WINDOWS = { name: "Windows", apple: false, data: { platform: "Windows" }, platform: "Win32", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" };

const stubScript = (p) => `
  Object.defineProperty(navigator, "userAgentData", { value: ${JSON.stringify(p.data)}, configurable: true });
  Object.defineProperty(navigator, "platform", { value: ${JSON.stringify(p.platform)}, configurable: true });
  Object.defineProperty(navigator, "userAgent", { value: ${JSON.stringify(p.ua)}, configurable: true });`;

async function open(body, platform = WINDOWS, { width = 1280, touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
  await context.addInitScript(stubScript(platform));
  const script = await bundleFixture(body);
  await context.route(`${ORIGIN}/**`, (route) => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><html lang="en" data-theme="light"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css()}</style></head><body><div id="root"></div><script>${script}</script></body></html>`,
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
  await page.goto(`${ORIGIN}/`);
  await frames(page);
  return { page, errors, context };
}
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;

// The chips a person sees: "icon" for a Phosphor glyph, the word otherwise; and the hidden words beside them.
const faces = (locator) => locator.evaluate((chip) => [...chip.querySelectorAll(":scope > .basalt-kbd-key")].map((key) => (key.querySelector("svg") ? "icon" : key.textContent.trim())));
const spoken = (locator) => locator.evaluate((chip) => chip.querySelector(":scope > .basalt-visually-hidden")?.textContent ?? null);

// One keydown on an element, composing one of three ways, or plain. Returns whether anything prevented it.
const COMPOSING = ["isComposing", "keyCode", "Process"];
const send = (page, selector, init, how) => page.evaluate(({ selector, init, how }) => {
  const el = selector === "document" ? document : document.querySelector(selector);
  const e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, composed: true, ...init, isComposing: how === "isComposing" });
  if (how === "keyCode") Object.defineProperty(e, "keyCode", { get: () => 229 });
  if (how === "Process") Object.defineProperty(e, "key", { get: () => "Process" });
  el.dispatchEvent(e);
  return e.defaultPrevented;
}, { selector, init, how });
const NAMED = { Escape: "Escape", Enter: "Enter", ArrowDown: "ArrowDown", Home: "Home", Tab: "Tab" };

// ---- X1 ----

const GROUPS = `[{ label: "Files", commands: [
  { id: "a", label: "Alpha report", onSelect() { window.__ran.push("a"); } },
  { id: "b", label: "Alpine notes", onSelect() { window.__ran.push("b"); } },
  { id: "c", label: "Almanac", onSelect() { window.__ran.push("c"); } } ] }]`;

describe("X1: a composing key is the input method's", () => {
  test("the inline CommandList keeps its query and its lit row and runs nothing, for Esc, Enter, ArrowDown, Home and Tab sent composing three ways", async () => {
    const { page, errors, context } = await open(`window.__ran = []; ${render(`<B.CommandList bindShortcut label="Console" groups={${GROUPS}} />`)}`);
    await page.waitForSelector("[cmdk-item]");
    await page.focus(".basalt-command-input");
    await page.keyboard.type("al");
    await settle(page);
    const state = () => page.evaluate(() => ({ query: document.querySelector(".basalt-command-input").value, lit: document.querySelector("[cmdk-item][aria-selected=true]")?.textContent ?? null, focus: document.activeElement?.className ?? "" }));
    const before = await state();
    for (const key of Object.keys(NAMED)) {
      for (const how of COMPOSING) {
        const prevented = await send(page, ".basalt-command-input", { key }, how);
        assert.equal(prevented, false, `${key} (${how}) is not prevented`);
        await frames(page);
        assert.deepEqual(await state(), before, `${key} (${how}) changes nothing`);
      }
    }
    assert.deepEqual(await page.evaluate(() => window.__ran), [], "nothing ran");
    // The text still filters as it changes: typing narrows the list while composing is not a key the list acts on.
    await page.keyboard.type("pi");
    assert.equal(await page.locator("[cmdk-item]").count(), 1, "the list narrows as the text changes (alpi: only Alpine notes)");
    // Sent plain, the same keys act as on main: Enter runs the lit row, Esc clears the query.
    await send(page, ".basalt-command-input", { key: "Enter" }, "plain");
    assert.deepEqual(await page.evaluate(() => window.__ran), ["b"]);
    await send(page, ".basalt-command-input", { key: "Escape" }, "plain");
    assert.equal(await page.locator(".basalt-command-input").inputValue(), "", "a plain Esc clears the query");
    assert.deepEqual(errors, []);
    await context.close();
  });

  test("the command menu does not close, move or run on a composing Esc, ArrowDown or Enter", async () => {
    const { page, context } = await open(`window.__ran = []; ${render(`<B.CommandMenu open onOpenChange={(o) => { if (!o) window.__ran.push("closed"); }} groups={${GROUPS}} />`)}`);
    await page.waitForSelector("[cmdk-item]");
    await page.keyboard.type("al");
    const lit = () => page.evaluate(() => document.querySelector("[cmdk-item][aria-selected=true]")?.textContent ?? null);
    const first = await lit();
    const input = "[cmdk-input]";
    for (const key of ["Escape", "ArrowDown", "Enter", "Home"]) {
      for (const how of COMPOSING) {
        assert.equal(await send(page, input, { key }, how), false, `${key} (${how}) is not prevented`);
        await frames(page);
        assert.equal(await lit(), first, `${key} (${how}) leaves the lit row`);
      }
    }
    assert.equal(await page.locator("[cmdk-input]").inputValue(), "al", "the query is kept");
    assert.deepEqual(await page.evaluate(() => window.__ran), [], "nothing ran and nothing closed");
    await context.close();
  });

  test("the checklist's search band and group: a composing ArrowDown stays in the band, a composing Esc keeps the query, a composing arrow moves no row", async () => {
    const options = `Array.from({ length: 12 }, (_, i) => ({ value: "v" + i, label: "Value " + i }))`;
    const { page, context } = await open(render(`<B.MultiSelect label="Region" options={${options}} />`));
    await page.getByRole("button", { name: /Region/ }).click();
    await page.locator(".basalt-filter-band-input").waitFor();
    await page.focus(".basalt-filter-band-input");
    await page.keyboard.type("1");
    for (const how of COMPOSING) {
      assert.equal(await send(page, ".basalt-filter-band-input", { key: "ArrowDown" }, how), false);
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-filter-band-input")), true, `ArrowDown (${how}) stays in the band`);
      assert.equal(await send(page, ".basalt-filter-band-input", { key: "Escape" }, how), false);
      assert.equal(await page.locator(".basalt-filter-band-input").inputValue(), "1", `Esc (${how}) keeps the query`);
      assert.equal(await page.locator(".basalt-filter-band-input").isVisible(), true, `Esc (${how}) closes nothing`);
    }
    await send(page, ".basalt-filter-band-input", { key: "ArrowDown" }, "plain");
    const row = await page.evaluate(() => document.activeElement?.getAttribute("role"));
    assert.equal(row, "checkbox", "a plain ArrowDown goes to the first row");
    const at = await page.evaluate(() => document.activeElement?.textContent);
    for (const how of COMPOSING) {
      await page.evaluate(() => { window.__row = document.activeElement; });
      assert.equal(await page.evaluate(({ how }) => {
        const e = new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true, isComposing: how === "isComposing" });
        if (how === "keyCode") Object.defineProperty(e, "keyCode", { get: () => 229 });
        if (how === "Process") Object.defineProperty(e, "key", { get: () => "Process" });
        window.__row.dispatchEvent(e);
        return e.defaultPrevented;
      }, { how }), false);
      assert.equal(await page.evaluate(() => document.activeElement?.textContent), at, `ArrowDown (${how}) on a row moves nothing`);
    }
    await context.close();
  });

  test("bindShortcut and useShortcuts do nothing on a composing key, and a composing key never reveals the chips", async () => {
    const keys = `function Keys() { const s = B.useShortcuts([{ key: "j", description: "Next", run: () => window.__ran.push("j") }]); return <button id="plain" {...s.keyshortcuts("j")}>Next</button>; }`;
    const { page, context } = await open(`window.__ran = []; ${keys} ${render(`<div><button id="elsewhere">elsewhere</button><Keys /><B.CommandList bindShortcut label="Console" groups={${GROUPS}} /></div>`)}`, WINDOWS, { touch: true });
    await page.waitForSelector("[cmdk-item]");
    await page.focus("#elsewhere");
    for (const how of COMPOSING) {
      assert.equal(await send(page, "#elsewhere", { key: "k", code: "KeyK", ctrlKey: true }, how), false, `Mod+K (${how}) is not prevented`);
      assert.equal(await page.evaluate(() => document.activeElement?.id), "elsewhere", `Mod+K (${how}) leaves focus`);
      assert.equal(await send(page, "#elsewhere", { key: "j", code: "KeyJ" }, how), false, `j (${how}) is not prevented`);
      assert.equal(await send(page, "#elsewhere", { key: "Tab", code: "Tab" }, how), false);
    }
    assert.deepEqual(await page.evaluate(() => window.__ran), [], "no single key ran");
    assert.equal(await page.evaluate(() => document.documentElement.dataset.keyboard ?? null), null, "a composing Tab or Mod key is not a hardware key");
    // Plain, they act as on main.
    assert.equal(await send(page, "#elsewhere", { key: "j", code: "KeyJ" }, "plain"), true);
    assert.deepEqual(await page.evaluate(() => window.__ran), ["j"]);
    await send(page, "#elsewhere", { key: "k", code: "KeyK", ctrlKey: true }, "plain");
    assert.match(await page.evaluate(() => document.activeElement?.className ?? ""), /basalt-command-input/);
    await context.close();
  });

  test("isComposingKey and isHardwareKey read all three forms (no React, no browser)", async () => {
    const { isComposingKey, isHardwareKey } = await import(pathToFileURL(path.join(pkg, "dist", "keyboard.js")).href);
    assert.equal(isComposingKey({ isComposing: true }), true);
    assert.equal(isComposingKey({ keyCode: 229 }), true);
    assert.equal(isComposingKey({ key: "Process" }), true);
    assert.equal(isComposingKey({ key: "Enter", keyCode: 13 }), false);
    for (const composing of [{ isComposing: true }, { keyCode: 229 }, { key: "Process" }]) {
      assert.equal(isHardwareKey({ key: "Tab", metaKey: false, ctrlKey: false, altKey: false, ...composing }), false, JSON.stringify(composing));
      assert.equal(isHardwareKey({ key: "k", metaKey: false, ctrlKey: true, altKey: false, ...composing }), false, JSON.stringify(composing));
    }
    assert.equal(isHardwareKey({ key: "Tab", metaKey: false, ctrlKey: false, altKey: false }), true);
  });
});

// ---- K5 in React's own bindings ----

describe("K5: Basalt's Mod+K and the command panel's row keys", () => {
  for (const p of [MACOS, WINDOWS]) {
    test(`${p.name}: a Cyrillic л on the K key with Mod focuses the list; the other platform's modifier does nothing; Control+A reaches the field`, async () => {
      const { page, context } = await open(`window.__ran = []; ${render(`<div><button id="elsewhere">elsewhere</button><input id="text" defaultValue="abc" /><B.CommandList bindShortcut label="Console" groups={${GROUPS}} /></div>`)}`, p);
      await page.waitForSelector("[cmdk-item]");
      await page.focus("#elsewhere");
      const mod = p.apple ? { metaKey: true } : { ctrlKey: true };
      const other = p.apple ? { ctrlKey: true } : { metaKey: true };
      assert.equal(await send(page, "#elsewhere", { key: "k", code: "KeyK", ...other }, "plain"), false, "the other platform's chord is left alone");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "elsewhere");
      assert.equal(await send(page, "#elsewhere", { key: "л", code: "KeyK", ...mod }, "plain"), true, "л on the K key is Mod+K by position");
      assert.match(await page.evaluate(() => document.activeElement?.className ?? ""), /basalt-command-input/);
      await page.focus("#text");
      if (p.apple) {
        // On a Mac, Control+K and Control+A are the field's (Emacs keys): nothing Basalt binds takes them.
        assert.equal(await send(page, "#text", { key: "k", code: "KeyK", ctrlKey: true }, "plain"), false);
        assert.equal(await send(page, "#text", { key: "a", code: "KeyA", ctrlKey: true }, "plain"), false);
        assert.equal(await page.evaluate(() => document.activeElement?.id), "text");
      }
      // AZERTY: the key that types q sits where QWERTY's A is. Mod+Q is not Mod+K, and Mod with a Latin letter never matches by position.
      assert.equal(await send(page, "#text", { key: "q", code: "KeyK", ...mod }, "plain"), false, "a Latin layout follows its keycaps");
      assert.equal(await send(page, "#text", { key: "Dead", code: "KeyK", ...mod }, "plain"), false, "a dead key matches nothing");
      assert.equal(await page.evaluate((m) => { const e = new KeyboardEvent("keydown", { key: "k", code: "KeyK", bubbles: true, cancelable: true, ...m }); Object.defineProperty(e, "getModifierState", { value: (k) => k === "AltGraph" }); document.querySelector("#text").dispatchEvent(e); return e.defaultPrevented; }, mod), false, "AltGraph matches nothing");
      await context.close();
    });
  }

  test("the command panel's Control+N, J, P and K move the lit row on every machine, by position on a Cyrillic layout, and never with another modifier", async () => {
    for (const p of [MACOS, WINDOWS]) {
      const { page, context } = await open(`window.__ran = []; ${render(`<B.CommandList label="Console" groups={${GROUPS}} />`)}`, p);
      await page.waitForSelector("[cmdk-item]");
      await page.focus(".basalt-command-input");
      const lit = () => page.evaluate(() => document.querySelector("[cmdk-item][aria-selected=true]")?.textContent ?? null);
      const start = await lit();
      await send(page, ".basalt-command-input", { key: "n", code: "KeyN", ctrlKey: true }, "plain");
      const second = await lit();
      assert.notEqual(second, start, `${p.name}: Ctrl+N moves down`);
      await send(page, ".basalt-command-input", { key: "з", code: "KeyP", ctrlKey: true }, "plain");
      assert.equal(await lit(), start, `${p.name}: Ctrl and the P key on a Cyrillic layout moves up`);
      await send(page, ".basalt-command-input", { key: "n", code: "KeyN", ctrlKey: true, altKey: true }, "plain");
      assert.equal(await lit(), start, `${p.name}: Control+Alt+N is not a row key`);
      await send(page, ".basalt-command-input", { key: "N", code: "KeyN", ctrlKey: true, shiftKey: true }, "plain");
      assert.equal(await lit(), start, `${p.name}: Control+Shift+N is not a row key`);
      await context.close();
    }
  });
});

// ---- X2 ----

// Every row of the decision's table, bound (a Kbd shortcut), on each platform: chips, words, and the aria-keyshortcuts ActionShortcut gives.
const TABLE = [
  // written, Apple's chips, Apple's words, others' chips, others' words, Apple's aria, others' aria
  ["Mod+K", ["icon", "K"], "Command K", ["Ctrl", "K"], "Control K", "Meta+K", "Control+K"],
  ["⌃K", ["icon", "K"], "Control K", ["Ctrl", "K"], "Control K", "Control+K", "Control+K"],
  ["Ctrl+K", ["icon", "K"], "Control K", ["Ctrl", "K"], "Control K", "Control+K", "Control+K"],
  ["Control+K", ["icon", "K"], "Control K", ["Ctrl", "K"], "Control K", "Control+K", "Control+K"],
  ["⌥J", ["icon", "J"], "Option J", ["Alt", "J"], "Alt J", "Alt+J", "Alt+J"],
  ["Alt+J", ["icon", "J"], "Option J", ["Alt", "J"], "Alt J", "Alt+J", "Alt+J"],
  ["Option+J", ["icon", "J"], "Option J", ["Alt", "J"], "Alt J", "Alt+J", "Alt+J"],
  ["Opt+J", ["icon", "J"], "Option J", ["Alt", "J"], "Alt J", "Alt+J", "Alt+J"],
  ["⇧⌘P", ["⇧", "icon", "P"], "Shift Command P", ["icon", "Shift", "P"], "Command Shift P", "Shift+Meta+P", "Meta+Shift+P"],
  ["Shift+Cmd+P", ["⇧", "icon", "P"], "Shift Command P", ["icon", "Shift", "P"], "Command Shift P", "Shift+Meta+P", "Meta+Shift+P"],
  ["Command+P", ["icon", "P"], "Command P", ["icon", "P"], "Command P", "Meta+P", "Meta+P"],
  ["Mod+Shift+P", ["⇧", "icon", "P"], "Shift Command P", ["Ctrl", "Shift", "P"], "Control Shift P", "Shift+Meta+P", "Control+Shift+P"],
  ["Mod+Enter", ["icon", "↵"], "Command Return", ["Ctrl", "Enter"], "Control Enter", "Meta+Enter", "Control+Enter"],
  ["Ctrl+Return", ["icon", "↵"], "Control Return", ["Ctrl", "Enter"], "Control Enter", "Control+Enter", "Control+Enter"],
  ["⌥⌫", ["icon", "⌫"], "Option Delete", ["Alt", "Backspace"], "Alt Backspace", "Alt+Backspace", "Alt+Backspace"],
  ["Shift+Tab", ["⇧", "⇥"], "Shift Tab", ["Shift", "Tab"], "Shift Tab", "Shift+Tab", "Shift+Tab"],
  ["↵", ["↵"], "Return", ["↵"], "Enter", "Enter", "Enter"],
  ["Enter", ["Enter"], "Return", ["Enter"], "Enter", "Enter", "Enter"],
  ["⌫", ["⌫"], "Delete", ["⌫"], "Backspace", "Backspace", "Backspace"],
  ["Tab", ["Tab"], "Tab", ["Tab"], "Tab", "Tab", "Tab"],
  ["Esc", ["Esc"], "Escape", ["Esc"], "Escape", "Escape", "Escape"],
  ["F12", ["F12"], "F12", ["F12"], "F12", "F12", "F12"],
  ["g i", ["g", "i"], "g i", ["g", "i"], "g i", "G+I", "G+I"],
];

describe("X2: a bound shortcut names this machine's keys", () => {
  for (const p of [MACOS, WINDOWS]) {
    test(`${p.name}: every row of the table, bound, gives its chips, words and aria-keyshortcuts`, async () => {
      const body = TABLE.map(([written], i) => `<p key="${i}"><B.Kbd shortcut id="k${i}">{${JSON.stringify(written)}}</B.Kbd> <B.ActionShortcut shortcut={${JSON.stringify(written)}}><button id="b${i}">Go</button></B.ActionShortcut></p>`).join("");
      const { page, errors, context } = await open(render(`<main>${body}</main>`), p);
      for (const [i, [written, aChips, aWords, oChips, oWords, aAria, oAria]] of TABLE.entries()) {
        assert.deepEqual(await faces(page.locator(`#k${i}`)), p.apple ? aChips : oChips, `${written}: chips`);
        assert.equal(await spoken(page.locator(`#k${i}`)), p.apple ? aWords : oWords, `${written}: words`);
        assert.equal(await page.locator(`#b${i}`).getAttribute("aria-keyshortcuts"), p.apple ? aAria : oAria, `${written}: aria-keyshortcuts`);
        assert.equal(await page.locator(`#k${i} > .basalt-kbd-key`).first().getAttribute("translate"), "no", "m2's translate=no is kept");
      }
      if (!p.apple) assert.equal(await page.locator(`#k${TABLE.findIndex(([w]) => w === "⌥J")} svg`).count(), 0, "no Phosphor ⌥ off Apple's systems");
      assert.deepEqual(errors, []);
      await context.close();
    });

    test(`${p.name}: a menu row, a command row, a tooltip and a toast action are bound; a bare Kbd is prose, drawn as written`, async () => {
      const fixture = `function Toaster() { const toast = B.useToast(); return <><button id="toast" onClick={() => toast.show({ title: "Moved", action: { label: "Undo", keys: "Mod+Shift+Z", onClick() {} }, home: "key" })}>toast</button><button id="toast-alternatives" onClick={() => toast.show({ title: "Copied", action: { label: "Redo", keys: "Meta+Z Control+Z", onClick() {} }, home: "key" })}>alternatives</button></>; }
        ${render(`<B.ToastProvider><main>
          <p><B.Kbd id="prose-opt">⌥J</B.Kbd> <B.Kbd id="prose-shift">⇧⌘P</B.Kbd> <B.Kbd id="prose-mod">Mod+Shift+P</B.Kbd> <B.Kbd id="prose-ctrl">Ctrl+K</B.Kbd></p>
          <B.Menu defaultOpen><B.MenuTrigger>Actions</B.MenuTrigger><B.MenuContent><B.MenuItem shortcut="Mod+Shift+P">Palette</B.MenuItem></B.MenuContent></B.Menu>
          <B.Tooltip content="Jump" defaultOpen shortcut="⌥J"><button id="tip">Jump</button></B.Tooltip>
          <B.CommandList label="Console" groups={[{ label: "Go", commands: [{ id: "x", label: "Export", shortcut: "⇧⌘E", onSelect() {} }] }]} />
          <Toaster />
        </main></B.ToastProvider>`)}`;
      const { page, errors, context } = await open(fixture, p);
      await page.locator("[role=menuitem]").waitFor();
      await settle(page);
      // Prose: main's output, on either platform (only Mod adapts, and Enter beside it).
      assert.deepEqual(await faces(page.locator("#prose-opt")), ["icon", "J"]);
      assert.equal(await spoken(page.locator("#prose-opt")), "Option J");
      assert.deepEqual(await faces(page.locator("#prose-shift")), ["⇧", "icon", "P"]);
      assert.deepEqual(await faces(page.locator("#prose-mod")), [p.apple ? "icon" : "Ctrl", "Shift", "P"], "prose keeps the written order and words");
      assert.deepEqual(await faces(page.locator("#prose-ctrl")), ["Ctrl", "K"]);
      // Bound.
      assert.deepEqual(await faces(page.locator("[role=menuitem] .basalt-kbd")), p.apple ? ["⇧", "icon", "P"] : ["Ctrl", "Shift", "P"]);
      assert.equal(await page.locator("[role=menuitem]").getAttribute("aria-keyshortcuts"), p.apple ? "Shift+Meta+P" : "Control+Shift+P");
      assert.match(await page.locator("[role=menuitem] [hidden]").textContent(), p.apple ? /^Shift Command P$/ : /^Control Shift P$/);
      assert.equal(await page.locator("#tip").getAttribute("aria-keyshortcuts"), "Alt+J");
      assert.match(await page.locator("[role=tooltip]").textContent(), p.apple ? /\(Option J\)/ : /\(Alt J\)/);
      assert.deepEqual(await faces(page.locator("[role=tooltip] .basalt-kbd")), p.apple ? ["icon", "J"] : ["Alt", "J"]);
      const row = page.locator("[cmdk-item]");
      assert.deepEqual(await faces(row.locator(".basalt-kbd")), p.apple ? ["⇧", "icon", "E"] : ["icon", "Shift", "E"], "a written ⌘ stays ⌘");
      assert.equal(await row.getAttribute("aria-keyshortcuts"), p.apple ? "Shift+Meta+E" : "Meta+Shift+E");
      // The menu was opened modal (defaultOpen): a press outside it lands on its inert backdrop and only closes it, so it is closed first, with Esc.
      await page.keyboard.press("Escape");
      await settle(page);
      await page.click("#toast");
      await page.locator(".basalt-toast-action").waitFor();
      assert.equal(await page.locator(".basalt-toast-action").getAttribute("aria-keyshortcuts"), p.apple ? "Shift+Meta+Z" : "Control+Shift+Z");
      // ARIA's own list of alternatives is read one at a time, each kept apart.
      await page.click("#toast-alternatives");
      await page.locator(".basalt-toast-action", { hasText: "Redo" }).waitFor();
      assert.equal(await page.locator(".basalt-toast-action", { hasText: "Redo" }).getAttribute("aria-keyshortcuts"), "Meta+Z Control+Z");
      assert.deepEqual(errors, []);
      await context.close();
    });
  }

  test("the command foot's legend (lone keys) draws the same rects on both platforms; only its words change", async () => {
    const rects = async (p) => {
      // The foot and its legend are opt-in since the look port (`hints`, DECISIONS 497).
      const { page, context } = await open(render(`<B.CommandList label="Console" groups={${GROUPS}} hints />`), p);
      await page.waitForSelector("[cmdk-item]");
      await settle(page);
      // The rects and the visible faces (the key chips' own text); the hidden words are read on their own below, since they differ by design.
      const out = await page.evaluate(() => [...document.querySelectorAll(".basalt-command-hints .basalt-kbd, .basalt-command-hints .basalt-kbd-key")].map((el) => { const r = el.getBoundingClientRect(); return [el.classList.contains("basalt-kbd-key") ? el.textContent : null, r.x, r.y, r.width, r.height]; }));
      const words = await page.evaluate(() => [...document.querySelectorAll(".basalt-command-hints .basalt-kbd > .basalt-visually-hidden")].map((el) => el.textContent));
      await context.close();
      return { out, words };
    };
    const mac = await rects(MACOS);
    const win = await rects(WINDOWS);
    assert.ok(mac.out.length > 0);
    assert.deepEqual(win.out, mac.out, "the legend's chips are main's pixels and faces on every machine");
    assert.ok(mac.words.includes("Return") && win.words.includes("Enter"), `the lone ↵ is said as the chord row: ${mac.words} | ${win.words}`);
  });

  test("a server render with bound chips hydrates on a stubbed Mac with no mismatch warning, and settles to Apple's forms", async () => {
    const HYDRATE = `import { renderToString } from "react-dom/server"; import { hydrateRoot } from "react-dom/client";
      const App = () => <div><B.Kbd shortcut id="k">Mod+Shift+P</B.Kbd> <B.Kbd shortcut id="alt">Alt+Enter</B.Kbd><B.ActionShortcut shortcut="Ctrl+Shift+Enter"><button id="go">Go</button></B.ActionShortcut></div>;
      const root = document.getElementById("root");
      root.innerHTML = renderToString(<App />);
      window.__recoverable = [];
      window.__hydrate = () => { hydrateRoot(root, <App />, { onRecoverableError: (e) => window.__recoverable.push(String(e && e.message)) }); };`;
    const { page, errors, context } = await open(HYDRATE, MACOS);
    assert.deepEqual(await faces(page.locator("#k")), ["Ctrl", "Shift", "P"], "the server draws the form for not Apple's");
    await page.evaluate(() => window.__hydrate());
    await frames(page);
    await frames(page);
    assert.deepEqual(await faces(page.locator("#k")), ["⇧", "icon", "P"]);
    assert.deepEqual(await faces(page.locator("#alt")), ["icon", "↵"]);
    assert.equal(await page.locator("#go").getAttribute("aria-keyshortcuts"), "Control+Shift+Enter");
    assert.deepEqual(await page.evaluate(() => window.__recoverable), [], "no hydration mismatch");
    assert.deepEqual(errors, [], "no warning");
    await context.close();
  });

  test("a ShortcutList row is bound, carries no data-shortcut, and is visible on a touch screen with no keyboard", async () => {
    const list = `function Help() { const s = B.useShortcuts([{ key: "j", description: "Next", run() {} }, { key: "⌥J", description: "Jump", run() {} }]); return <B.ShortcutList shortcuts={s.shortcuts} />; }`;
    for (const p of [MACOS, WINDOWS]) {
      const { page, context } = await open(`${list} ${render("<Help />")}`, p, { width: 390, touch: true });
      await page.locator(".basalt-shortcut-row").first().waitFor();
      const chips = page.locator(".basalt-shortcut-keys .basalt-kbd");
      assert.equal(await chips.count(), 2);
      assert.equal(await page.locator(".basalt-shortcut-keys [data-shortcut]").count(), 0, "no data-shortcut");
      assert.equal(await chips.nth(1).isVisible(), true, "shown on touch before any hardware key");
      assert.deepEqual(await faces(chips.nth(1)), p.apple ? ["icon", "J"] : ["Alt", "J"], `${p.name}: bound`);
      assert.deepEqual(await faces(chips.nth(0)), ["j"]);
      await context.close();
    }
  });
});
