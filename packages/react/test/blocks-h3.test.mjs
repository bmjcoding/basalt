// Blocks H3 (the file drop and file rows; Fable's decision, revised after final positions): useFileQueue, FileDrop and FileRows driven in Chromium against
// the built package and its stylesheet, and blocks 21 and 8 as they are written in blocks/. The decision's tests 2 to 7, with fix pass 1 (Astra's review of
// PR 186): parity of the rows, input.files and the form's data through every change, compared by whole payload against independent expected files, inside
// bubbling input and change listeners (native and React's) and afterwards, with the event counts; reset in the same task as a Remove; failed and ignored
// writes; the form and the surface the binding follows; drops and the page guard with real files; focus (the incident block's last Remove included) and
// speech (a delayed live region); the look (computed edges, the narrow sending line, 56 and the surface by its content); axe on full surfaces. Synthetic
// data from a seed library and an incident desk. Written and not run: tests are paused (DECISIONS 359). The pure parts are in blocks-h3-units.test.mjs.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";

import { fixturePage, launch, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const NARROW = { viewport: { width: 320, height: 700 }, hasTouch: true, isMobile: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; } button, input { font: inherit; }" });
  // A phone page is laid out at the device's width: the fixture has no viewport meta of its own, so one is written, and the width is checked.
  if (options.isMobile) {
    await page.evaluate(() => { const m = document.createElement("meta"); m.name = "viewport"; m.content = "width=device-width, initial-scale=1"; document.head.prepend(m); });
    assert.equal(await page.evaluate(() => window.innerWidth), options.viewport.width, "the page is laid out at the device's width");
  }
  return { page, errors };
};
const axe = async (page) => {
  await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
  await page.addScriptTag({ content: axeSource });
  return page.evaluate(async () => {
    const result = await globalThis.axe.run({ exclude: [["[data-base-ui-focus-guard]"]] }, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"] }, resultTypes: ["violations"] });
    return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
  });
};
const active = (page) => page.evaluate(() => { const a = document.activeElement; return a === document.body ? "body" : a?.getAttribute("aria-label") ?? (a?.matches("input[type=file]") ? "the input" : a?.textContent?.trim()); });
const computed = (page, color) => page.evaluate((c) => { const s = document.createElement("span"); s.style.color = c; document.body.append(s); const v = getComputedStyle(s).color; s.remove(); return v; }, color);

// ---- The fixture: one queue, its surface and rows in a form, with every listener the parity reads ----

/**
 * Files are made in the page by `window.mk(name, type)`: each has bytes of its own (its name and a serial number), so two files with the same name and size
 * are still told apart, and each is kept in `window.made` by its tag so a test compares the form's payload with the file it handed over, not with itself.
 */
const MAKE = `
window.made = {};
let serial = 0;
window.mk = (name, type = "image/jpeg", { size, modified = 1, tag = name } = {}) => {
  serial += 1;
  const body = (name + "#" + serial).padEnd(size ?? 24, ".");
  const file = new File([body.slice(0, size ?? body.length)], name, { type, lastModified: modified });
  window.made[tag] = file;
  return file;
};
// The whole payload of a list of files, read as text, in order: what a server would receive.
window.payload = (list) => Promise.all([...list].map(async (f) => f.name + ":" + f.type + ":" + (await f.text())));
`;

const QUEUE = ({ options = "", drop = "", rows = "", field = "", wrap = (x) => x, formAttrs = "" } = {}) => `${MAKE}
window.calls = { add: [], remove: [], snaps: [], events: { input: 0, change: 0 } };
// What a bubbling listener sees, at the moment it runs: the input's files and the form's data, kept as the File objects themselves.
const snap = (where) => {
  const input = document.querySelector("input[type=file]");
  const form = document.getElementById("f");
  window.calls.snaps.push({ where, files: [...input.files], data: input.name && form ? new FormData(form).getAll(input.name).filter((f) => f.name) : [] });
};
function App() {
  const queue = B.useFileQueue({ noun: ["photo", "photos"], typesLabel: "JPEG or PNG", onAdd: (a) => window.calls.add.push(a.map((e) => e.file.name)), onRemove: (r, cause) => window.calls.remove.push([r.map((e) => e.file.name), cause]), ${options} });
  window.queue = queue;
  const form = React.useRef(null);
  // The app's own reset listener, added once the form is in the page: it cancels a reset while the test asks it to.
  React.useEffect(() => {
    const f = form.current;
    const cancel = (e) => { if (window.cancelReset) e.preventDefault(); };
    f?.addEventListener("reset", cancel);
    return () => f?.removeEventListener("reset", cancel);
  }, []);
  return <main><h1>Packet labels</h1>${wrap(`<form id="f" ref={form} ${formAttrs} onInput={() => snap("react input")} onChange={() => snap("react change")}>
    <B.Field label="Label photos" description="JPEG or PNG." invalid={Boolean(queue.refusal)} error={queue.refusal} ${field}>
      <B.FileDrop queue={queue} name="labels" accept="image/jpeg,image/png" ${drop} />
    </B.Field>
    <B.FileRows queue={queue} label="Label photos" ${rows} />
    <button type="reset" id="reset-button">Reset</button>
    <button type="submit" id="send-button">Send</button>
  </form>`)}</main>;
}
${render("<App />")}
document.addEventListener("input", (e) => { if (e.target.matches?.("input[type=file]")) { window.calls.events.input += 1; snap("native input"); } });
document.addEventListener("change", (e) => { if (e.target.matches?.("input[type=file]")) { window.calls.events.change += 1; snap("native change"); } });`;

/** A pick as the browser makes it: the batch is put in the input, then `input`, then `change`, both bubbling, in one task. Each entry is [name, type?, options?]. */
const give = (page, files, { only } = {}) => page.evaluate(([list, only]) => {
  const input = document.querySelector("input[type=file]");
  const t = new DataTransfer();
  for (const [name, type, opts] of list) t.items.add(window.mk(name, type, opts));
  input.files = t.files;
  if (only !== "change") input.dispatchEvent(new Event("input", { bubbles: true }));
  if (only !== "input") input.dispatchEvent(new Event("change", { bubbles: true }));
}, [files, only]);
const jpg = (name, opts) => [name, "image/jpeg", opts];

/** The rows, and the whole payload of input.files and of the form's data, beside the payload of the files the test handed over (by tag). */
const reading = (page, expected) => page.evaluate(async (tags) => {
  const input = document.querySelector("input[type=file]");
  const form = document.getElementById("f");
  return {
    rows: [...document.querySelectorAll(".basalt-file-row .basalt-file-row-name")].map((n) => n.textContent),
    entries: await window.payload(window.queue.entries.map((e) => e.file)),
    files: await window.payload(input.files),
    data: await window.payload(new FormData(form).getAll("labels").filter((f) => f.name)),
    expected: await window.payload(tags.map((t) => window.made[t])),
  };
}, expected);
const agree = async (page, expected, message) => {
  const got = await reading(page, expected);
  assert.deepEqual(got.rows, expected, `${message}: the rows`);
  assert.deepEqual(got.entries, got.expected, `${message}: the queue's entries, by name, type and bytes`);
  assert.deepEqual(got.files, got.expected, `${message}: input.files is exactly the files handed over, by name, type and bytes`);
  assert.deepEqual(got.data, got.expected, `${message}: the form's data is exactly the files handed over, by name, type and bytes`);
};
const counts = (page) => page.evaluate(() => { const c = { ...window.calls.events }; window.calls.events = { input: 0, change: 0 }; return c; });

// ---- 2. Parity ----

describe("parity: the rows, input.files and the form's data are one set", () => {
  test("a pick, a second pick, a mixed drop, a refusal of everything, each Remove and clear(): all agree by whole payload, and a Remove or clear sends one change and no input", async () => {
    const { page, errors } = await open(QUEUE());
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg"], "after a pick");
    await give(page, [jpg("c.jpg"), jpg("d.jpg"), jpg("e.jpg")]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg"], "after a second pick (an addition, never a replacement)");
    await give(page, [jpg("f.jpg"), ["g.txt", "text/plain"]]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.jpg"], "after a mixed drop");
    await give(page, [["h.heic", "image/heic"], ["i.txt", "text/plain"]]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.jpg"], "after a refusal of everything");
    await counts(page);
    for (const [name, left] of [["a.jpg", ["b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.jpg"]], ["d.jpg", ["b.jpg", "c.jpg", "e.jpg", "f.jpg"]], ["f.jpg", ["b.jpg", "c.jpg", "e.jpg"]]]) {
      await page.getByRole("button", { name: `Remove ${name}` }).click();
      await settle(page);
      await agree(page, left, `after removing ${name}`);
      assert.deepEqual(await counts(page), { input: 0, change: 1 }, `removing ${name}: one change, no input`);
    }
    await page.evaluate(() => window.queue.clear());
    await settle(page);
    await agree(page, [], "after clear()");
    assert.deepEqual(await counts(page), { input: 0, change: 1 }, "clear(): one change, no input");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("the named case: with a.jpg held, drop b.jpg and a refused c.txt; each bubbling input and change listener, native and React's, runs once and sees exactly a.jpg then b.jpg; onAdd is called once", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => { window.calls.snaps = []; window.calls.add = []; });
    await give(page, [jpg("b.jpg"), ["c.txt", "text/plain"]]);
    await settle(page);
    const snaps = await page.evaluate(async () => Promise.all(window.calls.snaps.map(async (s) => ({ where: s.where, files: await window.payload(s.files), data: await window.payload(s.data) }))));
    const expected = await page.evaluate(() => window.payload([window.made["a.jpg"], window.made["b.jpg"]]));
    assert.deepEqual(snaps.map((s) => s.where).sort(), ["native change", "native input", "react change", "react input"], "each listener once");
    assert.ok(snaps.findIndex((s) => s.where.endsWith("change")) > snaps.findLastIndex((s) => s.where.endsWith("input")), "input before change");
    for (const s of snaps) {
      assert.deepEqual(s.files, expected, `${s.where}: input.files`);
      assert.deepEqual(s.data, expected, `${s.where}: the form's data`);
    }
    assert.deepEqual(await page.evaluate(() => window.calls.add), [["b.jpg"]], "onAdd once, with b.jpg");
    await agree(page, ["a.jpg", "b.jpg"], "afterwards");
    await page.close();
  });

  test("a change with no input before it reconciles; an input with no change after it does not swallow the next pick's change", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")], { only: "change" });
    await settle(page);
    await agree(page, ["a.jpg"], "a change alone");
    await give(page, [jpg("b.jpg")], { only: "input" });
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg"], "an input alone");
    await page.waitForTimeout(20);
    await give(page, [jpg("c.jpg")], { only: "change" });
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg", "c.jpg"], "the next change is read, not taken as a pair");
    await page.close();
  });
});

// ---- 3. The edges of the set ----

describe("the edges of the set", () => {
  test("a pick before hydration: files in the server-rendered input join on mount, unspoken, through the same checks; a refusal on mount shows", async () => {
    const { page } = await open(`
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
${MAKE}
function App() {
  const queue = B.useFileQueue({ noun: ["photo", "photos"], typesLabel: "JPEG or PNG" });
  window.queue = queue;
  return <form id="f"><B.Field label="Label photos" invalid={Boolean(queue.refusal)} error={queue.refusal}><B.FileDrop queue={queue} name="labels" accept="image/jpeg" /></B.Field><B.FileRows queue={queue} label="Label photos" /></form>;
}
const root = document.getElementById("root");
root.innerHTML = renderToString(<App />);
// The reader picks before the script hydrates: the files are in the server's input when React takes it over.
const t = new DataTransfer();
t.items.add(window.mk("early.jpg"));
t.items.add(window.mk("early.txt", "text/plain"));
root.querySelector("input[type=file]").files = t.files;
hydrateRoot(root, <App />);`);
    await settle(page);
    await agree(page, ["early.jpg"], "on mount");
    assert.match(await page.locator(".basalt-field-error").textContent(), /early\.txt/, "a refusal on mount shows");
    await page.waitForTimeout(450);
    assert.match(await page.locator(".basalt-file-drop [role=status]").textContent(), /^\S*early\.txt\S* not added/, "only the refusal is spoken, not the file that joined");
    await page.close();
  });

  test("a change with no files (a canceled chooser) puts the set back and calls nothing", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => { window.calls.add = []; window.calls.remove = []; });
    await give(page, []);
    await settle(page);
    await agree(page, ["a.jpg"], "after an empty change");
    assert.deepEqual(await page.evaluate(() => [window.calls.add, window.calls.remove]), [[], []]);
    await page.close();
  });

  test("required: empty blocks the submit, one file passes, removing the last blocks it again", async () => {
    const { page } = await open(QUEUE({ field: "required" }));
    const valid = () => page.evaluate(() => document.querySelector("input[type=file]").checkValidity());
    assert.equal(await valid(), false);
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    assert.equal(await valid(), true);
    await page.getByRole("button", { name: "Remove a.jpg" }).click();
    await settle(page);
    assert.equal(await valid(), false);
    await page.close();
  });

  for (const [how, opts] of [["by prop", { drop: "disabled={window.off}" }], ["by Field", { field: "disabled={window.off}" }], ["by a fieldset", { wrap: (x) => `<fieldset disabled={window.off}>${x}</fieldset>` }]]) {
    test(`a disabled field (${how}) takes no files, even from a script's change alone; it submits nothing, and its rows stay with their actions off`, async () => {
      const { page } = await open(`window.off = false;\n${QUEUE(opts).replace('createRoot(document.getElementById("root")).render(<App />);', 'const root = createRoot(document.getElementById("root")); root.render(<App />); window.rerender = () => root.render(<App />);')}`);
      await give(page, [jpg("a.jpg")]);
      await settle(page);
      await page.evaluate(() => { window.off = true; window.rerender(); });
      await settle(page);
      await page.evaluate(() => { window.calls.add = []; });
      await give(page, [jpg("b.jpg")], { only: "change" });
      await settle(page);
      assert.deepEqual(await page.evaluate(() => window.calls.add), [], "onAdd is not called: no transport starts from a disabled field");
      assert.deepEqual(await page.evaluate(() => window.queue.entries.map((e) => e.file.name)), ["a.jpg"], "the set is as it was");
      assert.deepEqual(await page.evaluate(() => [...document.querySelector("input[type=file]").files].map((f) => f.name)), ["a.jpg"], "the input holds the set");
      const remove = page.locator(".basalt-file-row-remove").first();
      assert.ok(await remove.evaluate((el) => el.disabled || el.getAttribute("aria-disabled") === "true"), "Remove is off");
      assert.equal(await page.locator(".basalt-file-drop").getAttribute("data-disabled"), "");
      assert.equal(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("labels").filter((f) => f.name).length), 0, "a disabled control submits nothing");
      await page.close();
    });
  }

  test("a canceled reset changes nothing; a reset empties the set once, calls onRemove once with every entry, and leaves zero rows and an empty form", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    await page.evaluate(() => { window.cancelReset = true; document.getElementById("f").reset(); });
    await page.waitForTimeout(30);
    await agree(page, ["a.jpg", "b.jpg"], "after a canceled reset");
    await page.evaluate(() => { window.cancelReset = false; window.calls.remove = []; });
    await page.locator("#reset-button").click();
    await page.waitForTimeout(30);
    await agree(page, [], "after a reset (the browser's empty-name placeholder is not a file)");
    assert.deepEqual(await page.evaluate(() => window.calls.remove), [[["a.jpg", "b.jpg"], "reset"]]);
    await page.close();
  });

  for (const [when, run] of [["in the same task", "now"], ["in a microtask", "microtask"]]) {
    test(`a reset then a Remove ${when}: the form never holds a file with no row; onRemove hears the reset once with both entries`, async () => {
      const { page } = await open(QUEUE());
      await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
      await settle(page);
      await page.evaluate(async (run) => {
        window.calls.remove = [];
        const id = window.queue.entries[0].id;
        document.getElementById("f").reset();
        // Remove is the first call after the reset (it must settle the reset itself), then an update.
        const remove = () => { window.queue.remove(id); window.updated = window.queue.update(id, { state: "sent" }); };
        if (run === "now") remove(); else await Promise.resolve().then(remove);
      }, run);
      await page.waitForTimeout(30);
      await agree(page, [], "after the reset and the Remove");
      assert.deepEqual(await page.evaluate(() => window.calls.remove), [[["a.jpg", "b.jpg"], "reset"]], "one reset callback, with both original entries");
      assert.equal(await page.evaluate(() => window.updated), false, "an update after the reset returns false");
      await page.close();
    });
  }

  test("two resets in one task, the second canceled: the first still empties the set", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => {
      const form = document.getElementById("f");
      form.reset();
      window.cancelReset = true;
      form.reset();
      window.cancelReset = false;
    });
    await page.waitForTimeout(30);
    await agree(page, [], "after the first reset");
    await page.close();
  });

  test("a named zero-byte file is a file: it is kept through the form's data", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("empty.jpg", { size: 0 })]);
    await settle(page);
    await agree(page, ["empty.jpg"], "a zero-byte file");
    await page.close();
  });

  test("a reset followed at once by a pick joins an empty set, never the old one", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => {
      document.getElementById("f").reset();
      const input = document.querySelector("input[type=file]");
      const t = new DataTransfer();
      t.items.add(window.mk("b.jpg"));
      input.files = t.files;
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle(page);
    await agree(page, ["b.jpg"], "the pick after the reset");
    await page.close();
  });

  test("update after a remove and after a reset returns false and does nothing", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    const ids = await page.evaluate(() => window.queue.entries.map((e) => e.id));
    await page.getByRole("button", { name: "Remove a.jpg" }).click();
    await settle(page);
    assert.equal(await page.evaluate((id) => window.queue.update(id, { state: "sent" }), ids[0]), false);
    await page.locator("#reset-button").click();
    await page.waitForTimeout(30);
    assert.equal(await page.evaluate((id) => window.queue.update(id, { state: "sent" }), ids[1]), false);
    assert.equal(await page.locator(".basalt-file-row").count(), 0);
    await page.close();
  });

  test("a write that fails once publishes nothing: the pick adds no row, onAdd is not called, and the input keeps the set", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => {
      const input = document.querySelector("input[type=file]");
      const t = new DataTransfer();
      t.items.add(window.mk("b.jpg"));
      input.files = t.files;
      const Real = window.DataTransfer;
      let once = true;
      window.DataTransfer = function () { if (once) { once = false; throw new Error("no"); } return new Real(); };
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      window.DataTransfer = Real;
    });
    await settle(page);
    await agree(page, ["a.jpg"], "after a failed write");
    assert.equal(await page.evaluate(() => window.calls.add.length), 1, "onAdd was not called for b.jpg");
    await page.close();
  });

  test("a write that keeps failing empties both: no row and no file, and the app hears one reset with the set", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => {
      window.calls.remove = [];
      const input = document.querySelector("input[type=file]");
      const t = new DataTransfer();
      t.items.add(window.mk("b.jpg"));
      input.files = t.files;
      const Real = window.DataTransfer;
      window.DataTransfer = function () { throw new Error("no"); };
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      window.DataTransfer = Real;
    });
    await settle(page);
    await agree(page, [], "after a write that kept failing");
    assert.deepEqual(await page.evaluate(() => window.calls.remove), [[["a.jpg"], "reset"]]);
    await page.close();
  });

  test("an input whose setter ignores the restore never submits a duplicate's other bytes under the held row", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => {
      const input = document.querySelector("input[type=file]");
      const t = new DataTransfer();
      // The same name, type, size and time as the held a.jpg, other bytes.
      const held = window.made["a.jpg"];
      t.items.add(window.mk("a.jpg", "image/jpeg", { size: held.size, tag: "other" }));
      input.files = t.files;
      const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files");
      Object.defineProperty(input, "files", { configurable: true, get() { return proto.get.call(this); }, set() {} });
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
    });
    await settle(page);
    const got = await page.evaluate(async () => ({
      rows: window.queue.entries.map((e) => e.file.name),
      data: await window.payload(new FormData(document.getElementById("f")).getAll("labels").filter((f) => f.name)),
      held: await window.payload([window.made["a.jpg"]]),
      other: await window.payload([window.made.other]),
    }));
    assert.ok(!got.data.includes(got.other[0]), "the refused duplicate's bytes are never submitted");
    // Whatever the input holds is what the rows say: the held a.jpg with its own bytes, or (the setter refusing every write) nothing at all.
    assert.deepEqual(got.data, got.rows.length ? got.held : []);
    await page.close();
  });
});

