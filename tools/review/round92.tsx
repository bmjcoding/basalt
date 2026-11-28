// Round 92: micro-details m3, PR 2, the number field (F3; DECISIONS 405 and 409, decided by Fable from Muse's and Neon's drafts and Astra's check, revised
// after all three seats' final positions). A number field keeps what was entered: text that is not a number stays in the box as a draft, the field keeps
// the last number it accepted, and the draft is said at blur ("Enter a number."). In each shot the text is entered and the field left before the shot, so
// the words show. "Before" draws what main leaves in the box for the same entry (main's code is not in this build: the fields hold main's result). The
// skill's step words and keypad are shot in its own page, with the platform stubbed ("-apple", "-other"). Built by Opus; the implementation has not been
// reviewed; the tests are written and not run (DECISIONS 359). Synthetic data in unlike domains: a tyre's pressure and a recipe's flour.

import * as React from "react";

import { Field, Form, NumberField } from "../../packages/react/src/index";
import type { Round } from "./rounds";

declare const __SKILL_PAGES__: Record<string, string>;

const SHOT_STATE = typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("state") ?? "");
const PLATFORM = /-apple$/.test(SHOT_STATE) ? "apple" : /-other$/.test(SHOT_STATE) ? "other" : "";

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: "var(--basalt-space-8)", alignItems: "start", maxWidth: 1040 };
const NOT_REVIEWED = "Decided by the council's heavy round (micro-details m3, DECISIONS 405 and 409: Fable decided from Muse's and Neon's drafts and Astra's check, then revised it once after all three seats objected); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";

/** Enters `text` into the number field inside `host` as a person would (the browser's input event), then leaves it, so the shot shows what blur says. */
function useEntered(host: React.RefObject<HTMLDivElement | null>, text: string | null, leave = true) {
  React.useEffect(() => {
    const input = host.current?.querySelector<HTMLInputElement>(".basalt-number-input");
    if (!input || text === null) return;
    input.focus();
    input.select();
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    if (leave) input.blur();
  }, [host, text, leave]);
}

function Entry({ title, description, text, leave = true, reserve = false, min, max, step, defaultValue, locale = "en-US" }: { title: string; description: string; text: string | null; leave?: boolean; reserve?: boolean; min?: number; max?: number; step?: number; defaultValue: number; locale?: string }) {
  const host = React.useRef<HTMLDivElement | null>(null);
  useEntered(host, text, leave);
  return (
    <div ref={host}>
      <p style={label}>{text === null ? "As it rests" : `Entered: “${text}”${leave ? ", then left" : ", still focused"}`}</p>
      <Form>
        <Field label={title} description={description} reserveError={reserve}>
          <NumberField defaultValue={defaultValue} min={min} max={max} step={step} locale={locale} />
        </Field>
      </Form>
    </div>
  );
}

function Drafts({ state }: { state: string }) {
  if (state === "before") {
    // What main leaves in the box after blur for the same entries: 85 PSI becomes 85 with no word; a pasted --5 is refused, so 32 stays; an English 1,5 becomes 15 grams.
    return (
      <div style={grid}>
        <div><p style={label}>Before (main): “85 PSI” pasted, then left: read as 85, no word said</p><Form><Field label="Tyre pressure" description="In PSI, 20 to 120"><NumberField defaultValue={85} min={20} max={120} step={5} locale="en-US" /></Field></Form></div>
        <div><p style={label}>Before (main): “--5” pasted: refused, nothing said</p><Form><Field label="Temperature offset" description="In °C"><NumberField defaultValue={32} locale="en-US" /></Field></Form></div>
        <div><p style={label}>Before (main): “1,5” typed in English, then left: read as 15</p><Form><Field label="Flour" description="In kilograms"><NumberField defaultValue={15} step={0.5} locale="en-US" /></Field></Form></div>
      </div>
    );
  }
  return (
    <div style={grid}>
      <Entry title="Tyre pressure" description="In PSI, 20 to 120" text="85 PSI" min={20} max={120} step={5} defaultValue={65} reserve={state === "reserved"} />
      <Entry title="Temperature offset" description="In °C" text="--5" defaultValue={32} reserve={state === "reserved"} />
      <Entry title="Flour" description="In kilograms" text="1,5" step={0.5} defaultValue={2} reserve={state === "reserved"} />
    </div>
  );
}

function Spaces({ state }: { state: string }) {
  return (
    <div style={grid}>
      <Entry title="Tyre pressure" description="In PSI, 20 to 120" text=" 85 " leave={state !== "focused"} min={20} max={120} step={5} defaultValue={65} />
      <Entry title="Flour" description="In kilograms" text="1,250" defaultValue={2} />
      <Entry title="Mehl" description="In Kilogramm" text="1,5" step={0.5} defaultValue={2} locale="de-DE" />
    </div>
  );
}

function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

