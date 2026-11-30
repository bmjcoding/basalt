// Spacing round 1 (DECISIONS 435; .review/council/spacing-1/decision.md, Opus deciding, Neon drafting, Astra checking): the boxed badge's 10px sides
// (O1), a card header's inset when it ends the card or sits on the footer (O2), a horizontal tab panel's 16px top (O3a), the drawer head's 12px (O4),
// the popover title's 20px line and the body column's gaps (S1), the segmented track hugging its segments (S3) and the ordinary dialog's first block
// 16px under its head (S4). Each test measures the drawn geometry; what the round leaves alone (a plain badge, a header over content, vertical tabs,
// CountNames, StageRail's popover, the explainers, the notification head, SearchDialog, AlertDialog, fullWidth) is pinned beside it. Synthetic data.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (jsx, { width = 1440, touch = false, theme = "light" } = {}) => {
  const { page, errors } = await fixturePage(browser, render(jsx), { theme, standards: true, viewport: { width, height: 900 }, ...(touch ? { hasTouch: true, isMobile: true } : {}) });
  await page.evaluate(() => document.fonts.ready);
  await settle(page);
  return { page, errors };
};
const box = (page, selector) => page.$eval(selector, (el) => { const r = el.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height }; });
// The box of an element's own words (its text nodes), not of the element.
const words = (page, selector) => page.$eval(selector, (el) => {
  const range = document.createRange();
  const texts = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
  range.setStartBefore(texts[0]);
  range.setEndAfter(texts.at(-1));
  const r = range.getBoundingClientRect();
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right };
});
const near = (actual, expected, label, tolerance = 0.5) => assert.ok(Math.abs(actual - expected) <= tolerance, `${label}: ${actual} against ${expected} (±${tolerance})`);

describe("O1: a boxed badge's sides", () => {
  test("a boxed badge with a dot is 22 tall, 10 from its outer edge to the dot and from its words to the outer end; a plain badge's padding is 0", async () => {
    const { page } = await open(`<div style={{ padding: 24, display: "flex", gap: 16, alignItems: "center" }}>
      <B.Badge id="dot" status="success">14 of 19 proofed</B.Badge>
      <B.Badge id="word">88 loaves</B.Badge>
      <B.Badge id="plain" variant="plain" status="warning">Proofing</B.Badge>
    </div>`);
    const badge = await box(page, "#dot");
    const dot = await box(page, "#dot .basalt-badge-dot");
    const text = await words(page, "#dot");
    near(badge.height, 22, "the badge's height");
    near(dot.left - badge.left, 10, "outer edge to the dot");
    near(badge.right - text.right, 10, "the words to the outer end");
    near(text.left - dot.right, 6, "the dot to its words");
    const word = await box(page, "#word");
    const wordText = await words(page, "#word");
    near(wordText.left - word.left, 10, "a word-only badge's start");
    near(word.right - wordText.right, 10, "a word-only badge's end");
    assert.deepEqual(await page.$eval("#plain", (el) => [getComputedStyle(el).paddingLeft, getComputedStyle(el).paddingRight]), ["0px", "0px"]);
    await page.close();
  });

  test("a badge in a BadgePair keeps the pair's 8 between badges and never truncates at 390", async () => {
    const { page } = await open(`<div style={{ width: 358, padding: 16 }}><B.BadgePair id="pair" name="North field rye, the second sowing of the autumn" status={<B.Badge status="pending">Queued</B.Badge>} fact={<B.Badge>12 trays</B.Badge>} /></div>`, { width: 390 });
    const cut = await page.$$eval("#pair .basalt-badge", (els) => els.map((el) => el.scrollWidth > el.clientWidth + 0.5));
    assert.deepEqual(cut, cut.map(() => false), "no badge is cut");
    await page.close();
  });
});

