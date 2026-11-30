// The look port, batch O3 (DECISIONS 492, 497, 498, 500): display. FramedArt takes any ratio and any child; Avatar takes a presence dot whose words join its
// name; AvatarGroup overlaps avatars cut out by a size-cut ring and ends in a "+N" circle; EmptyState's icon sits on a 40 tile in secondary ink; Item is a
// PanelRow's shape standing alone (outline, muted, linked). Driven in Chromium against the built package with the real stylesheet. Written, not run
// (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import * as esbuild from "esbuild";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const AXE = { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] };
let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
// Every page is drawn on the page's own background, so axe measures ink on the ground the reader sees.
const open = async (jsx, options = {}, prelude = "") => {
  const { page, errors } = await fixturePage(browser, `${prelude}\n${render(jsx)}`, options);
  await page.addStyleTag({ content: "body { margin: 0; padding: 24px; background: var(--basalt-surface-page); color: var(--basalt-text-primary); font-family: var(--basalt-font-family-sans); }" });
  await settle(page);
  return { page, errors };
};
const box = (locator) => locator.evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x, y: r.y, width: r.width, height: r.height, right: r.right, bottom: r.bottom }; });
const css = (locator, ...props) => locator.evaluate((el, props) => Object.fromEntries(props.map((p) => [p, getComputedStyle(el)[p]])), props);
/** A token's colour as the page resolves it, inside `within` when given (a level's plate). */
const token = (page, name, within) => page.evaluate(([name, within]) => {
  const probe = document.createElement("i");
  probe.style.color = `var(${name})`;
  (within ? document.querySelector(within) : document.body).append(probe);
  const c = getComputedStyle(probe).color;
  probe.remove();
  return c;
}, [name, within]);
const fill = (page, name, within) => page.evaluate(([name, within]) => {
  const probe = document.createElement("i");
  probe.style.backgroundColor = `var(${name})`;
  (within ? document.querySelector(within) : document.body).append(probe);
  const c = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return c;
}, [name, within]);
const system = (page, name) => page.evaluate((name) => { const probe = document.createElement("i"); probe.style.forcedColorAdjust = "none"; probe.style.color = name; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }, name);
const axe = async (page) => {
  await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
  await page.addScriptTag({ content: axeSource });
  return (await page.evaluate((o) => window.axe.run(o), AXE)).violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
};

const ART = `<svg viewBox="0 0 160 90"><rect width="160" height="90" fill="var(--basalt-art-tone-1)" /></svg>`;
const PEOPLE = ["Rosa Delgado", "Theo Park", "Imani Brooks", "Lena Ward", "Omar Haddad", "June Okafor", "Sam Rivera"];
const GROUP = (props = 'max={4}', size = "") => `<B.AvatarGroup data-testid="g" label="On the bench today: 7 people" ${props} ${size}>${PEOPLE.map((p) => `<B.Avatar name="${p}" />`).join("")}</B.AvatarGroup>`;

