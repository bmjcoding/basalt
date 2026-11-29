// Round 97: take A′ into Basalt, PR 2 of 5, Cards (the a2 council's decision, item 2, final with its revisions after final positions; Fable decided, Neon
// drafted, Astra checked). The card's inset is space-5 (20); CardTitle is 16/24 at 500 with text-md's tracking and CardDescription 14/20, space-1 under it; the
// foot is the card's actions row and draws no rule (divided restores it); CardHeader gains divided and action (the owner's fault in A′: 0px under a two-line
// description); an icon-only Button never shrinks; a form in a card is one step up (lg where the app names no size, a field's label 14/20), and a Composer
// resets it; flat tables in cards take the card's 20. Every consumer the decision lists is shown before (main) and after, in two unlike domains (a lending
// library, a bicycle workshop), under more contrast and in forced colours, compact where the form step is. Built by Opus; the implementation has not been
// reviewed; the tests are written and not run (DECISIONS 359). Synthetic data only.
//
// "Before" is main's own stylesheet (the PR's base, 3ee1d58a, built in a temporary worktree by round97-before.mjs) drawn in place of this build's: the same
// fixture and framing. The card context is switched off inside each "before" card and no new prop is used there, so the markup is main's own: a before head
// with a control is the composition an app writes on main (as take A′ did), since main has no `action`.

import * as React from "react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Combobox,
  Composer,
  CopyGlyph,
  Field,
  FileInput,
  Form,
  FormGrid,
  FormGridItem,
  FramedArt,
  HistoryGlyph,
  IconButton,
  Input,
  MultiSelect,
  NumberField,
  PlusGlyph,
  Segment,
  SegmentedControl,
  SearchField,
  Select,
  SocialLink,
  SocialLinks,
  Switch,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  Textarea,
  TimeChart,
  useConfirm,
} from "../../packages/react/src/index";
import { CardContext } from "../../packages/react/src/layers";
import type { Round } from "./rounds";

declare const __SKILL_PAGES__: Record<string, string>;

/** A "before" state: the page draws with main's stylesheet (walkthrough.tsx swaps it in before anything renders). */
const isBefore = (state: string) => state.startsWith("before");
const isCompact = (state: string) => state.endsWith("compact");

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
// The tracks are held to the column (minmax(0, ...)), so at 390 the cards are one a row, as wide as the column, and a table scrolls in its own scroller (Astra's
// review: at 390 two cards had sat side by side and the page ran to 732).
const grid: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-4)", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", alignItems: "start", maxWidth: 1180, minWidth: 0 };
const stack: React.CSSProperties = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--basalt-space-6)", maxWidth: 1180 };
const body: React.CSSProperties = { margin: 0, fontSize: "var(--basalt-text-base-size)", lineHeight: "var(--basalt-text-base-line-height)", color: "var(--basalt-text-secondary)" };
const NOT_REVIEWED = "Decided by the council (the a2 round: Neon drafted, Astra checked, Fable decided, then revised after both final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";

function Banner({ before }: { before: boolean }) {
  return <p style={{ ...label, fontWeight: 600, color: "var(--basalt-text-primary)" }}>{before ? "Before: main (3ee1d58a), its own stylesheet" : "After: this branch"}</p>;
}

/** A card as main draws it in a "before" state: the card context off, so what it holds is main's markup. */
function C({ before, children, style, ...props }: React.ComponentProps<typeof Card> & { before: boolean }) {
  // minWidth 0: a grid item no wider than its track, so a flat table scrolls inside the card at 390 instead of widening the page.
  return <Card {...props} style={{ minWidth: 0, ...style }}>{before ? <CardContext.Provider value={false}>{children}</CardContext.Provider> : children}</Card>;
}

/** The page's density for a compact state. */
function Density({ state, children }: { state: string; children: React.ReactNode }) {
  return isCompact(state) ? <div data-density="compact">{children}</div> : <>{children}</>;
}

