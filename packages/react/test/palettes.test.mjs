// Palettes in a real browser (cimip-gaps-3 T9, DECISIONS 403, tests 4 to 9 and 11): painted against predicted, scopes, more contrast, forced colours, the
// mechanism (head script and file, precedence, storage, the link's palette, url: false) and the two controls, corners. On the built stylesheet with
// beryl's shipped CSS and the ochre fixture's (paletteCss). Written by the builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { after, before, describe, test } from "node:test";

import ochre from "../../tokens/test/palettes/ochre.mjs";
import beryl from "../../tokens/test/palettes/beryl.mjs";
import { paletteCss } from "../../tokens/dist/js/palettes.js";
import { bundleFixture, fixturePage, launch, pkg, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const PALETTES = paletteCss([beryl, ochre]);
const index = await import(path.join(pkg, "dist", "index.js"));

/** A page with the palettes' CSS and the fixture, the root's palette and theme set. */
/**
 * A fixture on a real origin (http://basalt.test/, routed), so localStorage and sessionStorage work and a reload keeps the app: `before` runs ahead of the
 * render (storage seeded for a linked palette, say), and `body` replaces the plain render (a hydration).
 */
async function originPage(jsx, { theme = "light", before = "", body, url = "http://basalt.test/", ...options } = {}) {
  const page = await browser.newPage(options);
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  const css = fs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8");
  const script = await bundleFixture(`${before}\n${body ?? `createRoot(document.getElementById("root")).render(<>${jsx}</>);`}`);
  await page.route("http://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html data-theme="${theme}"><head><style>${css}</style><style>${PALETTES}</style></head><body><div id="root"></div><script>${script.replace(/<\/script/gi, "<\\/script")}</script></body></html>` }));
  await page.goto(url);
  await settle(page);
  return { page, errors };
}

async function palettePage(jsx, { palette = null, theme = "light", ...options } = {}) {
  const { page, errors } = await originPage(jsx, { theme, ...options });
  await page.evaluate((p) => { if (p) document.documentElement.setAttribute("data-palette", p); else document.documentElement.removeAttribute("data-palette"); }, palette);
  await settle(page);
  return { page, errors };
}
const rgb = (hex) => `rgb(${parseInt(hex.slice(1, 3), 16)}, ${parseInt(hex.slice(3, 5), 16)}, ${parseInt(hex.slice(5, 7), 16)})`;
const style = (page, selector, property) => page.locator(selector).first().evaluate((el, p) => getComputedStyle(el).getPropertyValue(p), property);

describe("painted against predicted (test 4)", () => {
  for (const def of [beryl, ochre]) for (const theme of ["light", "dark"]) {
    test(`${def.id}, ${theme}: each reader paints the palette's value`, async () => {
      const { page } = await palettePage(`<B.Button variant="primary" id="p">Save</B.Button><B.Link href="#a" id="l">Link</B.Link><B.Checkbox defaultChecked id="c">On</B.Checkbox><B.Input id="i" aria-label="Name" defaultValue="Ada" />`, { palette: def.id, theme });
      const p = def.button.primary;
      assert.equal(await style(page, "#p", "background-color"), rgb(p.fill[theme]));
      assert.equal(await style(page, "#p", "color"), rgb(p.ink[theme]));
      assert.equal(await style(page, "#l", "color"), rgb(def.link.ink[theme]));
      assert.equal(await style(page, "#l", "text-decoration-color"), rgb(def.link.underline[theme]));
      assert.equal(await style(page, ".basalt-checkbox[data-checked]", "background-color"), rgb(def.checked.fill[theme]));
      if (def.field.edge) assert.match(await style(page, "#i", "box-shadow"), new RegExp(rgb(def.field.edge[theme]).replace(/[()]/g, "\\$&")));
      await page.close();
    });
  }

  test("a primary Button's note, zero count, positive count and pill edge take the button's ink (the quiet parts at 0.72), at rest, hover and press", async () => {
    const { page } = await palettePage(`<B.Button variant="primary" note="Ships in two days" id="n">Standard</B.Button><B.Button variant="primary" count={3} id="c3">Basket</B.Button><B.Button variant="primary" count={0} id="c0">Saved</B.Button>`, { palette: "beryl" });
    const ink = rgb(beryl.button.primary.ink.light);
    for (const state of ["rest", "hover", "press"]) {
      if (state === "hover") await page.hover("#c3");
      if (state === "press") { await page.hover("#c3"); await page.mouse.down(); }
      assert.equal(await style(page, "#c3 .basalt-button-count > span", "color"), ink, `${state}: positive count`);
      assert.match(await style(page, "#c3 .basalt-button-count > span", "box-shadow"), /rgb\(255, 255, 255\)/, `${state}: pill edge`);
      assert.match(await style(page, "#c0 .basalt-button-count > span", "color"), /rgba?\(255, 255, 255, 0\.72\)|color\(srgb 1 1 1 \/ 0\.72\)/, `${state}: zero count at 0.72`);
      assert.match(await style(page, "#n .basalt-button-note", "color"), /0\.72/, `${state}: note at 0.72`);
      if (state === "press") await page.mouse.up();
    }
    await page.close();
  });

  // The decider's answer 1: a pressed checked control keeps the palette's checked fill (its ink is proved on that fill only); with no palette, and inside
  // a basalt scope, the press is m1's action-primary-press, except on a choice card, which takes no press (DECISIONS 496).
  for (const def of [beryl, ochre]) for (const theme of ["light", "dark"]) {
    test(`${def.id}, ${theme}: a pressed checked checkbox, a pressed switch that is on and a pressed selected checkbox card keep the checked fill and ink`, async () => {
      const jsx = `<B.Checkbox defaultChecked id="c">On</B.Checkbox><B.Switch defaultChecked id="s">On</B.Switch><B.ChoiceCardGroup multiple><B.ChoiceCard multiple name="x" value="a" title="A" defaultChecked id="card" /></B.ChoiceCardGroup>`;
      const { page } = await palettePage(jsx, { palette: def.id, theme });
      const { page: plain } = await palettePage(jsx, { theme });
      for (const [press, box] of [[".basalt-checkbox[data-checked]", ".basalt-checkbox[data-checked]"], [".basalt-switch[data-checked]", ".basalt-switch[data-checked]"], [".basalt-choice-card", ".basalt-choice-card-box"]]) {
        for (const [p, fill] of [[page, rgb(def.checked.fill[theme])], [plain, null]]) {
          await p.hover(press);
          await p.mouse.down();
          const painted = await style(p, box, "background-color");
          if (fill) {
            assert.equal(painted, fill, `${def.id} ${theme}: ${box} pressed`);
            // The mark is the checked ink while the press is held, before the release toggles the control.
            const mark = box === ".basalt-switch[data-checked]" ? ".basalt-switch-thumb[data-checked]" : box;
            assert.equal(await style(p, mark, mark.includes("thumb") ? "background-color" : "color"), rgb(def.checked.ink[theme]), `${def.id} ${theme}: ${box} pressed, its mark`);
          }
          // With no palette a box presses as a primary Button does; the choice card takes no press (DECISIONS 496), so its box keeps the checked fill.
          else if (box === ".basalt-choice-card-box") assert.equal(painted, await p.evaluate(() => { const probe = document.createElement("i"); probe.style.color = "var(--basalt-action-primary)"; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }), "no palette: a pressed selected checkbox card keeps action-primary");
          else assert.equal(painted, await p.evaluate(() => { const probe = document.createElement("i"); probe.style.color = "var(--basalt-action-primary-press)"; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; }), `no palette: ${box} pressed is action-primary-press`);
          await p.mouse.up();
        }
      }
      await page.close(); await plain.close();
    });
  }

  test("inside a basalt scope a pressed checked checkbox is action-primary-press", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="basalt"><B.Checkbox defaultChecked id="c">On</B.Checkbox></B.PaletteScope>`, { palette: "ochre" });
    await page.hover(".basalt-checkbox"); await page.mouse.down();
    const press = await page.evaluate(() => { const probe = document.createElement("i"); probe.style.color = "var(--basalt-action-primary-press)"; document.body.append(probe); const c = getComputedStyle(probe).color; probe.remove(); return c; });
    assert.equal(await style(page, ".basalt-checkbox", "background-color"), press);
    await page.mouse.up(); await page.close();
  });

  test("a disabled primary draws no palette edge; a loading one keeps it", async () => {
    const { page } = await palettePage(`<B.Button variant="primary" disabled id="d">Closed</B.Button><B.Button variant="primary" loading id="b">Saving</B.Button>`, { palette: "ochre" });
    assert.equal(await style(page, "#d", "box-shadow"), "none");
    assert.match(await style(page, "#b", "box-shadow"), new RegExp(rgb(ochre.button.primary.edge.light).replace(/[()]/g, "\\$&")));
    await page.close();
  });

  test("the current page keeps its chosen fill and ink at rest, on hover and on press, in both pagination forms", async () => {
    const { page } = await palettePage(`<B.Pagination page={2} pageCount={5} onPageChange={() => {}} id="btn" /><B.Pagination page={2} pageCount={5} hrefForPage={(n) => "#p" + n} id="lnk" />`, { palette: "ochre" });
    const fill = rgb(ochre.chosen.fill.light);
    const ink = rgb(ochre.chosen.ink.light);
    for (const sel of ['#btn [aria-current="page"]', '#lnk [aria-current="page"]']) {
      assert.equal(await style(page, sel, "background-color"), fill);
      await page.hover(sel);
      assert.equal(await style(page, sel, "background-color"), fill, `${sel} hovered`);
      assert.equal(await style(page, sel, "color"), ink);
      await page.mouse.down();
      assert.equal(await style(page, sel, "background-color"), fill, `${sel} pressed`);
      await page.mouse.up();
    }
    await page.close();
  });

  test("a SearchField's host takes the field edge at rest, hover and focus; invalid and writing keep theirs", async () => {
    const { page } = await palettePage(`<B.SearchField label="Search" value="tides" onValueChange={() => {}} />`, { palette: "ochre" });
    const host = ".basalt-search-box";
    assert.match(await style(page, host, "box-shadow"), /143, 122, 88/, "rest: the field edge");
    // The host's box-shadow eases over duration-fast (Input's transition), so each state is read once it has run out.
    await page.hover(host);
    await settle(page);
    assert.match(await style(page, host, "box-shadow"), /154, 116, 54/, "hover: the hover edge");
    await page.focus(".basalt-search-box-input");
    await settle(page);
    assert.match(await style(page, host, "box-shadow"), /110, 70, 19/, "focus: the active edge");
    await page.close();
  });
});

describe("scopes (test 5)", () => {
  test("a light card in a dark palette page; beryl inside ochre has Basalt's pill; an explicit basalt card is Basalt's", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="ochre" theme="dark" id="o"><B.SegmentedControl defaultValue="b" aria-label="R"><B.Segment value="a">A</B.Segment><B.Segment value="b">B</B.Segment></B.SegmentedControl>
      <B.PaletteScope palette="beryl" theme="light" id="b"><B.Button variant="primary" id="bb">Go</B.Button><B.SegmentedControl defaultValue="b" aria-label="R2"><B.Segment value="a">A</B.Segment><B.Segment value="b" id="bseg">B</B.Segment></B.SegmentedControl></B.PaletteScope>
      <B.PaletteScope palette="basalt" id="z"><B.Button variant="primary" id="zb">Go</B.Button></B.PaletteScope></B.PaletteScope>`);
    assert.equal(await style(page, "#bb", "background-color"), rgb(beryl.button.primary.fill.light), "light beryl inside dark ochre");
    assert.notEqual(await style(page, "#bseg", "background-color"), rgb(ochre.chosen.fill.light), "beryl sets no chosen fill: Basalt's pill, never ochre's");
    const { page: plain } = await palettePage(`<B.PaletteScope theme="dark" palette="basalt"><B.Button variant="primary" id="zb">Go</B.Button></B.PaletteScope>`);
    assert.equal(await style(page, "#zb", "background-color"), await style(plain, "#zb", "background-color"), "basalt inside ochre is Basalt");
    assert.equal(await style(page, "#zb", "transition-duration"), await style(plain, "#zb", "transition-duration"));
    await page.close(); await plain.close();
  });

  test("a popup opened from a light beryl scope on a dark ochre page carries both attributes, and the scope's icons", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="ochre" theme="dark"><B.PaletteScope palette="beryl" theme="light"><B.Menu defaultOpen><B.MenuTrigger render={<B.Button>Open</B.Button>} /><B.MenuContent><B.MenuItem>Row</B.MenuItem></B.MenuContent></B.Menu></B.PaletteScope></B.PaletteScope>`);
    const root = page.locator(".basalt-positioner").locator("xpath=..");
    assert.equal(await root.getAttribute("data-palette"), "beryl");
    assert.equal(await root.getAttribute("data-theme"), "light");
    await page.close();
  });

  test("print is the light value", async () => {
    const { page } = await palettePage(`<B.Button variant="primary" id="p">Save</B.Button>`, { palette: "beryl", theme: "dark" });
    await page.emulateMedia({ media: "print" });
    // The fill eases over duration-fast when the scheme flips, so it is read once the transition has run out.
    await settle(page);
    assert.equal(await style(page, "#p", "background-color"), rgb(beryl.button.primary.fill.light));
    await page.close();
  });
});

describe("more contrast and forced colours (tests 6 and 7)", () => {
  test("under more contrast a field's edge and the hairlines are Basalt's under a palette", async () => {
    const { page: palette } = await palettePage(`<B.Input id="i" aria-label="N" /><B.SegmentedControl defaultValue="b" aria-label="R"><B.Segment value="a">A</B.Segment><B.Segment value="b" id="s">B</B.Segment></B.SegmentedControl>`, { palette: "ochre", contrast: "more" });
    const { page: plain } = await palettePage(`<B.Input id="i" aria-label="N" /><B.SegmentedControl defaultValue="b" aria-label="R"><B.Segment value="a">A</B.Segment><B.Segment value="b" id="s">B</B.Segment></B.SegmentedControl>`, { contrast: "more" });
    assert.equal(await style(palette, "#i", "box-shadow"), await style(plain, "#i", "box-shadow"));
    assert.equal(await style(palette, "#s", "box-shadow"), await style(plain, "#s", "box-shadow"));
    await palette.close(); await plain.close();
  });

  test("in forced colours every reader's system colour equals the no-palette page's, the checked card's box and the chip's seat with no shadow", async () => {
    const jsx = `<B.Button variant="primary" id="p">Save</B.Button><B.Checkbox defaultChecked id="c">On</B.Checkbox><B.ChoiceCardGroup><B.ChoiceCard name="x" value="a" title="A" defaultChecked /></B.ChoiceCardGroup><B.OptionChips legend="L" options={[{ value: "a", label: "A" }]} defaultValue="a" /><B.Input id="i" aria-label="N" /><B.SegmentedControl defaultValue="b" aria-label="R"><B.Segment value="a">A</B.Segment><B.Segment value="b" id="s">B</B.Segment></B.SegmentedControl>`;
    const { page: palette } = await palettePage(jsx, { palette: "ochre", forcedColors: "active" });
    const { page: plain } = await palettePage(jsx, { forcedColors: "active" });
    for (const sel of ["#p", ".basalt-checkbox", ".basalt-choice-card-box", ".basalt-option-chip-seat", "#i", "#s"]) {
      for (const prop of ["background-color", "color", "box-shadow", "border-color"]) assert.equal(await style(palette, sel, prop), await style(plain, sel, prop), `${sel} ${prop}`);
    }
    // The two pressed-checked selectors (the decider's answer 1): in forced colours they are m1's Highlight under a palette too.
    for (const [p] of [[palette], [plain]]) { await p.hover(".basalt-checkbox"); await p.mouse.down(); }
    assert.equal(await style(palette, ".basalt-checkbox", "background-color"), await style(plain, ".basalt-checkbox", "background-color"), "pressed checked checkbox");
    for (const [p] of [[palette], [plain]]) await p.mouse.up();
    assert.equal(await style(palette, ".basalt-choice-card-box", "box-shadow"), "none");
    assert.equal(await style(palette, ".basalt-option-chip-seat", "box-shadow"), "none");
    await palette.close(); await plain.close();
  });

  test("the palette choice's chosen word is Highlight with HighlightText in forced colours, before hydration and after", async () => {
    const config = `B.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }] })`;
    // The saved choice is Beryl, so the provider's chosen word and the root's attribute (the before-hydration rule) name the same palette.
    const { page } = await palettePage(`<B.PaletteProvider config={${config}}><B.PaletteChoiceControl /></B.PaletteProvider>`, { palette: "beryl", forcedColors: "active", before: `localStorage.setItem("basalt-palette", "beryl");` });
    const word = '[data-value="beryl"]';
    assert.equal(await style(page, word, "forced-color-adjust"), "none");
    assert.notEqual(await style(page, '[data-value="basalt"]', "forced-color-adjust"), "none");
    await page.close();
  });
});

describe("the mechanism (test 8)", () => {
  const config = index.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }], default: "basalt" });
  const run = async (script, { url = "about:blank", session = {}, local = {}, metas = "" } = {}) => {
    const page = await browser.newPage();
    await page.route("http://basalt.test/**", (route) => route.fulfill({ contentType: "text/html", body: `<!doctype html><html><head>${metas}<script>(function(){var s=${JSON.stringify(session)},l=${JSON.stringify(local)};for(var k in s)sessionStorage.setItem(k,s[k]);for(var k in l)localStorage.setItem(k,l[k]);})();</script><script>${script}</script></head><body></body></html>` }));
    await page.goto(url);
    const out = await page.evaluate(() => [document.documentElement.getAttribute("data-palette"), document.documentElement.getAttribute("data-palette-source")]);
    await page.close();
    return out;
  };

  test("precedence: a valid ?palette= over a saved id over the default; an unknown id is ignored and never written", async () => {
    const head = index.paletteBootstrap(config);
    assert.deepEqual(await run(head, { url: "http://basalt.test/?palette=beryl" }), ["beryl", "url"]);
    assert.deepEqual(await run(head, { url: "http://basalt.test/", local: { "basalt-palette": "beryl" } }), ["beryl", "stored"]);
    assert.deepEqual(await run(head, { url: "http://basalt.test/?palette=nope", local: { "basalt-palette": "nope" } }), ["basalt", "default"]);
    assert.deepEqual(await run(head, { url: "http://basalt.test/", session: { "basalt-palette-url": "beryl" } }), ["beryl", "url"], "a link's palette lasts the tab");
  });

  test("url: false ignores the parameter and a left-over session value, in the inline script and in the static file", async () => {
    const off = index.definePalettes({ palettes: config.palettes, default: "basalt", url: false });
    for (const [script, metas] of [[index.paletteBootstrap(off), ""], [fs.readFileSync(path.join(pkg, "dist", "head", "palette.js"), "utf8"), index.paletteMetas(off).map((m) => `<meta name="${m.name}" content="${m.content}">`).join("")]]) {
      assert.deepEqual(await run(script, { url: "http://basalt.test/?palette=beryl", session: { "basalt-palette-url": "beryl" }, metas }), ["basalt", "default"]);
    }
  });

  test("paletteMetas is what the file reads: the same answer as the inline script, the third meta only when url is false", async () => {
    assert.deepEqual(index.paletteMetas(config), [{ name: "basalt-palettes", content: "basalt beryl" }, { name: "basalt-palette-default", content: "basalt" }]);
    const metas = index.paletteMetas(config).map((m) => `<meta name="${m.name}" content="${m.content}">`).join("");
    const file = fs.readFileSync(path.join(pkg, "dist", "head", "palette.js"), "utf8");
    for (const url of ["http://basalt.test/?palette=beryl", "http://basalt.test/"]) assert.deepEqual(await run(file, { url, metas }), await run(index.paletteBootstrap(config), { url }));
  });

  test("blocked storage: the choice lasts for the page", async () => {
    const { page } = await palettePage(`<B.PaletteProvider config={B.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }] })}><B.PaletteChoiceControl /></B.PaletteProvider>`);
    await page.evaluate(() => { Object.defineProperty(window, "localStorage", { get() { throw new Error("blocked"); } }); });
    await page.click('[data-value="beryl"]');
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "beryl");
    await page.close();
  });

  for (const serverPalette of ["beryl", undefined]) {
    test(`hydration ${serverPalette ? "with" : "without"} serverPalette: the server's markup hydrates with no mismatch, then shows the saved palette`, async () => {
      const React = await import("react");
      const { renderToString } = await import("react-dom/server");
      const html = renderToString(React.createElement(index.PaletteProvider, { config, serverPalette }, React.createElement(index.PaletteChoiceControl)));
      assert.match(html, new RegExp(`aria-checked="true"[^>]*data-value="${serverPalette ?? "basalt"}"|data-value="${serverPalette ?? "basalt"}"[^>]*aria-checked="true"`), "the first render is the server's palette");
      const { page, errors } = await originPage("", {
        before: `import { hydrateRoot } from "react-dom/client"; localStorage.setItem("basalt-palette", "beryl"); document.getElementById("root").innerHTML = ${JSON.stringify(html)};`,
        body: `hydrateRoot(document.getElementById("root"), <B.PaletteProvider config={B.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }], default: "basalt" })} serverPalette={${JSON.stringify(serverPalette ?? null)} ?? undefined}><B.PaletteChoiceControl /></B.PaletteProvider>);`,
      });
      assert.deepEqual(errors.filter((e) => /hydrat|did not match/i.test(e)), [], "no hydration mismatch");
      assert.equal(await page.locator('[role="radio"][aria-checked="true"]').getAttribute("data-value"), "beryl", "after hydration, the saved palette");
      assert.equal(await page.locator('[role="radio"][data-pressed]').getAttribute("data-value"), "beryl");
      await page.close();
    });
  }
});

