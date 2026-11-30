// The review hub's page: a manifest in, a body fragment for the HTML skill out, with the list of files to copy beside it.
// Pure apart from reading image sizes and checking that sources exist; hub.mjs does the copying and composing.
//
// A manifest (JSON, or an .mjs whose default export is the same object):
//   { title, lead?, key?, repo?, footer?, out?, sections: [section] }
//   section: { id?, title, kind?: "question" | "fyi", status?: { text, tone? }, question?, facts?, blocks?: [block], ask?: [ask], note?: false }
//   block:   text | image | images | compare | app | page | links | status-board (see SKILL.md)
//   ask:     { type: "radio" | "checkbox" | "thumbs", label?, options?: [string | { value, label?, recommended? }], up?, down? }
// Text fields take two marks: [words](href) for a link (href is http(s), mailto, pr:N with the manifest's repo, #id or a path in the hub) and `code`.

import fs from "node:fs";
import path from "node:path";

export const OWNED = "hub-assets";
const BLOCKS = ["text", "image", "images", "compare", "app", "page", "links", "status-board"];
const TONES = new Set(["neutral", "success", "warning", "danger", "accent", "pending"]);
const ID = /^[a-z][a-z0-9-]*$/;

export const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
const attrJson = (v) => esc(JSON.stringify(v));

export function slug(s) {
  return String(s).toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 48) || "hub";
}

function hrefOf(raw, ctx, where) {
  const h = String(raw).trim();
  const pr = h.match(/^pr:(\d+)$/i);
  if (pr) {
    if (!ctx.repo) throw new Error(`${where}: "${h}" needs the manifest's "repo" ("owner/name")`);
    return `https://github.com/${ctx.repo}/pull/${pr[1]}`;
  }
  const refuse = (why) => new Error(`${where}: the link "${h}" ${why}; write http, https, mailto, pr:N, #id or a path inside the hub`);
  // A browser drops tabs and newlines from a URL and reads a backslash as a slash, so none of them may hide a scheme.
  if (!h || /[\u0000-\u0020\u007f\\]/.test(h)) throw refuse("holds a space, a control character or a backslash");
  if (h.startsWith("//")) throw refuse("is protocol-relative");
  if (h.startsWith("#")) return h;
  let url;
  try { url = new URL(h, "http://hub.invalid/"); } catch { throw refuse("is not a URL"); }
  const scheme = /^[a-z][\w+.-]*:/i.test(h);
  if (!scheme && url.origin === "http://hub.invalid") return h;
  if (scheme && ["http:", "https:", "mailto:"].includes(url.protocol) && url.origin !== "http://hub.invalid") return h;
  throw refuse(`is ${url.protocol} or leaves the hub`);
}

/** Opens in a new tab, never with a handle back to the hub. */
export const BLANK = ' target="_blank" rel="noopener"';
const external = (h) => /^(https?:|mailto:)/i.test(h);
const link = (h, words) => `<a href="${esc(h)}"${external(h) ? BLANK : ""}>${words}</a>`;

