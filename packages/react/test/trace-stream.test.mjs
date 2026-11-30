// The trace as an event stream (the event-trace council, .review/council/event-trace/decision.md, section 10; DECISIONS 507 and 508). A fact's seat, word and
// name; the clock in the list's locale and zone, one column across root and nested rows; the stacked form under 480 (clock, result, length; no dot leads or
// trails; a ticking length moves nothing; 44 on touch and 46 with a fine pointer; no overflow); day rules; newest first (the gate, nested rows, the count,
// the press, a leading day rule in TraceList and EventLog); the reader's rules with the head as the edge; windowing (the reader's row holds in Chromium and
// WebKit, history neither fades nor counts, focus when the control goes); axe in both themes, reduced motion, the hold and forced colours; the warnings.
// Written and not run (DECISIONS 359): driven against the built package with the real stylesheet.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";
import { webkit } from "playwright";

import { distModule, fixturePage, launch, pkg, settle, tick } from "./support.mjs";

const { formatClock } = await import(pathToFileURL(path.join(pkg, "dist", "time-format.js")).href);
const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const open = async (body, options = {}, using = browser) => {
  const { page, errors } = await fixturePage(using, body, { viewport: { width: 900, height: 900 }, ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
const render = (app) => `createRoot(document.getElementById("root")).render(${app});`;

/** 2:04 PM in Chicago on Nov 29, 2026. */
const T0 = Date.UTC(2026, 10, 29, 20, 4, 12);
const ROW = ":scope > .basalt-disclosure > .basalt-disclosure-row";

/** A stream at `width`: a day rule, facts with and without a kind, a stateful page, a rollback with nested steps (one failed, open). */
const STREAM = (width, { time = "clock", locale = "en-US", zone = "America/Chicago", running = false } = {}) => `
const T0 = ${T0};
function App() {
  const now = Date.now();
  // Border-box: the list is the width less the padding, as every caller counts it (STREAM(479 + 48) is a 479px list).
  return <div style={{ padding: 24, width: ${width}, boxSizing: "border-box" }}>
    <B.TraceList id="stream" label="INC-2291 events" time="${time}" locale="${locale}" timeZone="${zone}" timeScale="minutes">
      <B.EventLogRule key="day">Nov 29</B.EventLogRule>
      <B.TraceStep key="alert" id="alert" icon={B.SearchGlyph} title="Alert fired: checkout-api 5xx above 5%" result="5.8%" at={T0} />
      <B.TraceStep key="bare" id="bare" title="Dana Ortiz noted: Watching." at={T0 + 30_000} />
      <B.TraceStep key="page" id="page" icon={B.SearchGlyph} state="success" title="Paged Dana Ortiz" at={T0 + 32_000} start={T0 + 32_000} end={T0 + 124_000} />
      <B.TraceStep key="roll" id="roll" icon={B.SearchGlyph} state="running" title="Rolling back deploy 4812" at={T0 + 136_000} start={${running ? "now - 9_000" : "now - 96_000"}}>
        <B.TraceList label="Steps: rolling back">
          <B.TraceStep key="drain" id="drain" icon={B.SearchGlyph} state="success" title="Drained the canary" result="0 requests left" at={T0 + 144_000} start={T0 + 144_000} end={T0 + 184_000} />
          <B.TraceStep key="deploy" id="deploy" state="failed" title="Deploy 4807 to us-east-1" result="health check timed out" at={T0 + 188_000} start={T0 + 188_000} end={T0 + 232_000} defaultOpen><p>timed out</p></B.TraceStep>
        </B.TraceList>
      </B.TraceStep>
    </B.TraceList>
  </div>;
}
${render("<App />")}`;

const rows = (page) => page.evaluate((row) => [...document.querySelectorAll(".basalt-trace-step")].map((li) => {
  const r = li.querySelector(row);
  const clock = li.querySelector(":scope > .basalt-disclosure .basalt-disclosure-meta > .basalt-trace-clock");
  const rect = (el) => (el ? el.getBoundingClientRect() : null);
  return {
    id: li.id, state: li.dataset.state, text: r.textContent.replace(/\s+/g, " ").trim(), word: li.querySelector(":scope .basalt-trace-word")?.textContent ?? null,
    kind: li.querySelector(":scope > .basalt-disclosure .basalt-run-mark-face")?.hasAttribute("data-kind") ?? false, check: !!li.querySelector(":scope > .basalt-disclosure .basalt-run-mark-face[data-state=success]:not([data-kind])"),
    icon: !!li.querySelector(":scope > .basalt-disclosure .basalt-disclosure-mark .basalt-icon"), clock: clock?.querySelector("[data-on]")?.textContent.trim() ?? null, dateTime: clock?.getAttribute("datetime") ?? null,
    clockStart: rect(clock)?.left, clockEnd: rect(clock)?.right, height: rect(r).height, depth: li.parentElement.closest(".basalt-trace-step") ? 1 : 0,
  };
}), ROW);

describe("a fact", () => {
  test("a row with no state: no Done, no check, its icon in the seat; state=success in a stream says Done", async () => {
    const page = await open(STREAM(700));
    const all = await rows(page);
    const alert = all.find((r) => r.id === "alert");
    assert.equal(alert.state, "none", "left out, a row in a stream is a fact");
    assert.ok(!/Done/.test(alert.text), `a fact says no word: ${alert.text}`);
    assert.ok(alert.text.startsWith("Alert fired: checkout-api 5xx above 5%, 5.8%, 2:04"), `its name is sentence, result, clock: ${alert.text}`);
    assert.ok(alert.kind && alert.icon && !alert.check);
    const bare = all.find((r) => r.id === "bare");
    assert.ok(!bare.icon && !bare.check, "a fact with no icon keeps its seat empty: no check");
    assert.equal(await page.$eval("#bare .basalt-disclosure-mark", (el) => el.getBoundingClientRect().width), 16, "the seat is kept");
    const paged = all.find((r) => r.id === "page");
    assert.ok(paged.text.startsWith("Done: Paged Dana Ortiz"), `a passed step in a stream still says Done: ${paged.text}`);
    const ink = await page.evaluate(() => [getComputedStyle(document.querySelector("#alert .basalt-disclosure-title")).color, getComputedStyle(document.querySelector("#page .basalt-disclosure-title")).color]);
    assert.equal(ink[0], ink[1], "a fact's sentence is secondary, as a passed step's");
    await page.close();
  });

  test("a fact's `word`, `end`, `carried` and `since` warn in development; so do a missing icon, a row with no moment, a nested day rule and nested stream props", () => {
    const source = distModule("trace.js");
    for (const words of ["has no check to fall back on", "has no state to word", "has no length", "needs `at` (or `start`)", "a day rule stands in the root list only", "read on the root list only", "give every row of a stream a stable `key`"]) assert.ok(source.includes(words), words);
  });

  test("`start` alone on a fact is read as its clock, with no length", async () => {
    const page = await open(`function App() { return <B.TraceList label="L" time="clock" timeZone="UTC"><B.TraceStep key="a" id="a" icon={B.SearchGlyph} title="Noted" start={${T0}} /></B.TraceList>; } ${render("<App />")}`);
    assert.equal(await page.$eval("#a .basalt-trace-clock [data-on]", (el) => el.textContent.trim()), formatClock(T0, { timeZone: "UTC" }).text);
    assert.equal(await page.$("#a .basalt-run-timer"), null);
    await page.close();
  });
});

describe("the clock", () => {
  test("formatClock in the list's locale and zone, in a time with the ISO instant", async () => {
    const page = await open(STREAM(700));
    const alert = (await rows(page)).find((r) => r.id === "alert");
    assert.equal(alert.clock, formatClock(T0, { timeZone: "America/Chicago" }).text);
    assert.equal(alert.dateTime, new Date(T0).toISOString());
    await page.close();
  });

  test("from 480, every clock's end x is equal across root and nested rows", async () => {
    const page = await open(STREAM(700));
    const ends = (await rows(page)).map((r) => Math.round(r.clockEnd * 10) / 10);
    assert.equal(new Set(ends).size, 1, `one column: ${ends}`);
    await page.close();
  });

  test("under 480, every clock's start x is equal at each depth", async () => {
    for (const width of [290, 390, 479]) {
      const page = await open(STREAM(width + 48));
      const all = await rows(page);
      for (const depth of [0, 1]) {
        const starts = all.filter((r) => r.depth === depth).map((r) => Math.round(r.clockStart * 10) / 10);
        assert.equal(new Set(starts).size, 1, `${width}, depth ${depth}: ${starts}`);
      }
      await page.close();
    }
  });

  test("the seat is as wide in a 24-hour locale as its own widest form", async () => {
    const page = await open(STREAM(700, { locale: "en-GB" }));
    const [seat, widest] = await page.evaluate(() => {
      const clock = document.querySelector("#alert .basalt-trace-clock");
      const probe = document.createElement("span");
      probe.className = "basalt-trace-clock";
      probe.textContent = "22:08";
      clock.parentElement.append(probe);
      const out = [clock.getBoundingClientRect().width, probe.getBoundingClientRect().width];
      probe.remove();
      return out;
    });
    assert.ok(Math.abs(seat - widest) < 0.5, `${seat} against ${widest}`);
    await page.close();
  });

  test("time=stamp writes the 24-hour stamp to the second", async () => {
    const page = await open(STREAM(700, { time: "stamp" }));
    assert.equal((await rows(page)).find((r) => r.id === "alert").clock, "14:04:12");
    await page.close();
  });
});

describe("under 480", () => {
  test("the facts read clock, result, length on screen; no dot leads or trails; the DOM order is result, length, clock", async () => {
    const page = await open(STREAM(390 + 48));
    const order = await page.evaluate(() => {
      const meta = document.querySelector("#drain > .basalt-disclosure .basalt-disclosure-meta");
      const drawn = [...meta.children].filter((el) => el.getBoundingClientRect().width > 0 && !el.classList.contains("basalt-said"));
      return { screen: drawn.sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left).map((el) => el.className.split(" ")[0]), dom: [...meta.children].map((el) => el.className.split(" ")[0]) };
    });
    assert.deepEqual(order.screen, ["basalt-trace-clock", "basalt-dot-sep", "basalt-trace-result", "basalt-dot-sep", "basalt-run-timer"]);
    assert.deepEqual(order.dom, ["basalt-said", "basalt-trace-result", "basalt-dot-sep", "basalt-run-timer", "basalt-dot-sep", "basalt-trace-clock"]);
    const narrow = await open(STREAM(290 + 48));
    const stray = await narrow.evaluate(() => [...document.querySelectorAll(".basalt-trace-dot")].filter((dot) => {
      const clock = dot.parentElement.querySelector(":scope > .basalt-trace-clock");
      return Math.abs(dot.getBoundingClientRect().top - clock.getBoundingClientRect().top) > 0.5;
    }).length);
    assert.equal(stray, 0, "at 290 every dot stands on its clock's line: the facts never wrap between facts, so no dot leads or trails a line");
    await narrow.close();
    const alone = await page.evaluate(() => [...document.querySelectorAll("#bare .basalt-trace-dot")].length);
    assert.equal(alone, 0, "a clock alone has no dot");
    await page.close();
  });

  test("a ticking length moves the clock and the row's height 0px across 9 s to 10 s and 59 s to 1 min", async () => {
    const body = (ms) => `function App() { return <div style={{ width: 390 }}><B.TraceList label="L" time="clock" timeZone="UTC"><B.TraceStep key="a" id="a" state="running" icon={B.SearchGlyph} title="Draining" at={${T0}} start={Date.now() - ${ms}} /></B.TraceList></div>; } ${render("<App />")}`;
    for (const [from, span] of [[9_500, 800], [59_500, 800]]) {
      const page = await open(body(from), { clock: false });
      const read = () => page.evaluate(() => ({ clock: document.querySelector("#a .basalt-trace-clock").getBoundingClientRect().left, height: document.querySelector("#a .basalt-disclosure-row").getBoundingClientRect().height }));
      const a = await read();
      await tick(page, span);
      const b = await read();
      assert.deepEqual(b, a, `from ${from}ms`);
      await page.close();
    }
  });

  test("exactly 44 on touch and 46 with a fine pointer; no overflow of the surface at 290, 390 and 479", async () => {
    const touch = await open(STREAM(390), { viewport: { width: 390, height: 1200 }, hasTouch: true, isMobile: true });
    assert.equal((await rows(touch)).find((r) => r.id === "alert").height, 44);
    await touch.close();
    for (const width of [290, 390, 479]) {
      const page = await open(STREAM(width + 48));
      assert.equal((await rows(page)).find((r) => r.id === "alert").height, 46, `${width}`);
      // A disclosure's panel is a clip box that paints nothing and reaches space-1-5 past its detail on each side, so a ring inside is whole (the stream's
      // disclosure rule); what it holds is still measured.
      const over = await page.evaluate(() => { const list = document.querySelector("#stream"); return [...list.querySelectorAll("*")].filter((el) => !el.matches(".basalt-disclosure-panel")).map((el) => `${el.className} ${el.getBoundingClientRect().right - list.getBoundingClientRect().right}`).filter((x) => Number(x.split(" ").at(-1)) > 0.5); });
      assert.deepEqual(over, [], `nothing leaves the surface at ${width}`);
      await page.close();
    }
  });
});

describe("day rules", () => {
  test("a rule in a root list is let through and is not a row", async () => {
    const page = await open(STREAM(700));
    assert.equal(await page.$eval("#stream > .basalt-event-rule", (el) => el.textContent), "Nov 29");
    assert.equal(await page.$eval("#stream > .basalt-event-rule", (el) => getComputedStyle(el).paddingInlineStart), "0px");
    assert.ok(!(await rows(page)).some((r) => r.text.includes("Nov 29")));
    await page.close();
  });
});

// ---- newest first

const FEED = (extra = "") => `
const T0 = ${T0};
const ev = (n) => ({ k: "e" + n, n });
function App() {
  const [list, setList] = React.useState([ev(30), ev(29), ev(28), ev(27), ev(26), ev(25), ev(24), ev(23), ev(22), ev(21), ev(20)]);
  const [nested, setNested] = React.useState([ev(2), ev(1)]);
  const [open, setOpen] = React.useState(true);
  window.add = (n = 1) => setList((was) => [...Array.from({ length: n }, (_, i) => ev(was[0].n + n - i)), ...was]);
  window.nest = () => setNested((was) => [ev(was[0].n + 1), ...was]);
  window.older = () => setList((was) => [...was, ev(was[was.length - 1].n - 1)]);
  window.close = () => setOpen(false);
  return <div style={{ width: 600 }}>
    <div id="port" style={{ height: 300, overflowY: "auto" }}>
      <B.TraceList id="feed" label="Feed" time="clock" timeZone="UTC" order="newest" ${extra}>
        <B.EventLogRule key="day">Nov 29</B.EventLogRule>
        {list.map((e) => <B.TraceStep key={e.k} id={e.k} icon={B.SearchGlyph} title={"Event " + e.n} at={T0 + e.n * 60_000} />)}
        <B.TraceStep key="parent" id="parent" icon={B.SearchGlyph} title="A deploy" at={T0} open={open}>
          <B.TraceList label="Its steps">{nested.map((e) => <B.TraceStep key={e.k} id={"n" + e.n} icon={B.SearchGlyph} title={"Step " + e.n} at={T0 + e.n * 1000} />)}</B.TraceList>
        </B.TraceStep>
      </B.TraceList>
    </div>
  </div>;
}
${render("<App />")}`;
// The numbered root events only (the fixture's parent row is a twelfth root step).
const count = (page) => page.$$eval('#feed > li.basalt-trace-step[id^="e"]', (els) => els.length);
const control = (page) => page.$eval(".basalt-event-feed-dock .basalt-back-to-top", (el) => ({ shown: el.hasAttribute("data-shown"), text: el.textContent.trim() }));

describe("newest first", () => {
  test("at the head and free, a row lands, fades in, and the rows under it move by transform", async () => {
    const page = await open(FEED());
    await page.mouse.move(890, 890);
    await page.evaluate(() => window.add());
    const moving = await page.evaluate(() => document.getAnimations().map((a) => a.effect?.getKeyframes?.()[0]?.transform ?? a.effect?.getKeyframes?.()[0]?.opacity).filter((v) => v !== undefined));
    assert.ok(moving.some((v) => String(v).startsWith("translateY")), "the rows under it move by transform");
    assert.ok(moving.some((v) => String(v) === "0"), "the new row fades in");
    assert.equal(await count(page), 12);
    await page.close();
  });

  for (const [name, engage] of [
    ["scrolled down", async (page) => { await page.evaluate(() => { document.querySelector("#port").scrollTop = 200; }); await tick(page, 300); }],
    ["the pointer in", async (page) => { await page.hover("#e25 .basalt-disclosure-row"); }],
    ["focus in", async (page) => { await page.evaluate(() => { const r = document.querySelector("#e25 .basalt-disclosure-row"); r.tabIndex = -1; r.focus(); }); }],
    ["a selection", async (page) => { await page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.querySelector("#e25 .basalt-disclosure-title")); getSelection().addRange(r); }); await tick(page, 50); }],
    ["the hold", async (page) => { await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held")); await tick(page, 50); }],
  ]) {
    test(`${name}: a new row waits and what is on screen moves 0px; the same for a nested row in an open parent`, async () => {
      const page = await open(FEED());
      await page.mouse.move(890, 890);
      await engage(page);
      const before = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-step")].map((li) => li.getBoundingClientRect().top));
      await page.evaluate(() => { window.add(); window.nest(); });
      await settle(page);
      const afterTops = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-step")].map((li) => li.getBoundingClientRect().top));
      assert.deepEqual(afterTops, before, "nothing moves");
      assert.equal(await count(page), 11, "the root's arrival waits out of the DOM");
      assert.equal(await page.$("#n3"), null, "the nested arrival waits too");
      assert.deepEqual(await control(page), { shown: true, text: "2 new events" }, "both are counted; the rule is not");
      await page.close();
    });
  }

  test("a nested row in a closed parent lands at once and is not counted", async () => {
    const page = await open(FEED());
    await page.evaluate(() => window.close());
    await settle(page);
    await page.hover("#e25 .basalt-disclosure-row");
    await page.evaluate(() => window.nest());
    await settle(page);
    assert.notEqual(await page.$("#n3"), null);
    assert.equal((await control(page)).shown, false);
    await page.close();
  });

  test("a press lands every waiting row, brings the head into view and focuses the first new row (a plain row, tabindex -1, no ring)", async () => {
    const page = await open(FEED());
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 200; });
    await tick(page, 300);
    await page.evaluate(() => { window.add(3); window.nest(); });
    await settle(page);
    assert.equal((await control(page)).text, "4 new events");
    await page.evaluate(() => { window.focused = []; document.addEventListener("focusin", (e) => { const row = e.target.closest?.(".basalt-trace-step"); if (row) window.focused.push(row.id); }); });
    await page.click(".basalt-event-feed-dock .basalt-back-to-top");
    await settle(page);
    assert.equal(await count(page), 14);
    assert.notEqual(await page.$("#n3"), null, "the nested row lands with them");
    const focus = await page.evaluate(() => ({ id: document.activeElement?.closest(".basalt-trace-step")?.id, tab: document.activeElement?.getAttribute("tabindex"), outline: getComputedStyle(document.activeElement).outlineStyle, path: window.focused }));
    assert.deepEqual({ ...focus, path: undefined }, { id: "e33", tab: "-1", outline: "none", path: undefined });
    assert.deepEqual(focus.path, ["e33"], "focus goes once, straight to the first new row, never by way of the feed's first row");
    await page.close();
  });

  test("the count is said once a burst settles", async () => {
    const page = await open(FEED());
    await page.evaluate(() => { window.add(); window.add(); window.add(); });
    await tick(page, 600);
    assert.equal(await page.$eval(".basalt-event-feed [role='status']", (el) => el.textContent), "3 new events");
    await page.close();
  });

  test("a row put below (history) lands at once, never fades and is never counted", async () => {
    const page = await open(FEED());
    await page.hover("#e25 .basalt-disclosure-row");
    await page.evaluate(() => window.older());
    const fades = await page.evaluate(() => document.getAnimations().length);
    await settle(page);
    assert.notEqual(await page.$("#e19"), null);
    assert.equal(fades, 0);
    assert.equal((await control(page)).shown, false);
    await page.close();
  });

  test("a drawn row's mark and word change while others wait", async () => {
    const body = `
function App() {
  const [state, setState] = React.useState("running");
  const [list, setList] = React.useState(["b", "a"]);
  window.go = () => { setState("failed"); setList(["c", "b", "a"]); };
  return <div id="port" style={{ height: 200, overflowY: "auto" }}><div style={{ height: 600 }}><B.TraceList label="L" time="clock" timeZone="UTC" order="newest">
    {list.map((k) => <B.TraceStep key={k} id={k} state={k === "a" ? state : undefined} icon={B.SearchGlyph} title={"Row " + k} at={${T0}} />)}
  </B.TraceList></div></div>;
}
${render("<App />")}`;
    const page = await open(body);
    await page.hover("#b .basalt-disclosure-row");
    await page.evaluate(() => window.go());
    await settle(page);
    assert.equal(await page.$("#c"), null, "c waits");
    assert.equal(await page.$eval("#a .basalt-trace-word", (el) => el.textContent), "Failed:", "a's word changed at once");
    await page.close();
  });
});

