// Micro-details m3, PR 3: the HTML skill's forms (F1, F5, F6, F11, L6; DECISIONS 405, 409). data-submit-key="mod-enter" presses the form's one action;
// Basalt.waitForm makes a form wait with the submit event as its one guard, marks only the buttons that can be pressed (busy, not disabled: the core
// draws them at rest until the ring), gives back what it still owns; the combobox and the filter band turn correction off and keep typing done before
// init; data-autofocus focuses once on a fine pointer. Synthetic data; the platform is stubbed (Windows: Mod is Control).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { chromium } from "playwright";

import { launchOptions } from "../../../scripts/chromium-launch.mjs";
import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";

let browser;
before(async () => { browser = await chromium.launch(launchOptions()); });
after(async () => { await browser?.close(); });

const WINDOWS = `Object.defineProperty(navigator, "userAgentData", { value: { platform: "Windows" }, configurable: true }); Object.defineProperty(navigator, "platform", { value: "Win32", configurable: true });`;
async function open(body, { touch = false, hash = "", before: early = "" } = {}) {
  const context = await browser.newContext(touch ? { hasTouch: true, isMobile: true, viewport: { width: 390, height: 844 } } : {});
  await context.addInitScript(WINDOWS + early);
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "warning" || m.type() === "error") errors.push(m.text()); });
  const html = compose(`<main>${body}</main>`, { fonts: false }).html;
  await page.route("https://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto(`https://basalt.test/${hash}`);
  return { page, context, errors };
}
const marks = (page, selector) => page.evaluate((s) => ["aria-disabled", "aria-busy", "data-busy", "data-loading", "disabled"].map((a) => document.querySelector(s).getAttribute(a)), selector);

describe("F1 in the skill: data-submit-key", () => {
  const FORM = (buttons) => `<form id="f" onsubmit="event.preventDefault(); window.log = (window.log || []).concat('submit:' + (event.submitter && event.submitter.id))"><textarea class="input" id="t" data-submit-key="mod-enter" aria-label="Note"></textarea>${buttons}</form>`;

  test("one button: Control+Enter presses it, the button says its shortcut, no new line is typed; plain Enter is a new line", async () => {
    const { page, context } = await open(FORM('<button class="btn" id="save">Save</button>'));
    await page.locator("#t").fill("note");
    await page.locator("#t").press("Control+Enter");
    assert.deepEqual(await page.evaluate(() => window.log), ["submit:save"]);
    assert.equal(await page.locator("#save").getAttribute("aria-keyshortcuts"), "Control+Enter");
    assert.equal(await page.locator("#t").inputValue(), "note");
    await page.locator("#t").press("Enter");
    assert.equal(await page.locator("#t").inputValue(), "note\n");
    await context.close();
  });

  test("two buttons: the one with data-submit-key is pressed; with neither marked nothing runs and it warns once", async () => {
    let { page, context, errors } = await open(FORM('<button class="btn" id="a" data-submit-key="mod-enter">Publish</button><button class="btn" id="b">Draft</button>'));
    await page.locator("#t").press("Control+Enter");
    assert.deepEqual(await page.evaluate(() => window.log), ["submit:a"]);
    await context.close();
    ({ page, context, errors } = await open(FORM('<button class="btn" id="a">A</button><button class="btn" id="b">B</button>')));
    await page.locator("#t").press("Control+Enter");
    await page.locator("#t").press("Control+Enter");
    assert.equal(await page.evaluate(() => window.log ?? null), null);
    assert.equal(errors.filter((e) => /more than one submit action/.test(e)).length, 1);
    await context.close();
  });

  test("a disabled, aria-disabled or busy action, a read-only field and a composing key run nothing", async () => {
    for (const button of ['<button class="btn" id="s" disabled>Save</button>', '<fieldset disabled><button class="btn" id="s">Save</button></fieldset>', '<button class="btn" id="s" aria-disabled="true">Save</button>', '<button class="btn" id="s" aria-busy="true">Save</button>']) {
      const { page, context } = await open(FORM(button));
      await page.locator("#t").press("Control+Enter");
      assert.equal(await page.evaluate(() => window.log ?? null), null, button);
      await context.close();
    }
    const { page, context } = await open(FORM('<button class="btn" id="s">Save</button>').replace("<textarea", "<textarea readonly"));
    await page.locator("#t").press("Control+Enter");
    const composing = await page.evaluate(() => { const e = new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, isComposing: true, bubbles: true, cancelable: true }); document.querySelector("#t").dispatchEvent(e); return e.defaultPrevented; });
    assert.equal(composing, false);
    assert.equal(await page.evaluate(() => window.log ?? null), null);
    await context.close();
  });

  test("a page with a data-submit-key textarea and no key chip loads without an error and its key works", async () => {
    const { page, context, errors } = await open(FORM('<button class="btn" id="save">Save</button>'));
    await page.locator("#t").press("Control+Enter");
    assert.deepEqual(await page.evaluate(() => window.log), ["submit:save"]);
    assert.deepEqual(errors, []);
    await context.close();
  });
});

