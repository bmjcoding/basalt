// The shadcn logic audit, fix PR 1: form data (DECISIONS 479, 480; `.review/council/shadcn-logic-audit/ranked.md`, items 2, 3, 4, 23 and P1 for DateField;
// Neon's review of #207 is in `review-fix1-neon.md`). Item 5 (an async validator holding the submit) and NumberField's veto moved to the backlog after
// that review, so their behaviour is main's and they have no test here. Each test fails on the code before the fix. Driven in Chromium against the built package. Written, not run (DECISIONS 359). Synthetic data only.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const open = async (body) => {
  const { page, errors } = await fixturePage(browser, body, { viewport: { width: 1280, height: 900 } });
  await settle(page);
  page.errors = errors;
  return page;
};
// `window.sent` is each `onFormSubmit`'s values, a File written as its name, so the test reads what the app was handed.
const PRELUDE = `
window.sent = [];
const named = (value) => (value instanceof File ? "file:" + value.name : Array.isArray(value) ? value.map(named) : value);
window.take = (values) => { window.sent.push(Object.fromEntries(Object.entries(values).map(([k, v]) => [k, named(v)]))); };
`;
const render = (jsx) => `${PRELUDE}\ncreateRoot(document.getElementById("root")).render(${jsx});`;
const sent = (page) => page.evaluate(() => window.sent);
const frames = (page, n = 2) => page.evaluate(async (n) => { for (let i = 0; i < n; i += 1) await new Promise((r) => requestAnimationFrame(() => r())); }, n);

