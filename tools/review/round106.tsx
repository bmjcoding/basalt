// Round 106: the chat round, PR 4, the bubble colors (Fable's decision, final with its revisions after the final positions; sections 2.9, 2.10, 3 item 1,
// 5.1 and 6.2 B3 to B5 and B12), and T10 build answer 7 closed in the bubble: `messageTint` and its emitter in the tokens package, `Messenger`'s `tint`,
// `useMessageTint` and `MessageTintPicker`, drawn on a berth dispatch thread (synthetic people and data). Built by Opus; the implementation has not been
// reviewed; the tests are written and not run (DECISIONS 359).
//
// "Before" is the approved prototype (`chat-a2`) as its own built page draws it, captured by round106-before.mjs into assets/round-106. "After" is this
// build, live. One "before" is this build with the page's own selected-text band put back in a bubble (the selection step), said on its picture.
import * as React from "react";

import {
  ActivityList,
  ActivityStep,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DisclosureRow,
  Mention,
  Message,
  MessageBlock,
  MessageFile,
  Messenger,
  MessageTintPicker,
  StreamQuote,
} from "../../packages/react/src/index";
import type { MessageTint, MessageTintChoice } from "../../packages/react/src/index";
import { messageTint } from "../../packages/tokens/dist/js/message-tint.js";
import { PICTURES } from "./assets/round-106/index";
import type { Round } from "./rounds";

const NOT_REVIEWED = "Decided by the council (chat round: Neon and Opus drafted, Astra checked, Fable decided, then revised after the final positions); the owner approved the prototype and its picks (DECISIONS 442, 443, 446, 451). The implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };

const tintOf = (choice: MessageTintChoice): MessageTint | null => {
  const r = messageTint(choice as Parameters<typeof messageTint>[0]) as unknown as MessageTint;
  return r.ok && r.kind !== "neutral" ? r : null;
};

// ---- The thread ----

const RETRY = <><Button size="sm">Retry</Button><Button size="sm" variant="outline">Edit</Button></>;

/** A short dispatch thread: theirs with a link and a mention, yours with a quote and a link, a file, an app's block, and a message that was not sent. */
function Thread({ tint, dir, block = true, failed = true, select }: { tint: MessageTint | null; dir?: "ltr" | "rtl"; block?: boolean; failed?: boolean; select?: boolean }) {
  return (
    <div dir={dir} style={{ paddingInline: "var(--basalt-space-1-5)" }}>
      <Messenger label="Berth & Hoist Dispatch" tint={tint}>
        <Message author="Maren Solberg" time="8:14 AM" join="first">Morning watch is logged in. <Mention you>Theo Vance</Mention>, Kestrel is ten minutes past the outer breakwater. The order is in the <a href="#berth-log">North Pier berth log</a>.</Message>
        <Message author="Maren Solberg" time="8:15 AM" join="last" status="Edited"><p>Hoist slot 09:00 is confirmed on the 35 ton travel lift.</p><MessageFile name="berth-b14-survey.pdf" size="420 KB" kind="PDF" onDownload={() => {}} /></Message>
        <Message own author="Theo Vance" time="8:16 AM" join="first" status="Sent" data-wt-select={select ? "" : undefined}>
          <StreamQuote cite="Maren Solberg" time="8:14 AM">Kestrel is ten minutes past the outer breakwater.</StreamQuote>
          <p>Copy, <Mention>Maren Solberg</Mention>. Cleats 4 and 6 are clear on B-14 and I marked the <a href="#shore-power">shore power checklist</a> ready for inspection.</p>
        </Message>
        <Message own author="Theo Vance" time="8:17 AM" join="last" status="Sent">
          <p>Ran the pre-haul check on the north apron:</p>
          {block ? (
            <MessageBlock>
              <DisclosureRow title="Travel lift pre-haul check" meta="3 steps · 1.4 s">
                <ActivityList>
                  <ActivityStep status="done" meta="0.4 s">Verified sling rating at 35 ton</ActivityStep>
                  <ActivityStep status="done" meta="0.6 s">Confirmed north apron drainage</ActivityStep>
                  <ActivityStep status="done" meta="0.4 s">Logged tide height +1.4 ft</ActivityStep>
                </ActivityList>
              </DisclosureRow>
            </MessageBlock>
          ) : null}
        </Message>
        <Message author="Kenji Sato" time="8:20 AM">Phase load is balanced and leakage is back below 30 mA. Safe to plug Kestrel in once lines are fast.</Message>
        {failed ? <Message own author="Theo Vance" time="8:29 AM" failed={{ reason: "The dock relay timed out.", actions: RETRY }}>Holding the north gate open for Kestrel’s crew until 09:30 and setting secondary spring lines on B-14.</Message> : null}
      </Messenger>
    </div>
  );
}

