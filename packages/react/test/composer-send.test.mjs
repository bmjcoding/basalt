// The owner's picks, 29 Nov, Build C (Fable's decision, section 3): the composer's Send is a primary IconButton with the core arrow up, named by `sendLabel`;
// the row keeps its shipped sizes (the owner chose md, DECISIONS 465: 32 with radius 6 on a pointer, 44 with radius 8 on touch); the key is in Send's tooltip
// in both key modes, never chips beside it; and Tooltip keeps a trigger's own aria-keyshortcuts. Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(<>${jsx}</>);`;
const open = async (jsx, options = DESKTOP) => {
  const { page, errors } = await fixturePage(browser, render(jsx), options);
  await settle(page);
  return { page, errors };
};
const COMPOSER = (props = "") => `<div style={{ width: 480, maxWidth: "100%", padding: 24 }}><B.Composer id="c" label="Message the desk" defaultValue="Lines fast." actions={<><B.IconButton id="attach" icon={B.PlusGlyph} label="Attach files" edge="start" /><B.IconButton id="find" icon={B.SearchGlyph} label="Find" /></>} onSend={() => {}} ${props} /></div>`;
const apple = (page) => page.evaluate(() => /Mac|iPhone|iPad/.test(navigator.platform));

describe("Build C: the composer's Send", () => {
  test("Send is a primary icon button named “Send”, the core arrow up, with aria-keyshortcuts Enter in Enter mode", async () => {
    const { page, errors } = await open(COMPOSER());
    const r = await page.locator("#c .basalt-composer-send").evaluate((el) => ({ name: el.getAttribute("aria-label"), text: el.textContent.trim(), variant: el.dataset.variant, icon: el.hasAttribute("data-icon-only"), keys: el.getAttribute("aria-keyshortcuts"), glyph: el.querySelector("svg") !== null }));
    assert.deepEqual(r, { name: "Send", text: "", variant: "primary", icon: true, keys: "Enter", glyph: true });
    assert.deepEqual(errors, []);
  });

  test("under Mod+Enter, aria-keyshortcuts is this machine's modifier with Enter", async () => {
    const { page } = await open(COMPOSER(`sendKey="Mod+Enter"`));
    assert.equal(await page.locator("#c .basalt-composer-send").getAttribute("aria-keyshortcuts"), (await apple(page)) ? "Meta+Enter" : "Control+Enter");
  });

  for (const [mode, props] of [["Enter", ""], ["Mod+Enter", `sendKey="Mod+Enter"`]]) {
    test(`${mode}: no chip is in the composer; the open tooltip holds the name and the key`, async () => {
      const { page } = await open(COMPOSER(props));
      assert.equal(await page.locator("#c .basalt-kbd").count(), 0, "no chip beside Send");
      assert.equal(await page.locator("#c .basalt-action-shortcut").count(), 0, "no ActionShortcut");
      await page.keyboard.press("Shift");
      await page.locator("#c .basalt-composer-send").focus();
      await page.waitForSelector(".basalt-tooltip");
      const tip = await page.locator(".basalt-tooltip").evaluate((el) => ({ text: el.textContent, keys: el.querySelector(".basalt-kbd[data-plain]") !== null }));
      assert.match(tip.text, /^Send/);
      assert.equal(tip.keys, true, "the key in the tooltip, as plain keys (DECISIONS 497, rule 1)");
    });
  }

  for (const [where, options, size, corner] of [["1440 with a fine pointer", DESKTOP, 32, "6px"], ["390 on touch", PHONE, 44, "8px"]]) {
    test(`${where}: every button in the row is ${size} by ${size} with radius ${corner} (DECISIONS 465: md on a pointer, the touch size on touch)`, async () => {
      const { page } = await open(COMPOSER(), options);
      const buttons = await page.locator("#c .basalt-composer-actions .basalt-button").evaluateAll((all) => all.map((b) => { const r = b.getBoundingClientRect(); return { id: b.id || b.getAttribute("aria-label"), w: r.width, h: r.height, radius: getComputedStyle(b).borderTopLeftRadius }; }));
      assert.equal(buttons.length, 3);
      for (const b of buttons) {
        assert.deepEqual([Math.round(b.w), Math.round(b.h)], [size, size], `${b.id} is ${b.w} by ${b.h}`);
        assert.equal(b.radius, corner, `${b.id}'s radius`);
      }
    });
  }

  test("a key and a press are one send, and a keyboard press on Send puts focus back in the text", async () => {
    const body = `window.sends = []; ${render(`<B.Composer id="c" label="Message" onSend={(v) => { window.sends.push(v); }} />`)}`;
    const { page } = await fixturePage(browser, body, DESKTOP);
    await settle(page);
    await page.locator("#c .basalt-composer-field").fill("One");
    await page.keyboard.press("Enter");
    await page.locator("#c .basalt-composer-field").fill("Two");
    await page.locator("#c .basalt-composer-send").focus();
    await page.keyboard.press("Enter");
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.sends), ["One", "Two"]);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-composer-field")), true);
  });
});

describe("Build C: Tooltip keeps a trigger's aria-keyshortcuts", () => {
  test("with no shortcut, a child's own aria-keyshortcuts survives", async () => {
    const { page } = await open(`<B.Tooltip content="Save"><B.Button id="b" aria-keyshortcuts="Control+S">Save</B.Button></B.Tooltip>`);
    assert.equal(await page.locator("#b").getAttribute("aria-keyshortcuts"), "Control+S");
  });

  test("with a shortcut, both are kept, once each", async () => {
    const { page } = await open(`<B.Tooltip content="Find" shortcut="Ctrl+F"><B.Button id="b" aria-keyshortcuts="F3">Find</B.Button></B.Tooltip>`);
    const keys = (await page.locator("#b").getAttribute("aria-keyshortcuts")).split(" ");
    assert.ok(keys.includes("F3"), `the child's own (${keys})`);
    assert.ok(keys.some((k) => /F$/.test(k) && k !== "F3"), `the tooltip's (${keys})`);
    assert.equal(new Set(keys).size, keys.length, "no repeat");
  });

  test("an ActionShortcut round a Tooltip still reaches the button", async () => {
    const { page } = await open(`<B.ActionShortcut shortcut="Mod+Enter"><B.Tooltip content="Save"><B.Button id="b">Save</B.Button></B.Tooltip></B.ActionShortcut>`);
    assert.equal(await page.locator("#b").getAttribute("aria-keyshortcuts"), (await apple(page)) ? "Meta+Enter" : "Control+Enter");
  });
});
