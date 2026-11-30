// Take A′ into Basalt, PR 2 (the a2 council's decision, item 2, revised after final positions): the card's space-5 inset, the 16/24 title and 14/20
// description, the divided head and its action, the undivided foot, a form in a card one step up (and what keeps its size: an explicit size, a toolbar,
// a Composer, a dialog opened from a card), compact and touch. Driven in Chromium against the built package with the real stylesheet. Written by the
// builder; not run under the pause (DECISIONS 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1440, height: 900 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
/** size-icon-lift: a head's icon-only action group rises by it, plate and ring included (DECISIONS 468). */
const LIFT = 1.5;
const render = (jsx) => `createRoot(document.getElementById("root")).render(<>${jsx}</>);`;
// A phone (isMobile) lays out at 980 until the page has a viewport meta: it is added and the page settles, so 390 is 390 (as reserved-room.test.mjs does).
const open = async (jsx, options = {}) => {
  const { page, errors } = await fixturePage(browser, render(jsx), { ...DESKTOP, ...options });
  if (options.isMobile) await page.evaluate(() => { const meta = document.createElement("meta"); meta.name = "viewport"; meta.content = "width=device-width, initial-scale=1"; document.head.append(meta); });
  await settle(page);
  const viewport = options.viewport ?? DESKTOP.viewport;
  assert.equal(await page.evaluate(() => innerWidth), viewport.width, "the layout viewport is the window's width");
  return { page, errors };
};
const box = (page, selector) => page.locator(selector).first().evaluate((node) => {
  const r = node.getBoundingClientRect();
  const s = getComputedStyle(node);
  return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, width: r.width, height: r.height, pt: s.paddingTop, pr: s.paddingRight, pb: s.paddingBottom, pl: s.paddingLeft, radius: s.borderTopLeftRadius, font: s.fontSize, line: s.lineHeight, weight: s.fontWeight, tracking: s.letterSpacing, shadow: s.boxShadow, marginTop: s.marginTop };
});
/** A shadow that draws nothing. */
const invisible = (shadow) => shadow === "none" || shadow.split(/,(?![^(]*\))/).every((layer) => /rgba\(0, 0, 0, 0\)/.test(layer));

const CARD = `<B.Card id="card" style={{ width: 420, maxWidth: "100%" }}>
  <B.CardHeader id="head"><B.CardTitle id="title">Reading room</B.CardTitle><B.CardDescription id="desc">Seats held for the afternoon.</B.CardDescription></B.CardHeader>
  <B.CardContent id="content"><p style={{ margin: 0 }}>Twelve seats, four by the window.</p></B.CardContent>
  <B.CardFooter id="foot"><B.Button id="foot-button">Release seats</B.Button></B.CardFooter>
</B.Card>`;

describe("A′ PR 2: the card's inset, title and description", () => {
  for (const [name, wrap] of [["default", (x) => x], ["compact", (x) => `<div data-density="compact">${x}</div>`]]) {
    // Geometry, measured between drawn boxes (the card's 1px rim included where the outer edge is used), whichever CSS supplies the room.
    test(`${name}: the words are 20 from the rim, the parts 20 apart, the actions 20 from the bottom; the foot draws no rule`, async () => {
      const { page, errors } = await open(wrap(CARD));
      const card = await box(page, "#card");
      const title = await box(page, "#title");
      const desc = await box(page, "#desc");
      const line = await box(page, "#content p");
      const button = await box(page, "#foot-button");
      assert.equal(Math.round(title.top - card.top), 21, "1 rim + 20 above the title");
      assert.equal(Math.round(title.left - card.left), 21, "and 20 at its start");
      assert.equal(Math.round(line.top - desc.bottom), 20, "head to body");
      assert.equal(Math.round(line.left - card.left), 21, "the body's words on the same line");
      assert.equal(Math.round(button.top - line.bottom), 20, "body to the actions");
      assert.equal(Math.round(card.bottom - button.bottom), 21, "20 + 1 rim under the actions");
      assert.equal(Math.round(card.right - button.right), 21, "and 20 at their end");
      assert.ok(invisible((await box(page, "#foot")).shadow), "the foot draws no rule");
      assert.deepEqual(errors, []);
    });
  }

  test("at 390 on touch the inset is still 20", async () => {
    const { page } = await open(CARD, PHONE);
    const card = await box(page, "#card");
    for (const id of ["#title", "#content p"]) assert.equal(Math.round((await box(page, id)).left - card.left), 21, id);
    assert.equal(Math.round(card.right - (await box(page, "#foot-button")).right), 21);
  });

  test("the title is 16/24 at 500 with text-md's tracking; the description 14/20, space-1 under it", async () => {
    const { page } = await open(CARD);
    const title = await box(page, "#title");
    assert.deepEqual([title.font, title.line, title.weight], ["16px", "24px", "500"]);
    assert.equal(title.tracking, "-0.08px", "text-md-tracking, -0.005em of 16");
    const desc = await box(page, "#desc");
    assert.deepEqual([desc.font, desc.line, desc.marginTop], ["14px", "20px", "4px"]);
  });

  test("a header that sits on the footer keeps the card's 20 under it", async () => {
    const { page } = await open(`<B.Card style={{ width: 420, maxWidth: "100%" }}><B.CardHeader id="head"><B.CardTitle id="t">Seats</B.CardTitle></B.CardHeader><B.CardFooter><B.Button id="b">Hold</B.Button></B.CardFooter></B.Card>`);
    assert.equal(Math.round((await box(page, "#b")).top - (await box(page, "#t")).bottom), 20);
  });

  test("a divided foot draws its rule, space-3 above and below", async () => {
    const { page } = await open(`<B.Card id="card" style={{ width: 420, maxWidth: "100%" }}><B.CardContent><span id="body">Body</span></B.CardContent><B.CardFooter id="foot" divided><span id="note">Updated 4 minutes ago</span></B.CardFooter></B.Card>`);
    const foot = await box(page, "#foot");
    const note = await box(page, "#note");
    assert.equal(Math.round(foot.top - (await box(page, "#body")).bottom), 20, "the body's 20 above the rule");
    assert.equal(Math.round(note.top - foot.top), 12, "space-3 under the rule");
    assert.equal(Math.round((await box(page, "#card")).bottom - note.bottom), 13, "space-3 and the rim under the note");
    assert.ok(!invisible(foot.shadow), "the rule");
  });
});