// ---- 1. The inset, the title and the description ----

function Inset({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <div style={stack}>
      <Banner before={before} />
      <div>
        <p style={{ ...label, color: "var(--basalt-text-primary)" }}>A lending library and a bicycle workshop: a head, a body and a foot; a head and a body; a head alone</p>
        <div style={grid}>
          <C before={before}>
            <CardHeader><CardTitle>Reading room</CardTitle><CardDescription>Twelve seats, four by the window, held until five.</CardDescription></CardHeader>
            <CardContent><p style={body}>Nine seats are taken. The quiet end closes at four for a talk on the town's maps.</p></CardContent>
            <CardFooter><Button>Release seats</Button><Button variant="primary">Hold a seat</Button></CardFooter>
          </C>
          <C before={before}>
            <CardHeader><CardTitle>Service bay 2</CardTitle><CardDescription>A gravel bike in for a wheel true and new brake pads.</CardDescription></CardHeader>
            <CardContent><p style={body}>Parts arrived this morning. The owner collects on Thursday after six.</p></CardContent>
          </C>
          <C before={before}>
            <CardHeader><CardTitle>Bay 3 is free</CardTitle><CardDescription>Open for a walk-in repair until the shop closes.</CardDescription></CardHeader>
          </C>
        </div>
      </div>
    </div>
  );
}

// ---- 2. The foot ----

const DAYS = ["2026-11-02", "2026-11-03", "2026-11-04", "2026-11-05", "2026-11-06", "2026-11-07", "2026-11-08"];

function Foot({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <div style={stack}>
      <Banner before={before} />
      <div style={grid}>
        <C before={before}>
          <CardHeader><CardTitle>Loans this week</CardTitle><CardDescription>Books lent each day across the three branches.</CardDescription></CardHeader>
          <CardContent>
            <TimeChart title="Books lent" kind="bar" days={DAYS} series={[{ id: "l", name: "Books", values: [84, 61, 97, 72, 110, 46, 38] }]} summary="Books lent over seven days, ending at 38 on Sunday." format={String} fromZero />
          </CardContent>
          <CardFooter><Button>Open the loan log</Button></CardFooter>
        </C>
        <C before={before}>
          <CardHeader><CardTitle>Repairs waiting</CardTitle><CardDescription>Bikes booked in and not yet on a stand.</CardDescription></CardHeader>
          <CardContent><p style={body}>Seven bikes: three for brakes, two for gears, one wheel build and one full service.</p></CardContent>
          {/* A foot that is a section of its own, not an actions row: divided (after); on main every foot drew the rule. */}
          {before ? <CardFooter><span style={body}>Updated 4 minutes ago</span></CardFooter> : <CardFooter divided><span style={body}>Updated 4 minutes ago</span></CardFooter>}
        </C>
      </div>
      <p style={label}>{before ? (state.endsWith("forced-colours") ? "Main in forced colours: the foot's rule is a shadow, so it is not drawn here; each foot keeps space-3 above and below." : "Main: every foot draws a rule, space-3 above and below.") : "The first foot is an actions row: no rule. The second is a note, so it keeps its rule (divided), space-3 above and below."}</p>
    </div>
  );
}

// ---- 3. The divided head and its action ----

function Log({ lines }: { lines: string[] }) {
  return <div style={{ display: "grid", gap: "var(--basalt-space-2)" }}>{lines.map((line) => <p key={line} style={body}>{line}</p>)}</div>;
}

// The bench's copy is wired (DECISIONS 468): a press writes the notes, and the copy glyph morphs to the check and back after duration-confirm. A refused write
// shows nothing here: it is a review example, and the refusal's close is the copy buttons' own (CodeBlock, Terminal).
function CopyNotes({ lines }: { lines: readonly string[] }) {
  const [done, confirm] = useConfirm();
  return <IconButton icon={CopyGlyph} label="Copy the notes" done={done} onClick={() => navigator.clipboard?.writeText(lines.join("\n")).then(confirm, () => {})} />;
}

