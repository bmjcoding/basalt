// Round 95: take A′ into Basalt, PR 1 of 5, Buttons (the a2 council's decision, final with its revisions after final positions; Fable decided, Neon drafted,
// Astra checked). Secondary on its level's plate, its hover and press the plate under the two washes; a quieter Outline (the hairline); latched toggles one
// rung up; the count pill's edge on the press fill; more contrast's edge in every state; Back to top over the plate. Every shipped part whose pixels change is
// shown before (main, emulated below) and after, in two unlike domains (a photo library, a parcel desk), at levels 0 to 3, under more contrast and in forced
// colours. Built by Opus; the implementation has not been reviewed; the tests are written and not run (DECISIONS 359). Synthetic data only.
//
// "Before" is main's button paint, written here once from origin/main d58634b3 (components.css), scoped to `[data-a2-before]` on the root and inside
// `@layer basalt`, so it outranks this branch's rules by specificity and never by an unlayered rule. Forced colours are unchanged by the decision, so the
// before block stays out of that mode. The HTML skill's step is after only.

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

const B = "[data-a2-before][data-a2-before]";
/** main's (d58634b3) button paint, every rule this PR changes, each lifted by the doubled root attribute. */
const BEFORE_CSS = `@layer basalt { @media (forced-colors: none) {
${B} .basalt-button[data-variant="secondary"] { background: var(--basalt-button-secondary-fill, var(--basalt-surface-raised)); box-shadow: 0 0 0 var(--basalt-size-hairline) var(--basalt-button-secondary-edge, transparent), var(--basalt-shadow-hairline); }
${B} .basalt-button[data-variant="secondary"]:hover:not([data-disabled]) { background: var(--basalt-button-secondary-fill, var(--basalt-surface-raised)); box-shadow: 0 0 0 var(--basalt-size-hairline) var(--basalt-button-secondary-edge-hover, transparent), 0 0 0 var(--basalt-size-hairline) var(--basalt-border-hover), 0 0 0 var(--basalt-size-hairline) var(--basalt-surface-page); }
${B} .basalt-button[data-variant="secondary"]:active:not([data-disabled]):not([data-busy]) { background: var(--basalt-button-secondary-fill-press, var(--basalt-state-selected)); }
${B} .basalt-button[data-variant="secondary"][data-disabled] { background: var(--basalt-button-secondary-fill, var(--basalt-surface-raised)); box-shadow: 0 0 0 var(--basalt-size-hairline) color-mix(in oklch, var(--basalt-border-hairline) 50%, transparent); }
${B} .basalt-button[data-variant="secondary"][data-loading] { background: var(--basalt-button-secondary-fill, var(--basalt-surface-raised)); box-shadow: 0 0 0 var(--basalt-size-hairline) var(--basalt-button-secondary-edge, transparent), var(--basalt-shadow-hairline); }
${B} .basalt-button.basalt-button[aria-pressed="true"]:is([data-variant="secondary"], [data-variant="ghost"]) { background: var(--basalt-plate); }
${B} .basalt-button.basalt-button[aria-pressed="true"][data-variant="secondary"] { box-shadow: 0 0 0 var(--basalt-size-hairline) var(--basalt-border-hover); }
${B} .basalt-button.basalt-button[aria-pressed="true"][data-variant="ghost"] { box-shadow: none; }
${B} .basalt-button[data-variant="outline"] { background: transparent; box-shadow: inset 0 0 0 var(--basalt-size-hairline) var(--basalt-button-outline-edge, var(--basalt-border-input)); }
${B} .basalt-button[data-variant="outline"]:hover:not([data-disabled]) { background: transparent; box-shadow: inset 0 0 0 var(--basalt-size-hairline) var(--basalt-button-outline-edge-hover, var(--basalt-text-primary)); }
${B} .basalt-button[data-variant="outline"]:active:not([data-disabled]):not([data-busy]) { background: var(--basalt-state-selected); }
${B} .basalt-button[data-variant="outline"][data-loading] { background: transparent; box-shadow: inset 0 0 0 var(--basalt-size-hairline) var(--basalt-button-outline-edge, var(--basalt-border-input)); }
${B} .basalt-button[data-variant="outline"][data-disabled] { background: transparent; box-shadow: inset 0 0 0 var(--basalt-size-hairline) color-mix(in oklch, var(--basalt-border-hairline) 50%, transparent); }
${B} .basalt-button:is([data-variant="secondary"], [data-variant="ghost"]) > .basalt-button-count > span { box-shadow: inset 0 0 0 var(--basalt-size-hairline) var(--basalt-border-input); }
${B} .basalt-button[data-variant="secondary"]:active:not([data-disabled]):not([data-busy]) > .basalt-button-count > span,
${B} .basalt-button[aria-pressed="true"]:is([data-variant="secondary"], [data-variant="ghost"]) > .basalt-button-count > span { box-shadow: inset 0 0 0 var(--basalt-size-hairline) var(--basalt-border-input); }
${B} .basalt-back-to-top.basalt-back-to-top[data-variant="secondary"] { box-shadow: 0 0 0 var(--basalt-size-hairline) var(--basalt-button-secondary-edge, transparent), var(--basalt-shadow-hairline); }
${B} .basalt-back-to-top.basalt-back-to-top[data-variant="secondary"]:hover:not([data-disabled]) { box-shadow: 0 0 0 var(--basalt-size-hairline) var(--basalt-button-secondary-edge-hover, transparent), 0 0 0 var(--basalt-size-hairline) var(--basalt-border-hover), 0 0 0 var(--basalt-size-hairline) var(--basalt-surface-page); }
${B} .basalt-filter-trigger[data-active]:not(:active) { background: var(--basalt-state-selected); }
} }`;

