// The icon lift of DECISIONS 468 (PR 3), with the owner's answer on controls (DECISIONS 470): one token, size-icon-lift (1.5px, his value), whole or not at all,
// by translate; a head's icon-only group moves as one, a tall glyph on a text block's line or a link's logo moves alone, a glyph centred in a control never
// moves, a mark never moves outside a head's group; stage connectors move with their marks; the new-tab arrow centres on the capitals. And the facts it rests
// on: font-cap-height is Geist's own (read from the shipped fonts), and `tall` is the rich family less pause. Written by the builder; not run (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { after, before, describe, test } from "node:test";
import { fileURLToPath } from "node:url";

import { GLYPHS, NAMES } from "../glyphs/source.mjs";
import { fixturePage, launch } from "./support.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.join(here, "..");
const tokens = JSON.parse(fs.readFileSync(path.join(pkg, "..", "tokens", "tokens", "primitives.tokens.json"), "utf8"));

// ---- A WOFF2 file's tables (the table directory, then one Brotli stream holding every table in its order). OS/2 and head are never transformed.
const KNOWN = ["cmap", "head", "hhea", "hmtx", "maxp", "name", "OS/2", "post", "cvt ", "fpgm", "glyf", "loca", "prep", "CFF ", "VORG", "EBDT", "EBLC", "gasp", "hdmx", "kern", "LTSH", "PCLT", "VDMX", "vhea", "vmtx", "BASE", "GDEF", "GPOS", "GSUB", "EBSC", "JSTF", "MATH", "CBDT", "CBLC", "COLR", "CPAL", "SVG ", "sbix", "acnt", "avar", "bdat", "bloc", "bsln", "cvar", "fdsc", "feat", "fmtx", "fvar", "gvar", "hsty", "just", "lcar", "mort", "morx", "opbd", "prop", "trak", "Zapf", "Silf", "Glat", "Gloc", "Feat", "Sill"];
function woff2Tables(file) {
  const b = fs.readFileSync(file);
  assert.equal(b.toString("latin1", 0, 4), "wOF2", `${file} is a WOFF2 file`);
  let o = 48;
  const base128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const x = b[o++]; v = v * 128 + (x & 127); if (!(x & 128)) return v; } throw new Error("bad UIntBase128"); };
  const dir = [];
  for (let i = 0, n = b.readUInt16BE(12); i < n; i++) {
    const flags = b[o++];
    const tag = (flags & 63) === 63 ? b.toString("latin1", (o += 4) - 4, o) : KNOWN[flags & 63];
    const version = flags >> 6;
    const original = base128();
    const transformed = tag === "glyf" || tag === "loca" ? version === 0 : version !== 0;
    dir.push({ tag, length: transformed ? base128() : original });
  }
  const data = zlib.brotliDecompressSync(b.subarray(o, o + b.readUInt32BE(20)));
  const out = {};
  let at = 0;
  for (const t of dir) { out[t.tag] = data.subarray(at, at + t.length); at += t.length; }
  return out;
}

