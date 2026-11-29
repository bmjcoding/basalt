#!/usr/bin/env node
// The review hub: one page for the owner to compare UI and answer many questions, served on one localhost port.
//
//   node .agent/skills/review-hub/hub.mjs build <review.json|review.mjs> [--out <dir>]
//       writes <dir>/index.html (and index.body.html) with the HTML skill, and copies every picture, app and page into <dir>/hub-assets/
//       (<dir> is --out, else the manifest's "out", else the manifest's folder)
//   node .agent/skills/review-hub/hub.mjs serve <dir> [--port 4410] [--host 127.0.0.1] [--detach] [--stop]
//       serves <dir>; POST /answers writes <dir>/answers.txt and answers.json. --detach returns once the server answers; --stop ends it.

import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { OWNED, buildPage, within } from "./page.mjs";
import { createHubServer } from "./server.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const PID = ".hub-server.json";
const LOG = ".hub-server.log";

/** The HTML skill's compose.mjs: beside this skill, or (from the sources in tools/review-hub/src) in the repo's skill folder. */
export function composePath() {
  const near = [path.join(here, "..", "basalt-html", "compose.mjs"), path.join(here, "..", "..", "..", ".agent", "skills", "basalt-html", "compose.mjs")];
  const found = near.find((p) => fs.existsSync(p));
  if (!found) throw new Error("can't find the HTML skill (.agent/skills/basalt-html/compose.mjs)");
  return found;
}

export async function loadManifest(file) {
  const abs = path.resolve(file);
  if (!fs.existsSync(abs)) throw new Error(`there is no manifest ${abs}`);
  if (/\.(mjs|js)$/i.test(abs)) return (await import(pathToFileURL(abs).href)).default;
  try { return JSON.parse(fs.readFileSync(abs, "utf8")); } catch (e) { throw new Error(`${abs} is not JSON: ${e.message}`); }
}

const inside = within;
const stays = (dir, f) => { try { return inside(dir, fs.realpathSync(f)); } catch { return false; } };
const LOOPBACK = new Set(["127.0.0.1", "localhost", "::1"]);

/** Builds the hub. Returns { out, page, copies, warnings, sections, bytes }. */
export async function build(manifestFile, { out: outArg, fonts = true } = {}) {
  const manifest = await loadManifest(manifestFile);
  const baseDir = path.dirname(path.resolve(manifestFile));
  const out = path.resolve(outArg ?? (manifest.out ? path.resolve(baseDir, manifest.out) : baseDir));
  const client = fs.readFileSync(path.join(here, "client.js"), "utf8");
  const css = fs.readFileSync(path.join(here, "hub.css"), "utf8");
  const result = buildPage(manifest, { baseDir, client, css });
  const owned = path.join(out, OWNED);
  for (const c of result.copies) {
    if (inside(owned, c.from)) throw new Error(`${c.from} is inside ${owned}, which the build replaces; keep sources elsewhere`);
    if (inside(c.from, out) && c.dir) throw new Error(`the app folder ${c.from} holds the hub's own folder; build the hub somewhere else`);
  }
  const { compose } = await import(pathToFileURL(composePath()).href);
  const composed = compose(result.body, { baseDir: out, fonts });
  fs.mkdirSync(out, { recursive: true });
  fs.rmSync(owned, { recursive: true, force: true });
  for (const c of result.copies) {
    const to = path.join(out, c.to);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    // A link inside an app that points out of its folder is not followed: only the app's own files are copied.
    const real = c.dir ? fs.realpathSync(c.from) : null;
    if (c.dir) fs.cpSync(c.from, to, { recursive: true, dereference: true, filter: (f) => !/[\\/](node_modules|\.git)$/.test(f) && stays(real, f) });
    else fs.copyFileSync(c.from, to);
  }
  fs.writeFileSync(path.join(out, "index.body.html"), result.body);
  fs.writeFileSync(path.join(out, "index.html"), composed.html);
  return { out, page: path.join(out, "index.html"), copies: result.copies, warnings: result.warnings, sections: result.sections, bytes: composed.bytes };
}