/** Marks the root for main's paint while a "before" state is shown (toasts and other portals sit outside the demo), and writes the block once. */
function useBefore(state: string) {
  const before = state.startsWith("before");
  React.useLayoutEffect(() => {
    document.documentElement.toggleAttribute("data-a2-before", before);
    return () => document.documentElement.removeAttribute("data-a2-before");
  }, [before]);
  return before;
}

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const row: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-3)", alignItems: "center" };
const stack: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-6)", maxWidth: 1180 };
const NOT_REVIEWED = "Decided by the council (the a2 round: Neon drafted, Astra checked, Fable decided, then revised after both final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";

function Banner({ before }: { before: boolean }) {
  return <p style={{ ...label, fontWeight: 600, color: "var(--basalt-text-primary)" }}>{before ? "Before: main (d58634b3), its paint emulated on this build" : "After: this branch"}</p>;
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
  const before = useBefore(state);
  return (
    <div style={stack}>
      <style>{BEFORE_CSS}</style>
      <Banner before={before} />
      <div><p style={{ ...label, color: "var(--basalt-text-primary)" }}>A photo library</p><Levels words="Export album" count /></div>
      <div><p style={{ ...label, color: "var(--basalt-text-primary)" }}>A parcel desk</p><Levels words="Hold parcel" /></div>
    </div>
  );
}

function Latched({ state }: { state: string }) {
  const before = useBefore(state);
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
      <style>{BEFORE_CSS}</style>
      <Banner before={before} />
      <div><p style={label}>The page: latched secondary, the same off, latched and hovered, latched ghost, ghost off, two icon toggles, a latched count and a latched ghost's zero count</p>{set}</div>
      <Card><CardContent><p style={label}>Level 1</p>{set}<div style={{ marginTop: "var(--basalt-space-4)" }}><Card><CardContent><p style={label}>Level 2</p>{set}</CardContent></Card></div></CardContent></Card>
    </div>
  );
}

