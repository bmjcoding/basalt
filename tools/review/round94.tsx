// Round 94: spacing round 1 (DECISIONS 435; .review/council/spacing-1/decision.md, a light round: Neon drafted, Astra checked, Opus decided and revised after
// the final positions). Built by Opus; the implementation has not been reviewed; the tests are written and not run (DECISIONS 359).
//
// Every part that changes a shipped part's pixels leads with before and after. "Before" is main's look drawn again here: the same components, with the
// properties this round changes put back to main's values by a wrapper (`.r94-before`, unlayered review scaffolding, so it beats @layer basalt). Dialogs
// and popovers are drawn in place (`.r94-static`) so before and after sit side by side; the parts the round leaves alone (the notification head,
// StageRail's popover, CountNames, SearchDialog, AlertDialog) are shown open as they ship. Synthetic content in two unlike domains: a bakery and a tide gauge.

import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AppSection,
  AppSectionHead,
  AppSections,
  Badge,
  BadgePair,
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  CodeBlock,
  CountNames,
  DialogActions,
  DialogDescription,
  DialogTitle,
  Drawer,
  DrawerSection,
  Field,
  Input,
  NotificationCenter,
  RunStage,
  SearchDialog,
  Segment,
  SegmentedControl,
  StageRail,
  Tab,
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  ThemeChoiceControl,
} from "../../packages/react/src/index";
import type { Round } from "./rounds";

declare const __SKILL_PAGES__: Record<string, string>;

const NOT_REVIEWED = "Decided by the council's light round (spacing-1: Neon drafted, Astra checked, Opus decided and revised after the final positions; DECISIONS 435); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const stack: React.CSSProperties = { display: "flex", flexDirection: "column", gap: "var(--basalt-space-4)", minWidth: 0 };

// Main's values for what this round changes, on everything inside `.r94-before`. Unlayered, so it wins over @layer basalt; review scaffolding only.
const CSS = `
.r94-pair { display: grid; gap: var(--basalt-space-8); grid-template-columns: minmax(0, 1fr); }
@media (min-width: 720px) { .r94-pair { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); } }
.r94-before .basalt-badge:not([data-variant="plain"]) { padding: 0 calc(var(--basalt-space-2) - var(--basalt-size-hairline)); }
.r94-before .basalt-card-header { padding-bottom: 0; }
.r94-before .basalt-tabs-panel { padding-top: 0; }
.r94-before .basalt-drawer-head { margin-bottom: 0; }
.r94-before .basalt-popover-title { line-height: inherit; text-wrap: wrap; }
.r94-before :is(.basalt-popover, .basalt-popover-scroll) > .basalt-popover-title + :not(.basalt-popover-description),
.r94-before :is(.basalt-popover, .basalt-popover-scroll) > .basalt-popover-description + * { margin-top: 0; }
.r94-before .basalt-segmented { width: auto; }
.r94-before .basalt-dialog > :is(.basalt-dialog-title, .basalt-dialog-description) + :not(.basalt-dialog-description, .basalt-dialog-actions) { margin-top: 0; }
.r94-static { position: static; inset: auto; transform: none; opacity: 1; max-width: 100%; }
.basalt-popover.r94-static { --available-width: 320px; --available-height: 640px; }
.r94-frame { width: 100%; border: 0; display: block; }
`;

function Css() {
  return <style>{CSS}</style>;
}

function Pair({ before, after, names = ["Before (main)", "After (this build)"] }: { before: React.ReactNode; after: React.ReactNode; names?: [string, string] }) {
  return (
    <div className="r94-pair">
      <Css />
      <div className="r94-before" style={stack}><p style={label}>{names[0]}</p>{before}</div>
      <div style={stack}><p style={label}>{names[1]}</p>{after}</div>
    </div>
  );
}

// ---- 1. Badges ----

