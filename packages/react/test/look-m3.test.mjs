// The look port, batch M3 (DECISIONS 492, 497, 498, 500): contained Tabs (rule 7), the bare Pagination and its current page on the level's plate, Breadcrumbs
// (14/20, the tertiary 16px separator, no underline, the folded middle), and NavigationMenu (SiteNav's pills with a panel). The sidebar and the nav primitives
// are not touched (the owner's answer). Written, not run (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const DESKTOP = { viewport: { width: 1280, height: 800 } };
// A device-width viewport tag, so a phone lays out at 390 and not at 980 scaled down.
const PHONE = { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, viewportMeta: true };

/** What the browser resolves a CSS colour expression to, on a probe inside `host`. */
const resolve = (page, host, css) => page.evaluate(([host, css]) => {
  const probe = document.createElement("span");
  probe.style.backgroundColor = css;
  document.querySelector(host).append(probe);
  const value = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return value;
}, [host, css]);

const TABS = (extra = "") => `<B.Tabs defaultValue="a" variant="contained" ${extra}><B.TabsList aria-label="Run"><B.Tab value="a">Overview</B.Tab><B.Tab value="b">Metrics</B.Tab><B.Tab value="c">Records</B.Tab></B.TabsList>
  <B.TabsPanel value="a">One</B.TabsPanel><B.TabsPanel value="b">Two</B.TabsPanel><B.TabsPanel value="c">Three</B.TabsPanel></B.Tabs>`;

