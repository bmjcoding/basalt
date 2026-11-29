// Builds one standalone Basalt page from a body fragment.
//
//   node .agent/skills/basalt-html/compose.mjs <body.html> [--out <page.html>] [--no-fonts] [--lang <code>] [--all] [--palettes basalt,./own.mjs [--palette-url off]]
//   node .agent/skills/basalt-html/compose.mjs --usage [NAME ...]
//   node .agent/skills/basalt-html/compose.mjs --marks [PREFIX ...]
//
// The body is the part of the page you write: HTML for inside <body>, which may also carry
//   <title>…</title>                          the page title (default: the first <h1>, else "Untitled page")
//   <style>…</style>                          your own CSS (moved into the head, after Basalt's; its `media` is kept, any other attribute is refused)
//   <meta name="description"|property="og:…"|name="twitter:…" content>, <link rel="icon"|"apple-touch-icon" href="data:…">, <link rel="canonical" href>
//                                             the page's description, share card and icon (moved into the head, after the title; any other meta or link is refused)
//   <!-- basalt:use palette tabs -->          names of modules to add by hand (a class built only at run time)
//   <script type="application/json" data-palette>{ "groups": [...] }</script>   palette items with no code
//   <script>… Basalt.init({ palette: … }) …</script>   your own init call, for items that run code
// compose.mjs wraps it in the doctype, meta and theme bootstrap, adds Geist (inlined, unless --no-fonts; Geist Mono only when something on the page can draw it), the core CSS and
// script and only the modules the body uses, the icons it names, and `Basalt.init()` unless the body already calls it.
// A comment, script, style, svg or template that is never closed is refused. A style, title, meta or link inside an svg or a template is left where it is.
// The output is the same for the same input. It reads only the files beside it (parts/ and SKILL.md), and a diagram's own service-mark files where a
// card names one by path (read from beside the body, so the page stays one file), and writes only --out.
// --all adds every module and every icon (for a page that builds markup at run time, and for measuring). No dependencies.
// After the page, it prints the one-line warning of each module it added (the module's line in SKILL.md's index), to stdout; a module
// the body never uses itself, which is in only because another module's script builds it, says so instead.
// Then one warning listing each src, href, data or url() the body has that leaves the file (a page is one file with no network).
// --usage core NAME ... prints each one's usage text, the usage of each module it requires (unless its script builds that module's markup
// itself: then one line says so), and for each the classes, attributes and tags that bring it in (read from the manifest, the same
// file detection reads); NAME is `core` or a module. --usage alone prints SKILL.md's index
// of modules; an unknown name prints it too and exits 1. --usage reads no body and writes no page.
// --marks prints the bundled service marks a diagram card can name: each id, the words the card must say, and "(unofficial)" where it is not its owner's own
// file; PREFIX (aws, azure, gcp) keeps the ids that start with it. It reads parts/marks.json only, so the diagram usage need not list them.
//
// Source: tools/html-skill/src/compose.mjs (do not edit the copy in the skill folder).
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import vm from "node:vm";
import { MessageChannel, receiveMessageOnPort, Worker } from "node:worker_threads";

const here = path.dirname(fileURLToPath(import.meta.url));

// The palette's head line (cimip-gaps-3 T9, DECISIONS 403): the same resolution as React's paletteBootstrap, character for character (a parity test holds the two
// together): a valid ?palette= (or a value the link left for this tab) when the URL policy is on, then a valid saved id, then the default. It writes
// data-palette and data-palette-source on the root before the first frame. Written only for a page composed with --palettes.
const PALETTE_RESOLVE =
  'function(i,d,u,g){var r=document.documentElement,p=null,s="default",k=function(v){return!!v&&i.indexOf(v)>=0};' +
  'if(u){try{p=new URLSearchParams(location.search).get("palette")}catch(e){}' +
  'if(k(p)){s="url";try{sessionStorage.setItem("basalt-palette-url",p)}catch(e){}}' +
  'else{p=null;try{p=sessionStorage.getItem("basalt-palette-url")}catch(e){}if(k(p))s="url";else p=null}}' +
  'if(!p){try{p=localStorage.getItem("basalt-palette")}catch(e){}if(k(p))s="stored";else p=null}' +
  'if(!p)p=d;r.setAttribute("data-palette",p);r.setAttribute("data-palette-source",s);' +
  // The browser's chrome (T10): with grounds, the live theme-color tag the theme's script made takes the palette's ground, or Basalt's for one with none.
  'var m=g&&document.querySelector("meta[data-basalt-theme-color=live]");if(m){var x=Object.prototype.hasOwnProperty.call(g,p)?g[p]:null;if(x){m.setAttribute("data-light",x[0]);m.setAttribute("data-dark",x[1])}else{m.removeAttribute("data-light");m.removeAttribute("data-dark")}' +
  'var t=r.getAttribute("data-theme"),w=t==="dark"||t!=="light"&&(r.classList.contains("dark")||!r.classList.contains("light")&&matchMedia("(prefers-color-scheme: dark)").matches);' +
  'm.content=w?m.getAttribute("data-dark")||"#000000":m.getAttribute("data-light")||"#fafafa"}}';
/** The palette head line for these ids, default, URL policy and grounds: React's `paletteBootstrap(definePalettes(...))` exactly. */
export const paletteInit = (ids, fallback, url, grounds = null) => `(${PALETTE_RESOLVE})(${JSON.stringify(ids)},${JSON.stringify(fallback)},${url ? "true" : "false"}${grounds ? `,${JSON.stringify(grounds)}` : ""});`;
/** The skill's names for the palette choice's first-frame rules (its segment's pill). */
const SKILL_CHOICE = { choice: ".palette-choice", pill: "var(--pill-fill)", pillEdge: "var(--pill-edge)" };

/**
 * Loads the palettes `--palettes` names (`basalt`, Basalt's own look, or a path to a module whose default export is a definition: Basalt ships no palette), proves each
 * (a failure throws with every pair under its floor) and returns what compose writes: the ids (the first is the default), the URL policy, the CSS (Basalt's
 * own block, each palette's block and its more-contrast reset, and the choice's first-frame rules per id) and the metas the palettes module reads.
 */
export async function loadPalettes(names, { url = true, parts = path.join(here, "parts"), baseDir = process.cwd(), derive = [], log = () => {} } = {}) {
  if (!names.length && !derive.length) throw new Error("--palettes names no palette");
  const kit = await import(pathToFileURL(path.join(parts, "palette-kit", "palettes.js")).href);
  const defs = [];
  const ids = [];
  // --derive-palette (cimip-gaps-3 T10): each spec derived and corrected by the tokens package's derivePalette; a failing one fails composition, naming its pairs.
  const derived = [];
  for (const spec of derive) {
    const input = parseDeriveSpec(spec);
    let result;
    try {
      result = kit.derivePalette(input);
    } catch (error) {
      throw new Error(`--derive-palette ${spec}: ${error.message}`);
    }
    for (const move of result.moves) log(`${input.id} (move): ${move.theme} ${move.path} ${move.from} -> ${move.to} (${move.steps} step${Math.abs(move.steps) === 1 ? "" : "s"})`);
    for (const pair of result.advisories) log(`${input.id} (advisory): ${kit.describePair(pair)}`);
    if (!result.ok) throw new Error(`--derive-palette ${spec} fails ${result.failures.length} pair${result.failures.length === 1 ? "" : "s"}:\n${result.failures.map((p) => `  ${kit.describePair(p)}`).join("\n")}`);
    derived.push(result.palette);
  }
  for (const name of names) {
    let def = null;
    if (name === "basalt") ids.push("basalt");
    else if (/^[a-z][a-z0-9-]{0,31}$/.test(name)) throw new Error(`--palettes: "${name}" is not a palette Basalt ships (it ships none but basalt, its own look); give a path to your own, such as ./${name}.mjs`);
    else def = (await import(pathToFileURL(path.resolve(baseDir, name)).href)).default;
    if (def) {
      kit.definePalette(def);
      if (ids.includes(def.id)) throw new Error(`--palettes lists ${def.id} twice`);
      ids.push(def.id);
      defs.push(def);
    }
  }
  for (const def of derived) {
    if (ids.includes(def.id)) throw new Error(`--derive-palette names ${def.id}, which is already listed`);
    ids.push(def.id);
    defs.push(def);
  }
  if (new Set(ids).size !== ids.length) throw new Error("--palettes lists a palette twice");
  // The rule-4 paints (parts/palette-rules.css) come first, then Basalt's own block, each palette's, and the choice's first-frame rules.
  const css = `${read(parts, "palette-rules.css")}${kit.basaltPaletteCss()}${defs.length ? kit.paletteCss(defs, { chosenWord: SKILL_CHOICE }) : ""}@layer basalt {\n${kit.chosenWordCss("basalt", SKILL_CHOICE)}\n}\n`;
  const advisories = defs.filter((def) => !derived.includes(def)).flatMap((def) => kit.verifyPalette(def).advisories.map((pair) => `${def.id} (advisory): ${kit.describePair(pair)}`));
  // The grounds, from the verified definitions (never copied by hand): the head line's, the static pair's and the meta the palettes module reads.
  const grounds = {};
  for (const def of defs) {
    const ground = kit.paletteGround(def);
    if (ground) grounds[def.id] = [ground.light, ground.dark];
  }
  const anyGround = Object.keys(grounds).length > 0;
  const metas = [`<meta name="basalt-palettes" content="${ids.join(" ")}">`, `<meta name="basalt-palette-default" content="${ids[0]}">`, ...(url ? [] : ['<meta name="basalt-palette-url" content="off">']), ...(anyGround ? [`<meta name="basalt-palette-grounds" content="${Object.entries(grounds).map(([id, [l, d]]) => `${id}:${l}:${d}`).join(" ")}">`] : [])];
  // An own entry only (fix pass 2): a palette named `constructor` must not read an inherited property as its ground.
  const themeColor = Object.hasOwn(grounds, ids[0]) ? [`<meta name="theme-color" media="(prefers-color-scheme: light)" content="${grounds[ids[0]][0]}" data-basalt-theme-color>`, `<meta name="theme-color" media="(prefers-color-scheme: dark)" content="${grounds[ids[0]][1]}" data-basalt-theme-color>`] : null;
  // Whether any composed palette tints the ground (a neutral group; a status step needs one): compose then refuses a basalt scope (build answer 6).
  const tints = defs.some((def) => def.neutral != null);
  return { ids, default: ids[0], url, css, metas, themeColor, head: paletteInit(ids, ids[0], url, anyGround ? grounds : null), advisories, tints };
}

/** `id=haze,hue=245,strength=50[,accent=255][,correct=false]` as derivePalette's input. */
export function parseDeriveSpec(spec) {
  const input = {};
  for (const part of String(spec).split(",").map((p) => p.trim()).filter(Boolean)) {
    const [key, value] = part.split("=");
    if (value === undefined) throw new Error(`--derive-palette ${spec}: "${part}" is not key=value`);
    if (key === "id") input.id = value;
    else if (key === "hue" || key === "strength") {
      const n = Number(value);
      if (value.trim() === "" || !Number.isFinite(n)) throw new Error(`--derive-palette ${spec}: ${key} ${JSON.stringify(value)} is not a number`);
      input.ground = { ...input.ground, [key]: n };
    } else if (key === "accent") {
      const n = Number(value);
      if (value.trim() === "" || !Number.isFinite(n)) throw new Error(`--derive-palette ${spec}: accent ${JSON.stringify(value)} is not a number`);
      input.accent = n;
    } else if (key === "correct") {
      if (value !== "true" && value !== "false") throw new Error(`--derive-palette ${spec}: correct is true or false`);
      input.correct = value === "true";
    } else throw new Error(`--derive-palette ${spec}: unknown key ${key} (the keys are id, hue, strength, accent, correct)`);
  }
  if (input.ground && (input.ground.hue === undefined || input.ground.strength === undefined)) throw new Error(`--derive-palette ${spec}: a ground is hue and strength together`);
  return input;
}