// ---- The binding: the form and the surface it follows, and a memoized surface ----

describe("the binding", () => {
  test("a form attribute that changes is followed: the new form's reset empties the set; the old form's does nothing", async () => {
    const { page } = await open(`${MAKE}
function App() {
  const queue = B.useFileQueue();
  window.queue = queue;
  const [owner, setOwner] = React.useState("fa");
  window.setOwner = setOwner;
  return <div><form id="fa" /><form id="fb" /><B.Field label="Photos"><B.FileDrop queue={queue} name="labels" form={owner} /></B.Field><B.FileRows queue={queue} label="Photos" /></div>;
}
${render("<App />")}`);
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => window.setOwner("fb"));
    await settle(page);
    await page.evaluate(() => document.getElementById("fa").reset());
    await page.waitForTimeout(30);
    assert.equal(await page.locator(".basalt-file-row").count(), 1, "the old form's reset does nothing");
    await page.evaluate(() => document.getElementById("fb").reset());
    await page.waitForTimeout(30);
    assert.equal(await page.locator(".basalt-file-row").count(), 0, "the input's form's reset empties the set");
    assert.equal(await page.evaluate(() => document.querySelector("input[type=file]").files.length), 0);
    await page.close();
  });

  test("a second surface on one queue is ignored and publishes nothing: the first keeps its own accept and its enabled state", async () => {
    const { page } = await open(`${MAKE}
function App() {
  const queue = B.useFileQueue();
  window.queue = queue;
  return <form id="f"><B.Field label="Photos"><B.FileDrop queue={queue} name="labels" accept="image/jpeg" /></B.Field><B.Field label="Scans"><B.FileDrop queue={queue} name="scans" accept="application/pdf" disabled /></B.Field><B.FileRows queue={queue} label="Photos" /></form>;
}
${render("<App />")}`);
    await settle(page);
    assert.equal(await page.locator(".basalt-file-drop").count(), 1, "the second surface renders nothing");
    await give(page, [jpg("a.jpg"), ["b.pdf", "application/pdf"]]);
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.queue.entries.map((e) => e.file.name)), ["a.jpg"], "the first surface's accept is the one checked");
    assert.equal(await page.locator(".basalt-file-row-remove").first().evaluate((el) => el.disabled || el.getAttribute("aria-disabled") === "true"), false, "the ignored surface's disabled state is not published");
    await page.close();
  });

  test("a memoized surface whose parent changes only the limit draws the new availability", async () => {
    const { page } = await open(`${MAKE}
const Drop = React.memo(function Drop({ queue }) { return <B.Field label="Photos"><B.FileDrop queue={queue} name="labels" /></B.Field>; });
function App() {
  const [max, setMax] = React.useState(2);
  window.setMax = setMax;
  const queue = B.useFileQueue({ maxFiles: max });
  window.queue = queue;
  return <form id="f"><Drop queue={queue} /></form>;
}
${render("<App />")}`);
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    assert.equal(await page.locator(".basalt-file-drop").getAttribute("data-full"), null);
    await page.evaluate(() => window.setMax(1));
    await settle(page);
    assert.equal(await page.locator(".basalt-file-drop").getAttribute("data-full"), "", "the memoized surface is full now");
    await page.close();
  });
});

