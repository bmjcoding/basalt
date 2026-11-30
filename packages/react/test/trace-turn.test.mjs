// The agent trace, PR 2: the turn and streaming (the agent-trace council, .review/council/agent-trace/decision.md, sections 5, 8 to 10 and 17; DECISIONS 478,
// 482, 486, 501). The head's nine lines, its word and its `head`, "Started …" under the hold; what opens by itself; the reader's rules (touched is for good,
// focus and a selection hold a part open, above the end a close waits and so does an opening that would move what they read, and each is read again on
// their return); kept-mounted lists and a nested choice through a parent's fold; focus on an effective close; a sheet opened from a row over a turn that
// ends; one log in the tree; the times' one column as rows arrive; an arriving row's fade; controlled parts; axe in both themes. Written and not run
// (DECISIONS 359): driven in Chromium against the built package with the real stylesheet.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const open = async (body, options = {}) => {
  const { page, errors } = await fixturePage(browser, body, { viewport: { width: 900, height: 900 }, ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
/** Two frames, then every finite animation: what a change set going has landed. */
const land = async (page) => { await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))); await settle(page); };

const T0 = Date.UTC(2026, 10, 29, 19, 41, 0);
const HEAD = ".basalt-trace-head > .basalt-disclosure > .basalt-disclosure-row";
/** Whether the part whose row matches `selector` is open. The row must exist: a missing row is an error, never "closed". */
const isOpen = async (page, selector) => {
  const state = await page.evaluate((sel) => document.querySelector(sel)?.getAttribute("aria-expanded") ?? null, selector);
  assert.notEqual(state, null, `no row matches ${selector}`);
  return state === "true";
};
const stepRow = (id) => `#${id} > .basalt-disclosure > .basalt-disclosure-row`;

// ---- a turn the test drives: window.set({ ... }) moves any part's state; the port scrolls the trace ----
// `wrap` puts the trace in a content-sized wrapper with `overflow: auto` inside the port (no scroll range of its own). `late` and `lateKind` append a step
// to the sub-task after mount: a thought (it opens while it runs) or output (it opens on failure).
const TURN = (portHeight = 2000, wrap = false) => `
const T0 = ${T0};
function App() {
  const [s, set] = React.useState({ turn: "running", think: "running", query: "running", sub: "running", inner: "running", tail: 0, extra: 0, end: undefined });
  const [sheet, setSheet] = React.useState(false);
  const opener = React.useRef(null);
  React.useEffect(() => { window.set = (patch) => set((p) => ({ ...p, ...patch })); window.opened = []; }, []);
  const said = (name) => (open, by) => window.opened.push([name, open, by]);
  return <div id="port" style={{ height: ${portHeight}, overflowY: "auto", width: 640, padding: 24 }}>
    <div id="wrapper" style={${wrap} ? { overflow: "auto" } : undefined}>
    <B.Trace label="Agent's steps" state={s.turn} start={T0} end={s.end} result={s.turn === "success" ? "5 steps" : undefined} onOpenChange={said("turn")}>
      <B.TraceStep id="think" title={s.think === "running" ? "Thinking" : "Thought"} state={s.think} icon={B.TraceKindThought} start={T0} end={s.think === "running" ? undefined : T0 + 4000} onOpenChange={said("think")}>
        <B.TraceThought><p id="thought">The pool is capped at ten and every connection is in use. <a id="thought-link" href="#x">pool.yaml</a> says so.</p></B.TraceThought>
      </B.TraceStep>
      <B.TraceStep id="query" title="Query the error rate" state={s.query} word={s.query === "retrying" ? "Retrying, 2 of 3" : undefined} icon={B.TraceKindCommand} start={T0} end={s.query === "running" || s.query === "retrying" ? undefined : T0 + 1300} onOpenChange={said("query")}>
        <p id="reason">metrics-gateway returned 503.</p>
      </B.TraceStep>
      <B.TraceStep id="sub" title="Checking orders-db" state={s.sub} icon={B.TraceKindSubtask} start={T0} end={s.sub === "running" ? undefined : T0 + 9000}>
        {/* The late step arrives at the list's newer end: in an oldest-first list a row put above the first kept row is history (DECISIONS 508), which
            lands at once and is never an arrival. */}
        <B.TraceList label="Steps checking orders-db">
          <B.TraceStep key="inner" id="inner" title="Ran psql" state={s.inner} icon={B.TraceKindCommand} start={T0} end={s.inner === "running" ? undefined : T0 + 1200}>
            <p id="inner-out">10 of 10 in use</p>
          </B.TraceStep>
          {s.late ? <B.TraceStep key="late" id="late" title="Arrived late" state={s.late} start={T0} result={s.late === "failed" ? "HTTP 503" : undefined}>{s.lateKind === "thought" ? <B.TraceThought><p id="late-detail">A thought that arrived late.</p></B.TraceThought> : <p id="late-detail">Output that arrived late.</p>}</B.TraceStep> : null}
        </B.TraceList>
      </B.TraceStep>
      <B.TraceStep id="runbook" title="Read the runbook" href="#runbook" start={T0} end={T0 + 600} />
      <B.TraceStep id="plan" title="Wrote the plan" icon={B.EditGlyph} start={T0} end={T0 + 1500} onPress={(row) => { opener.current = row; setSheet(true); }} />
      {Array.from({ length: s.extra }, (_, i) => <B.TraceStep key={i} id={"extra-" + i} title={"Arrived " + i} start={T0} end={T0 + 100 * (i + 1)} result={i % 2 ? "a fact" : undefined} />)}
    </B.Trace>
    </div>
    <div id="tail" style={{ height: s.tail }} />
    <B.Sheet open={sheet} onOpenChange={setSheet}>
      <B.SheetContent side="right" finalFocus={opener}>
        <B.SheetHeader closeLabel="Close the plan"><B.SheetTitle>The plan</B.SheetTitle></B.SheetHeader>
        <B.SheetBody><p>Roll back 4812.</p></B.SheetBody>
      </B.SheetContent>
    </B.Sheet>
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

describe("the head", () => {
  const HEADS = `