/** A text field as inline HTML: everything escaped, then [words](href) and `code`. */
export function inline(text, ctx, where = "text") {
  const s = String(text ?? "");
  let out = "";
  let last = 0;
  for (const m of s.matchAll(/\[([^\]]+)\]\(([^)\s]+)\)|`([^`]+)`/g)) {
    out += esc(s.slice(last, m.index));
    out += m[1] !== undefined ? link(hrefOf(m[2], ctx, where), esc(m[1])) : `<code>${esc(m[3])}</code>`;
    last = m.index + m[0].length;
  }
  return out + esc(s.slice(last));
}

const paragraphs = (text, ctx, cls, where) =>
  String(text).split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p) => `<p class="${cls}">${inline(p, ctx, where)}</p>`).join("\n");

/* ------------------------------------------------------------------ images */

/** [width, height] of a PNG, JPEG, GIF, WebP or SVG, or null. */
export function imageSize(buf, ext) {
  try {
    if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
    if (buf.length > 10 && buf.toString("latin1", 0, 3) === "GIF") return [buf.readUInt16LE(6), buf.readUInt16LE(8)];
    if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) return null;
        const m = buf[i + 1];
        if (m === 0xff) { i++; continue; }
        if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return [buf.readUInt16BE(i + 7), buf.readUInt16BE(i + 5)];
        i += 2 + buf.readUInt16BE(i + 2);
      }
      return null;
    }
    if (buf.length > 30 && buf.toString("latin1", 0, 4) === "RIFF" && buf.toString("latin1", 8, 12) === "WEBP") {
      const kind = buf.toString("latin1", 12, 16);
      if (kind === "VP8X") return [1 + buf.readUIntLE(24, 3), 1 + buf.readUIntLE(27, 3)];
      if (kind === "VP8 ") return [buf.readUInt16LE(26) & 0x3fff, buf.readUInt16LE(28) & 0x3fff];
      if (kind === "VP8L") { const b = buf.readUInt32LE(21); return [1 + (b & 0x3fff), 1 + ((b >> 14) & 0x3fff)]; }
      return null;
    }
    if (ext === ".svg") {
      const head = buf.toString("utf8", 0, 4096);
      const tag = head.match(/<svg\b[^>]*>/i)?.[0] ?? "";
      const num = (name) => { const v = tag.match(new RegExp(`\\s${name}="([\\d.]+)(px)?"`))?.[1]; return v ? Math.round(Number(v)) : null; };
      const w = num("width"), h = num("height");
      if (w && h) return [w, h];
      const vb = tag.match(/viewBox="[\d.-]+[\s,]+[\d.-]+[\s,]+([\d.]+)[\s,]+([\d.]+)"/);
      if (vb) return [Math.round(Number(vb[1])), Math.round(Number(vb[2]))];
    }
  } catch { /* an unreadable header is no size */ }
  return null;
}

const KNOWN_LABELS = { dark: "Dark", light: "Light" };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const switchName = { theme: "Theme of the pictures", width: "Width of the pictures" };

/** { key: [{ value, label }] } from a block's `variants`. */
function readVariants(v, where) {
  const out = {};
  for (const [key, list] of Object.entries(v ?? {})) {
    if (!/^[a-z][a-z0-9_]*$/i.test(key)) throw new Error(`${where}: variant "${key}" must be a plain word`);
    if (!Array.isArray(list) || list.length < 1) throw new Error(`${where}: variant "${key}" needs a list of values`);
    out[key] = list.map((x) => {
      const value = String(typeof x === "object" ? x.value : x);
      const label = typeof x === "object" && x.label ? String(x.label) : /^\d+$/.test(value) ? `${value} wide` : KNOWN_LABELS[value] ?? cap(value);
      return { value, label };
    });
  }
  return out;
}

function combos(variants) {
  let all = [{}];
  for (const [key, list] of Object.entries(variants)) all = all.flatMap((c) => list.map((x) => ({ ...c, [key]: x.value })));
  return all;
}
export const fill = (t, vars) => t.replace(/\{([a-z0-9_]+)\}/gi, (m, k) => (k in vars ? vars[k] : m));

/** The name a template gets inside the hub: its file name, or from its first folder with a placeholder on, joined by dashes. */
function destName(template) {
  const parts = template.split(/[\\/]/);
  const first = parts.findIndex((p) => p.includes("{"));
  return first === -1 || first === parts.length - 1 ? parts.at(-1) : parts.slice(first).join("-");
}

/* ----------------------------------------------------------------- the page */

/**
 * The page for a manifest. `baseDir` resolves relative paths in it. Returns
 * { body, copies: [{ from, to, dir? }], warnings, sections: [{ id, title, kind }] }; `to` is relative to the hub's folder.
 */
export function buildPage(manifest, { baseDir = process.cwd(), client = "", css = "" } = {}) {
  if (!manifest || typeof manifest !== "object") throw new Error("the manifest is not an object");
  if (!manifest.title) throw new Error('the manifest needs a "title"');
  if (!Array.isArray(manifest.sections) || !manifest.sections.length) throw new Error('the manifest needs "sections", a list with at least one');
  if (manifest.repo !== undefined && !/^[\w.-]+\/[\w.-]+$/.test(manifest.repo)) throw new Error(`"repo" is "${manifest.repo}"; write it as owner/name`);
  const ctx = { repo: manifest.repo, baseDir, copies: [], warnings: [], ids: new Set(), apps: new Map(), blockN: 0 };
  const resolve = (p) => path.resolve(baseDir, String(p));

  const sections = manifest.sections.map((sec, i) => {
    const where = `section ${i + 1}`;
    if (!sec?.title) throw new Error(`${where} needs a "title"`);
    const id = sec.id ?? `s${i + 1}`;
    if (!ID.test(id)) throw new Error(`${where}: id "${id}" must be lowercase letters, digits and dashes, starting with a letter`);
    if (ctx.ids.has(id) || id === "main" || id === "answers") throw new Error(`${where}: id "${id}" is used twice`);
    ctx.ids.add(id);
    const kind = sec.kind ?? (sec.ask?.length ? "question" : "fyi");
    if (kind !== "question" && kind !== "fyi") throw new Error(`${where}: kind is "question" or "fyi", not "${kind}"`);
    if (kind === "question" && !sec.ask?.length) throw new Error(`${where} is a question with nothing to answer: give it "ask"`);
    return { ...sec, id, kind, n: i + 1, where };
  });

  // The page's order (geometry, DECISIONS 511 to 514; foundations, "Review and data pages"): the title and lead; the summary (the questions as an index
  // with their states, beside at most four figures, Copy answers in its head); the questions, two or three side by side from 1024; the one section the
  // decision rests on, open; every other section a closed band whose head says what it holds; the copied text, closed, last.
  const asks = sections.filter((s) => s.kind === "question");
  asks.forEach((s, i) => { s.q = i + 1; });
  const fyis = sections.filter((s) => s.kind === "fyi");
  const open = fyis.filter((s) => s.open);
  if (open.length > 1) throw new Error(`sections ${open.map((s) => `"${s.id}"`).join(", ")} are all "open": only the one the decision rests on starts open`);
  const bands = fyis.filter((s) => !s.open);
  const figures = manifest.figures ?? [];
  if (!Array.isArray(figures) || figures.length > 4) throw new Error('"figures" is a list of at most four { label, value, note? }');
  figures.forEach((f, i) => { if (!f?.label || f.value === undefined) throw new Error(`figure ${i + 1} needs a "label" and a "value"`); });

  const copyBtn = () => `<button class="btn" type="button" data-size="sm" data-copy-answers aria-describedby="hub-copy-says"><span data-glyph="copy"></span><span>Copy answers</span></button>`;
  const index = asks.length ? `<div class="hub-index">
      <div class="hub-sum-head"><h2 class="hub-sum-h pair">Needs your answer <span class="badge" id="hub-count" data-total="${asks.length}">0 of ${asks.length} answered</span></h2>${copyBtn()}</div>
      <ol class="hub-asks">
        ${asks.map((s) => `<li><span class="hub-n">${s.q}.</span><a class="tap" href="#${s.id}"><span>${esc(s.title)}</span></a><span class="hub-st"><span class="status" data-status="pending" data-hub-state="${s.id}">Open</span></span></li>`).join("\n        ")}
      </ol>
    </div>` : "";
  const figs = figures.length ? `<div class="hub-figures">
      <h2 class="hub-sum-h">${esc(manifest.figuresHeading ?? "At a glance")}</h2>
      <div class="stats">${figures.map((f) => `<div class="stat"><span class="stat-label">${esc(f.label)}</span><span class="stat-value">${esc(f.value)}</span>${f.note ? `<span class="stat-note">${inline(f.note, ctx, "figures")}</span>` : ""}</div>`).join("")}</div>
    </div>` : "";
  const summary = index || figs ? `<section class="section hub-summary"${figs && index ? " data-figures" : ""} aria-label="Summary">
    ${index}
    ${figs}
  </section>` : "";

  // On a page of two or three questions, questions that sit next to each other and hold only words and choices are side by side from 1024. A question
  // that holds a picture, a live app, a page or a table keeps the full row on its own, and only it stacks.
  const wide = (s) => (s.blocks ?? []).some((b) => ["image", "images", "compare", "app", "page", "status-board"].includes(b?.type));
  const runs = [];
  for (const s of asks) {
    const last = runs.at(-1);
    if (asks.length <= 3 && !wide(s) && last && !last.wide) last.items.push(s);
    else runs.push({ wide: asks.length > 3 || wide(s), items: [s] });
  }
  const inputs = sections.some((s) => s.ask?.length || s.note !== false);
  const copyRow = inputs ? `<div class="hub-after-qs">${copyBtn()}<p class="small muted" id="hub-copy-says"><span>Copies your choices and notes as text.</span> <span id="hub-sync">Not saved yet.</span></p></div>` : "";
  const questions = asks.length ? `<section class="section hub-questions-wrap" aria-label="Questions">
    <div class="hub-questions">