// ---- 4. Drops and the page guard ----

const tempFiles = (names) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-h3-drop-"));
  return names.map((name) => { const file = path.join(dir, name); fs.writeFileSync(file, `${name} bytes`); return file; });
};
/** A trusted drag through Chromium's input domain: enter and over (the look is read there), then a drop unless `hold`. */
const dropAt = async (page, selector, names, { kind = "drop", hold = false } = {}) => {
  const box = await page.locator(selector).boundingBox();
  const at = { x: box.x + box.width / 3, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const data = kind === "text" ? { items: [{ mimeType: "text/plain", data: "a seed" }], dragOperationsMask: 1 } : { items: [], files: tempFiles(names), dragOperationsMask: 1 };
  await cdp.send("Input.dispatchDragEvent", { type: "dragEnter", ...at, data });
  await cdp.send("Input.dispatchDragEvent", { type: "dragOver", ...at, data });
  const during = await page.locator(".basalt-file-drop").first().getAttribute("data-drag").catch(() => null);
  if (!hold) await cdp.send("Input.dispatchDragEvent", { type: "drop", ...at, data });
  await settle(page);
  return during;
};

describe("drops and the page guard", () => {
  test("accept is applied to a drop: a refused type never joins and is named in the error seat", async () => {
    const { page } = await open(QUEUE());
    assert.equal(await dropAt(page, ".basalt-file-drop", ["a.jpg", "notes.txt"]), "");
    const got = await page.evaluate(async () => ({ rows: window.queue.entries.map((e) => e.file.name), data: new FormData(document.getElementById("f")).getAll("labels").filter((f) => f.name).map((f) => f.name) }));
    assert.deepEqual(got, { rows: ["a.jpg"], data: ["a.jpg"] });
    assert.match(await page.locator(".basalt-field-error").textContent(), /notes\.txt/);
    await page.close();
  });

  test("a text drag draws no drag state", async () => {
    const { page } = await open(QUEUE());
    assert.equal(await dropAt(page, ".basalt-file-drop", [], { kind: "text" }), null);
    await page.close();
  });

  for (const [what, opts, preload] of [["disabled", { drop: "disabled" }, false], ["full", { options: "maxFiles: 1" }, true]]) {
    test(`a drop on a ${what} surface adds nothing, fires no change and does not navigate`, async () => {
      const { page } = await open(QUEUE(opts));
      if (preload) { await give(page, [jpg("held.jpg")]); await settle(page); }
      await counts(page);
      const url = page.url();
      assert.equal(await dropAt(page, ".basalt-file-drop", ["a.jpg"]), null, "no drag look");
      assert.equal(page.url(), url, "the page did not navigate");
      assert.equal((await counts(page)).change, 0, "no change fired");
      assert.deepEqual(await page.evaluate(() => window.queue.entries.map((e) => e.file.name)), preload ? ["held.jpg"] : []);
      await page.close();
    });
  }

  const GUARD = (surfaces) => `
function App() {
  const a = B.useFileQueue(); const b = B.useFileQueue();
  const [shown, setShown] = React.useState(${surfaces});
  window.setShown = setShown;
  return <div>
    <div id="miss" style={{ height: 120 }}>Beside the surface</div>
    {shown >= 1 ? <B.Field label="A"><B.FileDrop queue={a} /></B.Field> : null}
    {shown >= 2 ? <B.Field label="B"><B.FileDrop queue={b} /></B.Field> : null}
    <input type="file" id="other" aria-label="Another file input" />
    <fieldset disabled><input type="file" id="off" aria-label="A file input in a disabled fieldset" /></fieldset>
    <div id="target" style={{ height: 80 }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); window.dropped = true; }}>Another drop target</div>
    <textarea id="text" aria-label="Notes" />
  </div>;
}
${render("<App />")}
window.addEventListener("dragover", (e) => { window.effect = e.dataTransfer.dropEffect; window.prevented = e.defaultPrevented; });`;
  const overWith = async (page, selector) => { await page.evaluate(() => { window.prevented = undefined; window.effect = undefined; }); await dropAt(page, selector, ["a.jpg"], { hold: true }); return page.evaluate(() => [window.prevented, window.effect]); };

  test("a miss with real files is prevented while a surface is mounted, with dropEffect none, and not after the last one unmounts", async () => {
    const { page } = await open(GUARD(2));
    const url = page.url();
    assert.deepEqual(await overWith(page, "#miss"), [true, "none"], "the guard's dragover says no drop");
    await dropAt(page, "#miss", ["a.jpg"]);
    assert.equal(page.url(), url, "a miss does not open the file");
    await page.evaluate(() => window.setShown(1));
    await settle(page);
    assert.deepEqual(await overWith(page, "#miss"), [true, "none"], "still guarded with one surface");
    await page.evaluate(() => window.setShown(0));
    await settle(page);
    assert.notEqual((await overWith(page, "#miss"))[0], true, "with no surface the page is not guarded");
    await page.close();
  });

  test("an input in a disabled fieldset is guarded; another enabled file input, another drop target and a text drag still work", async () => {
    const { page } = await open(GUARD(2));
    assert.deepEqual(await overWith(page, "#off"), [true, "none"], "an effectively disabled input is not the browser's drop target");
    await dropAt(page, "#other", ["b.jpg"]);
    assert.deepEqual(await page.evaluate(() => [...document.getElementById("other").files].map((f) => f.name)), ["b.jpg"], "another file input takes its drop");
    await dropAt(page, "#target", ["c.jpg"]);
    assert.equal(await page.evaluate(() => window.dropped), true, "another drop target handles its drop");
    await page.evaluate(() => { window.effect = undefined; window.prevented = undefined; });
    await dropAt(page, "#text", [], { kind: "text", hold: true });
    assert.notEqual(await page.evaluate(() => window.prevented), true, "a text drag is never touched");
    await page.close();
  });

  test("guardPage={false} adds no guard: a miss with real files is not prevented", async () => {
    const { page } = await open(`${QUEUE({ drop: "guardPage={false}" }).replace('<button type="reset"', '<div id="miss" style={{ height: 60 }}>Beside</div><button type="reset"')}\nwindow.addEventListener("dragover", (e) => { window.prevented = e.defaultPrevented; });`);
    await dropAt(page, "#miss", ["a.jpg"], { hold: true });
    assert.notEqual(await page.evaluate(() => window.prevented), true);
    await page.close();
  });

  test("a folder dropped on the surface: the test records what Chromium hands the input (for BACKLOG.md)", async () => {
    const { page } = await open(QUEUE());
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-h3-folder-"));
    fs.writeFileSync(path.join(dir, "inside.jpg"), "x");
    const box = await page.locator(".basalt-file-drop").boundingBox();
    const cdp = await page.context().newCDPSession(page);
    const data = { items: [], files: [dir], dragOperationsMask: 1 };
    const at = { x: box.x + 20, y: box.y + 20 };
    for (const type of ["dragEnter", "dragOver", "drop"]) await cdp.send("Input.dispatchDragEvent", { type, ...at, data });
    await settle(page);
    console.log(`a folder dropped on FileDrop: ${JSON.stringify(await page.evaluate(() => ({ rows: window.queue.entries.map((e) => e.file.name), files: [...document.querySelector("input[type=file]").files].map((f) => f.name) })))}`);
    await page.close();
  });
});

// ---- 5. Focus and speech ----

describe("focus and speech", () => {
  test("Remove focuses the row that takes its place, else the previous row's, else the input", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg"), jpg("b.jpg"), jpg("c.jpg")]);
    await settle(page);
    await page.getByRole("button", { name: "Remove b.jpg" }).click();
    await settle(page);
    assert.equal(await active(page), "Remove c.jpg", "the middle: the row that takes its place");
    await page.getByRole("button", { name: "Remove c.jpg" }).click();
    await settle(page);
    assert.equal(await active(page), "Remove a.jpg", "the last: the previous row");
    await page.getByRole("button", { name: "Remove a.jpg" }).click();
    await settle(page);
    assert.equal(await active(page), "the input", "the only one: the input");
    await page.close();
  });

  test("Retry lands on its row's Remove, the entry waits with no error, onRetry has it; a background finish moves nothing", async () => {
    const { page } = await open(QUEUE({ options: 'initialState: "waiting"', rows: "onRetry={(e) => { window.retried = [e.file.name, e.state, e.error ?? null]; }}" }));
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    await page.evaluate(() => { const [a, b] = window.queue.entries; window.queue.update(a.id, { state: "failed", error: "the connection dropped" }); window.queue.update(b.id, { state: "sending", progress: 40 }); });
    await settle(page);
    await page.getByRole("button", { name: "Retry a.jpg" }).click();
    await settle(page);
    assert.equal(await active(page), "Remove a.jpg");
    assert.deepEqual(await page.evaluate(() => window.retried), ["a.jpg", "waiting", null], "onRetry has the entry, waiting, with no error");
    await page.evaluate(() => { const b = window.queue.entries[1]; window.queue.update(b.id, { state: "sent" }); });
    await settle(page);
    assert.equal(await active(page), "Remove a.jpg", "a send finishing in the background moves nothing");
    await page.close();
  });

  const said = (page) => page.evaluate(() => document.querySelector(".basalt-file-drop [role=status]").textContent);
  /** Every text the live region shows, in order, from now on. */
  const listen = (page) => page.evaluate(() => {
    window.lines = [];
    const region = document.querySelector(".basalt-file-drop [role=status]");
    new MutationObserver(() => window.lines.push(region.textContent)).observe(region, { childList: true, characterData: true, subtree: true });
  });

  test("one role=status a surface, and each default line", async () => {
    const { page } = await open(QUEUE({ options: 'initialState: "waiting", maxFiles: 3, maxSize: 1000' }));
    assert.equal(await page.locator(".basalt-file-drop [role=status]").count(), 1);
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await page.waitForTimeout(450);
    assert.equal(await said(page), "Added 2 photos.");
    await give(page, [jpg("c.jpg"), jpg("big.jpg", { size: 5000 })]);
    await page.waitForTimeout(450);
    assert.equal(await said(page), "Added \u2068c.jpg\u2069. The limit of 3 is reached. \u2068big.jpg\u2069 not added: it is over 1 kB.");
    await page.getByRole("button", { name: "Remove c.jpg" }).click();
    await page.waitForTimeout(450);
    assert.equal(await said(page), "Removed \u2068c.jpg\u2069. 2 photos left.");
    await page.evaluate(() => { const [a, b] = window.queue.entries; window.queue.update(a.id, { state: "sending", progress: 50 }); window.queue.update(b.id, { state: "sent" }); });
    await page.waitForTimeout(450);
    assert.ok(!/%/.test(await said(page)), "no percentage is spoken");
    await page.evaluate(() => { const [a] = window.queue.entries; window.queue.update(a.id, { state: "sent" }); });
    await page.waitForTimeout(450);
    assert.equal(await said(page), "All 2 photos sent.");
    await page.locator("#reset-button").click();
    await page.waitForTimeout(450);
    assert.equal(await said(page), "Removed all 2 photos.");
    await page.close();
  });

  test("the same refusal twice is said twice: the region empties and fills again", async () => {
    const { page } = await open(QUEUE());
    await listen(page);
    for (let i = 0; i < 2; i++) {
      await give(page, [["x.txt", "text/plain"]]);
      await page.waitForTimeout(450);
    }
    const lines = await page.evaluate(() => window.lines.filter((l, i, all) => i === 0 || l !== all[i - 1]));
    assert.equal(lines.filter((l) => /x\.txt/.test(l)).length, 2, `the refusal filled the region twice (${JSON.stringify(lines)})`);
    assert.ok(lines.includes(""), "the region was emptied between the two");
    await page.close();
  });

  test("a delayed live region loses nothing: a failure not yet shown is said with the Remove that follows it", async () => {
    const { page } = await open(QUEUE({ options: 'initialState: "waiting"' }), { ...DESKTOP, clock: true });
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await page.clock.runFor(450);
    await page.evaluate(() => window.queue.update(window.queue.entries[0].id, { state: "failed", error: "the connection dropped" }));
    // The region's own timer has not run (time is frozen) while real time passes the old 400ms window; then a Remove comes.
    await page.waitForTimeout(600);
    await page.evaluate(() => window.queue.remove(window.queue.entries[1].id));
    await page.clock.runFor(450);
    const line = await said(page);
    assert.match(line, /a\.jpg.*wasn’t sent: the connection dropped/, `the failure is said (${line})`);
    assert.match(line, /Removed .*b\.jpg/, "and the removal");
    assert.ok(line.indexOf("wasn’t sent") < line.indexOf("Removed"), "failures first");
    await page.close();
  });

  for (const theme of ["dark", "light"]) {
    test(`while full, axe finds nothing, and the input is described by the caller's id, then the full words, then the field's hint or error (${theme})`, async () => {
      const { page } = await open(QUEUE({ options: "maxFiles: 1", drop: 'aria-describedby="own"' }).replace('<button type="reset"', '<p id="own">Photos are kept for 30 days.</p><button type="reset"'), DESKTOP, theme);
      await give(page, [jpg("a.jpg")]);
      await settle(page);
      assert.equal(await page.locator("input[type=file]").getAttribute("aria-disabled"), "true");
      const describe = () => page.locator("input[type=file]").evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? `(missing ${id})`));
      let words = await describe();
      assert.equal(words[0], "Photos are kept for 30 days.", "the caller's own id first");
      assert.match(words[1], /^1 photo added\. Remove one to add another\.$/, "then the full words");
      assert.ok(words.slice(2).some((w) => /JPEG or PNG/.test(w)), "then the hint");
      assert.deepEqual(await axe(page), [], "full");
      // Full with an error showing: a pick refused by the limit puts the sentence in the error seat.
      await give(page, [jpg("b.jpg")], { only: "change" });
      await settle(page);
      words = await describe();
      assert.match(words[1], /^1 photo added/);
      assert.ok(words.slice(2).some((w) => /not added/.test(w)), "then the error");
      assert.deepEqual(await axe(page), [], "full with an error");
      await page.close();
    });
  }

  test("while full a press, the label, Enter and Space open no chooser, and the input keeps its tab stop; not full, Enter opens it", async () => {
    const { page } = await open(QUEUE({ options: "maxFiles: 1" }));
    let choosers = 0;
    page.on("filechooser", () => { choosers += 1; });
    await page.locator("input[type=file]").focus();
    await page.keyboard.press("Enter");
    await page.waitForTimeout(200);
    assert.equal(choosers, 1, "the control: not full, Enter opens the chooser");
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    choosers = 0;
    await page.locator("input[type=file]").focus();
    for (const key of ["Enter", "Space"]) await page.keyboard.press(key);
    // The input is aria-disabled while full (file-drop.tsx), so Playwright, which retargets a label to its control, would refuse the press: force it, since the press doing nothing is what this test checks.
    await page.locator(".basalt-field-label").click({ force: true });
    await page.locator(".basalt-file-drop").click({ position: { x: 30, y: 30 } });
    await page.waitForTimeout(200);
    assert.equal(choosers, 0, "no chooser while full");
    assert.equal(await page.locator("input[type=file]").evaluate((el) => el.tabIndex >= 0 && !el.disabled), true);
    await page.close();
  });

  test("after a refusal and a Remove, the input is still aria-invalid and the form still submits; the submit clears the refusal", async () => {
    const { page } = await open(QUEUE({ formAttrs: "onSubmit={(e) => { e.preventDefault(); window.submitted = true; }}" }));
    await give(page, [jpg("a.jpg"), jpg("b.jpg"), ["c.txt", "text/plain"]]);
    await settle(page);
    await page.getByRole("button", { name: "Remove a.jpg" }).click();
    await settle(page);
    assert.equal(await page.locator("input[type=file]").getAttribute("aria-invalid"), "true", "a Remove leaves the refusal");
    await page.locator("#send-button").click();
    await settle(page);
    assert.equal(await page.evaluate(() => window.submitted), true);
    assert.equal(await page.locator(".basalt-field-error").count(), 0, "the submit clears the refusal");
    await page.close();
  });
});

