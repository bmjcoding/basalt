// The chat round, PR 2 (Fable's decision, final with its revisions after the final positions): the composer's tray (`queue`), its context band
// (`ComposerContext`, B6) and Send with a file. The tray: an image is a 64px tile (border-box, the rim), any other file a 32px chip (the hairline), one
// wrapping list on one floor, 12 apart both ways; a failed tile is one Retry button; Remove on a tile is a 20px disc whose box is 24 on a fine pointer and
// 44 along the row at touch size (24 past the tile, 20 in; 6 up, 38 down), with a 24px column gap. Written by the builder; not run under the pause
// (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import * as esbuild from "esbuild";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const THEMES = ["dark", "light"];
const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };

// A queue filled through the composer's own input once it is mounted (a pick, as the browser makes one), each file then moved to its planned state. The
// plan is window.__plan: [{ name, kind: "image" | "file", w, h, bytes, state }]. Sends and previews are recorded on window.__sent and window.__preview.
const FIXTURE = (props = "", { dir = "ltr", width = 480 } = {}) => `
const svg = (w, h) => '<svg xmlns="http://www.w3.org/2000/svg" width="' + w + '" height="' + h + '" viewBox="0 0 ' + w + ' ' + h + '"><rect width="' + w + '" height="' + h + '" fill="#777"/></svg>';
const make = (p) => p.kind === "image" ? new File([svg(p.w ?? 120, p.h ?? 80)], p.name, { type: "image/svg+xml" }) : new File(["x".repeat(p.bytes ?? 3900)], p.name, { type: p.type ?? "text/csv" });
window.__sent = [];
window.__preview = [];
window.__retried = [];
function Demo() {
  const [plan] = React.useState(() => (window.__plan ?? []).map((p) => ({ ...p, file: make(p) })));
  const files = React.useRef(null);
  const queue = B.useFileQueue({
    onAdd: (added) => {
      for (const entry of added) {
        const want = plan.find((p) => p.file === entry.file);
        if (want && want.state && want.state !== "attached") queue.update(entry.id, { state: want.state, error: want.error });
      }
    },
  });
  window.__queue = queue;
  React.useEffect(() => {
    if (!plan.length || !files.current) return;
    const transfer = new DataTransfer();
    for (const p of plan) transfer.items.add(p.file);
    files.current.files = transfer.files;
    files.current.dispatchEvent(new Event("change", { bubbles: true }));
  }, []);
  return (
    <div dir="${dir}" style={{ width: ${width}, maxWidth: "100%", padding: 24, boxSizing: "border-box" }}>
      <B.Composer
        id="c"
        label="Message the desk"
        placeholder="Message the desk"
        queue={queue}
        fileInputRef={files}
        actions={<B.IconButton id="attach" icon={B.PlusGlyph} label="Attach files" edge="start" onClick={() => files.current?.click()} />}
        onPreview={(entry, image) => window.__preview.push({ name: entry.file.name, width: image.width, height: image.height })}
        onRetry={(entry) => window.__retried.push(entry.file.name)}
        onSend={(text, carried) => { window.__sent.push({ text, files: carried.map((e) => e.file.name) }); }}
        ${props}
      />
    </div>
  );
}
createRoot(document.getElementById("root")).render(<Demo />);
`;

// fixturePage renders as soon as the bundle runs, so a plan must be on the page before it: a page whose script reads the plan from its own text.
const withPlan = async (plan, props = "", { dir, width, ...options } = {}) => {
  const body = `window.__plan = ${JSON.stringify(plan)};\n${FIXTURE(props, { dir, width })}`;
  const { page, errors } = await fixturePage(browser, body, { ...DESKTOP, ...options });
  if (options.isMobile) await page.evaluate(() => { const meta = document.createElement("meta"); meta.name = "viewport"; meta.content = "width=device-width, initial-scale=1"; document.head.append(meta); });
  if (plan.length) await page.waitForFunction((n) => document.querySelectorAll("#c .basalt-composer-tray > li").length === n, plan.length);
  await page.waitForFunction(() => Array.from(document.querySelectorAll("#c .basalt-composer-tile-image")).every((img) => img.complete));
  await settle(page);
  return { page, errors };
};

const FULL = [
  { name: "ready.png", kind: "image", w: 300, h: 150 },
  { name: "sending.png", kind: "image", state: "sending" },
  { name: "failed.png", kind: "image", state: "failed", error: "the connection dropped" },
  { name: "tide-table.csv", kind: "file" },
  { name: "checklist.pdf", kind: "file", type: "application/pdf", state: "failed", error: "the connection dropped" },
];
const TILES = (n) => Array.from({ length: n }, (_, i) => ({ name: `photo-${i + 1}.png`, kind: "image", state: i === 2 ? "failed" : undefined }));

const colour = (page, css) => page.evaluate((v) => { const i = document.createElement("i"); i.style.color = v; document.body.append(i); const out = getComputedStyle(i).color; i.remove(); return out; }, css);
const rect = (r) => ({ left: r.left, right: r.right, top: r.top, bottom: r.bottom, width: r.width, height: r.height });
const overlaps = (a, b) => a.left < b.right - 0.5 && b.left < a.right - 0.5 && a.top < b.bottom - 0.5 && b.top < a.bottom - 0.5;