describe("FramedArt: any ratio, any child", () => {
  test("a ratio written as CSS writes it sets the frame's box, and the named aspect is not written", async () => {
    const { page, errors } = await open(`<div style={{ width: 630 }}><B.FramedArt data-testid="f" ratio="21 / 9" art={${ART}} alt="A street map" /></div>`);
    const figure = page.getByTestId("f");
    assert.equal(await figure.getAttribute("data-aspect"), null);
    assert.equal(await figure.getAttribute("data-ratio"), "");
    const frame = await box(figure.locator(".basalt-framed-frame"));
    assert.ok(Math.abs(frame.width / frame.height - 21 / 9) < 0.01, `21:9, measured ${frame.width}×${frame.height}`);
    assert.deepEqual(errors, []);
  });

  test("a number is width over height", async () => {
    const { page } = await open(`<div style={{ width: 400 }}><B.FramedArt data-testid="f" ratio={2} art={${ART}} /></div>`);
    const frame = await box(page.getByTestId("f").locator(".basalt-framed-frame"));
    assert.ok(Math.abs(frame.height - frame.width / 2) < 1, `2:1, measured ${frame.width}×${frame.height}`);
  });

  test("a ratio that is not positive and finite keeps the aspect and is reported once (a development bundle: the warning is not in a production one)", async () => {
    const body = render(`<div style={{ width: 300 }}><B.FramedArt data-testid="a" ratio={0} art={${ART}} /><B.FramedArt data-testid="b" ratio={"4 / 0"} art={${ART}} /></div>`);
    const result = await esbuild.build({ stdin: { contents: `import * as React from "react"; import { createRoot } from "react-dom/client"; import * as B from "./dist/index.js"; ${body}`, resolveDir: pkg, loader: "tsx" }, bundle: true, format: "iife", write: false, jsx: "automatic", platform: "browser", logLevel: "silent", define: { "process.env.NODE_ENV": '"development"' } });
    const page = await browser.newPage();
    const warnings = [];
    page.on("console", (m) => m.type() === "warning" && warnings.push(m.text()));
    await page.setContent(`<html data-theme="light"><head><style>${fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8")}</style></head><body><div id="root"></div></body></html>`);
    await page.addScriptTag({ content: result.outputFiles[0].text });
    await settle(page);
    assert.equal(await page.getByTestId("a").getAttribute("data-aspect"), "photo");
    assert.equal(await page.getByTestId("b").getAttribute("data-aspect"), "photo");
    const frame = await box(page.getByTestId("a").locator(".basalt-framed-frame"));
    assert.ok(Math.abs(frame.width / frame.height - 1.5) < 0.01, "the photo aspect, 3:2");
    assert.equal(warnings.filter((m) => m.includes("Basalt FramedArt: ratio")).length, 1, warnings.join("\n"));
    await page.close();
  });

  for (const theme of THEMES) {
    test(`any child fills the frame and speaks for itself: its controls are reachable, nothing is hidden or named as one image (${theme})`, async () => {
      const { page, errors } = await open(`<div style={{ width: 320 }}><B.FramedArt data-testid="f" ratio="4 / 5" caption="A video frame at 4 by 5"><div data-testid="c"><B.IconButton icon={B.PlusGlyph} label="Play the fitting video" /></div></B.FramedArt></div>`, { theme });
      const frame = page.getByTestId("f").locator(".basalt-framed-frame");
      assert.equal(await frame.getAttribute("data-child"), "");
      const art = frame.locator(".basalt-framed-art");
      assert.equal(await art.getAttribute("role"), null);
      assert.equal(await art.getAttribute("aria-hidden"), null);
      assert.equal(await page.getByRole("button", { name: "Play the fitting video" }).count(), 1);
      const [f, c] = [await box(frame), await box(page.getByTestId("c"))];
      assert.ok(Math.abs(c.width - (f.width - 2)) < 1 && Math.abs(c.height - (f.height - 2)) < 1, "the child fills the frame inside its rim");
      assert.ok(Math.abs(f.width / f.height - 4 / 5) < 0.01);
      assert.deepEqual(await axe(page), []);
      assert.deepEqual(errors, []);
    });
  }

  test("an iframe child has no border of its own and fills the frame", async () => {
    const { page } = await open(`<div style={{ width: 420 }}><B.FramedArt data-testid="f" ratio="16 / 9"><iframe title="A map of the shop" src="about:blank" /></B.FramedArt></div>`);
    const frame = await box(page.getByTestId("f").locator(".basalt-framed-frame"));
    const iframe = page.locator("iframe");
    assert.equal((await css(iframe, "borderTopWidth")).borderTopWidth, "0px");
    const i = await box(iframe);
    assert.ok(Math.abs(i.width - (frame.width - 2)) < 1 && Math.abs(i.height - (frame.height - 2)) < 1);
  });
});