describe("A′ PR 2: the divided head and its action (the owner's fault in A′)", () => {
  const HEAD = `<B.Card style={{ width: 300 }}>
    <B.CardHeader id="head" divided action={<B.IconButton id="action" icon={B.CopyGlyph} label="Copy the log" variant="outline" />}>
      <B.CardTitle id="title">The front desk's log, kept through the night shift</B.CardTitle>
      <B.CardDescription id="desc">Ask about a parcel, a room key or the car park, and the desk answers here.</B.CardDescription>
    </B.CardHeader>
    <B.CardContent id="content"><span id="body">Body</span></B.CardContent>
  </B.Card>`;

  for (const [name, options] of [["1440", DESKTOP], ["390", PHONE]]) {
    test(`${name}: a two-line description has 20 under its last line before the rule; the head is 20 on every side`, async () => {
      const { page } = await open(HEAD, options);
      const head = await box(page, "#head");
      const desc = await box(page, "#desc");
      assert.ok(desc.height >= 40, `the description wraps to two lines or more (${desc.height})`);
      assert.equal(Math.round(head.bottom - desc.bottom), 20, "20 from the description's last line to the rule");
      assert.ok(!invisible(head.shadow), "the rule under the head");
      assert.equal(Math.round((await box(page, "#body")).top - head.bottom), 20, "and 20 under the rule");
    });

    // Top-aligned became centred on the title's first line in the owner's change on PR 2 (below), and an icon-only head group then rose by
    // size-icon-lift (1.5px, DECISIONS 468; the owner's thumbs up, 489).
    test(`${name}: the action keeps its square, centred on the title's first line and lifted, space-3 from the words, while the words wrap`, async () => {
      const { page } = await open(HEAD, options);
      const action = await box(page, "#action");
      const title = await box(page, "#title");
      assert.equal(action.width, action.height, `square (${action.width}×${action.height})`);
      assert.ok(action.height >= (name === "390" ? 44 : 32), `its size (${action.height})`);
      assert.ok(title.height > 24, "the title wraps");
      assert.equal(Math.round((action.top + action.bottom) / 2), Math.round(title.top + 12 - LIFT), "centred on the title's first 24px line, lifted by size-icon-lift");
      const words = await box(page, ".basalt-card-header-words");
      assert.equal(Math.round(action.left - words.right), 12, "space-3 from the words");
    });
  }

  // Astra's fourth review: in all three positions (over a body, over the foot, ending the card) the head keeps 20 under its words, rule included.
  for (const [where, after] of [["over a body", `<B.CardContent><span>Body</span></B.CardContent>`], ["over the foot", `<B.CardFooter><B.Button>Go</B.Button></B.CardFooter>`], ["ending the card", ""]]) {
    test(`in forced colours a divided head ${where} draws a real CanvasText border, and nothing moves`, async () => {
      const fixture = `<B.Card style={{ width: 300 }}><B.CardHeader id="head" divided><B.CardTitle id="t">Front desk</B.CardTitle></B.CardHeader>${after}</B.Card>`;
      const { page } = await open(fixture);
      const plain = { head: await box(page, "#head"), t: await box(page, "#t") };
      await page.emulateMedia({ forcedColors: "active" });
      const forced = await page.locator("#head").evaluate((n) => { const s = getComputedStyle(n); return { width: s.borderBottomWidth, style: s.borderBottomStyle, height: n.getBoundingClientRect().height }; });
      assert.deepEqual([forced.width, forced.style], ["1px", "solid"]);
      assert.equal(Math.round(forced.height), Math.round(plain.head.height), "the head's rectangle holds");
      assert.equal(Math.round(plain.head.bottom - plain.t.bottom), 20, "20 under the words to the rule's outer edge");
    });
  }

  test("an icon-only button never shrinks in a row whose words wrap", async () => {
    const { page } = await open(`<div style={{ display: "flex", width: 120 }}><span>A long line of words that has to wrap</span><B.IconButton id="i" icon={B.CopyGlyph} label="Copy" /></div>`);
    const i = await box(page, "#i");
    assert.deepEqual([i.width, i.height], [32, 32]);
  });
});

