// Round 91: micro-details m3, PR 1, keys (X1, K5, X2; DECISIONS 405 and 409, decided by Fable from Muse's and Neon's drafts and Astra's check, revised after
// all three seats' final positions). X2 is the one part with pixels: a bound shortcut names this machine's keys (⌃ ⌥ ⇧ on Apple's systems, Ctrl Alt Shift
// elsewhere, ↵ ⌫ ⇥ as words in a chord off Apple's systems, the platform's order of a chord's modifiers), a key in text is drawn as written. Each shot stubs the
// platform before anything renders ("-apple": macOS; "-other": Windows), so both forms are shot on one machine. "Before" draws the same written shortcuts by the
// prose path, which is main's code unchanged: on main every chip, bound or not, was drawn that way. Built by Opus; the implementation has not been reviewed; the
// tests are written and not run (DECISIONS 359). Synthetic data in unlike domains: a recipe editor and an observatory's log.

import * as React from "react";

import {
  ActionShortcut, Button, CommandList, isApplePlatform, Kbd, ShortcutList, Tooltip, useShortcuts,
} from "../../packages/react/src/index";
import type { Round } from "./rounds";

declare const __SKILL_PAGES__: Record<string, string>;

// The platform a shot stands for, set before any component reads it: the URL's state ends in "-apple" or "-other" (a review page only; the package reads
// navigator as it is).
const SHOT_STATE = typeof location === "undefined" ? "" : (new URLSearchParams(location.search).get("state") ?? "");
const PLATFORM = /-apple$|^apple$/.test(SHOT_STATE) ? "apple" : /-other$|^other$/.test(SHOT_STATE) ? "other" : "";
if (PLATFORM && typeof navigator !== "undefined") {
  const apple = PLATFORM === "apple";
  Object.defineProperty(navigator, "userAgentData", { value: { platform: apple ? "macOS" : "Windows" }, configurable: true });
  Object.defineProperty(navigator, "platform", { value: apple ? "MacIntel" : "Win32", configurable: true });
}

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const stack: React.CSSProperties = { display: "flex", flexDirection: "column", gap: "var(--basalt-space-8)", minWidth: 0 };
const NOT_REVIEWED = "Decided by the council's heavy round (micro-details m3, DECISIONS 405 and 409: Fable decided from Muse's and Neon's drafts and Astra's check, then revised it once after all three seats objected); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359). No real input method, physical non-QWERTY keyboard or Windows machine was tried.";

/** What the shot shows: this machine's platform, said in words above the specimen. */
function Platform() {
  return <p style={label}>{isApplePlatform() ? "Drawn as on Apple's systems (macOS, iPadOS)" : "Drawn as on Windows, Linux and ChromeOS"}</p>;
}

// Every row of the decision's table that draws differently, written as an app writes it.
const WRITTEN = ["Mod+K", "⌃K", "Ctrl+K", "⌥J", "Alt+J", "⇧⌘P", "Mod+Shift+P", "Mod+Enter", "Ctrl+Return", "⌥⌫", "Shift+Tab", "↵", "⌫", "Esc", "g i"];

