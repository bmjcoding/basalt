// Blocks H3 (the file drop and file rows; Fable's decision, revised after final positions): useFileQueue, FileDrop and FileRows driven in Chromium against
// the built package and its stylesheet, and blocks 21 and 8 as they are written in blocks/. The decision's tests 2 to 7: parity of the rows, input.files and
// the form's data through every change (read inside bubbling input and change listeners, native and React's, and afterwards); the edges of the set; drops
// and the page guard; focus and speech; the look; axe. Synthetic data from a seed library and an incident desk. Written and not run: tests are paused
// (DECISIONS 359). The pure parts (the accept matcher, the refusal order and sentence, the spoken lines) are in blocks-h3-units.test.mjs.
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

// ---- The fixture: one queue, its surface and rows in a form, with every listener the parity reads ----

const QUEUE = ({ options = "", drop = "", rows = "", field = "", wrap = (x) => x } = {}) => `
window.calls = { add: [], remove: [], reads: [] };
const names = (list) => [...list].map((f) => f.name + ":" + f.size + ":" + f.type);
// What a bubbling listener reads: the input's files and the form's data, at the moment it runs.
const read = (where) => {
  const input = document.querySelector("input[type=file]");
  const form = document.getElementById("f");
  window.calls.reads.push({ where, files: names(input.files), data: input.name ? names(new FormData(form).getAll(input.name).filter((f) => f.name)) : null });
};
function App() {
  const queue = B.useFileQueue({ noun: ["photo", "photos"], typesLabel: "JPEG or PNG", onAdd: (a) => window.calls.add.push(a.map((e) => e.file.name)), onRemove: (r, cause) => window.calls.remove.push([r.map((e) => e.file.name), cause]), ${options} });
  window.queue = queue;
  return ${wrap(`<form id="f" onInput={() => read("react input")} onChange={() => read("react change")}>
    <B.Field label="Label photos" description="JPEG or PNG." invalid={Boolean(queue.refusal)} error={queue.refusal} ${field}>
      <B.FileDrop queue={queue} name="labels" accept="image/jpeg,image/png" ${drop} />
    </B.Field>
    <B.FileRows queue={queue} label="Label photos" ${rows} />
    <button type="reset" id="reset">Reset</button>
    <button type="submit" id="submit">Send</button>
  </form>`)};
}
${render("<App />")}
document.addEventListener("input", () => read("native input"));
document.addEventListener("change", () => read("native change"));`;

/** A pick as the browser makes it: the batch is put in the input, then `input`, then `change`, both bubbling, in one task. */
const give = (page, files, { only } = {}) => page.evaluate(([list, only]) => {
  const input = document.querySelector("input[type=file]");
  const t = new DataTransfer();
  for (const [name, size, type, modified] of list) t.items.add(new File([new Uint8Array(size).fill(name.length)], name, { type, lastModified: modified ?? 1 }));
  input.files = t.files;
  if (only !== "change") input.dispatchEvent(new Event("input", { bubbles: true }));
  if (only !== "input") input.dispatchEvent(new Event("change", { bubbles: true }));
}, [files, only]);
const jpg = (name, size = 100) => [name, size, "image/jpeg"];
const reading = (page) => page.evaluate(async () => {
  const input = document.querySelector("input[type=file]");
  const form = document.getElementById("f");
  const bytes = async (f) => [...new Uint8Array(await f.arrayBuffer())].slice(0, 4).join(",");
  const rows = [...document.querySelectorAll(".basalt-file-row .basalt-file-row-name")].map((n) => n.textContent);
  const files = await Promise.all([...input.files].map(async (f) => `${f.name}:${f.size}:${f.type}:${await bytes(f)}`));
  const data = await Promise.all(new FormData(form).getAll("labels").filter((f) => f.name).map(async (f) => `${f.name}:${f.size}:${f.type}:${await bytes(f)}`));
  return { rows, files: files.map((f) => f.split(":")[0]), data: data.map((f) => f.split(":")[0]), same: JSON.stringify(files) === JSON.stringify(data) };
});
const agree = async (page, expected, message) => {
  const got = await reading(page);
  assert.deepEqual(got.rows, expected, `${message}: the rows`);
  assert.deepEqual(got.files, expected, `${message}: input.files`);
  assert.deepEqual(got.data, expected, `${message}: the form's data`);
  assert.ok(got.same, `${message}: input.files and the form's data hold the same files by name, size, type and bytes`);
};

