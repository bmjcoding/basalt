// The agent trace, PR 1: the rows (the agent-trace council, .review/council/agent-trace/decision.md, section 17; DECISIONS 478, 482, 486). Each state's seat,
// drawn or said word and accessible name; a passed step with and without its kind; no check between the ring and a kind; the four forms and a link's
// new-tab cue; the times' one column; the ring whole at 390; the narrow form's heights; no overflow of the surface; a wrapped list's padding; a closed
// output unmounted; forced colours; axe in both themes; formatRunTime's whole-second form. The turn's head, what opens by itself and the reader's rules are
// PR 2's. Written and not run (DECISIONS 359): driven in Chromium against the built package with the real stylesheet.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";

import { distModule, fixturePage, launch, pkg, settle, tick } from "./support.mjs";

const { formatRunTime } = await import(pathToFileURL(path.join(pkg, "dist", "run-format.js")).href);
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

const T0 = Date.UTC(2026, 10, 29, 19, 41, 0);

/** Every state, a step each; passed twice (with and without a kind). */
const STATES = `
const T0 = ${T0};
function App() {
  return <div style={{ padding: 24, width: 600 }}>
    <B.TraceList label="States">
      <B.TraceStep state="idle" title="Check the plan" />
      <B.TraceStep state="queued" title="Query the database" />
      <B.TraceStep state="running" title="Searching deploys" icon={B.SearchGlyph} start={Date.now()} />
      <B.TraceStep state="retrying" word="Retrying, 2 of 3" title="Querying the error rate" start={Date.now()} carried={1300} since={T0} />
      <B.TraceStep title="Searched deploys" icon={B.SearchGlyph} result="3 deploys" start={T0} end={T0 + 1300} />
      <B.TraceStep title="Checked the alert rules" start={T0} end={T0 + 700} />
      <B.TraceStep state="warning" title="Read the dashboard" result="Data 4 min old" start={T0} end={T0 + 1100} />
      <B.TraceStep state="failed" title="Query the error rate" result="HTTP 503" start={T0} end={T0 + 1300}><p id="reason">503</p></B.TraceStep>
      <B.TraceStep state="skipped" title="Page the on-call engineer" />
      <B.TraceStep state="canceled" word="Canceled by Dana" title="Scale the database" start={T0} end={T0 + 1600} />
    </B.TraceList>
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

const ROW = ".basalt-trace-step > .basalt-disclosure > .basalt-disclosure-row";

describe("the nine states", () => {
  test("each state's seat, drawn or said word and accessible name", async () => {
    const page = await open(STATES);
    const rows = await page.evaluate((sel) => [...document.querySelectorAll(".basalt-trace-step")].map((li) => {
      const row = li.querySelector(sel.replace(".basalt-trace-step > ", ":scope > "));
      const face = li.querySelector(".basalt-run-mark-face:not([data-leaving])");
      const word = li.querySelector(".basalt-trace-word");
      return { state: li.dataset.state, form: li.dataset.form, kind: face?.hasAttribute("data-kind"), faceState: face?.dataset.state, ring: !!face?.querySelector(".basalt-spinner"), word: word?.textContent ?? null, text: row.textContent.replace(/\s+/g, " ").trim(), hidden: li.querySelector(".basalt-run-mark")?.getAttribute("aria-hidden") };
    }), ROW);
    const by = (i) => rows[i];
    assert.equal(by(0).word, "Not started:");
    assert.equal(by(1).word, "Queued:");
    assert.equal(by(2).word, null, "running's word is said, not drawn");
    assert.ok(by(2).ring && by(2).text.startsWith("Running: Searching deploys"));
    assert.equal(by(3).word, "Retrying, 2 of 3:", "an app's word is drawn with its colon");
    assert.equal(by(4).word, null, "passed's word is said, not drawn");
    assert.ok(by(4).kind, "a passed step with an icon shows its kind");
    assert.ok(by(4).text.startsWith("Done: Searched deploys, 3 deploys, 1.3"), `the name with its pauses, the passed word "Done" (DECISIONS 494): ${by(4).text}`);
    assert.ok(by(5).text.startsWith("Done: Checked the alert rules"), "a passed step with no kind says Done too");
    assert.ok(!by(5).kind && by(5).faceState === "success", "a passed step with no icon keeps the check");
    assert.equal(by(6).word, "Warning:");
    assert.equal(by(7).word, "Failed:");
    assert.equal(by(7).form, "fold");
    assert.equal(by(8).word, "Skipped:");
    assert.equal(by(9).word, "Canceled by Dana:");
    for (const r of rows) assert.equal(r.hidden, "true", `${r.state}: the seat is aria-hidden`);
    // Only a passed row has a kind glyph and no drawn word.
    for (const r of rows) if (r.kind) assert.ok(r.state === "success" && r.word === null);
    assert.deepEqual(page.errors, []);
  });

  for (const theme of ["dark", "light"]) {
    test(`word inks: primary at 500, failed in status-danger at 500, not started, skipped and canceled tertiary at 400 (${theme})`, async () => {
      const page = await open(STATES, { theme });
      const ink = (name) => page.evaluate((n) => { const p = document.createElement("span"); p.style.color = `var(${n})`; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }, name);
      const words = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll(".basalt-trace-word")].map((w) => [w.dataset.state, [getComputedStyle(w).color, getComputedStyle(w).fontWeight]])));
      assert.deepEqual(words.failed, [await ink("--basalt-status-danger"), "500"]);
      assert.deepEqual(words.warning, [await ink("--basalt-text-primary"), "500"]);
      assert.deepEqual(words.queued, [await ink("--basalt-text-primary"), "500"]);
      for (const s of ["idle", "skipped", "canceled"]) assert.deepEqual(words[s], [await ink("--basalt-text-tertiary"), "400"], s);
    });
  }
});

describe("the seat", () => {
  test("the ring fades straight to the kind glyph: no check is ever drawn between them", async () => {
    const page = await open(`
