// The review hub: the manifest to the page, the build's copies, the answers endpoint and the skill folder's drift. No browser.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

import { drift } from "../build.mjs";
import { build, serve } from "../src/hub.mjs";
import { buildPage, imageSize, inline } from "../src/page.mjs";
import { createHubServer, readAnswers, sameOrigin } from "../src/server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const exampleDir = path.join(here, "..", "src", "examples", "owner-hub");
const exampleFile = path.join(exampleDir, "review.json");
const example = () => JSON.parse(fs.readFileSync(exampleFile, "utf8"));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "review-hub-"));
const page = (m, baseDir = exampleDir) => buildPage(m, { baseDir, client: "/* client */", css: "/* css */" });
const one = (section) => ({ title: "T", sections: [section] });
// A section that is not a question is a closed band, which always says a count and a headline (Geometry PR 2 fix pass, the reviews of #232): a test of
// what a band holds gives it a headline, so it is not stopped at the band's head.
const band = (section) => one({ headline: "H", ...section });

test("the example manifest makes a page with its summary, answers and switches", () => {
  const { body, copies, sections, warnings } = page(example());
  assert.deepEqual(warnings, []);
  assert.equal(sections.length, 7);
  assert.equal(sections.filter((s) => s.kind === "question").length, 5);
  assert.match(body, /<title>For your review, sample round<\/title>/);
  assert.match(body, /id="hub-count" data-total="5">0 of 5 answered</);
  for (const s of sections) assert.match(body, new RegExp(`<section class="[^"]+" id="${s.id}" data-title="[^"]+" data-kind="${s.kind}"`));
  // The recommended options carry the badge; a pr: link goes to the repo's pull request, in a new tab.
  assert.equal(body.match(/<span class="badge">Recommended<\/span>/g).length, 4);
  assert.match(body, /<a href="https:\/\/github.com\/example\/product\/pull\/14" target="_blank" rel="noopener">PR #14<\/a>/);
  // Every new tab is opened without a handle back to the hub.
  assert.equal(body.match(/target="_blank"/g).length, body.match(/target="_blank" rel="noopener"/g).length);
  // An option's words and its badge are one item of the label's grid, beside the box.
  assert.match(body, /data-answer><span class="pair"><span>B, the plus: [^<]*<\/span><span class="badge">Recommended<\/span><\/span><\/label>/);
  assert.match(body, /<\/table>\n\s*<\/div>\n\s*<p class="table-hint" hidden><\/p>/);
  assert.doesNotMatch(body, /loading="lazy"/);
  // Switches for theme and width, and the slider; the theme control in the footer; the script and style inlined.
  assert.match(body, /data-hub-switch="composer-b1" data-key="theme"/);
  assert.match(body, /data-hub-switch="composer-b1" data-key="width"/);
  assert.match(body, /data-hub-mode="composer-b1"/);
  assert.match(body, /<figure class="hub-compare" data-mode="slider">/);
  assert.match(body, /<input type="range" min="0" max="100" value="50" aria-label="How much of before shows">/);
  assert.match(body, /<div class="theme-choice">/);
  assert.match(body, /<script>\n\/\* client \*\/\n<\/script>/);
  assert.match(body, /<style>\n\/\* css \*\/\n<\/style>/);
  // One note per section, each behind "Add note", and Copy answers in the summary's head and after the last question.
  assert.equal(body.match(/data-note><\/textarea>/g).length, 7);
  assert.equal(body.match(/data-note-open aria-expanded="false"/g).length, 7);
  assert.equal(body.match(/data-copy-answers/g).length, 2);
  // Every variant of every picture is copied, with its size read.
  const composer = copies.filter((c) => c.to.startsWith("hub-assets/composer/"));
  assert.equal(composer.length, 8);
  assert.match(body, /width="960" height="360" alt="Before: The composer, 1440 wide, dark"/);
  assert.ok(copies.some((c) => c.dir && c.to === "hub-assets/apps/card-head"));
  assert.ok(copies.some((c) => c.to === "hub-assets/removals/removal-preview.html"));
  // Nothing on the page points outside the hub.
  assert.doesNotMatch(body, new RegExp(exampleDir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(body, /<iframe class="hub-frame" data-height="auto" data-sync src="hub-assets\/apps\/card-head\/index.html"/);
  assert.match(body, /href="hub-assets\/apps\/file-drop\/index.html\?take=b" target="_blank" rel="noopener">B on its own/);
});

test("text is escaped, and only the two marks become markup", () => {
  const ctx = { repo: "a/b" };
  assert.equal(inline("<b>x</b> & `<i>` [y](pr:3)", ctx), '&lt;b&gt;x&lt;/b&gt; &amp; <code>&lt;i&gt;</code> <a href="https://github.com/a/b/pull/3" target="_blank" rel="noopener">y</a>');
  assert.equal(inline("[here](#top)", ctx), '<a href="#top">here</a>');
  assert.equal(inline("[a](hub-assets/x.html?y=1)", ctx), '<a href="hub-assets/x.html?y=1">a</a>');
  assert.equal(inline("[m](mailto:a@example.com)", ctx), '<a href="mailto:a@example.com" target="_blank" rel="noopener">m</a>');
  assert.throws(() => inline("[x](javascript:alert(1))", ctx), /javascript: or leaves the hub/);
  // A scheme hidden by a tab, a newline or a control character, a backslash, a protocol-relative link and http without slashes are all refused.
  for (const h of ["java\tscript:alert(1)", "java\nscript:alert(1)", "\u0001javascript:alert(1)", "/\\evil.example", "//evil.example/x", "http:evil", "data:text/html,x", "vbscript:x"]) {
    assert.throws(() => page({ title: "T", repo: "a/b", sections: [{ title: "a", blocks: [{ type: "links", items: [{ label: "x", href: h }] }] }] }), /the link/, JSON.stringify(h));
  }
  assert.throws(() => inline("[x](pr:3)", {}), /needs the manifest's "repo"/);
  const { body } = page({ title: '<img src=x onerror="1">', sections: [{ title: "a\" onclick=\"x", ask: [{ type: "radio", options: ["<s>", "b"] }] }] });
  assert.doesNotMatch(body, /<img src=x/);
  assert.doesNotMatch(body, /" onclick="/);
  assert.match(body, /value="&lt;s&gt;"/);
});

test("the manifest's mistakes are named", () => {
  assert.throws(() => page({ sections: [] }), /needs a "title"/);
  assert.throws(() => page({ title: "T" }), /needs "sections"/);
  assert.throws(() => page(one({ title: "a", blocks: [{ type: "video" }] })), /type is one of/);
  assert.throws(() => page(one({ title: "a", blocks: [{ type: "image", src: "shots/calendar-dark.svg" }] })), /needs "alt"/);
  assert.throws(() => page(one({ title: "a", blocks: [{ type: "image", src: "shots/nope.png", alt: "x" }] })), /there is no file/);
  assert.throws(() => page(one({ title: "a", blocks: [{ type: "image", src: "shots/calendar-{mode}.svg", alt: "x" }] })), /not one of its variants/);
  assert.throws(() => page(one({ title: "a", blocks: [{ type: "image", src: "https://example.com/a.png", alt: "x" }] })), /is a URL/);
  assert.throws(() => page(one({ title: "a", ask: [{ type: "radio", options: ["only"] }] })), /two options or more/);
  assert.throws(() => page(one({ title: "a", ask: [{ type: "radio", options: ["x", "x"] }] })), /there twice/);
  assert.throws(() => page(one({ title: "a", kind: "question" })), /nothing to answer/);
  assert.throws(() => page(one({ title: "a", status: { tone: "success" } })), /needs its "text"/);
  assert.throws(() => page({ title: "T", sections: [{ id: "x", title: "a" }, { id: "x", title: "b" }] }), /used twice/);
  assert.throws(() => page(one({ title: "a", blocks: [{ type: "status-board", columns: ["a", "b"], rows: [["one"]] }] })), /one cell for each/);
});

test("an app or page that loads from the server's root is warned about, and an entry stays in its folder", () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, "app"));
  fs.writeFileSync(path.join(dir, "app", "index.html"), "<script src='/assets/a.js'></script>");
  fs.writeFileSync(path.join(dir, "page.html"), '<link rel="stylesheet" href=/x.css>');
  fs.writeFileSync(path.join(dir, "outside.html"), "<p>x</p>");
  const { warnings } = page(band({ title: "a", blocks: [{ type: "app", dir: "app", title: "App" }, { type: "page", file: "page.html", title: "Page" }] }), dir);
  assert.equal(warnings.length, 2);
  assert.match(warnings[0], /relative base/);
  assert.match(warnings[1], /page\.html loads files from the server's root/);
  assert.throws(() => page(band({ title: "a", blocks: [{ type: "app", dir: "app", entry: "../outside.html", title: "App" }] }), dir), /is outside/);
});

test("image sizes are read from the file's header", () => {
  const png = Buffer.alloc(32); png.writeUInt32BE(0x89504e47, 0); png.writeUInt32BE(1440, 16); png.writeUInt32BE(900, 20);
  assert.deepEqual(imageSize(png, ".png"), [1440, 900]);
  const gif = Buffer.alloc(16); gif.write("GIF89a", 0, "latin1"); gif.writeUInt16LE(40, 6); gif.writeUInt16LE(30, 8);
  assert.deepEqual(imageSize(gif, ".gif"), [40, 30]);
  // A JPEG: SOI, an APP0 of 16 bytes, then SOF0 with height 480 and width 640.
  const jpg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, ...Array(14).fill(0), 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0xe0, 0x02, 0x80, 0x03, 0, 0, 0, 0, 0, 0, 0, 0, 0]);
  assert.deepEqual(imageSize(jpg, ".jpg"), [640, 480]);
  assert.deepEqual(imageSize(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 390 844"></svg>'), ".svg"), [390, 844]);
  assert.equal(imageSize(Buffer.from("not an image"), ".bin"), null);
});

test("build composes the page with the HTML skill and copies every file in", async () => {
  const out = tmp();
  const r = await build(exampleFile, { out, fonts: false });
  const html = fs.readFileSync(path.join(out, "index.html"), "utf8");
  assert.match(html, /^<!doctype html>/i);
  assert.match(html, /Basalt\.init\(\)/);
  assert.ok(fs.existsSync(path.join(out, "index.body.html")));
  for (const c of r.copies) assert.ok(fs.existsSync(path.join(out, c.to)), c.to);
  assert.ok(fs.existsSync(path.join(out, "hub-assets", "apps", "card-head", "app.js")));
  // A second build replaces hub-assets and keeps the answers.
  fs.writeFileSync(path.join(out, "answers.txt"), "kept\n");
  fs.writeFileSync(path.join(out, "hub-assets", "stale.txt"), "x");
  await build(exampleFile, { out, fonts: false });
  assert.equal(fs.readFileSync(path.join(out, "answers.txt"), "utf8"), "kept\n");
  assert.ok(!fs.existsSync(path.join(out, "hub-assets", "stale.txt")));
});

test("the server serves the hub and writes answers.txt and answers.json", async (t) => {
  const out = tmp();
  fs.writeFileSync(path.join(out, "index.html"), "<!doctype html><title>x</title>");
  fs.writeFileSync(path.join(out, ".hub-server.json"), "{}");
  const server = createHubServer(out);
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;

  const home = await fetch(`${base}/`);
  assert.equal(home.status, 200);
  assert.match(home.headers.get("content-type"), /text\/html/);
  assert.equal(home.headers.get("cache-control"), "no-store");
  assert.equal((await fetch(`${base}/.hub-server.json`)).status, 404);
  assert.equal((await fetch(`${base}/nope.png`)).status, 404);
  assert.equal((await fetch(`${base}/answers`)).status, 405);

  const data = { title: "T", answered: 1, asked: 2, sections: [{ id: "s1", asks: [{ type: "radio", value: "B" }], note: "" }] };
  const sent = await fetch(`${base}/answers`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: "My answers (T)\n\n1. A\n   B", data }) });
  assert.equal(sent.status, 204);
  assert.equal(fs.readFileSync(path.join(out, "answers.txt"), "utf8"), "My answers (T)\n\n1. A\n   B\n");
  const json = JSON.parse(fs.readFileSync(path.join(out, "answers.json"), "utf8"));
  assert.equal(json.answered, 1);
  assert.equal(json.sections[0].asks[0].value, "B");
  assert.match(json.savedAt, /^\d{4}-\d{2}-\d{2}T/);

  // The hub's own page may write; a page on another origin, a sandboxed frame or a file ("null") can't.
  const host = new URL(base).host;
  assert.equal((await fetch(`${base}/answers`, { method: "POST", headers: { origin: base }, body: '{"text":"mine"}' })).status, 204);
  for (const origin of ["https://elsewhere.example", "null", `https://${host}`, `http://${host}/x`, "not a url"]) {
    assert.equal((await fetch(`${base}/answers`, { method: "POST", headers: { origin }, body: "x" })).status, 403, origin);
  }
  assert.equal(fs.readFileSync(path.join(out, "answers.txt"), "utf8"), "mine\n");
  // A NUL byte in a path is refused, and the server keeps serving.
  assert.equal((await fetch(`${base}/a%00b`)).status, 400);
  assert.equal((await fetch(`${base}/`)).status, 200);
  // Plain text (an older page) is kept as the text; JSON of another shape is refused.
  assert.equal((await fetch(`${base}/answers`, { method: "POST", body: "plain words" })).status, 204);
  assert.equal(fs.readFileSync(path.join(out, "answers.txt"), "utf8"), "plain words\n");
  assert.equal((await fetch(`${base}/answers`, { method: "POST", body: '{"nope":1}' })).status, 400);
});

