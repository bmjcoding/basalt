// Micro-details m3, PR 2: the HTML skill's number field (F3; DECISIONS 405, 409). The authored `<span class="number-field"><input class="input num"
// type="number">` becomes, at init, the same node as a text field (`role="spinbutton"`) that keeps what was typed: min, max and step are the author's,
// read live, with HTML's step base; validity is kept on every input (Enter is refused) and shown at blur and on `invalid`, filling an empty `.error`;
// the words name the fix ("Enter 1 or 6."); the keypad follows the platform; valueAsNumber and the form data stay true. Synthetic data.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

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

const FIELD = (attrs, { lang = "", error = "" } = {}) => `<div class="field"${lang ? ` lang="${lang}"` : ""}><label for="n">Count</label><span class="number-field"><input class="input num" type="number" id="n" name="count" ${attrs}></span><p class="error">${error}</p></div>`;
async function open(body, platform = WINDOWS) {
  const context = await browser.newContext();
  await context.addInitScript(stubScript(platform));
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setContent(compose(`<main><form id="f" onsubmit="event.preventDefault(); window.submitted = (window.submitted || 0) + 1">${body}<button id="go">Save</button></form><button id="other">Elsewhere</button></main>`, { fonts: false }).html);
  await page.evaluate(() => { window.submitted = 0; });
  return { page, context, errors };
}
const read = (page) => page.evaluate(() => {
  const i = document.querySelector("#n");
  const error = i.closest(".field").querySelector(".error");
  // validity is read without firing `invalid` (checkValidity would).
  return { box: i.value, type: i.type, role: i.getAttribute("role"), now: i.getAttribute("aria-valuenow"), min: i.getAttribute("aria-valuemin"), max: i.getAttribute("aria-valuemax"),
    valid: i.validity.valid, message: i.validationMessage, ariaInvalid: i.getAttribute("aria-invalid"), error: error.textContent, describedBy: i.getAttribute("aria-describedby"),
    number: i.valueAsNumber, inputmode: i.getAttribute("inputmode"), submitted: window.submitted };
});
const typeIn = async (page, text) => { await page.locator("#n").selectText(); await page.keyboard.insertText(text); };