describe("A′ PR 2: a form in a card is one step up", () => {
  const FORM = (extra = "") => `<B.Card style={{ width: 460, maxWidth: "100%" }}><B.CardContent>
    <B.Field id="f-name" label="Name"><B.Input id="name" /></B.Field>
    <B.Field label="Room"><B.Select id="room-select" aria-label="Room" options={[{ value: "a", label: "North" }, { value: "b", label: "South" }]} /></B.Field>
    <B.Field label="Guests"><B.NumberField id="guests" aria-label="Guests" defaultValue={2} /></B.Field>
    <B.Field label="Note"><B.Textarea id="note" /></B.Field>
    <B.Field label="Length"><B.SegmentedControl id="seg" aria-label="Length" defaultValue="h"><B.Segment value="h">Hour</B.Segment><B.Segment value="d">Day</B.Segment></B.SegmentedControl></B.Field>
    <B.Field label="Large"><B.Input id="xl" controlSize="xl" /></B.Field>
    <B.Field label="Largest"><B.Input id="x5" controlSize="5xl" /></B.Field>
    <div><B.Button id="toolbar">Refresh</B.Button></div>
    ${extra}
  </B.CardContent><B.CardFooter><B.Button id="cancel">Cancel</B.Button><B.Button id="save" variant="primary">Save</B.Button><B.Button id="explicit" size="xl">Explicit</B.Button></B.CardFooter></B.Card>`;

  test("unsized controls in a Field and buttons in the footer are lg (36, radius 8); the label is 14/20 at 500", async () => {
    const { page, errors } = await open(FORM());
    for (const id of ["#name", "#room-select", "#cancel", "#save"]) {
      const b = await box(page, id);
      assert.equal(b.height, 36, `${id} is 36`);
      assert.equal(b.radius, "8px", `${id} is radius 8`);
    }
    assert.equal((await box(page, "#guests")).height, 36, "the number field's value is 36");
    assert.equal((await box(page, ".basalt-number-group")).radius, "8px");
    assert.equal((await box(page, "#note")).radius, "8px", "a textarea takes the corner");
    const label = await box(page, "#f-name .basalt-field-label");
    assert.deepEqual([label.font, label.line, label.weight], ["14px", "20px", "500"]);
    const seg = await box(page, "#seg");
    const segment = await box(page, "#seg .basalt-segment");
    assert.deepEqual([segment.height, seg.height], [32, 36], "32px segments in a 36px track");
    assert.deepEqual(errors, []);
  });

  test("an explicit size wins: xl and 5xl draw as they do outside a card", async () => {
    const { page } = await open(FORM());
    assert.equal((await box(page, "#xl")).height, 40);
    assert.equal((await box(page, "#x5")).height, 56);
    assert.equal((await box(page, "#explicit")).height, 40);
  });

  test("a toolbar button in a card, in no Field or Form, keeps 32", async () => {
    const { page } = await open(FORM());
    assert.equal((await box(page, "#toolbar")).height, 32);
  });

  test("compact steps the card form to 32 and radius 6", async () => {
    const { page } = await open(`<div data-density="compact">${FORM()}</div>`);
    for (const id of ["#name", "#cancel"]) {
      const b = await box(page, id);
      assert.deepEqual([b.height, b.radius], [32, "6px"], id);
    }
  });

  test("on touch the card form keeps 44 with 16px entry", async () => {
    const { page } = await open(FORM(), PHONE);
    const name = await box(page, "#name");
    assert.equal(name.height, 44);
    assert.equal(name.font, "16px");
    assert.equal((await box(page, "#cancel")).height, 44);
  });

  test("a Form in a card steps its controls up; the same Form on the page does not", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Form><B.Button id="in" type="submit">Book</B.Button></B.Form></B.CardContent></B.Card><B.Form><B.Button id="out" type="submit">Book</B.Button></B.Form><B.Field label="Page"><B.Input id="page-input" /></B.Field>`);
    assert.equal((await box(page, "#in")).height, 36);
    assert.equal((await box(page, "#out")).height, 32);
    assert.equal((await box(page, "#page-input")).height, 32);
    const label = await box(page, ".basalt-field-label");
    assert.equal(label.font, "13px", "a field's label on the page stays 13/18");
  });

  test("a Form laid out from the card's content and foot puts the actions the card's 20 under the last field, not 20 plus the form's gap", async () => {
    const { page } = await open(`<B.Card style={{ width: 420, maxWidth: "100%" }}><B.Form id="form"><B.CardContent id="c"><B.Field label="Name"><B.Input /></B.Field></B.CardContent><B.CardFooter id="f"><B.Button id="go" type="submit">Save</B.Button></B.CardFooter></B.Form></B.Card>`);
    const field = await box(page, "#c .basalt-input");
    const go = await box(page, "#go");
    assert.equal(Math.round(go.top - field.bottom), 20);
  });

  // Foundations' supported compositions (Astra's fourth review): a Form that is the card's child is block flow; a Field in it is space-4 from a Field and
  // the inset (20) from a card part, since the larger margin wins.
  test("a Form that is the card's child: 16 between two Fields, 20 from a Field to the foot's rule", async () => {
    const { page } = await open(`<B.Card style={{ width: 420, maxWidth: "100%" }}><B.Form id="form"><B.Field label="Name"><B.Input id="a" /></B.Field><B.Field label="Town"><B.Input id="b" /></B.Field><B.CardFooter id="f" divided><span>Saved a minute ago</span></B.CardFooter></B.Form></B.Card>`);
    const a = await page.locator("#a").evaluate((n) => n.closest(".basalt-field").getBoundingClientRect().bottom);
    const b = await page.locator("#b").evaluate((n) => n.closest(".basalt-field").getBoundingClientRect().top);
    assert.equal(Math.round(b - a), 16, "16 between the fields");
    const f = await box(page, "#f");
    const last = await page.locator("#b").evaluate((n) => n.closest(".basalt-field").getBoundingClientRect().bottom);
    assert.equal(Math.round(f.top - last), 20, "the card's 20 above the foot");
    const note = await page.locator("#f span").evaluate((n) => n.getBoundingClientRect().top);
    assert.equal(Math.round(note - f.top), 12, "the divided foot keeps its own space-3 under its rule");
  });

  test("a CardFooter steps its buttons up and nothing else: a plain Input in a foot keeps 32", async () => {
    const { page } = await open(`<B.Card><B.CardFooter><B.Input id="foot-input" aria-label="Note" /><B.Button id="foot-button">Save</B.Button></B.CardFooter></B.Card>`);
    assert.equal((await box(page, "#foot-input")).height, 32);
    assert.equal((await box(page, "#foot-button")).height, 36);
  });

  test("a Field among a Composer's actions in a card form keeps its ordinary size: the composer clears the card context", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Form><B.Composer label="Message" actions={<B.Field label="Tag" id="tag"><B.Input id="tag-input" /></B.Field>} onSend={() => {}} /></B.Form></B.CardContent></B.Card>`);
    assert.equal((await box(page, "#tag-input")).height, 32);
    assert.equal(await page.locator("#tag").evaluate((n) => n.hasAttribute("data-card-form")), false);
  });

  test("a Composer in a card form keeps Send at md and an unsized action at its ordinary size", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Form><B.Composer label="Message" actions={<B.IconButton id="attach" icon={B.PlusGlyph} label="Attach" />} onSend={() => {}} /></B.Form></B.CardContent></B.Card>`);
    assert.equal((await box(page, ".basalt-composer-send")).height, 32, "Send at md");
    assert.equal((await box(page, "#attach")).height, 32, "the app's unsized action at md");
    assert.notEqual((await box(page, ".basalt-composer-field")).radius, "8px", "the composer's field takes no card-form corner");
  });

  test("a dialog opened from a card form holds no card form", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Field label="Outer"><B.Dialog defaultOpen><B.DialogTrigger render={<B.Button id="opener">Open</B.Button>} /><B.DialogContent><B.DialogTitle>Inner</B.DialogTitle><B.Field label="Inner field"><B.Input id="inner" /></B.Field><B.Button id="inner-button">Go</B.Button></B.DialogContent></B.Dialog></B.Field></B.CardContent></B.Card>`);
    assert.equal((await box(page, "#opener")).height, 36, "the opener is in the card's form");
    assert.equal((await box(page, "#inner")).height, 32, "the dialog's field is not");
    assert.equal((await box(page, "#inner-button")).height, 32);
    assert.equal(await page.locator("#inner").evaluate((n) => n.closest(".basalt-field").hasAttribute("data-card-form")), false);
  });

  test("a FormGrid in a card is 36 throughout: its switch row too", async () => {
    const { page } = await open(`<B.Card style={{ width: 760 }}><B.CardContent><B.FormGrid id="grid"><B.Field label="Name"><B.Input id="g-name" /></B.Field><B.FormGridItem><B.Switch id="g-switch">Send a copy</B.Switch></B.FormGridItem></B.FormGrid></B.CardContent></B.Card>`);
    assert.equal(await page.locator("#grid").evaluate((n) => n.hasAttribute("data-card-form")), true);
    assert.equal((await box(page, "#g-name")).height, 36);
    assert.ok((await box(page, ".basalt-form-grid .basalt-choice")).height >= 36, "the switch's row is 36");
  });

  // Astra's review of PR 2: stacked (under the grid's 640), the switch row had stayed 28 beside 36 inputs on a fine pointer.
  for (const [name, wrap, want] of [["ordinary", (x) => x, 36], ["compact", (x) => `<div data-density="compact">${x}</div>`, 32]]) {
    test(`${name}: a stacked FormGrid in a 500px card draws its switch row as tall as its inputs (${want})`, async () => {
      const { page } = await open(wrap(`<B.Card style={{ width: 500, maxWidth: "100%" }}><B.CardContent><B.FormGrid><B.Field label="Name"><B.Input id="s-name" /></B.Field><B.FormGridItem><B.Switch>Send a copy</B.Switch></B.FormGridItem></B.FormGrid></B.CardContent></B.Card>`));
      assert.equal((await box(page, "#s-name")).height, want);
      assert.equal(Math.round((await box(page, ".basalt-form-grid .basalt-choice")).height), want, "the switch's row");
    });
  }

  test("on touch a stacked FormGrid's switch row in a card keeps 44", async () => {
    const { page } = await open(`<B.Card style={{ width: 340, maxWidth: "100%" }}><B.CardContent><B.FormGrid><B.FormGridItem><B.Switch>Send a copy</B.Switch></B.FormGridItem></B.FormGrid></B.CardContent></B.Card>`, PHONE);
    assert.ok((await box(page, ".basalt-form-grid .basalt-choice")).height >= 44);
  });
});

