// Blocks H1, the date field (section 7: reading text in the box, the form contract, validation modes, the blocks' behaviour). Driven in Chromium against
// the built package. `onFormSubmit`'s value and `FormData.getAll(name)` are compared, one entry each, in every case the decision lists. Written by the
// builder; not run under the pause (DECISIONS 330 and 359).
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1280, height: 900 } };
const open = async (body, options = {}) => {
  const { page, errors } = await fixturePage(browser, body, { ...DESKTOP, ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
const TODAY = "{ year: 2026, month: 12, day: 3 }";

/**
 * A page holding `field` in a Basalt Form (id "f"): window.sent is each onFormSubmit's values, window.data each submit's FormData entries for `name`.
 * `native` makes the outer form a plain <form> instead.
 */
const formPage = (field, { name = "day", native = false, extra = "", formProps = "" } = {}) => `
  function App() {
    const [, force] = React.useState(0);
    window.rerender = () => force((n) => n + 1);
    const record = (event) => { window.data = [...(window.data ?? []), new FormData(event.currentTarget).getAll(${JSON.stringify(name)})]; };
    return ${native
      ? `<form id="f" ${formProps} onSubmit={(event) => { record(event); event.preventDefault(); }}>${field}<button id="go">Send</button><button id="skip" formNoValidate>Send without checking</button><button type="reset" id="reset">Reset</button></form>`
      : `<B.Form id="f" ${formProps} onSubmit={(event) => { record(event); event.preventDefault(); }} onFormSubmit={(values) => { window.sent = [...(window.sent ?? []), values]; }}>${field}<button id="go">Send</button><button id="skip" formNoValidate>Send without checking</button><button type="reset" id="reset">Reset</button></B.Form>`}
    ${extra};
  }
  createRoot(document.getElementById("root")).render(<App />);`;
const box = (page, scope = "") => page.locator(`${scope} input.basalt-date-field-input`).first();
const type = async (page, text, scope = "") => { const input = box(page, scope); await input.fill(text); await input.blur(); };
const sent = (page) => page.evaluate(() => ({ sent: window.sent ?? [], data: window.data ?? [] }));
const keyOf = (values, name = "day") => (values && Object.hasOwn(values, name) ? values[name] : undefined);

describe("reading text in the box (2.3)", () => {
  const words = {
    format: "Enter a date as MM/DD/YYYY.",
    year: "Enter the year in full, as MM/DD/YYYY.",
    month: "There is no month 13. Enter a date as MM/DD/YYYY.",
    days: "February 2027 has 28 days.",
    range: "Choose a day from Dec 1, 2026 to Jan 30, 2027.",
    unavailable: "Sun, Dec 6: Closed Sundays and Mondays. Choose another day.",
  };
  const field = `<B.Field label="Day" reserveError><B.DateField today={${TODAY}} min={{ year: 2026, month: 12, day: 1 }} max={{ year: 2027, month: 1, day: 30 }} day={(d) => (d.month === 12 && d.day === 6 ? { unavailable: "Closed Sundays and Mondays" } : undefined)} onValueChange={(v) => { window.changes = [...(window.changes ?? []), v]; }} /></B.Field>`;

  test("every row of the words table, shown at blur in the field's error seat, the value kept and onValueChange never called with a draft", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(${field});`);
    for (const [text, said] of [["12/3", words.format], ["12/03/26", words.year], ["13/03/2026", words.month], ["02/30/2027", words.days], ["11/30/2026", words.range], ["12/06/2026", words.unavailable]]) {
      await type(page, text);
      assert.equal(await box(page).inputValue(), text, `${text} stays as typed`);
      assert.equal((await page.locator(".basalt-field-error").textContent()).trim(), said, text);
      assert.equal(await box(page).getAttribute("aria-invalid"), "true");
    }
    assert.equal(await page.evaluate(() => window.changes), undefined, "no draft reached onValueChange");
    await page.close();
  });

  test("02/30 never becomes 03/02; a date is rewritten at blur in the two-digit form; clearing calls onValueChange(null) once", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(${field});`);
    await type(page, "02/30/2027");
    assert.equal(await box(page).inputValue(), "02/30/2027");
    await type(page, "12/3/2026");
    assert.equal(await box(page).inputValue(), "12/03/2026");
    await type(page, "   ");
    assert.deepEqual(await page.evaluate(() => window.changes), [{ year: 2026, month: 12, day: 3 }, null]);
    await page.close();
  });

  test("the hint: the pattern while empty, the date in the medium form once set; an app's description replaces it; no placeholder", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(<>${field}<B.Field label="Other" description="Any weekday."><B.DateField today={${TODAY}} /></B.Field></>);`);
    const hint = () => page.locator(".basalt-field-description").first().textContent();
    assert.equal(await hint(), "MM/DD/YYYY");
    await type(page, "12/10/2026");
    assert.equal(await hint(), "Thu, Dec 10, 2026");
    assert.equal(await page.locator(".basalt-field-description").nth(1).textContent(), "Any weekday.");
    assert.equal(await box(page).getAttribute("placeholder"), null);
    assert.equal(await box(page).getAttribute("inputmode"), null);
    assert.equal(await box(page).getAttribute("autocorrect"), "off");
    await page.close();
  });

  test("a paste is kept; a composing key is ignored; Alt+Down opens the calendar", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(${field});`);
    await box(page).focus();
    await page.evaluate(() => { const input = document.querySelector("input.basalt-date-field-input"); const data = new DataTransfer(); data.setData("text/plain", "Dec 3 2026"); input.dispatchEvent(new ClipboardEvent("paste", { clipboardData: data, bubbles: true, cancelable: true })); });
    await page.keyboard.insertText("Dec 3 2026");
    assert.equal(await box(page).inputValue(), "Dec 3 2026");
    await page.evaluate(() => document.querySelector("input.basalt-date-field-input").dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", altKey: true, isComposing: true, bubbles: true })));
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0, "a composing key opens nothing");
    await page.keyboard.press("Alt+ArrowDown");
    await page.locator(".basalt-calendar-popover").waitFor();
    await page.close();
  });

  for (const [locale, typed] of [["en-GB", "03/12/2026"], ["de-DE", "03.12.2026"], ["ja-JP", "2026/12/03"], ["ar-EG", "٠٣/١٢/٢٠٢٦"]]) {
    test(`${locale}: the locale's order and digits are read, and ISO`, async () => {
      const page = await open(`createRoot(document.getElementById("root")).render(<B.Field label="Day"><B.DateField locale="${locale}" today={${TODAY}} onValueChange={(v) => { window.last = v; }} /></B.Field>);`);
      for (const text of [typed, "2026-12-03"]) {
        await type(page, text);
        assert.deepEqual(await page.evaluate(() => window.last), { year: 2026, month: 12, day: 3 }, text);
        await type(page, "");
      }
      await page.close();
    });
  }
});