describe("F6 in the skill: Basalt.waitForm", () => {
  const PAGE = `<form id="f"><input class="input" id="name" aria-label="Name"><textarea class="input" id="t" data-submit-key="mod-enter" aria-label="Note"></textarea>
    <button class="btn" data-variant="primary" id="save" data-submit-key="mod-enter">Save</button><button class="btn" id="later" aria-disabled="true">Save for later</button><button class="btn" id="off" disabled>Off</button></form>
    <script>window.runs = 0; Basalt.waitForm(document.getElementById("f"), function () { window.runs++; return new Promise(function (ok, no) { window.ok = ok; window.no = no; }); });</script>`;

  test("a second submit by press, Enter and Mod+Enter is refused; focus stays; no disabled is set; the ring comes at 300ms, not before, and stays 400ms", async () => {
    const { page, context } = await open(PAGE);
    await page.locator("#save").click();
    assert.equal(await page.evaluate(() => document.activeElement.id), "save", "focus stays on the pressed button");
    assert.deepEqual(await marks(page, "#save"), ["true", "true", "", null, null]);
    await page.locator("#save").click();
    await page.locator("#name").press("Enter");
    await page.locator("#t").press("Control+Enter");
    assert.equal(await page.evaluate(() => window.runs), 1);
    await page.waitForTimeout(200);
    assert.equal((await marks(page, "#save"))[3], null, "no ring before 300ms");
    await page.waitForTimeout(150);
    assert.equal((await marks(page, "#save"))[3], "", "the ring at 300ms");
    await page.evaluate(() => window.ok());
    await page.waitForTimeout(10);
    assert.deepEqual((await marks(page, "#save")).slice(0, 3), [null, null, null], "free at once");
    assert.equal((await marks(page, "#save"))[3], "", "the ring stays its minimum");
    await page.waitForTimeout(420);
    assert.equal((await marks(page, "#save"))[3], null);
    await context.close();
  });

  test("a button aria-disabled or disabled before the wait takes nothing and keeps its disabled look; after success, rejection and a retry it is as it was", async () => {
    const { page, context } = await open(PAGE);
    const look = (s) => page.evaluate((x) => getComputedStyle(document.querySelector(x)).color, s);
    const before = { later: await look("#later"), off: await look("#off"), save: await look("#save") };
    await page.locator("#save").click();
    await page.waitForTimeout(350);
    assert.deepEqual(await marks(page, "#later"), ["true", null, null, null, null]);
    assert.deepEqual(await marks(page, "#off"), [null, null, null, null, ""]);
    assert.equal(await look("#later"), before.later, "the pre-disabled button keeps its disabled ink");
    await page.evaluate(() => window.no(new Error("refused")));
    await page.waitForTimeout(500);
    await page.locator("#save").click();
    await page.evaluate(() => window.ok());
    await page.waitForTimeout(500);
    assert.deepEqual(await marks(page, "#later"), ["true", null, null, null, null]);
    assert.deepEqual(await marks(page, "#save"), [null, null, null, null, null]);
    await context.close();
  });

  test("a waiting button's computed colours are its resting ones before the ring", async () => {
    const { page, context } = await open(PAGE);
    const paint = () => page.evaluate(() => { const s = getComputedStyle(document.querySelector("#save")); return [s.color, s.backgroundColor]; });
    const rest = await paint();
    await page.locator("#save").click();
    assert.deepEqual(await paint(), rest);
    await context.close();
  });

  test("a submit another listener canceled runs no handler and starts no wait", async () => {
    const { page, context } = await open(PAGE.replace("<script>", '<script>document.getElementById("f").addEventListener("submit", function (e) { if (!document.getElementById("name").value) e.preventDefault(); });'));
    await page.locator("#save").click();
    assert.equal(await page.evaluate(() => window.runs), 0);
    assert.deepEqual(await marks(page, "#save"), [null, null, null, null, null]);
    await context.close();
  });

  test("fix 4: one ring owner across Basalt.wait and waitForm, in both orders: an older wait's clear never takes a newer wait's ring", async () => {
    const BOTH = `<form id="f"><button class="btn" id="b">Send</button></form>
      <script>var formDone; Basalt.waitForm(document.getElementById("f"), function () { return new Promise(function (ok) { formDone = ok; }); });</script>`;
    // Basalt.wait first: its ring is up and its answer comes; inside the ring's 400ms the form's wait takes the button and must keep the ring.
    let { page, context } = await open(BOTH);
    await page.evaluate(() => { var b = document.getElementById("b"); window.waitDone = null; Basalt.wait(b, new Promise(function (ok) { window.waitDone = ok; })); });
    await page.waitForTimeout(350);
    await page.evaluate(() => window.waitDone());
    await page.waitForTimeout(20);
    await page.evaluate(() => document.getElementById("f").requestSubmit(document.getElementById("b")));
    await page.waitForTimeout(500);
    assert.equal((await marks(page, "#b"))[3], "", "the form's wait still shows the ring after Basalt.wait's 400ms ran out");
    await page.evaluate(() => formDone());
    await page.waitForTimeout(500);
    assert.deepEqual(await marks(page, "#b"), [null, null, null, null, null]);
    await context.close();
    // waitForm first: its answer comes with the ring up; Basalt.wait starts inside the 400ms and must keep its own ring.
    ({ page, context } = await open(BOTH));
    await page.evaluate(() => document.getElementById("f").requestSubmit(document.getElementById("b")));
    await page.waitForTimeout(350);
    await page.evaluate(() => formDone());
    await page.waitForTimeout(20);
    await page.evaluate(() => { var b = document.getElementById("b"); Basalt.wait(b, new Promise(function () {})); });
    await page.waitForTimeout(500);
    assert.deepEqual((await marks(page, "#b")).slice(0, 4), ["true", "true", "", ""], "Basalt.wait's ring stays after the form's minimum ran out");
    await context.close();
  });

  test("two forms: A waits, its button moves to B, B's wait starts, A settles first: the button stays B's until B settles, and then is as it was before A", async () => {
    const TWO = `<form id="a"><button class="btn" id="shared" aria-busy="false">Send</button></form><form id="b"></form>
      <script>var settle = {}; ["a", "b"].forEach(function (id) { Basalt.waitForm(document.getElementById(id), function () { return new Promise(function (ok, no) { settle[id] = { ok: ok, no: no }; }); }); });</script>`;
    for (const outcome of ["ok", "no"]) {
      const { page, context } = await open(TWO);
      await page.locator("#shared").click();
      await page.evaluate(() => { document.getElementById("b").append(document.getElementById("shared")); });
      await page.evaluate(() => { document.getElementById("b").requestSubmit(document.getElementById("shared")); });
      await page.evaluate((o) => settle.a[o](o === "no" ? new Error("x") : undefined), outcome);
      await page.waitForTimeout(500);
      assert.deepEqual((await marks(page, "#shared")).slice(0, 3), ["true", "true", ""], `${outcome}: still B's`);
      await page.evaluate(() => settle.b.ok());
      await page.waitForTimeout(500);
      assert.deepEqual(await marks(page, "#shared"), [null, "false", null, null, null], `${outcome}: the values it had before A`);
      await context.close();
    }
  });
});

