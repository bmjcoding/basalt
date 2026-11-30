// Blocks H1, fix pass 6 (picks-29nov/decision.md, sections 4 and 6): OptionChips `equalWidth`, for values of one fixed form. Every chip is as wide as the widest
// label (each label cell holds every option's label unseen), the label centred in tabular figures, no legend count, and an unavailable chip's reason said on a
// line under the group, which describes it, while the chip's name still ends with it. Driven in Chromium against the built package, on block 17 as delivered
// and on a bare group. Synthetic data (the bike co-op's fixture, and a bakery's loaf sizes). Written and not run: tests are paused (DECISIONS 330, 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
// A device-width viewport tag, so a phone lays out at 390 and not at 980 scaled down.
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
/** A name exactly as written, but for the one space Chromium may put before each comma that opens a visually hidden part. */
const named = (words) => new RegExp(`^${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/,/g, "\\s?,")}$`);
const open = async (body, options, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 24px; }" });
  await settle(page);
  return { page, errors };
};

const BLOCK = `import { BookARepair } from "../../blocks/book-a-repair/book-a-repair"; createRoot(document.getElementById("root")).render(<BookARepair />);`;
const typeDay = async (page, text) => { const input = page.locator("input.basalt-date-field-input").first(); await input.fill(text); await input.blur(); await settle(page); };
/** Every chip's box, in the order drawn. */
// In the page's coordinates, so a press that scrolls the page (Book the repair, below the chips on a phone) is not read as a chip that moved.
const boxes = (page, scope = ".basalt-option-chips") => page.locator(`${scope} .basalt-option-chip`).evaluateAll((chips) => chips.map((chip) => { const r = chip.getBoundingClientRect(); return { x: r.x + scrollX, y: r.y + scrollY, w: r.width, h: r.height }; }));

// A group whose options a test can change: window.take(value, reason) makes a value unavailable.
const GROUP = `
function App() {
  const [taken, setTaken] = React.useState({});
  window.take = (value, reason) => setTaken((was) => ({ ...was, [value]: reason }));
  const sizes = ["Small", "Medium", "Large", "Sandwich"];
  return <B.OptionChips legend="Loaf size" name="size" equalWidth options={sizes.map((s) => ({ value: s, label: s, unavailable: taken[s] }))} />;
}
createRoot(document.getElementById("root")).render(<App />);`;