describe("the facts the lift rests on", () => {
  test("font-cap-height is Geist's cap height (OS/2 sCapHeight over unitsPerEm), sans and mono, from the shipped fonts", () => {
    const token = tokens.font["cap-height"].$value;
    for (const face of ["Geist-Variable.woff2", "GeistMono-Variable.woff2"]) {
      const t = woff2Tables(path.join(pkg, "dist", "fonts", face));
      const ratio = t["OS/2"].readInt16BE(88) / t.head.readUInt16BE(18);
      assert.equal(ratio, token, `${face}: cap height ${ratio}, token ${token}`);
    }
  });

  test("size-icon-lift is the owner's 1.5px, one token", () => {
    assert.deepEqual(tokens.size["icon-lift"].$value, { value: 1.5, unit: "px" });
  });

  test("tall is the rich family, except pause; a mark is the line family; the generated modules say so", () => {
    for (const name of NAMES) {
      const g = GLYPHS[name];
      if (g.board) continue;
      const base = g.of ? GLYPHS[g.of] : g;
      const tall = base.family === "rich" && !g.mark;
      const text = fs.readFileSync(path.join(pkg, "src", "glyphs", `${name}.ts`), "utf8");
      assert.equal(/\n {2}tall: true,\n/.test(text), tall, `${name}: ${base.family}${g.mark ? ", named a mark" : ""}`);
    }
    assert.equal(GLYPHS.pause.family, "rich");
    assert.equal(GLYPHS.pause.mark, true, "pause is a mark, as play is");
    assert.equal(NAMES.filter((n) => !GLYPHS[n].board && (GLYPHS[n].of ? GLYPHS[GLYPHS[n].of] : GLYPHS[n]).family === "line").length, 16);
  });
});

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const PRELUDE = `
const root = createRoot(document.getElementById("root"));
const Swap = (props) => <svg {...props} width={16} height={16} data-swap="" />;
window.mount = (kind) => flushSync(() => root.render(
  kind === "heads" ? <div style={{ width: 900, display: "grid", gap: 16 }}>
    <B.Card id="pair"><B.CardHeader action={<><B.IconButton icon={B.HistoryGlyph} label="History" /><B.IconButton icon={B.MoreGlyph} label="More" /></>}><B.CardTitle>Loans</B.CardTitle></B.CardHeader></B.Card>
    <B.Card id="lone"><B.CardHeader action={<B.IconButton icon={B.MoreGlyph} label="More" />}><B.CardTitle>Hours</B.CardTitle></B.CardHeader></B.Card>
    <B.Card id="text"><B.CardHeader action={<B.Button size="sm" icon={B.HistoryGlyph}>History</B.Button>}><B.CardTitle>Renewals</B.CardTitle></B.CardHeader></B.Card>
    <div style={{ width: 640 }}><B.AppSections><B.AppSection><B.AppSectionHead title="Loans" actions={<B.IconButton size="sm" icon={B.CopyGlyph} label="Copy" />} /></B.AppSection></B.AppSections></div>
    <div style={{ width: 400 }} id="narrow"><B.AppSections><B.AppSection><B.AppSectionHead title="Loans" actions={<B.IconButton size="sm" icon={B.CopyGlyph} label="Copy" />} /></B.AppSection></B.AppSections></div>
  </div> :
  kind === "marks" ? <div style={{ width: 700, display: "grid", gap: 16 }}>
    <B.Callout status="info" title="Branch 3 closes early" />
    <B.Terminal title="Deploy" stages status="failed" lines={[{ kind: "stage", state: "done", text: "install" }, { kind: "stage", state: "failed", text: "migrate" }]} />
    <B.StageList label="Stages"><B.RunStage name="Build" state="success" /><B.RunStage name="Test" state="running" /><B.RunStage name="Ship" state="idle" /></B.StageList>
    <div style={{ width: 600 }}><B.StageRail label="Rail"><B.RunStage name="Build" state="success" /><B.RunStage name="Test" state="failed" /></B.StageRail></div>
    <B.PanelList><B.PanelRow href="#h" leading={<B.Icon icon={B.HistoryGlyph} />} title="History" /></B.PanelList>
    <B.SocialLinks aria-label="Elsewhere"><B.SocialLink service="github" href="#gh">GitHub</B.SocialLink></B.SocialLinks>
    <div style={{ fontSize: 18 }} id="large"><B.SocialLinks aria-label="Large"><B.SocialLink service="github" href="#gh">GitHub</B.SocialLink></B.SocialLinks></div>
    <B.IconProvider icons={{ history: Swap }}><B.PanelList><B.PanelRow href="#s" leading={<B.Icon icon={B.HistoryGlyph} />} title="Swapped" /></B.PanelList></B.IconProvider>
  </div> :
  kind === "controls" ? <div style={{ display: "grid", gap: 16 }}>
    <B.Button icon={B.HistoryGlyph}>History</B.Button>
    <B.Nav aria-label="Main" collapsed={false}><B.NavItem href="#h" icon={B.HomeGlyph}>Home</B.NavItem></B.Nav>
    <B.Menu open modal={false}><B.MenuTrigger render={<B.Button icon={B.EditGlyph}>Actions</B.Button>} /><B.MenuContent><B.MenuItem icon={B.CopyGlyph}>Copy</B.MenuItem></B.MenuContent></B.Menu>
  </div> :
  <div style={{ display: "grid", gap: 16 }}>
    {[["base", 14], ["md", 16], ["2xl", 24], ["6xl", 72]].map(([size, px]) => <B.Text key={size} size={size} data-px={px}><B.Link href="https://example.test" target="_blank">Notes</B.Link></B.Text>)}
  </div>
));
`;

const open = () => fixturePage(browser, PRELUDE, { standards: true, viewport: { width: 1200, height: 900 } });
const lift = (page, sel) => page.locator(sel).first().evaluate((el) => getComputedStyle(el).translate);
const LIFT = "0px -1.5px";