describe("the skill's number field keeps what was typed", () => {
  test("at init the node is a text field with role spinbutton, aria-valuemin, -max and -now, and the field attributes", async () => {
    const { page, context, errors } = await open(FIELD('min="20" max="120" step="5" value="65"'));
    const s = await read(page);
    assert.deepEqual([s.type, s.role, s.min, s.max, s.now], ["text", "spinbutton", "20", "120", "65"]);
    assert.deepEqual(await page.evaluate(() => ["autocomplete", "autocorrect", "autocapitalize", "spellcheck"].map((a) => document.querySelector("#n").getAttribute(a))), ["off", "off", "off", "false"]);
    assert.deepEqual(errors, []);
    await context.close();
  });

  test("85 PSI stays; checkValidity is false with focus and Enter fires no submit; blur shows the words in the empty .error; a valid input clears them", async () => {
    const { page, context } = await open(FIELD('min="20" max="120" step="5" value="65"'));
    await typeIn(page, "85 PSI");
    let s = await read(page);
    assert.deepEqual([s.box, s.valid, s.ariaInvalid, s.error], ["85 PSI", false, null, ""], "invalid at once, nothing shown while typing");
    await page.keyboard.press("Enter");
    assert.equal((await read(page)).submitted, 0, "Enter is refused before any submit event");
    assert.equal((await read(page)).ariaInvalid, "true", "the words appear on the invalid event");
    await page.click("#other");
    s = await read(page);
    assert.deepEqual([s.box, s.ariaInvalid, s.error], ["85 PSI", "true", "Enter a number."], "the text is never rewritten at blur");
    assert.ok(s.describedBy.split(" ").includes(await page.evaluate(() => document.querySelector(".error").id)), "the error joins aria-describedby");
    await page.locator("#n").click();
    await page.keyboard.press("End");
    for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
    s = await read(page);
    assert.deepEqual([s.box, s.valid, s.ariaInvalid, s.error, s.number], ["85", true, null, "", 85]);
    await context.close();
  });

  test("an author's own .error words are left; an author's aria-invalid is left at init", async () => {
    const { page, context } = await open(FIELD('value="3" aria-invalid="true"', { error: "That count was taken." }));
    let s = await read(page);
    assert.equal(s.ariaInvalid, "true", "the author's mark stays");
    await typeIn(page, "oops");
    await page.click("#other");
    s = await read(page);
    assert.deepEqual([s.error, s.message], ["That count was taken.", "Enter a number."]);
    await context.close();
  });

  test("the grammar in en and de: 1,5 is a draft on an English page and 1.5 on a German one; 1,250 is 1250 in English; 12..3 is a number nowhere", async () => {
    const en = await open(FIELD('step="any"'));
    for (const [text, number] of [["1,5", NaN], ["1,250", 1250], ["12..3", NaN], ["-1.5", -1.5], ["−2", -2], ["+3", 3], [" 85 ", 85]]) {
      await typeIn(en.page, text);
      assert.ok(Object.is((await read(en.page)).number, number), `en ${text}`);
    }
    await en.context.close();
    const de = await open(FIELD('step="any"', { lang: "de" }));
    for (const [text, number] of [["1,5", 1.5], ["1.250", 1250], ["12,,3", NaN]]) {
      await typeIn(de.page, text);
      assert.ok(Object.is((await read(de.page)).number, number), `de ${text}`);
    }
    await de.context.close();
  });

  test("the words: a whole number at step 1, a multiple only when the base is one, the nearest values otherwise, and a neighbour past the range left out", async () => {
    for (const [attrs, text, words] of [
      ['min="0"', "2.5", "Enter a whole number."],
      ['min="0" step="5"', "7", "Enter a multiple of 5."],
      ['min="1" step="5"', "5", "Enter 1 or 6."],
      ['min="1" max="5" step="5"', "4", "Enter 1."],
      ['min="20"', "3", "Enter 20 or more."],
      ['max="120"', "180", "Enter 120 or less."],
      ["", "oops", "Enter a number."],
    ]) {
      const { page, context } = await open(FIELD(attrs));
      await typeIn(page, text);
      await page.click("#other");
      assert.equal((await read(page)).error, words, `${attrs} ${text}`);
      await context.close();
    }
  });

  test("the step base is HTML's: value=3 step=2 with no min accepts 3 and ArrowUp gives 5; step=any accepts 2.37 and ArrowUp gives 3.37; a fractional step from min", async () => {
    let { page, context } = await open(FIELD('value="3" step="2"'));
    assert.equal((await read(page)).valid, true);
    await page.locator("#n").focus();
    await page.keyboard.press("ArrowUp");
    assert.equal((await read(page)).box, "5");
    await context.close();
    ({ page, context } = await open(FIELD('step="any"')));
    await typeIn(page, "2.37");
    assert.equal((await read(page)).valid, true);
    await page.keyboard.press("ArrowUp");
    assert.equal((await read(page)).box, "3.37");
    await context.close();
    ({ page, context } = await open(FIELD('min="0.1" step="0.2" value="0.1"')));
    await page.locator("#n").focus();
    for (let i = 0; i < 3; i++) await page.keyboard.press("ArrowUp");
    assert.equal((await read(page)).box, "0.7", "free of float error");
    await context.close();
  });

  test("stepping from a draft goes from the last accepted number, held inside min and max; Shift and Page step ten", async () => {
    const { page, context } = await open(FIELD('min="20" max="120" step="5" value="65"'));
    await typeIn(page, "oops");
    await page.keyboard.press("ArrowDown");
    assert.equal((await read(page)).box, "60");
    await page.keyboard.press("Shift+ArrowUp");
    assert.equal((await read(page)).box, "110");
    await page.keyboard.press("PageUp");
    assert.equal((await read(page)).box, "120", "held at max");
    await context.close();
  });

  test("max raised by script after init is the bound: aria-valuemax follows and the up stepper wakes", async () => {
    const { page, context } = await open(FIELD('min="0" max="10" value="10"'));
    assert.equal(await page.getByRole("button", { name: "Increase value" }).isDisabled(), true);
    await page.evaluate(() => document.querySelector("#n").setAttribute("max", "20"));
    await page.waitForFunction(() => document.querySelector("#n").getAttribute("aria-valuemax") === "20");
    assert.equal(await page.getByRole("button", { name: "Increase value" }).isDisabled(), false);
    await typeIn(page, "15");
    assert.equal((await read(page)).valid, true);
    await context.close();
  });

  test("valueAsNumber answers the number, and the form data sends a plain decimal", async () => {
    const { page, context } = await open(FIELD('step="any"', { lang: "de" }));
    await typeIn(page, "1.250,5");
    assert.equal((await read(page)).number, 1250.5);
    assert.equal(await page.evaluate(() => new FormData(document.querySelector("#f")).get("count")), "1250.5");
    await context.close();
  });

  test("fix 4: a German page's value=\"1.5\" step=\"2\" starts valid, shown as 1,5, and the step base is 1.5", async () => {
    const { page, context } = await open(FIELD('value="1.5" step="2"', { lang: "de" }));
    let s = await read(page);
    assert.deepEqual([s.box, s.valid, s.number], ["1,5", true, 1.5]);
    await page.locator("#n").focus();
    await page.keyboard.press("ArrowUp");
    s = await read(page);
    assert.deepEqual([s.box, s.valid], ["3,5", true]);
    await context.close();
  });

  test("fix 5: two fields named quantity send both, in tree order; one in a disabled fieldset is left out", async () => {
    const two = (v) => `<span class="number-field"><input class="input num" type="number" name="quantity" value="${v}" aria-label="Quantity ${v}"></span>`;
    const { page, context } = await open(`${two(2)}${two(3)}<fieldset disabled>${two(4)}</fieldset>`);
    assert.deepEqual(await page.evaluate(() => new FormData(document.querySelector("#f")).getAll("quantity")), ["2", "3"]);
    await context.close();
  });

  test("fix 6: a reset after a draft puts the authored value back and judges it again: valid, no words, aria-valuenow restored", async () => {
    const { page, context } = await open(FIELD('value="3"'));
    await typeIn(page, "oops");
    await page.click("#other");
    assert.equal((await read(page)).error, "Enter a number.");
    await page.evaluate(() => document.querySelector("#f").reset());
    await page.waitForFunction(() => document.querySelector("#n").getAttribute("aria-valuenow") === "3");
    const s = await read(page);
    assert.deepEqual([s.box, s.valid, s.ariaInvalid, s.error, s.now], ["3", true, null, "", "3"]);
    await context.close();
  });

  test("fix 7: an author's aria-invalid survives a local invalid, blur and valid; words an app writes into the slot later are kept", async () => {
    const { page, context } = await open(FIELD('value="3" aria-invalid="true"'));
    await typeIn(page, "oops");
    await page.click("#other");
    await typeIn(page, "4");
    let s = await read(page);
    assert.equal(s.ariaInvalid, "true", "the author's mark stays");
    await page.evaluate(() => { document.querySelector(".error").textContent = "Booked out on that day."; });
    await typeIn(page, "nope");
    await page.click("#other");
    s = await read(page);
    assert.equal(s.error, "Booked out on that day.", "the app's words are not overwritten");
    await typeIn(page, "5");
    assert.equal((await read(page)).error, "Booked out on that day.", "nor cleared");
    await context.close();
  });

  test("fix 8: a language's own digits: on ar-EG a step writes ٢ and stays valid; French grouping typed with a plain space is a number", async () => {
    let { page, context } = await open(FIELD('value="1" step="1"', { lang: "ar-EG" }));
    await page.locator("#n").focus();
    await page.keyboard.press("ArrowUp");
    let s = await read(page);
    assert.deepEqual([s.box, s.valid, s.number], ["٢", true, 2]);
    await context.close();
    ({ page, context } = await open(FIELD('step="any"', { lang: "fr" })));
    await typeIn(page, "1 250,5");
    s = await read(page);
    assert.deepEqual([s.valid, s.number], [true, 1250.5]);
    await context.close();
  });

  test("fix pass 2, item 2: value=\"1e-21\" step=\"any\" keeps its precision: shown with every digit, valueAsNumber 1e-21, sent as 1e-21", async () => {
    const { page, context } = await open(FIELD('value="1e-21" step="any"'));
    const s = await read(page);
    assert.equal(s.valid, true);
    assert.equal(s.number, 1e-21);
    assert.notEqual(s.box, "0", "never shown as 0");
    assert.equal(await page.evaluate(() => new FormData(document.querySelector("#f")).get("count")), "1e-21");
    await context.close();
  });

  test("fix pass 2, item 3: form.elements[name] hands .focus() to the field, and a .value write sets the field (shown in the page's language, judged)", async () => {
    const { page, context } = await open(FIELD('value="3"', { lang: "de" }));
    await page.evaluate(() => { document.querySelector("#f").elements.count.focus(); });
    assert.equal(await page.evaluate(() => document.activeElement.id), "n");
    await page.evaluate(() => { document.querySelector("#f").elements.count.value = "2.5"; });
    const s = await read(page);
    assert.deepEqual([s.box, s.number, s.valid], ["2,5", 2.5, false], "2.5 misses the step of 1, and the field says so");
    assert.equal(await page.evaluate(() => new FormData(document.querySelector("#f")).get("count")), "2.5");
    await context.close();
  });

  test("fix pass 2, item 4: form data read straight after form.reset() is the authored value; a cancelled reset changes nothing", async () => {
    const { page, context } = await open(FIELD('value="3"'));
    await typeIn(page, "7");
    assert.equal(await page.evaluate(() => { const f = document.querySelector("#f"); f.reset(); return new FormData(f).get("count"); }), "3");
    await typeIn(page, "oops");
    await page.click("#other");
    await page.evaluate(() => { const f = document.querySelector("#f"); f.addEventListener("reset", (e) => e.preventDefault(), { once: true }); f.reset(); });
    await page.waitForTimeout(50);
    const s = await read(page);
    assert.deepEqual([s.box, s.valid, s.error], ["oops", false, "Enter a number."], "a cancelled reset leaves the draft and its words");
    await context.close();
  });

  test("fix pass 2, item 5: an app's own error and aria-invalid written after the script's are kept when the number is corrected", async () => {
    const { page, context } = await open(FIELD('value="3"'));
    await typeIn(page, "oops");
    await page.click("#other");
    await page.evaluate(() => { const i = document.querySelector("#n"); document.querySelector(".error").textContent = "The server refused 3."; i.setAttribute("aria-invalid", "true"); });
    await typeIn(page, "4");
    await page.waitForTimeout(20);
    const s = await read(page);
    assert.deepEqual([s.ariaInvalid, s.error], ["true", "The server refused 3."]);
    await context.close();
  });

  test("fix pass 2, item 6: ar-EG steps below zero and stays valid (the formatter's Arabic letter mark is not the reader's)", async () => {
    const { page, context } = await open(FIELD('value="0" step="1"', { lang: "ar-EG" }));
    await page.locator("#n").focus();
    await page.keyboard.press("ArrowDown");
    const s = await read(page);
    assert.deepEqual([s.valid, s.number], [true, -1]);
    await context.close();
  });

  test("the node is kept with its focus when the script runs on a focused field", async () => {
    const { page, context } = await open("");
    await page.evaluate(() => {
      document.querySelector("#f").insertAdjacentHTML("afterbegin", '<span class="number-field" id="late"><input class="input num" type="number" id="n" value="4"></span>');
      const input = document.querySelector("#n");
      input.focus();
      window.__node = input;
      window.Basalt.init();
    });
    assert.deepEqual(await page.evaluate(() => [document.activeElement === window.__node, document.querySelector("#n").type]), [true, "text"]);
    await context.close();
  });

  test("the keypad by platform: text on Apple's with min unset or negative, decimal elsewhere; numeric and decimal by the step from 0 up; an authored inputmode is left", async () => {
    for (const [p, attrs, mode] of [[MACOS, "", "text"], [WINDOWS, "", "decimal"], [MACOS, 'min="-5"', "text"], [WINDOWS, 'min="0"', "numeric"], [MACOS, 'min="0" step="0.5"', "decimal"], [WINDOWS, 'min="0" inputmode="tel"', "tel"]]) {
      const { page, context } = await open(FIELD(attrs), p);
      assert.equal((await read(page)).inputmode, mode, `${p.name} ${attrs}`);
      await context.close();
    }
  });

  test("no key and no paste is prevented but the step keys; a composing key steps nothing", async () => {
    const { page, context } = await open(FIELD('value="3"'));
    const prevented = await page.evaluate(() => {
      const i = document.querySelector("#n");
      i.focus();
      const out = [];
      for (const key of ["a", "%", " "]) { const e = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true }); i.dispatchEvent(e); out.push(e.defaultPrevented); }
      const data = new DataTransfer(); data.setData("text/plain", "85 PSI");
      const paste = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }); i.dispatchEvent(paste); out.push(paste.defaultPrevented);
      const composing = new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true, cancelable: true, isComposing: true }); i.dispatchEvent(composing); out.push(composing.defaultPrevented);
      return out;
    });
    assert.deepEqual(prevented, [false, false, false, false, false]);
    assert.equal((await read(page)).box, "3");
    await context.close();
  });
});