function App() {
  const [state, setState] = React.useState("running");
  React.useEffect(() => { window.setState = setState; }, []);
  return <B.TraceList label="One"><B.TraceStep state={state} icon={B.SearchGlyph} title="Search" /></B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    await page.evaluate(() => window.setState("success"));
    // Sample every frame of the crossfade: the faces are the leaving ring and the entering kind, never the outline check.
    const seen = await page.evaluate(() => new Promise((resolve) => {
      const frames = [];
      const start = performance.now();
      const step = () => {
        frames.push([...document.querySelectorAll(".basalt-run-mark-face")].map((f) => (f.querySelector(".basalt-spinner") ? "ring" : f.hasAttribute("data-kind") ? "kind" : f.dataset.state)));
        if (performance.now() - start < 400) requestAnimationFrame(step); else resolve(frames);
      };
      step();
    }));
    for (const frame of seen) for (const face of frame) assert.ok(face === "ring" || face === "kind", `a face that is neither the ring nor the kind: ${face}`);
    assert.deepEqual(seen.at(-1), ["kind"]);
  });
});

describe("the four forms", () => {
  const FORMS = `
function App() {
  return <div style={{ padding: 24, width: 600 }}><B.TraceList label="Forms">
    <B.TraceStep title="Fold" start={0} end={1000}><p id="out">Output</p></B.TraceStep>
    <B.TraceStep title="Same tab" href="#a" />
    <B.TraceStep title="New tab" href="https://example.com/" target="_blank" rel="external" />
    <B.TraceStep title="Refused" href="javascript:alert(1)" />
    <B.TraceStep title="Overlay" onPress={(el) => { window.__opener = el.className; }} />
    <B.TraceStep title="Plain" />
  </B.TraceList></div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

  test("a fold, a link, an overlay opener and a plain row; a refused link is plain; a closed output is unmounted", async () => {
    const page = await open(FORMS);
    const r = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-step")].map((li) => {
      const row = li.querySelector(":scope > .basalt-disclosure > .basalt-disclosure-row");
      return { form: li.dataset.form, tag: row.tagName, rel: row.getAttribute("rel"), popup: row.getAttribute("aria-haspopup"), expanded: row.getAttribute("aria-expanded"), external: !!row.querySelector(".basalt-external"), arrow: !!row.querySelector(".basalt-go-arrow"), text: row.textContent, tabbable: row.tabIndex >= 0 && row.tagName !== "DIV" };
    }));
    assert.deepEqual(r.map((x) => x.form), ["fold", "link", "link", "plain", "overlay", "plain"]);
    assert.equal(r[0].tag, "BUTTON");
    assert.equal(r[0].expanded, "false");
    assert.equal(await page.locator("#out").count(), 0, "a closed output is unmounted");
    assert.ok(r[1].arrow && !r[1].external, "a same-tab link draws the core right arrow");
    assert.ok(r[2].external && !r[2].arrow, "target=_blank draws the new-tab arrow");
    assert.ok(r[2].text.includes("(opens in a new tab)"));
    assert.deepEqual(r[2].rel.split(" ").sort(), ["external", "noopener", "noreferrer"]);
    assert.equal(r[3].tag, "DIV", "a refused href is a plain row: no a");
    assert.ok(!r[3].arrow && !r[3].tabbable, "no arrow, no tab stop");
    assert.equal(r[4].popup, "dialog");
    await page.locator(".basalt-trace-step[data-form=overlay] .basalt-disclosure-row").click();
    assert.equal(await page.evaluate(() => window.__opener), "basalt-disclosure-row", "onPress is handed the row");
    assert.equal(r[5].tag, "DIV");
    await page.locator(".basalt-trace-step[data-form=fold] .basalt-disclosure-row").click();
    await settle(page);
    assert.equal(await page.locator("#out").count(), 1);
    assert.ok(page.errors.length === 0, page.errors.join("\n"));
  });

  test("a plain row does not lift on hover; an interactive row does", async () => {
    const page = await open(FORMS);
    const color = (sel) => page.evaluate((s) => getComputedStyle(document.querySelector(s)).color, sel);
    const before = await color(".basalt-trace-step:last-child .basalt-disclosure-row");
    await page.hover(".basalt-trace-step:last-child .basalt-disclosure-row");
    assert.equal(await color(".basalt-trace-step:last-child .basalt-disclosure-row"), before, "a plain row keeps its ink");
    const linkBefore = await color(".basalt-trace-step[data-form=link] .basalt-disclosure-row");
    await page.hover(".basalt-trace-step[data-form=link] .basalt-disclosure-row");
    await tick(page, 200);
    assert.notEqual(await color(".basalt-trace-step[data-form=link] .basalt-disclosure-row"), linkBefore);
  });
});

describe("the end seat", () => {
  const ENDS = (dir) => `
function App() {
  return <div dir="${dir}" style={{ padding: 24, width: 600 }}><B.TraceList label="Ends">
    <B.TraceStep title="Fold" start={0} end={1000}><p>x</p></B.TraceStep>
    <B.TraceStep title="Same tab" href="#a" />
    <B.TraceStep title="New tab" href="https://example.com/" target="_blank" />
    <B.TraceStep title="Overlay" onPress={() => {}} />
    <B.TraceStep state="running" title="Running link" href="#b" start={Date.now()} />
  </B.TraceList></div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

  test("right to left: only a fold's chevron mirrors; the same-tab arrow turns once, the new-tab and overlay arrows never", async () => {
    const page = await open(ENDS("rtl"));
    const r = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-step")].map((li) => {
      const end = li.querySelector(":scope > .basalt-disclosure > .basalt-disclosure-row > .basalt-disclosure-chevron");
      const icon = end.querySelector(".basalt-icon");
      // The drawn glyph's horizontal sense: the product of every transform from the seat down to the svg.
      let sx = 1;
      for (let el = icon; el && el !== end.parentElement; el = el.parentElement) {
        const m = new DOMMatrix(getComputedStyle(el).transform === "none" ? undefined : getComputedStyle(el).transform);
        sx *= Math.sign(m.a) || 1;
      }
      return { form: li.dataset.form, title: li.textContent, sx };
    }));
    const by = (t) => r.find((x) => x.title.includes(t));
    assert.equal(by("Fold").sx, -1, "a closed fold's chevron points to the start (left) right to left");
    assert.equal(by("Same tab").sx, -1, "the same-tab arrow is turned once, pointing left");
    assert.equal(by("New tab").sx, 1, "the new-tab arrow never mirrors");
    assert.equal(by("Overlay").sx, 1, "the overlay's arrows never mirror");
  });

  test("the end cue is centred in its seat and takes the row's ink, lifting with it on hover; LinkText in forced colours", async () => {
    const page = await open(ENDS("ltr"));
    const centres = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-step")].map((li) => {
      const end = li.querySelector(":scope > .basalt-disclosure > .basalt-disclosure-row > .basalt-disclosure-chevron");
      const icon = end.querySelector(".basalt-icon");
      if (!icon) return null;
      const a = end.getBoundingClientRect();
      const b = icon.getBoundingClientRect();
      return { form: li.dataset.form, dy: (b.top + b.bottom) / 2 - (a.top + a.bottom) / 2, seat: getComputedStyle(li.querySelector(".basalt-disclosure-row")).color, cue: getComputedStyle(icon).color };
    }).filter(Boolean));
    for (const c of centres) {
      assert.ok(Math.abs(c.dy) < 0.5, `${c.form}: the cue is ${c.dy}px off the seat's centre`);
      assert.equal(c.cue, c.seat, `${c.form}: the cue takes the row's ink`);
    }
    const link = ".basalt-trace-step[data-form=link]:nth-child(2) > .basalt-disclosure > .basalt-disclosure-row";
    await page.hover(link);
    await tick(page, 200);
    const lifted = await page.evaluate((sel) => { const row = document.querySelector(sel); return [getComputedStyle(row).color, getComputedStyle(row.querySelector(".basalt-disclosure-chevron .basalt-icon")).color]; }, link);
    assert.equal(lifted[1], lifted[0], "the arrow lifts with the row");
    const forced = await open(ENDS("ltr"), { forcedColors: "active" });
    const linkText = await forced.evaluate(() => { const p = document.createElement("span"); p.style.color = "LinkText"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; });
    const arrows = await forced.evaluate(() => [...document.querySelectorAll(".basalt-trace-step[data-form=link] .basalt-disclosure-chevron .basalt-icon")].map((i) => getComputedStyle(i).color));
    for (const c of arrows) assert.equal(c, linkText);
  });

  test("forced colours: a failed link row's drawn word is LinkText with the rest of the link; a plain row's meta is CanvasText, hovered too", async () => {
    const page = await open(`
function App() {
  return <B.TraceList label="Forced">
    <B.TraceStep state="failed" title="Fetched the status page" href="https://status.example.com" result="ECONNRESET" />
    <B.TraceStep title="Plain" result="96 words" />
  </B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`, { forcedColors: "active" });
    const sys = (c) => page.evaluate((v) => { const p = document.createElement("span"); p.style.color = v; document.body.append(p); const out = getComputedStyle(p).color; p.remove(); return out; }, c);
    const word = await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-trace-step[data-form=link] .basalt-trace-word")).color);
    assert.equal(word, await sys("LinkText"));
    const plainMeta = ".basalt-trace-step[data-form=plain] > .basalt-disclosure > .basalt-disclosure-row > .basalt-disclosure-meta";
    await page.hover(".basalt-trace-step[data-form=plain] .basalt-disclosure-row");
    assert.equal(await page.evaluate((sel) => getComputedStyle(document.querySelector(sel)).color, plainMeta), await sys("CanvasText"));
  });
});