function Outline({ state }: { state: string }) {
  const before = useBefore(state);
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
      <style>{BEFORE_CSS}</style>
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
  const before = useBefore(state);
  return (
    <div style={stack}>
      <style>{BEFORE_CSS}</style>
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
        <FlowchartDiagram {...(FLOW as unknown as React.ComponentProps<typeof FlowchartDiagram>)} />
      </CardContent></Card>
      <Card><CardContent>
        <p style={label}>A filter trigger with values chosen (data-active: today the selected wash over the ground; see the PR's open question)</p>
        <div style={row}><MultiSelect toolbar label="Carrier" options={[{ value: "a", label: "Courier" }, { value: "b", label: "Post" }, { value: "c", label: "Freight" }]} defaultValue={["a", "b"]} /><MultiSelect toolbar label="Region" options={[{ value: "n", label: "North" }, { value: "s", label: "South" }]} /></div>
      </CardContent></Card>
      <Toasts />
    </div>
  );
}

function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

function Skill() {
  const theme = useRootTheme();
  const [height, setHeight] = React.useState(600);
  const source = (__SKILL_PAGES__["95-skill"] ?? "").replace("__THEME__", theme);
  return (
    <div>
      <p style={label}>The HTML skill: the default .btn on its plate (page, panel, nested panel), hovered, pressed, disabled, busy; outline; latched default and ghost</p>
      {/* sink: a page compose.mjs built at review-build time from this round's synthetic body (round95-skill.mjs), with the shot's theme in its placeholder; the frame runs the page's own script */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script */}
      <iframe title="The HTML skill's buttons" srcDoc={source} onLoad={(event) => { const doc = event.currentTarget.contentDocument; if (doc) setHeight(doc.documentElement.scrollHeight); }} style={{ width: "100%", height, border: 0, display: "block" }} />
    </div>
  );
}

const BEFORE_AFTER = ["before", "more-contrast", "before-more-contrast", "forced-colours"];

export const ROUND_95: Round = {
  id: "95",
  title: "Take A′, PR 1: Secondary on the plate, a quieter Outline, latched toggles one rung up",
  reviewed: false,
  summary:
    "The first of five PRs bringing take A′ into Basalt (the a2 council's decision, final with its revisions). Secondary is its level's plate with no edge; hover and press are the plate under the hover and selected washes as one colour; disabled is the hover wash. Outline's edge is the hairline. A latched toggle is the press fill, secondary and ghost alike, with no edge. Under more contrast a secondary has an edge in every state. The count pill's edge is secondary ink on the press fill. Back to top keeps its hairline and shadow over the plate. A palette gains button.secondary.fillHover; Outline's edges step under more contrast.",
  steps: [
    {
      id: "secondary",
      name: "Before and after: Secondary at levels 0 to 3, in every state",
      intro: "The default Button rests on its level's plate with primary ink and no edge. Hover and press are the plate under Basalt's hover and selected washes, as one colour. Disabled is the hover wash with disabled ink; loading keeps the resting fill.",
      decisions: ["No new token: the washes' own alphas (4% and 7% black in light, 6% and 9% white in dark).", "The count pill's edge is secondary ink on the press fill (2.97:1 for the input boundary there at dark levels 2 and 3).", "Under more contrast the edge is the variant's: the hairline at rest, border-hover on hover and press, the hairline at 50% when disabled.", NOT_REVIEWED],
      tryIt: ["Hover and press a secondary on each level: the fill steps, the label never moves."],
      states: BEFORE_AFTER,
      widths: [1440, 390],
      height: 900,
      heights: { "before@1440": 1460, "before-more-contrast@1440": 1460, "before@390": 2900, "before-more-contrast@390": 2900 },
      demo: ({ state }) => <Secondary state={state} />,
    },
    {
      id: "latched",
      name: "Before and after: latched toggles, one rung up",
      intro: "A latched toggle is the press fill, the level's plate under the selected wash, for secondary and ghost alike, with no edge: it is never a resting secondary. Its glyph's selected form or the check still says it.",
      decisions: ["Today's border-hover edge on a latched secondary goes: an edge that appears only when on would mark a state with an outline.", "Under more contrast a latched secondary keeps the variant's edge at border-hover; a latched ghost gains none.", NOT_REVIEWED],
      tryIt: ["Compare a latched secondary with the same button off beside it."],
      states: BEFORE_AFTER,
      widths: [1440, 390],
      height: 600,
      heights: { "before@1440": 560, "before-more-contrast@1440": 560, "before@390": 1500, "before-more-contrast@390": 1500 },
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
      height: 600,
      heights: { "before@1440": 520, "before-more-contrast@1440": 520, "before@390": 1060, "before-more-contrast@390": 1060 },
      demo: ({ state }) => <Outline state={state} />,
    },
    {
      id: "consumers",
      name: "Before and after: the Secondary consumers (Back to top, Reveal, CopyButton, a chart's and a diagram's controls, toast actions, the filter trigger)",
      intro: "Every part that draws a secondary takes the plate: Back to top keeps its hairline and shadow-overlay because it floats over any content; toasts are level 1, so their actions sit on plate-1.",
      decisions: ["Back to top drew no overlay shadow on main (the secondary rule outranked its own); it now keeps both, as foundations says.", "The filter trigger's chosen state is an open question for the owner (see the PR).", NOT_REVIEWED],
      tryIt: ["Hover Back to top: the edge steps and the shadow stays."],
      states: ["before", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      height: 1500,
      heights: { "before@1440": 1900, "before@390": 2700 },
      demo: ({ state }) => <Consumers state={state} />,
    },
    {
      id: "skill",
      name: "The HTML skill: the default .btn on the plate, outline, latched",
      intro: "The skill's default .btn takes the panel's solid plate, with the same hover, press, disabled and more-contrast paint; data-variant=\"outline\" completes the ladder; a latched .btn moves up a rung and keeps its edge under more contrast.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Hover a .btn in the frame."],
      states: ["more-contrast", "forced-colours"],
      widths: [1440, 390],
      height: 700,
      demo: () => <Skill />,
    },
  ],
};
