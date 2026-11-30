// CIMIP's re-vendor at 7279d6ac, stages 1 to 3 (BACKLOG, 30 Nov; evidence in CIMIP's `docs/basalt-gaps.md`): seven faults, each fixed as engineering that
// restores documented behaviour or adds a prop that draws nothing unless given. (1) The tray draws an arrival the reader's own press brought at once; (2)
// `useFocusNet` catches a control that blurred just before it was removed, in WebKit too; (3) `useRouteFocus` on a pop lets go of the page that left's
// title; (4) a stage's clock writes the instant in `datetime`; (5) `Sparkline` takes `timeZoneName`; (6) `CommandMenu` keeps Enter, the arrows, Escape
// and Backspace typed before its field has focus from the page; (7) `DialogContent form` draws a real form, so `submitOnModEnter` finds its action.
// The review pass (Neon's and Astra's blocking items) is at the end, in Chromium and WebKit. Driven in Chromium (and item 2 in WebKit) against the built package and its stylesheet. Synthetic data in two unlike domains (a bakery and a tide gauge).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { webkit } from "playwright";

import { bundleFixture, fixturePage, launch, pkg, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const WIDE = { viewport: { width: 1440, height: 900 } };
const DESKTOP = { viewport: { width: 1000, height: 800 } };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, standards: true, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; } button, input, textarea { font: inherit; }" });
  await settle(page);
  return { page, errors };
};
const rect = (page, selector) => page.evaluate((s) => { const r = document.querySelector(s)?.getBoundingClientRect(); return r ? { x: r.x, y: r.y, width: r.width, height: r.height } : null; }, selector);
const keys = (page) => page.evaluate(() => [...document.querySelectorAll(".basalt-tray-row[data-tray-key]")].map((r) => r.getAttribute("data-tray-key")));
const focused = (page) => page.evaluate(() => document.activeElement?.id || document.activeElement?.tagName);

// ---- 1. The tray
describe("1: the tray draws what the reader's own press asked for", () => {
  // Show on row b opens a list of three people as rows above it (CIMIP's waiting list); Approve on row c does nothing.
  const TRAY = (where) => `
function App() {
  const [rows, setRows] = React.useState(["a", "b", "c"]); window.set = setRows;
  const [shown, setShown] = React.useState(false);
  const all = rows.flatMap((k) => (k === "b" && shown ? ["p1", "p2", "p3", "b"] : [k]));
  const tray = <B.Tray label="Waiting on you" summary={(n) => n + " waiting"}>
    {all.map((k) => <B.TrayRow key={k} actions={k === "b" ? <B.Button size="sm" id="show" onClick={() => setShown((s) => !s)}>{shown ? "Hide" : "Show"}</B.Button> : <B.Button size="sm" className={"act-" + k}>Approve</B.Button>}>Order {k} needs a second proof</B.TrayRow>)}
  </B.Tray>;
  return ${where === "foot" ? `<B.AppShell brand={<span>Bakery</span>} brandLabel="Bakery home" sidebar={<span />} header={<B.AppHeader title="Orders" />} foot={tray}><div style={{ height: 1200 }} /></B.AppShell>` : `<div style={{ padding: 24 }}>{tray}<div style={{ height: 1200 }} /></div>`};
}
${render("<App />")}`;

  for (const where of ["head", "foot"]) {
    test(`a tray at the page's ${where}: Show pressed under the pointer draws its rows at once, where they belong; an arrival the reader did not ask for is still held`, async () => {
      const { page } = await open(TRAY(where), WIDE);
      try {
        const box = await rect(page, "#show");
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.up();
        await settle(page);
        assert.deepEqual(await keys(page), ["a", "p1", "p2", "p3", "b", "c"], "the list is drawn with the pointer still on the tray, in the app's order");
        // The press's window has closed: an arrival from elsewhere moves no row under the pointer.
        await page.waitForTimeout(50);
        const at = await rect(page, "#show");
        const pointer = { x: at.x + at.width / 2, y: at.y + at.height / 2 };
        await page.mouse.move(pointer.x, pointer.y);
        await page.evaluate(() => window.set(["z", "a", "b", "c"]));
        await settle(page);
        assert.deepEqual(await rect(page, "#show"), at, "an arrival nobody pressed for is held: Show moved 0px");
        // The keyboard presses too: Enter on Hide, the pointer still resting on the tray, takes the list away as asked (a departure keeps its seat).
        await page.focus("#show");
        await page.keyboard.press("Enter");
        await settle(page);
        await page.keyboard.press("Enter");
        await settle(page);
        const drawn = await keys(page);
        for (const k of ["p1", "p2", "p3"]) assert.ok(drawn.includes(k), `a list shown again by a key press is drawn at once: ${drawn}`);
      } finally { await page.close(); }
    });
  }
});