const alive = (pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const readPid = (root) => { try { return JSON.parse(fs.readFileSync(path.join(root, PID), "utf8")); } catch { return null; } };

/** Waits until `url` is answered by the server that carries `token` (this launch's child, not something already on the port) while `child` lives. */
async function waitUp(url, token, child, ms = 5000) {
  const end = Date.now() + ms;
  while (Date.now() < end && child.exitCode === null && child.signalCode === null) {
    try { const r = await fetch(url, { method: "HEAD" }); if (r.headers.get("x-review-hub") === token) return true; } catch { /* not yet */ }
    await new Promise((r) => setTimeout(r, 100));
  }
  return false;
}

/** Serves the hub in `root`. Foreground unless `detach`; `stop` ends a detached server. */
export async function serve(root, { port = 4410, host = "127.0.0.1", detach = false, stop = false } = {}) {
  const dir = path.resolve(root);
  if (!LOOPBACK.has(host)) throw new Error(`--host is ${host}; the hub serves this machine only (127.0.0.1, localhost or ::1)`);
  const running = readPid(dir);
  if (stop) {
    if (!running || !alive(running.pid)) { fs.rmSync(path.join(dir, PID), { force: true }); return console.log(`no hub server is running for ${dir}`); }
    process.kill(running.pid);
    fs.rmSync(path.join(dir, PID), { force: true });
    return console.log(`stopped the hub server on http://${running.host}:${running.port}/`);
  }
  if (!fs.existsSync(path.join(dir, "index.html"))) throw new Error(`there is no ${path.join(dir, "index.html")}: run \`hub.mjs build\` first`);
  const url = `http://${host.includes(":") ? `[${host}]` : host}:${port}/`;
  if (running && alive(running.pid)) {
    if (running.port === port && running.host === host) return console.log(`already serving ${dir} on ${url} (pid ${running.pid})`);
    throw new Error(`a hub server for ${dir} already runs on http://${running.host}:${running.port}/; stop it with --stop first`);
  }
  if (detach) {
    const logFd = fs.openSync(path.join(dir, LOG), "w");
    const token = randomBytes(12).toString("hex");
    const child = spawn(process.execPath, [fileURLToPath(import.meta.url), "serve", dir, "--port", String(port), "--host", host], { detached: true, stdio: ["ignore", logFd, logFd], env: { ...process.env, REVIEW_HUB_TOKEN: token } });
    fs.closeSync(logFd);
    const up = await waitUp(url, token, child);
    child.unref();
    if (!up) {
      if (child.exitCode === null && child.signalCode === null) { try { child.kill(); } catch { /* gone */ } }
      const tail = fs.readFileSync(path.join(dir, LOG), "utf8").trim().split("\n").slice(-5).join("\n");
      throw new Error(`the server did not start on ${url}:\n${tail}`);
    }
    fs.writeFileSync(path.join(dir, PID), `${JSON.stringify({ pid: child.pid, port, host })}\n`);
    return console.log(`review hub on ${url} (pid ${child.pid}; answers go to ${path.join(dir, "answers.txt")}; stop: hub.mjs serve ${root} --stop)`);
  }
  const server = createHubServer(dir, { log: (m) => console.log(`${new Date().toISOString()} ${m}`), token: process.env.REVIEW_HUB_TOKEN ?? "" });
  await new Promise((resolve, reject) => {
    server.once("error", (e) => reject(e.code === "EADDRINUSE" ? new Error(`port ${port} is in use: pass --port, or stop what holds it`) : e));
    server.listen(port, host, resolve);
  });
  console.log(`review hub on ${url} (answers go to ${path.join(dir, "answers.txt")})`);
  return server;
}

function usage() {
  console.error("usage: hub.mjs build <review.json|review.mjs> [--out <dir>] [--no-fonts]\n       hub.mjs serve <dir> [--port 4410] [--host 127.0.0.1] [--detach] [--stop]");
  process.exit(2);
}

const isMain = (() => { try { return Boolean(process.argv[1]) && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url)); } catch { return false; } })();
if (isMain) {
  const [cmd, target, ...rest] = process.argv.slice(2);
  const opts = {};
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (a === "--out" || a === "--port" || a === "--host") { if (rest[i + 1] === undefined) usage(); opts[a.slice(2)] = rest[++i]; }
    else if (a === "--detach") opts.detach = true;
    else if (a === "--stop") opts.stop = true;
    else if (a === "--no-fonts") opts.fonts = false;
    else usage();
  }
  if (!target || (cmd !== "build" && cmd !== "serve")) usage();
  try {
    if (cmd === "build") {
      const r = await build(target, { out: opts.out, fonts: opts.fonts });
      const asks = r.sections.filter((s) => s.kind === "question").length;
      console.log(`${r.page}: ${(r.bytes / 1024).toFixed(1)} KB; ${r.sections.length} sections (${asks} need an answer); ${r.copies.length} copies into ${OWNED}/`);
      for (const w of r.warnings) console.log(`warning: ${w}`);
    } else {
      const port = opts.port === undefined ? 4410 : Number(opts.port);
      if (!Number.isInteger(port) || port < 1 || port > 65535) usage();
      await serve(target, { port, host: opts.host, detach: opts.detach, stop: opts.stop });
    }
  } catch (e) {
    console.error(`hub.mjs: ${e.message}`);
    process.exitCode = 1;
  }
}
