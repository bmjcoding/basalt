// Round 121: geometry and placement, PR 3, React (.review/council/geometry/decision.md §5 row 3, §1, §3 and the §7 revisions; DECISIONS 511 to 514, the
// owner's answers capped, side by side and closed). The wrap table's first line and its control rule; typed columns and the one remainder; the cap on a
// table with no text column and TableGroup's one width; the flat table's bleed in a Card; a status as a description list's label. "Before" is main's own
// stylesheet (6f7f281b, built by round121-before.mjs) drawn in place of this build's, with the fixture main's apps would write (untyped widths, the
// tables each on their own). Built by Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359). The data is synthetic.

import * as React from "react";

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  Checkbox,
  DataTableColumns,
  DataTableRowActions,
  DescriptionItem,
  DescriptionList,
  EditGlyph,
  Field,
  Input,
  MenuItem,
  Table,
  TableBody,
  TableCall,
  TableCell,
  TableContainer,
  TableGroup,
  TableHead,
  TableHeader,
  TableRow,
  TableRowHead,
  TrashGlyph,
  VisuallyHidden,
  shownColumns,
} from "../../packages/react/src/index";
import type { DataTableColumn, TableColumn } from "../../packages/react/src/index";
import type { Round } from "./rounds";

const isBefore = (state: string) => state.startsWith("before");
const NOT_REVIEWED = "Decided by the council (Neon and Opus drafted, Astra checked, Fable decided, revised on both final positions; DECISIONS 511, 512) and approved by the owner with his answers capped, side by side and closed (513, 514). The implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const stack: React.CSSProperties = { display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: "var(--basalt-space-6)", maxWidth: 1180, minWidth: 0 };
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const heading: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-sm-size)", lineHeight: "var(--basalt-text-sm-line-height)", fontWeight: 500, color: "var(--basalt-text-primary)" };

function Banner({ before }: { before: boolean }) {
  return <p style={{ ...label, fontWeight: 600, color: "var(--basalt-text-primary)" }}>{before ? "Before: main (6f7f281b), its own stylesheet" : "After: this branch"}</p>;
}

/* ------------------------------------------------------------------ The wrap table */

interface Bed { id: string; bed: string; care: string; state: "success" | "warning" | "neutral"; word: string }
const BEDS: Bed[] = [
  { id: "north", bed: "North bed", care: "Mulch before the frost.", state: "success", word: "Planted" },
  { id: "south", bed: "South bed", care: "Water every second evening until the seedlings show four leaves, then twice a week, more in a dry spell and less after rain, always at the roots and never on the leaves, which scorch in the afternoon sun.", state: "warning", word: "Dry" },
  { id: "east", bed: "East bed", care: "Turn the compost in and leave it.", state: "neutral", word: "Fallow" },
];

function Beds({ density }: { density: "default" | "compact" }) {
  return (
    <TableContainer label="Beds" density={density}>
      <Table columns={[{ type: "select" }, { type: "name" }, { type: "text" }, { type: "status" }, { type: "action" }]} pinned={2}>
        <TableHeader>
          <TableRow>
            <TableHead><Checkbox aria-label="Select every bed" /></TableHead>
            <TableHead>Bed</TableHead>
            <TableHead>Care</TableHead>
            <TableHead>State</TableHead>
            <TableHead><VisuallyHidden>Actions</VisuallyHidden></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {BEDS.map((bed) => (
            <TableRow key={bed.id}>
              <TableCell><Checkbox aria-label={`Select ${bed.bed}`} /></TableCell>
              <TableRowHead>{bed.bed}</TableRowHead>
              <TableCell wrap>{bed.care}</TableCell>
              <TableCell><Badge status={bed.state}>{bed.word}</Badge></TableCell>
              <TableCell>
                <DataTableRowActions label={`Actions for ${bed.bed}`}>
                  <MenuItem icon={EditGlyph}>Edit bed</MenuItem>
                  <MenuItem icon={TrashGlyph} danger>Clear bed…</MenuItem>
                </DataTableRowActions>
              </TableCell>
            </TableRow>
          ))}
          <TableRow>
            <TableCell><Checkbox aria-label="Select West bed" /></TableCell>
            <TableRowHead>West bed</TableRowHead>
            <TableCell wrap><TableCall call="Rest it" detail="Nothing until spring" /></TableCell>
            <TableCell><Badge status="neutral">Resting</Badge></TableCell>
            <TableCell />
          </TableRow>
        </TableBody>
      </Table>
    </TableContainer>
  );
}

const CROSSINGS = [
  ["Harbour to Point", "The late boat runs only while the light holds; in a swell above two metres it waits at the harbour wall until the harbour office calls it, and the timetable on the quay says so.", "17:40"],
  ["Point to Harbour", "Cars first.", "18:15"],
];

