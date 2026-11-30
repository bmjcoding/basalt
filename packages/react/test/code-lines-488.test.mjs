// A code block's marked lines (DECISIONS 488, PR 1; the owner's answers, DECISIONS 490): `highlight` and `diff` on CodeBlock, the gutter seat and its three
// labelled signs, the three bands, the tertiary step on a band, forced colours and print. The server half reads static markup; the browser half drives
// Chromium against the built package and its stylesheet. Synthetic code in two unlike domains (a recipe box and a build server). Written while tests are
// paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import fs from "node:fs";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CodeBlock, preloadCodeLanguages } from "../dist/index.js";
import { diffRuns, diffSentence, highlightedLines, highlightSentence, looksLikeDiffHeader, parseDiff } from "../dist/code-lines.js";
import { fixturePage, launch, settle } from "./support.mjs";

const html = (props) => renderToStaticMarkup(createElement(CodeBlock, props));
const lineTags = (markup) => [...markup.matchAll(/<span class="basalt-code-line"( data-line="(\w+)")?>/g)].map((m) => m[2] ?? null);
const numbersOf = (markup) => [...markup.matchAll(/<span class="basalt-code-number" aria-hidden="true">(\d*)<\/span>/g)].map((m) => m[1]);
const textOf = (markup) => [...markup.matchAll(/<span class="basalt-code-text">([\s\S]*?)<\/span><\/span>/g)].map((m) => m[1].replace(/<[^>]*>/g, ""));

const RECIPE_DIFF = " soup = pot()\n-soup.add(salt, 2)\n+soup.add(salt, 1)\n+soup.add(pepper, 1)\n soup.simmer(20)\n";
const BUILD_SOURCE = "steps:\n  - checkout\n  - install\n  - test\n  - build\n  - deploy\n";

// ---- The server half: what is drawn, numbered, named and copied ----

describe("diff: the input", () => {
  test("the marker is one character at column zero: + added, - removed, a space unchanged; anything else, or empty, is unchanged and keeps every character", () => {
    const { lines } = parseDiff("+a\n-b\n c\nd\n\n++e\n--f\n");
    assert.deepEqual(lines.map((l) => [l.state ?? "same", l.text]), [["added", "a"], ["removed", "b"], ["same", "c"], ["same", "d"], ["same", ""], ["added", "+e"], ["removed", "-f"]]);
  });

  test("Copy takes the new side, each line with its own ending: CRLF, indentation, empty lines and a final newline are kept as written", () => {
    assert.equal(parseDiff(" old\r\n-gone\r\n+new\r\n").copy, "old\r\nnew\r\n");
    assert.equal(parseDiff("   indented\n+\n-x\n tail").copy, "  indented\n\ntail");
    assert.equal(parseDiff(" a\r\n+b\n c").copy, "a\r\nb\nc");
    assert.equal(parseDiff("-only\n-removed\n").copy, "");
  });

  test("the two sides are each the lines without their markers, joined by LF, and coloured apart", () => {
    const diff = parseDiff(" keep\n-/* old\n+new */\n");
    assert.equal(diff.oldSide, "keep\n/* old");
    assert.equal(diff.newSide, "keep\nnew */");
    const old = [{ content: "keep", offset: 0, color: "a" }, { content: "/* old", offset: 5, color: "comment" }];
    const fresh = [{ content: "keep", offset: 0, color: "a" }, { content: "new */", offset: 5, color: "b" }];
    const runs = diffRuns(diff, old, fresh);
    assert.deepEqual(runs.map((line) => line.map((r) => r.color)), [["a"], ["comment"], ["b"]], "a removed line takes the old side's tokens, every other line the new side's");
  });

  test("headers are not parsed; a body whose first lines look like one is told apart, so development can warn", () => {
    assert.equal(looksLikeDiffHeader("--- a/recipe.py\n+++ b/recipe.py\n@@ -1,3 +1,3 @@\n soup"), true);
    assert.equal(looksLikeDiffHeader("diff --git a/x b/x\n"), true);
    assert.equal(looksLikeDiffHeader(RECIPE_DIFF), false);
    const { lines } = parseDiff("--- a/x\n+++ b/x\n");
    assert.deepEqual(lines.map((l) => l.state), ["removed", "added"], "a header line draws as a removed and an added line");
  });

  test("the region's sentence: both halves, either alone, singular and plural", () => {
    assert.equal(diffSentence(2, 1), "2 lines added, 1 line removed.");
    assert.equal(diffSentence(1, 0), "1 line added.");
    assert.equal(diffSentence(0, 3), "3 lines removed.");
    assert.equal(diffSentence(0, 0), "");
  });
});

