// Micro-details m3, PR 1: keys (DECISIONS 405, 409; .review/council/micro-details/m3/decision.md), in the HTML skill and against React.
// K5: one table of key events against one table of shortcuts, run through React's pressedShortcut (in Node, the platform stubbed) and through the skill's
//     matcher (Basalt._.palette.match, in Chromium, the platform stubbed before the page's scripts): the two must give the same answer for every case.
// X1: the skill's combobox, filter band and group, palette and command list do nothing on a composing key (isComposing, keyCode 229, key "Process"),
//     and prevent nothing; the same keys sent plain act as before.
// X2: a bound chip (data-kbd without data-doc, an item's chips) names this machine's keys; a data-doc chip is drawn as written; the foot legends are lone keys
//     and the same on every machine.
// Synthetic events only: no real input method, no physical non-QWERTY keyboard and no Windows machine were tried. The forms half (data-submit-key on a page with
// no chip) ships with PR 3 and is tested there.
import assert from "node:assert/strict";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";

let browser;
before(async () => { browser = await chromium.launch(launchOptions()); });
after(async () => { await browser?.close(); });

const MACOS = { name: "macOS", apple: true, data: { platform: "macOS" }, platform: "MacIntel", ua: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" };
const WINDOWS = { name: "Windows", apple: false, data: { platform: "Windows" }, platform: "Win32", ua: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" };
const stubScript = (p) => `Object.defineProperty(navigator, "userAgentData", { value: ${JSON.stringify(p.data)}, configurable: true });
  Object.defineProperty(navigator, "platform", { value: ${JSON.stringify(p.platform)}, configurable: true });
  Object.defineProperty(navigator, "userAgent", { value: ${JSON.stringify(p.ua)}, configurable: true });`;

async function page(body, p) {
  const context = await browser.newContext();
  await context.addInitScript(stubScript(p));
  const pg = await context.newPage();
  const errors = [];
  pg.on("pageerror", (e) => errors.push(e.message));
  pg.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
  await pg.setContent(compose(body, { fonts: false }).html);
  return { page: pg, context, errors };
}

// ---- the shared K5 table ----

// `mod` is the platform's modifier: Command on Apple's systems, Control elsewhere; `other` is the other one.
const CASES = [
  { name: "AZERTY: q on QWERTY's A key, with Mod, runs the Q item", key: "q", code: "KeyA", mods: ["mod"], table: ["Mod+A", "Mod+Q"], expect: "Mod+Q" },
  { name: "AZERTY, the table the other way round", key: "q", code: "KeyA", mods: ["mod"], table: ["Mod+Q", "Mod+A"], expect: "Mod+Q" },
  { name: "AZERTY: q never runs the A item by position", key: "q", code: "KeyA", mods: ["mod"], table: ["Mod+A"], expect: undefined },
  { name: "Dvorak: a comma on QWERTY's W key runs the comma item", key: ",", code: "KeyW", mods: ["mod"], table: ["Mod+W", "Mod+,"], expect: "Mod+," },
  { name: "Cyrillic: л on the K key, with Mod, is Mod+K by position", key: "л", code: "KeyK", mods: ["mod"], table: ["Mod+K"], expect: "Mod+K" },
  { name: "macOS Option: ß on the S key, with Alt, runs Alt+S", key: "ß", code: "KeyS", mods: ["alt"], table: ["Alt+S"], expect: "Alt+S" },
  { name: "a dead key with Alt runs nothing", key: "Dead", code: "KeyE", mods: ["alt"], table: ["Alt+E"], expect: undefined },
  { name: "AZERTY's unshifted number row: & on Digit1, with Mod, runs Mod+1", key: "&", code: "Digit1", mods: ["mod"], table: ["Mod+1"], expect: "Mod+1" },
  { name: "the same key with Shift (1 on Digit1) does not run Mod+1", key: "1", code: "Digit1", mods: ["mod", "shift"], table: ["Mod+1"], expect: undefined },
  { name: "a key typed with AltGraph runs nothing", key: "k", code: "KeyK", mods: ["mod"], altGraph: true, table: ["Mod+K"], expect: undefined },
  { name: "Unidentified runs nothing", key: "Unidentified", code: "KeyK", mods: ["mod"], table: ["Mod+K"], expect: undefined },
  { name: "a bare о on the J key runs no single key, even handed j directly", key: "о", code: "KeyJ", mods: [], table: ["j"], expect: undefined },
  { name: "a bare j runs j", key: "j", code: "KeyJ", mods: [], table: ["j"], expect: "j" },
  { name: "Mod+Space matches key \" \"", key: " ", code: "Space", mods: ["mod"], table: ["Mod+Space"], expect: "Mod+Space" },
  { name: "the other platform's modifier is not Mod", key: "k", code: "KeyK", mods: ["other"], table: ["Mod+K"], expect: undefined },
  { name: "both modifiers held is neither", key: "k", code: "KeyK", mods: ["mod", "other"], table: ["Mod+K"], expect: undefined },
  { name: "a letter with Shift needs Shift written", key: "P", code: "KeyP", mods: ["mod", "shift"], table: ["Mod+P", "Mod+Shift+P"], expect: "Mod+Shift+P" },
  { name: "Shift alone is not enough for a position match", key: "Л", code: "KeyK", mods: ["shift"], table: ["Shift+K"], expect: undefined },
  { name: "punctuation written without Shift carries its own: ? with Shift runs Mod+?", key: "?", code: "Slash", mods: ["mod", "shift"], table: ["Mod+?"], expect: "Mod+?" },
  { name: "a sequence never matches", key: "i", code: "KeyI", mods: [], table: ["g i"], expect: undefined },
  { name: "composing (isComposing) runs nothing", key: "k", code: "KeyK", mods: ["mod"], composing: "isComposing", table: ["Mod+K"], expect: undefined },
  { name: "composing (keyCode 229) runs nothing", key: "k", code: "KeyK", mods: ["mod"], composing: "keyCode", table: ["Mod+K"], expect: undefined },
  { name: "composing (key Process) runs nothing", key: "Process", code: "KeyK", mods: ["mod"], table: ["Mod+K"], expect: undefined },
  { name: "an event already handled runs nothing", key: "k", code: "KeyK", mods: ["mod"], prevented: true, table: ["Mod+K"], expect: undefined },
];

/** The event a case describes on a platform, as plain data both matchers can read. */
function eventOf(c, apple) {
  const held = (m) => c.mods.includes(m);
  const meta = (held("mod") && apple) || (held("other") && !apple);
  const ctrl = (held("mod") && !apple) || (held("other") && apple);
  return { key: c.key, code: c.code, metaKey: meta, ctrlKey: ctrl, altKey: held("alt"), shiftKey: held("shift"), defaultPrevented: Boolean(c.prevented), isComposing: c.composing === "isComposing", keyCode: c.composing === "keyCode" ? 229 : 0, altGraph: Boolean(c.altGraph) };
}

// "Mod+Shift+P" in the palette's form: ["Mod", "Shift", "P"]; "Mod+," is ["Mod", ","]; "g i" is two keys.
const skillKeys = (shortcut) => shortcut.split(/[\s+]+/).filter(Boolean);

describe("K5: one table, React's pressedShortcut and the skill's matcher agree", () => {
  const real = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  after(() => { if (real) Object.defineProperty(globalThis, "navigator", real); else delete globalThis.navigator; });

  for (const p of [MACOS, WINDOWS]) {
    test(`${p.name}: every case gives the stated shortcut in both codebases`, async () => {
      Object.defineProperty(globalThis, "navigator", { value: { userAgentData: p.data, platform: p.platform, userAgent: p.ua }, configurable: true, writable: true });
      const { pressedShortcut } = await import(pathToFileURL(path.resolve(import.meta.dirname, "../../../packages/react/dist/shortcut.js")).href);
      const { page: pg, context } = await page("<main><p>Keys</p><span data-kbd=\"Mod K\"></span><button class=\"btn\" data-open-palette>Open</button><script type=\"application/json\" data-palette>{ \"groups\": [{ \"items\": [{ \"label\": \"Home\", \"href\": \"#home\" }] }] }</script></main>", p);
      for (const c of CASES) {
        const e = eventOf(c, p.apple);
        const react = pressedShortcut({ ...e, getModifierState: (k) => k === "AltGraph" && e.altGraph }, c.table);
        assert.equal(react, c.expect, `React, ${p.name}: ${c.name}`);
        const skill = await pg.evaluate(({ e, table }) => {
          const P = window.Basalt._.palette;
          const at = P.match({ ...e, getModifierState: (k) => k === "AltGraph" && e.altGraph }, table.map((keys) => P.parse(keys)));
          return at < 0 ? null : at;
        }, { e, table: c.table.map(skillKeys) });
        assert.equal(skill === null ? undefined : c.table[skill], c.expect, `the skill, ${p.name}: ${c.name}`);
      }
      await context.close();
    });
  }
});

// ---- K5 on the page: the palette's Mod K and its items ----

const PALETTE = (items) => `<main><p><input id="text" value="abc"></p><button class="btn" id="open" data-open-palette>Open</button>
  <script type="application/json" data-palette>${JSON.stringify({ groups: [{ label: "Go", items }] })}</script></main>`;
const dispatch = (pg, selector, init) => pg.evaluate(({ selector, init }) => {
  const e = new KeyboardEvent("keydown", { bubbles: true, cancelable: true, composed: true, ...init });
  (selector === "document" ? document.body : document.querySelector(selector)).dispatchEvent(e);
  return e.defaultPrevented;
}, { selector, init });

describe("K5 in the palette", () => {
  for (const p of [MACOS, WINDOWS]) {
    test(`${p.name}: л on the K key with Mod really opens the palette; the opener says only this machine's chord; the other modifier does nothing`, async () => {
      const { page: pg, context, errors } = await page(PALETTE([{ label: "Save", keys: ["Mod", "S"], href: "#saved" }, { label: "All", keys: ["⌘", "A"], href: "#all" }]), p);
      assert.equal(await pg.locator("#open").getAttribute("aria-keyshortcuts"), p.apple ? "Meta+K" : "Control+K");
      const mod = p.apple ? { metaKey: true } : { ctrlKey: true };
      const other = p.apple ? { ctrlKey: true } : { metaKey: true };
      assert.equal(await dispatch(pg, "document", { key: "k", code: "KeyK", ...other }), false, "the other platform's chord is left alone");
      assert.equal(await pg.locator(".palette").count(), 0);
      assert.equal(await dispatch(pg, "document", { key: "л", code: "KeyK", ...mod }), true);
      await pg.locator(".palette input").waitFor();
      assert.equal(await pg.locator(".palette").count(), 1, "the palette opened");
      // An item's ⌘ is Mod: drawn and bound as this machine's modifier.
      const chips = await pg.evaluate(() => [...document.querySelectorAll(".palette [role=option]")].map((row) => [row.getAttribute("aria-keyshortcuts"), [...row.querySelectorAll(".kbd")].map((k) => (k.querySelector("svg") ? "icon" : k.textContent))]));
      assert.deepEqual(chips, p.apple ? [["Meta+S", ["icon", "S"]], ["Meta+A", ["icon", "A"]]] : [["Control+S", ["Ctrl", "S"]], ["Control+A", ["Ctrl", "A"]]]);
      await pg.keyboard.press("Escape");
      if (p.apple) {
        // On a Mac, Control+K and Control+A in a field are the field's: no ⌘ item and not the palette takes them.
        await pg.focus("#text");
        assert.equal(await dispatch(pg, "#text", { key: "k", code: "KeyK", ctrlKey: true }), false, "Control+K reaches the field");
        assert.equal(await dispatch(pg, "#text", { key: "a", code: "KeyA", ctrlKey: true }), false, "Control+A reaches the field");
        assert.equal(await pg.evaluate(() => location.hash), "", "the ⌘A item did not run");
        assert.equal(await pg.locator(".palette").count(), 0);
      } else {
        assert.equal(await dispatch(pg, "document", { key: "k", code: "KeyK", metaKey: true }), false, "on Windows Meta+K does nothing");
        assert.equal(await pg.locator(".palette").count(), 0);
      }
      // AZERTY: the key that types q is QWERTY's A: it never runs the A item.
      assert.equal(await dispatch(pg, "document", { key: "q", code: "KeyA", ...mod }), false);
      assert.equal(await pg.evaluate(() => location.hash), "");
      assert.equal(await dispatch(pg, "document", { key: "s", code: "KeyS", ...mod }), true);
      assert.equal(await pg.evaluate(() => location.hash), "#saved");
      assert.deepEqual(errors, []);
      await context.close();
    });
  }

  test("the command list's Mod K, on a page with no palette, is this machine's and finds the K key on a Cyrillic layout", async () => {
    for (const p of [MACOS, WINDOWS]) {
      const body = `<main><button id="elsewhere">elsewhere</button><div class="command-list" data-label="Console"><script type="application/json" data-commands>${JSON.stringify({ groups: [{ label: "Go", items: [{ id: "a", label: "Alpha", href: "#a" }] }] })}</script></div></main>`;
      const { page: pg, context } = await page(body, p);
      await pg.focus("#elsewhere");
      const mod = p.apple ? { metaKey: true } : { ctrlKey: true };
      const other = p.apple ? { ctrlKey: true } : { metaKey: true };
      assert.equal(await dispatch(pg, "#elsewhere", { key: "k", code: "KeyK", ...other }), false);
      assert.equal(await pg.evaluate(() => document.activeElement?.id), "elsewhere", `${p.name}: the other chord is left alone`);
      assert.equal(await dispatch(pg, "#elsewhere", { key: "л", code: "KeyK", ...mod }), true);
      assert.equal(await pg.evaluate(() => !!document.activeElement?.closest(".command-list")), true, `${p.name}: л on the K key focuses the list`);
      await context.close();
    }
  });
});

// ---- X1 in the skill ----

const COMPOSING = ["isComposing", "keyCode", "Process"];
const compose1 = (pg, selector, key, how) => pg.evaluate(({ selector, key, how }) => {
  const el = selector === "active" ? document.activeElement : document.querySelector(selector);
  const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true, composed: true, isComposing: how === "isComposing" });
  if (how === "keyCode") Object.defineProperty(e, "keyCode", { get: () => 229 });
  if (how === "Process") Object.defineProperty(e, "key", { get: () => "Process" });
  el.dispatchEvent(e);
  return e.defaultPrevented;
}, { selector, key, how });