${runs.map((r) => (r.items.length > 1 ? `    <div class="hub-q-row" data-side="${r.items.length}">\n${r.items.map((s) => renderQuestion(s, ctx, resolve)).join("\n\n")}\n    </div>` : renderQuestion(r.items[0], ctx, resolve))).join("\n\n")}
    </div>
    ${copyRow}
  </section>` : "";

  const opened = open.map((s) => renderOpen(s, ctx, resolve)).join("\n\n");
  // Copy, the readable text and Clear are there whenever the page collects anything (a question, an FYI's choices or a note).
  const answered = inputs ? `<section class="hub-band-section" id="answers" data-hub-answers aria-labelledby="answers-h">
        <details class="hub-band"><summary><span class="hub-band-head"><h3 id="answers-h">Your answers as text</h3><span class="hub-band-meta"><span>${asks.length ? plural(asks.length, "question") : "Notes and choices"}</span>${DOT}<span>What Copy answers copies</span></span></span></summary>
          <div class="hub-band-body">
            <textarea class="input hub-out" id="hub-out" rows="8" readonly aria-label="Your answers as text"></textarea>
            <div><button class="btn" type="button" data-variant="ghost" data-size="sm" data-edge="start" id="hub-clear"><span>Clear all answers</span></button></div>
          </div>
        </details>
      </section>` : "";
  const more = bands.length || answered ? `<section class="section hub-more" aria-labelledby="hub-more-h">
    <h2 class="hub-sum-h" id="hub-more-h">${esc(manifest.fyiHeading ?? "For your eye")}</h2>
    ${asks.length ? "" : copyRow}
    <div class="hub-bands">
${bands.map((s) => renderBand(s, ctx, resolve)).join("\n")}
${answered}
    </div>
  </section>` : "";

  const key = slug(manifest.key ?? manifest.title);
  const footer = manifest.footer ?? manifest.title;
  const body = `<title>${esc(manifest.title)}</title>
<!-- basalt:use choice forms segment range table status copy links theme disclosure -->
<style>
${css.trim()}
</style>

<a class="skip-link" href="#main">Skip to content</a>

<main id="main" class="page" data-hub-key="${esc(key)}" data-hub-title="${esc(manifest.title)}">
  <div class="stack hub-head" style="--gap: var(--basalt-space-2)">
    <h1 id="top">${esc(manifest.title)}</h1>
    ${manifest.lead ? `<p class="lead">${inline(manifest.lead, ctx, "lead")}</p>` : ""}
  </div>

  ${summary}

  ${questions}

${opened}

  ${more}
</main>

<footer class="site-footer"><div class="site-footer-body">
  <div class="site-footer-base"><p class="site-footer-legal">${inline(footer, ctx, "footer")}</p>
    <div class="theme-choice"><span class="theme-choice-label" id="hub-theme-l">Theme</span>
      <div class="segment" role="radiogroup" aria-labelledby="hub-theme-l">
        <button type="button" role="radio" data-value="system"><span data-label="System">System</span></button>
        <button type="button" role="radio" data-value="light"><span data-label="Light">Light</span></button>
        <button type="button" role="radio" data-value="dark"><span data-label="Dark">Dark</span></button>
      </div></div>
  </div>
</div></footer>