describe("Avatar: presence with its words", () => {
  for (const theme of THEMES) {
    test(`the dot is size-dot plus size-cut at the end-bottom corner, in its status colour, cut by a size-cut ring in the ground; its words join the name (${theme})`, async () => {
      const { page, errors } = await open(`<span style={{ display: "inline-flex", gap: 10, alignItems: "center" }}><B.Avatar data-testid="a" size={40} name="Rosa Delgado" presence={{ status: "success", label: "In the shop" }} /><span aria-hidden="true">In the shop</span></span>`, { theme });
      const seat = page.getByTestId("a");
      assert.equal(await page.getByRole("img", { name: "Rosa Delgado, In the shop" }).count(), 1);
      const dot = seat.locator(".basalt-avatar-dot");
      assert.equal(await dot.getAttribute("aria-hidden"), "true");
      const [s, d] = [await box(seat), await box(dot)];
      assert.equal(s.width, 40);
      assert.deepEqual([d.width, d.height], [8, 8]);
      assert.ok(Math.abs(d.right - s.right) < 0.5 && Math.abs(d.bottom - s.bottom) < 0.5, "at the end-bottom corner");
      const paint = await css(dot, "backgroundColor", "boxShadow");
      assert.equal(paint.backgroundColor, await fill(page, "--basalt-status-success"));
      assert.match(paint.boxShadow, /0px 0px 0px 2px/);
      assert.deepEqual(await axe(page), []);
      assert.deepEqual(errors, []);
    });
  }

  test("each status takes its colour; neutral is tertiary ink", async () => {
    const statuses = ["success", "warning", "danger", "neutral"];
    const { page } = await open(`<span>${statuses.map((s) => `<B.Avatar data-testid="${s}" name="Theo Park" presence={{ status: "${s}", label: "${s}" }} />`).join("")}</span>`);
    for (const [s, name] of [["success", "--basalt-status-success"], ["warning", "--basalt-status-warning"], ["danger", "--basalt-status-danger"], ["neutral", "--basalt-text-tertiary"]]) {
      assert.equal((await css(page.getByTestId(s).locator(".basalt-avatar-dot"), "backgroundColor")).backgroundColor, await fill(page, name), s);
    }
  });

  test("in a card the ring is the card's surface", async () => {
    const { page } = await open(`<B.Card data-testid="card"><B.CardContent><B.Avatar data-testid="a" name="Theo Park" presence={{ status: "success", label: "In the shop" }} /></B.CardContent></B.Card>`, { theme: "dark" });
    const shadow = (await css(page.getByTestId("a").locator(".basalt-avatar-dot"), "boxShadow")).boxShadow;
    assert.ok(shadow.startsWith(await fill(page, "--basalt-surface-1")), shadow);
  });

  test("without a presence the avatar is drawn as shipped: one img named by the name, no seat", async () => {
    const { page } = await open(`<B.Avatar data-testid="a" name="Theo Park" />`);
    assert.equal(await page.locator(".basalt-avatar-seat").count(), 0);
    assert.equal(await page.getByRole("img", { name: "Theo Park" }).count(), 1);
  });

  test("in forced colours the dot is a CanvasText disc cut by Canvas", async () => {
    const { page } = await open(`<B.Avatar data-testid="a" name="Theo Park" presence={{ status: "success", label: "In the shop" }} />`, { forcedColors: "active" });
    const paint = await css(page.getByTestId("a").locator(".basalt-avatar-dot"), "borderTopColor", "borderTopWidth", "outlineColor");
    assert.equal(paint.borderTopColor, await system(page, "CanvasText"));
    assert.equal(paint.borderTopWidth, "4px");
    assert.equal(paint.outlineColor, await system(page, "Canvas"));
  });
});

describe("AvatarGroup: overlap, the cut and +N", () => {
  for (const theme of THEMES) {
    test(`past max the rest are one "+N" circle of the same size, hidden; the group is named with the full count (${theme})`, async () => {
      const { page, errors } = await open(GROUP(), { theme });
      const group = page.getByRole("group", { name: "On the bench today: 7 people" });
      assert.equal(await group.count(), 1);
      assert.equal(await group.getByRole("img").count(), 4);
      const more = group.locator(".basalt-avatar-more");
      assert.equal(await more.textContent(), "+3");
      assert.equal(await more.getAttribute("aria-hidden"), "true");
      const m = await box(more);
      assert.deepEqual([m.width, m.height], [32, 32]);
      const paint = await css(more, "backgroundColor", "color", "fontSize", "fontWeight", "fontVariantNumeric", "borderTopLeftRadius");
      assert.equal(paint.backgroundColor, await fill(page, "--basalt-plate"));
      assert.equal(paint.color, await token(page, "--basalt-text-primary"));
      assert.deepEqual([paint.fontSize, paint.fontWeight, paint.fontVariantNumeric], ["12px", "500", "tabular-nums"]);
      assert.deepEqual(await axe(page), []);
      assert.deepEqual(errors, []);
    });
  }

  test("overlap is space-1-5 at 24 and 32, space-2 at 40 and 48; every avatar takes the group's size", async () => {
    for (const [size, overlap] of [[24, 6], [32, 6], [40, 8], [48, 8]]) {
      const { page } = await open(GROUP("max={3}", `size={${size}}`));
      const avatars = page.getByTestId("g").locator(".basalt-avatar");
      const [a, b] = [await box(avatars.nth(0)), await box(avatars.nth(1))];
      assert.deepEqual([a.width, b.width], [size, size], `size ${size}`);
      assert.equal(Math.round(a.right - b.x), overlap, `overlap at ${size}`);
      const m = await box(page.getByTestId("g").locator(".basalt-avatar-more"));
      assert.deepEqual([m.width, m.height], [size, size]);
    }
  });

  test("each later avatar is drawn over the one before, cut out of it by a size-cut ring in the ground", async () => {
    const { page } = await open(GROUP("max={4}"));
    const avatars = page.getByTestId("g").locator(".basalt-avatar");
    const b = await box(avatars.nth(1));
    const top = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest(".basalt-avatar")?.getAttribute("aria-label"), [b.x + 2, b.y + b.height / 2]);
    assert.equal(top, PEOPLE[1]);
    const shadow = (await css(avatars.nth(1), "boxShadow")).boxShadow;
    assert.match(shadow, /0px 0px 0px 2px/);
    assert.ok(shadow.includes(await fill(page, "--basalt-surface-page")), shadow);
  });

  test("no +N when every avatar is drawn", async () => {
    const { page } = await open(GROUP("max={7}"));
    assert.equal(await page.locator(".basalt-avatar-more").count(), 0);
    assert.equal(await page.getByTestId("g").getByRole("img").count(), 7);
  });
});

