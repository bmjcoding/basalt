// Take A′ into Basalt, PR 3 (the a2 council's decision, item 5, with its revisions): the composer in one frame. The frame is the field (surface-raised, a 1px
// border-field edge through the field hooks, radius 8, space-3 inside, space-2-5 between the text and the row); the text inside has no edge, padding or ring in
// any state; the frame draws the ring at +2 while the text has focus and keeps its edge; each action keeps its own ring; the text's height is its lines
// exactly; a disabled frame is surface-sunken with disabled ink and Basalt's own boundary under a palette; forced colours draw a real ButtonText border.
// The owner's complaint: "the message text box has a box inside a box". Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { definePalette, paletteCss } from "../../tokens/dist/js/palettes.js";
import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(<>${jsx}</>);`;
const open = async (jsx, options = {}) => {
  const { page, errors } = await fixturePage(browser, render(jsx), { ...DESKTOP, ...options });
  if (options.isMobile) await page.evaluate(() => { const meta = document.createElement("meta"); meta.name = "viewport"; meta.content = "width=device-width, initial-scale=1"; document.head.append(meta); });
  await settle(page);
  return { page, errors };
};

const COMPOSER = (props = "") => `<div style={{ width: 480, maxWidth: "100%", padding: 24 }}><B.Composer id="c" label="Message the desk" placeholder="Ask about a loan" actions={<B.IconButton id="attach" icon={B.PlusGlyph} label="Attach a file" edge="start" />} onSend={() => {}} ${props} /></div>`;
const FIELD = "#c .basalt-composer-field";

/** The frame's and the text's paint, and their boxes. */
const read = (page) => page.evaluate(() => {
  const frame = document.getElementById("c");
  const text = frame.querySelector(".basalt-composer-field");
  const f = getComputedStyle(frame);
  const t = getComputedStyle(text);
  const fr = frame.getBoundingClientRect();
  const tr = text.getBoundingClientRect();
  const row = frame.querySelector(".basalt-composer-actions").getBoundingClientRect();
  return {
    frame: { shadow: f.boxShadow, border: `${f.borderTopWidth} ${f.borderTopStyle}`, borderColour: f.borderTopColor, bg: f.backgroundColor, colour: f.color, radius: f.borderTopLeftRadius, padding: f.paddingTop, outline: `${f.outlineStyle} ${f.outlineWidth} ${f.outlineOffset}`, top: fr.top, left: fr.left },
    text: { shadow: t.boxShadow, border: t.borderTopWidth, bg: t.backgroundColor, padding: [t.paddingTop, t.paddingLeft], outline: t.outlineStyle, height: tr.height, top: tr.top, left: tr.left, bottom: tr.bottom },
    rowTop: row.top,
  };
});
const colour = (page, css) => page.evaluate((v) => { const i = document.createElement("i"); i.style.color = v; document.body.append(i); const out = getComputedStyle(i).color; i.remove(); return out; }, css);
const fill = (page, css) => page.evaluate((v) => { const i = document.createElement("i"); i.style.backgroundColor = v; document.body.append(i); const out = getComputedStyle(i).backgroundColor; i.remove(); return out; }, css);
/** The text draws nothing of its own: no edge, no fill, no ring, no padding. */
const textIsBare = (t, why) => {
  assert.ok(t.shadow === "none", `${why}: no inset edge on the text (${t.shadow})`);
  assert.equal(t.border, "0px", `${why}: no border on the text`);
  assert.equal(t.bg, "rgba(0, 0, 0, 0)", `${why}: no fill on the text`);
  assert.equal(t.outline, "none", `${why}: no ring on the text`);
};

describe("A′ PR 3: the composer in one frame", () => {
  for (const theme of THEMES) {
    test(`${theme}: the frame is the field: surface-raised, a 1px border-field edge, radius 8, space-3 inside, space-2-5 to the row; the text is bare`, async () => {
      const { page, errors } = await open(COMPOSER(), { theme });
      const r = await read(page);
      assert.equal(r.frame.bg, await fill(page, "var(--basalt-surface-raised)"));
      assert.ok(r.frame.shadow.includes(await colour(page, "var(--basalt-border-field)")) && /inset/.test(r.frame.shadow), `the frame's inset edge (${r.frame.shadow})`);
      assert.deepEqual([r.frame.radius, r.frame.padding], ["8px", "12px"]);
      assert.equal(Math.round(r.text.top - r.frame.top), 12, "the text 12 inside the frame");
      assert.equal(Math.round(r.rowTop - r.text.bottom), 10, "space-2-5 from the text to the row");
      textIsBare(r.text, "at rest");
      assert.deepEqual(r.text.padding, ["0px", "0px"]);
      assert.deepEqual(errors, []);
    });

    test(`${theme}: one edge in every state: hover, focus, and hover while focused; the ring is the frame's at +2, its edge kept under it`, async () => {
      const { page } = await open(COMPOSER(), { theme });
      const edge = await colour(page, "var(--basalt-border-field)");
      await page.locator(FIELD).hover();
      await settle(page);
      let r = await read(page);
      textIsBare(r.text, "hover");
      assert.equal(r.frame.outline.split(" ")[0], "none", "no ring on hover");
      await page.locator(FIELD).focus();
      await settle(page);
      r = await read(page);
      textIsBare(r.text, "focus");
      assert.equal(r.frame.outline, "solid 2px 2px", "the frame's ring at +2");
      assert.ok(r.frame.shadow.includes(edge), "the frame's edge stays under the ring");
      await page.locator(FIELD).hover();
      await settle(page);
      textIsBare((await read(page)).text, "hover while focused");
    });

    test(`${theme}: an action keeps its own ring; the frame draws none while an action has focus`, async () => {
      const { page } = await open(COMPOSER(), { theme });
      await page.locator(FIELD).focus();
      await page.keyboard.press("Tab");
      await settle(page);
      assert.equal(await page.evaluate(() => document.activeElement?.id), "attach");
      const ring = await page.locator("#attach").evaluate((el) => getComputedStyle(el).outlineStyle);
      assert.equal(ring, "solid", "the action's own ring");
      assert.equal((await read(page)).frame.outline.split(" ")[0], "none", "no frame ring");
    });
  }

  test("the text's height is its lines exactly: rows at rest, maxRows at the cap", async () => {
    const { page } = await open(COMPOSER(`rows={3} maxRows={5}`));
    assert.equal(Math.round((await read(page)).text.height), 60, "three 20px lines");
    await page.locator(FIELD).click();
    await page.keyboard.type("one");
    for (const line of ["two", "three", "four", "five", "six", "seven"]) { await page.keyboard.press("Shift+Enter"); await page.keyboard.type(line); }
    assert.equal(Math.round((await read(page)).text.height), 100, "five lines, the cap");
  });

  test("a press on the frame's own padding puts the caret in the text", async () => {
    const { page } = await open(COMPOSER());
    const r = await read(page);
    await page.mouse.click(r.frame.left + 4, r.frame.top + 4);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-composer-field")), true);
  });

  test("forced colours: the frame is a real ButtonText border with its hairline taken from the padding; the text has none", async () => {
    const { page } = await open(COMPOSER());
    const plain = await read(page);
    await page.emulateMedia({ forcedColors: "active" });
    const r = await read(page);
    assert.equal(r.frame.border, "1px solid");
    assert.equal(r.text.border, "0px");
    assert.equal(Math.round(r.text.top - r.frame.top), Math.round(plain.text.top - plain.frame.top), "the text does not move");
  });

  for (const theme of THEMES) {
    test(`${theme}: disabled under a palette: surface-sunken, disabled ink, Basalt's own boundary (never the palette's edge)`, async () => {
      const inked = definePalette({ id: "inked", field: { edge: { light: "#5a5a5a", dark: "#8a8a8a" } } });
      const { page } = await open(`<div data-palette="inked">${COMPOSER("disabled")}</div>`, { theme });
      await page.addStyleTag({ content: paletteCss([inked]) });
      await settle(page);
      const r = await read(page);
      assert.equal(r.frame.bg, await fill(page, "var(--basalt-surface-sunken)"));
      assert.equal(r.frame.colour, await colour(page, "var(--basalt-text-disabled)"));
      assert.ok(r.frame.shadow.includes(await colour(page, "var(--basalt-border-field)")), `Basalt's boundary (${r.frame.shadow})`);
      textIsBare(r.text, "disabled");
      // Enabled, the same palette's edge is the frame's.
      const live = await open(`<div data-palette="inked">${COMPOSER()}</div>`, { theme });
      await live.page.addStyleTag({ content: paletteCss([inked]) });
      await settle(live.page);
      assert.ok((await read(live.page)).frame.shadow.includes(await colour(live.page, theme === "dark" ? "#8a8a8a" : "#5a5a5a")), "the palette's resting edge on the frame");
    });
  }

  test("on a phone the frame keeps its geometry and its first ghost action hangs into the frame's 12", async () => {
    const { page } = await open(COMPOSER(), PHONE);
    const r = await read(page);
    assert.deepEqual([r.frame.radius, r.frame.padding], ["8px", "12px"]);
    const attach = await page.locator("#attach").evaluate((el) => ({ hang: -parseFloat(getComputedStyle(el).marginInlineStart) }));
    assert.equal(attach.hang, 12, "a 44 box with a 16 glyph hangs 14, capped by the frame's 12 of room");
  });

  test("in a card's form the composer keeps its sizes and draws one frame (no card-form corner on the text)", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Form><B.Composer id="c" label="Message" onSend={() => {}} /></B.Form></B.CardContent></B.Card>`);
    assert.equal(await page.locator("#c .basalt-composer-send").evaluate((el) => Math.round(el.getBoundingClientRect().height)), 32, "Send at md");
    textIsBare((await read(page)).text, "in a card's form");
  });
});

// Astra's review of PR 3.
describe("A′ PR 3, Astra's review: the frame takes its text's state", () => {
  const inked = definePalette({ id: "inked", field: { edge: { light: "#5a5a5a", dark: "#8a8a8a" }, edgeHover: { light: "#3a3a3a", dark: "#b0b0b0" }, edgeActive: { light: "#202020", dark: "#d0d0d0" } } });
  const withPalette = async (jsx, options = {}) => {
    const opened = await open(`<div data-palette="inked">${jsx}</div>`, options);
    await opened.page.addStyleTag({ content: paletteCss([inked]) });
    await settle(opened.page);
    return opened;
  };

  test("in an invalid Field the frame draws the danger edge at rest, on hover and with focus; the text stays bare and the ring is the frame's own", async () => {
    const { page } = await withPalette(`<B.Field label="Reply" invalid error="A reply is required"><B.Composer id="c" label="Reply" onSend={() => {}} /></B.Field>`);
    const danger = await colour(page, "var(--basalt-status-danger)");
    let r = await read(page);
    assert.ok(r.frame.shadow.includes(danger), `at rest (${r.frame.shadow})`);
    textIsBare(r.text, "invalid");
    await page.locator("#c").hover();
    await settle(page);
    assert.ok((await read(page)).frame.shadow.includes(danger), "on hover, over the palette's hover edge");
    await page.locator(FIELD).focus();
    await settle(page);
    r = await read(page);
    assert.ok(r.frame.shadow.includes(danger), "with focus, over the palette's active edge");
    assert.equal(r.frame.outline, "solid 2px 2px", "the ring, separate");
  });

  for (const [name, wrap] of [["a disabled Field", (c) => `<B.Field label="Reply" disabled>${c}</B.Field>`], ["a disabled fieldset", (c) => `<fieldset disabled style={{ border: 0, padding: 0, margin: 0 }}>${c}</fieldset>`]]) {
    test(`disabled by ${name}: the frame looks disabled (sunken, disabled ink, Basalt's boundary, no text cursor) with a value in it`, async () => {
      const { page } = await withPalette(wrap(`<B.Composer id="c" label="Reply" defaultValue="Draft words" onSend={() => {}} />`));
      const r = await read(page);
      assert.equal(r.frame.bg, await fill(page, "var(--basalt-surface-sunken)"));
      assert.equal(await page.locator(FIELD).evaluate((el) => getComputedStyle(el).color), await colour(page, "var(--basalt-text-disabled)"), "the text in disabled ink");
      assert.ok(r.frame.shadow.includes(await colour(page, "var(--basalt-border-field)")), "Basalt's boundary, not the palette's edge");
      assert.equal(await page.locator("#c").evaluate((el) => getComputedStyle(el).cursor), "not-allowed");
    });
  }

  test("a disabled Input among an enabled composer's actions keeps its own edge, never the frame's palette edge", async () => {
    const { page } = await withPalette(`<B.Composer id="c" label="Reply" onSend={() => {}} actions={<B.Input id="tag" disabled defaultValue="tag" aria-label="Tag" />} />`);
    await page.locator("#c").hover();
    await settle(page);
    const tag = await page.locator("#tag").evaluate((el) => getComputedStyle(el).boxShadow);
    assert.ok(tag.includes(await colour(page, "var(--basalt-border-field)")), `the disabled Input's own boundary (${tag})`);
  });

  // Astra's second review of PR 3: what the frame shows as disabled sends nothing. Send and Enter follow the text's effective disabled state (the
  // composer's own prop, a disabled Field, a disabled fieldset), and the same draft sends once it is enabled again.
  test("a disabled Field's composer with a draft sends nothing (Send disabled, a press and Enter do nothing, the draft kept); enabled again, the same draft sends", async () => {
    const { page } = await fixturePage(browser, `
window.sends = [];
function App() {
  const [off, setOff] = React.useState(true);
  window.setOff = setOff;
  return <B.Field label="Reply" disabled={off}><B.Composer id="c" label="Reply" defaultValue="Draft words" onSend={(text) => { window.sends.push(text); }} /></B.Field>;
}
createRoot(document.getElementById("root")).render(<App />);`, DESKTOP);
    await settle(page);
    const send = page.locator("#c .basalt-composer-send");
    assert.equal(await send.evaluate((el) => el.disabled || el.getAttribute("aria-disabled") === "true"), true, "Send is disabled with the text");
    await send.evaluate((el) => el.click());
    const enter = await page.locator(FIELD).evaluate((el) => {
      const key = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });
      el.dispatchEvent(key);
      return key.defaultPrevented;
    });
    await settle(page);
    assert.equal(enter, false, "Enter on a disabled text is left alone");
    assert.deepEqual(await page.evaluate(() => window.sends), [], "nothing sent");
    assert.equal(await page.locator(FIELD).inputValue(), "Draft words", "the draft kept");
    await page.evaluate(() => window.setOff(false));
    await settle(page);
    assert.equal(await send.evaluate((el) => el.disabled || el.getAttribute("aria-disabled") === "true"), false, "enabled again, Send is too");
    await page.locator(FIELD).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => window.sends.length === 1);
    assert.deepEqual(await page.evaluate(() => window.sends), ["Draft words"], "the same draft, once");
    await page.waitForFunction(() => document.querySelector("#c .basalt-composer-field").value === "");
    await page.close();
  });

  test("a native disabled fieldset: Enter dispatched on the text and a press on Send send nothing, and the draft is kept", async () => {
    const { page } = await open(`<fieldset disabled style={{ border: 0, padding: 0, margin: 0 }}><B.Composer id="c" label="Reply" defaultValue="Draft words" onSend={(text) => { (window.sends ??= []).push(text); }} /></fieldset>`);
    await page.locator(FIELD).evaluate((el) => el.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true })));
    await page.locator("#c .basalt-composer-send").evaluate((el) => el.click());
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.sends ?? []), [], "nothing sent");
    assert.equal(await page.locator(FIELD).inputValue(), "Draft words");
    await page.close();
  });

  // A primary press on a disabled frame's padding does nothing, not even cancel the browser's default (the text's `disabled` property is false under a
  // native fieldset; it matches :disabled). Read on the bubbling mousedown at the document, after the frame's handler: checking only which element is
  // focused would pass with the faulty guard too. The browser's default for a press on a box that takes no focus is to blur what had it, so the press
  // that is left alone leaves focus on the page, never on the text.
  for (const [name, wrap] of [["a native disabled fieldset", (c) => `<fieldset disabled style={{ border: 0, padding: 0, margin: 0 }}>${c}</fieldset>`], ["a disabled Field", (c) => `<B.Field label="Reply" disabled>${c}</B.Field>`], ["its own disabled", (c) => c.replace("<B.Composer ", "<B.Composer disabled ")]]) {
    test(`disabled by ${name}: a primary press on the frame's padding leaves the browser's default alone and never focuses the text`, async () => {
      const { page } = await open(`<button id="away">Away</button>${wrap(`<B.Composer id="c" label="Reply" defaultValue="Draft words" onSend={() => {}} />`)}`);
      await page.evaluate(() => { window.cancelled = []; document.addEventListener("mousedown", (e) => { window.cancelled.push(e.defaultPrevented); }); });
      await page.locator("#away").focus();
      const r = await read(page);
      await page.mouse.click(r.frame.left + 4, r.frame.top + 4);
      assert.deepEqual(await page.evaluate(() => window.cancelled), [false], "the press was not cancelled");
      assert.equal(await page.evaluate(() => document.activeElement === document.body), true, "the browser's default: the press blurs Away, and focus lands on the page, not the text");
      await page.close();
    });
  }

  test("forced colours: a focused frame's ring is Highlight and its border ButtonText, each its own colour", async () => {
    const { page } = await open(COMPOSER());
    await page.emulateMedia({ forcedColors: "active" });
    await page.locator(FIELD).focus();
    await settle(page);
    const got = await page.locator("#c").evaluate((el) => { const s = getComputedStyle(el); return { ring: s.outlineColor, border: s.borderTopColor }; });
    assert.equal(got.ring, await colour(page, "Highlight"));
    assert.equal(got.border, await colour(page, "ButtonText"));
  });

  test("with the reader's line spacing raised (24px lines), rows and maxRows are still whole lines: 5 rows empty is 120, and at the cap 120 with no line cut", async () => {
    const { page } = await open(COMPOSER(`rows={5} maxRows={5}`));
    await page.addStyleTag({ content: ".basalt-composer-field { line-height: 24px !important; }" });
    await settle(page);
    assert.equal(Math.round((await read(page)).text.height), 120, "empty: five 24px lines");
    await page.locator(FIELD).click();
    await page.keyboard.type("1");
    for (const n of [2, 3, 4, 5, 6, 7]) { await page.keyboard.press("Shift+Enter"); await page.keyboard.type(String(n)); }
    assert.equal(Math.round((await read(page)).text.height), 120, "at the cap: five whole lines");
  });

  test("the frame's padding takes a primary press only: secondary, middle, modified and cancelled presses leave focus where it was", async () => {
    const { page } = await open(`<button id="away">Away</button><B.Composer id="c" label="Reply" onSend={() => {}} onMouseDown={(e) => { if (window.__cancel) e.preventDefault(); }} />`);
    const corner = async () => { const r = await read(page); return [r.frame.left + 4, r.frame.top + 4]; };
    const focusedText = () => page.evaluate(() => document.activeElement?.classList.contains("basalt-composer-field") === true);
    for (const [name, press] of [
      ["secondary", async ([x, y]) => page.mouse.click(x, y, { button: "right" })],
      ["middle", async ([x, y]) => page.mouse.click(x, y, { button: "middle" })],
      ["with a modifier", async ([x, y]) => { await page.keyboard.down("Shift"); await page.mouse.click(x, y); await page.keyboard.up("Shift"); }],
      ["cancelled by the app", async ([x, y]) => { await page.evaluate(() => { window.__cancel = true; }); await page.mouse.click(x, y); await page.evaluate(() => { window.__cancel = false; }); }],
    ]) {
      await page.locator("#away").focus();
      await press(await corner());
      assert.equal(await focusedText(), false, name);
    }
    await page.locator("#away").focus();
    const [x, y] = await corner();
    await page.mouse.click(x, y);
    assert.equal(await focusedText(), true, "a primary press puts the caret in the text");
  });

  test("keyboard focus alone (the pointer elsewhere), then hover added: one edge and the frame's ring throughout", async () => {
    const { page } = await withPalette(COMPOSER());
    await page.mouse.move(0, 0);
    await page.locator(FIELD).focus();
    await settle(page);
    let r = await read(page);
    textIsBare(r.text, "keyboard focus");
    assert.ok(r.frame.shadow.includes(await colour(page, "#d0d0d0")) || r.frame.shadow.includes(await colour(page, "#202020")), "the palette's active edge");
    await page.locator("#c").hover();
    await settle(page);
    r = await read(page);
    textIsBare(r.text, "focus and hover");
    assert.equal(r.frame.outline, "solid 2px 2px");
  });
});
