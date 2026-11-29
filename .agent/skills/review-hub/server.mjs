// The review hub's server: the hub's folder as static files on one localhost port, and POST /answers, which writes answers.txt and
// answers.json beside the page. No dependencies. hub.mjs `serve` runs it, in the foreground or detached.

import fs from "node:fs";
import http from "node:http";
import path from "node:path";

const TYPES = {
  ".html": "text/html; charset=utf-8", ".htm": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".mjs": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".json": "application/json; charset=utf-8", ".map": "application/json; charset=utf-8", ".txt": "text/plain; charset=utf-8",
  ".png": "image/png", ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".gif": "image/gif", ".webp": "image/webp", ".avif": "image/avif", ".svg": "image/svg+xml",
  ".ico": "image/x-icon", ".woff": "font/woff", ".woff2": "font/woff2", ".ttf": "font/ttf", ".otf": "font/otf", ".wasm": "application/wasm",
  ".mp4": "video/mp4", ".webm": "video/webm", ".mp3": "audio/mpeg", ".wav": "audio/wav", ".pdf": "application/pdf",
};
const LIMIT = 2 * 1024 * 1024;

/** Writes a file whole or not at all: a reader of answers.txt never sees half of it. */
function writeWhole(file, text) {
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  fs.renameSync(tmp, file);
}

/**
 * The answers a page sent, as { text, json }. The page sends JSON ({ text, data }); a plain-text body (an older page) is the text alone.
 * Throws for JSON that is not that shape.
 */
export function readAnswers(raw, now = new Date()) {
  let msg;
  try { msg = JSON.parse(raw); } catch { return { text: raw, json: { savedAt: now.toISOString(), text: raw } }; }
  if (!msg || typeof msg !== "object" || typeof msg.text !== "string") throw new Error("answers: expected { text, data }");
  return { text: msg.text, json: { savedAt: now.toISOString(), ...(msg.data && typeof msg.data === "object" ? msg.data : {}), text: msg.text } };
}

/** An http.Server for the hub in `root`. `listen` it yourself. */
export function createHubServer(root, { log = () => {} } = {}) {
  const base = fs.realpathSync(path.resolve(root));
  const inside = (f) => { const rel = path.relative(base, f); return rel === "" || (!rel.startsWith("..") && !path.isAbsolute(rel)); };
  return http.createServer((req, res) => {
    const url = new URL(req.url ?? "/", "http://hub.local");
    if (url.pathname === "/answers") {
      if (req.method !== "POST") { res.writeHead(405, { allow: "POST" }); return res.end(); }
      // Only the hub's own page may write: a page on another origin can still send a request to localhost, and its Origin names it.
      const origin = req.headers.origin;
      if (origin && origin !== "null") {
        let host;
        try { host = new URL(origin).host; } catch { host = ""; }
        if (host !== req.headers.host) { res.writeHead(403); return res.end("answers come from the hub's own page"); }
      }
      let body = "";
      let size = 0;
      req.setEncoding("utf8");
      req.on("data", (c) => {
        size += Buffer.byteLength(c);
        if (size > LIMIT) { res.writeHead(413); res.end(); req.destroy(); return; }
        body += c;
      });
      req.on("end", () => {
        if (res.writableEnded) return;
        try {
          const { text, json } = readAnswers(body);
          writeWhole(path.join(base, "answers.txt"), text.endsWith("\n") ? text : `${text}\n`);
          writeWhole(path.join(base, "answers.json"), `${JSON.stringify(json, null, 2)}\n`);
          log(`answers saved (${Buffer.byteLength(text)} bytes)`);
          res.writeHead(204, { "cache-control": "no-store" });
          res.end();
        } catch (e) {
          res.writeHead(400, { "content-type": "text/plain; charset=utf-8" });
          res.end(String(e.message));
        }
      });
      return;
    }
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405, { allow: "GET, HEAD, POST" }); return res.end(); }
    let p;
    try { p = decodeURIComponent(url.pathname); } catch { res.writeHead(400); return res.end(); }
    // The server's own files (its pid and log) and any other dotfile stay private.
    if (p.split("/").some((seg) => seg.startsWith("."))) { res.writeHead(404); return res.end("not found"); }
    let file = path.join(base, p);
    if (!inside(file)) { res.writeHead(403); return res.end(); }
    try { if (fs.statSync(file).isDirectory()) file = path.join(file, "index.html"); } catch { /* not found below */ }
    fs.realpath(file, (err, real) => {
      if (err || !inside(real)) { res.writeHead(404, { "content-type": "text/plain; charset=utf-8" }); return res.end("not found"); }
      fs.readFile(real, (e2, data) => {
        if (e2) { res.writeHead(404); return res.end("not found"); }
        res.writeHead(200, { "content-type": TYPES[path.extname(real).toLowerCase()] ?? "application/octet-stream", "content-length": data.length, "cache-control": "no-store" });
        res.end(req.method === "HEAD" ? undefined : data);
      });
    });
  });
}
