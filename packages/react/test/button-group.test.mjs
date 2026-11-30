// The look port, batch O2 (DECISIONS 492, 497, 498, 500): ButtonGroup and ToggleGroup. Joined members: outer corners keep their radius, a joined inner
// corner is 0, one seam inset on the later member's start edge (border-divider between secondary or ghost members, action-primary-text between two
// primary ones, two edges overlapped by a hairline where members draw one), the ring at −2 and doubled on a primary member, no scale on press, and in
// forced colours the members' own borders overlapped. Driven in Chromium against the built package with the real stylesheet. Written, not run
// (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const AXE = { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] };
let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const THEMES = ["dark", "light"];
// `prelude` is code the fixture declares before it renders (the strip's own component). Every page is drawn on the page's own background, so axe
// measures ink on the ground the reader sees and not on a transparent canvas it takes for white.
const open = async (jsx, options = {}, prelude = "") => {
  const { page, errors } = await fixturePage(browser, `${prelude}\n${render(jsx)}`, options);
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); font-family: var(--basalt-font-family-sans); }" });
  await settle(page);
  return { page, errors };
};
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right }; });
const css = (locator, ...props) => locator.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])), props);
const seam = (locator) => locator.evaluate((el) => { const s = getComputedStyle(el, "::after"); return { content: s.content, width: s.width, height: s.height, background: s.backgroundColor, left: s.left }; });
/** A token's colour as the page resolves it. */
/** A system colour as the page resolves it in forced colours (the probe opts out, so its own colour is not forced). */
const system = (page, name) => page.evaluate((name) => { const probe = document.createElement("i"); probe.style.forcedColorAdjust = "none"; probe.style.color = name; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }, name);
const token = (page, name) => page.evaluate((name) => { const probe = document.createElement("i"); probe.style.color = `var(${name})`; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }, name);
const axe = async (page) => {
  await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
  await page.addScriptTag({ content: axeSource });
  return (await page.evaluate((o) => window.axe.run({ exclude: [["[data-base-ui-focus-guard]"]] }, o), AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
};

const PAGER = (variant) => `<B.ButtonGroup aria-label="Pages" data-testid="g"><B.IconButton data-testid="a" variant="${variant}" icon={B.ChevronLeftGlyph} label="Previous" /><B.IconButton data-testid="m" variant="${variant}" icon={B.MinusGlyph} label="Middle" /><B.IconButton data-testid="b" variant="${variant}" icon={B.ChevronRightGlyph} label="Next" /></B.ButtonGroup>`;
const SPLIT = `<B.ButtonGroup aria-label="Deploy"><B.Button data-testid="main" variant="primary">Deploy</B.Button><B.Menu><B.MenuTrigger render={<B.IconButton data-testid="more" variant="primary" icon={B.ChevronDownGlyph} label="More deploy options" />} /><B.MenuContent><B.MenuItem>Deploy to staging</B.MenuItem></B.MenuContent></B.Menu></B.ButtonGroup>`;

describe("ButtonGroup: one object", () => {
  test("a group is role group with its name, and its members keep their own roles", async () => {
    const { page, errors } = await open(PAGER("secondary"));
    assert.equal(await page.getByRole("group", { name: "Pages" }).count(), 1);
    assert.equal(await page.getByRole("button", { name: "Previous" }).count(), 1);
    assert.deepEqual(errors, []);
  });

  test("outer corners keep the member's radius for its size; a joined inner corner is 0", async () => {
    const { page } = await open(PAGER("secondary"));
    const r = (id) => css(page.getByTestId(id), "borderStartStartRadius", "borderEndStartRadius", "borderStartEndRadius", "borderEndEndRadius");
    assert.deepEqual(Object.values(await r("a")), ["6px", "6px", "0px", "0px"], "the first keeps its start corners");
    assert.deepEqual(Object.values(await r("m")), ["0px", "0px", "0px", "0px"], "a middle member is square");
    assert.deepEqual(Object.values(await r("b")), ["0px", "0px", "6px", "6px"], "the last keeps its end corners");
  });

  test("a large member keeps radius 8 on its outer corners", async () => {
    const { page } = await open(`<B.ButtonGroup aria-label="Pages"><B.Button data-testid="a" size="lg">Previous</B.Button><B.Button data-testid="b" size="lg">Next</B.Button></B.ButtonGroup>`);
    assert.equal((await css(page.getByTestId("a"), "borderStartStartRadius")).borderStartStartRadius, "8px");
    assert.equal((await css(page.getByTestId("b"), "borderEndEndRadius")).borderEndEndRadius, "8px");
  });

  for (const theme of THEMES) {
    test(`between secondary members the seam is 1px of border-divider on the later member's start edge, as tall as it (${theme})`, async () => {
      const { page } = await open(PAGER("secondary"), { theme });
      const divider = await token(page, "--basalt-border-divider");
      assert.equal((await seam(page.getByTestId("a"))).content, "none", "the first member has no seam");
      const s = await seam(page.getByTestId("b"));
      assert.deepEqual([s.width, s.background, s.left], ["1px", divider, "0px"]);
      assert.equal(parseFloat(s.height), (await box(page.getByTestId("b"))).height);
      // Members abut: no gap and no overlap.
      assert.equal((await box(page.getByTestId("m"))).x, (await box(page.getByTestId("a"))).right);
    });

    test(`between two primary members the seam is 1px of action-primary-text, and stays so under more contrast (${theme})`, async () => {
      for (const contrast of ["no-preference", "more"]) {
        const { page } = await open(SPLIT, { theme, contrast });
        const ink = await token(page, "--basalt-action-primary-text");
        const s = await seam(page.getByTestId("more"));
        assert.deepEqual([s.width, s.background], ["1px", ink], contrast);
      }
    });

    test(`outline members overlap by a hairline, so their two edges read as one (${theme})`, async () => {
      const { page } = await open(PAGER("outline"), { theme });
      assert.equal((await box(page.getByTestId("m"))).x, (await box(page.getByTestId("a"))).right - 1);
      assert.equal((await seam(page.getByTestId("m"))).content, "none", "an outline member draws no seam of its own");
    });

    test(`a field joined to its button: the field gives up its end corners, the button its start corners, and they overlap by a hairline (${theme})`, async () => {
      const { page } = await open(`<B.ButtonGroup aria-label="Invite" style={{ width: 320 }}><B.Input data-testid="i" aria-label="Email" /><B.Button data-testid="b" variant="outline">Invite</B.Button></B.ButtonGroup>`, { theme });
      const i = await css(page.getByTestId("i"), "borderStartEndRadius", "borderEndEndRadius", "borderStartStartRadius");
      assert.deepEqual(Object.values(i), ["0px", "0px", "6px"]);
      assert.equal((await css(page.getByTestId("b"), "borderStartStartRadius")).borderStartStartRadius, "0px");
      assert.equal((await box(page.getByTestId("b"))).x, (await box(page.getByTestId("i"))).right - 1);
      assert.equal(Math.round((await box(page.getByTestId("b"))).right - (await box(page.getByTestId("i"))).x), 320, "the field grows to the group's width");
    });
  }

  test("members of different variants take no seam", async () => {
    const { page } = await open(`<B.ButtonGroup aria-label="Save"><B.Button variant="primary">Save</B.Button><B.Button data-testid="b">Discard</B.Button></B.ButtonGroup>`);
    assert.equal((await seam(page.getByTestId("b"))).content, "none");
  });

  test("a disabled primary member's seam is the divider, not the primary ink", async () => {
    const { page } = await open(`<B.ButtonGroup aria-label="Deploy"><B.Button variant="primary" disabled>Deploy</B.Button><B.IconButton data-testid="b" variant="primary" disabled icon={B.ChevronDownGlyph} label="More" /></B.ButtonGroup>`, { theme: "dark" });
    assert.equal((await seam(page.getByTestId("b"))).background, await token(page, "--basalt-border-divider"));
  });
});

describe("ButtonGroup: focus, hover and press", () => {
  for (const theme of THEMES) {
    test(`a joined member's ring is drawn inside it at −2 and it is raised over its neighbours (${theme})`, async () => {
      const { page } = await open(PAGER("secondary"), { theme });
      await page.keyboard.press("Tab");
      const a = await css(page.getByTestId("a"), "outlineOffset", "outlineWidth", "outlineStyle", "zIndex");
      assert.deepEqual(Object.values(a), ["-2px", "2px", "solid", "2"]);
    });

    test(`a primary member's ring is doubled: border-focus at −2 with 2px of action-primary-text inside it (${theme})`, async () => {
      const { page } = await open(SPLIT, { theme });
      await page.keyboard.press("Tab");
      await page.keyboard.press("Tab");
      // The ring's inner band arrives through the Button's box-shadow transition: read it once it has landed.
      await settle(page);
      const more = page.getByTestId("more");
      assert.equal(await more.evaluate((el) => el === document.activeElement), true);
      const ink = await token(page, "--basalt-action-primary-text");
      const focus = await token(page, "--basalt-border-focus");
      const s = await css(more, "outlineOffset", "outlineColor", "boxShadow");
      assert.equal(s.outlineOffset, "-2px");
      assert.equal(s.outlineColor, focus);
      // The inner band is a 4px inset shadow under a 2px ring that covers its outer half: 2px of the ink shows inside the ring.
      assert.equal(s.boxShadow, `${ink} 0px 0px 0px 4px inset`);
    });
  }

  test("a held member does not scale and its box does not move: the press is the colour step alone", async () => {
    const { page } = await open(PAGER("secondary"));
    const b = page.getByTestId("b");
    const rest = await box(b);
    await b.hover();
    await page.mouse.down();
    assert.equal((await css(b, "transform")).transform, "none");
    assert.equal((await css(b, "scale")).scale, "none");
    assert.deepEqual(await box(b), rest);
    await page.mouse.up();
  });

  test("a hovered member is raised so its edge is drawn whole", async () => {
    const { page } = await open(PAGER("outline"));
    await page.getByTestId("m").hover();
    assert.equal((await css(page.getByTestId("m"), "zIndex")).zIndex, "1");
  });

  test("under more contrast two secondaries draw their own edges and overlap by a hairline, with no seam on top", async () => {
    const { page } = await open(PAGER("secondary"), { theme: "dark", contrast: "more" });
    assert.equal((await box(page.getByTestId("m"))).x, (await box(page.getByTestId("a"))).right - 1);
    assert.equal((await seam(page.getByTestId("m"))).content, "none");
  });

  test("in forced colours the seam is the members' own system borders, overlapped, and no shadow is drawn", async () => {
    const { page } = await open(SPLIT, { theme: "dark", forcedColors: "active" });
    const more = page.getByTestId("more");
    assert.equal((await seam(more)).content, "none");
    assert.equal((await box(more)).x, (await box(page.getByTestId("main"))).right - 1);
    assert.equal((await css(more, "borderTopStyle")).borderTopStyle, "solid");
    await page.keyboard.press("Tab");
    await page.keyboard.press("Tab");
    assert.equal((await css(more, "boxShadow")).boxShadow, "none");
  });

  for (const theme of THEMES) {
    test(`a pager, a split button and a field group pass axe (${theme})`, async () => {
      const { page } = await open(`<div>${PAGER("secondary")}${SPLIT}<B.ButtonGroup aria-label="Invite"><B.Input aria-label="Email" /><B.Button variant="outline">Invite</B.Button></B.ButtonGroup></div>`, { theme });
      assert.deepEqual(await axe(page), []);
    });
  }
});

describe("ToggleGroup: a strip of toggles in a toolbar", () => {
  const STRIP = `function Strip() {
    const [on, set] = React.useState({ bold: true, italic: false, under: false });
    const flip = (k) => () => set((s) => ({ ...s, [k]: !s[k] }));
    return <B.ToggleGroup aria-label="Text style">
      <B.ToolbarIconButton data-testid="bold" variant="ghost" icon={B.PauseGlyph} label="Bold" pressed={on.bold} onClick={flip("bold")} />
      <B.ToolbarIconButton data-testid="italic" variant="ghost" icon={B.PauseGlyph} label="Italic" pressed={on.italic} onClick={flip("italic")} />
      <B.ToolbarButton data-testid="under" variant="ghost" icon={B.PauseGlyph} pressed={on.under} onClick={flip("under")}>Underline</B.ToolbarButton>
    </B.ToggleGroup>;
  }`;

  test("it is one toolbar: one tab stop, the arrow keys between members, each toggling by itself", async () => {
    const { page, errors } = await open("<Strip />", {}, STRIP);
    assert.equal(await page.getByRole("toolbar", { name: "Text style" }).count(), 1);
    await page.keyboard.press("Tab");
    assert.equal(await page.getByTestId("bold").evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.getByTestId("italic").evaluate((el) => el === document.activeElement), true);
    await page.keyboard.press("Enter");
    assert.equal(await page.getByTestId("italic").getAttribute("aria-pressed"), "true");
    assert.equal(await page.getByTestId("bold").getAttribute("aria-pressed"), "true", "one toggle does not release another");
    assert.deepEqual(errors, []);
  });

  for (const theme of THEMES) {
    test(`each member stands on its own hairline edge, overlapped by a hairline, and the joined corners are 0 (${theme})`, async () => {
      const { page } = await open("<Strip />", { theme }, STRIP);
      const hairline = await token(page, "--basalt-border-hairline");
      for (const id of ["bold", "italic", "under"]) assert.equal((await css(page.getByTestId(id), "boxShadow")).boxShadow, `${hairline} 0px 0px 0px 1px inset`, id);
      assert.equal((await box(page.getByTestId("italic"))).x, (await box(page.getByTestId("bold"))).right - 1);
      assert.equal((await css(page.getByTestId("italic"), "borderStartStartRadius")).borderStartStartRadius, "0px");
      assert.equal((await css(page.getByTestId("bold"), "borderStartStartRadius")).borderStartStartRadius, "6px");
      assert.equal((await seam(page.getByTestId("italic"))).content, "none", "the strip's lines are the edges, not a seam");
    });

    test(`a text toggle keeps its reserved 16px seat, so pressing it moves nothing (${theme})`, async () => {
      const { page } = await open("<Strip />", { theme }, STRIP);
      const under = page.getByTestId("under");
      const rest = await box(under);
      await under.click();
      await settle(page);
      assert.equal(await under.getAttribute("aria-pressed"), "true");
      assert.deepEqual(await box(under), rest);
    });

    test(`the strip passes axe (${theme})`, async () => {
      const { page } = await open("<Strip />", { theme }, STRIP);
      assert.deepEqual(await axe(page), []);
    });
  }

  for (const theme of THEMES) {
    test(`in forced colours a focused latched member's ring is HighlightText inside its Highlight fill, so it shows (${theme})`, async () => {
      const { page } = await open("<Strip />", { theme, forcedColors: "active" }, STRIP);
      await page.keyboard.press("Tab");
      const bold = page.getByTestId("bold");
      assert.equal(await bold.evaluate((el) => el === document.activeElement), true, "the strip's first stop is Bold, which is on");
      assert.equal(await bold.getAttribute("aria-pressed"), "true");
      const s = await css(bold, "outlineColor", "outlineOffset", "outlineStyle", "backgroundColor");
      assert.equal(s.backgroundColor, await system(page, "Highlight"));
      assert.equal(s.outlineColor, await system(page, "HighlightText"));
      assert.notEqual(s.outlineColor, s.backgroundColor);
      assert.deepEqual([s.outlineOffset, s.outlineStyle], ["-2px", "solid"]);
    });
  }
});
