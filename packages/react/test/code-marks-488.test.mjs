// A titled code block's language mark (DECISIONS 488, PR 2; the owner's answers, DECISIONS 490): which mark a block takes and never from its title, the
// seat in the first frame, the region's name, the two preloads, the manifest's clearing rule and the notice, every ink of every form at 3:1 on levels 1 to 3
// with Python's named exception, the index carrying no mark, forced colours, print, a palette's verdict, and axe. The server half reads static markup and
// the files; the browser half drives Chromium against the built package and its stylesheet. Synthetic code in two unlike domains (a tide table and a
// bakery's orders). Written while tests are paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import crypto from "node:crypto";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { after, before, describe, test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import { CodeBlock, preloadCodeLanguages, preloadLanguageMarks } from "../dist/index.js";
import { blockLanguageMark, defaultLanguageMark, languageMarkName, languageMarkNow } from "../dist/language-marks.js";
import { fixturePage, launch, settle } from "./support.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.join(here, "..");
const MANIFEST = JSON.parse(fs.readFileSync(path.join(pkg, "marks", "manifest.json"), "utf8"));
const IDS = ["typescript", "javascript", "python", "rust", "css", "html", "json", "yaml", "markdown", "react"];
const html = (props) => renderToStaticMarkup(createElement(CodeBlock, props));
const TIDES = "const high = tide.next('high');\nconsole.log(high.at);\n";
const ORDERS = "orders:\n  - rye: 2\n  - sourdough: 1\n";

// ---- Which mark: from `language` or `mark`, never from the title ----

describe("the mark a block takes", () => {
  test("section 8's table: aliases, TSX and JSX, and every language with no mark", () => {
    const table = {
      typescript: "typescript", ts: "typescript", mts: "typescript", cts: "typescript", tsx: "typescript", " TS ": "typescript",
      javascript: "javascript", js: "javascript", mjs: "javascript", cjs: "javascript", jsx: "javascript",
      python: "python", py: "python", rust: "rust", rs: "rust", css: "css", html: "html", json: "json", yaml: "yaml", yml: "yaml", markdown: "markdown", md: "markdown",
    };
    for (const [language, mark] of Object.entries(table)) assert.equal(defaultLanguageMark(language), mark, language);
    // Bash's drawing did not clear (marks/manifest.json, languageNotShipped): every shell takes the terminal glyph instead (DECISIONS 503). Go and Swift are
    // the name alone.
    for (const language of ["bash", "sh", "shell", "zsh", "shellscript", " Bash "]) assert.equal(defaultLanguageMark(language), "shell", language);
    for (const language of ["sql", "swift", "go", "golang", "kotlin", "", undefined]) assert.equal(defaultLanguageMark(language), undefined, String(language));
  });

  test("never from the title; none without a title, with mark={false}, or with a prompt unless named; a named mark wins over the language", () => {
    assert.equal(blockLanguageMark({ title: "tides.py", language: "typescript" }), "typescript", "the language, not the title's extension");
    assert.equal(blockLanguageMark({ title: "tides.ts" }), undefined, "a title alone names no language");
    assert.equal(blockLanguageMark({ language: "typescript" }), undefined, "no title, no mark");
    assert.equal(blockLanguageMark({ title: "tides.ts", language: "typescript", mark: false }), undefined);
    assert.equal(blockLanguageMark({ title: "tides.ts", language: "typescript", prompt: "$" }), undefined, "a command line is not a file");
    assert.equal(blockLanguageMark({ title: "Tide.tsx", language: "tsx", prompt: "$", mark: "react" }), "react", "a prompt takes one it names");
    assert.equal(blockLanguageMark({ title: "Tide.tsx", language: "tsx", mark: "react" }), "react");
    assert.equal(blockLanguageMark({ title: "tides.go", language: "go", mark: "golang" }), undefined, "an id outside the set draws none");
  });

  test("a mark does not need a grammar: Rust (no grammar ships) has Rust's mark, and Markdown its own", () => {
    assert.match(html({ code: "fn main() {}", language: "rust", title: "main.rs" }), /data-mark="rust"/);
    assert.match(html({ code: "# Tides", language: "md", title: "README.md" }), /data-mark="markdown"/);
  });
});