// ---- 2. The focus net
const NET = `function App() {
  const title = React.useRef(null);
  const [open, setOpen] = React.useState(false);
  const [rows, setRows] = React.useState(["a", "b"]);
  window.remove = (r) => setRows((all) => all.filter((x) => x !== r));
  window.removeNow = (r) => flushSync(() => window.remove(r));
  B.useFocusNet(title);
  // A single key opens the form with no opener (focus is on nothing when it is pressed).
  React.useEffect(() => { const key = (e) => { if (e.key === "u" && document.activeElement === document.body) setOpen(true); }; document.addEventListener("keydown", key); return () => document.removeEventListener("keydown", key); }, []);
  return <><h1 tabIndex={-1} ref={title} id="title">Harbour gauge</h1>
    {rows.map((r) => <button key={r} id={"decide-" + r}>Decide {r}</button>)}
    <B.Dialog open={open} onOpenChange={setOpen}><B.DialogContent form><B.SheetHeader closeLabel="Close"><B.DialogTitle>Publish a reading</B.DialogTitle></B.SheetHeader>
      <B.SheetBody><B.Field label="Note"><B.Textarea id="note" /></B.Field></B.SheetBody>
      <B.SheetFooter><B.DialogActions><B.DialogClose render={<B.Button variant="ghost">Cancel</B.Button>} /><B.Button type="submit">Publish</B.Button></B.DialogActions></B.SheetFooter>
    </B.DialogContent></B.Dialog></>;
}
${render("<App />")}`;

describe("2: useFocusNet catches a control that blurred just before it was removed", () => {
  for (const engine of ["chromium", "webkit"]) {
    test(`${engine}: a form opened by a single key with no opener, closed by Escape, lands focus on the title; so does a control blurred a task before its removal`, async () => {
      const own = engine === "webkit" ? await webkit.launch() : null;
      const host = own ?? browser;
      const page = await host.newPage(DESKTOP);
      try {
        const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
        await page.setContent(`<!doctype html><html data-theme="dark"><head><style>${css}</style></head><body><div id="root"></div></body></html>`);
        await page.addScriptTag({ content: await bundleFixture(NET) });
        await page.waitForSelector("#title");
        // The key is dispatched where focus is (on nothing), as a reader's key is.
        await page.waitForFunction(() => document.activeElement === document.body);
        await page.evaluate(() => document.body.dispatchEvent(new KeyboardEvent("keydown", { key: "u", bubbles: true })));
        await page.waitForFunction(() => document.activeElement?.id === "note");
        await page.keyboard.press("Escape");
        await page.waitForSelector(".basalt-dialog", { state: "detached" });
        await page.waitForFunction(() => document.activeElement?.id === "title", null, { timeout: 2000 }).catch(async () => assert.fail(`focus is on ${await focused(page)}`));
        // An app that blurs its control and removes it in the next task.
        await page.focus("#decide-a");
        await page.evaluate(() => { document.activeElement.blur(); setTimeout(() => window.removeNow("a"), 0); });
        await page.waitForSelector("#decide-a", { state: "detached" });
        await page.waitForFunction(() => document.activeElement?.id === "title", null, { timeout: 2000 }).catch(async () => assert.fail(`focus is on ${await focused(page)}`));
        // A control left on purpose, and removed well after, still pulls nothing.
        await page.focus("#decide-b");
        await page.evaluate(() => document.activeElement.blur());
        await page.waitForTimeout(100);
        await page.evaluate(() => window.remove("b"));
        await page.waitForSelector("#decide-b", { state: "detached" });
        await page.waitForTimeout(100);
        assert.equal(await page.evaluate(() => document.activeElement === document.body), true, "a control left on purpose and removed later pulls nothing");
      } finally { await page.close(); await own?.close(); }
    });
  }
});

// ---- 3. Route focus on a pop
describe("3: useRouteFocus on Back lets go of the page that left", () => {
  const ROUTES = `
function App() {
  const title = React.useRef(null);
  const [at, setAt] = React.useState({ key: "room", how: "push", give: false, picture: false });
  window.go = (key, how, more = {}) => setAt({ key, how, give: false, picture: false, ...more });
  // The room lands in its message field; the list of past incidents on the shared title.
  const target = at.key === "room" ? () => document.getElementById("field") : title;
  B.useRouteFocus({ key: at.key, title: at.key === "room" ? "Room" : "Past incidents", target, navigation: at.how });
  // An app that gives focus back on Back (the row the reader came from).
  React.useLayoutEffect(() => { if (at.give) document.getElementById("came-from")?.focus(); }, [at]);
  return <><h1 tabIndex={-1} ref={title} id="title">{at.key === "room" ? "Tide room" : "Past incidents"}</h1>
    {at.key === "room" ? <><textarea id="field" aria-label="Message" /><button id="came-from">Back to the list</button></> : null}
    {at.key !== "room" || at.picture ? <div aria-hidden={at.picture ? "true" : undefined}><a href="#i1" id="row">INC-0066</a></div> : null}</>;
}
${render("<App />")}`;

  test("Back from a page whose title had focus lands on the new page's own place; focus the app gives back is kept", async () => {
    const { page } = await open(ROUTES);
    try {
      await page.evaluate(() => window.go("past", "push"));
      await page.waitForFunction(() => document.activeElement?.id === "title");
      await page.evaluate(() => window.go("room", "pop"));
      await page.waitForFunction(() => document.activeElement?.id === "field", null, { timeout: 2000 }).catch(async () => assert.fail(`focus stayed on ${await focused(page)}`));
      assert.equal(await page.evaluate(() => document.title), "Room");
      // Back with the app giving focus back to a control of the new page: kept.
      await page.evaluate(() => window.go("past", "push"));
      await page.waitForFunction(() => document.activeElement?.id === "title");
      await page.evaluate(() => window.go("room", "pop", { give: true }));
      await page.waitForTimeout(100);
      assert.equal(await focused(page), "came-from", "focus the app gave back stays");
      // Back with focus left on the old page's row, which is now only a picture (aria-hidden) while the room draws: not kept.
      await page.evaluate(() => window.go("past", "push"));
      await page.waitForFunction(() => document.activeElement?.id === "title");
      await page.focus("#row");
      await page.evaluate(() => window.go("room", "pop", { picture: true }));
      await page.waitForFunction(() => document.activeElement?.id === "field", null, { timeout: 2000 }).catch(async () => assert.fail(`focus stayed on ${await focused(page)}`));
    } finally { await page.close(); }
  });
});