describe("a head's icon-only group moves as one", () => {
  test("every icon-only group lifts, a lone More too; a group with a text button stays; the glyph inside does not move again", async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.mount("heads"));
    assert.equal(await lift(page, "#pair .basalt-card-header-action"), LIFT);
    assert.equal(await lift(page, "#lone .basalt-card-header-action"), LIFT, "the actions of two heads side by side stay level");
    assert.equal(await lift(page, "#text .basalt-card-header-action"), "none");
    assert.equal(await lift(page, "#pair .basalt-card-header-action .basalt-icon"), "none", "the glyph rides with its plate and ring");
    const [a, b] = await page.locator(":is(#pair, #lone) .basalt-card-header-action > :last-child").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().top - el.closest(".basalt-card-header").getBoundingClientRect().top));
    assert.equal(a, b, "More sits at one height in both heads");
    assert.equal(await lift(page, ".basalt-app-section-head:not(#narrow *) .basalt-app-head-actions"), LIFT, "beside the title");
    assert.equal(await lift(page, "#narrow .basalt-app-head-actions"), "none", "under 480 of the head's width the actions are a row of their own");
    assert.deepEqual(errors, []);
  });
});

describe("a tall glyph on a text block's line, and a link's logo, move alone", () => {
  test("status marks, a stage's seat and its connector, a row lead and a logo lift; the check, the horizontal rail and a logo beside larger text do not", async () => {
    const { page, errors } = await open();
    await page.evaluate(() => window.mount("marks"));
    assert.equal(await lift(page, ".basalt-callout-icon"), LIFT);
    assert.equal(await lift(page, ".basalt-code-line[data-state=\"failed\"] .basalt-terminal-mark"), LIFT, "the XCircle is tall");
    assert.equal(await lift(page, ".basalt-code-line[data-state=\"done\"] .basalt-terminal-mark"), "none", "the core check is a mark");
    assert.equal(await lift(page, ".basalt-run-stages .basalt-run-mark"), LIFT, "the seat lifts in every state, its ring with it");
    assert.equal(await page.locator(".basalt-run-stages > .basalt-run-stage").first().evaluate((el) => getComputedStyle(el, "::after").translate), LIFT, "the connector moves with its marks");
    const gaps = await page.locator(".basalt-run-stages > .basalt-run-stage").evaluateAll((items) => {
      const [one, two] = items;
      const line = getComputedStyle(one, "::after");
      const top = one.getBoundingClientRect().top + parseFloat(line.insetBlockStart) - 1.5;
      const bottom = one.getBoundingClientRect().bottom - parseFloat(line.insetBlockEnd) - 1.5;
      return [top - one.querySelector(".basalt-run-mark").getBoundingClientRect().bottom, two.querySelector(".basalt-run-mark").getBoundingClientRect().top - bottom];
    });
    assert.deepEqual(gaps.map((g) => Math.round(g * 100) / 100), [4, 4], "space-1 under one mark and above the next");
    assert.equal(await lift(page, ".basalt-run-rail .basalt-run-mark"), "none", "the horizontal rail's mark sits above its name");
    assert.equal(await lift(page, ".basalt-panel-row-lead > .basalt-icon"), LIFT);
    assert.equal(await lift(page, ".basalt-social-links:not(#large *) .basalt-social-link > .basalt-icon"), LIFT);
    assert.equal(await lift(page, "#large .basalt-social-link > .basalt-icon"), "none", "a 16 glyph beside 18px text: the capitals are as tall, no lift");
    assert.equal(await lift(page, "[data-swap]"), LIFT, "a replaced glyph keeps the flag of the one it replaces");
    assert.deepEqual(errors, []);
  });
});

describe("a glyph centred in a control never moves (DECISIONS 470)", () => {
  test("a Button's, a NavItem's and a menu row's tall glyphs stay centred", async () => {
    const { page } = await open();
    await page.evaluate(() => window.mount("controls"));
    for (const sel of [".basalt-button .basalt-icon", ".basalt-nav-pill .basalt-icon", ".basalt-menu-item .basalt-icon"]) assert.equal(await lift(page, sel), "none", sel);
  });
});

describe("the new-tab arrow centres on the capitals", () => {
  test("its box's centre is half the cap height above the baseline at 14, 16, 24 and 72px", async () => {
    const { page } = await open();
    await page.evaluate(() => window.mount("arrows"));
    const off = await page.locator("[data-px]").evaluateAll((els) => els.map((el) => {
      const a = el.querySelector("a");
      const probe = document.createElement("span");
      probe.style.cssText = "display:inline-block;width:0;height:0;vertical-align:baseline";
      a.prepend(probe);
      const base = probe.getBoundingClientRect().top;
      probe.remove();
      const r = a.querySelector(".basalt-external svg").getBoundingClientRect();
      return Math.abs(r.top + r.height / 2 - (base - (0.71 * parseFloat(getComputedStyle(a).fontSize)) / 2));
    }));
    for (const d of off) assert.ok(d < 0.5, `the arrow's centre is ${d}px from the capitals' centre`);
  });
});
