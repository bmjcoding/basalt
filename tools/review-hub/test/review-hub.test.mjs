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
import { createHubServer, readAnswers } from "../src/server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const exampleDir = path.join(here, "..", "src", "examples", "owner-hub");
const exampleFile = path.join(exampleDir, "review.json");
const example = () => JSON.parse(fs.readFileSync(exampleFile, "utf8"));
const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), "review-hub-"));
const page = (m, baseDir = exampleDir) => buildPage(m, { baseDir, client: "/* client */", css: "/* css */" });
const one = (section) => ({ title: "T", sections: [section] });

test("the example manifest makes a page with its summary, answers and switches", () => {
  const { body, copies, sections, warnings } = page(example());
  assert.deepEqual(warnings, []);
  assert.equal(sections.length, 7);
  assert.equal(sections.filter((s) => s.kind === "question").length, 5);
  assert.match(body, /<title>For your review, sample round<\/title>/);
  assert.match(body, /id="hub-count" data-total="5">0 of 5 answered</);
  for (const s of sections) assert.match(body, new RegExp(`<section class="section" id="${s.id}" data-title="[^"]+" data-kind="${s.kind}"`));
  // The recommended options carry the badge; a pr: link goes to the repo's pull request, in a new tab.
  assert.equal(body.match(/<span class="badge">Recommended<\/span>/g).length, 4);
  assert.match(body, /<a href="https:\/\/github.com\/example\/product\/pull\/14" target="_blank">PR #14<\/a>/);
  // Switches for theme and width, and the slider; the theme control in the footer; the script and style inlined.
  assert.match(body, /data-hub-switch="composer-b1" data-key="theme"/);
  assert.match(body, /data-hub-switch="composer-b1" data-key="width"/);
  assert.match(body, /data-hub-mode="composer-b1"/);
  assert.match(body, /<figure class="hub-compare" data-mode="slider">/);
  assert.match(body, /<input type="range" min="0" max="100" value="50" aria-label="How much of before shows">/);
  assert.match(body, /<div class="theme-choice">/);
  assert.match(body, /<script>\n\/\* client \*\/\n<\/script>/);
  assert.match(body, /<style>\n\/\* css \*\/\n<\/style>/);
  // One note per section, and Copy my answers.
  assert.equal(body.match(/data-note><\/textarea>/g).length, 7);
  assert.match(body, /id="hub-copy"><span>Copy my answers<\/span>/);
  // Every variant of every picture is copied, with its size read.
  const composer = copies.filter((c) => c.to.startsWith("hub-assets/composer/"));
  assert.equal(composer.length, 8);
  assert.match(body, /width="960" height="360" alt="Before: The composer, 1440 wide, dark"/);
  assert.ok(copies.some((c) => c.dir && c.to === "hub-assets/apps/card-head"));
  assert.ok(copies.some((c) => c.to === "hub-assets/removals/removal-preview.html"));
  // Nothing on the page points outside the hub.
  assert.doesNotMatch(body, new RegExp(exampleDir.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(body, /<iframe class="hub-frame" data-height="auto" data-sync src="hub-assets\/apps\/card-head\/index.html"/);
  assert.match(body, /href="hub-assets\/apps\/file-drop\/index.html\?take=b" target="_blank">B on its own/);
});

test("text is escaped, and only the two marks become markup", () => {
  const ctx = { repo: "a/b" };
  assert.equal(inline("<b>x</b> & `<i>` [y](pr:3)", ctx), '&lt;b&gt;x&lt;/b&gt; &amp; <code>&lt;i&gt;</code> <a href="https://github.com/a/b/pull/3" target="_blank">y</a>');
  assert.equal(inline("[here](#top)", ctx), '<a href="#top">here</a>');
  assert.throws(() => inline("[x](javascript:alert(1))", ctx), /is not http/);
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

test("an app that loads from the server's root is warned about", () => {
  const dir = tmp();
  fs.mkdirSync(path.join(dir, "app"));
  fs.writeFileSync(path.join(dir, "app", "index.html"), '<script src="/assets/a.js"></script>');
  const { warnings } = page(one({ title: "a", blocks: [{ type: "app", dir: "app", title: "App" }] }), dir);
  assert.equal(warnings.length, 1);
  assert.match(warnings[0], /relative base/);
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

  // A page on another origin can't write; plain text (an older page) is kept as the text; JSON of another shape is refused.
  assert.equal((await fetch(`${base}/answers`, { method: "POST", headers: { origin: "https://elsewhere.example" }, body: "x" })).status, 403);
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

test("serve refuses a folder with no page", async () => {
  await assert.rejects(serve(tmp(), { port: 0 }), /run `hub.mjs build` first/);
});

test("the skill folder matches its sources", () => {
  assert.deepEqual(drift(), [], "run node tools/review-hub/build.mjs");
});