// ---- 4. A stage's clock
describe("4: StageRail and StageList write the instant in a clock's datetime", () => {
  test("time=clock: datetime is the full ISO instant with its offset, in a rail and in a list, today and on another day", async () => {
    const now = Date.UTC(2026, 10, 30, 20, 0);
    const today = Date.UTC(2026, 10, 30, 9, 6, 30);
    const yesterday = Date.UTC(2026, 10, 29, 23, 52);
    const { page } = await open(render(`<div>
      <B.StageRail label="Bake" time="clock" timeZone="America/Chicago" now={${now}}><B.RunStage name="Proof" state="success" start={${today}} end={${today + 60000}} /><B.RunStage name="Bake" state="failed" start={${yesterday}} /></B.StageRail>
      <B.StageList label="Bake list" time="clock" timeZone="America/Chicago" now={${now}}><B.RunStage name="Proof" state="success" start={${today}} end={${today + 60000}} /><B.RunStage name="Bake" state="failed" start={${yesterday}} /></B.StageList>
    </div>`));
    try {
      const read = (scope) => page.evaluate((s) => [...document.querySelectorAll(`${s} .basalt-run-clock time`)].map((el) => el.getAttribute("datetime")), scope);
      const want = [new Date(today).toISOString(), new Date(yesterday).toISOString()];
      assert.deepEqual([...new Set(await read(".basalt-run-rail"))], want);
      assert.deepEqual([...new Set(await read(".basalt-run-stages"))], want);
      // The drawn clock is still the zone's (09:06 UTC is 3:06 AM in Chicago).
      assert.match(await page.$eval(".basalt-run-rail .basalt-run-clock time", (el) => el.textContent), /3:06/);
    } finally { await page.close(); }
  });
});

// ---- 5. Sparkline's zone
describe("5: Sparkline takes timeZoneName", () => {
  const T0 = Date.UTC(2026, 10, 30, 14, 0);
  const LINE = (extra, span = 3_600_000) => render(`<div style={{ width: 480 }}><B.Sparkline label="Tide, m" data={[1.2, 1.4, 1.1, 1.6]} times={[${T0}, ${T0 + span / 3}, ${T0 + (2 * span) / 3}, ${T0 + span}]} timeZone="America/Chicago" marks={[{ time: ${T0 + span / 3}, label: "Calibration" }]} ${extra} /></div>`);
  const read = (page) => page.evaluate(() => ({
    lane: [...document.querySelectorAll(".basalt-sparkline-times > span")].map((el) => el.textContent),
    key: document.querySelector(".basalt-sparkline-key-item > span")?.textContent,
    said: document.querySelector(".basalt-sparkline svg[role='img']")?.getAttribute("aria-label"),
  }));

  test("given, each clock names its zone (the lane, the key and the image's name); left out, none; a span of days writes days", async () => {
    let { page } = await open(LINE(`timeZoneName="short"`));
    try {
      const named = await read(page);
      assert.match(named.lane[0], /^8:00.AM\u00a0CST$/);
      assert.match(named.lane[2], /9:00.AM\u00a0CST$/);
      assert.match(named.key, /^8:20.AM\u00a0CST Calibration$/);
      assert.match(named.said, /8:00.AM\u00a0CST to 9:00.AM\u00a0CST/);
      assert.match(named.said, /Calibration at 8:20.AM\u00a0CST/);
    } finally { await page.close(); }
    ({ page } = await open(LINE(`timeZoneName="shortOffset"`)));
    try { assert.match((await read(page)).lane[0], /8:00.AM\u00a0GMT-6$/); } finally { await page.close(); }
    ({ page } = await open(LINE("")));
    try {
      const plain = await read(page);
      assert.match(plain.lane[0], /^8:00.AM$/, "no zone unless asked");
      assert.match(plain.key, /^8:20.AM Calibration$/);
    } finally { await page.close(); }
    ({ page } = await open(LINE(`timeZoneName="short"`, 4 * 86_400_000)));
    try { assert.match((await read(page)).lane[0], /^Nov\u00a030$/, "a day is written without a zone"); } finally { await page.close(); }
  });
});

