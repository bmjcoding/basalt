// Builds the Basalt HTML skill (.agent/skills/basalt-html/) from its sources in tools/html-skill/src/:
//
//   compose.mjs               src/compose.mjs, copied: the tool an agent runs to make a page from a body fragment
//   parts/manifest.json       src/modules.json: which module a page gets for which class, attribute or tag; and `mono`, generated from the
//                             assembled parts (monoManifest): what on a page draws Geist Mono
//   parts/core.css            the generated Basalt tokens (both themes) + src/core.css, minified
//   parts/core.js             src/core.js, minified
//   parts/<module>.css|js     src/modules/<module>.css|js, minified; compose.mjs adds the ones a page uses
//   parts/accent.css          the accent module: packages/tokens/dist/css/accents.css (the generated accent classes), minified; a page gets
//                             it only when its markup sets data-accent. The one reader of --basalt-accent-ink is status.css.
//   parts/art.css             the chart, art, aspect and stage-headroom tokens, taken out of core.css; a page gets it only when its body names one of them
//   parts/type-layout.css     the display type, section gap and display measure tokens (taken out of core.css) and src/modules/type-layout.css
//   parts/icons.json          the Phosphor icons in src/icons.json (Bold paths: the skill draws Bold at every size) and Phosphor's MIT notice
//   parts/usage/<name>.md     src/usage/<name>.md, copied as prose: what `compose.mjs --usage <name>` prints. One for the core and one per
//                             module; a module without a usage file, or a usage file without a module, fails the build.
//   parts/geist-sans.css      Geist as a data URI, with the OFL notice; compose.mjs inlines it into every page with fonts
//   parts/geist-mono.css      Geist Mono as a data URI; compose.mjs inlines it only when the page can draw mono (manifest.mono, below)
//   examples/*.body.html      src/examples/*.body.html, copied: the example bodies for compose.mjs
//
//   node tools/html-skill/build.mjs                  write the files (committed; a test fails if they drift)
//   node tools/html-skill/build.mjs --out <dir>      write somewhere else
//
// Run `npm run build` first: the tokens CSS comes from packages/tokens/dist. SKILL.md is written by hand (its index of modules is what
// `compose.mjs --usage` with no name prints).
// Minified with esbuild (a dev dependency, in the root package.json); legal comments (/*!) are kept.

import { spawnSync } from "node:child_process";
import fs from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as esbuild from "esbuild";
// The one stripping function (cimip-gaps-3 T10, DECISIONS 422, section 10): the tokens build asserts with it, and every plain part is written through it.
import { stripPaletteHooks } from "@srasyndicate/basalt-tokens/palettes";

import { GLYPHS, NAMES, knockOf, loopsOf, slots } from "../../packages/react/glyphs/source.mjs";
import { iconData } from "./icons.mjs";
import { MAIN_PALETTE_SELECTORS, assertPaletteSelectors } from "../../scripts/palette-selectors.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.resolve(here, "..", "..");
const srcDir = path.join(here, "src");
const src = (name) => fs.readFileSync(path.join(srcDir, name), "utf8");
export const skillDir = path.join(repo, ".agent", "skills", "basalt-html");
const require = createRequire(import.meta.url);

// Every in-flow panel shares one set of level rules. The selector is written once here.
const PANEL = ":is(.panel, .card, .callout, .code, .table-wrap)";

function tokensFile(name) {
  let file;
  try {
    file = require.resolve(`@srasyndicate/basalt-tokens/${name}`);
  } catch {
    throw new Error(`html-skill: can't find the tokens ${name}; run \`npm run build\` first`);
  }
  if (!fs.existsSync(file)) throw new Error("html-skill: packages/tokens/dist is missing; run `npm run build` first");
  return fs.readFileSync(file, "utf8").trim();
}
// The token CSS's print block (DECISIONS 306, 1.7) is React's: the skill keeps its own beforeprint switch to the light theme (core.js), so a page does not
// carry the light set twice. Unifying the two is backlog.
const tokensCss = () => tokensFile("tokens.css").replace(/\/\* Print \(DECISIONS 306[\s\S]*?\*\/\n@media print \{[\s\S]*?\n\}(\n|$)/, "");
/** The token sheet a plain page carries: every palette hook taken off (T10), so a page composed without palettes is the page before them, byte for byte. */
const plainTokensCss = () => stripPaletteHooks(tokensCss());

/**
 * The generated tokens declare every alias again in the dark `prefers-color-scheme` block, because a nested
 * `[data-theme="dark"]` scope must re-resolve them. That block only ever applies to the root element, which has
 * already declared the same alias in the light block, so a declaration the two blocks share word for word is dropped
 * from it. Nothing else in the tokens changes.
 */
function dedupeSystemDark(css) {
  const light = css.match(/:root, \[data-theme="light"\], \.light \{([^}]*)\}/)?.[1];
  if (!light) throw new Error("html-skill: the light token block moved; update dedupeSystemDark");
  const lines = new Set(light.split("\n").map((l) => l.trim()).filter(Boolean));
  return css.replace(/(@media \(prefers-color-scheme: dark\) \{\s*:root:not\(\[data-theme="light"\]\):not\(\.light\) \{)([^}]*)(\})/, (_, open, body, close) =>
    open + body.split("\n").filter((l) => !lines.has(l.trim())).join("\n") + close);
}

/**
 * The token groups only some pages name: the chart roles and lengths, the art colours and the stage's headroom, and the aspect ratios. They
 * are not in every page's core (the core is capped, DECISIONS 79); they are the `art` module, which a page gets when its body names one of
 * them (a `var(--basalt-art-tone-2)` in its own `<style>` is enough). The same declarations, in the same blocks, so a nested theme root still
 * resolves them.
 */
const MODULE_TOKEN = /^--basalt-(?:chart-|size-chart-|art-|aspect-|size-stage-headroom\b)/;

/** The tokens CSS with each block's declarations kept where `keep(name)` is true; a block left with none is dropped, and so is a media rule left empty. */
function filterTokens(css, keep) {
  const kept = css.replace(/\{([^{}]*)\}/g, (_, body) => {
    const lines = body.split("\n").filter((line) => { const name = line.trim().match(/^(--[\w-]+):/)?.[1]; return name ? keep(name) : keep.keepsOther; });
    return lines.some((line) => line.trim()) ? `{${lines.join("\n")}}` : "{}";
  });
  return kept.replace(/[^{}]*\{\}/g, "").replace(/@media[^{}]*\{\s*\}/g, "").replace(/\n{3,}/g, "\n\n");
}
/**
 * The display type, section gap and display measure tokens (DECISIONS 137) the same way: they are the `type-layout` module's, taken out of the core, and a page
 * gets them when its body uses one of that module's classes or names one of them.
 */