/** The thread in a card whose head holds the setting (a ghost settings IconButton hung at the head's end, the card head's action style). */
function Desk({ choice: initial, open = false, dir, children }: { choice: MessageTintChoice; open?: boolean; dir?: "ltr" | "rtl"; children?: (tint: MessageTint | null) => React.ReactNode }) {
  const [choice, setChoice] = React.useState<MessageTintChoice>(initial);
  const tint = React.useMemo(() => tintOf(choice), [choice]);
  return (
    <div dir={dir} style={{ minHeight: open ? 860 : undefined }}>
      <Card style={{ maxWidth: 720 }}>
        <CardHeader action={<MessageTintPicker choice={choice} onChoiceChange={setChoice} defaultOpen={open} edge="end" />}><CardTitle>Berth & Hoist Dispatch</CardTitle></CardHeader>
        <CardContent>{children ? children(tint) : <Thread tint={tint} dir={dir} />}</CardContent>
      </Card>
    </div>
  );
}

// ---- Before: the prototype's own pictures ----

function useTheme() {
  const read = () => (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

function Before({ name, note }: { name: string; note?: string }) {
  const theme = useTheme();
  const width = window.innerWidth < 720 ? 390 : 1440;
  const picture = PICTURES[`${name}-${width}-${theme}`] ?? PICTURES[`${name}-${width === 390 ? 1440 : 390}-${theme}`];
  if (!picture) return <p style={label}>No prototype picture named {name}.</p>;
  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={label}>Before: the prototype (chat-a2), its own page{note ? `; ${note}` : ""}.</figcaption>
      <img src={picture.src} alt={`The prototype, ${name}`} style={{ display: "block", width: picture.width, maxWidth: "100%", height: "auto" }} />
    </figure>
  );
}

const After = ({ children, note }: { children: React.ReactNode; note?: string }) => <div><p style={label}>After: this build{note ? `; ${note}` : ""}.</p>{children}</div>;

/** Selects words in the bubble marked `data-wt-select` once it has drawn, as a reader's drag would. */
function Selected({ children }: { children: React.ReactNode }) {
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const quote = document.querySelector("[data-wt-select] .basalt-stream-quote-text");
      const words = document.querySelector("[data-wt-select] .basalt-message-text > p");
      const range = document.createRange();
      if (quote?.firstChild && words) {
        range.setStart(quote.firstChild.firstChild ?? quote.firstChild, 0);
        range.setEnd(words, words.childNodes.length);
      }
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }, 120);
    return () => window.clearTimeout(timer);
  }, []);
  return <>{children}</>;
}

// The page's own band put back in a bubble, for the selection step's "before" only (the band before this PR: the page's selection-fill on both sides).
const OLD_BAND = ".wt-old-band .basalt-message-bubble { --_selection: var(--basalt-selection-fill); }";

const PRESET = (state: string): MessageTintChoice => ({ preset: (["neutral", "cobalt", "slate", "stone", "pine", "plum"].includes(state) ? state : "cobalt") as "cobalt" });