// The decider's answers on PR 2 (Fable, ruled alone; not reviewed by the seats): FileInput and SearchField read the card form's default as Input does.
describe("A′ PR 2, the decider's answers: FileInput and SearchField in a card", () => {
  const FILE = (props = "") => `<B.Card style={{ width: 420, maxWidth: "100%" }}><B.CardContent><B.Field label="Floor plan"><B.FileInput id="file" ${props} /></B.Field></B.CardContent></B.Card>`;

  test("a FileInput in a card's Field is 36 with radius 8; an explicit md stays 32", async () => {
    const { page } = await open(`${FILE()}${FILE('controlSize="md"')}`);
    const file = await box(page, ".basalt-file-input");
    assert.deepEqual([file.height, file.radius], [36, "8px"]);
    assert.equal(await page.locator(".basalt-file-input").nth(1).evaluate((el) => el.getBoundingClientRect().height), 32);
  });

  test("compact steps a FileInput in a card's form to 32 and radius 6", async () => {
    const { page } = await open(`<div data-density="compact">${FILE()}</div>`);
    const file = await box(page, ".basalt-file-input");
    assert.deepEqual([file.height, file.radius], [32, "6px"]);
  });

  test("on touch a FileInput in a card's form is 44", async () => {
    const { page } = await open(FILE(), PHONE);
    assert.equal((await box(page, ".basalt-file-input")).height, 44);
  });

  test("a chosen file's Clear stays 24 in a card's form", async () => {
    const { page } = await open(FILE());
    await page.locator(".basalt-file-input-native").first().setInputFiles({ name: "plan.pdf", mimeType: "application/pdf", buffer: Buffer.from("plan") });
    await settle(page);
    const clear = await box(page, ".basalt-file-input-clear");
    assert.deepEqual([clear.width, clear.height], [24, 24]);
  });

  test("a SearchField in a card over a list stays 32; in a Field in a card it is 36", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.SearchField label="Search the shelf" value="" onValueChange={() => {}} /><ul><li>One</li></ul><B.Field label="Find"><B.SearchField label="Find a title" value="" onValueChange={() => {}} /></B.Field></B.CardContent></B.Card>`);
    const boxes = await page.locator(".basalt-search-box").evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height));
    assert.deepEqual(boxes, [32, 36]);
  });
});

// Astra's second review of PR 2.
describe("A′ PR 2, Astra's second review: a search form, a zero-gap form, and what a Composer resets", () => {
  test("a Form with role=\"search\" in a card is never a card form: its Input and Button stay 32", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Form role="search"><B.Input id="q" aria-label="Search the shelf" /><B.Button id="go" type="submit">Search</B.Button></B.Form></B.CardContent></B.Card>`);
    assert.equal((await box(page, "#q")).height, 32);
    assert.equal((await box(page, "#go")).height, 32);
  });

  test("a Form whose gap the app set to 0 still puts its foot the card's 20 under the content", async () => {
    const { page } = await open(`<B.Card style={{ width: 420, maxWidth: "100%" }}><B.Form style={{ gap: 0 }}><B.CardContent id="c"><B.Field label="Name"><B.Input id="n" /></B.Field></B.CardContent><B.CardFooter><B.Button id="save" type="submit">Save</B.Button></B.CardFooter></B.Form></B.Card>`);
    const field = await box(page, "#n");
    const save = await box(page, "#save");
    assert.equal(Math.round(save.top - field.bottom), 20);
  });

  test("a Switch among a Composer's actions in a card's FormGrid keeps its ordinary row (28 on a fine pointer), not the grid's 36", async () => {
    const { page } = await open(`<B.Card style={{ width: 500, maxWidth: "100%" }}><B.CardContent><B.FormGrid><B.FormGridItem><B.Composer label="Message" actions={<B.Switch id="sw">Urgent</B.Switch>} onSend={() => {}} /></B.FormGridItem></B.FormGrid></B.CardContent></B.Card>`);
    assert.equal(await page.locator("#sw").evaluate((el) => Math.round(el.closest(".basalt-choice").getBoundingClientRect().height)), 28);
  });

  test("a Field among a Composer's actions, in a card's Field, keeps a 13/18 label and a 32 input", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Field label="Reply"><B.Composer label="Message" actions={<B.Field label="Tag" id="tag"><B.Input id="tag-input" /></B.Field>} onSend={() => {}} /></B.Field></B.CardContent></B.Card>`);
    const label = await box(page, "#tag .basalt-field-label");
    assert.deepEqual([label.font, label.line], ["13px", "18px"]);
    assert.equal((await box(page, "#tag-input")).height, 32);
  });
});

// Astra's third review of PR 2.
describe("A′ PR 2, Astra's third review: what draws nothing, an app's gap, a label action, an explicit chip size", () => {
  const top = (page, sel) => page.locator(sel).evaluate((n) => n.getBoundingClientRect().top);
  const bottom = (page, sel) => page.locator(sel).evaluate((n) => n.getBoundingClientRect().bottom);

  test("a hidden input between the content and the foot changes nothing: the actions stay 20 under the content's last line", async () => {
    const { page } = await open(`<B.Card><B.Form><B.CardContent><B.Field label="Name"><B.Input id="n" /></B.Field></B.CardContent><input type="hidden" name="record" /><B.CardFooter><B.Button id="save">Save</B.Button></B.CardFooter></B.Form></B.Card>`);
    assert.equal(Math.round((await top(page, "#save")) - (await bottom(page, "#n"))), 20);
  });

  test("a leading hidden input adds nothing above the content: its words are the rim and 20 from the card's top", async () => {
    const { page } = await open(`<B.Card id="card"><B.Form><input type="hidden" name="record" /><B.CardContent id="c"><p id="p" style={{ margin: 0 }}>Body</p></B.CardContent><B.CardFooter><B.Button>Save</B.Button></B.CardFooter></B.Form></B.Card>`);
    assert.equal(Math.round((await top(page, "#p")) - (await top(page, "#card"))), 21, "the 1px rim and the 20");
  });

  test("a trailing hidden input leaves a header that ends the card its 20", async () => {
    const { page } = await open(`<B.Card id="card"><B.Form><B.CardHeader id="h"><B.CardTitle id="t">Head</B.CardTitle></B.CardHeader><input type="hidden" name="record" /></B.Form></B.Card>`);
    assert.equal(Math.round((await bottom(page, "#card")) - (await bottom(page, "#t"))), 21, "20 and the rim under the title");
  });

  test("a form in a card's content keeps the app's own gap: 8 between two fields when the app says 8", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Form style={{ gap: 8 }}><B.Field label="A" id="a"><B.Input /></B.Field><B.Field label="B" id="b"><B.Input /></B.Field></B.Form></B.CardContent><B.CardFooter><B.Button>Go</B.Button></B.CardFooter></B.Card>`);
    assert.equal(Math.round((await top(page, "#b")) - (await bottom(page, "#a"))), 8);
  });

  test("a card field's label is 14/20 with a labelAction and without; a Composer action's field keeps 13/18", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Field id="la" label="Name" labelAction={<B.TextButton>Suggest a name</B.TextButton>}><B.Input /></B.Field><B.Field id="bare" label="Town"><B.Input /></B.Field><B.Field label="Reply"><B.Composer label="Message" actions={<B.Field label="Tag" id="tag"><B.Input /></B.Field>} onSend={() => {}} /></B.Field></B.CardContent></B.Card>`);
    for (const id of ["#la", "#bare"]) {
      const l = await box(page, `${id} .basalt-field-label`);
      assert.deepEqual([l.font, l.line], ["14px", "20px"], id);
    }
    const t = await box(page, "#tag .basalt-field-label");
    assert.deepEqual([t.font, t.line], ["13px", "18px"]);
  });

  test("a MultiSelect with controlSize=\"lg\" on the page keeps its chips at 32 and radius 6; one that names no size in a card's form is 36 and 8", async () => {
    const { page } = await open(`<div id="page"><B.MultiSelect label="On the page" controlSize="lg" options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} /></div><B.Card><B.CardContent><B.Form><div id="card"><B.MultiSelect label="In a card" options={[{ value: "a", label: "A" }, { value: "b", label: "B" }]} /></div></B.Form></B.CardContent></B.Card>`);
    const pageChip = await box(page, "#page .basalt-chip");
    assert.deepEqual([pageChip.height, pageChip.radius], [32, "6px"]);
    const cardChip = await box(page, "#card .basalt-chip");
    assert.deepEqual([cardChip.height, cardChip.radius], [36, "8px"]);
  });
});

// Astra's fourth review of PR 2: the card's parts own the room by collapsing margins, so what draws nothing counts for nothing.
describe("A′ PR 2, Astra's fourth review: rendered boxes, not siblings", () => {
  const rect = (page, sel) => page.locator(sel).first().evaluate((n) => { const r = n.getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right }; });
  const HEAD = `<B.CardHeader><B.CardTitle id="t">Front desk</B.CardTitle></B.CardHeader>`;
  const FOOT = `<B.CardFooter><B.Button id="go">Save</B.Button></B.CardFooter>`;
  const CONTENT = `<B.CardContent><p id="p" style={{ margin: 0 }}>Body</p></B.CardContent>`;
  for (const [name, between] of [
    ["two hidden inputs", `<input type="hidden" name="a" /><input type="hidden" name="b" />`],
    ["a display: none span", `<span style={{ display: "none" }} />`],
    ["a [hidden] div", `<div hidden />`],
    ["a template", `<template />`],
  ]) {
    test(`${name} between the head and the foot in a card's form: the actions stay 20 under the title`, async () => {
      const { page } = await open(`<B.Card><B.Form>${HEAD}${between}${FOOT}</B.Form></B.Card>`);
      assert.equal(Math.round((await rect(page, "#go")).top - (await rect(page, "#t")).bottom), 20);
    });
    test(`${name} between the body and the foot in a card's form: the actions stay 20 under the body`, async () => {
      const { page } = await open(`<B.Card><B.Form>${CONTENT}${between}${FOOT}</B.Form></B.Card>`);
      assert.equal(Math.round((await rect(page, "#go")).top - (await rect(page, "#p")).bottom), 20);
    });
  }

  test("a display: contents wrapper round the body passes it through: the actions stay 20 under the body", async () => {
    const { page } = await open(`<B.Card><B.Form><div style={{ display: "contents" }}>${CONTENT}</div>${FOOT}</B.Form></B.Card>`);
    assert.equal(Math.round((await rect(page, "#go")).top - (await rect(page, "#p")).bottom), 20);
  });

  test("a hidden foot before a body: the head and the body are 20 apart, nothing more", async () => {
    const { page } = await open(`<B.Card>${HEAD}<B.CardFooter hidden><B.Button>Go</B.Button></B.CardFooter>${CONTENT}</B.Card>`);
    assert.equal(Math.round((await rect(page, "#p")).top - (await rect(page, "#t")).bottom), 20);
  });

  test("a Field, then the body, then the foot, straight in a card's form: 20 from the Field to the body's words and 20 to the actions", async () => {
    const { page } = await open(`<B.Card><B.Form><B.Field label="Name" id="f"><B.Input /></B.Field>${CONTENT}${FOOT}</B.Form></B.Card>`);
    const field = await page.locator("#f").evaluate((n) => n.getBoundingClientRect().bottom);
    assert.equal(Math.round((await rect(page, "#p")).top - field), 20);
    assert.equal(Math.round((await rect(page, "#go")).top - (await rect(page, "#p")).bottom), 20);
  });

  test("card parts outside a Card keep main's geometry: a page Form's body and foot are padded 16, the foot 12 and ruled, 16 apart", async () => {
    const { page } = await open(`<B.Form id="form"><B.CardContent id="c"><p id="p" style={{ margin: 0 }}>Body</p></B.CardContent><B.CardFooter id="foot"><B.Button id="go">Save</B.Button></B.CardFooter></B.Form>`);
    const c = await box(page, "#c");
    assert.deepEqual([c.pt, c.pl], ["16px", "16px"]);
    const foot = await box(page, "#foot");
    assert.deepEqual([foot.pt, foot.pl], ["12px", "16px"]);
    assert.ok(!invisible(foot.shadow), "main's rule");
    assert.equal(Math.round(foot.top - c.bottom), 16, "the form's own gap");
  });

  for (const level of ["outer", "inner"]) {
    test(`Card > Form > Card: a bare Button and one in a Field are 36 at the ${level} level, as the skill draws them`, async () => {
      const { page } = await open(`<B.Card><B.Form><B.CardContent><B.Button id="outer-bare">A</B.Button><B.Field label="F"><B.Button id="outer-field">B</B.Button></B.Field>
        <B.Card><B.CardContent><B.Button id="inner-bare">C</B.Button><B.Field label="G"><B.Button id="inner-field">D</B.Button></B.Field></B.CardContent></B.Card></B.CardContent></B.Form></B.Card>`);
      for (const which of ["bare", "field"]) assert.equal((await box(page, `#${level}-${which}`)).height, 36, `${level} ${which}`);
    });
  }

  test("on a compact phone a card form's Textarea and NumberField group are drawn at 44 with radius 8", async () => {
    const { page } = await open(`<div data-density="compact"><B.Card><B.CardContent><B.Field label="Note"><B.Textarea id="ta" /></B.Field><B.Field label="Copies"><B.NumberField aria-label="Copies" defaultValue={2} /></B.Field></B.CardContent></B.Card></div>`, PHONE);
    assert.equal((await box(page, "#ta")).radius, "8px");
    const group = await box(page, ".basalt-number-group");
    assert.deepEqual([group.height, group.radius], [44, "8px"]);
  });
});