describe("a leading day rule does not let a same-day row past the gate", () => {
  test("in TraceList", async () => {
    const page = await open(FEED());
    await page.hover("#e25 .basalt-disclosure-row");
    await page.evaluate(() => window.add());
    await settle(page);
    assert.equal(await page.$("#e31"), null, "the row under the kept rule waits");
    assert.equal(await page.$eval("#feed > li:first-child", (el) => el.classList.contains("basalt-event-rule")), true, "the kept rule stays drawn");
    await page.close();
  });

  test("in EventLog (a fix that changes EventLog for an app that leads with a day rule)", async () => {
    const body = `
function App() {
  const [lines, setLines] = React.useState([3, 2, 1]);
  window.add = () => setLines((was) => [was[0] + 1, ...was]);
  return <div style={{ height: 1400 }}><B.EventLog order="newest" label="Loaves"><B.EventLogRule key="today">Today</B.EventLogRule>{lines.map((n) => <B.EventLine key={n} verb="Baked" object={"Batch " + n} time={"0" + n + ":00"} href={"#b" + n} />)}</B.EventLog></div>;
}
${render("<App />")}`;
    const page = await open(body);
    await page.hover(".basalt-event-line");
    await page.evaluate(() => window.add());
    await settle(page);
    assert.equal(await page.$$eval(".basalt-event-item", (els) => els.length), 3, "the arrival waits");
    assert.equal((await control(page)).text, "1 new event");
    await page.mouse.move(890, 1390);
    await settle(page);
    assert.equal(await page.$$eval(".basalt-event-item", (els) => els.length), 4, "and lands when the reader lets the log go");
    await page.close();
  });
});