// ---- 6. The look ----

const STATES = `${MAKE}
function Cell({ queue, off }) { return <B.Field label="Label photos" disabled={off} invalid={Boolean(queue.refusal)} error={queue.refusal}><B.FileDrop queue={queue} accept="image/jpeg" /></B.Field>; }
function App() {
  const q = [B.useFileQueue(), B.useFileQueue(), B.useFileQueue({ maxFiles: 1 }), B.useFileQueue()];
  window.q = q;
  return <div>{q.map((queue, i) => <div key={i} id={"c" + i}><Cell queue={queue} off={i === 3} /></div>)}</div>;
}
${render("<App />")}`;
const SURFACES = `function App() { const q = B.useFileQueue(); return <div><B.Field label="A"><B.FileDrop queue={q} /></B.Field><B.Field label="B"><B.FileInput /></B.Field><B.Field label="C" invalid error="Choose a JPEG."><B.FileInput /></B.Field></div>; } ${render("<App />")}`;
const edgeOf = (page, locator) => locator.evaluate((el) => getComputedStyle(el).boxShadow);

describe("the look", () => {
  test("the surface is one height at rest, under a drag, refused, full and disabled: its padding and its centred cell (74 with today's line heights)", async () => {
    const { page } = await open(STATES);
    await page.evaluate(() => {
      const put = (cell, names) => { const input = document.querySelector(`#${cell} input`); const t = new DataTransfer(); for (const n of names) t.items.add(window.mk(n, n.endsWith(".jpg") ? "image/jpeg" : "text/plain")); input.files = t.files; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); };
      put("c1", ["x.txt"]);
      put("c2", ["a.jpg"]);
      document.querySelector("#c0 .basalt-file-drop").setAttribute("data-drag", "");
    });
    await settle(page);
    const heights = await page.evaluate(() => [...document.querySelectorAll(".basalt-file-drop")].map((el) => el.getBoundingClientRect().height));
    assert.ok(heights.every((h) => Math.abs(h - heights[0]) < 0.01), `one height: ${heights}`);
    const byContent = await page.evaluate(() => { const s = getComputedStyle(document.documentElement); const v = (n) => parseFloat(s.getPropertyValue(n)); return 2 * v("--basalt-space-5") + v("--basalt-text-sm-line-height") + v("--basalt-text-xs-line-height"); });
    // The owner's picks (29 Nov, take B): space-5 block padding round the centred cell, as tall as its two lines (74 with today's line heights).
    assert.equal(heights[0], byContent, "its height is its padding and its centred cell");
    assert.equal(await page.locator("#c2 .basalt-file-drop").evaluate((el) => getComputedStyle(el).cursor), "not-allowed", "a full surface computes not-allowed");
    await page.close();
  });

  for (const options of [DESKTOP, PHONE]) {
    test(`a row is 56, one height attached, waiting, sending and sent; the close and kind glyphs are the same distance from the row's ends (${options === PHONE ? "at 44" : "at 28"})`, async () => {
      const { page } = await open(QUEUE({ options: 'initialState: "waiting"' }), options);
      await give(page, [jpg("a.jpg"), jpg("b.jpg"), jpg("c.jpg"), jpg("d.jpg")]);
      await settle(page);
      await page.evaluate(() => { const [a, b, c] = window.queue.entries; window.queue.update(a.id, { state: "attached" }); window.queue.update(b.id, { state: "sending", progress: 30 }); window.queue.update(c.id, { state: "sent" }); });
      await settle(page);
      const rows = await page.evaluate(() => [...document.querySelectorAll(".basalt-file-row")].map((row) => {
        const r = row.getBoundingClientRect();
        const kind = row.querySelector(".basalt-file-row-seat .basalt-icon").getBoundingClientRect();
        const close = row.querySelector(".basalt-file-row-remove .basalt-icon").getBoundingClientRect();
        return { h: r.height, start: kind.left - r.left, end: r.right - close.right, button: row.querySelector(".basalt-file-row-remove").getBoundingClientRect().height };
      }));
      for (const row of rows) {
        assert.equal(row.h, 56, "56, its hairline inside");
        assert.ok(Math.abs(row.start - row.end) < 0.5, `the kind glyph's start (${row.start}) and the close glyph's end (${row.end}) match at ${row.button}`);
      }
      if (options === PHONE) assert.ok(rows[0].button >= 44, "touch actions are 44");
      await page.close();
    });
  }

  for (const [name, options, spacing] of [["390", PHONE, false], ["320", NARROW, false], ["320 with enlarged text spacing", NARROW, true]]) {
    test(`at ${name} nothing scrolls sideways, touch actions are at least 44 by 44, and a sending row keeps "Sending" beside the size with the track and value together, clear of Remove`, async () => {
      const { page } = await open(QUEUE({ options: 'initialState: "waiting"', rows: "onRetry={() => {}}" }), options);
      if (spacing) await page.addStyleTag({ content: "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } p { margin-block-end: 2em !important; }" });
      await give(page, [jpg("red-russian-kale-front-and-back-of-the-2026-harvest-packet.jpg"), jpg("b.jpg")]);
      await settle(page);
      await page.evaluate(() => { const [a, b] = window.queue.entries; window.queue.update(a.id, { state: "failed", error: "the connection dropped before the last part arrived" }); window.queue.update(b.id, { state: "sending", progress: 30 }); });
      await settle(page);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), "nothing scrolls sideways");
      for (const box of await page.locator(".basalt-file-row button").evaluateAll((els) => els.map((el) => el.getBoundingClientRect()))) assert.ok(box.width >= 44 && box.height >= 44, `a ${box.width} by ${box.height} action`);
      const at = await page.evaluate(() => {
        const row = document.querySelectorAll(".basalt-file-row")[1];
        const r = (s) => row.querySelector(s).getBoundingClientRect();
        return { size: r(".basalt-file-row-size"), word: r(".basalt-file-row-state"), track: r(".basalt-progress-track"), value: r(".basalt-progress-value"), remove: r(".basalt-file-row-remove") };
      });
      assert.ok(Math.abs(at.word.top - at.size.top) < 1, "Sending stays on the size's line");
      assert.ok(Math.abs((at.track.top + at.track.bottom) / 2 - (at.value.top + at.value.bottom) / 2) < 2, "the value is on the track's line");
      assert.ok(at.track.width >= 64 - 0.5, "the track keeps space-16");
      assert.ok(at.value.right <= at.remove.left, "clear of Remove");
      await page.close();
    });
  }

  // The owner's picks (29 Nov, V1) replaced H3's 2px primary drag edge with the quiet dash: this test holds the new look (named in the PR).
  test("under a drag the hairline is transparent, the wash is the fill and the dash ring shows (1px, size-drop-dash on size-drop-dash-gap, the resting edge's ink), on FileDrop and FileInput, invalid or not", async () => {
    const { page } = await open(SURFACES);
    const edgeInk = await computed(page, "var(--basalt-border-field)");
    const boxes = page.locator(".basalt-file-input");
    for (let i = 0; i < 3; i++) {
      await boxes.nth(i).evaluate((el) => el.setAttribute("data-drag", ""));
      await settle(page);
      const got = await boxes.nth(i).evaluate((el) => {
        const ring = el.querySelector(":scope > .basalt-drop-ring");
        const edge = ring?.querySelector("rect");
        const cs = edge ? getComputedStyle(edge) : null;
        return { shadow: getComputedStyle(el).boxShadow, ring: ring ? getComputedStyle(ring).opacity : null, stroke: cs?.stroke, width: cs?.strokeWidth, dash: cs?.strokeDasharray, fill: cs?.fill };
      });
      assert.match(got.shadow, /rgba\(0, 0, 0, 0\) 0px 0px 0px 1px inset/, `box ${i}: the hairline is transparent (${got.shadow})`);
      assert.equal(got.ring, "1", `box ${i}: the ring shows`);
      assert.equal(got.width, "1px");
      assert.equal(got.dash, "4px, 3px");
      assert.equal(got.fill, "none");
      if (i < 2) assert.equal(got.stroke, edgeInk, `box ${i}: the dash is the resting edge's ink`);
    }
    await page.close();
  });

  test("the drag edge is a 2px dashed border with no shift and no ring in forced colours, on FileDrop and FileInput", async () => {
    const { page } = await open(SURFACES, { ...DESKTOP, forcedColors: "active" });
    const boxes = page.locator(".basalt-file-input");
    for (let i = 0; i < 2; i++) {
      const content = () => boxes.nth(i).locator(i === 0 ? ".basalt-file-drop-face" : ".basalt-icon").first().boundingBox();
      const before = await content();
      await boxes.nth(i).evaluate((el) => el.setAttribute("data-drag", ""));
      await settle(page);
      assert.equal(await boxes.nth(i).evaluate((el) => getComputedStyle(el).borderTopWidth), "2px");
      assert.equal(await boxes.nth(i).evaluate((el) => getComputedStyle(el).borderTopStyle), "dashed");
      assert.equal(await boxes.nth(i).evaluate((el) => getComputedStyle(el.querySelector(":scope > .basalt-drop-ring")).display), "none", "no ring");
      const after = await content();
      assert.ok(Math.abs(after.x - before.x) < 0.01 && Math.abs(after.y - before.y) < 0.01, `box ${i}: nothing moves`);
    }
    await page.close();
  });

  test("under more contrast: the resting edge is secondary ink, the hover edge primary, the press edge primary", async () => {
    const { page } = await open(SURFACES, { ...DESKTOP, contrast: "more" });
    const [secondary, primary] = [await computed(page, "var(--basalt-text-secondary)"), await computed(page, "var(--basalt-text-primary)")];
    const drop = page.locator(".basalt-file-drop");
    assert.ok((await edgeOf(page, drop)).startsWith(secondary), `rest: ${await edgeOf(page, drop)}`);
    const box = await drop.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await settle(page);
    assert.ok((await edgeOf(page, drop)).startsWith(primary), `hover: ${await edgeOf(page, drop)}`);
    await page.mouse.down();
    assert.ok((await edgeOf(page, drop)).startsWith(primary), `press: ${await edgeOf(page, drop)}`);
    await page.mouse.up();
    await page.close();
  });

  test("under a palette with a hover hook of its own, a full surface draws no hover edge; an open one draws the palette's", async () => {
    const { page } = await open(`${MAKE}
function App() {
  const open = B.useFileQueue(); const full = B.useFileQueue({ maxFiles: 1 });
  return <div data-palette="test" style={{ "--basalt-field-edge": "rgb(10, 20, 30)", "--basalt-field-edge-hover": "rgb(200, 10, 10)" }}>
    <div id="open"><B.Field label="Open"><B.FileDrop queue={open} /></B.Field></div>
    <div id="full"><B.Field label="Full"><B.FileDrop queue={full} /></B.Field></div>
  </div>;
}
${render("<App />")}`);
    await page.evaluate(() => { const input = document.querySelector("#full input"); const t = new DataTransfer(); t.items.add(window.mk("a.jpg")); input.files = t.files; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); });
    await settle(page);
    for (const [cell, want] of [["#open", "rgb(200, 10, 10)"], ["#full", "rgb(10, 20, 30)"]]) {
      const drop = page.locator(`${cell} .basalt-file-drop`);
      const box = await drop.boundingBox();
      await page.mouse.move(box.x + 20, box.y + 20);
      await settle(page);
      assert.ok((await edgeOf(page, drop)).startsWith(want), `${cell}: ${await edgeOf(page, drop)}`);
    }
    await page.close();
  });

  test("right to left with a mixed-direction name and a size: the name reads the same in its line and in its open plate (the plate's words are a <bdi>)", async () => {
    const { page } = await open(QUEUE({ wrap: (x) => `<div dir="rtl" style={{ width: 300 }}>${x}</div>` }));
    await give(page, [jpg("תווית-עגבנייה-long-packet-name-2026-harvest.jpg")]);
    await settle(page);
    const name = page.locator(".basalt-file-row-name").first();
    assert.equal(await name.evaluate((el) => el.firstElementChild?.localName), "bdi");
    assert.equal(await page.locator(".basalt-file-row-size bdi").count(), 1, "the size is isolated");
    await name.hover();
    await page.waitForSelector(".basalt-peek[data-kind=text][data-open] .basalt-peek-name", { timeout: 3000 });
    assert.equal(await page.locator(".basalt-peek .basalt-peek-name").evaluate((el) => el.localName), "bdi");
    assert.equal(await page.locator(".basalt-peek .basalt-peek-name").textContent(), await name.textContent());
    await page.close();
  });

  test("a touch hold opens a cut name's plate", async () => {
    const { page } = await open(QUEUE(), PHONE);
    await give(page, [jpg("red-russian-kale-front-and-back-of-the-2026-harvest-packet-label-scan.jpg")]);
    await settle(page);
    const box = await page.locator(".basalt-file-row-name").first().boundingBox();
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: box.x + 10, y: box.y + box.height / 2 }] });
    await page.waitForTimeout(700);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    assert.ok(await page.locator(".basalt-peek[data-kind=text][data-open]").count(), "the plate opened on the hold");
    await page.close();
  });
});

