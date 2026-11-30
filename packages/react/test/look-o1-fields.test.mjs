// Look port batch O1, the fields (DECISIONS 492, 497, 498, 500): InputGroup with its at-rest fade, OtpField, NativeSelect (Form B) and the Label export.
// Driven in Chromium against the built package with the real stylesheet. Synthetic data only. Written, not run (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const settle = (page) => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))));

const GROUPS = render(`<div style={{ padding: 24, display: "grid", gap: 16, width: 260 }}>
  <B.Field label="Search parts"><B.InputGroup id="search" start={<B.SearchGlyph />} end={<><B.InputGroupCount>12 results</B.InputGroupCount><B.Kbd>/</B.Kbd></>}><B.InputGroupInput id="search-input" placeholder="Name or part number, long enough to be cut" /></B.InputGroup></B.Field>
  <B.Field label="Shop page"><B.InputGroup id="url" start="https://" end={<B.IconButton id="copy" size="xs" variant="ghost" icon={B.CopyGlyph} label="Copy the link" />}><B.InputGroupInput id="url-input" defaultValue="ridgeway-cycles.example/book/a/long/path" /></B.InputGroup></B.Field>
  <B.Field label="Rate"><B.InputGroup id="rate" start="$" end="per hour"><B.InputGroupInput id="rate-input" defaultValue="85" /></B.InputGroup></B.Field>
  <B.Field label="Invalid" invalid error="Enter a full address."><B.InputGroup id="bad" start="https://"><B.InputGroupInput id="bad-input" defaultValue="x" /></B.InputGroup></B.Field>
</div>`);