describe("the reader's rules with the head as the edge", () => {
  const RULES = `
function App() {
  const [state, setState] = React.useState("running");
  window.fail = () => setState("failed");
  window.retry = () => setState("retrying");
  window.pass = () => setState("success");
  return <div id="port" style={{ height: 200, overflowY: "auto" }}><B.TraceList label="L" time="clock" timeZone="UTC" order="newest">
    {Array.from({ length: 12 }, (_, i) => <B.TraceStep key={"f" + i} icon={B.SearchGlyph} title={"Fact " + i} at={${T0}} />)}
    <B.TraceStep key="job" id="job" state={state} icon={B.SearchGlyph} title="Deploy" at={${T0}} start={${T0}}><p id="out">log</p></B.TraceStep>
  </B.TraceList></div>;
}
${render("<App />")}`;
  test("away from the head a failed row's detail stays shut and opens on the return", async () => {
    const page = await open(RULES);
    await page.evaluate(() => { const port = document.querySelector("#port"); port.scrollTop = port.scrollHeight; });
    await tick(page, 300);
    await page.evaluate(() => window.fail());
    await settle(page);
    assert.equal(await page.$("#out"), null, "it waits away from the head");
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await tick(page, 400);
    assert.notEqual(await page.$("#out"), null, "it opens on the return to the head");
    await page.close();
  });

  test("and not if its retry passed in the meantime", async () => {
    const page = await open(RULES);
    await page.evaluate(() => { const port = document.querySelector("#port"); port.scrollTop = port.scrollHeight; });
    await tick(page, 300);
    await page.evaluate(() => window.fail());
    await page.evaluate(() => window.retry());
    await page.evaluate(() => window.pass());
    await settle(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await tick(page, 400);
    assert.equal(await page.$("#out"), null);
    await page.close();
  });
});

describe("held rows the gate must not lose", () => {
  test("a day rule waiting alone in EventLog lands when the reader leaves", async () => {
    const body = `
function App() {
  const [rule, setRule] = React.useState(false);
  window.rule = () => setRule(true);
  return <div style={{ height: 1400 }}><B.EventLog order="newest" label="Loaves">{rule ? <B.EventLogRule key="today">Today</B.EventLogRule> : null}{[2, 1].map((n) => <B.EventLine key={n} verb="Baked" object={"Batch " + n} time="06:00" href={"#b" + n} />)}</B.EventLog><button id="away">Away</button></div>;
}
${render("<App />")}`;
    const page = await open(body);
    await page.focus(".basalt-event-line");
    await page.evaluate(() => window.rule());
    await settle(page);
    assert.equal(await page.$(".basalt-event-rule"), null, "it waits while focus is in the log");
    await page.focus("#away");
    await settle(page);
    assert.notEqual(await page.$(".basalt-event-rule"), null, "and lands when focus leaves, with no control and no count");
    await page.close();
  });

  test("the first event of an open, empty nested list waits, is counted and moves the reader's row 0px", async () => {
    const body = `
function App() {
  const [steps, setSteps] = React.useState([]);
  window.first = () => setSteps(["s1"]);
  return <div id="port" style={{ height: 300, overflowY: "auto", width: 600 }}><B.TraceList label="L" time="clock" timeZone="UTC" order="newest">
    <B.TraceStep key="p" id="p" icon={B.SearchGlyph} title="A deploy" at={${T0}} defaultOpen><B.TraceList label="Its steps">{steps.map((k) => <B.TraceStep key={k} id={k} icon={B.SearchGlyph} title={k} at={${T0}} />)}</B.TraceList></B.TraceStep>
    {Array.from({ length: 20 }, (_, i) => <B.TraceStep key={"f" + i} id={"f" + i} icon={B.SearchGlyph} title={"Fact " + i} at={${T0}} />)}
  </B.TraceList></div>;
}
${render("<App />")}`;
    const page = await open(body);
    await tick(page, 400);
    await page.hover("#f3 .basalt-disclosure-row");
    const before = await page.$eval("#f3", (el) => el.getBoundingClientRect().top);
    await page.evaluate(() => window.first());
    await settle(page);
    assert.equal(await page.$("#s1"), null, "it waits");
    assert.equal(await page.$eval("#f3", (el) => el.getBoundingClientRect().top), before);
    assert.deepEqual(await control(page), { shown: true, text: "1 new event" });
    await page.click(".basalt-event-feed-dock .basalt-back-to-top");
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.closest(".basalt-trace-step")?.id), "s1", "a press focuses it");
    await page.close();
  });
});

