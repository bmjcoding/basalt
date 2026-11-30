// CIMIP's re-vendor at 7279d6ac, stages 1 to 3 (BACKLOG, 30 Nov; evidence in CIMIP's `docs/basalt-gaps.md`): seven faults, each fixed as engineering that
// restores documented behaviour or adds a prop that draws nothing unless given. (1) The tray draws an arrival the reader's own press brought at once; (2)
// `useFocusNet` catches a control that blurred just before it was removed, in WebKit too; (3) `useRouteFocus` on a pop lets go of the page that left's
// title; (4) a stage's clock writes the instant in `datetime`; (5) `Sparkline` takes `timeZoneName`; (6) `CommandMenu` keeps Enter, the arrows, Escape
// and Backspace typed before its field has focus from the page; (7) `DialogContent form` draws a real form, so `submitOnModEnter` finds its action.
// Driven in Chromium (and item 2 in WebKit) against the built package and its stylesheet. Synthetic data in two unlike domains (a bakery and a tide gauge).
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
      assert.equal(await page.evaluate(() => document.querySelector("#update").form === document.querySelector("#dialog form") && document.querySelector("#publish").form === document.querySelector("#dialog form")), true, "one form owns the field and the action");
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
      // No box: the head, body and foot are still the dialog's own flex items, edge to edge, the foot at its bottom.
      const geometry = await page.evaluate(() => {
        const dialog = document.querySelector("#dialog");
        const form = dialog.querySelector("form");
        const d = dialog.getBoundingClientRect();
        const head = dialog.querySelector(".basalt-sheet-head").getBoundingClientRect();
        const foot = dialog.querySelector(".basalt-sheet-foot").getBoundingClientRect();
        const rim = (d.width - dialog.clientWidth) / 2;
        return { display: getComputedStyle(form).display, boxes: form.getClientRects().length, top: head.top - d.top - rim, bottom: d.bottom - foot.bottom - rim, width: foot.width - dialog.clientWidth };
      });
      assert.equal(geometry.display, "contents");
      assert.equal(geometry.boxes, 0);
      for (const side of ["top", "bottom", "width"]) assert.ok(Math.abs(geometry[side]) <= 0.5, `${side}: ${geometry[side]}`);
    } finally { await page.close(); }
  });

  test("a form of the app's own inside it is kept: Basalt draws none, and the app's action submits the app's form", async () => {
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
      assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#dialog form")].map((f) => f.id)), ["own"], "one form, the app's");
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector("#dialog .basalt-dialog-form")).display), "contents");
      await page.click("#declare");
      await page.focus("#where");
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.got), 2, "the app's form heard its action and Enter");
      assert.equal(await page.evaluate(() => location.href), href);
    } finally { await page.close(); }
  });
});