// ---- 7. The blocks ----

const BLOCK21 = `${MAKE}
import { PacketLabels } from "../../blocks/packet-labels/packet-labels.tsx";
const upload = (f, report) => { const t = setTimeout(() => { if (f.name.startsWith("a")) report.sent(); else if (f.name.startsWith("b")) report.failed("the connection dropped"); else if (f.name.startsWith("c")) report.progress(40); else if (f.name.startsWith("d")) report.progress(null); }); return () => clearTimeout(t); };
${render("<main><h1>Alder Seed Library</h1><h2>Packets</h2><PacketLabels upload={upload} /></main>")}`;
const BLOCK8 = (width = "none") => `${MAKE}
import { ReportIncident } from "../../blocks/report-incident/report-incident.tsx";
${render(`<main><h1>Switchboard</h1><h2>Incidents</h2><div style={{ maxWidth: ${JSON.stringify(width)} }}><ReportIncident onReport={(d) => { window.report = d.getAll("photos").map((f) => f.name); }} /></div></main>`)}`;
const pickInto = (page, names) => page.evaluate((list) => {
  const input = document.querySelector("input[type=file]");
  const t = new DataTransfer();
  for (const n of list) t.items.add(window.mk(n, n.endsWith(".heic") ? "image/heic" : "image/jpeg"));
  input.files = t.files;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}, names);

