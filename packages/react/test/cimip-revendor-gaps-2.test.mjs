// CIMIP's re-vendor at 7279d6ac, stages 4 and 5 (BACKLOG, 30 Nov; evidence in CIMIP's `docs/basalt-gaps.md`): (4) a CodeBlock copy ends on the code's last
// character, in Chromium and WebKit; (5) `NotificationEntry directCount`, the app's own count of what an entry stands for that is for the reader; (6) an
// `Avatar presence` label carries the app's words with how long, and `MenuText` after a separator takes a group label's top room; and the foundations fact
// on `--basalt-sticky-offset`. Driven against the built package and its stylesheet. Synthetic data in two unlike domains (a bakery and a tide gauge).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { webkit } from "playwright";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

let browser;
let webkitBrowser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); await webkitBrowser?.close(); });

const ENGINES = ["chromium", "webkit"];
const host = async (engine) => (engine === "webkit" ? (webkitBrowser ??= await webkit.launch()) : browser);
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (engine, body, { viewport = { width: 900, height: 700 }, theme = "dark" } = {}) => {
  const { page, errors } = await fixturePage(await host(engine), body, { theme, standards: true, viewport });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; }" });
  await settle(page);
  return { page, errors };
};

// ---- 4. CodeBlock: a copy holds only the code
describe("4: a hand copy of a CodeBlock ends on the code's last character", () => {
  const COMMAND = "ovenctl deploy bakery-east \\\n  --batch sourdough-0412 \\\n  --force-new-deployment";
  const BLOCK = (props) => render(`<div style={{ padding: 24, width: 640 }}>
    <B.CodeBlock language="bash" ${props} code={${JSON.stringify(COMMAND)}} />
    <p id="after">The proofing room reads 26 degrees.</p>
  </div>`);
  // What a copy put on the clipboard, read back by pasting it into a text area at the page's foot (WebKit's own reading of a selection during a copy is not
  // what it copies, so the clipboard is the only witness).
  const RECORD = () => {
    const area = document.createElement("textarea");
    area.id = "paste";
    area.rows = 6;
    document.body.append(area);
  };
  const copied = async (page) => {
    await page.keyboard.press("ControlOrMeta+c");
    await page.evaluate(() => { const area = document.getElementById("paste"); area.value = ""; area.focus(); });
    await page.keyboard.press("ControlOrMeta+v");
    return page.evaluate(() => document.getElementById("paste").value);
  };
  const VARIANTS = ["wrap lineNumbers", "lineNumbers", 'prompt="$"', 'wrap prompt="$" lineNumbers', "wrap", "", 'title="Deploy" wrap lineNumbers', "wrap lineNumbers highlight={2}"];

  for (const engine of ENGINES) {
    for (const props of VARIANTS) {
      test(`${engine}, CodeBlock ${props || "(plain)"}: the whole code selected, a triple click on its last line and a drag past its end copy the code and no line break`, async () => {
        const { page } = await open(engine, BLOCK(props));
        try {
          await page.evaluate(RECORD);
          // A range that ends on the code element (an app's "select the command"): WebKit wrote a newline for the last line's box.
          await page.evaluate(() => getSelection().selectAllChildren(document.querySelector(".basalt-code-pre > code")));
          assert.equal(await copied(page), COMMAND, "the whole code, selected as a range, copies exactly");
          // A triple click on the last line selects its paragraph, whose end is past the code in every browser.
          const last = await page.evaluate(() => {
            const pre = document.querySelector(".basalt-code-pre");
            const texts = [...pre.querySelectorAll(".basalt-code-text, .basalt-code-row")];
            const range = document.createRange();
            range.selectNodeContents(texts.at(-1) ?? pre.querySelector("code"));
            const box = [...range.getClientRects()].at(-1);
            const first = (texts[0] ?? pre.querySelector("code")).getBoundingClientRect();
            return { x: box.left + 12, y: box.top + box.height / 2, endX: box.right, startX: first.left, startY: first.top + 8 };
          });
          await page.evaluate(() => getSelection().removeAllRanges());
          await page.mouse.click(last.x, last.y, { clickCount: 3 });
          const tripled = await copied(page);
          assert.ok(!/[\r\n]$/.test(tripled), `a triple click copies no line break after the code: ${JSON.stringify(tripled)}`);
          assert.ok(COMMAND.endsWith(tripled.trimStart()) && tripled.trim().length > 0, `and what it copies is the code's last line: ${JSON.stringify(tripled)}`);
          // A hand drag from the first character to past the end of the last line.
          await page.evaluate(() => getSelection().removeAllRanges());
          await page.mouse.move(last.startX + 1, last.startY);
          await page.mouse.down();
          await page.mouse.move(last.endX + 40, last.y, { steps: 8 });
          await page.mouse.up();
          assert.equal(await copied(page), COMMAND, "a drag over the whole command copies it exactly");
        } finally { await page.close(); }
      });
    }

    test(`${engine}: a selection that ends inside the code, or runs on into the page, is the browser's own copy`, async () => {
      const { page } = await open(engine, BLOCK("wrap lineNumbers"));
      try {
        await page.evaluate(RECORD);
        // The first line and the line break after it: the selection ends at the start of the second line, inside the code.
        const own = await page.evaluate(() => {
          const texts = document.querySelectorAll(".basalt-code-text");
          const range = document.createRange();
          range.setStart(texts[0], 0);
          range.setEnd(texts[1], 0);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
          return getSelection().toString();
        });
        assert.equal(await copied(page), own, "nothing is trimmed from a selection that ends inside the code");
        // From the code into the paragraph after it: the words after the code are kept, with the break before them.
        const through = await page.evaluate(() => {
          const range = document.createRange();
          range.setStart(document.querySelector(".basalt-code-text"), 0);
          range.setEnd(document.getElementById("after").firstChild, 12);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
          return getSelection().toString();
        });
        const copy = await copied(page);
        assert.equal(copy, through, "a selection that holds the page's words after the code is left alone");
        assert.match(copy, /deployment\s+The proofing$/);
      } finally { await page.close(); }
    });
  }

  // Neon's review of #238, blocking 1 and 2: a drag on into a shadow host's words or a `display: contents` wrapper's is the browser's own copy, and a
  // selection that starts on an empty line keeps the break that line ends with.
  const AFTER = (tail) => render(`<div style={{ padding: 24, width: 640 }}>
    <B.CodeBlock language="bash" lineNumbers code={${JSON.stringify("ovenctl start\n\novenctl status")}} />
    ${tail}
  </div>`);
  const SHADOW = AFTER(`<div id="host" ref={(el) => { if (el && !el.shadowRoot) { const note = document.createElement("p"); note.textContent = "Shadow proofing note"; el.attachShadow({ mode: "open" }).append(note); } }} />`);
  const CONTENTS = AFTER(`<div style={{ display: "contents" }} id="contents">Contents proofing note</div>`);
  for (const engine of ENGINES) {
    for (const [what, body, target] of [["a shadow host", SHADOW, (page) => page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById("host").shadowRoot.querySelector("p").firstChild); const b = r.getClientRects()[0]; return { x: b.left + 40, y: b.top + b.height / 2 }; })], ["a display: contents wrapper", CONTENTS, (page) => page.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById("contents").firstChild); const b = r.getClientRects()[0]; return { x: b.left + 40, y: b.top + b.height / 2 }; })]]) {
      test(`${engine}: a drag from the code into ${what}'s words keeps those words, as the browser copies them`, async () => {
        const { page } = await open(engine, body);
        try {
          await page.evaluate(RECORD);
          const start = await page.evaluate(() => { const b = document.querySelector(".basalt-code-text").getBoundingClientRect(); return { x: b.left + 1, y: b.top + b.height / 2 }; });
          const end = await target(page);
          await page.mouse.move(start.x, start.y);
          await page.mouse.down();
          await page.mouse.move(end.x, end.y, { steps: 10 });
          await page.mouse.up();
          const copy = await copied(page);
          assert.match(copy, /^ovenctl start\s+ovenctl status\s+(Shad|Cont)/, `the code and the words after it: ${JSON.stringify(copy)}`);
        } finally { await page.close(); }
      });
    }

    test(`${engine}: a selection that starts on an empty line keeps the break it ends with`, async () => {
      const { page } = await open(engine, AFTER(""));
      try {
        await page.evaluate(RECORD);
        await page.evaluate(() => {
          const lines = document.querySelectorAll(".basalt-code-text");
          const range = document.createRange();
          range.setStart(lines[1], 0);
          range.setEnd(document.querySelector(".basalt-code-pre > code"), document.querySelector(".basalt-code-pre > code").childNodes.length);
          getSelection().removeAllRanges();
          getSelection().addRange(range);
        });
        assert.equal(await copied(page), "\novenctl status");
      } finally { await page.close(); }
    });
  }

  test("webkit, CodeBlock wrap: the last row is inline-level, so even the selection's own text ends on the code's last character; the rows draw where they did", async () => {
    const { page } = await open("webkit", BLOCK("wrap"), { viewport: { width: 420, height: 700 } });
    try {
      const seen = await page.evaluate(() => {
        const code = document.querySelector(".basalt-code-pre > code");
        getSelection().selectAllChildren(code);
        const rows = [...code.querySelectorAll(".basalt-code-row")].map((row) => row.getBoundingClientRect());
        return { text: getSelection().toString(), lefts: rows.map((r) => r.left), widths: rows.map((r) => r.width), gaps: rows.slice(1).map((r, i) => r.top - rows[i].bottom) };
      });
      assert.equal(seen.text, COMMAND);
      assert.equal(new Set(seen.lefts).size, 1, `every row starts on one edge: ${seen.lefts}`);
      assert.equal(new Set(seen.widths).size, 1, `and is the line's full width: ${seen.widths}`);
      assert.deepEqual(seen.gaps, seen.gaps.map(() => 0), "the rows stack with no gap, the last one too");
    } finally { await page.close(); }
  });
});