// Sets the theme before first paint: the stored choice, else the system's; the browser chrome's live theme-color tag for it, first in the head (DECISIONS 420);
// and a hardware key already seen this session.
const THEME_INIT = `(function(){var t,c,r=document.documentElement;try{t=localStorage.getItem("basalt-theme")}catch(e){}c=t==="light"||t==="dark"?t:"system";if(c==="system")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";r.setAttribute("data-theme",t);r.setAttribute("data-theme-choice",c);var h=document.head,m;if(h&&!h.querySelector("meta[name=theme-color]:not([data-basalt-theme-color])")){m=h.querySelector("meta[data-basalt-theme-color=live]");if(!m){m=document.createElement("meta");m.name="theme-color";m.setAttribute("data-basalt-theme-color","live");m.setAttribute("property","basalt-live");h.insertBefore(m,h.querySelector("meta[name=theme-color]"))}m.content=t==="dark"?"#000000":"#fafafa"}try{if(sessionStorage.getItem("basalt-keyboard")==="hardware")document.documentElement.setAttribute("data-keyboard","hardware")}catch(e){}})();`;

const THEME_COLOR = [
  '<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fafafa" data-basalt-theme-color>',
  '<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#000000" data-basalt-theme-color>',
];

// A page with the loops module sets a stored hold before first paint (React's loopsBootstrap), beside the theme's line.
// The modules that draw a loop (their own held rules travel with them), and the toggle's.
const LOOPING = new Set(["loops", "spinner", "braille", "sparkline", "ambient"]);
const LOOPS_INIT = `(function(){try{if(localStorage.getItem("basalt-loops")==="held")document.documentElement.setAttribute("data-loops","held")}catch(e){}})();`;

const read = (dir, name) => fs.readFileSync(path.join(dir, name), "utf8");
const exists = (dir, name) => fs.existsSync(path.join(dir, name));
// A script inside a page can't contain a closing tag or a comment opener.
const inlineScript = (code) => code.replace(/<\/script/gi, "<\\/script").replace(/<!--/g, "\\x3c!--");
const escapeRegExp = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A character the text doesn't contain, to mark a placeholder with (so a body that holds the usual one can't be misread). */
function unusedMark(text) {
  for (let c = 0xe000; c <= 0xf8ff; c++) if (!text.includes(String.fromCharCode(c))) return String.fromCharCode(c);
  throw new Error("the input holds every private-use character, so compose.mjs has none to mark its places with");
}

const isSpace = (c) => c === " " || c === "\t" || c === "\n" || c === "\r" || c === "\f"; // HTML's white space: not JavaScript's \s, which also takes a no-break space
const isAlpha = (c) => (c >= "a" && c <= "z") || (c >= "A" && c <= "Z");
// Elements whose content is text, not markup, in HTML: raw text (nothing ends it but its own end tag), and escapable raw text (character references work).
// `noscript` is raw text for a browser that runs scripts, which is the page's reader.
const RAW_TEXT = new Set(["style", "xmp", "iframe", "noembed", "noframes", "noscript"]);
const RCDATA = new Set(["title", "textarea"]);
// The HTML standard's list of HTML integration points in foreign content (13.2.6.5, "The rules for parsing tokens in foreign content"): an svg `foreignObject`, `desc`
// and `title`, and a MathML `annotation-xml` whose `encoding` is `text/html` or `application/xhtml+xml`. Their children are read as HTML. The standard's MathML text
// integration points (`mi`, `mo`, `mn`, `ms`, `mtext`) take HTML children too.
const SVG_HTML_POINTS = new Set(["foreignobject", "desc", "title"]);
const MATH_TEXT_POINTS = new Set(["mi", "mo", "mn", "ms", "mtext"]);
/**
 * The tag that starts at `i` (`<` then a letter, or `</` then a letter), read as a browser reads it: a name, then attributes whose quoted values may hold `>`.
 * Returns { name (lower case), end (after the `>`), close, selfClosing, attrs: [[name, value]], terminated }. A tag that the end of the text cuts off is not
 * terminated: the browser would take what follows it, the composer's own script included, for the rest of the tag.
 */
function readTag(s, i) {
  const n = s.length;
  const close = s[i + 1] === "/";
  let j = i + (close ? 2 : 1);
  const nameStart = j;
  while (j < n && !isSpace(s[j]) && s[j] !== "/" && s[j] !== ">") j++;
  const name = s.slice(nameStart, j).toLowerCase();
  const attrs = [];
  let selfClosing = false;
  while (j < n) {
    const c = s[j];
    if (c === ">") return { name, end: j + 1, close, selfClosing, attrs, terminated: true };
    if (c === "/") { selfClosing = s[j + 1] === ">"; j++; continue; }
    if (isSpace(c)) { j++; continue; }
    selfClosing = false;
    const attrStart = j;
    j++; // the first character of an attribute name may be anything, `=` included
    while (j < n && !isSpace(s[j]) && s[j] !== "/" && s[j] !== ">" && s[j] !== "=") j++;
    const attrName = s.slice(attrStart, j).toLowerCase();
    let m = j;
    while (m < n && isSpace(s[m])) m++;
    if (s[m] !== "=") { attrs.push([attrName, ""]); continue; }
    m++;
    while (m < n && isSpace(s[m])) m++;
    if (s[m] === '"' || s[m] === "'") {
      const e = s.indexOf(s[m], m + 1);
      attrs.push([attrName, s.slice(m + 1, e === -1 ? n : e)]);
      if (e === -1) return { name, end: n, close, selfClosing, attrs, terminated: false };
      j = e + 1;
    } else {
      const vStart = m;
      while (m < n && !isSpace(s[m]) && s[m] !== ">") m++;
      attrs.push([attrName, s.slice(vStart, m)]);
      j = m;
    }
  }
  return { name, end: n, close, selfClosing, attrs, terminated: false };
}

/** Where a `script` whose content starts at `from` ends (the index of its `</script`), by the browser's rules, which include the escaped states after `<!--`; -1 when it never does. */
function scriptEnd(s, from) {
  const re = /<!--|-->|<(\/?)script(?=[\t\n\f\r />])/gi;
  re.lastIndex = from;
  let state = "data";
  for (let m; (m = re.exec(s)); ) {
    if (m[0] === "<!--") {
      if (state === "data") { state = "escaped"; re.lastIndex = m.index + 2; } // `<!-->` ends at once: its `-->` starts two in
    } else if (m[0] === "-->") state = "data";
    else if (m[1]) { if (state === "doubleEscaped") state = "escaped"; else return m.index; }
    else if (state === "escaped") state = "doubleEscaped";
  }
  return -1;
}

/** Where the raw or escapable raw text of `name` that starts at `from` ends (the index of its end tag), or -1. */
function textEnd(s, name, from) {
  const re = new RegExp(`</${name}(?=[\\t\\n\\f\\r />])`, "gi");
  re.lastIndex = from;
  const m = re.exec(s);
  return m ? m.index : -1;
}

// The HTML standard's list of start tags that break out of foreign content (13.2.6.5, "The rules for parsing tokens in foreign content"), copied from it: one of these inside
// svg or math, outside an HTML integration point, is not part of the svg: the browser closes the svg or math and reads it as HTML. `font` does so with a color, face or size.
// compose.mjs does not follow that; it refuses the body and says what to write. An end tag `br` or `p` does the same.
const FOREIGN_BREAKOUT = new Set(["b", "big", "blockquote", "body", "br", "center", "code", "dd", "div", "dl", "dt", "em", "embed", "h1", "h2", "h3", "h4", "h5", "h6", "head", "hr", "i", "img", "li", "listing", "menu", "meta", "nobr", "ol", "p", "pre", "ruby", "s", "small", "span", "strong", "strike", "sub", "sup", "table", "tt", "u", "ul", "var"]);
const breaksOut = (name, attrs) => FOREIGN_BREAKOUT.has(name) || (name === "font" && attrs.some((a) => a[0] === "color" || a[0] === "face" || a[0] === "size"));
// The script types a browser runs as JavaScript (HTML standard, "JavaScript MIME type"), and `module`; no type, or an empty one, is JavaScript too.
const JS_TYPE = /^(?:|module|application\/(?:x-)?(?:ecma|java)script|text\/(?:x-)?(?:ecma|java)script(?:1\.[0-5])?|text\/(?:jscript|livescript))$/;

/**
 * The body read as a browser reads it, token by token: tags with their quoted attribute values, comments, CDATA in svg and math, and the raw and escapable raw text
 * of `script`, `style`, `title`, `textarea` and the like, at every depth. Every comment, script, style, title, textarea, noscript, svg, math and template at the top of
 * the body, and each top-level `meta` and `link`, is replaced by a placeholder, so no later pass looks inside it. restore() puts them back (with `bare`, without the
 * comments, which is what detection reads); saved[i] is { kind, text, inner, attrs, comments }. `whole` says the body holds a doctype or an html, head or body tag.
 * `tags` is every start tag at any depth, as { name, attrs }. `h1` is the text of the first top-level h1 (null when there is none or it never closes). Throws for anything that is never closed or that the end of the text cuts
 * off, since it would swallow the rest of the page, the composer's own script and closing tags included, and for what it will not model: foreign-content breakout, an
 * `annotation-xml` encoding containing an ampersand, `mglyph` and `malignmark` in a MathML text point, `plaintext`. `stats.frameVisits` counts the stack frames looked at.
 */
