// Blocks H3 (the file drop and file rows; Fable's decision, revised after final positions): the pure parts, read from dist, one module each. The accept
// matcher, the five refusal reasons in order, the refusal sentence and the default spoken lines. Node's own File; no browser. Synthetic names from a seed
// library and an incident desk. Written and not run: tests are paused (DECISIONS 359).
import assert from "node:assert/strict";
import { describe, test } from "node:test";

import { acceptsFile } from "../dist/file-accept.js";
import { refusalSentence, sortFiles } from "../dist/file-refusal.js";
import { announceFileEvents } from "../dist/file-speech.js";
import { formatFileSize } from "../dist/file-size.js";

const f = (name, size = 100, type = "", lastModified = 1) => new File([new Uint8Array(size)], name, { type, lastModified });
const FSI = "\u2068";
const PDI = "\u2069";
const iso = (name) => `${FSI}${name}${PDI}`;

describe("the accept matcher", () => {
  test("MIME types, type/*, .ext, case, an empty type, */* and an empty list", () => {
    const jpeg = f("brandywine.JPG", 10, "image/jpeg");
    assert.equal(acceptsFile("image/jpeg", jpeg), true);
    assert.equal(acceptsFile("IMAGE/JPEG", jpeg), true, "compared without case");
    assert.equal(acceptsFile("image/png", jpeg), false);
    assert.equal(acceptsFile("image/*", jpeg), true);
    assert.equal(acceptsFile("video/*", jpeg), false);
    assert.equal(acceptsFile(".jpg", jpeg), true, "an extension matches the end of the name, without case");
    assert.equal(acceptsFile(" .png , image/jpeg ", jpeg), true, "tokens are trimmed");
    assert.equal(acceptsFile("", jpeg), true, "an empty list takes everything");
    assert.equal(acceptsFile(undefined, jpeg), true);
    assert.equal(acceptsFile("*/*", f("notes", 1, "")), true, "*/* takes a file with no type");
    const typeless = f("lemon-balm.heic", 10, "");
    assert.equal(acceptsFile("image/*", typeless), false, "a file with no type passes only on an extension");
    assert.equal(acceptsFile("image/heic", typeless), false);
    assert.equal(acceptsFile(".heic", typeless), true);
  });
});