/** The skill's page, with the platform it stands for set before its scripts read it. */
function Skill({ state }: { state: string }) {
  const theme = useRootTheme();
  const [height, setHeight] = React.useState(900);
  const source = (__SKILL_PAGES__[state.startsWith("before") ? "92-skill-before" : "92-skill"] ?? "").replace("__PLATFORM__", PLATFORM).replace("__THEME__", theme);
  return (
    <div>
      <p style={label}>{PLATFORM === "apple" ? "On Apple's systems" : PLATFORM === "other" ? "On Windows, Linux and ChromeOS" : "This machine"}{state.startsWith("before") ? ": before (main's native number inputs)" : ""}</p>
      {/* sink: a page compose.mjs built at review-build time from this round's synthetic body (round92-skill.mjs), with the shot's platform and theme in its placeholders; the frame runs the page's own script */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script */}
      <iframe title="The HTML skill's number fields" srcDoc={source} onLoad={(event) => { const doc = event.currentTarget.contentDocument; if (doc) setHeight(doc.documentElement.scrollHeight); }} style={{ width: "100%", height, border: 0, display: "block" }} />
    </div>
  );
}

export const ROUND_92: Round = {
  id: "92",
  title: "Micro-details m3, the number field: what was typed stays, and says why it isn't a number",
  reviewed: false,
  summary:
    "The second of m3's three PRs (DECISIONS 405, 409): F3. React's NumberField keeps text that is not a number as a draft (Base UI underneath: its alphabet and parser, plus Basalt's one decimal separator and group separators where the formatter puts them), keeps the last number, refuses Enter and submit at once, and says \"Enter a number.\" at blur in the field's error seat. The skill's number field becomes a text field with the same grammar in the page's language, live min, max and step, the step words and a keypad by platform.",
  steps: [
    {
      id: "drafts",
      name: "Before and after: a typed draft and its words at blur",
      intro: "Three entries, each entered and then left: “85 PSI” in a tyre's pressure, “--5” in a temperature offset, and “1,5” in English in a recipe's flour. After: each stays as entered, the group takes its danger hairline and the field says “Enter a number.” under its hint. Before: main read the first as 85 and the third as 15, and refused the second, with no word.",
      decisions: [
        "A draft never calls onValueChange and no commit is reported while one shows; the field's value stays the last number it accepted.",
        "It is invalid at once (Enter and a submit are refused); what is seen waits for blur or the refused submit, and clears at once when the text is a number again.",
        "\"Reserved\" shows the words in the hint's seat (reserveError); otherwise they show on the error line under the hint.",
        NOT_REVIEWED,
      ],
      tryIt: ["Paste “85 PSI”, press Enter: nothing is submitted. Delete “ PSI”: the error goes at once.", "Type oops, then ArrowDown: it steps from the last number."],
      states: ["before", "reserved"],
      widths: [1440, 390],
      height: 420,
      heights: { "default@390": 900, "before@390": 820, "reserved@390": 880 },
      demo: ({ state }) => <Drafts state={state} />,
    },
    {
      id: "spaces",
      name: "White space, a grouped number and a German decimal",
      intro: "A pasted “ 85 ” is 85 with no error, and blur writes 85; “1,250” in English is 1250; “1,5” on a German field is 1.5. None is a draft.",
      decisions: ["White space round the text is ignored, as the skill ignores it.", NOT_REVIEWED],
      tryIt: ["Paste “ 85 ” and leave the field: it reads 85."],
      states: ["focused"],
      widths: [1440, 390],
      height: 300,
      heights: { "default@390": 780, "focused@390": 780 },
      demo: ({ state }) => <Spaces state={state} />,
    },
    {
      id: "skill",
      name: "Before and after: the skill's number field, its step words and its keypad",
      intro: "The skill's field keeps what was typed and names the fix: “Enter 1 or 6.” for 5 with min 1 and step 5, “Enter 120 or less.”, “Enter a number.”. The keypad is chosen by platform where the author set none: with no minimum it is the text keypad on Apple's systems (their number keypads have no minus key) and decimal elsewhere.",
      decisions: [
        "min, max and step stay the author's attributes and are read live; the step base is HTML's (min, else the authored value, else 0).",
        "\"Before\" is main's native number input (shown without its steppers) with the same entries typed: what Chromium keeps, with no word said.",
        "The number module's cap rises from 3,500 to 8,193 bytes, measured (soft budget, the reason recorded).",
        NOT_REVIEWED,
      ],
      tryIt: ["Type 5 into the seats field and leave it: “Enter 1 or 6.”."],
      states: ["after-apple", "after-other", "before-other"],
      widths: [1440, 390],
      height: 820,
      heights: { "default@390": 1300, "after-apple@390": 1300, "after-other@390": 1300, "before-other@390": 1000 },
      demo: ({ state }) => <Skill state={state} />,
    },
  ],
};
