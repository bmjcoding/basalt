// The agent trace, PR 3: a trace in a chat bubble (the agent-trace council, .review/council/agent-trace/decision.md, sections 11, 13 and 17; DECISIONS 478,
// 482, 486, 501, 505). A bubble that holds a trace is its full measure from the trace's first frame and never changes width as steps, the fold or the
// answer arrive; nothing overflows the bubble at 390, 320 and 290; selected text in a trace reads the bubble's own ink, never a row's; what a trace draws holds
// its floor on their fill under the thread's tint (#206), at rest and arrived, in both themes; a `MessageBlock` in theirs draws nothing, whatever the tint;
// and the reader's rules hold inside a `Messenger`'s port with `useFollowEnd` (the follow keeps a reader at the end as the trace grows and folds, a close
// above the end waits and lands on Jump to latest, a step is never counted as a new message). Written and not run (DECISIONS 359): driven in Chromium
// against the built package with the real stylesheet. Synthetic data only.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { distModule, fixturePage, launch, pkg, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
const open = async (body, options = {}) => {
  const { page, errors } = await fixturePage(browser, body, { viewport: { width: 1440, height: 900 }, ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
const land = async (page) => { await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))); await settle(page); };

const T0 = Date.UTC(2026, 10, 29, 19, 41, 0);
const HEAD = ".basalt-trace-head > .basalt-disclosure > .basalt-disclosure-row";
const isOpen = async (page, selector) => {
  const state = await page.evaluate((sel) => document.querySelector(sel)?.getAttribute("aria-expanded") ?? null, selector);
  assert.notEqual(state, null, `no row matches ${selector}`);
  return state === "true";
};

// ---- a thread the test drives: window.set({ ... }) moves the turn; #port is the app's scroller round the Messenger, with useFollowEnd and Jump to latest ----
// `steps` is how many of the five steps have arrived; `answer` how much of the answer; `tint` a preset for messageTint (or null); `thinkOpen` mounts the
// passed thought open (`defaultOpen`), since a passed thought starts closed and its panel is unmounted while closed.
const THREAD = ({ portHeight = 520, width = "100%", tint = null, history = 0, thinkOpen = false } = {}) => `import { messageTint } from "@srasyndicate/basalt-tokens/message-tint";
const T0 = ${T0};
const ANSWER = "Deploy 4812 at 2:03 PM cut checkout-api's database pool from 50 connections to 10. Requests wait 2 seconds for a connection and then fail with a 503. I recommend rolling back to 4807.";
function App() {
  const [s, set] = React.useState({ turn: "running", steps: 0, query: "running", answer: 0, end: undefined });
  React.useEffect(() => { window.set = (patch) => set((p) => ({ ...p, ...patch })); }, []);
  const port = React.useRef(null);
  const follow = B.useFollowEnd(port);
  React.useEffect(() => { window.follow = follow; });
  const tint = React.useMemo(() => ${tint ? `messageTint({ preset: ${JSON.stringify(tint)} })` : "null"}, []);
  return <div style={{ width: ${JSON.stringify(width)}, position: "relative" }}>
    <div id="port" ref={port} style={{ height: ${portHeight}, overflowY: "auto", padding: 16, boxSizing: "border-box" }}>
      <B.Messenger label="INC-2291" tint={tint}>
        {Array.from({ length: ${history} }, (_, i) => <B.Message key={i} id={"history-" + i} author="Dana Ortiz" time={"2:0" + i + " PM"}>Earlier message {i}: the dashboards for checkout-api are open and nothing has paged yet.</B.Message>)}
        <B.Message own id="ask" author="Dana Ortiz" time="2:11 PM" status="Sent">checkout-api has thrown 503s since about 2:05 PM. What changed?</B.Message>
        <B.Message id="agent" author="Incident agent" time="2:11 PM">
          <B.MessageBlock id="block">
            <B.Trace label="Incident agent's steps" state={s.turn} start={T0} end={s.end} result={s.turn === "success" ? "4 steps" : undefined}>
              {s.steps > 0 ? <B.TraceStep id="think" title="Thought about where to look" icon={B.TraceKindThought} start={T0} end={T0 + 3600}${thinkOpen ? " defaultOpen" : ""}><B.TraceThought><p id="thought">Two causes fit a sudden start: a deploy just before it, or the database refusing connections.</p></B.TraceThought></B.TraceStep> : null}
              {s.steps > 1 ? <B.TraceStep id="search" title="Searched deploys for checkout-api" icon={B.SearchGlyph} result="3 deploys" start={T0} end={T0 + 1300} /> : null}
              {s.steps > 2 ? <B.TraceStep id="query" title="Query the error rate" state={s.query} icon={B.TraceKindCommand} result={s.query === "failed" ? "HTTP 503" : undefined} start={T0} end={s.query === "running" ? undefined : T0 + 1700}><p id="reason">metrics-gateway returned 503 Service Unavailable.</p></B.TraceStep> : null}
              {s.steps > 3 ? <B.TraceStep id="skipped" state="skipped" title="Page the on-call engineer" /> : null}
              {s.steps > 4 ? <B.TraceStep id="warning" state="warning" title="Read the error dashboard" result="Data 4 min old" start={T0} end={T0 + 1100} /> : null}
            </B.Trace>
          </B.MessageBlock>
          {s.answer > 0 ? <p id="answer">{ANSWER.slice(0, s.answer)}</p> : null}
        </B.Message>
      </B.Messenger>
      <B.JumpToLatest follow={follow} />
    </div>
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

const bubble = (id) => `#${id} .basalt-message-bubble`;
/** The bubble's border box and the trace's, and whether anything in the bubble reaches past its padding box. */
const geometry = (page) => page.evaluate(() => {
  const b = document.querySelector("#agent .basalt-message-bubble");
  const box = b.getBoundingClientRect();
  const style = getComputedStyle(b);
  const inner = { left: box.left + parseFloat(style.borderLeftWidth), right: box.right - parseFloat(style.borderRightWidth) };
  let spill = 0;
  for (const el of b.querySelectorAll("*")) {
    if (el.closest(".basalt-visually-hidden, [hidden]")) continue;
    const r = el.getBoundingClientRect();
    if (!r.width) continue;
    spill = Math.max(spill, inner.left - r.left, r.right - inner.right);
  }
  return { width: box.width, trace: document.querySelector("#agent .basalt-trace").getBoundingClientRect().width, spill, scrollX: b.scrollWidth - b.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth };
});