test("readAnswers keeps the text whole", () => {
  const now = new Date("2026-11-29T12:00:00Z");
  assert.deepEqual(readAnswers('{"text":"a","data":{"x":1}}', now), { text: "a", json: { savedAt: "2026-11-29T12:00:00.000Z", x: 1, text: "a" } });
  assert.deepEqual(readAnswers("just text", now).text, "just text");
  assert.throws(() => readAnswers('{"text":1}', now), /expected/);
});

test("sameOrigin takes only an http: origin on the request's host", () => {
  assert.equal(sameOrigin(undefined, "127.0.0.1:4410"), true);
  assert.equal(sameOrigin("http://127.0.0.1:4410", "127.0.0.1:4410"), true);
  assert.equal(sameOrigin("null", "127.0.0.1:4410"), false);
  assert.equal(sameOrigin("http://localhost:4410", "127.0.0.1:4410"), false);
  assert.equal(sameOrigin("https://127.0.0.1:4410", "127.0.0.1:4410"), false);
});

test("a token marks the server's answers, so a launcher knows its own child", async (t) => {
  const out = tmp();
  fs.writeFileSync(path.join(out, "index.html"), "x");
  const server = createHubServer(out, { token: "abc" });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  t.after(() => server.close());
  const r = await fetch(`http://127.0.0.1:${server.address().port}/`, { method: "HEAD" });
  assert.equal(r.headers.get("x-review-hub"), "abc");
});

