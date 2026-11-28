// Round 93: micro-details m3, PR 3, forms (F1, F4, F5, F6, F10, F11, L6; DECISIONS 405 and 409, decided by Fable from Muse's and Neon's drafts and Astra's
// check, revised after all three seats' final positions). Most of the PR changes no pixel (attributes, keys, early text, focus on load). What shows: the
// send-key chip beside a form's action (the documented pattern for Mod+Enter, and Composer's own), the skill's waiting form (its buttons busy, not
// disabled, and a pre-disabled secondary staying disabled), and a command list's query of spaces, before and after (the one shipped part whose pixels
// change). Built by Opus; the implementation has not been reviewed; the tests are written and not run (DECISIONS 359). Synthetic data: a field notebook
// and a support desk.

import * as React from "react";

import { ActionShortcut, Button, CommandList, Composer, Field, Form, Textarea } from "../../packages/react/src/index";
import type { Round } from "./rounds";

declare const __SKILL_PAGES__: Record<string, string>;

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: "var(--basalt-space-8)", alignItems: "start", maxWidth: 1040 };
const NOT_REVIEWED = "Decided by the council's heavy round (micro-details m3, DECISIONS 405 and 409: Fable decided from Muse's and Neon's drafts and Astra's check, then revised it once after all three seats objected); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";

function Keys() {
  return (
    <div style={grid}>
      <div>
        <p style={label}>A field notebook: Mod+Enter in the note presses Save entry (submitOnModEnter, with ActionShortcut saying the key)</p>
        <Form onFormSubmit={() => {}}>
          <Field label="Observation" description="What you saw, in your own words">
            <Textarea submitOnModEnter rows={3} defaultValue="Two herons at the north pond, feeding." />
          </Field>
          <div style={{ display: "flex", gap: "var(--basalt-space-3)", alignItems: "center", marginTop: "var(--basalt-space-4)" }}>
            <ActionShortcut shortcut="Mod+Enter"><Button type="submit" variant="primary">Save entry</Button></ActionShortcut>
            <Button type="submit">Save as draft</Button>
          </div>
        </Form>
      </div>
      <div>
        <p style={label}>A support desk: Composer with its own send key (sendKey="Mod+Enter")</p>
        <Composer label="Reply to the customer" sendKey="Mod+Enter" defaultValue="Thanks, the refund is on its way." onSend={() => undefined} />
      </div>
    </div>
  );
}

/** Types `text` into the command list's field once cmdk has arrived, as a person would (the browser's input event). */
function Typed({ text, children }: { text: string; children: React.ReactNode }) {
  const host = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    let tries = 0;
    const timer = window.setInterval(() => {
      const input = host.current?.querySelector<HTMLInputElement>("[cmdk-input]");
      if (!input && ++tries < 100) return;
      window.clearInterval(timer);
      if (!input) return;
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
      input.dispatchEvent(new Event("input", { bubbles: true }));
      input.blur();
    }, 50);
    return () => window.clearInterval(timer);
  }, [text]);
  return <div ref={host}>{children}</div>;
}

const DESK = [{ label: "Tickets", commands: [
  { id: "assign", label: "Assign to me", onSelect() {} },
  { id: "close", label: "Close ticket", onSelect() {} },
  { id: "merge", label: "Merge into another ticket", onSelect() {} },
] }];

function Spaces({ state }: { state: string }) {
  if (state === "before") {
    return (
      <div style={grid}>
        <div>
          <p style={label}>Before (main): three spaces were a query, and nothing matched it: the empty block (drawn here as main drew it, with no commands to match)</p>
          <Typed text="   "><CommandList label="Desk commands" groups={[{ label: "Tickets", commands: [] }]} /></Typed>
        </div>
      </div>
    );
  }
  return (
    <div style={grid}>
      <div><p style={label}>After: three spaces are no query: every command, and the unfiltered count</p><Typed text="   "><CommandList label="Desk commands" groups={DESK} /></Typed></div>
      <div><p style={label}>A list with no commands: the same spaces say “Nothing to show.”</p><Typed text="   "><CommandList label="Desk commands" groups={[{ label: "Tickets", commands: [] }]} /></Typed></div>
    </div>
  );
}