// ---- 6. CommandMenu's opening
describe("6: CommandMenu keeps the keys typed before its field has focus from the page", () => {
  const OPENER = `
const RECIPES = [{ label: "Recipes", commands: [
  { id: "soup", label: "Tomato soup", onSelect: () => { window.log.push("ran:soup"); } },
  { id: "pie", label: "Apple pie", onSelect: () => { window.log.push("ran:pie"); } },
] }];
window.log = [];
function App() {
  const [shown, setShown] = React.useState(false);
  // Opened in one task with the keys that follow it, before the dialog has moved focus: the gap, made certain.
  window.openNow = () => flushSync(() => setShown(true));
  return <>
    <textarea id="message" onKeyDown={(e) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); setShown(true); return; }
      if (e.key === "Enter") { e.preventDefault(); window.log.push("sent:" + e.target.value); }
      if (e.key.startsWith("Arrow") || e.key === "Backspace" || e.key === "Escape") window.log.push("page:" + e.key);
    }} defaultValue="draft" />
    <B.CommandMenu open={shown} onOpenChange={(next) => { window.log.push("open:" + next); setShown(next); }} groups={RECIPES} />
  </>;
}
${render("<App />")}`;
  /** Opens the menu and sends keys to the page's field in the same task, as keys typed in the moment before focus moves are; what each key did. */
  const burst = (page, sent) => page.evaluate((list) => {
    const field = document.getElementById("message");
    field.focus();
    window.openNow();
    const out = { focus: document.activeElement?.id, prevented: [] };
    for (const key of list) {
      const event = new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true });
      field.dispatchEvent(event);
      out.prevented.push(event.defaultPrevented);
    }
    return out;
  }, sent);

  test("in the moment before focus moves: Enter and the arrows reach nothing, Backspace takes a letter back, Escape closes the menu", async () => {
    const { page } = await open(OPENER);
    try {
      const keys = ["p", "i", "e", "Backspace", "ArrowDown", "ArrowUp", "Enter"];
      const out = await burst(page, keys);
      assert.equal(out.focus, "message", "the keys were sent while focus was still on the page's field");
      assert.deepEqual(out.prevented, keys.map(() => true), "each key was taken from the page");
      await page.waitForFunction(() => document.activeElement?.classList.contains("basalt-command-input"));
      assert.equal(await page.inputValue(".basalt-command-input"), "pi", "Backspace took the last letter back");
      assert.equal(await page.inputValue("#message"), "draft", "nothing typed into the page's field");
      assert.deepEqual(await page.evaluate(() => window.log), [], "Enter sent no draft and the arrows and Backspace reached nothing on the page");
      // Closed, the page's keys are its own again.
      await page.keyboard.press("Escape");
      await page.waitForSelector(".basalt-command", { state: "detached" });
      await page.focus("#message");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.log.at(-1)), "sent:draft");
    } finally { await page.close(); }
  });

  test("Escape in that moment closes the menu and reaches nothing on the page", async () => {
    const { page } = await open(OPENER);
    try {
      const out = await burst(page, ["p", "Escape"]);
      assert.equal(out.focus, "message");
      assert.deepEqual(out.prevented, [true, true]);
      await page.waitForSelector(".basalt-command", { state: "detached" });
      assert.deepEqual(await page.evaluate(() => window.log), ["open:false"], "Escape closed the menu, and the page heard nothing");
    } finally { await page.close(); }
  });

  test("once the menu's field has focus the capture is gone: Backspace, the arrows and Enter are the menu's own", async () => {
    const { page } = await open(OPENER);
    try {
      await page.focus("#message");
      await page.keyboard.press("ControlOrMeta+k");
      await page.waitForFunction(() => document.activeElement?.matches("[cmdk-input]"));
      await page.keyboard.type("soupx");
      await page.keyboard.press("Backspace");
      assert.equal(await page.inputValue(".basalt-command-input"), "soup");
      await page.keyboard.press("Enter");
      await page.waitForFunction(() => window.log.includes("ran:soup"));
    } finally { await page.close(); }
  });
});