// ---- 5. NotificationEntry directCount
describe("5: an entry's own count of what is for the reader", () => {
  // A tide gauge's alerts: one station's mentions are one line from the service, given as a group of the one entry it holds with the service's ×3.
  const ENTRIES = (extra) => `[
    { id: "m", title: "Ana, Kofi and Lee mentioned you", time: "4:41 AM", count: 3, ${extra}
      entries: [{ id: "m1", title: "Lee mentioned you", time: "4:41 AM", unread: true, direct: true }] },
    { id: "r", title: "Gauge 7 reading is late", time: "4:30 AM", unread: true },
    { id: "s", title: "Kofi mentioned you twice", time: "4:12 AM", count: 2, unread: true, ${extra === "directCount: 3," ? "directCount: 2," : ""} },
  ]`;
  const LIST = (extra) => render(`<div style={{ width: 420, padding: 16 }}><B.NotificationList label="Alerts" entries={${ENTRIES(extra)}} /></div>`);
  const BELL = (extra) => render(`<div style={{ display: "flex", justifyContent: "flex-end", padding: 16 }}><B.NotificationCenter label="Alerts" entries={${ENTRIES(extra)}} /></div>`);
  const head = (page) => page.evaluate(() => document.querySelector(".basalt-notifications-count")?.textContent);
  const rows = (page) => page.evaluate(() => [...document.querySelectorAll(".basalt-notification")].map((row) => ({ direct: row.hasAttribute("data-direct"), name: row.textContent })));

  test("without it, entries are counted one each, as before: the group's one unread mention is one for you", async () => {
    const { page } = await open("chromium", LIST(""));
    try {
      assert.equal(await head(page), "3 unread, 1 for you");
      assert.deepEqual((await rows(page)).map((r) => r.direct), [true, true, false, false], "the group, its mention (folded), Gauge 7, Kofi's two");
    } finally { await page.close(); }
  });

  test("given, the group adds its own count to the words, unread takes at least as many, and the row is for the reader while it is unread", async () => {
    const { page } = await open("chromium", LIST("directCount: 3,"));
    try {
      assert.equal(await head(page), "6 unread, 5 for you", "the group counts its 3 and the repeated entry its 2, and Gauge 7 is the sixth; never \"1 unread, 3 for you\"");
      assert.deepEqual((await rows(page)).map((r) => r.direct), [true, true, false, true], "the ringed dot on the group and on the repeated entry");
      assert.match((await rows(page))[3].name, /^Unread, for you: Kofi mentioned you twice, 2 times/);
    } finally { await page.close(); }
    const bell = await open("chromium", BELL("directCount: 3,"));
    try {
      assert.equal(await bell.page.locator(".basalt-notifications-trigger").getAttribute("aria-label"), "Alerts, 6 unread, 5 for you", "the bell's name says one number for the mentions");
      assert.equal(await bell.page.locator(".basalt-notifications-trigger").getAttribute("data-direct"), "", "and its dot is ringed");
    } finally { await bell.page.close(); }
  });

  test("a group rings while a child counts itself for the reader, with no direct flag (Neon's review of #238, blocking 3)", async () => {
    const { page } = await open("chromium", render(`<div style={{ width: 420, padding: 16 }}><B.NotificationList label="Alerts" entries={[
      { id: "g", title: "Ana and Lee mentioned you", time: "4:41 AM", entries: [{ id: "g1", title: "Lee mentioned you twice", time: "4:41 AM", unread: true, directCount: 2 }] },
    ]} /></div>`));
    try {
      assert.equal(await head(page), "2 unread, 2 for you");
      const seen = await rows(page);
      assert.deepEqual(seen.map((r) => r.direct), [true, true], "the group's row and its child ring together");
      assert.match(seen[0].name, /^Unread, for you: Ana and Lee mentioned you/);
    } finally { await page.close(); }
  });

  test("read, it counts nothing; a number that is not a whole number above 0 is ignored; unused, the list draws exactly as before", async () => {
    const read = await open("chromium", render(`<div style={{ width: 420, padding: 16 }}><B.NotificationList label="Alerts" entries={[
      { id: "m", title: "Ana mentioned you", time: "4:41 AM", count: 3, directCount: 3, entries: [{ id: "m1", title: "Ana mentioned you", time: "4:41 AM" }] },
      { id: "r", title: "Gauge 7 reading is late", time: "4:30 AM", unread: true, direct: true, directCount: 1.5 },
      { id: "z", title: "Gauge 9 is back", time: "4:20 AM", unread: true, directCount: 0 },
    ]} /></div>`));
    try {
      assert.equal(await head(read.page), "2 unread, 1 for you", "the read group adds nothing; 1.5 falls back to the entry's own flag; 0 is unused");
      assert.deepEqual((await rows(read.page)).map((r) => r.direct), [false, false, true, false]);
    } finally { await read.page.close(); }
    const shots = [];
    for (const extra of ["", "directCount: undefined,"]) {
      const { page } = await open("chromium", LIST(extra));
      try { shots.push(await page.locator(".basalt-notifications-list").screenshot()); } finally { await page.close(); }
    }
    assert.ok(shots[0].equals(shots[1]), "an entry without the prop draws the same pixels");
  });
});

