// The look port, batch M2 (DECISIONS 497, 500): the dialog's corner Close and 16/24 title, the alert dialog at 400 with its floating danger mark, the sheet's
// space-5 column, opt-in rules, stacked foot and 28/44 Close, the bottom sheet's grabber and drag, and the toast's primary action and one-line centring.
// Written, not run (DECISIONS 359). Driven in Chromium against the built package with the real stylesheet, in both themes.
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
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; });
const resolve = (page, token, property = "color") => page.evaluate(([token, property]) => {
  const probe = document.createElement("div");
  probe.style[property] = `var(--basalt-${token})`;
  document.body.append(probe);
  const value = getComputedStyle(probe)[property];
  probe.remove();
  return value;
}, [token, property]);
const open = (body, options, before = "") => fixturePage(browser, `${before}\ncreateRoot(document.getElementById("root")).render(${body});`, options);
/** An element's padding box (inside its border) and content box (inside its padding), in the viewport. */
const inner = (locator) => locator.evaluate((el) => {
  const r = el.getBoundingClientRect();
  const s = getComputedStyle(el);
  const n = (v) => Number.parseFloat(v) || 0;
  const pad = { x: r.x + n(s.borderLeftWidth), y: r.y + n(s.borderTopWidth), right: r.right - n(s.borderRightWidth), bottom: r.bottom - n(s.borderBottomWidth) };
  const content = { x: pad.x + n(s.paddingLeft), y: pad.y + n(s.paddingTop), right: pad.right - n(s.paddingRight), bottom: pad.bottom - n(s.paddingBottom) };
  return { pad, content };
});
/** The right edge of an element's words as drawn (its text's line boxes), whatever its padding. */
const inkRight = (locator) => locator.evaluate((el) => { const range = document.createRange(); range.selectNodeContents(el); return Math.max(...[...range.getClientRects()].map((r) => r.right)); });
const LONG = "Rename the us-central-staging environment and every scheduled run that still uses its old name";
const near = (actual, expected, message, tolerance = 0.5) => assert.ok(Math.abs(actual - expected) <= tolerance, `${message}: ${actual} (expected ${expected})`);

const DIALOG = (props = "") => `<B.Dialog defaultOpen><B.DialogTrigger id="opener">Open</B.DialogTrigger><B.DialogContent ${props}><B.DialogTitle id="title">Rename environment</B.DialogTitle><B.DialogDescription>Shown in deploy logs.</B.DialogDescription><B.Field label="Name"><B.Input id="field" /></B.Field><B.DialogActions><B.DialogClose id="cancel" render={<B.Button variant="outline" />}>Cancel</B.DialogClose><B.Button id="save" variant="primary">Save</B.Button></B.DialogActions></B.DialogContent></B.Dialog>`;
const ALERT = (props = "") => `<B.AlertDialog defaultOpen><B.AlertDialogContent ${props}><B.AlertDialogTitle id="title">Revoke signing key?</B.AlertDialogTitle><B.AlertDialogDescription id="desc">Artifacts signed with key 14 stop verifying.</B.AlertDialogDescription><B.AlertDialogActions><B.AlertDialogCancel id="cancel" render={<B.Button variant="outline" />}>Cancel</B.AlertDialogCancel><B.AlertDialogAction render={<B.Button variant="danger" />}>Revoke key</B.AlertDialogAction></B.AlertDialogActions></B.AlertDialogContent></B.AlertDialog>`;
const SHEET = (props = "", foot = "") => `<B.Sheet defaultOpen><B.SheetContent ${props}><B.SheetHeader closeLabel="Close settings"><B.SheetTitle>Runner settings</B.SheetTitle></B.SheetHeader><B.SheetBody><p>Limits</p></B.SheetBody><B.SheetFooter ${foot}><B.SheetActions><B.Button id="save" variant="primary">Save</B.Button><B.SheetClose id="cancel" render={<B.Button variant="outline" />}>Cancel</B.SheetClose></B.SheetActions></B.SheetFooter></B.SheetContent></B.Sheet>`;