// ---- The seat, the name, the preloads ----

describe("the block", () => {
  // The markup before a mark's module arrives is also what a failed load leaves (loadLanguageMark resolves null): the seat, empty, and nothing moves.
  test("the seat is in the first frame: a 16px span before the title, hidden from assistive technology, with the palette's verdict and no forms before the module loads", () => {
    const markup = html({ code: ORDERS, language: "yaml", title: "orders.yml" });
    assert.match(markup, /<figcaption class="basalt-code-title" data-mark="yaml"><span class="basalt-code-name"><span class="basalt-code-mark" aria-hidden="true" style="--_lm:var\(--basalt-palette-lang-yaml\)"><\/span><span>orders\.yml<\/span><\/span>/);
  });

  test("the region is named with the language in words; with no mark it is as before", () => {
    assert.match(html({ code: TIDES, language: "ts", title: "tides.ts" }), /role="region" aria-label="tides\.ts, TypeScript code"/);
    assert.match(html({ code: TIDES, language: "tsx", title: "Tide.tsx", mark: "react" }), /aria-label="Tide\.tsx, React code"/);
    assert.match(html({ code: "SELECT 1;", language: "sql", title: "orders.sql" }), /aria-label="orders\.sql code"/);
    assert.match(html({ code: TIDES, language: "ts" }), /aria-label="Code"/);
    for (const id of IDS) assert.equal(languageMarkName(id), MANIFEST.languageMarks.find((m) => m.id === id).name);
  });

  test("no mark means no seat: a titled block in an unmarked language draws the title as it always has", () => {
    const markup = html({ code: "SELECT 1;", language: "sql", title: "orders.sql" });
    assert.match(markup, /<figcaption class="basalt-code-title"><span>orders\.sql<\/span>/);
    assert.doesNotMatch(markup, /basalt-code-mark|data-mark/);
    assert.doesNotMatch(html({ code: TIDES, language: "ts", title: "tides.ts", mark: false }), /basalt-code-mark/);
    assert.doesNotMatch(html({ code: "npm run tides", language: "bash", title: "terminal", prompt: "$" }), /basalt-code-mark|basalt-code-glyph/, "a prompt block takes none");
  });

  test("a shell block takes the terminal glyph (DECISIONS 503): Phosphor's TerminalWindow at 16 in the seat, hidden, never from the title, no palette line", () => {
    const markup = html({ code: "rsync -a dist/ harbour:/srv/tides", language: "bash", title: "deploy.sh" });
    assert.match(markup, /<figcaption class="basalt-code-title" data-mark="shell"><span class="basalt-code-name"><svg[^>]*width="16" height="16"[^>]*viewBox="0 0 256 256" class="basalt-icon basalt-code-glyph" aria-hidden="true"/);
    assert.doesNotMatch(markup, /basalt-code-mark|--basalt-palette-lang-shell/);
    assert.match(markup, /aria-label="deploy\.sh, Shell code"/);
    for (const language of ["sh", "zsh", "shell", "shellscript"]) assert.match(html({ code: "echo", language, title: "run" }), /basalt-code-glyph/, language);
    assert.doesNotMatch(html({ code: "echo", title: "deploy.sh" }), /basalt-code-glyph/, "never from the title");
    assert.doesNotMatch(html({ code: "echo", language: "bash", title: "deploy.sh", mark: false }), /basalt-code-glyph/);
  });

  test("preloadLanguageMarks draws a named mark in a server render, both forms in the seat; an unknown id is skipped", async () => {
    await preloadLanguageMarks(["react", "golang"]);
    assert.ok(languageMarkNow("react"));
    const markup = html({ code: TIDES, language: "tsx", title: "Tide.tsx", mark: "react" });
    assert.match(markup, /--_ml:url\(&quot;data:image\/svg\+xml,[^)]*%23087EA4/, "the light form, react.dev's brand");
    assert.match(markup, /--_md:url\(&quot;data:image\/svg\+xml,[^)]*%2358C4DC/, "the dark form, react.dev's brand-dark");
  });

  test("preloadCodeLanguages also loads each language's default mark", async () => {
    await preloadCodeLanguages(["ts", "py"]);
    assert.ok(languageMarkNow("typescript") && languageMarkNow("python"));
    assert.match(html({ code: TIDES, language: "ts", title: "tides.ts" }), /--_ml:url/);
  });

  test("development warns once for a mark outside the set, and the title stands alone", async () => {
    const warned = [];
    const warn = console.warn;
    console.warn = (m) => warned.push(String(m));
    try {
      html({ code: TIDES, title: "tides.go", mark: "golang" });
      html({ code: TIDES, title: "tides.go", mark: "golang" });
    } finally {
      console.warn = warn;
    }
    assert.equal(warned.filter((w) => /names no mark Basalt ships \("golang"\)/.test(w)).length, 1);
  });
});

