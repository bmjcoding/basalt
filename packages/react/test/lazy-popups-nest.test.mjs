// The date popup is a lazy module built with Base UI inlined (build.mjs; the tests-resume run of 29 Nov, DECISIONS 517), so its popover and sheet are not the
// app's copy of Base UI's dialog. Opened from inside a Basalt Dialog they still nest in it: a pick reaches the field and leaves the dialog open, a press inside
// the popup keeps both open, and Escape closes the popup alone. Basalt's own modal depth and host are read by the field and handed in (date-field.tsx).
import assert from "node:assert/strict";
import { after, before, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const TODAY = "{ year: 2026, month: 12, day: 3 }";
const BODY = `function App() {
  return <B.Dialog defaultOpen onOpenChange={(open) => { window.dialogOpen = open; }}><B.DialogContent><B.DialogTitle>Edit</B.DialogTitle>
    <B.Field label="Day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} onValueChange={(value) => { window.changed = value; }} /></B.Field>
  </B.DialogContent></B.Dialog>;
}
createRoot(document.getElementById("root")).render(<App />);`;

for (const [form, options, popup] of [
  ["popover", { viewport: { width: 1280, height: 900 } }, ".basalt-calendar-popover"],
  ["sheet", { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true }, ".basalt-calendar-sheet"],
]) {
  test(`a DateField's ${form}, opened inside a modal Dialog, takes a pick and closes alone`, async () => {
    const { page, errors } = await fixturePage(browser, BODY, options);
    await settle(page);
    const dialog = page.locator(".basalt-dialog[data-open], [role=dialog][data-open]").first();
    await page.locator(".basalt-date-field-open").click();
    await page.locator(`${popup}[data-open]`).waitFor();
    await settle(page);
    assert.ok(await page.evaluate((sel) => Boolean(document.activeElement?.closest(sel)), popup), "focus moved into the popup");
    await page.locator(`${popup} [data-date="2026-12-11"]`).click();
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.changed), { year: 2026, month: 12, day: 11 }, "the pick reached the field");
    assert.equal(await page.locator(`${popup}[data-open]`).count(), 0, "the popup closed on the pick");
    assert.equal(await dialog.count(), 1, "the dialog stayed open");
    assert.notEqual(await page.evaluate(() => window.dialogOpen), false);
    // Open again: a press inside the popup keeps both open, and Escape closes the popup alone.
    await page.waitForTimeout(400);
    await page.locator(".basalt-date-field-open").click();
    await page.locator(`${popup}[data-open]`).waitFor();
    await settle(page);
    const box = await page.locator(popup).boundingBox();
    await page.mouse.click(box.x + 6, box.y + 6);
    await settle(page);
    assert.equal(await page.locator(`${popup}[data-open]`).count(), 1, "a press inside the popup leaves it open");
    assert.notEqual(await page.evaluate(() => window.dialogOpen), false, "and the dialog");
    await page.keyboard.press("Escape");
    await settle(page);
    assert.equal(await page.locator(`${popup}[data-open]`).count(), 0, "Escape closed the popup");
    assert.equal(await dialog.count(), 1, "and not the dialog");
    assert.notEqual(await page.evaluate(() => window.dialogOpen), false);
    assert.deepEqual(errors, []);
    await page.close();
  });
}