// Astra's fifth review of PR 2.
describe("A′ PR 2, Astra's fifth review: a choice card's own type, a card in a dialog's form", () => {
  test("a ChoiceCard keeps its title at 14/20 and 600 and its description at 13/18, 2 under it", async () => {
    const { page } = await open(`<B.ChoiceCardGroup aria-label="Plan"><B.ChoiceCard name="p" value="a" title="Monthly" description="Billed on the first." /></B.ChoiceCardGroup>`);
    const t = await box(page, ".basalt-choice-card-title");
    assert.deepEqual([t.font, t.line, t.weight, t.tracking], ["14px", "20px", "600", "normal"]);
    const d = await box(page, ".basalt-choice-card-description");
    assert.deepEqual([d.font, d.line, d.marginTop], ["13px", "18px", "2px"]);
  });

  test("Card > Dialog > Form > Card: the inner card's bare Button is 32, a Button in its Field 36 (the skill draws the same)", async () => {
    const { page } = await open(`<B.Card><B.CardContent><B.Dialog defaultOpen><B.DialogContent><B.DialogTitle>Edit</B.DialogTitle><B.Form><B.Card><B.CardContent><B.Button id="bare">Bare</B.Button><B.Field label="F"><B.Button id="in-field">In a field</B.Button></B.Field></B.CardContent></B.Card></B.Form></B.DialogContent></B.Dialog></B.CardContent></B.Card>`);
    assert.equal((await box(page, "#bare")).height, 32);
    assert.equal((await box(page, "#in-field")).height, 36);
  });
});