test("serve refuses a folder with no page, and any host but this machine", async () => {
  await assert.rejects(serve(tmp(), { port: 0 }), /run `hub.mjs build` first/);
  await assert.rejects(serve(tmp(), { port: 0, host: "0.0.0.0" }), /this machine only/);
});

test("the skill folder matches its sources", () => {
  assert.deepEqual(drift(), [], "run node tools/review-hub/build.mjs");
});

/* ------------------------------------------------------------------ geometry (DECISIONS 511 to 514): the page's order and the typed boards. Not run yet (DECISIONS 359). */

const q = (id, extra = {}) => ({ id, title: `Question ${id}`, question: "Which one?", ask: [{ type: "radio", options: ["A", { value: "B", recommended: true }] }], ...extra });
const board = (label, columns, rows) => ({ type: "status-board", label, columns, rows });
const N = (head, plus) => ({ head, type: "number", ...(plus ? { plus } : {}) });

test("the page runs title, summary, questions, the open section, then closed bands and the answers last", () => {
  const { body } = page({ title: "T", figures: [{ label: "Tokens", value: "27 B", note: "Most from cache" }], sections: [
    { id: "totals", title: "Totals", status: { text: "27 B in 14 days", tone: "neutral" }, blocks: [board("A", [{ head: "P", type: "name" }, N("Tokens")], [["x", "1"]]), board("B", [{ head: "M", type: "name" }, N("Tokens")], [["y", "2"]])] },
    q("one"), q("two"), q("three"),
    { id: "ranked", title: "Ranked", open: true, blocks: [board("R", [{ head: "Change", type: "text" }, { head: "Saving", type: "status", plus: 2 }], [[{ text: "Do it", detail: "Why. 15% of all tokens", seat: "1" }, { text: "1 B", status: "success" }]])] },
  ] });
  const at = (re) => body.search(re);
  assert.ok(at(/class="section hub-summary" data-figures/) < at(/class="hub-q-row" data-side="3"/));
  assert.ok(at(/data-side="3"/) < at(/class="section hub-focus" id="ranked"/));
  assert.ok(at(/id="ranked"/) < at(/class="hub-band-section" id="totals"/));
  assert.ok(at(/id="totals"/) < at(/id="answers" data-hub-answers/));
  // The index: a number seat, the link, the state in one column, Open until answered.
  assert.match(body, /<li><span class="hub-n">1\.<\/span><a class="tap" href="#one"><span>Question one<\/span><\/a><span class="hub-st"><span class="status" data-status="pending" data-hub-state="one">Open<\/span><\/span><\/li>/);
  assert.match(body, /<h2 class="hub-sum-h pair">Needs your answer <span class="badge" id="hub-count"/);
  assert.match(body, /<div class="stat"><span class="stat-label">Tokens<\/span><span class="stat-value">27 B<\/span><span class="stat-note">Most from cache<\/span><\/div>/);
  // A closed band's head: its title, a count from its blocks and its headline.
  assert.match(body, /<details class="hub-band"><summary><span class="hub-band-head"><h3 id="totals-h">Totals<\/h3><span class="hub-band-meta"><span>2 tables<\/span><span class="dot-sep"[^>]*>.*?<\/span><\/span><span class="status" data-status="neutral">27 B in 14 days<\/span><\/span>/);
  // Two boards of one schema with no text column are one table group, each with its caption (a board's "plus" never splits a group).
  assert.match(body, /<div class="table-group"><div class="hub-table"><p class="hub-caption" id="totals-b1-c">A<\/p>/);
  // The open table: typed, the text column wrapping, the rank a seat in the name, a status's note under it.
  assert.match(body, /<colgroup><col data-type="text"><col data-type="status" style="--plus: 2"><\/colgroup>/);
  assert.match(body, /<th scope="row" data-wrap><span class="hub-seat-row"><span class="hub-n">1<\/span><span class="table-call"><span class="table-call-main">Do it<\/span><span class="table-call-detail">Why\. 15% of all tokens<\/span><\/span><\/span><\/th>/);
  assert.match(body, /<td><span class="status" data-status="success">1 B<\/span><\/td>/);
  assert.match(body, /<table data-fixed data-pinned="1">/);
});