// ---- 6a. Avatar presence: the app's words, with how long
describe("6: an Avatar's presence says the app's own words, with how long", () => {
  test("the name holds the row's words and its length, written as Presence draws them, and they tick together", async () => {
    const SINCE = Date.UTC(2026, 10, 30, 9, 0);
    const { page } = await open("chromium", render(`(() => {
      function Row({ now }) {
        const at = B.useNow("minute", now);
        const length = B.formatElapsed(${SINCE}, at);
        return <div style={{ display: "flex", gap: 8, alignItems: "center", padding: 16 }}>
          <B.Avatar name="Rosa Delgado" presence={{ status: "warning", label: "Away" + (length ? " " + length.text : "") }} />
          <B.Presence status="away" since={${SINCE}} now={now} aria-hidden="true" />
        </div>;
      }
      window.App = Row;
      return <Row now={${SINCE + 12 * 60_000}} />;
    })()`));
    try {
      const name = () => page.locator(".basalt-avatar-seat").getAttribute("aria-label");
      const shown = () => page.locator(".basalt-presence-words").textContent();
      assert.equal((await name()).replace(/\u00a0/g, " "), "Rosa Delgado, Away 12 min");
      assert.equal((await name()).slice("Rosa Delgado, ".length), await shown(), "the name says what the row shows, character for character");
    } finally { await page.close(); }
  });
});