describe("contained tabs (rule 7)", () => {
  for (const theme of ["dark", "light"]) {
    test(`${theme}: the track is surface-sunken-strong at radius 8 with space-1; tabs are 28 at radius 6; no divider and no underline`, async () => {
      const { page, errors } = await fixturePage(browser, render(TABS()), { theme, ...DESKTOP });
      await page.waitForSelector(".basalt-tab");
      await settle(page);
      const track = await page.evaluate(() => {
        const port = getComputedStyle(document.querySelector(".basalt-tabs-scroll"));
        const list = document.querySelector(".basalt-tabs-list");
        return { fill: port.backgroundColor, radius: port.borderTopLeftRadius, padding: port.paddingTop, divider: getComputedStyle(list, "::before").content, indicator: document.querySelectorAll(".basalt-tabs-indicator").length, pill: Boolean(list.querySelector(":scope > .basalt-pill")) };
      });
      assert.equal(track.fill, await resolve(page, ".basalt-tabs", "var(--basalt-surface-sunken-strong)"));
      assert.deepEqual({ radius: track.radius, padding: track.padding, divider: track.divider, indicator: track.indicator, pill: track.pill }, { radius: "8px", padding: "4px", divider: "none", indicator: 0, pill: true });
      const tabs = await page.$$eval(".basalt-tab", (els) => els.map((el) => ({ height: el.getBoundingClientRect().height, radius: getComputedStyle(el).borderTopLeftRadius, bottom: getComputedStyle(el).borderBottomLeftRadius })));
      for (const tab of tabs) assert.deepEqual(tab, { height: 28, radius: "6px", bottom: "6px" });
      assert.deepEqual(errors, []);
      await page.close();
    });
  }

  test("the chosen tab is 600 on the sliding pill with its width reserved: choosing moves no tab", async () => {
    const { page } = await fixturePage(browser, render(TABS()), { theme: "dark", ...DESKTOP });
    await page.waitForSelector(".basalt-tab");
    await settle(page);
    const lefts = () => page.$$eval(".basalt-tab", (els) => els.map((el) => el.getBoundingClientRect().left));
    const before = await lefts();
    assert.ok(await page.evaluate(() => document.querySelector(".basalt-tabs-list").hasAttribute("data-slide")), "the shared pill is drawn");
    await page.getByRole("tab", { name: "Records" }).click();
    await settle(page);
    assert.deepEqual(await lefts(), before);
    const weight = await page.evaluate(() => getComputedStyle(document.querySelector('.basalt-tab[data-active] [data-label], .basalt-tab[data-active] .basalt-chosen-label > :first-child')).fontWeight);
    assert.equal(weight, "600");
    await page.close();
  });

  test("on touch a tab is drawn at 44 and keeps radius 6; `size` is not read and a vertical list ignores the variant", async () => {
    const phone = await fixturePage(browser, render(TABS('size="5xl"')), { theme: "light", ...PHONE });
    await phone.page.waitForSelector(".basalt-tab");
    const tab = await phone.page.evaluate(() => { const el = document.querySelector(".basalt-tab"); return { height: el.getBoundingClientRect().height, radius: getComputedStyle(el).borderBottomLeftRadius, size: document.querySelector(".basalt-tabs").getAttribute("data-size") }; });
    assert.deepEqual(tab, { height: 44, radius: "6px", size: null });
    await phone.page.close();
    const vertical = await fixturePage(browser, render(TABS('orientation="vertical"')), { theme: "light", ...DESKTOP });
    await vertical.page.waitForSelector(".basalt-tab");
    assert.equal(await vertical.page.evaluate(() => document.querySelector(".basalt-tabs").getAttribute("data-variant")), null);
    await vertical.page.close();
  });

  test("a line or vertical Tabs nested in a contained panel keeps its own tabs (Neon's review, item 1)", async () => {
    const nested = `<B.Tabs defaultValue="a" variant="contained"><B.TabsList aria-label="Outer"><B.Tab value="a">Outer</B.Tab></B.TabsList>
      <B.TabsPanel value="a"><B.Tabs defaultValue="x"><B.TabsList aria-label="Inner line"><B.Tab value="x">Line</B.Tab><B.Tab value="y">Other</B.Tab></B.TabsList></B.Tabs>
      <B.Tabs defaultValue="v" orientation="vertical"><B.TabsList aria-label="Inner vertical"><B.Tab value="v">Vertical</B.Tab></B.TabsList></B.Tabs></B.TabsPanel></B.Tabs>`;
    for (const forcedColors of ["none", "active"]) {
      const { page } = await fixturePage(browser, render(nested), { theme: "dark", forcedColors, ...DESKTOP });
      await page.waitForSelector('[aria-label="Inner vertical"] .basalt-tab');
      await settle(page);
      const read = (label) => page.evaluate((label) => { const el = document.querySelector(`[aria-label="${label}"] .basalt-tab[data-active]`); const s = getComputedStyle(el); return { height: el.getBoundingClientRect().height, bottom: s.borderBottomLeftRadius, fill: s.backgroundColor }; }, label);
      const line = await read("Inner line");
      // No fill: forced colours keep a transparent fill's alpha and swap its colour (rgba(255, 255, 255, 0)), so the fill is read by its alpha.
      assert.deepEqual({ height: line.height, bottom: line.bottom, clear: /^rgba\(.*,\s*0\)$/.test(line.fill) }, { height: 36, bottom: "0px", clear: true }, `the nested line bar (${forcedColors}): ${line.fill}`);
      assert.equal(await page.locator('[aria-label="Inner line"] .basalt-tabs-indicator').count(), 1);
      const vertical = await read("Inner vertical");
      assert.deepEqual({ height: vertical.height, bottom: vertical.bottom }, { height: 36, bottom: "8px" }, `the nested vertical list (${forcedColors})`);
      await page.close();
    }
  });

  test("forced colours: the chosen tab is Highlight with HighlightText", async () => {
    const { page } = await fixturePage(browser, render(TABS()), { theme: "dark", forcedColors: "active", ...DESKTOP });
    await page.waitForSelector(".basalt-tab[data-active]");
    const paint = await page.evaluate(() => { const s = getComputedStyle(document.querySelector(".basalt-tab[data-active]")); return [s.backgroundColor, s.color]; });
    assert.deepEqual(paint, await page.evaluate(() => { const p = document.createElement("span"); p.style.cssText = "background:Highlight;color:HighlightText;forced-color-adjust:none"; document.body.append(p); const s = getComputedStyle(p); return [s.backgroundColor, s.color]; }));
    await page.close();
  });
});