test("on a page of two or three questions, neighbours with only words sit side by side; only a question with media stacks", () => {
  assert.match(page({ title: "T", sections: [q("one"), q("two")] }).body, /class="hub-q-row" data-side="2"/);
  assert.doesNotMatch(page({ title: "T", sections: [q("one"), q("two"), q("three"), q("four")] }).body, /data-side/);
  const pic = { blocks: [{ type: "image", src: "shots/calendar-dark.svg", alt: "x" }] };
  const mixed = page({ title: "T", sections: [q("one"), q("two"), q("three", pic)] }).body;
  assert.match(mixed, /<div class="hub-q-row" data-side="2">\n\s*<section class="hub-q" id="one"[\s\S]*?id="two"[\s\S]*?<\/div>\n\n\s*<section class="hub-q" id="three"/);
  assert.doesNotMatch(page({ title: "T", sections: [q("one", pic), q("two")] }).body, /data-side/);
});

test("C10's hooks stay: a question's section, its note behind Add note, and the answers band", () => {
  const { body } = page({ title: "T", sections: [q("one"), q("two")] });
  assert.match(body, /<section class="hub-q" id="one" data-title="Question one" data-kind="question" data-n="1"/);
  assert.match(body, /<button class="disclosure hub-note-open" data-prose type="button" data-note-open aria-expanded="false" aria-controls="one-note-f">Add note<\/button>/);
  assert.match(body, /<textarea class="input" id="one-note" rows="3" data-note><\/textarea>/);
  assert.match(body, /<section class="hub-band-section" id="answers" data-hub-answers aria-labelledby="answers-h">/);
});