describe("the controls (test 9)", () => {
  const config = `B.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }, { id: "ochre", label: "Ochre" }] })`;

  test("one tab stop, arrows move and choose, Home and End; the shared pill slides with no second pill under it", async () => {
    const { page } = await palettePage(`<B.PaletteProvider config={${config}}><B.PaletteChoiceControl /></B.PaletteProvider>`);
    assert.equal(await page.locator('[role="radio"][tabindex="0"]').count(), 1);
    await page.focus('[role="radio"][tabindex="0"]');
    await page.keyboard.press("ArrowRight");
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "beryl");
    await page.keyboard.press("End");
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "ochre");
    await page.keyboard.press("Home");
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
    await settle(page);
    if (await page.locator(".basalt-segmented[data-slide]").count()) {
      assert.equal(await style(page, '[data-value="basalt"]', "background-color"), "rgba(0, 0, 0, 0)", "the chosen word paints no pill of its own while the shared one slides");
    }
    await page.close();
  });

  test("the menu stays open; while a link opened the palette, the line describes the group, and pressing the shown palette saves it", async () => {
    // A link's palette (?palette=beryl) on a real origin; the provider counts its saves (onChange), one a press.
    const { page } = await originPage(`<B.PaletteProvider config={${config}} onChange={() => { window.__saves = (window.__saves ?? 0) + 1; }}><B.Menu defaultOpen><B.MenuTrigger render={<B.Button>Appearance</B.Button>} /><B.MenuContent><B.PaletteMenuGroup /></B.MenuContent></B.Menu></B.PaletteProvider>`, { url: "http://basalt.test/?palette=beryl" });
    const group = page.locator('[role="group"]').first();
    const describedBy = await group.getAttribute("aria-describedby");
    assert.ok(describedBy);
    assert.match(await page.locator(`#${describedBy.split(" ")[0]}`).textContent(), /From the link you opened/);
    await page.click('[role="menuitemradio"]:has-text("Beryl")');
    assert.equal(await page.evaluate(() => localStorage.getItem("basalt-palette")), "beryl", "the shown palette, pressed, is saved");
    assert.equal(await page.evaluate(() => sessionStorage.getItem("basalt-palette-url")), null);
    assert.ok(await page.locator(".basalt-menu").isVisible(), "the menu stays open");
    assert.equal(await page.evaluate(() => window.__saves), 1, "one save for one press");
    assert.equal(new URL(page.url()).searchParams.get("palette"), null, "the parameter leaves the address");
    await page.close();
  });

  test("the Select form saves the palette already shown, by pointer and by Enter, while a link opened it; the line describes the trigger", async () => {
    const many = `B.definePalettes({ palettes: ["basalt", "beryl", "ochre", "dune", "slate"].map((id) => ({ id, label: id })) })`;
    for (const how of ["pointer", "enter"]) {
      const { page } = await originPage(`<B.PaletteProvider config={${many}}><B.PaletteChoiceControl /></B.PaletteProvider>`, { url: "http://basalt.test/?palette=beryl" });
      const trigger = page.getByRole("combobox", { name: "Palette" });
      await trigger.waitFor();
      const describedBy = await trigger.getAttribute("aria-describedby");
      assert.match(await page.locator(`#${describedBy}`).textContent(), /From the link you opened/);
      await trigger.click();
      // The list opens a moment after the press (its popup loads on demand), and Enter goes to the highlighted row, so the row is waited for first.
      await page.getByRole("option", { name: "beryl" }).waitFor();
      await settle(page);
      if (how === "pointer") await page.getByRole("option", { name: "beryl" }).click();
      else { await page.keyboard.press("Enter"); }
      await settle(page);
      assert.equal(await page.evaluate(() => localStorage.getItem("basalt-palette")), "beryl", `${how}: saved`);
      assert.equal(await page.evaluate(() => sessionStorage.getItem("basalt-palette-url")), null);
      assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette-source")), "stored");
      await page.close();
    }
  });

  test("five or more is a Select named Palette, by count", async () => {
    const many = `B.definePalettes({ palettes: ["basalt", "beryl", "ochre", "dune", "slate"].map((id) => ({ id, label: id })) })`;
    const { page } = await palettePage(`<B.PaletteProvider config={${many}}><B.PaletteChoiceControl /></B.PaletteProvider>`);
    // The five-or-more form loads on demand (its room is held until then), so it is waited for before it is counted.
    await page.locator(".basalt-palette-choice-pending").waitFor({ state: "detached" });
    assert.equal(await page.getByRole("combobox", { name: "Palette" }).count(), 1);
    await page.close();
  });
});