/** Every tray item's box, each tile's Remove box and its disc, and the frame's padding box. */
const geometry = (page) => page.evaluate(() => {
  const r = (el) => { const b = el.getBoundingClientRect(); return { left: b.left, right: b.right, top: b.top, bottom: b.bottom, width: b.width, height: b.height }; };
  const frame = document.getElementById("c");
  const f = r(frame);
  const items = Array.from(frame.querySelectorAll(".basalt-composer-tray > li")).map((li) => ({
    tile: li.classList.contains("basalt-composer-tile"),
    box: r(li),
    remove: li.querySelector(".basalt-composer-tile-remove") ? r(li.querySelector(".basalt-composer-tile-remove")) : null,
    disc: li.querySelector(".basalt-composer-tile-disc") ? r(li.querySelector(".basalt-composer-tile-disc")) : null,
  }));
  return { frame: f, items };
});

describe("chat PR 2: the composer's tray", () => {
  for (const theme of THEMES) {
    test(`${theme}: a tile is 64 by 64, border-box, radius 8, the rim; the tray is space-2-5 above the text, its items on one floor`, async () => {
      // Wide enough that the five items stand in one row, so "one floor" is the row's.
      const { page, errors } = await withPlan(FULL, "", { theme, width: 960 });
      const r = await page.evaluate(() => {
        const tile = document.querySelector("#c .basalt-composer-tile");
        const face = tile.querySelector(".basalt-composer-tile-face");
        const s = getComputedStyle(face);
        const tray = document.querySelector("#c .basalt-composer-tray").getBoundingClientRect();
        const text = document.querySelector("#c .basalt-composer-field").getBoundingClientRect();
        const bottoms = Array.from(document.querySelectorAll("#c .basalt-composer-tray > li")).map((li) => Math.round(li.getBoundingClientRect().bottom));
        return { tile: [tile.getBoundingClientRect().width, tile.getBoundingClientRect().height], face: [face.getBoundingClientRect().width, face.getBoundingClientRect().height], sizing: s.boxSizing, radius: s.borderTopLeftRadius, side: s.borderLeftColor, top: s.borderTopColor, width: s.borderTopWidth, gap: text.top - tray.bottom, bottoms };
      });
      assert.deepEqual(r.tile, [64, 64]);
      assert.deepEqual(r.face, [64, 64], "the face is the tile, its edge inside the 64 (border-box)");
      assert.equal(r.sizing, "border-box");
      assert.equal(r.radius, "8px");
      assert.equal(r.width, "1px");
      assert.equal(r.side, await colour(page, "var(--basalt-border-rim)"), "the rim on its sides");
      assert.equal(r.top, await colour(page, "var(--basalt-border-rim-top)"), "the rim's top");
      assert.equal(Math.round(r.gap), 10, "space-2-5 from the tray to the text");
      assert.equal(new Set(r.bottoms).size, 1, `every item stands on one floor (${r.bottoms})`);
      assert.deepEqual(errors, []);
    });

    test(`${theme}: a chip and the disc compute the hairline; a failed tile and chip the 45% danger mix over the frame's fill`, async () => {
      const { page } = await withPlan(FULL, "", { theme });
      const hairline = await colour(page, "var(--basalt-border-hairline)");
      const mix = await colour(page, "color-mix(in srgb, var(--basalt-status-danger) 45%, var(--basalt-surface-raised))");
      const r = await page.evaluate(() => {
        const chip = document.querySelector('#c .basalt-composer-chip[data-state="attached"]');
        const failedChip = document.querySelector('#c .basalt-composer-chip[data-state="failed"]');
        const disc = document.querySelector("#c .basalt-composer-tile-disc");
        const failedTile = document.querySelector('#c .basalt-composer-tile[data-state="failed"] .basalt-composer-tile-face');
        return { chip: getComputedStyle(chip).boxShadow, chipH: chip.getBoundingClientRect().height, chipRadius: getComputedStyle(chip).borderTopLeftRadius, failedChip: getComputedStyle(failedChip).boxShadow, disc: getComputedStyle(disc).borderTopColor, discSize: [disc.getBoundingClientRect().width, disc.getBoundingClientRect().height], failedTile: getComputedStyle(failedTile).borderTopColor };
      });
      assert.ok(r.chip.includes(hairline) && /inset/.test(r.chip), `the chip's hairline (${r.chip})`);
      assert.equal(Math.round(r.chipH), 32);
      assert.equal(r.chipRadius, "6px");
      assert.equal(r.disc, hairline, "the disc's hairline");
      assert.deepEqual(r.discSize, [20, 20]);
      assert.ok(r.failedChip.includes(mix), `the failed chip's edge is the mix (${r.failedChip})`);
      assert.equal(r.failedTile, mix, "the failed tile's edge is the mix");
    });
  }

  test("items are 12 apart both ways on a fine pointer; Remove's box is 24, centred on a 20px disc 6px outside the tile's top end corner", async () => {
    const { page } = await withPlan(TILES(9), "", { width: 400 });
    const g = await geometry(page);
    const rows = [...new Set(g.items.map((i) => Math.round(i.box.top)))];
    assert.ok(rows.length >= 2, "the tiles wrap");
    const first = g.items.filter((i) => Math.round(i.box.top) === rows[0]);
    assert.equal(Math.round(first[1].box.left - first[0].box.right), 12, "column gap space-3");
    const second = g.items.find((i) => Math.round(i.box.top) === rows[1]);
    assert.equal(Math.round(second.box.top - first[0].box.bottom), 12, "row gap space-3");
    for (const { box, remove, disc } of g.items) {
      assert.equal(Math.round(disc.right - box.right), 6, "the disc 6 past the end edge");
      assert.equal(Math.round(box.top - disc.top), 6, "the disc 6 above the top edge");
      assert.deepEqual([Math.round(remove.width), Math.round(remove.height)], [24, 24], "its box is 24 on a fine pointer");
      assert.equal(Math.round((remove.left + remove.right) / 2), Math.round((disc.left + disc.right) / 2));
      assert.equal(Math.round((remove.top + remove.bottom) / 2), Math.round((disc.top + disc.bottom) / 2));
    }
  });

  for (const dir of ["ltr", "rtl"]) {
    test(`${dir}: two wrapped rows at touch size: Remove's 44px box lies along the row (24 out, 20 in; 6 up, 38 down), meets no other item, no row above and no edge of the frame; each tile keeps a 44 by 64 band`, async () => {
      const { page, errors } = await withPlan(TILES(5), "", { ...PHONE, dir, width: 390 });
      const g = await geometry(page);
      const rows = [...new Set(g.items.map((i) => Math.round(i.box.top)))];
      assert.equal(rows.length, 2, `two rows (${rows})`);
      const inner = { left: g.frame.left + 1, right: g.frame.right - 1, top: g.frame.top + 1, bottom: g.frame.bottom - 1 };
      const rtl = dir === "rtl";
      for (const [at, item] of g.items.entries()) {
        const { box, remove } = item;
        assert.deepEqual([Math.round(remove.width), Math.round(remove.height)], [44, 44], "a 44 by 44 box");
        const out = rtl ? box.left - remove.left : remove.right - box.right;
        const inward = rtl ? remove.right - box.left : box.right - remove.left;
        assert.equal(Math.round(out), 24, "24 past the tile's end edge");
        assert.equal(Math.round(inward), 20, "20 inside it");
        assert.equal(Math.round(box.top - remove.top), 6, "6 above the top edge");
        assert.equal(Math.round(remove.bottom - box.top), 38, "38 below it");
        for (const [other, neighbour] of g.items.entries()) if (other !== at) assert.ok(!overlaps(remove, neighbour.box), `item ${at}'s Remove meets item ${other}`);
        for (const [other, neighbour] of g.items.entries()) if (other !== at && neighbour.remove) assert.ok(!overlaps(remove, neighbour.remove), `item ${at}'s Remove box meets item ${other}'s`);
        assert.ok(remove.left >= inner.left && remove.right <= inner.right && remove.top >= inner.top, `item ${at}'s Remove stays inside the frame's edge`);
        // The band at the tile's start side, 44 wide and 64 tall, clear of Remove.
        const band = rtl ? { left: box.right - 44, right: box.right, top: box.top, bottom: box.bottom } : { left: box.left, right: box.left + 44, top: box.top, bottom: box.bottom };
        assert.ok(!overlaps(band, remove), `item ${at} keeps its 44 by 64 band`);
      }
      const first = g.items.filter((i) => Math.round(i.box.top) === rows[0]);
      assert.equal(Math.round(rtl ? first[0].box.left - first[1].box.right : first[1].box.left - first[0].box.right), 24, "the column gap is space-6 at touch size");
      const second = g.items.find((i) => Math.round(i.box.top) === rows[1]);
      assert.equal(Math.round(second.box.top - first[0].box.bottom), 12, "the row gap stays space-3");
      assert.deepEqual(errors, []);
    });
  }

  for (const [name, options] of [["a fine pointer", {}], ["touch size", PHONE]]) {
    test(`${name}: Remove's focus ring is the disc's and crosses no neighbour`, async () => {
      const { page } = await withPlan(TILES(6), "", { ...options, width: options.isMobile ? 390 : 400 });
      const items = await page.locator("#c .basalt-composer-tile-remove").count();
      for (let i = 0; i < items; i++) {
        await page.locator("#c .basalt-composer-tile-remove").nth(i).focus();
        await page.keyboard.press("Shift");
        const r = await page.evaluate((at) => {
          const remove = document.querySelectorAll("#c .basalt-composer-tile-remove")[at];
          const disc = remove.querySelector(".basalt-composer-tile-disc");
          const d = getComputedStyle(disc);
          const b = disc.getBoundingClientRect();
          const reach = parseFloat(d.outlineOffset) + parseFloat(d.outlineWidth);
          const ring = { left: b.left - reach, right: b.right + reach, top: b.top - reach, bottom: b.bottom + reach };
          const own = remove.closest("li");
          const others = Array.from(document.querySelectorAll("#c .basalt-composer-tray > li")).filter((li) => li !== own).map((li) => { const o = li.getBoundingClientRect(); return { left: o.left, right: o.right, top: o.top, bottom: o.bottom }; });
          return { ring, others, outline: d.outlineStyle, own: getComputedStyle(remove).outlineStyle };
        }, i);
        assert.equal(r.outline, "solid", "the disc draws the ring");
        assert.equal(r.own, "none", "the box draws none");
        for (const other of r.others) assert.ok(!overlaps(r.ring, other), `Remove ${i}'s ring crosses a neighbour`);
      }
    });
  }

  test("a failed tile is one button, named “Retry {name}: Not sent”; Retry calls onRetry and focus goes to that tile's Remove", async () => {
    const { page } = await withPlan(FULL);
    const tile = page.locator('#c .basalt-composer-tile[data-state="failed"]');
    const buttons = await tile.locator("button").evaluateAll((all) => all.map((b) => b.getAttribute("aria-label")));
    assert.deepEqual(buttons, ["Retry failed.png: Not sent", "Remove failed.png"], "the face is Retry, and Remove beside it: no second Retry");
    await tile.locator(".basalt-composer-tile-face").click();
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.__retried), ["failed.png"]);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Remove failed.png");
    assert.equal(await page.locator('#c [data-file-id] .basalt-composer-tile-face').nth(2).evaluate((el) => el.tagName), "SPAN", "waiting again, the tile is no button");
  });

  test("a failed chip's Retry is a ghost xs IconButton, the clockwise arrow (R1), its word in a tooltip, as Remove's is; Retry focuses the chip's Remove", async () => {
    const { page } = await withPlan(FULL);
    const chip = page.locator('#c .basalt-composer-chip[data-state="failed"]');
    await page.keyboard.press("Shift");
    for (const [name, word] of [["Retry checklist.pdf", "Retry"], ["Remove checklist.pdf", "Remove"]]) {
      await chip.getByRole("button", { name }).focus();
      await page.waitForSelector(".basalt-tooltip");
      assert.equal(await page.locator(".basalt-tooltip").first().textContent(), word, `${name}'s tooltip`);
      await page.keyboard.press("Escape");
      // Its exit runs before it leaves the page: wait it out, or the next read can find this tooltip still leaving.
      await page.waitForFunction(() => !document.querySelector(".basalt-tooltip"));
    }
    await chip.getByRole("button", { name: "Retry checklist.pdf" }).click();
    await settle(page);
    assert.equal(await page.evaluate(() => document.activeElement?.getAttribute("aria-label")), "Remove checklist.pdf");
    assert.deepEqual(await page.evaluate(() => window.__retried), ["checklist.pdf"]);
  });

  test("focus after Remove: the next item's Remove, else the previous one's, else the composer's first action", async () => {
    const plan = [{ name: "a.png", kind: "image" }, { name: "b.csv", kind: "file" }, { name: "c.png", kind: "image" }];
    const { page } = await withPlan(plan);
    const label = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.id);
    await page.getByRole("button", { name: "Remove a.png" }).click();
    await settle(page);
    assert.equal(await label(), "Remove b.csv", "the next item's");
    await page.getByRole("button", { name: "Remove c.png" }).click();
    await settle(page);
    assert.equal(await label(), "Remove b.csv", "the previous item's");
    await page.getByRole("button", { name: "Remove b.csv" }).click();
    await settle(page);
    assert.equal(await label(), "Attach files", "the composer's first action");
    assert.equal(await page.locator("#c .basalt-composer-tray").count(), 0, "an empty set draws no tray");
  });

  test("Send is enabled by a file that has not failed, with no text, and sends the text and those files; a failed file alone enables nothing", async () => {
    let { page } = await withPlan([{ name: "a.png", kind: "image" }, { name: "b.png", kind: "image", state: "failed" }]);
    const send = page.locator("#c .basalt-composer-send");
    assert.equal(await send.isDisabled(), false, "enabled with a file and no text");
    await send.click();
    await settle(page);
    assert.deepEqual(await page.evaluate(() => window.__sent), [{ text: "", files: ["a.png"] }], "the text and every file that has not failed");
    await page.locator("#c .basalt-composer-field").focus();
    await page.keyboard.press("Enter");
    await settle(page);
    assert.equal((await page.evaluate(() => window.__sent)).length, 2, "Enter sends a message of files alone too");
    ({ page } = await withPlan([{ name: "b.png", kind: "image", state: "failed" }]));
    assert.equal(await page.locator("#c .basalt-composer-send").isDisabled(), true, "a failed file alone is not a message");
  });

  test("a pasted image joins the queue with its own size: the viewer is given the image's width and height, never a fixed one", async () => {
    const { page } = await withPlan([]);
    await page.locator("#c .basalt-composer-field").focus();
    const prevented = await page.evaluate(() => {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="317" height="123" viewBox="0 0 317 123"><rect width="317" height="123" fill="#777"/></svg>';
      const transfer = new DataTransfer();
      transfer.items.add(new File([svg], "image.svg", { type: "image/svg+xml" }));
      const event = new ClipboardEvent("paste", { clipboardData: transfer, bubbles: true, cancelable: true });
      document.querySelector("#c .basalt-composer-field").dispatchEvent(event);
      return event.defaultPrevented;
    });
    assert.equal(prevented, true, "the paste is the tray's, not the text's");
    await page.waitForFunction(() => document.querySelector("#c .basalt-composer-tile-image")?.complete);
    await page.waitForFunction(() => document.querySelector("#c button.basalt-composer-tile-face"));
    await page.locator("#c button.basalt-composer-tile-face").click();
    assert.deepEqual(await page.evaluate(() => window.__preview), [{ name: "image.svg", width: 317, height: 123 }]);
    assert.equal(await page.locator("#c .basalt-composer-field").inputValue(), "", "no text was pasted");
  });

  test("the queue's state words are the queue's: Waiting, Sending, Not sent; a chip shows its size and kind", async () => {
    const plan = [{ name: "a.csv", kind: "file", state: "waiting" }, { name: "b.csv", kind: "file", state: "sending" }, { name: "c.pdf", kind: "file", type: "application/pdf", state: "failed" }, { name: "d.csv", kind: "file", bytes: 3900 }];
    const { page } = await withPlan(plan);
    const metas = await page.locator("#c .basalt-composer-chip-meta").evaluateAll((all) => all.map((m) => m.textContent));
    assert.equal(await page.locator("#c .basalt-composer-chip-meta > bdi").count(), 4 + 4 + 3, "size, kind and state are each a bdi");
    assert.match(metas[0], /Waiting$/);
    assert.match(metas[1], /Sending$/);
    assert.match(metas[2], /Not sent$/);
    assert.match(metas[3], /^3\.9\s?kB, CSV$/, "size, then kind (the dot is read as a comma); formatFileSize writes kB");
    assert.equal(await page.locator("#c .basalt-composer-tray").getAttribute("aria-label"), "Attached files");
    for (const t of ["a.csv", "b.csv", "c.pdf", "d.csv"]) assert.equal(await page.locator(`#c .basalt-composer-chip bdi:text-is("${t}")`).count(), 1, `${t}'s name is a bdi`);
  });

  test("at touch size a chip is 44 tall with radius 8, its Retry and Remove 44 by 44 inside it", async () => {
    const { page } = await withPlan(FULL, "", { ...PHONE, width: 390 });
    const r = await page.evaluate(() => {
      const chip = document.querySelector('#c .basalt-composer-chip[data-state="failed"]');
      const c = chip.getBoundingClientRect();
      const buttons = Array.from(chip.querySelectorAll(".basalt-button")).map((b) => { const x = b.getBoundingClientRect(); return { w: x.width, h: x.height, inside: x.top >= c.top - 0.5 && x.bottom <= c.bottom + 0.5 && x.left >= c.left - 0.5 && x.right <= c.right + 0.5 }; });
      return { h: c.height, radius: getComputedStyle(chip).borderTopLeftRadius, buttons };
    });
    assert.equal(Math.round(r.h), 44);
    assert.equal(r.radius, "8px");
    assert.equal(r.buttons.length, 2);
    for (const b of r.buttons) {
      assert.deepEqual([Math.round(b.w), Math.round(b.h)], [44, 44]);
      assert.ok(b.inside, "inside the chip");
    }
  });

  for (const theme of THEMES) {
    test(`${theme}: take A′'s one edge holds with a tray: the frame's edge, the text bare, the ring the frame's`, async () => {
      const { page } = await withPlan(FULL, "", { theme });
      const edge = await colour(page, "var(--basalt-border-field)");
      await page.locator("#c .basalt-composer-field").focus();
      await settle(page);
      const r = await page.evaluate(() => {
        const frame = document.getElementById("c");
        const text = frame.querySelector(".basalt-composer-field");
        const f = getComputedStyle(frame);
        const t = getComputedStyle(text);
        return { shadow: f.boxShadow, outline: f.outlineStyle, textShadow: t.boxShadow, textBorder: t.borderTopWidth, textOutline: t.outlineStyle, textBg: t.backgroundColor };
      });
      assert.ok(r.shadow.includes(edge), `the frame keeps its edge (${r.shadow})`);
      assert.equal(r.outline, "solid", "the ring is the frame's");
      assert.equal(r.textShadow, "none");
      assert.equal(r.textBorder, "0px");
      assert.equal(r.textOutline, "none");
      assert.equal(r.textBg, "rgba(0, 0, 0, 0)");
    });
  }

  test("forced colours: the tile, the disc and the chip draw a real CanvasText edge", async () => {
    const { page } = await withPlan(FULL, "", { forcedColors: "active" });
    const r = await page.evaluate(() => {
      const face = getComputedStyle(document.querySelector("#c .basalt-composer-tile-face"));
      const disc = getComputedStyle(document.querySelector("#c .basalt-composer-tile-disc"));
      const chip = getComputedStyle(document.querySelector("#c .basalt-composer-chip"));
      return { face: face.borderTopStyle, disc: disc.borderTopStyle, chip: chip.outlineStyle };
    });
    assert.deepEqual(r, { face: "solid", disc: "solid", chip: "solid" });
    const icon = await page.locator('#c .basalt-composer-tile[data-state="failed"] .basalt-composer-tile-chip .basalt-icon').evaluate((el) => getComputedStyle(el).color);
    assert.equal(icon, await colour(page, "ButtonText"), "the failed tile's XCircle is in system ink (the Retry button's)");
  });
});