describe("EmptyState: the icon's tile", () => {
  for (const theme of THEMES) {
    test(`a 40 tile, radius 8, the level plate with the hairline inside, the glyph 20 in secondary ink (${theme})`, async () => {
      const { page, errors } = await open(`<B.Card><B.CardContent><B.EmptyState icon={B.SearchGlyph} title="No jobs match" description="Try a job number." actions={<B.Button>Clear search</B.Button>} /></B.CardContent></B.Card>`, { theme });
      const tile = page.locator(".basalt-empty-state-tile");
      const t = await box(tile);
      assert.deepEqual([t.width, t.height], [40, 40]);
      const paint = await css(tile, "borderTopLeftRadius", "backgroundColor", "boxShadow", "color");
      assert.equal(paint.borderTopLeftRadius, "8px");
      assert.equal(paint.backgroundColor, await fill(page, "--basalt-plate", ".basalt-card"));
      // Chromium serialises the inset keyword last ("<colour> 0px 0px 0px 1px inset").
      assert.match(paint.boxShadow, /(^|\s)0px 0px 0px 1px inset$|^inset 0px 0px 0px 1px/);
      const glyph = tile.locator("svg");
      const g = await box(glyph);
      assert.deepEqual([g.width, g.height], [20, 20]);
      assert.equal((await css(glyph, "color")).color, await token(page, "--basalt-text-secondary"));
      assert.ok(Math.abs(g.x - t.x - 10) < 0.5 && Math.abs(g.y - t.y - 10) < 0.5, "centred, space-2-5 in");
      assert.deepEqual(await axe(page), []);
      assert.deepEqual(errors, []);
    });
  }

  test("without an icon there is no tile", async () => {
    const { page } = await open(`<B.EmptyState title="Nothing yet" />`);
    assert.equal(await page.locator(".basalt-empty-state-tile").count(), 0);
  });
});