const T0 = ${T0};
const one = (id, props) => <B.Trace key={id} id={id} label={id} defaultOpen={false} {...props}><B.TraceStep title="Searched" start={T0} end={T0 + 1300} /></B.Trace>;
function App() {
  return <div style={{ width: 600 }}>
    {one("idle", { state: "idle" })}
    {one("queued", { state: "queued" })}
    {one("running", { state: "running", start: Date.now() })}
    {one("retrying", { state: "retrying", start: Date.now() })}
    {one("success", { state: "success", start: T0, end: T0 + 19_900 })}
    {one("quick", { state: "success", start: T0, end: T0 + 400 })}
    {one("warning", { state: "warning", start: T0, end: T0 + 19_000 })}
    {one("failed", { state: "failed", start: T0, end: T0 + 19_000 })}
    {one("skipped", { state: "skipped" })}
    {one("canceled", { state: "canceled", start: T0, end: T0 + 754_000 })}
    {one("carried", { state: "success", start: T0, end: T0 + 10_000, carried: 9_000 })}
    {["success", "warning", "failed", "canceled"].map((state) => one("bare-" + state, { state }))}
    {one("word", { state: "queued", word: "Waiting for approval", start: Date.now() })}
    {one("word-ended", { state: "warning", word: "Timed out", start: T0, end: T0 + 30_000 })}
    {one("word-no-end", { state: "failed", word: "Timed out", start: T0 })}
    {one("app-head", { state: "success", start: T0, end: T0 + 19_000, head: (state, time) => "Checked the deploy in " + time })}
    {one("app-head-word", { state: "queued", word: "Waiting for approval", head: () => "Approve the rollback" })}
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);`;
  const read = (page) => page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".basalt-trace")].map((t) => {
    const row = t.querySelector(":scope > .basalt-trace-head > .basalt-disclosure > .basalt-disclosure-row");
    const title = row.querySelector(".basalt-disclosure-title");
    const time = title.querySelector("time");
    const word = title.querySelector(".basalt-trace-word");
    return [t.id, {
      line: [...title.childNodes].filter((n) => !(n.nodeType === 1 && n.classList.contains("basalt-visually-hidden"))).map((n) => n.textContent).join("").replace(/\s+/g, " ").trim(),
      name: row.textContent.replace(/\s+/g, " ").trim(),
      dateTime: time?.getAttribute("dateTime") ?? null,
      word: word ? { text: word.textContent, color: getComputedStyle(word).color, weight: getComputedStyle(word).fontWeight } : null,
      timer: !!row.querySelector(".basalt-disclosure-meta .basalt-run-timer"),
      mark: !!row.querySelector(".basalt-disclosure-mark .basalt-run-mark"),
      check: !!row.querySelector(".basalt-run-mark-face:not([data-leaving])[data-state=success]:not([data-kind])"),
    }];
  })));

  test("the nine lines, the time from formatRunTime (0.4 s, 19 s, 12 min 34 s) and the lines with no times", async () => {
    const page = await open(HEADS);
    const h = await read(page);
    assert.equal(h.idle.line, "Not started");
    assert.equal(h.queued.line, "Queued");
    assert.equal(h.running.line, "Working");
    assert.ok(h.running.timer, "a running head's time is in the timer's seat");
    assert.equal(h.retrying.line, "Retrying");
    assert.equal(h.success.line, "Worked for 19 s", "whole seconds, cut, never rounded (19.9 s is 19 s)");
    assert.equal(h.success.dateTime, "PT19.9S", "the time is a time element with the ISO duration to the tenth");
    assert.ok(h.success.check, "a turn that passed shows the outline check: its mark is always StageMark's");
    assert.equal(h.quick.line, "Worked for 0.4 s", "tenths under a second, never 0 s");
    assert.equal(h.warning.line, "Finished with a warning in 19 s");
    assert.equal(h.failed.line, "Failed after 19 s");
    assert.equal(h.failed.word.text, "Failed");
    assert.equal(h.failed.word.weight, "500");
    assert.equal(h.skipped.line, "Skipped");
    assert.equal(h.canceled.line, "Canceled after 12 min 34 s");
    assert.equal(h.carried.line, "Worked for 19 s", "carried is added first");
    assert.equal(h["bare-success"].line, "Worked");
    assert.equal(h["bare-warning"].line, "Finished with a warning");
    assert.equal(h["bare-failed"].line, "Failed");
    assert.equal(h["bare-canceled"].line, "Canceled");
    for (const id of ["success", "warning", "failed", "canceled"]) assert.ok(!h[id].timer, `${id}: an ended default line carries its time in its words, not a timer`);
    for (const [id, x] of Object.entries(h)) assert.ok(x.mark, `${id}: the head's seat is StageMark's`);
  });

  test("the app's word is the whole line, drawn and said once, its time in the timer's seat; the app's head has the state's hidden word before it (word, else Done for a passed turn, else STAGE_WORDS)", async () => {
    const page = await open(HEADS);
    const h = await read(page);
    assert.equal(h.word.line, "Waiting for approval");
    assert.equal(h.word.name.match(/Waiting for approval/g).length, 1, `said once: ${h.word.name}`);
    assert.ok(h.word.timer, "the time ticks in the timer's seat while unfinished");
    assert.equal(h["word-ended"].line, "Timed out");
    assert.ok(h["word-ended"].timer, "and is frozen there once ended");
    assert.ok(!h["word-no-end"].timer, "an ended turn's word with no end shows no time: it never counts on");
    assert.equal(h["app-head"].line, "Checked the deploy in 19 s");
    assert.ok(h["app-head"].name.startsWith("Done: Checked the deploy in 19 s"), `a passed turn's hidden word before the app's head is "Done" (DECISIONS 503): ${h["app-head"].name}`);
    assert.ok(h["app-head-word"].name.startsWith("Waiting for approval: Approve the rollback"), h["app-head-word"].name);
    assert.equal(h["app-head-word"].name.match(/Waiting for approval/g).length, 1);
  });

  test("under the hold a running head reads Started and the time; its seat held that form from the first frame (no width change)", async () => {
    const page = await open(HEADS);
    const before = await page.evaluate(() => document.querySelector("#running .basalt-run-timer").getBoundingClientRect().width);
    await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
    await land(page);
    // The timer's seat holds every form it can show; the one shown is the `[data-on]` alternative.
    const after = await page.evaluate(() => ({ text: document.querySelector("#running .basalt-run-timer [data-on]").textContent, width: document.querySelector("#running .basalt-run-timer").getBoundingClientRect().width }));
    assert.match(after.text, /^Started \d{1,2}:\d{2}\s?(AM|PM)/);
    assert.ok(Math.abs(after.width - before) < 0.5, `the seat moved ${after.width - before}px`);
  });
});

describe("what opens by itself", () => {
  test("the turn opens while it runs and folds when it ends success; a thought opens while it runs and closes when it passes; output opens once on failure, stays through the retry and closes when it passes", async () => {
    const page = await open(TURN());
    assert.ok(await isOpen(page, HEAD), "the turn is open while it runs");
    assert.ok(await isOpen(page, stepRow("think")), "a thought is open while it runs");
    assert.ok(!(await isOpen(page, stepRow("query"))), "output is closed by default");
    assert.ok(await isOpen(page, stepRow("sub")), "a sub-task is open while it runs");
    await page.evaluate(() => window.set({ think: "success" }));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("think"))), "a thought closes when it ends");
    await page.evaluate(() => window.set({ query: "failed" }));
    await land(page);
    assert.ok(await isOpen(page, stepRow("query")), "output opens when it fails");
    assert.equal(await page.evaluate(() => document.querySelector("#query .basalt-trace-word").textContent), "Failed:");
    await page.evaluate(() => window.set({ query: "retrying" }));
    await land(page);
    assert.ok(await isOpen(page, stepRow("query")), "and stays open through the retry");
    await page.evaluate(() => window.set({ query: "success" }));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("query"))), "and closes when the retry passes");
    await page.evaluate(() => window.set({ turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(!(await isOpen(page, HEAD)), "the turn folds when it ends success");
    const runs = await page.evaluate(() => window.opened.filter(([, , by]) => by === "run").map(([name, open]) => `${name}:${open}`));
    assert.deepEqual(runs, ["think:false", "query:true", "query:false", "turn:false"], "onOpenChange says the run moved each part");
  });

  test("a turn that ends failed, warning or canceled stays open", async () => {
    for (const state of ["failed", "warning", "canceled"]) {
      const page = await open(TURN());
      await page.evaluate((s) => window.set({ turn: s, end: Date.now() }), state);
      await land(page);
      assert.ok(await isOpen(page, HEAD), `${state}: the turn stays open`);
      await page.close();
    }
  });

  test("autoOpen never: the part never moves by itself", async () => {
    const page = await open(`