describe("InputGroup", () => {
  for (const theme of THEMES) {
    test(`${theme}: the frame is the field (fill, edge, 32 tall at md) and the text inside has no edge, fill or ring`, async () => {
      const { page, errors } = await fixturePage(browser, GROUPS, { theme, viewport: { width: 1000, height: 600 } });
      try {
        await settle(page);
        const out = await page.evaluate(() => {
          const frame = document.getElementById("rate");
          const input = document.getElementById("rate-input");
          const probe = document.createElement("input");
          probe.className = "basalt-input";
          document.body.append(probe);
          const field = getComputedStyle(probe);
          const f = getComputedStyle(frame);
          const i = getComputedStyle(input);
          const result = { height: frame.getBoundingClientRect().height, fill: f.backgroundColor, fieldFill: field.backgroundColor, edge: f.boxShadow, fieldEdge: field.boxShadow, inputFill: i.backgroundColor, inputEdge: i.boxShadow, inputOutline: i.outlineStyle };
          probe.remove();
          return result;
        });
        assert.equal(Math.round(out.height), 32);
        assert.equal(out.fill, out.fieldFill, "the frame takes an Input's fill");
        assert.equal(out.edge, out.fieldEdge, "the frame takes an Input's edge (border-field, never border-hover)");
        assert.equal(out.inputFill, "rgba(0, 0, 0, 0)");
        assert.equal(out.inputEdge, "none");
        assert.equal(out.inputOutline, "none");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }

  test("hover keeps the resting edge without a palette (no border-hover step)", async () => {
    const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 1000, height: 600 } });
    try {
      const rest = await page.locator("#rate").evaluate((el) => getComputedStyle(el).boxShadow);
      await page.hover("#rate");
      await page.waitForTimeout(250);
      assert.equal(await page.locator("#rate").evaluate((el) => getComputedStyle(el).boxShadow), rest);
    } finally { await page.close(); }
  });

  test("the ring is on the frame at +2 while the text has focus, never on the text", async () => {
    const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 1000, height: 600 } });
    try {
      await page.focus("#rate-input");
      const out = await page.evaluate(() => ({ frame: getComputedStyle(document.getElementById("rate")).outlineStyle, offset: getComputedStyle(document.getElementById("rate")).outlineOffset, input: getComputedStyle(document.getElementById("rate-input")).outlineStyle }));
      assert.equal(out.frame, "solid");
      assert.equal(out.offset, "2px");
      assert.equal(out.input, "none");
    } finally { await page.close(); }
  });

  test("a press on a passive addon focuses the text; an addon button keeps its own focus", async () => {
    const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 1000, height: 600 } });
    try {
      await page.locator("#rate .basalt-input-group-addon[data-slot='end']").click();
      assert.equal(await page.evaluate(() => document.activeElement?.id), "rate-input");
      await page.locator("#search .basalt-input-group-addon[data-slot='start']").click();
      assert.equal(await page.evaluate(() => document.activeElement?.id), "search-input");
      await page.click("#copy");
      assert.equal(await page.evaluate(() => document.activeElement?.id), "copy", "the button takes focus, not the text");
    } finally { await page.close(); }
  });

  test("invalid paints the danger edge on the frame", async () => {
    const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 1000, height: 600 } });
    try {
      const out = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--basalt-status-danger)";
        document.body.append(probe);
        const danger = getComputedStyle(probe).color;
        probe.remove();
        return { danger, edge: getComputedStyle(document.getElementById("bad")).boxShadow };
      });
      assert.ok(out.edge.includes(out.danger), `${out.edge} carries ${out.danger}`);
    } finally { await page.close(); }
  });

  for (const [name, id] of [["a value", "url-input"], ["a placeholder", "search-input"]]) {
    test(`the cut: ${name} that runs past the end fades at rest, no ellipsis, never wider than a quarter of the field or the token; focused, no mask`, async () => {
      const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 1000, height: 600 } });
      try {
        await page.evaluate(() => document.fonts.ready);
        await settle(page);
        const rest = await page.locator(`#${id}`).evaluate((el) => {
          const style = getComputedStyle(el);
          return { fade: el.getAttribute("data-fade"), right: parseFloat(el.style.getPropertyValue("--_fade-r")), left: parseFloat(el.style.getPropertyValue("--_fade-l") || "0"), token: parseFloat(style.getPropertyValue("--basalt-size-scroll-fade")), width: el.clientWidth, mask: style.maskImage, overflow: style.textOverflow };
        });
        assert.equal(rest.fade, "inline");
        assert.ok(rest.right > 0 && rest.right <= rest.token && rest.right <= Math.round(rest.width / 4), JSON.stringify(rest));
        assert.equal(rest.left, 0, "at rest nothing is hidden past the start");
        assert.notEqual(rest.mask, "none");
        assert.equal(rest.overflow, "clip");
        await page.focus(`#${id}`);
        assert.equal(await page.locator(`#${id}`).evaluate((el) => getComputedStyle(el).maskImage), "none");
      } finally { await page.close(); }
    });
  }

  test("a text that fits has no mask", async () => {
    const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 1000, height: 600 } });
    try {
      await settle(page);
      assert.equal(await page.locator("#rate-input").evaluate((el) => el.hasAttribute("data-fade")), false);
    } finally { await page.close(); }
  });

  test("the fade is off under more contrast, forced colours, reduced transparency, print and data-fades=\"off\"", async () => {
    const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 1000, height: 600 } });
    try {
      await settle(page);
      const mask = () => page.locator("#url-input").evaluate((el) => getComputedStyle(el).maskImage);
      assert.notEqual(await mask(), "none");
      for (const media of [{ contrast: "more" }, { forcedColors: "active" }, { media: "print" }]) {
        await page.emulateMedia(media);
        assert.equal(await mask(), "none", JSON.stringify(media));
        await page.emulateMedia({ contrast: "no-preference", forcedColors: "none", media: "screen" });
      }
      await page.evaluate(() => document.documentElement.setAttribute("data-fades", "off"));
      assert.equal(await mask(), "none");
    } finally { await page.close(); }
  });

  test("right to left: the fade is on the inline end (the left)", async () => {
    const { page } = await fixturePage(browser, render(`<div dir="rtl" style={{ width: 220 }}><B.InputGroup start="https://"><B.InputGroupInput id="rtl" defaultValue="ridgeway-cycles.example/book/a/long/path" /></B.InputGroup></div>`), { viewport: { width: 800, height: 400 } });
    try {
      await settle(page);
      const out = await page.locator("#rtl").evaluate((el) => ({ left: parseFloat(el.style.getPropertyValue("--_fade-l")), right: parseFloat(el.style.getPropertyValue("--_fade-r")) }));
      assert.ok(out.left > 0 && out.right === 0, JSON.stringify(out));
    } finally { await page.close(); }
  });

  test("on touch the frame is 44 tall and its text 16px", async () => {
    const { page } = await fixturePage(browser, GROUPS, { viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
    try {
      const out = await page.evaluate(() => ({ height: document.getElementById("rate").getBoundingClientRect().height, font: getComputedStyle(document.getElementById("rate-input")).fontSize }));
      assert.equal(Math.round(out.height), 44);
      assert.equal(out.font, "16px");
    } finally { await page.close(); }
  });

  test("the text area's foot is a row under it, inside the frame", async () => {
    const { page } = await fixturePage(browser, render(`<B.Field label="Note"><B.InputGroup id="note" foot={<><B.InputGroupCount id="count">4/280</B.InputGroupCount><B.Button size="xs" variant="primary">Send</B.Button></>}><B.InputGroupTextarea id="note-area" rows={3} defaultValue="Hubs" /></B.InputGroup></B.Field>`), { viewport: { width: 800, height: 400 } });
    try {
      const out = await page.evaluate(() => {
        const frame = document.getElementById("note").getBoundingClientRect();
        const area = document.getElementById("note-area").getBoundingClientRect();
        const foot = document.querySelector("#note .basalt-input-group-foot").getBoundingClientRect();
        return { inside: foot.bottom <= frame.bottom + 0.5 && foot.top >= area.bottom - 0.5, label: document.getElementById("note-area").labels?.[0]?.textContent };
      });
      assert.ok(out.inside);
      assert.match(out.label ?? "", /Note/);
    } finally { await page.close(); }
  });
});