test("a closed band always says what it holds, keeps a status given beside its headline, and only one section starts open", () => {
  const fyi = (extra) => one({ id: "f", title: "F", facts: "Words.", ...extra });
  assert.throws(() => page(fyi({ headline: "H" })), /give it "count"/);
  assert.throws(() => page(fyi({ count: "4 limits" })), /give it "headline"/);
  const { body } = page(fyi({ count: "4 limits", headline: "Cost and time", status: { text: "Proposed", tone: "pending" } }));
  assert.match(body, /<span class="hub-band-meta"><span>4 limits<\/span><span class="dot-sep"[^>]*>.*?<\/span><\/span><span class="hub-headline">Cost and time<\/span><\/span>/);
  assert.match(body, /<div class="hub-band-body">\s*<p class="hub-state"><span class="status" data-status="pending">Proposed<\/span><\/p>/);
  assert.throws(() => page({ title: "T", sections: [{ id: "a", title: "A", open: true, facts: "x" }, { id: "b", title: "B", open: true, facts: "y" }] }), /only the one the decision rests on starts open/);
});

test("a page of FYI sections keeps its choices, Copy, the readable text and Clear", () => {
  const { body } = page(one({ id: "f", kind: "fyi", title: "F", count: "1 change", status: { text: "Merged", tone: "success" }, ask: [{ type: "thumbs" }] }));
  assert.equal(body.match(/data-answer/g).length, 2);
  assert.match(body, /name="f-a1"/);
  assert.match(body, /data-copy-answers/);
  assert.match(body, /id="hub-out"/);
  assert.match(body, /id="hub-clear"/);
  assert.match(body, /id="hub-sync"/);
});

