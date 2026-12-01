// Round 95: take A′ into Basalt, PR 1 of 5, Buttons (the a2 council's decision, final with its revisions after final positions; Fable decided, Neon drafted,
// Astra checked). Secondary on its level's plate, its hover and press the plate under the two washes; a quieter Outline (the hairline); latched toggles one
// rung up; the count pill's edge on the press fill; more contrast's edge in every state; Back to top over the plate. Every shipped part whose pixels change is
// shown before (main, emulated below) and after, in two unlike domains (a photo library, a parcel desk), at levels 0 to 3, under more contrast and in forced
// colours. Built by Opus; the implementation has not been reviewed; the tests are written and not run (DECISIONS 359). Synthetic data only.
//
// "Before" is main's own stylesheet (the PR's base, af3ade02, built in a temporary worktree by round95-before.mjs) drawn in place of this build's for the
// "before" states: the same fixture, the same framing and capture height, every mode (main's hover gate, more contrast, forced colours) as main draws it
// (Astra's review: no hand emulation). The skill's "before" is the same body composed by the base's own skill.

import * as React from "react";

import {
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CopyButton,
  FlowchartDiagram,
  IconButton,
  MultiSelect,
  PauseGlyph,
  NotificationsGlyph,
  Reveal,
  Text,
  TimeChart,
  useToast,
} from "../../packages/react/src/index";
import type { Round } from "./rounds";

declare const __SKILL_PAGES__: Record<string, string>;

/** A "before" state: the page draws with main's stylesheet (walkthrough.tsx swaps it in before anything renders). */
const isBefore = (state: string) => state.startsWith("before");

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const row: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-3)", alignItems: "center" };
const stack: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-6)", maxWidth: 1180 };
const NOT_REVIEWED = "Decided by the council (the a2 round: Neon drafted, Astra checked, Fable decided, then revised after both final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";

function Banner({ before }: { before: boolean }) {
  return <p style={{ ...label, fontWeight: 600, color: "var(--basalt-text-primary)" }}>{before ? "Before: main (af3ade02), its own stylesheet" : "After: this branch"}</p>;
}

/** One row of Secondary states, each held by the shot's forced pseudo-classes. */
function States({ words, count }: { words: string; count?: boolean }) {
  return (
    <div style={row}>
      <Button>{words}</Button>
      <Button data-wt-force="hover">{words}</Button>
      <Button data-wt-force="hover active">{words}</Button>
      <Button disabled>{words}</Button>
      <Button loading>{words}</Button>
      {count ? <Button count={0}>Replies</Button> : <Button amount="$12" amountReserve={["$120"]}>Print label</Button>}
      {count ? <Button count={4} data-wt-force="hover active">Replies</Button> : <Button note="Two days, tracked">Ship by courier</Button>}
    </div>
  );
}

function Levels({ words, count }: { words: string; count?: boolean }) {
  return (
    <div style={stack}>
      <div><p style={label}>Level 0, the page: rest, hover, press, disabled, loading{count ? ", a zero count, a count pressed" : ", an amount, two lines"}</p><States words={words} count={count} /></div>
      <Card><CardContent>
        <p style={label}>Level 1, a card</p><States words={words} count={count} />
        <div style={{ marginTop: "var(--basalt-space-4)" }}><Card><CardContent>
          <p style={label}>Level 2, a card in a card</p><States words={words} count={count} />
          <div style={{ marginTop: "var(--basalt-space-4)" }}><Card><CardContent><p style={label}>Level 3, the cap</p><States words={words} count={count} /></CardContent></Card></div>
        </CardContent></Card></div>
      </CardContent></Card>
    </div>
  );
}

function Secondary({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <div style={stack}>
      <Banner before={before} />
      <div><p style={{ ...label, color: "var(--basalt-text-primary)" }}>A photo library</p><Levels words="Export album" count /></div>
      <div><p style={{ ...label, color: "var(--basalt-text-primary)" }}>A parcel desk</p><Levels words="Hold parcel" /></div>
    </div>
  );
}

function Latched({ state }: { state: string }) {
  const before = isBefore(state);
  const set = (
    <div style={row}>
      <Button pressed icon={PauseGlyph}>Pause slideshow</Button>
      <Button pressed={false} icon={PauseGlyph}>Pause slideshow</Button>
      <Button pressed icon={NotificationsGlyph} data-wt-force="hover">Watch parcel</Button>
      <Button variant="ghost" pressed icon={NotificationsGlyph}>Watch parcel</Button>
      <Button variant="ghost" pressed={false} icon={NotificationsGlyph}>Watch parcel</Button>
      <IconButton pressed icon={PauseGlyph} label="Pause slideshow" />
      <IconButton variant="secondary" pressed icon={PauseGlyph} label="Pause slideshow" />
      <Button pressed icon={NotificationsGlyph} count={3}>Held parcels</Button>
      <Button variant="ghost" pressed icon={NotificationsGlyph} count={0}>Held parcels</Button>
    </div>
  );
  return (
    <div style={stack}>
      <Banner before={before} />
      <div><p style={label}>The page: latched secondary, the same off, latched and hovered, latched ghost, ghost off, two icon toggles, a latched count and a latched ghost's zero count</p>{set}</div>
      <Card><CardContent><p style={label}>Level 1</p>{set}<div style={{ marginTop: "var(--basalt-space-4)" }}><Card><CardContent><p style={label}>Level 2</p>{set}</CardContent></Card></div></CardContent></Card>
    </div>
  );
}