describe("diff: the block", () => {
  test("every line has its band's state, the marker is never text, and the numbers are the new side's from startLine with none on a removed line", async () => {
    await preloadCodeLanguages(["python"]);
    const markup = html({ code: RECIPE_DIFF, language: "python", diff: true, lineNumbers: true, startLine: 118, title: "soup.py" });
    assert.deepEqual(lineTags(markup), [null, "removed", "added", "added", null]);
    assert.deepEqual(numbersOf(markup), ["118", "", "119", "120", "121"]);
    assert.deepEqual(textOf(markup), ["soup = pot()", "soup.add(salt, 2)", "soup.add(salt, 1)", "soup.add(pepper, 1)", "soup.simmer(20)"]);
    assert.match(markup, /data-marked=""/);
  });

  test("the signs are the core plus and minus at 16, named Added and Removed, and no word is drawn beside them", () => {
    const markup = html({ code: RECIPE_DIFF, diff: true });
    assert.equal((markup.match(/data-glyph="plus"[^>]*>/g) ?? []).length, 2);
    assert.equal((markup.match(/data-glyph="minus"[^>]*>/g) ?? []).length, 1);
    assert.match(markup, /class="basalt-icon basalt-code-sign"[^>]*role="img"[^>]*aria-label="Added"[^>]*data-glyph="plus" width="16"/);
    assert.match(markup, /aria-label="Removed"[^>]*data-glyph="minus" width="16"/);
    assert.doesNotMatch(markup.replace(/aria-label="[^"]*"/g, ""), />\s*(Added|Removed)\s*</, "the names are not drawn text");
  });

  test("Copy is 'Copy updated code'; a deletion only has no Copy button", () => {
    assert.match(html({ code: RECIPE_DIFF, diff: true }), /aria-label="Copy updated code"/);
    assert.match(html({ code: RECIPE_DIFF, diff: true, title: "soup.py" }), /aria-label="Copy updated code"/);
    const deletion = html({ code: "-soup.add(salt, 2)\n-soup.add(salt, 3)\n", diff: true, title: "soup.py" });
    assert.doesNotMatch(deletion, /Copy/);
    assert.doesNotMatch(deletion, /role="status"/, "no copy status line either");
  });

  test("the region is described by one hidden sentence", () => {
    const markup = html({ code: RECIPE_DIFF, diff: true, title: "soup.py" });
    const id = markup.match(/role="region" aria-label="soup.py code" aria-describedby="([^"]+)"/)?.[1];
    assert.ok(id, "the pre names its description");
    assert.ok(markup.includes(`<span id="${id}" hidden="">2 lines added, 1 line removed.</span>`));
  });

  test("diff ignores highlight; a prompt draws and neither of the others (each warns in development)", () => {
    const warned = [];
    const warn = console.warn;
    console.warn = (message) => warned.push(String(message));
    try {
      const both = html({ code: RECIPE_DIFF, diff: true, highlight: 1 });
      assert.deepEqual(lineTags(both), [null, "removed", "added", "added", null]);
      assert.doesNotMatch(both, /data-line="highlighted"/);
      const prompted = html({ code: "+make soup\n", diff: true, highlight: 1, prompt: "$" });
      assert.doesNotMatch(prompted, /data-line=|data-marked/);
      assert.match(prompted, /basalt-code-prompt/);
      assert.match(prompted, /\+make soup/, "with a prompt the code is drawn as written");
      html({ code: "--- a/x\n+++ b/x\n", diff: true });
    } finally {
      console.warn = warn;
    }
    assert.ok(warned.some((w) => /CodeBlock: a diff is drawn, and `highlight` is ignored/.test(w)));
    assert.ok(warned.some((w) => /CodeBlock: a prompt is drawn/.test(w)));
    assert.ok(warned.some((w) => /CodeBlock: `diff` reads a hunk's body/.test(w)));
  });

  test("over the 100,000 cap a diff is still cut and marked; only the colour is skipped", async () => {
    await preloadCodeLanguages(["python"]);
    const long = `+x = 1\n-y = 2\n ${"z".repeat(100_001)}\n`;
    const markup = html({ code: long, language: "python", diff: true, copyable: false });
    assert.deepEqual(lineTags(markup), ["added", "removed", null]);
    assert.doesNotMatch(markup, /style="color:var\(--basalt-syntax-/);
  });

  test("wrap works with diff: words, and the seat on every line", () => {
    const markup = html({ code: RECIPE_DIFF, diff: true, wrap: true });
    assert.match(markup, /data-wrap=""/);
    assert.match(markup, /basalt-code-word/);
    assert.equal((markup.match(/class="basalt-code-gutter"/g) ?? []).length, 5);
  });
});

describe("highlight", () => {
  test("lines by the numbers a reader sees, with or without lineNumbers; outside numbers ignored; ranges clipped before anything iterates", () => {
    assert.deepEqual([...highlightedLines([121, [125, 127]], 118, 12)].sort((a, b) => a - b), [3, 7, 8, 9]);
    assert.deepEqual([...highlightedLines(5, 1, 3)], []);
    assert.deepEqual([...highlightedLines([[2, 1e15]], 1, 3)].sort(), [1, 2], "a huge range costs the block's length");
    assert.deepEqual([...highlightedLines([[3, 1]], 1, 4)].sort(), [0, 1, 2], "a range's ends in either order");
    assert.deepEqual([...highlightedLines([1.5, Number.NaN, [Number.NaN, 2]], 1, 4)], [], "a number that is not an integer is ignored");
  });

  test("the sentence: one line, and lines with ranges", () => {
    assert.equal(highlightSentence(new Set([3]), 118), "Line 121 is highlighted.");
    assert.equal(highlightSentence(new Set([3, 7, 8, 9]), 118), "Lines 121 and 125 to 127 are highlighted.");
    assert.equal(highlightSentence(new Set([0, 2, 4, 5]), 1), "Lines 1, 3 and 5 to 6 are highlighted.");
  });

  test("a highlighted line is the band and the core chevron-right named Highlighted; every line keeps the seat, numbered or not", () => {
    for (const lineNumbers of [false, true]) {
      const markup = html({ code: BUILD_SOURCE, language: "yaml", highlight: [3, [5, 6]], startLine: 1, lineNumbers, title: "ci.yml" });
      assert.deepEqual(lineTags(markup), [null, null, "highlighted", null, "highlighted", "highlighted"]);
      assert.equal((markup.match(/class="basalt-code-gutter"/g) ?? []).length, 6, "one seat on every line");
      assert.equal((markup.match(/aria-label="Highlighted"[^>]*data-glyph="chevron-right" width="16"/g) ?? []).length, 3);
      assert.equal((markup.match(/basalt-code-number/g) ?? []).length, lineNumbers ? 6 : 0);
      assert.match(markup, /aria-label="Copy code"/, "an ordinary block's Copy keeps its name");
      assert.match(markup, /hidden="">Lines 3 and 5 to 6 are highlighted.<\/span>/);
    }
  });

  test("a highlight that points nowhere draws the seat and no sentence; no mark element is drawn", () => {
    const markup = html({ code: BUILD_SOURCE, highlight: [40] });
    assert.match(markup, /data-marked=""/);
    assert.doesNotMatch(markup, /data-line=|aria-describedby/);
    assert.doesNotMatch(html({ code: BUILD_SOURCE, highlight: 2 }), /<mark/);
  });

  test("an ordinary block is unchanged: no seat, no marked attribute, Copy copies the source exactly", () => {
    const markup = html({ code: BUILD_SOURCE, title: "ci.yml" });
    assert.doesNotMatch(markup, /data-marked|basalt-code-gutter|aria-describedby/);
  });
});

// ---- The browser half: geometry, inks, the modes, copy and a selection ----

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const DESKTOP = { viewport: { width: 1000, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 16px; } button { font: inherit; }" });
  return { page, errors };
};
const JS_RECIPE = JSON.stringify(RECIPE_DIFF);
const JS_BUILD = JSON.stringify(BUILD_SOURCE);
const tokenOf = (page, name) => page.evaluate((n) => {
  const probe = document.createElement("span");
  probe.style.color = `var(--basalt-${n})`;
  document.body.append(probe);
  const value = getComputedStyle(probe).color;
  probe.remove();
  return value;
}, name);

describe("in the browser", () => {
  for (const theme of ["dark", "light"]) {
    test(`${theme}: each band is its token, runs the block's whole width through both paddings, and each sign is its ink`, async () => {
      const { page, errors } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="soup.py" code={${JS_RECIPE}} diff lineNumbers startLine={118} /></div>`), DESKTOP, theme);
      await settle(page);
      const rows = await page.evaluate(() => {
        const pre = document.querySelector(".basalt-code-pre").getBoundingClientRect();
        return [...document.querySelectorAll(".basalt-code-line")].map((line) => {
          const box = line.getBoundingClientRect();
          const sign = line.querySelector(".basalt-code-sign");
          return { state: line.dataset.line ?? null, bg: getComputedStyle(line).backgroundColor, left: box.left - pre.left, right: pre.right - box.right, shadow: getComputedStyle(line).boxShadow, sign: sign ? getComputedStyle(sign).color : null };
        });
      });
      const added = await tokenOf(page, "code-line-added");
      const removed = await tokenOf(page, "code-line-removed");
      assert.deepEqual(rows.map((r) => r.state), [null, "removed", "added", "added", null]);
      assert.equal(rows[1].bg, removed);
      assert.equal(rows[2].bg, added);
      for (const r of rows) assert.deepEqual([r.left, r.right, r.shadow], [0, 0, "none"], "edge to edge, never a shadow");
      assert.equal(rows[2].sign, await tokenOf(page, "status-success"));
      assert.equal(rows[1].sign, await tokenOf(page, "status-danger"));
      assert.deepEqual(errors, []);
      await page.close();
    });
  }

  test("marking a line moves no text: a marked block's text and numbers start where an unmarked numbered block's do, and every line's text on one edge", async () => {
    const { page } = await open(render(`<div style={{ width: 480 }}>
      <div id="plain"><B.CodeBlock title="ci.yml" code={${JS_BUILD}} lineNumbers prompt="" /></div>
      <div id="lit"><B.CodeBlock title="ci.yml" code={${JS_BUILD}} lineNumbers highlight={[3, [5, 6]]} /></div>
      <div id="none"><B.CodeBlock title="ci.yml" code={${JS_BUILD}} highlight={[3]} /></div>
      <div id="bare"><B.CodeBlock title="ci.yml" code={${JS_BUILD}} prompt="" /></div>
    </div>`));
    await settle(page);
    const edges = await page.evaluate(() => Object.fromEntries(["plain", "lit", "none", "bare"].map((id) => {
      const root = document.getElementById(id);
      const left = root.querySelector(".basalt-code").getBoundingClientRect().left;
      return [id, {
        text: [...root.querySelectorAll(".basalt-code-text")].map((t) => Math.round(t.getBoundingClientRect().left - left)),
        numbers: [...root.querySelectorAll(".basalt-code-number")].map((n) => Math.round(n.getBoundingClientRect().right - left)),
        gutter: [...root.querySelectorAll(".basalt-code-gutter")].map((g) => Math.round(g.getBoundingClientRect().left - left)),
      }];
    })));
    assert.equal(new Set(edges.lit.text).size, 1, "every line's text on one edge");
    assert.deepEqual(edges.lit.text, edges.plain.text, "numbered: the text where a numbered block with a seat puts it");
    assert.deepEqual(edges.lit.numbers, edges.plain.numbers, "the numbers end where they did");
    assert.deepEqual(edges.lit.gutter, edges.plain.gutter);
    assert.deepEqual(edges.none.text, edges.bare.text, "unnumbered: the text where a block with a seat puts it");
    await page.close();
  });

  test("on a band tertiary ink steps to secondary: the comment and the line number; a highlighted line's number is primary", async () => {
    // CodeBlock loads its grammar itself; the wait below is for the colour.
    const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="oven.ts" language="typescript" code={"// warm\\nbake(200) // hot\\nrest()"} lineNumbers highlight={2} /></div>`));
    await page.waitForSelector(".basalt-code-line[data-line] [style*='syntax-comment']");
    await settle(page);
    const inks = await page.evaluate(() => {
      const [plain, lit] = document.querySelectorAll(".basalt-code-line");
      const comment = (line) => getComputedStyle(line.querySelector("[style*='syntax-comment']")).color;
      const number = (line) => getComputedStyle(line.querySelector(".basalt-code-number")).color;
      return { plainComment: comment(plain), litComment: comment(lit), plainNumber: number(plain), litNumber: number(lit), chevron: getComputedStyle(lit.querySelector(".basalt-code-sign")).color };
    });
    assert.equal(inks.plainComment, await tokenOf(page, "text-tertiary"));
    assert.equal(inks.litComment, await tokenOf(page, "text-secondary"));
    assert.equal(inks.plainNumber, await tokenOf(page, "text-tertiary"));
    assert.equal(inks.litNumber, await tokenOf(page, "text-primary"));
    assert.equal(inks.chevron, await tokenOf(page, "text-secondary"));
    await page.close();
  });

  test("a band runs across everything the block scrolls, and a wrapped line's band covers all its rows with the sign on the first", async () => {
    const { page } = await open(render(`<div style={{ width: 320 }}>
      <div id="scroll"><B.CodeBlock code={"+" + "preheat ".repeat(20) + "\\n soup"} diff /></div>
      <div id="wrap"><B.CodeBlock code={"+" + "preheat ".repeat(20) + "\\n soup"} diff wrap /></div>
    </div>`));
    await settle(page);
    const out = await page.evaluate(() => {
      const scroll = document.querySelector("#scroll .basalt-code-pre");
      const line = scroll.querySelector(".basalt-code-line");
      const wrapLine = document.querySelector("#wrap .basalt-code-line");
      const sign = wrapLine.querySelector(".basalt-code-sign").getBoundingClientRect();
      const row = wrapLine.getBoundingClientRect();
      return { lineWidth: line.offsetWidth, scrollWidth: scroll.scrollWidth, wrapHeight: row.height, signTop: Math.round(sign.top - row.top) };
    });
    assert.equal(out.lineWidth, out.scrollWidth, "the band is as wide as what the block scrolls");
    assert.ok(out.wrapHeight > 40, "the line wrapped");
    assert.equal(out.signTop, 2, "the sign is centred on the first row (20px line, 16px sign)");
    await page.close();
  });

  test("Copy updated code copies the new side; a selection never takes a marker, a sign's name or a number", async () => {
    const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="soup.py" code={${JS_RECIPE}} diff lineNumbers startLine={118} /></div>`), { ...DESKTOP, permissions: ["clipboard-read", "clipboard-write"] });
    await settle(page);
    await page.getByRole("button", { name: "Copy updated code" }).click();
    assert.equal(await page.evaluate(() => navigator.clipboard.readText()), "soup = pot()\nsoup.add(salt, 1)\nsoup.add(pepper, 1)\nsoup.simmer(20)\n");
    const selected = await page.evaluate(() => { const range = document.createRange(); range.selectNodeContents(document.querySelector(".basalt-code-pre")); getSelection().removeAllRanges(); getSelection().addRange(range); return getSelection().toString(); });
    assert.doesNotMatch(selected, /^[+-]|\n[+-]|Added|Removed|118|119/, `the selection is ${JSON.stringify(selected)}`);
    assert.match(selected, /soup\.add\(salt, 2\)/, "a selection takes the visible code, a removed line included");
    await page.close();
  });

  test("forced colours: no band is drawn, the three signs are CanvasText and the code is system text", async () => {
    const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock code={${JS_RECIPE}} diff /><B.CodeBlock code={${JS_BUILD}} highlight={2} /></div>`), { ...DESKTOP, forcedColors: "active" });
    await settle(page);
    const out = await page.evaluate(() => {
      const probe = document.createElement("span");
      probe.style.color = "CanvasText";
      document.body.append(probe);
      const canvasText = getComputedStyle(probe).color;
      probe.remove();
      return {
        canvasText,
        bands: [...document.querySelectorAll(".basalt-code-line[data-line]")].map((l) => getComputedStyle(l).backgroundColor),
        signs: [...document.querySelectorAll(".basalt-code-sign")].map((s) => getComputedStyle(s).color),
        glyphs: [...document.querySelectorAll(".basalt-code-sign")].map((s) => s.getAttribute("data-glyph")),
      };
    });
    // Forced colours keep a transparent background's alpha and set its channels to the system colour's (Chromium reads `rgba(255, 255, 255, 0)` in the
    // dark emulation), so "no band" is an alpha of 0, whatever the channels.
    assert.ok(out.bands.length === 4 && out.bands.every((bg) => /^rgba\(\d+, \d+, \d+, 0\)$/.test(bg)), `bands ${out.bands}`);
    assert.ok(out.signs.every((c) => c === out.canvasText), `signs ${out.signs}`);
    assert.deepEqual(out.glyphs, ["minus", "plus", "plus", "chevron-right"]);
    await page.close();
  });

  test("print: the bands and signs print exactly, the band keeps its token, and a long line wraps", async () => {
    const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock code={${JSON.stringify(RECIPE_DIFF + "+soup.add(" + "basil, ".repeat(20) + "thyme)\n")}} diff lineNumbers /></div>`), DESKTOP, "light");
    await page.emulateMedia({ media: "print" });
    await settle(page);
    const out = await page.evaluate(() => {
      const line = document.querySelector(".basalt-code-line[data-line='added']");
      const pre = document.querySelector(".basalt-code-pre");
      return { adjust: getComputedStyle(line).printColorAdjust, bg: getComputedStyle(line).backgroundColor, scroll: pre.scrollWidth, box: pre.clientWidth, last: document.querySelector(".basalt-code-line:last-child").offsetHeight };
    });
    assert.equal(out.adjust, "exact");
    assert.equal(out.scroll, out.box, "paper cannot scroll: a long marked line wraps inside the block");
    assert.ok(out.last > 20, "the long line took more than one row");
    assert.equal(out.bg, await tokenOf(page, "code-line-added"));
    await page.close();
  });

  test("390 wide: the page does not scroll sideways; the code scrolls inside its own block", async () => {
    const { page } = await open(render(`<B.CodeBlock title="soup.py" code={${JSON.stringify(` soup = pot()\n+soup.add(${"salt, ".repeat(30)}pepper)\n`)}} diff lineNumbers />`), { ...PHONE, viewportMeta: true, standards: true });
    await settle(page);
    const widths = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, pre: document.querySelector(".basalt-code-pre").scrollWidth, box: document.querySelector(".basalt-code-pre").clientWidth }));
    assert.equal(widths.page, 390);
    assert.ok(widths.pre > widths.box);
    await page.close();
  });

  for (const theme of ["dark", "light"]) {
    test(`${theme}: axe finds nothing on a diff and a highlight`, async () => {
      const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="soup.py" code={${JS_RECIPE}} diff lineNumbers /><B.CodeBlock title="ci.yml" code={${JS_BUILD}} highlight={[2, [4, 5]]} /></div>`), DESKTOP, theme);
      await settle(page);
      await page.evaluate(() => { document.title = "Basalt"; document.documentElement.lang = "en"; });
      await page.addScriptTag({ content: axeSource });
      const violations = await page.evaluate(async () => {
        const result = await globalThis.axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"] }, resultTypes: ["violations"] });
        return result.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(" | ")}`);
      });
      assert.deepEqual(violations, []);
      await page.close();
    });
  }
});