export function readBody(body, stats = {}) {
  const mark = unusedMark(body);
  const saved = [];
  const scripts = []; // executable HTML locations, including integration points, excluding inert templates
  const tags = []; // every start tag at any depth (in svg, math and templates too), as { name, attrs }: what the mono face's detection reads
  const n = body.length;
  const stack = []; // open svg, math and template elements, and what is inside them: { name, kind: "template" | "foreign" | "html", ns, text }
  let templates = 0;
  stats.frameVisits = 0;
  let out = "";
  let at = 0;
  let from = 0;
  let fromName = "";
  let whole = false;
  let cursor = 0; // the end of the last token: the text after it, to the next, is text
  let h1 = null; // { text, open } for the first top-level h1
  const comments = []; // [start, end] of every comment at any depth, not yet held
  const never = (what) => new Error(`${what} is never closed: it has no end, and it would swallow the rest of the page`);
  const cutOff = (what) => new Error(`${what} is cut off by the end of the body: it has no \`>\`, and it would take the rest of the page, compose.mjs's own script included, for its text`);
  const hold = (kind, start, end, inner = null, attrs = null) => {
    const inside = comments.filter((c) => c[0] >= start && c[1] <= end);
    for (const c of inside) comments.splice(comments.indexOf(c), 1);
    out += body.slice(at, start) + `${mark}${saved.push({ kind, text: body.slice(start, end), inner, attrs, comments: inside.map((c) => [c[0] - start, c[1] - start]) }) - 1}${mark}`;
    at = end;
  };
  const foreign = () => stack.length > 0 && stack[stack.length - 1].kind === "foreign";
  /** The tag at `i`, which must end. */
  const tagAt = (i) => {
    const tag = readTag(body, i);
    if (!tag.terminated) throw cutOff(`a tag (\`${body.slice(i, i + 24).replace(/\s+/g, " ")}…\`)`);
    if (!tag.close) for (const [name, value] of tag.attrs) {
      if (/^on/.test(name) && /\bBasalt\s*\??\.\s*init\s*\(/.test(stripJsComments(value, true))) throw new Error(`\`<${tag.name}>\` calls Basalt.init() in \`${name}\`: write the init call in an inline HTML script, not an event handler`);
    }
    if (!tag.close) tags.push({ name: tag.name, attrs: tag.attrs });
    return tag;
  };
  let i = 0;
  while ((i = body.indexOf("<", i)) !== -1) {
    if (h1?.open && !stack.length) h1.text += body.slice(cursor, i);
    const next = body[i + 1];
    if (body.startsWith("<!--", i)) {
      // Recoverable comment errors have different token boundaries: refuse them rather than swallowing their tail.
      const ending = /--!?>/.exec(body.slice(i + 4));
      if (body[i + 4] === '>' || body.slice(i + 4, i + 6) === '->' || ending?.[0] === '--!>') throw new Error("a comment has a nonstandard ending: write <!-- text -->");
      const e = ending ? i + 4 + ending.index : -1;
      if (e === -1) throw never("a comment");
      comments.push([i, e + 3]);
      if (!stack.length) hold("comment", i, e + 3);
      i = cursor = e + 3;
    } else if (next === "!" || next === "?") {
      if (body.startsWith("<![CDATA[", i) && foreign()) {
        const e = body.indexOf("]]>", i + 9);
        if (e === -1) throw never("a CDATA section");
        i = cursor = e + 3;
      } else {
        if (!stack.length && /^<!doctype/i.test(body.slice(i, i + 9))) whole = true;
        const e = body.indexOf(">", i);
        if (e === -1) throw cutOff("a declaration (`<!` or `<?`)");
        i = cursor = e + 1; // a bogus comment
      }
    } else if (next === "/" && isAlpha(body[i + 2] ?? "")) {
      const tag = tagAt(i);
      if (foreign() && (tag.name === "br" || tag.name === "p")) throw breakout(tag.name, stack[stack.length - 1].ns);
      // The element it closes: the top frame first, and only when that is not it, down the stack.
      let hit = -1;
      for (let k = stack.length - 1; k >= 0; k--) {
        stats.frameVisits++;
        if (stack[k].name === tag.name) { hit = k; break; }
      }
      if (foreign() && (hit === -1 || stack[hit].ns === "template")) throw new Error(`\`</${tag.name}>\` inside \`<${stack[stack.length - 1].ns}>\` may leave foreign content: close the foreign elements before this HTML end tag`);
      if (hit !== -1) {
        for (let k = hit; k < stack.length; k++) if (stack[k].kind === "template") templates--;
        stack.length = hit;
        if (!stack.length) hold(fromName, from, tag.end);
      }
      if (!stack.length && tag.name === "h1" && h1?.open) h1.open = false;
      i = cursor = tag.end;
    } else if (next === "/") {
      const e = body.indexOf(">", i);
      if (e === -1) throw cutOff("a `</`");
      i = cursor = e + 1; // `</` and not a letter: a bogus comment
    } else if (isAlpha(next ?? "")) {
      const tag = tagAt(i);
      const name = tag.name;
      if (foreign()) {
        const top = stack[stack.length - 1];
        if (breaksOut(name, tag.attrs)) throw breakout(name, top.ns, top.ns === "svg" && stack.some((frame) => frame.ns === "svg" && frame.name === "text"));
        // A spelling does not switch namespaces in foreign content. The dispatcher exception is svg in MathML annotation-xml.
        const ns = top.ns === "math" && top.name === "annotation-xml" && name === "svg" ? "svg" : top.ns;
        if (name === "script" && ns === "svg") throw new Error("`<script>` inside `<svg>` is refused: write executable scripts in HTML outside the svg");
        let html = false;
        let text = false;
        if (ns === "svg") html = SVG_HTML_POINTS.has(name);
        else if (ns === "math") {
          text = MATH_TEXT_POINTS.has(name);
          if (name === "annotation-xml") {
            const encoding = tag.attrs.find((a) => a[0] === "encoding")?.[1] ?? "";
            if (encoding.includes("&")) throw new Error("`<annotation-xml>` has an `encoding` containing an ampersand: write the encoding literally (encoding=\"text/html\"), because compose.mjs does not decode references to decide what an element holds");
            html = /^(?:text\/html|application\/xhtml\+xml)$/i.test(encoding);
          }
          html = html || text;
        }
        if (!tag.selfClosing) stack.push({ name, kind: html ? "html" : "foreign", ns, text });
        i = cursor = tag.end;
        continue;
      }
      // HTML content: at the top of the body, or inside a template, or inside an integration point
      const top = stack[stack.length - 1];
      if (top?.text && (name === "mglyph" || name === "malignmark")) throw new Error(`\`<${name}>\` inside \`<${top.name}>\` stays MathML, which compose.mjs does not follow: use a complete MathML fragment without this text-point exception, or put HTML in <annotation-xml encoding="text/html">`);
      if (name === "svg" || name === "math" || name === "template") {
        if (name === "template" || !tag.selfClosing) {
          if (!stack.length) { from = i; fromName = name; }
          stack.push({ name, kind: name === "template" ? "template" : "foreign", ns: name, text: false });
          if (name === "template") templates++;
        }
        i = cursor = tag.end;
        continue;
      }
      if (name === "plaintext") throw new Error("`<plaintext>` is refused: it makes the rest of the page text, so compose.mjs's own script and closing tags would be shown as text");
      if (name === "script") {
        if (tag.attrs.find((a) => a[0] === "type")?.[1].includes("&")) throw new Error('`<script>` has an encoded type: write the type literally (type="text/javascript")');
        const e = scriptEnd(body, tag.end);
        if (e === -1) throw never("`<script>`");
        const end = tagAt(e).end;
        const inner = body.slice(tag.end, e);
        if (!templates) scripts.push({ inner, attrs: tag.attrs });
        if (!stack.length) hold("script", i, end, inner, tag.attrs);
        i = cursor = end;
      } else if (RAW_TEXT.has(name) || RCDATA.has(name)) {
        const e = textEnd(body, name, tag.end);
        if (e === -1) throw never(`\`<${name}>\``);
        const end = tagAt(e).end;
        if (!stack.length) hold(name === "style" || name === "title" ? name : "raw", i, end, body.slice(tag.end, e), tag.attrs);
        i = cursor = end;
      } else {
        if (!stack.length) {
          if (name === "html" || name === "head" || name === "body") whole = true;
          else if (name === "meta" || name === "link") {
            const keys = new Set(tag.attrs.map(([key]) => key));
            const microdata = keys.has("itemprop") && (name === "meta"
              ? keys.has("content") && !["name", "http-equiv", "charset", "property"].some((key) => keys.has(key))
              : keys.has("href") && !keys.has("rel"));
            if (!microdata) hold("head", i, tag.end, null, tag.attrs);
          }
          else if (name === "h1" && !h1) h1 = { text: "", open: true };
          else if (name === "img" && h1?.open) h1.text += tag.attrs.find(([key]) => key === "alt")?.[1] ?? ""; // an image in the heading is read by its words
        }
        i = cursor = tag.end;
      }
    } else {
      // A `<` that starts no tag is text: the text before it was added at the top of the loop, so the next addition starts here, and nothing is counted twice.
      cursor = i;
      i++;
    }
  }
  if (stack.length) throw never(`\`<${stack[0].name}>\``);
  out += body.slice(at);
  // The placeholder, with the white space after it (restore() puts the saved text back and keeps the white space).
  const placeholder = new RegExp(`${mark}(\\d+)${mark}(\\s*)`, "g");
  const blank = (item) => { let text = item.text; for (const [a, b] of [...item.comments].reverse()) text = text.slice(0, a) + " " + text.slice(b); return text; };
  return {
    text: out, saved, scripts, tags, placeholder, mark, whole, h1: h1 && !h1.open ? h1.text.trim() : null,
    // The text put back; with `bare`, as detection reads it: no comment (an HTML one, or one in a nested element, or in a script).
    restore: (s, bare = false) => s.replace(placeholder, (_, k, ws) => {
      const item = saved[Number(k)];
      if (!bare) return item.text + ws;
      if (item.kind === "comment") return " " + ws;
      if (item.kind === "script" && JS_TYPE.test((item.attrs.find((a) => a[0] === "type")?.[1] ?? "").trim().toLowerCase())) return item.text.replace(item.inner, () => stripJsComments(item.inner)) + ws;
      return blank(item) + ws;
    }),
  };
}

/** The error for HTML inside svg or math. */
function breakout(name, ns, svgText = false) {
  if (svgText) return new Error(`\`<${name}>\` inside SVG \`<text>\` is HTML that a browser lifts out of the svg: use <tspan> for chart labels (dy for line breaks, baseline-shift for subscripts, font-weight for bold)`);
  return new Error(`\`<${name}>\` inside \`<${ns}>\` is HTML in foreign content, which a browser lifts out of the ${ns}, so compose.mjs cannot tell where the rest of the page is: HTML inside ${ns} must be inside ${ns === "svg" ? "foreignObject" : "an annotation-xml with encoding=\"text/html\""}`);
}

/**
 * A `meta` or `link` a body may carry into the head: ordinary named metadata, its icon and its share card. Returns the tag as written, or throws
 * for any other, because compose owns the charset, viewport and colour scheme, and a stylesheet or preload would reach for the network.
 */
export function headTag(tag, attrs = readTag(tag, 0).attrs) {
  const name = tag.match(/^<(meta|link)/i)[1].toLowerCase();
  const a = {};
  for (const [k, v] of attrs) a[k] ??= v; // the first of a repeated attribute wins, as in a browser
  const refuse = (why) => new Error(`${tag.length > 90 ? `${tag.slice(0, 87)}...` : tag}: ${why}. A body may carry <meta name="description" content>, named metas for robots, author, referrer and keywords, <meta property="og:..." content>, <meta name="twitter:..." content>, <link rel="icon" href="data:...">, <link rel="apple-touch-icon" href="data:..."> and <link rel="canonical" href>; compose.mjs writes the rest of the head`);
  const allowed = name === "meta" ? ["name", "property", "content"] : ["rel", "href", "type", "sizes", "media"];
  for (const k of Object.keys(a)) if (!allowed.includes(k)) throw refuse(`${name === "meta" ? "a meta" : "a link"} with \`${k}\` is not accepted`);
  if (name === "meta") {
    const wanted = a.name?.toLowerCase();
    const prop = a.property?.toLowerCase();
    if (!("content" in a)) throw refuse("a meta needs `content`");
    const named = ["description", "robots", "author", "referrer", "keywords"].includes(wanted) || wanted?.startsWith("twitter:");
    if (!((named && prop === undefined) || (prop?.startsWith("og:") && wanted === undefined))) throw refuse("this meta is not accepted");
  } else {
    const rel = a.rel?.toLowerCase().trim();
    if (!a.href) throw refuse("a link needs `href`");
    if (rel !== "icon" && rel !== "apple-touch-icon" && rel !== "canonical") throw refuse(`\`rel="${a.rel ?? ""}"\` is not accepted`);
    if (rel !== "canonical" && !/^data:/i.test(a.href)) throw refuse("an icon's href must be a data: URL, because a page is one file with no network");
  }
  return tag;
}

/** Every class name the text gives an element: class="a b", className = "a", classList.add("a", "b"). */
function classesIn(text) {
  const found = new Set();
  const add = (list) => list.split(/\s+/).forEach((c) => c && found.add(c));
  for (const m of text.matchAll(/\bclass(?:Name)?\s*[=:]\s*\\?(["'`])([^"'`]*?)\\?\1/g)) add(m[2]);
  for (const m of text.matchAll(/classList\s*\.\s*(?:add|remove|toggle|replace)\s*\(([^)]*)\)/g)) for (const s of m[1].matchAll(/["'`]([^"'`]+)["'`]/g)) add(s[1]);
  return found;
}

/**
 * JavaScript with its comments taken out. Strings, template literals and regular expressions are copied whole, so a `//` in a URL or a quote in a
 * regular expression is not mistaken for a comment or a string. Each comment becomes one space (or the line's end), so two words never join.
 * With maskLiterals, quoted text is replaced by a literal zero and spaces for lexical init detection. This is not a JavaScript parser (README: Known limits).
 */
export function stripJsComments(code, maskLiterals = false) {
  const literal = (text) => maskLiterals ? "0" + " ".repeat(Math.max(0, text.length - 1)) : text;
  let out = "";
  let i = 0;
  const n = code.length;
  const regexAfter = /[(,=:[!&|?{};+\-*%<>~^]$/;
  const wordAfter = /(?:^|[^\w$.])(?:return|typeof|instanceof|in|of|new|delete|void|throw|case|do|else|yield|await)$/;
  while (i < n) {
    const c = code[i];
    const d = code[i + 1];
    if (c === "/" && d === "/") {
      while (i < n && code[i] !== "\n") i++;
    } else if (c === "/" && d === "*") {
      const end = code.indexOf("*/", i + 2);
      i = end === -1 ? n : end + 2;
      out += " ";
    } else if (c === '"' || c === "'") {
      let j = i + 1;
      while (j < n && code[j] !== c && code[j] !== "\n") j += code[j] === "\\" ? 2 : 1;
      out += literal(code.slice(i, j + 1));
      i = j + 1;
    } else if (c === "`") {
      // A template literal, with `${ }` nested: copied whole, comments inside an expression included.
      let j = i + 1;
      let depth = 0;
      while (j < n && !(code[j] === "`" && depth === 0)) {
        if (code[j] === "\\") j += 2;
        else if (code[j] === "$" && code[j + 1] === "{") { depth++; j += 2; } else if (code[j] === "}" && depth > 0) { depth--; j++; } else if (code[j] === "`" && depth > 0) { const end = code.indexOf("`", j + 1); j = end === -1 ? n : end + 1; } else j++;
      }
      out += literal(code.slice(i, j + 1));
      i = j + 1;
    } else if (c === "/") {
      const before = out.trimEnd();
      if (before === "" || regexAfter.test(before) || wordAfter.test(before)) {
        let j = i + 1;
        let inClass = false;
        while (j < n && code[j] !== "\n" && (inClass || code[j] !== "/")) {
          if (code[j] === "\\") j++;
          else if (code[j] === "[") inClass = true;
          else if (code[j] === "]") inClass = false;
          j++;
        }
        out += literal(code.slice(i, j + 1));
        i = j + 1;
      } else { out += c; i++; }
    } else { out += c; i++; }
  }
  return out;
}

export const stripCssComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, " ");

/**
 * Which modules and icons a body needs. `manifest` is parts/manifest.json, `icons` the names parts/icons.json has.
 * Returns { modules: [names, in the manifest's order], icons: [names, in icons.json's order], glyphs: [core glyph names, in glyphs.json's order] }.
 */
export function detect(text, manifest, iconNames, { all = false, use = [], glyphNames = [] } = {}) {
  const classes = classesIn(text);
  const tags = new Set([...text.matchAll(/<([a-zA-Z][\w-]*)[\s/>]/g)].map((m) => m[1].toLowerCase()));
  const wanted = new Set(use);
  for (const [name, m] of Object.entries(manifest.modules)) {
    if (all) wanted.add(name);
    else if (
      (m.classes ?? []).some((c) => classes.has(c)) ||
      (m.tags ?? []).some((t) => tags.has(t)) ||
      (m.attrs ?? []).some((a) => new RegExp(`(?<![\\w-])${escapeRegExp(a)}(?![\\w-])`).test(text)) ||
      (m.text ?? []).some((re) => new RegExp(re).test(text))
    ) wanted.add(name);
  }
  // A module's requirements come with it, to a fixed point.
  for (let grew = true; grew;) {
    grew = false;
    for (const name of [...wanted]) for (const need of manifest.modules[name].requires ?? []) if (!wanted.has(need)) { wanted.add(need); grew = true; }
  }
  const modules = Object.keys(manifest.modules).filter((n) => wanted.has(n));
  // An icon is in when its name sits in quotes in the body (data-icon="Trash", icon: 'Trash') or a module in use draws it.
  const named = new Set();
  for (const name of iconNames) if (all || new RegExp(`["'\`]${name}["'\`]`).test(text)) named.add(name);
  for (const m of modules) for (const name of manifest.modules[m].icons ?? []) named.add(name);
  // A core glyph is in when the body draws it (data-glyph="home") or a module in use draws it itself.
  const drawn = new Set();
  for (const m of text.matchAll(/\bdata-glyph\s*=\s*\\?["']?([\w-]+)/g)) drawn.add(m[1]);
  for (const m of modules) for (const name of manifest.modules[m].glyphs ?? []) drawn.add(name);
  return { modules, icons: iconNames.filter((n) => named.has(n)), glyphs: glyphNames.filter((n) => all || drawn.has(n)) };
}

/**
 * A `<style>`'s `media` (the one attribute kept, as written, so a print-only or dark-only rule stays that on the page), or undefined. compose.mjs writes the
 * style itself, so any other attribute would be lost without a word: it is refused by name instead.
 */
function styleMedia(attrs) {
  const other = attrs.find(([key]) => key !== "media");
  if (other) throw new Error(`\`<style ${other[0]}>\` is not accepted: compose.mjs keeps a style's \`media\` and no other attribute, because it writes the style into the head itself`);
  return attrs.find(([key]) => key === "media")?.[1]; // the first of a repeated attribute wins, as in a browser
}

/** Whether a URL stays in the page: a fragment, an inline `data:` or `blob:` document, `about:` or a script URL, or `mailto:` and `tel:`, which load nothing. */
const staysInFile = (url) => /^(?:#|(?:data|blob|about|javascript|mailto|tel):)/i.test(url.trim()) || url.trim() === "";

/**
 * Every `src`, `href`, `data` (and `srcset`, `poster`, `xlink:href`) on a tag and every `url()` and `@import` in a style that leaves the file, as a line each:
 * a page is one file with no network, and the composer refused only a `link` or `meta` that said otherwise. A `link rel="canonical"` names the page's own address and loads
 * nothing; an `<a href>` is a link the reader follows, not a load, but it too leaves the file and is listed (the warning says which). Each is listed once.
 */
function externalReferences(held, markup) {
  const found = new Set();
  // The URLs of a srcset, read the way HTML reads one: a URL runs to whitespace (a data: URL's own commas included; trailing commas end the
  // candidate), then its descriptors run to the next comma outside parentheses.
  const srcsetUrls = (value) => {
    const out = [];
    let at = 0;
    while (at < value.length) {
      while (at < value.length && /[\s,]/.test(value[at])) at++;
      let end = at;
      while (end < value.length && !/\s/.test(value[end])) end++;
      let url = value.slice(at, end);
      const bare = url.replace(/,+$/, "");
      at = end;
      if (bare.length === url.length) {
        for (let depth = 0; at < value.length && (depth > 0 || value[at] !== ","); at++) depth += value[at] === "(" ? 1 : value[at] === ")" ? -1 : 0;
      }
      url = bare;
      if (url) out.push(url);
    }
    return out;
  };
  const tags = (text) => {
    for (let at = text.indexOf("<"); at !== -1; at = text.indexOf("<", at + 1)) {
      if (!isAlpha(text[at + 1] ?? "")) continue;
      const tag = readTag(text, at);
      if (!tag.terminated) continue;
      const rel = tag.attrs.find(([key]) => key === "rel")?.[1].toLowerCase().trim();
      for (const [key, value] of tag.attrs) {
        if (tag.name === "link" && rel === "canonical" && key === "href") continue;
        if (key === "style") for (const url of cssUrls(value)) found.add(`<${tag.name} style> url(${url})`);
        if (!["src", "href", "xlink:href", "data", "poster", "srcset"].includes(key)) continue;
        const urls = key === "srcset" ? srcsetUrls(value) : [value];
        for (const url of urls) {
          if (url && !staysInFile(url)) found.add(`<${tag.name} ${key}="${url}">${tag.name === "a" || tag.name === "area" ? " (a link)" : ""}`);
          // A script link stays in the file but runs code when followed: listed, so a link written from data is seen (the safe-sinks rule; Basalt.safeHref refuses it).
          else if (/^\s*javascript:/i.test(url)) found.add(`<${tag.name} ${key}="${url.slice(0, 40)}"> (a script link: runs code when followed)`);
        }
      }
      at = tag.end - 1;
    }
  };
  const cssUrls = (css) => [...stripCssComments(css).matchAll(/url\(\s*(?:"([^"]*)"|'([^']*)'|([^)\s]*))\s*\)|@import\s+(?:"([^"]*)"|'([^']*)')/gi)].map((m) => m[1] ?? m[2] ?? m[3] ?? m[4] ?? m[5]).filter((url) => url && !staysInFile(url));
  tags(markup);
  for (const item of held.saved) {
    if (item.kind === "style") for (const url of cssUrls(item.inner)) found.add(`<style> url(${url})`);
    else if (item.kind === "script") { const src = item.attrs?.find(([key]) => key === "src")?.[1]; if (src && !staysInFile(src)) found.add(`<script src="${src}">`); }
    else if (item.kind === "head") continue; // refused unless a data: icon or a canonical address
    else if (item.kind !== "comment" && item.kind !== "title") tags(item.text);
  }
  return [...found];
}

// A brand file (`brand/**/*.svg`) is never edited, and every one carries a `<title>` build note that shows as a tooltip and can be announced. `brandSvg` is the one way to inline one: the
// root takes `aria-hidden="true"`, `focusable="false"` and `data-brand` (core.css gives it `pointer-events: none`), and every `title` is dropped from the copy in the page, so the link or
// the element round it carries the name. A body marks a pasted file with `data-brand` on its `svg`; compose finishes it. sites/build.mjs calls it for every `brand/` svg it includes.
const BRAND_ROOT = /^(\s*(?:<\?xml[\s\S]*?\?>\s*)?(?:<!--[\s\S]*?-->\s*)*)<svg((?:"[^"]*"|'[^']*'|[^>"'])*)>/i;
const BRAND_TITLE = /<title\b[^>]*>[\s\S]*?<\/title\s*>|<title\b[^>]*\/>/gi;
/**
 * The removed modules a body still uses, read the way detect() reads a module's classes, attributes and text: [{ name, instead }], in the manifest's
 * order. Nothing is added for them; the page is written and the warning says what to write instead.
 */
export function removedIn(text, manifest) {
  const classes = classesIn(text);
  return Object.entries(manifest.removed ?? {}).filter(([, m]) =>
    (m.classes ?? []).some((c) => classes.has(c)) ||
    (m.attrs ?? []).some((a) => new RegExp(`(?<![\\w-])${escapeRegExp(a)}(?![\\w-])`).test(text)) ||
    (m.text ?? []).some((re) => new RegExp(re).test(text))
  ).map(([name, m]) => ({ name, instead: m.instead }));
}

export function brandSvg(text) {
  const root = BRAND_ROOT.exec(text);
  if (!root) throw new Error("brandSvg takes the text of one SVG file: <svg …>…</svg>");
  const kept = root[2].replace(/\s+(?:aria-hidden|focusable|data-brand)(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>"']+))?/gi, "");
  const selfClosed = kept.endsWith("/");
  const attributes = selfClosed ? kept.slice(0, -1) : kept;
  return `${root[1]}<svg${attributes} aria-hidden="true" focusable="false" data-brand${selfClosed ? "/" : ""}>${text.slice(root[0].length).replace(BRAND_TITLE, "")}`;
}

/** A script element a browser runs: no type, an empty one, a JavaScript type or `module` (the test callsInit uses). */
const executable = (item) => JS_TYPE.test((item.attrs.find((a) => a[0] === "type")?.[1] ?? "").trim().toLowerCase());
/**
 * An attribute value as the browser reads it: numeric character references, and every named reference that stands for an ASCII character (the
 * only ones that can spell a class, a URL's scheme or a mono name; none stands for a letter but `fjlig`, or for a space or a hyphen-minus), so
 * `class="x&#32;mono"` and `href="javascript&colon;…"` read as written. Any other named reference stays, and can't make a word that matters here.
 */
const ASCII_REFS = { Tab: "\t", NewLine: "\n", excl: "!", quot: '"', QUOT: '"', num: "#", dollar: "$", percnt: "%", amp: "&", AMP: "&", apos: "'", lpar: "(", rpar: ")", ast: "*", midast: "*", plus: "+", comma: ",", period: ".", sol: "/", colon: ":", semi: ";", lt: "<", LT: "<", equals: "=", gt: ">", GT: ">", quest: "?", commat: "@", lsqb: "[", lbrack: "[", bsol: "\\", rsqb: "]", rbrack: "]", Hat: "^", lowbar: "_", UnderBar: "_", grave: "`", DiacriticalGrave: "`", lcub: "{", lbrace: "{", verbar: "|", vert: "|", VerticalLine: "|", rcub: "}", rbrace: "}", fjlig: "fj" };
const LEGACY_REFS = new Set(["amp", "AMP", "lt", "LT", "gt", "GT", "quot", "QUOT"]); // the ones above a browser also reads without their `;`
const codePoint = (n) => (n === 0 || n > 0x10ffff || (n >= 0xd800 && n <= 0xdfff) ? "\uFFFD" : String.fromCodePoint(n));
export const decodeAttr = (value) => value.replace(/&(?:#[xX]([0-9a-fA-F]+);?|#([0-9]+);?|([A-Za-z][A-Za-z0-9]*)(;?))/g, (ref, hex, dec, name, semi) => {
  if (hex !== undefined) return codePoint(parseInt(hex, 16));
  if (dec !== undefined) return codePoint(Number(dec));
  return Object.hasOwn(ASCII_REFS, name) && (semi || LEGACY_REFS.has(name)) ? ASCII_REFS[name] : ref;
});
/** CSS text with its comments out and its escapes read (`\47 eist` is `Geist`), so a mono name can't hide behind either. */
const cssText = (css) => stripCssComments(css).replace(/\\([0-9a-fA-F]{1,6})[ \t\n\r\f]?|\\([^\n0-9a-fA-F])/g, (_, hex, ch) => (hex ? codePoint(parseInt(hex, 16)) : ch));
/** Whether CSS names the mono family: the token or a mono type role (custom properties, so in their own case), or the face (a family name, in any case). */
const namesMono = (css) => { const text = cssText(css); return /font-family-mono|-mono\)|--bh-xs-mono|--bh-sm-mono/.test(text) || /geist\s+mono/i.test(text); };
/** The attributes that carry a font: `style`, SVG's `font-family` and `font`, and the old `<font face>`. */
const FONT_ATTRS = new Set(["style", "font-family", "font", "face"]);
/** A `javascript:` URL as the URL parser reads it: leading and trailing C0 controls and spaces dropped, tabs and line breaks removed anywhere. */
const scriptUrl = (value) => /^javascript:/i.test(decodeAttr(value).replace(/^[\0-\x20]+|[\0-\x20]+$/g, "").replace(/[\t\n\r]/g, ""));

/**
 * Whether a body runs author script (micro-details m8, X8): an executable `<script>` outside a template, an event handler attribute (`on…`, in any case) on any
 * element, or a `javascript:` URL (its value decoded). Markup, classes or styles a script sets at run time can't be read before it runs. `body` is a body's
 * text, or what readBody made of one.
 */
export function runsScript(body) {
  const held = typeof body === "string" ? readBody(body) : body;
  return held.scripts.some(executable) || held.tags.some((tag) => tag.attrs.some(([name, value]) => /^on[a-z]/.test(name) || scriptUrl(value)));
}

/**
 * Whether a page can draw Geist Mono, so its face goes in (micro-details m8, X8). It leans towards keeping the face: any of these is enough.
 *   1. `all`;  2. a module in `manifest.mono.modules` is on the page;  3. any element, at any depth, has a tag, class or attribute in `manifest.mono` (read
 *   from the tokenizer, quoted or not, decoded, comments ignored), or the body has a `<noscript>` (its content is text to the tokenizer, and markup to a
 *   reader without script);  4. an author `<style>`, a `<style>` inside an svg, math or template, or a font-bearing attribute (`style`, `font-family`, `font`,
 *   `face`) names the mono family (text that merely spells the name does not);  5. the page runs author script (runsScript), unless `scriptsDrawMono` is
 *   false: a build that knows its scripts draw no mono says so. A manifest with no `mono` (a skill folder built before it) keeps the face.
 */
function drawsMono(held, styles, modules, manifest, { all, scriptsDrawMono }) {
  const mono = manifest.mono;
  if (all || !mono) return true;
  if (modules.some((name) => mono.modules.includes(name))) return true;
  for (const tag of held.tags) {
    if (mono.tags.includes(tag.name) || tag.name === "noscript") return true;
    for (const [name, value] of tag.attrs) {
      if (mono.attributes.includes(name)) return true;
      if (name === "class" && decodeAttr(value).split(/[\t\n\f\r ]+/).some((c) => mono.classes.includes(c))) return true;
      if (FONT_ATTRS.has(name) && namesMono(decodeAttr(value))) return true;
    }
  }
  if (styles.some((style) => namesMono(style.css))) return true;
  // A style inside an svg, math or template is held whole by the tokenizer: its content, without comments, is read from the held text.
  const nested = held.saved.flatMap((item, k) => (item.kind === "svg" || item.kind === "math" || item.kind === "template"
    ? [...held.restore(`${held.mark}${k}${held.mark}`, true).matchAll(/<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi)].map((m) => m[1])
    : []));
  if (nested.some(namesMono)) return true;
  return scriptsDrawMono !== false && runsScript(held);
}

/**
 * The page for a body fragment. Options: fonts (default true), lang ("en"), all (every module), parts (the folder of parts), scriptsDrawMono (default true:
 * a page with author script keeps Geist Mono, since what a script draws can't be read; false says the page's scripts and handlers draw no mono, and turns
 * off that one rule, never the static ones. For a build that knows its scripts, not for an agent writing a page).
 * Returns { html, modules, icons, glyphs, built, external, mono, bytes } (mono: whether the Geist Mono face is inlined) (external: what the body references that leaves the file; built: { module: the module whose script builds it } for a module the body never triggers). Throws an Error with a plain message for input it can't use.
 */
/** The palette scope checks on one piece of markup (see compose): real start tags only, so tag-looking text inside an attribute value is never read. */
function checkPaletteScopes(text, tints) {
  let tagEnd = 0;
  for (const tag of text.matchAll(/<([a-zA-Z][\w-]*)/g)) {
    if (tag.index < tagEnd) continue;
    const read = readTag(text, tag.index);
    tagEnd = read.end;
    const named = read.attrs.find((a) => a[0] === "data-palette");
    if (!named || !named[1] || !String(named[1]).trim()) continue;
    const id = String(named[1]).trim();
    const cls = read.attrs.find((a) => a[0] === "class")?.[1] ?? "";
    if (!String(cls).split(/\s+/).includes("palette-scope")) throw new Error(`<${tag[1]} data-palette="${id}"> names a palette without class="palette-scope": a scope is an element with class="palette-scope" and data-palette="${id}"`);
    if (tints && id === "basalt") throw new Error(`<${tag[1]} data-palette="basalt">: a basalt scope on a page composed with a palette that tints the ground (one with a neutral group) is not supported yet, because it would inherit that palette's surfaces and inks. For Basalt's colours on Basalt's ground there, scope a palette with no neutral group (a definition with an id alone) and name it instead.`);
  }
}

export function compose(body, { fonts = true, lang = "en", all = false, parts = path.join(here, "parts"), baseDir = process.cwd(), scriptsDrawMono = true, palettes = null } = {}) {
  if (!/^[A-Za-z]{2,3}(-[A-Za-z0-9]{2,8})*$/.test(lang)) throw new Error(`"${lang}" is not a language code`);
  const manifest = JSON.parse(read(parts, "manifest.json"));
  const iconFile = JSON.parse(read(parts, "icons.json"));
  const glyphFile = JSON.parse(read(parts, "glyphs.json"));

  // Comments, scripts, styles, svgs and templates are looked at for what they are, never for markup inside them.
  const held = readBody(body);
  let markup = held.text;
  if (held.whole) throw new Error("the input is a whole page; give compose.mjs the body fragment only (the HTML that goes inside <body>)");
  const use = [];
  // A diagram's service marks (DECISIONS 292, 2.6): the bundled ids a page names (in its cards, or in a <!-- basalt:marks … --> comment for a figure drawn
  // from script) and its own marks, read into the page. One rule a mark, however many cards use it.
  const marks = { named: [], used: new Map(), baseDir, file: null, parts };
  const styles = [];
  const headTags = [];
  let title = null;
  markup = markup.replace(held.placeholder, (all$, i, ws) => {
    const { kind, text, inner, attrs } = held.saved[Number(i)];
    if (kind === "style") { styles.push({ css: inner.trim(), media: styleMedia(attrs) }); return ""; }
    if (kind === "title" && title === null) { title = inner.trim(); return ""; }
    if (kind === "head") { headTags.push(headTag(text.trim(), held.saved[Number(i)].attrs)); return ""; }
    if (kind === "svg" && readTag(text, 0).attrs.some((a) => a[0] === "data-brand")) return brandSvg(text) + ws;
    const named = kind === "comment" && text.match(/^<!--\s*basalt:marks\s+([\s\S]*?)-->$/);
    if (named) { marks.named.push(...named[1].split(/[\s,]+/).filter(Boolean)); return ws; }
    const directive = kind === "comment" && text.match(/^<!--\s*basalt:use\s+([\s\S]*?)-->$/);
    if (!directive) return all$;
    use.push(...directive[1].split(/[\s,]+/).filter(Boolean));
    return ws;
  });
  for (const name of use) {
    if (Object.hasOwn(manifest.removed ?? {}, name)) throw new Error(`basalt:use names "${name}", which was taken out of the skill (live-app parts are React's alone); use ${manifest.removed[name].instead}`);
    if (!Object.hasOwn(manifest.modules, name)) throw new Error(`basalt:use names "${name}", which is not a module (modules: ${Object.keys(manifest.modules).join(", ")})`);
  }
  // A palette scope (cimip-gaps-3 T10) is any element with class="palette-scope" and a named palette: an element that names a palette by value without the
  // class would inherit the outer palette's surfaces and paint no ground of its own. An attribute with no value (the command menu's
  // <script type="application/json" data-palette>) names none. A basalt scope on a page composed with a palette that tints the ground (a neutral group)
  // is not supported yet (build answer 6): any composed palette can become the root, so the check reads no nesting. Both checks read the body's real
  // tags and each held <template>'s, never text inside an attribute value.
  const templates = held.saved.flatMap((item, k) => (item.kind === "template" ? [held.restore(`${held.mark}${k}${held.mark}`, true)] : []));
  for (const text of [markup, ...templates]) checkPaletteScopes(text, Boolean(palettes?.tints));
  // A page composed with --palettes carries the palettes' runtime (another tab's choice, the link's palette cleared by a choice), with or without a chooser.
  if (palettes && "palettes" in manifest.modules) use.push("palettes");

  const diagramNotes = [];
  const content = held.restore(writeDiagrams(markup, held, parts, diagramNotes, marks)).replace(/^\s+/, "");
  title ||= held.h1 || "Untitled page"; // an empty <title> names nothing: the heading does

  // Detection reads markup and code, never comments: a word written about in a comment (an HTML one, or one inside a script or a style) brings nothing in.
  const code = `${held.restore(markup, true)}\n${styles.map((style) => stripCssComments(style.css)).join("\n")}`;
  let chosen = detect(code, manifest, Object.keys(iconFile.icons), { all, use, glyphNames: Object.keys(glyphFile) });
  // A module taken out of the skill (HTML skill audit, 29 Nov 2026): its markup is no longer styled or run, so the body is told, by name, what to write instead.
  const removed = removedIn(code, manifest);
  // The diagram viewer (DECISIONS 310): a page with a figure has "Expand" and its dialog, unless every figure on it says "zoom": false. A figure drawn from
  // script (Basalt.diagram) may want it, so it counts.
  if (chosen.modules.includes("diagram") && !chosen.modules.includes("diagram-zoom") && "diagram-zoom" in manifest.modules && zoomWanted(held, code)) {
    chosen = detect(code, manifest, Object.keys(iconFile.icons), { all, use: [...use, "diagram-zoom"], glyphNames: Object.keys(glyphFile) });
  }
  // A module the body never triggers, which is in only because another module's script builds its markup (the palette's rows and key chips).
  const bare = { ...manifest, modules: Object.fromEntries(Object.entries(manifest.modules).map(([n, m]) => [n, { ...m, requires: [] }])) };
  const direct = detect(code, bare, [], { all, use }).modules;
  const built = Object.fromEntries(chosen.modules.filter((n) => !direct.includes(n)).flatMap((n) => chosen.modules.filter((m) => (manifest.modules[m].builds ?? []).includes(n)).slice(0, 1).map((m) => [n, m])));

  for (const id of marks.named) useMark(marks, id, null);
  const markCss = chosen.modules.includes("diagram") ? markRules(marks) : "";
  // A page composed with --palettes (loadPalettes) carries their CSS after the modules', and its head line and metas after the theme's.
  // With palettes, each stylesheet that reads a palette hook comes from parts/palettes/ (the plain one has the hooks taken out: a plain page pays nothing).
  const sheet = (n) => (palettes && exists(parts, `palettes/${n}.css`) ? read(parts, `palettes/${n}.css`) : read(parts, `${n}.css`));
  const css = [sheet("core"), ...chosen.modules.filter((n) => exists(parts, `${n}.css`)).map(sheet), markCss, palettes ? palettes.css : ""].join("");
  const icons = Object.fromEntries(chosen.icons.map((n) => [n, iconFile.icons[n]]));
  const script = [
    read(parts, "core.js"),
    chosen.icons.length ? `${iconFile.notice}\nBasalt._.addIcons(${JSON.stringify(icons)});\n` : "",
    ...chosen.modules.filter((n) => exists(parts, `${n}.js`)).map((n) => (palettes && exists(parts, `palettes/${n}.js`) ? read(parts, `palettes/${n}.js`) : read(parts, `${n}.js`))),
    // The glyph module defines addGlyphs, so the drawings come after the modules' scripts.
    chosen.glyphs.length ? `Basalt._.addGlyphs(${JSON.stringify(Object.fromEntries(chosen.glyphs.map((n) => [n, glyphFile[n]])))});\n` : "",
  ].join("");
  // The body may make the init call itself (to pass palette items that run code); otherwise it is made at the end.
  // Only the page's own executable scripts (the tokenizer says which they are) can call it: text, an attribute or a script of another type that mentions the call does not.
  const callsInit = held.scripts.some((item) => executable(item) && !item.attrs.some((a) => a[0] === "src") && /\bBasalt\s*\??\.\s*init\s*\(/.test(stripJsComments(item.inner, true)));
  // Geist Mono only on a page that can draw it (micro-details m8, X8); the sans face, with the licence, on every page with fonts.
  const mono = fonts && drawsMono(held, styles, chosen.modules, manifest, { all, scriptsDrawMono });

  const html = [
    "<!doctype html>",
    // A page composed with --palettes is its default palette with no script: the head line corrects it when a saved or linked choice differs.
    `<html lang="${lang}"${palettes ? ` data-palette="${palettes.default}"` : ""}>`,
    "<head>",
    '<meta charset="utf-8">',
    // A page with a phone tab bar or an app shell reads the safe-area insets, which a phone gives only to a page that covers its whole screen.
    `<meta name="viewport" content="width=device-width, initial-scale=1${chosen.modules.some((n) => manifest.modules[n].viewportFit) ? ", viewport-fit=cover" : ""}">`,
    '<meta name="color-scheme" content="dark light">',
    // The browser chrome's colour without script, the page ground of each theme (surface-page): markup no script touches. The head script's live tag goes first (DECISIONS 420).
    ...(palettes?.themeColor ?? THEME_COLOR),
    `<title>${title}</title>`,
    ...headTags,
    `<script>${THEME_INIT}</script>`,
    ...(palettes ? [...palettes.metas, `<script>${palettes.head}</script>`] : []),
    // Any page that draws a loop keeps a hold the reader stored on another page of the origin, not only a page with the toggle.
    ...(chosen.modules.some((n) => LOOPING.has(n)) ? [`<script>${LOOPS_INIT}</script>`] : []),
    ...(fonts ? ["<style data-basalt-fonts>", read(parts, "geist-sans.css").trim(), ...(mono ? [read(parts, "geist-mono.css").trim()] : []), "</style>"] : []),
    `<style>${css}</style>`,
    ...styles.map((style) => `<style${style.media === undefined ? "" : ` media="${style.media.replaceAll('"', "&quot;")}"`}>${style.css}</style>`),
    `<script>${inlineScript(script)}</script>`,
    "</head>",
    "<body>",
    content.trimEnd(),
    ...(callsInit ? [] : ["<script>Basalt.init();</script>"]),
    "</body>",
    "</html>",
    "",
  ].join("\n");
  return { html, modules: chosen.modules, icons: chosen.icons, glyphs: chosen.glyphs, built, removed, external: externalReferences(held, markup), diagrams: diagramNotes, mono, bytes: Buffer.byteLength(html) };
}

/**
 * An automatic diagram's placement for both directions (DECISIONS 306, 1.8), from parts/diagram-place.mjs run in a worker, waited for here: elk answers with
 * a promise and compose is synchronous, so this thread sleeps on a shared flag until the worker has posted its answer and woken it.
 */
function placeNow(parts, spec) {
  const signal = new SharedArrayBuffer(4);
  const { port1, port2 } = new MessageChannel();
  const worker = new Worker(path.join(parts, "diagram-place.mjs"), { workerData: { spec, port: port2, signal }, transferList: [port2] });
  Atomics.wait(new Int32Array(signal), 0, 0, 60_000);
  const got = receiveMessageOnPort(port1)?.message;
  worker.terminate();
  port1.close();
  if (!got || got.error) throw new Error(got?.error ?? "the placer did not answer");
  return got.placement;
}

/** Whether any figure on the page keeps its viewer: a `data-diagram` JSON without `"zoom": false`, or a figure drawn from script. */
function zoomWanted(held, code) {
  if (/Basalt\s*\.\s*diagram\b/.test(code)) return true;
  const specs = held.saved.filter((item) => item.kind === "script" && item.attrs.some(([k]) => k === "data-diagram"));
  if (!specs.length) return true;
  return specs.some((item) => { try { return JSON.parse(item.inner).zoom !== false; } catch { return true; } });
}

// The numbers a browser reads as another character (HTML's numeric character reference end state): 0x80 to 0x9F as windows-1252 has them.
const C1 = { 0x80: 0x20ac, 0x82: 0x201a, 0x83: 0x192, 0x84: 0x201e, 0x85: 0x2026, 0x86: 0x2020, 0x87: 0x2021, 0x88: 0x2c6, 0x89: 0x2030, 0x8a: 0x160, 0x8b: 0x2039, 0x8c: 0x152, 0x8e: 0x17d, 0x91: 0x2018, 0x92: 0x2019, 0x93: 0x201c, 0x94: 0x201d, 0x95: 0x2022, 0x96: 0x2013, 0x97: 0x2014, 0x98: 0x2dc, 0x99: 0x2122, 0x9a: 0x161, 0x9b: 0x203a, 0x9c: 0x153, 0x9e: 0x17e, 0x9f: 0x178 };
// The named references compose.mjs decodes (G146), each with its `;`, and those of them a browser also reads without it. Any other name is not decoded
// here: the figure keeps its number, and the page's script settles its base from the id the browser read.
const NAMED_REFERENCES = { amp: "&", AMP: "&", lt: "<", LT: "<", gt: ">", GT: ">", quot: '"', QUOT: '"', apos: "'", nbsp: "\u00a0" };
const LEGACY_REFERENCES = ["amp", "AMP", "lt", "LT", "gt", "GT", "quot", "QUOT", "nbsp"];
/**
 * An attribute's text as the browser reads it (G146), by HTML's character reference rules for an attribute value, or null where it may hold a named
 * reference this does not decode. An `&` that starts no reference is text. A number (decimal or hex, its `;` optional) is its character: 0, a surrogate
 * and past U+10FFFF are U+FFFD, and 0x80 to 0x9F are windows-1252's. A name in NAMED_REFERENCES with its `;`, or in LEGACY_REFERENCES without it, is its
 * character. Without its `;`, a browser reads a name only where the whole run of letters and digits is one of HTML's legacy names (2 to 6 long) and no
 * `=` follows, so a run of 1, or of more than 6, or one `=` follows, is text; any other run of 2 to 6, and any other name with its `;`, may be a reference.
 * First, as HTML's input stream does before any reference is read: a CR, or a CR and LF, is an LF, and a NUL is U+FFFD (so `&#13;` is still a CR).
 */
function attributeText(text) {
  const value = text.replace(/\r\n?/g, "\n").replace(/\0/g, "\ufffd");
  if (!value.includes("&")) return value;
  let out = "";
  let i = 0;
  while (i < value.length) {
    const at = value.indexOf("&", i);
    if (at === -1) { out += value.slice(i); break; }
    out += value.slice(i, at);
    i = at + 1;
    const number = /^#(?:[xX]([0-9a-fA-F]+)|([0-9]+));?/.exec(value.slice(i));
    if (number) {
      // Every digit belongs to the reference; leading zeros count for nothing, and more than eight others are past U+10FFFF.
      const digits = (number[1] ?? number[2]).replace(/^0+/, "") || "0";
      const cp = digits.length > 8 ? Infinity : Number.parseInt(digits, number[1] !== undefined ? 16 : 10);
      out += String.fromCodePoint(cp === 0 || cp > 0x10ffff || (cp >= 0xd800 && cp <= 0xdfff) ? 0xfffd : C1[cp] ?? cp);
      i += number[0].length;
      continue;
    }
    const run = /^[A-Za-z0-9]+/.exec(value.slice(i))?.[0] ?? "";
    const next = value[i + run.length] ?? "";
    if (run && next === ";") {
      if (!Object.hasOwn(NAMED_REFERENCES, run)) return null;
      out += NAMED_REFERENCES[run];
      i += run.length + 1;
      continue;
    }
    if (run && next !== "=" && LEGACY_REFERENCES.includes(run)) { out += NAMED_REFERENCES[run]; i += run.length; continue; }
    if (run.length >= 2 && run.length <= 6 && next !== "=") return null;
    out += "&";
  }
  return out;
}

/**
 * A diagram's words, written into the page (DECISIONS 281, 1.19): each `<figure class="diagram">` that holds only its JSON gets the markup the diagram module's
 * script would write for it, from that same script (parts/diagram.js, run here without a page), so the page reads before any script runs. The figure's own
 * attributes stay (its class joins ours, its id stays); the JSON stays for the script. A figure whose JSON does not parse is left for the script, which says why.
 *
 * It reads the body as readBody left it: every comment, script, style, textarea, title, svg and template is a placeholder there, so a figure written as an
 * example inside one is text and is never expanded. A figure is found by the composer's own tag reader (quoted, single-quoted or unquoted attributes alike),
 * and is expanded only when its class list holds `diagram` and its content is one `script` with `data-diagram` and nothing else but white space.
 */
function writeDiagrams(markup, held, parts, notes, marks) {
  if (!exists(parts, "diagram.js")) return markup;
  const mark = held.mark;
  const json = new RegExp(`^(\\s*)${mark}(\\d+)${mark}(\\s*)</figure(?=[\\t\\n\\f\\r />])[^>]*>`, "i");
  let engine = null;
  let idBase = null;
  let serial = 0;
  // The ids figures have on this page (G146): a figure's own id is the base of the ids inside it, the same on every build wherever it is on the page.
  const named = new Set();
  let out = "";
  let at = 0;
  for (let i = markup.indexOf("<"); i !== -1; i = markup.indexOf("<", i + 1)) {
    if (!/^<figure[\t\n\f\r />]/i.test(markup.slice(i, i + 8))) continue;
    const tag = readTag(markup, i);
    if (!tag.terminated || tag.close) continue;
    const attrs = new Map();
    for (const [k, v] of tag.attrs) if (!attrs.has(k)) attrs.set(k, v); // the first of a repeated attribute wins, as in a browser
    if (!(attrs.get("class") ?? "").split(/[\t\n\f\r ]+/).includes("diagram") || attrs.has("data-diagram-drawn")) continue;
    const inside = json.exec(markup.slice(tag.end));
    const item = inside && held.saved[Number(inside[2])];
    if (!item || item.kind !== "script" || !item.attrs.some(([k]) => k === "data-diagram")) continue;
    let spec;
    try { spec = JSON.parse(item.inner); } catch (e) { notes.push(`a diagram's JSON does not parse (${e.message}); the page's script will say so`); continue; }
    // Each card's mark: a bundled id is checked and its rule written once; the page's own mark is read into the page and named by an id, so the JSON
    // the script reads carries the id and never a path.
    // An automatic figure (DECISIONS 306, 1.8) is placed here, at build time, for both directions; the page holds the placement and never elkjs.
    if (spec && spec.layout === "auto" && !spec.placement && ["architecture", "flowchart", "schema", "state", "deployment", "schedule"].includes(spec.type)) {
      try {
        spec.placement = placeNow(parts, spec);
        const inner = `\n${JSON.stringify(spec).replace(/</g, "\\u003c")}\n`;
        item.text = item.text.replace(item.inner, () => inner);
        item.inner = inner;
      } catch (e) { notes.push(`${spec.title ?? "a diagram"} could not be placed (${String(e.message).split("\n")[0]}); it is stacked`); }
    }
    // An architecture's cards, a data flow's steps and a sequence's participants may carry one (DECISIONS 306, 1.6).
    const cards = spec && (spec.type === "architecture" || spec.type === "data-flow") ? spec.nodes : spec && spec.type === "sequence" ? spec.participants : null;
    if (Array.isArray(cards)) {
      let rewrote = false;
      for (const n of cards) {
        if (!n || n.mark === undefined || n.mark === null) continue;
        // A data flow's step counts its lane's label as its words, as React's check does (DECISIONS 306, 1.6; Neon's B10 of the code review).
        const lane = spec.type === "data-flow" && Array.isArray(spec.lanes) ? spec.lanes.find((l) => l && l.id === n.lane) : null;
        if (typeof n.mark === "string") useMark(marks, n.mark, lane ? { ...n, laneLabel: lane.label } : n, notes);
        else { n.mark = ownMark(marks, n.mark); rewrote = true; }
      }
      if (rewrote) {
        // Every < as \u003c, which JSON reads as the same character: a title holding </script> or <!-- cannot end or bend the script it is in.
        const inner = `\n${JSON.stringify(spec).replace(/</g, "\\u003c")}\n`;
        item.text = item.text.replace(item.inner, () => inner);
        item.inner = inner;
      }
    }
    if (!engine) {
      const context = { window: { Basalt: { _: { step() {}, esc: (x) => x } } }, console: { warn() {}, error() {}, log() {} } };
      // The type modules (DECISIONS 359) register their types with the diagram module, so their figures' words are written here too.
      const ctx = vm.createContext(context);
      for (const name of ["diagram-scale", "diagram-gantt", "diagram-matrix", "diagram-timeline", "diagram-schedule", "diagram-state", "diagram-deployment"]) if (exists(parts, `${name}.js`)) vm.runInContext(read(parts, `${name}.js`), ctx);
      vm.runInContext(read(parts, "diagram.js"), ctx);
      engine = context.window.Basalt._.diagramMarkup;
      idBase = context.window.Basalt._.diagramIdBase;
    }
    // Numbered by its place among the figures (bd-n and the number, in Basalt's namespace and in a form no id gives), whether or not it takes the number,
    // so a figure given an id moves no other figure's ids. The id is read as the browser reads it (its character references decoded), so the base is the
    // one the page's script builds for that figure, and two spellings of one id are one id; the second figure with one id keeps its number, and is said,
    // as is an id with a named reference this does not decode (its base is the script's to settle, from the id the browser read).
    const number = `bd-n${++serial}`;
    const raw = attrs.get("id");
    const id = raw ? attributeText(raw) : "";
    let base = number;
    if (id === null) notes.push(`the id "${raw}" has a character reference compose doesn't decode; the figure is numbered`);
    else if (id && typeof idBase === "function") {
      if (named.has(id)) notes.push(`two figures on this page have the id "${id}", so the second's ids inside are numbered: give each figure its own id`);
      else {
        if (id.startsWith("bd-")) notes.push(`the id "${id}" begins "bd-", which is kept for the ids Basalt writes inside a figure: give the figure an id that does not`);
        named.add(id);
        base = idBase(id);
      }
    }
    let made;
    try { made = engine(spec, base); } catch (e) { notes.push(`${spec?.title ?? "a diagram"} could not be written (${e.message}); the page's script will say so`); continue; }
    for (const w of made.warnings) notes.push(`${spec.title ?? "a diagram"}: ${w}`);
    const merged = new Map(attrs);
    for (const [, k, v] of made.open.matchAll(/\s([\w:-]+)="([^"]*)"/g)) {
      if (k === "class") merged.set("class", [...new Set(`${merged.get("class") ?? ""} ${v}`.split(/\s+/).filter(Boolean))].join(" "));
      else if (k === "style") merged.set("style", merged.has("style") ? `${v};${merged.get("style")}` : v);
      else merged.set(k, v);
    }
    const open = `<figure${[...merged].map(([k, v]) => ` ${k}="${v.replaceAll('"', "&quot;")}"`).join("")}>`;
    const end = tag.end + inside[0].length;
    out += markup.slice(at, i) + open + inside[1] + `${mark}${inside[2]}${mark}` + inside[3] + made.inner + "</figure>";
    at = end;
    i = end - 1;
  }
  return out + markup.slice(at);
}

/** The bundled marks file (parts/marks.json), read once a page names a mark. */
const marksFile = (marks) => (marks.file ??= JSON.parse(read(marks.parts, "marks.json")));
/** A URL as a CSS string inside a <style>: a backslash and a quote escaped, a newline as \a and every < as \3c (CSS reads both as the character), so a data URI
 *  holding </style> cannot end the style sheet. */
const cssUrl = (u) => `url("${u.replace(/[\\"]/g, (c) => `\\${c}`).replace(/\n/g, "\\a ").replace(/</g, "\\3c ")}")`;

/** A bundled mark a page uses: known, its rule written once, and (for a card) its words checked: a mark never carries a fact alone. */
function useMark(marks, id, node, notes) {
  const file = marksFile(marks);
  if (marks.used.has(id)) { if (node) checkSays(file, id, node, notes); return; }
  const mark = Object.hasOwn(file.marks, id) ? file.marks[id] : undefined;
  if (!mark) throw new Error(`"${id}" is not a bundled service mark (the marks: ${Object.keys(file.marks).join(", ")}); a page's own mark is { "onLight": "path", "onDark": "path" }`);
  marks.used.set(id, mark);
  if (node) checkSays(file, id, node, notes);
}
function checkSays(file, id, node, notes) {
  const says = (Object.hasOwn(file.says, id) ? file.says[id] : undefined) ?? [];
  const words = [node.name, node.kind, node.detail, node.laneLabel].filter(Boolean).join(" ").toLowerCase();
  if (says.length && !says.some((w) => words.includes(w.toLowerCase()))) notes.push(`${node.id}'s mark (${id}) stands for ${says.join(" or ")}, and none of its words say so: a mark never carries a fact alone`);
}

/** A page's own mark, { onLight, onDark }: each file read from beside the body into a data URI (a page is one file with no network), and an id for its rule. */
function ownMark(marks, mark) {
  const uri = (ref) => {
    const at = String(ref ?? "");
    if (!at) throw new Error("a card's own mark needs onLight: a path to the file beside the body");
    if (/^data:/i.test(at)) return at;
    if (/^[a-z][\w+.-]*:/i.test(at)) throw new Error(`a card's mark is ${at}, which leaves the file: give a path beside the body, which compose.mjs reads into the page`);
    const file = path.resolve(marks.baseDir, at);
    const ext = path.extname(file).toLowerCase();
    const type = { ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".gif": "image/gif" }[ext];
    if (ext !== ".svg" && !type) throw new Error(`a card's mark is ${at}: an SVG, PNG, JPEG, WebP or GIF file`);
    // Beside the body means inside its folder: a path that climbs out of it, or a link that points out of it, is not read.
    const inside = (dir, f) => { const rel = path.relative(dir, f); return rel !== "" && rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel); };
    if (!inside(marks.baseDir, file)) throw new Error(`a card's mark is ${at}, which is outside the body's folder: put the file beside the body`);
    if (!fs.existsSync(file)) throw new Error(`a card's mark is ${at}, and there is no such file beside the body`);
    if (!inside(fs.realpathSync(marks.baseDir), fs.realpathSync(file))) throw new Error(`a card's mark is ${at}, which links outside the body's folder: put the file itself beside the body`);
    const bytes = fs.readFileSync(file);
    if (ext === ".svg") return `data:image/svg+xml,${bytes.toString("utf8").replace(/"/g, "'").replace(/%/g, "%25").replace(/#/g, "%23").replace(/</g, "%3C").replace(/>/g, "%3E").replace(/\s+/g, " ").trim()}`;
    return `data:${type};base64,${bytes.toString("base64")}`;
  };
  const onLight = uri(mark.onLight);
  const onDark = mark.onDark ? uri(mark.onDark) : onLight;
  for (const [id, m] of marks.used) if (m.onLight === onLight && (m.onDark ?? m.onLight) === onDark) return id;
  const id = `page-${marks.used.size + 1}`;
  marks.used.set(id, { onLight, onDark });
  return id;
}

/** One rule a mark the page uses, in the diagram's layer: the two forms, which the stylesheet picks between by the ground. */
function markRules(marks) {
  if (!marks.used.size) return "";
  return `@layer basalt{${[...marks.used].map(([id, m]) => `.diagram-node[data-mark="${id}"]>.diagram-mark{--_ml:${cssUrl(m.onLight)}${m.onDark ? `;--_md:${cssUrl(m.onDark)}` : ""}}`).join("")}}`;
}

/** The module lines of SKILL.md's "## Modules" index: [{ name, trigger, warning }]. A line is `- **name** \`trigger\`: warning`. */
export function indexLines(skillText) {
  const section = skillText.match(/^## Modules\n([\s\S]*?)(?=^## |(?![\s\S]))/m)?.[1] ?? "";
  const lines = [];
  for (const line of section.split("\n")) {
    const m = line.match(/^- \*\*([\w-]+)\*\* (.*)$/);
    if (!m) continue;
    const at = m[2].indexOf("`: ");
    lines.push({ name: m[1], trigger: at === -1 ? "" : m[2].slice(0, at + 1), warning: at === -1 ? m[2] : m[2].slice(at + 3), line: line.slice(2) });
  }
  return lines;
}

/** What brings a module in, read from the manifest: its classes, attributes, tags and the script calls detection looks for. */
function triggers(manifest, name) {
  const m = name === "core" ? manifest.core : manifest.modules[name];
  const parts = [];
  if (m.classes?.length) parts.push(`classes ${m.classes.map((c) => `.${c}`).join(" ")}`);
  if (m.attrs?.length) parts.push(`attributes ${m.attrs.join(" ")}`);
  if (m.tags?.length) parts.push(`tags ${m.tags.map((t) => `<${t}>`).join(" ")}`);
  if (m.text?.length) parts.push(`the body has ${(m.textWords ?? m.text.map((t) => `a match for /${t}/`)).join("; or ")}`);
  return parts.join("; ");
}

/**
 * The usage text for `names` (`core` or modules): each one's usage file, then the usage of each module it requires (to a fixed point,
 * in the manifest's order), and under each the classes, attributes and tags that bring it in. Throws for a name that is not one.
 */
export function usageText(names, { parts = path.join(here, "parts") } = {}) {
  const manifest = JSON.parse(read(parts, "manifest.json"));
  const known = ["core", ...Object.keys(manifest.modules)];
  for (const name of names) {
    if (Object.hasOwn(manifest.removed ?? {}, name)) throw Object.assign(new Error(`"${name}" was taken out of the skill (live-app parts are React's alone); use ${manifest.removed[name].instead}`), { unknownName: name });
    if (!known.includes(name)) throw Object.assign(new Error(`"${name}" is not a module (core or: ${known.slice(1).join(", ")})`), { unknownName: name });
  }
  const out = [];
  const done = new Set();
  const section = (name, by) => {
    if (done.has(name)) return;
    done.add(name);
    const brings = triggers(manifest, name);
    const lead = name === "core" ? "Always in." : by ? `Required by ${by}.` : "";
    out.push(`${read(parts, path.join("usage", `${name}.md`)).trim()}\n\n${[lead, brings ? (name === "core" ? `Core ${brings}.` : `Brought in by: ${brings}.`) : ""].filter(Boolean).join(" ")}\n`);
    const builds = manifest.modules[name]?.builds ?? [];
    if (builds.length) out.push(`Its script builds the markup of ${builds.length > 2 ? `${builds.slice(0, -1).join(", ")} and ${builds[builds.length - 1]}` : builds.join(" and ")}: nothing to add. If your page uses ${builds.length > 1 ? "one" : "it"} itself, print its usage by name.\n`);
    const needs = new Set((manifest.modules[name]?.requires ?? []).filter((n) => !builds.includes(n)));
    for (let grew = true; grew;) { grew = false; for (const n of [...needs]) for (const r of manifest.modules[n].requires ?? []) if (!needs.has(r)) { needs.add(r); grew = true; } }
    for (const n of Object.keys(manifest.modules)) if (needs.has(n)) section(n, name);
  };
  for (const name of names) section(name);
  return out.join("\n");
}

/** SKILL.md's index of modules as the text --usage prints, or null when SKILL.md is not beside compose.mjs. */
function indexText(skill) {
  if (!fs.existsSync(skill)) return null;
  const lines = indexLines(fs.readFileSync(skill, "utf8")).map((l) => `- ${l.line}`);
  return `Modules (node .agent/skills/basalt-html/compose.mjs --usage core NAME ... prints their usage; core is layout, type, panels and buttons):\n${lines.join("\n")}\n`;
}

/** The bundled marks as the text --marks prints: one line an id with the words its card must say; `prefixes` keeps the ids that are one or start with one. */
export function marksText(prefixes = [], { parts = path.join(here, "parts") } = {}) {
  const file = JSON.parse(read(parts, "marks.json"));
  const unofficial = new Set(file.unofficial ?? []);
  const ids = Object.keys(file.says).filter((id) => !prefixes.length || prefixes.some((p) => id === p || id.startsWith(`${p}-`)));
  if (!ids.length) throw new Error(`no mark starts with ${prefixes.join(" or ")}; the marks are ${[...new Set(Object.keys(file.says).map((id) => id.split("-")[0]))].join(", ")}`);
  return `${ids.map((id) => `${id}: ${file.says[id].join(", ")}${unofficial.has(id) ? " (unofficial)" : ""}`).join("\n")}\n`;
}

function usage() {
  console.error("usage: node .agent/skills/basalt-html/compose.mjs <body.html> [--out <page.html>] [--no-fonts] [--lang <code>] [--all] [--palettes LIST [--palette-url off]] [--derive-palette id=ID,hue=DEG,strength=0-100[,accent=DEG][,correct=false] ...]\n       node .agent/skills/basalt-html/compose.mjs --usage [NAME ...]\n       node .agent/skills/basalt-html/compose.mjs --marks [PREFIX ...]");
  process.exit(2);
}

// Run as a script, also when started through a symlink (on macOS /tmp and /var are links): Node gives the module's URL as a real path and process.argv[1] as written.
const isMain = (() => { try { return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const args = process.argv.slice(2);
  const options = { fonts: true, lang: "en", all: false };
  let paletteNames = null;
  let paletteUrl = true;
  const deriveSpecs = [];
  let input = null;
  let out = null;
  let usageNames = null;
  let markPrefixes = null;
  for (let i = 0; i < args.length; i++) {
    const a = args[i];
    if (a === "--usage") {
      usageNames = [];
      while (args[i + 1] !== undefined && !args[i + 1].startsWith("--")) usageNames.push(args[++i]);
    } else if (a === "--marks") {
      markPrefixes = [];
      while (args[i + 1] !== undefined && !args[i + 1].startsWith("--")) markPrefixes.push(args[++i]);
    } else if (a === "--no-fonts") options.fonts = false;
    else if (a === "--all") options.all = true;
    else if (a === "--palettes") {
      if (args[i + 1] === undefined || args[i + 1].startsWith("--")) usage();
      paletteNames = args[++i].split(",").map((n) => n.trim()).filter(Boolean);
    } else if (a === "--derive-palette") {
      if (args[i + 1] === undefined || args[i + 1].startsWith("--")) usage();
      deriveSpecs.push(args[++i]);
    } else if (a === "--palette-url") {
      if (args[i + 1] !== "off" && args[i + 1] !== "on") usage();
      paletteUrl = args[++i] === "on";
    } else if (a === "--out" || a === "--lang") {
      if (args[i + 1] === undefined || args[i + 1].startsWith("--")) usage();
      if (a === "--out") out = args[++i]; else options.lang = args[++i];
    } else if (a.startsWith("--") || input) usage();
    else input = a;
  }
  const skill = path.join(here, "SKILL.md");
  if (markPrefixes) {
    // The bundled marks: no body is read and no page is written.
    if (input || out || usageNames) usage();
    try { console.log(marksText(markPrefixes)); } catch (e) { console.error(`compose.mjs: ${e.message}`); process.exitCode = 1; }
  } else if (usageNames) {
    // The usage of modules: no body is read and no page is written.
    if (input || out) usage();
    const index = indexText(skill);
    if (!usageNames.length) {
      if (index === null) { console.error("compose.mjs: SKILL.md is not beside compose.mjs, so there is no index to print"); process.exitCode = 1; } else console.log(index);
    } else {
      try {
        console.log(usageText(usageNames));
      } catch (e) {
        console.error(`compose.mjs: ${e.message}`);
        if (e.unknownName !== undefined && index !== null) console.error(`\n${index}`);
        process.exitCode = 1;
      }
    }
  } else {
    if (!input) usage();
    try {
      if (!out) {
        out = path.join(path.dirname(input), path.basename(input).replace(/\.body\.html?$/i, "").replace(/\.html?$/i, "") + ".html");
        if (path.resolve(out) === path.resolve(input)) throw new Error(`${input} would be overwritten; name the page with --out`);
      }
      if (path.resolve(out) === path.resolve(input)) throw new Error("--out is the input file; name another file");
      const palettes = paletteNames || deriveSpecs.length ? await loadPalettes(paletteNames ?? [], { url: paletteUrl, derive: deriveSpecs, log: (line) => console.log(line) }) : null;
      for (const line of palettes?.advisories ?? []) console.log(line);
      const result = compose(fs.readFileSync(input, "utf8"), { ...options, baseDir: path.dirname(path.resolve(input)), palettes });
      fs.writeFileSync(out, result.html);
      console.log(`${out}: ${(result.bytes / 1024).toFixed(1)} KB, core + ${result.modules.join(", ") || "no modules"}; icons: ${result.icons.join(", ") || "none"}${options.fonts ? `; Geist Mono: ${result.mono ? "included" : "left out (nothing on the page draws it)"}` : ""}`);
      // One line of warning for each module added: the mistake an agent makes with it. The full text is `--usage NAME`.
      if (result.modules.length && fs.existsSync(skill)) {
        const lines = indexLines(fs.readFileSync(skill, "utf8"));
        const warnings = result.modules.map((n) => lines.find((l) => l.name === n)).filter(Boolean);
        const say = (l) => (l.name in result.built ? `  ${l.name}: built by the ${result.built[l.name]}; nothing to check.` : `  ${l.name}: ${l.warning}`);
        if (warnings.length) console.log(`Check before you hand it over (the full text of one: --usage NAME):\n${warnings.map(say).join("\n")}`);
      }
      for (const { name, instead } of result.removed) console.log(`Warning: the body uses ${name}, which was taken out of the skill (live-app parts are React's alone), so it is not styled or run; use ${instead}.`);
      for (const note of result.diagrams) console.log(`Diagram: ${note}`);
      // After the page and the modules' lines: what the body references that is not in the file. The page is written; the warning is for the one who handed it over.
      if (result.external.length) console.log(`Warning: ${result.external.length} reference${result.external.length === 1 ? "" : "s"} leave${result.external.length === 1 ? "s" : ""} the file, and a page is one file with no network (nothing loads offline; a link is the reader's to follow):\n${result.external.map((line) => `  ${line}`).join("\n")}`);
    } catch (e) {
      console.error(`compose.mjs: ${e.message}`);
      process.exit(1);
    }
  }
}