describe("chat PR 2: the context band (B6)", () => {
  const EDITING = `context={<B.ComposerContext id="band" icon={B.EditGlyph} title="Editing message" time="8:16 AM" dateTime="2026-11-29T08:16" onCancel={() => { window.__cancelled = (window.__cancelled ?? 0) + 1; }} />} sendLabel="Save" defaultValue="Holding the north gate open."`;

  for (const theme of THEMES) {
    test(`${theme}: one line across the frame's top, 36 tall, a divider under it and the frame's 12 to the text; no fill, no rim`, async () => {
      const { page, errors } = await withPlan([], EDITING, { theme });
      const divider = await colour(page, "var(--basalt-border-divider)");
      const r = await page.evaluate(() => {
        const frame = document.getElementById("c").getBoundingClientRect();
        const band = document.getElementById("band");
        const b = band.getBoundingClientRect();
        const s = getComputedStyle(band);
        const text = document.querySelector("#c .basalt-composer-field").getBoundingClientRect();
        return { top: b.top - frame.top, left: b.left - frame.left, right: frame.right - b.right, height: b.height, border: s.borderBottomWidth, bg: s.backgroundColor, shadow: s.boxShadow, gap: text.top - b.bottom, lines: Math.round(band.querySelector(".basalt-composer-context-head").getBoundingClientRect().height) };
      });
      assert.deepEqual([Math.round(r.top), Math.round(r.left), Math.round(r.right)], [0, 0, 0], "across the frame's top, edge to edge");
      assert.equal(Math.round(r.height), 36);
      // The divider is an inset edge at the band's bottom (so a 44px Cancel keeps the band at exactly 44 on touch), and nothing else is drawn.
      assert.ok(r.shadow.includes(divider) && /inset/.test(r.shadow) && /-1px/.test(r.shadow), `the divider, inset at the bottom (${r.shadow})`);
      assert.equal(r.border, "0px", "no border: the divider is the inset edge");
      assert.equal(r.bg, "rgba(0, 0, 0, 0)", "no fill");
      assert.equal(Math.round(r.gap), 12, "the frame's 12 from the divider to the text");
      assert.equal(r.lines, 16, "the title and time on one line");
      assert.deepEqual(errors, []);
    });
  }

  test("at touch size the band is exactly 44 tall, Cancel hangs by its inset so its word is on the frame's content line, and forced colours keep 44", async () => {
    const { page } = await withPlan([], EDITING, { ...PHONE, width: 390 });
    const r = await page.evaluate(() => {
      const band = document.getElementById("band").getBoundingClientRect();
      const frame = document.getElementById("c").getBoundingClientRect();
      const cancel = document.querySelector("#band .basalt-button");
      const range = document.createRange();
      range.selectNodeContents(cancel);
      const words = range.getBoundingClientRect();
      return { height: band.height, end: frame.right - words.right, cancelH: cancel.getBoundingClientRect().height };
    });
    assert.equal(r.height, 44, "exactly 44");
    assert.equal(Math.round(r.cancelH), 44, "Cancel keeps its 44");
    assert.equal(Math.round(r.end), 12, "Cancel's word 12 from the frame's end edge, as the glyph is from its start");
    const forced = await withPlan([], EDITING, { ...PHONE, width: 390, forcedColors: "active" });
    assert.equal(await forced.page.locator("#band").evaluate((el) => el.getBoundingClientRect().height), 44, "forced colours: a real border, still 44");
  });

  test("on a pointer Cancel does not hang: its Esc chip is the band's last thing, space-1 after the button, and Cancel's ring is at +2", async () => {
    const { page } = await withPlan([], EDITING);
    await page.keyboard.press("Shift");
    const r = await page.evaluate(() => {
      const cancel = document.querySelector("#band .basalt-button");
      const chip = document.querySelector("#band [data-shortcut]");
      return { margin: getComputedStyle(cancel).marginInlineEnd, gap: chip.getBoundingClientRect().left - cancel.getBoundingClientRect().right };
    });
    assert.equal(r.margin, "0px");
    assert.equal(Math.round(r.gap), 4);
    await page.locator("#band .basalt-button").focus();
    assert.equal(await page.locator("#band .basalt-button").evaluate((el) => getComputedStyle(el).outlineOffset), "2px");
  });

  test("Esc in the text inside a Dialog cancels the edit and leaves the Dialog open", async () => {
    const body = `
function Demo() {
  const [editing, setEditing] = React.useState(true);
  return (
    <B.Dialog defaultOpen>
      <B.DialogContent>
        <B.DialogTitle>Reply</B.DialogTitle>
        <B.Composer id="c" label="Message" defaultValue="Hello" onSend={() => {}}
          context={editing ? <B.ComposerContext id="band" title="Editing message" onCancel={() => setEditing(false)} /> : undefined} />
      </B.DialogContent>
    </B.Dialog>
  );
}
createRoot(document.getElementById("root")).render(<Demo />);`;
    const { page } = await fixturePage(browser, body, DESKTOP);
    await page.locator("#c .basalt-composer-field").focus();
    await page.keyboard.press("Escape");
    await settle(page);
    assert.equal(await page.locator("#band").count(), 0, "the edit ended");
    assert.equal(await page.locator(".basalt-dialog").count(), 1, "the dialog is still open");
    await page.keyboard.press("Escape");
    await settle(page);
    assert.equal(await page.locator(".basalt-dialog").count(), 0, "with no edit open, Esc is the dialog's");
  });

  test("Cancel carries its Esc chip (data-shortcut) and aria-keyshortcuts; Esc in the text cancels, once, and keeps focus there", async () => {
    const { page } = await withPlan([], EDITING);
    const cancel = page.locator("#band").getByRole("button", { name: "Cancel" });
    assert.equal(await cancel.getAttribute("aria-keyshortcuts"), "Escape");
    assert.equal(await page.locator("#band [data-shortcut]").count(), 1, "the Esc chip");
    await page.locator("#c .basalt-composer-field").focus();
    await page.keyboard.press("Escape");
    assert.equal(await page.evaluate(() => window.__cancelled), 1);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-composer-field")), true);
    await cancel.click();
    assert.equal(await page.evaluate(() => window.__cancelled), 2);
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-composer-field")), true, "after Cancel, focus goes back to the text");
  });

  test("the band's title and time describe the text; the time is a bdi in a time element", async () => {
    const { page } = await withPlan([], EDITING);
    const described = await page.evaluate(() => {
      const ids = document.querySelector("#c .basalt-composer-field").getAttribute("aria-describedby")?.split(" ") ?? [];
      return ids.map((id) => document.getElementById(id)?.textContent).join(" ");
    });
    assert.match(described, /Editing message\s*8:16 AM/);
    assert.equal(await page.locator('#band time[datetime="2026-11-29T08:16"] bdi').count(), 1);
  });
});

