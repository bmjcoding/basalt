// Audit fix PR 3 (DECISIONS 480, ranked.md items 6, 7, 8, 13, 17, 18 and 19): commands and navigation focus. A command row is known by its id, More's sheet
// closes at 720 and hands focus to something drawn, More's name carries its dot, Pagination hands focus back only to a reader still there for the page asked
// for, Reflow cancels only its own animations, Reveal focuses the first row that takes focus, and SearchDialog joins the app's input ref. Driven in Chromium
// against the built package with the real stylesheet. Synthetic data. Written while tests are paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1000, height: 800 } };
const PHONE = { viewport: { width: 390, height: 800 } };
const render = (jsx) => `document.body.style.margin = "0"; createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP) => {
  const { page, errors } = await fixturePage(browser, body, { theme: "dark", ...options });
  await settle(page);
  return { page, errors };
};
const activeLabel = (page) => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.id ?? document.activeElement?.tagName);

describe("item 6: a command row is known by its id, not by its words", () => {
  // "Open project" + "today" and "Open" + "project today" run together into the same words: once one row in the map and another lit in the DOM.
  const GROUPS = `const GROUPS = [{ label: "Places", commands: [
    { id: "today", label: "Open project", onSelect: () => { window.ran = "today"; } },
    { id: "project today", label: "Open", onSelect: () => { window.ran = "project today"; } },
  ] }];`;

  test("CommandList: each row runs itself on Enter, the field names the lit row, and the count is both rows", async () => {
    const { page, errors } = await open(`${GROUPS} ${render(`<div style={{ padding: 24 }}><B.CommandList label="Places" groups={GROUPS} /></div>`)}`);
    await page.waitForSelector("[cmdk-item]");
    await settle(page);
    assert.deepEqual(await page.locator("[cmdk-item]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-value"))), ['c:"today"', 'c:"project today"'], "each row's value is its encoded id");
    await page.focus(".basalt-command-input");
    const named = () => page.evaluate(() => {
      const input = document.querySelector(".basalt-command-input");
      const lit = document.querySelector("[cmdk-item][data-selected='true']");
      return { lit: lit?.querySelector(".basalt-menu-item-label")?.textContent, names: input.getAttribute("aria-activedescendant") === lit?.id, lits: document.querySelectorAll("[cmdk-item][data-selected='true']").length };
    });
    assert.deepEqual(await named(), { lit: "Open project", names: true, lits: 1 });
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => window.ran), "today", "the lit first row runs, not the one whose words match it");
    await page.keyboard.press("ArrowDown");
    assert.deepEqual(await named(), { lit: "Open", names: true, lits: 1 });
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => window.ran), "project today", "the second row runs itself");
    // The count is a FilterResult: its written line (aria-hidden) and, after its delay, the same words on its status line. Read the written one.
    assert.equal(await page.locator(".basalt-command-count > [aria-hidden]").textContent(), "2 commands", "the count is every row, not every distinct set of words");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("CommandMenu: the same two rows each run themselves", async () => {
    const { page, errors } = await open(`${GROUPS} function App() { const [open, setOpen] = React.useState(true); return <B.CommandMenu open={open} onOpenChange={setOpen} groups={GROUPS} />; } ${render("<App />")}`);
    await page.waitForSelector("[cmdk-item]");
    await settle(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("Enter");
    await settle(page);
    assert.equal(await page.evaluate(() => window.ran), "project today");
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("item 6, again: ids that differ only by a space are two rows (Astra's red team)", () => {
  // cmdk trims a row's value: a bare id would make "draft" and " draft" one row, one map entry and one count.
  const GROUPS = `const GROUPS = [{ label: "Files", commands: [
    { id: "draft", label: "Open draft", onSelect: () => { window.ran = "draft"; } },
    { id: " draft", label: "Open imported draft", onSelect: () => { window.ran = " draft"; } },
    { id: "draft ", label: "Open draft copy", onSelect: () => { window.ran = "draft "; } },
  ] }];`;
  const lit = (page) => page.evaluate(() => {
    const input = document.querySelector(".basalt-command-input");
    const row = document.querySelector("[cmdk-item][data-selected='true']");
    return { label: row?.querySelector(".basalt-menu-item-label")?.textContent, named: input.getAttribute("aria-activedescendant") === row?.id, lits: document.querySelectorAll("[cmdk-item][data-selected='true']").length };
  });

  test("CommandList: three keys, each row lit alone and running itself, and a count of three", async () => {
    const { page, errors } = await open(`${GROUPS} ${render(`<div style={{ padding: 24 }}><B.CommandList label="Files" groups={GROUPS} /></div>`)}`);
    await page.waitForSelector("[cmdk-item]");
    await settle(page);
    const keys = await page.locator("[cmdk-item]").evaluateAll((rows) => rows.map((row) => row.getAttribute("data-value")));
    assert.equal(new Set(keys).size, 3, `three distinct keys: ${keys.join(" | ")}`);
    assert.ok(keys.every((key) => key === key.trim()), "no key starts or ends with a space, so cmdk's trim keeps it whole");
    await page.focus(".basalt-command-input");
    for (const [label, id] of [["Open draft", "draft"], ["Open imported draft", " draft"], ["Open draft copy", "draft "]]) {
      assert.deepEqual(await lit(page), { label, named: true, lits: 1 });
      await page.keyboard.press("Enter");
      assert.equal(await page.evaluate(() => window.ran), id, `Enter on “${label}” runs its own command`);
      await page.keyboard.press("ArrowDown");
    }
    assert.equal(await page.locator(".basalt-command-count > [aria-hidden]").textContent(), "3 commands");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("CommandMenu: the second of the two runs itself", async () => {
    const { page, errors } = await open(`${GROUPS} function App() { const [open, setOpen] = React.useState(true); return <B.CommandMenu open={open} onOpenChange={setOpen} groups={GROUPS} />; } ${render("<App />")}`);
    await page.waitForSelector("[cmdk-item]");
    await settle(page);
    await page.keyboard.press("ArrowDown");
    assert.equal((await lit(page)).label, "Open imported draft");
    await page.keyboard.press("Enter");
    await settle(page);
    assert.equal(await page.evaluate(() => window.ran), " draft");
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("items 7 and 13: TabBarMore", () => {
  const MARK = `<svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="4" fill="currentColor"/></svg>`;
  // `route`: More's links are a same-document router's: a press is taken (preventDefault) and the router focuses the new page's heading a task later, while the sheet is leaving.
  const shell = ({ current = "home", moreCurrent, dot, route = false } = {}) => {
    const nav = (id, label, routed = false) => `<B.NavItem href="#${id}" icon={B.HomeGlyph}${current === id ? " current" : ""}${routed ? ` onClick={(e) => { e.preventDefault(); setTimeout(() => document.getElementById("dest").focus({ preventScroll: true }), 0); }}` : ""}>${label}</B.NavItem>`;
    const tab = (id, label) => `<B.TabBarItem href="#${id}" icon={B.HomeGlyph}${current === id ? " current" : ""}>${label}</B.TabBarItem>`;
    return render(`<B.AppShell brand={<>${MARK}<span>Bakery</span></>} brandMark={${MARK}} brandLabel="Bakery home"
      sidebar={<B.Nav aria-label="Primary">${nav("home", "Ovens")}${nav("loaves", "Loaves")}${nav("orders", "Orders")}${nav("flour", "Flour")}${nav("rota", "Rota")}${nav("recipes", "Recipes")}</B.Nav>}
      header={<B.AppHeader title="Ovens" />}
      tabBar={<B.TabBar>${tab("home", "Ovens")}${tab("loaves", "Loaves")}${tab("orders", "Orders")}${tab("flour", "Flour")}<B.TabBarMore${moreCurrent ? ` current="${moreCurrent}"` : ""}${dot ? ` dot="${dot}"` : ""}>${nav("rota", "Rota", route)}${nav("recipes", "Recipes", route)}</B.TabBarMore></B.TabBar>}>
      <h2 id="dest" tabIndex={-1}>Rota</h2><p>Synthetic oven readings.</p></B.AppShell>`);
  };

  test("widening past 720 with the sheet open closes it, and focus lands on the sidebar's current link, which is drawn", async () => {
    for (const [options, expected] of [[{ current: "rota", moreCurrent: "Rota" }, "Rota"], [{ current: "home" }, "Ovens"]]) {
      const { page, errors } = await open(shell(options), PHONE);
      await page.focus(".basalt-tabbar-more");
      await page.keyboard.press("Enter");
      await settle(page);
      assert.equal(await page.getByRole("dialog").count(), 1, "More's sheet is open");
      await page.setViewportSize({ width: 1000, height: 800 });
      await settle(page);
      assert.equal(await page.getByRole("dialog").count(), 0, "the sheet closed when the bar went");
      const landed = await page.evaluate(() => { const a = document.activeElement; return { text: a?.textContent?.trim(), drawn: Boolean(a && a.getClientRects().length > 0), inBar: Boolean(a?.closest(".basalt-tabbar")), current: a?.getAttribute("aria-current") }; });
      assert.deepEqual(landed, { text: expected, drawn: true, inBar: false, current: "page" }, "focus is on the shell's current link, never the hidden More or the body");
      assert.deepEqual(errors, []);
      await page.close();
    }
  });

  test("narrow, Esc still sends focus back to More", async () => {
    const { page } = await open(shell(), PHONE);
    await page.focus(".basalt-tabbar-more");
    await page.keyboard.press("Enter");
    await settle(page);
    await page.keyboard.press("Escape");
    await settle(page);
    assert.ok(await page.evaluate(() => document.activeElement?.classList.contains("basalt-tabbar-more")));
    await page.close();
  });

  test("narrow, a router that focuses the new page's heading as the sheet leaves keeps it there: More does not take focus back (Astra's red team)", async () => {
    const { page, errors } = await open(shell({ route: true }), { ...PHONE, reducedMotion: "no-preference" });
    await page.focus(".basalt-tabbar-more");
    await page.keyboard.press("Enter");
    await settle(page);
    await page.getByRole("dialog").getByRole("link", { name: "Rota" }).click();
    await page.waitForFunction(() => document.activeElement?.id === "dest");
    await page.waitForFunction(() => !document.querySelector(".basalt-tabbar-sheet"));
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "dest", "focus stays on the heading the router moved it to");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("wide, focus an app moved out of the sheet before it closed stays where the app put it", async () => {
    const { page } = await open(shell(), PHONE);
    await page.focus(".basalt-tabbar-more");
    await page.keyboard.press("Enter");
    await settle(page);
    await page.setViewportSize({ width: 1000, height: 800 });
    // The sheet is closing; the app focuses its heading before the exit has finished.
    await page.evaluate(() => document.getElementById("dest").focus({ preventScroll: true }));
    await page.waitForFunction(() => !document.querySelector(".basalt-tabbar-sheet"));
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "dest");
    await page.close();
  });

  test("More's name carries its dot's words, after the current page", async () => {
    const cases = [[{ dot: "New activity" }, "More, New activity"], [{ current: "rota", moreCurrent: "Rota", dot: "2 unread" }, "More, Rota, current page, 2 unread"], [{}, "More"]];
    for (const [options, name] of cases) {
      const { page } = await open(shell(options), PHONE);
      assert.equal(await page.locator(".basalt-tabbar-more").getAttribute("aria-label"), name);
      assert.equal(await page.getByRole("button", { name, exact: true }).count(), 1);
      await page.close();
    }
  });
});

describe("item 8: Pagination hands focus back only for the page asked for, to a reader still there", () => {
  // The app answers later (window.answer), or not at all, and can change the page for its own reasons (window.setP).
  const app = `function App() { const [p, setP] = React.useState(1); window.setP = setP; return <div style={{ padding: 16, containerType: "inline-size", width: 800 }}>
    <B.Pagination page={p} pageCount={10} onPageChange={(n) => { window.asked = n; }} /><button id="after">After</button></div>; }`;
  const body = `${app} ${render("<App />")}`;

  test("a number press that the app answers moves focus to the current page (unchanged)", async () => {
    const { page, errors } = await open(body);
    await page.getByRole("button", { name: "Page 3" }).focus();
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => window.asked), 3);
    await page.evaluate(() => window.setP(3));
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-current")), "page");
    assert.equal(await activeLabel(page), "Page 3");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("tabbing away before the page arrives keeps focus where the reader went", async () => {
    const { page } = await open(body);
    await page.getByRole("button", { name: "Page 3" }).focus();
    await page.keyboard.press("Enter");
    await page.focus("#after");
    await page.evaluate(() => window.setP(3));
    await settle(page);
    assert.equal(await activeLabel(page), "after");
    await page.close();
  });

  test("a press the app turned down takes no focus when the page later changes for another reason", async () => {
    const { page } = await open(body);
    await page.getByRole("button", { name: "Page 3" }).focus();
    await page.keyboard.press("Enter");
    // The app declined page 3; a filter or the router moves to page 6 later.
    await page.evaluate(() => window.setP(6));
    await settle(page);
    assert.notEqual(await activeLabel(page), "Page 6", "focus was not moved to the page nobody pressed");
    // And nothing is left pending: the next change moves nothing either.
    await page.focus("#after");
    await page.evaluate(() => window.setP(3));
    await settle(page);
    assert.equal(await activeLabel(page), "after");
    await page.close();
  });
});

describe("item 17: Reflow cancels only the animations it made", () => {
  const body = `function App() { const [order, setOrder] = React.useState(["a", "b", "c"]); window.setOrder = setOrder;
    return <B.Reflow order={order} layout="list" as="ul" id="flow" style={{ listStyle: "none", margin: 0, padding: 24 }}>
      {["a", "b", "c"].map((k) => <B.ReflowItem key={k} itemKey={k} as="li" data-key={k} style={{ height: 40 }}>Tray {k}</B.ReflowItem>)}
    </B.Reflow>; } ${render("<App />")}`;

  test("an app's own animation on an item that does not move, on one that moves and on the list keeps running through a reorder", async () => {
    const { page, errors } = await open(body, { ...DESKTOP, reducedMotion: "no-preference" });
    await page.evaluate(() => {
      const long = { duration: 60_000, iterations: 1 };
      window.app = [
        document.querySelector('[data-key="a"]').animate([{ outlineOffset: "0px" }, { outlineOffset: "1px" }], long),
        document.querySelector('[data-key="b"]').animate([{ outlineOffset: "0px" }, { outlineOffset: "1px" }], long),
        document.getElementById("flow").animate([{ outlineOffset: "0px" }, { outlineOffset: "1px" }], long),
      ];
    });
    // "a" stays first; "b" and "c" swap, twice, so a second change cancels the first change's moves.
    await page.evaluate(() => window.setOrder(["a", "c", "b"]));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
    await page.evaluate(() => window.setOrder(["a", "b", "c"]));
    await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => r())));
    assert.deepEqual(await page.evaluate(() => window.app.map((a) => a.playState)), ["running", "running", "running"], "none of the app's animations was cancelled");
    // Reflow's own moves end, and the list lets go of data-flowing though the app's animations still run.
    await page.waitForFunction(() => !document.getElementById("flow").hasAttribute("data-flowing"), null, { timeout: 3000 });
    assert.deepEqual(await page.evaluate(() => window.app.map((a) => a.playState)), ["running", "running", "running"]);
    await page.evaluate(() => window.app.forEach((a) => a.cancel()));
    assert.deepEqual(errors, []);
    await page.close();
  });
});

describe("item 18: Reveal focuses the first new row that takes focus", () => {
  const body = (rest) => render(`<div style={{ padding: 24 }}><B.Reveal rest={<div>${rest}</div>} showLabel="Show all 4" hideLabel="Show fewer"><p style={{ margin: 0 }}>Two trays.</p></B.Reveal><button id="after">After</button></div>`);

  test("a disabled first row, and a hidden one, are passed over for the first that takes focus", async () => {
    const { page, errors } = await open(body(`<button id="off" disabled>Proving</button><button id="gone" style={{ display: "none" }}>Gone</button><button id="on">Cooling</button>`), { ...DESKTOP, reducedMotion: "no-preference" });
    await page.getByRole("button", { name: "Show all 4" }).focus();
    await page.keyboard.press("Enter");
    await page.waitForFunction(() => document.querySelector("[data-reveal]")?.hasAttribute("data-settled"));
    await settle(page);
    assert.equal(await activeLabel(page), "on");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("a reader who has left the button before the rest settles keeps where they went", async () => {
    const { page } = await open(body(`<button id="on">Cooling</button>`), { ...DESKTOP, reducedMotion: "no-preference" });
    await page.getByRole("button", { name: "Show all 4" }).focus();
    // A keyboard press (a click with no pointer: detail 0) and the move away in one task, so the move lands before the rest has settled.
    await page.evaluate(() => {
      document.activeElement.click();
      document.getElementById("after").focus();
    });
    await page.waitForFunction(() => document.querySelector("[data-reveal]")?.hasAttribute("data-settled"));
    await settle(page);
    assert.equal(await activeLabel(page), "after");
    await page.close();
  });
});

describe("item 19: SearchDialog joins the app's inputProps.ref", () => {
  const body = (ref) => `const objectRef = { current: null }; window.objectRef = objectRef; window.calls = [];
    const callbackRef = (node) => { window.calls.push(node ? node.className : null); return () => { window.calls.push("cleanup"); }; };
    function App() { const [open, setOpen] = React.useState(true); const [q, setQ] = React.useState(""); window.setOpen = setOpen;
      return <B.SearchDialog open={open} onOpenChange={setOpen} title="Search loaves" label="Search loaves" placeholder="Search loaves" query={q} onQueryChange={setQ} count="0 loaves" inputProps={{ ref: ${ref} }} />; }
    ${render("<App />")}`;

  test("an object ref is set to the field while it is mounted", async () => {
    const { page, errors } = await open(body("objectRef"));
    assert.equal(await page.evaluate(() => window.objectRef.current === document.querySelector(".basalt-search-input")), true);
    await page.evaluate(() => window.setOpen(false));
    await settle(page);
    assert.equal(await page.evaluate(() => window.objectRef.current), null, "cleared once the field has gone");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("a callback ref gets the field, and its cleanup runs when the field goes", async () => {
    const { page } = await open(body("callbackRef"));
    assert.ok((await page.evaluate(() => window.calls))[0]?.includes("basalt-search-input"));
    await page.evaluate(() => window.setOpen(false));
    await settle(page);
    assert.equal((await page.evaluate(() => window.calls)).at(-1), "cleanup");
    await page.close();
  });
});