function Head({ state }: { state: string }) {
  const before = isBefore(state);
  const desk = { title: "Ask the front desk", description: "Reserve a study room, renew a loan or ask about the late opening.", action: <IconButton icon={HistoryGlyph} label="Show earlier messages" />, lines: ["You: Is room 4 free on Saturday morning?", "Desk: Room 4 is free from nine. Shall we hold it for two hours?"] };
  const benchLines = ["Rear hub bearings worn; new set ordered.", "Chain at 0.75 stretch; replace with the cassette."];
  const bench = { title: "Workshop notes", description: "What the mechanic found on the bench, newest first, with the parts it needs.", action: <CopyNotes lines={benchLines} />, lines: benchLines };
  return (
    <div style={stack}>
      <Banner before={before} />
      <div style={grid}>
        {[desk, bench].map((card) => (
          <C key={card.title} before={before}>
            {before ? (
              // On main a head with a control is the app's own row (as take A′ wrote it): no rule, and the control can shrink.
              <CardHeader>
                <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: "var(--basalt-space-3)" }}>
                  <div><CardTitle>{card.title}</CardTitle><CardDescription>{card.description}</CardDescription></div>
                  {card.action}
                </div>
              </CardHeader>
            ) : (
              <CardHeader divided action={card.action}><CardTitle>{card.title}</CardTitle><CardDescription>{card.description}</CardDescription></CardHeader>
            )}
            <CardContent><Log lines={card.lines} /></CardContent>
          </C>
        ))}
      </div>
      <p style={label}>{before ? "Main: an app writes its own row for a head with a control, with no rule under it." : "After: CardHeader divided and action. The words take the card's 20 on every side, so a two-line description has 20 under it before the rule; the action is a ghost icon on the title's line, its glyph on the card's 20 at the end, no border or fill at rest; hover lifts the glyph to primary over ghost's hover wash."}</p>
    </div>
  );
}

// ---- 4. A form in a card ----

/** A FileInput with a file chosen for the shot: the file is set on its native input once, as a person choosing one would. */
function ChosenFile() {
  const host = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const input = host.current?.querySelector<HTMLInputElement>("input[type=file]");
    if (!input) return;
    const chosen = new DataTransfer();
    chosen.items.add(new File([new Uint8Array(48_200)], "wiring-plan.pdf", { type: "application/pdf" }));
    input.files = chosen.files;
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, []);
  return <div ref={host} style={{ display: "contents" }}><FileInput accept=".pdf" /></div>;
}

const BRANCHES = [{ value: "river", label: "Riverside" }, { value: "old", label: "Old Town" }, { value: "hill", label: "Hillcrest" }];
const FORMATS = [{ value: "print", label: "Print" }, { value: "large", label: "Large print" }, { value: "audio", label: "Audio" }];
const BIKES = [{ value: "road", label: "Road bike" }, { value: "gravel", label: "Gravel bike" }, { value: "cargo", label: "Cargo bike" }];