function Badges() {
  const body = (
    <div style={stack}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-2)", alignItems: "center" }}>
        <Badge status="success">88 loaves</Badge>
        <Badge status="warning">14 of 19 proofed</Badge>
        <Badge status="pending">Queued</Badge>
        <Badge>12 trays</Badge>
      </div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-2)", alignItems: "center" }}>
        <Badge status="neutral">Gauge 11</Badge>
        <Badge status="danger">Read low</Badge>
        <Badge variant="plain" status="success">Plain, unchanged</Badge>
      </div>
      <div style={{ maxWidth: 360, padding: "var(--basalt-space-3) 0", borderBlock: "1px solid var(--basalt-border-divider)" }}>
        <BadgePair name="North field rye, the second sowing" status={<Badge status="success">Proofed</Badge>} fact={<Badge>12 trays</Badge>} />
      </div>
      <div style={{ maxWidth: 260, padding: "var(--basalt-space-3) 0", borderBlock: "1px solid var(--basalt-border-divider)" }}>
        <BadgePair name="North breakwater gauge" status={<Badge status="warning">Read low</Badge>} fact={<Badge>Every 6 min</Badge>} />
      </div>
    </div>
  );
  return <Pair before={body} after={body} />;
}

// ---- 2. Cards ----

function Cards() {
  const body = (
    <div style={stack}>
      <Card>
        <CardHeader>
          <CardTitle>Overnight rye, the long cold proof in the walk-in room</CardTitle>
          <CardDescription>Twelve loaves, shaped at nine and baked at four, for the market stall that opens at seven on Saturday.</CardDescription>
        </CardHeader>
      </Card>
      <Card>
        <CardHeader>
          <CardTitle>North breakwater gauge</CardTitle>
          <CardDescription>Read every six minutes and kept for a year.</CardDescription>
        </CardHeader>
        <CardFooter><Button size="sm">Open readings</Button></CardFooter>
      </Card>
    </div>
  );
  return <Pair before={body} after={body} />;
}

// ---- 3. Tabs ----

function ReadingTabs() {
  return (
    <Tabs defaultValue="today">
      <TabsList aria-label="Readings"><Tab value="today">Today</Tab><Tab value="week">This week</Tab><Tab value="year">This year</Tab></TabsList>
      <TabsPanel value="today">Twelve readings, the last at 6:42 AM.</TabsPanel>
      <TabsPanel value="week">Seven days.</TabsPanel>
      <TabsPanel value="year">Twelve months.</TabsPanel>
    </Tabs>
  );
}

function BakeryTabs() {
  return (
    <Tabs defaultValue="today">
      <TabsList aria-label="Bakes"><Tab value="today">Today</Tab><Tab value="orders">Orders</Tab></TabsList>
      <TabsPanel value="today">
        <AppSections>
          <AppSection><AppSectionHead title="Overnight rye" description="Shaped at nine, baked at four." /><p style={{ margin: 0 }}>Twelve loaves on rack two.</p></AppSection>
          <AppSection><AppSectionHead title="Seeded spelt" /><p style={{ margin: 0 }}>Eight loaves, proofing.</p></AppSection>
        </AppSections>
      </TabsPanel>
      <TabsPanel value="orders">Three orders for Saturday.</TabsPanel>
    </Tabs>
  );
}

function TabsStep({ state }: { state: string }) {
  if (state === "consumers") {
    return (
      <div style={stack}>
        <Css />
        <p style={label}>Stacked panels: each holds the same 16, so the shared seat doesn't move</p>
        <Tabs defaultValue="short">
          <TabsList aria-label="Lots"><Tab value="short">Rye</Tab><Tab value="long">Spelt</Tab></TabsList>
          <TabsPanels stacked><TabsPanel value="short">One lot.</TabsPanel><TabsPanel value="long">Three lots: north, south and the walk-in room.</TabsPanel></TabsPanels>
        </Tabs>
        <p style={label}>A horizontal set inside vertical tabs: 16 under its own row; the vertical panel holds none</p>
        <Tabs defaultValue="gauge" orientation="vertical">
          <TabsList aria-label="Gauges"><Tab value="gauge">North gauge</Tab><Tab value="south">South gauge</Tab></TabsList>
          <TabsPanel value="gauge"><ReadingTabs /></TabsPanel>
          <TabsPanel value="south">South.</TabsPanel>
        </Tabs>
        <p style={label}>A full-bleed panel writes its own padding-top: 0</p>
        <Tabs defaultValue="t">
          <TabsList aria-label="Table"><Tab value="t">Trays</Tab></TabsList>
          <TabsPanel value="t" style={{ paddingTop: 0 }}><div style={{ height: 40, background: "var(--basalt-surface-raised)", boxShadow: "inset 0 -1px 0 var(--basalt-border-divider)", display: "flex", alignItems: "center", padding: "0 var(--basalt-space-4)" }}>A table's header band, flush under the row</div></TabsPanel>
        </Tabs>
      </div>
    );
  }
  const body = (
    <div style={stack}>
      <ReadingTabs />
      <BakeryTabs />
    </div>
  );
  return <Pair before={body} after={body} />;
}