describe("the open pixels (Neon's review of #229)", () => {
  test("from 480, with the minutes scale, a short result beside a length and a clock stays on one line", async () => {
    const page = await open(`function App() { return <div style={{ width: 480 }}><B.TraceList label="L" time="clock" timeZone="UTC" timeScale="minutes"><B.TraceStep key="a" id="a" state="success" icon={B.SearchGlyph} title="Rolled back deploy 4812 to 4807" result="4 steps, 1 retried" at={${T0}} start={${T0}} end={${T0} + 244_000} /></B.TraceList></div>; } ${render("<App />")}`);
    const [result, line] = await page.evaluate(() => [document.querySelector("#a .basalt-trace-result").getBoundingClientRect().height, parseFloat(getComputedStyle(document.querySelector("#a .basalt-disclosure-meta")).lineHeight)]);
    assert.ok(result <= line + 0.5, `one line: ${result} against ${line}`);
    await page.close();
  });

  test("under 480 a clock and a finished length take their own widths; a running length keeps its seat", async () => {
    const page = await open(STREAM(390 + 48, { running: true }));
    const widths = await page.evaluate(() => {
      const w = (sel) => { const el = document.querySelector(sel); const on = el.querySelector("[data-on]"); return [el.getBoundingClientRect().width, on.getBoundingClientRect().width]; };
      return { clock: w("#alert .basalt-trace-clock"), finished: w("#drain .basalt-run-timer"), running: w("#roll > .basalt-disclosure .basalt-run-timer") };
    });
    assert.ok(Math.abs(widths.clock[0] - widths.clock[1]) < 0.5, "the clock is as wide as what it shows");
    assert.ok(Math.abs(widths.finished[0] - widths.finished[1]) < 0.5, "a finished length too");
    assert.ok(widths.running[0] > widths.running[1] + 0.5, "a running length keeps its seat");
    await page.close();
  });
});