function Forms({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <Density state={state}>
      <div style={stack}>
        <Banner before={before} />
        <p style={label}>{before ? "Main: the same forms, every control at its ordinary size (32, radius 6; 28 compact; 44 on touch) and labels at 13/18." : isCompact(state) ? "Compact density: the card's form steps down to 32 and radius 6 (44 on touch)." : "A field's label is 14/20 at 500; every control that names no size is lg (36 and radius 8 on a desktop, 44 on touch), the footer's buttons too."}</p>
        <div style={grid}>
          <C before={before}>
            <CardHeader><CardTitle>Hold books</CardTitle><CardDescription>Keep up to three books at a branch for a week.</CardDescription></CardHeader>
            <Form onSubmit={(event) => event.preventDefault()}>
              <CardContent style={{ display: "grid", gap: "var(--basalt-space-4)" }}>
                <Field label="Borrower" required><Input placeholder="Name on the card" /></Field>
                <Field label="Branch"><Select options={BRANCHES} defaultValue="river" /></Field>
                <Field label="Copies"><NumberField defaultValue={2} min={1} max={3} /></Field>
                <Field label="Loan"><SegmentedControl defaultValue="week"><Segment value="week">A week</Segment><Segment value="month">A month</Segment></SegmentedControl></Field>
                <MultiSelect label="Format" options={FORMATS} defaultValue={["print"]} />
                <Field label="Note" optional><Textarea rows={2} placeholder="Anything the desk should know" /></Field>
              </CardContent>
              <CardFooter><Button type="button">Cancel</Button><Button type="submit" variant="primary">Hold the books</Button></CardFooter>
            </Form>
          </C>
          <C before={before}>
            <CardHeader><CardTitle>Book a repair</CardTitle><CardDescription>Pick a day and we will call when the bike is ready.</CardDescription></CardHeader>
            <CardContent>
              <FormGrid>
                <Field label="Name"><Input defaultValue="Robin Ashe" /></Field>
                <Field label="Bike"><Combobox options={BIKES} defaultValue="gravel" aria-label="Bike" /></Field>
                <Field label="Day"><Input defaultValue="Thursday 3 December" /></Field>
                <FormGridItem><Switch defaultChecked>Text me when it is ready</Switch></FormGridItem>
              </FormGrid>
            </CardContent>
            <CardFooter><Button variant="primary">Book the repair</Button></CardFooter>
          </C>
        </div>
        <div style={grid}>
          <C before={before}>
            <CardHeader><CardTitle>Send a floor plan</CardTitle><CardDescription>A file field beside a text field, empty and with a file chosen.</CardDescription></CardHeader>
            <CardContent style={{ display: "grid", gap: "var(--basalt-space-4)" }}>
              <Field label="Room"><Input defaultValue="Workshop, bay 2" /></Field>
              <Field label="Floor plan"><FileInput accept=".pdf" /></Field>
              <Field label="Wiring plan"><ChosenFile /></Field>
            </CardContent>
            <CardFooter><Button variant="primary">Send the plans</Button></CardFooter>
          </C>
          <C before={before}>
            <CardHeader><CardTitle>Shelf search</CardTitle><CardDescription>A search over a list, in no Field, beside a toolbar button: both keep their ordinary size (32; 28 compact, 44 on touch).</CardDescription></CardHeader>
            <CardContent style={{ display: "grid", gap: "var(--basalt-space-3)" }}>
              <div style={{ display: "flex", gap: "var(--basalt-space-2)", alignItems: "center" }}>
                <div style={{ flex: "1 1 auto", minWidth: 0 }}><SearchField label="Search the shelf" placeholder="Title or author" value="" onValueChange={() => {}} /></div>
                <Button>Refresh</Button>
              </div>
              <ul style={{ margin: 0, paddingInlineStart: "var(--basalt-space-5)", ...body }}><li>The Map of Here</li><li>Rivers of the North</li><li>A Year of Bread</li></ul>
            </CardContent>
          </C>
        </div>
        <div style={grid}>
          <C before={before}>
            <CardHeader><CardTitle>What keeps its size</CardTitle><CardDescription>An explicit size, a toolbar in the card and a composer in the card&apos;s form.</CardDescription></CardHeader>
            <CardContent style={{ display: "grid", gap: "var(--basalt-space-4)" }}>
              <div style={{ display: "flex", gap: "var(--basalt-space-2)", flexWrap: "wrap" }}><Button>Refresh the queue</Button><IconButton icon={HistoryGlyph} label="History" variant="secondary" /></div>
              <Field label="Shelf mark (controlSize xl)"><Input controlSize="xl" defaultValue="QA 76.73" /></Field>
              <Form onSubmit={(event) => event.preventDefault()}>
                <Composer label="Message the desk" placeholder="Ask about a loan" rows={2} actions={<IconButton icon={PlusGlyph} label="Attach a file" variant="ghost" />} onSend={() => {}} />
              </Form>
            </CardContent>
          </C>
        </div>
        <p style={label}>The toolbar row, the explicit xl field and the composer (Send at md, its action as written) keep their sizes in a card.</p>
      </div>
    </Density>
  );
}