describe("what the form submits (section 1)", () => {
  /** Submits by the button `id` and reads what each side saw. */
  const submit = async (page, id = "go") => { await page.locator(`#${id}`).click(); await page.waitForTimeout(50); return sent(page); };

  for (const [label, field, name] of [
    ["the field's own name inside a Field", `<B.Field label="Day"><B.DateField name="day" today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`, "day"],
    ["the field's own name outside a Field", `<B.DateField aria-label="Day" name="day" today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} />`, "day"],
    ["a named Field", `<B.Field name="day" label="Day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`, "day"],
    ["both (the Field's name wins)", `<B.Field name="day" label="Day"><B.DateField name="other" today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`, "day"],
  ]) {
    test(`one entry, the same in onFormSubmit and FormData: ${label}`, async () => {
      const page = await open(formPage(field, { name }));
      const { sent: values, data } = await submit(page);
      assert.deepEqual(data, [["2026-12-10"]]);
      assert.equal(keyOf(values[0], name), "2026-12-10");
      assert.equal(await page.locator("input.basalt-date-field-input").getAttribute("name"), null, "the text box is never named");
      assert.equal(await page.locator(`input[name="${name}"]`).count(), 1, "one named input, the twin");
      await page.close();
    });
  }

  test("an invalid draft after a good value: the entry is the last date accepted, and a validated submit is refused (the box takes focus)", async () => {
    const page = await open(formPage(`<B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`));
    await type(page, "02/30/2027");
    const { sent: values } = await submit(page);
    assert.equal(values.length, 0, "the Basalt Form refused the draft");
    assert.ok(await box(page).evaluate((el) => el === document.activeElement), "the refused submit focuses the box");
    assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), ["2026-12-10"]);
    await page.close();
  });

  test("a required field cleared: refused, the box carries required and takes focus, the field shows its own error", async () => {
    const page = await open(formPage(`<B.Field label="Day" name="day" required error="Choose a day."><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`));
    await type(page, "");
    const { sent: values } = await submit(page);
    assert.equal(values.length, 0);
    assert.equal(await box(page).getAttribute("required"), "");
    assert.ok(await box(page).evaluate((el) => el === document.activeElement));
    assert.equal((await page.locator(".basalt-field-error").textContent()).trim(), "Choose a day.");
    assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), [""]);
    await page.close();
  });

  for (const [label, field] of [
    ["a disabled Field", `<B.Field label="Day" name="day" disabled><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`],
    ["a disabled Basalt Fieldset", `<B.Fieldset legend="When" disabled><B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field></B.Fieldset>`],
    ["the disabled prop", `<B.Field label="Day" name="day"><B.DateField disabled today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`],
    ["a native fieldset disabled before mount", `<fieldset disabled><B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field></fieldset>`],
  ]) {
    test(`disabled by ${label}: no entry in FormData and no key in onFormSubmit; the button is off too`, async () => {
      const page = await open(formPage(field));
      const { sent: values, data } = await submit(page);
      assert.deepEqual(data, [[]]);
      assert.equal(keyOf(values[0]), undefined);
      assert.ok(await page.locator(".basalt-date-field-open").evaluate((el) => el.disabled || el.getAttribute("aria-disabled") === "true"));
      await page.close();
    });
  }

  test("a native fieldset disabled after mount, then enabled again: no key in the callback exactly when FormData has no entry", async () => {
    const page = await open(formPage(`<fieldset id="set"><B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field></fieldset>`));
    await page.evaluate(() => { document.getElementById("set").disabled = true; });
    await page.waitForTimeout(50);
    let { sent: values, data } = await submit(page);
    assert.deepEqual(data.at(-1), []);
    assert.equal(keyOf(values.at(-1)), undefined);
    await page.evaluate(() => { document.getElementById("set").disabled = false; });
    await page.waitForTimeout(50);
    ({ sent: values, data } = await submit(page));
    assert.deepEqual(data.at(-1), ["2026-12-10"]);
    assert.equal(keyOf(values.at(-1)), "2026-12-10");
    await page.close();
  });

  test("form=\"id\": the entry goes to the named form, the box carries the same form, and the Form the field is rendered in lists it in onFormSubmit", async () => {
    const page = await open(`
      function App() {
        return <>
          <form id="other" onSubmit={(event) => { event.preventDefault(); window.otherData = new FormData(event.currentTarget).getAll("day"); }}><button id="other-go">Send other</button></form>
          <B.Form id="f" onFormSubmit={(values) => { window.sent = [...(window.sent ?? []), values]; }} onSubmit={(event) => event.preventDefault()}>
            <B.Field label="Day" name="day"><B.DateField form="other" today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>
            <button id="go">Send</button>
          </B.Form>
        </>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    assert.equal(await box(page).getAttribute("form"), "other");
    await page.locator("#other-go").click();
    assert.deepEqual(await page.evaluate(() => window.otherData), ["2026-12-10"]);
    assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), []);
    await page.locator("#go").click();
    await page.waitForTimeout(50);
    assert.equal(keyOf((await sent(page)).sent[0]), "2026-12-10", "onFormSubmit follows the React tree");
    await page.close();
  });

  test("a refused native submit of the named form focuses the box", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(<><form id="other"><button id="other-go">Send</button></form><B.Field label="Day" name="day" required><B.DateField form="other" today={${TODAY}} /></B.Field></>);`);
    await page.locator("#other-go").click();
    assert.ok(await box(page).evaluate((el) => el === document.activeElement));
    await page.close();
  });

  test("reset: an uncontrolled field returns to defaultValue (value, text and entry) and its draft ends; a controlled one keeps the app's value", async () => {
    let page = await open(formPage(`<B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`));
    await type(page, "02/30/2027");
    await page.locator("#reset").click();
    await page.waitForTimeout(50);
    assert.equal(await box(page).inputValue(), "12/10/2026");
    assert.equal(await box(page).getAttribute("aria-invalid"), null);
    assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), ["2026-12-10"]);
    await page.close();
    page = await open(formPage(`<B.Field label="Day" name="day"><B.DateField today={${TODAY}} value={{ year: 2026, month: 12, day: 12 }} /></B.Field>`));
    await type(page, "02/30/2027");
    await page.locator("#reset").click();
    await page.waitForTimeout(50);
    assert.equal(await box(page).inputValue(), "12/12/2026");
    assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), ["2026-12-12"]);
    await page.close();
  });

  test("a controlled update while focused keeps the typed text until blur; while not focused it replaces the text and ends a draft", async () => {
    const page = await open(`
      function App() {
        const [value, setValue] = React.useState({ year: 2026, month: 12, day: 10 });
        window.set = setValue;
        return <B.Field label="Day"><B.DateField today={${TODAY}} value={value} /></B.Field>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await box(page).fill("02/30/2027");
    await page.evaluate(() => window.set({ year: 2026, month: 12, day: 20 }));
    assert.equal(await box(page).inputValue(), "02/30/2027", "focused: the typed text stays");
    await box(page).blur();
    await page.waitForTimeout(20);
    assert.equal(await box(page).inputValue(), "12/20/2026", "at blur the app's value made while focused wins");
    assert.equal(await box(page).getAttribute("aria-invalid"), null, "and the draft it replaced ends");
    await page.evaluate(() => window.set({ year: 2026, month: 12, day: 21 }));
    await page.waitForTimeout(20);
    assert.equal(await box(page).inputValue(), "12/21/2026", "not focused: the app's value replaces the text");
    await page.close();
  });

  test("a draft and a formnovalidate submitter: a native form sends the last date accepted; a Basalt Form refuses", async () => {
    let page = await open(formPage(`<B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`, { native: true }));
    await type(page, "02/30/2027");
    let { data } = await submit(page, "skip");
    assert.deepEqual(data, [["2026-12-10"]]);
    await page.close();
    page = await open(formPage(`<B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`));
    await type(page, "02/30/2027");
    const { sent: values } = await submit(page, "skip");
    assert.equal(values.length, 0, "a Basalt Form validates every submit");
    await page.close();
  });

  for (const [where, native] of [["a Basalt Form", false], ["a native form", true]]) {
    for (const inField of [true, false]) {
      test(`a refused submit focuses the text box in ${where}, ${inField ? "inside" : "outside"} a Field${inField ? "" : "; outside one the box's validationMessage is the words"}`, async () => {
        const control = `<B.DateField ${inField ? "" : 'aria-label="Day" name="day"'} today={${TODAY}} />`;
        const page = await open(formPage(inField ? `<B.Field label="Day" name="day">${control}</B.Field>` : control, { native }));
        await type(page, "13/03/2026");
        await page.locator("#go").click();
        await page.waitForTimeout(50);
        assert.ok(await box(page).evaluate((el) => el === document.activeElement));
        if (!inField) assert.equal(await box(page).evaluate((el) => el.validationMessage), "There is no month 13. Enter a date as MM/DD/YYYY.");
        await page.close();
      });
    }
  }

  for (const mode of ["onBlur", "onChange"]) {
    test(`validationMode ${mode} turns a valid field invalid at the box's ${mode === "onBlur" ? "blur" : "change"}`, async () => {
      const page = await open(formPage(`<B.Field label="Day" name="day" error="Choose a day in December." validate={(value) => (value && !String(value).startsWith("2026-12") ? "Choose a day in December." : null)}><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>`, { formProps: `validationMode="${mode}"` }));
      await box(page).fill("01/05/2027");
      if (mode === "onBlur") {
        assert.equal(await page.locator(".basalt-field").getAttribute("data-invalid"), null, "not before blur");
        await box(page).blur();
      }
      await page.waitForTimeout(50);
      assert.equal(await page.locator(".basalt-field").getAttribute("data-invalid"), "");
      await page.close();
    });
  }
});