const OTP = render(`<div style={{ padding: 24, display: "grid", gap: 16 }}>
  <B.Field label="Sign-in code" description="We sent a code."><B.OtpField id="otp" defaultValue="48" /></B.Field>
  <B.Field label="Expired" invalid error="That code has expired."><B.OtpField id="bad-otp" defaultValue="902114" /></B.Field>
</div>`);

describe("OtpField", () => {
  for (const theme of THEMES) {
    test(`${theme}: one real input under six 40 by 44 slots in two groups; the next slot's ring only while the input has focus`, async () => {
      const { page, errors } = await fixturePage(browser, OTP, { theme, viewport: { width: 1000, height: 600 } });
      try {
        const out = await page.evaluate(() => {
          const root = document.querySelector("#otp").closest(".basalt-otp");
          const input = document.getElementById("otp");
          const slots = [...root.querySelectorAll(".basalt-otp-slot")];
          const boxes = slots.map((s) => s.getBoundingClientRect());
          return {
            input: { autocomplete: input.getAttribute("autocomplete"), inputMode: input.inputMode, maxLength: input.maxLength, label: input.labels?.[0]?.textContent },
            sizes: boxes.map((b) => `${Math.round(b.width)}x${Math.round(b.height)}`),
            gaps: boxes.slice(1).map((b, i) => Math.round(b.left - boxes[i].right)),
            digits: slots.map((s) => s.textContent).join(""),
            hidden: slots.every((s) => s.getAttribute("aria-hidden") === "true"),
            radius: getComputedStyle(slots[0]).borderRadius,
            ring: slots.map((s) => getComputedStyle(s).outlineStyle),
          };
        });
        assert.deepEqual(out.input, { autocomplete: "one-time-code", inputMode: "numeric", maxLength: 6, label: "Sign-in code" });
        assert.deepEqual(out.sizes, Array(6).fill("40x44"));
        assert.deepEqual(out.gaps, [8, 8, 16, 8, 8]);
        assert.equal(out.digits, "48");
        assert.ok(out.hidden);
        assert.equal(out.radius, "8px");
        assert.ok(out.ring.every((style) => style === "none"), "no ring without focus");
        await page.focus("#otp");
        const rings = await page.evaluate(() => [...document.querySelectorAll("#otp ~ .basalt-otp-slot")].map((s) => getComputedStyle(s).outlineStyle));
        assert.deepEqual(rings, ["none", "none", "solid", "none", "none", "none"]);
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }

  test("a pasted whole code replaces a partial one: every slot filled, digits only (Neon's review of #216, blocking 1)", async () => {
    const { page } = await fixturePage(browser, OTP, { viewport: { width: 1000, height: 600 } });
    try {
      const changes = await page.evaluate(() => { window.__changes = 0; document.getElementById("otp").addEventListener("input", () => { window.__changes += 1; }); return 0; });
      await page.focus("#otp");
      await page.evaluate(() => {
        const data = new DataTransfer();
        data.setData("text/plain", "123 456");
        document.getElementById("otp").dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true }));
      });
      const out = await page.evaluate(() => ({ value: document.getElementById("otp").value, slots: [...document.querySelectorAll("#otp ~ .basalt-otp-slot")].map((s) => s.textContent).join(""), caret: document.getElementById("otp").selectionStart, changes: window.__changes }));
      assert.deepEqual(out, { value: "123456", slots: "123456", caret: 6, changes: changes + 1 });
    } finally { await page.close(); }
  });

  test("select-all is kept: Backspace clears the code, a pasted code replaces it, a copy carries it (Neon's review of #216, blocking 1)", async () => {
    const { page } = await fixturePage(browser, OTP, { viewport: { width: 1000, height: 600 } });
    try {
      await page.focus("#bad-otp");
      await page.keyboard.press("ControlOrMeta+a");
      const selected = await page.evaluate(() => { const el = document.getElementById("bad-otp"); return [el.selectionStart, el.selectionEnd, el.value.slice(el.selectionStart, el.selectionEnd)]; });
      assert.deepEqual(selected, [0, 6, "902114"], "the whole code stays selected, so a copy carries it");
      await page.keyboard.press("Backspace");
      assert.equal(await page.locator("#bad-otp").inputValue(), "");
      await page.keyboard.insertText("9021");
      await page.keyboard.press("ControlOrMeta+a");
      await page.keyboard.insertText("55");
      assert.equal(await page.locator("#bad-otp").inputValue(), "55", "typing over a selection replaces it");
    } finally { await page.close(); }
  });

  test("a caret put in the middle goes back after the last digit", async () => {
    const { page } = await fixturePage(browser, OTP, { viewport: { width: 1000, height: 600 } });
    try {
      await page.focus("#otp");
      await page.evaluate(() => document.getElementById("otp").setSelectionRange(1, 1));
      await settle(page);
      assert.deepEqual(await page.evaluate(() => [document.getElementById("otp").selectionStart, document.getElementById("otp").selectionEnd]), [2, 2]);
    } finally { await page.close(); }
  });

  test("typing keeps digits only and stops at the length", async () => {
    const { page } = await fixturePage(browser, OTP, { viewport: { width: 1000, height: 600 } });
    try {
      await page.focus("#otp");
      await page.keyboard.press("Backspace");
      await page.keyboard.press("Backspace");
      // Typed key by key: one insertion of the whole string is cut to maxLength (6 characters, separators and all) before the digits are kept.
      await page.keyboard.type("12-34 5678");
      const out = await page.evaluate(() => ({ value: document.getElementById("otp").value, slots: [...document.querySelectorAll("#otp ~ .basalt-otp-slot")].map((s) => s.textContent).join("") }));
      assert.deepEqual(out, { value: "123456", slots: "123456" });
    } finally { await page.close(); }
  });

  test("invalid: every slot's edge is the danger colour, beside the field's error", async () => {
    const { page } = await fixturePage(browser, OTP, { viewport: { width: 1000, height: 600 } });
    try {
      const out = await page.evaluate(() => {
        const probe = document.createElement("span");
        probe.style.color = "var(--basalt-status-danger)";
        document.body.append(probe);
        const danger = getComputedStyle(probe).color;
        probe.remove();
        return { danger, edges: [...document.querySelectorAll("#bad-otp ~ .basalt-otp-slot")].map((s) => getComputedStyle(s).boxShadow), error: document.querySelector(".basalt-field-error")?.textContent };
      });
      assert.ok(out.edges.every((edge) => edge.includes(out.danger)));
      assert.equal(out.error, "That code has expired.");
    } finally { await page.close(); }
  });

  test("on touch the input's text is 16px (no zoom)", async () => {
    const { page } = await fixturePage(browser, OTP, { viewport: { width: 390, height: 700 }, isMobile: true, hasTouch: true });
    try {
      assert.equal(await page.locator("#otp").evaluate((el) => getComputedStyle(el).fontSize), "16px");
    } finally { await page.close(); }
  });
});

