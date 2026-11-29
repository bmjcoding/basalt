// A choice that latches on release takes no press step (DECISIONS 496, the owner's "flicker" on the radio cards). A choice card, an option chip, a
// multi-select chip, a switch row and a calendar day show while held exactly what they show unheld, and on release they go from their hover to their new
// state in one step that never turns back: before, the card pressed to the selected wash, and on release the wash snapped back to the hover wash while it
// faded under the incoming plate (hover #191919, press #202020, release #181818, then #262626 in dark), and the chips, the switch row and the day pressed to a
// fill that was neither their hover nor their chosen fill. Node checks the stylesheets first (React's and the HTML skill's chip, with a counterexample that must
// trip the guard), then Chromium reads the painted pixel in each control's fill, held and then frame by frame through the release on a frozen clock.
// Synthetic data. Tests are paused (DECISIONS 359): written with the fix, not run.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { fixturePage, freezeAnimations, launch, pixels, pkg, settle } from "./support.mjs";

// ---- Node: the stylesheet guard

/** Splits a list at its top-level commas (a comma inside :is(), :where() or :not() stays). */
const splitList = (text) => {
  const out = []; let depth = 0; let start = 0;
  for (let i = 0; i < text.length; i++) {
    if (text[i] === "(") depth++;
    else if (text[i] === ")") depth--;
    else if (text[i] === "," && depth === 0) { out.push(text.slice(start, i).trim()); start = i + 1; }
  }
  out.push(text.slice(start).trim());
  return out.filter(Boolean);
};
/** Every style rule in a sheet's text, as `{ selectors, at }`, where `at` is the list of at-rule preludes around it. */
function styleRules(cssText) {
  const text = cssText.replace(/\/\*[\s\S]*?\*\//g, "");
  const rules = []; const stack = []; let from = 0; let quote = null;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quote) { if (c === "\\") i++; else if (c === quote) quote = null; continue; }
    if (c === '"' || c === "'") { quote = c; continue; }
    if (c === ";") { from = i + 1; continue; }
    if (c === "{") {
      const prelude = text.slice(from, i).trim();
      if (!prelude.startsWith("@")) rules.push({ selectors: splitList(prelude), at: stack.filter((p) => p.startsWith("@")) });
      stack.push(prelude); from = i + 1;
    } else if (c === "}") { stack.pop(); from = i + 1; }
  }
  return rules;
}

// The choices that latch on release, React's and the skill's chip, named anywhere in a compound (after a tag, an attribute or inside :is() or :where():
// Neon's review of #213). `(?![\w-])` keeps a part (`.basalt-chip-seat`) out.
const LATCHING = /\.(?:basalt-(?:choice-card|option-chip|chip|switch-row|calendar-day|calendar-row)|chip)(?![\w-])/;