// ---- 7. The form dialog's form
describe("7: DialogContent form draws a real form", () => {
  const FORM = `
window.pressed = 0; window.submits = 0;
function App() {
  return <B.Dialog defaultOpen><B.DialogContent form id="dialog" onSubmit={() => { window.submits += 1; }}>
    <B.SheetHeader closeLabel="Close"><B.DialogTitle>Publish an update</B.DialogTitle></B.SheetHeader>
    <B.SheetBody><B.Field label="Headline"><B.Input id="headline" /></B.Field><B.Field label="Update"><B.Textarea id="update" submitOnModEnter /></B.Field></B.SheetBody>
    <B.SheetFooter><B.DialogActions><B.DialogClose render={<B.Button variant="ghost">Cancel</B.Button>} /><B.Button type="submit" id="publish" onClick={() => { window.pressed += 1; }}>Publish</B.Button></B.DialogActions></B.SheetFooter>
  </B.DialogContent></B.Dialog>;
}
${render("<App />")}`;

  test("Mod+Enter in its text area and Enter in a one-line field press the foot's submit; the page never navigates; the form draws no box", async () => {
    const { page } = await open(FORM);
    try {
      const href = await page.evaluate(() => location.href);
      assert.equal(await page.evaluate(() => { const own = document.querySelector("#dialog form.basalt-dialog-form"); return document.querySelector("#update").form === own && document.querySelector("#publish").form === own && document.querySelector("#headline").form === own; }), true, "one form owns the fields and the action");
      await page.focus("#update");
      await page.keyboard.type("Gauge back online");
      await page.keyboard.press("ControlOrMeta+Enter");
      assert.equal(await page.evaluate(() => window.pressed), 1, "Mod+Enter pressed Publish");
      assert.equal(await page.inputValue("#update"), "Gauge back online", "no new line");
      await page.focus("#headline");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.pressed), 2, "Enter in a one-line field pressed Publish");
      assert.equal(await page.evaluate(() => window.submits), 2, "the content's onSubmit hears each submit");
      await page.waitForTimeout(100);
      assert.equal(await page.evaluate(() => location.href), href, "the browser's submit was cancelled");
      // The form is a hidden sibling after the parts, never around them: the head, body and foot are the dialog's own children, as before.
      const shape = await page.evaluate(() => {
        const dialog = document.querySelector("#dialog");
        const form = dialog.querySelector("form.basalt-dialog-form");
        return { parent: form.parentElement === dialog, empty: form.children.length, boxes: form.getClientRects().length, parts: [...dialog.children].map((el) => el.className.split(" ")[0]) };
      });
      assert.deepEqual(shape, { parent: true, empty: 0, boxes: 0, parts: ["basalt-sheet-head", "basalt-sheet-body-host", "basalt-sheet-foot", "basalt-dialog-form"] });
    } finally { await page.close(); }
  });

  test("a form of the app's own inside it is kept: nothing nests, and the app's action submits the app's form", async () => {
    const { page } = await open(`
window.got = 0;
function App() {
  return <B.Dialog defaultOpen><B.DialogContent form id="dialog">
    <B.SheetHeader closeLabel="Close"><B.DialogTitle>Declare a flood watch</B.DialogTitle></B.SheetHeader>
    <B.SheetBody><B.Form id="own" onSubmit={(e) => { e.preventDefault(); window.got += 1; }}><B.Field label="Where"><B.Input id="where" /></B.Field></B.Form></B.SheetBody>
    <B.SheetFooter><B.DialogActions><B.Button type="submit" form="own" id="declare">Declare</B.Button></B.DialogActions></B.SheetFooter>
  </B.DialogContent></B.Dialog>;
}
${render("<App />")}`);
    try {
      const href = await page.evaluate(() => location.href);
      assert.equal(await page.evaluate(() => document.querySelectorAll("form form").length), 0, "no form inside another");
      assert.deepEqual(await page.evaluate(() => [document.querySelector("#where").form?.id, document.querySelector("#declare").form?.id, document.querySelector("#where").hasAttribute("form")]), ["own", "own", false], "the app's form keeps its own");
      await page.click("#declare");
      await page.focus("#where");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.got), 2, "the app's form heard its action and Enter");
      assert.equal(await page.evaluate(() => location.href), href);
    } finally { await page.close(); }
  });
});