describe("F5 and F11 in the skill: the combobox and the filter band", () => {
  test("the combobox carries autocorrect and autocapitalize off, leaves an authored autocomplete, and the band carries all four", async () => {
    const boxes = Array.from({ length: 12 }, (_, i) => `<label><input type="checkbox" value="v${i}"> Value ${i}</label>`).join("");
    const { page, context } = await open(`<div class="combobox"><input class="input" id="c" aria-label="City" autocomplete="address-level2"><ul><li>Arles</li></ul></div><div class="filter" data-label="Region">${boxes}</div>`);
    const attrs = (s) => page.evaluate((x) => ["autocomplete", "autocorrect", "autocapitalize", "spellcheck"].map((a) => document.querySelector(x).getAttribute(a)), s);
    assert.deepEqual(await attrs("#c"), ["address-level2", "off", "off", "false"]);
    await page.locator(".filter-trigger").click();
    assert.deepEqual(await attrs(".filter-band-input"), ["off", "off", "off", "false"]);
    await context.close();
  });

  test("text typed before init stays the query; the chosen option is still committed and the hidden value set", async () => {
    // The page types into the field before the skill's script runs (a body script ahead of it).
    const body = `<form><div class="combobox"><input class="input" id="c" name="city" aria-label="City"><ul><li data-value="arles" aria-selected="true">Arles</li><li data-value="avignon">Avignon</li></ul></div></form>
      <script>var c = document.getElementById("c"); c.focus(); c.value = "pre-init";</script>`;
    const { page, context } = await open(body);
    const state = await page.evaluate(() => ({ text: document.getElementById("c").value, hidden: document.querySelector('input[type="hidden"][name="city"]')?.value, chosen: document.querySelector('[role="option"][aria-selected="true"]')?.textContent?.trim() }));
    assert.deepEqual(state, { text: "pre-init", hidden: "arles", chosen: "Arles" });
    await context.close();
  });
});

describe("L6 in the skill: data-autofocus", () => {
  const FIELD = `<input class="input" id="q" aria-label="Part" data-autofocus>`;
  const focused = (page) => page.evaluate(() => document.activeElement?.id || null);
  test("focused once with a fine pointer; not on touch, with a fragment, with focus placed, or disabled", async () => {
    let { page, context } = await open(FIELD);
    assert.equal(await focused(page), "q");
    await context.close();
    for (const [name, body, options] of [["touch", FIELD, { touch: true }], ["fragment", FIELD, { hash: "#x" }], ["disabled", FIELD.replace(">", " disabled>"), {}],
      ["focus placed", `<button id="first">First</button><script>document.getElementById("first").focus();</script>${FIELD}`, {}]]) {
      ({ page, context } = await open(body, options));
      assert.notEqual(await focused(page), "q", name);
      await context.close();
    }
  });
});