describe("Astra's red team of #196", () => {
  // 1. The context band's id joins the Field's hint or error, and a caller's own description, on the text; it never replaces them.
  for (const [what, field, words] of [
    ["a hint", `label="Reply" description="Say what changed."`, "Say what changed."],
    ["a visible error", `label="Reply" invalid error="A reply is required."`, "A reply is required."],
  ]) {
    test(`an edit opened in a Field with ${what}: the text is described by the Field's message, the caller's own description and the band`, async () => {
      const body = `
function Demo() {
  return (
    <>
      <p id="mine">Visible to the whole team.</p>
      <B.Field ${field}>
        <B.Composer id="c" label="Reply" defaultValue="Holding the gate." onSend={() => {}} textareaProps={{ "aria-describedby": "mine" }}
          context={<B.ComposerContext id="band" icon={B.EditGlyph} title="Editing message" time="8:16 AM" onCancel={() => {}} />} />
      </B.Field>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Demo />);`;
      const { page, errors } = await fixturePage(browser, body, DESKTOP);
      await settle(page);
      const said = await page.evaluate(() => {
        const ids = (document.querySelector("#c .basalt-composer-field").getAttribute("aria-describedby") ?? "").split(/\s+/).filter(Boolean);
        return { ids, words: ids.map((id) => document.getElementById(id)?.textContent ?? "") };
      });
      assert.ok(said.words.some((w) => w.includes(words)), `the Field's message is kept (${JSON.stringify(said.words)})`);
      assert.ok(said.ids.includes("mine"), "the caller's own description is kept");
      assert.ok(said.words.some((w) => /Editing message/.test(w)), "the band describes the text");
      assert.equal(new Set(said.ids).size, said.ids.length, "each id once");
      assert.deepEqual(errors, []);
    });
  }

  // 2. Send's tooltip, which loads on demand (the rail's tooltip module), reads the app's TooltipProvider: its delay and its group.
  test("under TooltipProvider delay={0}, Send's tooltip opens at once on hover, as a static tooltip beside it does", async () => {
    const body = `createRoot(document.getElementById("root")).render(<B.TooltipProvider delay={0}><div style={{ width: 480, padding: 48 }}><B.Tooltip content="Format"><B.Button id="format">Format</B.Button></B.Tooltip><B.Composer id="c" label="Message" defaultValue="Lines fast." onSend={() => {}} /></div></B.TooltipProvider>);`;
    const { page } = await fixturePage(browser, body, DESKTOP);
    await settle(page);
    // The tooltip's module loads once the composer has mounted (a microtask in this bundle); settle has waited two frames for it.
    await page.mouse.move(0, 0);
    await page.locator("#c .basalt-composer-send").hover();
    // The default delay is 600ms: with the provider's 0 the tooltip is up well inside it.
    await page.waitForSelector(".basalt-tooltip", { timeout: 250 });
    assert.match(await page.locator(".basalt-tooltip").textContent(), /^Send/);
  });

  test("Send's tooltip joins the provider's group: moving from an open tooltip to Send opens Send's at once", async () => {
    const body = `createRoot(document.getElementById("root")).render(<B.TooltipProvider delay={400}><div style={{ width: 480, padding: 48 }}><B.Tooltip content="Format"><B.Button id="format">Format</B.Button></B.Tooltip><B.Composer id="c" label="Message" defaultValue="Lines fast." onSend={() => {}} /></div></B.TooltipProvider>);`;
    const { page } = await fixturePage(browser, body, DESKTOP);
    await settle(page);
    await page.locator("#format").hover();
    await page.waitForSelector(".basalt-tooltip");
    await page.waitForTimeout(100);
    await page.locator("#c .basalt-composer-send").hover();
    // Within the group's timeout the next trigger opens with no delay: well under the provider's 400.
    await page.waitForFunction(() => [...document.querySelectorAll(".basalt-tooltip")].some((t) => /^Send/.test(t.textContent ?? "")), undefined, { timeout: 200 });
  });

  test("FileRows' Retry, from the same on-demand module, reads the provider's delay too", async () => {
    const body = `
function Demo() {
  const queue = B.useFileQueue({ initialState: "waiting" });
  // FileDrop's input is the drop's own element (its id), and it is not in the page at this first effect: pick once it is.
  React.useEffect(() => {
    let frame = 0;
    const pick = () => {
      const input = document.querySelector("input#drop[type=file]");
      if (!input) { frame = requestAnimationFrame(pick); return; }
      const transfer = new DataTransfer();
      transfer.items.add(new File(["x"], "plan.pdf", { type: "application/pdf" }));
      input.files = transfer.files;
      input.dispatchEvent(new Event("change", { bubbles: true }));
    };
    pick();
    return () => cancelAnimationFrame(frame);
  }, []);
  React.useEffect(() => { const e = queue.entries[0]; if (e && e.state === "waiting") queue.update(e.id, { state: "failed", error: "the connection dropped" }); }, [queue]);
  return (
    <B.TooltipProvider delay={0}>
      <B.Field label="Plans" description="PDF only."><B.FileDrop id="drop" queue={queue} /></B.Field>
      <B.FileRows queue={queue} label="Plans" onRetry={() => {}} />
    </B.TooltipProvider>
  );
}
createRoot(document.getElementById("root")).render(<Demo />);`;
    const { page } = await fixturePage(browser, body, DESKTOP);
    await page.waitForSelector('[data-state="failed"]');
    await settle(page);
    await page.getByRole("button", { name: /^Retry plan\.pdf/ }).hover();
    await page.waitForSelector(".basalt-tooltip", { timeout: 250 });
  });

  // 3. A failed image with no Retry handler: "Not sent" is never cut, at the default spacing and under WCAG 1.4.12's.
  for (const [what, css] of [["the default spacing", ""], ["WCAG 1.4.12 text spacing", "* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }"]]) {
    test(`a failed image with no Retry: its "Not sent" is whole inside the tile at ${what}`, async () => {
      const body = `
function Demo() {
  const files = React.useRef(null);
  const queue = B.useFileQueue({ onAdd: (added) => { for (const e of added) queue.update(e.id, { state: "failed" }); } });
  React.useEffect(() => {
    const transfer = new DataTransfer();
    transfer.items.add(new File(['<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"><rect width="80" height="80" fill="#777"/></svg>'], "meter.png", { type: "image/svg+xml" }));
    files.current.files = transfer.files;
    files.current.dispatchEvent(new Event("change", { bubbles: true }));
  }, []);
  return <div style={{ width: 480, padding: 24 }}><B.Composer id="c" label="Message" queue={queue} fileInputRef={files} onSend={() => {}} /></div>;
}
createRoot(document.getElementById("root")).render(<Demo />);`;
      const { page } = await fixturePage(browser, body, DESKTOP);
      if (css) await page.addStyleTag({ content: css });
      await page.waitForSelector('#c .basalt-composer-tile[data-state="failed"] .basalt-composer-tile-chip');
      await settle(page);
      const r = await page.evaluate(() => {
        const face = document.querySelector('#c .basalt-composer-tile[data-state="failed"] .basalt-composer-tile-face');
        const chip = face.querySelector(".basalt-composer-tile-chip");
        const words = chip.querySelector("span");
        const range = document.createRange();
        range.selectNodeContents(words);
        const f = face.getBoundingClientRect();
        const c = chip.getBoundingClientRect();
        const w = range.getBoundingClientRect();
        return { button: face.tagName, text: words.textContent, face: [f.left, f.top, f.right, f.bottom], chip: [c.left, c.top, c.right, c.bottom], words: [w.left, w.top, w.right, w.bottom], spill: words.scrollWidth - words.clientWidth };
      });
      assert.equal(r.button, "SPAN", "no Retry handler: the tile is no button");
      assert.equal(r.text, "Not sent");
      const inside = (a, b) => a[0] >= b[0] - 0.5 && a[1] >= b[1] - 0.5 && a[2] <= b[2] + 0.5 && a[3] <= b[3] + 0.5;
      assert.ok(inside(r.words, r.chip), `the words are inside the chip (${r.words} in ${r.chip})`);
      assert.ok(inside(r.chip, r.face), `the chip is inside the tile (${r.chip} in ${r.face})`);
      assert.ok(r.spill <= 0, "no word overflows its line");
    });
  }
});