// ---- The review pass (Neon's review and Astra's red team of #237), each in Chromium and WebKit, on a development build so React's own errors are seen.
const ENGINES = ["chromium", "webkit"];
let webkitBrowser;
after(async () => { await webkitBrowser?.close(); });
/** The fixture as an app's development build bundles it, on a page of `engine`'s with the real stylesheet; the console's errors are collected. */
async function devPage(engine, body, { viewport = { width: 1000, height: 800 }, padding = 0 } = {}) {
  const { build } = await import("esbuild");
  const host = engine === "webkit" ? (webkitBrowser ??= await webkit.launch()) : browser;
  const page = await host.newPage({ viewport });
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
  page.on("pageerror", (error) => errors.push(error.message));
  const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
  await page.setContent(`<!doctype html><html data-theme="dark" lang="en"><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><style>body { margin: 0; padding: ${padding}px; background: var(--basalt-surface-page); color: var(--basalt-text-primary); }</style></head><body><div id="root"></div></body></html>`);
  const script = (await build({
    stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import { flushSync } from "react-dom"; import * as B from "./dist/index.js"; ${body}`, resolveDir: pkg, loader: "tsx" },
    bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' },
  })).outputFiles[0].text;
  await page.addScriptTag({ content: script });
  return { page, errors };
}

describe("review 1: DialogContent form never nests a form and never draws its parts again", () => {
  const STEPS = `
window.log = { mounts: 0, submits: 0, own: 0, late: 0, pressed: 0 };
function Counter() { React.useEffect(() => { window.log.mounts += 1; }, []); return null; }
function Late() {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => { const t = setTimeout(() => setReady(true), 150); return () => clearTimeout(t); }, []);
  return ready ? <form id="late" onSubmit={(e) => { e.preventDefault(); window.log.late += 1; }}><B.Field label="Gauge"><B.Input id="late-input" /></B.Field></form> : <p id="loading">Loading gauges</p>;
}
function App() {
  const [step, setStep] = React.useState("own");
  window.step = setStep;
  return <B.Dialog defaultOpen><B.DialogContent form id="dialog" onSubmit={() => { window.log.submits += 1; }}>
    <B.SheetHeader closeLabel="Close"><B.DialogTitle>Declare a flood watch</B.DialogTitle></B.SheetHeader>
    <B.SheetBody><Counter /><B.Field label="Draft"><B.Input id="draft" /></B.Field>
      {step === "own" ? <B.Form id="own" onSubmit={(e) => { e.preventDefault(); window.log.own += 1; }}><B.Field label="Where"><B.Input id="where" /></B.Field></B.Form> : null}
      {step === "plain" ? <B.Field label="Note"><B.Textarea id="note" submitOnModEnter /></B.Field> : null}
      {step === "late" ? <Late /> : null}
    </B.SheetBody>
    <B.SheetFooter><B.DialogActions><B.Button type="submit" id="publish" onClick={() => { window.log.pressed += 1; }}>Publish</B.Button></B.DialogActions></B.SheetFooter>
  </B.DialogContent></B.Dialog>;
}
createRoot(document.getElementById("root")).render(<App />);`;
  const owner = (page, selector) => page.evaluate((s) => { const f = document.querySelector(s)?.form; return f ? (f.id === "own" || f.id === "late" ? f.id : f.classList.contains("basalt-dialog-form") ? "dialog" : f.id) : null; }, selector);

  for (const engine of ENGINES) {
    test(`${engine}: an app's form at opening, plain fields after it, and a form that arrives later: each control's owner is right, its keys work, nothing mounts twice, no React error`, async () => {
      const { page, errors } = await devPage(engine, STEPS);
      try {
        await page.waitForSelector("#where");
        const href = await page.evaluate(() => location.href);
        assert.equal(await page.evaluate(() => document.querySelectorAll("form form").length), 0, "no form inside another");
        assert.equal(await owner(page, "#where"), "own");
        assert.equal(await owner(page, "#draft"), "dialog", "a field outside the app's form is the dialog's");
        await page.focus("#where");
        await page.keyboard.press("Enter");
        assert.equal(await page.evaluate(() => window.log.own), 1, "Enter in the app's form submits the app's form");
        await page.fill("#draft", "High water at 14:10");
        // Step two: no form of the app's; the text area and the action are the dialog's form's.
        await page.evaluate(() => window.step("plain"));
        await page.waitForSelector("#note");
        await page.waitForFunction(() => document.querySelector("#note")?.form !== null);
        assert.equal(await owner(page, "#note"), "dialog");
        await page.focus("#note");
        await page.keyboard.type("Rising");
        await page.keyboard.press("ControlOrMeta+Enter");
        assert.equal(await page.evaluate(() => window.log.pressed), 1, "Mod+Enter pressed Publish");
        // Step three: a child draws its own form after a moment.
        await page.evaluate(() => window.step("late"));
        await page.waitForSelector("#late-input");
        assert.equal(await page.evaluate(() => document.querySelectorAll("form form").length), 0);
        await page.waitForFunction(() => document.querySelector("#late-input")?.form?.id === "late");
        await page.focus("#late-input");
        await page.keyboard.press("Enter");
        assert.equal(await page.evaluate(() => window.log.late), 1, "Enter in the late form submits it");
        await page.waitForTimeout(100);
        assert.equal(await page.evaluate(() => location.href), href, "nothing navigated");
        assert.equal(await page.inputValue("#draft"), "High water at 14:10", "the draft is kept");
        assert.equal(await page.evaluate(() => window.log.mounts), 1, "the content mounted once");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
});

describe("review 2: the tray's seats and a requested list that arrives later", () => {
  const TRAY = `
function App() {
  const [rows, setRows] = React.useState(["a", "b", "c"]); window.set = setRows;
  const [shown, setShown] = React.useState(false);
  const all = rows.flatMap((k) => (k === "b" && shown ? ["p1", "p2", "p3", "b"] : [k]));
  const toggle = () => { const go = () => setShown((s) => !s); if (window.delay) setTimeout(go, window.delay); else go(); };
  return <div style={{ padding: 24 }}><B.Tray label="Waiting on you" summary={(n) => n + " waiting"}>
    {all.map((k) => <B.TrayRow key={k} actions={k === "b" ? <B.Button size="sm" id="show" onClick={toggle}>{shown ? "Hide" : "Show"}</B.Button> : <B.Button size="sm">Approve</B.Button>}>Order {k} needs a second proof</B.TrayRow>)}
  </B.Tray></div>;
}
createRoot(document.getElementById("root")).render(<App />);`;
  const state = (page) => page.evaluate(() => ({
    rows: [...document.querySelectorAll(".basalt-tray-row[data-tray-key]")].map((r) => r.getAttribute("data-tray-key")),
    seats: [...document.querySelectorAll("[data-tray-seat]")].map((r) => r.getAttribute("data-tray-seat")),
    show: Math.round(document.querySelector("#show").getBoundingClientRect().top),
  }));

  for (const engine of ENGINES) {
    test(`${engine}: Show, Hide, Show, Hide under the pointer: one place a key, no empty seat left behind, Show where it was each time`, async () => {
      const { page, errors } = await devPage(engine, TRAY, { viewport: { width: 1440, height: 900 } });
      try {
        await page.waitForSelector("#show");
        const box = await page.locator("#show").boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.focus("#show");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(50);
        const first = await state(page);
        assert.deepEqual(first.rows, ["a", "p1", "p2", "p3", "b", "c"]);
        await page.keyboard.press("Enter");
        await page.waitForTimeout(50);
        assert.deepEqual((await state(page)).seats, ["p1", "p2", "p3"], "Hide under the pointer keeps the seats");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(50);
        const again = await state(page);
        assert.deepEqual(again.rows, ["a", "p1", "p2", "p3", "b", "c"]);
        assert.deepEqual(again.seats, [], "the rows took their seats back");
        assert.equal(again.show, first.show, "Show is where it was the first time");
        await page.keyboard.press("Enter");
        await page.waitForTimeout(50);
        assert.deepEqual((await state(page)).seats, ["p1", "p2", "p3"], "one seat a key");
        assert.deepEqual(errors, [], "no duplicate key");
      } finally { await page.close(); }
    });

    test(`${engine}: Show's list arriving 100ms after the press sits beside Show; an arrival nobody asked for in that wait is still held`, async () => {
      const { page, errors } = await devPage(engine, TRAY, { viewport: { width: 1440, height: 900 } });
      try {
        await page.waitForSelector("#show");
        await page.evaluate(() => { window.delay = 100; });
        const box = await page.locator("#show").boundingBox();
        await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
        await page.mouse.down();
        await page.mouse.up();
        await page.waitForTimeout(30);
        const before = await state(page);
        await page.evaluate(() => window.set(["z", "a", "b", "c"]));
        await page.waitForTimeout(20);
        const held = await state(page);
        assert.equal(held.show, before.show, "the unasked arrival moved nothing under the pointer");
        await page.waitForFunction(() => document.querySelector('[data-tray-key="p1"]'));
        const rows = (await state(page)).rows;
        assert.deepEqual(rows.slice(rows.indexOf("p1"), rows.indexOf("p1") + 4), ["p1", "p2", "p3", "b"], `the list sits right before Show's row: ${rows}`);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }
});

describe("review 3: useFocusNet keeps only a popup's blurred control", () => {
  const NET2 = `
function App() {
  const title = React.useRef(null);
  const [shown, setShown] = React.useState(true);
  const [open, setOpen] = React.useState(false);
  window.drop = () => flushSync(() => setShown(false));
  window.openIt = () => setOpen(true);
  window.closeIt = () => setOpen(false);
  B.useFocusNet(title);
  return <><h1 tabIndex={-1} ref={title} id="title">Harbour gauge</h1><p id="blank" style={{ height: 200 }}>Background</p>
    {shown ? <div role="listbox" aria-label="Gauges"><div role="option" aria-selected="false" tabIndex={-1} id="opt">North pier</div></div> : null}
    {shown ? <div role="dialog" aria-label="Note"><button id="inline">Inline</button></div> : null}
    <B.Dialog open={open} onOpenChange={setOpen}><B.DialogContent><B.DialogTitle>Gauge</B.DialogTitle><button id="inside">Got it</button></B.DialogContent></B.Dialog></>;
}
createRoot(document.getElementById("root")).render(<App />);`;

  for (const engine of ENGINES) {
    test(`${engine}: a blurred option of an in-flow listbox, or a button of an inline role=dialog, removed later, pulls nothing; a popup's control blurred, then a press on the page, pulls nothing`, async () => {
      const { page } = await devPage(engine, NET2);
      try {
        await page.waitForSelector("#opt");
        for (const id of ["opt", "inline"]) {
          await page.focus(`#${id}`);
          await page.evaluate(() => document.activeElement.blur());
          await page.waitForTimeout(100);
        }
        await page.evaluate(() => window.drop());
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => document.activeElement === document.body), true, `focus moved to ${await focused(page)}`);
        // A popup's control blurred with no press is kept for its removal, until the reader presses the page.
        await page.evaluate(() => window.openIt());
        await page.waitForFunction(() => document.activeElement?.id === "inside");
        await page.evaluate(() => document.activeElement.blur());
        await page.evaluate(() => document.body.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));
        await page.evaluate(() => window.closeIt());
        await page.waitForSelector("#inside", { state: "detached" });
        await page.waitForTimeout(150);
        assert.equal(await page.evaluate(() => document.activeElement === document.body), true, `focus moved to ${await focused(page)}`);
      } finally { await page.close(); }
    });
  }
});