function Outline({ state }: { state: string }) {
  const before = isBefore(state);
  const set = (
    <div style={row}>
      <Button variant="primary">Check out</Button>
      <Button variant="outline">Back to cart</Button>
      <Button variant="outline" data-wt-force="hover">Back to cart</Button>
      <Button variant="outline" data-wt-force="hover active">Back to cart</Button>
      <Button variant="outline" disabled>Back to cart</Button>
      <Button variant="outline" loading>Back to cart</Button>
      <Button variant="outline" size="3xl">Shop by lens</Button>
    </div>
  );
  return (
    <div style={stack}>
      <Banner before={before} />
      <div><p style={label}>A camera shop, on the page: primary, then outline at rest, hovered, pressed, disabled, loading, and large</p>{set}</div>
      <Card><CardContent><p style={label}>Level 1</p>{set}</CardContent></Card>
      <div>
        <p style={label}>The limit: on a sunken ground (a well) in light the plate is within 1.07:1, so a secondary is told by its label alone; outline is the one to use there</p>
        <div style={{ ...row, padding: "var(--basalt-space-4)", background: "var(--basalt-surface-sunken)", borderRadius: "var(--basalt-radius-md)" }}>
          <Button>Secondary on a well</Button><Button variant="outline">Outline on a well</Button>
        </div>
      </div>
    </div>
  );
}

const DAYS = ["2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07"];
const FLOW = {
  title: "How a returned book reaches the shelf",
  summary: "A returned book is scanned at the desk, checked for damage, then shelved or sent for repair.",
  nodes: [
    { id: "scan", shape: "terminal", name: "Scanned at the desk", col: 1, row: 1 },
    { id: "check", shape: "decision", name: "Damaged?", col: 1, row: 2 },
    { id: "shelf", name: "Back on the shelf", col: 1, row: 3 },
    { id: "repair", name: "Sent for repair", col: 2, row: 3 },
  ],
  edges: [{ from: "scan", to: "check", kind: "main" }, { from: "check", to: "shelf", kind: "main", label: "No" }, { from: "check", to: "repair", label: "Yes" }],
};

function Toasts() {
  const toast = useToast();
  React.useEffect(() => {
    toast.show({ title: "Album exported", description: "112 photos, 2.4 GB.", action: { label: "Undo", onClick: () => {} }, timeout: 0 });
    toast.show({ title: "Parcel held", description: "Until the courier calls back.", action: { label: "Release", onClick: () => {} }, timeout: 0 });
  }, [toast]);
  return null;
}

function Consumers({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <div style={stack}>
      <Banner before={before} />
      <div>
        <p style={label}>Back to top (its dock's markup, shown and resting, then hovered): it floats, so it keeps its hairline and shadow-overlay</p>
        <div style={{ ...row, padding: "var(--basalt-space-6)", background: "var(--basalt-surface-page)" }}>
          <button type="button" className="basalt-button basalt-back-to-top" data-variant="secondary" data-size="sm" data-shown=""><span className="basalt-button-label">Back to top</span></button>
          <button type="button" className="basalt-button basalt-back-to-top" data-variant="secondary" data-size="sm" data-shown="" data-wt-force="hover"><span className="basalt-button-label">Back to top</span></button>
        </div>
      </div>
      <Card><CardContent>
        <p style={label}>Reveal (a large secondary) in a card, and CopyButton</p>
        <Reveal showLabel="Show all 12 albums" hideLabel="Show fewer" rest={<Text>Autumn, Coast, Harbour.</Text>}><Text>Spring and Summer are shown.</Text></Reveal>
        <div style={{ ...row, marginTop: "var(--basalt-space-4)" }}><CopyButton text="PX-2291-04">Copy tracking number</CopyButton></div>
      </CardContent></Card>
      <Card><CardContent>
        <TimeChart title="Parcels sent" kind="bar" days={DAYS} series={[{ id: "p", name: "Parcels", values: [14, 9, 17, 12, 20, 6, 11] }]} summary="Parcels sent over seven days, ending at 11." format={String} fromZero />
      </CardContent></Card>
      <Card><CardHeader><CardTitle>A diagram's controls</CardTitle></CardHeader><CardContent>
        <FlowchartDiagram chrome zoom {...(FLOW as unknown as React.ComponentProps<typeof FlowchartDiagram>)} />
      </CardContent></Card>
    </div>
  );
}

const CARRIERS = [{ value: "a", label: "Courier" }, { value: "b", label: "Post" }, { value: "c", label: "Freight" }];
const REGIONS = [{ value: "n", label: "North" }, { value: "s", label: "South" }];

/** Marks the first filter trigger inside it hovered for the shot (MultiSelect takes no data attribute of its own). */
function HoverFirstTrigger({ children }: { children: React.ReactNode }) {
  const host = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => { host.current?.querySelector(".basalt-filter-trigger")?.setAttribute("data-wt-force", "hover"); }, []);
  return <div ref={host} style={{ display: "contents" }}>{children}</div>;
}