// The owner's change on PR 2 (his thumbs up, 29 Nov 2026): "these card icon buttons (history and copy) - icon should be in the upper right of the card, same
// level/height as the title (workshop notes) and no border. the icon contrast would brighten on hover but there shouldn't be a visible bordered button."
describe("A′ PR 2, the owner's change: the head's action is a ghost icon on the title's line", () => {
  const HEAD = (dir = "ltr", extra = "") => `<div dir="${dir}"><B.Card id="card" style={{ width: 340, maxWidth: "100%" }}><B.CardHeader divided action={<B.IconButton id="act" icon={B.HistoryGlyph} label="Show earlier messages" ${extra} />}><B.CardTitle id="title">Workshop notes</B.CardTitle><B.CardDescription id="desc">What the mechanic found on the bench, newest first, with the parts it needs.</B.CardDescription></B.CardHeader><B.CardContent><span id="body">Body</span></B.CardContent></B.Card></div>`;
  const read = (page) => page.evaluate(() => {
    const act = document.getElementById("act"); const glyph = act.querySelector("svg, .basalt-icon"); const s = getComputedStyle(act);
    const a = act.getBoundingClientRect(); const g = glyph.getBoundingClientRect(); const t = document.getElementById("title").getBoundingClientRect(); const c = document.getElementById("card").getBoundingClientRect();
    return { border: s.borderTopWidth, shadow: s.boxShadow, bg: s.backgroundColor, colour: getComputedStyle(glyph).color, edge: act.getAttribute("data-edge"), variant: act.getAttribute("data-variant"), a: { top: a.top, bottom: a.bottom, height: a.height, left: a.left, right: a.right }, g: { left: g.left, right: g.right }, t: { top: t.top }, c: { left: c.left, right: c.right } };
  });
  const colour = (page, css) => page.evaluate((v) => { const i = document.createElement("i"); i.style.color = v; document.body.append(i); const out = getComputedStyle(i).color; i.remove(); return out; }, css);

  for (const [name, options] of [["1440", DESKTOP], ["390", PHONE]]) {
    test(`${name}: ghost at rest (no border, fill or edge), its glyph's box centred on the title's first line, its glyph's end edge on the card's 20`, async () => {
      const { page } = await open(HEAD(), options);
      const r = await read(page);
      assert.deepEqual([r.variant, r.edge], ["ghost", "end"], "ghost, hung at the end");
      assert.equal(r.bg, "rgba(0, 0, 0, 0)", "no fill at rest");
      assert.ok(invisible(r.shadow) && (r.border === "0px"), "no border at rest");
      assert.equal(r.colour, await colour(page, "var(--basalt-text-secondary)"), "the glyph in secondary ink");
      assert.equal(Math.round((r.a.top + r.a.bottom) / 2), Math.round(r.t.top + 12 - LIFT), "centred on the title's first 24px line, lifted by size-icon-lift (DECISIONS 468)");
      assert.equal(Math.round(r.c.right - 1 - r.g.right), 20, "the glyph's end edge on the card's 20");
      assert.equal(Math.round(r.a.height), name === "390" ? 44 : 32, "the target kept");
      const desc = await box(page, "#desc");
      const head = await box(page, "#card .basalt-card-header");
      assert.equal(Math.round(head.bottom - desc.bottom), 20, "the divided head's 20 under the description is unchanged");
    });
  }

  test("hover lifts the glyph to primary (ghost's own hover)", async () => {
    const { page } = await open(HEAD());
    await page.locator("#act").hover();
    await settle(page);
    assert.equal((await read(page)).colour, await colour(page, "var(--basalt-text-primary)"));
  });

  test("right to left: the action sits at the start-side rim with its glyph on the card's 20", async () => {
    const { page } = await open(HEAD("rtl"));
    const r = await read(page);
    assert.equal(Math.round(r.g.left - (r.c.left + 1)), 20);
  });

  test("an app's own variant wins: an outline action keeps its edge and is not hung", async () => {
    const { page } = await open(HEAD("ltr", `variant="outline"`));
    const r = await read(page);
    assert.deepEqual([r.variant, r.edge], ["outline", null]);
  });

  test("the action never pushes the title down or the head taller", async () => {
    const { page } = await open(`<B.Card id="card"><B.CardHeader id="h" action={<B.IconButton icon={B.CopyGlyph} label="Copy" />}><B.CardTitle id="t">Notes</B.CardTitle></B.CardHeader><B.CardContent><span id="b">Body</span></B.CardContent></B.Card>`);
    const t = await box(page, "#t");
    const card = await box(page, "#card");
    assert.equal(Math.round(t.top - card.top), 21, "the title 20 under the rim");
    assert.equal(Math.round((await box(page, "#b")).top - t.bottom), 20, "and the body 20 under the title");
  });
});