const TYPE_LAYOUT_TOKEN = /^--basalt-(?:text-(?:6xl|7xl|hero-narrow|display-narrow)-|space-32\b|size-section-gap|size-display-measure\b)/;
/** The link rows' row size (DECISIONS 152), the same way: the `link-rows` module's, out of the core, which has no room for a token only some pages use. */
const LINK_ROWS_TOKEN = /^--basalt-size-row\b/;
/** The diagram roles and lengths (DECISIONS 281), the same way: the `diagram` module's, out of the core. */
const DIAGRAM_TOKEN = /^--basalt-(?:diagram-|size-diagram-)/;
/** A diagram's durations and speeds (DECISIONS 292): the `diagram-motion` module's, out of the core and out of the still diagram's. */
const DIAGRAM_MOTION_TOKEN = /^--basalt-(?:duration-diagram-|speed-)/;
/** The cut-content fade's two lengths (cimip-gaps-3 t7): only the fade module and the modules that require it read them. */
const FADE_TOKEN = /^--basalt-size-scroll-fade\b/;
const inFade = Object.assign((name) => FADE_TOKEN.test(name), { keepsOther: false });
/** The confirmation ink (DECISIONS 468): only the copy module's seat reads it (the terminal's copy requires copy), so it is the copy module's, out of the core. */
const CONFIRM_TOKEN = /^--basalt-confirm-glyph\b/;
const inCopy = Object.assign((name) => CONFIRM_TOKEN.test(name), { keepsOther: false });
const inCore = Object.assign((name) => !MODULE_TOKEN.test(name) && !TYPE_LAYOUT_TOKEN.test(name) && !LINK_ROWS_TOKEN.test(name) && !DIAGRAM_TOKEN.test(name) && !DIAGRAM_MOTION_TOKEN.test(name) && !FADE_TOKEN.test(name) && !CONFIRM_TOKEN.test(name), { keepsOther: true });
const inDiagramMotion = Object.assign((name) => DIAGRAM_MOTION_TOKEN.test(name), { keepsOther: false });
const inDiagram = Object.assign((name) => DIAGRAM_TOKEN.test(name), { keepsOther: false });
const inLinkRows = Object.assign((name) => LINK_ROWS_TOKEN.test(name), { keepsOther: false });
/** The heatmap's four levels (cimip-gaps-3 T2): the skill draws no heatmap ("What the HTML skill does not draw"), so no page carries them. */
const HEAT_TOKEN = /^--basalt-chart-heat-/;
const inArt = Object.assign((name) => MODULE_TOKEN.test(name) && !HEAT_TOKEN.test(name), { keepsOther: false });
const inTypeLayout = Object.assign((name) => TYPE_LAYOUT_TOKEN.test(name), { keepsOther: false });

function findPackage(name) {
  for (let dir = here; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const candidate = path.join(dir, "node_modules", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) return candidate;
  }
  throw new Error(`html-skill: can't find ${name}; run npm install`);
}

/** A package's licence file as a legal comment (/*!, which a minifier keeps): a line saying what it covers, then the package's own text, whole. */
const licenceComment = (file, covers) => `/*! ${covers}\n${fs.readFileSync(file, "utf8").trim().replaceAll("*/", "* /")}\n*/`;

/**
 * The two @font-face rules as data URIs, with the SIL OFL 1.1 text in full, as two parts (micro-details m8, X8): `sans` (the header, the notice and the
 * Geist face) goes on every page with fonts; `mono` (the Geist Mono face) only on a page that can draw it. The notice in the sans part covers mono,
 * because mono never ships without sans. The two, trimmed and joined by a line break, are the one geist.css the skill shipped before the split.
 */
function geistFonts() {
  const dir = path.join(findPackage("geist"), "dist", "fonts");
  const uri = (sub, file) => `data:font/woff2;base64,${fs.readFileSync(path.join(dir, sub, file)).toString("base64")}`;
  return {
    sans: [
      "/* Geist Sans and Geist Mono, variable fonts, inlined as data URIs. Built by tools/html-skill/build.mjs; do not edit. */",
      licenceComment(path.join(findPackage("geist"), "LICENSE.txt"), "Geist Sans and Geist Mono:"),
      `@font-face { font-family: "Geist"; src: url("${uri("geist-sans", "Geist-Variable.woff2")}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }`,
    ].join("\n"),
    mono: `@font-face { font-family: "Geist Mono"; src: url("${uri("geist-mono", "GeistMono-Variable.woff2")}") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }`,
  };
}

/**
 * Whether CSS or JS names the mono family: the token and the core's two mono type roles (custom properties, so in their own case), or the face's own name (a
 * family name, so in any case).
 */
const namesMono = (text) => /--basalt-font-family-mono|--bh-xs-mono|--bh-sm-mono/.test(text) || /geist\s+mono/i.test(text);
/**
 * The style rules of a stylesheet (minified or not) as [{ selectors: [the selector of each enclosing style rule, outermost first], body: its own declarations }];
 * an at-rule's block (@layer, @media, @supports, @container) is walked into and adds no selector. Comments and strings are skipped. This reads the skill's own
 * parts, not any CSS: it is not a CSS parser.
 */
