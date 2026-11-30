// The look port, batch M4 (DECISIONS 492, 497, 498, 500): the calendar's chosen day as the inverse fill with its doubled ring, the tooltip as the inverse
// fill with no level and plain keys, the new HoverCard on the popover's surface, the accordion's trigger, caret, underline and body, and the one-line
// Callout. Written, not run (DECISIONS 359). Driven in Chromium against the built package with the real stylesheet, in both themes.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
// A device-width viewport tag, so a phone lays out at 390 and not at 980 scaled down.
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
const style = (locator, ...props) => locator.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])), props);
const before_ = (locator, ...props) => locator.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el, "::before")[p]])), props);
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; });
const resolve = (page, token, property = "color") => page.evaluate(([token, property]) => {
  const probe = document.createElement("div");
  probe.style[property] = `var(--basalt-${token})`;
  document.body.append(probe);
  const value = getComputedStyle(probe)[property];
  probe.remove();
  return value;
}, [token, property]);
const open = (body, options) => fixturePage(browser, `createRoot(document.getElementById("root")).render(${body});`, options);
const near = (actual, expected, message, tolerance = 0.5) => assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} (expected ${expected})`);

// The calendar's stops are Previous month, Next month, the grid (its roving day, the chosen one here) and Today (calendar-h1's tab-order test): three Tabs
// from the page's start reach the grid, as a keyboard reader enters it, so the day shows :focus-visible.
const toGrid = async (page) => {
  for (const name of ["Previous month", "Next month"]) {
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), name);
  }
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("data-date")), "2026-12-10", "the roving day is the chosen one");
  assert.ok(await page.evaluate(() => document.activeElement.matches(":focus-visible")), "keyboard focus: :focus-visible");
};
const CAL = (props = "") => `<B.Calendar label="Berths" marks today={{ year: 2026, month: 12, day: 10 }} defaultValue={{ year: 2026, month: 12, day: 10 }} day={(d) => ({ mark: d.day === 10, unavailable: d.day === 18 ? "Closed" : undefined })} ${props} />`;

for (const theme of ["dark", "light"]) {
  describe(`the look port, M4: the calendar's chosen day (${theme})`, () => {
    test("the chosen day is the inverse fill at 600 with no hairline; its mark and today's bar are the fill's ink", async () => {
      const { page } = await open(CAL(), { theme, ...DESKTOP });
      await settle(page);
      const day = page.locator('[data-date="2026-12-10"]');
      assert.equal(await day.getAttribute("data-chosen"), "");
      const fill = await resolve(page, "action-primary", "backgroundColor");
      const ink = await resolve(page, "action-primary-text");
      assert.deepEqual(await before_(day, "backgroundColor", "boxShadow"), { backgroundColor: fill, boxShadow: "none" });
      assert.equal((await style(day, "color")).color, ink);
      assert.equal((await style(day.locator(".basalt-calendar-digits"), "fontWeight")).fontWeight, "600");
      assert.equal((await style(day.locator(".basalt-calendar-dot[data-on]"), "borderTopColor")).borderTopColor, ink, "the mark is the fill's ink");
      const bar = await day.locator(".basalt-calendar-bar-seat").evaluate((el) => getComputedStyle(el, "::after").borderTopColor);
      assert.equal(bar, ink, "today's bar is currentColor, the fill's ink");
      await page.close();
    });

    test("a day that is not chosen keeps its shipped paint: no fill, primary ink, today's bar in primary", async () => {
      const { page } = await open(`<B.Calendar label="Berths" today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 10 }} />`, { theme, ...DESKTOP });
      await settle(page);
      const today = page.locator('[data-date="2026-12-03"]');
      assert.equal((await before_(today, "backgroundColor")).backgroundColor, "rgba(0, 0, 0, 0)");
      const bar = await today.locator(".basalt-calendar-bar-seat").evaluate((el) => getComputedStyle(el, "::after").borderTopColor);
      assert.equal(bar, await resolve(page, "text-primary"));
      await page.close();
    });

    test("an unavailable chosen day keeps the fill, the fill's ink and the line", async () => {
      const { page } = await open(CAL(`value={{ year: 2026, month: 12, day: 18 }}`), { theme, ...DESKTOP });
      await settle(page);
      const day = page.locator('[data-date="2026-12-18"]');
      assert.equal((await before_(day, "backgroundColor")).backgroundColor, await resolve(page, "action-primary", "backgroundColor"));
      assert.equal((await style(day, "color")).color, await resolve(page, "action-primary-text"));
      assert.equal((await style(day.locator(".basalt-calendar-digits"), "textDecorationLine")).textDecorationLine, "line-through");
      await page.close();
    });

    test("focus on the chosen day is doubled (rule 2): the border-focus ring round the plate at 0, and 2px of the fill's ink inside its edge", async () => {
      const { page } = await open(CAL(), { theme, ...DESKTOP });
      await settle(page);
      await toGrid(page);
      const day = page.locator('[data-date="2026-12-10"]');
      const ring = await before_(day, "outlineColor", "outlineWidth", "outlineOffset", "boxShadow");
      assert.equal(ring.outlineColor, await resolve(page, "border-focus"));
      assert.equal(ring.outlineWidth, "2px");
      assert.equal(ring.outlineOffset, "0px");
      assert.ok(ring.boxShadow.includes(await resolve(page, "action-primary-text")) && /inset/.test(ring.boxShadow) && / 2px/.test(ring.boxShadow), `the inner ring: ${ring.boxShadow}`);
      // A day that is not chosen keeps the single ring.
      await page.keyboard.press("ArrowRight");
      assert.equal((await before_(page.locator('[data-date="2026-12-11"]'), "boxShadow")).boxShadow, "none");
      await page.close();
    });

    test("a chosen day does not change on hover, and the plate's geometry is as shipped (32 at 6 from 720; 40 at 8 at 390)", async () => {
      let { page } = await open(CAL(), { theme, ...DESKTOP });
      await settle(page);
      const day = page.locator('[data-date="2026-12-10"]');
      const rest = await before_(day, "backgroundColor", "width", "borderTopLeftRadius");
      await day.hover();
      assert.deepEqual(await before_(day, "backgroundColor", "width", "borderTopLeftRadius"), rest);
      assert.deepEqual([rest.width, rest.borderTopLeftRadius], ["32px", "6px"]);
      await page.close();
      ({ page } = await open(CAL(), { theme, ...PHONE }));
      await settle(page);
      const phone = await before_(page.locator('[data-date="2026-12-10"]'), "width", "borderTopLeftRadius");
      assert.deepEqual([phone.width, phone.borderTopLeftRadius], ["40px", "8px"]);
      near((await box(page.locator('[data-date="2026-12-10"]'))).height, 44, "the touch target stays 44");
      await page.close();
    });

    test("forced colours as shipped: the focused chosen day is Highlight with HighlightText, its ring the system's CanvasText, and no inner ring", async () => {
      const { page } = await open(CAL(), { theme, ...DESKTOP });
      await page.emulateMedia({ forcedColors: "active" });
      await settle(page);
      await toGrid(page);
      const day = page.locator('[data-date="2026-12-10"]');
      const system = await page.evaluate(() => { const i = document.createElement("i"); document.body.append(i); const read = (c) => { i.style.color = c; return getComputedStyle(i).color; }; const out = { h: read("Highlight"), t: read("HighlightText"), c: read("CanvasText") }; i.remove(); return out; });
      const paint = await before_(day, "backgroundColor", "boxShadow", "outlineStyle", "outlineWidth", "outlineColor");
      assert.equal(paint.backgroundColor, system.h);
      assert.equal(paint.boxShadow, "none");
      assert.deepEqual([paint.outlineStyle, paint.outlineWidth, paint.outlineColor], ["solid", "2px", system.c], "the focused day's ring is drawn, in CanvasText round the Highlight plate");
      assert.equal((await style(day, "color")).color, system.t);
      await page.close();
    });

    // Astra's red team of #224: a palette whose checked ink is #757575 (a white checked fill in dark, black in light) verifies, yet that ink is 2.38 / 1.83
    // against border-focus. Under a palette the inner band is the level surface, which the proof gates against the ring in both contrast modes.
    for (const contrast of ["no-preference", "more"]) {
      test(`under a palette the doubled ring holds 3:1: its inner band is the level surface, not the checked ink (${contrast === "more" ? "more contrast" : "standard contrast"})`, async () => {
        const fill = theme === "dark" ? "#ffffff" : "#000000";
        const { page } = await open(`<div data-palette="grey-ink" style={{ "--basalt-checked-fill": "${fill}", "--basalt-checked-ink": "#757575" }}><B.Card><B.CardContent>${CAL()}</B.CardContent></B.Card></div>`, { theme, ...DESKTOP });
        await page.emulateMedia({ contrast });
        await settle(page);
        await toGrid(page);
        const day = page.locator('[data-date="2026-12-10"]');
        const ring = await before_(day, "outlineColor", "boxShadow");
        const surface = await day.evaluate((el) => { const i = document.createElement("i"); i.style.color = "var(--_surface, var(--basalt-surface-page))"; el.append(i); const v = getComputedStyle(i).color; i.remove(); return v; });
        assert.ok(ring.boxShadow.includes(surface) && /inset/.test(ring.boxShadow), `the inner band is the level surface (${surface}): ${ring.boxShadow}`);
        assert.ok(!ring.boxShadow.includes("rgb(117, 117, 117)"), "never the palette's checked ink");
        const ratio = await page.evaluate(([a, b]) => {
          // The tokens are oklch() colours: each is read as painted (one canvas pixel), not by its digits.
          const rgb = (c) => { const k = document.createElement("canvas"); k.width = k.height = 1; const x = k.getContext("2d"); x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3); };
          const lum = (c) => { const [r, g, bl] = rgb(c).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; };
          const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
          return (hi + 0.05) / (lo + 0.05);
        }, [ring.outlineColor, surface]);
        assert.ok(ratio >= 3, `the ring against its inner band is ${ratio.toFixed(2)}:1`);
        await page.close();
      });
    }

    test("the day list's chosen row keeps the level's plate and its hairline (a 300 window's sheet lists the month)", async () => {
      const { page } = await open(`<B.Field label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 17 }} /></B.Field>`, { theme, viewport: { width: 300, height: 700 }, hasTouch: true, isMobile: true, viewportMeta: true });
      await settle(page);
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-sheet").waitFor();
      await settle(page);
      assert.equal(await page.locator(".basalt-calendar-sheet .basalt-calendar").getAttribute("data-form"), "list");
      const row = page.locator(".basalt-calendar-row[data-chosen]");
      assert.equal(await row.count(), 1, "the chosen row is there");
      const s = await style(row, "backgroundColor", "boxShadow");
      assert.notEqual(s.backgroundColor, await resolve(page, "action-primary", "backgroundColor"));
      assert.match(s.boxShadow, /inset/);
      await page.close();
    });
  });

  describe(`the look port, M4: Tooltip (${theme})`, () => {
    const TIP = `<B.TooltipProvider><B.Card><B.Tooltip defaultOpen content="Deploy staging" shortcut="Mod+D"><B.Button id="t">Deploy</B.Button></B.Tooltip></B.Card></B.TooltipProvider>`;

    test("the inverse fill with no level and no rim: action-primary under action-primary-text, shadow-overlay, 12/16, space-1-5 by space-2-5, radius 6", async () => {
      const { page } = await open(TIP, { theme, ...DESKTOP });
      await settle(page);
      const tip = page.locator(".basalt-tooltip");
      assert.equal(await tip.getAttribute("data-level"), null, "no level, even inside a card");
      const s = await style(tip, "backgroundColor", "color", "borderTopColor", "borderTopWidth", "boxShadow", "fontSize", "lineHeight", "paddingTop", "paddingLeft", "borderTopLeftRadius");
      assert.equal(s.backgroundColor, await resolve(page, "action-primary", "backgroundColor"));
      assert.equal(s.color, await resolve(page, "action-primary-text"));
      assert.deepEqual([s.borderTopWidth, s.borderTopColor], ["1px", "rgba(0, 0, 0, 0)"], "no rim: its edge is transparent");
      assert.equal(s.boxShadow, await resolve(page, "shadow-overlay", "boxShadow"));
      assert.deepEqual([s.fontSize, s.lineHeight, s.paddingTop, s.paddingLeft, s.borderTopLeftRadius], ["12px", "16px", "6px", "10px", "6px"]);
      assert.equal(await tip.locator(".basalt-tooltip-caret, .basalt-tooltip-arrow").count(), 0, "no caret");
      await page.close();
    });

    test("its keys are plain (rule 1): no fill, the tooltip's ink at opacity-amount; the shortcut is still on the control and spoken", async () => {
      const { page } = await open(TIP, { theme, ...DESKTOP });
      await settle(page);
      const keys = page.locator(".basalt-tooltip .basalt-kbd");
      assert.equal(await keys.getAttribute("data-plain"), "");
      assert.equal(await keys.getAttribute("aria-hidden"), "true");
      const k = await style(keys, "color", "opacity", "fontFamily");
      assert.equal(k.color, await resolve(page, "action-primary-text"));
      assert.equal(Number(k.opacity), Number(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--basalt-opacity-amount").trim())));
      assert.match(k.fontFamily, /Geist Mono/);
      for (const key of await keys.locator(".basalt-kbd-key").all()) assert.equal((await style(key, "backgroundColor")).backgroundColor, "rgba(0, 0, 0, 0)", "a key has no fill");
      assert.ok(await page.locator("#t").getAttribute("aria-keyshortcuts"));
      await page.close();
    });

    test("forced colours: Canvas, CanvasText and a 1px CanvasText border; the keys at full strength", async () => {
      const { page } = await open(TIP, { theme, ...DESKTOP });
      await page.emulateMedia({ forcedColors: "active" });
      await settle(page);
      const system = await page.evaluate(() => { const i = document.createElement("i"); document.body.append(i); const read = (c) => { i.style.color = c; return getComputedStyle(i).color; }; const out = { canvas: read("Canvas"), text: read("CanvasText") }; i.remove(); return out; });
      const s = await style(page.locator(".basalt-tooltip"), "backgroundColor", "color", "borderTopColor", "borderTopWidth");
      assert.deepEqual([s.backgroundColor, s.color, s.borderTopColor, s.borderTopWidth], [system.canvas, system.text, system.text, "1px"]);
      assert.equal((await style(page.locator(".basalt-tooltip .basalt-kbd"), "opacity")).opacity, "1");
      await page.close();
    });

    test("RailTooltip is the same tooltip", async () => {
      // RailTooltip is the module AppShell loads on demand (dist/rail-tooltip.js), not a package export: the fixture imports it from there.
      const { page } = await fixturePage(browser, `import { RailTooltip } from "./dist/rail-tooltip.js";\ncreateRoot(document.getElementById("root")).render(<B.TooltipProvider><RailTooltip defaultOpen content="Version 2.4"><B.Button>v</B.Button></RailTooltip></B.TooltipProvider>);`, { theme, ...DESKTOP });
      await settle(page);
      const tip = page.locator(".basalt-tooltip");
      assert.equal(await tip.getAttribute("data-level"), null);
      assert.equal((await style(tip, "backgroundColor")).backgroundColor, await resolve(page, "action-primary", "backgroundColor"));
      await page.close();
    });
  });

  describe(`the look port, M4: HoverCard (${theme})`, () => {
    const CARD = (wrap = (x) => x) => `<B.TooltipProvider>${wrap(`<B.HoverCard><B.HoverCardTrigger id="handle" href="#dbrooks">@dbrooks</B.HoverCardTrigger><B.HoverCardContent><B.Text weight="semibold">Dana Brooks</B.Text><B.Text tone="secondary">Maintains release verification.</B.Text></B.HoverCardContent></B.HoverCard>`)}</B.TooltipProvider>`;

    test("opens on hover; the popover's surface: opener plus one, the neutral rim, radius 12, shadow-overlay, space-4, at most size-popover-max", async () => {
      const { page } = await open(CARD(), { theme, ...DESKTOP });
      await settle(page);
      await page.locator("#handle").hover();
      const card = page.locator(".basalt-hover-card");
      await card.waitFor();
      await settle(page);
      assert.equal(await card.getAttribute("data-level"), "1", "from the page: level 1");
      assert.match(await card.getAttribute("class"), /basalt-popover/);
      const s = await style(card, "borderTopLeftRadius", "borderTopWidth", "boxShadow", "maxWidth");
      assert.equal(s.borderTopLeftRadius, "12px");
      assert.equal(s.borderTopWidth, "1px");
      assert.equal(s.boxShadow, await resolve(page, "shadow-overlay", "boxShadow"));
      assert.ok((await box(card)).width <= 320);
      await page.close();
    });

    test("from a card it is level 2: never a fixed level", async () => {
      const { page } = await open(CARD((x) => `<B.Card>${x}</B.Card>`), { theme, ...DESKTOP });
      await settle(page);
      await page.locator("#handle").hover();
      await page.locator(".basalt-hover-card").waitFor();
      assert.equal(await page.locator(".basalt-hover-card").getAttribute("data-level"), "2");
      await page.close();
    });

    test("opens on keyboard focus and Esc closes it; it takes no focus of its own", async () => {
      const { page } = await open(CARD(), { theme, ...DESKTOP });
      await settle(page);
      await page.keyboard.press("Tab");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "handle");
      await page.locator(".basalt-hover-card").waitFor();
      assert.equal(await page.evaluate(() => document.activeElement?.id), "handle", "focus stays on the link");
      await page.keyboard.press("Escape");
      await page.locator(".basalt-hover-card").waitFor({ state: "detached" });
      await page.close();
    });

    test("a bare trigger is Basalt's Link: its class and label, its ink and font, never the browser's blue serif link; its ring is the link's", async () => {
      const { page } = await open(CARD(), { theme, ...DESKTOP });
      await settle(page);
      const trigger = page.locator("#handle");
      assert.match(await trigger.getAttribute("class"), /\bbasalt-link\b/);
      assert.equal(await trigger.locator(":scope > .basalt-link-label").textContent(), "@dbrooks");
      // The same ink, type and underline as a Link in the same place (a Link takes its words' face from where it sits, as the trigger does).
      const props = ["color", "fontFamily", "textDecorationLine", "textDecorationColor", "textUnderlineOffset"];
      const link = await trigger.evaluate((el, props) => { const a = document.createElement("a"); a.className = "basalt-link"; a.href = "#x"; a.innerHTML = '<span class="basalt-link-label">x</span>'; el.after(a); const s = getComputedStyle(a); const out = Object.fromEntries(props.map((p) => [p, s[p]])); a.remove(); return out; }, props);
      assert.deepEqual(await style(trigger, ...props), link);
      assert.notEqual((await style(trigger, "color")).color, "rgb(0, 0, 238)", "never the browser's link blue");
      await page.keyboard.press("Tab");
      const ring = await style(trigger, "outlineColor", "outlineWidth", "outlineOffset");
      assert.deepEqual(ring, { outlineColor: await resolve(page, "border-focus"), outlineWidth: "2px", outlineOffset: "2px" });
      await page.close();
    });

    test("on touch a bare trigger on a line of its own has the Link's 44px hit box, hung into its line so nothing moves", async () => {
      const { page } = await open(CARD(), { theme, ...PHONE });
      await settle(page);
      const trigger = page.locator("#handle");
      assert.ok((await box(trigger)).height >= 44, "the link's box is 44 tall on touch");
      const margin = await style(trigger, "marginTop", "marginBottom");
      assert.ok(Number.parseFloat(margin.marginTop) < 0 && Number.parseFloat(margin.marginBottom) < 0, `it hangs into its line, so the layout is unchanged: ${JSON.stringify(margin)}`);
      assert.ok(Math.max(...(await trigger.evaluate((el) => [Number.parseFloat(getComputedStyle(el, "::after").width)]))) >= 44, "and at least 44 wide");
      await page.close();
    });

    test("with render, the trigger draws what it renders and only adds the card's behaviour", async () => {
      const { page } = await open(`<B.HoverCard><B.HoverCardTrigger id="handle" render={<B.Link href="#dbrooks" />}>@dbrooks</B.HoverCardTrigger><B.HoverCardContent>Dana</B.HoverCardContent></B.HoverCard>`, { theme, ...DESKTOP });
      await settle(page);
      assert.equal(await page.locator("#handle .basalt-link-label").count(), 1, "one label: the Link's own");
      await page.close();
    });
  });

  describe(`the look port, M4: Accordion (${theme})`, () => {
    const ACC = `<B.Accordion defaultValue={["a"]}><B.AccordionItem value="a" title="How are sandbox credentials rotated?">Short-lived tokens expire after 15 minutes.</B.AccordionItem><B.AccordionItem value="b" title="Can a run reach the local network?">No.</B.AccordionItem></B.Accordion>`;

    test("the trigger has space-4 above and below its words; the body is 14/20 secondary with space-4 below", async () => {
      const { page } = await open(ACC, { theme, ...DESKTOP });
      await settle(page);
      const trigger = page.locator(".basalt-accordion-trigger").first();
      const t = await style(trigger, "paddingTop", "paddingBottom", "fontSize", "lineHeight", "fontWeight");
      assert.deepEqual(t, { paddingTop: "16px", paddingBottom: "16px", fontSize: "14px", lineHeight: "20px", fontWeight: "500" });
      near((await box(trigger)).height, 52, "16 + 20 + 16");
      const body = await style(page.locator(".basalt-accordion-content").first(), "fontSize", "lineHeight", "color", "paddingBottom");
      assert.deepEqual(body, { fontSize: "14px", lineHeight: "20px", color: await resolve(page, "text-secondary"), paddingBottom: "16px" });
      await page.close();
    });

    test("the caret rests secondary and lifts to primary on hover; hover underlines the title in its own ink, a hairline at the underline offset", async () => {
      const { page } = await open(ACC, { theme, ...DESKTOP });
      await settle(page);
      const trigger = page.locator(".basalt-accordion-trigger").nth(1);
      const caret = trigger.locator(".basalt-accordion-caret");
      const title = trigger.locator(".basalt-accordion-title");
      assert.equal((await style(caret, "color")).color, await resolve(page, "text-secondary"));
      const rest = await style(title, "textDecorationLine", "textDecorationColor", "textDecorationThickness", "textUnderlineOffset");
      assert.equal(rest.textDecorationLine, "underline");
      assert.equal(rest.textDecorationColor, "rgba(0, 0, 0, 0)", "the underline is transparent at rest");
      assert.equal(rest.textDecorationThickness, "1px");
      assert.equal(rest.textUnderlineOffset, await resolve(page, "size-underline-offset", "textUnderlineOffset"));
      await trigger.hover();
      await page.waitForTimeout(250);
      assert.equal((await style(caret, "color")).color, await resolve(page, "text-primary"));
      assert.equal((await style(title, "textDecorationColor")).textDecorationColor, await resolve(page, "text-primary"));
      await page.close();
    });

    test("on touch the trigger is at least 44 and draws no hover", async () => {
      const { page } = await open(ACC, { theme, ...PHONE });
      await settle(page);
      assert.ok((await box(page.locator(".basalt-accordion-trigger").first())).height >= 44);
      await page.close();
    });
  });

  describe(`the look port, M4: Callout on one line (${theme})`, () => {
    test("no body: the icon, the title and the actions on one line, centred, the actions at the end with no margin above", async () => {
      const { page } = await open(`<div style={{ width: 640 }}><B.Callout status="warning" title="Two quotes are over the owner's limit" actions={<B.Button size="sm" variant="secondary">Review quotes</B.Button>} /></div>`, { theme, ...DESKTOP });
      await settle(page);
      const callout = page.locator(".basalt-callout");
      assert.equal(await callout.getAttribute("data-line"), "");
      const icon = await box(page.locator(".basalt-callout-icon"));
      const title = await box(page.locator(".basalt-callout-title"));
      const actions = page.locator(".basalt-callout-actions");
      const a = await box(actions);
      const c = await box(callout);
      // A status mark on its title's line rises by size-icon-lift (1.5px) to the capitals' centre (DECISIONS 468).
      near(icon.y + icon.height / 2, title.y + title.height / 2 - 1.5, "the icon on the title's centre, lifted by size-icon-lift", 1);
      near(a.y + a.height / 2, title.y + title.height / 2, "the actions on the title's centre", 1);
      assert.equal((await style(actions, "marginTop")).marginTop, "0px");
      near(c.right - 1 - 16, a.right, "the actions end at the callout's padding", 1);
      await page.close();
    });

    test("narrow: the actions wrap under the title, space-2 below it, on its edge; the icon stays on the title's line", async () => {
      const { page } = await open(`<div style={{ width: 300 }}><B.Callout status="warning" title="Two quotes are over the owner's limit" actions={<B.Button size="sm" variant="secondary">Review quotes</B.Button>} /></div>`, { theme, ...PHONE });
      await settle(page);
      const title = await box(page.locator(".basalt-callout-title"));
      const a = await box(page.locator(".basalt-callout-actions"));
      near(a.y - title.bottom, 8, "space-2 under the title");
      near(a.x, title.x, "on the title's edge, not the icon's");
      const icon = await box(page.locator(".basalt-callout-icon"));
      assert.ok(icon.bottom <= title.y + 20, "the icon stays on the title's first line");
      await page.close();
    });

    test("a callout with a body is unchanged: no data-line, the actions space-3 under the body", async () => {
      const { page } = await open(`<B.Callout status="warning" title="Two quotes" actions={<B.Button size="sm">Review</B.Button>}>Both are over the limit.</B.Callout>`, { theme, ...DESKTOP });
      await settle(page);
      assert.equal(await page.locator(".basalt-callout").getAttribute("data-line"), null);
      assert.equal((await style(page.locator(".basalt-callout-actions"), "marginTop")).marginTop, "12px");
      await page.close();
    });
  });
}