describe("review 4: useRouteFocus forgets a landing two changes old, and keeps what the app gives back", () => {
  const ROUTES2 = `
function App() {
  const title = React.useRef(null);
  const [at, setAt] = React.useState({ key: "start", how: "push", control: false, give: null });
  window.go = (key, how, more = {}) => setAt({ key, how, control: false, give: null, ...more });
  const targets = { start: title, a: () => document.getElementById("shell-btn"), b: title, c: title, row: title, field: () => document.getElementById("field") };
  B.useRouteFocus({ key: at.key, title: at.key, target: targets[at.key], navigation: at.how, fromControl: at.control });
  React.useLayoutEffect(() => { if (at.give) document.getElementById(at.give)?.focus(); }, [at]);
  return <><h1 tabIndex={-1} ref={title} id="title">{at.key}</h1><button id="shell-btn">Shell</button>
    {at.key === "row" ? <a href="#r" id="row">INC-0066</a> : null}{at.key === "field" ? <textarea id="field" aria-label="Message" /> : null}</>;
}
createRoot(document.getElementById("root")).render(<App />);`;

  for (const engine of ENGINES) {
    test(`${engine}: push A (lands a shell button), B by a control, pop C that gives the button back: kept; push, pop restoring a row, pop restoring the shared title: kept`, async () => {
      const { page } = await devPage(engine, ROUTES2);
      try {
        await page.waitForSelector("#title");
        await page.evaluate(() => window.go("a", "push"));
        await page.waitForFunction(() => document.activeElement?.id === "shell-btn");
        await page.evaluate(() => window.go("b", "push", { control: true }));
        await page.waitForTimeout(50);
        await page.evaluate(() => window.go("c", "pop", { give: "shell-btn" }));
        await page.waitForTimeout(100);
        assert.equal(await focused(page), "shell-btn", "Neon: focus the app gave back on a later pop is kept");
        // Astra: a push to the shared title, a pop that restores a row, then a pop that restores the shared title on a page whose own place is a field.
        await page.evaluate(() => window.go("b", "push"));
        await page.waitForFunction(() => document.activeElement?.id === "title");
        await page.evaluate(() => window.go("row", "pop", { give: "row" }));
        await page.waitForTimeout(100);
        assert.equal(await focused(page), "row");
        await page.evaluate(() => window.go("field", "pop", { give: "title" }));
        await page.waitForTimeout(100);
        assert.equal(await focused(page), "title", "the title the app gave back is kept");
        // And the fault the item fixed still holds: the title left behind by a push is not kept on Back.
        await page.evaluate(() => window.go("b", "push"));
        await page.waitForFunction(() => document.activeElement?.id === "title");
        await page.evaluate(() => window.go("field", "pop"));
        await page.waitForFunction(() => document.activeElement?.id === "field", null, { timeout: 2000 }).catch(async () => assert.fail(`focus stayed on ${await focused(page)}`));
      } finally { await page.close(); }
    });
  }
});

