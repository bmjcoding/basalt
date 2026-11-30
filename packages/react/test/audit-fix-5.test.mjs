// Audit fix PR 5 (DECISIONS 480, ranked.md items 10, 12, 20, 21 and 22, and the look study's table item added 29 Nov): state edges. An inline Calendar that
// folds or opens out while focus is in it hands focus to what stands in its place; Listbox's active descendant always names an option that is drawn; a
// raised toast limit lets the queue in, and one provider's lookups never find another's toast; a theme write that throws still applies the choice;
// MentionPicker opens, and MultiSelect's arrows move, inside a shadow root; a visually hidden header label in a scrolled TableContainer widens nothing.
// Driven in Chromium against the built package with the real stylesheet. Synthetic data. Written while tests are paused (DECISIONS 359): not yet run.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { fixturePage, launch, settle } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const DESKTOP = { viewport: { width: 1000, height: 800 } };
const PHONE = { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true };
const render = (jsx) => `document.body.style.margin = "0"; createRoot(document.getElementById("root")).render(${jsx});`;
const open = async (body, options = DESKTOP) => {
  const { page, errors } = await fixturePage(browser, body, { theme: "dark", ...options });
  await settle(page);
  page.errors = errors;
  return page;
};
const frames = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));

describe("item 10: Calendar keeps focus when its form changes", () => {
  // The wrapper's width is the app's: 360 holds a grid of 36px targets (252), 200 does not, so an inline calendar folds.
  const CAL = `function App() {
  const [width, setWidth] = React.useState(360);
  window.width = (w) => flushSync(() => setWidth(w));
  return <div id="box" style={{ width, padding: 16 }}><B.Calendar label="Berths" today={{ year: 2026, month: 12, day: 3 }} defaultValue={{ year: 2026, month: 12, day: 10 }} /><button id="after">After</button></div>;
}
${render("<App />")}`;
  const focused = (page) => page.evaluate(() => {
    const a = document.activeElement;
    return { body: a === document.body, date: a?.getAttribute("data-date") ?? null, fold: Boolean(a?.closest(".basalt-calendar-fold")), form: document.querySelector(".basalt-calendar")?.dataset.form };
  });

  test("a grid that folds while a day has focus hands focus to the fold's button", async () => {
    const page = await open(CAL);
    await page.locator('[data-date="2026-12-10"]').focus();
    assert.equal((await focused(page)).date, "2026-12-10");
    await page.evaluate(() => window.width(200));
    await page.waitForFunction(() => document.querySelector(".basalt-calendar")?.dataset.form === "fold");
    await frames(page);
    const now = await focused(page);
    assert.equal(now.body, false, "focus did not fall to the page");
    assert.equal(now.fold, true, "it is on the fold's button");
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("a fold that opens out while its button has focus hands focus to the roving day", async () => {
    const page = await open(CAL);
    await page.evaluate(() => window.width(200));
    await page.waitForFunction(() => document.querySelector(".basalt-calendar")?.dataset.form === "fold");
    await page.locator(".basalt-calendar-fold button").focus();
    await page.evaluate(() => window.width(360));
    await page.waitForFunction(() => document.querySelector(".basalt-calendar")?.dataset.form !== "fold");
    await frames(page);
    const now = await focused(page);
    assert.equal(now.body, false);
    assert.equal(now.date, "2026-12-10", "the chosen day, the one that takes Tab");
    await page.close();
  });

  test("focus outside the calendar is left where it is when it folds", async () => {
    const page = await open(CAL);
    await page.locator("#after").focus();
    await page.evaluate(() => window.width(200));
    await page.waitForFunction(() => document.querySelector(".basalt-calendar")?.dataset.form === "fold");
    await frames(page);
    assert.equal(await page.evaluate(() => document.activeElement?.id), "after");
    await page.close();
  });
});

describe("item 12: Listbox's active descendant names an option that is drawn", () => {
  const LIST = `function App() {
  const [query, setQuery] = React.useState("");
  window.filter = (q) => flushSync(() => setQuery(q));
  const all = [["a", "Ana Ruiz"], ["b", "Ben Okafor"], ["c", "Chen Wei"]];
  return <B.Listbox label="People" defaultValue="b">{all.filter(([, name]) => name.toLowerCase().includes(query)).map(([value, name]) => <B.ListboxOption key={value} value={value}>{name}</B.ListboxOption>)}</B.Listbox>;
}
${render("<App />")}`;
  const pointer = (page) => page.evaluate(() => {
    const id = document.querySelector('[role="listbox"]').getAttribute("aria-activedescendant");
    return { id, drawn: id === null ? null : Boolean(document.getElementById(id)), text: id ? document.getElementById(id)?.textContent ?? null : null };
  });

  test("the chosen option filtered out: no id that no element carries, focused or not", async () => {
    const page = await open(LIST);
    assert.equal((await pointer(page)).text, "Ben Okafor");
    // "an" leaves Ana Ruiz alone ("a" kept Ben Okafor, so the chosen option was never filtered out).
    await page.evaluate(() => window.filter("an"));
    assert.deepEqual(await page.locator('[role="option"]').allTextContents(), ["Ana Ruiz"]);
    let now = await pointer(page);
    assert.ok(now.id === null || now.drawn, `unfocused: ${JSON.stringify(now)}`);
    await page.locator('[role="listbox"]').focus();
    now = await pointer(page);
    assert.equal(now.drawn, true, "focused, it names a drawn option");
    assert.equal(now.text, "Ana Ruiz", "the first enabled one, as with no value");
    await page.evaluate(() => window.filter(""));
    assert.equal((await pointer(page)).text, "Ben Okafor", "the chosen option back in the list is named again");
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});

describe("item 20: Toast's limit and its provider's own stack", () => {
  test("raising the limit lets the queued toast in", async () => {
    const page = await open(`function Demo() {
  const t = B.useToast();
  React.useEffect(() => { window.t = t; }, [t]);
  return null;
}
function App() {
  const [limit, setLimit] = React.useState(1);
  window.limit = (n) => flushSync(() => setLimit(n));
  return <B.ToastProvider limit={limit}><Demo /></B.ToastProvider>;
}
${render("<App />")}`);
    // No home: each toast stays until dismissed, so the second finds the stack full of toasts that must stay and waits.
    await page.evaluate(() => { window.t.show({ title: "First" }); window.t.show({ title: "Second" }); });
    await frames(page);
    const titles = () => page.evaluate(() => [...document.querySelectorAll(".basalt-toast:not([data-ending-style])")].map((t) => t.querySelector(".basalt-toast-title")?.textContent ?? t.textContent));
    assert.equal((await titles()).length, 1, "one on screen, one queued");
    await page.evaluate(() => window.limit(2));
    await frames(page);
    const now = await titles();
    assert.equal(now.length, 2, "the queued toast entered");
    assert.ok(now.some((t) => t.includes("Second")));
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("a focused toast in one provider does not hold a toast of the same id in another", async () => {
    const page = await open(`function Demo({ name }) {
  const t = B.useToast();
  React.useEffect(() => { window[name] = t; }, [t]);
  return null;
}
${render(`<><B.ToastProvider limit={1}><Demo name="a" /></B.ToastProvider><B.ToastProvider><Demo name="b" /></B.ToastProvider></>`)}`);
    // Each provider numbers from 1: A's timed toast and B's toast with an action are both basalt-toast-1.
    const ids = await page.evaluate(() => [window.a.show({ title: "Saved", home: "row", timeout: 60000 }), window.b.show({ title: "Archived", home: "row", timeout: 60000, action: { label: "Undo", onClick: () => {} } })]);
    assert.equal(ids[0], ids[1], "the same id in both");
    await frames(page);
    await page.evaluate(() => [...document.querySelectorAll(".basalt-toast-action")].find((b) => b.textContent.includes("Undo")).focus());
    // A's stack is full (limit 1) with a toast that is not focused: it makes room for the next.
    await page.evaluate(() => window.a.show({ title: "Published", home: "row", timeout: 60000 }));
    await page.waitForFunction(() => [...document.querySelectorAll(".basalt-toast:not([data-ending-style])")].some((t) => t.textContent.includes("Published")));
    assert.ok(await page.evaluate(() => document.activeElement?.textContent?.includes("Undo")), "B's action keeps focus");
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});

describe("item 21: a theme write that throws still applies the choice", () => {
  // A fixture page has no origin of its own, so its storage is a stand-in: reads work, and a write throws while `window.full` is set (a full quota).
  const THEME = `const held = new Map([["basalt-theme", "light"]]);
window.full = true;
Object.defineProperty(window, "localStorage", { configurable: true, value: {
  getItem: (key) => (held.has(key) ? held.get(key) : null),
  setItem: (key, value) => { if (window.full) throw new DOMException("Quota exceeded", "QuotaExceededError"); held.set(key, String(value)); },
  removeItem: (key) => { if (window.full) throw new DOMException("Quota exceeded", "QuotaExceededError"); held.delete(key); },
} });
function App() {
  const theme = B.useTheme();
  React.useEffect(() => { window.theme = theme; }, [theme]);
  return <p id="choice">{theme.choice}</p>;
}
${render("<App />")}`;

  test("setItem throws while getItem works: the choice made stands", async () => {
    const page = await open(THEME);
    assert.equal(await page.textContent("#choice"), "light");
    await page.evaluate(() => window.theme.setChoice("dark"));
    await frames(page);
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), "dark", "the root shows the choice");
    assert.equal(await page.textContent("#choice"), "dark", "and the hook reads it back, not the stored light");
    assert.equal(await page.evaluate(() => localStorage.getItem("basalt-theme")), "light", "storage still holds the old one");
    await page.evaluate(() => window.theme.setChoice("system"));
    await frames(page);
    assert.equal(await page.textContent("#choice"), "system", "a removal that throws stands too");
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("a write that succeeds, or another tab's choice, ends the page's own", async () => {
    const page = await open(THEME);
    await page.evaluate(() => window.theme.setChoice("dark"));
    await frames(page);
    assert.equal(await page.textContent("#choice"), "dark");
    // Another tab stores light: storage is the truth again.
    await page.evaluate(() => {
      window.full = false;
      localStorage.setItem("basalt-theme", "light");
      window.dispatchEvent(new StorageEvent("storage", { key: "basalt-theme", newValue: "light" }));
    });
    await frames(page);
    assert.equal(await page.textContent("#choice"), "light");
    await page.evaluate(() => window.theme.setChoice("dark"));
    await frames(page);
    assert.equal(await page.evaluate(() => localStorage.getItem("basalt-theme")), "dark", "a write that succeeds is stored");
    assert.equal(await page.textContent("#choice"), "dark");
    await page.close();
  });
});

describe("item 22: inside a shadow root", () => {
  const SHADOW = (app) => `const host = document.createElement("div");
document.getElementById("root").append(host);
const shadow = host.attachShadow({ mode: "open" });
const mount = document.createElement("div");
shadow.append(mount);
window.shadow = shadow;
${app}
document.body.style.margin = "0";
createRoot(mount).render(<App />);`;

  test("MentionPicker opens on @ in a field inside a shadow root", async () => {
    const page = await open(SHADOW(`const OPTIONS = [{ label: "Ana Ruiz", value: "u1" }, { label: "Anders Holm", value: "u2" }, { label: "Ben Okafor", value: "u3" }];
function App() {
  const [text, setText] = React.useState("");
  const ref = React.useRef(null);
  return <div style={{ padding: 24 }}>
    <textarea id="own" ref={ref} aria-label="Notes" value={text} onChange={(e) => setText(e.target.value)} />
    <B.MentionPicker field={ref} options={OPTIONS} onPick={() => {}} />
  </div>;
}`));
    // Playwright's CSS locators pierce open shadow roots.
    await page.locator("#own").click();
    await page.keyboard.type("Thanks @an");
    await page.waitForFunction(() => window.shadow.querySelector("#own")?.getAttribute("aria-expanded") === "true" || Boolean(document.querySelector('[role="listbox"]') ?? window.shadow.querySelector('[role="listbox"]')));
    assert.equal(await page.evaluate(() => window.shadow.activeElement?.id), "own", "focus stays in the field");
    assert.deepEqual(page.errors, []);
    await page.close();
  });

  test("MultiSelect's arrows move down its checklist when the checklist is drawn inside a shadow root", async () => {
    // Base UI portals to document.body unless a portal above names a container: here an app's own Base UI popover portals into the shadow root, so the
    // checklist (a portal inside it) is drawn there too.
    const page = await open(`import { Popover as P } from "@base-ui/react/popover";
${SHADOW(`const NINE = ["Ash", "Birch", "Cedar", "Elm", "Fir", "Hazel", "Larch", "Oak", "Pine"].map((label) => ({ label, value: label.toLowerCase() }));
function App() {
  return <P.Root open><P.Portal container={window.shadow}><P.Positioner><P.Popup><B.MultiSelect label="Wood" options={NINE} /></P.Popup></P.Positioner></P.Portal></P.Root>;
}`)}`);
    await page.locator(".basalt-filter-trigger").click();
    await page.waitForFunction(() => window.shadow.querySelector(".basalt-filter-popup [role=checkbox]"));
    const row = () => page.evaluate(() => window.shadow.activeElement?.closest?.("[role=checkbox]")?.textContent ?? null);
    // Nine values have no search band: focus the first row, then two arrows go two rows on.
    await page.locator(".basalt-filter-popup [role=checkbox]").first().focus();
    assert.match(await row(), /Ash/);
    await page.keyboard.press("ArrowDown");
    await page.keyboard.press("ArrowDown");
    assert.match(await row(), /Cedar/, "the arrows move on from the focused row, not from the first every time");
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});

describe("the look study's table item: a hidden header label in a scrolled TableContainer", () => {
  test("at 390 the page does not scroll sideways, before or after the table is scrolled", async () => {
    const page = await open(`${render(`<div style={{ padding: 16 }}><B.TableContainer label="Repairs"><B.Table columns={[{ width: 140 }, { width: 220 }, { width: 220 }, {}]} minWidth={900}>
  <B.TableHeader><B.TableRow><B.TableHead>Bike</B.TableHead><B.TableHead>Fault</B.TableHead><B.TableHead>Mechanic</B.TableHead><B.TableHead><B.VisuallyHidden>Actions</B.VisuallyHidden></B.TableHead></B.TableRow></B.TableHeader>
  <B.TableBody><B.TableRow><B.TableRowHead>Tourer 3</B.TableRowHead><B.TableCell>Rear hub bearing worn</B.TableCell><B.TableCell>Priya</B.TableCell><B.TableCell><B.Button size="sm">Open</B.Button></B.TableCell></B.TableRow></B.TableBody>
</B.Table></B.TableContainer></div>`)}`, { ...PHONE, viewportMeta: true });
    // An app's device-width viewport tag: without it a mobile page lays out at 980 and the 900 table fits, so nothing scrolls.
    const wide = () => page.evaluate(() => document.scrollingElement.scrollWidth - document.scrollingElement.clientWidth);
    assert.equal(await wide(), 0, "at rest");
    await page.evaluate(() => { const port = document.querySelector(".basalt-table-container"); port.scrollLeft = port.scrollWidth; });
    await frames(page);
    assert.ok(await page.evaluate(() => document.querySelector(".basalt-table-container").scrollLeft > 0), "the table did scroll");
    assert.equal(await wide(), 0, "scrolled to its end");
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector(".basalt-table-container")).position), "relative");
    assert.deepEqual(page.errors, []);
    await page.close();
  });
});