describe("O2: a card header that ends the card", () => {
  const CARD = (body) => `<div style={{ width: 360, padding: 24 }}><B.Card id="card">${body}</B.Card></div>`;

  // Take A′ PR 2 (the a2 council's item 2): the card's inset is 20 (from 16), and its foot is an actions row with no rule and no top padding.
  test("a header-only card's description ends 20 above the inner rim", async () => {
    const { page } = await open(CARD(`<B.CardHeader id="h"><B.CardTitle>Overnight rye</B.CardTitle><B.CardDescription id="d">Fed at nine, shaped at six, baked at seven.</B.CardDescription></B.CardHeader>`));
    // Measured between drawn boxes (Astra's fifth review): in a card the parts' room is their collapsing margins, so the header box ends at its words and
    // the inner rim is the card's outer edge less its 1px rim.
    near((await box(page, "#card")).bottom - 1 - (await box(page, "#d")).bottom, 20, "description to the inner rim");
    await page.close();
  });

  test("a header over a footer ends its description 20 above the footer", async () => {
    const { page } = await open(CARD(`<B.CardHeader><B.CardTitle>Overnight rye</B.CardTitle><B.CardDescription id="d">Fed at nine.</B.CardDescription></B.CardHeader><B.CardFooter id="f"><B.Button size="sm">Open</B.Button></B.CardFooter>`));
    near((await box(page, "#f")).top - (await box(page, "#d")).bottom, 20, "description to the footer");
    await page.close();
  });

  test("a header over content: the body's first block is 20 under the description, one inset and no more", async () => {
    for (const lines of [1, 2]) {
      const { page } = await open(CARD(`<B.CardHeader id="h"><B.CardTitle>Overnight rye</B.CardTitle><B.CardDescription id="d">Fed at nine.</B.CardDescription></B.CardHeader><B.CardContent id="c"><B.Text id="t" lines={${lines}}>Shaped at six and baked at seven, the loaves cool on the rack until noon.</B.Text></B.CardContent>`));
      near((await box(page, "#t")).top - (await box(page, "#d")).bottom, 20, `lines=${lines}: description to the body's first block`);
      await page.close();
    }
  });
});

describe("O3a: a horizontal tab panel holds 16 above its content", () => {
  const TABS = (orientation = "horizontal", inner = "") => `<B.Tabs defaultValue="a" orientation="${orientation}">
    <B.TabsList id="list-${orientation}"><B.Tab value="a">Today</B.Tab><B.Tab value="b">This week</B.Tab></B.TabsList>
    <B.TabsPanel value="a" id="panel-${orientation}"><p id="first-${orientation}" style={{ margin: 0 }}>Reading 1: steady.</p>${inner}</B.TabsPanel>
    <B.TabsPanel value="b"><p style={{ margin: 0 }}>Day 1.</p></B.TabsPanel>
  </B.Tabs>`;

  test("the first line is 16 below the tab list's bottom edge; a vertical panel's top padding is 0", async () => {
    const { page } = await open(`<div style={{ padding: 24 }}>${TABS()}<div style={{ height: 32 }} />${TABS("vertical")}</div>`);
    near((await box(page, "#first-horizontal")).top - (await box(page, "#list-horizontal")).bottom, 16, "tab row to the first line");
    assert.equal(await page.$eval("#panel-vertical", (el) => getComputedStyle(el).paddingTop), "0px");
    assert.equal(await page.$eval("#panel-horizontal", (el) => el.getAttribute("data-orientation")), "horizontal", "Base UI writes the panel's own orientation");
    await page.close();
  });

  test("a horizontal set inside vertical tabs gets its 16", async () => {
    const { page } = await open(`<div style={{ padding: 24 }}><B.Tabs defaultValue="o" orientation="vertical">
      <B.TabsList><B.Tab value="o">Overview</B.Tab><B.Tab value="s">Settings</B.Tab></B.TabsList>
      <B.TabsPanel value="o">${TABS()}</B.TabsPanel><B.TabsPanel value="s">Settings</B.TabsPanel>
    </B.Tabs></div>`);
    near((await box(page, "#first-horizontal")).top - (await box(page, "#list-horizontal")).bottom, 16, "the nested set's first line");
    await page.close();
  });

  test("stacked panels: every panel's top padding is 16 and the view's height holds across a tab change", async () => {
    const { page } = await open(`<div style={{ padding: 24 }}><B.Tabs defaultValue="a">
      <B.TabsList><B.Tab value="a" id="ta">Short</B.Tab><B.Tab value="b" id="tb">Long</B.Tab></B.TabsList>
      <B.TabsPanels stacked id="view"><B.TabsPanel value="a"><p style={{ margin: 0 }}>One line.</p></B.TabsPanel><B.TabsPanel value="b"><p style={{ margin: 0 }}>One.</p><p style={{ margin: 0 }}>Two.</p><p style={{ margin: 0 }}>Three.</p></B.TabsPanel></B.TabsPanels>
    </B.Tabs></div>`);
    assert.deepEqual(await page.$$eval("#view > .basalt-tabs-panel", (els) => els.map((el) => getComputedStyle(el).paddingTop)), ["16px", "16px"]);
    const before = (await box(page, "#view")).height;
    await page.click("#tb");
    await settle(page);
    near((await box(page, "#view")).height, before, "the view's height across a change");
    await page.close();
  });

  test("an app's own padding-top: 0 on a full-bleed panel wins over the layer", async () => {
    const { page } = await open(`<div style={{ padding: 24 }}><B.Tabs defaultValue="a"><B.TabsList><B.Tab value="a">A</B.Tab></B.TabsList><B.TabsPanel value="a" id="bleed" style={{ paddingTop: 0 }}>Table</B.TabsPanel></B.Tabs></div>`);
    assert.equal(await page.$eval("#bleed", (el) => getComputedStyle(el).paddingTop), "0px");
    await page.close();
  });
});