// ---- 6b. MenuText after a separator
describe("6: MenuText after a separator has a group label's top room", () => {
  const MENU = render(`<B.Menu defaultOpen><B.MenuTrigger render={<B.Button>Batches</B.Button>} /><B.MenuContent>
    <B.MenuGroup><B.MenuGroupLabel>Bake</B.MenuGroupLabel><B.MenuItem>Sourdough</B.MenuItem><B.MenuItem>Rye</B.MenuItem></B.MenuGroup>
    <B.MenuSeparator id="sep-1" />
    <B.MenuGroup><B.MenuGroupLabel id="label">Proof</B.MenuGroupLabel><B.MenuItem>Overnight</B.MenuItem></B.MenuGroup>
    <B.MenuSeparator id="sep-2" />
    <B.MenuText id="text">Batches proofed past 18 hours are flagged.</B.MenuText>
  </B.MenuContent></B.Menu>`);

  for (const theme of ["dark", "light"]) {
    test(`${theme}: the line sits as far below its separator as a group label does, and its words start on the label's edge`, async () => {
      const { page } = await open("chromium", MENU, { theme });
      try {
        await page.waitForSelector("#text");
        const seen = await page.evaluate(() => {
          const box = (id) => document.getElementById(id).getBoundingClientRect();
          const pad = (id) => parseFloat(getComputedStyle(document.getElementById(id)).paddingTop);
          const start = (id) => box(id).left + parseFloat(getComputedStyle(document.getElementById(id)).paddingLeft);
          return { label: box("label").top - box("sep-1").bottom, text: box("text").top - box("sep-2").bottom, labelPad: pad("label"), textPad: pad("text"), labelStart: start("label"), textStart: start("text") };
        });
        assert.equal(seen.text, seen.label, `the same gap after the line: ${JSON.stringify(seen)}`);
        assert.equal(seen.textPad, seen.labelPad, "the label's own top room (space-2)");
        assert.equal(seen.textPad, 8);
        assert.equal(seen.textStart, seen.labelStart);
      } finally { await page.close(); }
    });
  }

  test("a line under its group's label keeps no top room of its own, as before", async () => {
    const { page } = await open("chromium", render(`<B.Menu defaultOpen><B.MenuTrigger render={<B.Button>Batches</B.Button>} /><B.MenuContent>
      <B.MenuGroup><B.MenuGroupLabel>Order</B.MenuGroupLabel><B.MenuText id="text">Pinned batches stay at the top.</B.MenuText><B.MenuItem>Newest first</B.MenuItem></B.MenuGroup>
    </B.MenuContent></B.Menu>`));
    try {
      await page.waitForSelector("#text");
      assert.equal(await page.locator("#text").evaluate((el) => getComputedStyle(el).paddingTop), "0px");
    } finally { await page.close(); }
  });
});

// ---- The foundations fact
describe("foundations: what sticks under the bar", () => {
  test("the derived properties name --basalt-sticky-top as the top of what sticks, and the offset as the bar's own height and the page's hook", () => {
    const text = fs.readFileSync(path.join(pkg, "..", "..", "docs", "foundations.md"), "utf8");
    const bullet = text.split("\n").findIndex((line) => line.startsWith("  - `--basalt-sticky-offset`:"));
    assert.ok(bullet > 0, "the derived property's bullet");
    const words = text.split("\n").slice(bullet, bullet + 4).join(" ");
    assert.doesNotMatch(words, /sticky-offset`: [^.]*\. It is the `top`/, "the offset is no longer said to be the top of what sticks");
    assert.match(words, /the bar's own height, and the hook a page sets/);
    assert.match(words, /The `top` of anything sticky under the bar is `--basalt-sticky-top`/);
  });
});