// ---- The manifest, the modules and the notice ----

describe("the set", () => {
  test("section 4's clearing rule: every entry records its file and hash, its licence quoted, the owner's terms, and a sentence for every change", () => {
    assert.deepEqual(MANIFEST.languageMarks.map((m) => m.id), IDS);
    for (const m of MANIFEST.languageMarks) {
      for (const [file, hash] of Object.entries(m.sha256)) assert.equal(crypto.createHash("sha256").update(fs.readFileSync(path.join(pkg, "marks", "source", file))).digest("hex"), hash, file);
      assert.ok(m.licence.name && m.licence.url && m.licence.quotes.length, `${m.id}: the drawing's licence, quoted`);
      assert.ok(m.terms.url && m.terms.quotes.length, `${m.id}: the owner's terms, or that there are none`);
      const changed = ["light", "dark"].some((t) => m.forms[t].changes.length);
      assert.ok(!changed || m.permits.length, `${m.id}: a change with no sentence that permits it`);
    }
    assert.deepEqual(MANIFEST.languageNotShipped.map((n) => n.language), ["Go", "Swift", "Bash"]);
  });

  test("the hashes decided-measure.md recorded, and the forms the decision names", () => {
    const by = Object.fromEntries(MANIFEST.languageMarks.map((m) => [m.id, m]));
    assert.equal(by.python.sha256["lang/python/python-logo-only.svg"], "baec8662a1461c2cacc326b54d2727cb2f1ce07ba02d00f5b826d035104f649f");
    assert.equal(by.rust.sha256["lang/rust/rust-logo-single-path.svg"], "840941e53f1f3ae8acbdbf41df54f02f8da55ce6bdb08ce68c9ceb11263fe3b3");
    assert.equal(by.typescript.sha256["lang/typescript/ts-logo-128.svg"], "25e995fa85ae9ff6b5749f4ffeb21b2fe71d74e9b8d8db8eac4b9732cd9ef287");
    assert.equal(by.react.sha256["lang/react/Logo.tsx"], "7afc5c0c74bbd316f0863742793e6122ed4e5623c6e25802e1da98d0e706125b");
    // Python and TypeScript unaltered in both themes; React in react.dev's two colours; the tiles and fills of section 5.
    for (const id of ["python", "typescript"]) for (const t of ["light", "dark"]) assert.deepEqual(by[id].forms[t].changes, [], `${id} ${t}`);
    assert.deepEqual(by.react.forms.light.changes, [{ op: "jsx", color: "#087EA4" }]);
    assert.deepEqual(by.react.forms.dark.changes, [{ op: "jsx", color: "#58C4DC" }]);
    assert.deepEqual(by.css.forms.dark.changes, [{ op: "recolour", from: "#639", to: "#8150B7" }]);
    assert.equal(by.javascript.forms.light.changes[0].color, "#9A8A03");
  });

  test("one module a mark, outside the index, each with its name and both forms; the index imports no mark", async () => {
    for (const id of IDS) {
      const { languageMark } = await import(`../dist/marks/lang-${id}.js`);
      assert.equal(languageMark.name, languageMarkName(id));
      for (const form of [languageMark.onLight, languageMark.onDark]) assert.match(form, /^data:image\/svg\+xml,%3Csvg /);
    }
    // Every file the index reaches without a dynamic import: none is a mark, and none holds a mark's drawing.
    const seen = new Set();
    const visit = (file) => {
      if (seen.has(file)) return;
      seen.add(file);
      const source = fs.readFileSync(file, "utf8");
      for (const m of source.matchAll(/(?:^|[;\n])\s*(?:import|export)\s[^;]*?from\s*"(\.[^"]+)"/g)) visit(path.join(path.dirname(file), m[1]));
    };
    visit(path.join(pkg, "dist", "index.js"));
    for (const file of seen) {
      assert.ok(!/[\\/]marks[\\/]lang-/.test(file), `${file} is a mark`);
      assert.doesNotMatch(fs.readFileSync(file, "utf8"), /%233178C6|%2358C4DC|%23CB171E/i, `${file} holds a mark's drawing`);
    }
  });

  test("THIRD-PARTY-MARKS.md's Language marks part: every owner and licence, the full MIT notices for JavaScript and React, the CC BY credits for Rust and HTML5", () => {
    const notice = fs.readFileSync(path.join(pkg, "THIRD-PARTY-MARKS.md"), "utf8");
    const part = notice.slice(notice.indexOf("# Language marks"));
    assert.ok(notice.includes("# Language marks"));
    for (const m of MANIFEST.languageMarks) {
      assert.ok(part.includes(m.owner), m.owner);
      assert.ok(part.includes(m.licence.name), `${m.id}: ${m.licence.name}`);
    }
    assert.ok(part.includes("Copyright (c) 2011 Christopher Williams") && part.includes("Manuel Strehl"));
    assert.ok(part.includes("Copyright (c) Meta Platforms, Inc. and affiliates."));
    assert.equal(part.split("Permission is hereby granted, free of charge").length - 1, 2, "two MIT notices, in full");
    assert.match(part, /Rust Foundation[\s\S]*creativecommons\.org\/licenses\/by\/4\.0[\s\S]*one fill set to white/);
    assert.match(part, /HTML5 Logo by W3C[\s\S]*creativecommons\.org\/licenses\/by\/3\.0/);
    assert.match(part, /Not shipped: Go \(the title alone\), Swift \(the title alone\), Bash \(a shell block takes a terminal glyph instead, DECISIONS 503\)/);
    assert.ok(JSON.parse(fs.readFileSync(path.join(pkg, "package.json"), "utf8")).files.includes("THIRD-PARTY-MARKS.md"));
  });
});