// ---- 2. Parity ----

describe("parity: the rows, input.files and the form's data are one set", () => {
  test("a pick, a second pick, a mixed drop, a refusal of everything, each Remove and clear(): all three agree after each", async () => {
    const { page, errors } = await open(QUEUE());
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg"], "after a pick");
    await give(page, [jpg("c.jpg"), jpg("d.jpg"), jpg("e.jpg")]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg"], "after a second pick (an addition, never a replacement)");
    await give(page, [jpg("f.jpg"), ["g.txt", 10, "text/plain"]]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.jpg"], "after a mixed drop");
    await give(page, [["h.heic", 10, "image/heic"], ["i.txt", 10, "text/plain"]]);
    await settle(page);
    await agree(page, ["a.jpg", "b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.jpg"], "after a refusal of everything");
    for (const [name, left] of [["a.jpg", ["b.jpg", "c.jpg", "d.jpg", "e.jpg", "f.jpg"]], ["d.jpg", ["b.jpg", "c.jpg", "e.jpg", "f.jpg"]], ["f.jpg", ["b.jpg", "c.jpg", "e.jpg"]]]) {
      await page.getByRole("button", { name: `Remove ${name}` }).click();
      await settle(page);
      await agree(page, left, `after removing ${name}`);
    }
    await page.evaluate(() => window.queue.clear());
    await settle(page);
    await agree(page, [], "after clear()");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("the named case: with a.jpg held, drop b.jpg and a refused c.txt; every bubbling input and change listener, native and React's, reads a.jpg then b.jpg, and onAdd is called once", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => { window.calls.reads = []; window.calls.add = []; });
    await give(page, [jpg("b.jpg"), ["c.txt", 10, "text/plain"]]);
    await settle(page);
    const reads = await page.evaluate(() => window.calls.reads);
    for (const where of ["native input", "react input", "native change", "react change"]) {
      const at = reads.find((r) => r.where === where);
      assert.ok(at, `a ${where} listener ran`);
      assert.deepEqual(at.files.map((f) => f.split(":")[0]), ["a.jpg", "b.jpg"], `${where}: input.files`);
      assert.deepEqual(at.data.map((f) => f.split(":")[0]), ["a.jpg", "b.jpg"], `${where}: the form's data`);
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
  test("a pick before hydration joins on mount, unspoken, through the same checks", async () => {
    const { page } = await open(`
const input = document.createElement("input");
${QUEUE().replace('createRoot(document.getElementById("root")).render(<App />);', `
const root = document.getElementById("root");
// The server's markup is not available here, so the files are handed to the input as the first render mounts it (the binding reads them on mount).
const seed = new MutationObserver(() => {
  const el = root.querySelector("input[type=file]");
  if (!el) return;
  seed.disconnect();
  const t = new DataTransfer();
  t.items.add(new File(["x"], "early.jpg", { type: "image/jpeg" }));
  t.items.add(new File(["x"], "early.txt", { type: "text/plain" }));
  el.files = t.files;
});
seed.observe(root, { childList: true, subtree: true });
createRoot(root).render(<App />);`)}`);
    await settle(page);
    await agree(page, ["early.jpg"], "on mount");
    assert.match(await page.locator(".basalt-field-error").textContent(), /early\.txt/, "a refusal on mount shows");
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

  for (const [how, opts] of [["by prop", { drop: "disabled" }], ["by Field", { field: "disabled" }], ["by a fieldset", { wrap: (x) => `<fieldset disabled>${x}</fieldset>` }]]) {
    test(`a disabled field (${how}) takes no files, submits nothing, and its rows stay with their actions off`, async () => {
      const { page } = await open(QUEUE({ wrap: opts.wrap ?? ((x) => x), drop: opts.drop ?? "", field: opts.field ?? "" }));
      if (how !== "by prop") {
        // The rows are there from before the field was disabled: they are filled first, then the switch is the attribute.
        await page.evaluate(() => { const set = document.querySelector("fieldset"); if (set) set.disabled = false; });
        await give(page, [jpg("a.jpg")]);
        await settle(page);
        await page.evaluate(() => { const set = document.querySelector("fieldset"); if (set) set.disabled = true; });
        await settle(page);
      }
      const remove = page.locator(".basalt-file-row-remove");
      if (await remove.count()) assert.ok(await remove.first().evaluate((el) => el.disabled || el.getAttribute("aria-disabled") === "true"), "Remove is off");
      assert.equal(await page.locator(".basalt-file-drop").getAttribute("data-disabled"), "");
      const data = await page.evaluate(() => new FormData(document.getElementById("f")).getAll("labels").filter((f) => f.name).length);
      assert.equal(data, 0, "a disabled control submits nothing");
      await page.close();
    });
  }

  test("a canceled reset changes nothing; a reset empties the set once, calls onRemove once with every entry, and leaves zero rows", async () => {
    const { page } = await open(QUEUE().replace('document.addEventListener("input"', 'document.getElementById("f")?.addEventListener("reset", (e) => { if (window.cancelReset) e.preventDefault(); });\ndocument.addEventListener("input"'));
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await settle(page);
    await page.evaluate(() => { window.cancelReset = true; document.getElementById("f").reset(); });
    await page.waitForTimeout(30);
    await agree(page, ["a.jpg", "b.jpg"], "after a canceled reset");
    await page.evaluate(() => { window.cancelReset = false; window.calls.remove = []; });
    await page.locator("#reset").click();
    await page.waitForTimeout(30);
    const got = await reading(page);
    assert.deepEqual(got.rows, []);
    assert.deepEqual(got.files, []);
    assert.deepEqual(got.data, [], "the browser's empty-name placeholder is not a file");
    assert.deepEqual(await page.evaluate(() => window.calls.remove), [[["a.jpg", "b.jpg"], "reset"]]);
    await page.close();
  });

  test("a named zero-byte file is a file: it is kept through the form's data", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("empty.jpg", 0)]);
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
      t.items.add(new File(["x"], "b.jpg", { type: "image/jpeg" }));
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
    await page.locator("#reset").click();
    await page.waitForTimeout(30);
    assert.equal(await page.evaluate((id) => window.queue.update(id, { state: "sent" }), ids[1]), false);
    assert.equal(await page.locator(".basalt-file-row").count(), 0);
    await page.close();
  });

  test("a write that fails publishes nothing: with DataTransfer throwing, a pick adds no row and the input keeps the set", async () => {
    const { page } = await open(QUEUE());
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    await page.evaluate(() => {
      const input = document.querySelector("input[type=file]");
      const t = new DataTransfer();
      t.items.add(new File(["x"], "b.jpg", { type: "image/jpeg" }));
      input.files = t.files;
      const Real = window.DataTransfer;
      window.DataTransfer = function () { throw new Error("no"); };
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.dispatchEvent(new Event("change", { bubbles: true }));
      window.DataTransfer = Real;
    });
    await settle(page);
    const got = await reading(page);
    assert.deepEqual(got.rows, ["a.jpg"], "no row for a file the input could not take");
    assert.equal(await page.evaluate(() => window.calls.add.length), 1, "onAdd was not called for it");
    await page.close();
  });
});

// ---- 4. Drops and the page guard ----

const dropAt = async (page, selector, names, { kind = "drop" } = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "basalt-h3-drop-"));
  const files = names.map((name) => { const file = path.join(dir, name); fs.writeFileSync(file, "x".repeat(100)); return file; });
  const box = await page.locator(selector).boundingBox();
  const at = { x: box.x + box.width / 3, y: box.y + box.height / 2 };
  const cdp = await page.context().newCDPSession(page);
  const data = kind === "text" ? { items: [{ mimeType: "text/plain", data: "a seed" }], dragOperationsMask: 1 } : { items: [], files, dragOperationsMask: 1 };
  await cdp.send("Input.dispatchDragEvent", { type: "dragEnter", ...at, data });
  await cdp.send("Input.dispatchDragEvent", { type: "dragOver", ...at, data });
  const during = await page.locator(".basalt-file-drop").first().getAttribute("data-drag");
  await cdp.send("Input.dispatchDragEvent", { type: "drop", ...at, data });
  await settle(page);
  return during;
};

describe("drops and the page guard", () => {
  test("accept is applied to a drop: a refused type never joins and is named in the error seat", async () => {
    const { page } = await open(QUEUE());
    assert.equal(await dropAt(page, ".basalt-file-drop", ["a.jpg", "notes.txt"]), "");
    await agree(page, ["a.jpg"], "after the drop");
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
      await page.evaluate(() => { window.changes = 0; document.addEventListener("change", () => { window.changes += 1; }, true); });
      const url = page.url();
      assert.equal(await dropAt(page, ".basalt-file-drop", ["a.jpg"]), null, "no drag look");
      assert.equal(page.url(), url, "the page did not navigate");
      assert.equal(await page.evaluate(() => window.changes), 0, "no change fired");
      assert.deepEqual((await reading(page)).rows, preload ? ["held.jpg"] : []);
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
    <div id="target" style={{ height: 80 }} onDragOver={(e) => e.preventDefault()} onDrop={(e) => { e.preventDefault(); window.dropped = true; }}>Another drop target</div>
    <textarea id="text" aria-label="Notes" />
  </div>;
}
${render("<App />")}
window.addEventListener("dragover", (e) => { window.effect = e.dataTransfer.dropEffect; window.prevented = e.defaultPrevented; });`;

  test("a miss is prevented while a surface is mounted, with dropEffect none, and not after the last one unmounts", async () => {
    const { page } = await open(GUARD(2));
    const url = page.url();
    await dropAt(page, "#miss", ["a.jpg"]);
    assert.equal(page.url(), url, "a miss does not open the file");
    assert.deepEqual(await page.evaluate(() => [window.prevented, window.effect]), [true, "none"], "the guard's dragover says no drop");
    await page.evaluate(() => window.setShown(1));
    await settle(page);
    await dropAt(page, "#miss", ["a.jpg"]);
    assert.equal(await page.evaluate(() => window.prevented), true, "still guarded with one surface");
    await page.evaluate(() => window.setShown(0));
    await settle(page);
    await page.evaluate(() => { window.prevented = undefined; });
    const cdp = await page.context().newCDPSession(page);
    const box = await page.locator("#miss").boundingBox();
    await cdp.send("Input.dispatchDragEvent", { type: "dragEnter", x: box.x + 5, y: box.y + 5, data: { items: [], files: [], dragOperationsMask: 1 } });
    await cdp.send("Input.dispatchDragEvent", { type: "dragOver", x: box.x + 5, y: box.y + 5, data: { items: [], files: [], dragOperationsMask: 1 } });
    assert.notEqual(await page.evaluate(() => window.prevented), true, "with no surface the page is not guarded");
    await page.close();
  });

  test("another file input, another drop target and a text drag elsewhere still work with two surfaces mounted; guardPage={false} adds no guard", async () => {
    const { page } = await open(GUARD(2));
    await dropAt(page, "#other", ["b.jpg"]);
    assert.deepEqual(await page.evaluate(() => [...document.getElementById("other").files].map((f) => f.name)), ["b.jpg"], "another file input takes its drop");
    await dropAt(page, "#target", ["c.jpg"]);
    assert.equal(await page.evaluate(() => window.dropped), true, "another drop target handles its drop");
    await dropAt(page, "#text", [], { kind: "text" });
    assert.notEqual(await page.evaluate(() => window.effect), "none", "a text drag is never touched");
    await page.close();
    const off = await open(QUEUE({ drop: "guardPage={false}" }).replace('<button type="reset"', '<div id="miss" style={{ height: 60 }}>Beside</div><button type="reset"'));
    await off.page.evaluate(() => window.addEventListener("dragover", (e) => { window.prevented = e.defaultPrevented; }));
    const cdp = await off.page.context().newCDPSession(off.page);
    const box = await off.page.locator("#miss").boundingBox();
    await cdp.send("Input.dispatchDragEvent", { type: "dragEnter", x: box.x + 5, y: box.y + 5, data: { items: [], files: [], dragOperationsMask: 1 } });
    await cdp.send("Input.dispatchDragEvent", { type: "dragOver", x: box.x + 5, y: box.y + 5, data: { items: [], files: [], dragOperationsMask: 1 } });
    assert.notEqual(await off.page.evaluate(() => window.prevented), true);
    await off.page.close();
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
    console.log(`a folder dropped on FileDrop: ${JSON.stringify(await reading(page))}`);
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
    assert.equal(await page.evaluate(() => window.queue.entries[0].state), "waiting");
    await page.evaluate(() => { const b = window.queue.entries[1]; window.queue.update(b.id, { state: "sent" }); });
    await settle(page);
    assert.equal(await active(page), "Remove a.jpg", "a send finishing in the background moves nothing");
    await page.close();
  });

  const said = (page) => page.evaluate(() => document.querySelector(".basalt-file-drop [role=status]").textContent);

  test("one role=status a surface, and each default line", async () => {
    const { page } = await open(QUEUE({ options: 'initialState: "waiting", maxFiles: 3, maxSize: 1000' }));
    assert.equal(await page.locator(".basalt-file-drop [role=status]").count(), 1);
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await page.waitForTimeout(450);
    assert.equal(await said(page), "Added 2 photos.");
    await give(page, [jpg("c.jpg"), jpg("big.jpg", 5000)]);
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
    await page.locator("#reset").click();
    await page.waitForTimeout(450);
    assert.equal(await said(page), "Removed all 2 photos.");
    await page.close();
  });

  test("the same refusal twice is said twice; two failures inside the hold are both said", async () => {
    const { page } = await open(QUEUE({ options: 'initialState: "waiting"' }));
    const sends = [];
    for (let i = 0; i < 2; i++) {
      await give(page, [["x.txt", 10, "text/plain"]]);
      await page.waitForTimeout(450);
      sends.push(await page.evaluate(() => document.querySelector(".basalt-file-drop [role=status]").textContent));
    }
    assert.equal(sends[0], sends[1]);
    // The line is emptied between the two sends (sendId), so a screen reader hears it again: proved by StatusLine's own tests; here the count rises.
    await give(page, [jpg("a.jpg"), jpg("b.jpg")]);
    await page.waitForTimeout(450);
    await page.evaluate(() => { const [a, b] = window.queue.entries; window.queue.update(a.id, { state: "failed", error: "x" }); window.queue.update(b.id, { state: "failed", error: "y" }); });
    await page.waitForTimeout(450);
    const line = await said(page);
    assert.match(line, /a\.jpg/);
    assert.match(line, /b\.jpg/);
    await page.close();
  });

  for (const [where, wrap] of [["inside a Field", null], ["outside a Field", "outside"]]) {
    test(`while full, the input's aria-describedby lists the full words' id before the hint's or the error's (${where})`, async () => {
      const body = wrap ? `
function App() { const queue = B.useFileQueue({ maxFiles: 1 }); window.queue = queue; return <form id="f"><B.FileDrop queue={queue} aria-label="Photo" aria-describedby="own" /><p id="own">Own words.</p></form>; }
${render("<App />")}` : QUEUE({ options: "maxFiles: 1" });
      const { page } = await open(body);
      await give(page, [jpg("a.jpg")]);
      await settle(page);
      const ids = await page.locator("input[type=file]").evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(/\s+/));
      const words = await page.evaluate((list) => list.map((id) => document.getElementById(id)?.textContent ?? ""), ids);
      const full = words.findIndex((w) => /1 file added|1 photo added/.test(w));
      assert.ok(full >= 0, `the full words describe the input (${JSON.stringify(words)})`);
      if (wrap) assert.equal(ids[0], "own", "an app's own id comes first of all");
      else assert.ok(words.slice(full + 1).some((w) => /JPEG or PNG/.test(w)), "the hint comes after the full words");
      assert.equal(await page.locator("input[type=file]").getAttribute("aria-disabled"), "true");
      await page.close();
    });
  }

  test("after a refusal and a Remove, the input is still aria-invalid and the form still submits", async () => {
    const { page } = await open(QUEUE().replace('<form id="f"', '<form id="f" onSubmit={(e) => { e.preventDefault(); window.submitted = true; }}'));
    await give(page, [jpg("a.jpg"), jpg("b.jpg"), ["c.txt", 1, "text/plain"]]);
    await settle(page);
    await page.getByRole("button", { name: "Remove a.jpg" }).click();
    await settle(page);
    assert.equal(await page.locator("input[type=file]").getAttribute("aria-invalid"), "true", "a Remove leaves the refusal");
    await page.locator("#submit").click();
    await settle(page);
    assert.equal(await page.evaluate(() => window.submitted), true);
    assert.equal(await page.locator(".basalt-field-error").count(), 0, "the submit clears the refusal");
    await page.close();
  });

  test("while full a press opens no chooser (the click is canceled) and the input keeps its tab stop", async () => {
    const { page } = await open(QUEUE({ options: "maxFiles: 1" }));
    await give(page, [jpg("a.jpg")]);
    await settle(page);
    const canceled = await page.evaluate(() => { const e = new MouseEvent("click", { bubbles: true, cancelable: true }); document.querySelector("input[type=file]").dispatchEvent(e); return e.defaultPrevented; });
    assert.equal(canceled, true);
    assert.equal(await page.locator("input[type=file]").evaluate((el) => el.tabIndex >= 0 && !el.disabled), true);
    await page.close();
  });
});

// ---- 6. The look ----

const STATES = `
function Cell({ attrs, queue, off }) { return <B.Field label="Label photos" disabled={off} invalid={Boolean(queue.refusal)} error={queue.refusal}><B.FileDrop queue={queue} accept="image/jpeg" {...attrs} /></B.Field>; }
function App() {
  const q = [B.useFileQueue(), B.useFileQueue(), B.useFileQueue({ maxFiles: 1 }), B.useFileQueue()];
  window.q = q;
  return <div>{q.map((queue, i) => <div key={i} id={"c" + i}><Cell queue={queue} off={i === 3} /></div>)}</div>;
}
${render("<App />")}`;

describe("the look", () => {
  test("the surface is one height at rest, under a drag, refused, full and disabled", async () => {
    const { page } = await open(STATES);
    await page.evaluate(() => {
      const put = (cell, names) => { const input = document.querySelector(`#${cell} input`); const t = new DataTransfer(); for (const n of names) t.items.add(new File(["x"], n, { type: n.endsWith(".jpg") ? "image/jpeg" : "text/plain" })); input.files = t.files; input.dispatchEvent(new Event("input", { bubbles: true })); input.dispatchEvent(new Event("change", { bubbles: true })); };
      put("c1", ["x.txt"]);
      put("c2", ["a.jpg"]);
      document.querySelector("#c0 .basalt-file-drop").setAttribute("data-drag", "");
    });
    await settle(page);
    const heights = await page.evaluate(() => [...document.querySelectorAll(".basalt-file-drop")].map((el) => el.getBoundingClientRect().height));
    assert.ok(heights.every((h) => Math.abs(h - heights[0]) < 0.01), `one height: ${heights}`);
    assert.equal(heights[0], 68);
    assert.equal(await page.locator("#c2 .basalt-file-drop").evaluate((el) => getComputedStyle(el).cursor), "not-allowed", "a full surface computes not-allowed");
    await page.close();
  });

  test("a row is one height attached, waiting, sending and sent; the close and kind glyphs are the same distance from the row's ends at 28 and at 44", async () => {
    for (const options of [DESKTOP, PHONE]) {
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
        assert.equal(row.h, rows[0].h, "one height in every state");
        assert.ok(Math.abs(row.start - row.end) < 0.5, `the kind glyph's start (${row.start}) and the close glyph's end (${row.end}) match at ${row.button}`);
      }
      assert.equal(rows[0].h, 56);
      if (options === PHONE) assert.ok(rows[0].button >= 44, "touch actions are 44");
      await page.close();
    }
  });

  for (const [name, options] of [["390", PHONE], ["320", NARROW]]) {
    test(`at ${name} nothing scrolls sideways, and the touch actions are at least 44 by 44`, async () => {
      const { page } = await open(QUEUE({ options: 'initialState: "waiting"', rows: "onRetry={() => {}}" }), options);
      await give(page, [jpg("red-russian-kale-front-and-back-of-the-2026-harvest-packet.jpg"), jpg("b.jpg")]);
      await settle(page);
      await page.evaluate(() => { const [a, b] = window.queue.entries; window.queue.update(a.id, { state: "failed", error: "the connection dropped before the last part arrived" }); window.queue.update(b.id, { state: "sending", progress: 30 }); });
      await settle(page);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
      for (const box of await page.locator(".basalt-file-row button").evaluateAll((els) => els.map((el) => el.getBoundingClientRect()))) assert.ok(box.width >= 44 && box.height >= 44, `a ${box.width} by ${box.height} action`);
      await page.close();
    });
  }

  test("the drag edge is a 2px border with no shift in forced colours, on FileDrop, FileInput (and the skill's .file-field in its own test)", async () => {
    const { page } = await open(`function App() { const q = B.useFileQueue(); return <div><B.Field label="A"><B.FileDrop queue={q} /></B.Field><B.Field label="B"><B.FileInput /></B.Field></div>; } ${render("<App />")}`, { ...DESKTOP, forcedColors: "active" });
    for (const selector of [".basalt-file-drop", ".basalt-file-input:not(.basalt-file-drop)"]) {
      const content = () => page.locator(`${selector} .basalt-icon`).first().boundingBox();
      const before = await content();
      await page.locator(selector).evaluate((el) => el.setAttribute("data-drag", ""));
      await settle(page);
      assert.equal(await page.locator(selector).evaluate((el) => getComputedStyle(el).borderTopWidth), "2px");
      const after = await content();
      assert.ok(Math.abs(after.x - before.x) < 0.01 && Math.abs(after.y - before.y) < 0.01, `${selector}: nothing moves`);
    }
    await page.close();
  });

  test("the drag edge is 2px of primary ink, inset, on FileDrop and FileInput", async () => {
    const { page } = await open(`function App() { const q = B.useFileQueue(); return <div><B.Field label="A"><B.FileDrop queue={q} /></B.Field><B.Field label="B"><B.FileInput /></B.Field></div>; } ${render("<App />")}`);
    for (const selector of [".basalt-file-drop", ".basalt-file-input:not(.basalt-file-drop)"]) {
      await page.locator(selector).evaluate((el) => el.setAttribute("data-drag", ""));
      await settle(page);
      const shadow = await page.locator(selector).evaluate((el) => getComputedStyle(el).boxShadow);
      const ink = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--basalt-text-primary").trim());
      assert.match(shadow, /inset 0px 0px 0px 2px$/, `${selector}: ${shadow}`);
      assert.ok(shadow.includes(await page.evaluate((c) => { const s = document.createElement("span"); s.style.color = c; document.body.append(s); const v = getComputedStyle(s).color; s.remove(); return v; }, ink)), `${selector}: primary ink`);
    }
    await page.close();
  });

  test("under more contrast the pressed surface's edge is primary ink", async () => {
    const { page } = await open(`function App() { const q = B.useFileQueue(); return <B.Field label="A"><B.FileDrop queue={q} /></B.Field>; } ${render("<App />")}`, { ...DESKTOP, contrast: "more" });
    const box = await page.locator(".basalt-file-drop").boundingBox();
    await page.mouse.move(box.x + 20, box.y + 20);
    await page.mouse.down();
    const shadow = await page.locator(".basalt-file-drop").evaluate((el) => getComputedStyle(el).boxShadow);
    const primary = await page.evaluate(() => { const s = document.createElement("span"); s.style.color = "var(--basalt-text-primary)"; document.body.append(s); const v = getComputedStyle(s).color; s.remove(); return v; });
    assert.ok(shadow.startsWith(primary), `${shadow} against ${primary}`);
    await page.mouse.up();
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
    await page.waitForSelector(".basalt-peek[data-kind=text] .basalt-peek-name", { timeout: 3000 });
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
    assert.ok(await page.locator(".basalt-peek[data-kind=text]").count(), "the plate opened on the hold");
    await page.close();
  });
});