describe("item 2: ChoiceCard in a Basalt Form", () => {
  test("a required card left unchecked refuses the submit and takes focus; checked, its value reaches onFormSubmit", async () => {
    const page = await open(render(`<B.Form onFormSubmit={window.take}>
      <B.ChoiceCard multiple required name="terms" title="I accept the terms" data-testid="terms" />
      <button id="go">Send</button>
    </B.Form>`));
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [], "an unchecked required card is not sent");
    assert.ok(await page.getByTestId("terms").evaluate((el) => el === document.activeElement), "the card takes focus");
    await page.getByTestId("terms").check({ force: true });
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [{ terms: "on" }]);
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("a radio group gives the chosen value (null when none); checkboxes that share a name give the checked values; a disabled card is left out", async () => {
    const page = await open(render(`<B.Form onFormSubmit={window.take}>
      <B.ChoiceCardGroup aria-label="Plan">
        <B.ChoiceCard name="plan" value="team" title="Team" data-testid="team" />
        <B.ChoiceCard name="plan" value="scale" title="Scale" data-testid="scale" />
      </B.ChoiceCardGroup>
      <B.ChoiceCardGroup multiple aria-label="Add-ons">
        <B.ChoiceCard multiple name="addons" value="sso" title="SSO" data-testid="sso" />
        <B.ChoiceCard multiple name="addons" value="audit" title="Audit log" data-testid="audit" />
        <B.ChoiceCard multiple name="addons" value="retention" title="Retention" disabled defaultChecked />
      </B.ChoiceCardGroup>
      <button id="go">Send</button>
    </B.Form>`));
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [{ plan: null, addons: [] }]);
    await page.getByTestId("scale").check({ force: true });
    await page.getByTestId("sso").check({ force: true });
    await page.getByTestId("audit").check({ force: true });
    await page.locator("#go").click();
    assert.deepEqual((await sent(page))[1], { plan: "scale", addons: ["sso", "audit"] });
    // Native FormData agrees.
    assert.deepEqual(await page.evaluate(() => { const d = new FormData(document.querySelector("form")); return [d.getAll("plan"), d.getAll("addons")]; }), [["scale"], ["sso", "audit"]]);
    await page.close();
  });

  test("a required radio group with nothing chosen refuses the submit; outside a Form the card is the native input it was", async () => {
    let page = await open(render(`<B.Form onFormSubmit={window.take}>
      <B.ChoiceCard name="plan" value="team" title="Team" required data-testid="team" />
      <B.ChoiceCard name="plan" value="scale" title="Scale" required />
      <button id="go">Send</button>
    </B.Form>`));
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), []);
    assert.ok(await page.getByTestId("team").evaluate((el) => el === document.activeElement), "the first card of the group takes focus");
    await page.close();
    page = await open(render(`<form id="f" onSubmit={(e) => { e.preventDefault(); window.sent.push([...new FormData(e.currentTarget)]); }}>
      <B.ChoiceCard multiple name="terms" value="yes" title="I accept" defaultChecked /><button id="go">Send</button></form>`));
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [[["terms", "yes"]]]);
    await page.close();
  });

  test("a card whose `form` names another form takes no part: it neither refuses the surrounding Form's submit nor joins its values", async () => {
    const page = await open(render(`<><form id="other" />
      <B.Form onFormSubmit={window.take}>
        <B.ChoiceCard multiple required form="other" name="terms" title="I accept the terms" data-testid="terms" />
        <B.ChoiceCard multiple name="news" value="yes" title="Send me news" defaultChecked />
        <button id="go">Send</button>
      </B.Form></>`));
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [{ news: "yes" }]);
    assert.equal(await page.getByTestId("terms").evaluate((el) => el === document.activeElement), false, "focus is not taken to another form's card");
    await page.close();
  });

  test("outside a Form nothing is registered: a standalone Field's validator sees no card in its form values", async () => {
    const page = await open(render(`<>
      <B.ChoiceCard multiple name="terms" title="I accept" defaultChecked />
      <B.Field name="note" label="Note" validationMode="onChange" validate={(value, values) => { window.seen = Object.keys(values); return null; }}><B.Input data-testid="note" /></B.Field>
    </>`));
    await page.getByTestId("note").fill("x");
    await frames(page);
    assert.deepEqual(await page.evaluate(() => window.seen), ["note"]);
    await page.close();
  });

  test("cards in a portal inside the Form find their siblings; a checkbox group with all but one card disabled still gives a list", async () => {
    const page = await open(`import { createPortal } from "react-dom";
      ${PRELUDE}
      function App() {
        return <B.Form onFormSubmit={window.take}>
          {createPortal(<div>
            <B.ChoiceCard name="plan" value="team" title="Team" data-testid="team" />
            <B.ChoiceCard name="plan" value="scale" title="Scale" />
          </div>, document.body)}
          <B.ChoiceCard multiple name="addons" value="sso" title="SSO" data-testid="sso" />
          <B.ChoiceCard multiple name="addons" value="audit" title="Audit log" disabled />
          <button id="go">Send</button>
        </B.Form>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await page.getByTestId("team").check({ force: true });
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [{ plan: "team", addons: [] }], "the later, unchecked portaled card does not overwrite the choice with null");
    await page.getByTestId("sso").check({ force: true });
    await page.locator("#go").click();
    assert.deepEqual((await sent(page))[1], { plan: "team", addons: ["sso"] });
    await page.close();
  });
});

describe("item 3: files in onFormSubmit", () => {
  const pick = (page, names) => page.locator("input[type=file]").setInputFiles(names.map((name) => ({ name, mimeType: "application/pdf", buffer: Buffer.from(`%PDF ${name}`) })));

  test("FileInput in a Field: two files arrive in onFormSubmit as File objects, as native FormData has them; none is []", async () => {
    const page = await open(render(`<B.Form onFormSubmit={window.take}>
      <B.Field name="proof" label="Proof of address"><B.FileInput multiple /></B.Field>
      <button id="go">Send</button>
    </B.Form>`));
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [{ proof: [] }]);
    await pick(page, ["lease.pdf", "bill.pdf"]);
    await page.locator("#go").click();
    assert.deepEqual((await sent(page))[1], { proof: ["file:lease.pdf", "file:bill.pdf"] });
    assert.deepEqual(await page.evaluate(() => new FormData(document.querySelector("form")).getAll("proof").map((f) => f.name)), ["lease.pdf", "bill.pdf"]);
    await page.close();
  });

  test("a Field validator is handed the files, not a path", async () => {
    const page = await open(render(`<B.Form onFormSubmit={window.take}>
      <B.Field name="proof" label="Proof" validate={(value) => { window.checked = Array.isArray(value) ? value.map((f) => f.name) : String(value); return null; }}><B.FileInput multiple /></B.Field>
      <button id="go">Send</button>
    </B.Form>`));
    await pick(page, ["lease.pdf", "bill.pdf"]);
    await page.locator("#go").click();
    assert.deepEqual(await page.evaluate(() => window.checked), ["lease.pdf", "bill.pdf"]);
    await page.close();
  });

  for (const mode of ["onChange", "onBlur"]) {
    test(`a Field validator gets the files on ${mode === "onChange" ? "change" : "blur"} (validationMode "${mode}")`, async () => {
      const page = await open(render(`<B.Form onFormSubmit={window.take}>
        <B.Field name="proof" label="Proof" validationMode="${mode}" validate={(value) => { (window.checked ??= []).push(Array.isArray(value) ? value.map((f) => f.name) : String(value)); return null; }}><B.FileInput multiple /></B.Field>
        <button id="go" type="button">Elsewhere</button>
      </B.Form>`));
      await pick(page, ["lease.pdf", "bill.pdf"]);
      if (mode === "onBlur") { await page.locator("input[type=file]").focus(); await page.locator("#go").focus(); }
      await frames(page);
      const checked = await page.evaluate(() => window.checked ?? []);
      assert.ok(checked.length > 0, "the validator ran");
      for (const one of checked) assert.deepEqual(one, ["lease.pdf", "bill.pdf"], "never a path string");
      await page.close();
    });
  }

  test("after a refused submit, picking files revalidates with the files", async () => {
    const page = await open(render(`<B.Form onFormSubmit={window.take}>
      <B.Field name="proof" label="Proof" error="Add a PDF." validate={(value) => { (window.checked ??= []).push(Array.isArray(value) ? value.length : String(value)); return Array.isArray(value) && value.length ? null : "Add a PDF."; }}><B.FileInput multiple /></B.Field>
      <button id="go">Send</button>
    </B.Form>`));
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [], "an empty field is refused");
    await pick(page, ["lease.pdf"]);
    await frames(page);
    const checked = await page.evaluate(() => window.checked);
    assert.deepEqual(checked, [0, 1], "the submit's validation, then the change's, both with the files");
    await page.close();
  });

  test("FileDrop in a Field: the queue's files arrive in onFormSubmit as File objects", async () => {
    const page = await open(`${PRELUDE}
      function App() {
        const queue = B.useFileQueue({ noun: ["photo", "photos"], typesLabel: "JPEG or PNG" });
        return <B.Form onFormSubmit={window.take}>
          <B.Field name="labels" label="Label photos" description="JPEG or PNG."><B.FileDrop queue={queue} accept="image/jpeg,image/png" /></B.Field>
          <B.FileRows queue={queue} label="Label photos" />
          <button id="go" type="submit">Send</button>
        </B.Form>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await page.locator("input[type=file]").setInputFiles([
      { name: "front.jpg", mimeType: "image/jpeg", buffer: Buffer.from("front") },
      { name: "back.jpg", mimeType: "image/jpeg", buffer: Buffer.from("back") },
    ]);
    await frames(page);
    await page.locator("#go").click();
    assert.deepEqual(await sent(page), [{ labels: ["file:front.jpg", "file:back.jpg"] }]);
    await page.close();
  });
});