/** A turn's worth of rows, nested once, at a given width. */
const SPECIMEN = (width, wrapper = false, clip = false) => `
const T0 = ${T0};
const Wrap = ({ children }) => <div className="app-wrap">{children}</div>;
function App() {
  const list = <B.TraceList label="Sub-task">
    <B.TraceStep title="Read pool.yaml" icon={B.TraceKindRead} result="42 lines" start={T0} end={T0 + 300}><p>x</p></B.TraceStep>
    <B.TraceStep title="Fetched the limits" href="https://example.com/" target="_blank" start={T0} end={T0 + 2500} />
    <B.TraceStep title="Edited pool.yaml" icon={B.EditGlyph} result={<B.TraceDiff added={18} removed={4} />} start={T0} end={T0 + 1700} onPress={() => {}} />
  </B.TraceList>;
  return <div id="surface" style={{ width: ${width}, ${clip ? 'padding: "var(--basalt-space-1-5)", overflow: "hidden", boxSizing: "border-box"' : 'padding: 0, overflow: "visible"'} }}><B.TraceList label="Agent's steps">
    <B.TraceStep title="Thought" icon={B.TraceKindThought} start={T0} end={T0 + 4200} defaultOpen><B.TraceThought><p>Two deploys landed.</p></B.TraceThought></B.TraceStep>
    <B.TraceStep title="Searched deploys for checkout-api" icon={B.SearchGlyph} result="3 deploys" start={T0} end={T0 + 1300}><p>out</p></B.TraceStep>
    <B.TraceStep title="Checked orders-db" icon={B.TraceKindSubtask} result="3 steps" start={T0} end={T0 + 9100} defaultOpen>${wrapper ? "<Wrap>{list}</Wrap>" : "{list}"}</B.TraceStep>
    <B.TraceStep title="Read the runbook, section 4: rolling back a deploy" href="#r" start={T0} end={T0 + 800} />
    <B.TraceStep title="Wrote the summary, with the deploy, the error rate before and after, and the rollback's time" icon={B.EditGlyph} result="96 words" start={T0} end={T0 + 1400} />
  </B.TraceList></div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

describe("layout", () => {
  test("from 340 every time ends at one x, nested rows too", async () => {
    const page = await open(SPECIMEN(480));
    const ends = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-step .basalt-run-timer")].map((t) => t.getBoundingClientRect().right));
    assert.ok(ends.length >= 7);
    for (const x of ends) assert.ok(Math.abs(x - ends[0]) < 0.5, `a time ends at ${x}, the first at ${ends[0]}`);
  });

  test("a detail that holds a list keeps space-1-5 above and below it, through the app's own wrapper too", async () => {
    for (const wrapper of [false, true]) {
      const page = await open(SPECIMEN(480, wrapper));
      const pad = await page.evaluate(() => {
        const detail = document.querySelector(".basalt-trace-list .basalt-trace-list").closest(".basalt-disclosure-detail");
        const s = getComputedStyle(detail);
        const token = getComputedStyle(document.documentElement).getPropertyValue("--basalt-space-1-5").trim();
        const probe = document.createElement("div"); probe.style.height = token; document.body.append(probe); const h = probe.getBoundingClientRect().height; probe.remove();
        return [s.paddingTop, s.paddingBottom, `${h}px`];
      });
      assert.equal(pad[0], pad[2], `top (wrapper: ${wrapper})`);
      assert.equal(pad[1], pad[2], `bottom (wrapper: ${wrapper})`);
    }
  });

  test("at 390 on touch the focus ring of the first and last focusable row is whole, in a clipping surface and in a nested list's clipping panel, and nothing overflows the surface at 290 and 320", async () => {
    for (const width of [290, 320]) {
      // The surface clips, as a card does, with space-1-5 of padding: the list's promised room from a clipping edge.
      const page = await open(SPECIMEN(width, false, true), { viewport: { width: 390, height: 1200 }, hasTouch: true, isMobile: true });
      const r = await page.evaluate(() => {
        const surface = document.getElementById("surface");
        return { sw: surface.scrollWidth, cw: surface.clientWidth, page: document.documentElement.scrollWidth - document.documentElement.clientWidth };
      });
      assert.ok(r.sw <= r.cw, `the surface scrolls sideways at ${width}: ${r.sw} > ${r.cw}`);
      assert.equal(r.page, 0);
      // The first and last focusable rows of the root list and of the open sub-task's list (inside its panel, which clips with overflow: hidden).
      const ids = await page.evaluate(() => {
        const focusable = ":scope > .basalt-trace-step:is([data-form=fold], [data-form=link], [data-form=overlay]) > .basalt-disclosure > .basalt-disclosure-row";
        const root = document.querySelector(".basalt-trace-list[data-root]");
        const nested = root.querySelector(".basalt-trace-list");
        const out = [];
        for (const [name, list] of [["root", root], ["nested", nested]]) {
          const rows = [...list.querySelectorAll(focusable)];
          rows[0].id = `${name}-first`;
          rows.at(-1).id = `${name}-last`;
          out.push(`${name}-first`, `${name}-last`);
        }
        return out;
      });
      assert.equal(ids.length, 4);
      for (const id of ids) {
        const row = page.locator(`#${id}`);
        await page.keyboard.press("Shift");
        await row.focus();
        const ring = await row.evaluate((el) => {
          if (document.activeElement !== el) return "not focused";
          if (!el.matches(":focus-visible")) return "no visible focus";
          const s = getComputedStyle(el);
          const r = el.getBoundingClientRect();
          const reach = Number.parseFloat(s.outlineWidth) + Number.parseFloat(s.outlineOffset);
          if (!(reach > 0)) return `no ring (reach ${reach})`;
          // Every ancestor that clips must leave the ring's reach whole.
          for (let p = el.parentElement; p; p = p.parentElement) {
            const ps = getComputedStyle(p);
            if (ps.overflow === "visible" && ps.overflowX === "visible" && ps.overflowY === "visible") continue;
            const b = p.getBoundingClientRect();
            if (r.top - reach < b.top - 0.5 || r.bottom + reach > b.bottom + 0.5 || r.left - reach < b.left - 0.5 || r.right + reach > b.right + 0.5) return `cut by ${p.className || p.id}`;
          }
          return "whole";
        });
        assert.equal(ring, "whole", `${id} at ${width}`);
      }
    }
  });

  test("under 340 on touch one sentence line and one facts line make exactly 44; with a fine pointer 46; every interactive row at least 44 on touch", async () => {
    const touch = await open(SPECIMEN(290), { viewport: { width: 390, height: 1200 }, hasTouch: true, isMobile: true });
    const heights = await touch.evaluate(() => [...document.querySelectorAll(".basalt-trace-step")].map((li) => {
      const row = li.querySelector(":scope > .basalt-disclosure > .basalt-disclosure-row");
      const title = row.querySelector(".basalt-disclosure-title");
      const lines = Math.round(title.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(title).lineHeight));
      return { h: row.getBoundingClientRect().height, lines, facts: li.hasAttribute("data-facts"), interactive: row.tagName !== "DIV" };
    }));
    for (const h of heights) {
      if (h.interactive) assert.ok(h.h >= 44, `an interactive row is ${h.h} on touch`);
      if (h.facts && h.lines === 1) assert.equal(h.h, 44, "one sentence line and one facts line on touch");
    }
    const fine = await open(SPECIMEN(290), { viewport: { width: 1024, height: 1200 } });
    const one = await fine.evaluate(() => document.querySelector(".basalt-trace-list[data-root] > .basalt-trace-step:nth-child(2) > .basalt-disclosure > .basalt-disclosure-row").getBoundingClientRect().height);
    assert.equal(one, 46, "one sentence line and one facts line with a fine pointer");
  });

  test("at 290 a two-line sentence with a fact grows: its last line inside the row, the next row below it, the time in view", async () => {
    const page = await open(SPECIMEN(290), { viewport: { width: 390, height: 1200 }, hasTouch: true, isMobile: true });
    const r = await page.evaluate(() => {
      const li = document.querySelector(".basalt-trace-list[data-root] > .basalt-trace-step:last-child");
      const row = li.querySelector(":scope > .basalt-disclosure > .basalt-disclosure-row");
      const prev = li.previousElementSibling.getBoundingClientRect();
      const box = row.getBoundingClientRect();
      const title = row.querySelector(".basalt-disclosure-title").getBoundingClientRect();
      const time = row.querySelector(".basalt-run-timer").getBoundingClientRect();
      return { box: [box.top, box.bottom], title: [title.top, title.bottom], time: [time.top, time.bottom, time.right], prevBottom: prev.bottom, surface: document.getElementById("surface").getBoundingClientRect().right };
    });
    assert.ok(r.box[1] - r.box[0] > 44, "it grows past 44");
    assert.ok(r.title[1] <= r.box[1] && r.time[1] <= r.box[1], "its last line stays inside the row");
    assert.ok(r.box[0] >= r.prevBottom - 0.5, "it starts below the row before");
    assert.ok(r.time[2] <= r.surface + 0.5, "the time is in view");
  });
});