function App() {
  const [state, set] = React.useState("running");
  React.useEffect(() => { window.set = set; }, []);
  return <B.TraceList label="One"><B.TraceStep id="s" title="Run" state={state} autoOpen="never"><B.TraceThought><p>…</p></B.TraceThought></B.TraceStep></B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    assert.ok(!(await isOpen(page, stepRow("s"))));
    await page.evaluate(() => window.set("failed"));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("s"))));
  });
});

describe("the reader wins", () => {
  test("touched is for good: a pressed row is never moved by the run", async () => {
    const page = await open(TURN());
    await page.click(stepRow("query"));
    await land(page);
    assert.ok(await isOpen(page, stepRow("query")));
    for (const state of ["failed", "retrying", "success"]) {
      await page.evaluate((s) => window.set({ query: s }), state);
      await land(page);
      assert.ok(await isOpen(page, stepRow("query")), `${state}: the reader's open row stays open`);
    }
    await page.click(stepRow("think"));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("think"))), "the reader closed the running thought");
    await page.evaluate(() => window.set({ think: "running" }));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("think"))), "the run never opens it again");
  });

  test("a press on any row inside a part touches every part that holds it: a fold, a link, an overlay opener", async () => {
    for (const [what, selector] of [["a fold inside the sub-task", stepRow("inner")], ["a link", "#runbook .basalt-disclosure-row"], ["an overlay opener", "#plan .basalt-disclosure-row"]]) {
      const page = await open(TURN());
      await page.click(selector);
      await page.keyboard.press("Escape");
      await land(page);
      await page.evaluate(() => window.set({ sub: "success", inner: "success", turn: "success", end: Date.now() }));
      await land(page);
      assert.ok(await isOpen(page, HEAD), `${what}: the turn does not fold under the reader`);
      if (what === "a fold inside the sub-task") assert.ok(await isOpen(page, stepRow("sub")), "nor does the sub-task that holds it");
      await page.close();
    }
  });

  test("find-in-page opening a part counts as a press", async () => {
    const page = await open(TURN());
    await page.evaluate(() => window.set({ turn: "success", end: Date.now(), think: "success", sub: "success", inner: "success" }));
    await land(page);
    assert.ok(!(await isOpen(page, HEAD)));
    // The folded turn's sentences are in the document (hidden until found): a match fires beforematch, which opens it as the reader's.
    await page.evaluate(() => { const panel = document.querySelector(".basalt-trace-head > .basalt-disclosure > .basalt-disclosure-panel"); panel.dispatchEvent(new Event("beforematch", { bubbles: true })); });
    await land(page);
    assert.ok(await isOpen(page, HEAD));
    await page.evaluate(() => window.set({ turn: "running", end: undefined }));
    await page.evaluate(() => window.set({ turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(await isOpen(page, HEAD), "the run does not fold it again");
  });

  test("focus inside the detail gives the close up, and the part becomes the reader's", async () => {
    const page = await open(TURN());
    await page.focus("#thought-link");
    await page.evaluate(() => window.set({ think: "success" }));
    await land(page);
    assert.ok(await isOpen(page, stepRow("think")), "the thought stays open under focus");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "thought-link", "focus did not move");
    await page.evaluate(() => document.activeElement.blur());
    await page.evaluate(() => window.set({ think: "running" }));
    await page.evaluate(() => window.set({ think: "success" }));
    await land(page);
    assert.ok(await isOpen(page, stepRow("think")), "it is the reader's now: the run never closes it");
  });

  for (const [how, select] of [
    ["starts in the detail and ends after it", "range.setStart(thought.firstChild, 4); range.setEndAfter(document.querySelector('#query'));"],
    ["starts in the sentence and ends in the detail", "range.setStart(row.querySelector('.basalt-disclosure-title'), 0); range.setEnd(thought.firstChild, 8);"],
    ["runs across the whole detail", "range.setStartBefore(row); range.setEndAfter(document.querySelector('#query'));"],
  ]) {
    for (const backward of [false, true]) {
      test(`a selection that ${how}${backward ? ", dragged backward" : ""} holds the part open`, async () => {
        const page = await open(TURN());
        await page.evaluate(({ select, backward }) => {
          const thought = document.querySelector("#thought");
          const row = document.querySelector("#think > .basalt-disclosure > .basalt-disclosure-row");
          const range = document.createRange();
          new Function("range", "thought", "row", select)(range, thought, row);
          const selection = document.getSelection();
          selection.removeAllRanges();
          // A backward drag: the anchor at the range's end, the focus at its start.
          if (backward) selection.setBaseAndExtent(range.endContainer, range.endOffset, range.startContainer, range.startOffset);
          else selection.addRange(range);
        }, { select, backward });
        await page.evaluate(() => window.set({ think: "success" }));
        await land(page);
        assert.ok(await isOpen(page, stepRow("think")), "nothing is pulled from under someone copying text");
      });
    }
  }

  test("above the end a close waits, and lands when the reader returns to the end", async () => {
    const page = await open(TURN(300));
    await page.evaluate(() => window.set({ tail: 1200 }));
    await land(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await land(page);
    await page.evaluate(() => window.set({ turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(await isOpen(page, HEAD), "the reader is above the end: the fold waits");
    assert.match(await page.evaluate(() => document.querySelector(".basalt-trace-head .basalt-disclosure-title").textContent), /Worked for/, "the head's words changed at once");
    await page.evaluate(() => { const port = document.querySelector("#port"); port.scrollTop = port.scrollHeight; });
    await land(page);
    assert.ok(!(await isOpen(page, HEAD)), "it lands on their return");
  });

  test("an earlier step that fails above a reader scrolled back to a later one: its word and mark at once, its detail shut, their line moves 0px; it opens on return, and not at all once its retry has passed", async () => {
    for (const retried of [false, true]) {
      const page = await open(TURN(260));
      await page.evaluate(() => window.set({ tail: 1200, think: "success" }));
      await land(page);
      // The reader scrolls back so the runbook row (after the query) is at the port's top, the query just above it, out of view.
      await page.evaluate(() => { const port = document.querySelector("#port"); const row = document.querySelector("#runbook"); port.scrollTop += row.getBoundingClientRect().top - port.getBoundingClientRect().top; });
      await land(page);
      const before = await page.evaluate(() => document.querySelector("#runbook").getBoundingClientRect().top);
      await page.evaluate(() => window.set({ query: "failed" }));
      await land(page);
      const now = await page.evaluate(() => ({ top: document.querySelector("#runbook").getBoundingClientRect().top, word: document.querySelector("#query .basalt-trace-word")?.textContent, failedMark: !!document.querySelector("#query .basalt-run-mark-face:not([data-leaving])[data-state=failed]") }));
      assert.equal(now.word, "Failed:", "the drawn word changes at once");
      assert.ok(now.failedMark, "so does the mark");
      assert.ok(!(await isOpen(page, stepRow("query"))), "the detail stays shut");
      assert.equal(now.top - before, 0, "the line they read moved 0px");
      if (retried) {
        await page.evaluate(() => window.set({ query: "retrying" }));
        await page.evaluate(() => window.set({ query: "success" }));
        await land(page);
      }
      await page.evaluate(() => { const port = document.querySelector("#port"); port.scrollTop = port.scrollHeight; });
      await land(page);
      assert.equal(await isOpen(page, stepRow("query")), !retried, retried ? "a failure whose retry passed does not open" : "it opens on their return");
      await page.close();
    }
  });

  test("a step wholly below what the port shows opens at once, the reader above the end", async () => {
    // A 60px port (108 with its padding): the open thought above puts the query's top (120 into the port) wholly below it.
    const page = await open(TURN(60));
    await page.evaluate(() => window.set({ tail: 1200 }));
    await land(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await land(page);
    const below = await page.evaluate(() => document.querySelector("#query").getBoundingClientRect().top >= document.querySelector("#port").getBoundingClientRect().bottom);
    assert.ok(below, "the fixture puts the query below the port's view");
    await page.evaluate(() => window.set({ query: "failed" }));
    await land(page);
    assert.ok(await isOpen(page, stepRow("query")), "nothing in view moves, so it opens at once");
  });
});

describe("kept-mounted lists and focus", () => {
  test("a nested choice survives a parent's fold; a closed output is unmounted", async () => {
    const page = await open(TURN());
    await page.click(stepRow("inner"));
    await land(page);
    assert.ok(await isOpen(page, stepRow("inner")));
    await page.click(stepRow("sub"));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("sub"))));
    assert.ok(await page.evaluate(() => !!document.querySelector("#inner")), "the sub-task's list stays mounted while closed");
    assert.equal(await page.evaluate(() => document.querySelector("#sub > .basalt-disclosure > .basalt-disclosure-panel").getAttribute("hidden")), "until-found");
    await page.click(stepRow("sub"));
    await land(page);
    assert.ok(await isOpen(page, stepRow("inner")), "the nested row kept the reader's choice");
    // A closed output (the query's) is not in the document.
    assert.equal(await page.evaluate(() => document.querySelector("#reason")), null);
  });

  test("a TraceList inside the app's own wrapper keeps its panel mounted after its first open, and takes the list's padding", async () => {
    const page = await open(`
function Steps() { return <section><div><B.TraceList label="Inner"><B.TraceStep id="w-inner" title="Inner step" /></B.TraceList></div></section>; }
function App() {
  const [state, set] = React.useState("running");
  React.useEffect(() => { window.set = set; }, []);
  return <div style={{ width: 600 }}><B.TraceList label="Outer"><B.TraceStep id="w" title="Wrapped sub-task" state={state} autoOpen="running"><Steps /></B.TraceStep></B.TraceList></div>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    assert.ok(await isOpen(page, stepRow("w")));
    await page.evaluate(() => window.set("success"));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("w"))));
    assert.ok(await page.evaluate(() => !!document.querySelector("#w-inner")), "kept mounted through the wrapper");
    await page.click(stepRow("w"));
    await land(page);
    const pad = await page.evaluate(() => { const cs = getComputedStyle(document.querySelector("#w .basalt-disclosure-detail")); return [cs.paddingTop, cs.paddingBottom]; });
    assert.deepEqual(pad, ["6px", "6px"]);
  });

  test("an effective close with focus inside the detail sends focus to the part's own row (an app's controlled close)", async () => {
    const page = await open(`
function App() {
  const [open, setOpen] = React.useState(true);
  React.useEffect(() => { window.setOpen = setOpen; }, []);
  // The app takes the reader's presses only: a passed output's run wants it closed, and a controlled step still proposes that (onOpenChange(false, "run")).
  return <B.TraceList label="One"><B.TraceStep id="c" title="Ran the query" open={open} onOpenChange={(next, by) => { if (by === "reader") setOpen(next); }}><p><button id="inside">Copy</button></p></B.TraceStep></B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    await page.focus("#inside");
    await page.evaluate(() => window.setOpen(false));
    await land(page);
    assert.ok(await page.evaluate(() => document.activeElement === document.querySelector("#c > .basalt-disclosure > .basalt-disclosure-row")));
  });

  test("controlled: Basalt never moves the part, and says when the run would", async () => {
    const page = await open(`
function App() {
  const [state, set] = React.useState("running");
  React.useEffect(() => { window.set = set; window.calls = []; }, []);
  return <B.TraceList label="One"><B.TraceStep id="c" title="Run" state={state} open={false} onOpenChange={(o, by) => window.calls.push([o, by])}><p>out</p></B.TraceStep></B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    await page.evaluate(() => window.set("failed"));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("c"))), "it stays as the app has it");
    assert.deepEqual(await page.evaluate(() => window.calls), [[true, "run"]]);
  });

  test("a sheet opened from a row: the turn ends behind it and does not fold; Esc returns focus to the row", async () => {
    const page = await open(TURN());
    await page.focus("#plan .basalt-disclosure-row");
    await page.keyboard.press("Enter");
    await land(page);
    assert.ok(await page.evaluate(() => !!document.querySelector(".basalt-sheet[data-open]")));
    await page.evaluate(() => window.set({ think: "success", sub: "success", inner: "success", query: "success", turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(await isOpen(page, HEAD), "the press touched the turn");
    await page.keyboard.press("Escape");
    await land(page);
    assert.ok(await page.evaluate(() => document.activeElement === document.querySelector("#plan .basalt-disclosure-row")), "focus is back on the row, not on the body");
    assert.ok(await page.evaluate(() => document.activeElement.matches(":focus-visible")), "with its ring");
  });
});

describe("one voice, the times' column, arrivals", () => {
  test("one log in the tree while a live Terminal is open in a trace", async () => {
    const page = await open(`
function App() {
  return <div>
    <B.Trace label="Agent's steps" state="running" start={Date.now()}>
      <B.TraceStep title="Searching logs" state="running" start={Date.now()} autoOpen="running">
        <B.Terminal title="Log search" status="running" lines={[{ kind: "command", text: "logs search 'too many clients'" }, { kind: "output", text: "FATAL: sorry, too many clients already" }]} />
      </B.TraceStep>
    </B.Trace>
    <B.TraceList label="A flat record"><B.TraceStep title="Tailing" state="running" start={Date.now()} autoOpen="running"><B.Terminal title="Tail" status="running" lines={[{ kind: "output", text: "a line" }]} /></B.TraceStep></B.TraceList>
    <B.RunAnnouncer label="Incident agent" events={[]} />
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    const logs = await page.evaluate(() => [...document.querySelectorAll("[role=log]")].map((el) => el.className));
    assert.equal(logs.length, 1, `logs: ${logs.join(", ")}`);
    assert.match(logs[0], /basalt-run-announcer/);
    assert.equal(await page.evaluate(() => document.querySelectorAll(".basalt-trace .basalt-code-pre[role=region]").length), 1, "the live window is a named region");
  });

  test("the end x of every time holds as rows arrive, the head's included", async () => {
    const page = await open(TURN());
    const ends = () => page.evaluate(() => [...document.querySelectorAll(".basalt-trace .basalt-disclosure-meta .basalt-run-timer")].map((el) => Math.round(el.getBoundingClientRect().right * 2) / 2));
    const first = await ends();
    for (const extra of [1, 2, 4]) {
      await page.evaluate((n) => window.set({ extra: n }), extra);
      await land(page);
      const now = await ends();
      assert.deepEqual(now.slice(0, first.length), first, "nothing above an arrival moved");
      assert.equal(new Set(now).size, 1, `one column: ${now.join(", ")}`);
    }
  });

  test("a row that arrives fades in, opacity only, over duration-base; under the hold it lands at once", async () => {
    for (const heldRun of [false, true]) {
      const page = await open(TURN());
      if (heldRun) await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
      await page.evaluate(() => window.set({ extra: 1 }));
      const fades = await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(document.querySelector("#extra-0").getAnimations().map((a) => ({ duration: a.effect.getTiming().duration, keys: a.effect.getKeyframes().map((k) => Object.keys(k).filter((p) => !["offset", "easing", "composite", "computedOffset"].includes(p))) }))))));
      if (heldRun) assert.deepEqual(fades, [], "the hold lands it at once");
      else {
        assert.equal(fades.length, 1);
        assert.equal(fades[0].duration, 150, "duration-base (150ms)");
        assert.deepEqual(fades[0].keys, [["opacity"], ["opacity"]], "opacity only: it never grows in by height");
      }
      const present = await page.evaluate(() => document.querySelector("#think").getAnimations().length);
      assert.equal(present, 0, "a row present at mount never fades");
      await page.close();
    }
  });
});

describe("modes", () => {
  for (const theme of ["dark", "light"]) {
    test(`axe finds nothing in a turn (${theme})`, async () => {
      const page = await open(TURN(), { theme });
      // The page's own ground and ink, as an app's: the stylesheet paints no page, and dark ink on the browser's white is not the pair to check.
      await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); }" });
      await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () => {
        const result = await globalThis.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
        return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
      });
      assert.deepEqual(violations, []);
    });
  }

  test("reduced motion: the fold lands at once and an arrival fades over duration-fast; the hold: a part the run moves lands at once", async () => {
    const page = await open(TURN(), { reducedMotion: "reduce" });
    await page.evaluate(() => window.set({ extra: 1 }));
    const fade = await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(document.querySelector("#extra-0").getAnimations()[0]?.effect.getTiming().duration))));
    assert.equal(fade, 100, "duration-fast (100ms)");
    // A real fold under reduced motion: the thought closes by itself with no height transition.
    await page.evaluate(() => window.set({ think: "success" }));
    const folding = await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => { const panel = document.querySelector("#think > .basalt-disclosure > .basalt-disclosure-panel"); resolve(panel ? panel.getAnimations().length : "no panel"); })));
    assert.ok(folding === 0 || folding === "no panel", `the fold lands at once: ${folding}`);
    assert.ok(!(await isOpen(page, stepRow("think"))));
    await page.close();
    const held = await open(TURN());
    await held.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
    assert.ok(await held.evaluate(() => !!document.querySelector("#think > .basalt-disclosure > .basalt-disclosure-panel")), "the thought's panel is there before the fold");
    await held.evaluate(() => window.set({ think: "success" }));
    const moving = await held.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => resolve(document.querySelector("#think > .basalt-disclosure > .basalt-disclosure-panel")?.getAnimations().length ?? 0))));
    assert.equal(moving, 0, "no height transition under the hold");
  });

  test("the head in the narrow form: under 340 of the trace's own width its facts go under its words", async () => {
    const page = await open(`
function App() { return <div style={{ width: 300 }}><B.Trace label="Narrow" state="success" start={${T0}} end={${T0} + 19000} result="6 steps, 1 retried" defaultOpen={false}><B.TraceStep title="One" /></B.Trace></div>; }
createRoot(document.getElementById("root")).render(<App />);`);
    const box = await page.evaluate((sel) => { const row = document.querySelector(sel); const r = (el) => el.getBoundingClientRect(); return { title: r(row.querySelector(".basalt-disclosure-title")), meta: r(row.querySelector(".basalt-disclosure-meta")) }; }, HEAD);
    assert.ok(box.meta.top >= box.title.bottom - 0.5, "the result is under the line");
    assert.ok(Math.abs(box.meta.left - box.title.left) < 0.5, "start-aligned on the line's edge");
  });
});

