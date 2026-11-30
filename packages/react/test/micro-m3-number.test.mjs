// Micro-details m3, PR 2: the number field (F3; DECISIONS 405, 409; .review/council/micro-details/m3/decision.md). Text that is not a number stays in the
// box as entered (a draft); the field keeps the last number it accepted; the draft is invalid at once (Enter and a submit are refused) and said at blur or at a
// refused submit, in a Field's error seat. Rules: Base UI's alphabet and parser, at most one decimal separator, group separators only where the formatter puts
// them. Base UI stays underneath: its root, steppers, formatting, scrub, hidden input and form registration. The one fragile part (Base UI is handed the trimmed
// text through its change handler's `currentTarget.value`) is pinned here: a Base UI upgrade is gated on these tests. Synthetic data; the platform is not stubbed.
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

async function open(body, { width = 1280, touch = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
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
  await page.locator(".basalt-number-input").first().waitFor();
  return { page, errors, context };
}
const render = (jsx) => `window.log = []; createRoot(document.getElementById("root")).render(${jsx});`;
const LOG = `onValueChange={(v) => window.log.push("change:" + v)} onValueCommitted={(v) => window.log.push("commit:" + v)}`;
const PRESSURE = (extra = "") => `<B.NumberField id="nf" defaultValue={65} min={20} max={120} step={5} locale="en-US" ${LOG} ${extra} />`;
const IN_FORM = (field, { reserve = false } = {}) => `<B.Form onFormSubmit={() => window.log.push("submitted")}>
  <B.Field label="Pressure" description="In PSI, 20 to 120" name="psi"${reserve ? " reserveError" : ""}>${field}</B.Field>
  <button id="go" type="submit">Save</button><button id="other" type="button">Elsewhere</button></B.Form>`;
const NATIVE = (field) => `<form id="native" onSubmit={(e) => { e.preventDefault(); window.log.push("submitted"); }}>${field}<button id="go" type="submit">Save</button><button id="other" type="button">Elsewhere</button></form>`;

/** What the field shows and what a form would read: the box, the hidden input, validity, the marks and the words. */
const read = (page) => page.evaluate(() => {
  const input = document.querySelector(".basalt-number-input");
  const hidden = document.querySelector(".basalt-number").nextElementSibling;
  const error = document.querySelector(".basalt-field-error");
  return {
    box: input.value, hidden: hidden?.value ?? null, valid: input.validity.valid, hiddenValid: hidden?.validity.valid ?? null, message: input.validationMessage,
    ariaInvalid: input.getAttribute("aria-invalid"), groupInvalid: document.querySelector(".basalt-number-group").hasAttribute("data-invalid"),
    error: error && getComputedStyle(error).display !== "none" ? error.textContent : null, hint: Boolean(document.querySelector(".basalt-field-description:not([data-unseen])")),
    log: window.log.splice(0),
  };
});
const settled = async (page) => { await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))); await page.waitForTimeout(250); };
/** A paste, as the browser delivers one: the paste event, then (unless something prevented it) the inserted text. Returns whether anything prevented it. */
const paste = (page, text) => page.evaluate((t) => {
  const input = document.querySelector(".basalt-number-input");
  const data = new DataTransfer();
  data.setData("text/plain", t);
  const event = new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true });
  input.dispatchEvent(event);
  if (!event.defaultPrevented) document.execCommand("insertText", false, t);
  return event.defaultPrevented;
}, text);
const selectAll = (page) => page.evaluate(() => { const i = document.querySelector(".basalt-number-input"); i.focus(); i.select(); });
const caretEnd = (page) => page.evaluate(() => { const i = document.querySelector(".basalt-number-input"); i.focus(); i.setSelectionRange(i.value.length, i.value.length); });
const blur = (page) => page.click("#other");