describe("the refusal order", () => {
  const checks = { accept: "image/jpeg,image/png", maxSize: 1000, maxFiles: 3 };
  test("each file takes the first reason that applies, in arrival order; the limit is last and counts only files that passed", () => {
    const held = [f("a.jpg", 10, "image/jpeg")];
    const batch = [
      f("a.jpg", 10, "image/jpeg"), // duplicate of a held file
      f("b.heic", 10, "image/heic"), // type
      f("c.jpg", 1001, "image/jpeg"), // one byte over
      f("d.jpg", 1000, "image/jpeg"), // exactly the limit: passes
      f("e.jpg", 0, "image/jpeg"), // zero bytes: a legitimate file
      f("d.jpg", 1000, "image/jpeg"), // duplicate inside the batch
      f("g.png", 10, "image/png"), // passes the checks, refused by the limit (two places were left)
    ];
    const { accepted, refused } = sortFiles(batch, held, checks);
    assert.deepEqual(accepted.map((x) => x.name), ["d.jpg", "e.jpg"]);
    assert.deepEqual(refused.map((r) => [r.file.name, r.reason]), [["a.jpg", "duplicate"], ["b.heic", "type"], ["c.jpg", "size"], ["d.jpg", "duplicate"], ["g.png", "limit"]]);
  });
  test("the app's check runs fourth, with the held files and those passed so far, and its clause is kept", () => {
    const seen = [];
    const check = (file, held) => { seen.push(held.map((x) => x.name)); return file.name.startsWith("portrait") ? "isn’t in landscape" : undefined; };
    const { accepted, refused } = sortFiles([f("land.jpg", 1, "image/jpeg"), f("portrait.jpg", 1, "image/jpeg")], [f("held.jpg", 1, "image/jpeg")], { check });
    assert.deepEqual(accepted.map((x) => x.name), ["land.jpg"]);
    assert.deepEqual(refused, [{ file: refused[0].file, reason: "check", words: "isn’t in landscape" }]);
    assert.deepEqual(seen, [["held.jpg"], ["held.jpg", "land.jpg"]]);
  });
  test("at capacity each occurrence is decided against what has joined: with one place, A joins and B and a second B are both over the limit", () => {
    const { accepted, refused } = sortFiles([f("A.jpg", 1, "image/jpeg"), f("B.jpg", 1, "image/jpeg"), f("B.jpg", 1, "image/jpeg")], [f("held.jpg")], { maxFiles: 2 });
    assert.deepEqual(accepted.map((x) => x.name), ["A.jpg"]);
    assert.deepEqual(refused.map((r) => r.reason), ["limit", "limit"], "a file refused by the limit is never 'held' for the one after it");
  });
  test("the same File object offered twice: one accepted, the second a duplicate, each reported once", () => {
    const one = f("same.jpg", 1, "image/jpeg");
    const { accepted, refused } = sortFiles([one, one], [], {});
    assert.equal(accepted.length, 1);
    assert.deepEqual(refused.map((r) => r.reason), ["duplicate"]);
  });
  test("the app's check is given the held files and those accepted so far, never one the limit refused", () => {
    const seen = [];
    sortFiles([f("a.jpg", 1, "image/jpeg"), f("b.jpg", 1, "image/jpeg"), f("c.jpg", 1, "image/jpeg")], [], { maxFiles: 1, check: (file, held) => { seen.push(held.map((x) => x.name)); return undefined; } });
    assert.deepEqual(seen, [[], ["a.jpg"], ["a.jpg"]]);
  });
  test("a file over maxSize is refused for its size even when the limit would also refuse it", () => {
    const { refused } = sortFiles([f("big.jpg", 11, "image/jpeg")], [f("x.jpg"), f("y.jpg")], { maxSize: 10, maxFiles: 2 });
    assert.equal(refused[0].reason, "size");
  });
});

describe("the refusal sentence", () => {
  const words = { noun: ["photo", "photos"], typesLabel: "JPEG or PNG", maxSize: 10_000_000, maxFiles: 12, formatSize: formatFileSize };
  test("one file names it and says why", () => {
    assert.equal(refusalSentence([{ file: f("lemon-balm.heic"), reason: "type" }], words), `${iso("lemon-balm.heic")} not added: it isn’t JPEG or PNG.`);
    assert.equal(refusalSentence([{ file: f("borage.jpg"), reason: "size" }], words), `${iso("borage.jpg")} not added: it is over 10 MB.`);
    assert.equal(refusalSentence([{ file: f("x.jpg"), reason: "check", words: "isn’t in landscape" }], words), `${iso("x.jpg")} not added: it isn’t in landscape.`);
  });
  test("one file over the limit is counted, never named", () => {
    const got = refusalSentence([{ file: f("brandywine.jpg"), reason: "limit" }], words);
    assert.equal(got, "1 photo not added: the limit of 12 is reached.");
    assert.ok(!got.includes("brandywine"));
  });
  test("several are one sentence, each reason a clause, in the order the checks run", () => {
    const got = refusalSentence([{ file: f("lemon-balm.heic"), reason: "type" }, { file: f("borage-label-scan.jpg"), reason: "size" }], words);
    assert.equal(got, `2 photos not added: ${iso("lemon-balm.heic")} isn’t JPEG or PNG; ${iso("borage-label-scan.jpg")} is over 10 MB.`);
  });
  test("a clause names up to three files, then 'and N more'; the limit is counted, never named", () => {
    const types = ["a.heic", "b.heic", "c.heic", "d.heic", "e.heic"].map((n) => ({ file: f(n), reason: "type" }));
    const limit = ["p.jpg", "q.jpg", "r.jpg"].map((n) => ({ file: f(n), reason: "limit" }));
    const got = refusalSentence([...types, ...limit], words);
    assert.equal(got, `8 photos not added: ${iso("a.heic")}, ${iso("b.heic")}, ${iso("c.heic")} and 2 more aren’t JPEG or PNG; 3 are over the limit of 12.`);
    assert.ok(!got.includes("p.jpg"), "a file refused by the limit is not named");
  });
  test("every name is isolated, so a right-to-left name never reorders the sentence", () => {
    const got = refusalSentence([{ file: f("תווית.heic"), reason: "type" }], words);
    assert.ok(got.startsWith(`${FSI}תווית.heic${PDI}`));
  });
});

