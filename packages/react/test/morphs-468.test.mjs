// The morphs of DECISIONS 468, in the components that run them: a MultiSelect chip and a SwitchRow (plus to check, over duration-slow, a 100ms crossfade under
// reduced motion; an uncontrolled row morphs because the seat reads Base UI's checked state), Stepper's Next (chevron-right to check, both ways) and a sortable
// header's arrow (one arrow that turns, pre-turned while unsorted, at once under reduced motion). Driven in Chromium on Playwright's virtual clock. Written by
// the builder; not run (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const PRELUDE = `
import { loadFlight } from "./dist/control-icon.js";
// React's scheduler runs on a MessageChannel, which the virtual clock leaves alone: a state set when the engine arrives has been drawn after this.
const idle = async () => { for (let i = 0; i < 4; i++) await new Promise((resolve) => { const c = new MessageChannel(); c.port1.onmessage = () => resolve(); c.port2.postMessage(0); }); };
const root = createRoot(document.getElementById("root"));
const options = [{ value: "a", label: "Apples" }, { value: "b", label: "Pears" }, { value: "c", label: "Plums" }];
function Steps() {
  const steps = [{ id: "one", label: "Details" }, { id: "two", label: "Review" }];
  const [value, setValue] = React.useState("one");
  window.step = (id) => flushSync(() => setValue(id));
  return <B.Stepper steps={steps} value={value} onValueChange={setValue} onDone={() => {}} />;
}
function Sorted() {
  const [sort, setSort] = React.useState(undefined);
  return (
    <B.Table>
      <B.TableHeader><B.TableRow><B.TableHead sort={sort} onSortChange={setSort}>Name</B.TableHead><B.TableHead numeric onSortChange={() => {}}>Count</B.TableHead></B.TableRow></B.TableHeader>
      <B.TableBody><B.TableRow><B.TableCell>Apples</B.TableCell><B.TableCell>3</B.TableCell></B.TableRow></B.TableBody>
    </B.Table>
  );
}
window.mount = (kind) => flushSync(() => root.render(
  kind === "chips" ? <B.MultiSelect label="Fruit" options={options} /> :
  kind === "row" ? <B.SwitchRowGroup aria-label="Sources"><B.SwitchRow value="watch" kind="Watch">Garmin</B.SwitchRow></B.SwitchRowGroup> :
  kind === "steps" ? <Steps /> :
  <Sorted />
));
// The engine loads on demand: wait for it through the controls' own loader (so control-icon's reference to it is set) before a change is asked for.
window.engine = async () => { await loadFlight(); await idle(); return true; };
`;

const open = (options = {}) => fixturePage(browser, PRELUDE, { clock: true, ...options });
const frames = (page, seat) => page.locator(`${seat} > .basalt-glyph-frame`).count();

for (const [kind, control, seat, check] of [["chips", ".basalt-chip", ".basalt-chip-seat", ".basalt-chip-check"], ["row", ".basalt-switch-row", ".basalt-switch-row-seat", ".basalt-switch-row-check"]]) {
  describe(`${kind}: plus to check`, () => {
    test("turning it on morphs over duration-slow, the frame drawn over the two glyphs while they are out of sight; off morphs back", async () => {
      const { page, errors } = await open();
      await page.evaluate((k) => window.mount(k), kind);
      await page.evaluate(() => window.engine());
      await page.locator(control).first().click();
      assert.equal(await frames(page, seat), 1, "a frame of the morph is in the seat");
      assert.equal(await page.locator(`${seat} > .basalt-icon`).first().evaluate((el) => getComputedStyle(el).visibility), "hidden", "the stacked glyphs are out of sight");
      await page.clock.runFor(250);
      assert.equal(await frames(page, seat), 0, "it lands within duration-slow");
      assert.equal(await page.locator(control).first().getAttribute("data-checked"), "");
      await page.locator(control).first().click();
      assert.equal(await frames(page, seat), 1, "off morphs back");
      await page.clock.runFor(250);
      assert.equal(await frames(page, seat), 0);
      assert.deepEqual(errors, []);
    });

    test("under reduced motion it is the 100ms crossfade, with no frame", async () => {
      // A real clock: the crossfade is a CSS transition, and settle() waits on animation frames that a paused clock would never run.
      const { page } = await open({ clock: false, reducedMotion: "reduce" });
      await page.evaluate((k) => window.mount(k), kind);
      await page.evaluate(() => window.engine());
      const clicked = page.locator(control).first();
      await clicked.click();
      assert.equal(await frames(page, seat), 0, "no morph under reduced motion");
      // The check of the chip or row that was pressed (the fixture's chips each have one).
      const itsCheck = clicked.locator(check);
      assert.equal(await itsCheck.evaluate((el) => getComputedStyle(el).transitionDuration), "0.1s", "the check fades in over duration-fast");
      await settle(page);
      assert.equal(await itsCheck.evaluate((el) => Number(getComputedStyle(el).opacity)), 1);
    });
  });
}

describe("Stepper: Next's chevron-right to Done's check, both ways", () => {
  test("the last step morphs the chevron to the check, and back to the chevron", async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.mount("steps"));
    const next = page.locator(".basalt-stepper > .basalt-button").last().locator(".basalt-morph");
    const read = () => next.evaluate((svg) => svg.innerHTML);
    const chevron = await read();
    await page.evaluate(() => window.step("two"));
    await page.clock.runFor(16 * 5);
    const mid = await read();
    assert.notEqual(mid, chevron, "it is in flight");
    await page.clock.runFor(250);
    const check = await read();
    assert.notEqual(check, mid, "it landed");
    await page.evaluate(() => window.step("one"));
    await page.clock.runFor(16 * 5);
    assert.notEqual(await read(), check, "back in flight");
    await page.clock.runFor(250);
    assert.equal(await read(), chevron, "back to the chevron");
    assert.deepEqual(errors, []);
  });
});

describe("TableHead: the sort arrow turns", () => {
  test("one arrow; the first direction is on the th; the hidden arrow is pre-turned; sorted it turns over duration-slow; at once under reduced motion", async () => {
    for (const reducedMotion of ["no-preference", "reduce"]) {
      // A real clock: the turn is a CSS transition, and settle() waits on animation frames that a paused clock would never run.
      const { page } = await open({ clock: false, reducedMotion });
      await page.evaluate(() => window.mount("table"));
      const [name, count] = [page.locator("th").nth(0), page.locator("th").nth(1)];
      assert.equal(await name.getAttribute("data-first-sort"), "ascending");
      assert.equal(await count.getAttribute("data-first-sort"), "descending");
      assert.equal(await name.locator(".basalt-sort-seat > .basalt-icon").count(), 2, "the caret and one arrow");
      const turn = (th) => th.locator(".basalt-sort-arrow").evaluate((el) => getComputedStyle(el).rotate);
      assert.equal(await turn(count), "180deg", "a numeric column's hidden arrow already points down");
      const transition = () => name.locator(".basalt-sort-arrow").evaluate((el) => `${getComputedStyle(el).transitionProperty} ${getComputedStyle(el).transitionDuration}`);
      assert.doesNotMatch(await transition(), /rotate/, "no turn while unsorted");
      await name.locator("button").click();
      assert.equal(await turn(name), "0deg", "ascending: up, with no spin on the first sort");
      assert.equal(await transition(), reducedMotion === "reduce" ? "none 0s" : "rotate 0.2s");
      await name.locator("button").click();
      assert.equal(await name.getAttribute("aria-sort"), "descending");
      await settle(page);
      assert.equal(await turn(name), "180deg", "descending: the same arrow, turned");
      await page.close();
    }
  });
});