// ---- 5. A flat table in a card ----

const LOANS: Array<[string, string, string]> = [["The Map of Here", "Riverside", "Dec 2"], ["Rivers of the North", "Old Town", "Dec 4"], ["A Year of Bread", "Hillcrest", "Dec 9"]];
const REPAIRS: Array<[string, string, string]> = [["Gravel bike", "Brake pads", "Thu"], ["Cargo bike", "Wheel build", "Fri"], ["Road bike", "Full service", "Sat"]];

function Flat({ state }: { state: string }) {
  const before = isBefore(state);
  const table = (title: string, rows: Array<[string, string, string]>, heads: [string, string, string]) => (
    <C before={before}>
      <CardHeader><CardTitle>{title}</CardTitle><CardDescription>Three of twelve, the soonest first.</CardDescription></CardHeader>
      <CardContent>
        <TableContainer flat label={title}>
          <Table columns={[{}, { width: 120 }, { width: 72 }]} minWidth={300}>
            <TableHeader><TableRow><TableHead>{heads[0]}</TableHead><TableHead>{heads[1]}</TableHead><TableHead>{heads[2]}</TableHead></TableRow></TableHeader>
            <TableBody>{rows.map(([a, b, c]) => <TableRow key={a}><TableCell>{a}</TableCell><TableCell>{b}</TableCell><TableCell>{c}</TableCell></TableRow>)}</TableBody>
          </Table>
        </TableContainer>
      </CardContent>
    </C>
  );
  return (
    <div style={stack}>
      <Banner before={before} />
      <div style={grid}>{table("Loans due", LOANS, ["Title", "Branch", "Due"])}{table("On the stands", REPAIRS, ["Bike", "Work", "Ready"])}</div>
      <p style={label}>{before ? "Main: a flat table has the card's one box, inset 16." : "A flat table has the card's one box: its inset is the card's, now 20."}</p>
    </div>
  );
}

// ---- 6. The inset's other readers: framed art and an icon-only link row ----

const ART = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300"><rect width="400" height="300" fill="#3a3a3a"/><path d="M0 220 Q100 160 200 210 T400 190 V300 H0Z" fill="#6b6b6b"/><circle cx="300" cy="80" r="28" fill="#a3a3a3"/></svg>')}`;

function Readers({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <div style={stack}>
      <Banner before={before} />
      <div style={grid}>
        <C before={before}>
          <CardContent><FramedArt src={ART} alt="A drawn hill under a pale sun" aspect="photo" loading="eager" caption="The reading garden in winter." credit="Synthetic art" /></CardContent>
        </C>
        <C before={before}>
          <CardHeader><CardTitle>Robin Ashe</CardTitle><CardDescription>Wheel builder at the workshop since 2019.</CardDescription></CardHeader>
          <CardContent>
            <SocialLinks iconOnly aria-label="Elsewhere">
              <SocialLink service="github" href="#github">GitHub</SocialLink>
              <SocialLink service="instagram" href="#instagram">Instagram</SocialLink>
              <SocialLink service="email" href="mailto:robin@example.test">Email</SocialLink>
            </SocialLinks>
          </CardContent>
        </C>
      </div>
      <p style={label}>{before ? "Main: framed art takes the card's 12 less its 16 (square); the first icon-only link hangs into the card's 16." : "Framed art takes the card's 12 less its 20 (square); the first icon-only link hangs into the card's 20, its glyph on the content line."}</p>
    </div>
  );
}

// ---- 7. The HTML skill ----

