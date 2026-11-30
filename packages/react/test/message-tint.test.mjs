// The bubble colors (chat round, PR 4; Fable's decision, sections 2.3, 2.9 and 2.10, and 5.2's list for PR 4) and T10 build answer 7's painted proof:
// `Messenger`'s `tint`, `useMessageTint`, `MessageTintPicker` and the bubble's selected-text band. Driven in Chromium against the built package and its
// stylesheet. Synthetic data in two unlike domains (a berth dispatch and a bakery's order desk). Tests are paused (DECISIONS 359): written with the PR, not run.
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { after, before, describe, test } from "node:test";

import { bundleFixture, fixturePage, launch, pkg, settle } from "./support.mjs";

const tokensDist = path.join(pkg, "..", "tokens", "dist");

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const WIDE = { viewport: { width: 1440, height: 900 } };
// `viewportMeta`: a phone lays out at its own width only with an app's device-width viewport tag (without it the layout viewport is 980).
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true };
const open = async (body, options = WIDE, theme = "dark") => {
  const { page, errors } = await fixturePage(browser, body, { theme, standards: true, ...options });
  await page.addStyleTag({ content: "body { background: var(--basalt-surface-page); color: var(--basalt-text-primary); margin: 0; } button, input { font: inherit; }" });
  await settle(page);
  page.errors = errors;
  return page;
};
// A page served at an origin of its own, so it has storage and a reload loads the same fixture again (a page written into `about:blank` has neither).
const served = async (body, theme = "dark") => {
  const page = await browser.newPage(WIDE);
  const html = `<!doctype html><html data-theme="${theme}"><head><style>${fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8")}</style></head><body><div id="root"></div><script>${await bundleFixture(body)}</script></body></html>`;
  await page.route("https://bakery.test/", (route) => route.fulfill({ contentType: "text/html", body: html }));
  await page.goto("https://bakery.test/");
  await settle(page);
  return page;
};
const render = (jsx, wrapper = "") => `import { messageTint } from "@srasyndicate/basalt-tokens/message-tint";
function App() { ${wrapper} return (${jsx}); }
createRoot(document.getElementById("root")).render(<App />);`;
/** A colour as the browser paints it, [r, g, b, a] in 0..255. */
const rgba = (page, css) => page.evaluate((c) => {
  const ctx = Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true });
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, 1, 1);
  return [...ctx.getImageData(0, 0, 1, 1).data];
}, css);
const lum = ([r, g, b]) => { const l = (v) => { const s = v / 255; return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }; return 0.2126 * l(r) + 0.7152 * l(g) + 0.0722 * l(b); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

const THREAD = (tint) => `<B.Messenger label="Dispatch" tint={${tint}}>
  <B.Message id="t" author="Maren Solberg" time="8:14 AM">Kestrel is ten minutes out. The order is in the <a href="#log">berth log</a>.</B.Message>
  <B.Message id="y" own author="Theo Vance" time="8:16 AM" join="first"><span id="bare">Cleats 4 and 6 are clear</span> and the <a id="link" href="#power">checklist</a> is ready.<B.CodeBlock code="hoist 09:00" /><B.MessageBlock id="block"><B.DisclosureRow title="Pre-haul check" meta="3 steps"><p>Done.</p></B.DisclosureRow></B.MessageBlock></B.Message>
  <B.Message id="z" own author="Theo Vance" time="8:17 AM" join="last" failed={{ reason: "The dock relay timed out." }}>Holding the north gate.</B.Message>
</B.Messenger>`;

describe("Messenger's tint", () => {
  test("the hooks are written on the Messenger root only, from the one emitter; a neutral, refused or hand-made result writes none", async () => {
    const page = await open(render(`<div>
      <div id="cobalt">${THREAD(`messageTint({ preset: "cobalt" })`)}</div>
      <div id="neutral">${THREAD(`messageTint({ preset: "neutral" })`)}</div>
      <div id="forged">${THREAD(`{ ...messageTint({ preset: "plum" }) }`)}</div>
    </div>`));
    const r = await page.evaluate(() => ({
      holders: [...document.querySelectorAll("[style*='--basalt-message-']")].map((el) => `${el.tagName}.${el.className}`),
      kinds: ["cobalt", "neutral", "forged"].map((id) => document.querySelector(`#${id} .basalt-messenger`).getAttribute("data-tint")),
    }));
    assert.deepEqual(r.holders, ["OL.basalt-messenger"]);
    assert.deepEqual(r.kinds, ["filled", null, null]);
    await page.close();
  });

  test("confinement: in the stylesheet only the messenger's and the setting's own rules read a message hook", () => {
    const css = fs.readFileSync(path.join(pkg, "src", "styles", "components.css"), "utf8");
    const rules = css.split("}").map((r) => r.split("{"));
    for (const [selector, body] of rules) {
      if (!body || !/var\(--basalt-message-/.test(body)) continue;
      assert.match(selector, /\.basalt-message|\.basalt-messenger|\.basalt-tint/, `a rule outside the messenger reads a hook: ${selector.trim().slice(-120)}`);
    }
    // And no palette hook or public token is re-declared inside a bubble.
    for (const [selector, body] of rules) if (body && /\.basalt-message/.test(selector)) assert.doesNotMatch(body, /(^|;)\s*--basalt-(?!message-)[a-z0-9-]+\s*:/, selector.trim().slice(-120));
  });

  test("a neutral thread loads no engine: the messenger's module reaches the emitter only, and the engine is a dynamic import", () => {
    const dist = path.join(pkg, "dist");
    const graph = new Set();
    const walk = (file) => {
      if (graph.has(file)) return;
      graph.add(file);
      for (const [, spec] of fs.readFileSync(path.join(dist, file), "utf8").matchAll(/(?:\bfrom|^import)\s*"(\.\/[^"]+)"/gm)) walk(spec.slice(2));
    };
    walk("messenger.js");
    const code = [...graph].map((f) => fs.readFileSync(path.join(dist, f), "utf8")).join("\n");
    assert.match(code, /messageTintStyle/);
    assert.doesNotMatch(code, /fitChroma|oklchToLinear|function messageTint\(/);
    assert.match(fs.readFileSync(path.join(dist, "message-tint.js"), "utf8") + [...fs.readdirSync(dist)].filter((f) => f.startsWith("chunk-")).map((f) => fs.readFileSync(path.join(dist, f), "utf8")).join(""), /import\("\.\/message-tint-[A-Z0-9]+\.js"\)/);
  });

  test("placing the setting loads no popup up front: the picker's module reaches no tooltip, popover, dialog or slider, and the popup and the engine are dynamic imports", () => {
    const dist = path.join(pkg, "dist");
    const graph = new Set();
    const walk = (file) => {
      if (graph.has(file)) return;
      graph.add(file);
      for (const [, spec] of fs.readFileSync(path.join(dist, file), "utf8").matchAll(/(?:\bfrom|^import)\s*"(\.\/[^"]+)"/gm)) walk(spec.slice(2));
    };
    walk("message-tint-picker.js");
    const code = [...graph].map((f) => fs.readFileSync(path.join(dist, f), "utf8")).join("\n");
    assert.doesNotMatch(code, /@base-ui\/react\/(tooltip|popover|dialog|slider)/);
    assert.match(code, /import\("\.\/message-tint-popup\.js"\)/);
    // Measured on the PR's head (merged with origin/main 37df4e66): MessageTintPicker 21,629 bytes in the size table: 21,412 before that merge, +217 from main's
    // IconButton (#204, the icon lift: 18,399 to 18,607), which the trigger is; 236,223 with the popup up front. Its limit the measurement rounded up to the next 50.
    const sizes = JSON.parse(fs.readFileSync(path.join(pkg, "test", "export-sizes.json"), "utf8")).exports;
    assert.ok(sizes.MessageTintPicker <= 21_650, `MessageTintPicker ${sizes.MessageTintPicker}`);
  });

  test("selected text: bare words read the bubble's band (white at 18% in dark, the hook's black at 60% on a filled tint); every panel restates the standard pair", async () => {
    const page = await open(render(`<div><div id="n">${THREAD("null")}</div><div id="c">${THREAD(`messageTint({ preset: "cobalt" })`)}</div></div>`));
    const r = await page.evaluate(() => {
      const sel = (s) => getComputedStyle(document.querySelector(s), "::selection").backgroundColor;
      const probe = (v) => { const p = document.createElement("span"); p.style.backgroundColor = v; document.body.append(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return c; };
      return {
        neutralYours: sel("#n #y .basalt-message-text"), neutralTheirs: sel("#n #t .basalt-message-text"),
        cobaltYours: sel("#c #y .basalt-message-text"), cobaltCode: sel("#c #y .basalt-code pre"), cobaltBlock: sel("#c #block"), cobaltTheirs: sel("#c #t .basalt-message-text"),
        white18: probe("rgb(255 255 255 / 0.18)"), black60: probe("rgb(0 0 0 / 0.6)"), standard: probe("var(--basalt-selection-fill)"),
      };
    });
    // Compared as painted: a band mixed from a token serializes in the space it was mixed in (`color(srgb 0.999871 1.00005 1.00007 / 0.18)` is white
    // at 18%), so its text is not the probe's `rgba(...)`.
    const painted = async (c) => (await rgba(page, c)).join(",");
    assert.equal(await painted(r.neutralYours), await painted(r.white18));
    assert.equal(await painted(r.neutralTheirs), await painted(r.white18));
    assert.equal(await painted(r.cobaltYours), await painted(r.black60));
    assert.equal(await painted(r.cobaltTheirs), await painted(r.white18));
    assert.equal(await painted(r.cobaltCode), await painted(r.standard), "code is a panel");
    assert.equal(await painted(r.cobaltBlock), await painted(r.standard), "an inset is a panel");
    await page.close();
  });

  test("on a filled tint a MessageBlock in your bubble is a neutral inset at the bubble's level plus one; on the neutral fill it draws nothing", async () => {
    const page = await open(render(`<B.Card><B.CardContent><div id="n">${THREAD("null")}</div><div id="c">${THREAD(`messageTint({ preset: "cobalt" })`)}</div></B.CardContent></B.Card>`));
    const r = await page.evaluate(() => {
      const read = (s) => { const el = document.querySelector(s); const cs = getComputedStyle(el); return { inset: el.hasAttribute("data-inset"), level: el.getAttribute("data-level"), bubble: el.closest(".basalt-message-bubble").getAttribute("data-level"), bg: cs.backgroundColor, radius: cs.borderTopLeftRadius, pad: cs.paddingTop, border: cs.borderTopWidth }; };
      return { n: read("#n #block"), c: read("#c #block") };
    });
    assert.equal(r.n.inset, false);
    assert.equal(r.n.bg, "rgba(0, 0, 0, 0)");
    assert.equal(r.c.inset, true);
    assert.equal(Number(r.c.level), Math.min(3, Number(r.c.bubble) + 1));
    assert.equal(r.c.radius, "8px");
    assert.equal(r.c.pad, "8px");
    assert.equal(r.c.border, "0px");
    await page.close();
  });

  test("a bare link's ring and Basalt's Link take your ink on a filled tint; the failure glyph and, under more contrast, the failed rim follow the engine", async () => {
    const page = await open(render(THREAD(`messageTint({ preset: "cobalt" })`)), WIDE, "light");
    await page.focus("#link");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const r = await page.evaluate(() => ({ ring: getComputedStyle(document.querySelector("#link")).outlineColor, ink: getComputedStyle(document.querySelector("#y .basalt-message-bubble")).color, glyph: getComputedStyle(document.querySelector("#z .basalt-message-failed-control")).color }));
    assert.equal(r.ring, r.ink);
    assert.equal(r.glyph, r.ink, "danger is 1.11:1 on Cobalt in light: the glyph is the bubble's ink");
    await page.emulateMedia({ contrast: "more" });
    const rim = await page.evaluate(() => {
      const p = document.createElement("span"); p.style.color = "var(--basalt-border-input)"; document.body.append(p); const c = getComputedStyle(p).color; p.remove();
      return { rim: getComputedStyle(document.querySelector("#z .basalt-message-bubble")).borderTopColor, input: c, fill: getComputedStyle(document.querySelector("#z .basalt-message-bubble")).backgroundColor, twin: getComputedStyle(document.querySelector("#y .basalt-message-bubble")).backgroundColor };
    });
    assert.equal(rim.rim, rim.input);
    assert.equal(rim.fill, rim.twin, "the fill never changes");
    await page.close();
  });

  test("forced colours read no hook: a tinted bubble is Canvas with CanvasText", async () => {
    const page = await open(render(THREAD(`messageTint({ preset: "plum" })`)), { ...WIDE, forcedColors: "active" });
    const r = await page.evaluate(() => { const b = getComputedStyle(document.querySelector("#y .basalt-message-bubble")); const p = document.createElement("span"); p.style.backgroundColor = "Canvas"; document.body.append(p); const c = getComputedStyle(p).backgroundColor; p.remove(); return { bg: b.backgroundColor, canvas: c }; });
    assert.equal(r.bg, r.canvas);
    await page.close();
  });
});

describe("useMessageTint", () => {
  test("a stored value that is not a choice falls back to Neutral; a stored choice paints after the engine loads; a new choice is kept", async () => {
    for (const stored of ["not json", JSON.stringify({ preset: "teal" }), JSON.stringify({ hue: 400, strength: 50 }), JSON.stringify([1, 2]), JSON.stringify({ preset: "cobalt", hue: 1 })]) {
      const page = await served(render(`<B.Messenger tint={bubble.tint}><B.Message own author="Rosa" time="6:00 AM">Loaf one is out.</B.Message></B.Messenger>`, `const bubble = B.useMessageTint({ storageKey: "t" }); window.choice = bubble.choice;`));
      await page.evaluate((v) => { localStorage.setItem("t", v); }, stored);
      await page.reload();
      await page.waitForTimeout(300);
      assert.equal(await page.evaluate(() => document.querySelector(".basalt-messenger").getAttribute("data-tint")), null, stored);
      await page.close();
    }
    const page = await served(render(`<div><B.Messenger tint={bubble.tint}><B.Message own author="Rosa" time="6:00 AM">Loaf one is out.</B.Message></B.Messenger><button id="go" onClick={() => bubble.setChoice({ hue: 30, strength: 70 })}>Go</button></div>`, `const bubble = B.useMessageTint({ storageKey: "t2" });`));
    await page.click("#go");
    await page.waitForSelector(".basalt-messenger[data-tint=filled]");
    assert.deepEqual(JSON.parse(await page.evaluate(() => localStorage.getItem("t2"))), { hue: 30, strength: 70 });
    await page.close();
  });

  test("readMessageTintChoice checks a choice's shape without the engine", async () => {
    const page = await open(render(`<p />`, `window.read = B.readMessageTintChoice;`));
    const r = await page.evaluate(() => [{ preset: "pine" }, { hue: 0, strength: 0 }, { hue: 360, strength: 100 }, { preset: "teal" }, { hue: -1, strength: 5 }, { hue: 1 }, null, "cobalt"].map((v) => window.read(v)));
    assert.deepEqual(r, [{ preset: "pine" }, { hue: 0, strength: 0 }, { hue: 360, strength: 100 }, null, null, null, null, null]);
    await page.close();
  });
});

describe("MessageTintPicker", () => {
  const PICKER = `<div style={{ padding: 40, display: "flex", justifyContent: "flex-end" }}><B.MessageTintPicker choice={choice} onChoiceChange={(c) => { window.last = c; setChoice(c); }} /></div>`;
  const STATE = (initial = `{ preset: "neutral" }`) => `const [choice, setChoice] = React.useState(${initial}); window.choiceNow = choice;`;

  test("the trigger is a ghost settings IconButton named and tipped \"Bubble colors\"; from 720 a popover 360 wide at its opener's level plus one", async () => {
    const page = await open(render(PICKER, STATE()));
    const trigger = page.getByRole("button", { name: "Bubble colors" });
    assert.equal(await trigger.getAttribute("data-variant"), "ghost");
    await trigger.click();
    await page.waitForSelector(".basalt-tint-popover");
    await settle(page); // read at rest, not during the popup's entrance (it enters from .98)
    const r = await page.evaluate(() => { const p = document.querySelector(".basalt-tint-popover"); return { width: p.getBoundingClientRect().width, level: p.getAttribute("data-level"), title: p.querySelector(".basalt-tint-title").textContent, focus: document.activeElement.getAttribute("role"), checked: document.activeElement.getAttribute("aria-checked") }; });
    assert.equal(r.width, 360);
    assert.equal(r.level, "1");
    assert.equal(r.title, "Bubble colors");
    assert.deepEqual([r.focus, r.checked], ["radio", "true"], "first focus is the chosen preset");
    await page.close();
  });

  test("under 720 it is a bottom sheet", async () => {
    const page = await open(render(PICKER, STATE()), PHONE);
    await page.getByRole("button", { name: "Bubble colors" }).click();
    await page.waitForSelector(".basalt-tint-sheet");
    assert.equal(await page.evaluate(() => document.querySelector(".basalt-tint-sheet").getAttribute("data-side")), "bottom");
    assert.equal(await page.locator(".basalt-tint-popover").count(), 0);
    await page.close();
  });

  test("the presets: one radio group, one tab stop, arrows by direction (mirrored right to left), Home and End; 40 tall, 44 at touch size; a check seat in every one", async () => {
    const page = await open(render(PICKER, STATE()));
    await page.getByRole("button", { name: "Bubble colors" }).click();
    await page.waitForSelector(".basalt-tint-presets");
    await settle(page); // read at rest, not during the popup's entrance (it enters from .98)
    const stops = await page.evaluate(() => [...document.querySelectorAll(".basalt-tint-preset")].map((b) => b.tabIndex));
    assert.deepEqual(stops.filter((t) => t === 0).length, 1);
    await page.keyboard.press("ArrowRight");
    assert.deepEqual(await page.evaluate(() => window.last), { preset: "cobalt" });
    await page.keyboard.press("End");
    assert.deepEqual(await page.evaluate(() => window.last), { preset: "plum" });
    await page.keyboard.press("Home");
    assert.deepEqual(await page.evaluate(() => window.last), { preset: "neutral" });
    const sizes = await page.evaluate(() => [...document.querySelectorAll(".basalt-tint-preset")].map((b) => ({ h: b.getBoundingClientRect().height, seat: b.querySelector(".basalt-tint-check").getBoundingClientRect().width, line: getComputedStyle(b).outlineStyle })));
    for (const s of sizes) { assert.equal(s.h, 40); assert.equal(s.seat, 16); }
    await page.close();
    const rtl = await open(render(`<div dir="rtl">${PICKER}</div>`, STATE()));
    await rtl.getByRole("button", { name: "Bubble colors" }).click();
    await rtl.waitForSelector(".basalt-tint-presets");
    await rtl.keyboard.press("ArrowLeft");
    assert.deepEqual(await rtl.evaluate(() => window.last), { preset: "cobalt" }, "left is next right to left");
    await rtl.close();
  });

  test("Reset is mounted and aria-disabled on Neutral and keeps focus; Hue moved from Neutral lands on 30; Strength 0 is Neutral", async () => {
    const page = await open(render(PICKER, STATE(`{ preset: "cobalt" }`)));
    await page.getByRole("button", { name: "Bubble colors" }).click();
    await page.waitForSelector(".basalt-tint-reset");
    await page.click(".basalt-tint-reset");
    assert.deepEqual(await page.evaluate(() => window.last), { preset: "neutral" });
    assert.equal(await page.evaluate(() => document.querySelector(".basalt-tint-reset").getAttribute("aria-disabled")), "true");
    assert.equal(await page.evaluate(() => document.activeElement.classList.contains("basalt-tint-reset")), true);
    await page.getByRole("slider", { name: "Hue" }).focus();
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.evaluate(() => window.last.strength), 30);
    await page.getByRole("slider", { name: "Strength" }).focus();
    await page.keyboard.press("Home");
    assert.deepEqual(await page.evaluate(() => window.last), { preset: "neutral" });
    await page.close();
  });

  test("the last seat: a correction or an advisory as a warning callout, said once by a polite line; with nothing to say it takes no room", async () => {
    const page = await open(render(PICKER, STATE(`{ hue: 85, strength: 95 }`)));
    await page.getByRole("button", { name: "Bubble colors" }).click();
    await page.waitForSelector(".basalt-tint-said");
    const words = await page.evaluate(() => document.querySelector(".basalt-tint-said").textContent);
    assert.match(words, /^Darkened so text stays readable \(\d\.\d:1 as chosen, \d\.\d:1 as shown\)\./);
    assert.match(words, /Close to the warning color\. Warnings keep their icon and words\./);
    await page.close();
    // A correction that cleared only a 3:1 mark (the success dot on your arrived fill: hue 0° at 30% is lifted in light) is kept in `corrected` and not
    // said (the decider's ruling 2 on #206); the seat takes no room.
    const lifted = await open(render(PICKER, STATE(`{ hue: 0, strength: 30 }`)));
    await lifted.getByRole("button", { name: "Bubble colors" }).click();
    await lifted.waitForSelector(".basalt-tint-presets");
    assert.equal(await lifted.locator(".basalt-tint-said").count(), 0);
    await lifted.close();
    // The advisories' words, one at a time, danger first.
    const near = await open(render(PICKER, STATE(`{ hue: 20, strength: 60 }`)));
    await near.getByRole("button", { name: "Bubble colors" }).click();
    await near.waitForSelector(".basalt-tint-said");
    assert.equal((await near.evaluate(() => document.querySelector(".basalt-tint-said .basalt-callout-title").textContent)), "Close to the error color. A failed message keeps its icon and “Not sent”.");
    await near.close();
    const quiet = await open(render(PICKER, STATE(`{ preset: "slate" }`)));
    await quiet.getByRole("button", { name: "Bubble colors" }).click();
    await quiet.waitForSelector(".basalt-tint-presets");
    assert.equal(await quiet.locator(".basalt-tint-said").count(), 0);
    await quiet.close();
  });

  test("the preview is two real sm bubbles on the popup's ground with no box, and the only other holder of the hooks", async () => {
    const page = await open(render(PICKER, STATE(`{ preset: "plum" }`)));
    await page.getByRole("button", { name: "Bubble colors" }).click();
    await page.waitForSelector(".basalt-tint-thread");
    await settle(page); // read at rest, not during the popup's entrance (it enters from .98)
    const r = await page.evaluate(() => ({
      size: document.querySelector(".basalt-tint-thread").getAttribute("data-size"),
      bubbles: [...document.querySelectorAll(".basalt-tint-thread .basalt-message-bubble")].map((b) => ({ radius: getComputedStyle(b).borderTopLeftRadius, h: b.getBoundingClientRect().height })),
      box: getComputedStyle(document.querySelector(".basalt-tint-preview")).borderTopWidth,
      holders: [...document.querySelectorAll("[style*='--basalt-message-']")].map((el) => el.className),
    }));
    assert.equal(r.size, "sm");
    for (const b of r.bubbles) { assert.equal(b.radius, "12px"); assert.equal(b.h, 36); }
    assert.equal(r.box, "0px");
    assert.deepEqual(r.holders, ["basalt-messenger basalt-tint-thread"]);
    await page.close();
  });
});

describe("Neon's review of #206", () => {
  const PICKER = (initial, attrs = "") => render(`<div ${attrs} style={{ padding: 40, display: "flex", justifyContent: "flex-end" }}><B.MessageTintPicker choice={choice} onChoiceChange={(c) => { window.last = c; setChoice(c); }} /></div>`, `const [choice, setChoice] = React.useState(${initial});`);

  test("right to left: the portalled popover and sheet keep the trigger's dir and lang; the scale is mirrored; the arrows move by direction", async () => {
    for (const options of [WIDE, PHONE]) {
      const page = await open(PICKER(`{ preset: "neutral" }`, `dir="rtl" lang="ar"`), options);
      await page.getByRole("button", { name: "Bubble colors" }).click();
      await page.waitForSelector(".basalt-tint-presets");
      const r = await page.evaluate(() => {
        const popup = document.querySelector(".basalt-tint-popover, .basalt-tint-sheet");
        return { dir: popup.getAttribute("dir"), lang: popup.getAttribute("lang"), direction: getComputedStyle(document.querySelector(".basalt-tint-preset")).direction, strip: getComputedStyle(document.querySelector(".basalt-tint-strip")).transform };
      });
      assert.deepEqual([r.dir, r.lang, r.direction], ["rtl", "ar", "rtl"]);
      assert.notEqual(r.strip, "none", "the hue's scale is mirrored");
      await page.keyboard.press("ArrowLeft");
      assert.deepEqual(await page.evaluate(() => window.last), { preset: "cobalt" });
      await page.close();
    }
  });

  test("first focus is this popup's own tab stop with two pickers on the page, and the trigger's tooltip stays closed while the setting is open", async () => {
    const page = await open(render(`<div style={{ padding: 40, display: "flex", gap: 40 }}><B.MessageTintPicker choice={{ preset: "plum" }} onChoiceChange={() => {}} /><B.MessageTintPicker choice={{ preset: "stone" }} onChoiceChange={() => {}} /></div>`));
    const triggers = page.getByRole("button", { name: "Bubble colors" });
    await triggers.nth(1).click();
    await page.waitForSelector(".basalt-tint-presets");
    assert.equal(await page.evaluate(() => document.activeElement.textContent), "Stone");
    await triggers.nth(1).hover();
    await page.waitForTimeout(900);
    assert.equal(await page.locator("[role=tooltip]").count(), 0);
    await page.close();
  });

  test("forced colours: the swatches are the canvas, the chosen preset's border, hover and ring are system colours", async () => {
    const page = await open(PICKER(`{ preset: "cobalt" }`), { ...WIDE, forcedColors: "active" });
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.waitForSelector(".basalt-tint-presets");
    const chosen = page.locator(".basalt-tint-preset[data-chosen]");
    await chosen.hover();
    const r = await page.evaluate(() => {
      const sys = (v, p = "color") => { const e = document.createElement("span"); e.style[p] = v; document.body.append(e); const c = getComputedStyle(e)[p]; e.remove(); return c; };
      const el = document.querySelector(".basalt-tint-preset[data-chosen]");
      return {
        swatches: [...document.querySelectorAll(".basalt-tint-swatch > span")].map((s) => getComputedStyle(s).backgroundColor),
        canvas: sys("Canvas", "backgroundColor"), highlight: sys("Highlight"),
        border: getComputedStyle(el).borderTopColor, ring: getComputedStyle(el).outlineColor, focused: el.matches(":focus-visible"),
      };
    });
    for (const c of r.swatches) assert.equal(c, r.canvas);
    assert.equal(r.border, r.highlight);
    assert.equal(r.focused, true);
    assert.equal(r.ring, r.highlight);
    await page.close();
  });

  test("your bubble: Link's hover lifts its underline to its ink, on the neutral fill and a tint; a panel in a filled-tint bubble hands back Basalt's inks, line, ring and well", async () => {
    const page = await open(render(`<div>
      <div id="n"><B.Messenger label="x"><B.Message own author="Theo Vance" time="8:16 AM"><B.Link id="nl" href="#a">berth log</B.Link></B.Message></B.Messenger></div>
      <div id="c"><B.Messenger label="y" tint={messageTint({ preset: "cobalt" })}><B.Message own author="Theo Vance" time="8:17 AM"><B.Link id="cl" href="#b">checklist</B.Link><B.MessageBlock><B.DisclosureRow title="Pre-haul check" meta="3 steps" defaultOpen><p><B.Link id="il" href="#c">tide sheet</B.Link> <a id="ia" href="#d">bare</a> <B.Mention id="im" you>Theo Vance</B.Mention></p></B.DisclosureRow></B.MessageBlock><B.MessageImage id="img" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=" alt="x" width={4} height={3} onOpen={() => {}} /></B.Message></B.Messenger></div>
    </div>`), WIDE, "light");
    for (const id of ["#nl", "#cl"]) {
      await page.hover(id);
      await settle(page); // the hover step is a transition: read where it lands
      const r = await page.evaluate((s) => { const cs = getComputedStyle(document.querySelector(s)); return { line: cs.textDecorationColor, ink: cs.color }; }, id);
      assert.equal(r.line, r.ink, `${id}: the hover step`);
    }
    await page.mouse.move(0, 0);
    const probe = await page.evaluate(() => {
      const sys = (v) => { const e = document.createElement("span"); e.style.color = v; document.querySelector("#block, .basalt-message-block").append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
      const block = document.querySelector("#c .basalt-message-block");
      return {
        inset: block.hasAttribute("data-inset"),
        link: getComputedStyle(document.querySelector("#il")).color, primary: sys("var(--basalt-text-primary)"),
        mention: getComputedStyle(document.querySelector("#im")).color,
        line: getComputedStyle(document.querySelector("#ia")).textDecorationColor, input: sys("var(--basalt-border-input)"),
        bubbleInk: getComputedStyle(document.querySelector("#c .basalt-message-bubble")).color,
      };
    });
    assert.equal(probe.inset, true);
    assert.equal(probe.link, probe.primary, "a Link in the inset is Basalt's ink, not the bubble's white");
    assert.equal(probe.mention, probe.primary);
    assert.equal(probe.line, probe.input);
    assert.notEqual(probe.link, probe.bubbleInk);
    await page.focus("#ia");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const rings = await page.evaluate(() => { const e = document.createElement("span"); e.style.color = "var(--basalt-border-focus)"; document.body.append(e); const f = getComputedStyle(e).color; e.remove(); return { bare: getComputedStyle(document.querySelector("#ia")).outlineColor, focus: f }; });
    assert.equal(rings.bare, rings.focus, "a ring inside the inset is border-focus");
    // An image's +2 ring is on the bubble's fill: your ink on a filled tint.
    await page.focus("#img .basalt-message-image-open");
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab");
    const image = await page.evaluate(() => ({ ring: getComputedStyle(document.querySelector("#img .basalt-message-image-open")).outlineColor, ink: getComputedStyle(document.querySelector("#c .basalt-message-bubble")).color }));
    assert.equal(image.ring, image.ink);
    await page.close();
  });
});

describe("Astra's red team of #206", () => {
  const PICKER = (initial, attrs = "") => render(`<div ${attrs} style={{ padding: 40, display: "flex", justifyContent: "flex-end" }}><B.MessageTintPicker choice={choice} onChoiceChange={(c) => { window.last = c; setChoice(c); }} /></div>`, `const [choice, setChoice] = React.useState(${initial});`);

  test("right to left, the sliders' input follows the mirrored scale: ArrowLeft raises Hue and Strength, and a press a quarter in from the left is about 270°", async () => {
    for (const options of [WIDE, PHONE]) {
      const page = await open(PICKER(`{ hue: 90, strength: 50 }`, `dir="rtl"`), options, "light");
      await page.getByRole("button", { name: "Bubble colors" }).click();
      await page.waitForSelector(".basalt-tint-presets");
      await settle(page); // the press is aimed at the slider's box: read it at rest, not while the popup or sheet enters
      await page.getByRole("slider", { name: "Hue" }).focus();
      await page.keyboard.press("ArrowLeft");
      assert.deepEqual(await page.evaluate(() => window.last), { hue: 91, strength: 50 });
      await page.keyboard.press("ArrowRight");
      assert.deepEqual(await page.evaluate(() => window.last), { hue: 90, strength: 50 });
      await page.getByRole("slider", { name: "Strength" }).focus();
      await page.keyboard.press("ArrowLeft");
      assert.deepEqual(await page.evaluate(() => window.last), { hue: 90, strength: 55 });
      const control = await page.locator(".basalt-tint-slider").first().locator(".basalt-slider-control").boundingBox();
      await page.mouse.click(control.x + control.width * 0.25, control.y + control.height / 2);
      const hue = await page.evaluate(() => window.last.hue);
      assert.ok(Math.abs(hue - 270) <= 8, `a press a quarter in from the left reads ${hue}°`);
      await page.close();
    }
  });

  test("a change of tint is instant: Stone to Cobalt in light changes fill and ink in one frame, with no transition running and no failing pair painted", async () => {
    const page = await open(render(`<div><B.Messenger label="x" tint={messageTint({ preset: p })}><B.Message own author="Theo Vance" time="8:16 AM">Cleats 4 and 6 are clear.</B.Message></B.Messenger><button id="go" onClick={() => setP(p === "stone" ? "cobalt" : "stone")}>Go</button></div>`, `const [p, setP] = React.useState("stone");`), WIDE, "light");
    for (let i = 0; i < 2; i++) {
      const r = await page.evaluate(async () => {
        document.querySelector("#go").click();
        await new Promise((done) => requestAnimationFrame(() => done(undefined)));
        const b = document.querySelector(".basalt-message-bubble");
        const cs = getComputedStyle(b);
        return { running: b.getAnimations().length, bg: cs.backgroundColor, ink: cs.color, switching: document.querySelector(".basalt-messenger").hasAttribute("data-tint-switching") };
      });
      assert.equal(r.running, 0, "no transition on a tint change");
      assert.equal(r.switching, false, "the window is closed after the commit");
      assert.ok(ratio(await rgba(page, r.ink), await rgba(page, r.bg)) >= 4.5, `ink on fill in the first frame: ${r.ink} on ${r.bg}`);
    }
    await page.close();
  });

  test("a failed message reads its own side's fill: theirs on light Cobalt keeps a danger glyph and, under more contrast, a danger rim; yours takes the engine's", async () => {
    const page = await open(render(`<B.Messenger label="x" tint={messageTint({ preset: "cobalt" })}>
      <B.Message id="t" author="Maren Solberg" time="8:14 AM" failed={{ reason: "The dock relay timed out." }}>Kestrel is ten minutes out.</B.Message>
      <B.Message id="y" own author="Theo Vance" time="8:16 AM" failed={{ reason: "The dock relay timed out." }}>Holding the north gate.</B.Message>
    </B.Messenger>`), WIDE, "light");
    const read = () => page.evaluate(() => {
      const sys = (v) => { const e = document.createElement("span"); e.style.color = v; document.body.append(e); const c = getComputedStyle(e).color; e.remove(); return c; };
      const glyph = (id) => getComputedStyle(document.querySelector(`#${id} .basalt-message-failed-control`)).color;
      const rim = (id) => getComputedStyle(document.querySelector(`#${id} .basalt-message-bubble`)).borderTopColor;
      return { theirGlyph: glyph("t"), yourGlyph: glyph("y"), theirRim: rim("t"), yourRim: rim("y"), danger: sys("var(--basalt-status-danger)"), input: sys("var(--basalt-border-input)"), ink: getComputedStyle(document.querySelector("#y .basalt-message-bubble")).color, theirFill: getComputedStyle(document.querySelector("#t .basalt-message-bubble")).backgroundColor };
    });
    const r = await read();
    assert.equal(r.theirGlyph, r.danger);
    assert.equal(r.yourGlyph, r.ink, "danger is 1.11:1 on Cobalt in light: your glyph is your ink");
    assert.ok(ratio(await rgba(page, r.theirGlyph), await rgba(page, r.theirFill)) >= 3);
    await page.emulateMedia({ contrast: "more" });
    const m = await read();
    assert.equal(m.theirRim, m.danger);
    assert.equal(m.yourRim, m.input);
    await page.close();
  });
});

describe("T10 build answer 7: painted against predicted", () => {
  test("selected text in your arrived bubble under strong blue in dark: the band and the ink as painted match the pair table's row", async () => {
    const { derivePalette, measurePalette, paletteCss } = await import(path.join(tokensDist, "js", "palettes.js"));
    const { strong } = await import(path.join(pkg, "..", "tokens", "test", "palettes", "derived.mjs"));
    const palette = derivePalette(strong).palette;
    const predicted = measurePalette(palette).find((m) => m.reader === "messenger-selection" && m.theme === "dark" && m.on === "the selection band over plate-0 arrived");
    const page = await open(render(`<B.Messenger label="x"><B.Message own author="Theo Vance" time="8:16 AM" arrived>Cleats 4 and 6 are clear.</B.Message></B.Messenger>`));
    await page.addStyleTag({ content: paletteCss([palette]) });
    await page.evaluate((id) => document.documentElement.setAttribute("data-palette", id), palette.id);
    await page.waitForTimeout(100);
    const css = await page.evaluate(() => { const b = document.querySelector(".basalt-message-bubble"); const t = b.querySelector(".basalt-message-text"); return { fill: getComputedStyle(b).backgroundColor, band: getComputedStyle(t, "::selection").backgroundColor, ink: getComputedStyle(t, "::selection").color }; });
    const fill = await rgba(page, css.fill);
    const band = await rgba(page, css.band);
    const ink = await rgba(page, css.ink);
    const a = band[3] / 255;
    const ground = fill.slice(0, 3).map((v, i) => band[i] * a + v * (1 - a));
    const painted = ratio(ink, ground);
    assert.ok(Math.abs(painted - predicted.ratio) < 0.05, `painted ${painted}, predicted ${predicted.ratio}`);
    assert.ok(painted >= 4.5, `painted ${painted}`);
    await page.close();
  });
});
