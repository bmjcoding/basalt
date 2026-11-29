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
    await page.evaluate(() => window.set({ year: 2026, month: 12, day: 21 }));
    await page.waitForTimeout(20);
    assert.equal(await box(page).inputValue(), "12/21/2026", "not focused: the app's value replaces the text");
    assert.equal(await box(page).getAttribute("aria-invalid"), null, "and the draft ends");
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

describe("the blocks (section 5)", () => {
  test("block 17: changing the day clears a slot the new day does not offer and keeps every other field; a slot taken while choosing says so in place with the other fields kept", async () => {
    // The block's own module is bundled by the review build and the blocks project; here the same behaviour is driven through the review page's rule set.
    const page = await open(`
      const SAT = ["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM"];
      const WEEK = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];
      function App() {
        const [day, setDay] = React.useState({ year: 2026, month: 12, day: 4 });
        const [slot, setSlot] = React.useState("3:00 PM");
        const [lost, setLost] = React.useState(null);
        const offered = day && day.day === 5 ? SAT : WEEK;
        return <B.Form onFormSubmit={() => { if (slot === "10:00 AM" && !lost) { setLost(slot); setSlot(null); } }}>
          <B.Field label="Problem" name="problem"><B.Input defaultValue="Loose chain" /></B.Field>
          <B.Field label="Day" name="day"><B.DateField today={${TODAY}} value={day} onValueChange={(next) => { setDay(next); if (next && next.day === 5 && !SAT.includes(slot)) setSlot(null); }} /></B.Field>
          <B.OptionChips legend="Drop-off time" options={offered.map((t) => ({ value: t, label: t, unavailable: lost === t ? "Taken while you were choosing" : undefined }))} value={slot} onValueChange={setSlot} />
          {lost ? <B.Callout status="warning" title={lost + " was taken while you were choosing."}>Choose another time.</B.Callout> : null}
          <button id="go">Book</button>
        </B.Form>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    await type(page, "12/05/2026");
    assert.equal(await page.locator('.basalt-option-chip[aria-checked="true"], .basalt-option-chip[data-checked]').count(), 0, "3:00 PM is not offered on a Saturday: cleared");
    assert.equal(await page.locator('input[value="Loose chain"]').count(), 1, "the other field is kept");
    await type(page, "12/04/2026");
    await page.getByText("10:00 AM", { exact: true }).click();
    await page.locator("#go").click();
    await page.getByText("10:00 AM was taken while you were choosing.").waitFor();
    assert.equal(await page.locator('input[value="Loose chain"]').count(), 1);
    assert.equal(await box(page).inputValue(), "12/04/2026");
    await page.close();
  });

  test("block 18: the summary restates the day in words after a change and says No day chosen after a clear", async () => {
    const page = await open(`
      function App() {
        const [day, setDay] = React.useState({ year: 2026, month: 12, day: 9 });
        return <B.FormPreview preview={<p id="said">{day ? B.formatCivilDate(day) : "No day chosen"}</p>}>
          <B.Field label="Collection day"><B.DateField today={${TODAY}} value={day} onValueChange={setDay} /></B.Field>
        </B.FormPreview>;
      }
      createRoot(document.getElementById("root")).render(<App />);`);
    assert.equal(await page.locator("#said").textContent(), "Wednesday, December 9, 2026");
    await type(page, "12/12/2026");
    assert.equal(await page.locator("#said").textContent(), "Saturday, December 12, 2026");
    await type(page, "");
    assert.equal(await page.locator("#said").textContent(), "No day chosen");
    await page.close();
  });
});