describe("F3: a draft in a Basalt Form, a native form, and controlled", () => {
  for (const [name, body] of [["a Field in a Basalt Form", IN_FORM(PRESSURE())], ["a Field in a Basalt Form, reserved", IN_FORM(PRESSURE(), { reserve: true })], ["a native form", NATIVE(PRESSURE())]]) {
    test(`${name}: a pasted "85 PSI" stays, keeps 65, is invalid at once, is said at blur, refuses submit, and clears when " PSI" is deleted`, async () => {
      const { page, errors, context } = await open(render(body));
      await selectAll(page);
      assert.equal(await paste(page, "85 PSI"), false, "the paste is not prevented");
      let s = await read(page);
      assert.equal(s.box, "85 PSI", "the box holds what was pasted");
      assert.equal(s.hidden, "65", "the value is still 65");
      assert.equal(s.valid, false, "invalid at once (checkValidity is false)");
      assert.equal(s.hiddenValid, false, "and the hidden input Base UI submits");
      assert.equal(s.ariaInvalid, null, "nothing is shown while typing");
      assert.equal(s.error, null);
      assert.deepEqual(s.log, [], "no onValueChange, no commit");
      // Enter with the caret still in the field, before any blur: refused, and the words show.
      await page.keyboard.press("Enter");
      await settled(page);
      s = await read(page);
      assert.ok(!s.log.includes("submitted"), "Enter is refused");
      if (name !== "a native form") assert.equal(s.error, "Enter a number.");
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-number-input")), true, "focus is on the field");
      await blur(page);
      await settled(page);
      s = await read(page);
      assert.equal(s.ariaInvalid, "true");
      assert.equal(s.groupInvalid, true, "the group's danger hairline");
      if (name !== "a native form") assert.equal(s.error, "Enter a number.", "the words in the field's error seat");
      else assert.equal(s.message, "Enter a number.", "the words are the input's validationMessage");
      assert.equal(s.box, "85 PSI", "blur never rewrites a draft");
      assert.ok(!s.log.some((entry) => entry.startsWith("commit")), "no commit is reported while a draft shows");
      await page.click("#go");
      await settled(page);
      assert.ok(!(await read(page)).log.includes("submitted"), "a submit is refused");
      await caretEnd(page);
      for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
      await settled(page);
      s = await read(page);
      assert.deepEqual([s.box, s.hidden, s.valid, s.ariaInvalid, s.error], ["85", "85", true, null, null], "85, and the error clears at once");
      assert.ok(s.log.includes("change:85"));
      assert.deepEqual(errors, []);
      await context.close();
    });
  }

  test("65 PSI, blur, then \" PSI\" deleted: the error clears though the number never changed", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE())));
    await caretEnd(page);
    await page.keyboard.type(" PSI");
    await blur(page);
    await settled(page);
    assert.equal((await read(page)).error, "Enter a number.");
    await caretEnd(page);
    for (let i = 0; i < 4; i++) await page.keyboard.press("Backspace");
    await settled(page);
    const s = await read(page);
    assert.deepEqual([s.box, s.valid, s.ariaInvalid, s.error, s.hint], ["65", true, null, null, true]);
    await context.close();
  });

  test("oops then ArrowDown is 60; 180, oops, ArrowDown is 120; ArrowUp from a draft at the maximum ends the draft", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE())));
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.keyboard.press("ArrowDown");
    assert.equal((await read(page)).box, "60");
    await selectAll(page);
    await page.keyboard.type("180");
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.keyboard.press("ArrowDown");
    assert.equal((await read(page)).box, "120", "as 180 and ArrowDown do on main: the step is from the last number the field read");
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.keyboard.press("ArrowUp");
    const s = await read(page);
    assert.deepEqual([s.box, s.valid], ["120", true], "the draft goes though the number does not change");
    await context.close();
  });

  test("fix 2: only a real scrub ends a draft (a horizontal scroll, a pinch and a wheel over an unfocused field do not), and a scrub's commit goes through", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE("allowWheelScrub"))));
    const wheel = (init) => page.evaluate((i) => { const input = document.querySelector(".basalt-number-input"); input.dispatchEvent(new WheelEvent("wheel", { bubbles: true, cancelable: true, ...i })); }, init);
    await selectAll(page);
    await page.keyboard.type("oops");
    await read(page);
    await wheel({ deltaX: 120, deltaY: 2 });
    await wheel({ deltaY: 100, ctrlKey: true });
    let s = await read(page);
    assert.deepEqual([s.box, s.valid], ["oops", false], "a horizontal scroll and a pinch leave the draft");
    await page.evaluate(() => document.querySelector("#other").focus());
    await wheel({ deltaY: 100 });
    s = await read(page);
    assert.deepEqual([s.box, s.valid], ["oops", false], "a wheel over an unfocused field leaves it");
    await page.locator(".basalt-number-input").focus();
    await wheel({ deltaY: 100 });
    await settled(page);
    s = await read(page);
    assert.deepEqual([s.box, s.valid], ["60", true], "a real scrub ends it and steps from the last number");
    assert.ok(s.log.includes("commit:60"), `the scrub's commit is reported: ${s.log}`);
    await context.close();
  });

  test("fix 3: the verdict is reached on the input: an app's stopPropagation in inputProps.onChange leaves 85 PSI a draft", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE("inputProps={{ onChange: (e) => e.stopPropagation() }}"))));
    await selectAll(page);
    await paste(page, "85 PSI");
    const s = await read(page);
    assert.deepEqual([s.box, s.hidden, s.valid, s.hiddenValid], ["85 PSI", "65", false, false]);
    await context.close();
  });

  test("a stepper press and a wheel scrub end a draft and step from the last number", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE("allowWheelScrub"))));
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.getByRole("button", { name: "Increase value" }).click();
    assert.deepEqual([(await read(page)).box, (await read(page)).valid], ["70", true]);
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.locator(".basalt-number-input").hover();
    await page.mouse.wheel(0, 100);
    await settled(page);
    assert.deepEqual([(await read(page)).box, (await read(page)).valid], ["65", true]);
    await context.close();
  });

  test("with no minimum: --5, -+5, .-5 and - are drafts; each is held, said at blur, refused by both forms; a step goes from the last number", async () => {
    for (const make of [IN_FORM, NATIVE]) {
      const { page, context } = await open(render(make(`<B.NumberField id="nf" defaultValue={7} locale="en-US" ${LOG} />`)));
      for (const text of ["--5", "-+5", ".-5", "-"]) {
        await selectAll(page);
        await page.keyboard.type(text);
        let s = await read(page);
        assert.deepEqual([s.box, s.hidden, s.valid], [text, "7", false], `${text} is a draft`);
        await blur(page);
        await settled(page);
        s = await read(page);
        assert.equal(s.ariaInvalid, "true", `${text}: said at blur`);
        await page.click("#go");
        await settled(page);
        assert.ok(!(await read(page)).log.includes("submitted"), `${text}: refused`);
      }
      await page.locator(".basalt-number-input").focus();
      await page.keyboard.press("ArrowUp");
      assert.equal((await read(page)).box, "8");
      await context.close();
    }
  });

  test("white space round a number is ignored: a pasted \" 85 \" and 85 then a space are 85 with no error, and blur writes 85", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE())));
    await selectAll(page);
    await paste(page, " 85 ");
    let s = await read(page);
    assert.deepEqual([s.box, s.hidden, s.valid], [" 85 ", "85", true]);
    await blur(page);
    await settled(page);
    s = await read(page);
    assert.deepEqual([s.box, s.ariaInvalid, s.error], ["85", null, null]);
    await selectAll(page);
    await page.keyboard.type("85 ");
    s = await read(page);
    assert.deepEqual([s.box, s.hidden, s.valid], ["85 ", "85", true]);
    await blur(page);
    assert.equal((await read(page)).box, "85");
    await context.close();
  });

  test("en-US: 1,5, 12,50, 0,123, 1.234,5 and 12..3 are drafts (never 15 or 12.3); 1,250 is 1250 and was heard as 1, then 1250", async () => {
    const { page, context } = await open(render(IN_FORM(`<B.NumberField id="nf" defaultValue={65} locale="en-US" ${LOG} />`)));
    for (const text of ["1,5", "12,50", "0,123", "1.234,5", "12..3"]) {
      await selectAll(page);
      await page.keyboard.type(text);
      const s = await read(page);
      assert.deepEqual([s.box, s.valid], [text, false], `${text} is a draft`);
      assert.ok(!s.log.some((entry) => /change:(15|12\.3|1250|123|1234\.5)$/.test(entry)), `${text} is never read as another quantity: ${s.log}`);
    }
    await selectAll(page);
    await page.keyboard.press("Backspace");
    await read(page);
    await paste(page, "1,250");
    let s = await read(page);
    assert.deepEqual([s.box, s.hidden, s.valid], ["1,250", "1250", true]);
    await selectAll(page);
    await page.keyboard.press("Backspace");
    await read(page);
    await page.keyboard.type("1,250");
    s = await read(page);
    assert.deepEqual(s.log.filter((entry) => entry.startsWith("change:")), ["change:1", "change:1250"], "a caller hears 1 and then 1250, never 12 or 125");
    await context.close();
  });

  test("fix 1: separators Base UI's parser takes in every language are counted: 1，5, 12．.3 and 1,250, are drafts, never 15, 12.3 or 1250", async () => {
    const { page, context } = await open(render(IN_FORM(`<B.NumberField id="nf" defaultValue={65} locale="en-US" ${LOG} />`)));
    for (const text of ["1，5", "12．.3", "1,250,"]) {
      await selectAll(page);
      await page.keyboard.press("Backspace");
      await read(page);
      await page.keyboard.insertText(text);
      const s = await read(page);
      assert.deepEqual([s.box, s.valid], [text, false], `${text} is a draft`);
      assert.ok(!s.log.some((entry) => /change:(15|12\.3|1250)$/.test(entry)), `${text} is never read as another quantity: ${s.log}`);
      await blur(page);
      await settled(page);
      assert.ok(!(await read(page)).log.some((entry) => entry.startsWith("commit")), `${text}: no commit at blur`);
    }
    await context.close();
  });

  test("de-DE 1,5 is 1.5 and 1.250 is 1250; en-IN 1,00,000 is 100000", async () => {
    for (const [locale, text, value] of [["de-DE", "1,5", "1.5"], ["de-DE", "1.250", "1250"], ["en-IN", "1,00,000", "100000"]]) {
      const { page, context } = await open(render(`<B.NumberField id="nf" locale="${locale}" ${LOG} />`));
      await selectAll(page);
      await page.keyboard.type(text);
      const s = await read(page);
      assert.deepEqual([s.box, s.hidden, s.valid], [text, value, true], `${locale} ${text}`);
      await context.close();
    }
  });

  test("a form reset ends a draft; a new controlled value ends one unfocused and not focused (said at blur); disabled ends one", async () => {
    const CONTROLLED = `function App() { const [v, setV] = React.useState(65); window.setV = setV; const [off, setOff] = React.useState(false); window.setOff = setOff;
      return <B.Form><B.Field label="Pressure" name="psi"><B.NumberField id="nf" value={v} onValueChange={setV} disabled={off} min={20} max={120} locale="en-US" /></B.Field><button id="other" type="button">x</button><button id="reset" type="reset">Reset</button></B.Form>; }`;
    const { page, context } = await open(`${CONTROLLED} ${render("<App />")}`);
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.evaluate(() => window.setV(90));
    await settled(page);
    assert.equal((await read(page)).box, "oops", "focused: the draft stays");
    await blur(page);
    await settled(page);
    assert.equal((await read(page)).error, "Enter a number.", "and is said at blur");
    await page.evaluate(() => window.setV(100));
    await settled(page);
    assert.deepEqual([(await read(page)).box, (await read(page)).valid], ["100", true], "unfocused: the app's value wins");
    await selectAll(page);
    await page.keyboard.type("oops");
    await blur(page);
    await page.click("#reset");
    await settled(page);
    assert.equal((await read(page)).valid, true, "a reset ends the draft");
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.evaluate(() => window.setOff(true));
    await settled(page);
    assert.equal((await read(page)).valid, true, "disabled ends the draft");
    await context.close();
  });

  test("onValueChange is never called for a draft, onValueCommitted never while one shows; no printable key or paste is prevented", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE())));
    await page.evaluate(() => { window.prevented = []; document.addEventListener("keydown", (e) => { if (e.key.length === 1) setTimeout(() => window.prevented.push(e.defaultPrevented)); }, true); });
    await selectAll(page);
    await page.keyboard.type("a b%");
    await paste(page, "zz");
    await blur(page);
    await settled(page);
    const s = await read(page);
    assert.deepEqual(s.log, [], "no change and no commit");
    assert.ok((await page.evaluate(() => window.prevented)).every((p) => p === false), "no printable key was prevented");
    await context.close();
  });

  test("a drop and an autofill: the dropped text arrives as typed; an autofilled hidden number is the value", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE())));
    await selectAll(page);
    await page.evaluate(() => { const i = document.querySelector(".basalt-number-input"); const data = new DataTransfer(); data.setData("text/plain", "70 kPa"); i.dispatchEvent(new DragEvent("drop", { dataTransfer: data, bubbles: true, cancelable: true })); document.execCommand("insertText", false, "70 kPa"); });
    assert.deepEqual([(await read(page)).box, (await read(page)).valid], ["70 kPa", false]);
    await context.close();
  });

  test("the input's role and role description are main's", async () => {
    const { page, context } = await open(render(PRESSURE()));
    assert.deepEqual(await page.evaluate(() => { const i = document.querySelector(".basalt-number-input"); return [i.type, i.getAttribute("role"), i.getAttribute("aria-roledescription")]; }), ["text", null, "Number field"]);
    await context.close();
  });

  test("a composing ArrowDown or Home (isComposing, which not 229) steps nothing and is not prevented", async () => {
    const { page, context } = await open(render(PRESSURE()));
    for (const key of ["ArrowDown", "Home"]) {
      const prevented = await page.evaluate((k) => { const i = document.querySelector(".basalt-number-input"); i.focus(); const e = new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, isComposing: true }); i.dispatchEvent(e); return e.defaultPrevented; }, key);
      assert.equal(prevented, false);
      assert.equal((await read(page)).box, "65");
    }
    await context.close();
  });

  test("in a Field without reserveError the words show on the error line under the hint; an app's own error gives way to the draft's words and comes back", async () => {
    const APP = `function App() { return <B.Form><B.Field label="Pressure" description="In PSI" name="psi" invalid error="Out of range for this valve."><B.NumberField id="nf" defaultValue={65} locale="en-US" /></B.Field><button id="other" type="button">x</button></B.Form>; }`;
    const { page, context } = await open(`${APP} ${render("<App />")}`);
    await settled(page);
    assert.equal((await read(page)).error, "Out of range for this valve.");
    await selectAll(page);
    await page.keyboard.type("oops");
    await settled(page);
    assert.equal((await read(page)).error, "Out of range for this valve.", "fix 9: while typing, the app's words stay; the draft's wait for blur");
    await blur(page);
    await settled(page);
    let s = await read(page);
    assert.deepEqual([s.error, s.hint], ["Enter a number.", true], "the draft's words, under the hint");
    await selectAll(page);
    await page.keyboard.type("70");
    await settled(page);
    s = await read(page);
    assert.equal(s.error, "Out of range for this valve.", "the app's words return when the draft ends");
    await context.close();
  });

  test("fix 9: in the reserved seat a fresh draft waits for blur, even after a refused submit for an earlier one", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE(), { reserve: true })));
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.click("#go");
    await settled(page);
    assert.equal((await read(page)).error, "Enter a number.", "refused: the words show");
    await selectAll(page);
    await page.keyboard.type("70");
    await settled(page);
    assert.equal((await read(page)).error, null, "a number: gone at once");
    await selectAll(page);
    await page.keyboard.type("nope");
    await settled(page);
    assert.equal((await read(page)).error, null, "a fresh draft says nothing while typing");
    await blur(page);
    await settled(page);
    assert.equal((await read(page)).error, "Enter a number.", "and says it at blur");
    await context.close();
  });

  test("fix pass 2, item 1: in an open shadow root a real scrub ends the draft (and commits), and a new controlled value leaves a focused draft", async () => {
    // The app's own handler and the log in one onValueChange (LOG's would replace setV, and a controlled field would never take the step).
    const SHADOW = `function Shadowed() { const host = React.useRef(null); const [root, setRoot] = React.useState(null);
      React.useEffect(() => { const r = host.current.attachShadow({ mode: "open" }); const style = document.createElement("style"); style.textContent = document.querySelector("style").textContent; r.append(style); const mount = document.createElement("div"); r.append(mount); setRoot(mount); }, []);
      const [v, setV] = React.useState(65); window.setV = setV;
      return <div ref={host}>{root ? ReactDOM.createPortal(<B.NumberField id="nf" value={v} onValueChange={(n) => { setV(n); window.log.push("change:" + n); }} onValueCommitted={(n) => window.log.push("commit:" + n)} min={20} max={120} step={5} allowWheelScrub locale="en-US" />, root) : null}</div>; }`;
    // Playwright's locators pierce an open shadow root, so open() finds the field there.
    const { page, context } = await open(`import * as ReactDOM from "react-dom"; ${SHADOW} ${render("<Shadowed />")}`);
    const field = page.locator(".basalt-number-input");
    await field.focus();
    await field.selectText();
    await page.keyboard.type("oops");
    await page.evaluate(() => window.setV(90));
    assert.equal(await field.inputValue(), "oops", "focused inside the shadow root: the draft stays");
    // A real wheel over the field (a dispatched one is untrusted, and no scrub at all).
    await field.hover();
    await page.mouse.wheel(0, 100);
    await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
    assert.equal(await field.inputValue(), "85", "a real scrub ends it, stepping from the number the field holds (the app's 90)");
    assert.ok((await page.evaluate(() => window.log.splice(0))).includes("commit:85"));
    await context.close();
  });

  test("fix pass 2, item 7: Field.actionsRef.current.validate() while a draft has focus does not show its words; a submit does", async () => {
    const APP = `function App() { const actions = React.useRef(null); window.actions = actions; return <B.Form><B.Field label="Pressure" name="psi" actionsRef={actions}><B.NumberField id="nf" defaultValue={65} locale="en-US" /></B.Field><button id="go" type="submit">Save</button></B.Form>; }`;
    const { page, context } = await open(`${APP} ${render("<App />")}`);
    await selectAll(page);
    await page.keyboard.type("oops");
    await page.evaluate(() => window.actions.current.validate());
    await settled(page);
    assert.equal((await read(page)).error, null, "validate() is not a submit: the words wait");
    await page.click("#go");
    await settled(page);
    assert.equal((await read(page)).error, "Enter a number.");
    await context.close();
  });

  test("at 390 on touch the steppers stay 44px and the text 16px", async () => {
    const { page, context } = await open(render(IN_FORM(PRESSURE())), { width: 390, touch: true });
    await settle(page);
    const sizes = await page.evaluate(() => ({ step: document.querySelector(".basalt-number-group button").getBoundingClientRect().height, text: getComputedStyle(document.querySelector(".basalt-number-input")).fontSize }));
    assert.deepEqual(sizes, { step: 44, text: "16px" });
    await context.close();
  });
});