describe("modes", () => {
  test("forced colours: words CanvasText at their weight, a link row LinkText, the meta CanvasText", async () => {
    const page = await open(`${STATES.replace("createRoot(document.getElementById(\"root\")).render(<App />);", "")}
function Both() { return <><App /><B.TraceList label="Link"><B.TraceStep title="Runbook" href="#r" result="§ 4" /></B.TraceList></>; }
createRoot(document.getElementById("root")).render(<Both />);`, { forcedColors: "active" });
    const sys = (c) => page.evaluate((v) => { const p = document.createElement("span"); p.style.color = v; document.body.append(p); const out = getComputedStyle(p).color; p.remove(); return out; }, c);
    const failed = await page.evaluate(() => { const w = document.querySelector(".basalt-trace-word[data-state=failed]"); return [getComputedStyle(w).color, getComputedStyle(w).fontWeight]; });
    assert.deepEqual(failed, [await sys("CanvasText"), "500"]);
    const link = await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-trace-step[data-form=link] > .basalt-disclosure > .basalt-disclosure-row")).color);
    assert.equal(link, await sys("LinkText"));
  });

  for (const theme of ["dark", "light"]) {
    test(`axe finds nothing (${theme})`, async () => {
      const page = await open(SPECIMEN(480), { theme });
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
});

describe("development warnings", () => {
  // Fixtures are bundled for production, where every warning is dropped; the built module keeps them behind its NODE_ENV test.
  test("a list with no name, a third nested list, a refused href, a step of two forms and a trace in a bubble warn", () => {
    const source = distModule("trace.js");
    for (const words of ["name the list with", "two levels below its turn at most", "is not a safe link", "a step is one form", "in a Message bubble"]) assert.ok(source.includes(words), words);
  });
});

describe("Astra's red team of #210", () => {
  const ink = (page, name) => page.evaluate((n) => { const p = document.createElement("span"); p.style.color = `var(${n})`; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }, name);

  test("on an arrived stream entry in light, a skipped row's sentence and word and a hovered plain row's facts are secondary, never tertiary (4.37:1)", async () => {
    const page = await open(`
function App() {
  return <B.Stream label="Conversation"><B.StreamMessage author="Agent" time="7:41 PM" arrived>
    <B.TraceList label="Agent's steps">
      <B.TraceStep state="skipped" title="Page the on-call engineer" />
      <B.TraceStep title="Wrote the summary" result="96 words" start={0} end={1400} />
      <B.TraceStep state="idle" title="Check the plan" href="#plan" />
    </B.TraceList>
  </B.StreamMessage></B.Stream>;
}
createRoot(document.getElementById("root")).render(<App />);`, { theme: "light" });
    const secondary = await ink(page, "--basalt-text-secondary");
    const read = () => page.evaluate(() => {
      const row = (form, n) => document.querySelectorAll(`.basalt-trace-step[data-form=${form}] > .basalt-disclosure > .basalt-disclosure-row`)[n];
      const skipped = document.querySelector(".basalt-trace-step[data-state=skipped] > .basalt-disclosure > .basalt-disclosure-row");
      return {
        sentence: getComputedStyle(skipped.querySelector(".basalt-disclosure-title")).color,
        word: getComputedStyle(skipped.querySelector(".basalt-trace-word")).color,
        facts: getComputedStyle(row("plain", 1).querySelector(".basalt-disclosure-meta")).color,
        time: getComputedStyle(row("plain", 1).querySelector(".basalt-run-timer")).color,
      };
    });
    const rest = await read();
    for (const [part, color] of Object.entries(rest)) assert.equal(color, secondary, `${part} at rest`);
    await page.hover(".basalt-trace-step[data-form=plain]:nth-child(2) .basalt-disclosure-row");
    await tick(page, 200);
    const hovered = await read();
    assert.equal(hovered.facts, secondary, "a hovered plain row's facts stay secondary");
    assert.equal(hovered.time, secondary, "and its time");
    // An interactive row's sentence still lifts to primary.
    await page.hover(".basalt-trace-step[data-form=link] .basalt-disclosure-row");
    await tick(page, 200);
    const link = await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-trace-step[data-form=link] .basalt-disclosure-row")).color);
    assert.equal(link, await ink(page, "--basalt-text-primary"));
  });

  test("the root and nested lists say role=list, so WebKit's list navigation finds them; their rows are listitems", async () => {
    const page = await open(SPECIMEN(480));
    const r = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-list")].map((ol) => ({ role: ol.getAttribute("role"), label: ol.getAttribute("aria-label"), items: [...ol.children].every((li) => li.tagName === "LI" && !li.hasAttribute("role")) })));
    assert.equal(r.length, 2);
    for (const list of r) {
      assert.equal(list.role, "list");
      assert.ok(list.label);
      assert.ok(list.items);
    }
    const snapshot = await page.locator(".basalt-trace-list[data-root]").ariaSnapshot();
    assert.match(snapshot, /list "Agent's steps"/);
    assert.match(snapshot, /list "Sub-task"/);
  });

  test("a thought in a 290 pane breaks a 64-character digest inside its open panel", async () => {
    const digest = "9f86d081884c7d659a2feaa0c55ad015a3bf4f1b2b0b822cd15d6c15b0f00a08";
    const page = await open(`
function App() {
  return <div id="pane" style={{ width: 290 }}><B.TraceList label="Steps">
    <B.TraceStep title="Thought about the commit" icon={B.TraceKindThought} start={0} end={4200} defaultOpen>
      <B.TraceThought><p id="thought">The deploy shipped commit ${digest}, which touched the pool.</p></B.TraceThought>
    </B.TraceStep>
  </B.TraceList></div>;
}
createRoot(document.getElementById("root")).render(<App />);`, { viewport: { width: 390, height: 800 }, hasTouch: true, isMobile: true });
    const r = await page.evaluate(() => {
      const p = document.getElementById("thought");
      const panel = p.closest(".basalt-disclosure-panel").getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(p);
      const text = [...range.getClientRects()].reduce((right, rect) => Math.max(right, rect.right), 0);
      return { text, panel: panel.right, scroll: p.scrollWidth - p.clientWidth };
    });
    assert.ok(r.text <= r.panel + 0.5, `the digest runs ${r.text - r.panel}px past the panel`);
    assert.equal(r.scroll, 0);
  });

  test("a list inside the app's own wrappers, two elements deep, keeps space-1-5 above and below it", async () => {
    const page = await open(`
function App() {
  return <B.TraceList label="Steps">
    <B.TraceStep title="Checked orders-db" defaultOpen>
      <section><div><B.TraceList label="Sub-task"><B.TraceStep title="Read pool.yaml" href="#p" /></B.TraceList></div></section>
    </B.TraceStep>
  </B.TraceList>;
}
createRoot(document.getElementById("root")).render(<App />);`);
    const pad = await page.evaluate(() => {
      const detail = document.querySelector(".basalt-trace-list .basalt-trace-list").closest(".basalt-disclosure-detail");
      const s = getComputedStyle(detail);
      const probe = document.createElement("div");
      probe.style.height = "var(--basalt-space-1-5)";
      document.body.append(probe);
      const h = probe.getBoundingClientRect().height;
      probe.remove();
      return [s.paddingTop, s.paddingBottom, `${h}px`];
    });
    assert.equal(pad[0], pad[2], "above");
    assert.equal(pad[1], pad[2], "below");
  });
});

describe("TraceDiff and formatRunTime", () => {
  test("TraceDiff draws +18 −4 and says the counts in words", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(<p id="d"><B.TraceDiff added={18} removed={4} /> <B.TraceDiff added={1} removed={0} /></p>);`);
    const r = await page.evaluate(() => [...document.querySelectorAll(".basalt-trace-diff")].map((d) => [d.querySelector("[aria-hidden]").textContent, d.querySelector(".basalt-visually-hidden").textContent]));
    assert.deepEqual(r, [["+18 −04", "18 lines added, 4 removed"].map((s, i) => (i === 0 ? "+18 −4" : s)), ["+1 −0", "1 line added, 0 removed"]]);
  });

  test("formatRunTime's whole form: whole seconds cut under a minute, the dateTime to the tenth, everything else unchanged", () => {
    assert.deepEqual(formatRunTime(45_380, "exact", { whole: true }), { text: "45 s", dateTime: "PT45.3S" });
    assert.deepEqual(formatRunTime(400, "exact", { whole: true }), { text: "0 s", dateTime: "PT0.4S" });
    assert.deepEqual(formatRunTime(59_960, "exact", { whole: true }), { text: "59 s", dateTime: "PT59.9S" });
    assert.deepEqual(formatRunTime(754_000, "exact", { whole: true }), formatRunTime(754_000));
    assert.deepEqual(formatRunTime(30_000, "minute", { whole: true }), formatRunTime(30_000, "minute"));
    assert.deepEqual(formatRunTime(45_380), { text: "45.3 s", dateTime: "PT45.3S" });
  });
});