for (const theme of ["dark", "light"]) {
  describe(`the look port, M2: Dialog (${theme})`, () => {
    test("the title is 16/24 at 600 and title to description stays 8; the width stays 480 and the padding 24", async () => {
      const { page } = await open(DIALOG(), { theme, ...DESKTOP });
      await settle(page);
      assert.deepEqual(await style(page.locator("#title"), "fontSize", "lineHeight", "fontWeight"), { fontSize: "16px", lineHeight: "24px", fontWeight: "600" });
      assert.equal((await box(page.locator(".basalt-dialog"))).width, 480);
      assert.equal((await style(page.locator(".basalt-dialog-scroll"), "paddingTop")).paddingTop, "24px");
      near((await box(page.locator(".basalt-dialog-description"))).y - (await box(page.locator("#title"))).bottom, 8, "title to description");
      await page.close();
    });

    test("a corner Close: ghost sm, 28, named, space-4 from the top and the end of the padding box (inside the rim)", async () => {
      const { page } = await open(DIALOG(), { theme, ...DESKTOP });
      await settle(page);
      const close = page.locator(".basalt-dialog-close");
      assert.equal(await close.count(), 1);
      assert.equal(await close.getAttribute("aria-label"), "Close");
      assert.equal(await close.getAttribute("data-variant"), "ghost");
      const c = await box(close);
      const d = (await inner(page.locator(".basalt-dialog"))).pad;
      assert.deepEqual([c.width, c.height], [28, 28]);
      near(c.y - d.y, 16, "top inset, inside the rim");
      near(d.right - c.right, 16, "end inset, inside the rim");
      await page.close();
    });

    for (const [name, wrap, options] of [["as the port's child, at 1440", false, DESKTOP], ["in the app's own header, at 390", true, PHONE]]) {
      test(`a long title stops space-2 short of the corner Close: ${name}`, async () => {
        const title = `<B.DialogTitle id="title">${LONG}</B.DialogTitle>`;
        const { page } = await open(`<B.Dialog defaultOpen><B.DialogContent>${wrap ? `<header>${title}</header>` : title}<B.DialogDescription>Shown in deploy logs.</B.DialogDescription></B.DialogContent></B.Dialog>`, { theme, ...options });
        await settle(page);
        const c = await box(page.locator(".basalt-dialog-close"));
        const t = page.locator("#title");
        assert.ok((await inner(t)).content.right <= c.x - 8 + 0.5, "the title's content box ends space-2 before the Close");
        assert.ok(await inkRight(t) <= c.x - 8 + 0.5, "and so do its words, on every line");
        assert.ok((await box(t)).height > 24, "the long title wraps");
        await page.close();
      });
    }

    test("the corner Close is last in the tab order, and it closes the dialog", async () => {
      const { page } = await open(DIALOG(), { theme, ...DESKTOP });
      await settle(page);
      const close = page.locator(".basalt-dialog-close");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "field", "first focus is unchanged: the first field");
      assert.equal(await page.evaluate(() => { const all = [...document.querySelector(".basalt-dialog").querySelectorAll("button, input")]; return all.at(-1)?.classList.contains("basalt-dialog-close"); }), true, "the Close is the last tab stop");
      await close.click();
      await settle(page);
      assert.equal(await page.locator(".basalt-dialog").count(), 0, "it closed");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "opener", "focus went back to the opener");
      await page.close();
    });

    test("closeButton={false}, a form and the search dialog draw no corner Close; closeLabel names it", async () => {
      for (const [fixture, count] of [
        [DIALOG("closeButton={false}"), 0],
        [`<B.Dialog defaultOpen><B.DialogContent form><B.SheetHeader closeLabel="Close"><B.DialogTitle>New order</B.DialogTitle></B.SheetHeader><B.SheetBody><B.Input /></B.SheetBody></B.DialogContent></B.Dialog>`, 0],
        [`<B.SearchDialog open onOpenChange={() => {}} title="Search" label="Search products" query="" onQueryChange={() => {}} count="" />`, 0],
      ]) {
        const { page } = await open(fixture, { theme, ...DESKTOP });
        await settle(page);
        assert.equal(await page.locator(".basalt-dialog-close").count(), count);
        await page.close();
      }
      const { page } = await open(DIALOG(`closeLabel="Close rename"`), { theme, ...DESKTOP });
      await settle(page);
      assert.equal(await page.locator(".basalt-dialog-close").getAttribute("aria-label"), "Close rename");
      await page.close();
    });

    test("on touch the Close stays drawn at 28 (radius 6) and takes a 46 hit area inside the dialog", async () => {
      const { page } = await open(DIALOG(), { theme, ...PHONE });
      await settle(page);
      const close = page.locator(".basalt-dialog-close");
      assert.deepEqual([(await box(close)).width, (await box(close)).height], [28, 28]);
      assert.equal((await style(close, "borderTopLeftRadius")).borderTopLeftRadius, "6px");
      const hit = await close.evaluate((el) => { const s = getComputedStyle(el, "::before"); return { content: s.content, top: s.top, left: s.left }; });
      assert.notEqual(hit.content, "none");
      assert.deepEqual([hit.top, hit.left], ["-9px", "-9px"], "(28 - 44) / 2 less a hairline");
      await page.close();
    });
  });

  describe(`the look port, M2: Alert Dialog (${theme})`, () => {
    test("400 wide, a 16/24 title, no corner Close, first focus on Cancel", async () => {
      const { page } = await open(ALERT(), { theme, ...DESKTOP });
      await settle(page);
      assert.equal((await box(page.locator(".basalt-dialog"))).width, 400);
      assert.deepEqual(await style(page.locator("#title"), "fontSize", "lineHeight"), { fontSize: "16px", lineHeight: "24px" });
      assert.equal(await page.locator(".basalt-dialog-close").count(), 0);
      assert.equal(await page.evaluate(() => document.activeElement?.id), "cancel");
      assert.equal(await page.locator(".basalt-alert-dialog-mark").count(), 0, "no mark unless danger");
      await page.close();
    });

    test("danger: an XCircle at 20 in status-danger beside the title, no box, hidden from assistive technology; title and description stand past it", async () => {
      const { page } = await open(ALERT("danger"), { theme, ...DESKTOP });
      await settle(page);
      const mark = page.locator(".basalt-alert-dialog-mark");
      assert.equal(await mark.count(), 1);
      assert.equal(await mark.getAttribute("aria-hidden"), "true");
      const m = await box(mark);
      assert.deepEqual([m.width, m.height], [20, 20]);
      assert.equal((await style(mark, "color")).color, await resolve(page, "status-danger"));
      const t = await box(page.locator("#title"));
      near(m.y - t.y, 2, "centred on the title's first line");
      for (const part of ["#title", "#desc"]) assert.equal((await style(page.locator(part), "paddingInlineStart")).paddingInlineStart, "32px", `${part} stands past the mark`);
      const s = await style(mark.locator("xpath=.."), "backgroundColor", "borderTopWidth");
      assert.deepEqual([s.backgroundColor, s.borderTopWidth], ["rgba(0, 0, 0, 0)", "0px"], "no box behind it");
      assert.equal(await page.locator(".basalt-dialog").evaluate((el) => document.getElementById(el.getAttribute("aria-labelledby")).textContent), "Revoke signing key?", "the name is the words alone");
      await page.close();
    });

    test("danger through the app's own header: the mark stays on the title's first line and the title and description keep their room, at 390", async () => {
      const { page } = await open(`<B.AlertDialog defaultOpen><B.AlertDialogContent danger><header><B.AlertDialogTitle id="title">${LONG}</B.AlertDialogTitle><B.AlertDialogDescription id="desc">Artifacts signed with key 14 stop verifying.</B.AlertDialogDescription></header><B.AlertDialogActions><B.AlertDialogCancel render={<B.Button variant="outline" />}>Cancel</B.AlertDialogCancel></B.AlertDialogActions></B.AlertDialogContent></B.AlertDialog>`, { theme, ...PHONE });
      await settle(page);
      const t = await box(page.locator("#title"));
      const m = await box(page.locator(".basalt-alert-dialog-mark"));
      near(m.x, t.x, "at the title's start");
      near(m.y - t.y, 2, "centred on its first line");
      for (const part of ["#title", "#desc"]) {
        assert.equal((await style(page.locator(part), "paddingInlineStart")).paddingInlineStart, "32px", `${part} stands past the mark`);
        // The words alone: the title holds the mark itself, whose own box a range over the whole title would count.
        const words = await page.locator(part).evaluate((el) => { const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n.parentElement?.closest(".basalt-alert-dialog-mark") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT) }); const xs = []; for (let n = walker.nextNode(); n; n = walker.nextNode()) { const range = document.createRange(); range.selectNodeContents(n); xs.push(...[...range.getClientRects()].map((r) => r.x)); } return Math.min(...xs); });
        assert.ok(words >= m.x + m.width + 12 - 0.5, `${part}'s words start space-3 past the mark`);
      }
      await page.close();
    });
  });

  describe(`the look port, M2: Sheet (${theme})`, () => {
    test("a sheet without bands is one column at 20; with bands, the head and foot have no rules unless divided", async () => {
      const plain = await open(`<B.Sheet defaultOpen><B.SheetContent><B.SheetTitle>Filters</B.SheetTitle><p>Pick</p></B.SheetContent></B.Sheet>`, { theme, ...DESKTOP });
      await settle(plain.page);
      assert.deepEqual(await style(plain.page.locator(".basalt-sheet-scroll"), "paddingTop", "paddingLeft", "paddingRight", "paddingBottom"), { paddingTop: "20px", paddingLeft: "20px", paddingRight: "20px", paddingBottom: "20px" });
      assert.equal((await box(plain.page.locator(".basalt-sheet"))).width, 440, "the width stays size-sheet-width");
      await plain.page.close();
      for (const [props, width] of [["", "0px"], ["divided", "1px"]]) {
        const { page } = await open(SHEET(props), { theme, ...DESKTOP });
        await settle(page);
        assert.equal((await style(page.locator(".basalt-sheet-head"), "borderBottomWidth")).borderBottomWidth, width);
        assert.equal((await style(page.locator(".basalt-sheet-foot"), "borderTopWidth")).borderTopWidth, width);
        await page.close();
      }
    });

    test("a form dialog stays ruled, with its 20/28 title and 44 Close", async () => {
      const { page } = await open(`<B.Dialog defaultOpen><B.DialogContent form><B.SheetHeader closeLabel="Close"><B.DialogTitle id="t">New order</B.DialogTitle></B.SheetHeader><B.SheetBody><B.Input /></B.SheetBody><B.SheetFooter><B.DialogActions><B.Button>Save</B.Button></B.DialogActions></B.SheetFooter></B.DialogContent></B.Dialog>`, { theme, ...DESKTOP });
      await settle(page);
      assert.equal((await style(page.locator(".basalt-sheet-head"), "borderBottomWidth")).borderBottomWidth, "1px");
      assert.equal((await style(page.locator(".basalt-sheet-foot"), "borderTopWidth")).borderTopWidth, "1px");
      assert.deepEqual(await style(page.locator("#t"), "fontSize", "lineHeight"), { fontSize: "20px", lineHeight: "28px" });
      const close = await box(page.locator(".basalt-sheet-close"));
      assert.deepEqual([close.width, close.height], [44, 44]);
      await page.close();
    });

    test("a foot's actions take the band's padding, with no space-6 of their own above them", async () => {
      const { page } = await open(SHEET("divided"), { theme, ...DESKTOP });
      await settle(page);
      assert.equal((await style(page.locator(".basalt-sheet-foot .basalt-dialog-actions"), "marginTop")).marginTop, "0px");
      const foot = await inner(page.locator(".basalt-sheet-foot"));
      near((await box(page.locator("#save"))).y, foot.content.y, "the actions start on the band's padding");
      await page.close();
    });

    test("a stacked foot stacks its own button children too, each the foot's full width", async () => {
      const { page } = await open(`<B.Sheet defaultOpen><B.SheetContent><B.SheetHeader closeLabel="Close"><B.SheetTitle>Quota</B.SheetTitle></B.SheetHeader><B.SheetBody><p>Limits</p></B.SheetBody><B.SheetFooter stacked><B.Button id="save" variant="primary">Save</B.Button><B.SheetClose id="cancel" render={<B.Button variant="outline" />}>Cancel</B.SheetClose></B.SheetFooter></B.SheetContent></B.Sheet>`, { theme, ...DESKTOP });
      await settle(page);
      const foot = (await inner(page.locator(".basalt-sheet-foot"))).content;
      const save = await box(page.locator("#save"));
      const cancel = await box(page.locator("#cancel"));
      for (const [b, n] of [[save, "the primary"], [cancel, "Cancel"]]) { near(b.x, foot.x, `${n} starts at the foot's edge`); near(b.right, foot.right, `${n} ends at the foot's edge`); }
      near(cancel.y - save.bottom, 8, "space-2 between them");
      await page.close();
    });

    test("a stacked foot: each action the foot's full width, in the order written", async () => {
      const { page } = await open(SHEET("", "stacked"), { theme, ...DESKTOP });
      await settle(page);
      const foot = await page.locator(".basalt-sheet-foot").evaluate((el) => { const s = getComputedStyle(el); return el.clientWidth - parseFloat(s.paddingLeft) - parseFloat(s.paddingRight); });
      const save = await box(page.locator("#save"));
      const cancel = await box(page.locator("#cancel"));
      near(save.width, foot, "the primary spans the foot");
      near(cancel.width, foot, "Cancel spans the foot");
      assert.ok(save.bottom <= cancel.y, "the primary, written first, is on top");
      await page.close();
    });
  });

  describe(`the look port, M2: the bottom sheet's grabber (${theme})`, () => {
    const DRAWER = `<B.Sheet defaultOpen><B.SheetTrigger id="opener">Open</B.SheetTrigger><B.SheetContent side="bottom" handle><B.SheetHeader closeLabel="Close quota"><B.SheetTitle>Daily build quota</B.SheetTitle></B.SheetHeader><B.SheetBody><div style={{ height: 240 }}>Quota</div></B.SheetBody></B.SheetContent></B.Sheet>`;

    test("a space-16 by space-1-5 capsule in border-input, centred in a 44 strip at the top, hidden from assistive technology", async () => {
      const { page } = await open(DRAWER, { theme, ...PHONE });
      await settle(page);
      const strip = page.locator(".basalt-sheet-handle");
      assert.equal(await strip.getAttribute("aria-hidden"), "true");
      const s = await box(strip);
      const sheet = await box(page.locator(".basalt-sheet"));
      assert.equal(s.height, 44);
      near(s.y, sheet.y + 1, "at the sheet's top, under its rim");
      const g = await box(page.locator(".basalt-sheet-grabber"));
      assert.deepEqual([g.width, g.height], [64, 6]);
      near(g.x + g.width / 2, sheet.x + sheet.width / 2, "centred");
      near(g.y + g.height / 2, s.y + 22, "centred in the strip");
      const paint = await style(page.locator(".basalt-sheet-grabber"), "backgroundColor", "borderTopLeftRadius");
      assert.equal(paint.backgroundColor, await resolve(page, "border-input", "backgroundColor"));
      assert.equal(paint.borderTopLeftRadius, "9999px");
      assert.equal(await page.locator('[role="dialog"] .basalt-sheet-handle').evaluate((el) => el.closest('[aria-hidden="true"]') === el), true);
      await page.close();
    });

    test("a short drag settles back; a drag past a quarter of its height dismisses it; upward never moves it", async () => {
      const { page } = await open(DRAWER, { theme, ...PHONE });
      await settle(page);
      const strip = await box(page.locator(".basalt-sheet-handle"));
      const sheet = await box(page.locator(".basalt-sheet"));
      const x = strip.x + strip.width / 2;
      const y = strip.y + strip.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y - 40, { steps: 4 });
      assert.equal(await page.locator(".basalt-sheet").evaluate((el) => el.style.transform), "", "upward does nothing");
      await page.mouse.move(x, y + 20, { steps: 4 });
      assert.equal(await page.locator(".basalt-sheet").evaluate((el) => el.style.transform), "translateY(20px)", "it follows the pointer");
      await page.waitForTimeout(400);
      await page.mouse.up();
      await settle(page);
      assert.equal(await page.locator(".basalt-sheet").count(), 1, "a short, slow drag keeps it open");
      near((await box(page.locator(".basalt-sheet"))).y, sheet.y, "and it settles back");
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + sheet.height / 4 + 8, { steps: 8 });
      await page.mouse.up();
      await settle(page);
      assert.equal(await page.locator(".basalt-sheet").count(), 0, "past a quarter, it closes");
      await page.close();
    });

    for (const [name, root] of [
      ["a controlled sheet that stays open", `function App() { const [taps, setTaps] = React.useState(0); return <B.Sheet open onOpenChange={() => {}}><B.SheetContent side="bottom" handle><B.SheetHeader closeLabel="Close"><B.SheetTitle>Quota</B.SheetTitle></B.SheetHeader><B.SheetBody><div style={{ height: 240 }}><button id="tap" type="button" onClick={() => setTaps((n) => n + 1)}>Tapped {taps}</button></div></B.SheetBody></B.SheetContent></B.Sheet>; }`],
      ["a close the app cancels", `function App() { const [taps, setTaps] = React.useState(0); return <B.Sheet defaultOpen onOpenChange={(open, details) => { if (!open) details.cancel(); }}><B.SheetContent side="bottom" handle><B.SheetHeader closeLabel="Close"><B.SheetTitle>Quota</B.SheetTitle></B.SheetHeader><B.SheetBody><div style={{ height: 240 }}><button id="tap" type="button" onClick={() => setTaps((n) => n + 1)}>Tapped {taps}</button></div></B.SheetBody></B.SheetContent></B.Sheet>; }`],
    ]) {
      test(`a dismissing drag that does not close (${name}) settles the sheet back, and it still answers`, async () => {
        const { page } = await open("<App />", { theme, ...PHONE }, root);
        await settle(page);
        const sheet = page.locator(".basalt-sheet");
        const rest = await box(sheet);
        const strip = await box(page.locator(".basalt-sheet-handle"));
        const x = strip.x + strip.width / 2;
        const y = strip.y + strip.height / 2;
        await page.mouse.move(x, y);
        await page.mouse.down();
        await page.mouse.move(x, y + rest.height / 2, { steps: 8 });
        await page.mouse.up();
        await settle(page);
        assert.equal(await sheet.count(), 1, "still open");
        assert.deepEqual(await sheet.evaluate((el) => [el.style.transform, el.style.transition]), ["", ""], "no drag style is left on it");
        near((await box(sheet)).y, rest.y, "back where it rests, on screen");
        await page.locator("#tap").click();
        assert.equal(await page.locator("#tap").textContent(), "Tapped 1", "a press inside it still lands");
        await page.close();
      });
    }

    test("the drag is never the only way: the head's Close, Esc and the scrim close it", async () => {
      for (const how of ["close", "escape", "scrim"]) {
        const { page } = await open(DRAWER, { theme, ...PHONE });
        await settle(page);
        if (how === "close") await page.locator(".basalt-sheet-close").click();
        if (how === "escape") await page.keyboard.press("Escape");
        if (how === "scrim") await page.mouse.click(195, 20);
        await settle(page);
        assert.equal(await page.locator(".basalt-sheet").count(), 0, how);
        await page.close();
      }
    });

    test("handle on a side sheet draws nothing; forced colours draw the grabber as its own border", async () => {
      const side = await open(`<B.Sheet defaultOpen><B.SheetContent handle><B.SheetTitle>Side</B.SheetTitle></B.SheetContent></B.Sheet>`, { theme, ...DESKTOP });
      await settle(side.page);
      assert.equal(await side.page.locator(".basalt-sheet-handle").count(), 0);
      await side.page.close();
      const { page } = await open(DRAWER, { theme, ...PHONE });
      await page.emulateMedia({ forcedColors: "active" });
      await settle(page);
      const s = await style(page.locator(".basalt-sheet-grabber"), "borderTopWidth", "borderTopStyle");
      assert.deepEqual([s.borderTopWidth, s.borderTopStyle], ["3px", "solid"]);
      await page.close();
    });

    test("forced colours: the danger mark keeps its shape in the system foreground", async () => {
      const { page } = await open(ALERT("danger"), { theme, ...DESKTOP });
      await page.emulateMedia({ forcedColors: "active" });
      await settle(page);
      assert.equal((await style(page.locator(".basalt-alert-dialog-mark"), "color")).color, (await style(page.locator("#title"), "color")).color);
      await page.close();
    });
  });

  describe(`the look port, M2: Toasts (${theme})`, () => {
    const probe = `function Probe(){const t=B.useToast();React.useEffect(()=>{window.t=t},[t]);return null}`;

    test("the action is a primary xs Button; a one-line toast centres its title and mark on the controls", async () => {
      const { page } = await open(`<B.ToastProvider><Probe/></B.ToastProvider>`, { theme, ...DESKTOP }, probe);
      await page.waitForFunction(() => window.t);
      await page.evaluate(() => window.t.show({ title: "Release deployed", status: "success", action: { label: "Undo", onClick: () => {} }, home: "center" }));
      await settle(page);
      const action = page.locator(".basalt-toast-action");
      assert.equal(await action.getAttribute("data-variant"), "primary");
      assert.equal(await action.getAttribute("data-size"), "xs");
      const centre = async (selector) => { const b = await box(page.locator(selector)); return b.y + b.height / 2; };
      const close = await centre(".basalt-toast-close");
      near(await centre(".basalt-toast-title"), close, "the title's line on Dismiss's centre");
      near(await centre(".basalt-toast-seat"), close, "the mark on Dismiss's centre");
      near(await centre(".basalt-toast-action"), close, "the action on Dismiss's centre");
      await page.close();
    });

    test("with a description, the title keeps its first-line place", async () => {
      const { page } = await open(`<B.ToastProvider><Probe/></B.ToastProvider>`, { theme, ...DESKTOP }, probe);
      await page.waitForFunction(() => window.t);
      await page.evaluate(() => window.t.show({ title: "Cache hit rate dropped", description: "Check the retention window.", status: "warning" }));
      await settle(page);
      assert.equal((await style(page.locator(".basalt-toast-text"), "paddingTop")).paddingTop, "1px");
      await page.close();
    });
  });
}