function ChipTable({ before }: { before: boolean }) {
  const cell: React.CSSProperties = { padding: "var(--basalt-space-2) var(--basalt-space-3)", borderBottom: "1px solid var(--basalt-border-divider)", textAlign: "start", verticalAlign: "middle" };
  return (
    <div style={{ overflowX: "auto" }}>
      <table style={{ borderCollapse: "collapse", fontSize: "var(--basalt-text-sm-size)", lineHeight: "var(--basalt-text-sm-line-height)" }}>
        <thead><tr><th scope="col" style={cell}>Written</th><th scope="col" style={cell}>{before ? "Before (main: every chip as written)" : "Bound (Kbd shortcut)"}</th><th scope="col" style={cell}>In running text (Kbd)</th></tr></thead>
        <tbody>
          {WRITTEN.map((written) => (
            <tr key={written}>
              <th scope="row" style={{ ...cell, fontFamily: "var(--basalt-font-mono)", fontWeight: 400 }}>{written}</th>
              <td style={cell}>{before ? <Kbd>{written}</Kbd> : <Kbd shortcut>{written}</Kbd>}</td>
              <td style={cell}><Kbd>{written}</Kbd></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

const RECIPES = [{ label: "Recipe", commands: [
  { id: "save", label: "Save recipe", description: "Keeps this version", shortcut: "Mod+S", onSelect() {} },
  { id: "scale", label: "Scale servings", shortcut: "⌥⇧S", onSelect() {} },
  { id: "print", label: "Print the card", shortcut: "Mod+Shift+P", onSelect() {} },
  { id: "plain", label: "Duplicate", onSelect() {} },
] }];
const SKY = [{ label: "Log", commands: [
  { id: "log", label: "Log a sighting", shortcut: "Mod+Enter", onSelect() {} },
  { id: "next", label: "Next target", shortcut: "Ctrl+N", onSelect() {} },
  { id: "dome", label: "Close the dome", shortcut: "⌘⌫", onSelect() {} },
] }];

function Help() {
  const keys = useShortcuts([
    { key: "j", description: "Next sighting", run() {} },
    { key: "?", description: "These shortcuts", run() {} },
  ], { enabled: false });
  return <ShortcutList shortcuts={[...keys.shortcuts, { keys: "⌥J", description: "Jump to the zenith" }, { keys: "Mod+Shift+L", description: "Lock the mount" }]} />;
}

function Chips({ state }: { state: string }) {
  const before = state.startsWith("before");
  return (
    <div style={stack}>
      <Platform />
      <div><p style={label}>{before ? "Before: the bound chips as main drew them (the prose path, main's code unchanged)" : "After: a bound chip names this machine's keys; text is as written"}</p><ChipTable before={before} /></div>
    </div>
  );
}

function Parts({ state }: { state: string }) {
  void state;
  return (
    <div style={stack}>
      <Platform />
      <div style={{ display: "flex", gap: "var(--basalt-space-8)", flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ minWidth: 0, flex: "1 1 320px", maxWidth: 480 }}><p style={label}>A command list's rows and its foot legend (a recipe editor)</p><CommandList label="Recipe commands" groups={RECIPES} /></div>
        <div style={{ minWidth: 0, flex: "1 1 320px", maxWidth: 480 }}><p style={label}>The same in an observatory's log</p><CommandList label="Log commands" groups={SKY} /></div>
      </div>
      <div style={{ display: "flex", gap: "var(--basalt-space-8)", flexWrap: "wrap", alignItems: "flex-start" }}>
        <div><p style={label}>ActionShortcut</p><ActionShortcut shortcut="Mod+Shift+Enter"><Button variant="primary">Publish recipe</Button></ActionShortcut></div>
        <div><p style={label}>A tooltip's shortcut</p><Tooltip content="Next target" shortcut="Ctrl+Alt+N" defaultOpen><Button>Next</Button></Tooltip></div>
      </div>
      <div style={{ maxWidth: 420 }}><p style={label}>ShortcutList: bound, and shown on touch</p><Help /></div>
    </div>
  );
}

/** The review page's theme, followed as it changes, so the frame is drawn in it. */
function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

/** The skill's page, with the platform it stands for set before the core reads it. */
function Skill({ state }: { state: string }) {
  const before = state.startsWith("before");
  const theme = useRootTheme();
  // The frame is as tall as its page, so no empty frame is shot under it.
  const [height, setHeight] = React.useState(1200);
  const source = (__SKILL_PAGES__["91-skill"] ?? "").replace("__PLATFORM__", PLATFORM).replace("__THEME__", theme).replace("__BEFORE__", before ? "yes" : "no");
  return (
    <div>
      <p style={label}>{PLATFORM === "apple" ? "Drawn as on Apple's systems" : PLATFORM === "other" ? "Drawn as on Windows, Linux and ChromeOS" : "This machine's form"}{before ? ": before (main's rule, every chip as written)" : ""}</p>
      {/* sink: a page compose.mjs built at review-build time from this round's synthetic body (round91-skill.mjs), with the shot's platform, theme and before flag put in its placeholders; the frame runs the page's own script */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script */}
      <iframe title="The HTML skill's key chips" srcDoc={source} onLoad={(event) => { const doc = event.currentTarget.contentDocument; if (doc) setHeight(doc.documentElement.scrollHeight); }} style={{ width: "100%", height, border: 0, display: "block" }} />
    </div>
  );
}

export const ROUND_91: Round = {
  id: "91",
  title: "Micro-details m3, keys: composition, which key fires, and chips that name this machine's keys",
  reviewed: false,
  summary:
    "The first of m3's three PRs (DECISIONS 405, 409). X1: a key an input method is composing with is never a command (no pixel). K5: one matcher, character first and position second on a non-Latin layout, in React (pressedShortcut) and the skill's palette (no pixel). X2: a bound shortcut names this machine's keys, in chips, words and aria-keyshortcuts; a key in text is drawn as written. Every shot is in both platform forms: \"-apple\" stubs macOS, \"-other\" Windows.",
  steps: [
    {
      id: "chips",
      name: "Before and after: the bound chips, on Apple's systems and elsewhere",
      intro: "Each written shortcut, bound and in text. Off Apple's systems a bound ⌃ ⌥ ⇧ is its word, a chord's ↵ ⌫ ⇥ are words, and the modifiers take the platform's order; on Apple's systems a written Ctrl, Alt or Shift becomes its glyph. A lone key and every Mod chip are main's pixels.",
      decisions: [
        "Bound: Kbd shortcut, ActionShortcut, Menu, CommandMenu and CommandList rows, the command foot, Tooltip, ShortcutList and a toast's keys. Prose: a bare Kbd, drawn as written in the order written.",
        "An explicit ⌘ stays ⌘ on every machine: it names the Meta key. A shortcut for both platforms is written with Mod.",
        "Order: ⌃ ⌥ ⇧ ⌘ on Apple's systems; a written ⌘, then Ctrl, Alt, Shift elsewhere. Only the leading run is sorted; \"g i\" keeps its order.",
        "\"Before\" draws the bound column by the prose path, which is main's code unchanged: on main every chip was drawn that way.",
        NOT_REVIEWED,
      ],
      tryIt: ["Compare the bound and text columns on each platform.", "Read the chips with a screen reader: the words follow the platform (Option or Alt, Return or Enter)."],
      states: ["apple", "other", "before-apple", "before-other"],
      widths: [1440, 390],
      height: 900,
      demo: ({ state }) => <Chips state={state} />,
    },
    {
      id: "parts",
      name: "The parts that draw bound chips, in two domains",
      intro: "Command rows and the foot legend, an ActionShortcut, a tooltip and a ShortcutList, as this machine draws them (a menu row draws its chip by the same path as a command row). The foot's ↵, ↑↓ and Esc are lone keys: the same chips on every machine, so its width never depends on the platform.",
      decisions: [
        "A word chip takes its natural width on one line; off Apple's systems no Phosphor ⌃ or ⌥ is drawn.",
        "ShortcutList's rows carry no data-shortcut, so they show on a touch screen before any hardware key.",
        "A server-rendered page draws the form for \"not Apple's\" and a Mac settles once at hydration; only a chip's own start edge moves.",
        NOT_REVIEWED,
      ],
      tryIt: ["Type in a command list's field with an input method: the list narrows, and Esc, Enter and the arrows stay the candidate window's."],
      states: ["apple", "other"],
      widths: [1440, 390],
      height: 900,
      heights: { "apple@390": 1480, "other@390": 1480, "default@390": 1480 },
      demo: ({ state }) => <Parts state={state} />,
    },
    {
      id: "skill",
      name: "Before and after: the HTML skill's chips, on Apple's systems and elsewhere",
      intro: "data-kbd without data-doc is bound, with data-doc it is prose. A palette or command-list item's ⌘ is Mod, so off Apple's systems its chip is Ctrl, the key that runs it. The command list's foot legend is lone keys and does not change.",
      decisions: [
        "\"Before\" puts the bound chips in data-doc, main's rule for every chip, and writes the items' keys as main read them.",
        "The core gains _.composing, _.apple and _.isModKey (43,744 to 44,015 bytes; the cap rises with that figure and its reason); kbd 2,949 to 3,830 and palette 14,660 to 15,381 (soft budgets, reasons recorded).",
        NOT_REVIEWED,
      ],
      tryIt: ["Press the platform's Mod K: the command list's field takes focus; the other platform's chord does nothing."],
      states: ["apple", "other", "before-apple", "before-other"],
      widths: [1440, 390],
      height: 1160,
      heights: { "default@390": 1280, "apple@390": 1280, "other@390": 1280, "before-apple@390": 1060, "before-other@390": 1060, "before-apple@1440": 1080, "before-other@1440": 1080 },
      demo: ({ state }) => <Skill state={state} />,
    },
  ],
};
