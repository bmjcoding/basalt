// Micro-details m3, PR 3: forms (F1, F4, F5, F10, F11, L6; DECISIONS 405, 409; .review/council/micro-details/m3/decision.md). Mod+Enter in an opted-in
// textarea presses the form's one action as a press does; matched fields turn the browser's correction off and read ones keep it; useUnsavedChanges holds a
// beforeunload listener only while dirty; a mention's label ends in one space; a query of spaces is no query; text typed before hydration is kept in
// Composer, SearchField, CommandList and NumberField; usePageAutoFocus focuses once, on a fine pointer, with nothing else asking. Synthetic data. The platform
// is stubbed where Mod matters.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import * as esbuild from "esbuild";

import { bundleFixture, launch, pkg } from "./support.mjs";

/** The fixture as an app's development build bundles it: `bundleFixture` writes a production build, which drops a development warning. */
const devBundle = async (body) => (await esbuild.build({
  stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import { flushSync } from "react-dom"; import * as B from "./dist/index.js"; ${body}`, resolveDir: pkg, loader: "tsx" },
  bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' },
})).outputFiles[0].text;

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const css = () => fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
const ORIGIN = "https://basalt.test";
const WINDOWS = `Object.defineProperty(navigator, "userAgentData", { value: { platform: "Windows" }, configurable: true }); Object.defineProperty(navigator, "platform", { value: "Win32", configurable: true });`;

async function open(body, { width = 1280, touch = false, hash = "", dev = false } = {}) {
  const context = await browser.newContext({ viewport: { width, height: 900 }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
  await context.addInitScript(WINDOWS);
  const script = dev ? await devBundle(body) : await bundleFixture(body);
  await context.route(`${ORIGIN}/**`, (route) => route.fulfill({
    contentType: "text/html",
    body: `<!doctype html><html lang="en" data-theme="light"><head><style>${css()}</style></head><body><div id="root"></div><script>${script}</script></body></html>`,
  }));
  const page = await context.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") errors.push(m.text()); });
  await page.goto(`${ORIGIN}/${hash}`);
  return { page, errors, context };
}
const render = (jsx) => `window.log = []; createRoot(document.getElementById("root")).render(${jsx});`;
const log = (page) => page.evaluate(() => window.log.splice(0));
const settled = (page) => page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))));

// ---- F1 ----

const NOTE = (buttons, extra = "") => `<B.Form onFormSubmit={(v, d) => { window.log.push("submit:" + (d?.event?.submitter?.id ?? "none")); }}>
  <B.Field label="Note" name="note"><B.Textarea id="note" submitOnModEnter ${extra} /></B.Field>${buttons}</B.Form>`;

describe("F1: Mod+Enter in an opted-in textarea presses the form's action", () => {
  test("one submit button: Mod+Enter clicks it (its handlers run, the submitter is set), types no new line; plain Enter is a new line", async () => {
    const { page, context } = await open(render(NOTE(`<button id="save" type="submit" onClick={() => window.log.push("click")}>Save</button>`)));
    await page.locator("#note").fill("first");
    await page.locator("#note").press("Control+Enter");
    await settled(page);
    assert.deepEqual(await log(page), ["click", "submit:save"]);
    assert.equal(await page.locator("#note").inputValue(), "first", "no new line");
    assert.equal(await page.evaluate(() => document.activeElement.id), "note", "focus stays in the field");
    await page.locator("#note").press("Enter");
    assert.equal(await page.locator("#note").inputValue(), "first\n");
    await context.close();
  });

  test("a button whose click prevents the press submits nothing, by the key as by a press", async () => {
    const { page, context } = await open(render(NOTE(`<button id="save" type="submit" onClick={(e) => { e.preventDefault(); window.log.push("vetoed"); }}>Save</button>`)));
    await page.locator("#note").press("Control+Enter");
    await settled(page);
    assert.deepEqual(await log(page), ["vetoed"]);
    await context.close();
  });

  test("nothing runs with the one submit button disabled, inside a disabled fieldset, aria-disabled or busy, and no new line is typed", async () => {
    for (const button of [
      `<button id="save" type="submit" disabled>Save</button>`,
      `<fieldset disabled><button id="save" type="submit">Save</button></fieldset>`,
      `<button id="save" type="submit" aria-disabled="true">Save</button>`,
      `<button id="save" type="submit" aria-busy="true">Save</button>`,
    ]) {
      const { page, context } = await open(render(NOTE(button)));
      await page.locator("#note").fill("x");
      await page.locator("#note").press("Control+Enter");
      await settled(page);
      assert.deepEqual(await log(page), [], button);
      assert.equal(await page.locator("#note").inputValue(), "x", `${button}: no new line`);
      await context.close();
    }
  });

  test("while the form waits, while composing, read-only, writing or with no form: nothing runs", async () => {
    const { page, context } = await open(render(`<B.Form onFormSubmit={() => { window.log.push("submit"); return new Promise(() => {}); }}><B.Textarea id="note" submitOnModEnter /><button id="save" type="submit">Save</button></B.Form>`));
    await page.locator("#note").press("Control+Enter");
    await page.locator("#note").press("Control+Enter");
    assert.deepEqual(await log(page), ["submit"], "a waiting form takes no second submit");
    await context.close();
    const other = await open(render(`<div><B.Form><B.Textarea id="ro" readOnly submitOnModEnter /><B.Textarea id="writing" writing submitOnModEnter /><button type="submit" onClick={() => window.log.push("click")}>Save</button></B.Form><B.Textarea id="loose" submitOnModEnter /></div>`));
    for (const id of ["ro", "writing", "loose"]) await other.page.locator(`#${id}`).press("Control+Enter");
    const composing = await other.page.evaluate(() => { const t = document.querySelector("#ro"); const e = new KeyboardEvent("keydown", { key: "Enter", ctrlKey: true, isComposing: true, bubbles: true, cancelable: true }); t.dispatchEvent(e); return e.defaultPrevented; });
    assert.equal(composing, false);
    assert.deepEqual(await log(other.page), []);
    await other.context.close();
  });

  test("two submit buttons: the one inside ActionShortcut is pressed; with none marked nothing runs and development warns once; an image button counts", async () => {
    const two = `<B.ActionShortcut shortcut="Mod+Enter"><button id="publish" type="submit">Publish</button></B.ActionShortcut><button id="draft" type="submit">Save draft</button>`;
    let { page, errors, context } = await open(render(NOTE(two)));
    await page.locator("#note").press("Control+Enter");
    await settled(page);
    assert.deepEqual(await log(page), ["submit:publish"]);
    await context.close();
    // A development build: the warning is development's alone.
    ({ page, errors, context } = await open(render(NOTE(`<button id="a" type="submit">A</button><input type="image" id="img" alt="Go" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" />`)), { dev: true }));
    await page.locator("#note").press("Control+Enter");
    await page.locator("#note").press("Control+Enter");
    assert.deepEqual(await log(page), [], "the image button is a second submitter, and neither is named");
    assert.equal(errors.filter((e) => /more than one submit action/.test(e)).length, 1, "warned once");
    await context.close();
  });

  test("no submitter submits the form (requestSubmit); a button outside the form that names it is the action; plain Enter and a field with no opt-in are unchanged", async () => {
    let { page, context } = await open(render(`<B.Form onFormSubmit={() => window.log.push("submit")}><B.Textarea id="note" submitOnModEnter /></B.Form>`));
    await page.locator("#note").press("Control+Enter");
    await settled(page);
    assert.deepEqual(await log(page), ["submit"]);
    await context.close();
    ({ page, context } = await open(render(`<div><form id="ext" onSubmit={(e) => { e.preventDefault(); window.log.push("submit:" + e.nativeEvent.submitter?.id); }}><B.Textarea id="note" submitOnModEnter /></form><button id="outside" type="submit" form="ext">Send</button></div>`)));
    await page.locator("#note").press("Control+Enter");
    await settled(page);
    assert.deepEqual(await log(page), ["submit:outside"]);
    await context.close();
  });

  test("InlineTextarea takes the same opt-in", async () => {
    const { page, context } = await open(render(`<B.Form onFormSubmit={() => window.log.push("submit")}><B.InlineField label="Body"><B.InlineTextarea id="body" submitOnModEnter /></B.InlineField><button type="submit">Send</button></B.Form>`));
    await page.locator("#body").press("Control+Enter");
    await settled(page);
    assert.deepEqual(await log(page), ["submit"]);
    await context.close();
  });
});

// ---- F4, F5 ----

describe("F4 and F5: matched fields turn correction off; read ones keep the browser's", () => {
  const ATTRS = ["autocomplete", "autocorrect", "autocapitalize", "spellcheck"];
  const read = (page, selector) => page.evaluate(([s, a]) => a.map((n) => document.querySelector(s)?.getAttribute(n) ?? null), [selector, ATTRS]);

  test("the command list and command menu fields, the checklist band and the combobox carry all four; a caller's autoComplete on the combobox is kept", async () => {
    const groups = `[{ label: "Go", commands: [{ id: "a", label: "Alpha", onSelect() {} }] }]`;
    const options = `Array.from({ length: 12 }, (_, i) => ({ value: "v" + i, label: "Value " + i }))`;
    const { page, context } = await open(render(`<div><B.CommandList label="Console" groups={${groups}} /><B.MultiSelect label="Region" options={${options}} />
      <B.Combobox aria-label="City" options={[{ value: "a", label: "Arles" }]} inputProps={{ id: "city" }} /><B.Combobox aria-label="Street" autoComplete="street-address" options={[{ value: "a", label: "Rue A" }]} inputProps={{ id: "street" }} /></div>`));
    await page.waitForSelector("[cmdk-item]");
    assert.deepEqual(await read(page, ".basalt-command-input"), ["off", "off", "off", "false"]);
    assert.deepEqual(await read(page, "#city"), ["off", "off", "off", "false"]);
    assert.deepEqual((await read(page, "#street"))[0], "street-address");
    await page.getByRole("button", { name: /Region/ }).click();
    assert.deepEqual(await read(page, ".basalt-filter-band-input"), ["off", "off", "off", "false"]);
    await context.close();
  });

  test("SearchField and Textarea carry no spellcheck; SearchDialog forwards inputProps", async () => {
    const { page, context } = await open(render(`<div><B.SearchField label="Search notes" value="" onValueChange={() => {}} inputProps={{ id: "s" }} /><B.Textarea id="t" aria-label="Note" />
      <B.SearchDialog open onOpenChange={() => {}} title="Search code" label="Search code" query="" onQueryChange={() => {}} count="" inputProps={{ id: "d", spellCheck: false, autoCorrect: "off", autoCapitalize: "off" }} /></div>`));
    await page.locator("#d").waitFor();
    assert.equal(await page.locator("#s").getAttribute("spellcheck"), null);
    assert.equal(await page.locator("#t").getAttribute("spellcheck"), null);
    assert.deepEqual(await read(page, "#d"), ["off", "off", "off", "false"]);
    await context.close();
  });
});

// ---- F10 ----

describe("F10: unsaved work, the mention's trim and the whitespace query", () => {
  test("useUnsavedChanges listens for beforeunload only while dirty, removes it at false and on unmount, and prevents the event", async () => {
    const APP = `function Edit() { const [dirty, setDirty] = React.useState(false); window.setDirty = setDirty; B.useUnsavedChanges(dirty); return null; }
      function App() { const [on, setOn] = React.useState(true); window.setOn = setOn; return on ? <Edit /> : null; }`;
    const counting = `const add = window.addEventListener, remove = window.removeEventListener; window.listening = 0;
      window.addEventListener = function (t, ...rest) { if (t === "beforeunload") window.listening++; return add.call(this, t, ...rest); };
      window.removeEventListener = function (t, ...rest) { if (t === "beforeunload") window.listening--; return remove.call(this, t, ...rest); };`;
    const { page, context } = await open(`${counting} ${APP} ${render("<App />")}`);
    assert.equal(await page.evaluate(() => window.listening), 0, "clean: no listener");
    await page.evaluate(() => window.setDirty(true));
    await settled(page);
    assert.equal(await page.evaluate(() => window.listening), 1);
    assert.equal(await page.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }), true);
    await page.evaluate(() => window.setDirty(false));
    await settled(page);
    assert.equal(await page.evaluate(() => window.listening), 0, "removed at false");
    await page.evaluate(() => window.setDirty(true));
    await settled(page);
    await page.evaluate(() => window.setOn(false));
    await settled(page);
    assert.equal(await page.evaluate(() => window.listening), 0, "removed on unmount");
    await context.close();
  });

  test("a query of three spaces shows every command and the unfiltered count", async () => {
    const groups = `[{ label: "Go", commands: [{ id: "a", label: "Alpha", onSelect() {} }, { id: "b", label: "Beta", onSelect() {} }] }]`;
    const { page, context } = await open(render(`<B.CommandList label="Console" groups={${groups}} />`));
    await page.waitForSelector("[cmdk-item]");
    await page.locator(".basalt-command-input").fill("   ");
    await settled(page);
    assert.equal(await page.locator("[cmdk-item]").count(), 2);
    // The count's written line (its status line says the same words after its delay).
    assert.match(await page.locator(".basalt-command-count > [aria-hidden]").textContent(), /^2 commands$/);
    await context.close();
  });
});

// ---- F11 ----

const HYDRATE = (app) => `import { renderToString } from "react-dom/server"; import { hydrateRoot } from "react-dom/client";
  ${app}
  const root = document.getElementById("root");
  root.innerHTML = renderToString(<App />);
  window.log = []; window.recoverable = [];
  window.hydrate = () => hydrateRoot(root, <App />, { onRecoverableError: (e) => window.recoverable.push(String(e?.message)) });`;
/** Types into the server-rendered field as a person would, before hydration (an input event on the bare DOM), and selects backward. */
const typeEarly = (page, selector, text) => page.evaluate(([s, t]) => {
  const field = document.querySelector(s);
  field.focus();
  field.value = t;
  field.dispatchEvent(new Event("input", { bubbles: true }));
  field.setSelectionRange(1, t.length, "backward");
}, [selector, text]);

describe("F11: text typed before hydration is kept", () => {
  for (const [name, server] of [["from an empty server value", ""], ["from a server draft that was replaced", "Server draft"]]) {
    for (const controlled of [false, true]) {
      test(`Composer ${controlled ? "controlled" : "uncontrolled"}, ${name}: keeps the text and the selection, enables Send, with no hydration warning`, async () => {
        const app = controlled
          ? `function App() { const [v, setV] = React.useState(${JSON.stringify(server)}); window.value = () => v; return <B.Composer label="Message" value={v} onValueChange={(x) => { window.log.push("change:" + x); setV(x); }} onSend={() => {}} />; }`
          : `function App() { return <B.Composer label="Message" defaultValue={${JSON.stringify(server)}} onSend={() => {}} />; }`;
        const { page, errors, context } = await open(HYDRATE(app));
        await typeEarly(page, "textarea", "Typed early");
        await page.evaluate(() => window.hydrate());
        await settled(page);
        await settled(page);
        const state = await page.evaluate(() => { const t = document.querySelector("textarea"); return { text: t.value, start: t.selectionStart, end: t.selectionEnd, dir: t.selectionDirection, send: document.querySelector(".basalt-composer-send").disabled }; });
        assert.deepEqual(state, { text: "Typed early", start: 1, end: 11, dir: "backward", send: false });
        if (controlled) assert.deepEqual(await log(page), ["change:Typed early"]);
        assert.deepEqual(await page.evaluate(() => window.recoverable), []);
        assert.deepEqual(errors, []);
        await context.close();
      });
    }
  }

  test("Composer from a server draft that was cleared: the box stays empty and Send disabled", async () => {
    const { page, context } = await open(HYDRATE(`function App() { return <B.Composer label="Message" defaultValue="Server draft" onSend={() => {}} />; }`));
    await page.evaluate(() => { const t = document.querySelector("textarea"); t.value = ""; t.dispatchEvent(new Event("input", { bubbles: true })); });
    await page.evaluate(() => window.hydrate());
    await settled(page);
    assert.deepEqual(await page.evaluate(() => [document.querySelector("textarea").value, document.querySelector(".basalt-composer-send").disabled]), ["", true]);
    await context.close();
  });

  test("fix 2: Send is drawn as the server drew it at hydration (no attribute mismatch) and follows the early text after", async () => {
    const { page, context } = await open(HYDRATE(`function App() { return <B.Composer label="Message" defaultValue="" onSend={() => {}} />; }`));
    assert.equal(await page.evaluate(() => document.querySelector(".basalt-composer-send").disabled), true, "the server's Send: disabled, nothing to send");
    await typeEarly(page, "textarea", "Early");
    await page.evaluate(() => window.hydrate());
    await settled(page);
    await settled(page);
    assert.equal(await page.evaluate(() => document.querySelector(".basalt-composer-send").disabled), false, "enabled once the text is the early text");
    assert.deepEqual(await page.evaluate(() => window.recoverable), []);
    await context.close();
  });

  test("fix 5: under Strict Mode a controlled composer tells the app of the early text once", async () => {
    const { page, context } = await open(HYDRATE(`function App() { const [v, setV] = React.useState(""); return <React.StrictMode><B.Composer label="Message" value={v} onValueChange={(x) => { window.log.push("change:" + x); setV(x); }} onSend={() => {}} /></React.StrictMode>; }`));
    await typeEarly(page, "textarea", "Once");
    await page.evaluate(() => window.hydrate());
    await settled(page);
    await settled(page);
    assert.deepEqual(await log(page), ["change:Once"]);
    await context.close();
  });

  test("fix 3: CommandList keeps a caret before the first character across the swap", async () => {
    const app = `function App() { return <B.CommandList label="Console" groups={[{ label: "Go", commands: [{ id: "a", label: "Alpha", onSelect() {} }] }]} />; }`;
    const { page, context } = await open(HYDRATE(app));
    await page.evaluate(() => { const f = document.querySelector(".basalt-command-input"); f.focus(); f.value = "alp"; f.dispatchEvent(new Event("input", { bubbles: true })); f.setSelectionRange(0, 0); });
    await page.evaluate(() => window.hydrate());
    await page.waitForSelector("[cmdk-item]");
    await settled(page);
    assert.deepEqual(await page.evaluate(() => { const i = document.querySelector(".basalt-command-input"); return [i.value, document.activeElement === i, i.selectionStart, i.selectionEnd]; }), ["alp", true, 0, 0]);
    await context.close();
  });

  test("a controlled value that changed with nothing typed is not adopted", async () => {
    const { page, context } = await open(HYDRATE(`function App() { const [v, setV] = React.useState("A"); window.setV = setV; return <B.Composer label="Message" value={v} onValueChange={(x) => window.log.push("change:" + x)} onSend={() => {}} />; }`));
    await page.evaluate(() => window.hydrate());
    await settled(page);
    await page.evaluate(() => window.setV("B"));
    await settled(page);
    assert.deepEqual(await log(page), []);
    await context.close();
  });

  test("SearchField reports early words; CommandList keeps the text, the focus and the selection with its direction across the swap; NumberField keeps it", async () => {
    const app = `function App() { const [q, setQ] = React.useState(""); return <div><B.SearchField label="Search" value={q} onValueChange={(x) => { window.log.push("search:" + x); setQ(x); }} inputProps={{ id: "s" }} />
      <B.NumberField aria-label="Count" defaultValue={3} inputProps={{ id: "n" }} />
      <B.CommandList label="Console" groups={[{ label: "Go", commands: [{ id: "a", label: "Alpha", onSelect() {} }, { id: "b", label: "Beta", onSelect() {} }] }]} /></div>; }`;
    const { page, context } = await open(HYDRATE(app));
    await typeEarly(page, "#s", "notes");
    await typeEarly(page, "#n", "85 PSI");
    await typeEarly(page, ".basalt-command-input", "alp");
    await page.evaluate(() => window.hydrate());
    await page.waitForSelector("[cmdk-item]");
    await settled(page);
    assert.ok((await log(page)).includes("search:notes"));
    assert.equal(await page.locator("#n").inputValue(), "85 PSI");
    const list = await page.evaluate(() => { const i = document.querySelector(".basalt-command-input"); return { text: i.value, focused: document.activeElement === i, start: i.selectionStart, end: i.selectionEnd, dir: i.selectionDirection }; });
    assert.deepEqual(list, { text: "alp", focused: true, start: 1, end: 3, dir: "backward" });
    await context.close();
  });
});

// ---- L6 ----

describe("L6: usePageAutoFocus", () => {
  const APP = (extra = "") => `function App() { const ref = React.useRef(null); B.usePageAutoFocus(ref); return <div><h1>Find a part</h1><B.Input ref={ref} id="q" aria-label="Part" ${extra} /></div>; }`;
  const focused = (page) => page.evaluate(() => document.activeElement?.id || null);

  test("with every test passing the field is focused once, with no scroll", async () => {
    const { page, context } = await open(`${APP()} ${render("<App />")}`);
    await settled(page);
    assert.equal(await focused(page), "q");
    assert.equal(await page.evaluate(() => window.scrollY), 0);
    await context.close();
  });

  test("a coarse pointer, a fragment, focus already placed, or a disabled field: nothing is focused", async () => {
    for (const [name, body, options] of [
      ["touch", `${APP()} ${render("<App />")}`, { touch: true, width: 390 }],
      ["a fragment", `${APP()} ${render("<App />")}`, { hash: "#parts" }],
      ["focus placed", `${APP()} document.body.insertAdjacentHTML("afterbegin", '<button id="first" autofocus>First</button>'); document.getElementById("first").focus(); ${render("<App />")}`, {}],
      ["disabled", `${APP("disabled")} ${render("<App />")}`, {}],
    ]) {
      const { page, context } = await open(body, options);
      await settled(page);
      assert.notEqual(await focused(page), "q", name);
      await context.close();
    }
  });

  test("a touch screen with data-keyboard=hardware stays unfocused", async () => {
    const { page, context } = await open(`document.documentElement.dataset.keyboard = "hardware"; ${APP()} ${render("<App />")}`, { touch: true, width: 390 });
    await settled(page);
    assert.notEqual(await focused(page), "q");
    await context.close();
  });
});