describe("the blocks (section 5), mounted as delivered", () => {
  const blocks = (name) => `import { BookARepair } from "../../blocks/book-a-repair/book-a-repair"; import { ReserveSeed } from "../../blocks/reserve-seed/reserve-seed"; createRoot(document.getElementById("root")).render(<${name} />);`;
  const fill = async (page) => {
    await page.getByRole("combobox", { name: /Bike/ }).click();
    await page.getByRole("option", { name: "Green cargo bike" }).click();
    await page.getByLabel("What needs fixing").fill("The chain slips under load");
    await page.getByRole("checkbox", { name: "Text me when the bike is ready" }).check();
  };
  const kept = async (page) => {
    assert.match(await page.getByRole("combobox", { name: /Bike/ }).textContent(), /Green cargo bike/);
    assert.equal(await page.getByLabel("What needs fixing").inputValue(), "The chain slips under load");
    assert.ok(await page.getByRole("checkbox", { name: "Text me when the bike is ready" }).isChecked());
  };

  test("block 17: changing the day clears a time the new day does not offer and keeps every other field", async () => {
    const page = await open(blocks("BookARepair"));
    await fill(page);
    await type(page, "12/04/2026");
    await page.getByRole("radio", { name: /3:00 PM/ }).click();
    await type(page, "12/05/2026");
    assert.equal(await page.locator('[role="radio"][aria-checked="true"]').count(), 0, "3:00 PM is not offered on a Saturday: cleared");
    await kept(page);
    await page.close();
  });

  test("block 17: a time taken while choosing says so in place, keeps the other fields, and is never booked after a change of day and back", async () => {
    const page = await open(blocks("BookARepair"));
    await fill(page);
    await type(page, "12/04/2026");
    await page.getByRole("radio", { name: /^10:00 AM/ }).click();
    await page.getByRole("button", { name: "Book the repair" }).click();
    await page.getByText("10:00 AM was taken while you were choosing.").waitFor();
    await kept(page);
    assert.equal(await page.getByRole("radio", { name: /^10:00 AM/ }).getAttribute("aria-disabled"), "true");
    // Saturday offers 10:00 AM; choosing it there and going back to Friday must clear it, since Friday has lost it.
    await type(page, "12/05/2026");
    await page.getByRole("radio", { name: /^10:00 AM/ }).click();
    await type(page, "12/04/2026");
    assert.equal(await page.locator('[role="radio"][aria-checked="true"]').count(), 0, "the lost time is not kept on the day that lost it");
    await page.getByRole("button", { name: "Book the repair" }).click();
    assert.equal(await page.getByText(/^Booked for/).count(), 0, "nothing is booked");
    // Back on the day that lost it, the block says which time was lost (the specific words), not the generic missing-time line.
    await page.getByText("10:00 AM was taken while you were choosing.").waitFor();
    assert.equal(await page.getByText("Choose a drop-off time.").count(), 0);
    // Another day's booked 10:00 AM is plainly "Taken", never this visitor's loss.
    await type(page, "12/08/2026");
    assert.equal(await page.getByRole("radio", { name: /^10:00 AM/ }).getAttribute("aria-disabled"), "true");
    // Equal-width chips (fix pass 6): the reason has left the chip for the line under the group, and the chip's name still ends with it. Every chip holds every
    // label unseen, so a chip is found by its name, never by its text.
    assert.match(await page.getByRole("radio", { name: /^10:00 AM/ }).evaluate((el) => el.textContent), /, Taken$/);
    const reasons = page.locator(".basalt-option-chips-reasons");
    assert.equal(await reasons.textContent(), "Taken: 8:00 AM, 9:00 AM, 10:00 AM.");
    assert.doesNotMatch(await reasons.textContent(), /while you were choosing/);
    await page.close();
  });

  test("block 17: a submit with no time says so in place and books nothing", async () => {
    const page = await open(blocks("BookARepair"));
    await fill(page);
    await type(page, "12/08/2026");
    await page.getByRole("button", { name: "Book the repair" }).click();
    await page.getByText("Choose a drop-off time.").waitFor();
    assert.equal(await page.getByText(/^Booked for/).count(), 0);
    await kept(page);
    await page.close();
  });

  test("block 18: the summary restates the day in words after a change and says No day chosen after a clear", async () => {
    const page = await open(blocks("ReserveSeed"));
    const said = () => page.locator(".basalt-form-preview-pane").textContent();
    assert.match(await said(), /Wednesday, December 9, 2026/);
    await type(page, "12/12/2026");
    assert.match(await said(), /Saturday, December 12, 2026/);
    await type(page, "");
    assert.match(await said(), /No day chosen/);
    // The card is what a reader presses (its label covers the native input, DECISIONS 502); the radio it holds is what is checked.
    await page.locator(".basalt-choice-card", { hasText: "Lemon cucumber" }).click();
    assert.ok(await page.getByRole("radio", { name: /Lemon cucumber/ }).isChecked());
    assert.match(await said(), /Lemon cucumber/);
    await page.close();
  });
});