describe("item 4: a canceled reset", () => {
  // The app's own reset listener cancels every reset while `window.cancelReset` is set.
  const FORM = (field) => render(`<form id="f" ref={(f) => { if (f && !f.dataset.heard) { f.dataset.heard = "1"; f.addEventListener("reset", (e) => { if (window.cancelReset) e.preventDefault(); }); } }}>
    ${field}<button type="reset" id="reset">Reset</button></form>`);

  test("DateField: a canceled reset keeps the edit; one that goes through restores the default", async () => {
    const page = await open(FORM(`<B.Field label="Day" name="day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`));
    const input = page.locator("input.basalt-date-field-input");
    await input.fill("12/20/2026");
    await input.blur();
    await page.evaluate(() => { window.cancelReset = true; });
    await page.locator("#reset").click();
    await page.waitForTimeout(50);
    assert.equal(await input.inputValue(), "12/20/2026", "the edit stays");
    assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), ["2026-12-20"]);
    // A reset from script, canceled, keeps it too.
    await page.evaluate(() => document.getElementById("f").reset());
    await page.waitForTimeout(50);
    assert.equal(await input.inputValue(), "12/20/2026");
    await page.evaluate(() => { window.cancelReset = false; });
    await page.locator("#reset").click();
    await page.waitForTimeout(50);
    assert.equal(await input.inputValue(), "12/10/2026", "a reset that goes through restores the default");
    assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), ["2026-12-10"]);
    await page.close();
  });

  test("NumberField: a canceled reset keeps the draft and its validity; one that goes through ends it", async () => {
    const page = await open(FORM(`<B.Field label="Pressure" name="psi"><B.NumberField defaultValue={65} min={20} max={120} locale="en-US" /></B.Field>`));
    const input = page.locator(".basalt-number-input");
    await input.fill("85 PSI");
    await input.blur();
    await page.evaluate(() => { window.cancelReset = true; });
    await page.locator("#reset").click();
    await page.waitForTimeout(50);
    assert.equal(await input.inputValue(), "85 PSI", "the draft stays");
    assert.equal(await input.evaluate((el) => el.validationMessage), "Enter a number.");
    await page.evaluate(() => { window.cancelReset = false; });
    await page.locator("#reset").click();
    await page.waitForTimeout(50);
    assert.equal(await input.evaluate((el) => el.validationMessage), "", "a reset that goes through ends the draft");
    await page.close();
  });
});