/** A skill page composed at review-build time, in a frame as tall as its document. */
function Frame({ page, title, height: initial = 600 }: { page: string; title: string; height?: number }) {
  const [height, setHeight] = React.useState(initial);
  const theme = useRootTheme();
  const source = (__SKILL_PAGES__[page] ?? "").replaceAll("__THEME__", theme);
  return (
    // sink: a page compose.mjs built at review-build time from this round's synthetic body (round94-skill.mjs), with the shot's theme in its placeholder; the frame runs the page's own script
    // oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script
    <iframe title={title} srcDoc={source} className="r94-frame" onLoad={(event) => { const doc = event.currentTarget.contentDocument; if (!doc?.body) return; const fit = () => setHeight(doc.body.scrollHeight + 16); fit(); new ResizeObserver(fit).observe(doc.body); }} style={{ height }} />
  );
}

function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

function SkillTabsPage() {
  return (
    <div className="r94-pair">
      <Css />
      <div style={stack}><p style={label}>Before (main): Seed library straight under Reading 12</p><Frame page="94-tabs-before" title="Round 90's tabs page, before" height={200} /></div>
      <div style={stack}><p style={label}>After: the panel's own 16, and Seed library 32 under Reading 12</p><Frame page="94-tabs-after" title="Round 90's tabs page, after" height={200} /></div>
    </div>
  );
}

// ---- 4. The drawer ----

function Drawers() {
  const drawer = (
    <Drawer label="The lot's tests and storage" rows={10}>
      <DrawerSection title="Germination" actions={<Button size="sm">Close</Button>}>
        <p style={{ margin: 0 }}>Tested Nov 20: 46 of 50 sprouted in eight days.</p>
      </DrawerSection>
      <DrawerSection title="Storage">
        <p style={{ margin: 0 }}>Cold room, four degrees, jar 12.</p>
      </DrawerSection>
    </Drawer>
  );
  return <Pair before={drawer} after={drawer} />;
}

// ---- 5. Popovers ----

function StaticPopover({ children }: { children: React.ReactNode }) {
  return <div className="basalt-popover r94-static" data-level={1}>{children}</div>;
}

function Popovers({ state }: { state: string }) {
  if (state === "bell") {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end", paddingRight: 120 }}>
        <NotificationCenter defaultOpen onMarkAllRead={() => {}} entries={[
          { id: "a", title: "Overnight rye finished proofing", description: "Walk-in room, rack two", time: "4:41 AM", dateTime: "2026-11-12T04:41", status: "success", unread: true },
          { id: "b", title: "North gauge read low", description: "Outer harbour", time: "3:10 AM", dateTime: "2026-11-12T03:10", status: "warning", unread: true },
        ]} />
      </div>
    );
  }
  if (state === "stage" || state === "names") return <Opened state={state} />;
  const body = (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-6)", alignItems: "flex-start" }}>
      <StaticPopover><h2 className="basalt-popover-title">Germination</h2><p style={{ margin: 0 }}>Tested Nov 20: 46 of 50 sprouted in eight days.</p></StaticPopover>
      <StaticPopover><h2 className="basalt-popover-title">North gauge</h2><p className="basalt-popover-description">Read every six minutes and kept for a year.</p><Button size="sm">Close</Button></StaticPopover>
    </div>
  );
  return <Pair before={body} after={body} />;
}

/** StageRail's popover and CountNames' panel, opened once on mount, as they ship (each keeps its own rhythm). */
function Opened({ state }: { state: string }) {
  const host = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      const target = host.current?.querySelector<HTMLElement>(state === "stage" ? ".basalt-run-stage[data-collapsible] .basalt-run-stage-node" : ".basalt-count-names-trigger");
      target?.click();
    }, 200);
    return () => window.clearTimeout(timer);
  }, [state]);
  return (
    <div ref={host} style={{ paddingTop: 24 }}>
      {state === "stage" ? (
        <StageRail label="The bake">
          <RunStage name="Mix" state="success" />
          <RunStage name="Proof" collapsible state="failed" detail={<p style={{ margin: 0 }}>The walk-in room ran two degrees cold overnight.</p>} />
          <RunStage name="Bake" state="queued" />
        </StageRail>
      ) : (
        <p style={{ margin: 0 }}>Read by <CountNames names={["Ada", "Bo", "Cy", "Dee"]} singular="keeper" plural="keepers" title="Gauge keepers" /></p>
      )}
    </div>
  );
}