// ---- windowing

const WINDOW = (order) => `
const T0 = ${T0};
function App() {
  const [loaded, setLoaded] = React.useState(false);
  const first = Array.from({ length: 30 }, (_, i) => ({ k: "r" + (i + 10), n: i + 10 }));
  const earlier = Array.from({ length: 10 }, (_, i) => ({ k: "r" + i, n: i }));
  // Newest first, the retained rows run newest to oldest and the earlier ones are appended after them, also newest to oldest: history at the foot.
  const rows = ${order === "newest" ? "loaded ? [...first.slice().reverse(), ...earlier.slice().reverse()] : first.slice().reverse()" : "loaded ? [...earlier, ...first] : first"};
  const control = loaded ? null : <B.Button id="earlier" variant="secondary" size="sm" onClick={() => setLoaded(true)}>Earlier events</B.Button>;
  return <div id="port" style={{ height: 300, overflowY: "auto", width: 600 }}>
    ${order === "newest" ? "" : "{control}"}
    <B.TraceList label="L" time="clock" timeZone="UTC" ${order === "newest" ? 'order="newest"' : ""}>
      {rows.map((r) => <B.TraceStep key={r.k} id={r.k} icon={B.SearchGlyph} title={"Event " + r.n} at={T0 + r.n * 60_000} />)}
    </B.TraceList>
    ${order === "newest" ? "{control}" : ""}
  </div>;
}
${render("<App />")}`;