describe("the spoken lines", () => {
  const e = (name, extra = {}) => ({ id: name, file: f(name), state: "waiting", progress: null, error: undefined, ...extra });
  const words = { noun: ["photo", "photos"], maxFiles: 12, refusal: (r) => refusalSentence(r, { noun: ["photo", "photos"], typesLabel: "JPEG or PNG", maxSize: 10_000_000, maxFiles: 12, formatSize: formatFileSize }) };
  test("each default line", () => {
    assert.equal(announceFileEvents([{ kind: "added", added: [e("a"), e("b"), e("c")], refused: [], count: 3, full: false }], words), "Added 3 photos.");
    assert.equal(announceFileEvents([{ kind: "added", added: [e("brandywine-tomato.jpg")], refused: [], count: 1, full: false }], words), `Added ${iso("brandywine-tomato.jpg")}.`);
    assert.equal(announceFileEvents([{ kind: "added", added: [e("a"), e("b")], refused: [], count: 12, full: true }], words), "Added 2 photos. The limit of 12 is reached.");
    assert.equal(announceFileEvents([{ kind: "removed", removed: [e("scarlet-runner-bean.jpg")], cause: "remove", count: 3 }], words), `Removed ${iso("scarlet-runner-bean.jpg")}. 3 photos left.`);
    assert.equal(announceFileEvents([{ kind: "removed", removed: [e("a"), e("b"), e("c"), e("d")], cause: "reset", count: 0 }], words), "Removed all 4 photos.");
    assert.equal(announceFileEvents([{ kind: "retried", entry: e("scarlet-runner-bean.jpg") }], words), `Sending ${iso("scarlet-runner-bean.jpg")} again.`);
    assert.equal(announceFileEvents([{ kind: "failed", entries: [e("scarlet-runner-bean.jpg", { state: "failed", error: "the connection dropped" })] }], words), `${iso("scarlet-runner-bean.jpg")} wasn’t sent: the connection dropped.`);
    assert.equal(announceFileEvents([{ kind: "settled", sent: 4, failed: 0 }], words), "All 4 photos sent.");
    assert.equal(announceFileEvents([{ kind: "settled", sent: 3, failed: 1 }], words), "3 photos sent, 1 not sent.");
  });
  test("an add with a refusal says both; a refusal alone says the sentence", () => {
    const refused = [{ file: f("lemon-balm.heic"), reason: "type" }];
    assert.equal(announceFileEvents([{ kind: "added", added: [e("a.jpg")], refused, count: 1, full: false }], words), `Added ${iso("a.jpg")}. ${iso("lemon-balm.heic")} not added: it isn’t JPEG or PNG.`);
    assert.equal(announceFileEvents([{ kind: "added", added: [], refused, count: 0, full: false }], words), `${iso("lemon-balm.heic")} not added: it isn’t JPEG or PNG.`);
  });
  test("events inside the hold are one line, failures first, and two failures are both said", () => {
    const got = announceFileEvents([
      { kind: "settled", sent: 2, failed: 2 },
      { kind: "failed", entries: [e("a.jpg", { error: "x" })] },
      { kind: "failed", entries: [e("b.jpg", { error: "y" })] },
    ], words);
    assert.equal(got, `${iso("a.jpg")} and ${iso("b.jpg")} weren’t sent. 2 photos sent, 2 not sent.`);
  });
  test("no percentage is ever in a line", () => {
    const got = announceFileEvents([{ kind: "added", added: [e("a")], refused: [], count: 1, full: false }, { kind: "settled", sent: 1, failed: 0 }], words);
    assert.ok(!/%/.test(got));
  });
});