describe("Item: a PanelRow's shape standing alone", () => {
  const OUTLINE = `<B.Item data-testid="i" icon={B.SearchGlyph} title="Your card on file expires in December" description="Update it before the Jan 1 renewal." actions={<B.Button size="sm" data-testid="act">Update card</B.Button>} />`;
  for (const theme of THEMES) {
    test(`outline is an in-flow panel: its level, the rim, radius 12, padded space-3 by space-4; the tile is 32 at radius 6 with a 16 glyph in secondary ink (${theme})`, async () => {
      const { page, errors } = await open(`<div style={{ width: 600 }}>${OUTLINE}</div>`, { theme });
      const item = page.getByTestId("i");
      assert.equal(await item.getAttribute("data-level"), "1");
      const paint = await css(item, "borderTopLeftRadius", "borderLeftWidth", "borderLeftColor", "backgroundColor", "paddingTop", "paddingLeft");
      assert.deepEqual([paint.borderTopLeftRadius, paint.borderLeftWidth, paint.paddingTop, paint.paddingLeft], ["12px", "1px", "12px", "16px"]);
      assert.equal(paint.borderLeftColor, await token(page, "--basalt-border-rim"));
      assert.equal(paint.backgroundColor, await fill(page, "--basalt-surface-1"));
      const tile = item.locator(".basalt-item-tile");
      const t = await box(tile);
      assert.deepEqual([t.width, t.height], [32, 32]);
      assert.equal((await css(tile, "borderTopLeftRadius")).borderTopLeftRadius, "6px");
      const g = await box(tile.locator("svg"));
      assert.deepEqual([g.width, g.height], [16, 16]);
      assert.equal((await css(tile.locator("svg"), "color")).color, await token(page, "--basalt-text-secondary"));
      const title = await css(item.locator(".basalt-item-title"), "fontSize", "fontWeight");
      assert.deepEqual([title.fontSize, title.fontWeight], ["14px", "500"]);
      const description = await css(item.locator(".basalt-item-description"), "fontSize", "color");
      assert.equal(description.fontSize, "13px");
      assert.equal(description.color, await token(page, "--basalt-text-secondary"));
      assert.deepEqual(await axe(page), []);
      assert.deepEqual(errors, []);
    });
  }

  test("from 480 of its width the action sits at the end on the words' line; under 480 it is a line of its own under the words, on their start edge", async () => {
    const { page } = await open(`<div data-testid="w" style={{ width: 600 }}>${OUTLINE}</div>`);
    let [words, act] = [await box(page.locator(".basalt-item-words")), await box(page.getByTestId("act"))];
    assert.ok(act.x > words.right, "at the end");
    assert.ok(act.y < words.bottom, "on the words' line");
    await page.getByTestId("w").evaluate((el) => { el.style.width = "360px"; });
    await settle(page);
    [words, act] = [await box(page.locator(".basalt-item-words")), await box(page.getByTestId("act"))];
    assert.ok(act.y >= words.bottom + 8 - 0.5, "under the words, space-2 below");
    assert.ok(Math.abs(act.x - words.x) < 0.5, "on the words' start edge");
  });

  test("muted is the level plate with no edge to see", async () => {
    const { page } = await open(`<div style={{ width: 600 }}><B.Item data-testid="i" variant="muted" media={<B.Avatar name="Rosa Delgado" />} title="Rosa Delgado" description="Bench lead" /></div>`, { theme: "dark" });
    const item = page.getByTestId("i");
    assert.equal(await item.getAttribute("data-level"), null);
    const paint = await css(item, "backgroundColor", "borderLeftColor");
    assert.equal(paint.backgroundColor, await fill(page, "--basalt-plate"));
    assert.equal(paint.borderLeftColor, "rgba(0, 0, 0, 0)");
  });

  for (const theme of THEMES) {
    test(`a linked item is one link: the chevron at its end, a hover wash over its fill, the ring at +2 (${theme})`, async () => {
      const { page, errors } = await open(`<div style={{ width: 600 }}><B.Item data-testid="i" href="#book" icon={B.SearchGlyph} title="Booking page" description="example.test/book" /></div>`, { theme });
      const link = page.getByRole("link", { name: /Booking page/ });
      assert.equal(await link.count(), 1);
      const chevron = page.locator(".basalt-item-chevron");
      const [c, i] = [await box(chevron), await box(page.getByTestId("i"))];
      assert.ok(Math.abs(i.right - 1 - 16 - c.right) < 0.5, "at the end, inside the padding");
      const rest = (await css(link, "backgroundColor")).backgroundColor;
      await link.hover();
      await settle(page);
      assert.notEqual((await css(link, "backgroundColor")).backgroundColor, rest, "the hover wash");
      await page.mouse.move(0, 0);
      await page.keyboard.press("Tab");
      const ring = await css(link, "outlineStyle", "outlineWidth", "outlineOffset");
      assert.deepEqual([ring.outlineStyle, ring.outlineWidth, ring.outlineOffset], ["solid", "2px", "2px"]);
      assert.deepEqual(await axe(page), []);
      assert.deepEqual(errors, []);
    });
  }

  test("a linked item that opens a new tab says so and is safe", async () => {
    const { page } = await open(`<B.Item href="https://example.test" target="_blank" title="Booking page" />`);
    const link = page.getByRole("link");
    assert.match(await link.getAttribute("rel"), /noopener/);
    assert.match((await link.textContent()) ?? "", /opens in a new tab/);
  });

  test("in forced colours both forms draw a CanvasText edge", async () => {
    const { page } = await open(`<div style={{ width: 600 }}><B.Item data-testid="a" title="Outline" /><B.Item data-testid="b" variant="muted" title="Muted" /></div>`, { forcedColors: "active" });
    const edge = await system(page, "CanvasText");
    assert.equal((await css(page.getByTestId("a"), "borderLeftColor")).borderLeftColor, edge);
    assert.equal((await css(page.getByTestId("b"), "borderLeftColor")).borderLeftColor, edge);
  });
});