/** A compound with its :not() and :has() arguments taken out (balanced, nested): what they name is not the subject, and :not(:active) is no press. */
const withoutNotHas = (compound) => {
  let out = "";
  for (let i = 0; i < compound.length;) {
    const m = /^:(?:not|has)\(/.exec(compound.slice(i));
    if (!m) { out += compound[i++]; continue; }
    let depth = 0; let j = i + m[0].length - 1;
    for (; j < compound.length; j++) { if (compound[j] === "(") depth++; else if (compound[j] === ")" && --depth === 0) break; }
    i = j + 1;
  }
  return out;
};

/** A selector's compounds, split at its combinators outside parentheses (a `>` inside :has() stays in its compound). */
const compoundsOf = (selector) => {
  const out = []; let depth = 0; let cur = "";
  for (const c of selector) {
    if (c === "(") depth++;
    else if (c === ")") depth--;
    if (depth === 0 && /[\s>+~]/.test(c)) { if (cur.trim()) out.push(cur.trim()); cur = ""; continue; }
    cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
};
/** The press rules on a latching choice outside forced colours: a compound that names the choice and carries :active or [data-pressing] (not inside :not()). */
function faults(cssText) {
  const found = [];
  for (const rule of styleRules(cssText)) {
    if (rule.at.some((p) => /forced-colors:\s*active/.test(p))) continue;
    for (const selector of rule.selectors) {
      const compounds = compoundsOf(selector);
      if (compounds.some((c) => { const own = withoutNotHas(c); return LATCHING.test(own) && /:active|\[data-pressing\]/.test(own); })) found.push(selector);
    }
  }
  return found;
}

describe("the stylesheet guard (DECISIONS 496)", () => {
  const react = fs.readFileSync(path.join(pkg, "src", "styles", "components.css"), "utf8");
  const skill = fs.readFileSync(path.join(pkg, "..", "..", "tools", "html-skill", "src", "modules", "filter.css"), "utf8");
  test("no :active or [data-pressing] rule paints a choice card, an option chip, a chip, a switch row or a calendar day or row (forced colours aside)", () => {
    assert.deepEqual(faults(react), []);
  });
  test("the HTML skill's chip has no press rule either", () => {
    assert.deepEqual(faults(skill), []);
  });
  test("an injected counterexample trips it, and a part or a forced-colours rule does not", () => {
    assert.deepEqual(faults(".basalt-choice-card:active:not(:has(> input:checked))::before { opacity: 1; }"), [".basalt-choice-card:active:not(:has(> input:checked))::before"]);
    assert.deepEqual(faults(".basalt-option-chip[data-checked]:active { background: red; }"), [".basalt-option-chip[data-checked]:active"]);
    assert.deepEqual(faults(".chip:has(> .chip-input:checked):active { background: red; }"), [".chip:has(> .chip-input:checked):active"]);
    assert.deepEqual(faults(":is(.basalt-calendar-day, .basalt-calendar-row):active::before { background: red; }"), [":is(.basalt-calendar-day, .basalt-calendar-row):active::before"]);
    assert.deepEqual(faults("button.basalt-chip:active { background: red; }"), ["button.basalt-chip:active"]);
    assert.deepEqual(faults("[data-checked].basalt-option-chip:active { background: red; }"), ["[data-checked].basalt-option-chip:active"]);
    assert.deepEqual(faults(":where(.basalt-switch-row)[data-pressing] { background: red; }"), [":where(.basalt-switch-row)[data-pressing]"]);
    assert.deepEqual(faults(".basalt-chip-seat:active { color: red; }"), []);
    assert.deepEqual(faults(".basalt-chip:not(:active) { color: red; }"), [], "a :not(:active) is no press");
    assert.deepEqual(faults(".basalt-table tr:active:not(:has(.basalt-chip:active)) { background: red; }"), [], "a choice named only inside :has() is not the subject");
    assert.deepEqual(faults("@media (forced-colors: active) { .basalt-chip[data-checked]:is(:hover, :active) { background: Highlight; } }"), []);
  });
});

// ---- Chromium: held, then the release frame by frame

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const OPTIONS = `[{ value: "a", label: "Alpha" }, { value: "b", label: "Beta" }, { value: "c", label: "Gamma" }]`;
const JSX = `<div style={{ display: "grid", gap: 32, padding: 24, width: 560 }}>
  <B.ChoiceCardGroup aria-label="Delivery"><B.ChoiceCard name="d" value="std" title="Standard" description="Three to five days" /><B.ChoiceCard name="d" value="exp" title="Express" description="Next day" /></B.ChoiceCardGroup>
  <B.ChoiceCardGroup multiple aria-label="Add-ons"><B.ChoiceCard multiple value="wrap" title="Gift wrap" description="Plain paper" /><B.ChoiceCard multiple value="note" title="A note" description="On the slip" /></B.ChoiceCardGroup>
  <B.OptionChips legend="Size" options={${OPTIONS}} />
  <B.MultiSelect label="Format" options={${OPTIONS}} />
  <B.SwitchRowGroup aria-label="Sources"><B.SwitchRow value="w" kind="Watch">Wrist sensor</B.SwitchRow><B.SwitchRow value="r" kind="Ring">Finger sensor</B.SwitchRow></B.SwitchRowGroup>
  <B.Calendar label="Pick-up day" defaultMonth={{ year: 2026, month: 12 }} today={{ year: 2026, month: 11, day: 29 }} />
</div>`;
// Each control and where its fill is read: 5px in from the start edge, half way down (clear of the words), or 4px inside a day's plate.
const CONTROLS = [
  { name: "a radio choice card", selector: ".basalt-choice-card-group:nth-of-type(1) .basalt-choice-card:first-child" },
  { name: "a checkbox choice card", selector: ".basalt-choice-card-group:nth-of-type(2) .basalt-choice-card:first-child" },
  { name: "an option chip", selector: ".basalt-option-chip" },
  { name: "a multi-select chip", selector: ".basalt-chip" },
  { name: "a switch row", selector: ".basalt-switch-row" },
  { name: "a calendar day", selector: '.basalt-calendar-day[data-date="2026-12-10"]', plate: true },
];
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (theme) => {
  const { page } = await fixturePage(browser, render(JSX), { theme, standards: true, viewport: { width: 1200, height: 1400 } });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; }" });
  await settle(page);
  return page;
};
const probeOf = async (page, control) => {
  const loc = page.locator(control.selector).first();
  await loc.scrollIntoViewIfNeeded();
  const box = await loc.boundingBox();
  if (!control.plate) return { box, x: Math.round(box.x + 5), y: Math.round(box.y + box.height / 2) };
  const plate = await loc.evaluate((el) => parseFloat(getComputedStyle(el, "::before").width));
  return { box, x: Math.round(box.x + box.width / 2 - plate / 2 + 4), y: Math.round(box.y + box.height / 2) };
};
const painted = async (page, { x, y }) => (await pixels(page, { x, y, width: 1, height: 1 }))[0];
const lightness = ([r, g, b]) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** What the control paints of its own: its fill, its ::before's fill and opacity, its ink. */
const own = (page, selector) => page.locator(selector).first().evaluate((el) => {
  const cs = getComputedStyle(el), b = getComputedStyle(el, "::before");
  return { bg: cs.backgroundColor, ink: cs.color, edge: cs.borderTopColor, before: `${b.backgroundColor} ${b.opacity}` };
});

for (const theme of ["dark", "light"]) {
  describe(`${theme}: a choice that latches on release (DECISIONS 496)`, () => {
    for (const control of CONTROLS) {
      test(`${control.name}: held it paints its hover; released it goes to its chosen fill in one step that never turns back`, async () => {
        const page = await open(theme);
        const probe = await probeOf(page, control);
        await page.mouse.move(probe.box.x + probe.box.width / 2, probe.box.y + probe.box.height / 2);
        await settle(page);
        const hover = await painted(page, probe);
        const hoverOwn = await own(page, control.selector);
        await page.mouse.down();
        await settle(page);
        assert.deepEqual(await painted(page, probe), hover, `${control.name}: the held fill is the hover fill`);
        assert.deepEqual(await own(page, control.selector), hoverOwn, `${control.name}: nothing it paints changes while held`);
        // The release, on a frozen clock: every 16ms of the crossfade, then settled.
        const clock = await freezeAnimations(page);
        await page.mouse.up();
        const seq = [hover];
        for (let t = 0; t <= 160; t += 16) { seq.push(await painted(page, probe)); await clock.advance(16); }
        await clock.thaw();
        await settle(page);
        const chosen = await painted(page, probe);
        seq.push(chosen);
        assert.notDeepEqual(chosen, hover, `${control.name}: the chosen fill differs from the hover`);
        const [lo, hi] = [lightness(hover), lightness(chosen)].sort((a, b) => a - b);
        const dir = Math.sign(lightness(chosen) - lightness(hover));
        for (let i = 1; i < seq.length; i++) {
          const l = lightness(seq[i]);
          assert.ok(l >= lo - 1 && l <= hi + 1, `${control.name}: frame ${i} (${seq[i]}) stays between the hover (${hover}) and the chosen fill (${chosen})`);
          assert.ok(Math.sign(l - lightness(seq[i - 1])) !== -dir || Math.abs(l - lightness(seq[i - 1])) <= 1, `${control.name}: frame ${i} turns back (${seq[i - 1]} to ${seq[i]})`);
        }
        await page.mouse.move(0, 0);
        await page.close();
      });
    }
    test("a selected checkbox card held keeps its checked box (the card takes no press), and released unchecks in one step", async () => {
      const page = await open(theme);
      const selector = ".basalt-choice-card-group:nth-of-type(2) .basalt-choice-card:first-child";
      await page.locator(selector).click({ position: { x: 20, y: 10 } });
      await settle(page);
      const box = () => page.locator(`${selector} .basalt-choice-card-box`).evaluate((el) => getComputedStyle(el).backgroundColor);
      const checked = await box();
      await page.mouse.down();
      await settle(page);
      assert.equal(await box(), checked, "held, the checked box keeps its fill");
      await page.mouse.up();
      await settle(page);
      assert.notEqual(await box(), checked, "released, it unchecks");
      await page.close();
    });
  });
}