function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

function Skill({ state }: { state: string }) {
  const theme = useRootTheme();
  const [height, setHeight] = React.useState(400);
  const source = (__SKILL_PAGES__["93-skill"] ?? "").replace("__THEME__", theme).replace("__MODE__", state === "ring" ? "ring" : state === "marked" ? "marked" : "rest");
  return (
    <div>
      <p style={label}>{state === "ring" ? "Waiting, past 300ms: the ring (Basalt.waitForm on a submit)" : state === "marked" ? "Waiting, in its first 300ms: busy, drawn at rest (the marks waitForm sets)" : "At rest"}</p>
      {/* sink: a page compose.mjs built at review-build time from this round's synthetic body (round93-skill.mjs), with the shot's theme and mode in its placeholders; the frame runs the page's own script */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script */}
      <iframe title="The HTML skill's waiting form" srcDoc={source} onLoad={(event) => { const doc = event.currentTarget.contentDocument; if (doc) setHeight(doc.documentElement.scrollHeight); }} style={{ width: "100%", height, border: 0, display: "block" }} />
    </div>
  );
}

export const ROUND_93: Round = {
  id: "93",
  title: "Micro-details m3, forms: Mod+Enter, the waiting form, and a query of spaces",
  reviewed: false,
  summary:
    "The last of m3's three PRs (DECISIONS 405, 409). F1: Textarea and InlineTextarea take submitOnModEnter (no pixels; the key is said by an ActionShortcut beside the action). F4 and F5: matched fields turn the browser's correction off. F6: a submit stays available; the skill's Basalt.waitForm marks the buttons that can be pressed busy, never disabled. F10: useUnsavedChanges, a mention's trim, and a query of spaces is no query. F11: text typed before hydration is kept. L6: usePageAutoFocus and data-autofocus.",
  steps: [
    {
      id: "keys",
      name: "The send-key chip beside a form's action, in two domains",
      intro: "Mod+Enter in an opted-in textarea presses the form's action as a press does. With two submit buttons it presses the one an ActionShortcut wraps, whose chip says the key; Composer's own send key draws the same chip. Nothing here is new to the eye: the chip is ActionShortcut's.",
      decisions: ["The action is never chosen by look: one submitter, or the one carrying the shortcut.", "A disabled, aria-disabled or busy action, a waiting form, a read-only or written field, or a composing key run nothing.", NOT_REVIEWED],
      tryIt: ["Put the caret in the observation and press ⌘↵ (Ctrl Enter elsewhere): Save entry is pressed, and no new line is typed."],
      widths: [1440, 390],
      height: 360,
      heights: { "default@390": 760 },
      demo: () => <Keys />,
    },
    {
      id: "wait",
      name: "The skill's waiting form: busy, not disabled, and a pre-disabled secondary staying disabled",
      intro: "Basalt.waitForm(form, handler) makes the form wait for the handler's promise. The buttons that can be pressed keep their look and focus for 300ms, then show the ring; the secondary that was already aria-disabled keeps its disabled look throughout.",
      decisions: ["The submit event is the one guard: a second press, Enter or Mod+Enter is refused.", "Busy is not disabled: the look is the core's (m5), and nothing here changes it.", NOT_REVIEWED],
      tryIt: ["Press Send while it waits: nothing more is sent."],
      states: ["marked", "ring"],
      widths: [1440, 390],
      height: 300,
      heights: { "default@390": 420, "marked@390": 420, "ring@390": 420 },
      demo: ({ state }) => <Skill state={state} />,
    },
    {
      id: "spaces",
      name: "Before and after: a command list's query of spaces",
      intro: "A query of only spaces is no query, as the skill's palette reads it: every command shows with the unfiltered count. The field keeps what was typed. With no commands at all the spaces say “Nothing to show.”",
      decisions: ["Before, three spaces were matched as a query and nothing matched them.", NOT_REVIEWED],
      tryIt: ["Type three spaces into the list's field."],
      states: ["before"],
      widths: [1440, 390],
      height: 420,
      heights: { "default@390": 900, "before@390": 420 },
      demo: ({ state }) => <Spaces state={state} />,
    },
  ],
};