function cssRules(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, " ");
  const rules = [];
  const stack = []; // { selector: string | null, body: string }
  let prelude = "";
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < text.length && text[j] !== c) j += text[j] === "\\" ? 2 : 1;
      prelude += text.slice(i, j + 1);
      i = j;
    } else if (c === "{") {
      const head = prelude.trim();
      // The declarations before a nested rule belong to the enclosing block, not to the nested rule's selector.
      const cut = head.lastIndexOf(";");
      if (stack.length && cut >= 0) stack[stack.length - 1].body += head.slice(0, cut + 1);
      const own = head.slice(cut + 1).trim();
      stack.push({ selector: own.startsWith("@") ? null : own, body: "" });
      prelude = "";
    } else if (c === "}") {
      const frame = stack.pop();
      if (!frame) { prelude = ""; continue; }
      frame.body += prelude;
      prelude = "";
      if (frame.selector !== null) rules.push({ selectors: [...stack.filter((f) => f.selector !== null).map((f) => f.selector), frame.selector], body: frame.body });
    } else prelude += c;
  }
  return rules;
}
/** A selector list split at its top-level commas (a comma inside `:is()`, `:not()` or `[...]` is not a split). */
function selectorParts(selector) {
  const parts = [];
  let depth = 0;
  let from = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) { parts.push(selector.slice(from, i).trim()); from = i + 1; }
  }
  parts.push(selector.slice(from).trim());
  return parts.filter(Boolean);
}
/** A selector with its negations taken out: `:not(...)` names what the rule does not match, so it never names its subject. */
const withoutNot = (selector) => {
  let out = selector;
  for (let at; (at = out.search(/:not\(/i)) !== -1;) {
    let depth = 0;
    let end = at + 4;
    for (; end < out.length; end++) { if (out[end] === "(") depth++; else if (out[end] === ")" && --depth === 0) break; }
    out = out.slice(0, at) + out.slice(end + 1);
  }
  return out;
};
/**
 * A selector with every parenthesised argument and quoted string taken out: what is left is what the selector requires of its elements. `:is([data-mono], .x)`
 * or `:where([data-mono])` requires nothing of the attribute, so it is not proof.
 */
const topLevel = (selector) => {
  let out = "";
  let depth = 0;
  for (let i = 0; i < selector.length; i++) {
    const c = selector[i];
    if (c === '"' || c === "'") { const e = selector.indexOf(c, i + 1); i = e === -1 ? selector.length : e; continue; }
    if (c === "(") depth++;
    else if (c === ")") depth = Math.max(0, depth - 1);
    else if (depth === 0) out += c;
  }
  return out;
};
/**
 * Whether a rule (its chain of selectors) is proved to match only an element with `data-mono`: some selector of the chain requires `[data-mono]` in every
 * part, outside any parenthesis. Anything less (the attribute only inside `:is()`, `:where()` or `:not()`) counts as unlimited, so the module is listed.
 */
const limitedToDataMono = (selectors) => selectors.some((selector) => selectorParts(selector).every((part) => /\[\s*data-mono\s*[\]=~|^$*]/.test(topLevel(part))));
/**
 * `manifest.mono` (micro-details m8, X8): what on a page draws Geist Mono, read from the parts as this build writes them (the React-derived diagram sections and
 * bundles included), never listed by hand, so a module that gains mono later can't drift out of it. compose.mjs adds the mono face when a page has any of them.
 *   modules     every module whose CSS sets the mono family in a rule not limited to `[data-mono]`, or whose JS writes a mono name
 *   tags, classes, attributes   the subjects of core.css's rules that set the mono family (a tag, a class), and every attribute a module limits a mono rule to
 */
export function monoManifest(files, moduleList) {
  const sets = (css) => cssRules(css).filter((rule) => namesMono(rule.body));
  const modules = moduleList.filter((name) => {
    const css = files[`parts/${name}.css`];
    const js = files[`parts/${name}.js`];
    return (css !== undefined && sets(css).some((rule) => !limitedToDataMono(rule.selectors))) || (js !== undefined && namesMono(js));
  });
  const tags = new Set();
  const classes = new Set();
  const attributes = new Set();
  for (const rule of sets(files["parts/core.css"])) {
    for (const part of selectorParts(rule.selectors[rule.selectors.length - 1])) {
      // The subject: the last compound of the selector, its negations and pseudo-classes taken out.
      const subject = withoutNot(part).split(/\s*[\s>+~]\s*/).pop().replace(/::?[\w-]+(\([^)]*\))?/g, "");
      const tag = subject.match(/^[a-z][\w-]*/i)?.[0];
      if (tag) tags.add(tag.toLowerCase());
      for (const m of subject.matchAll(/\.([\w-]+)/g)) classes.add(m[1]);
      for (const m of subject.matchAll(/\[([\w-]+)/g)) attributes.add(m[1]);
    }
  }
  for (const name of moduleList) {
    const css = files[`parts/${name}.css`];
    if (css === undefined) continue;
    for (const rule of sets(css)) if (limitedToDataMono(rule.selectors)) attributes.add("data-mono");
  }
  const sorted = (set) => [...set].sort((a, b) => a.localeCompare(b));
  return { modules, tags: sorted(tags), classes: sorted(classes), attributes: sorted(attributes) };
}

/** esbuild's minifier: whitespace, comments and redundant syntax go; a /*! comment stays. The sources keep their comments. */
const minify = (code, loader) => esbuild.transformSync(code, { loader, minify: true, legalComments: "inline", charset: "utf8", logLevel: "silent" }).code;
/** `%icon:Name%` in a source stylesheet is a data URI of that Phosphor Bold glyph (for a mask), so a glyph is never copied into the CSS by hand. */
const iconUri = (name) => {
  const bold = iconData([name])[name];
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'>${bold.map((d) => `<path d='${d}'/>`).join("")}</svg>`;
  return `data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E")}`;
};
/**
 * `%bp-md%`, `%bp-lg%`, `%bp-container%`, `%bp-container-sm%`, `%bp-container-lg%` and `%bp-short%` (a window's height) in a source stylesheet are the layout tokens' breakpoints (size-breakpoint-md, -lg,
 * -container, -container-sm, -container-lg, DECISIONS 101), read from the generated tokens package and written as range syntax in a media or container query
 * (`@media (width < %bp-md%)`), so no source carries the number (foundations, "Layout"). `%duration-confirm%` in a script is the `duration-confirm` token in
 * milliseconds, the hold of a confirmation, and `%duration-slow%` the `duration-slow` token (the confirmation ink's settle, DECISIONS 468), so a timer never
 * carries the number either.
 */
async function breakpoints() {
  tokensFile("breakpoints"); // fails with the plain message when the tokens are not built
  const { breakpoint } = await import(pathToFileURL(require.resolve("@srasyndicate/basalt-tokens/breakpoints")).href);
  return { md: `${breakpoint.md}px`, lg: `${breakpoint.lg}px`, container: `${breakpoint.container}px`, "container-sm": `${breakpoint.containerSm}px`, "container-lg": `${breakpoint.containerLg}px`, short: `${breakpoint.short}px` };
}
async function durations() {
  tokensFile("durations");
  const { duration } = await import(pathToFileURL(require.resolve("@srasyndicate/basalt-tokens/durations")).href);
  return { confirm: String(duration.confirm), slow: String(duration.slow) };
}
const BREAKPOINTS = await breakpoints();
const DURATIONS = await durations();
const minifyCss = (css) => minify(css.replaceAll("%panel%", PANEL).replace(/%bp-(md|lg|container-sm|container-lg|container|short)%/g, (_, name) => BREAKPOINTS[name]).replace(/%icon:(\w+)%/g, (_, name) => iconUri(name)).replace(/%glyph-mask:([\w-]+)%/g, (_, name) => glyphMaskUri(name)), "css");

/**
 * `%glyph:name%` in a module's source is the path of a core glyph (packages/react/glyphs/source.mjs, the drawn set), read from the set and never copied
 * by hand: the lines of a line glyph as one path on the 24 grid, drawn with a 2.25 round stroke. The core `external` glyph is the new-tab arrow.
 */
const glyphPath = (name) => {
  const glyph = GLYPHS[name];
  // A glyph with its own drawing (`s`), or one the set derives by turning another (close is plus turned 45 degrees): its slots, read from the set.
  if (!glyph || !(glyph.s || glyph.of)) throw new Error(`html-skill: "${name}" is not a core glyph with a drawing`);
  const drawing = glyph.s ?? slots(name);
  const near = (a, b) => Math.abs(a - b) < 1e-6;
  return drawing.filter((slot) => slot[8]).map(([x0, y0, x1, y1, x2, y2, x3, y3]) => {
    const straight = near(x1, x0 + (x3 - x0) / 3) && near(y1, y0 + (y3 - y0) / 3) && near(x2, x0 + (2 * (x3 - x0)) / 3) && near(y2, y0 + (2 * (y3 - y0)) / 3);
    return straight ? `M${x0} ${y0}L${x3} ${y3}` : `M${x0} ${y0}C${x1} ${y1} ${x2} ${y2} ${x3} ${y3}`;
  }).join("");
};
/** `%glyph-mask:name%` in a source stylesheet is a data URI of that core glyph, drawn with the set's 2.25 round stroke on the 24 grid, for a mask (a pressed toggle's check). */
const glyphMaskUri = (name) => {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'><path d='${glyphPath(name)}' fill='none' stroke='black' stroke-width='2.25' stroke-linecap='round' stroke-linejoin='round'/></svg>`;
  return `data:image/svg+xml,${svg.replace(/</g, "%3C").replace(/>/g, "%3E")}`;
};

/**
 * The core set drawn for the page (`parts/glyphs.json`): each glyph's inner SVG markup at rest and selected, worked out here from the drawn set the way
 * packages/react/src/glyph.tsx works it out at run time (the settled drawing: eight slots, the loops filled, the knocked strokes cut out as a mask, a
 * point drawn heavier). A page carries only the glyphs it names (`data-glyph="home"`), as it carries only the icons it names. `@` in a mask's id is
 * replaced with a number for each drawing, by the glyph module. A glyph with no loops is drawn the same selected, so it has one drawing.
 */
const STROKE = 2.25;
const r3 = (n) => Math.round(n * 1000) / 1000;
const reachOf = (s) => Math.hypot(s[6] - s[0], s[7] - s[1]) + Math.hypot(s[2] - s[0], s[3] - s[1]) + Math.hypot(s[4] - s[6], s[5] - s[7]);
const widthOfReach = (l) => (l >= STROKE ? STROKE : STROKE * (1 + 0.5 * (1 - l / STROKE)));
const slotPath = (s, l, move = true) => `${move ? `M${r3(s[0])} ${r3(s[1])}` : ""}${l < 1e-3 ? `L${r3(s[6])} ${r3(s[7])}` : `C${r3(s[2])} ${r3(s[3])} ${r3(s[4])} ${r3(s[5])} ${r3(s[6])} ${r3(s[7])}`}`;
function glyphMarkup(name, selected) {
  const sl = slots(name, selected);
  const loops = loopsOf(name);
  const knock = knockOf(name);
  const base = GLYPHS[name].of ? GLYPHS[GLYPHS[name].of] : GLYPHS[name];
  const f = selected && loops.length ? 1 : 0;
  const reach = sl.map(reachOf);
  const strokes = `<g fill="none" stroke="currentColor" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round">${sl.map((s, i) => {
    const opacity = s[8] * (knock.includes(i) ? 1 - f : 1);
    if (opacity < 0.002) return "";
    const w = widthOfReach(reach[i]);
    return `<path d="${slotPath(s, reach[i])}"${Math.abs(w - STROKE) > 1e-6 ? ` stroke-width="${r3(w)}"` : ""}${opacity < 0.999 ? ` stroke-opacity="${r3(opacity)}"` : ""}/>`;
  }).join("")}</g>`;
  if (f <= 0.001 || !loops.length) return strokes;
  const holes = knock.filter((i) => (sl[i]?.[8] ?? 0) > 0.001);
  const fill = loops.map((loop) => `${loop.map((i, k) => slotPath(sl[i], reach[i], k === 0)).join("")}Z`).join("");
  const mask = holes.length
    ? `<mask id="@" maskUnits="userSpaceOnUse" x="-2" y="-2" width="28" height="28"><rect x="-2" y="-2" width="28" height="28" fill="#fff"/><g fill="none" stroke="#000" stroke-linecap="round" stroke-linejoin="round">${holes.map((i) => `<path d="${slotPath(sl[i], reach[i])}" stroke-width="${r3(widthOfReach(reach[i]))}"${sl[i][8] < 0.999 ? ` stroke-opacity="${r3(sl[i][8])}"` : ""}/>`).join("")}</g></mask>`
    : "";
  return `${mask}<g${holes.length ? ' mask="url(#@)"' : ""}><path d="${fill}" fill="currentColor"${base.evenodd ? ' fill-rule="evenodd"' : ""}/>${base.cutKnock ? strokes : ""}</g>${base.cutKnock ? "" : strokes}`;
}
/** { name: [rest, selected] } for every core glyph that is not a board drawing; selected is left out when it is the same drawing. */
function glyphData() {
  const out = {};
  for (const name of NAMES) {
    if (GLYPHS[name].board) continue;
    const rest = glyphMarkup(name, false);
    const selected = glyphMarkup(name, true);
    out[name] = selected === rest ? [rest] : [rest, selected];
  }
  return out;
}
/**
 * `%glyph-svg:name%` in a module's script is the whole SVG of a core glyph at rest, 16px: exactly what the glyph module's `Basalt._.glyph(name)` returns, written in at
 * build time from the drawn set. A module that draws a core glyph itself (the menu's check, the copy button's copy) uses it, so the page carries that one drawing and not the glyph module.
 */
const glyphSvg = (name) => {
  if (!GLYPHS[name] || GLYPHS[name].board) throw new Error(`html-skill: "${name}" is not a core glyph the page can draw`);
  return `<svg class="icon" viewBox="0 0 24 24" width="16" height="16" fill="none" aria-hidden="true" focusable="false">${glyphMarkup(name, false)}</svg>`;
};
const minifyJs = (code) => minify(code.replace(/%glyph-svg:([\w-]+)%/g, (_, name) => glyphSvg(name)).replace(/%glyph:([\w-]+)%/g, (_, name) => glyphPath(name)).replace(/%bp-(md|lg|container-sm|container-lg|container|short)%/g, (_, name) => BREAKPOINTS[name]).replace(/%duration-(confirm|slow)%/g, (_, name) => DURATIONS[name]), "js");

/**
 * React's image viewer (the chat round, PR 3) shares the diagram viewer's rules: each names both, as `:is(.basalt-diagram-x, .basalt-image-viewer-y)`. The
 * skill draws no image viewer, so each such list is the diagram's class alone again, and the skill's stylesheet is the one it was.
 */
const diagramOnly = (css) => css.replace(/:is\((\.basalt-diagram[\w-]*), \.basalt-image-viewer[\w-]*\)/g, "$1");
/**
 * The diagram module's stylesheet: the diagrams section of packages/react/src/styles/components.css (from its heading to the next section's), with React's
 * class prefix as the skill's and React's surface levels as the skill's panel variables (a node is the next level, the ground is the panel's own).
 */
function diagramCss(heading = "  /* ---- Diagrams (DECISIONS 281") {
  const react = fs.readFileSync(path.join(repo, "packages", "react", "src", "styles", "components.css"), "utf8");
  const start = react.indexOf(heading);
  const end = react.indexOf("  /* ---- ", start + 10);
  if (start < 0 || end < 0) throw new Error(`html-skill: the section "${heading.trim()}" of packages/react/src/styles/components.css moved; update diagramCss`);
  const css = diagramOnly(react.slice(start, end))
    .replaceAll("var(--_surface, var(--basalt-surface-1))", "var(--panel-next, var(--basalt-surface-1))")
    .replaceAll("var(--_surface, var(--basalt-surface-page))", "var(--panel-bg, var(--basalt-surface-page))")
    .replaceAll(".basalt-diagram", ".diagram")
    // A type role written out in full is the core's own role variable (core.css, "Type roles"), the same value in a third of the bytes.
    .replace(/var\(--basalt-text-(xs|sm|base|md)-size\) \/ var\(--basalt-text-\1-line-height\) var\(--basalt-font-family-(sans|mono)\)/g, (all, size, family) => (family === "mono" && size !== "xs" ? all : `var(--bh-${size}${family === "mono" ? "-mono" : ""})`))
    // The private switch and the properties that read it, shorter (nothing outside this stylesheet names them; a capital never collides with another).
    .replaceAll("--_drawn", "--_D")
    .replace(/--_d-([a-z])/g, (_, c) => `--_${c.toUpperCase()}`);
  if (css.includes("--_surface")) throw new Error("html-skill: the diagrams section reads --_surface in a form diagramCss does not rename");
  return `@layer basalt {\n${css}\n}\n`;
}
/** The diagram-motion module's stylesheet (DECISIONS 292): the "Diagram motion" section of components.css, renamed the same way. */
function diagramMotionCss() {
  const react = fs.readFileSync(path.join(repo, "packages", "react", "src", "styles", "components.css"), "utf8");
  const start = react.indexOf("  /* ---- Diagram motion (DECISIONS 292");
  const end = react.indexOf("  /* ---- ", start + 10);
  if (start < 0 || end < 0) throw new Error("html-skill: the diagram motion section of packages/react/src/styles/components.css moved; update diagramMotionCss");
  return `@layer basalt {\n${react.slice(start, end).replaceAll(".basalt-diagram", ".diagram")}\n}\n`;
}
/**
 * The diagram-zoom module's stylesheet (DECISIONS 310): the "Diagram viewer" section of components.css, with React's names as the skill's (the dialog, the
 * sheet's parts, the button and the icon), so the viewer in a page is React's viewer.
 */
function diagramZoomCss() {
  const react = fs.readFileSync(path.join(repo, "packages", "react", "src", "styles", "components.css"), "utf8");
  const start = react.indexOf("  /* ---- Diagram viewer (DECISIONS 310");
  const end = react.indexOf("  /* ---- ", start + 10);
  if (start < 0 || end < 0) throw new Error("html-skill: the diagram viewer section of packages/react/src/styles/components.css moved; update diagramZoomCss");
  const css = diagramOnly(react.slice(start, end))
    .replaceAll("var(--_surface, var(--basalt-surface-overlay))", "var(--panel-bg, var(--basalt-surface-overlay))")
    .replaceAll(".basalt-diagram", ".diagram")
    .replaceAll(".basalt-dialog-backdrop", "dialog.modal::backdrop")
    .replaceAll(".basalt-dialog", ".dialog")
    .replaceAll(".basalt-sheet-", ".sheet-")
    .replaceAll(".basalt-button", ".btn")
    .replaceAll(".basalt-icon", ".icon")
    .replaceAll("var(--_inset-start)", "var(--bh-inset-start)")
    .replaceAll("var(--_inset-end)", "var(--bh-inset-end)");
  if (/basalt-(?!duration|space|size|text|font|border|surface)/.test(css.replace(/--basalt-[\w-]+/g, ""))) throw new Error("html-skill: the diagram viewer section names a React class diagramZoomCss does not rename");
  return `@layer basalt {\n${css}\n}\n`;
}
/**
 * A module whose source imports React's engine (the diagram module): bundled into one script, the import inlined. It is a development build of the engine
 * (NODE_ENV "development"): the skill keeps the checks a production React build drops, since compose.mjs reports them when it writes a page.
 */
function bundleModule(file, shimScale = false, contents = null, stripped = false) {
  if (contents !== null && shimScale) throw new Error(`html-skill: ${path.basename(file)} has palette-only lines and a scale shim; bundle it from a file`);
  if (stripped) {
    // Every file the bundle loads with its palette-only lines taken out (T10), through a plugin, so in a child process as the scale shim's bundle is.
    const options = { entryPoints: [file], bundle: true, format: "iife", platform: "browser", target: "es2020", write: false, logLevel: "silent", legalComments: "inline", charset: "utf8", define: { "process.env.NODE_ENV": '"development"' } };
    const run = spawnSync(process.execPath, ["--input-type=module", "-e", STRIP_BUNDLER, JSON.stringify(options), String(shimScale), SCALE_TS], { encoding: "utf8", cwd: repo, maxBuffer: 64 * 1024 * 1024 });
    if (run.status !== 0) throw new Error(`html-skill: bundling ${path.basename(file)} without its palette lines failed: ${run.stderr}`);
    return run.stdout;
  }
  const entry = contents === null ? { entryPoints: [file] } : { stdin: { contents, resolveDir: path.dirname(file), sourcefile: path.basename(file), loader: "js" } };
  const options = { ...entry, bundle: true, format: "iife", platform: "browser", target: "es2020", write: false, logLevel: "silent", legalComments: "inline", charset: "utf8", define: { "process.env.NODE_ENV": '"development"' } };
  if (!shimScale) return esbuild.buildSync(options).outputFiles[0].text;
  // A plugin needs esbuild's asynchronous API, so this one bundle runs in a child process that prints it, and the build stays synchronous.
  const run = spawnSync(process.execPath, ["--input-type=module", "-e", SCALE_BUNDLER, JSON.stringify(options), SCALE_TS], { encoding: "utf8", cwd: repo, maxBuffer: 64 * 1024 * 1024 });
  if (run.status !== 0) throw new Error(`html-skill: bundling ${path.basename(file)} failed: ${run.stderr}`);
  return run.stdout;
}
/**
 * The type modules that draw on the time scale (DECISIONS 359: diagram-gantt, diagram-timeline) read it from the diagram-scale module, so a page that draws
 * both holds it once: their import of diagram-scale.ts is a shim that calls `Basalt._.diagramScale` when it is used, never at load.
 */
const SCALE_TS = path.join(repo, "packages", "react", "src", "diagram-scale.ts");
const SCALE_BUNDLER = `
import fs from "node:fs";
import * as esbuild from "esbuild";
const [options, scaleTs] = [JSON.parse(process.argv[1]), process.argv[2]];
const names = [...fs.readFileSync(scaleTs, "utf8").matchAll(/^export (?:function|const) ([A-Za-z]+)/gm)].map((m) => m[1]);
const shim = { name: "diagram-scale-shim", setup(build) {
  build.onResolve({ filter: /[\\/]diagram-scale(\\.ts)?$/ }, () => ({ path: "diagram-scale", namespace: "basalt-scale" }));
  build.onLoad({ filter: /.*/, namespace: "basalt-scale" }, () => ({ contents: names.map((n) => "export const " + n + " = (...a) => window.Basalt._.diagramScale." + n + "(...a);").join("\\n"), loader: "js" }));
} };
const out = await esbuild.build({ ...options, plugins: [shim] });
process.stdout.write(out.outputFiles[0].text);
`;
/** The plain bundle (T10): each loaded source with its palette-only lines taken out, and the scale shim when the module needs it. */
const STRIP_BUNDLER = `
import fs from "node:fs";
import path from "node:path";
import * as esbuild from "esbuild";
const [options, shimScale, scaleTs] = [JSON.parse(process.argv[1]), process.argv[2] === "true", process.argv[3]];
const strip = (text) => text.replace(/\\n[ \\t]*\\/\\* basalt:palettes \\*\\/[\\s\\S]*?\\/\\* \\/basalt:palettes \\*\\//g, "");
const names = [...fs.readFileSync(scaleTs, "utf8").matchAll(/^export (?:function|const) ([A-Za-z]+)/gm)].map((m) => m[1]);
const plugins = [{ name: "palette-lines", setup(build) {
  if (shimScale) {
    build.onResolve({ filter: /[\\/]diagram-scale(\\.ts)?$/ }, () => ({ path: "diagram-scale", namespace: "basalt-scale" }));
    build.onLoad({ filter: /.*/, namespace: "basalt-scale" }, () => ({ contents: names.map((n) => "export const " + n + " = (...a) => window.Basalt._.diagramScale." + n + "(...a);").join("\\n"), loader: "js" }));
  }
  build.onLoad({ filter: /\\.(ts|tsx|js|mjs)$/ }, (args) => {
    const text = fs.readFileSync(args.path, "utf8");
    if (!text.includes("basalt:palettes")) return undefined;
    const ext = path.extname(args.path).slice(1);
    return { contents: strip(text), loader: ext === "mjs" ? "js" : ext };
  });
} }];
const out = await esbuild.build({ ...options, plugins });
process.stdout.write(out.outputFiles[0].text);
`;
/** The diagram modules whose script bundles React's engine or a type module of it. */
const DIAGRAM_SCRIPTS = new Set(["diagram", "diagram-motion", "diagram-zoom", "diagram-export", "diagram-text", "diagram-scale", "diagram-gantt", "diagram-matrix", "diagram-timeline", "diagram-schedule", "diagram-state", "diagram-deployment"]);
/** The type modules' stylesheets: their own sections of components.css, renamed as the diagram module's is. */
const DIAGRAM_SECTIONS = { "diagram-gantt": "  /* ---- Diagram gantt (DECISIONS 359", "diagram-matrix": "  /* ---- Diagram matrix (DECISIONS 359", "diagram-timeline": "  /* ---- Diagram timeline (DECISIONS 359", "diagram-schedule": "  /* ---- Diagram schedule (DECISIONS 359", "diagram-state": "  /* ---- Diagram state (DECISIONS 359", "diagram-deployment": "  /* ---- Diagram deployment (DECISIONS 359" };

// The palettes' hooks (cimip-gaps-3 T9) cost a page only when it is composed with --palettes: each stylesheet is built twice, as written into
// parts/palettes/<name>.css (the readers wrapped in their hooks) and with every hook taken back out into parts/<name>.css, which is the stylesheet as it
// was before palettes (a reader's own fallback, no transparent edge layer, no palette-only rule), so a plain page's core and modules do not grow.
const PALETTE_HOOK = /var\(--(?:basalt-(?:link-|chosen-|checked-|brand-mark|button-|field-|confirm-mark)[a-z-]*|_field-edge|_ink-disabled), /;
export function withoutPaletteHooks(css) {
  let out = stripPaletteHooks(css).replace(/var\(--basalt-link-ink, currentColor\)/g, "inherit");
  for (let at = out.search(PALETTE_HOOK); at >= 0; at = out.search(PALETTE_HOOK)) {
    const open = out.indexOf(", ", at) + 2;
    let depth = 1;
    let i = open;
    for (; i < out.length && depth > 0; i++) depth += out[i] === "(" ? 1 : out[i] === ")" ? -1 : 0;
    out = out.slice(0, at) + out.slice(open, i - 1) + out.slice(i);
  }
  return out
    .replace(/0 0 0 var\(--basalt-size-hairline\) transparent, /g, "")
    .replace(/\s*--_ink-disabled: var\(--basalt-text-disabled\);/g, "")
    .replace(/\n {2}\.input:not\(:disabled\), \.file-field[^\n]*--_field-edge[^\n]*\n/g, "\n");
}

/**
 * A palette scope's panel aliases (cimip-gaps-3 T10, DECISIONS 422, section 2.4): for every rule that sets --panel-bg, --panel-next, --panel-well or
 * --panel-plate on a selector S, the rule `S .palette-scope:not(%panel%, [data-palette="basalt"], [data-palette=""]):where([data-palette])` with the
 * same declarations, in source order and inside the same at-rules (build answer 6: a scope in a palette but basalt). A scope
 * then holds the aliases of the surface it sits in, resolved in its own palette, and a panel that is itself a scope keeps its own level. Never hand-listed.
 */
export function scopeAliasRules(sheets) {
  const ALIAS = /^--panel-(?:bg|next|well|plate)$/;
  const out = [];
  const splitTop = (text) => {
    const parts = [];
    let depth = 0;
    let start = 0;
    for (let i = 0; i < text.length; i++) {
      if (text[i] === "(" || text[i] === "[") depth++;
      else if (text[i] === ")" || text[i] === "]") depth--;
      else if (text[i] === "," && depth === 0) {
        parts.push(text.slice(start, i).trim());
        start = i + 1;
      }
    }
    parts.push(text.slice(start).trim());
    return parts.filter(Boolean);
  };
  const walkBlock = (text, wrappers) => {
    let i = 0;
    while (i < text.length) {
      const open = text.indexOf("{", i);
      const semi = text.indexOf(";", i);
      if (open < 0) break;
      if (semi >= 0 && semi < open && text.slice(i, semi).trim().startsWith("@")) {
        i = semi + 1;
        continue;
      }
      const prelude = text.slice(i, open).trim();
      let depth = 1;
      let j = open + 1;
      for (; j < text.length && depth > 0; j++) depth += text[j] === "{" ? 1 : text[j] === "}" ? -1 : 0;
      const body = text.slice(open + 1, j - 1);
      if (prelude.startsWith("@")) walkBlock(body, [...wrappers, prelude]);
      else {
        const decls = body.split(";").map((d) => d.trim()).filter((d) => ALIAS.test(d.split(":")[0].trim()));
        if (decls.length) {
          // A scope in a palette but basalt takes the aliases (build answer 6: the rule names the scope's own palette; a basalt scope takes none).
          const selector = splitTop(prelude).map((sel) => `${sel} .palette-scope:not(%panel%, [data-palette="basalt"], [data-palette=""]):where([data-palette])`).join(", ");
          let rule = `${selector} { ${decls.join("; ")}; }`;
          for (const w of [...wrappers].reverse()) rule = `${w} { ${rule} }`;
          out.push(rule);
        }
      }
      i = j;
    }
  };
  for (const sheet of sheets) walkBlock(sheet.replace(/\/\*[\s\S]*?\*\//g, ""), []);
  return out.join("\n");
}

/** A script with its palette-only lines (T10: between `/* basalt:palettes *\/` and `/* /basalt:palettes *\/`) taken out, for a plain page. */
export const withoutPaletteLines = (text) => text.replace(/\n[ \t]*\/\* basalt:palettes \*\/[\s\S]*?\/\* \/basalt:palettes \*\//g, "");

/** The module names in src/modules.json, in the order they are added to a page. */
export function moduleNames() {
  return Object.keys(JSON.parse(src("modules.json")).modules);
}

/** The skill's files as { relative path: contents }. SKILL.md is not among them (it is written by hand). */
export function build() {
  const manifest = JSON.parse(src("modules.json"));
  const files = {};
  files["compose.mjs"] = src("compose.mjs");
  // The placer compose.mjs runs for an automatic diagram (DECISIONS 306, 1.8): React's placeDiagram, with elkjs left to resolve from the repository.
  files["parts/diagram-place.mjs"] = esbuild.buildSync({ entryPoints: [path.join(srcDir, "diagram-place.mjs")], bundle: true, format: "esm", platform: "node", target: "node20", write: false, logLevel: "silent", external: ["elkjs", "elkjs/*"] }).outputFiles[0].text;
  files["parts/palettes/core.css"] = minifyCss(`${dedupeSystemDark(filterTokens(tokensCss(), inCore))}\n${src("core.css")}`);
  files["parts/core.css"] = minifyCss(`${dedupeSystemDark(filterTokens(plainTokensCss(), inCore))}\n${withoutPaletteHooks(src("core.css"))}`);
  // A token slice holding a wrapped token (T10) is written twice too: plain with the hooks off, and as built under parts/palettes/ (compose picks the twin).
  const twin = (name, plain, hooked) => {
    files[`parts/${name}.css`] = minifyCss(plain);
    if (plain !== hooked) files[`parts/palettes/${name}.css`] = minifyCss(hooked);
  };
  files["parts/core.js"] = minifyJs(src("core.js"));
  for (const name of Object.keys(manifest.modules)) {
    // The accent module has no source file of its own: it is the tokens package's generated accents.css.
    if (name === "accent") files["parts/accent.css"] = minifyCss(tokensFile("accents.css"));
    // The art module is the token groups taken out of the core (see MODULE_TOKEN); it has no source file either.
    if (name === "art") twin("art", dedupeSystemDark(filterTokens(plainTokensCss(), inArt)), dedupeSystemDark(filterTokens(tokensCss(), inArt)));
    // The type-layout module's tokens come before its own rules, as the tokens come before the core's.
    const slice = (sheet) => (name === "type-layout" ? `${filterTokens(sheet, inTypeLayout)}\n` : name === "link-rows" ? `${filterTokens(sheet, inLinkRows)}\n` : name === "fade" ? `${filterTokens(sheet, inFade)}\n` : name === "copy" ? `${dedupeSystemDark(filterTokens(sheet, inCopy))}\n` : "");
    const tokens = slice(plainTokensCss());
    const hookedTokens = slice(tokensCss());
    // The diagram module's stylesheet is React's own section, renamed (diagramCss), so the two cannot drift; its script bundles React's engine.
    if (name === "diagram") twin("diagram", `${dedupeSystemDark(filterTokens(plainTokensCss(), inDiagram))}\n${diagramCss()}`, `${dedupeSystemDark(filterTokens(tokensCss(), inDiagram))}\n${diagramCss()}`);
    // The motion section, with the motion tokens (the diagram durations and speeds) that only an animated diagram reads.
    if (name === "diagram-motion") twin("diagram-motion", `${filterTokens(plainTokensCss(), inDiagramMotion)}\n${diagramMotionCss()}`, `${filterTokens(tokensCss(), inDiagramMotion)}\n${diagramMotionCss()}`);
    if (name === "diagram-zoom") files["parts/diagram-zoom.css"] = minifyCss(diagramZoomCss());
    if (Object.hasOwn(DIAGRAM_SECTIONS, name)) files[`parts/${name}.css`] = minifyCss(diagramCss(DIAGRAM_SECTIONS[name]));
    for (const ext of ["css", "js"]) {
      const file = path.join(srcDir, "modules", `${name}.${ext}`);
      if (!fs.existsSync(file)) continue;
      // The fade module bundles React's scroll-fade.ts (cimip-gaps-3 t7), as the diagram modules bundle React's engine.
      if (ext === "js" && (DIAGRAM_SCRIPTS.has(name) || name === "fade")) {
        // Palette-only lines (T10) come out of the plain bundle; the palette twin is the bundle as written.
        const text = fs.readFileSync(file, "utf8");
        const plain = withoutPaletteLines(text);
        const shim = name === "diagram-gantt" || name === "diagram-timeline";
        const hooked = bundleModule(file, shim);
        // React's engine may hold palette-only lines too (diagram-export.ts's resolved ground): the plain bundle takes them out of every file it loads.
        const plainBundle = hooked.includes("light-dark(") ? bundleModule(file, shim, null, true) : plain === text ? hooked : bundleModule(file, false, plain);
        files[`parts/${name}.js`] = minifyJs(plainBundle);
        if (plainBundle !== hooked) files[`parts/palettes/${name}.js`] = minifyJs(hooked);
      }
      else if (ext === "css") {
        const text = fs.readFileSync(file, "utf8");
        files[`parts/${name}.css`] = minifyCss(tokens + withoutPaletteHooks(text));
        if (withoutPaletteHooks(text) !== text || tokens !== hookedTokens) files[`parts/palettes/${name}.css`] = minifyCss(hookedTokens + text);
      } else {
        // A script with palette-only lines (T10, between /* basalt:palettes */ and /* /basalt:palettes */) is written twice too: plain without them.
        const text = fs.readFileSync(file, "utf8");
        const plain = withoutPaletteLines(text);
        files[`parts/${name}.${ext}`] = minifyJs(plain);
        if (plain !== text) files[`parts/palettes/${name}.${ext}`] = minifyJs(text);
      }
    }
  }
  // The palette kit (cimip-gaps-3 T9): the tokens package's verifier and emitter with Basalt's resolved colours (Basalt ships no palette), so `compose.mjs
  // --palettes` proves and writes an author's palette with no other file. Copied as built (each is already small and plain); compose imports them only for --palettes.
  // T10: a palette scope's panel aliases, generated from every rule in the core and the modules that sets one (scopeAliasRules), after the hand-written rules.
  const sheets = [src("core.css"), ...Object.keys(manifest.modules).map((name) => path.join(srcDir, "modules", `${name}.css`)).filter((file) => fs.existsSync(file)).map((file) => fs.readFileSync(file, "utf8"))];
  files["parts/palette-rules.css"] = minifyCss(`${src("palette-rules.css")}\n${scopeAliasRules(sheets)}`);
  // The kit's modules (T10: the hooks, the pair table and the derivation beside the verifier), so --palettes and --derive-palette need no other file. Chat PR 4
  // moved the colour arithmetic into color.js (palettes.js imports and re-exports it) and re-exports the message tint from palettes.js, so the kit carries both.
  for (const name of ["palettes.js", "palette-base.js", "palette-hooks.js", "contrast-pairs.js", "derive.js", "color.js", "message-tint.js", "message-tint-style.js", "language-marks.js"]) files[`parts/palette-kit/${name}`] = fs.readFileSync(path.join(path.dirname(require.resolve("@srasyndicate/basalt-tokens/palettes")), name), "utf8");
  // The icon paths are Phosphor's (MIT), so a page that draws them carries Phosphor's whole notice, as a legal comment a minifier keeps.
  const notice = licenceComment(path.join(findPackage("@phosphor-icons/react"), "LICENSE"), "The icon paths below are from Phosphor Icons (@phosphor-icons/react):");
  files["parts/icons.json"] = `${JSON.stringify({ notice, icons: iconData(JSON.parse(src("icons.json"))) })}\n`;
  files["parts/glyphs.json"] = `${JSON.stringify(glyphData())}\n`;
  // Every bundled service mark (DECISIONS 292, 2.6), generated by packages/react/marks/generate.mjs; compose.mjs writes into a page only the marks it names.
  files["parts/marks.json"] = src("marks.json");
  const geist = geistFonts();
  files["parts/geist-sans.css"] = `${geist.sans}\n`;
  files["parts/geist-mono.css"] = `${geist.mono}\n`;
  // What draws mono, read from the parts above as written (the diagram sections and bundles from React included); the manifest is rewritten with it.
  files["parts/manifest.json"] = `${JSON.stringify({ ...manifest, mono: monoManifest(files, Object.keys(manifest.modules)) }, null, 2)}\n`;
  // The usage text is prose, so it is copied as it is: one file for the core and one for each module.
  const usageDir = path.join(srcDir, "usage");
  const usageNames = ["core", ...Object.keys(manifest.modules)];
  const usageFiles = fs.readdirSync(usageDir).filter((f) => !f.startsWith(".")).sort();
  for (const name of usageNames) if (!usageFiles.includes(`${name}.md`)) throw new Error(`html-skill: ${name} has no usage text; write src/usage/${name}.md`);
  for (const file of usageFiles) if (!usageNames.includes(file.replace(/\.md$/, "")) || !file.endsWith(".md")) throw new Error(`html-skill: src/usage/${file} is not the usage of the core or a module in modules.json`);
  for (const name of usageNames) files[`parts/usage/${name}.md`] = src(`usage/${name}.md`);
  for (const name of fs.readdirSync(path.join(srcDir, "examples")).sort()) files[`examples/${name}`] = src(`examples/${name}`);
  // The palette selector inventory (cimip-gaps-3 T10, build answer 6): every selector in the skill's CSS parts that names data-palette or a scope
  // requires a palette other than basalt, or is one main has; the build throws otherwise, and on none at all.
  assertPaletteSelectors(Object.entries(files).filter(([name]) => name.endsWith(".css")).map(([, text]) => text).join("\n"), MAIN_PALETTE_SELECTORS, "the skill's CSS parts");
  return files;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const outIndex = args.indexOf("--out");
  const out = outIndex === -1 ? skillDir : path.resolve(args[outIndex + 1]);
  const files = build();
  // The folders are rebuilt whole, so a part that was renamed or dropped does not linger.
  for (const dir of ["parts", "examples"]) fs.rmSync(path.join(out, dir), { recursive: true, force: true });
  for (const [name, contents] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(out, name)), { recursive: true });
    fs.writeFileSync(path.join(out, name), contents);
  }
  const bytes = (name) => Buffer.byteLength(files[name] ?? "");
  const core = bytes("parts/core.css") + bytes("parts/core.js");
  console.log(`basalt-html: core ${(core / 1024).toFixed(1)} KB (${bytes("parts/core.css")} css + ${bytes("parts/core.js")} js), ${moduleNames().length} modules -> ${path.relative(repo, out) || "."}`);
}