describe("Pagination (DECISIONS 497)", () => {
  const BARE = `<B.Pagination page={3} pageCount={12} onPageChange={() => {}} />`;
  test("the bare pager is 36 at radius 8 with Previous and Next in words from 640 of its width", async () => {
    const { page } = await fixturePage(browser, render(`<div style={{ width: 900 }}>${BARE}</div>`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector(".basalt-pagination");
    await settle(page);
    const arrows = await page.$$eval(".basalt-pagination > .basalt-button", (els) => els.map((el) => ({ height: el.getBoundingClientRect().height, radius: getComputedStyle(el).borderTopLeftRadius, words: el.querySelector(".basalt-pagination-word")?.textContent, shown: el.querySelector(".basalt-pagination-word") ? getComputedStyle(el.querySelector(".basalt-pagination-word")).display !== "none" : false })));
    assert.deepEqual(arrows, [{ height: 36, radius: "8px", words: "Previous", shown: true }, { height: 36, radius: "8px", words: "Next", shown: true }]);
    assert.deepEqual(await page.$$eval(".basalt-pagination > .basalt-button", (els) => els.map((el) => el.getAttribute("aria-label"))), ["Previous page", "Next page"]);
    for (const height of await page.$$eval(".basalt-pagination-live .basalt-button", (els) => els.map((el) => el.getBoundingClientRect().height))) assert.equal(height, 36);
    await page.close();
  });

  test("under 640 of its width the words go and each arrow is square", async () => {
    const { page } = await fixturePage(browser, render(`<div style={{ width: 400 }}>${BARE}</div>`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector(".basalt-pagination");
    await settle(page);
    const arrows = await page.$$eval(".basalt-pagination > .basalt-button", (els) => els.map((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height, getComputedStyle(el.querySelector(".basalt-pagination-word")).display]; }));
    assert.deepEqual(arrows, [[36, 36, "none"], [36, 36, "none"]]);
    await page.close();
  });

  test("the link form is the same box, one row", async () => {
    const { page } = await fixturePage(browser, render(`<div style={{ width: 900 }}><B.Pagination page={1} pageCount={5} hrefForPage={(n) => "#p" + n} /></div>`), { theme: "light", ...DESKTOP });
    await page.waitForSelector(".basalt-page-link");
    await settle(page);
    for (const link of await page.$$eval(".basalt-pagination .basalt-page-link", (els) => els.map((el) => ({ height: el.getBoundingClientRect().height, radius: getComputedStyle(el).borderTopLeftRadius })))) assert.deepEqual(link, { height: 36, radius: "8px" });
    await page.close();
  });

  for (const theme of ["dark", "light"]) {
    test(`${theme}: the current page is 600 on the level's plate with the pill's hairline; the others are 400`, async () => {
      const { page } = await fixturePage(browser, render(`<div style={{ width: 900 }}>${BARE}</div>`), { theme, ...DESKTOP });
      await page.waitForSelector('[aria-current="page"]');
      await settle(page);
      const current = await page.evaluate(() => { const el = document.querySelector('.basalt-pagination-live [aria-current="page"]'); const s = getComputedStyle(el); return { fill: s.backgroundColor, shadow: s.boxShadow, weight: getComputedStyle(el.querySelector("[data-label]")).fontWeight }; });
      assert.equal(current.fill, await resolve(page, ".basalt-pagination", "var(--basalt-plate)"));
      assert.ok(current.shadow.startsWith(await resolve(page, ".basalt-pagination", "var(--basalt-border-hairline)")), current.shadow);
      assert.ok(/ 0px 0px 0px 1px$/.test(current.shadow), current.shadow);
      assert.equal(current.weight, "600");
      for (const weight of await page.$$eval('.basalt-pagination-live .basalt-button:not([aria-current]) [data-label]', (els) => els.map((el) => getComputedStyle(el).fontWeight))) assert.equal(weight, "400");
      await page.close();
    });
  }

  test("on touch and under 720 every target is at least 44", async () => {
    const { page } = await fixturePage(browser, render(`<div style={{ width: 700 }}>${BARE}</div>`), { theme: "dark", ...PHONE, viewport: { width: 700, height: 760 } });
    await page.waitForSelector(".basalt-pagination");
    await settle(page);
    for (const [w, h] of await page.$$eval(".basalt-pagination .basalt-button", (els) => els.filter((el) => el.offsetParent).map((el) => { const r = el.getBoundingClientRect(); return [r.width, r.height]; }))) assert.ok(w >= 44 && h >= 44, `${w}x${h}`);
    await page.close();
  });

  test("in a ListBand the pager stays 28 with chevrons alone", async () => {
    const { page } = await fixturePage(browser, render(`<B.ListBand noun="Runs" total={240} page={2} pageSize={20} pageSizes={[20, 50]} onPageChange={() => {}} onPageSizeChange={() => {}}><div /></B.ListBand>`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector(".basalt-list-band .basalt-pagination");
    await settle(page);
    const band = await page.evaluate(() => { const nav = document.querySelector(".basalt-list-band-row > .basalt-pagination"); return { bare: nav.hasAttribute("data-bare"), words: nav.querySelectorAll(".basalt-pagination-word").length, height: nav.querySelector(":scope > .basalt-button").getBoundingClientRect().height }; });
    assert.deepEqual(band, { bare: false, words: 0, height: 28 });
    await page.close();
  });
});

const CRUMBS = `[{label:"Cedar",href:"#cedar"},{label:"Workspaces",href:"#ws"},{label:"Production",href:"#prod"},{label:"Runs",href:"#runs"},{label:"Release checklist"}]`;

describe("Breadcrumbs (DECISIONS 497)", () => {
  for (const theme of ["dark", "light"]) {
    test(`${theme}: 14/20, space-1-5 apart, the separator a 16px tertiary chevron hidden from assistive technology`, async () => {
      const { page } = await fixturePage(browser, render(`<B.Breadcrumbs items={${CRUMBS}} />`), { theme, ...DESKTOP });
      await page.waitForSelector(".basalt-breadcrumbs");
      const read = await page.evaluate(() => {
        const nav = document.querySelector(".basalt-breadcrumbs");
        const sep = nav.querySelector(".basalt-breadcrumbs-separator");
        const icon = sep.querySelector("svg, .basalt-icon").getBoundingClientRect();
        return { size: getComputedStyle(nav).fontSize, line: getComputedStyle(nav).lineHeight, gap: getComputedStyle(nav.querySelector("ol")).columnGap, hidden: sep.getAttribute("aria-hidden"), ink: getComputedStyle(sep).color, icon: [icon.width, icon.height] };
      });
      assert.equal(read.ink, await resolve(page, ".basalt-breadcrumbs", "var(--basalt-text-tertiary)").then((c) => c));
      assert.deepEqual({ ...read, ink: undefined }, { size: "14px", line: "20px", gap: "6px", hidden: "true", ink: undefined, icon: [16, 16] });
      await page.close();
    });
  }

  test("hover lifts a link's ink and draws no underline", async () => {
    const { page } = await fixturePage(browser, render(`<B.Breadcrumbs items={${CRUMBS}} />`), { theme: "dark", ...DESKTOP });
    const link = page.locator(".basalt-breadcrumbs .basalt-link").first();
    await link.hover();
    await settle(page);
    const paint = await link.evaluate((el) => [getComputedStyle(el).color, getComputedStyle(el).textDecorationLine]);
    assert.deepEqual(paint, [await resolve(page, ".basalt-breadcrumbs", "var(--basalt-text-primary)"), "none"]);
    await page.close();
  });

  test("maxItems folds the middle into a ghost xs More pages button that opens a Menu of the folded places", async () => {
    const { page, errors } = await fixturePage(browser, render(`<B.Breadcrumbs maxItems={4} items={${CRUMBS}} />`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector(".basalt-breadcrumbs");
    const places = await page.$$eval(".basalt-breadcrumbs li", (els) => els.map((el) => el.hasAttribute("data-fold") ? "fold" : el.textContent));
    assert.deepEqual(places, ["Cedar", "fold", "Runs", "Release checklist"]);
    const fold = page.getByRole("button", { name: "More pages" });
    assert.deepEqual(await fold.evaluate((el) => [el.dataset.variant, el.dataset.size, el.getBoundingClientRect().height]), ["ghost", "xs", 24]);
    // The fold's menu loads on demand: until it lands the button is its stand-in, so it is pressed once it is the menu's trigger.
    await page.locator('.basalt-breadcrumbs [data-fold] button[aria-haspopup]').waitFor();
    await fold.click();
    await page.waitForSelector(".basalt-menu .basalt-breadcrumbs-fold-item");
    const rows = await page.$$eval(".basalt-menu .basalt-breadcrumbs-fold-item", (els) => els.map((el) => [el.tagName, el.getAttribute("href"), el.textContent, getComputedStyle(el).textDecorationLine]));
    assert.deepEqual(rows, [["A", "#ws", "Workspaces", "none"], ["A", "#prod", "Production", "none"]]);
    assert.equal(await page.locator('.basalt-breadcrumbs [aria-current="page"]').textContent(), "Release checklist");
    await page.keyboard.press("Escape");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("a path no longer than maxItems shows whole", async () => {
    const { page } = await fixturePage(browser, render(`<B.Breadcrumbs maxItems={5} items={${CRUMBS}} />`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector(".basalt-breadcrumbs");
    assert.equal(await page.locator(".basalt-breadcrumbs li").count(), 5);
    assert.equal(await page.locator(".basalt-breadcrumbs [data-fold]").count(), 0);
    await page.close();
  });
});

const NAV = `<B.NavigationMenu items={[
  { label: "Platform", feature: { href: "#runners", label: "Isolated runners", description: "Sandboxes for scheduled runs." },
    links: [{ href: "#routing", label: "Routing rules", description: "Control outbound domains." }, { href: "#audit", label: "Audit ledger", description: "Signed transcripts." },
      { href: "#gates", label: "Approval gates", description: "Two sign-offs to ship.", current: true }, { href: "#policies", label: "Policies", description: "Guardrails and limits." }] },
  { href: "#guides", label: "Guides" }, { href: "#pricing", label: "Pricing" }]} />`;

describe("NavigationMenu (DECISIONS 497)", () => {
  test("a Primary landmark of SiteNav's pills: the group's trigger is a 32px pill in a 44px hit area with a chevron", async () => {
    const { page, errors } = await fixturePage(browser, render(NAV), { theme: "dark", ...DESKTOP });
    const nav = page.getByRole("navigation", { name: "Primary" });
    await nav.waitFor();
    const trigger = page.getByRole("button", { name: "Platform" });
    const read = await trigger.evaluate((el) => ({ classes: el.classList.contains("basalt-site-link"), hit: el.getBoundingClientRect().height, pill: el.querySelector(".basalt-site-pill").getBoundingClientRect().height, chevron: Boolean(el.querySelector(".basalt-navigation-menu-chevron")), expanded: el.getAttribute("aria-expanded") }));
    assert.deepEqual(read, { classes: true, hit: 44, pill: 32, chevron: true, expanded: "false" });
    assert.equal(await page.getByRole("link", { name: "Guides" }).count(), 1);
    assert.deepEqual(errors, []);
    await page.close();
  });

  for (const theme of ["dark", "light"]) {
    test(`${theme}: hover opens the panel at its opener's level plus one, radius 12, space-1, the rim and shadow-overlay; the trigger latches its pill`, async () => {
      const { page } = await fixturePage(browser, render(NAV), { theme, ...DESKTOP });
      await page.getByRole("button", { name: "Platform" }).hover();
      await page.waitForSelector(".basalt-navigation-menu-popup");
      await settle(page);
      const panel = await page.evaluate(() => { const el = document.querySelector(".basalt-navigation-menu-popup"); const s = getComputedStyle(el); return { level: el.dataset.level, radius: s.borderTopLeftRadius, padding: s.paddingTop, border: s.borderTopWidth, shadow: s.boxShadow !== "none" }; });
      assert.deepEqual(panel, { level: "1", radius: "12px", padding: "4px", border: "1px", shadow: true });
      const pill = await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-navigation-menu-trigger .basalt-site-pill")).backgroundColor);
      assert.equal(pill, await resolve(page, ".basalt-navigation-menu", "var(--basalt-state-selected)"));
      assert.equal(await page.getByRole("button", { name: "Platform" }).getAttribute("aria-expanded"), "true");
      await page.close();
    });
  }

  test("the links are the popup's two-line rows in two columns; the current page is 600 with aria-current and no plate", async () => {
    const { page } = await fixturePage(browser, render(NAV), { theme: "dark", ...DESKTOP });
    await page.getByRole("button", { name: "Platform" }).click();
    await page.waitForSelector(".basalt-navigation-menu-link");
    await settle(page);
    const columns = await page.evaluate(() => new Set([...document.querySelectorAll(".basalt-navigation-menu-link")].map((el) => Math.round(el.getBoundingClientRect().left))).size);
    assert.equal(columns, 2);
    const current = page.locator('.basalt-navigation-menu-link[aria-current="page"]');
    assert.equal(await current.textContent(), "Approval gatesTwo sign-offs to ship.");
    assert.deepEqual(await current.evaluate((el) => [getComputedStyle(el.querySelector(".basalt-menu-item-label")).fontWeight, getComputedStyle(el, "::before").backgroundColor]), ["600", "rgba(0, 0, 0, 0)"]);
    const tile = await page.evaluate(() => { const s = getComputedStyle(document.querySelector(".basalt-navigation-menu-feature")); return { radius: s.borderTopLeftRadius, fill: s.backgroundColor }; });
    assert.deepEqual(tile, { radius: "8px", fill: await resolve(page, ".basalt-navigation-menu-popup", "var(--basalt-surface-sunken-strong)") });
    await page.close();
  });

  test("a hovered open trigger is one wash: the glide hides behind its latched pill (Neon's review, item 3)", async () => {
    const { page } = await fixturePage(browser, render(NAV), { theme: "dark", ...DESKTOP });
    const trigger = page.getByRole("button", { name: "Platform" });
    await trigger.hover();
    await page.waitForSelector(".basalt-navigation-menu-popup");
    await settle(page);
    assert.ok(await trigger.evaluate((el) => el.hasAttribute("data-hovered") && el.hasAttribute("data-popup-open")));
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-navigation-menu > .basalt-plate")).opacity), "0");
    await page.close();
  });

  test("a long label and description wrap and are never cut (Neon's review, item 4)", async () => {
    const long = "Signed transcripts of every call, kept for the full retention period the workspace sets";
    const { page } = await fixturePage(browser, render(`<B.NavigationMenu items={[{ label: "Platform", links: [{ href: "#a", label: "${long}", description: "${long}" }, { href: "#b", label: "Policies" }] }]} />`), { theme: "dark", viewport: { width: 720, height: 800 } });
    await page.getByRole("button", { name: "Platform" }).click();
    await page.waitForSelector(".basalt-navigation-menu-link");
    await settle(page);
    // The first link alone (each link is the first of its type in its own item, so :first-of-type would take "Policies" too).
    const parts = await page.locator(".basalt-navigation-menu-link").first().evaluate((link) => [...link.querySelectorAll(":scope > :is(.basalt-menu-item-label, .basalt-menu-item-description)")].map((el) => { const s = getComputedStyle(el); return { cut: el.scrollWidth > el.clientWidth + 1, overflow: s.textOverflow, wrap: s.whiteSpace, lines: Math.round(el.getBoundingClientRect().height / parseFloat(s.lineHeight)) }; }));
    for (const part of parts) {
      assert.equal(part.cut, false);
      assert.deepEqual([part.overflow, part.wrap], ["clip", "normal"]);
      assert.ok(part.lines >= 2, `it wraps (${part.lines} lines)`);
    }
    await page.close();
  });

  test("forced colours: the open trigger's ring and a hovered link's ring are Highlight (Neon's review, item 2)", async () => {
    const { page } = await fixturePage(browser, render(NAV), { theme: "dark", forcedColors: "active", ...DESKTOP });
    const highlight = await page.evaluate(() => { const p = document.createElement("span"); p.style.cssText = "color:Highlight;forced-color-adjust:none"; document.body.append(p); return getComputedStyle(p).color; });
    const trigger = page.getByRole("button", { name: "Platform" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector(".basalt-navigation-menu-popup");
    assert.equal(await trigger.evaluate((el) => getComputedStyle(el.querySelector(".basalt-site-pill")).outlineColor), highlight);
    const link = page.locator(".basalt-navigation-menu-link").first();
    await link.hover();
    await link.focus();
    await page.keyboard.press("Shift");
    assert.equal(await link.evaluate((el) => getComputedStyle(el).outlineColor), highlight);
    await page.close();
  });

  test("Enter opens it from the keys, Esc closes it and focus stays on the trigger", async () => {
    const { page } = await fixturePage(browser, render(NAV), { theme: "dark", ...DESKTOP });
    const trigger = page.getByRole("button", { name: "Platform" });
    await trigger.focus();
    await page.keyboard.press("Enter");
    await page.waitForSelector(".basalt-navigation-menu-popup");
    await page.keyboard.press("Escape");
    await page.waitForSelector(".basalt-navigation-menu-popup", { state: "detached" });
    assert.equal(await trigger.evaluate((el) => el === document.activeElement), true);
    await page.close();
  });
});
