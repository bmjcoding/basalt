// Round 101: take A′ into Basalt, PR 3 of 5, the composer in one frame (the a2 council's decision, item 5, final with its revisions; Fable decided, Neon
// drafted, Astra checked). The owner's complaint: "the message text box has a box inside a box". The frame is the field: surface-raised, a 1px border-field
// edge, radius 8, space-3 inside, space-2-5 between the text and the row; the text has no edge, padding or ring; the frame draws the ring at +2 while the
// text has focus and keeps its edge under it; each action keeps its own ring; the text's height is its lines; a disabled frame is surface-sunken. Shown in
// two unlike domains (a support inbox on the page, a build's comments in a card), at rest, focused, with text at its cap and disabled, before (main) and
// after, both themes, 1440 and 390, more contrast and forced colours. Built by Opus; the implementation has not been reviewed; the tests are written and not
// run (DECISIONS 359). Synthetic data only.
//
// "Before" is main's own stylesheet (the PR's base, 8ecbf775, built in a temporary worktree by round101-before.mjs) drawn in place of this build's: the
// same fixture and framing. This PR changes no markup of the Composer, so the fixture under main's stylesheet is main's look.

import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle, Composer, IconButton, PlusGlyph } from "../../packages/react/src/index";
import type { Round } from "./rounds";

const isBefore = (state: string) => state.startsWith("before");
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const grid: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-6)", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", alignItems: "start", maxWidth: 1180, minWidth: 0 };
const stack: React.CSSProperties = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--basalt-space-6)", maxWidth: 1180 };
const NOT_REVIEWED = "Decided by the council (the a2 round: Neon drafted, Astra checked, Fable decided, then revised after both final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";

function Banner({ before }: { before: boolean }) {
  return <p style={{ ...label, fontWeight: 600, color: "var(--basalt-text-primary)" }}>{before ? "Before: main (8ecbf775), its own stylesheet" : "After: this branch"}</p>;
}

/** The composer's text held focused for the shot (the walkthrough forces :focus and :focus-visible on what carries data-wt-force="focus"). */
const FOCUSED = { "data-wt-force": "focus" } as unknown as React.ComponentProps<typeof Composer>["textareaProps"];
const attach = (words: string) => <IconButton icon={PlusGlyph} label={words} edge="start" />;
const LONG = "The build failed on the Linux runner after the cache step.\nThe log points at a missing font.\nI pinned the image and ran it again.\nIt passed on the second try.\nCan someone check the macOS job too?";

function Set({ before, domain }: { before: boolean; domain: "inbox" | "build" }) {
  const words = domain === "inbox"
    ? { rest: "Reply to Ana Ruiz", focused: "Ana, the replacement ships tomorrow. I have sent the tracking link.", attach: "Attach a file", status: "Ana is typing" }
    : { rest: "Comment on build 4412", focused: "Rerunning with the pinned image now.", attach: "Attach a log", status: "Ben and Cy are typing" };
  return (
    <>
      <div><p style={label}>At rest</p><Composer label={words.rest} placeholder={words.rest} actions={attach(words.attach)} onSend={() => {}} /></div>
      <div><p style={label}>The text focused (the ring is the frame&apos;s; {before ? "main rings the text inside" : "its edge stays under it"})</p><Composer label={words.rest} defaultValue={words.focused} actions={attach(words.attach)} status={words.status} textareaProps={FOCUSED} onSend={() => {}} /></div>
      <div><p style={label}>Text at its cap (maxRows 4, then it scrolls)</p><Composer label={words.rest} defaultValue={LONG} maxRows={4} actions={attach(words.attach)} onSend={() => {}} /></div>
      <div><p style={label}>Disabled</p><Composer label={words.rest} placeholder={words.rest} actions={attach(words.attach)} disabled onSend={() => {}} /></div>
    </>
  );
}

function Frame({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <div style={stack}>
      <Banner before={before} />
      <div>
        <p style={{ ...label, color: "var(--basalt-text-primary)" }}>A support inbox, on the page</p>
        <div style={grid}><Set before={before} domain="inbox" /></div>
      </div>
      <Card style={{ minWidth: 0 }}>
        <CardHeader><CardTitle>Build 4412 comments</CardTitle></CardHeader>
        <CardContent><div style={grid}><Set before={before} domain="build" /></div></CardContent>
      </Card>
      <p style={label}>{before ? "Main: the text is its own box (edge, padding, ring) and the composer has no frame; an app that framed it drew a box inside a box." : "After: one frame, the text bare inside it; the first ghost action hangs into the frame's 12."}</p>
    </div>
  );
}

export const ROUND_101: Round = {
  id: "101",
  title: "Take A′, PR 3: the composer in one frame",
  reviewed: false,
  summary:
    "The third of five PRs bringing take A′ into Basalt (the a2 council's decision, item 5, final with its revisions). The owner had seen “a box inside a box”. The composer is now the field: surface-raised, a 1px border-field edge through the field hooks, radius 8, space-3 inside, space-2-5 between the text and the row. The text inside is transparent with no edge, padding or ring in any state. The frame draws the ring at +2 while the text has focus and keeps its edge under it; each action keeps its own ring. The text's height is its lines exactly (rows and maxRows). Disabled, the frame is surface-sunken with disabled ink and Basalt's own boundary. In forced colours the frame is a real ButtonText border. The frame says its own room, so its first ghost action hangs into its 12. Every before is main's own stylesheet.",
  steps: [
    {
      id: "frame",
      name: "Before and after: the composer at rest, focused, at its cap and disabled, on the page and in a card",
      intro: "The frame is the field; the text inside it is bare. Focus is the frame's ring at +2 over its edge. The text is exactly its lines: 2 at rest, up to 4 here, then it scrolls.",
      decisions: [
        "Decided: keep the frame's edge under the ring (every focused field in Basalt is its edge plus the ring); the fault was the inner box.",
        "The row of actions and the status sit inside the frame, space-2-5 under the text; the frame is a grid of rows, so a row of attachments above the text would sit in it too.",
        "Disabled: surface-sunken, disabled ink, Basalt's own boundary under any palette.",
        NOT_REVIEWED,
      ],
      tryIt: ["Click the frame's padding: the caret goes into the text.", "Tab from the text to the attach button: its own ring, the frame's goes."],
      states: ["before", "more-contrast", "forced-colours", "before-forced-colours"],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Frame state={state} />,
    },
  ],
};