<script>
${client.trim()}
</script>
`;
  return { body, copies: ctx.copies, warnings: ctx.warnings, key, sections: sections.map(({ id, title, kind, n }) => ({ id, n, title, kind })) };
}

const DOT = '<span class="dot-sep" data-spaced><span class="visually-hidden">, </span></span>';

function statusOf(sec) {
  if (!sec.status) return null;
  const tone = sec.status.tone ?? "neutral";
  if (!TONES.has(tone)) throw new Error(`${sec.where}: status tone "${tone}" is one of ${[...TONES].join(", ")}`);
  if (!sec.status.text) throw new Error(`${sec.where}: a status needs its "text" (a mark is never alone)`);
  return `<span class="status" data-status="${tone}">${esc(sec.status.text)}</span>`;
}

/** The blocks of a section, with consecutive tables of one schema and no text column gathered in a table group (one width, every slot shared). */
function renderBlocks(sec, ctx, resolve) {
  const blocks = sec.blocks ?? [];
  const boards = blocks.filter((b) => b?.type === "status-board").length;
  const out = [];
  let group = null;
  const flush = () => { if (group) { out.push(group.items.length > 1 ? `<div class="table-group">${group.items.join("")}</div>` : group.items[0]); group = null; } };
  blocks.forEach((b, k) => {
    if (b?.type !== "status-board") { flush(); out.push(renderBlock(b, sec, k, ctx, resolve)); return; }
    const t = boardBlock(b, `${sec.where}, block ${k + 1}`, ctx, { caption: boards > 1, id: `${sec.id}-b${k + 1}` });
    const key = t.typed && !t.text ? t.types.join(" ") : null;
    if (key && group && group.key === key) { group.items.push(t.html); return; }
    flush();
    if (key) group = { key, items: [t.html] };
    else out.push(t.html);
  });
  flush();
  return out;
}

function noteField(sec) {
  if (sec.note === false) return "";
  return `<button class="disclosure hub-note-open" data-prose type="button" data-note-open aria-expanded="false" aria-controls="${sec.id}-note-f">Add note</button>
        <div class="field" id="${sec.id}-note-f" hidden><label for="${sec.id}-note">Note <span class="necessity" aria-hidden="true">Optional</span></label><textarea class="input" id="${sec.id}-note" rows="3" data-note></textarea></div>`;
}

const sectionAttrs = (sec) => `id="${sec.id}" data-title="${esc(sec.title)}" data-kind="${sec.kind}"${sec.q ? ` data-n="${sec.q}"` : ""}`;

function renderQuestion(sec, ctx, resolve) {
  const { id, where } = sec;
  const st = statusOf(sec);
  const parts = [];
  if (st) parts.push(`<p class="hub-state">${st}</p>`);
  if (sec.question) parts.push(`<p class="hub-ask">${inline(sec.question, ctx, where)}</p>`);
  if (sec.facts) parts.push(paragraphs(sec.facts, ctx, "hub-facts small muted", where));
  parts.push(...renderBlocks(sec, ctx, resolve));
  (sec.ask ?? []).forEach((a, k) => parts.push(renderAsk(a, sec, k, ctx)));
  const note = noteField(sec);
  if (note) parts.push(note);
  return `      <section class="hub-q" ${sectionAttrs(sec)} aria-labelledby="${id}-h">
        <h2 id="${id}-h">${sec.q}. ${esc(sec.title)}</h2>
        ${parts.join("\n        ")}
      </section>`;
}

function renderOpen(sec, ctx, resolve) {
  const { id, where } = sec;
  const st = statusOf(sec);
  const parts = [];
  if (sec.question) parts.push(`<p class="hub-ask">${inline(sec.question, ctx, where)}</p>`);
  if (sec.facts) parts.push(paragraphs(sec.facts, ctx, "hub-facts muted", where));
  parts.push(...renderBlocks(sec, ctx, resolve));
  (sec.ask ?? []).forEach((a, k) => parts.push(renderAsk(a, sec, k, ctx)));
  const note = noteField(sec);
  if (note) parts.push(note);
  return `  <section class="section hub-focus" ${sectionAttrs(sec)} aria-labelledby="${id}-h">
    <div class="hub-focus-head">${st ? `<div class="pair"><h2 id="${id}-h">${esc(sec.title)}</h2>${st}</div>` : `<h2 id="${id}-h">${esc(sec.title)}</h2>`}</div>
    <div class="stack">
      ${parts.join("\n      ")}
    </div>
  </section>`;
}

const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;
const listWords = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs.at(-1)}`);

/** What a closed band holds, counted from its blocks: "3 tables", "2 pictures and 1 link". The manifest's `count` wins. */
function countOf(sec) {
  if (sec.count !== undefined) return String(sec.count);
  const n = { table: 0, picture: 0, comparison: 0, app: 0, page: 0, link: 0 };
  for (const b of sec.blocks ?? []) {
    if (b?.type === "status-board") n.table++;
    else if (b?.type === "image") n.picture++;
    else if (b?.type === "images") n.picture += b.items?.length ?? 0;
    else if (b?.type === "compare") n.comparison++;
    else if (b?.type === "app") n.app++;
    else if (b?.type === "page") n.page++;
    else if (b?.type === "links") n.link += b.items?.length ?? 0;
  }
  const words = { table: "table", picture: "picture", comparison: "comparison", app: "live app", page: "page", link: "link" };
  return listWords(Object.entries(n).filter(([, v]) => v).map(([k, v]) => plural(v, words[k])));
}

/** A closed band's head always says what it holds: a count (from its blocks, or `count`) and a headline (`headline`, else its status). A status
 *  given beside a headline stays, at the top of the band's body. */