describe("pass 1 (Astra's review of PR 188): what is seen, what is valid and what is sent agree", () => {
  const field = (props = "") => `<B.Field label="Day" name="day"><B.DateField today={${TODAY}} ${props} /></B.Field>`;

  for (const [flag, prop] of [["disabled", "disabled"], ["read-only", "readOnly"]]) {
    for (const native of [false, true]) {
      test(`a draft, then ${flag} (rendered) and back: both inputs are valid, the box shows the accepted date, and a validated ${native ? "native" : "Basalt"} submit sends it`, async () => {
        const page = await open(`
          function App() {
            const [on, setOn] = React.useState(false);
            window.toggle = () => setOn((was) => !was);
            const field = <B.Field label="Day" name="day"><B.DateField ${prop}={on} today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field>;
            return ${native
              ? `<form id="f" onSubmit={(event) => { event.preventDefault(); window.data = [...(window.data ?? []), new FormData(event.currentTarget).getAll("day")]; }}>{field}<button id="go">Send</button></form>`
              : `<B.Form id="f" onSubmit={(event) => event.preventDefault()} onFormSubmit={(values) => { window.sent = [...(window.sent ?? []), values]; }}>{field}<button id="go">Send</button></B.Form>`};
          }
          createRoot(document.getElementById("root")).render(<App />);`);
        await type(page, "02/30/2027");
        await page.evaluate(() => window.toggle());
        await page.waitForTimeout(30);
        await page.evaluate(() => window.toggle());
        await page.waitForTimeout(30);
        assert.equal(await box(page).inputValue(), "12/10/2026", "the text is the date a submit sends");
        const validity = await page.evaluate(() => [...document.querySelectorAll('input.basalt-date-field-input, input[name="day"]')].map((el) => [el.validity.valid, el.validationMessage]));
        assert.deepEqual(validity, [[true, ""], [true, ""]], "neither input keeps the discarded draft's words");
        assert.equal(await box(page).getAttribute("aria-invalid"), null);
        await page.locator("#go").click();
        await page.waitForTimeout(50);
        const { sent: values, data } = await sent(page);
        if (native) assert.deepEqual(data, [["2026-12-10"]]);
        else assert.equal(keyOf(values[0]), "2026-12-10");
        await page.close();
      });
    }
  }

  for (const [label, next, shown] of [["a date", "{ year: 2026, month: 12, day: 20 }", "12/20/2026"], ["null", "null", ""]]) {
    test(`the app changes the value to ${label} while a draft has focus: at blur the app's value is shown and the field is valid`, async () => {
      const page = await open(`
        function App() {
          const [value, setValue] = React.useState({ year: 2026, month: 12, day: 10 });
          window.set = setValue;
          return ${field("value={value}")};
        }
        createRoot(document.getElementById("root")).render(<App />);`);
      await box(page).fill("02/30/2027");
      await page.evaluate((v) => window.set(v), next === "null" ? null : { year: 2026, month: 12, day: 20 });
      assert.equal(await box(page).inputValue(), "02/30/2027", "while focused the typed text stays");
      await box(page).blur();
      await page.waitForTimeout(20);
      assert.equal(await box(page).inputValue(), shown);
      assert.equal(await box(page).getAttribute("aria-invalid"), null, "and the old draft no longer refuses");
      assert.equal(await page.locator(".basalt-field-error").count(), 0);
      await page.close();
    });
  }

  test("an ordinary blur keeps a draft", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(${field("defaultValue={{ year: 2026, month: 12, day: 10 }}")});`);
    await type(page, "02/30/2027");
    assert.equal(await box(page).inputValue(), "02/30/2027");
    assert.equal(await box(page).getAttribute("aria-invalid"), "true");
    await page.close();
  });

  test("a new locale writes the value in its own form and ends a draft read in the old one", async () => {
    const page = await open(`
      function App() {
        const [locale, setLocale] = React.useState("en-US");
        window.locale = setLocale;
        return ${field('locale={locale} defaultValue={{ year: 2026, month: 12, day: 10 }}')};
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await type(page, "13/40/2026");
    await page.evaluate(() => window.locale("de-DE"));
    await page.waitForTimeout(20);
    assert.equal(await box(page).inputValue(), "10.12.2026");
    assert.equal(await page.locator(".basalt-field-description").textContent(), "Do., 10. Dez. 2026");
    await page.close();
  });

  test("a required field holding only spaces: the refusal is on the box, and outside a Field a Basalt Form's refusal calls reportValidity on the box", async () => {
    const page = await open(formPage(`<B.DateField aria-label="Day" name="day" required today={${TODAY}} />`));
    await page.evaluate(() => {
      window.reported = 0;
      const box = document.querySelector("input.basalt-date-field-input");
      const real = box.reportValidity.bind(box);
      box.reportValidity = () => { window.reported += 1; return real(); };
    });
    await box(page).fill("   ");
    assert.equal(await box(page).evaluate((el) => el.validity.valid), false, "spaces are empty, and the required box says so");
    assert.ok((await box(page).evaluate((el) => el.validationMessage)).length > 0);
    await page.locator("#go").click();
    await page.waitForTimeout(50);
    assert.equal((await sent(page)).sent.length, 0);
    assert.ok(await box(page).evaluate((el) => el === document.activeElement));
    assert.equal(await page.evaluate(() => window.reported), 1, "the browser was asked to show the box's message");
    await page.close();
  });

  test("a native form refusing an empty required field inside a Field: the Field's own error shows and describes the box", async () => {
    const page = await open(formPage(`<B.Field label="Day" name="day" required error="Choose a day."><B.DateField today={${TODAY}} /></B.Field>`, { native: true }));
    await page.locator("#go").click();
    await page.waitForTimeout(50);
    const error = page.locator(".basalt-field-error");
    assert.equal((await error.textContent()).trim(), "Choose a day.");
    assert.equal(await box(page).getAttribute("aria-describedby"), await error.getAttribute("id"));
    await page.close();
  });

  for (const how of ["a native fieldset disabled", "readOnly set"]) {
    test(`an open picker: ${how} by the app closes it, and no day it held can change the field`, async () => {
      const page = await open(`
        function App() {
          const [locked, setLocked] = React.useState(false);
          window.lock = () => setLocked(true);
          return <fieldset disabled={${how.startsWith("a native") ? "locked" : "false"}}>
            <B.Field label="Day" name="day"><B.DateField readOnly={${how.startsWith("readOnly") ? "locked" : "false"}} today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} onValueChange={(v) => { window.changed = v; }} /></B.Field>
          </fieldset>;
        }
        createRoot(document.getElementById("root")).render(<App />);`, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true });
      await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-sheet").waitFor();
      const day = page.locator('.basalt-calendar-sheet [data-date="2026-12-11"]');
      await page.evaluate(() => window.lock());
      await day.evaluate((el) => el.click()).catch(() => {});
      await settle(page);
      assert.equal(await page.evaluate(() => window.changed), undefined, "no change reached the app");
      assert.equal(await box(page).inputValue(), "12/10/2026");
      assert.equal(await page.locator(".basalt-calendar-sheet[data-open]").count(), 0, "the picker closed");
      await page.close();
    });
  }

  for (const to of [true, false]) {
    test(`a native fieldset ${to ? "disabled" : "enabled"} in the same task as requestSubmit(): the callback lists the field exactly when FormData has its entry`, async () => {
      const page = await open(formPage(`<fieldset id="set" disabled={${!to}}><B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field></fieldset>`));
      await page.evaluate((disable) => { const set = document.getElementById("set"); set.disabled = disable; document.getElementById("f").requestSubmit(); }, to);
      await page.waitForTimeout(50);
      const { sent: values, data } = await sent(page);
      const inData = (data.at(-1) ?? []).length > 0;
      const inCallback = keyOf(values.at(-1)) !== undefined;
      assert.equal(inData, !to);
      assert.equal(inCallback, inData, "the same membership on both sides");
      await page.close();
    });
  }

  test("names: inside a Field with the public aria-label the box is still named by the Field's label; outside one a native label names the box, the button and the sheet", async () => {
    let page = await open(`createRoot(document.getElementById("root")).render(<B.Field label="Drop-off day"><B.DateField aria-label="Day" today={${TODAY}} /></B.Field>);`);
    assert.equal(await box(page).evaluate((el) => document.getElementById(el.getAttribute("aria-labelledby")).textContent.replace("Required", "").trim()), "Drop-off day");
    await page.close();
    page = await open(`createRoot(document.getElementById("root")).render(<><label htmlFor="collect">Collection day</label><B.DateField id="collect" today={${TODAY}} /></>);`, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, viewportMeta: true });
    assert.equal(await page.getByRole("textbox", { name: "Collection day" }).count(), 1);
    assert.equal(await page.locator(".basalt-date-field-open").getAttribute("aria-label"), "Collection day, Choose date");
    await page.locator(".basalt-date-field-open").click();
    await page.locator(".basalt-calendar-sheet").waitFor();
    assert.equal((await page.locator(".basalt-calendar-sheet .basalt-dialog-title").textContent()).trim(), "Collection day");
    await page.close();
  });

  test("a right-to-left subtree on a left-to-right page: the portalled calendar takes the opener's direction and language, and its arrows mirror", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(<div dir="rtl" lang="he"><B.Field label="יום"><B.DateField locale="he-IL" today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field></div>);`);
    await page.locator(".basalt-date-field-open").click();
    const popup = page.locator(".basalt-calendar-popover");
    await popup.waitFor();
    assert.equal(await popup.getAttribute("dir"), "rtl");
    assert.equal(await popup.getAttribute("lang"), "he");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.evaluate(() => document.activeElement.getAttribute("data-date")), "2026-12-11");
    await page.close();
  });

  test("keys open and close the popover with no transition, the first opening (the lazy mount) and a later one alike; a pointer's first opening has the entrance", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(${field("defaultValue={{ year: 2026, month: 12, day: 10 }}")});`);
    // Every frame the popover is in the page, from the frame it is inserted: whether it is in its starting or ending phase and what input marks it.
    await page.evaluate(() => {
      window.frames = [];
      const look = () => {
        const el = document.querySelector(".basalt-calendar-popover");
        if (el) window.frames.push({ starting: el.hasAttribute("data-starting-style"), ending: el.hasAttribute("data-ending-style"), input: el.getAttribute("data-input"), duration: getComputedStyle(el).transitionDuration });
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    const opening = async (how) => {
      await page.evaluate(() => { window.frames = []; });
      if (how === "key") {
        await box(page).focus();
        await page.keyboard.press("Alt+ArrowDown");
      } else await page.locator(".basalt-date-field-open").click();
      await page.locator(".basalt-calendar-popover").waitFor();
      await settle(page);
      return page.evaluate(() => window.frames);
    };
    // The first opening, by a key: the popover is inserted closed and opens a frame later, marked for the key, so its transition takes no time.
    let frames = await opening("key");
    assert.ok(frames.length > 0 && frames.every((frame) => frame.input === "key" || (!frame.starting && !frame.ending)), JSON.stringify(frames));
    assert.ok(frames.filter((frame) => frame.starting).every((frame) => /^0s/.test(frame.duration)), "the key's opening runs no transition");
    // Enter on the next day chooses it and closes the popover, with no transition.
    await page.evaluate(() => { window.frames = []; });
    await page.keyboard.press("ArrowRight");
    await page.keyboard.press("Enter");
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0, "Enter chose and closed");
    assert.equal(await box(page).inputValue(), "12/11/2026");
    frames = await page.evaluate(() => window.frames);
    assert.ok(frames.filter((frame) => frame.ending).every((frame) => frame.input === "key"), JSON.stringify(frames));
    // A second opening by a key, then one by the pointer: the pointer's has its entrance (a starting phase with the shipped duration).
    frames = await opening("key");
    assert.ok(frames.every((frame) => frame.input === "key" || (!frame.starting && !frame.ending)), JSON.stringify(frames));
    await page.close();
  });

  test("a pointer's first opening (a fresh field, the lazy mount) has the shipped entrance: a starting frame with the pointer's duration", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(${field("defaultValue={{ year: 2026, month: 12, day: 10 }}")});`);
    await page.evaluate(() => {
      window.frames = [];
      const look = () => {
        const el = document.querySelector(".basalt-calendar-popover");
        if (el) window.frames.push({ starting: el.hasAttribute("data-starting-style"), input: el.getAttribute("data-input"), duration: getComputedStyle(el).transitionDuration, opacity: getComputedStyle(el).opacity });
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.locator(".basalt-date-field-open").click();
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    const frames = await page.evaluate(() => window.frames);
    // Base UI draws the starting frame with its transitions off (getDisabledMountTransitionStyles), so the starting style lands at once; the entrance is
    // the next frame, which leaves it over the pointer's duration. So: a starting frame at opacity 0, then the first frame after it eases out of it.
    const start = frames.findIndex((frame) => frame.starting && frame.opacity === "0");
    const next = frames[start + 1];
    assert.ok(start >= 0 && next && !next.starting && next.input !== "key" && !/^0s/.test(next.duration) && Number(next.opacity) < 1, `the first opening has its entrance: ${JSON.stringify(frames)}`);
    await page.close();
  });

  test("a native form: a validator's refusal survives a brief draft that ends while the surrounding Field is disabled, and is in force when it is enabled", async () => {
    const page = await open(`
      function App() {
        const [off, setOff] = React.useState(false);
        window.toggle = () => setOff((was) => !was);
        return <form id="f" onSubmit={(event) => { event.preventDefault(); window.data = [...(window.data ?? []), new FormData(event.currentTarget).getAll("day")]; }}>
          <B.Field label="Day" name="day" disabled={off} validationMode="onBlur" validate={(value) => (String(value).startsWith("2027-01") ? "January is closed." : null)}><B.DateField today={${TODAY}} /></B.Field>
          <button id="go">Send</button>
        </form>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await type(page, "01/12/2027");
    await box(page).focus();
    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");
    await box(page).blur();
    await page.evaluate(() => window.toggle());
    await page.waitForTimeout(30);
    await page.evaluate(() => window.toggle());
    await page.waitForTimeout(30);
    assert.equal(await box(page).inputValue(), "01/12/2027");
    const messages = await page.evaluate(() => [...document.querySelectorAll('input.basalt-date-field-input, input[name="day"]')].map((el) => el.validationMessage));
    assert.deepEqual(messages, ["January is closed.", "January is closed."]);
    await page.locator("#go").click();
    await page.waitForTimeout(50);
    assert.equal((await page.evaluate(() => window.data ?? [])).length, 0, "nothing is submitted");
    await page.close();
  });

  test("a native form with a promise validator: a brief draft, then Enter while the second answer is pending, submits nothing", async () => {
    const page = await open(formPage(`<B.Field label="Day" name="day" validationMode="onChange" validate={(value) => new Promise((resolve) => setTimeout(() => resolve(String(value).startsWith("2027-01") ? "January is closed." : null), 300))}><B.DateField today={${TODAY}} /></B.Field>`, { native: true }));
    await type(page, "01/12/2027");
    await page.waitForTimeout(400);
    assert.equal(await box(page).evaluate((el) => el.validationMessage), "January is closed.");
    await box(page).focus();
    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");
    await page.keyboard.type("7");
    assert.equal(await box(page).evaluate((el) => el.validationMessage), "January is closed.", "the known refusal holds while the answer is pending");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(50);
    assert.deepEqual((await sent(page)).data, [], "Enter submits nothing");
    await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('input.basalt-date-field-input, input[name="day"]')].map((el) => el.validationMessage)), ["January is closed.", "January is closed."]);
    await page.close();
  });

  test("a native fieldset enabled in the same task as requestSubmit(): a refusal held before it was disabled is in force on the box", async () => {
    const page = await open(formPage(`<fieldset id="set"><B.Field label="Day" name="day" validationMode="onBlur" validate={(value) => (String(value).startsWith("2027-01") ? "January is closed." : null)}><B.DateField today={${TODAY}} /></B.Field></fieldset>`, { native: true }));
    await type(page, "01/12/2027");
    await page.evaluate(() => { document.getElementById("set").disabled = true; });
    await page.waitForTimeout(50);
    await page.evaluate(() => { document.getElementById("set").disabled = false; document.getElementById("f").requestSubmit(); });
    await page.waitForTimeout(50);
    assert.deepEqual((await sent(page)).data, [], "the native submit is refused on the box");
    await page.close();
  });

  test("the calendar button toggles the popover: a second press closes it, and a press in the box dismisses it", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(${field("defaultValue={{ year: 2026, month: 12, day: 10 }}")});`);
    const button = page.locator(".basalt-date-field-open");
    await button.click();
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    assert.equal(await button.getAttribute("aria-expanded"), "true");
    await button.click();
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0, "a second press closes it");
    assert.equal(await button.getAttribute("aria-expanded"), "false");
    await button.click();
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    await box(page).click();
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0, "a press in the box dismisses the non-modal popover");
    assert.ok(await box(page).evaluate((el) => el === document.activeElement), "and the box keeps the focus the press gave it");
    await page.close();
  });

  test("opened by Alt+Down from the box, one held press of the calendar button closes the popover and it stays closed; Tab out still dismisses it", async () => {
    // Astra's final red team of #188: the button takes focus on mouse-down, Base UI asks to close for focus-out (the day losing focus to the button),
    // and the click would then reopen it. The press is held a moment between down and up, as a person's is.
    const page = await open(`createRoot(document.getElementById("root")).render(${field("defaultValue={{ year: 2026, month: 12, day: 10 }}")});`);
    const button = page.locator(".basalt-date-field-open");
    await box(page).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    assert.ok(await page.evaluate(() => document.activeElement?.classList.contains("basalt-calendar-day")), "focus is on the day");
    const at = await button.boundingBox();
    await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
    await page.mouse.down();
    await page.waitForTimeout(150);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 1, "still open while the press is held");
    await page.mouse.up();
    await settle(page);
    await page.waitForTimeout(300);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0, "one press closed it, and nothing reopened it");
    assert.equal(await button.getAttribute("aria-expanded"), "false");
    // Tab dismissal is kept: opened by the keys again, a Tab out of the popover closes it with no press down.
    await box(page).focus();
    await page.keyboard.press("Alt+ArrowDown");
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    // The roving day, then the Today key in the foot (the owner, 29 Nov), are the popover's stops: Tab goes past both to leave it.
    for (let i = 0; i < 4 && (await page.evaluate(() => Boolean(document.activeElement?.closest(".basalt-calendar-popover")))); i++) await page.keyboard.press("Tab");
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0, "Tab out dismisses the non-modal popover");
    assert.notEqual(await page.evaluate(() => document.activeElement?.tagName), "BODY", "and focus goes on, never to the page");
    await page.close();
  });

  test("the folded calendar's Show the month toggles its popover", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(<div style={{ width: 200 }}><B.Calendar label="Berths" today={${TODAY}} /></div>);`);
    const fold = page.locator(".basalt-calendar-fold .basalt-button");
    await fold.click();
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    await fold.click();
    await settle(page);
    assert.equal(await page.locator(".basalt-calendar-popover").count(), 0);
    assert.equal(await fold.getAttribute("aria-expanded"), "false");
    await page.close();
  });

  test("a native form: a missing value refused while required is not remembered once required turns off", async () => {
    const page = await open(`
      function App() {
        const [req, setReq] = React.useState(true);
        window.optional = () => setReq(false);
        return <form id="f" onSubmit={(event) => { event.preventDefault(); window.data = [...(window.data ?? []), new FormData(event.currentTarget).getAll("day")]; }}>
          <B.Field label="Day" name="day" required={req}><B.DateField today={${TODAY}} /></B.Field>
          <button id="go">Send</button>
        </form>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await page.locator("#go").click();
    await page.waitForTimeout(50);
    assert.equal((await page.evaluate(() => window.data ?? [])).length, 0, "refused while required");
    await page.evaluate(() => window.optional());
    await page.waitForTimeout(50);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('input.basalt-date-field-input, input[name="day"]')].map((el) => [el.validity.valid, el.validationMessage])), [[true, ""], [true, ""]]);
    await page.locator("#go").click();
    await page.waitForTimeout(50);
    assert.deepEqual(await page.evaluate(() => window.data), [[""]], "the optional field sends its empty entry");
    await page.close();
  });

  test("in a card's form the box takes the card's size (36, radius 8), as a Select beside it does", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(<B.Card><B.CardContent><B.Form><B.FormGrid><B.Field label="Bike" column={1} row={1}><B.Select options={[{ value: "a", label: "A" }]} /></B.Field><B.Field label="Day" column={2} row={1}><B.DateField today={${TODAY}} /></B.Field></B.FormGrid></B.Form></B.CardContent></B.Card>);`);
    const [select, dateBox, radius] = await page.evaluate(() => [document.querySelector(".basalt-select-trigger").getBoundingClientRect().height, document.querySelector("input.basalt-date-field-input").getBoundingClientRect().height, getComputedStyle(document.querySelector("input.basalt-date-field-input")).borderTopLeftRadius]);
    assert.equal(dateBox, 36);
    assert.equal(select, dateBox);
    assert.equal(radius, "8px");
    await page.close();
  });

  test("a picker choice the owner cancels, or a controlled value it keeps, leaves the box on the date a submit sends", async () => {
    for (const [label, props] of [["cancelled", "defaultValue={{ year: 2026, month: 12, day: 10 }} onValueChange={(v, details) => details.cancel()}"], ["kept by a controlled value", "value={{ year: 2026, month: 12, day: 10 }}"]]) {
      const page = await open(formPage(`<B.Field label="Day" name="day"><B.DateField today={${TODAY}} ${props} /></B.Field>`));
      await page.locator(".basalt-date-field-open").click();
      await page.locator('.basalt-calendar-popover [data-date="2026-12-11"]').click();
      await settle(page);
      assert.equal(await box(page).inputValue(), "12/10/2026", `${label}: the box shows the accepted date`);
      assert.deepEqual(await page.evaluate(() => new FormData(document.getElementById("f")).getAll("day")), ["2026-12-10"]);
      await page.close();
    }
  });

  test("validationMode onBlur: a controlled change while a draft has focus is validated after the reconciled render (the Field is valid, nothing is aria-invalid)", async () => {
    const page = await open(`
      function App() {
        const [value, setValue] = React.useState({ year: 2026, month: 12, day: 10 });
        window.set = setValue;
        return <B.Form validationMode="onBlur"><B.Field label="Day" name="day"><B.DateField today={${TODAY}} value={value} /></B.Field></B.Form>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await box(page).fill("02/30/2027");
    await page.evaluate(() => window.set({ year: 2026, month: 12, day: 20 }));
    await box(page).blur();
    await page.waitForTimeout(50);
    assert.equal(await box(page).inputValue(), "12/20/2026");
    assert.equal(await page.locator(".basalt-field").getAttribute("data-invalid"), null);
    assert.equal(await box(page).getAttribute("aria-invalid"), null);
    await page.close();
  });

  test("a native form honours a Field validator's refusal: it is carried on the box, and the submit is refused", async () => {
    const page = await open(formPage(`<B.Field label="Day" name="day" validationMode="onBlur" validate={(value) => (String(value).startsWith("2027-01") ? "January is closed." : null)}><B.DateField today={${TODAY}} /></B.Field>`, { native: true }));
    await type(page, "01/12/2027");
    await page.waitForTimeout(50);
    assert.equal(await box(page).evaluate((el) => el.validationMessage), "January is closed.");
    await page.locator("#go").click();
    await page.waitForTimeout(50);
    assert.deepEqual((await sent(page)).data, [], "the native submit is refused");
    await page.close();
  });

  test("a native form: a brief draft over a Field validator's refusal leaves the refusal in force (Enter, without a blur, submits nothing)", async () => {
    const page = await open(formPage(`<B.Field label="Day" name="day" validationMode="onBlur" validate={(value) => (String(value).startsWith("2027-01") ? "January is closed." : null)}><B.DateField today={${TODAY}} /></B.Field>`, { native: true }));
    await type(page, "01/12/2027");
    await page.waitForTimeout(50);
    assert.equal(await box(page).evaluate((el) => el.validationMessage), "January is closed.");
    await box(page).focus();
    await page.keyboard.press("End");
    await page.keyboard.press("Backspace");
    assert.equal(await box(page).inputValue(), "01/12/202");
    await page.keyboard.type("7");
    assert.equal(await box(page).inputValue(), "01/12/2027");
    assert.equal(await box(page).evaluate((el) => el.validationMessage), "January is closed.", "the refusal is back on the box");
    assert.equal(await page.locator('input[name="day"]').evaluate((el) => el.validationMessage), "January is closed.", "and on the twin");
    await page.keyboard.press("Enter");
    await page.waitForTimeout(50);
    assert.deepEqual((await sent(page)).data, [], "Enter submits nothing");
    await page.close();
  });

  for (const to of [true, false]) {
    test(`a field portalled out of its Basalt Form's DOM: a fieldset ${to ? "disabled" : "enabled"} in the same task as that form's requestSubmit() leaves it out of (or in) the one callback`, async () => {
      const page = await open(`
        import { createPortal } from "react-dom";
        createRoot(document.getElementById("root")).render(
          <B.Form id="f" onSubmit={(event) => event.preventDefault()} onFormSubmit={(values) => { window.sent = [...(window.sent ?? []), values]; }}>
            {createPortal(<fieldset id="set" disabled={${!to}}><B.Field label="Day" name="day"><B.DateField today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field></fieldset>, document.body)}
          </B.Form>
        );`);
      await page.evaluate((disable) => { document.getElementById("set").disabled = disable; document.getElementById("f").requestSubmit(); }, to);
      await page.waitForTimeout(50);
      const { sent: values } = await sent(page);
      assert.equal(values.length, 1, "exactly one callback ran");
      assert.equal(keyOf(values[0]) !== undefined, !to);
      await page.close();
    });
  }

  for (const to of [true, false]) {
    test(`a field naming another form, in a Basalt Form: a fieldset ${to ? "disabled" : "enabled"} in the same task as the containing form's requestSubmit() leaves it out of (or in) the callback`, async () => {
      const page = await open(`
        createRoot(document.getElementById("root")).render(<>
          <form id="other" />
          <B.Form id="f" onSubmit={(event) => event.preventDefault()} onFormSubmit={(values) => { window.sent = [...(window.sent ?? []), values]; }}>
            <fieldset id="set" disabled={${!to}}><B.Field label="Day" name="day"><B.DateField form="other" today={${TODAY}} defaultValue={{ year: 2026, month: 12, day: 10 }} /></B.Field></fieldset>
          </B.Form>
        </>);`);
      await page.evaluate((disable) => { document.getElementById("set").disabled = disable; document.getElementById("f").requestSubmit(); }, to);
      await page.waitForTimeout(50);
      const { sent: values } = await sent(page);
      assert.equal(values.length, 1, "exactly one callback ran");
      assert.equal(keyOf(values[0]) !== undefined, !to);
      await page.close();
    });
  }

  test("a right-to-left field wider than its popover: the popover's right edge meets the field's", async () => {
    const page = await open(`createRoot(document.getElementById("root")).render(<div dir="rtl" lang="he" style={{ width: 600, margin: "0 auto" }}><B.Field label="יום"><B.DateField locale="he-IL" today={${TODAY}} /></B.Field></div>);`);
    await page.locator(".basalt-date-field-open").click();
    await page.locator(".basalt-calendar-popover").waitFor();
    await settle(page);
    const [field, popup] = await page.evaluate(() => [document.querySelector(".basalt-date-field").getBoundingClientRect().right, document.querySelector(".basalt-calendar-popover").getBoundingClientRect().right]);
    assert.equal(Math.round(popup), Math.round(field));
    await page.close();
  });

  for (const [locale, said] of [
    ["en-GB", { pattern: "DD/MM/YYYY", typed: ["03/12", "03/12/26", "03/13/2026", "30/02/2027"] }],
    ["de-DE", { pattern: "DD.MM.YYYY", typed: ["03.12", "03.12.26", "03.13.2026", "30.02.2027"] }],
    ["ja-JP", { pattern: "YYYY/MM/DD", typed: ["2026/12", "26/12/03", "2026/13/03", "2027/02/30"] }],
  ]) {
    test(`${locale}: the words shown in the field for each refusal (the rendered table)`, async () => {
      const page = await open(`createRoot(document.getElementById("root")).render(<B.Field label="Day" reserveError><B.DateField locale="${locale}" today={${TODAY}} /></B.Field>);`);
      const { pattern } = said;
      const expected = [`Enter a date as ${pattern}.`, `Enter the year in full, as ${pattern}.`, `There is no month 13. Enter a date as ${pattern}.`, null];
      for (const [at, text] of said.typed.entries()) {
        await type(page, text);
        const shown = (await page.locator(".basalt-field-error").textContent()).trim();
        if (expected[at]) assert.equal(shown, expected[at], `${locale}: ${text}`);
        else assert.match(shown, /has 28 days\.$/, `${locale}: ${text}`);
      }
      await page.close();
    });
  }
});