const SELECTS = render(`<div style={{ padding: 24, display: "grid", gap: 16, width: 320, paddingBottom: 320 }}>
  <B.Field label="Mechanic"><B.NativeSelect id="mech" defaultValue="Theo Park">
    <optgroup label="Wheels"><option>Theo Park</option><option>Owen Hale</option></optgroup>
    <optgroup label="Frames"><option>Lars Okafor</option></optgroup>
  </B.NativeSelect></B.Field>
</div>`);

describe("NativeSelect", () => {
  for (const theme of THEMES) {
    test(`${theme}: a real select drawn as an Input, labelled by its Field, the core chevron at 16 in secondary ink`, async () => {
      const { page, errors } = await fixturePage(browser, SELECTS, { theme, viewport: { width: 1000, height: 600 } });
      try {
        const out = await page.evaluate(() => {
          const select = document.getElementById("mech");
          const glyph = select.parentElement.querySelector(".basalt-native-select-glyph");
          const probe = document.createElement("input");
          probe.className = "basalt-input";
          document.body.append(probe);
          const field = getComputedStyle(probe);
          const s = getComputedStyle(select);
          const result = { tag: select.tagName, label: select.labels?.[0]?.textContent, height: select.getBoundingClientRect().height, fill: s.backgroundColor === field.backgroundColor, edge: s.boxShadow === field.boxShadow, glyph: glyph.getBoundingClientRect().width, hidden: glyph.getAttribute("aria-hidden") };
          probe.remove();
          return result;
        });
        assert.equal(out.tag, "SELECT");
        assert.equal(out.label, "Mechanic");
        assert.equal(Math.round(out.height), 32);
        assert.ok(out.fill && out.edge);
        assert.equal(Math.round(out.glyph), 16);
        assert.equal(out.hidden, "true");
        assert.deepEqual(errors, []);
      } finally { await page.close(); }
    });
  }

  test("Form B where base-select is supported: the open list is Basalt's popup, the check in a start seat, group labels on the options' words", async () => {
    const { page } = await fixturePage(browser, SELECTS, { viewport: { width: 1000, height: 600 } });
    try {
      const supported = await page.evaluate(() => CSS.supports("appearance", "base-select") && matchMedia("(pointer: fine)").matches);
      if (!supported) return;
      await page.click("#mech");
      await page.waitForTimeout(300);
      const client = await page.context().newCDPSession(page);
      try {
        await client.send("DOM.enable");
        const { root } = await client.send("DOM.getDocument", { depth: -1, pierce: true });
        let label;
        const walk = (node) => { if (!label && node.attributes?.includes("-internal-optgroup-label")) label = node; (node.children || []).forEach(walk); (node.shadowRoots || []).forEach(walk); };
        walk(root);
        const box = await client.send("DOM.getBoxModel", { nodeId: label.nodeId });
        const labelLeft = box.model.content[0];
        const out = await page.evaluate(() => {
          const option = document.querySelector("#mech option");
          const range = document.createRange();
          range.selectNodeContents(option);
          const s = getComputedStyle(option);
          return { text: range.getClientRects()[0].left, height: option.getBoundingClientRect().height, ink: s.color, font: s.fontSize };
        });
        assert.ok(Math.abs(labelLeft - out.text) <= 1, `the label starts at ${labelLeft}, the option's words at ${out.text}`);
        assert.equal(out.font, await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--basalt-text-sm-size").trim()));
        const row = await page.evaluate(() => parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--basalt-size-menu-row")));
        assert.equal(Math.round(out.height), row);
      } finally { await client.detach(); }
      await page.hover("#mech option:nth-child(2)");
      const lit = await page.evaluate(() => {
        const options = [...document.querySelectorAll("#mech option")];
        return options.map((o) => getComputedStyle(o).backgroundColor !== "rgba(0, 0, 0, 0)");
      });
      assert.deepEqual(lit, [false, true, false], "one lit row, the pointer's");
    } finally { await page.close(); }
  });
});

test("NativeSelect Form B in forced colours: the row the reset puts out keeps the system's colours and a visible check (Neon's review of #216, blocking 2)", async () => {
  const { page } = await fixturePage(browser, SELECTS, { viewport: { width: 1000, height: 600 } });
  try {
    await page.emulateMedia({ forcedColors: "active" });
    const supported = await page.evaluate(() => CSS.supports("appearance", "base-select") && matchMedia("(pointer: fine)").matches);
    if (!supported) return;
    await page.click("#mech");
    await page.waitForTimeout(300);
    // The pointer rests on the chosen row; then the keys move to the next one, so the pointer's row is the one put out.
    await page.hover("#mech option:nth-child(1)");
    await page.keyboard.press("ArrowDown");
    const out = await page.evaluate(() => {
      const [chosen, next] = document.querySelectorAll("#mech option");
      const probe = (colour) => { const el = document.createElement("span"); el.style.color = colour; document.body.append(el); const value = getComputedStyle(el).color; el.remove(); return value; };
      return {
        input: document.getElementById("mech").getAttribute("data-input"),
        adjust: getComputedStyle(chosen).forcedColorAdjust,
        background: getComputedStyle(chosen).backgroundColor,
        check: getComputedStyle(chosen, "::checkmark").backgroundColor,
        litBackground: getComputedStyle(next).backgroundColor,
        canvasText: probe("CanvasText"),
        highlight: probe("Highlight"),
      };
    });
    assert.equal(out.input, "key");
    assert.equal(out.adjust, "auto", "the put-out row goes back to the system's colours");
    assert.notEqual(out.background, out.highlight);
    assert.equal(out.check, out.canvasText, "its check is CanvasText, never HighlightText on Canvas");
    assert.equal(out.litBackground, out.highlight, "the keys' row is the lit one");
  } finally { await page.close(); }
});

describe("Label", () => {
  test("draws a Field's label (same class and pixels), names its control and says Required after the words, hidden from assistive technology", async () => {
    const { page } = await fixturePage(browser, render(`<div style={{ display: "grid", gap: 16, padding: 24 }}>
      <B.Field label="Bike name" required><B.Input id="a" /></B.Field>
      <div style={{ display: "grid", gap: 6 }}><B.Label htmlFor="b" required>Bike name</B.Label><B.Input id="b" /></div>
    </div>`), { viewport: { width: 800, height: 400 } });
    try {
      const out = await page.evaluate(() => {
        const [field, own] = [document.querySelector(".basalt-field > .basalt-field-label"), document.querySelector("label[for='b']")];
        // The drawn words' width (a range over the label's content), not its box's: in the fixture's grid the bare Label's box stretches to the column.
        const look = (el) => { const s = getComputedStyle(el); const range = document.createRange(); range.selectNodeContents(el); return [s.font, s.color, range.getBoundingClientRect().width.toFixed(1)].join("|"); };
        return { same: look(field) === look(own), name: document.getElementById("b").labels?.[0] === own, mark: own.querySelector(".basalt-field-necessity")?.getAttribute("aria-hidden") };
      });
      assert.ok(out.same);
      assert.ok(out.name);
      assert.equal(out.mark, "true");
    } finally { await page.close(); }
  });
});