export const ROUND_106: Round = {
  id: "106",
  title: "Chat, PR 4: the bubble colors",
  reviewed: false,
  summary:
    "A reader may tint the two bubble fills of a thread: the message tint, a new named colour role, neutral by default, derived and proved by one function (messageTint) before anything is painted. A ghost settings IconButton in the card head opens the setting: a preview of real bubbles, six presets, a hue and a strength. A choice that fails a pair is darkened until it passes, and the setting says so. Selected text in a bubble is now its own band (white at 18% in dark), which closes T10 build answer 7.",
  steps: [
    {
      id: "setting",
      name: "The setting, and a correction (B4, B5)",
      intro: "The setting from the card head: a popover from 720 and a bottom sheet under it. Hue 85° at strength 95% is darkened until every pair passes, and the last seat says so.",
      decisions: ["Words: \"Bubble colors\"; the presets Neutral, Cobalt, Slate, Stone, Pine and Plum; \"Custom\"; the correction as \"Darkened so text stays readable (2.6:1 as chosen, 4.6:1 as shown).\", the worst text pair before and after; only a correction that cleared a text pair is said (rulings 2, 4 and 5).", "The preview loses its box (A3); the sliders read 85° and 95% (A9); the swatch is two squares (B3); under 720 it is a sheet (B5).", "The ring on a preset in these shots is a keyboard's first focus (the shot opens the setting with no pointer, so Chromium draws focus as from a key): it lands on the presets' one tab stop, the chosen preset or, with Custom chosen, the first. A pointer open draws no ring.", NOT_REVIEWED],
      tryIt: ["Pick each preset with the arrow keys.", "Drag Hue and Strength; watch the last seat."],
      states: ["before", "corrected", "before-corrected"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: ({ state }) => {
        if (state === "before") return <Before name="setting" />;
        if (state === "before-corrected") return <Before name="corrected" />;
        return <After><Desk key={state} choice={state === "corrected" ? { hue: 85, strength: 95 } : { preset: "neutral" }} open /></After>;
      },
    },
    {
      id: "presets",
      name: "Each preset on the thread; Pine before (154°) and after (165°)",
      intro: "Cobalt, Slate, Stone, Pine and Plum on the dispatch thread, and Neutral. Pine moves to 165°: at 154° its light fill is within the status distance of success.",
      decisions: ["Presets are pinned and proved at build: every pair in both themes, T9's status distance, and nothing corrected. Stone is pinned in light at #f5e4d3, three steps lighter than the curve's #f0dfce, where success on its arrived fill was 2.99:1 (the decider's ruling 2 on #206): before and after.", NOT_REVIEWED],
      tryIt: ["Compare yours and theirs in each: theirs carries the hue at a whisper."],
      states: ["slate", "stone", "before-stone", "pine", "before-pine", "plum", "before-cobalt", "neutral"],
      widths: [1440],
      pages: true,
      height: 900,
      demo: ({ state }) => {
        if (state === "before-pine") return <Before name="thread-pine" note="Pine at 154°" />;
        if (state === "before-cobalt") return <Before name="thread-cobalt" />;
        if (state === "before-stone") return <Before name="thread-stone" note="Stone on the curve, #f0dfce in light" />;
        return <After note={state === "pine" ? "Pine at 165°" : state === "stone" ? "Stone pinned at #f5e4d3 in light" : undefined}><Desk key={state} choice={PRESET(state === "default" ? "cobalt" : state)} /></After>;
      },
    },
    {
      id: "custom",
      name: "A custom quiet and a custom filled tint",
      intro: "Strength 1 to 45 is a quiet tint on Basalt's own inks; 46 to 100 a filled one with white ink. Hue 200° at 25%, and hue 230° at 80%.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Read a quote and a link in each."],
      states: ["filled"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: ({ state }) => <After><Desk key={state} choice={state === "filled" ? { hue: 230, strength: 80 } : { hue: 200, strength: 25 }} /></After>,
    },
    {
      id: "failed",
      name: "A message that was not sent, on Cobalt and on Stone, and under more contrast",
      intro: "On a filled tint the failure glyph is the bubble's ink (danger is 1.11:1 on Cobalt in light); on a quiet one it is danger. Under more contrast the rim is full danger where it holds 3:1 on the fill, and the mode's rim on a filled tint. The fill never changes.",
      decisions: ["One measurement picks the glyph's ink and the rim under more contrast.", NOT_REVIEWED],
      tryIt: ["Hover the corner control; press it."],
      states: ["stone", "cobalt-more-contrast"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: ({ state }) => <After><Desk key={state} choice={state === "stone" ? { preset: "stone" } : { preset: "cobalt" }} /></After>,
    },
    {
      id: "selection",
      name: "Selected text: Cobalt, Plum, and the neutral thread (T10 build answer 7)",
      intro: "On a filled tint the selected-text band is black at 60% in both themes, on the fill, the well and the arrived fill alike. Everywhere else a bubble's band is the page's in light and white at 18% in dark (it was the page's 24%), so primary ink keeps 4.5:1 on an arrived plate under every palette.",
      decisions: ["Never shown before: the band on a filled tint. Black at 60% shows 1.54:1 to 2.65:1 from every filled ground and raises white ink's contrast (the decider's ruling 1 on #206; at 24% it was the well's own colour, 1.22:1 to 1.44:1).", "Theirs takes the bubble's band too, so a selection that runs across both sides keeps one weight. The neutral thread's dark band is a change to Basalt's own page: before and after (ruling 3).", NOT_REVIEWED],
      tryIt: ["Select words in your bubble and in theirs."],
      states: ["plum", "neutral", "before-neutral"],
      widths: [1440],
      pages: true,
      height: 900,
      demo: ({ state }) => {
        const choice: MessageTintChoice = state === "plum" ? { preset: "plum" } : state === "default" ? { preset: "cobalt" } : { preset: "neutral" };
        return (
          <After note={state === "before-neutral" ? "with the page's own band put back in a bubble, as it was before this PR" : undefined}>
            {state === "before-neutral" ? <style>{OLD_BAND}</style> : null}
            <div className={state === "before-neutral" ? "wt-old-band" : undefined}>
              <Selected><Desk key={state} choice={choice}>{(tint) => <Thread tint={tint} select />}</Desk></Selected>
            </div>
          </After>
        );
      },
    },
    {
      id: "hue",
      name: "Hue moved from Neutral lands on 30% (B12)",
      intro: "Moving Hue while Strength is 0 sets Strength to 30, a quiet tint and Slate's and Stone's strength. The prototype jumped to 60, a filled bubble with white ink on the first pixel of a drag.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Press Reset, then drag Hue."],
      states: ["before"],
      widths: [1440],
      pages: true,
      height: 900,
      demo: ({ state }) => (state === "before" ? <Before name="hue-from-neutral" note="hue 264° after a move from Neutral: 60%" /> : <After note="hue 264° after a move from Neutral: 30%"><Desk choice={{ hue: 264, strength: 30 }} open /></After>),
    },
    {
      id: "block",
      name: "A disclosure row in your bubble on Cobalt",
      intro: "A part that paints Basalt's own inks goes in a MessageBlock. On a filled tint it is a neutral inset (the bubble's level plus one, radius 8, no rim): secondary ink on Cobalt in light is 1.19:1.",
      decisions: ["On the neutral fill and a quiet tint the block draws nothing, as before.", NOT_REVIEWED],
      tryIt: ["Open the row."],
      states: ["neutral"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: ({ state }) => <After><Desk key={state} choice={state === "neutral" ? { preset: "neutral" } : { preset: "cobalt" }}>{(tint) => <Thread tint={tint} failed={false} />}</Desk></After>,
    },
    {
      id: "advisory",
      name: "A status advisory",
      intro: "Hue 20° at 60% passes every pair but is close to the error color in light. A custom choice says so in words; a preset that close fails the build.",
      decisions: ["\"Close to the error color. A failed message keeps its icon and “Not sent”.\" (B4). The others, one at a time after danger: \"Close to the warning color. Warnings keep their icon and words.\" and \"Close to the success color. A success mark keeps its word.\" (the decider's ruling 6 on #206).", NOT_REVIEWED],
      tryIt: ["Move Hue away: the seat empties and takes no room."],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: () => <After><Desk choice={{ hue: 20, strength: 60 }} open /></After>,
    },
    {
      id: "rtl",
      name: "Right to left",
      intro: "The thread mirrors by logical properties; the setting's arrows move by direction and the hue's scale is mirrored.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Use the arrow keys in the presets."],
      states: ["open"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: ({ state }) => <After><Desk key={state} dir="rtl" choice={{ preset: "cobalt" }} open={state === "open"} /></After>,
    },
    {
      id: "modes",
      name: "More contrast and forced colours",
      intro: "More contrast: every bubble's rim steps by the alias; a failed bubble on a filled tint draws the mode's rim and keeps its fill. Forced colours: bubbles are Canvas with CanvasText, no hook is read, and the chosen preset is Highlight.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Turn on Increase Contrast."],
      states: ["more-contrast", "forced-colours", "open-more-contrast", "open-forced-colours"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: ({ state }) => <After><Desk key={state} choice={{ preset: "cobalt" }} open={state.startsWith("open")} /></After>,
    },
  ],
};
