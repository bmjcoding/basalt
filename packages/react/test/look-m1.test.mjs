// The look port, batch M1 (DECISIONS 492, 497, 498, 500): one popup row for Menu, ContextMenu, a Menubar's menus, Select, Combobox and the command
// menu and list; plain keys in a row; the owner's Option B danger tint on a lit danger row; group labels where the option text starts; the Menubar
// toolbar; the command search well and its opt-in foot; the Combobox's trailing check, groups and chips. Written, not run (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const render = (jsx) => `createRoot(document.getElementById("root")).render(${jsx});`;
const DESKTOP = { viewport: { width: 1024, height: 720 } };
// A device-width viewport tag, so a phone lays out at 390 and not at 980 scaled down.
const PHONE = { viewport: { width: 390, height: 760 }, hasTouch: true, isMobile: true, viewportMeta: true };

/** What the browser resolves a CSS colour expression to, on a probe inside `host` (so it reads the host's own custom properties). */
const resolve = (page, host, css) => page.evaluate(([host, css]) => {
  const probe = document.createElement("span");
  probe.style.backgroundColor = css;
  document.querySelector(host).append(probe);
  const value = getComputedStyle(probe).backgroundColor;
  probe.remove();
  return value;
}, [host, css]);

const ROWS = `<B.MenuGroup><B.MenuGroupLabel>Release</B.MenuGroupLabel>
  <B.MenuItem shortcut="⌘C">Copy commit SHA</B.MenuItem><B.MenuItem shortcut="⌘E">Edit release notes</B.MenuItem></B.MenuGroup>
  <B.MenuSeparator /><B.MenuItem danger shortcut="⌘⌫">Revoke build</B.MenuItem>`;
const MENU = `<B.Menu defaultOpen modal={false}><B.MenuTrigger>Actions</B.MenuTrigger><B.MenuContent>${ROWS}</B.MenuContent></B.Menu>`;
const GROUPS = `[{label:"Workspace",commands:[{id:"start",label:"Start sandbox run",shortcut:"⌘N"},{id:"logs",label:"Search build logs"}]},{label:"Settings",commands:[{id:"revoke",label:"Revoke API token",danger:true}]}]`;
const REGIONS = `[{value:"us-central",label:"US Central",group:"Americas"},{value:"us-east",label:"US East",group:"Americas"},{value:"eu-west",label:"EU West",group:"Europe"}]`;

const rowGeometry = (page, rows) => page.evaluate((rows) => [...document.querySelectorAll(rows)].slice(0, 2).map((row) => {
  const plate = getComputedStyle(row, "::before");
  return { row: row.getBoundingClientRect().height, plate: parseFloat(plate.height), radius: plate.borderTopLeftRadius, gap: getComputedStyle(row).columnGap, padding: getComputedStyle(row).paddingInlineEnd };
}), rows);

describe("the one popup row (DECISIONS 497)", () => {
  const surfaces = {
    menu: [MENU, ".basalt-menu .basalt-menu-item"],
    select: [`<B.Select aria-label="Region" defaultOpen modal={false} options={[{value:"a",label:"Alpha"},{value:"b",label:"Beta"}]} />`, ".basalt-select-popup .basalt-menu-item"],
    combobox: [`<B.Combobox aria-label="Region" defaultOpen options={${REGIONS}} />`, ".basalt-combobox-popup .basalt-menu-item"],
    "command menu": [`<B.CommandMenu open onOpenChange={() => {}} groups={${GROUPS}} />`, ".basalt-command-list [cmdk-item]"],
    "command list": [`<B.CommandList label="Console" groups={${GROUPS}} />`, ".basalt-command-list [cmdk-item]"],
  };
  for (const [name, [jsx, rows]] of Object.entries(surfaces)) {
    test(`${name}: a 32px plate in a 36px row, radius 8, its text space-2 in and space-2 from its glyph`, async () => {
      const { page } = await fixturePage(browser, render(jsx), { theme: "dark", ...DESKTOP });
      await page.waitForSelector(rows);
      await settle(page);
      for (const row of await rowGeometry(page, rows)) assert.deepEqual(row, { row: 36, plate: 32, radius: "8px", gap: "8px", padding: "8px" }, name);
      await page.close();
    });
  }

  test("compact steps the plate to 28; touch and under 720 keep the 44 floor", async () => {
    const compact = await fixturePage(browser, `document.documentElement.dataset.density = "compact"; ${render(MENU)}`, { theme: "dark", ...DESKTOP });
    await settle(compact.page);
    assert.deepEqual((await rowGeometry(compact.page, ".basalt-menu .basalt-menu-item")).map((r) => [r.row, r.plate]), [[32, 28], [32, 28]]);
    await compact.page.close();
    const phone = await fixturePage(browser, render(MENU), { theme: "dark", ...PHONE });
    await settle(phone.page);
    for (const row of await rowGeometry(phone.page, ".basalt-menu .basalt-menu-item")) assert.ok(row.row >= 44, `a row is at least 44 on touch (${row.row})`);
    await phone.page.close();
  });

  test("the filter checklist and the mention picker keep their shipped 36px plate", async () => {
    const { page } = await fixturePage(browser, render(`<B.MultiSelect label="Status" toolbar options={["One","Two","Three","Four","Five","Six","Seven"].map((v) => ({ value: v, label: v }))} />`), { theme: "dark", ...DESKTOP });
    await page.locator(".basalt-filter-trigger").click();
    await page.waitForSelector(".basalt-filter-row");
    await settle(page);
    const [row] = await rowGeometry(page, ".basalt-filter-row");
    assert.deepEqual([row.row, row.plate], [40, 36]);
    await page.close();
  });
});