describe("F3: the number shape (rules 2 and 3), in Node", () => {
  test("one decimal separator, and group separators where the formatter puts them", async () => {
    const { numberShaped } = await import(pathToFileURL(path.join(pkg, "dist", "number-shape.js")).href);
    const cases = [["en-US", "1250", true], ["en-US", "1,250", true], ["en-US", "1,5", false], ["en-US", "12,50", false], ["en-US", "0,123", false], ["en-US", "1,", false],
      ["en-US", "1.234,5", false], ["en-US", "12..3", false], ["en-US", "85 PSI", true], ["de-DE", "1,5", true], ["de-DE", "1.250", true], ["de-DE", "1.25", false],
      ["en-IN", "1,00,000", true], ["en-IN", "100,000", false], ["fr-FR", "1 250", true], ["fr-FR", "1 250", true], ["de-CH", "1'250", true],
      ["en-US", "1，5", false], ["en-US", "12．.3", false], ["en-US", "1,250,", false], ["en-US", "1，250", true], ["en-US", ",250", false], ["fr-FR", "1,5.3", false],
      ["de-CH", "1,5", false], ["ar-EG", "١٬٢٥٠", true]];
    for (const [locale, text, shaped] of cases) assert.equal(numberShaped(text, locale), shaped, `${locale} ${JSON.stringify(text)}`);
  });
});