// ---- Every ink of every form, on levels 1 to 3, in both themes ----

describe("the marks' contrast", () => {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
  const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
  const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  const ink = (spec, well) => {
    const [hex, alpha] = spec.split("@");
    if (alpha === undefined) return rgb(hex);
    const a = Number(alpha);
    return rgb(hex).map((v, i) => v * a + well[i] * (1 - a));
  };
  // Basalt's wells at levels 1 to 3 (surface-sunken, surface-well-2, surface-well-3), as the tokens build resolves them.
  const tokens = JSON.parse(fs.readFileSync(path.join(pkg, "..", "tokens", "dist", "json", "tokens.json"), "utf8"));
  const hexOf = (theme, name) => {
    const v = tokens[theme]?.[name] ?? tokens.themes?.[theme]?.[name];
    return typeof v === "string" ? v : v?.hex;
  };
  const WELLS = ["surface-sunken", "surface-well-2", "surface-well-3"];

  test("the wells are the decision's: #0A0A0A, #111111, #171717 in dark and #F5F5F5 at every level in light", () => {
    assert.deepEqual(WELLS.map((w) => hexOf("dark", w)?.toLowerCase()), ["#0a0a0a", "#111111", "#171717"]);
    assert.deepEqual(WELLS.map((w) => hexOf("light", w)?.toLowerCase()), ["#f5f5f5", "#f5f5f5", "#f5f5f5"]);
  });

  test("every ink of every form is 3:1 on every well, unrounded, except Python's named inks, each held to its figure; every form has an ink at 3:1", () => {
    const under = [];
    for (const m of MANIFEST.languageMarks) {
      for (const theme of ["light", "dark"]) {
        let best = 0;
        for (const spec of m.inks[theme]) {
          let worst = Infinity;
          for (const w of WELLS) {
            const well = rgb(hexOf(theme, w));
            worst = Math.min(worst, ratio(ink(spec, well), well));
          }
          best = Math.max(best, worst);
          if (worst < 3) under.push([m.id, theme, spec, Math.round(worst * 100) / 100]);
        }
        assert.ok(best >= 3, `${m.id} ${theme}: no ink of the form holds 3:1 on some well, so it is not in the set`);
      }
    }
    const recorded = MANIFEST.languageMarks.flatMap((m) => ["light", "dark"].flatMap((theme) => Object.entries(m.exceptions?.[theme] ?? {}).map(([spec, figure]) => [m.id, theme, spec, figure])));
    assert.deepEqual(under, recorded, "only Python's recorded inks fall under 3:1, at the figures recorded");
    assert.deepEqual([...new Set(under.map(([id]) => id))], ["python"]);
  });

  test("the figures section 5 gives: TypeScript 3.95 on dark level 3, CSS's lighter tile 3.21, YAML 3.14, JavaScript's edge 3.20, HTML 3.56 on light", () => {
    const at = (hex, well) => Math.floor(ratio(rgb(hex), rgb(well)) * 100) / 100;
    assert.equal(at("#3178C6", "#171717"), 3.95);
    assert.equal(at("#8150B7", "#171717"), 3.21);
    assert.equal(at("#CB171E", "#171717"), 3.14);
    assert.equal(at("#9A8A03", "#F5F5F5"), 3.2);
    assert.equal(at("#E34F26", "#F5F5F5"), 3.55);
    assert.equal(at("#087EA4", "#F5F5F5"), 4.25);
  });
});