describe("plain keys in a row (rule 1)", () => {
  for (const theme of ["dark", "light"]) {
    test(`a row's shortcut is the keys without the fill: mono 12/16, 2px apart, tertiary at rest and secondary lit (${theme})`, async () => {
      const { page } = await fixturePage(browser, render(MENU), { theme, ...DESKTOP });
      await settle(page);
      const keys = page.locator(".basalt-menu-item").first().locator(".basalt-kbd");
      assert.equal(await keys.getAttribute("data-plain"), "");
      const look = await keys.evaluate((kbd) => {
        const key = kbd.querySelector(".basalt-kbd-key");
        const k = getComputedStyle(key);
        return { font: getComputedStyle(kbd).fontSize, line: getComputedStyle(kbd).lineHeight, gap: getComputedStyle(kbd).columnGap, fill: k.backgroundColor, pad: k.paddingInlineStart, tracking: getComputedStyle(kbd).letterSpacing };
      });
      assert.deepEqual(look, { font: "12px", line: "16px", gap: "2px", fill: "rgba(0, 0, 0, 0)", pad: "0px", tracking: "normal" });
      const ink = () => keys.evaluate((kbd) => getComputedStyle(kbd).color);
      assert.equal(await ink(), await resolve(page, ".basalt-menu", "var(--basalt-text-tertiary)").then((bg) => bg), "tertiary at rest");
      await page.locator(".basalt-menu-item").first().hover();
      await page.waitForSelector(".basalt-menu-item[data-highlighted]");
      await settle(page);
      assert.equal(await ink(), await resolve(page, ".basalt-menu", "var(--basalt-text-secondary)"), "secondary on the lit row");
      // the binding and the words are unchanged
      assert.equal(await page.locator(".basalt-menu-item").first().getAttribute("aria-keyshortcuts"), "Meta+C");
      assert.equal(await keys.getAttribute("aria-hidden"), "true");
      await page.close();
    });
  }

  test("a key on its own stays a chip: a bare Kbd and the command foot's legend keep the fill", async () => {
    const { page } = await fixturePage(browser, render(`<><p>Press <B.Kbd>⌘K</B.Kbd></p><B.CommandMenu hints open onOpenChange={() => {}} groups={${GROUPS}} /></>`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector("[cmdk-item]");
    const fills = await page.evaluate(() => [...document.querySelectorAll("p .basalt-kbd-key, .basalt-command-hints .basalt-kbd-key")].map((k) => getComputedStyle(k).backgroundColor));
    assert.ok(fills.length >= 3 && fills.every((f) => f !== "rgba(0, 0, 0, 0)"), "every chip keeps its fill");
    assert.equal(await page.locator(".basalt-command-hints .basalt-kbd[data-plain]").count(), 0);
    assert.ok(await page.locator("[cmdk-item] .basalt-kbd[data-plain]").count() >= 1, "the command row's keys are plain");
    await page.close();
  });
});

describe("a lit danger row (the owner's Option B, DECISIONS 498)", () => {
  for (const theme of ["dark", "light"]) {
    test(`its word and glyph stay red, and its plate is the danger colour at 12% over the popup's level, with or without the glide (${theme})`, async () => {
      const { page } = await fixturePage(browser, render(MENU), { theme, ...DESKTOP });
      await settle(page);
      const danger = page.locator(".basalt-menu-item[data-danger]");
      await danger.hover();
      await page.waitForSelector(".basalt-menu-item[data-danger][data-highlighted]");
      await settle(page);
      const tint = await resolve(page, ".basalt-menu", "color-mix(in srgb, var(--basalt-status-danger) 12%, var(--_surface, var(--basalt-surface-overlay)))");
      const paint = await danger.evaluate((row) => ({ plate: getComputedStyle(row, "::before").backgroundColor, ink: getComputedStyle(row).color }));
      assert.equal(paint.plate, tint, "the row's own plate is drawn, over the shared glide plate");
      assert.equal(paint.ink, await resolve(page, ".basalt-menu", "var(--basalt-status-danger)"));
      // an ordinary lit row keeps the neutral plate (the shared one, under the glide)
      await page.locator(".basalt-menu-item").first().hover();
      await settle(page);
      const neutral = await page.locator(".basalt-menu-item").first().evaluate((row) => {
        const shared = row.closest("[data-glide]")?.querySelector(".basalt-plate");
        return shared && getComputedStyle(shared).display !== "none" ? getComputedStyle(shared).backgroundColor : getComputedStyle(row, "::before").backgroundColor;
      });
      assert.notEqual(neutral, tint);
      await page.close();
    });
  }

  test("the command menu's danger row takes the same tint; in forced colours a lit danger row is Highlight", async () => {
    const { page } = await fixturePage(browser, render(`<B.CommandMenu open onOpenChange={() => {}} groups={${GROUPS}} />`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector("[cmdk-item]");
    await page.locator("[cmdk-item][data-danger]").hover();
    await settle(page);
    const tint = await resolve(page, ".basalt-command-list", "color-mix(in srgb, var(--basalt-status-danger) 12%, var(--_surface, var(--basalt-surface-overlay)))");
    assert.equal(await page.locator("[cmdk-item][data-danger]").evaluate((row) => getComputedStyle(row, "::before").backgroundColor), tint);
    await page.emulateMedia({ forcedColors: "active" });
    await settle(page);
    const forced = await page.locator("[cmdk-item][data-danger]").evaluate((row) => ({ plate: getComputedStyle(row, "::before").backgroundColor, ink: getComputedStyle(row).color }));
    assert.equal(forced.plate, await resolve(page, ".basalt-command-list", "Highlight"));
    assert.equal(forced.ink, await page.evaluate(() => { const p = document.createElement("span"); p.style.color = "HighlightText"; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }));
    await page.close();
  });
});

describe("group labels start where the option text does (the owner, DECISIONS 500)", () => {
  const start = (page, selector) => page.locator(selector).first().evaluate((el) => {
    const range = document.createRange();
    range.selectNodeContents(el);
    return Math.round(range.getBoundingClientRect().left);
  });
  test("past the check seat in a menu of checks and radios", async () => {
    const { page } = await fixturePage(browser, render(`<B.Menu defaultOpen modal={false}><B.MenuTrigger>View</B.MenuTrigger><B.MenuContent><B.MenuGroup><B.MenuGroupLabel>Columns</B.MenuGroupLabel><B.MenuCheckboxItem defaultChecked>Region</B.MenuCheckboxItem><B.MenuCheckboxItem>Status</B.MenuCheckboxItem></B.MenuGroup></B.MenuContent></B.Menu>`), { theme: "dark", ...DESKTOP });
    await settle(page);
    assert.equal(await start(page, ".basalt-menu-group-label"), await start(page, ".basalt-menu-item-label"));
    await page.close();
  });
  test("at the row's text edge in a menu with no column, and past the glyph in a command list", async () => {
    const plain = await fixturePage(browser, render(MENU), { theme: "dark", ...DESKTOP });
    await settle(plain.page);
    assert.equal(await start(plain.page, ".basalt-menu-group-label"), await start(plain.page, ".basalt-menu-item-label"));
    await plain.page.close();
    const ICONS = `import { PlusIcon } from "@phosphor-icons/react"; `;
    const list = await fixturePage(browser, `${ICONS}${render(`<B.CommandList label="Console" groups={[{label:"Workspace",commands:[{id:"a",label:"Start",icon:PlusIcon},{id:"b",label:"Stop",icon:PlusIcon}]}]} />`)}`, { theme: "dark", ...DESKTOP });
    await list.page.waitForSelector("[cmdk-item]");
    assert.equal(await start(list.page, "[cmdk-group-heading]"), await start(list.page, "[cmdk-item] .basalt-menu-item-label"));
    await list.page.close();
  });
});

describe("ContextMenu", () => {
  test("a right click opens Menu's panel at the pointer, its opener's level plus one; Esc closes it and the area draws nothing", async () => {
    const { page } = await fixturePage(browser, render(`<B.ContextMenu><B.ContextMenuTrigger><div id="area" style={{ width: 300, height: 120 }}>Run 482</div></B.ContextMenuTrigger><B.ContextMenuContent>${ROWS}</B.ContextMenuContent></B.ContextMenu>`), { theme: "dark", ...DESKTOP });
    const area = await page.locator("#area").boundingBox();
    await page.mouse.click(area.x + 40, area.y + 30, { button: "right" });
    const popup = page.locator(".basalt-menu.basalt-context-menu");
    await popup.waitFor();
    await settle(page);
    const box = await popup.boundingBox();
    assert.ok(Math.abs(box.x - (area.x + 40)) <= 1 && Math.abs(box.y - (area.y + 30)) <= 1, "it opens at the pointer");
    assert.equal(await popup.getAttribute("data-level"), "1");
    assert.equal(await page.getByRole("menuitem", { name: /Revoke build/ }).getAttribute("data-danger"), "");
    await page.keyboard.press("Escape");
    await popup.waitFor({ state: "detached" });
    assert.equal(await page.locator(".basalt-context-menu-trigger").evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopWidth].join()), "rgba(0, 0, 0, 0),0px");
    await page.close();
  });

  test("Shift+F10 on a focused element in the area opens it too", async () => {
    const { page } = await fixturePage(browser, render(`<B.ContextMenu><B.ContextMenuTrigger><button id="focus">Run 482</button></B.ContextMenuTrigger><B.ContextMenuContent>${ROWS}</B.ContextMenuContent></B.ContextMenu>`), { theme: "dark", ...DESKTOP });
    await page.focus("#focus");
    await page.keyboard.press("Shift+F10");
    await page.locator(".basalt-context-menu").waitFor();
    await page.close();
  });
});

describe("Menubar", () => {
  const BAR = `<B.Menubar aria-label="Editor" modal={false}>
    <B.Menu><B.MenubarTrigger>File</B.MenubarTrigger><B.MenuContent><B.MenuItem shortcut="⌘N">New</B.MenuItem></B.MenuContent></B.Menu>
    <B.Menu><B.MenubarTrigger>Edit</B.MenubarTrigger><B.MenuContent><B.MenuItem>Undo</B.MenuItem></B.MenuContent></B.Menu>
  </B.Menubar>`;
  for (const theme of ["dark", "light"]) {
    test(`a toolbar, not a panel: a 1px hairline inside, no fill, radius 8, space-1; ghost sm triggers; open is the latched fill (${theme})`, async () => {
      const { page } = await fixturePage(browser, render(`<>${BAR}<B.Button variant="ghost" size="sm" pressed>Latched</B.Button></>`), { theme, ...DESKTOP });
      await settle(page);
      const strip = await page.locator(".basalt-menubar").evaluate((el) => {
        const s = getComputedStyle(el);
        return { border: s.borderTopWidth, fill: s.backgroundColor, radius: s.borderTopLeftRadius, shadow: s.boxShadow, outer: el.getBoundingClientRect().height };
      });
      assert.deepEqual(strip, { border: "1px", fill: "rgba(0, 0, 0, 0)", radius: "8px", shadow: "none", outer: 36 });
      const trigger = page.locator(".basalt-menubar-trigger").first();
      assert.deepEqual(await trigger.evaluate((el) => [el.getBoundingClientRect().height, getComputedStyle(el).borderTopLeftRadius, el.dataset.variant]), [28, "6px", "ghost"]);
      await trigger.click();
      await page.locator(".basalt-menu").waitFor();
      await settle(page);
      const latched = await page.locator("button[aria-pressed='true']").evaluate((el) => getComputedStyle(el).backgroundColor);
      assert.equal(await trigger.evaluate((el) => getComputedStyle(el).backgroundColor), latched, "open is the latched ghost fill");
      assert.equal(await trigger.evaluate((el) => getComputedStyle(el).outlineStyle), "none", "never an outline");
      await page.close();
    });
  }

  test("the arrows move between triggers, and with a menu open the next one opens in its place", async () => {
    const { page } = await fixturePage(browser, render(BAR), { theme: "dark", ...DESKTOP });
    await page.locator(".basalt-menubar-trigger").first().click();
    await page.getByRole("menuitem", { name: "New" }).waitFor();
    await page.keyboard.press("ArrowRight");
    await page.getByRole("menuitem", { name: "Undo" }).waitFor();
    // The menu it left is gone once Base UI unmounts it, which it does after its close completes (a frame or more later): waited for, not counted at once.
    await page.getByRole("menuitem", { name: "New" }).waitFor({ state: "detached" });
    assert.equal(await page.getByRole("menuitem", { name: "New" }).count(), 0);
    await page.close();
  });

  test("on touch and under 720 a trigger is 44 and the strip grows to hold it, radius 12", async () => {
    const { page } = await fixturePage(browser, render(BAR), { theme: "dark", ...PHONE });
    await settle(page);
    const m = await page.evaluate(() => ({ strip: getComputedStyle(document.querySelector(".basalt-menubar")).borderTopLeftRadius, h: document.querySelector(".basalt-menubar-trigger").getBoundingClientRect().height, r: getComputedStyle(document.querySelector(".basalt-menubar-trigger")).borderTopLeftRadius, outer: document.querySelector(".basalt-menubar").getBoundingClientRect().height }));
    assert.deepEqual(m, { strip: "12px", h: 44, r: "8px", outer: 52 });
    await page.close();
  });
});

describe("the command search well and the opt-in foot", () => {
  test("a well: surface-sunken-strong, 32 at radius 6, space-1-5 in, no band and no divider; 44 at radius 8 on touch", async () => {
    const { page } = await fixturePage(browser, render(`<B.CommandMenu open onOpenChange={() => {}} groups={${GROUPS}} />`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector("[cmdk-item]");
    const well = await page.locator(".basalt-command-search").evaluate((el) => {
      const s = getComputedStyle(el);
      const panel = el.closest(".basalt-dialog").getBoundingClientRect();
      const r = el.getBoundingClientRect();
      return { h: r.height, radius: s.borderTopLeftRadius, divider: s.borderBottomWidth, inset: Math.round(r.left - panel.left - 1), top: Math.round(r.top - panel.top - 1), fill: s.backgroundColor };
    });
    assert.deepEqual({ ...well, fill: undefined }, { h: 32, radius: "6px", divider: "0px", inset: 6, top: 6, fill: undefined });
    assert.equal(well.fill, await resolve(page, ".basalt-dialog", "var(--basalt-surface-sunken-strong)"));
    await page.close();
    const phone = await fixturePage(browser, render(`<B.CommandMenu open onOpenChange={() => {}} groups={${GROUPS}} />`), { theme: "dark", ...PHONE });
    await phone.page.waitForSelector("[cmdk-item]");
    assert.deepEqual(await phone.page.locator(".basalt-command-search").evaluate((el) => [el.getBoundingClientRect().height, getComputedStyle(el).borderTopLeftRadius, getComputedStyle(el.querySelector("input")).fontSize]), [44, "8px", "16px"]);
    await phone.page.close();
  });

  test("under more contrast the well takes the field's boundary", async () => {
    const { page } = await fixturePage(browser, render(`<B.CommandList label="Console" groups={${GROUPS}} />`), { theme: "light", ...DESKTOP });
    await page.emulateMedia({ contrast: "more" });
    await page.waitForSelector("[cmdk-item]");
    assert.match(await page.locator(".basalt-command-search").evaluate((el) => getComputedStyle(el).boxShadow), /inset/);
    await page.close();
  });

  test("without hints nothing is drawn under the rows and the count is still the spoken line; with hints the foot is drawn as shipped", async () => {
    for (const surface of ["menu", "list"]) {
      const jsx = (hints) => surface === "menu" ? `<B.CommandMenu ${hints} open onOpenChange={() => {}} groups={${GROUPS}} />` : `<B.CommandList ${hints} label="Console" groups={${GROUPS}} />`;
      const bare = await fixturePage(browser, render(jsx("")), { theme: "dark", ...DESKTOP });
      await bare.page.waitForSelector("[cmdk-item]");
      assert.equal(await bare.page.locator(".basalt-command-foot").count(), 0, surface);
      assert.equal(await bare.page.locator(".basalt-command-count [role=status]").count(), 1, `${surface}: the spoken line stays`);
      assert.equal(await bare.page.locator(".basalt-command-count").evaluate((el) => el.getBoundingClientRect().width <= 1), true, `${surface}: unseen`);
      assert.equal(await bare.page.locator("[cmdk-input]").getAttribute("aria-describedby"), null, `${surface}: no legend to describe the field`);
      await bare.page.close();
      const hinted = await fixturePage(browser, render(jsx("hints")), { theme: "dark", ...DESKTOP });
      await hinted.page.waitForSelector("[cmdk-item]");
      assert.equal(await hinted.page.locator(".basalt-command-foot .basalt-command-hints .basalt-kbd-key").count() >= 2, true, surface);
      await hinted.page.close();
    }
  });
});

describe("Combobox: the trailing check, groups and chips", () => {
  test("the check sits at the row's end in a seat every row keeps; labels start flush with their group's heading", async () => {
    const { page } = await fixturePage(browser, render(`<B.Combobox aria-label="Region" defaultOpen defaultValue="us-east" options={${REGIONS}} />`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector(".basalt-combobox-popup .basalt-menu-item");
    await settle(page);
    const m = await page.evaluate(() => {
      const rows = [...document.querySelectorAll(".basalt-combobox-popup .basalt-menu-item")];
      const seat = (row) => row.querySelector(".basalt-combobox-check").getBoundingClientRect();
      const label = (row) => row.querySelector(".basalt-menu-item-label").getBoundingClientRect();
      return {
        seats: rows.map((row) => Math.round(seat(row).width)),
        atEnd: rows.every((row) => seat(row).left >= label(row).right),
        labelStarts: [...new Set(rows.map((row) => Math.round(label(row).left)))],
        headings: [...document.querySelectorAll(".basalt-combobox-popup .basalt-menu-group-label")].map((h) => h.textContent),
        headingStart: Math.round((() => { const r = document.createRange(); r.selectNodeContents(document.querySelector(".basalt-combobox-popup .basalt-menu-group-label")); return r.getBoundingClientRect().left; })()),
      };
    });
    assert.deepEqual(m.seats, [16, 16, 16]);
    assert.equal(m.atEnd, true);
    assert.equal(m.labelStarts.length, 1, "every label starts on one line");
    assert.deepEqual(m.headings, ["Americas", "Europe"]);
    assert.equal(m.headingStart, m.labelStarts[0]);
    await page.close();
  });

  test("multiple: chips in the field's frame, 24 tall at radius 6, each remove a 24 target named for its option; Clear empties them", async () => {
    const { page } = await fixturePage(browser, render(`<B.Combobox multiple aria-label="Regions" defaultValue={["us-central","eu-west"]} options={${REGIONS}} />`), { theme: "dark", ...DESKTOP });
    await settle(page);
    const m = await page.evaluate(() => ({
      frame: (() => { const f = document.querySelector(".basalt-combobox-multiple"); return [f.getBoundingClientRect().height >= 36, getComputedStyle(f).borderTopLeftRadius]; })(),
      chips: [...document.querySelectorAll(".basalt-combobox-chip")].map((c) => [c.getBoundingClientRect().height, getComputedStyle(c).borderTopLeftRadius]),
      removes: [...document.querySelectorAll(".basalt-combobox-chip-remove")].map((b) => [b.getBoundingClientRect().width, b.getBoundingClientRect().height, b.getAttribute("aria-label")]),
    }));
    assert.deepEqual(m.frame, [true, "8px"]);
    assert.deepEqual(m.chips, [[24, "6px"], [24, "6px"]]);
    assert.deepEqual(m.removes, [[24, 24, "Remove US Central"], [24, 24, "Remove EU West"]]);
    await page.getByRole("button", { name: "Remove US Central" }).click();
    assert.equal(await page.locator(".basalt-combobox-chip").count(), 1);
    await page.getByRole("button", { name: "Clear" }).click();
    assert.equal(await page.locator(".basalt-combobox-chip").count(), 0);
    await page.close();
  });

  test("multiple on touch: a chip is one remove button with a 44 hit box, chip rows 44 apart, Clear 44", async () => {
    const many = `[${Array.from({ length: 8 }, (_, i) => `{value:"r${i}",label:"Region ${i}"}`).join(",")}]`;
    const { page } = await fixturePage(browser, render(`<div style={{ width: 300 }}><B.Combobox multiple aria-label="Regions" defaultValue={["r0","r1","r2","r3","r4","r5"]} options={${many}} /></div>`), { theme: "dark", ...PHONE });
    await settle(page);
    const m = await page.evaluate(() => {
      const chips = [...document.querySelectorAll(".basalt-combobox-chip")];
      const tops = [...new Set(chips.map((c) => Math.round(c.getBoundingClientRect().top)))];
      const chip = chips[0].getBoundingClientRect();
      const hit = document.elementFromPoint(chip.left + 4, chip.top + chip.height / 2);
      const after = getComputedStyle(chips[0].querySelector(".basalt-combobox-chip-remove"), "::after");
      return { pitch: tops.slice(1).map((t, i) => t - tops[i]), hit: hit?.closest(".basalt-combobox-chip-remove") !== null, box: [parseFloat(after.width) >= 44, parseFloat(after.height)], clear: document.querySelector(".basalt-combobox-clear").getBoundingClientRect().height };
    });
    assert.ok(m.pitch.length >= 1 && m.pitch.every((p) => p === 44), `chip rows 44 apart (${m.pitch})`);
    assert.equal(m.hit, true, "a press on the chip's words is its remove");
    assert.deepEqual(m.box, [true, 44]);
    assert.ok(m.clear >= 44);
    await page.close();
  });
});

// ---- The review round (Neon and Astra on #219): the blocking items, each held here ----

/** A colour expression as the browser resolves it for text, inside `host` (so it reads the host's own custom properties). */
const inkIn = (page, host, css) => page.evaluate(([host, css]) => { const p = document.createElement("span"); p.style.color = css; document.querySelector(host).append(p); const c = getComputedStyle(p).color; p.remove(); return c; }, [host, css]);
const systemColour = (page, name) => page.evaluate((name) => { const p = document.createElement("span"); p.style.color = name; document.body.append(p); const c = getComputedStyle(p).color; p.remove(); return c; }, name);

describe("review: ContextMenu waits for an item's answer and opens from the keys as a key", () => {
  const AREA = (item) => `function App() {
    return <B.ContextMenu><B.ContextMenuTrigger><button id="area" style={{ width: 300, height: 120 }}>Run 482</button></B.ContextMenuTrigger>
      <B.ContextMenuContent>${item}</B.ContextMenuContent></B.ContextMenu>;
  } ${render("<App />")}`;

  test("an item whose onClick returns a promise keeps the menu shut until it settles, so reopening never runs it twice; waitForAnswer={false} opts out", async () => {
    const { page } = await fixturePage(browser, `window.runs = 0; window.settle = null; ${AREA(`<B.MenuItem danger onClick={() => { window.runs += 1; return new Promise((r) => { window.settle = r; }); }}>Revoke build</B.MenuItem>`)}`, { theme: "dark", ...DESKTOP });
    const area = await page.locator("#area").boundingBox();
    await page.mouse.click(area.x + 40, area.y + 30, { button: "right" });
    await page.getByRole("menuitem", { name: "Revoke build" }).click();
    await page.locator(".basalt-context-menu").waitFor({ state: "detached" });
    // the answer is still to come: a second right click opens nothing, and nothing runs again
    await page.mouse.click(area.x + 40, area.y + 30, { button: "right" });
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".basalt-context-menu").count(), 0, "the menu stays shut while the answer is pending");
    assert.equal(await page.evaluate(() => window.runs), 1);
    await page.evaluate(() => window.settle());
    await page.waitForTimeout(50);
    await page.mouse.click(area.x + 40, area.y + 30, { button: "right" });
    await page.locator(".basalt-context-menu").waitFor();
    await page.close();
    const loose = await fixturePage(browser, `window.runs = 0; ${AREA(`<B.MenuItem waitForAnswer={false} onClick={() => { window.runs += 1; return new Promise(() => {}); }}>Ping</B.MenuItem>`)}`, { theme: "dark", ...DESKTOP });
    const box = await loose.page.locator("#area").boundingBox();
    for (let n = 0; n < 2; n += 1) {
      await loose.page.mouse.click(box.x + 40, box.y + 30, { button: "right" });
      await loose.page.getByRole("menuitem", { name: "Ping" }).click();
      await loose.page.locator(".basalt-context-menu").waitFor({ state: "detached" });
    }
    assert.equal(await loose.page.evaluate(() => window.runs), 2, "the opt-out calls the handler on every choice");
    await loose.page.close();
  });

  for (const key of ["Shift+F10", "ContextMenu"]) {
    test(`${key} on a focused element opens the menu once, at the element, with no motion (data-input="key")`, async () => {
      const { page } = await fixturePage(browser, `window.opens = 0; ${AREA(`<B.MenuItem>Copy commit SHA</B.MenuItem>`)}
        document.addEventListener("contextmenu", () => { window.opens += 1; }, true);`, { theme: "dark", ...DESKTOP });
      await page.focus("#area");
      // data-input="key" is on the shell for the transition in flight and is cleared once it is done (popup-input.ts), which for a key's opening is at
      // once: it is read as it is written, not after the popup has settled.
      await page.evaluate(() => { window.inputs = []; new MutationObserver((records) => { for (const r of records) if (r.target.classList?.contains("basalt-context-menu") || r.type === "childList") for (const el of document.querySelectorAll(".basalt-context-menu")) window.inputs.push(el.getAttribute("data-input")); }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-input"] }); });
      await page.keyboard.press(key);
      const popup = page.locator(".basalt-context-menu");
      await popup.waitFor();
      const inputs = await page.evaluate(() => window.inputs);
      assert.equal(inputs.find((v) => v !== null), "key", `a key's opening runs no transition (${JSON.stringify(inputs)})`);
      assert.equal(await page.evaluate(() => window.opens), 1, "one contextmenu: the browser's own for the key is held off");
      const [menu, area] = [await popup.boundingBox(), await page.locator("#area").boundingBox()];
      assert.ok(Math.abs(menu.y - (area.y + area.height)) <= 1 && Math.abs(menu.x - area.x) <= 1, "at the focused element's bottom start corner");
      await page.close();
    });
  }

  test("a right click is the pointer's: the opening keeps its motion", async () => {
    const { page } = await fixturePage(browser, AREA(`<B.MenuItem>Copy commit SHA</B.MenuItem>`), { theme: "dark", ...DESKTOP });
    await page.keyboard.press("Tab");
    const area = await page.locator("#area").boundingBox();
    await page.mouse.click(area.x + 40, area.y + 30, { button: "right" });
    await page.locator(".basalt-context-menu").waitFor();
    assert.equal(await page.locator(".basalt-context-menu").getAttribute("data-input"), null);
    await page.close();
  });
});

describe("review: the multiple Combobox's whole field is the text entry's target", () => {
  test("on touch a press in the frame's padding, above or below the chips, focuses the input; a chip's remove and Clear keep their own actions", async () => {
    const { page } = await fixturePage(browser, render(`<div style={{ width: 300 }}><B.Combobox multiple aria-label="Regions" options={${REGIONS}} /></div>`), { theme: "dark", ...PHONE });
    await settle(page);
    const frame = await page.locator(".basalt-combobox-multiple").boundingBox();
    assert.ok(frame.height >= 44, `the empty field is 44 tall on touch (${frame.height})`);
    for (const y of [frame.y + 3, frame.y + frame.height - 3]) {
      await page.evaluate(() => document.activeElement?.blur());
      await page.mouse.click(frame.x + frame.width / 2 - 40, y);
      assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("basalt-combobox-chips-input")), true, `a press at y ${Math.round(y - frame.y)} reaches the input`);
    }
    await page.close();
  });
});

describe("review: Command rows, legend, column and forced colours", () => {
  const ICONS = `import { PlusIcon } from "@phosphor-icons/react"; `;
  test("a resting row's plain keys stay tertiary: cmdk's data-selected=\"false\" is not lit", async () => {
    const { page } = await fixturePage(browser, render(`<B.CommandMenu open onOpenChange={() => {}} groups={[{label:"G",commands:[{id:"a",label:"Alpha",shortcut:"⌘A"},{id:"b",label:"Beta",shortcut:"⌘B"}]}]} />`), { theme: "light", ...DESKTOP });
    await page.waitForSelector("[cmdk-item]");
    const rest = page.locator("[cmdk-item][data-selected='false'] .basalt-kbd");
    assert.equal(await rest.evaluate((el) => getComputedStyle(el).color), await inkIn(page, ".basalt-command-list", "var(--basalt-text-tertiary)"));
    const lit = page.locator("[cmdk-item][data-selected='true'] .basalt-kbd");
    assert.equal(await lit.evaluate((el) => getComputedStyle(el).color), await inkIn(page, ".basalt-command-list", "var(--basalt-text-secondary)"));
    await page.close();
  });

  test("CommandList with hints: the field is described by the legend while it shows, and not on touch until a hardware key", async () => {
    const jsx = render(`<B.CommandList hints label="Console" groups={${GROUPS}} />`);
    const desk = await fixturePage(browser, jsx, { theme: "dark", ...DESKTOP });
    await desk.page.waitForSelector("[cmdk-item]");
    const id = await desk.page.locator("[cmdk-input]").getAttribute("aria-describedby");
    assert.ok(id, "described");
    assert.equal(await desk.page.locator(`[id="${id}"]`).evaluate((el) => el.classList.contains("basalt-command-hints")), true, "by the legend");
    await desk.page.close();
    const touch = await fixturePage(browser, jsx, { theme: "dark", ...PHONE });
    await touch.page.waitForSelector("[cmdk-item]");
    assert.equal(await touch.page.locator("[cmdk-input]").getAttribute("aria-describedby"), null, "hidden legend, no description");
    await touch.page.close();
  });

  test("in a group that mixes rows with and without a glyph, every label starts on one line, and the heading with them", async () => {
    const { page } = await fixturePage(browser, `${ICONS}${render(`<B.CommandList label="Console" groups={[{label:"Workspace",commands:[{id:"a",label:"Start",icon:PlusIcon},{id:"b",label:"Stop"}]}]} />`)}`, { theme: "dark", ...DESKTOP });
    await page.waitForSelector("[cmdk-item]");
    const starts = await page.evaluate(() => [...document.querySelectorAll("[cmdk-group-heading], [cmdk-item] .basalt-menu-item-label")].map((el) => { const r = document.createRange(); r.selectNodeContents(el); return Math.round(r.getBoundingClientRect().left); }));
    assert.equal(new Set(starts).size, 1, `one start: ${starts}`);
    await page.close();
  });

  test("forced colours: the search well keeps a 1px boundary, and a lit row's plain keys have no fill", async () => {
    const { page } = await fixturePage(browser, render(`<B.CommandMenu open onOpenChange={() => {}} groups={${GROUPS}} />`), { theme: "dark", ...DESKTOP });
    await page.waitForSelector("[cmdk-item]");
    await page.emulateMedia({ forcedColors: "active" });
    await settle(page);
    const well = await page.locator(".basalt-command-search").evaluate((el) => [getComputedStyle(el).borderTopWidth, getComputedStyle(el).borderTopStyle, el.getBoundingClientRect().height]);
    assert.deepEqual(well, ["1px", "solid", 32], "a real boundary, inside the 32");
    const key = await page.locator("[cmdk-item][data-selected='true'] .basalt-kbd-key").first().evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(el).borderTopWidth]);
    assert.deepEqual(key, ["rgba(0, 0, 0, 0)", "0px"]);
    await page.close();
  });
});

describe("review: forced colours on an open submenu trigger and an open MenubarTrigger", () => {
  test("a submenu trigger stays Highlight while its submenu is open and the keys are inside it", async () => {
    const { page } = await fixturePage(browser, render(`<B.Menu defaultOpen modal={false}><B.MenuTrigger>Actions</B.MenuTrigger><B.MenuContent><B.MenuItem>Copy</B.MenuItem>
      <B.MenuSubmenu><B.MenuSubmenuTrigger>Move to</B.MenuSubmenuTrigger><B.MenuContent><B.MenuItem>Archive</B.MenuItem></B.MenuContent></B.MenuSubmenu></B.MenuContent></B.Menu>`), { theme: "dark", ...DESKTOP });
    await page.emulateMedia({ forcedColors: "active" });
    await settle(page);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowRight");
    await page.getByRole("menuitem", { name: "Archive" }).waitFor();
    await page.keyboard.press("ArrowDown");
    const trigger = page.locator(".basalt-menu-submenu-trigger");
    assert.equal(await trigger.getAttribute("data-popup-open"), "");
    const paint = await trigger.evaluate((el) => [getComputedStyle(el, "::before").backgroundColor, getComputedStyle(el).color]);
    assert.deepEqual(paint, [await systemColour(page, "Highlight"), await systemColour(page, "HighlightText")]);
    await page.close();
  });

  test("an open MenubarTrigger's focus ring is Highlight", async () => {
    const { page } = await fixturePage(browser, render(`<B.Menubar aria-label="Editor" modal={false}><B.Menu><B.MenubarTrigger>File</B.MenubarTrigger><B.MenuContent><B.MenuItem>New</B.MenuItem></B.MenuContent></B.Menu></B.Menubar>`), { theme: "light", ...DESKTOP });
    await page.emulateMedia({ forcedColors: "active" });
    await page.locator(".basalt-menubar-trigger").focus();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: "New" }).waitFor();
    await page.locator(".basalt-menubar-trigger").focus();
    await page.keyboard.press("Shift");
    const ring = await page.locator(".basalt-menubar-trigger").evaluate((el) => [el.matches(":focus-visible"), getComputedStyle(el).outlineColor]);
    if (ring[0]) assert.equal(ring[1], await systemColour(page, "Highlight"));
    await page.close();
  });
});