describe("item 4: NumberField with `form`", () => {
  test("a reset of the form named by `form` ends the draft; a canceled one keeps it", async () => {
    const page = await open(render(`<><form id="other" ref={(f) => { if (f && !f.dataset.heard) { f.dataset.heard = "1"; f.addEventListener("reset", (e) => { if (window.cancelReset) e.preventDefault(); }); } }} />
      <B.NumberField form="other" name="psi" aria-label="Pressure" defaultValue={65} locale="en-US" /></>`));
    const input = page.locator(".basalt-number-input");
    await input.fill("85 PSI");
    await input.blur();
    await page.evaluate(() => { window.cancelReset = true; document.getElementById("other").reset(); });
    await page.waitForTimeout(50);
    assert.equal(await input.evaluate((el) => el.validationMessage), "Enter a number.", "a canceled reset keeps the draft");
    await page.evaluate(() => { window.cancelReset = false; document.getElementById("other").reset(); });
    await page.waitForTimeout(50);
    assert.equal(await input.evaluate((el) => el.validationMessage), "", "the named form's reset ends it");
    await page.close();
  });
});

describe("item 23: FileInput follows a `form` prop changed after mount", () => {
  test("a reset of the new form clears the face and tells the app", async () => {
    const page = await open(`${PRELUDE}
      function App() {
        const [form, setForm] = React.useState("a");
        window.move = () => setForm("b");
        return <><form id="a" /><form id="b" /><B.FileInput form={form} name="proof" aria-label="Proof" onValueChange={(files) => { (window.told ??= []).push(files.length); }} /></>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await page.evaluate(() => window.move());
    await frames(page);
    await page.locator("input[type=file]").setInputFiles([{ name: "lease.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF") }]);
    assert.equal((await page.locator(".basalt-file-input-line").textContent()).trim(), "lease.pdf");
    await page.evaluate(() => document.getElementById("b").reset());
    await page.waitForTimeout(50);
    assert.equal((await page.locator(".basalt-file-input-line").textContent()).trim(), "No file chosen");
    assert.deepEqual(await page.evaluate(() => window.told), [1, 0]);
    await page.close();
  });
});

describe("P1: a vetoed edit (DateField)", () => {
  test("DateField: a date the app vetoes is put back to the held date when the form submits", async () => {
    const page = await open(render(`<B.Form onFormSubmit={window.take}>
      <B.Field name="day" label="Day"><B.DateField today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 10 }} onValueChange={(value, details) => { if (value && value.day > 15) details.cancel(); }} /></B.Field>
      <button id="go">Send</button>
    </B.Form>`));
    const input = page.locator("input.basalt-date-field-input");
    await input.fill("12/20/2026");
    assert.equal(await input.inputValue(), "12/20/2026");
    await input.press("Enter");
    await frames(page);
    assert.deepEqual(await sent(page), [{ day: "2026-12-10" }]);
    assert.equal(await input.inputValue(), "12/10/2026");
    await page.close();
  });
});