// ---- 7. The blocks: axe in both themes, in every state ----

const BLOCK21 = `
import { PacketLabels } from "../../blocks/packet-labels/packet-labels.tsx";
const upload = (f, report) => { const t = setTimeout(() => { if (f.name.startsWith("a")) report.sent(); else if (f.name.startsWith("b")) report.failed("the connection dropped"); else if (f.name.startsWith("c")) report.progress(40); else if (f.name.startsWith("d")) report.progress(null); }); return () => clearTimeout(t); };
${render("<PacketLabels upload={upload} />")}`;
const BLOCK8 = `
import { ReportIncident } from "../../blocks/report-incident/report-incident.tsx";
${render("<ReportIncident onReport={(d) => { window.report = d.getAll(\"photos\").map((f) => f.name); }} />")}`;

describe("blocks 21 and 8", () => {
  for (const theme of ["dark", "light"]) {
    test(`block 21: axe finds nothing with every row state and a refusal showing (${theme})`, async () => {
      const { page } = await open(BLOCK21, DESKTOP, theme);
      await give(page, [jpg("a.jpg"), jpg("b.jpg"), jpg("c.jpg"), jpg("d.jpg"), jpg("e.jpg"), ["f.heic", 10, "image/heic"]]);
      await page.waitForTimeout(100);
      await settle(page);
      assert.equal(await page.locator(".basalt-file-row").count(), 5);
      assert.ok(await page.locator(".basalt-field-error").count());
      assert.equal(await page.locator("input[type=file]").getAttribute("name"), null, "block 21's input has no name");
      assert.deepEqual(await axe(page), []);
      await page.close();
    });

    test(`block 8: axe finds nothing at rest and with photographs attached; its form submits exactly the rows' files (${theme})`, async () => {
      const { page } = await open(BLOCK8, DESKTOP, theme);
      assert.deepEqual(await axe(page), []);
      await give(page, [jpg("north-stair.jpg"), jpg("breaker.jpg"), jpg("pan.jpg")]);
      await settle(page);
      await page.getByRole("button", { name: "Remove breaker.jpg" }).click();
      await settle(page);
      assert.deepEqual(await axe(page), []);
      await page.getByRole("button", { name: "Send report" }).click();
      await settle(page);
      assert.deepEqual(await page.evaluate(() => window.report), ["north-stair.jpg", "pan.jpg"]);
      await page.close();
    });
  }

  test("block 8 at 1440: the file field and its rows are in one FormGrid column, never across the card", async () => {
    const { page } = await open(`import { ReportIncident } from "../../blocks/report-incident/report-incident.tsx";\n${render("<div style={{ maxWidth: 880 }}><ReportIncident /></div>")}`, DESKTOP);
    await give(page, [jpg("north-stair.jpg")]);
    await settle(page);
    const [field, rows] = await page.evaluate(() => [document.querySelector(".basalt-file-drop").getBoundingClientRect(), document.querySelector(".basalt-file-rows").getBoundingClientRect()].map((r) => [r.left, r.right]));
    assert.ok(Math.abs(field[0] - rows[0]) < 0.5 && Math.abs(field[1] - rows[1]) < 0.5, `the rows share the field's column: ${field} against ${rows}`);
    await page.close();
  });
});