// ---- 6. Segmented ----

function Segments() {
  const control = (props: { fullWidth?: boolean } = {}) => (
    <SegmentedControl defaultValue="day" aria-label="Range" {...props}><Segment value="day">Day</Segment><Segment value="week">Week</Segment><Segment value="month">Month</Segment></SegmentedControl>
  );
  const body = (
    <div style={stack}>
      <p style={label}>In a column</p>
      {control()}
      <Field label="Bake schedule">
        <SegmentedControl defaultValue="daily" aria-label="Bake schedule"><Segment value="daily">Daily</Segment><Segment value="weekends">Weekends</Segment></SegmentedControl>
      </Field>
      <p style={label}>fullWidth in a 300px column: unchanged</p>
      <div style={{ width: 300, maxWidth: "100%", display: "flex", flexDirection: "column" }}>{control({ fullWidth: true })}</div>
    </div>
  );
  return <Pair before={body} after={body} />;
}

function SegmentsConsumers() {
  const html = React.useMemo(() => renderToStaticMarkup(<ThemeChoiceControl />), []);
  return (
    <div style={stack}>
      <Css />
      <p style={label}>A track wider than its column scrolls in its port (press End on the chosen segment)</p>
      <div style={{ display: "flex", flexDirection: "column" }}>
        <SegmentedControl defaultValue="m1" aria-label="Month">{Array.from({ length: 12 }, (_, i) => <Segment key={i} value={`m${i + 1}`}>{new Date(2026, i, 1).toLocaleString("en-US", { month: "long" })}</Segment>)}</SegmentedControl>
      </div>
      <p style={label}>The footer's theme choice: unchanged</p>
      {/* sink: renderToStaticMarkup of Basalt's own ThemeChoiceControl, no data; the markup is React's, escaped */}
      {/* oxlint-disable-next-line react/no-danger -- renderToStaticMarkup of Basalt's own control (the sink: comment above) */}
      <div dangerouslySetInnerHTML={{ __html: html }} />
    </div>
  );
}

// ---- 7. Dialogs ----

function StaticDialog({ children }: { children: React.ReactNode }) {
  return <div className="basalt-dialog r94-static" role="dialog" data-level={1}>{children}</div>;
}

function Dialogs({ state }: { state: string }) {
  if (state === "search") {
    return <SearchDialog open onOpenChange={() => {}} title="Search the seed library" label="Search seeds" placeholder="Lots, beans, squash" query="" onQueryChange={() => {}} count="" />;
  }
  if (state === "alert") {
    return (
      <AlertDialog defaultOpen>
        <AlertDialogContent>
          <DialogTitle>Delete the lot?</DialogTitle>
          <DialogDescription>Twelve trays go with it.</DialogDescription>
          <DialogActions><AlertDialogCancel render={<Button>Keep the lot</Button>} /><AlertDialogAction render={<Button variant="danger">Delete</Button>} /></DialogActions>
        </AlertDialogContent>
      </AlertDialog>
    );
  }
  const field = (name: string, value: string) => <Field label={name}><Input defaultValue={value} /></Field>;
  // Static specimens: the dialog parts need no Base UI context when drawn as their classes, so before and after sit side by side.
  const body = (
    <div style={stack}>
      <StaticDialog>
        <h2 className="basalt-dialog-title">Rename the lot</h2>
        {field("Name", "North field rye")}
        <div className="basalt-dialog-actions"><Button>Cancel</Button><Button variant="primary">Rename</Button></div>
      </StaticDialog>
      <StaticDialog>
        <h2 className="basalt-dialog-title">Move the gauge</h2>
        <p className="basalt-dialog-description">The readings stay with the gauge.</p>
        {field("Breakwater", "North")}
        <div className="basalt-dialog-actions"><Button>Cancel</Button><Button variant="primary">Move</Button></div>
      </StaticDialog>
      <StaticDialog>
        <h2 className="basalt-dialog-title">Discard the draft?</h2>
        <p className="basalt-dialog-description">It has not been saved. (Description to the actions: 24, unchanged.)</p>
        <div className="basalt-dialog-actions"><Button>Keep editing</Button><Button variant="primary">Discard</Button></div>
      </StaticDialog>
    </div>
  );
  return <Pair before={body} after={body} />;
}