// ---- The fixes after Neon's and Astra's reviews of #220 ----
describe("the reviews of #220", () => {
  /** Scroll the port so the row `id` sits at its top: everything before it is above what the reader sees. */
  const readAt = (page, id) => page.evaluate((sel) => { const port = document.querySelector("#port"); const row = document.querySelector(sel); port.scrollTop += row.getBoundingClientRect().top - port.getBoundingClientRect().top; }, `#${id}`);
  const toEnd = (page) => page.evaluate(() => { const port = document.querySelector("#port"); port.scrollTop = port.scrollHeight; });

  test("TraceStep puts its id on its li", async () => {
    const page = await open(TURN());
    assert.equal(await page.evaluate(() => document.querySelector("#think")?.tagName), "LI");
  });

  for (const [what, patch] of [["a running thought", { late: "running", lateKind: "thought" }], ["output that arrives failed", { late: "failed", lateKind: "output" }]]) {
    test(`${what} arriving above a reader scrolled back: its row and mark at once, its detail shut, their line moves only by the row; it opens on their return`, async () => {
      const page = await open(TURN(260));
      // What Basalt does, without the browser's own scroll anchoring (Chromium's would hold the line still; WebKit, CIMIP's phone, has none).
      await page.evaluate(() => { document.querySelector("#port").style.overflowAnchor = "none"; });
      await page.evaluate(() => window.set({ tail: 1200 }));
      await land(page);
      await readAt(page, "runbook");
      await land(page);
      const before = await page.evaluate(() => document.querySelector("#runbook").getBoundingClientRect().top);
      await page.evaluate((p) => window.set(p), patch);
      await land(page);
      const now = await page.evaluate(() => ({ top: document.querySelector("#runbook").getBoundingClientRect().top, row: document.querySelector("#late > .basalt-disclosure > .basalt-disclosure-row").getBoundingClientRect().height, mark: !!document.querySelector("#late .basalt-run-mark-face:not([data-leaving])") }));
      assert.ok(now.mark, "the mark arrives with the row");
      assert.ok(!(await isOpen(page, stepRow("late"))), "the detail stays shut above the reader");
      assert.ok(Math.abs(now.top - before - now.row) < 0.5, `the line moved by the row alone (${now.top - before} for a ${now.row} row)`);
      await toEnd(page);
      await land(page);
      assert.ok(await isOpen(page, stepRow("late")), "it opens on their return");
    });
  }

  test("an arrival wholly below what the port shows opens at once", async () => {
    const page = await open(TURN(120));
    await page.evaluate(() => window.set({ tail: 1200 }));
    await land(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await land(page);
    await page.evaluate(() => window.set({ late: "running", lateKind: "thought" }));
    await land(page);
    const below = await page.evaluate(() => document.querySelector("#late").getBoundingClientRect().top >= document.querySelector("#port").getBoundingClientRect().bottom);
    assert.ok(below, "the fixture puts the arrival below the port's view");
    assert.ok(await isOpen(page, stepRow("late")));
  });

  test("a failure that arrives above the reader and passes before they return never opens", async () => {
    const page = await open(TURN(260));
    await page.evaluate(() => window.set({ tail: 1200 }));
    await land(page);
    await readAt(page, "runbook");
    await land(page);
    await page.evaluate(() => window.set({ late: "failed", lateKind: "output" }));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("late"))));
    await page.evaluate(() => window.set({ late: "success" }));
    await toEnd(page);
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("late"))), "read again on return: its retry passed");
  });

  test("a controlled arrival hears onOpenChange(true, \"run\")", async () => {
    const page = await open(`
function App() {
  const [shown, show] = React.useState(false);
  React.useEffect(() => { window.show = show; window.calls = []; }, []);
  return <B.TraceList label="One"><B.TraceStep id="a" title="First" />{shown ? <B.TraceStep id="c" title="Query" state="failed" open={false} onOpenChange={(o, by) => window.calls.push([o, by])}><p>503</p></B.TraceStep> : null}</B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    await page.evaluate(() => window.show(true));
    await land(page);
    assert.deepEqual(await page.evaluate(() => window.calls), [[true, "run"]]);
    assert.ok(!(await isOpen(page, stepRow("c"))), "Basalt does not open it");
  });

  test("a slow scroll back (1px a frame) leaves the end: the fold waits", async () => {
    const page = await open(TURN(300));
    await page.evaluate(() => window.set({ tail: 1200 }));
    await land(page);
    await toEnd(page);
    await land(page);
    await page.evaluate(() => new Promise((resolve) => { let n = 0; const step = () => { document.querySelector("#port").scrollTop -= 1; n += 1; if (n < 200) requestAnimationFrame(step); else resolve(); }; requestAnimationFrame(step); }));
    await land(page);
    await page.evaluate(() => window.set({ turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(await isOpen(page, HEAD), "200px above the end is above the end");
  });

  test("a content-sized wrapper with overflow: auto is not what scrolls the trace: the scrolled-back outer pane holds the fold", async () => {
    const page = await open(TURN(300, true));
    await page.evaluate(() => window.set({ tail: 1200 }));
    await land(page);
    assert.ok(await page.evaluate(() => { const w = document.querySelector("#wrapper"); return getComputedStyle(w).overflowY === "auto" && w.scrollHeight <= w.clientHeight; }), "the wrapper has no scroll range");
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await land(page);
    await page.evaluate(() => window.set({ turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(await isOpen(page, HEAD));
    await toEnd(page);
    await land(page);
    assert.ok(!(await isOpen(page, HEAD)), "and lands when the outer pane is back at its end");
  });

  test("a waiting close lands when the pane grows until its content fits, with no scroll", async () => {
    const page = await open(TURN(300));
    await page.evaluate(() => window.set({ tail: 400 }));
    await land(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await land(page);
    await page.evaluate(() => window.set({ turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(await isOpen(page, HEAD), "the reader is above the end: it waits");
    await page.evaluate(() => { document.querySelector("#port").style.height = "4000px"; });
    await land(page);
    assert.equal(await page.evaluate(() => document.querySelector("#port").scrollTop), 0, "the offset never changed");
    assert.ok(!(await isOpen(page, HEAD)), "the resize woke the waiting close");
  });

  test("under the hold an app-controlled fold the run asked for lands at once, and an automatic fold's chevron does not morph", async () => {
    const page = await open(`
function App() {
  const [state, set] = React.useState("running");
  const [open, setOpen] = React.useState(true);
  React.useEffect(() => { window.set = set; }, []);
  return <div style={{ width: 600 }}><B.TraceList label="One">
    <B.TraceStep id="ctl" title="Thinking" state={state} open={open} onOpenChange={(o) => setOpen(o)}><B.TraceThought><p>A thought.</p></B.TraceThought></B.TraceStep>
    <B.TraceStep id="auto" title="Thinking" state={state}><B.TraceThought><p>Another.</p></B.TraceThought></B.TraceStep>
  </B.TraceList></div>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    // Load the glyph engine (a pointer reaching a row loads it), then hold.
    await page.hover(stepRow("auto"));
    await page.mouse.move(800, 800);
    await page.waitForFunction(() => !!document.querySelector("#auto .basalt-disclosure-chevron svg"));
    await page.evaluate(() => document.documentElement.setAttribute("data-loops", "held"));
    for (const id of ["ctl", "auto"]) assert.ok(await page.evaluate((i) => !!document.querySelector(`#${i} > .basalt-disclosure > .basalt-disclosure-panel`), id), `${id}: the panel is there before the fold`);
    // Sample the chevrons every frame for 300ms from the change: under the hold each shows only its two settled drawings, never a frame between.
    const seen = await page.evaluate(() => new Promise((resolve) => {
      const paths = { ctl: new Set(), auto: new Set() };
      const panels = { ctl: 0, auto: 0 };
      const start = performance.now();
      window.set("success");
      const step = () => {
        for (const id of ["ctl", "auto"]) {
          const svg = document.querySelector(`#${id} .basalt-disclosure-chevron svg`);
          paths[id].add([...(svg?.querySelectorAll("path") ?? [])].map((p) => p.getAttribute("d")).join("|"));
          const panel = document.querySelector(`#${id} > .basalt-disclosure > .basalt-disclosure-panel`);
          panels[id] = Math.max(panels[id], panel?.getAnimations().length ?? 0);
        }
        if (performance.now() - start < 300) requestAnimationFrame(step); else resolve({ ctl: paths.ctl.size, auto: paths.auto.size, panels, by: document.querySelector("#ctl > .basalt-disclosure").dataset.by });
      };
      requestAnimationFrame(step);
    }));
    assert.equal(seen.by, "run", "the controlled fold the run asked for is the run's");
    assert.deepEqual(seen.panels, { ctl: 0, auto: 0 }, "no height transition on either");
    assert.equal(seen.auto, 1, "the automatic fold's chevron swaps at once (one drawing seen after the change)");
    assert.ok(!(await isOpen(page, stepRow("ctl"))) && !(await isOpen(page, stepRow("auto"))));
  });

  test("a direct TraceList given after mount is in the document while its closed step has never been opened (find-in-page reaches it)", async () => {
    const page = await open(`
function App() {
  const [list, setList] = React.useState(false);
  React.useEffect(() => { window.setList = setList; }, []);
  return <B.TraceList label="One"><B.TraceStep id="sub" title="Checked orders-db" state="success">{list ? <B.TraceList label="Steps checking orders-db"><B.TraceStep id="deep" title="A sentence to find" /></B.TraceList> : null}</B.TraceStep></B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    await page.evaluate(() => window.setList(true));
    await land(page);
    assert.ok(!(await isOpen(page, stepRow("sub"))), "still closed: nobody opened it");
    assert.ok(await page.evaluate(() => !!document.querySelector("#deep")), "the list is in the document");
    assert.equal(await page.evaluate(() => document.querySelector("#sub > .basalt-disclosure > .basalt-disclosure-panel").getAttribute("hidden")), "until-found");
  });
});