function Filters({ state }: { state: string }) {
  const before = isBefore(state);
  const set = (
    <div style={row}>
      <MultiSelect toolbar label="Carrier" options={CARRIERS} defaultValue={["a", "b"]} />
      <MultiSelect toolbar label="Region" options={REGIONS} />
      <HoverFirstTrigger><MultiSelect toolbar label="Carrier" options={CARRIERS} defaultValue={["c"]} /></HoverFirstTrigger>
      <MultiSelect toolbar disabled label="Carrier" options={CARRIERS} defaultValue={["a"]} />
      <Button pressed icon={PauseGlyph}>Pause slideshow</Button>
    </div>
  );
  return (
    <div style={stack}>
      <Banner before={before} />
      <div><p style={label}>A parcel desk's toolbar, on the page: with values chosen, with none, with values and hovered, disabled with a value; a latched Secondary beside them for its fill</p>{set}</div>
      <Card><CardContent><p style={label}>Level 1</p>{set}<div style={{ marginTop: "var(--basalt-space-4)" }}><Card><CardContent><p style={label}>Level 2</p>{set}</CardContent></Card></div></CardContent></Card>
    </div>
  );
}

function ToastsDemo({ state }: { state: string }) {
  const before = isBefore(state);
  // The toasts hang from the top under 720 and sit in the bottom corner from 720: the words sit in the middle, clear of both.
  return (
    <div style={{ minHeight: 560, display: "flex", alignItems: "center" }}>
      <Banner before={before} />
      <p style={{ ...label, marginLeft: "var(--basalt-space-3)" }}>Two toasts, each with a secondary action (xs) on the toast's plate (level 1)</p>
      <Toasts />
    </div>
  );
}

function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

function Skill({ state }: { state: string }) {
  const theme = useRootTheme();
  const [height, setHeight] = React.useState(600);
  const source = (__SKILL_PAGES__[isBefore(state) ? "95-skill-before" : "95-skill"] ?? "").replace("__THEME__", theme);
  return (
    <div>
      <Banner before={isBefore(state)} />
      <p style={label}>The HTML skill: the default .btn on its plate (page, panel, nested panel), hovered, pressed, disabled, busy; outline at rest and hovered; latched default and ghost; a toolbar filter with values chosen and one without</p>
      {/* sink: a page compose.mjs built at review-build time from this round's synthetic body (round95-skill.mjs), with the shot's theme in its placeholder; the frame runs the page's own script */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script */}
      <iframe title="The HTML skill's buttons" srcDoc={source} onLoad={(event) => { const doc = event.currentTarget.contentDocument; if (doc) setHeight(doc.documentElement.scrollHeight); }} style={{ width: "100%", height, border: 0, display: "block" }} />
    </div>
  );
}

const BEFORE_AFTER = ["before", "more-contrast", "before-more-contrast", "forced-colours"];
const RULING = "The decider ruled alone, after the final positions: a trigger with values chosen is its Secondary one rung up, the press fill. Neither Astra nor Neon has reviewed the ruling.";