// ---- 8. The skill ----

function SkillPair() {
  return (
    // Stacked, not side by side: each frame is the page's full width, so at 1440 the skill draws its desktop layout (a half-width frame is under 720).
    <div style={stack}>
      <Css />
      <div style={stack}><p style={label}>Before (main's values put back)</p><Frame page="94-skill-before" title="The HTML skill's parts, before" height={200} /></div>
      <div style={stack}><p style={label}>After (this build)</p><Frame page="94-skill-after" title="The HTML skill's parts, after" height={200} /></div>
    </div>
  );
}

function CodeHeads() {
  return (
    <div style={stack}>
      <Css />
      <div style={stack}><p style={label}>React's CodeBlock (unchanged)</p><CodeBlock title="loaves.json" code={'{ "loaves": 88, "proofed": 14 }'} language="json" /></div>
      <div style={stack}>
        <p style={label}>The skill's code head, before (main) then after: 37 to 36 on a fine pointer, 53 to 44 on touch</p>
        <Frame page="94-code-before" title="The skill's code head, before" height={120} />
        <Frame page="94-code-after" title="The skill's code head, after" height={120} />
      </div>
    </div>
  );
}

export const ROUND_94: Round = {
  id: "94",
  title: "Spacing round 1: badge sides, a card header's inset, tab panels, the drawer head, popover and dialog heads, the segmented track and the skill's code head",
  reviewed: false,
  summary:
    "The owner's spacing faults (DECISIONS 435) through the council's light round. Shipped: a boxed badge's sides 8 to 10 (O1), a card header that ends the card keeps 16 below (O2), a horizontal tab panel holds 16 above its content (O3a, reversing DECISIONS 69's 0) and round 90's tabs page groups its sections (O3b), the drawer head sits 12 above its body (O4), a popover title is 14/20 with 8 over a body and 12 under a description (S1), a segmented track hugs its segments (S3), the ordinary dialog's first block sits 16 under its head (S4), the skill's form dialog takes React's stack (S5) and the skill's code head is React's band. Held: sheet body padding (S2). No action: inline code, tray rows and keys (S6).",
  steps: [
    {
      id: "badges",
      name: "1. Badges: 2px more on each side, the same 22px height",
      intro: "A boxed badge's sides go from 8 to 10 (space-2-5, the hairline included); the dot stays 6 from its word and the height stays size-badge (22), so a badge stays smaller than any control. A BadgePair is 4px wider per badge.",
      decisions: ["The plain badge is unchanged.", "SwiftUI's BasaltBadge takes the same 10.", NOT_REVIEWED],
      tryIt: ["Compare the dot's distance from the edge with the word's from the other edge."],
      widths: [1440, 390],
      height: 420,
      demo: () => <Badges />,
    },
    {
      id: "cards",
      name: "2. The rye card: its description 16 off the bottom rim",
      intro: "A card made only of a header, or a header straight over a footer, keeps the card's 16 below its description. A header over content is unchanged.",
      decisions: ["Only the header's last inset changes; card padding is the A′ round's (DECISIONS 436).", NOT_REVIEWED],
      tryIt: ["Compare the space under the description with the space above the title."],
      widths: [1440, 390],
      height: 520,
      demo: () => <Cards />,
    },
    {
      id: "tabs",
      name: "3. Tabs: the text 16 under the tab row",
      intro: "A horizontal tab panel holds space-4 above its content by default, in React and the skill; a vertical one holds none. An app's own padding-top: 0 still wins, for a full-bleed table.",
      decisions: ["Reverses DECISIONS 69's 0 for horizontal panels: every consumer on main wrote the 16 back by hand.", "AppSections in a panel keep their 40 gap and start 16 under the row.", NOT_REVIEWED],
      tryIt: ["Switch tabs: the panel's top doesn't move."],
      states: ["consumers"],
      widths: [1440, 390],
      height: 420,
      heights: { "consumers@1440": 640, "consumers@390": 1000 },
      demo: ({ state }) => <TabsStep state={state} />,
    },
    {
      id: "tabs-page",
      name: "3b. The skill's round-90 tabs page: Seed library 32 under Reading 12",
      intro: "The page's readings, the Seed library heading and the notes are grouped in stacks a sub-section apart (32), and the panels lose their inline padding to the default.",
      decisions: ["The fragment link, its target and the reading counts are as they were.", NOT_REVIEWED],
      tryIt: ["Follow 'the surge notes': This year opens on the target."],
      widths: [1440, 390],
      height: 900,
      demo: () => <SkillTabsPage />,
    },
    {
      id: "drawer",
      name: "4. The drawer head: 12 between Close and the body",
      intro: "Each half's head sits space-3 above its body, as far as the half's own top, so the body's ring (drawn while it scrolls) clears Close.",
      decisions: ["Both halves move, the one with no actions too: the rhythm is the head's.", NOT_REVIEWED],
      tryIt: ["Tab into a body that scrolls: its ring stays clear of Close."],
      widths: [1440, 390],
      height: 640,
      demo: () => <Drawers />,
    },
    {
      id: "popovers",
      name: "5. A popover: title over a body 8, description over Close 12",
      intro: "A popover's title is 14 on its own 20 line and balanced. In the body column a title over anything but its description sits 8 above it, and a description over what follows 12; title to description stays 4.",
      decisions: ["The notification head, CountNames' divided head, StageRail's popover (4 then 8) and the explainers keep their own rhythm: the states show them open, unchanged.", NOT_REVIEWED],
      tryIt: ["Open the bell, a stage and the names: each is as it ships."],
      states: ["bell", "stage", "names"],
      widths: [1440, 390],
      height: 360,
      heights: { "bell@390": 520, "stage@390": 480, "names@390": 480 },
      demo: ({ state }) => <Popovers state={state} />,
    },
    {
      id: "segments",
      name: "6. A segmented control in a column: the track ends at its last segment",
      intro: "The track hugs its segments wherever it sits (a stack, a Field, an app section); fullWidth keeps its 100% grid, and a track wider than its column still scrolls in its port.",
      decisions: ["The theme choice and vertical tabs are unchanged.", NOT_REVIEWED],
      tryIt: ["At 390, focus the month track and press End."],
      states: ["consumers"],
      widths: [1440, 390],
      height: 420,
      heights: { "consumers@390": 560 },
      demo: ({ state }) => (state === "consumers" ? <SegmentsConsumers /> : <Segments />),
    },
    {
      id: "dialogs",
      name: "7. A dialog: title over a field, and title and description over a field, both 16",
      intro: "The ordinary dialog's first block sits space-4 under its head: under the title, or under the description when it has one. Title to description stays 8, and to the actions 24.",
      decisions: ["SearchDialog, AlertDialog and the form dialog keep their own: the states show the first two open, unchanged.", NOT_REVIEWED],
      tryIt: ["Compare the field's label with the description above it."],
      states: ["search", "alert"],
      widths: [1440, 390],
      height: 900,
      heights: { "search@1440": 640, "search@390": 760, "alert@1440": 640, "alert@390": 760 },
      demo: ({ state }) => <Dialogs state={state} />,
    },
    {
      id: "skill",
      name: "8. The HTML skill: the same changes, and its form dialog's stack",
      intro: "The skill's badge, tab panel, popover, segment and dialog take the same values, and its form dialog's blocks after the description are one stack at 16, as React's.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Compare each pair of rows."],
      widths: [1440, 390],
      height: 2800,
      touch: true,
      demo: () => <SkillPair />,
    },
    {
      id: "code",
      name: "9. The skill's code head: React's band",
      intro: "Copy hangs into the band's block padding, so the head is 36 on a fine pointer (37 on main) and 44 on touch or under 720 (53 on main), the divider included, as React's CodeBlock.",
      decisions: ["A terminal's head keeps its own band.", NOT_REVIEWED],
      tryIt: ["Compare the heads' heights with React's beside them."],
      widths: [1440, 390],
      height: 420,
      touch: true,
      demo: () => <CodeHeads />,
    },
  ],
};