function renderBand(sec, ctx, resolve) {
  const { where } = sec;
  const st = statusOf(sec);
  // The blocks are read first, so a block's own mistake (an unknown type, a link that leaves the hub) is the one named, not the head's.
  const blocks = renderBlocks(sec, ctx, resolve);
  const count = countOf(sec);
  if (!count) throw new Error(`${where}: a closed section says what it holds; give it "count" ("4 limits"), since it has no table, picture, page or link to count`);
  if (!sec.headline && !st) throw new Error(`${where}: a closed section says what it holds; give it "headline" (or a "status")`);
  const headline = sec.headline ? `<span class="hub-headline">${esc(sec.headline)}</span>` : st;
  const meta = [`<span>${esc(count)}</span>`, headline];
  const parts = [];
  if (sec.headline && st) parts.push(`<p class="hub-state">${st}</p>`);
  if (sec.question) parts.push(`<p class="hub-ask">${inline(sec.question, ctx, where)}</p>`);
  if (sec.facts) parts.push(paragraphs(sec.facts, ctx, "hub-facts muted", where));
  parts.push(...blocks);
  (sec.ask ?? []).forEach((a, k) => parts.push(renderAsk(a, sec, k, ctx)));
  const note = noteField(sec);
  if (note) parts.push(note);
  return `      <section class="hub-band-section" ${sectionAttrs(sec)} aria-labelledby="${sec.id}-h">
        <details class="hub-band"><summary><span class="hub-band-head"><h3 id="${sec.id}-h">${esc(sec.title)}</h3>${meta.length ? `<span class="hub-band-meta">${meta.join(DOT)}</span>` : ""}</span></summary>
          <div class="hub-band-body">
            ${parts.join("\n            ")}
          </div>
        </details>
      </section>`;
}

/* ------------------------------------------------------------------ answers */

function renderAsk(a, sec, k, ctx) {
  const where = `${sec.where}, ask ${k + 1}`;
  const gid = `${sec.id}-a${k + 1}`;
  const type = a?.type;
  let options;
  if (type === "thumbs") {
    options = [{ value: "Thumbs up", label: a.up ?? "Thumbs up", recommended: a.recommended === "up" }, { value: "Thumbs down", label: a.down ?? "Thumbs down (say why in the note)", recommended: a.recommended === "down" }];
  } else if (type === "radio" || type === "checkbox") {
    if (!Array.isArray(a.options) || !a.options.length) throw new Error(`${where}: a ${type} needs "options"`);
    if (type === "radio" && a.options.length < 2) throw new Error(`${where}: a radio needs two options or more`);
    options = a.options.map((o) => (typeof o === "object" ? { value: String(o.value ?? o.label), label: o.label ?? o.value, recommended: !!o.recommended } : { value: String(o), label: String(o), recommended: false }));
    const seen = new Set();
    for (const o of options) { if (seen.has(o.value)) throw new Error(`${where}: the option "${o.value}" is there twice`); seen.add(o.value); }
  } else throw new Error(`${where}: type is "radio", "checkbox" or "thumbs", not "${type}"`);
  const input = type === "checkbox" ? "checkbox" : "radio";
  const rows = options.map((o) => `<label class="choice"><input type="${input}" name="${gid}" value="${esc(o.value)}" data-answer>${o.recommended ? `<span class="pair"><span>${inline(o.label, ctx, where)}</span><span class="badge">Recommended</span></span>` : `<span>${inline(o.label, ctx, where)}</span>`}</label>`).join("\n          ");
  const label = a.label ? String(a.label) : "";
  const named = label ? `aria-labelledby="${gid}-l"` : `aria-label="${esc(sec.title)}"`;
  const role = input === "radio" ? `class="radio-group" role="radiogroup"` : `class="hub-checks" role="group"`;
  return `<div data-ask="${type}" data-ask-label="${esc(label)}">${label ? `
          <p class="hub-answer-label" id="${gid}-l">${esc(label)}</p>` : ""}
          <div ${role} ${named}>
          ${rows}
          </div>
        </div>`;
}

/* ------------------------------------------------------------------- blocks */

function renderBlock(b, sec, k, ctx, resolve) {
  const where = `${sec.where}, block ${k + 1}`;
  if (!b || !BLOCKS.includes(b.type)) throw new Error(`${where}: type is one of ${BLOCKS.join(", ")}, not "${b?.type}"`);
  const bid = `${sec.id}-b${k + 1}`;
  const files = { sec, taken: (ctx.taken ??= new Map()) };
  switch (b.type) {
    case "text": return paragraphs(b.text ?? "", ctx, b.muted ? "hub-facts muted" : "hub-facts", where);
    case "image": return imageBlock([b], bid, where, ctx, resolve, files, false);
    case "images": {
      if (!Array.isArray(b.items) || !b.items.length) throw new Error(`${where}: "images" needs "items"`);
      return imageBlock(b.items, bid, where, ctx, resolve, files, true, b.variants);
    }
    case "compare": return compareBlock(b, bid, where, ctx, resolve, files);
    case "app": return frameBlock(b, bid, where, ctx, resolve, "app");
    case "page": return frameBlock(b, bid, where, ctx, resolve, "page");
    case "links": return linksBlock(b, where, ctx);
  }
  return "";
}

/** Copies a picture (a template expands to one file per variant) into the hub; returns its template inside the hub and the sizes. */
function placePicture(src, variants, where, ctx, resolve, files) {
  if (!src) throw new Error(`${where}: a picture needs "src"`);
  const s = String(src);
  if (/^[a-z][\w+.-]*:/i.test(s)) throw new Error(`${where}: "${s}" is a URL; give a file path, which the build copies into the hub`);
  for (const m of s.matchAll(/\{([a-z0-9_]+)\}/gi)) if (!(m[1] in variants)) throw new Error(`${where}: "${s}" names {${m[1]}}, which is not one of its variants`);
  const from = resolve(s);
  let name = destName(from);
  const slot = (n) => `${files.sec.id}/${n}`;
  for (let n = 2; files.taken.has(slot(name)) && files.taken.get(slot(name)) !== from; n++) name = `${n}-${destName(from)}`;
  files.taken.set(slot(name), from);
  const to = `${OWNED}/${files.sec.id}/${name}`;
  const sizes = {};
  for (const c of combos(variants)) {
    const f = fill(from, c);
    if (!fs.existsSync(f)) throw new Error(`${where}: there is no file ${f}`);
    const t = fill(to, c);
    if (!ctx.copies.some((x) => x.to === t)) ctx.copies.push({ from: f, to: t });
    const size = imageSize(fs.readFileSync(f), path.extname(f).toLowerCase());
    if (size) sizes[t] = size;
  }
  return { template: to, sizes };
}