describe("blocks 21 and 8", () => {
  for (const theme of ["dark", "light"]) {
    test(`block 21: axe finds nothing with every row state and a refusal showing, and again full (${theme})`, async () => {
      const { page } = await open(BLOCK21, DESKTOP, theme);
      await pickInto(page, ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.heic"]);
      await page.waitForTimeout(100);
      await settle(page);
      assert.equal(await page.locator(".basalt-file-row").count(), 5);
      assert.ok(await page.locator(".basalt-field-error").count());
      assert.equal(await page.locator("input[type=file]").getAttribute("name"), null, "block 21's input has no name");
      assert.equal(await page.getByRole("progressbar", { name: "Sending c.jpg", exact: true }).count(), 1, "the determinate bar's whole name");
      assert.equal(await page.getByRole("progressbar", { name: "Sending d.jpg", exact: true }).count(), 1, "the indeterminate bar's whole name");
      assert.deepEqual(await axe(page), []);
      await pickInto(page, ["g.jpg", "h.jpg", "i.jpg", "j.jpg", "k.jpg", "l.jpg", "m.jpg", "n.jpg"]);
      await page.waitForTimeout(100);
      await settle(page);
      assert.equal(await page.locator("input[type=file]").getAttribute("aria-disabled"), "true", "twelve held: full");
      assert.deepEqual(await axe(page), [], "full, with the limit's refusal showing");
      await page.close();
    });

    test(`block 8: axe finds nothing at rest, with photographs attached and full; its form submits exactly the rows' files (${theme})`, async () => {
      const { page } = await open(BLOCK8(), DESKTOP, theme);
      assert.deepEqual(await axe(page), []);
      await pickInto(page, ["north-stair.jpg", "breaker.jpg", "pan.jpg"]);
      await settle(page);
      await page.getByRole("button", { name: "Remove breaker.jpg" }).click();
      await settle(page);
      assert.deepEqual(await axe(page), []);
      await page.getByRole("button", { name: "Send report" }).click();
      await settle(page);
      assert.deepEqual(await page.evaluate(() => window.report), ["north-stair.jpg", "pan.jpg"]);
      await pickInto(page, ["d.jpg", "e.jpg", "f.jpg", "g.jpg"]);
      await settle(page);
      assert.equal(await page.locator("input[type=file]").getAttribute("aria-disabled"), "true", "six held: full");
      assert.deepEqual(await axe(page), [], "full");
      await page.close();
    });
  }

  test("block 8: removing the last photograph keeps focus, on the file input, though the rows' cell unmounts", async () => {
    const { page } = await open(BLOCK8());
    await pickInto(page, ["north-stair.jpg"]);
    await settle(page);
    await page.getByRole("button", { name: "Remove north-stair.jpg" }).focus();
    await page.keyboard.press("Enter");
    await settle(page);
    assert.equal(await page.locator(".basalt-file-row").count(), 0);
    assert.equal(await active(page), "the input");
    await page.close();
  });

  test("block 8 at 1440: the file field and its rows are in one FormGrid column, never across the card", async () => {
    const { page } = await open(BLOCK8(880), DESKTOP);
    await pickInto(page, ["north-stair.jpg"]);
    await settle(page);
    const [field, rows] = await page.evaluate(() => [document.querySelector(".basalt-file-drop").getBoundingClientRect(), document.querySelector(".basalt-file-rows").getBoundingClientRect()].map((r) => [r.left, r.right]));
    assert.ok(Math.abs(field[0] - rows[0]) < 0.5 && Math.abs(field[1] - rows[1]) < 0.5, `the rows share the field's column: ${field} against ${rows}`);
    await page.close();
  });
});

// ---- Fix pass 2 (Astra's second review of PR 186) ----

describe("fix pass 2", () => {
  test("a reset, then a surface remounted in the same task: the new input never takes the reset files back; one reset callback with both entries", async () => {
    const { page } = await open(`${MAKE}
import { flushSync } from "react-dom";
window.calls = { remove: [] };
function App() {
  const [key, setKey] = React.useState(0);
  window.remount = () => flushSync(() => setKey((k) => k + 1));
  const queue = B.useFileQueue({ onRemove: (r, cause) => window.calls.remove.push([r.map((e) => e.file.name), cause]) });
  window.queue = queue;
  return <main><h1>Labels</h1><form id="f"><B.Field label="Photos"><B.FileDrop key={key} queue={queue} name="labels" /></B.Field><B.FileRows queue={queue} label="Photos" /></form></main>;
}
${render("<App />")}`);
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    const got = await page.evaluate(() => {
      document.getElementById("f").reset();
      window.remount();
      return { files: [...document.querySelector("input[type=file]").files].map((f) => f.name), data: new FormData(document.getElementById("f")).getAll("labels").filter((f) => f.name).map((f) => f.name), entries: window.queue.entries.length, removed: window.calls.remove };
    });
    assert.deepEqual(got.files, [], "the new input holds nothing");
    assert.deepEqual(got.data, [], "the form's data holds nothing, in the same task");
    assert.deepEqual(got.removed, [[["a.jpg", "b.jpg"], "reset"]], "one reset callback, with both entries");
    await page.close();
  });

  test("an app that resets the form from onAdd while a pre-hydration pick is adopted is heard: the set ends empty", async () => {
    const { page } = await open(`
import { renderToString } from "react-dom/server";
import { hydrateRoot } from "react-dom/client";
${MAKE}
function App() {
  const queue = B.useFileQueue({ onAdd: () => document.getElementById("f")?.reset() });
  window.queue = queue;
  return <main><h1>Labels</h1><form id="f"><B.Field label="Photos"><B.FileDrop queue={queue} name="labels" /></B.Field><B.FileRows queue={queue} label="Photos" /></form></main>;
}
const root = document.getElementById("root");
root.innerHTML = renderToString(<App />);
const t = new DataTransfer();
t.items.add(window.mk("early.jpg"));
root.querySelector("input[type=file]").files = t.files;
hydrateRoot(root, <App />);`);
    await page.waitForTimeout(50);
    await settle(page);
    assert.equal(await page.evaluate(() => window.queue.entries.length), 0, "the reset was heard");
    assert.equal(await page.evaluate(() => document.querySelector("input[type=file]").files.length), 0);
    await page.close();
  });

  test("a form and its file field inside a shadow root: a reset empties the set and calls onRemove", async () => {
    const { page } = await open(`${MAKE}
window.calls = { remove: [] };
function App() {
  const queue = B.useFileQueue({ onRemove: (r, cause) => window.calls.remove.push([r.map((e) => e.file.name), cause]) });
  window.queue = queue;
  return <form id="f"><B.Field label="Photos"><B.FileDrop queue={queue} name="labels" /></B.Field><B.FileRows queue={queue} label="Photos" /></form>;
}
const host = document.getElementById("root");
const shadow = host.attachShadow({ mode: "open" });
const style = document.createElement("style");
style.textContent = [...document.styleSheets].map((sheet) => [...sheet.cssRules].map((r) => r.cssText).join("\\n")).join("\\n");
shadow.append(style);
const mount = document.createElement("main");
shadow.append(mount);
window.shadow = shadow;
createRoot(mount).render(<App />);`);
    await settle(page);
    await page.evaluate(() => {
      const input = window.shadow.querySelector("input[type=file]");
      const t = new DataTransfer();
      t.items.add(window.mk("a.jpg"));
      input.files = t.files;
      input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
      input.dispatchEvent(new Event("change", { bubbles: true, composed: true }));
    });
    await settle(page);
    assert.equal(await page.evaluate(() => window.queue.entries.length), 1);
    await page.evaluate(() => window.shadow.getElementById("f").reset());
    await page.waitForTimeout(30);
    assert.equal(await page.evaluate(() => window.queue.entries.length), 0, "the reset inside the shadow root is heard");
    assert.deepEqual(await page.evaluate(() => window.calls.remove), [[["a.jpg"], "reset"]]);
    await page.close();
  });

  test("the first write fails closed when the input takes a look-alike (the same name, size, type and time, other bytes): no row, no onAdd, nothing submitted", async () => {
    const { page } = await open(QUEUE());
    const got = await page.evaluate(async () => {
      const input = document.querySelector("input[type=file]");
      const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "files");
      const original = window.mk("a.jpg");
      // A look-alike: every field the metadata check would read is equal; the bytes differ.
      const bytes = (await original.text()).replace(/#\d+/, (m) => m.replace(/\d/g, "9"));
      const lookalike = new File([bytes], original.name, { type: original.type, lastModified: original.lastModified });
      const before = { name: lookalike.name === original.name, size: lookalike.size === original.size, type: lookalike.type === original.type, time: lookalike.lastModified === original.lastModified, bytes: (await lookalike.text()) !== (await original.text()) };
      // The setter installs the look-alike in place of any non-empty list it is given; the getter reads the native selection.
      Object.defineProperty(input, "files", {
        configurable: true,
        get() { return proto.get.call(this); },
        set(list) {
          if (!list || !list.length) { proto.set.call(this, list); return; }
          const t = new DataTransfer();
          for (const f of list) t.items.add(f.name === original.name ? lookalike : f);
          proto.set.call(this, t.files);
        },
      });
      // The browser's pick puts the real file in the native selection, then fires input and change: the first write is Basalt's.
      const pick = new DataTransfer();
      pick.items.add(original);
      proto.set.call(input, pick.files);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      return before;
    });
    assert.deepEqual(got, { name: true, size: true, type: true, time: true, bytes: true }, "the look-alike has equal metadata and other bytes");
    await settle(page);
    const after = await page.evaluate(async () => ({
      files: await window.payload(document.querySelector("input[type=file]").files),
      data: await window.payload(new FormData(document.getElementById("f")).getAll("labels").filter((f) => f.name)),
      entries: window.queue.entries.length,
      adds: window.calls.add.length,
    }));
    assert.deepEqual(after, { files: [], data: [], entries: 0, adds: 0 }, "the write failed closed: nothing in the input, the form's data, the set or onAdd");
    await page.close();
  });

  test("a Remove whose write fails leaves focus on the pressed Remove; one whose recovery empties the set sends it to the input", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    await page.evaluate(() => { const Real = window.DataTransfer; let once = true; window.DataTransfer = function () { if (once) { once = false; throw new Error("no"); } return new Real(); }; window.RealDT = Real; });
    await page.getByRole("button", { name: "Remove a.jpg" }).click();
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.queue.entries.map((e) => e.file.name)), ["a.jpg", "b.jpg"], "both rows stay");
    assert.equal(await active(page), "Remove a.jpg", "focus stays on the pressed Remove");
    await page.evaluate(() => { window.DataTransfer = function () { throw new Error("no"); }; });
    await page.getByRole("button", { name: "Remove a.jpg" }).click();
    await settle(page);
    await page.evaluate(() => { window.DataTransfer = window.RealDT; });
    assert.equal(await page.evaluate(() => window.queue.entries.length), 0, "the recovery emptied the set");
    assert.equal(await active(page), "the input");
    await page.close();
  });

  test("under a palette with its own hover hook, a pressed surface shows the press edge (secondary ink), not the hook", async () => {
    const { page } = await open(`function App() { const q = B.useFileQueue(); return <main><h1>Labels</h1><div data-palette="test" style={{ "--basalt-field-edge-hover": "rgb(200, 10, 10)" }}><B.Field label="Photos"><B.FileDrop queue={q} /></B.Field></div></main>; } ${render("<App />")}`);
    const secondary = await computed(page, "var(--basalt-text-secondary)");
    const drop = page.locator(".basalt-file-drop");
    const box = await drop.boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await settle(page);
    assert.ok((await edgeOf(page, drop)).startsWith("rgb(200, 10, 10)"), "hover: the palette's hook");
    await page.mouse.down();
    await page.waitForTimeout(200);
    assert.ok((await edgeOf(page, drop)).startsWith(secondary), `press: ${await edgeOf(page, drop)}`);
    await page.mouse.up();
    await page.close();
  });

  test("a delayed live region keeps every event: with 51 files, fail one, then remove the other 50 before the region shows a line; the failure is said", async () => {
    const { page } = await open(QUEUE({ options: 'initialState: "waiting"' }), { ...DESKTOP, clock: true });
    await give(page, Array.from({ length: 51 }, (_, i) => jpg(`p${i}.jpg`)));
    await page.clock.runFor(450);
    await page.evaluate(() => window.queue.update(window.queue.entries[0].id, { state: "failed", error: "the connection dropped" }));
    // The wall clock moves well past any 400ms window without the region's timer running.
    await page.clock.setSystemTime(Date.now() + 60_000);
    await page.evaluate(() => { for (const e of window.queue.entries.slice(1)) window.queue.remove(e.id); });
    await page.clock.runFor(450);
    const line = await page.evaluate(() => document.querySelector(".basalt-file-drop [role=status]").textContent);
    assert.match(line, /p0\.jpg.*wasn’t sent/, `the failure is still said (${line.slice(0, 120)})`);
    await page.close();
  });

  test("two failures inside the hold are both in the region's line", async () => {
    const { page } = await open(QUEUE({ options: 'initialState: "waiting"' }));
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await page.waitForTimeout(450);
    await page.evaluate(() => { const [a, b] = window.queue.entries; window.queue.update(a.id, { state: "failed", error: "x" }); window.queue.update(b.id, { state: "failed", error: "y" }); });
    await page.waitForTimeout(450);
    const line = await page.evaluate(() => document.querySelector(".basalt-file-drop [role=status]").textContent);
    assert.match(line, /a\.jpg/);
    assert.match(line, /b\.jpg/);
    await page.close();
  });

  test("a real drop on a surface inside a shadow root joins and submits; a drop beside it is still refused", async () => {
    const { page } = await open(`${MAKE}
function App() {
  const queue = B.useFileQueue();
  window.queue = queue;
  return <form id="f"><B.Field label="Photos"><B.FileDrop queue={queue} name="labels" /></B.Field><B.FileRows queue={queue} label="Photos" /></form>;
}
const host = document.getElementById("root");
const miss = document.createElement("div");
miss.id = "miss";
miss.style.height = "120px";
miss.textContent = "Beside the surface";
document.body.append(miss);
const shadow = host.attachShadow({ mode: "open" });
const style = document.createElement("style");
style.textContent = [...document.styleSheets].map((sheet) => [...sheet.cssRules].map((r) => r.cssText).join("\\n")).join("\\n");
shadow.append(style);
const mount = document.createElement("main");
shadow.append(mount);
window.shadow = shadow;
createRoot(mount).render(<App />);
window.addEventListener("dragover", (e) => { window.prevented = e.defaultPrevented; window.effect = e.dataTransfer.dropEffect; });`);
    await settle(page);
    // Playwright's locators reach into the open shadow root; the drag is a trusted one through Chromium's input domain, the guard left at its default.
    assert.equal(await dropAt(page, ".basalt-file-drop", ["a.jpg"]), "", "the drag look while over the surface");
    const got = await page.evaluate(() => ({ entries: window.queue.entries.map((e) => e.file.name), data: new FormData(window.shadow.getElementById("f")).getAll("labels").filter((f) => f.name).map((f) => f.name) }));
    assert.deepEqual(got, { entries: ["a.jpg"], data: ["a.jpg"] }, "the dropped file joins and submits");
    await page.evaluate(() => { window.prevented = undefined; window.effect = undefined; });
    await dropAt(page, "#miss", ["b.jpg"], { hold: true });
    assert.deepEqual(await page.evaluate(() => [window.prevented, window.effect]), [true, "none"], "a drop beside the surface is still refused");
    await page.close();
  });

  test("outside a Field, a full surface is described by the app's own id first, then the full words", async () => {
    const { page } = await open(`${MAKE}
function App() { const queue = B.useFileQueue({ maxFiles: 1 }); window.queue = queue; return <main><h1>Labels</h1><form id="f"><B.FileDrop queue={queue} name="labels" aria-label="Photo" aria-describedby="own" /><p id="own">Own words.</p></form></main>; }
${render("<App />")}`);
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    const words = await page.locator("input[type=file]").evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(/\s+/).map((id) => document.getElementById(id)?.textContent ?? ""));
    assert.deepEqual(words, ["Own words.", "1 file added. Remove one to add another."]);
    assert.deepEqual(await axe(page), []);
    await page.close();
  });
});