describe("the bubble's measure", () => {
  for (const [name, options] of [["1440", {}], ["390, touch", PHONE]]) {
    test(`at ${name}: a bubble holding only a trace is its full measure from the trace's first frame, and stays that width as steps, the fold and the answer arrive`, async () => {
      // The measure, read off a bubble of the same thread that holds a paragraph long enough to fill it.
      const page = await open(THREAD().replace('<B.Message own id="ask"', '<B.Message id="full" author="Dana Ortiz" time="2:10 PM">{"A paragraph long enough to fill its bubble to the thread\'s measure, ".repeat(6)}</B.Message>\n        <B.Message own id="ask"'), options);
      const measure = await page.evaluate(() => document.querySelector("#full .basalt-message-bubble").getBoundingClientRect().width);
      const first = await geometry(page);
      assert.ok(first.width > 100, `no slit: ${first.width}`);
      assert.ok(Math.abs(first.width - measure) < 0.5, `the measure before any step: ${first.width} against ${measure}`);
      const widths = [first.width];
      for (const patch of [{ steps: 1 }, { steps: 2 }, { steps: 3 }, { steps: 4 }, { turn: "success", end: T0 + 19_000 }, { answer: 40 }, { answer: 400 }]) {
        await page.evaluate((p) => window.set(p), patch);
        await land(page);
        widths.push((await geometry(page)).width);
      }
      for (const w of widths) assert.equal(w, widths[0], `0px: ${widths.join(", ")}`);
    });
  }

  for (const width of [390, 320, 290]) {
    test(`at ${width} (touch): nothing leaves the bubble or the page, the open turn and a long result included`, async () => {
      const page = await open(THREAD(), { ...PHONE, viewport: { width, height: 844 } });
      await page.evaluate(() => window.set({ steps: 4, query: "failed" }));
      await land(page);
      const g = await geometry(page);
      assert.ok(g.spill <= 0.5, `spills ${g.spill}px past the bubble`);
      assert.equal(g.scrollX, 0, "the bubble does not scroll sideways");
      assert.equal(g.page, 0, "the page does not scroll sideways");
      // Under 340 of its own width the trace is the narrow form: the facts under the sentence.
      const narrow = await page.evaluate(() => getComputedStyle(document.querySelector("#search > .basalt-disclosure > .basalt-disclosure-row")).display === "grid");
      assert.equal(narrow, g.trace < 340, `trace ${g.trace} wide`);
    });
  }

  test("at 390 on touch every interactive row in the bubble is at least 44 tall, and the first row's ring is whole inside the bubble", async () => {
    const page = await open(THREAD(), PHONE);
    await page.evaluate(() => window.set({ steps: 4 }));
    await land(page);
    const heights = await page.evaluate(() => [...document.querySelectorAll("#agent .basalt-trace-step:not([data-form='plain']) > .basalt-disclosure > .basalt-disclosure-row")].map((r) => r.getBoundingClientRect().height));
    for (const h of heights) assert.ok(h >= 44, `${h}`);
    const room = await page.evaluate(() => {
      const row = document.querySelector("#agent .basalt-trace-head > .basalt-disclosure > .basalt-disclosure-row").getBoundingClientRect();
      const b = document.querySelector("#agent .basalt-message-bubble").getBoundingClientRect();
      const ring = 2 + 2;
      return { top: row.top - ring - b.top, start: row.left - ring - b.left, end: b.right - (row.right + ring) };
    });
    for (const [side, px] of Object.entries(room)) assert.ok(px >= 0, `the ring is cut at its ${side}: ${px}`);
  });

  test("a flat TraceList in a bubble takes the measure too", async () => {
    const page = await open(`function App() {
  return <div style={{ width: 900 }}><B.Messenger label="Thread">
    <B.Message id="full" author="Agent" time="7:41 PM">{"A paragraph long enough to fill its bubble to the thread's measure, ".repeat(6)}</B.Message>
    <B.Message id="flat" author="Agent" time="7:42 PM"><B.MessageBlock><B.TraceList label="Agent's steps"><B.TraceStep title="Searched deploys" start={0} end={1300} /></B.TraceList></B.MessageBlock></B.Message>
  </B.Messenger></div>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    const [full, flat] = await page.evaluate(() => ["#full", "#flat"].map((id) => document.querySelector(id + " .basalt-message-bubble").getBoundingClientRect().width));
    assert.ok(Math.abs(full - flat) < 0.5, `${flat} against ${full}`);
  });
});

describe("the bubble's inks", () => {
  test("selected text in a trace reads the bubble's own ink, never a row's (a passed step's secondary, a skipped step's tertiary)", async () => {
    const page = await open(THREAD());
    await page.evaluate(() => window.set({ steps: 4 }));
    await land(page);
    // A passed thought starts closed (its panel unmounted): the reader opens it.
    await page.click("#think > .basalt-disclosure > .basalt-disclosure-row");
    await land(page);
    assert.ok(await isOpen(page, "#think > .basalt-disclosure > .basalt-disclosure-row"));
    const read = await page.evaluate(() => {
      const ink = (el) => getComputedStyle(el).getPropertyValue("--_ink").trim();
      return {
        bubble: ink(document.querySelector("#agent .basalt-message-bubble")),
        passed: ink(document.querySelector("#search .basalt-disclosure-title")),
        skipped: ink(document.querySelector("#skipped .basalt-disclosure-title")),
        thought: ink(document.querySelector("#thought")),
      };
    });
    assert.ok(read.bubble, "the bubble names its ink");
    for (const where of ["passed", "skipped", "thought"]) assert.equal(read[where], read.bubble, where);
  });

  // WCAG contrast between two computed colours, in the page: each is painted on a canvas and read back as bytes, so rgb(), color(srgb …) from a color-mix()
  // and oklch() all read alike; a translucent ink is composited over the ground first.
  const RATIO = `(fg, bg) => {
    const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
    const bytes = (c) => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = c; ctx.fillRect(0, 0, 1, 1); return [...ctx.getImageData(0, 0, 1, 1).data]; };
    const lum = ([r, g, b]) => [r, g, b].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
    const b = bytes(bg);
    const f = bytes(fg);
    const a = f[3] / 255;
    const mix = f.slice(0, 3).map((v, i) => v * a + b[i] * (1 - a));
    const [x, y] = [lum(mix), lum(b)];
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  }`;

  for (const theme of ["light", "dark"]) {
    for (const tint of ["plum", "cobalt", "stone", "slate", "pine"]) {
      for (const arrived of [false, true]) {
        test(`${theme}, ${tint}${arrived ? ", arrived" : ""}: every ink a trace draws holds its floor on their fill`, async () => {
          const body = THREAD({ tint, thinkOpen: true }).replace('<B.Message id="agent"', `<B.Message id="agent"${arrived ? " arrived" : ""}`);
          const page = await open(body, { theme });
          await page.evaluate(() => window.set({ steps: 5, query: "failed" }));
          await land(page);
          const fails = await page.evaluate((ratio) => {
            const contrast = eval(ratio);
            const ground = getComputedStyle(document.querySelector("#agent .basalt-message-bubble")).backgroundColor;
            const out = [];
            const check = (sel, floor, prop = "color") => {
              const found = document.querySelectorAll(sel);
              // An empty selector is a failure, never a pass: every check must measure something.
              if (!found.length) out.push(`${sel}: matched nothing`);
              for (const el of found) {
                const r = contrast(getComputedStyle(el)[prop], ground);
                if (r < floor) out.push(`${sel}: ${r.toFixed(2)}`);
              }
            };
            check("#agent .basalt-trace-step > .basalt-disclosure > .basalt-disclosure-row", 4.5);
            check("#agent .basalt-trace-word", 4.5);
            check("#agent .basalt-disclosure-meta", 4.5);
            check("#agent .basalt-trace-thought", 4.5);
            check("#agent .basalt-disclosure-mark .basalt-icon, #agent .basalt-disclosure-mark svg", 3);
            // The warning triangle (status-warning) and the failed mark (status-danger), each found and measured on their own.
            check("#agent #warning .basalt-disclosure-mark svg", 3);
            check("#agent #query .basalt-disclosure-mark svg", 3);
            check("#agent #warning .basalt-trace-word", 4.5);
            return out;
          }, RATIO);
          assert.deepEqual(fails, []);
          // A MessageBlock in theirs draws nothing, whatever the tint (an inset is yours on a filled tint only).
          assert.equal(await page.evaluate(() => document.querySelector("#block").hasAttribute("data-inset")), false);
        });
      }
    }
  }

  test("on a filled tint the trace is in theirs, on their fill: no inset, no fill of its own, the rows' inks Basalt's", async () => {
    const page = await open(THREAD({ tint: "cobalt" }), { theme: "light" });
    await page.evaluate(() => window.set({ steps: 2 }));
    await land(page);
    const read = await page.evaluate(() => ({
      block: getComputedStyle(document.querySelector("#block")).backgroundColor,
      row: getComputedStyle(document.querySelector("#search > .basalt-disclosure > .basalt-disclosure-row")).color,
      secondary: (() => { const p = document.createElement("span"); p.style.color = "var(--basalt-text-secondary)"; document.querySelector("#block").append(p); const c = getComputedStyle(p).color; p.remove(); return c; })(),
    }));
    assert.equal(read.block, "rgba(0, 0, 0, 0)");
    assert.equal(read.row, read.secondary, "a passed row is Basalt's secondary ink");
  });
});

describe("the reader's rules inside a Messenger's follow", () => {
  const atEnd = (page) => page.evaluate(() => { const p = document.querySelector("#port"); return p.scrollHeight - p.clientHeight - p.scrollTop <= 2; });
  const jumpShown = (page) => page.evaluate(() => document.querySelector(".basalt-jump-to-latest").hasAttribute("data-shown"));

  test("at the end: steps arriving and opening are followed, the turn folds when it ends, and the port is still at its end", async () => {
    const page = await open(THREAD({ portHeight: 360, history: 6 }));
    assert.ok(await atEnd(page), "the thread opens at its end");
    for (let n = 1; n <= 4; n++) {
      await page.evaluate((steps) => window.set({ steps }), n);
      await land(page);
      assert.ok(await atEnd(page), `followed after step ${n}`);
    }
    assert.ok(await isOpen(page, "#agent " + HEAD), "the turn is open while it runs");
    await page.evaluate(() => window.set({ turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(!(await isOpen(page, "#agent " + HEAD)), "it folds when it ends success");
    assert.ok(await atEnd(page), "still at the end");
    assert.equal(await jumpShown(page), false);
  });

  test("at the end, the turn ending and the answer starting in one commit: the fold lands (after the follow's scroll), and the port is at its end", async () => {
    const page = await open(THREAD({ portHeight: 360, history: 6 }));
    await page.evaluate(() => window.set({ steps: 4 }));
    await land(page);
    await page.evaluate(() => window.set({ turn: "success", end: Date.now(), answer: 400 }));
    await land(page);
    await land(page);
    assert.ok(!(await isOpen(page, "#agent " + HEAD)));
    assert.ok(await atEnd(page));
  });

  test("scrolled back: the close waits and the line they read moves 0px; a step arriving is not a new message; Jump to latest lands the fold at the end", async () => {
    const page = await open(THREAD({ portHeight: 360, history: 6 }));
    await page.evaluate(() => window.set({ steps: 2 }));
    await land(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await land(page);
    const line = () => page.evaluate(() => document.querySelector("#history-1 .basalt-message-bubble").getBoundingClientRect().top);
    const before = await line();
    await page.evaluate(() => window.set({ steps: 3 }));
    await land(page);
    assert.match(await page.evaluate(() => document.querySelector(".basalt-jump-to-latest").textContent), /Jump to latest/, "a step is not counted as a new message");
    await page.evaluate(() => window.set({ steps: 4, turn: "success", end: Date.now() }));
    await land(page);
    assert.ok(await isOpen(page, "#agent " + HEAD), "above the end the fold waits");
    assert.equal(await line(), before, "0px");
    assert.ok(await jumpShown(page));
    await page.click(".basalt-jump-to-latest");
    await land(page);
    await land(page);
    assert.ok(!(await isOpen(page, "#agent " + HEAD)), "the fold lands on their return to the end");
    assert.ok(await atEnd(page), "and they are at the end");
  });

  test("scrolled back to an earlier message: a step that fails opens nothing above them (0px), and opens when they return to the end", async () => {
    const page = await open(THREAD({ portHeight: 360, history: 6 }));
    await page.evaluate(() => window.set({ steps: 4 }));
    await land(page);
    await page.evaluate(() => { document.querySelector("#port").scrollTop = 0; });
    await land(page);
    const line = () => page.evaluate(() => document.querySelector("#history-1 .basalt-message-bubble").getBoundingClientRect().top);
    const before = await line();
    await page.evaluate(() => window.set({ query: "failed" }));
    await land(page);
    // The query's row is below the port's view here (the reader is at the top): wholly below what they see, it may open at once; either way their line holds.
    assert.equal(await line(), before, "0px");
    assert.match(await page.evaluate(() => document.querySelector("#query .basalt-trace-word").textContent), /Failed/, "the word changed at once");
    await page.click(".basalt-jump-to-latest");
    await land(page);
    assert.ok(await isOpen(page, "#query > .basalt-disclosure > .basalt-disclosure-row"), "open at the end");
  });

  test("axe finds nothing in a thread holding a trace, in both themes and on a tint", async () => {
    for (const [theme, tint] of [["light", null], ["dark", null], ["light", "plum"], ["dark", "cobalt"]]) {
      const page = await open(THREAD({ tint }), { theme });
      // The page's own ground and ink, as an app's: the stylesheet paints no page, and dark ink on the browser's white is not the pair to check.
      await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); }" });
      await page.evaluate(() => window.set({ steps: 5, query: "failed" }));
      await land(page);
      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () => (await window.axe.run(document.querySelector("#port"))).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`));
      assert.deepEqual(violations, [], `${theme} ${tint ?? "neutral"}`);
      await page.close();
    }
  });
});

describe("development warnings", () => {
  // Fixtures are bundled for production, where every warning is dropped; the built module keeps them behind its NODE_ENV test.
  test("a trace in the reader's own bubble, or bare in a bubble, warns; the PR 1 warning that a bubble was not supported is gone", () => {
    const source = distModule("trace.js");
    assert.ok(source.includes("never in the reader's own bubble"));
    assert.ok(source.includes("a trace goes in a MessageBlock"));
    assert.ok(!source.includes("is not supported yet"));
  });
});