describe("windowing", () => {
  for (const engine of ["chromium", "webkit"]) {
    test(`rows put above the first kept row of an oldest-first list move the reader's row 0px, do not fade and are not counted (${engine})`, async (t) => {
      let using = browser;
      if (engine === "webkit") { try { using = await webkit.launch(); } catch { t.skip("WebKit is not installed"); return; } }
      try {
        const page = await open(WINDOW("oldest"), {}, using);
        await page.evaluate(() => { const port = document.querySelector("#port"); const row = document.querySelector("#r20"); port.scrollTop += row.getBoundingClientRect().top - port.getBoundingClientRect().top; });
        const before = await page.$eval("#r20", (el) => el.getBoundingClientRect().top);
        await page.evaluate(() => document.querySelector("#earlier").click());
        const fades = await page.evaluate(() => document.getAnimations().length);
        await settle(page);
        assert.ok(Math.abs((await page.$eval("#r20", (el) => el.getBoundingClientRect().top)) - before) < 0.5, "the reader's row holds");
        assert.equal(fades, 0, "history does not fade");
        await page.close();
      } finally { if (using !== browser) await using.close(); }
    });
  }

  test("rows put under a newest-first list land at once, move nothing, are not arrivals, and take focus when the control goes", async () => {
    const page = await open(WINDOW("newest"));
    await settle(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 120; });
    // The reader's place is read once they are on the control: focusing it scrolls the port to the foot, where it is.
    await page.focus("#earlier");
    const before = await page.$eval("#r30", (el) => el.getBoundingClientRect().top);
    await page.keyboard.press("Enter");
    const fades = await page.evaluate(() => document.getAnimations().length);
    await settle(page);
    assert.notEqual(await page.$("#r9"), null, "the earlier rows are drawn");
    assert.equal(await page.$eval("#r30", (el) => el.getBoundingClientRect().top), before, "nothing moves");
    assert.equal(fades, 0, "history does not fade");
    assert.equal((await control(page)).shown, false, "history is never counted");
    assert.equal(await page.evaluate(() => document.activeElement?.closest(".basalt-trace-step")?.id), "r9", "focus goes to the first row loaded");
    await page.close();
  });

  test("trimming the oldest rows of an oldest-first list holds the reader's row", async () => {
    const body = `
function App() {
  const [from, setFrom] = React.useState(0);
  window.trim = () => setFrom(20);
  return <div id="port" style={{ height: 300, overflowY: "auto", width: 600, overflowAnchor: "none" }}><B.TraceList label="L" time="clock" timeZone="UTC">
    {Array.from({ length: 60 }, (_, i) => i).filter((i) => i >= from).map((i) => <B.TraceStep key={"r" + i} id={"r" + i} icon={B.SearchGlyph} title={"Event " + i} at={${T0} + i * 60_000} />)}
  </B.TraceList></div>;
}
${render("<App />")}`;
    const page = await open(body);
    await page.evaluate(() => { const port = document.querySelector("#port"); const row = document.querySelector("#r40"); port.scrollTop += row.getBoundingClientRect().top - port.getBoundingClientRect().top; });
    const before = await page.$eval("#r40", (el) => el.getBoundingClientRect().top);
    await page.evaluate(() => window.trim());
    await settle(page);
    assert.ok(Math.abs((await page.$eval("#r40", (el) => el.getBoundingClientRect().top)) - before) < 0.5, "native anchoring off, the list corrects the scroll itself");
    await page.close();
  });

  test("a final load never takes focus from a control that is not the history control, nor from focus something else restored", async () => {
    const body = `
function App() {
  const [loaded, setLoaded] = React.useState(false);
  const [other, setOther] = React.useState(true);
  window.loadWith = () => setLoaded(true);
  window.loadAndDropOther = () => { setLoaded(true); setOther(false); };
  const rows = loaded ? ["r0", "r1", "r2"] : ["r1", "r2"];
  return <div>
    <div id="elsewhere">{other ? <button id="other">Other</button> : null}<button id="restore">Restore</button></div>
    <div id="port">
      {loaded ? null : <B.Button id="earlier" size="sm" variant="secondary">Earlier events</B.Button>}
      <B.TraceList label="L" time="clock" timeZone="UTC">{rows.map((k) => <B.TraceStep key={k} id={k} icon={B.SearchGlyph} title={k} at={${T0}} />)}</B.TraceList>
    </div>
  </div>;
}
${render("<App />")}`;
    const page = await open(body);
    await page.focus("#other");
    await page.evaluate(() => window.loadAndDropOther());
    await settle(page);
    assert.notEqual(await page.evaluate(() => document.activeElement?.closest(".basalt-trace-step")?.id), "r0", "a control elsewhere that went is not the history control");
    await page.close();
    const again = await open(body);
    await again.focus("#earlier");
    await again.evaluate(() => { window.loadWith(); document.querySelector("#restore").focus(); });
    await settle(again);
    assert.equal(await again.evaluate(() => document.activeElement?.id), "restore", "focus restored elsewhere stays");
    await again.close();
  });

  test("when the control goes with the load, focus moves to the first row loaded, in view", async () => {
    const page = await open(WINDOW("oldest"));
    await page.focus("#earlier");
    await page.keyboard.press("Enter");
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.closest(".basalt-trace-step")?.id), "r0");
    const seen = await page.evaluate(() => { const port = document.querySelector("#port").getBoundingClientRect(); const row = document.activeElement.getBoundingClientRect(); return row.top >= port.top - 0.5 && row.bottom <= port.bottom + 0.5; });
    assert.equal(seen, true, "the focused row is not left off screen");
    await page.close();
  });
});