describe("X1 in the skill: a composing key is the input method's", () => {
  test("the combobox opens, moves, chooses and clears nothing on a composing key, and prevents nothing", async () => {
    const body = `<main><div class="field"><label for="city">City</label><div class="combobox"><input class="input" id="city" name="city"><ul><li data-value="a">Arles</li><li data-value="b">Avignon</li><li data-value="c">Ajaccio</li></ul></div></div></main>`;
    const { page: pg, context } = await page(body, WINDOWS);
    await pg.focus("#city");
    await pg.keyboard.type("a");
    const state = () => pg.evaluate(() => ({ value: document.querySelector("#city").value, lit: document.querySelector("#city").getAttribute("aria-activedescendant"), expanded: document.querySelector("#city").getAttribute("aria-expanded") }));
    const start = await state();
    for (const key of ["ArrowDown", "ArrowUp", "Enter", "Escape", "Home", "Tab"]) {
      for (const how of COMPOSING) {
        assert.equal(await compose1(pg, "#city", key, how), false, `${key} (${how}) is not prevented`);
        assert.deepEqual(await state(), start, `${key} (${how}) changes nothing`);
      }
    }
    assert.equal(await compose1(pg, "#city", "ArrowDown", "plain"), true, "a plain ArrowDown acts");
    await context.close();
  });

  test("the filter's search band and rows: a composing ArrowDown stays in the band, a composing Esc keeps the text, a composing arrow on a row moves nothing", async () => {
    const boxes = Array.from({ length: 12 }, (_, i) => `<label><input type="checkbox" value="v${i}"> Value ${i}</label>`).join("");
    const { page: pg, context } = await page(`<main><div class="filter" data-label="Region">${boxes}</div></main>`, WINDOWS);
    await pg.locator(".filter-trigger").click();
    await pg.locator(".filter-band-input").waitFor();
    await pg.focus(".filter-band-input");
    await pg.keyboard.type("1");
    for (const how of COMPOSING) {
      assert.equal(await compose1(pg, ".filter-band-input", "ArrowDown", how), false);
      assert.equal(await pg.evaluate(() => document.activeElement?.classList.contains("filter-band-input")), true, `ArrowDown (${how}) stays in the band`);
      assert.equal(await compose1(pg, ".filter-band-input", "Escape", how), false);
      assert.equal(await pg.locator(".filter-band-input").inputValue(), "1", `Esc (${how}) keeps the text`);
      assert.equal(await pg.locator(".filter-band-input").isVisible(), true, `Esc (${how}) closes nothing`);
    }
    assert.equal(await compose1(pg, ".filter-band-input", "ArrowDown", "plain"), true, "a plain ArrowDown goes to the rows");
    const at = await pg.evaluate(() => document.activeElement?.closest(".filter-row")?.textContent);
    assert.ok(at, "on a row");
    for (const how of COMPOSING) {
      assert.equal(await compose1(pg, "active", "ArrowDown", how), false);
      assert.equal(await pg.evaluate(() => document.activeElement?.closest(".filter-row")?.textContent), at, `ArrowDown (${how}) moves no row`);
    }
    await context.close();
  });

  test("the palette and the command list keep their query and lit row and run nothing on a composing key", async () => {
    const items = [{ label: "Alpha", href: "#alpha" }, { label: "Alpine", href: "#alpine" }];
    const body = `${PALETTE(items).replace("</main>", "")}<div class="command-list" data-label="Console"><script type="application/json" data-commands>${JSON.stringify({ groups: [{ label: "Go", items: [{ id: "a", label: "Alpha", href: "#la" }, { id: "b", label: "Alpine", href: "#lb" }] }] })}</script></div></main>`;
    const { page: pg, context } = await page(body, WINDOWS);
    for (const [where, field] of [["the command list", ".command-list input"], ["the palette", ".palette input"]]) {
      if (where === "the palette") { await pg.locator("#open").click(); await pg.locator(field).waitFor(); }
      await pg.focus(field);
      await pg.locator(field).fill("al");
      const state = () => pg.evaluate((f) => ({ value: document.querySelector(f).value, lit: document.querySelector(f).getAttribute("aria-activedescendant"), hash: location.hash, open: document.querySelectorAll(".palette").length }), field);
      const start = await state();
      for (const key of ["Escape", "Enter", "ArrowDown", "Home", "Tab"]) {
        for (const how of COMPOSING) {
          assert.equal(await compose1(pg, field, key, how), false, `${where}: ${key} (${how}) is not prevented`);
          assert.deepEqual(await state(), start, `${where}: ${key} (${how}) changes nothing`);
        }
      }
      assert.equal(await compose1(pg, field, "Escape", "plain"), true, `${where}: a plain Esc acts`);
    }
    await context.close();
  });
});

