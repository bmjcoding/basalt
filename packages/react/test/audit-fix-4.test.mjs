// Audit fix PR 4 (DECISIONS 480, ranked.md items 9, 11, 14, 15, 16, 24, P2 and P3): live content. The still table's plate says what its cell holds now and
// goes with a removed row; Messenger counts an append that lands in the frame a reader scrolled back; Terminal follows a last line that grows; a timed
// Sparkline that shrinks draws no NaN, paused or not; a Heatmap pick keeps its date across a change of period; a day rule waiting alone is no "1 new
// event" and leaves focus where it is; RunTimer's exact `dateTime` moves under a coarse `format`. Driven in Chromium against the built package with the real
// stylesheet. Synthetic data. Written while tests are paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1000, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const render = (jsx) => `document.body.style.margin = "0"; createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP) => {
  const { page, errors } = await fixturePage(browser, body, { theme: "dark", ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

describe("items 11 and P2: the still table's plate follows its cell", () => {
  const FAILED = "Production deployment failed on the second replica after the schema migration timed out";
  const SUCCEEDED = "Production deployment succeeded on the second replica after the schema migration was retried";
  const TABLE = `function App() {
  const [message, setMessage] = React.useState(${JSON.stringify(FAILED)});
  const [shown, setShown] = React.useState(true);
  window.say = (text) => flushSync(() => setMessage(text));
  window.drop = () => flushSync(() => setShown(false));
  return <div style={{ padding: 16 }}><B.TableContainer label="Deploys"><B.Table columns={[{ width: 120 }, { width: 220 }, {}]} minWidth={520}>
    <B.TableHeader><B.TableRow><B.TableHead>Run</B.TableHead><B.TableHead>Message</B.TableHead><B.TableHead>Owner</B.TableHead></B.TableRow></B.TableHeader>
    <B.TableBody>
      {shown ? <B.TableRow key="a"><B.TableRowHead>deploy-1</B.TableRowHead><B.TableCell>{message}</B.TableCell><B.TableCell>Ana</B.TableCell></B.TableRow> : null}
      <B.TableRow key="b"><B.TableRowHead>deploy-2</B.TableRowHead><B.TableCell>Short</B.TableCell><B.TableCell>Ben</B.TableCell></B.TableRow>
    </B.TableBody>
  </B.Table></B.TableContainer><button id="after">After</button></div>;
}
${render("<App />")}`;
  const plate = (page) => page.evaluate(() => { const p = document.querySelector(".basalt-cell-peek"); return p ? { open: p.hasAttribute("data-open"), text: p.textContent, top: p.getBoundingClientRect().top } : null; });

  test("a focused cut cell whose text changes while it stays cut shows the new text, in the same place", async () => {
    const page = await open(TABLE);
    const cell = page.locator("[data-cut]", { hasText: "Production deployment" });
    await cell.focus();
    await page.waitForFunction(() => document.querySelector(".basalt-cell-peek")?.hasAttribute("data-open"));
    const was = await plate(page);
    assert.equal(was.text, FAILED);
    await page.evaluate((text) => window.say(text), SUCCEEDED);
    await frames(page);
    assert.equal(await cell.getAttribute("data-cut"), "", "the cell is still cut");
    const now = await plate(page);
    assert.deepEqual({ open: now.open, text: now.text }, { open: true, text: SUCCEEDED }, "the plate says what the cell says now");
    assert.ok(Math.abs(now.top - was.top) < 0.5, "and stays over its cell");
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("removing the focused cell's row closes its plate at once", async () => {
    const page = await open(TABLE);
    await page.locator("[data-cut]", { hasText: "Production deployment" }).focus();
    await page.waitForFunction(() => document.querySelector(".basalt-cell-peek")?.hasAttribute("data-open"));
    await page.evaluate(() => window.drop());
    // The mutation's callback has run (a microtask after the commit): no frame, no timer.
    assert.equal((await plate(page)).open, false, "no plate is left over a row that is gone");
    await page.waitForTimeout(700);
    assert.equal((await plate(page)).open, false, "and none comes back");
    await page.close();
  });

  test("removing the hovered cell's row closes its plate, and a hover still waiting opens nothing", async () => {
    const page = await open(TABLE);
    await page.locator("[data-cut]", { hasText: "Production deployment" }).hover();
    await page.waitForFunction(() => document.querySelector(".basalt-cell-peek")?.hasAttribute("data-open"), null, { timeout: 2000 });
    await page.evaluate(() => window.drop());
    assert.equal((await plate(page)).open, false, "the hovered plate goes with its row");
    await page.close();

    const waiting = await open(TABLE);
    await waiting.locator("[data-cut]", { hasText: "Production deployment" }).hover();
    // Inside the tooltip's 600ms wait: the row goes before the plate opens.
    await waiting.evaluate(() => window.drop());
    await waiting.waitForTimeout(800);
    const state = await plate(waiting);
    assert.ok(state === null || state.open === false, "a hover on a removed cell opens no plate");
    await waiting.close();
  });
});

describe("item P3: Messenger counts an append that lands before a reader's scroll is read", () => {
  const THREAD = `function App() {
  const port = React.useRef(null);
  const follow = B.useFollowEnd(port);
  const [items, setItems] = React.useState([1, 2, 3, 4, 5, 6]);
  window.add = () => flushSync(() => setItems((now) => [...now, Math.max(...now) + 1]));
  return <div ref={port} id="port" style={{ height: 200, overflowY: "auto" }}>
    <B.Messenger label="Kitchen">{items.map((n) => <B.Message key={n} author="Rosa Lindqvist" time="6:00 AM">Loaf {n} is out of oven two and cooling on the rack by the door.</B.Message>)}</B.Messenger>
    <B.JumpToLatest follow={follow} />
  </div>;
}
${render("<App />")}`;
  test("a reader scrolls back and a message arrives in the same frame: the port stays where they put it and the message is counted", async () => {
    const page = await open(THREAD);
    const gap = () => page.evaluate(() => { const p = document.querySelector("#port"); return p.scrollHeight - p.clientHeight - p.scrollTop; });
    assert.ok((await gap()) <= 2, "it opens at the end");
    // One task: the scroll moves the port, and the append commits before the scroll's frame reads it.
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; window.add(); });
    await settle(page);
    assert.ok(await page.evaluate(() => document.querySelector("#port").scrollTop) <= 2, "the reader is not taken back to the end");
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "1 new message", "the message is counted");
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("a reader who stays at the end still has an append followed", async () => {
    const page = await open(THREAD);
    await page.evaluate(() => window.add());
    await settle(page);
    assert.ok(await page.evaluate(() => { const p = document.querySelector("#port"); return p.scrollHeight - p.clientHeight - p.scrollTop; }) <= 2);
    assert.equal(await page.textContent(".basalt-jump-to-latest"), "Jump to latest");
    await page.close();
  });
});

describe("item 15: Terminal follows a last line that grows", () => {
  const STREAM = `function App() {
  const [lines, setLines] = React.useState(Array.from({ length: 12 }, (_, i) => ({ kind: i % 3 === 0 ? "command" : "output", text: "step " + i })));
  window.grow = () => flushSync(() => setLines((was) => [...was.slice(0, -1), { ...was.at(-1), text: was.at(-1).text + "\\nmore output from the same step" }]));
  return <div style={{ width: 560, padding: 16 }}><B.Terminal title="Build" status="running" lines={lines} /></div>;
}
${render("<App />")}`;
  const gap = (page) => page.evaluate(() => { const p = document.querySelector(".basalt-terminal .basalt-code-pre"); return p.scrollHeight - p.clientHeight - p.scrollTop; });

  test("text streamed into the last line is followed while the reader is at the end", async () => {
    const page = await open(STREAM);
    assert.ok((await gap(page)) < 2, "it starts at the end");
    for (let i = 0; i < 4; i += 1) await page.evaluate(() => window.grow());
    await frames(page);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".basalt-terminal .basalt-code-line").length), 12, "no line was added");
    assert.ok((await gap(page)) < 2, "the end is still in view");
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("a reader who scrolled up is left where they are", async () => {
    const page = await open(STREAM);
    await page.evaluate(() => { const p = document.querySelector(".basalt-terminal .basalt-code-pre"); p.scrollTop = 0; p.dispatchEvent(new Event("scroll")); });
    await frames(page);
    for (let i = 0; i < 4; i += 1) await page.evaluate(() => window.grow());
    await frames(page);
    assert.equal(await page.evaluate(() => document.querySelector(".basalt-terminal .basalt-code-pre").scrollTop), 0);
    await page.close();
  });
});

describe("item 16: a timed Sparkline that shrinks draws no NaN", () => {
  const T = (h) => `Date.UTC(2026, 10, 25, ${h})`;
  const LINE = (paused) => `function App() {
  const [series, setSeries] = React.useState({ data: [3, 9, 4, 7, 5], times: [${T(6)}, ${T(7)}, ${T(8)}, ${T(9)}, ${T(10)}] });
  window.shrink = () => {
    flushSync(() => setSeries({ data: [2, 6, 1], times: [${T(11)}, ${T(12)}, ${T(14)}] }));
    const svg = document.querySelector(".basalt-sparkline-plot svg");
    const xs = [...svg.querySelectorAll(".basalt-sparkline-mark")].map((el) => el.tagName === "rect" ? Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2 : Number(el.getAttribute("points").split(" ")[0].split(",")[0]));
    return { points: document.querySelector(".basalt-sparkline-line").getAttribute("points"), xs, width: svg.viewBox.baseVal.width };
  };
  return <div style={{ width: 400 }}><B.Sparkline label="Loaves" paused={${paused}} data={series.data} times={series.times} marks={[{ time: series.times[1], label: "Oven on" }]} timeZone="UTC" /></div>;
}
${render("<App />")}`;
  const points = (page) => page.$eval(".basalt-sparkline-line", (el) => el.getAttribute("points"));
  const marks = (page) => page.$$eval(".basalt-sparkline-plot .basalt-sparkline-mark", (els) => els.map((el) => [...el.attributes].map((a) => a.value).join(" ")));
  // Each drawn mark's centre on the plot's x axis, and the plot's width W (the viewBox): a mark is never outside [0, W] (Neon's review of #209).
  const markXs = (page) => page.$eval(".basalt-sparkline-plot svg", (svg) => ({
    width: svg.viewBox.baseVal.width,
    xs: [...svg.querySelectorAll(".basalt-sparkline-mark")].map((el) => el.tagName === "rect" ? Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2 : Number(el.getAttribute("points").split(" ")[0].split(",")[0])),
  }));
  const inside = async (page, when) => {
    const { width, xs } = await markXs(page);
    for (const x of xs) assert.ok(Number.isFinite(x) && x >= 0 && x <= width, `${when}: a mark at x = ${x} on a plot ${width} wide`);
  };

  for (const paused of [false, true]) {
    test(`five timed samples become three${paused ? ", paused" : ""}: every point and mark is a number, on the commit and after`, async () => {
      const page = await open(LINE(paused));
      await inside(page, "before");
      // Read inside the commit that shrinks it, before any effect or frame.
      const first = await page.evaluate(() => window.shrink());
      assert.doesNotMatch(first.points, /NaN/, `the commit that shrinks it: ${first.points}`);
      for (const x of first.xs) assert.ok(Number.isFinite(x) && x >= 0 && x <= first.width, `the commit that shrinks it: a mark at x = ${x} on a plot ${first.width} wide`);
      await settle(page);
      await frames(page);
      const later = await points(page);
      assert.doesNotMatch(later, /NaN/, `after: ${later}`);
      for (const mark of await marks(page)) assert.doesNotMatch(mark, /NaN/);
      await inside(page, "after");
      if (!paused) assert.equal((await markXs(page)).xs.length, 1, "the new series' mark is drawn");
      if (!paused) assert.equal(later.split(" ").length, 3, "it lands on the three new samples");
      assert.deepEqual(page.errors, []);
      await page.close();
    });
  }
});

describe("item 16: a timed Sparkline's plot, time lane and key agree through a change of length (Astra's red team of #209)", () => {
  const T = (h) => Date.UTC(2026, 10, 25, h);
  const LINE = `function App() {
  const [series, setSeries] = React.useState({ data: [3, 9, 4], times: [${T(6)}, ${T(7)}, ${T(10)}], marks: [{ time: ${T(7)}, label: "Oven on" }] });
  const [paused, setPaused] = React.useState(true);
  window.set = (next) => { flushSync(() => setSeries(next)); return window.read(); };
  window.resume = () => flushSync(() => setPaused(false));
  window.read = () => {
    const svg = document.querySelector(".basalt-sparkline-plot svg");
    const marks = [...svg.querySelectorAll(".basalt-sparkline-mark")].map((el) => el.tagName === "rect" ? Number(el.getAttribute("x")) + Number(el.getAttribute("width")) / 2 : Number(el.getAttribute("points").split(" ")[0].split(",")[0]));
    const lane = [...document.querySelectorAll(".basalt-sparkline-times > span")].map((el) => el.textContent);
    return { points: document.querySelector(".basalt-sparkline-line").getAttribute("points").split(" ").length, marks, keys: document.querySelectorAll(".basalt-sparkline-key-item").length, lane, width: svg.viewBox.baseVal.width };
  };
  return <div style={{ width: 400 }}><B.Sparkline label="Loaves" paused={paused} data={series.data} times={series.times} marks={series.marks} timeZone="UTC" /></div>;
}
${render("<App />")}`;
  // A mark's x on the plot, from the series it belongs to: its moment's share of the span.
  const xAt = (t, times, width) => ((t - times[0]) / (times.at(-1) - times[0])) * width;

  test("paused, a grow that drops the mark draws none, a grow that adds one draws it where its key and lane say, and resuming keeps them together", async () => {
    const page = await open(LINE);
    const start = await page.evaluate(() => window.read());
    assert.deepEqual({ marks: start.marks.length, keys: start.keys }, { marks: 1, keys: 1 });

    const dropped = await page.evaluate((next) => window.set(next), { data: [3, 9, 4, 6], times: [T(11), T(12), T(13), T(14)], marks: [] });
    assert.deepEqual({ points: dropped.points, marks: dropped.marks.length, keys: dropped.keys }, { points: 4, marks: 0, keys: 0 }, "a removed mark is gone from the plot and the key, on the commit");
    await frames(page);
    assert.deepEqual(await page.evaluate(() => { const r = window.read(); return { points: r.points, marks: r.marks.length, keys: r.keys }; }), { points: 4, marks: 0, keys: 0 }, "and while the pause lasts");

    const times = [T(11), T(12), T(13), T(14), T(15)];
    const added = await page.evaluate((next) => window.set(next), { data: [3, 9, 4, 6, 2], times, marks: [{ time: T(12), label: "Oven on" }] });
    assert.deepEqual({ points: added.points, marks: added.marks.length, keys: added.keys }, { points: 5, marks: 1, keys: 1 }, "a new mark is drawn with its key");
    assert.ok(Math.abs(added.marks[0] - xAt(T(12), times, added.width)) < 0.5, `the mark sits at its own moment on the lane's times: ${added.marks[0]}`);
    assert.equal(added.lane[0].replace(/\s/g, " "), "11:00 AM", "the lane is the series the mark is drawn on");

    await page.evaluate(() => window.resume());
    await settle(page);
    await frames(page);
    const resumed = await page.evaluate(() => window.read());
    assert.deepEqual({ points: resumed.points, marks: resumed.marks.length, keys: resumed.keys }, { points: 5, marks: 1, keys: 1 });
    assert.ok(Math.abs(resumed.marks[0] - xAt(T(12), times, resumed.width)) < 0.5);
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});

describe("item 14: a Heatmap pick is held by its date", () => {
  const MAP = `function App() {
  const [from, setFrom] = React.useState(0);
  window.shift = (n) => setFrom(n);
  const days = Array.from({ length: 84 }, (_, i) => { const ms = Date.UTC(2025, 10, 27) + (i + from) * 86400000; return { date: new Date(ms).toISOString().slice(0, 10), value: new Date(ms).getUTCDate() }; });
  return <B.Heatmap title="Batches a day" summary="Batches baked each day." format={(v) => v + " batches"} days={days} />;
}
${render("<App />")}`;
  const readout = (page) => page.$eval(".basalt-heatmap-readout", (el) => [...el.querySelectorAll(".basalt-reserve > [data-on]")].map((s) => s.textContent).join(" | "));
  const tap = async (page, index) => {
    const at = await page.$eval(`.basalt-heatmap-cell[data-i="${index}"]`, (c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const picked = (page) => page.$$eval(".basalt-heatmap-cell[data-picked]", (els) => els.map((el) => Number(el.dataset.i)));

  test("a held tap keeps its day when the period moves, and lets go when its day leaves the period", async () => {
    const page = await open(MAP, PHONE);
    await tap(page, 10);
    await settle(page);
    const held = await readout(page);
    assert.match(held, /^Sun, Dec 7, 2025 \| 7 batches$/);
    assert.deepEqual(await picked(page), [10]);
    // A week later: the same day is now index 3.
    await page.evaluate(() => window.shift(7));
    await settle(page);
    assert.equal(await readout(page), held, "the readout still names the day that was tapped");
    assert.deepEqual(await picked(page), [3], "and the cell marked is that day's");
    // A month later: the day is gone, so the readout is the latest day, never an empty seat or another date at the old index.
    await page.evaluate(() => window.shift(40));
    await settle(page);
    const last = new Date(Date.UTC(2025, 10, 27) + (83 + 40) * 86400000);
    const written = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" }).format(last);
    assert.equal(await readout(page), `${written} | ${last.getUTCDate()} batches`);
    assert.deepEqual(await picked(page), [83]);
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});

describe("item 14 after Astra's red team of #209: focus and a dismissed hold", () => {
  const MAP = `function App() {
  const [from, setFrom] = React.useState(0);
  const [width, setWidth] = React.useState(360);
  window.shift = (n) => setFrom(n);
  window.narrow = (w) => setWidth(w);
  const days = Array.from({ length: 84 }, (_, i) => { const ms = Date.UTC(2025, 10, 27) + (i + from) * 86400000; return { date: new Date(ms).toISOString().slice(0, 10), value: new Date(ms).getUTCDate() }; });
  return <div><div style={{ width }}><B.Heatmap title="Batches a day" summary="Batches baked each day." format={(v) => v + " batches"} days={days} /></div><p id="outside" style={{ height: 120 }}>Elsewhere</p></div>;
}
${render("<App />")}`;
  const line = new Intl.DateTimeFormat("en-US", { weekday: "short", month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
  const dateOf = (index, from) => new Date(Date.UTC(2025, 10, 27) + (index + from) * 86400000);
  const readout = (page) => page.$eval(".basalt-heatmap-readout", (el) => [...el.querySelectorAll(".basalt-reserve > [data-on]")].map((s) => s.textContent).join(" | "));
  const touch = async (page, selector) => {
    const at = await page.$eval(selector, (c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 }; });
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [at] });
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
  };
  const state = (page) => page.evaluate(() => ({
    active: Number(document.activeElement?.dataset.i),
    stop: Number(document.querySelector(".basalt-heatmap-cell[tabindex='0']")?.dataset.i),
    picked: [...document.querySelectorAll(".basalt-heatmap-cell[data-picked]")].map((el) => Number(el.dataset.i)),
  }));

  test("focus, the tab stop, the readout and the next arrow keep one day when the period moves", async () => {
    const page = await open(MAP);
    await page.focus(".basalt-heatmap-cell[data-i='10']");
    await settle(page);
    await page.evaluate(() => window.shift(7));
    await settle(page);
    const after = await state(page);
    assert.equal(after.active, after.stop, "focus is on the tab stop");
    assert.deepEqual(after.picked, [after.active], "and on the day the grid marks");
    const day = dateOf(after.active, 7);
    assert.equal(await readout(page), `${line.format(day)} | ${day.getUTCDate()} batches`, "the readout names the focused day");
    await page.keyboard.press("ArrowDown");
    const next = await state(page);
    assert.equal(next.active, after.active + 1, "the arrow moves from the focused day");
    assert.equal(next.stop, next.active);
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("a tap outside lets go of a hold whose week a narrower fit hides, so widening again does not bring it back", async () => {
    const page = await open(MAP, PHONE);
    await touch(page, ".basalt-heatmap-cell[data-i='10']");
    await settle(page);
    assert.deepEqual((await state(page)).picked, [10]);
    await page.evaluate(() => window.narrow(120));
    await settle(page);
    await frames(page);
    assert.equal(await page.$(".basalt-heatmap-cell[data-i='10']"), null, "its week is not drawn");
    await touch(page, "#outside");
    await settle(page);
    await page.evaluate(() => window.narrow(360));
    await settle(page);
    await frames(page);
    assert.deepEqual((await state(page)).picked, [83], "the latest day, not the dismissed one");
    const last = dateOf(83, 0);
    assert.equal(await readout(page), `${line.format(last)} | ${last.getUTCDate()} batches`);
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});

describe("item 9: a day rule waiting alone", () => {
  const FEED = `function App() {
  const [lines, setLines] = React.useState([{ k: "e3", n: 3 }, { k: "e2", n: 2 }, { k: "e1", n: 1 }]);
  window.rule = () => setLines((was) => [{ k: "r" + was.length, rule: true }, ...was]);
  window.add = () => setLines((was) => [{ k: "e" + (was.length + 10), n: was.length + 10 }, ...was]);
  window.withdraw = () => setLines((was) => was.filter((line, i) => i !== 0 || line.rule));
  return <div style={{ height: 1400 }}><B.EventLog order="newest" label="Loaves">{lines.map((line) => line.rule ? <B.EventLogRule key={line.k}>Today</B.EventLogRule> : <B.EventLine key={line.k} verb="Baked" object={"Batch " + line.n} time="06:00" href={"#" + line.k} />)}</B.EventLog><button id="after">After</button></div>;
}
${render("<App />")}`;
  const control = (page) => page.$eval(".basalt-event-feed-dock .basalt-back-to-top", (el) => ({ shown: el.hasAttribute("data-shown"), hidden: el.getAttribute("aria-hidden"), tab: el.tabIndex }));

  test("is not counted: no control, focus stays on the line, and the rule lands when the reader lets the log go", async () => {
    const page = await open(FEED);
    await page.focus(".basalt-event-line");
    await page.evaluate(() => window.rule());
    await settle(page);
    assert.deepEqual(await control(page), { shown: false, hidden: "true", tab: -1 }, "a rule alone is not \"1 new event\"");
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-event-line")), true, "focus is where the reader left it");
    await page.focus("#after");
    await page.waitForTimeout(300);
    await settle(page);
    assert.equal(await page.evaluate(() => document.querySelector(".basalt-event-log > li")?.textContent), "Today", "the rule has landed");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "after");
    await page.close();
  });

  test("with an event behind it, the count is the event alone, and a release focuses that event", async () => {
    const page = await open(FEED);
    await page.focus(".basalt-event-line");
    await page.evaluate(() => window.rule());
    await page.evaluate(() => window.add());
    await settle(page);
    assert.equal((await control(page)).shown, true);
    assert.equal(await page.textContent(".basalt-event-feed-dock .basalt-back-to-top"), "1 new event");
    await page.click(".basalt-event-feed-dock .basalt-back-to-top");
    await settle(page);
    assert.match(await page.evaluate(() => document.activeElement?.textContent ?? ""), /Batch 14/, "the released event line, never the control that went");
    await page.close();
  });
  test("the last waiting event withdrawn while a rule still waits: a focused control hands focus to a line, and a reader elsewhere is not moved (Astra's red team of #209)", async () => {
    for (const focusControl of [true, false]) {
      const page = await open(FEED);
      await page.focus(".basalt-event-line");
      await page.evaluate(() => window.rule());
      await page.evaluate(() => window.add());
      await settle(page);
      assert.equal((await control(page)).shown, true);
      if (focusControl) await page.focus(".basalt-event-feed-dock .basalt-back-to-top");
      // The pending event goes by a children update, with no press: the rule is left waiting.
      await page.evaluate(() => window.withdraw());
      await settle(page);
      assert.deepEqual(await control(page), { shown: false, hidden: "true", tab: -1 });
      const active = await page.evaluate(() => ({ line: Boolean(document.activeElement?.closest(".basalt-event-log")) && document.activeElement?.classList.contains("basalt-event-line"), text: document.activeElement?.textContent ?? "" }));
      assert.equal(active.line, true, focusControl ? "focus is on a line of the log, never the hidden control" : "focus stayed on the line the reader was on");
      if (!focusControl) assert.match(active.text, /Batch 3/, "a reader elsewhere is not moved");
      await page.close();
    }
  });
});

describe("item 24: RunTimer's exact dateTime under a coarse format", () => {
  const timer = (start) => render(`<span id="t"><B.RunTimer start={${start}} scale="minutes" format={(ms) => Math.floor(ms / 60000) + "m"} /></span>`);
  const read = (page) => page.evaluate(() => { const t = document.querySelector("#t time"); return { drawn: t.querySelector("[data-on]").textContent, iso: t.getAttribute("datetime") }; });
  const run = async (start) => {
    const { page, errors } = await fixturePage(browser, timer(start), { clock: true, viewport: { width: 800, height: 600 }, theme: "dark" });
    page.errors = errors;
    await page.clock.runFor(50);
    return page;
  };

  test("past a minute: the figure holds at whole minutes and dateTime moves each second", async () => {
    const page = await run("10_000 - 184_000");
    assert.deepEqual(await read(page), { drawn: "3m", iso: "PT3M4S" });
    await page.clock.runFor(1_000);
    assert.deepEqual(await read(page), { drawn: "3m", iso: "PT3M5S" }, "the machine value is never a second stale");
    await page.clock.runFor(5_000);
    assert.deepEqual(await read(page), { drawn: "3m", iso: "PT3M10S" });
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("under a minute: dateTime moves at least each whole second", async () => {
    const page = await run("10_000 - 5_000");
    assert.match((await read(page)).iso, /^PT5\.\dS$/);
    await page.clock.runFor(1_000);
    const now = await read(page);
    assert.equal(now.drawn, "0m");
    assert.match(now.iso, /^PT6\.\dS$/);
    await page.close();
  });
});