function switches(bid, variants, extra = "") {
  const segs = Object.entries(variants).filter(([, list]) => list.length > 1).map(([key, list]) =>
    `<div class="segment" role="group" aria-label="${esc(switchName[key] ?? cap(key))}" data-hub-switch="${bid}" data-key="${esc(key)}">${list.map((x, i) => `<button type="button" aria-pressed="${i === 0}" data-value="${esc(x.value)}">${esc(x.label)}</button>`).join("")}</div>`);
  if (extra) segs.push(extra);
  return segs.length ? `<div class="hub-controls">${segs.join("")}</div>` : "";
}

const firstVars = (variants) => Object.fromEntries(Object.entries(variants).map(([k, list]) => [k, list[0].value]));

function imgTag(pic, vars, alt, extra = "") {
  const src = fill(pic.template, vars);
  const size = pic.sizes[src];
  return `<img class="hub-shot" src="${esc(src)}"${size ? ` width="${size[0]}" height="${size[1]}"` : ""} alt="${esc(fill(alt, vars))}" data-template="${esc(pic.template)}" data-alt-template="${esc(alt)}" data-sizes="${attrJson(pic.sizes)}"${extra}>`;
}

function imageBlock(items, bid, where, ctx, resolve, files, grid, shared) {
  const variants = readVariants(shared ?? items[0].variants, where);
  const vars = firstVars(variants);
  const figs = items.map((it, i) => {
    const w = items.length > 1 ? `${where}, item ${i + 1}` : where;
    const alt = it.alt ?? it.caption;
    if (!alt) throw new Error(`${w}: a picture needs "alt" (or a caption to read as its alt)`);
    const pic = placePicture(it.src, variants, w, ctx, resolve, files);
    const src = fill(pic.template, vars);
    return `<figure class="hub-fig"${it.phone ? " data-phone" : ""}><a href="${esc(src)}"${BLANK} data-href-template="${esc(pic.template)}">${imgTag(pic, vars, String(alt))}</a>${it.caption ? `<figcaption>${inline(it.caption, ctx, w)}</figcaption>` : ""}</figure>`;
  });
  const inner = grid ? `<div class="hub-pair">${figs.join("")}</div>` : figs.join("");
  return `<div class="hub-block" id="${bid}" data-vars="${attrJson(vars)}">${switches(bid, variants)}${inner}</div>`;
}

function compareBlock(b, bid, where, ctx, resolve, files) {
  const variants = readVariants(b.variants, where);
  const vars = firstVars(variants);
  const alt = b.alt ?? b.caption;
  if (!alt) throw new Error(`${where}: a compare needs "alt" (or a caption to read as its alt)`);
  const [lb, la] = b.labels ?? ["Before", "After"];
  const before = placePicture(b.before, variants, `${where}, before`, ctx, resolve, files);
  const after = placePicture(b.after, variants, `${where}, after`, ctx, resolve, files);
  const mode = b.mode ?? "slider";
  if (mode !== "slider" && mode !== "side") throw new Error(`${where}: mode is "slider" or "side", not "${mode}"`);
  const modeSeg = `<div class="segment" role="group" aria-label="How to compare" data-hub-mode="${bid}">${[["slider", "Slider"], ["side", "Side by side"]].map(([v, l]) => `<button type="button" aria-pressed="${v === mode}" data-value="${v}">${l}</button>`).join("")}</div>`;
  const open = (pic, words) => `<a href="${esc(fill(pic.template, vars))}"${BLANK} data-href-template="${esc(pic.template)}">${esc(words)}</a>`;
  return `<div class="hub-block" id="${bid}" data-vars="${attrJson(vars)}">${switches(bid, variants, modeSeg)}
      <figure class="hub-compare" data-mode="${mode}">
        <div class="hub-compare-stage">
          <div class="hub-compare-side" data-side="before">${imgTag(before, vars, `${lb}: ${alt}`)}<span class="hub-compare-word small muted">${esc(lb)}</span></div>
          <div class="hub-compare-side" data-side="after">${imgTag(after, vars, `${la}: ${alt}`)}<span class="hub-compare-word small muted">${esc(la)}</span></div>
        </div>
        <div class="hub-compare-range"><span class="small muted" aria-hidden="true">${esc(lb)}</span><input type="range" min="0" max="100" value="50" aria-label="${esc(`How much of ${lb.toLowerCase()} shows`)}"><span class="small muted" aria-hidden="true">${esc(la)}</span></div>
        <figcaption>${b.caption ? `${inline(b.caption, ctx, where)} ` : ""}<span class="hub-open">${open(before, `Open ${lb.toLowerCase()}`)}<span class="dot-sep" data-spaced><span class="visually-hidden">, </span></span>${open(after, `Open ${la.toLowerCase()}`)}</span></figcaption>
      </figure>
    </div>`;
}

/** True when `f` is `dir` or inside it. */
export const within = (dir, f) => { const rel = path.relative(dir, f); return rel === "" || (rel !== ".." && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)); };