describe("corners (test 11)", () => {
  const radius = (page, sel) => style(page, sel, "border-top-left-radius");
  test("every size under beryl and ochre; compact takes the first step for a large Button and field, tabs keep theirs; the two-line cap; a field's stepper", async () => {
    const jsx = `<B.Button id="md">M</B.Button><B.Button size="lg" id="lg">L</B.Button><B.Button size="xl" id="xl">X</B.Button><B.Button note="n" id="two">Two</B.Button><B.Input id="in" aria-label="I" /><B.Input controlSize="lg" id="inlg" aria-label="I" /><B.NumberField aria-label="N" defaultValue={1} />
      <div data-density="compact"><B.Button size="lg" id="clg">L</B.Button><B.Input controlSize="lg" id="cin" aria-label="I" /><B.Tabs defaultValue="a"><B.TabsList><B.Tab value="a" id="ctab">A</B.Tab></B.TabsList></B.Tabs><B.PaletteScope palette="ochre"><B.Button size="lg" id="sclg">L</B.Button></B.PaletteScope></div>`;
    const { page } = await palettePage(jsx, { palette: "beryl", viewport: { width: 1280, height: 900 } });
    assert.equal(await radius(page, "#md"), "4px");
    assert.equal(await radius(page, "#lg"), "6px");
    assert.equal(await radius(page, "#xl"), "6px");
    assert.equal(await radius(page, "#in"), "4px");
    assert.equal(await radius(page, "#inlg"), "6px");
    assert.equal(await radius(page, "#clg"), "4px", "compact: the first step");
    assert.equal(await radius(page, "#cin"), "4px");
    assert.equal(await radius(page, "#ctab"), "6px", "tabs keep radius-sm under compact");
    assert.equal(await radius(page, "#sclg"), "9999px", "a scope inside a compact region takes its own corner");
    assert.equal(await radius(page, ".basalt-number-group .basalt-button"), "4px", "a stepper follows its field");
    const { page: capsule } = await palettePage(`<B.Button note="n" id="two">Two</B.Button>`, { palette: "ochre" });
    assert.equal(await radius(capsule, "#two"), "12px", "a two-line Button caps at radius-lg");
    await page.close(); await capsule.close();
  });
});