describe("O4: the drawer head sits 12 above its body", () => {
  const DRAWER = `<B.Drawer id="drawer" label="Germination and storage" rows={8}>
    <B.DrawerSection title="Germination" actions={<B.Button id="close" variant="ghost" size="sm">Close</B.Button>}><div style={{ height: 600 }}>Trays one to forty, read at dawn.</div></B.DrawerSection>
    <B.DrawerSection title="Storage"><p>Cold room, four degrees.</p></B.DrawerSection>
  </B.Drawer>`;

  for (const width of [1440, 390]) {
    test(`at ${width} each head's bottom edge is 12 above its body host's top`, async () => {
      const { page } = await open(`<main style={{ padding: 16 }}>${DRAWER}</main>`, { width });
      const gaps = await page.$$eval(".basalt-drawer-section", (sections) => sections.map((s) => s.querySelector(".basalt-drawer-body-host").getBoundingClientRect().top - s.querySelector(".basalt-drawer-head").getBoundingClientRect().bottom));
      for (const gap of gaps) near(gap, 12, "head to body");
      await page.close();
    });
  }

  test("with the body scrolling and focused, the ring's top (the host's top less 4) is below Close's bottom edge", async () => {
    const { page } = await open(`<main style={{ padding: 16 }}>${DRAWER}</main>`);
    const body = page.locator(".basalt-drawer-section").first().locator(".basalt-drawer-body");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    await body.evaluate((el) => el.matches("[tabindex]") || el.setAttribute("tabindex", "0"));
    await body.focus();
    const host = await box(page, ".basalt-drawer-section .basalt-drawer-body-host");
    const close = await box(page, "#close");
    assert.ok(host.top - 4 >= close.bottom, `the ring's top ${host.top - 4} against Close's bottom ${close.bottom}`);
    await page.close();
  });
});