// ---- The browser half: the seat, no shift, the modes, a palette ----

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const axeSource = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const DESKTOP = { viewport: { width: 1000, height: 800 } };
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; padding: 16px; } button { font: inherit; }" });
  return { page, errors };
};
const painted = (page) => page.waitForFunction(() => [...document.querySelectorAll(".basalt-code-mark")].every((m) => getComputedStyle(m).display === "none" || getComputedStyle(m).backgroundImage.startsWith("url(")));
const JS_TIDES = JSON.stringify(TIDES);

describe("in the browser", () => {
  test("the seat: 16px, space-2 before the title, centred on the title's line, the title where it is before and after the mark paints", async () => {
    const { page, errors } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="tides.ts" language="typescript" code={${JS_TIDES}} /></div>`));
    const before = await page.evaluate(() => {
      const mark = document.querySelector(".basalt-code-mark").getBoundingClientRect();
      const words = document.querySelector(".basalt-code-name > span:last-child").getBoundingClientRect();
      return { w: mark.width, h: mark.height, gap: words.left - mark.right, centre: Math.abs((mark.top + mark.bottom) / 2 - (words.top + words.bottom) / 2), x: words.left, image: getComputedStyle(document.querySelector(".basalt-code-mark")).backgroundImage };
    });
    await painted(page);
    await settle(page);
    const after = await page.evaluate(() => ({ x: document.querySelector(".basalt-code-name > span:last-child").getBoundingClientRect().left, image: getComputedStyle(document.querySelector(".basalt-code-mark")).backgroundImage }));
    assert.deepEqual([before.w, before.h, before.gap], [16, 16, 8]);
    assert.ok(before.centre <= 0.5, `centred on the line (${before.centre})`);
    assert.equal(after.x, before.x, "the title does not move when the mark paints");
    assert.match(after.image, /^url\("data:image\/svg\+xml/);
    assert.deepEqual(errors, []);
    await page.close();
  });

  for (const theme of ["dark", "light"]) {
    test(`${theme}: each block draws its theme's form; nothing is behind a mark; the head's only colour is the mark`, async () => {
      const { page } = await open(render(`<div style={{ width: 480 }}>${["typescript", "javascript", "python", "rust", "css", "html", "json", "yaml", "markdown"].map((l) => `<B.CodeBlock title="${l}" language="${l}" code="x" />`).join("")}<B.CodeBlock title="Tide.tsx" language="tsx" mark="react" code="x" /></div>`), DESKTOP, theme);
      await painted(page);
      const marks = await page.evaluate(() => [...document.querySelectorAll(".basalt-code-mark")].map((m) => ({ image: getComputedStyle(m).backgroundImage, color: getComputedStyle(m).backgroundColor, border: getComputedStyle(m).borderStyle, shadow: getComputedStyle(m).boxShadow })));
      const forms = await Promise.all(["typescript", "javascript", "python", "rust", "css", "html", "json", "yaml", "markdown", "react"].map((id) => import(`../dist/marks/lang-${id}.js`).then((m) => (theme === "light" ? m.languageMark.onLight : m.languageMark.onDark))));
      marks.forEach((m, i) => {
        assert.ok(m.image.includes(forms[i].slice(0, 120)), `mark ${i} draws its ${theme} form`);
        assert.deepEqual([m.color, m.border, m.shadow], ["rgba(0, 0, 0, 0)", "none", "none"]);
      });
      await page.close();
    });
  }

  test("forced colours: no mark and no seat; the title starts where an unmarked block's does", async () => {
    const { page } = await open(render(`<div style={{ width: 480 }}><div id="marked"><B.CodeBlock title="tides.ts" language="typescript" code={${JS_TIDES}} /></div><div id="plain"><B.CodeBlock title="tides.sql" language="sql" code={${JS_TIDES}} /></div><div id="shell"><B.CodeBlock title="deploy.sh" language="bash" code="echo" /></div></div>`), { ...DESKTOP, forcedColors: "active" });
    await settle(page);
    const out = await page.evaluate(() => {
      const left = (id) => { const root = document.getElementById(id); return root.querySelector(".basalt-code-title span:not(.basalt-code-name):not(.basalt-code-mark)").getBoundingClientRect().left - root.getBoundingClientRect().left; };
      return { display: getComputedStyle(document.querySelector(".basalt-code-mark")).display, glyph: getComputedStyle(document.querySelector("#shell .basalt-code-glyph")).display, marked: left("marked"), plain: left("plain") };
    });
    assert.equal(out.display, "none");
    assert.equal(out.glyph, "none", "the shell's glyph is not drawn either");
    assert.equal(out.marked, out.plain);
    await page.close();
  });

  test("print: the light form prints exactly, from a dark page", async () => {
    const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="tides.ts" language="typescript" code={${JS_TIDES}} /><B.CodeBlock title="Cargo.toml" language="rust" code="x" /></div>`), DESKTOP, "dark");
    await painted(page);
    await page.emulateMedia({ media: "print" });
    const out = await page.evaluate(() => [...document.querySelectorAll(".basalt-code-mark")].map((m) => ({ adjust: getComputedStyle(m).printColorAdjust, image: getComputedStyle(m).backgroundImage })));
    const rust = (await import("../dist/marks/lang-rust.js")).languageMark;
    assert.ok(out.every((m) => m.adjust === "exact"));
    assert.ok(out[1].image.includes(rust.onLight.slice(0, 200)) && !out[1].image.includes("FFFFFF"), "Rust prints black, its light form");
    await page.close();
  });

  test("more contrast changes nothing: the same form, the same seat", async () => {
    const shot = async (contrast) => {
      const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="tides.ts" language="typescript" code={${JS_TIDES}} /></div>`), { ...DESKTOP, contrast });
      await painted(page);
      const out = await page.evaluate(() => { const m = document.querySelector(".basalt-code-mark"); const r = m.getBoundingClientRect(); return [getComputedStyle(m).backgroundImage, r.left, r.top, r.width]; });
      await page.close();
      return out;
    };
    assert.deepEqual(await shot("more"), await shot("no-preference"));
  });

  test("under a palette: its verdict draws or hides each mark; a palette block with no line draws none; Basalt's own block inside one draws all", async () => {
    const { page } = await open(render(`<div style={{ width: 480 }}>
      <div id="basalt"><B.CodeBlock title="tides.py" language="python" code="x" /></div>
      <div id="old" data-palette="old"><B.CodeBlock title="tides.py" language="python" code="x" /></div>
      <div id="new" data-palette="new" style={{ "--basalt-palette-lang-python": "none", "--basalt-palette-lang-rust": "block" }}><B.CodeBlock title="tides.py" language="python" code="x" /><B.CodeBlock title="main.rs" language="rust" code="x" /></div>
      <div data-palette="old"><div id="inner" data-palette="basalt" style={{ "--basalt-palette-lang-python": "initial" }}><B.CodeBlock title="tides.py" language="python" code="x" /></div></div>
    </div>`));
    await settle(page);
    const shown = await page.evaluate(() => Object.fromEntries(["basalt", "old", "new", "inner"].map((id) => [id, [...document.querySelectorAll(`#${id} .basalt-code-mark`)].map((m) => getComputedStyle(m).display)])));
    assert.deepEqual(shown, { basalt: ["block"], old: ["none"], new: ["none", "block"], inner: ["block"] });
    await page.close();
  });

  test("390 wide: a long title wraps beside its mark, the mark keeps 16px and the page does not scroll sideways", async () => {
    const { page } = await open(render(`<B.CodeBlock title="packages/harbour/tides/src/forecast/high-water-table.generated.ts" language="ts" code={${JS_TIDES}} />`), { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true, standards: true });
    await settle(page);
    const out = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, mark: document.querySelector(".basalt-code-mark").getBoundingClientRect().width }));
    assert.deepEqual(out, { page: 390, mark: 16 });
    await page.close();
  });

  for (const theme of ["dark", "light"]) {
    test(`${theme}: axe finds nothing on marked blocks`, async () => {
      const { page } = await open(render(`<div style={{ width: 480 }}><B.CodeBlock title="tides.ts" language="ts" code={${JS_TIDES}} /><B.CodeBlock title="orders.yml" language="yaml" code={${JSON.stringify(ORDERS)}} lineNumbers highlight={2} /></div>`), DESKTOP, theme);
      await painted(page);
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

describe("the shell's glyph in the browser (DECISIONS 503)", () => {
  for (const theme of ["dark", "light"]) {
    test(`${theme}: 16px in the mark's seat, space-2 before the title, secondary ink; drawn under any palette and in print`, async () => {
      const { page } = await open(render(`<div style={{ width: 480 }}><div id="ts"><B.CodeBlock title="tides.ts" language="ts" code="x" /></div><div id="sh" data-palette="old"><B.CodeBlock title="deploy.sh" language="bash" code="echo" /></div></div>`), DESKTOP, theme);
      await settle(page);
      const seat = (id) => page.evaluate((i) => {
        const root = document.getElementById(i);
        const seatEl = root.querySelector(".basalt-code-mark, .basalt-code-glyph").getBoundingClientRect();
        const words = root.querySelector(".basalt-code-name > span:last-child").getBoundingClientRect();
        return { x: seatEl.left - root.getBoundingClientRect().left, w: seatEl.width, h: seatEl.height, gap: words.left - seatEl.right };
      }, id);
      assert.deepEqual(await seat("sh"), await seat("ts"), "the same seat as a mark");
      const ink = await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-code-glyph")).color);
      const probe = await page.evaluate(() => { const p = document.createElement("span"); p.style.color = "var(--basalt-text-secondary)"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; });
      assert.equal(ink, probe);
      await page.emulateMedia({ media: "print" });
      assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-code-glyph")).display), "block", "under a palette and in print");
      await page.close();
    });
  }
});