export const ROUND_95: Round = {
  id: "95",
  title: "Take A′, PR 1: Secondary on the plate, a quieter Outline, latched toggles one rung up",
  reviewed: false,
  summary:
    "The first of five PRs bringing take A′ into Basalt (the a2 council's decision, final with its revisions). Secondary is its level's plate with no edge; hover and press are the plate under the hover and selected washes as one colour; disabled is the hover wash. Outline's edge is the hairline. A latched toggle is the press fill, secondary and ghost alike, with no edge. Under more contrast a secondary has an edge in every state. The count pill's edge is secondary ink on the press fill. Back to top keeps its hairline and shadow over the plate. A filter trigger with values chosen is the press fill (the decider's ruling, not reviewed). A palette gains button.secondary.fillHover; Outline's edges step under more contrast. Every before is main's own stylesheet.",
  steps: [
    {
      id: "secondary",
      name: "Before and after: Secondary at levels 0 to 3, in every state",
      intro: "The default Button rests on its level's plate with primary ink and no edge. Hover and press are the plate under Basalt's hover and selected washes, as one colour. Disabled is the hover wash with disabled ink; loading keeps the resting fill, hovered or not.",
      decisions: ["No new token: the washes' own alphas (4% and 7% black in light, 6% and 9% white in dark).", "The count pill's edge is secondary ink on the press fill (2.97:1 for the input boundary there at dark levels 2 and 3).", "Under more contrast the edge is the variant's: the hairline at rest, border-hover on hover and press, the hairline at 50% when disabled.", NOT_REVIEWED],
      tryIt: ["Hover and press a secondary on each level: the fill steps, the label never moves."],
      states: BEFORE_AFTER,
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <Secondary state={state} />,
    },
    {
      id: "latched",
      name: "Before and after: latched toggles, one rung up",
      intro: "A latched toggle is the press fill, the level's plate under the selected wash, for secondary and ghost alike, with no edge: it is never a resting secondary. Its glyph's selected form or the check still says it.",
      decisions: ["Today's border-hover edge on a latched secondary goes: an edge that appears only when on would mark a state with an outline.", "Under more contrast a latched secondary keeps the variant's edge at border-hover; a latched ghost gains none.", "In forced colours a latched toggle's count pill is HighlightText (found in review; the before shows main's ButtonText).", NOT_REVIEWED],
      tryIt: ["Compare a latched secondary with the same button off beside it."],
      states: [...BEFORE_AFTER, "before-forced-colours"],
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <Latched state={state} />,
    },
    {
      id: "outline",
      name: "Before and after: the quieter Outline",
      intro: "Outline is transparent with the hairline inside its box, in both themes; hover is the hover wash with the edge at border-hover, a press the selected wash with the same edge. The edge is decorative: the label names the button.",
      decisions: ["Light Outline is the hairline (about 1.20:1), not border-hover: one token in both themes keeps a hover step under more contrast.", "A palette's two outline edges are reset under more contrast.", "On a sunken ground in light the plate is within 1.07:1: use outline there.", NOT_REVIEWED],
      tryIt: ["Hover an outline: the wash comes in and the edge steps."],
      states: BEFORE_AFTER,
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <Outline state={state} />,
    },
    {
      id: "consumers",
      name: "Before and after: the Secondary consumers (Back to top, Reveal, CopyButton, a chart's and a diagram's controls)",
      intro: "Every part that draws a secondary takes the plate. Back to top keeps its hairline and shadow-overlay because it floats over any content.",
      decisions: ["Back to top drew no overlay shadow on main (the secondary rule outranked its own); it now keeps both, as foundations says.", NOT_REVIEWED],
      tryIt: ["Hover Back to top: the edge steps and the shadow stays."],
      states: ["before", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <Consumers state={state} />,
    },
    {
      id: "filter",
      name: "Before and after: a filter trigger with values chosen is the press fill",
      intro: "A trigger with values chosen is its Secondary one rung up: the press fill, no edge, at rest, hovered, pressed and while its checklist is open. Its value carries the state (\u201cAny\u201d becomes the first chosen name and \u201c+N\u201d, in primary ink). Disabled, it is a disabled Secondary, its value in disabled ink.",
      decisions: ["Never aria-pressed and never Highlight: it opens a popup; the words carry the state in forced colours.", "Under more contrast it keeps the Secondary's edge at border-hover.", RULING, NOT_REVIEWED],
      tryIt: ["Choose a carrier: the trigger steps up a rung; clear it and it rests."],
      states: [...BEFORE_AFTER, "before-forced-colours"],
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <Filters state={state} />,
    },
    {
      id: "toasts",
      name: "Before and after: toast actions",
      intro: "A toast is level 1, so its secondary action sits on plate-1.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Press Release."],
      states: ["before", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      pages: true,
      height: 640,
      demo: ({ state }) => <ToastsDemo state={state} />,
    },
    {
      id: "skill",
      name: "Before and after: the HTML skill: the default .btn on the plate, outline, latched, the filter trigger",
      intro: "The skill's default .btn takes the panel's solid plate, with the same hover, press, disabled and more-contrast paint; data-variant=\"outline\" completes the ladder; a latched .btn moves up a rung and keeps its edge under more contrast; a toolbar filter with values chosen takes the press fill.",
      decisions: ["Before is the same body composed by main's own skill (outline did not exist there: it draws as a default .btn).", NOT_REVIEWED],
      tryIt: ["Hover a .btn in the frame."],
      states: ["before", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      pages: true,
      demo: ({ state }) => <Skill state={state} />,
    },
  ],
};