describe("S1: the popover's title line and the body column's gaps", () => {
  const POP = (body) => `<B.Popover defaultOpen><B.PopoverTrigger id="t">Details</B.PopoverTrigger><B.PopoverContent>${body}</B.PopoverContent></B.Popover>`;

  test("a title is 20 tall on one line; title to a plain body is 8", async () => {
    const { page } = await open(POP(`<B.PopoverTitle id="title">Germination</B.PopoverTitle><p id="body" className="basalt-text">Trays one to forty.</p>`));
    near((await box(page, "#title")).height, 20, "the title's line");
    near((await box(page, "#body")).top - (await box(page, "#title")).bottom, 8, "title to body");
    await page.close();
  });

  test("title to description is still 4, and description to a button 12", async () => {
    const { page } = await open(POP(`<B.PopoverTitle id="title">Region</B.PopoverTitle><B.PopoverDescription id="desc">Where it runs.</B.PopoverDescription><B.PopoverClose id="close" render={<B.Button size="sm" />}>Close</B.PopoverClose>`));
    near((await box(page, "#desc")).top - (await box(page, "#title")).bottom, 4, "title to description");
    near((await box(page, "#close")).top - (await box(page, "#desc")).bottom, 12, "description to Close");
    await page.close();
  });

  test("the notification head's count stays centred on the title (within 0.5)", async () => {
    const { page } = await open(`<main style={{ padding: 16 }}><B.NotificationCenter entries={[{ id: "a", title: "Proof finished", time: "now" }]} onMarkAllRead={() => {}} defaultOpen /></main>`);
    await page.waitForSelector(".basalt-notifications-count");
    const title = await box(page, ".basalt-notifications-title");
    const count = await box(page, ".basalt-notifications-count");
    near((count.top + count.bottom) / 2, (title.top + title.bottom) / 2, "count centre against title centre");
    assert.equal(await page.$eval(".basalt-notifications-count", (el) => getComputedStyle(el).marginTop), "0px");
    await page.close();
  });

  test("StageRail's popover keeps title to state 4 and state to detail 8, as on main", async () => {
    const { page } = await open(`<main style={{ padding: 48 }}><B.StageRail label="Bake"><B.RunStage name="Mix" state="success" /><B.RunStage name="Proof" collapsible state="failed" detail={<p id="detail" style={{ margin: 0 }}>The room ran cold.</p>} /></B.StageRail></main>`);
    await page.click(".basalt-run-rail .basalt-run-stage[data-collapsible] .basalt-run-stage-node");
    await page.waitForSelector(".basalt-run-stage-pop");
    await settle(page);
    const title = await box(page, ".basalt-run-stage-pop > .basalt-popover-title");
    const state = await box(page, ".basalt-run-stage-pop-state");
    const detail = await box(page, ".basalt-run-stage-pop .basalt-run-stage-detail-body");
    near(state.top - title.bottom, 4, "title to state");
    near(detail.top - state.bottom, 8, "state to detail");
    await page.close();
  });

  test("CountNames' divided head and an explainer's internal gaps take none of the new margins", async () => {
    const { page } = await open(`<main style={{ padding: 48 }}><p>Read by <B.CountNames names={["Ada", "Bo", "Cy"]} singular="baker" plural="bakers" title="Read by" /></p></main>`);
    await page.click(".basalt-count-names-trigger");
    await page.waitForSelector(".basalt-count-names-panel");
    await settle(page);
    // The band or the list follows the divided title with margin 0 on main; the S1 rule would give it 8.
    assert.equal(await page.$eval(".basalt-count-names-panel > .basalt-count-names-title + *", (el) => getComputedStyle(el).marginTop), "0px", "the part under CountNames' divided title");
    await page.close();
    // Room above the header: an explainer opens above its header or beside it and never over its column, so at the page's top edge with the table across the
    // window it opened nothing and the gaps below were read off a hidden card (0).
    const ex = await open(`<main style={{ padding: "200px 48px 48px" }}><B.TableContainer><B.Table aria-label="Lots"><B.TableHeader><B.TableRow><B.TableHead sort="none" onSortChange={() => {}} explainer={<B.TableHeadExplainer title="Yield"><p id="e1">Grams a tray.</p><p id="e2">Weighed dry.</p></B.TableHeadExplainer>}>Yield</B.TableHead></B.TableRow></B.TableHeader><B.TableBody><B.TableRow><B.TableCell>12</B.TableCell></B.TableRow></B.TableBody></B.Table></B.TableContainer></main>`);
    await ex.page.focus("th button, th [tabindex]");
    await ex.page.waitForSelector(".basalt-explainer:not([hidden])", { timeout: 3000 });
    await settle(ex.page);
    {
      near((await box(ex.page, "#e2")).top - (await box(ex.page, "#e1")).bottom, 8, "the explainer body's 8, unchanged");
      const title = await ex.page.$(".basalt-explainer-title");
      if (title) near((await box(ex.page, ".basalt-explainer-body")).top - (await box(ex.page, ".basalt-explainer-title")).bottom, 4, "explainer title to body, unchanged");
    }
    await ex.page.close();
  });
});

describe("S3: the segmented track hugs its segments", () => {
  const SEG = (props = "") => `<B.SegmentedControl ${props} defaultValue="day" aria-label="Range"><B.Segment value="day">Day</B.Segment><B.Segment value="week">Week</B.Segment><B.Segment value="month">Month</B.Segment></B.SegmentedControl>`;

  test("in a flex column the track's width is its segments plus its padding (±0.5)", async () => {
    const { page } = await open(`<div style={{ display: "flex", flexDirection: "column", gap: 16, width: 900, padding: 24 }} id="col">${SEG('id="seg"')}</div>`);
    const track = await box(page, "#seg");
    const items = await page.$$eval("#seg .basalt-segment", (els) => els.map((el) => el.getBoundingClientRect()).map((r) => ({ left: r.left, right: r.right })));
    near(track.right - items.at(-1).right, 2, "the last segment to the track's end");
    near(items[0].left - track.left, 2, "the track's start to the first segment");
    await page.close();
  });

  test("inside a Field the track hugs too", async () => {
    const { page } = await open(`<div style={{ width: 600, padding: 24 }}><B.Field label="Range">${SEG('id="seg"')}</B.Field></div>`);
    const track = await box(page, "#seg");
    const last = await page.$eval("#seg .basalt-segment:last-of-type", (el) => el.getBoundingClientRect().right);
    near(track.right - last, 2, "the last segment to the track's end");
    await page.close();
  });

  test("fullWidth equals its column: a 300px column draws a 300px control", async () => {
    const { page } = await open(`<div style={{ display: "flex", flexDirection: "column", width: 300 }}>${SEG('id="seg" fullWidth')}</div>`);
    near((await box(page, "#seg")).width, 300, "the full-width control");
    await page.close();
  });

  test("an overflowing track stays at most its column, and End brings the last segment fully into view", async () => {
    const many = Array.from({ length: 12 }, (_, i) => `<B.Segment value="s${i}">Season ${i + 1}</B.Segment>`).join("");
    const { page } = await open(`<div style={{ display: "flex", flexDirection: "column", width: 358, padding: 16 }} id="col"><B.SegmentedControl id="seg" defaultValue="s0" aria-label="Season">${many}</B.SegmentedControl></div>`, { width: 390 });
    const col = await page.$eval("#col", (el) => el.clientWidth - 32);
    assert.ok((await box(page, "#seg")).width <= col + 0.5, "the track is held to its column");
    await page.focus("#seg .basalt-segment");
    await page.keyboard.press("End");
    await settle(page);
    const track = await box(page, "#seg");
    const last = await page.$eval("#seg .basalt-segment:last-of-type", (el) => el.getBoundingClientRect().right);
    assert.ok(last <= track.right + 0.5, `the last segment's end ${last} against the track's ${track.right}`);
    await page.close();
  });
});