/** Warns when an HTML file loads from the server's root ("/…"), which is the hub's root once it is copied in. */
function rootRelative(file, where, ctx, fix) {
  const html = fs.readFileSync(file, "utf8");
  if (/\s(?:src|href|action|poster)\s*=\s*["']?\/(?![\/\\])/i.test(html)) ctx.warnings.push(`${where}: ${path.basename(file)} loads files from the server's root ("/…"), which break inside the hub; ${fix}`);
}

function frameBlock(b, bid, where, ctx, resolve, kind) {
  if (!b.title) throw new Error(`${where}: a frame needs a "title" (its name for a screen reader)`);
  let to;
  if (kind === "app") {
    if (!b.dir) throw new Error(`${where}: an app needs "dir", the folder of its build`);
    const from = resolve(b.dir);
    if (!fs.existsSync(from) || !fs.statSync(from).isDirectory()) throw new Error(`${where}: there is no folder ${from}`);
    const entry = String(b.entry ?? "index.html");
    if (!fs.existsSync(path.join(from, entry))) throw new Error(`${where}: there is no ${entry} in ${from}`);
    if (!within(fs.realpathSync(from), fs.realpathSync(path.join(from, entry)))) throw new Error(`${where}: the entry ${entry} is outside ${from}`);
    let name = slug(b.name ?? path.basename(from));
    for (let n = 2; ctx.apps.has(name) && ctx.apps.get(name) !== from; n++) name = `${slug(b.name ?? path.basename(from))}-${n}`;
    ctx.apps.set(name, from);
    if (!ctx.copies.some((c) => c.to === `${OWNED}/apps/${name}`)) ctx.copies.push({ from, to: `${OWNED}/apps/${name}`, dir: true });
    to = `${OWNED}/apps/${name}/${entry}`;
    rootRelative(path.join(from, entry), where, ctx, 'build the app with a relative base ("./")');
  } else {
    if (!b.file) throw new Error(`${where}: a page needs "file", an HTML file`);
    const from = resolve(b.file);
    if (!fs.existsSync(from)) throw new Error(`${where}: there is no file ${from}`);
    to = `${OWNED}/${bid.replace(/-b\d+$/, "")}/${path.basename(from)}`;
    const same = ctx.copies.find((c) => c.to === to);
    if (same && same.from !== from) throw new Error(`${where}: two pages in one section are both called ${path.basename(from)}; rename one`);
    if (!same) ctx.copies.push({ from, to });
    rootRelative(from, where, ctx, "make it one file, or frame it as an app with relative paths");
  }
  const height = b.height ?? (kind === "app" ? "auto" : "tall");
  let sizeAttr;
  if (height === "auto" || height === "tall") sizeAttr = ` data-height="${height}"`;
  else if (Number.isFinite(Number(height)) && Number(height) > 0) sizeAttr = ` style="height: ${Math.round(Number(height))}px"`;
  else throw new Error(`${where}: height is "auto", "tall" or a number of pixels`);
  const links = [`<li><a href="${esc(to)}"${BLANK}>Open in its own tab</a></li>`];
  for (const l of b.links ?? []) {
    if (!l?.label) throw new Error(`${where}: a link needs "label"`);
    const q = l.query ? String(l.query) : "";
    if (q && !/^[?#]/.test(q)) throw new Error(`${where}: a link's query starts with ? or #`);
    links.push(`<li><a href="${esc(to + q)}"${BLANK}>${esc(l.label)}</a></li>`);
  }
  return `<iframe class="hub-frame"${sizeAttr} data-sync src="${esc(to)}" title="${esc(b.title)}"></iframe>
      <ul class="hub-links small" aria-label="${esc(`${b.title}: open on its own`)}">${links.join("")}</ul>`;
}

function linksBlock(b, where, ctx) {
  if (!Array.isArray(b.items) || !b.items.length) throw new Error(`${where}: "links" needs "items"`);
  const items = b.items.map((l, i) => {
    if (l?.pr !== undefined) {
      const h = hrefOf(`pr:${l.pr}`, ctx, `${where}, link ${i + 1}`);
      return `<li>${link(h, esc(l.label ?? `PR #${l.pr}`))}</li>`;
    }
    if (!l?.href || !l.label) throw new Error(`${where}, link ${i + 1}: a link needs "label" and "href" (or "pr")`);
    return `<li>${link(hrefOf(l.href, ctx, where), esc(l.label))}</li>`;
  });
  return `<ul class="hub-links"${b.label ? ` aria-label="${esc(b.label)}"` : ""}>${items.join("")}</ul>`;
}

const TYPES = new Set(["name", "text", "number", "status", "date", "time"]);

/** A board's columns as [{ head, type, plus }]; plain strings are an untyped board (a plain table, which the build warns about). */
function readColumns(cols, where) {
  if (!cols.some((c) => c && typeof c === "object")) return null;
  const out = cols.map((c, j) => {
    if (!c || typeof c !== "object") throw new Error(`${where}: type every column or none; column ${j + 1} is "${c}"`);
    if (!TYPES.has(c.type)) throw new Error(`${where}: column ${j + 1}'s type is one of ${[...TYPES].join(", ")}, not "${c.type}"`);
    if (c.plus !== undefined && !(Number.isInteger(c.plus) && c.plus > 0 && c.plus <= 12)) throw new Error(`${where}: column ${j + 1}'s "plus" is a whole number of 16px steps, 1 to 12`);
    return { head: String(c.head ?? ""), type: c.type, plus: c.plus ?? 0 };
  });
  const hasText = out.some((c) => c.type === "text");
  out.forEach((c) => { c.hasText = hasText; });
  if (out[0].type !== "name" && out[0].type !== "text") throw new Error(`${where}: the first column is the row's name: its type is "name" (or "text" when the name is the sentence that wraps)`);
  if (out.slice(1).some((c) => c.type === "name")) throw new Error(`${where}: only the first column is the name`);
  if (out.filter((c) => c.type === "text").length > 1) throw new Error(`${where}: one column wraps at most; make the other prose a cell's "detail"`);
  return out;
}

/** A cell: text, { text, status?, detail? (or after), seat? }, or { facts: [[label, value]] } in the text column. A note goes under its value, never after it on the line. */
function cell(c, ctx, where, col) {
  if (!c || typeof c !== "object") return inline(c ?? "", ctx, where);
  // Two prose fields of one thing are fact rows in the text column: an 80 label and its value, never a second wrapping column.
  if (c.facts !== undefined) {
    if (col?.type !== "text" || !Array.isArray(c.facts) || !c.facts.every((f) => Array.isArray(f) && f.length === 2)) throw new Error(`${where}: "facts" is a list of [label, value] pairs, in the text column`);
    return `<div class="hub-fact-host"><dl class="hub-fact-rows">${c.facts.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${inline(v, ctx, where)}</dd></div>`).join("")}</dl></div>`;
  }
  if (c.status !== undefined && !TONES.has(c.status)) throw new Error(`${where}: status "${c.status}" is one of ${[...TONES].join(", ")}`);
  if (!c.text) throw new Error(`${where}: a cell with a status, a detail or a seat needs its "text"`);
  const main = c.status ? `<span class="status" data-status="${c.status}">${inline(c.text, ctx, where)}</span>` : inline(c.text, ctx, where);
  const note = c.detail ?? c.after;
  if (note !== undefined && note !== "" && col) {
    // One column wraps: the text column, or the name carrying its detail line when there is none. A fixed column's value stays one line.
    if (col.type !== "name" && col.type !== "text") throw new Error(`${where}: a ${col.type} column's value stays one line; put its note in the text column's "detail"`);
    if (col.type === "name" && col.hasText) throw new Error(`${where}: the name carries a "detail" only when no column is "text" (one column wraps)`);
  }
  let html = main;
  if (note !== undefined && note !== "") {
    html = col && (col.type === "name" || col.type === "text") && !c.status
      ? `<span class="table-call"><span class="table-call-main">${main}</span><span class="table-call-detail">${inline(note, ctx, where)}</span></span>`
      : `<span class="hub-call">${main}<span class="hub-call-note">${inline(note, ctx, where)}</span></span>`;
  }
  if (c.seat !== undefined) {
    if (!col || (col.type !== "name" && col.type !== "text")) throw new Error(`${where}: a "seat" (a rank or step number) goes in the name's cell`);
    html = `<span class="hub-seat-row"><span class="hub-n">${esc(c.seat)}</span>${html}</span>`;
  }
  return html;
}

/** A status board as a typed still table (geometry: every column typed, one remainder, the name pinned), or untyped as a plain table. */
function boardBlock(b, where, ctx, { caption = false, id } = {}) {
  if (!Array.isArray(b.rows) || !b.rows.length) throw new Error(`${where}: a status board needs "rows"`);
  const raw = b.columns ?? ["Work", "Where it is", "Next"];
  const cols = readColumns(raw, where);
  const heads = cols ? cols.map((c) => c.head) : raw.map(String);
  const label = b.label ?? "Open work";
  const rows = b.rows.map((r, i) => {
    if (!Array.isArray(r) || r.length !== heads.length) throw new Error(`${where}, row ${i + 1}: write one cell for each of the ${heads.length} columns`);
    return `<tr>${r.map((c, j) => {
      const col = cols?.[j];
      const attrs = col ? `${col.type === "number" ? " data-numeric" : ""}${col.type === "text" ? " data-wrap" : ""}` : "";
      return j === 0 ? `<th scope="row"${attrs}>${cell(c, ctx, where, col)}</th>` : `<td${attrs}>${cell(c, ctx, where, col)}</td>`;
    }).join("")}</tr>`;
  });
  if (!cols) ctx.warnings.push(`${where}: type the board's columns ({ "head", "type" }: name, text, number, status, date, time), so its widths line up with the page's other tables`);
  const capId = caption && id ? `${id}-c` : "";
  const named = capId ? `aria-labelledby="${capId}"` : `aria-label="${esc(label)}"`;
  const colgroup = cols ? `\n          <colgroup>${cols.map((c) => `<col data-type="${c.type}"${c.plus ? ` style="--plus: ${c.plus}"` : ""}>`).join("")}</colgroup>` : "";
  const thead = (cols ?? heads.map((h) => ({ head: h }))).map((c) => `<th scope="col"${c.type === "number" ? " data-numeric" : ""}>${c.head ? esc(c.head) : `<span class="visually-hidden">${esc(label)}</span>`}</th>`).join("");
  const html = `<div class="hub-table">${capId ? `<p class="hub-caption" id="${capId}">${esc(label)}</p>` : ""}<div class="table-wrap" role="region" ${named} tabindex="0">
        <table${cols ? ' data-fixed data-pinned="1"' : ""}>${colgroup}
          <thead><tr>${thead}</tr></thead>
          <tbody>
            ${rows.join("\n            ")}
          </tbody>
        </table>
      </div>
      <p class="table-hint" hidden></p></div>`;
  return { html, typed: !!cols, text: !!cols?.some((c) => c.type === "text"), types: cols?.map((c) => c.type) ?? [] };
}