// ---- X2 in the skill ----

const faces = (pg, selector) => pg.evaluate((s) => [...document.querySelectorAll(s)].map((group) => [...group.children].map((k) => (k.querySelector("svg") ? "icon" : k.textContent))), selector);

describe("X2 in the skill: bound chips name this machine's keys, prose is as written", () => {
  for (const p of [MACOS, WINDOWS]) {
    test(`${p.name}: data-kbd without data-doc is bound, with data-doc is prose, and a tooltip's keys are bound`, async () => {
      const body = `<main>
        <p id="bound"><span data-kbd="Mod Shift P"></span> <span data-kbd="⌥ J"></span> <span data-kbd="⇧ ⌘ P"></span> <span data-kbd="Ctrl ↵"></span> <span data-kbd="↵"></span> <span data-kbd="Esc"></span> <span data-kbd="g i"></span></p>
        <p id="prose"><span data-kbd="Mod Shift P" data-doc></span> <span data-kbd="⌥ J" data-doc></span> <span data-kbd="⇧ ⌘ P" data-doc></span> <span data-kbd="Ctrl ↵" data-doc></span> <span data-kbd="Mod Enter" data-doc></span></p>
        <button class="btn" id="tip" data-tooltip="Jump" data-tooltip-keys="⌥ J">Jump</button></main>`;
      const { page: pg, context, errors } = await page(body, p);
      assert.deepEqual(await faces(pg, "#bound > .kbd-group"), p.apple
        ? [["⇧", "icon", "P"], ["icon", "J"], ["⇧", "icon", "P"], ["icon", "↵"], ["↵"], ["Esc"], ["g", "i"]]
        : [["Ctrl", "Shift", "P"], ["Alt", "J"], ["icon", "Shift", "P"], ["Ctrl", "Enter"], ["↵"], ["Esc"], ["g", "i"]]);
      // Prose: drawn as written, in the order written; only Mod adapts, and Enter beside it.
      assert.deepEqual(await faces(pg, "#prose > .kbd-group"), [[p.apple ? "icon" : "Ctrl", "Shift", "P"], ["icon", "J"], ["⇧", "icon", "P"], ["Ctrl", "↵"], p.apple ? ["icon", "↵"] : ["Ctrl", "Enter"]]);
      assert.equal(await pg.locator("#prose > .kbd-group[data-doc]").count(), 5);
      // The tooltip writes its keys as it shows: open it from the keyboard first, then read the trigger, the chips and the words while it is visible.
      await pg.keyboard.press("Shift");
      await pg.focus("#tip");
      await pg.locator("#bh-tooltip").waitFor({ state: "visible" });
      assert.equal(await pg.locator("#tip").getAttribute("aria-keyshortcuts"), "Alt+J");
      assert.deepEqual(await faces(pg, "#bh-tooltip .kbd-group"), [p.apple ? ["icon", "J"] : ["Alt", "J"]]);
      assert.match(await pg.locator("#bh-tooltip").textContent(), p.apple ? /\(Option J\)/ : /\(Alt J\)/);
      assert.equal(await pg.locator(".kbd[translate=no]").count(), await pg.locator(".kbd").count(), "every chip keeps translate=no");
      assert.deepEqual(errors, []);
      await context.close();
    });
  }

  test("the palette's foot legend is lone keys: the same chips on every machine", async () => {
    const read = async (p) => {
      const { page: pg, context } = await page(PALETTE([{ label: "Home", href: "#home" }]), p);
      await pg.locator("#open").click();
      await pg.locator(".palette input").waitFor();
      const out = await faces(pg, ".palette .command-hints .kbd-group");
      await context.close();
      return out;
    };
    assert.deepEqual(await read(WINDOWS), await read(MACOS));
  });
});