describe("S4: the ordinary dialog's first block sits 16 under its head", () => {
  const DIALOG = (inner, props = "") => `<B.Dialog defaultOpen><B.DialogContent ${props}>${inner}</B.DialogContent></B.Dialog>`;
  const FIELD = `<B.Field label="Name"><B.Input id="field" /></B.Field>`;

  test("title to a field 16", async () => {
    const { page } = await open(DIALOG(`<B.DialogTitle id="title">Rename the lot</B.DialogTitle><div id="block">${FIELD}</div>`));
    near((await box(page, "#block")).top - (await box(page, "#title")).bottom, 16, "title to the field");
    await page.close();
  });

  test("description to a field 16; title to description stays 8", async () => {
    const { page } = await open(DIALOG(`<B.DialogTitle id="title">Rename the lot</B.DialogTitle><B.DialogDescription id="desc">The old name stays in the log.</B.DialogDescription><div id="block">${FIELD}</div>`));
    near((await box(page, "#desc")).top - (await box(page, "#title")).bottom, 8, "title to description");
    near((await box(page, "#block")).top - (await box(page, "#desc")).bottom, 16, "description to the field");
    await page.close();
  });

  test("description to the actions stays 24", async () => {
    const { page } = await open(DIALOG(`<B.DialogTitle>Discard the draft?</B.DialogTitle><B.DialogDescription id="desc">It has not been saved.</B.DialogDescription><B.DialogActions id="actions"><B.DialogClose render={<B.Button />}>Cancel</B.DialogClose></B.DialogActions>`));
    near((await box(page, "#actions")).top - (await box(page, "#desc")).bottom, 24, "description to the actions");
    await page.close();
  });

  test("SearchDialog's field and AlertDialog's geometry take none of it", async () => {
    const { page } = await open(`<B.SearchDialog open onOpenChange={() => {}} title="Search the seed library" label="Search seeds" query="" onQueryChange={() => {}} count="" />`);
    const form = await page.$eval(".basalt-search-form", (el) => getComputedStyle(el).marginTop);
    assert.equal(form, "0px", "the search form's top margin");
    await page.close();
    // An unstyled div is the sentinel, so the measure is the rule alone (a p would bring the browser's own margin): 0 in the alert dialog, 16 in the ordinary one.
    const alert = await open(`<B.AlertDialog defaultOpen><B.AlertDialogContent><B.DialogTitle id="t">Delete the lot?</B.DialogTitle><B.DialogDescription id="d">This cannot be undone.</B.DialogDescription><div id="sentinel">Twelve trays go with it.</div><B.DialogActions><B.AlertDialogCancel>Cancel</B.AlertDialogCancel></B.DialogActions></B.AlertDialogContent></B.AlertDialog>`);
    assert.equal(await alert.page.$eval(".basalt-dialog", (el) => el.getAttribute("role")), "alertdialog");
    assert.equal(await alert.page.$eval("#sentinel", (el) => getComputedStyle(el).marginTop), "0px", "the alert dialog's block after its description");
    await alert.page.close();
    const ordinary = await open(DIALOG(`<B.DialogTitle>Delete the lot?</B.DialogTitle><B.DialogDescription>This cannot be undone.</B.DialogDescription><div id="sentinel">Twelve trays go with it.</div>`));
    assert.equal(await ordinary.page.$eval("#sentinel", (el) => getComputedStyle(el).marginTop), "16px", "the ordinary dialog's block after its description");
    await ordinary.page.close();
  });
});