describe("modes", () => {
  for (const theme of ["dark", "light"]) {
    test(`axe finds nothing (${theme})`, async () => {
      const page = await open(STREAM(480 + 48), { theme });
      // The page's own ground and ink, as an app's: the stylesheet paints no page, and dark ink on the browser's white is not the pair to check.
      await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); }" });
      await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () => {
        const result = await globalThis.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
        return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
      });
      assert.deepEqual(violations, []);
      await page.close();
    });
  }

  test("reduced motion: a newest-first arrival lands with the 100ms fade and nothing moves by transform", async () => {
    const page = await open(FEED(), { reducedMotion: "reduce" });
    await page.mouse.move(890, 890);
    await page.evaluate(() => window.add());
    const kinds = await page.evaluate(() => document.getAnimations().map((a) => ({ t: a.effect?.getKeyframes?.()[0]?.transform, d: a.effect?.getTiming?.().duration })));
    assert.ok(!kinds.some((k) => k.t), "no move");
    assert.ok(kinds.some((k) => k.d === 100), "the 100ms fade");
    await page.close();
  });

  test("the hold: the clocks stay, a running length hides with its seat, and with no result the clock's dot goes with it (no dot trails)", async () => {
    const page = await open(STREAM(390 + 48, { running: true }));
    await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
    await settle(page);
    const seen = await page.evaluate(() => ({
      clock: getComputedStyle(document.querySelector("#roll .basalt-trace-clock")).visibility,
      timer: getComputedStyle(document.querySelector("#roll > .basalt-disclosure .basalt-run-timer")).visibility,
      // The row's own facts line only: its open detail holds the nested steps' facts, whose results keep their clock's dot.
      clockDot: [...document.querySelectorAll("#roll > .basalt-disclosure > .basalt-disclosure-row .basalt-disclosure-meta > .basalt-trace-dot[data-before=clock]")].map((d) => getComputedStyle(d).visibility),
    }));
    assert.equal(seen.clock, "visible");
    assert.equal(seen.timer, "hidden");
    assert.ok(seen.clockDot.length > 0 && seen.clockDot.every((v) => v === "hidden"), "no result: the dot before the hidden length goes too");
    await page.close();
    const withResult = await open(`function App() { return <div style={{ width: 390 }}><B.TraceList label="L" time="clock" timeZone="UTC"><B.TraceStep key="a" id="a" state="running" icon={B.SearchGlyph} title="Deploying" result="6 of 12 pods" at={${T0}} start={Date.now() - 4000} /></B.TraceList></div>; } ${render("<App />")}`);
    await withResult.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
    await settle(withResult);
    const dots = await withResult.evaluate(() => [...document.querySelectorAll("#a .basalt-trace-dot")].map((d) => [d.dataset.before, getComputedStyle(d).visibility]));
    assert.deepEqual(dots, [["length", "hidden"], ["clock", "visible"]], "with a result, the clock's dot stays before it");
    await withResult.close();
  });

  test("forced colours: a fact's glyph and the clock are CanvasText", async () => {
    const page = await open(STREAM(480 + 48), { forcedColors: "active" });
    const sys = await page.evaluate(() => { const p = document.createElement("span"); p.style.color = "CanvasText"; document.body.append(p); const out = getComputedStyle(p).color; p.remove(); return out; });
    const inks = await page.evaluate(() => [getComputedStyle(document.querySelector("#alert .basalt-run-mark-face")).color, getComputedStyle(document.querySelector("#alert .basalt-trace-clock")).color]);
    assert.deepEqual(inks, [sys, sys]);
    await page.close();
  });
});