function Crossings({ density }: { density: "default" | "compact" }) {
  return (
    <TableContainer label="Crossings" density={density}>
      <Table columns={[{ type: "name" }, { type: "text" }, { type: "time" }, { type: "action", width: 112 }]} pinned={1}>
        <TableHeader>
          <TableRow><TableHead>Crossing</TableHead><TableHead>Note</TableHead><TableHead>Leaves</TableHead><TableHead><VisuallyHidden>Actions</VisuallyHidden></TableHead></TableRow>
        </TableHeader>
        <TableBody>
          {CROSSINGS.map(([name, note, time]) => (
            <TableRow key={name}><TableRowHead>{name}</TableRowHead><TableCell wrap>{note}</TableCell><TableCell>{time}</TableCell><TableCell><Button size="sm" variant="outline">Book</Button></TableCell></TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}

function Wrap({ state }: { state: string }) {
  const density = state.endsWith("compact") ? "compact" : "default";
  return (
    <div style={stack}>
      <Banner before={isBefore(state)} />
      <div><p style={heading}>A garden's beds: a checkbox, the name, the wrapping care note, an outlined badge and the 56 action seat</p><Beds density={density} /></div>
      <div><p style={heading}>A ferry's crossings: a text button's column, end-aligned and its button's width plus both insets</p><Crossings density={density} /></div>
    </div>
  );
}

/* ------------------------------------------------------------------ The totals tables */

const SHOPS = {
  week: [["Corner bakery", 412, 6], ["Market stall", 198, 2], ["Online", 1_204, 31], ["Café counter", 87, 0]],
  last: [["Corner bakery", 388, 4], ["Market stall", 221, 5], ["Online", 1_090, 27]],
} as const;

function Totals({ id, title, rows, columns }: { id: string; title: string; rows: readonly (readonly [string, number, number])[]; columns: TableColumn[] }) {
  return (
    <div>
      <p style={heading} id={`${id}-h`}>{title}</p>
      <TableContainer aria-labelledby={`${id}-h`}>
        <Table columns={columns} pinned={columns[0]?.type ? 1 : undefined}>
          <TableHeader><TableRow><TableHead>Shop</TableHead><TableHead numeric>Orders</TableHead><TableHead numeric>Returns</TableHead></TableRow></TableHeader>
          <TableBody>
            {rows.map(([shop, orders, returns]) => (
              <TableRow key={shop}><TableRowHead>{shop}</TableRowHead><TableCell numeric>{orders.toLocaleString("en-US")}</TableCell><TableCell numeric>{returns}</TableCell></TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}

function TotalsPair({ state }: { state: string }) {
  const before = isBefore(state);
  // Main's form: the name the remainder, the numbers a width the app chose. This branch's: typed columns in one group.
  const columns: TableColumn[] = before ? [{}, { width: 112 }, { width: 112 }] : [{ type: "name" }, { type: "number" }, { type: "number" }];
  const pair = <><Totals id="week" title="Orders this week" rows={SHOPS.week} columns={columns} /><Totals id="last" title="Orders last week" rows={SHOPS.last} columns={columns} /></>;
  return (
    <div style={stack}>
      <Banner before={before} />
      {before ? <div style={{ display: "grid", gap: "var(--basalt-space-4)" }}>{pair}</div> : <TableGroup>{pair}</TableGroup>}
    </div>
  );
}

/* ------------------------------------------------------------------ The remainder */

const LOANS = [
  ["The Left Hand of Darkness", "Returned with a torn jacket; the desk logged it.", "On loan", "Dec 2", 3],
  ["A Wizard of Earthsea", "Held for a reader.", "Held", "Dec 9", 1],
  ["The Dispossessed", "Renewed twice; a third renewal needs the desk.", "On loan", "Dec 12", 2],
];
const LOAN_COLUMNS: DataTableColumn[] = [
  { id: "title", type: "name" },
  { id: "note", type: "text", label: "Note", hideable: true },
  { id: "state", type: "status", label: "State", hideable: true },
  { id: "due", type: "date", label: "Due", hideable: true },
  { id: "renewals", type: "number", label: "Renewals", hideable: true },
];

function Remainder({ state }: { state: string }) {
  const [hidden, setHidden] = React.useState<string[]>(state === "hidden" ? ["note"] : []);
  const shown = shownColumns(LOAN_COLUMNS, hidden);
  return (
    <div style={stack}>
      <div style={{ display: "flex", justifyContent: "flex-end" }}><DataTableColumns columns={LOAN_COLUMNS} hidden={hidden} onHiddenChange={setHidden} note="Title always shows." /></div>
      <TableContainer label="Loans">
        <Table columns={shown.columns} pinned={1}>
          <TableHeader>
            <TableRow>
              <TableHead>Title</TableHead>
              {shown.shows("note") ? <TableHead>Note</TableHead> : null}
              {shown.shows("state") ? <TableHead>State</TableHead> : null}
              {shown.shows("due") ? <TableHead>Due</TableHead> : null}
              {shown.shows("renewals") ? <TableHead numeric>Renewals</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {LOANS.map(([title, note, loan, due, renewals]) => (
              <TableRow key={title as string}>
                <TableRowHead>{title}</TableRowHead>
                {shown.shows("note") ? <TableCell wrap>{note}</TableCell> : null}
                {shown.shows("state") ? <TableCell><Badge variant="plain" status={loan === "Held" ? "pending" : "success"}>{loan}</Badge></TableCell> : null}
                {shown.shows("due") ? <TableCell>{due}</TableCell> : null}
                {shown.shows("renewals") ? <TableCell numeric>{renewals}</TableCell> : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </TableContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ The card */

const RUNS = [["build-0141", "Nov 29, 04:10", "success", "Done", "5m 12s"], ["build-0140", "Nov 28, 04:10", "danger", "Failed", "1m 03s"], ["build-0139", "Nov 27, 04:10", "success", "Done", "4m 58s"]] as const;

function CardWithTable({ state }: { state: string }) {
  const before = isBefore(state);
  return (
    <div style={stack}>
      <Banner before={before} />
      <Card style={{ maxWidth: 640 }}>
        <CardHeader>
          <CardTitle>Nightly report</CardTitle>
          <CardDescription>Rebuilds the review page each morning.</CardDescription>
        </CardHeader>
        <CardContent>
          <div style={{ display: "grid", gap: "var(--basalt-space-4)" }}>
            <Field label="Name"><Input defaultValue="Nightly report" /></Field>
            <Field label="Runs at" description="In this computer's time zone."><Input defaultValue="4:10 AM" /></Field>
            <TableContainer flat label="Recent runs">
              <Table pinned={before ? undefined : 1} columns={before ? [{}, { width: 128 }, { width: 112 }, { width: 96 }] : [{ type: "name" }, { type: "date", width: 144 }, { type: "status" }, { type: "number" }]}>
                <TableHeader><TableRow><TableHead>Run</TableHead><TableHead>Started</TableHead><TableHead>Result</TableHead><TableHead numeric>Took</TableHead></TableRow></TableHeader>
                <TableBody>
                  {RUNS.map(([run, started, status, word, took]) => (
                    <TableRow key={run}><TableRowHead>{run}</TableRowHead><TableCell>{started}</TableCell><TableCell><Badge variant="plain" status={status}>{word}</Badge></TableCell><TableCell numeric>{took}</TableCell></TableRow>
                  ))}
                </TableBody>
              </Table>
            </TableContainer>
          </div>
        </CardContent>
        <CardFooter><Button variant="outline">Cancel</Button><Button variant="primary">Save</Button></CardFooter>
      </Card>
    </div>
  );
}

/* ------------------------------------------------------------------ A status as a label */

function StatusLabels({ state }: { state: string }) {
  return (
    <div style={{ ...stack, maxWidth: 720 }}>
      <Banner before={isBefore(state)} />
      <p style={heading}>The steps, by when</p>
      <DescriptionList aria-label="Steps by when">
        <DescriptionItem term="Next" status="pending">A run for Nov 29 gives this page's numbers</DescriptionItem>
        <DescriptionItem term="After 1" status="neutral">Close the lid at night; the page is new by morning</DescriptionItem>
        <DescriptionItem term="With the review tool, once it ships" status="neutral">Tokens tied to a pull request go from 17% to nearly all</DescriptionItem>
        <DescriptionItem term="Last" status="neutral">A week of proposals you accept or reject here</DescriptionItem>
      </DescriptionList>
      <p style={heading}>The report</p>
      <DescriptionList aria-label="The report">
        <DescriptionItem term="Window">Nov 16 to Nov 29</DescriptionItem>
        <DescriptionItem term="Rebuilds at">4:10 AM, in this computer's time zone</DescriptionItem>
      </DescriptionList>
    </div>
  );
}

export const ROUND_121: Round = {
  id: "121",
  title: "Geometry, PR 3: React's tables, the card's flat table and the status label",
  reviewed: false,
  summary:
    "The third of four geometry PRs (DECISIONS 511 to 514). In a table with a wrap column every body cell is padded like the wrap cell and sits on the first line; a badge, a button or a checkbox is centred on that line and never grows a one-line row. Columns take a type, which sets the default width; the text column is the one remainder, else the name. A table with no text column is capped at its fixed columns plus 320 for the name, and TableGroup gives tables one width under one cap and lines up the columns of tables of one shape, side by side from 1024. A flat table in a Card runs its bands to the card's rim, its first words under the card's title. A description list's label can be a status, its mark on the first line. Every before is main's own stylesheet.",
  steps: [
    {
      id: "wrap",
      name: "The wrap table: every cell on the first line, a badge, a button and a checkbox centred on it",
      intro: "Before, a grown row centred its short cells; now they sit on the first line, 20 from the top at 40 (16 compact, 22 on touch). A one-line row does not move. A TableCall in a wrap table takes the row's padding: 60 at 40, 52 compact, 64 on touch.",
      decisions: [
        "A wrap table is a table with a wrap column. Every body cell, a TableCall cell and a flat table's cells included, is padded (row − 18) / 2 above and below and aligns to the top.",
        "A box taller or shorter than the 18 line (the 22 badge, a 28 button, a 16 checkbox) is centred on the first line and overhangs it, as PanelRow's actions do; at 44 on touch a 44 control fills the floor.",
        "The action column: one icon button is the 56 seat with no inset, its button centred; a text button's column is the button's width plus both insets, end-aligned.",
        NOT_REVIEWED,
      ],
      tryIt: ["Compare the South bed's badge, checkbox and More button with the North bed's: one line, one height from the top."],
      states: ["before", "compact", "before-compact"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 720,
      demo: ({ state }) => <Wrap state={state} />,
    },
    {
      id: "totals",
      name: "Two totals tables: capped, one group, side by side from 1024",
      intro: "Two tables with no text column (the owner's two totals tables, in a shop's data). Before, each took the row and its numbers sat about 700px from their names. Now each is at most its fixed columns plus 320 for the name, on the start edge; the group gives both one width and the same column edges, and they sit side by side from 1024.",
      decisions: [
        "The owner's answer 1(a), capped (DECISIONS 513). The name is still the remainder; the cap goes by the columns a table declares.",
        "A table group: one width under one cap, the widest table's, never wider than the group. Tables of one shape (name, number, number) share each column's width; tables of other shapes share only the slots given one name.",
        "Under 1024, and when two do not fit, they stack space-4 apart.",
        NOT_REVIEWED,
      ],
      tryIt: ["Narrow the window under 1024: the tables stack, one width."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 560,
      demo: ({ state }) => <TotalsPair state={state} />,
    },
    {
      id: "remainder",
      name: "The one remainder, and the text column hidden",
      intro: "A typed table: the note is the text column and takes the rest; the name is 160, the status and the date 128, the number 112. Hidden from the Columns menu, the note gives the rest to the name and every other column keeps its width; the table keeps its row.",
      decisions: [
        "The remainder is the text column while it shows, else the name (C5: text at first, the name while hidden, the text again once restored).",
        "A table that declares a text column keeps its full row when the reader hides it: the cap goes by declared columns.",
        "New API, nothing shipped moves: an untyped table lays out as before.",
        NOT_REVIEWED,
      ],
      tryIt: ["Open Columns and hide Note, then show it again: no other column moves."],
      states: ["hidden"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 440,
      demo: ({ state }) => <Remainder key={state} state={state} />,
    },
    {
      id: "card",
      name: "A card holding a form and a flat table: one content edge",
      intro: "Before, the table's words stood 16 inside the card's 20 (37 from the rim against the title's 21). Now the flat table's bands, dividers and washes run to the card's rim and its first and last cells take the card's 20, so its first words stand under the title.",
      decisions: [
        "The content edge is the rim plus the container's inset: 16 in a framed table, a panel list, a callout and a code block, 20 in a card, published as --basalt-content-inset.",
        "A sortable header pads its button instead of its cell; the select seat stands on the rim as in a framed table; the 56 action seat keeps no inset.",
        "A flat table is not capped: the card is its box.",
        NOT_REVIEWED,
      ],
      tryIt: ["Hover a run: the wash reaches both rims."],
      states: ["before", "more-contrast", "before-more-contrast", "forced-colours", "before-forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 720,
      demo: ({ state }) => <CardWithTable state={state} />,
    },
    {
      id: "status",
      name: "A status as a description list's label, on the list's one value edge",
      intro: "A status board is a description list whose labels are statuses. The label's mark is the shipped status mark, kept on its first line; a long label wraps inside the 160 column, and the values start at 176 as in any list.",
      decisions: [
        "DescriptionItem status: the term is drawn as a plain Badge with that status; a status before a value is never a run of words joined by a space.",
        "Before, the same badge would not wrap: a long status label ran past its column into the value.",
        NOT_REVIEWED,
      ],
      tryIt: ["Compare the board's values with the report's: one edge."],
      states: ["before", "forced-colours", "before-forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 520,
      demo: ({ state }) => <StatusLabels state={state} />,
    },
  ],
};