test("a typed board's mistakes are named; an untyped one builds with a warning", () => {
  const sec = (columns, rows = [["a", "b"]]) => band({ title: "S", blocks: [board("B", columns, rows)] });
  assert.throws(() => page(sec([{ head: "A", type: "number" }, N("B")])), /the first column is the row's name/);
  assert.throws(() => page(sec([{ head: "A", type: "text" }, { head: "B", type: "text" }])), /one column wraps at most/);
  assert.throws(() => page(sec([{ head: "A", type: "name" }, "B"])), /type every column or none/);
  assert.throws(() => page(sec([{ head: "A", type: "name" }, { head: "B", type: "wide" }])), /type is one of/);
  assert.throws(() => page(sec([{ head: "A", type: "name" }, N("B")], [["a", { facts: [["x", "y"]] }]])), /in the text column/);
  // One column wraps: a fixed column's value never carries a note, and the name carries a detail only with no text column.
  assert.throws(() => page(sec([{ head: "A", type: "name" }, { head: "B", type: "status" }], [["a", { text: "1 B", status: "success", after: "(15%)" }]])), /stays one line/);
  assert.throws(() => page(sec([{ head: "A", type: "name" }, { head: "B", type: "text" }], [[{ text: "a", detail: "d" }, "b"]])), /only when no column is "text"/);
  assert.doesNotThrow(() => page(sec([{ head: "A", type: "name" }, N("B")], [[{ text: "a", detail: "d" }, "1"]])));
  const { warnings, body } = page(sec(["A", "B"]));
  assert.match(warnings.join("\n"), /type the board's columns/);
  assert.doesNotMatch(body, /data-fixed/);
});

test("fact rows: two prose fields of one thing as label and value in the text column", () => {
  const { body } = page(band({ title: "S", blocks: [board("B", [{ head: "Model", type: "name" }, { head: "Strength and weakness", type: "text" }], [["Opus", { facts: [["Strength", "Builds"], ["Weakness", "Heavy"]] }]])] }));
  assert.match(body, /<td data-wrap><div class="hub-fact-host"><dl class="hub-fact-rows"><div><dt>Strength<\/dt><dd>Builds<\/dd><\/div><div><dt>Weakness<\/dt><dd>Heavy<\/dd><\/div><\/dl><\/div><\/td>/);
});

test("boards of one ordered schema are one group whatever their plus", () => {
  const { body } = page(band({ title: "S", blocks: [board("A", [{ head: "P", type: "name" }, N("Tokens", 1)], [["x", "1"]]), board("B", [{ head: "M", type: "name" }, N("Tokens")], [["y", "2"]])] }));
  assert.equal(body.match(/<div class="table-group">/g).length, 1);
});

test("at most four figures", () => {
  const f = { label: "x", value: "1" };
  assert.throws(() => page({ title: "T", figures: [f, f, f, f, f], sections: [q("one")] }), /at most four/);
});