describe("chat PR 2: the composer's own ref", () => {
  test("a ref given to Composer reaches its frame", async () => {
    const body = `
function Demo() {
  const ref = React.useRef(null);
  React.useEffect(() => { window.__frame = ref.current?.id; }, []);
  return <B.Composer ref={ref} id="c" label="Message" onSend={() => {}} />;
}
createRoot(document.getElementById("root")).render(<Demo />);`;
    const { page } = await fixturePage(browser, body, DESKTOP);
    await settle(page);
    assert.equal(await page.evaluate(() => window.__frame), "c");
  });
});

describe("chat PR 2: sizes", () => {
  test("dist/composer-tray.js, which bundles Phosphor's icons, carries Phosphor's MIT notice as a legal comment", async () => {
    const { readFileSync } = await import("node:fs");
    const { join } = await import("node:path");
    const code = readFileSync(join(pkg, "dist", "composer-tray.js"), "utf8");
    assert.match(code, /^"use client";\n\/\*! Bundles icons from @phosphor-icons\/react\./);
    assert.match(code, /MIT License/);
    assert.match(code, /Permission is hereby granted/);
  });

  test("a composer with no queue loads no tray: the tray is its own chunk", async () => {
    const result = await esbuild.build({
      stdin: { contents: `import { Composer } from "./dist/index.js"; console.log(Composer);`, resolveDir: pkg, loader: "js" },
      bundle: true, minify: true, format: "esm", write: false, external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
      plugins: [{ name: "on-demand", setup(build) { build.onResolve({ filter: /.*/ }, (args) => (args.kind === "dynamic-import" ? { path: args.path, external: true } : undefined)); } }],
    });
    const code = result.outputFiles[0].text;
    assert.ok(code.includes("composer-tray.js"), "the tray is asked for by name");
    assert.ok(!code.includes("basalt-composer-tile-disc"), "and none of its code is up front");
  });
});