describe("review 5: a long zone name never widens a phone", () => {
  const T0 = Date.UTC(2026, 10, 30, 14, 0);
  const LINE = `createRoot(document.getElementById("root")).render(<B.Sparkline label="Tide, m" data={[1.2, 1.4, 1.1, 1.6]} times={[${T0}, ${T0 + 1_200_000}, ${T0 + 2_400_000}, ${T0 + 3_600_000}]} timeZone="Australia/Sydney" timeZoneName="long" marks={[{ time: ${T0 + 1_200_000}, label: "Calibration" }]} />);`;
  for (const engine of ENGINES) {
    test(`${engine}: at 390 with 16px of page padding, Australia/Sydney in long form: no sideways scroll, both ends whole inside the plot's width, the image's name complete`, async () => {
      const { page } = await devPage(engine, LINE, { viewport: { width: 390, height: 844 }, padding: 16 });
      try {
        await page.waitForSelector(".basalt-sparkline-times");
        await page.waitForTimeout(100);
        const out = await page.evaluate(() => {
          const lane = document.querySelector(".basalt-sparkline-times");
          const ends = [lane.firstElementChild, lane.lastElementChild];
          const box = lane.getBoundingClientRect();
          return {
            scroll: document.documentElement.scrollWidth,
            inside: ends.every((el) => { const r = el.getBoundingClientRect(); return r.left >= box.left - 0.5 && r.right <= box.right + 0.5; }),
            words: ends.map((el) => el.textContent),
            said: document.querySelector(".basalt-sparkline svg[role='img']").getAttribute("aria-label"),
            key: document.querySelector(".basalt-sparkline-key").getBoundingClientRect().right <= document.documentElement.clientWidth,
          };
        });
        assert.ok(out.scroll <= 390, `the page is ${out.scroll} wide`);
        assert.ok(out.inside, "both ends inside the lane");
        assert.ok(out.key, "the key inside the page");
        for (const word of out.words) assert.match(word, /Australian Eastern Daylight Time$/, "each end whole, its zone not shortened");
        assert.match(out.said, /Australian Eastern Daylight Time to .*Australian Eastern Daylight Time/);
      } finally { await page.close(); }
    });
  }
});
