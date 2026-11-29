// Round 118: the look port, batch O4, layout and data (.review/council/shadcn-looks/decision.md: the Data Table, Resizable, Carousel and Scroll Area rows,
// rule 6, the owner's answer to question 2; DECISIONS 492, 497, 498, 500). "Before" is Basalt as shipped: the list band and the still table with no Columns
// menu, row actions or selection bar; two fixed panes; a plain row that scrolls sideways; a plain box that scrolls. Focus and hover are held by the harness
// (`data-wt-force`). Built by Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359). The data is synthetic.

import * as React from "react";

import {
  Button,
  Card,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Carousel,
  Checkbox,
  CopyGlyph,
  DataTableColumns,
  DataTableRowActions,
  DownloadGlyph,
  EditGlyph,
  HistoryGlyph,
  ListBand,
  MenuItem,
  MenuSeparator,
  PlusGlyph,
  Resizable,
  ResizablePane,
  ScrollArea,
  SearchField,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHead,
  Text,
  TrashGlyph,
  VisuallyHidden,
  rowActionsColumn,
  shownColumns,
  useRowSelection,
} from "../../packages/react/src/index";
import type { DataTableColumn, RowSelection, ShownColumns } from "../../packages/react/src/index";
import type { Round } from "./rounds";

const NOT_REVIEWED = "Decided by the look-port council (Neon and Opus drafted, Astra checked, Fable decided) with the owner's thumbs up on the port (DECISIONS 492, 497, 498, 500). The implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const stack: React.CSSProperties = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--basalt-space-3)", maxWidth: 1180 };
const bar: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-2)", alignItems: "center" };
const caption: React.CSSProperties = { margin: "var(--basalt-space-6) 0 0", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const pane: React.CSSProperties = { padding: "var(--basalt-space-4)", display: "grid", alignContent: "start", gap: "var(--basalt-space-1)", fontSize: "var(--basalt-text-sm-size)", lineHeight: "var(--basalt-text-sm-line-height)" };

/** Holds the first element matching `selector` inside the ref'd box in a harness state (the handle is drawn by the component, so it is marked after it mounts). */
function useForce(box: React.RefObject<HTMLElement | null>, selector: string, kind: string | undefined) {
  React.useLayoutEffect(() => {
    if (kind) box.current?.querySelector(selector)?.setAttribute("data-wt-force", kind);
  }, [box, selector, kind]);
}

/* ------------------------------------------------------------------ Data Table */

interface Job { id: string; bike: string; stage: string; owner: string; quote: number }
const JOBS: Job[] = [
  { id: "J-2041", bike: "Gravel bike, 54cm, Shimano GRX", stage: "On the bench", owner: "Ana Ruiz", quote: 240 },
  { id: "J-2042", bike: "Cargo bike, long tail, Bosch motor", stage: "Waiting on parts", owner: "Ben Ito", quote: 615 },
  { id: "J-2043", bike: "Road bike, 56cm", stage: "Quote sent", owner: "Cal Moss", quote: 95 },
  { id: "J-2044", bike: "Kids' bike, 20in", stage: "Ready", owner: "Dee Park", quote: 40 },
  { id: "J-2045", bike: "Touring bike, steel, rim brakes", stage: "On the bench", owner: "Eli Noor", quote: 310 },
  { id: "J-2046", bike: "Folding bike, 16in", stage: "Checked in", owner: "Fay Lund", quote: 120 },
];
const money = (n: number) => `$${n.toFixed(2)}`;

const COLUMNS: DataTableColumn[] = [
  { id: "select", width: 44 },
  { id: "job", width: 96 },
  { id: "bike" },
  { id: "stage", label: "Stage", width: 160, hideable: true },
  { id: "owner", label: "Owner", width: 144, hideable: true },
  { id: "quote", label: "Quote", width: 104, hideable: true },
  rowActionsColumn(),
];
const BEFORE_COLUMNS = COLUMNS.filter((column) => column.id !== "actions");

function JobsTable({ shown, selection, actions, openActions }: { shown: ShownColumns<DataTableColumn>; selection: RowSelection; actions: boolean; openActions?: boolean }) {
  return (
    <TableContainer label="Jobs">
      <Table columns={shown.columns} minWidth={720} pinned={2}>
        <TableHeader>
          <TableRow>
            <TableHead><Checkbox {...selection.allProps} /></TableHead>
            <TableHead>Job</TableHead>
            <TableHead>Bike</TableHead>
            {shown.shows("stage") ? <TableHead>Stage</TableHead> : null}
            {shown.shows("owner") ? <TableHead>Owner</TableHead> : null}
            {shown.shows("quote") ? <TableHead numeric>Quote</TableHead> : null}
            {actions ? <TableHead><VisuallyHidden>Actions</VisuallyHidden></TableHead> : null}
          </TableRow>
        </TableHeader>
        <TableBody>
          {JOBS.map((job, i) => (
            <TableRow key={job.id} selected={selection.isSelected(job.id)}>
              <TableCell><Checkbox {...selection.rowProps(job.id, job.id)} /></TableCell>
              <TableRowHead>{job.id}</TableRowHead>
              <TableCell>{job.bike}</TableCell>
              {shown.shows("stage") ? <TableCell>{job.stage}</TableCell> : null}
              {shown.shows("owner") ? <TableCell>{job.owner}</TableCell> : null}
              {shown.shows("quote") ? <TableCell numeric>{money(job.quote)}</TableCell> : null}
              {actions ? (
                <TableCell>
                  <DataTableRowActions label={`Actions for ${job.id}`} defaultOpen={openActions && i === 1}>
                    <MenuItem icon={EditGlyph}>Edit job</MenuItem>
                    <MenuItem icon={CopyGlyph}>Copy job number</MenuItem>
                    <MenuItem icon={HistoryGlyph}>History</MenuItem>
                    <MenuSeparator />
                    <MenuItem icon={TrashGlyph} danger>Delete job…</MenuItem>
                  </DataTableRowActions>
                </TableCell>
              ) : null}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function DataTable({ state }: { state: string }) {
  const before = state.startsWith("before");
  const [query, setQuery] = React.useState("");
  const [page, setPage] = React.useState(1);
  const [size, setSize] = React.useState(25);
  const [hidden, setHidden] = React.useState<string[]>(state === "hidden" ? ["owner"] : []);
  const selection = useRowSelection(JOBS.map((job) => job.id), { defaultSelected: state.includes("selected") || state === "forced-colours" || state === "more-contrast" ? ["J-2042", "J-2045"] : [] });
  const shown = shownColumns(before ? BEFORE_COLUMNS : COLUMNS, hidden);
  return (
    <div style={stack}>
      <div style={bar}>
        <div style={{ flex: "1 1 240px", maxWidth: 320 }}><SearchField label="Search jobs" value={query} onValueChange={setQuery} placeholder="Search jobs" /></div>
        <span style={{ flex: "1 1 auto" }} />
        {before ? null : <DataTableColumns columns={COLUMNS} hidden={hidden} onHiddenChange={setHidden} note="Job, the select column and row actions always show." defaultOpen={state === "columns"} />}
        <Button variant="primary" icon={PlusGlyph}>New job</Button>
      </div>
      <ListBand
        total={JOBS.length}
        page={page}
        pageSize={size}
        onPageChange={setPage}
        onPageSizeChange={setSize}
        noun="Jobs"
        backToTop={false}
        selected={before ? undefined : selection.count}
        selectionActions={<Button icon={DownloadGlyph}>Print tags</Button>}
        onClearSelection={selection.clear}
      >
        <JobsTable shown={shown} selection={selection} actions={!before} openActions={state === "actions"} />
      </ListBand>
    </div>
  );
}

/* ------------------------------------------------------------------ Resizable */

function PaneBodies() {
  return [
    <div key="list" style={pane}>
      <strong>Jobs</strong>
      {JOBS.slice(0, 5).map((job) => (
        <div key={job.id} style={{ display: "grid", gridTemplateColumns: "auto minmax(0, 1fr)", gap: "var(--basalt-space-2)" }}>
          <span>{job.id}</span>
          <span style={{ color: "var(--basalt-text-secondary)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{job.bike}</span>
        </div>
      ))}
    </div>,
    <div key="detail" style={pane}>
      <strong>J-2042 · Cargo bike, long tail</strong>
      <Text size="sm" tone="secondary">Ben Ito · Waiting on parts · due Dec 4</Text>
      <p style={{ margin: "var(--basalt-space-2) 0 0" }}>Rear disc rotor warped; the replacement is due Thursday. Chain stretched past 0.75, replaced. Front hub adjusted.</p>
    </div>,
  ];
}

function Panes({ state }: { state: string }) {
  const before = state.startsWith("before");
  const box = React.useRef<HTMLDivElement>(null);
  useForce(box, '[role="separator"]', state === "focus" ? "focus" : state === "grip-hover" ? "hover" : undefined);
  const [list, detail] = PaneBodies();
  return (
    <div ref={box} style={{ maxWidth: 960 }}>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        {before ? (
          <div style={{ display: "grid", gridTemplateColumns: "36% minmax(0, 1fr)" }}>{list}{detail}</div>
        ) : (
          <Resizable label="Resize the job list" defaultSize={36} min={24} max={60} valueText={(n) => `Job list ${n} percent`}>
            <ResizablePane>{list}</ResizablePane>
            <ResizablePane>{detail}</ResizablePane>
          </Resizable>
        )}
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ Carousel */

const SESSIONS = [
  { title: "Fix a flat at the roadside", when: "Sat, Dec 5, 10:00 AM", seats: "6 seats left" },
  { title: "Wheel truing", when: "Sun, Dec 6, 2:00 PM", seats: "2 seats left" },
  { title: "Brake bleed, hydraulic", when: "Tue, Dec 8, 6:30 PM", seats: "Full" },
  { title: "Fit your first bike", when: "Thu, Dec 10, 6:30 PM", seats: "4 seats left" },
  { title: "Winter storage", when: "Sat, Dec 12, 10:00 AM", seats: "8 seats left" },
  { title: "Chain and cassette care", when: "Sun, Dec 13, 2:00 PM", seats: "5 seats left" },
];

function Session({ s }: { s: (typeof SESSIONS)[number] }) {
  return (
    <Card style={{ height: "100%", display: "grid", gridTemplateRows: "auto 1fr auto" }}>
      <CardHeader>
        <CardTitle level={4}>{s.title}</CardTitle>
        <CardDescription>{s.when}</CardDescription>
      </CardHeader>
      <div />
      <CardFooter style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <Text size="sm" tone="secondary">{s.seats}</Text>
        <Button size="sm" disabled={s.seats === "Full"}>Book</Button>
      </CardFooter>
    </Card>
  );
}

function Slides({ state }: { state: string }) {
  const before = state.startsWith("before");
  const box = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    // "scrolled": one slide along, so both arrows are on and both edges fade.
    const track = box.current?.querySelector<HTMLElement>(".basalt-carousel-track");
    const first = track?.firstElementChild as HTMLElement | null;
    if (state === "scrolled" && track && first) track.scrollLeft = first.getBoundingClientRect().width + 16;
  }, [state]);
  useForce(box, ".basalt-carousel-arrows > :last-child", state === "focus" ? "focus" : undefined);
  if (before) {
    return (
      <div style={{ display: "grid", gap: "var(--basalt-space-3)", maxWidth: 1180 }}>
        <h3 style={{ margin: 0, fontSize: "var(--basalt-text-md-size)", lineHeight: "var(--basalt-text-md-line-height)" }}>Workshops this month</h3>
        <div style={{ display: "grid", gridAutoFlow: "column", gridAutoColumns: "minmax(260px, 1fr)", gap: "var(--basalt-space-4)", overflowX: "auto" }}>
          {SESSIONS.map((s) => <Session key={s.title} s={s} />)}
        </div>
      </div>
    );
  }
  return (
    <div ref={box} style={{ maxWidth: 1180 }}>
      <Carousel title="Workshops this month" previousLabel="Previous workshops" nextLabel="Next workshops" controlsLabel="Scroll the workshops">
        {SESSIONS.map((s) => <Session key={s.title} s={s} />)}
      </Carousel>
    </div>
  );
}

/* ------------------------------------------------------------------ Scroll Area */

const LOG = Array.from({ length: 18 }, (_, i) => ({ t: `9:${String(2 + i * 3).padStart(2, "0")} AM`, w: ["Checked in", "Quote sent", "Quote approved", "Parts ordered", "On the bench", "Test ride"][i % 6], j: JOBS[i % JOBS.length]!.id }));

function LogRows() {
  return LOG.map((l, i) => (
    <div key={i} style={{ display: "grid", gridTemplateColumns: "var(--basalt-space-16) minmax(0, 1fr) auto", gap: "var(--basalt-space-3)", paddingBlock: "var(--basalt-space-1-5)", fontSize: "var(--basalt-text-sm-size)", lineHeight: "var(--basalt-text-sm-line-height)" }}>
      <span style={{ color: "var(--basalt-text-secondary)", fontVariantNumeric: "tabular-nums" }}>{l.t}</span>
      <span>{l.w}</span>
      <span style={{ color: "var(--basalt-text-secondary)" }}>{l.j}</span>
    </div>
  ));
}

function Scrolling({ state }: { state: string }) {
  const before = state.startsWith("before");
  const box = React.useRef<HTMLDivElement>(null);
  React.useLayoutEffect(() => {
    const port = box.current?.querySelector<HTMLElement>(".basalt-scroll-area-port, [data-port]");
    if (port && state === "scrolled") port.scrollTop = 120;
  }, [state]);
  useForce(box, ".basalt-scroll-area-port", state === "focus" ? "focus" : undefined);
  return (
    <div ref={box} style={{ maxWidth: 480 }}>
      <Card style={{ padding: 0, overflow: "hidden" }}>
        <CardHeader divided><CardTitle level={4}>Today's log</CardTitle></CardHeader>
        {before ? (
          <div data-port="" tabIndex={0} role="region" aria-label="Today's log" style={{ maxHeight: 216, overflowY: "auto", padding: "var(--basalt-space-2) var(--basalt-space-4) var(--basalt-space-3)" }}><LogRows /></div>
        ) : (
          <ScrollArea aria-label="Today's log" style={{ maxHeight: 216 }}>
            <div style={{ padding: "var(--basalt-space-2) var(--basalt-space-4) var(--basalt-space-3)" }}><LogRows /></div>
          </ScrollArea>
        )}
      </Card>
    </div>
  );
}

export const ROUND_118: Round = {
  id: "118",
  title: "Look port O4: layout and data (Data Table, Resizable, Carousel, Scroll Area)",
  reviewed: false,
  summary:
    "The data table gains a Columns menu in the still table's form, a row-actions seat and a selection bar that takes the list band's row in place. Resizable is two panes and a handle: a 1px border-divider line with a grip of 3:1, 24 wide on a fine pointer and 44 on touch, keys and a press that steps. Carousel is a scroll-snap row with a count and the joined arrows. Scroll Area is the fade port made public. Before is Basalt as shipped.",
  steps: [
    {
      id: "data-table",
      name: "Data Table: the Columns menu, row actions and the selection bar",
      intro: "The list band and the still table, before and after. After: an outline Columns button, a 56 action seat with a ghost More button, and, while rows are selected, the selection bar in the band's own row ('2 selected', Print tags, a separator, Clear), so the table never moves. Owner hidden: its 144 goes to Bike, the remainder column; every other column keeps its width.",
      decisions: [
        "A column is hidden only by the reader's choice, never by width; the pinned Job, the select column and the action seat cannot be hidden; sort, filter, paging and loading move nothing (the owner's answer to question 2).",
        "The selection bar and the band's row share one cell, the hidden one inert, so the table stays where it is.",
        NOT_REVIEWED,
      ],
      tryIt: ["Select a row: the band's row becomes the selection bar and nothing under it moves.", "Press Clear: focus goes to the select-all box.", "Hide Owner from Columns."],
      states: ["before", "selected", "hidden", "columns", "actions@1440", "forced-colours", "more-contrast"],
      widths: [1440, 390],
      height: 620,
      touch: true,
      pages: true,
      demo: ({ state }) => <DataTable state={state} />,
    },
    {
      id: "resizable",
      name: "Resizable",
      intro: "Two panes and a handle. The line is 1px of border-divider; the grip is the level's plate with an inset border-input edge (3:1). The hit area is 24 wide on a fine pointer and 44 on touch. Under 720 the panes stack and there is no handle. Before: two fixed panes, as an app draws them today.",
      decisions: ["Rule 6: a resizable pane's handle joins the named vertical lines.", "The arrows move 2 (Shift 10), Home and End go to the limits; a press with no drag steps to the default, the maximum and the minimum and says the value (WCAG 2.5.7).", "The grip keeps its border-input edge under a hovering pointer (border-hover is dimmer); the line brightens to border-hover.", NOT_REVIEWED],
      tryIt: ["Drag the grip.", "Tab to it and use the arrows, Shift, Home and End.", "Press it without dragging, three times."],
      states: ["before", "grip-hover", "focus", "forced-colours", "more-contrast"],
      widths: [1440, 390],
      height: 360,
      touch: true,
      pages: true,
      demo: ({ state }) => <Panes state={state} />,
    },
    {
      id: "carousel",
      name: "Carousel",
      intro: "A native scroll-snap row: three across from 1024, two from 720, 84% of the track under it (size-carousel-peek). The head holds the title, the count ('1–3 of 6') and the joined secondary arrows from O2, each off at its end and still focusable. The edge that hides more fades. Before: a plain row that scrolls sideways.",
      decisions: ["No autoplay and no dots.", "An arrow scrolls by one slide, at once under reduced motion.", NOT_REVIEWED],
      tryIt: ["Press Next to the end.", "Scroll by touch or wheel: the count follows."],
      states: ["before", "scrolled", "focus", "forced-colours", "more-contrast"],
      widths: [1440, 390],
      height: 420,
      touch: true,
      pages: true,
      demo: ({ state }) => <Slides state={state} />,
    },
    {
      id: "scroll-area",
      name: "Scroll Area",
      intro: "The fade port made public: the content fades at each edge that hides more, the frame draws the ring while the port is a keyboard stop, and classic scrollbars are thin, border-input on a clear track. Before: a plain box that scrolls, cut at its edge.",
      decisions: ["The fade is off under more contrast, forced colours, reduced transparency, in print and with data-fades=\"off\", as shipped.", NOT_REVIEWED],
      tryIt: ["Scroll the log: the top edge fades once you leave it.", "Tab to the log: the ring is on the frame, never masked."],
      states: ["before", "scrolled", "focus", "more-contrast"],
      widths: [1440, 390],
      height: 400,
      touch: true,
      pages: true,
      demo: ({ state }) => <Scrolling state={state} />,
    },
  ],
};