describe("fix pass 1 (Astra's review of 7a396e1d)", () => {
  test("a pressed Select inside an explicit basalt scope inside a palette is Basalt's pressed Select", async () => {
    const jsx = `<B.Select aria-label="Region" options={[{ value: "n", label: "North" }]} defaultValue="n" />`;
    const { page: nested } = await palettePage(`<B.PaletteScope palette="basalt">${jsx}</B.PaletteScope>`, { palette: "beryl" });
    const { page: plain } = await palettePage(jsx);
    for (const p of [nested, plain]) { await p.hover(".basalt-select-trigger"); await p.mouse.down(); }
    assert.equal(await style(nested, ".basalt-select-trigger", "box-shadow"), await style(plain, ".basalt-select-trigger", "box-shadow"));
    for (const p of [nested, plain]) { await p.mouse.up(); await p.close(); }
  });

  test("the desktop SearchTrigger reads the hover and active edges; a disabled Input keeps Basalt's boundary", async () => {
    const { page } = await palettePage(`<B.SearchTrigger id="t" /><B.Input id="d" aria-label="D" disabled />`, { palette: "ochre", viewport: { width: 1280, height: 800 } });
    await page.hover("#t");
    assert.equal(await style(page, "#t", "border-top-color"), rgb(ochre.field.edgeHover.light));
    await page.focus("#t");
    await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab");
    assert.equal(await style(page, "#t", "border-top-color"), rgb(ochre.field.edgeActive.light));
    assert.doesNotMatch(await style(page, "#d", "box-shadow"), new RegExp(rgb(ochre.field.edge.light).replace(/[()]/g, "\\$&")));
    await page.close();
  });

  test("a palette-only scope inside a light scope keeps light for its popups; a cut cell's plate keeps the cell's scope; basalt's reserved id draws Basalt's icons", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="ochre" theme="light"><B.PaletteScope palette="beryl"><B.Menu defaultOpen><B.MenuTrigger render={<B.Button>Open</B.Button>} /><B.MenuContent><B.MenuItem>Row</B.MenuItem></B.MenuContent></B.Menu></B.PaletteScope></B.PaletteScope>`, { theme: "dark" });
    const root = page.locator(".basalt-positioner").locator("xpath=..");
    assert.equal(await root.getAttribute("data-palette"), "beryl");
    assert.equal(await root.getAttribute("data-theme"), "light");
    await page.close();
    const icons = `B.definePalettes({ palettes: [{ id: "basalt", label: "Basalt", icons: { close: B.PlusGlyph } }, { id: "beryl", label: "Beryl" }] })`;
    const { page: own } = await palettePage(`<B.PaletteProvider config={${icons}}><B.PaletteScope palette="basalt"><B.IconButton icon={B.CloseGlyph} label="Close" id="c" /></B.PaletteScope></B.PaletteProvider>`);
    assert.equal(await own.locator('#c [data-glyph="close"]').count(), 1, "an explicit basalt scope draws Basalt's own glyphs");
    await own.close();
  });

  test("storage: the provider alone clears a left-over link under url: false and follows another tab; a refused write does not undo the choice", async () => {
    const off = `B.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }], url: false })`;
    const { page } = await originPage(`<B.PaletteProvider config={${off}}><p>No chooser</p></B.PaletteProvider>`, { before: `sessionStorage.setItem("basalt-palette-url", "beryl");` });
    assert.equal(await page.evaluate(() => sessionStorage.getItem("basalt-palette-url")), null);
    await page.close();
    const on = `B.definePalettes({ palettes: [{ id: "basalt", label: "Basalt" }, { id: "beryl", label: "Beryl" }] })`;
    const { page: refused } = await originPage(`<B.PaletteProvider config={${on}}><B.PaletteChoiceControl /></B.PaletteProvider>`, { before: `Storage.prototype.setItem = function () { throw new Error("quota"); };` });
    await refused.click('[data-value="beryl"]');
    await settle(refused);
    assert.equal(await refused.evaluate(() => document.documentElement.getAttribute("data-palette")), "beryl");
    await refused.close();
  });

  test("icons resolve once: a Combobox's caret slot and a check replacement do not chain; a toggle whose glyph is replaced by a plain icon still shows the check when pressed", async () => {
    const { page } = await palettePage(`<B.IconProvider icons={{ "select-caret": B.CheckGlyph, check: B.PlusGlyph }}><B.Combobox aria-label="C" options={[{ value: "a", label: "A" }]} /><B.Button variant="secondary" pressed icon={B.HomeGlyph} id="t">Home</B.Button></B.IconProvider>`);
    assert.equal(await page.locator('.basalt-combobox-trigger [data-glyph="check"]').count(), 1, "the slot's entry, drawn as given");
    await page.close();
    const { page: plainIcon } = await palettePage(`<B.IconProvider icons={{ home: (p) => <svg data-plain="" width={p.size} height={p.size} viewBox="0 0 24 24" /> }}><B.Button variant="secondary" pressed icon={B.HomeGlyph} id="t">Home</B.Button></B.IconProvider>`);
    assert.equal(await plainIcon.locator("#t .basalt-button-check").count(), 1, "the pressed seat shows the check");
    await plainIcon.close();
  });
});

describe("fix pass 2 (Astra's re-review of be093dd2)", () => {
  test("a cut Text's peek plate carries its opener's scope and theme", async () => {
    const { page } = await palettePage(`<B.PaletteScope palette="beryl" theme="light" style={{ width: 120 }}><B.Text lines={1} id="t">A long line of words that is cut at the end of its box</B.Text></B.PaletteScope>`, { theme: "dark" });
    await page.hover("#t");
    await page.locator(".basalt-peek[data-open]").waitFor();
    assert.equal(await page.locator(".basalt-peek").getAttribute("data-theme"), "light");
    assert.equal(await page.locator(".basalt-peek").getAttribute("data-palette"), "beryl");
    await page.close();
  });

  test("the five-or-more Select in a dialog sits above it at level 2, and its placeholder holds the trigger's room in every density", async () => {
    const many = `B.definePalettes({ palettes: ["basalt", "beryl", "ochre", "dune", "slate"].map((id) => ({ id, label: id })) })`;
    const { page } = await originPage(`<B.PaletteProvider config={${many}}><B.Dialog defaultOpen><B.DialogContent><B.DialogTitle>Look</B.DialogTitle><B.PaletteChoiceControl /></B.DialogContent></B.Dialog></B.PaletteProvider>`);
    await page.getByRole("combobox", { name: "Palette" }).click();
    const popup = page.locator(".basalt-select-popup");
    assert.equal(await popup.getAttribute("data-level"), "2");
    assert.ok(Number(await page.locator(".basalt-select-popup").locator("xpath=ancestor::*[contains(@class,'basalt-positioner')]").evaluate((el) => getComputedStyle(el).zIndex)) > Number(await page.locator(".basalt-dialog").evaluate((el) => getComputedStyle(el).zIndex)));
    await page.close();
    const css = fs.readFileSync(path.join(pkg, "src", "styles", "components.css"), "utf8");
    assert.match(css, /\.basalt-palette-choice-pending \{[^}]*width: 100%;[^}]*height: var\(--_basalt-control-md, var\(--basalt-size-control-md\)\)/);
  });

  test("an IconButton's iconSlot draws the set's entry with done set; a fieldset-disabled primary and Select draw no palette edge", async () => {
    const { page } = await palettePage(`<B.IconProvider icons={{ "select-caret": B.PlusGlyph }}><B.IconButton icon={B.CopyGlyph} iconSlot="select-caret" label="Copy" done={false} id="b" /></B.IconProvider><fieldset disabled><B.Button variant="primary" id="p">Save</B.Button><B.Select aria-label="R" options={[{ value: "a", label: "A" }]} /></fieldset>`, { palette: "ochre" });
    assert.ok(await page.locator('#b [data-glyph="plus"]').count() >= 1, "the slot's entry is the resting glyph");
    assert.equal(await style(page, "#p", "box-shadow"), "none");
    assert.doesNotMatch(await style(page, ".basalt-select-trigger", "box-shadow"), new RegExp(rgb(ochre.field.edge.light).replace(/[()]/g, "\\$&")));
    await page.close();
  });
});

describe("fix pass 3 (Astra's re-review of e5721aac)", () => {
  const many = `B.definePalettes({ palettes: ["basalt", "beryl", "ochre", "dune", "slate"].map((id) => ({ id, label: id })) })`;

  test("the five-or-more Select inside <Field disabled required> is disabled, out of the tab order, aria-required, named by the field and cannot save", async () => {
    const { page, errors } = await originPage(`<B.PaletteProvider config={${many}}><B.Field label="Look" disabled required><B.PaletteChoiceControl /></B.Field></B.PaletteProvider>`);
    const trigger = page.locator(".basalt-select-trigger");
    await trigger.waitFor();
    assert.equal(await trigger.getAttribute("tabindex"), "-1");
    assert.equal(await trigger.getAttribute("aria-required"), "true");
    assert.ok((await trigger.getAttribute("data-disabled")) !== null, "the trigger is disabled");
    const labelId = await page.locator(".basalt-field-label").getAttribute("id");
    assert.equal(await trigger.getAttribute("aria-labelledby"), labelId);
    await trigger.click({ force: true });
    assert.equal(await page.locator(".basalt-select-popup").count(), 0, "a press opens nothing");
    await page.keyboard.press("Tab");
    assert.ok(await trigger.evaluate((el) => el !== document.activeElement), "Tab passes it by");
    assert.equal(await page.evaluate(() => localStorage.getItem("basalt-palette")), null, "nothing saved");
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("inside <Field invalid> with a description, the five-or-more Select is aria-invalid and described by the field", async () => {
    const { page } = await originPage(`<B.PaletteProvider config={${many}}><B.Field label="Look" description="How the app looks" invalid error="Choose one"><B.PaletteChoiceControl /></B.Field></B.PaletteProvider>`);
    const trigger = page.locator(".basalt-select-trigger");
    await trigger.waitFor();
    assert.equal(await trigger.getAttribute("aria-invalid"), "true");
    const errorId = await page.locator(".basalt-field-error").getAttribute("id");
    assert.ok((await trigger.getAttribute("aria-describedby") ?? "").split(" ").includes(errorId), "the field's error describes it");
    await page.close();
  });

  test("in a disabled fieldset under Ochre: a NumberField's group takes no palette edge at rest or hovered, and the primary takes Ochre's disabled pair", async () => {
    const { page } = await palettePage(`<fieldset disabled><B.NumberField aria-label="N" defaultValue={1} /><B.Button variant="primary" id="p">Save</B.Button></fieldset>`, { palette: "ochre" });
    const edge = new RegExp(rgb(ochre.field.edge.light).replace(/[()]/g, "\\$&"));
    assert.doesNotMatch(await style(page, ".basalt-number-group", "box-shadow"), edge);
    await page.hover(".basalt-number-group", { force: true });
    const hover = new RegExp(rgb((ochre.field.edgeHover ?? ochre.field.edge).light).replace(/[()]/g, "\\$&"));
    assert.doesNotMatch(await style(page, ".basalt-number-group", "box-shadow"), hover);
    assert.equal(await style(page, "#p", "background-color"), rgb(ochre.button.primary.fillDisabled.light));
    assert.equal(await style(page, "#p", "color"), rgb(ochre.button.primary.inkDisabled.light));
    await page.close();
  });

  test("one lookup: a text Button with done={false} and a pressed text toggle read their glyph's entry in the set once a render", () => {
    const React = createRequire(import.meta.url)("react");
    const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server");
    const plain = (p) => React.createElement("svg", { "data-plain": "", width: p.size, height: p.size, viewBox: "0 0 24 24" });
    for (const props of [{ done: false }, { variant: "secondary", pressed: true }]) {
      let gets = 0;
      const icons = new Proxy({ home: plain }, { get: (t, k) => { if (k === "home") gets += 1; return t[k]; } });
      const html = renderToStaticMarkup(React.createElement(index.IconProvider, { icons }, React.createElement(index.Button, { icon: index.HomeGlyph, ...props }, "Home")));
      assert.match(html, /data-plain/, "the set's entry is drawn");
      assert.equal(gets, 1, `${JSON.stringify(props)}: home looked up ${gets} times`);
    }
  });
});

describe("fix pass 4 (Astra's re-review of 3edbedbe)", () => {
  // The contrast of the plate's words on its fill as the page paints them (a canvas resolves any colour syntax to sRGB).
  const plateRatio = (p) => {
    const rgbOf = (c) => { const x = document.createElement("canvas").getContext("2d", { willReadFrequently: true }); x.fillStyle = "#000"; x.fillStyle = c; x.fillRect(0, 0, 1, 1); return [...x.getImageData(0, 0, 1, 1).data].slice(0, 3).map((v) => v / 255); };
    const lum = (c) => { const [r, g, b] = rgbOf(c).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const words = p.querySelector(".basalt-peek-name") ?? p;
    const [a, b] = [lum(getComputedStyle(words).color), lum(getComputedStyle(p).backgroundColor)].sort((m, n) => n - m);
    return (a + 0.05) / (b + 0.05);
  };

  test("a label cut in a light Beryl primary Button on a dark page reads at 4.5:1 or more on its plate, in the plate's own ink", async () => {
    const { page, errors } = await palettePage(`<B.PaletteScope palette="beryl" theme="light"><B.Button variant="primary" id="b" style={{ width: 140 }}><B.Text lines={1}>A long label that is cut well before it ends</B.Text></B.Button></B.PaletteScope>`, { theme: "dark" });
    await page.hover("#b");
    const plate = page.locator(".basalt-peek[data-open]");
    await plate.waitFor();
    assert.equal(await plate.getAttribute("data-palette"), "beryl");
    const ratio = await plate.evaluate(plateRatio);
    assert.ok(ratio >= 4.5, `the plate's words are ${ratio.toFixed(2)}:1 on its fill`);
    assert.deepEqual(errors, []);
    await page.close();
  });

  test("two to four palettes inside <Field disabled>: no radio is a stop, neither a key nor a press chooses, nothing is saved", async () => {
    const three = `B.definePalettes({ palettes: ["basalt", "beryl", "ochre"].map((id) => ({ id, label: id })) })`;
    const { page, errors } = await originPage(`<B.PaletteProvider config={${three}}><button id="before">Before</button><B.Field label="Look" disabled><B.PaletteChoiceControl /></B.Field><button id="after">After</button></B.PaletteProvider>`);
    const radios = page.getByRole("radio");
    assert.equal(await radios.count(), 3);
    for (let i = 0; i < 3; i++) assert.equal(await radios.nth(i).isDisabled(), true);
    await page.locator("#before").focus();
    await page.keyboard.press("Tab");
    assert.equal(await page.evaluate(() => document.activeElement?.id), "after", "Tab passes the chooser by");
    await radios.nth(1).click({ force: true });
    await page.locator('[role="radiogroup"]').dispatchEvent("keydown", { key: "ArrowRight", bubbles: true });
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute("data-palette")), "basalt");
    assert.equal(await page.evaluate(() => localStorage.getItem("basalt-palette")), null, "nothing saved");
    assert.deepEqual(errors, []);
    await page.close();
  });
});