describe("OptionChips equalWidth on block 17 (section 6, Block 17)", () => {
  for (const [width, options] of [["1440", DESKTOP], ["390", PHONE]]) {
    for (const theme of ["dark", "light"]) {
      test(`every chip is one width to the pixel, on a day with no taken time and on one with three (${width}, ${theme})`, async () => {
        const { page, errors } = await open(BLOCK, options, theme);
        for (const [day, takenCount] of [["12/09/2026", 0], ["12/08/2026", 3]]) {
          await typeDay(page, day);
          const all = await boxes(page);
          assert.equal(all.length, 8, `${day}: a weekday offers eight times`);
          assert.equal(await page.locator(".basalt-option-chip[data-unavailable]").count(), takenCount, `${day}: taken times`);
          for (const box of all) assert.equal(box.w, all[0].w, `${day}: every chip ${all[0].w} wide, one is ${box.w}`);
          // The chips still wrap and hug: none stretches to fill its row, and a second row starts on the first row's start edge (the columns line up).
          const list = await page.locator(".basalt-option-chips-list").evaluate((el) => el.getBoundingClientRect().width);
          assert.ok(all[0].w < list, "a chip hugs its widest label, never the row");
          const rows = [...new Set(all.map((b) => b.y))];
          if (rows.length > 1) {
            const columns = (y) => all.filter((b) => b.y === y).map((b) => b.x);
            columns(rows[1]).forEach((x, i) => assert.equal(x, columns(rows[0])[i], `${day}: column ${i + 1} lines up on the second row`));
          }
        }
        // Tabular figures on the label, and the live label centred in its cell (a one-digit hour sits equally in from both sides).
        const label = page.getByRole("radio", { name: /^9:00 AM/ }).locator(".basalt-option-chip-label");
        assert.equal(await label.evaluate((el) => getComputedStyle(el).fontVariantNumeric), "tabular-nums");
        const sides = await label.evaluate((el) => { const cell = el.getBoundingClientRect(); const live = el.firstElementChild.getBoundingClientRect(); return [live.left - cell.left, cell.right - live.right]; });
        assert.ok(sides[0] > 0 && Math.abs(sides[0] - sides[1]) <= 0.5, `9:00 AM is centred in its cell: ${sides.join(" and ")}`);
        // The unseen labels are not read and not selectable.
        const seat = page.locator(".basalt-option-chip-label-seat").first();
        assert.deepEqual(await seat.evaluate((el) => [getComputedStyle(el).visibility, getComputedStyle(el).userSelect, el.getAttribute("aria-hidden")]), ["hidden", "none", "true"]);
        assert.deepEqual(errors, []);
        await page.close();
      });
    }
  }

  test("making a time taken moves no chip", async () => {
    for (const options of [DESKTOP, PHONE]) {
      const { page, errors } = await open(BLOCK, options);
      await page.getByRole("combobox", { name: /Bike/ }).click();
      await page.getByRole("option", { name: "Green cargo bike" }).click();
      await page.getByLabel("What needs fixing").fill("The chain slips under load");
      await typeDay(page, "12/04/2026");
      await page.getByRole("radio", { name: /^10:00 AM/ }).click();
      const before = await boxes(page);
      // The block's own example: 10:00 AM is taken by someone else while this visitor chooses it.
      await page.getByRole("button", { name: "Book the repair" }).click();
      await page.getByText("10:00 AM was taken while you were choosing.").waitFor();
      assert.equal(await page.getByRole("radio", { name: /^10:00 AM/ }).getAttribute("aria-disabled"), "true");
      assert.deepEqual(await boxes(page), before, "no chip moved or changed size");
      assert.deepEqual(errors, []);
      await page.close();
    }
    // And on a bare group: a value taken, then a second reason, moves nothing.
    const { page, errors } = await open(GROUP, DESKTOP);
    const before = await boxes(page);
    await page.evaluate(() => window.take("Medium", "Sold out"));
    await settle(page);
    await page.evaluate(() => window.take("Sandwich", "Baked on Fridays"));
    await settle(page);
    assert.deepEqual(await boxes(page), before);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("a taken chip's name ends with its reason, and the line under the group names it and describes the group", async () => {
    const { page, errors } = await open(BLOCK, DESKTOP);
    await typeDay(page, "12/08/2026");
    // Chromium puts a space before a visually hidden part (it is out of flow, so a block of its own in the name): "8:00 AM , Taken" is the same words.
    for (const time of ["8:00 AM", "9:00 AM", "10:00 AM"]) assert.equal(await page.getByRole("radio", { name: named(`${time}, Taken`) }).count(), 1, `${time}'s name`);
    assert.equal(await page.getByRole("radio", { name: "11:00 AM", exact: true }).count(), 1, "an open time's name is its label alone");
    assert.equal(await page.locator(".basalt-option-chip-note").count(), 0, "no reason is drawn in a chip");
    const reasons = page.locator(".basalt-option-chips-reasons");
    assert.equal(await reasons.textContent(), "Taken: 8:00 AM, 9:00 AM, 10:00 AM.");
    const described = await page.locator(".basalt-option-chips").evaluate((el) => (el.getAttribute("aria-describedby") ?? "").split(" "));
    assert.ok(described.includes(await reasons.getAttribute("id")), "the group is described by the line");
    // text-sm in secondary ink: the ink read against a probe painted with the token.
    const look = await reasons.evaluate((el) => { const probe = document.createElement("span"); probe.style.color = "var(--basalt-text-secondary)"; el.after(probe); const ink = getComputedStyle(probe).color; probe.remove(); const s = getComputedStyle(el); return { size: s.fontSize, line: s.lineHeight, same: s.color === ink }; });
    assert.deepEqual(look, { size: "13px", line: "18px", same: true });
    // The block's long reason keeps its words and has a line of its own, after the plain one.
    await page.getByRole("combobox", { name: /Bike/ }).click();
    await page.getByRole("option", { name: "Green cargo bike" }).click();
    await page.getByLabel("What needs fixing").fill("The chain slips under load");
    await typeDay(page, "12/04/2026");
    await page.getByRole("radio", { name: /^10:00 AM/ }).click();
    await page.getByRole("button", { name: "Book the repair" }).click();
    await page.getByText("10:00 AM was taken while you were choosing.").waitFor();
    assert.deepEqual(await reasons.locator("p").allTextContents(), ["Taken: 8:00 AM, 1:00 PM.", "Taken while you were choosing: 10:00 AM."]);
    assert.equal(await page.getByRole("radio", { name: named("10:00 AM, Taken while you were choosing") }).count(), 1);
    // A day with nothing taken has no line and no description.
    await typeDay(page, "12/09/2026");
    assert.equal(await reasons.count(), 0);
    assert.equal(await page.locator(".basalt-option-chips").getAttribute("aria-describedby"), null);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("with only some chips counted, every chip in an equal-width group is one total width, and an uncounted chip says no figure", async () => {
    // Astra's final red team of #188: labels of one length ("S", "M"), a count of zero on one chip alone. Only the counted chip held the figure and its gap.
    const body = `createRoot(document.getElementById("root")).render(<B.OptionChips legend="Shirt size" name="size" equalWidth options={[{ value: "s", label: "S", count: 0 }, { value: "m", label: "M" }, { value: "l", label: "L", count: 12 }]} />);`;
    for (const options of [DESKTOP, PHONE]) {
      const { page, errors } = await open(body, options);
      const all = await boxes(page);
      assert.equal(all.length, 3);
      for (const box of all) assert.equal(box.w, all[0].w, `every chip ${all[0].w} wide, one is ${box.w}`);
      assert.equal(await page.getByRole("radio", { name: named("S, 0") }).count(), 1, "a counted chip says its figure, zero included");
      assert.equal(await page.getByRole("radio", { name: "M", exact: true }).count(), 1, "an uncounted chip says its label alone");
      // The uncounted chip's seat is drawn empty: its figure cell holds no text that is seen or read.
      const empty = await page.getByRole("radio", { name: "M", exact: true }).locator(".basalt-option-chip-figure").evaluate((el) => [el.getAttribute("aria-hidden"), el.firstElementChild.textContent, getComputedStyle(el.lastElementChild).visibility]);
      assert.deepEqual(empty, ["true", "", "hidden"]);
      assert.deepEqual(errors, []);
      await page.close();
    }
  });

  test("no count in the legend with equalWidth; count={true} still draws it, and a group without equalWidth keeps its count (DECISIONS 154)", async () => {
    const { page, errors } = await open(BLOCK, DESKTOP);
    await typeDay(page, "12/09/2026");
    assert.equal(await page.locator(".basalt-option-chips-legend").textContent(), "Drop-off time");
    assert.equal(await page.locator(".basalt-option-chips-count").count(), 0);
    await page.close();
    const both = `createRoot(document.getElementById("root")).render(<>
      <B.OptionChips id="asked" legend="Loaf size" equalWidth count options={[{ value: "s", label: "Small" }, { value: "l", label: "Large" }]} />
      <B.OptionChips id="plain" legend="Flavour" options={[{ value: "v", label: "Vanilla" }, { value: "b", label: "Berry", unavailable: "Sold out" }]} />
    </>);`;
    const second = await open(both, DESKTOP);
    assert.equal(await second.page.locator("#asked .basalt-option-chips-count").textContent(), "2");
    assert.equal(await second.page.locator("#plain .basalt-option-chips-count").textContent(), "2");
    // Without equalWidth nothing changes: the reason is in its chip, there is no line, and the labels hold no unseen copies.
    assert.equal(await second.page.locator("#plain .basalt-option-chip-note").count(), 1);
    assert.equal(await second.page.locator("#plain .basalt-option-chips-reasons").count(), 0);
    assert.equal(await second.page.locator("#plain .basalt-option-chip-label-seat").count(), 0);
    assert.deepEqual([...errors, ...second.errors], []);
    await second.page.close();
  });
});