function useRootTheme() {
  const read = () => (typeof document === "undefined" ? "dark" : document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

function Skill({ state }: { state: string }) {
  const theme = useRootTheme();
  const [height, setHeight] = React.useState(700);
  const source = (__SKILL_PAGES__[isBefore(state) ? "97-skill-before" : "97-skill"] ?? "").replace("__THEME__", theme);
  return (
    <div>
      <Banner before={isBefore(state)} />
      <p style={label}>The HTML skill: a .card and a .panel with its head over a .panel-pad; a form in a .card; a field on the page; a .btn and a search form in a card outside a form. After: the insets are 20, the card form's label 14/20 and its unsized controls one step up (36 on a desktop, 44 on touch).</p>
      {/* sink: a page compose.mjs built at review-build time from this round's synthetic body (round97-skill.mjs), with the shot's theme in its placeholder; the frame runs the page's own script */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox -- a page compose.mjs built at review-build time from a synthetic body; the frame runs the page's own script */}
      <iframe title="The HTML skill's cards" srcDoc={source} onLoad={(event) => { const doc = event.currentTarget.contentDocument; if (doc) setHeight(doc.documentElement.scrollHeight); }} style={{ width: "100%", height, border: 0, display: "block" }} />
    </div>
  );
}

const BEFORE_AFTER = ["before", "more-contrast", "before-more-contrast", "forced-colours", "before-forced-colours"];

export const ROUND_97: Round = {
  id: "97",
  title: "Take A′, PR 2: cards: a 20 inset, a 16/24 title, the foot without a rule, the divided head, and a form in a card one step up",
  reviewed: false,
  summary:
    "The second of five PRs bringing take A′ into Basalt (the a2 council's decision, item 2, final with its revisions). The card's header, content and footer are inset space-5 (20) at every density and width. CardTitle is 16/24 at 500 with text-md's tracking; CardDescription is 14/20, space-1 under the title. The foot is the card's actions row and draws no rule; divided restores it for a foot that is a section. CardHeader gains divided (the words take 20 on all four sides, then the rule: the owner's fault in A′, 0px under a two-line description) and action (one control at the end that never shrinks). A form in a card is one step up: where the app names no size a control in a Field or a Form, and a button in CardFooter, is lg, and a field's label is 14/20; an explicit size wins, compact steps it to 32 and 6, touch stays 44, and a Composer resets it. The card context resets in a modal or a popup. Flat tables, framed art and icon-only links in a card follow the 20. The skill and SwiftUI's BasaltCard take the same inset. Every before is main's own stylesheet.",
  steps: [
    {
      id: "inset",
      name: "Before and after: every card's inset, title and description",
      intro: "The card's header, content and footer are inset 20 (from 16), through one private property. The title is 16/24 at 500 (from 14/20 at 600) with text-md's tracking; the description 14/20 (from 13/18), space-1 under the title (from space-0-5).",
      decisions: ["The type table already gives app body text 14/20; every other text-md title carries text-md's tracking.", "A chart's or a diagram's figure title stays 14/20 at 600; ChoiceCard and LinkCard keep their own titles.", NOT_REVIEWED],
      tryIt: ["Compare a card's words against its rim: 20 on every side."],
      states: BEFORE_AFTER,
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Inset state={state} />,
    },
    {
      id: "foot",
      name: "Before and after: every card's foot (no rule on an actions row; divided for a note)",
      intro: "The foot is the card's actions row: it draws no rule, as a dialog's actions row has none, and sits 20 under what is above it and 20 from the rim. A foot that is a section of its own (a note, a count) takes divided: the rule, space-3 above and below.",
      decisions: ["The rule goes by what the foot is, never by whether a form element is present, so a chart card's “Open the loan log” (A′'s “Open dock log”) loses it too.", "The before draws main's rule on every foot.", NOT_REVIEWED],
      tryIt: ["Find the rule: only the note's foot keeps one."],
      states: BEFORE_AFTER,
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Foot state={state} />,
    },
    {
      id: "head",
      name: "Before and after: the divided head and its action (the owner's fault in A′)",
      intro: "CardHeader divided draws the rule under the head: a ruled head is a band, and its words take the card's 20 on every side, so a two-line description has 20 under it. CardHeader action puts one control at the head's end, space-3 from the words; the words wrap and the control keeps its square. An IconButton there is a ghost icon (the owner's change): no border or fill at rest, centred on the title's first line, its glyph's end edge on the card's 20; ghost's own hover lifts the glyph to primary over the hover wash. An icon-only Button never shrinks anywhere.",
      decisions: ["Decided: symmetric space-5 for a ruled head (Astra's 0px under the description, accepted).", "Before is the composition an app writes on main, as A′ did: main has no action and no ruled head.", NOT_REVIEWED],
      tryIt: ["Narrow the window: the words wrap, the control stays 32 square (44 on touch)."],
      states: BEFORE_AFTER,
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Head state={state} />,
    },
    {
      id: "form",
      name: "Before and after: controls and labels in a card's form, at default and compact density",
      intro: "Where the app names no size, a control in a Field or a Form in a card, and a button in CardFooter, is lg (36, radius 8), and a field's label is 14/20 at 500: Input, Select, NumberField, the segmented control (32 segments in a 36 track), MultiSelect's chips, a Textarea's corner, Combobox, FileInput (its Clear keeps 24), a SearchField in a Field (over a list it keeps 32), and a FormGrid's switch row. An explicit size wins; compact steps it to 32 and 6; touch stays 44 with 16px entry; a Composer resets it.",
      decisions: ["A context default for omitted sizes, narrowed to forms (Astra's blanket selector overrode sizes and compact): a toolbar, a table action or a filter in a card keeps its size.", "The context changes which size a control takes, never what lg is: A′'s 12px input inset is dropped.", "The card context resets in a modal or a popup.", "FileInput and SearchField are the decider's answers on PR 2 (Fable, ruled alone; not reviewed by the seats): both read the card form's default, so FileInput is 36 in a card's form, and a SearchField over a list stays 32.", NOT_REVIEWED],
      tryIt: ["Compare the label and the field against the same Field on a page: one step up in the card."],
      states: ["before", "compact", "before-compact", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Forms state={state} />,
    },
    {
      id: "table",
      name: "Before and after: flat tables in cards",
      intro: "A flat table has the card's one box, so its inset is the card's: 20 from 16. The header band keeps its fill.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Compare the table's header band with the card's title: the band starts on the title's line, 20 from the rim, and the cells' words sit 16 further in."],
      states: ["before", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Flat state={state} />,
    },
    {
      id: "readers",
      name: "Before and after: the inset's other readers (framed art, an icon-only link row)",
      intro: "Framed art in a card takes the card's 12 less its 20 (square, as before at 16); the first icon-only link hangs into the card's 20, its glyph on the card's content line.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Compare the first link's glyph with the card's title: one line."],
      states: ["before", "forced-colours"],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Readers state={state} />,
    },
    {
      id: "skill",
      name: "Before and after: the HTML skill: .card and .panel-pad at 20, and a form in a .card one step up",
      intro: "The skill's .card and .panel-pad are inset 20 (a .panel-head 20 at its sides, so its words stand on the body's line; .lg 24 from 720). A .field or a form in a .card steps its label to 14/20 and its controls without data-size to 36 with radius 8; touch keeps 44.",
      decisions: ["The .panel-head's sides follow the inset: 20 on every panel, unscoped, space-3 above and below (the decider's answer on PR 2, Fable, ruled alone; not reviewed by the seats). Every .panel-head's words move 4px in.", "A .file-field in a card's form is 36; a form[role=search] in a card is never a card form (the same answer).", "Before is the same body composed by main's own skill.", NOT_REVIEWED],
      tryIt: ["Compare the field in the card with the one on the page."],
      states: ["before", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <Skill state={state} />,
    },
  ],
};
