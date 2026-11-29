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
    test(`${name}: the header, content and footer are inset 20, the footer 0 above`, async () => {
      const { page, errors } = await open(wrap(CARD));
      const head = await box(page, "#head");
      assert.deepEqual([head.pt, head.pr, head.pl], ["20px", "20px", "20px"]);
      assert.equal(head.pb, "0px", "an ordinary head has no inset under it: the content's 20 is the gap");
      const content = await box(page, "#content");
      assert.deepEqual([content.pt, content.pr, content.pb, content.pl], ["20px", "20px", "20px", "20px"]);
      const foot = await box(page, "#foot");
      assert.deepEqual([foot.pt, foot.pr, foot.pb, foot.pl], ["0px", "20px", "20px", "20px"]);
      assert.ok(invisible(foot.shadow), `the foot draws no rule (${foot.shadow})`);
      assert.deepEqual(errors, []);
    });
  }

  test("at 390 on touch the inset is still 20", async () => {
    const { page } = await open(CARD, PHONE);
    for (const id of ["#head", "#content"]) assert.equal((await box(page, id)).pl, "20px", id);
    assert.equal((await box(page, "#foot")).pr, "20px");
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
    const { page } = await open(`<B.Card style={{ width: 420, maxWidth: "100%" }}><B.CardHeader id="head"><B.CardTitle>Seats</B.CardTitle></B.CardHeader><B.CardFooter><B.Button>Hold</B.Button></B.CardFooter></B.Card>`);
    assert.equal((await box(page, "#head")).pb, "20px");
  });

  test("a divided foot draws its rule, space-3 above and below", async () => {
    const { page } = await open(`<B.Card style={{ width: 420, maxWidth: "100%" }}><B.CardContent>Body</B.CardContent><B.CardFooter id="foot" divided><span>Updated 4 minutes ago</span></B.CardFooter></B.Card>`);
    const foot = await box(page, "#foot");
    assert.deepEqual([foot.pt, foot.pb], ["12px", "12px"]);
    assert.ok(!invisible(foot.shadow), "the rule");
  });
});

describe("A′ PR 2: the divided head and its action (the owner's fault in A′)", () => {
  const HEAD = `<B.Card style={{ width: 300 }}>
    <B.CardHeader id="head" divided action={<B.IconButton id="action" icon={B.CopyGlyph} label="Copy the log" variant="outline" />}>
      <B.CardTitle id="title">The front desk's log, kept through the night shift</B.CardTitle>
      <B.CardDescription id="desc">Ask about a parcel, a room key or the car park, and the desk answers here.</B.CardDescription>
    </B.CardHeader>
    <B.CardContent id="content">Body</B.CardContent>
  </B.Card>`;

  for (const [name, options] of [["1440", DESKTOP], ["390", PHONE]]) {
    test(`${name}: a two-line description has 20 under its last line before the rule; the head is 20 on every side`, async () => {
      const { page } = await open(HEAD, options);
      const head = await box(page, "#head");
      const desc = await box(page, "#desc");
      assert.ok(desc.height >= 40, `the description wraps to two lines or more (${desc.height})`);
      assert.deepEqual([head.pt, head.pr, head.pb, head.pl], ["20px", "20px", "20px", "20px"]);
      assert.equal(Math.round(head.bottom - desc.bottom), 20, "20 from the description's last line to the rule");
      assert.ok(!invisible(head.shadow), "the rule under the head");
      assert.equal((await box(page, "#content")).pt, "20px", "and 20 under the rule");
    });

    test(`${name}: the action keeps its square, top-aligned, space-3 from the words, while the words wrap`, async () => {
      const { page } = await open(HEAD, options);
      const action = await box(page, "#action");
      const title = await box(page, "#title");
      assert.equal(action.width, action.height, `square (${action.width}×${action.height})`);
      assert.ok(action.height >= (name === "390" ? 44 : 32), `its size (${action.height})`);
      assert.ok(title.height > 24, "the title wraps");
      assert.equal(Math.round(action.top), Math.round(title.top), "top-aligned with the title");
      const words = await box(page, ".basalt-card-header-words");
      assert.equal(Math.round(action.left - words.right), 12, "space-3 from the words");
    });
  }

  test("in forced colours the divided head's rule is a real CanvasText border, and the head's height holds", async () => {
    const { page } = await open(HEAD);
    const plain = await box(page, "#head");
    await page.emulateMedia({ forcedColors: "active" });
    const forced = await page.locator("#head").evaluate((n) => { const s = getComputedStyle(n); return { width: s.borderBottomWidth, style: s.borderBottomStyle, height: n.getBoundingClientRect().height }; });
    assert.deepEqual([forced.width, forced.style], ["1px", "solid"]);
    assert.equal(Math.round(forced.height), Math.round(plain.height), "nothing moves");
  });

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

  test("a Form whose fields sit straight in it keeps its 16 between the fields and above the foot (Astra's review of PR 2)", async () => {
    const { page } = await open(`<B.Card style={{ width: 420, maxWidth: "100%" }}><B.Form id="form"><B.Field label="Name"><B.Input id="a" /></B.Field><B.Field label="Town"><B.Input id="b" /></B.Field><B.CardFooter id="f" divided><span>Saved a minute ago</span></B.CardFooter></B.Form></B.Card>`);
    const a = await page.locator("#a").evaluate((n) => n.closest(".basalt-field").getBoundingClientRect().bottom);
    const b = await page.locator("#b").evaluate((n) => n.closest(".basalt-field").getBoundingClientRect().top);
    assert.equal(Math.round(b - a), 16, "16 between the fields");
    const f = await box(page, "#f");
    const last = await page.locator("#b").evaluate((n) => n.closest(".basalt-field").getBoundingClientRect().bottom);
    assert.equal(Math.round(f.top - last), 16, "16 above the foot");
    assert.equal(f.pt, "12px", "the divided foot keeps its own space-3");
    // Geometry only, whichever CSS supplies the room (Astra's third review: the mechanism's own values had been asserted).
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

  test("a leading hidden input adds nothing above the content: it starts at the card's rim", async () => {
    const { page } = await open(`<B.Card id="card"><B.Form><input type="hidden" name="record" /><B.CardContent id="c"><p style={{ margin: 0 }}>Body</p></B.CardContent><B.CardFooter><B.Button>Save</B.Button></B.CardFooter></B.Form></B.Card>`);
    assert.equal(Math.round((await top(page, "#c")) - (await top(page, "#card"))), 1, "the 1px rim and nothing more");
  });

  test("a trailing hidden input leaves a header that ends the card its 20", async () => {
    const { page } = await open(`<B.Card><B.Form><B.CardHeader id="h"><B.CardTitle>Head</B.CardTitle></B.CardHeader><input type="hidden" name="record" /></B.Form></B.Card>`);
    assert.equal((await box(page, "#h")).pb, "20px");
  });

  test("a mixed form keeps the app's own gap: 8 between two fields when the app says 8", async () => {
    const { page } = await open(`<B.Card><B.Form style={{ gap: 8 }}><B.Field label="A" id="a"><B.Input /></B.Field><B.Field label="B" id="b"><B.Input /></B.Field><B.CardFooter><B.Button>Go</B.Button></B.CardFooter></B.Form></B.Card>`);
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
