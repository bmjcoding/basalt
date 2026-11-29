// Round 107: the agent trace, PR 1, the rows (the agent-trace council: Neon and Opus drafted, Astra checked, Fable decided; .review/council/agent-trace/
// decision.md as revised after the final positions; DECISIONS 478, 482, 486). TraceList, TraceStep (four forms, nine states), TraceThought, TraceDiff and
// the six kind glyphs, on DisclosureRow's shared row shell and StageMark's shared face stack. The owner tried draft B; the pictures put the three glyphs that
// changed from B, and the colon, beside B's. Built by Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359). The data
// is synthetic.

import { ArrowsOutSimpleIcon } from "@phosphor-icons/react/dist/csr/ArrowsOutSimple";
import { BookOpenIcon } from "@phosphor-icons/react/dist/csr/BookOpen";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { FileTextIcon } from "@phosphor-icons/react/dist/csr/FileText";
import { NotePencilIcon } from "@phosphor-icons/react/dist/csr/NotePencil";
import { SidebarSimpleIcon } from "@phosphor-icons/react/dist/csr/SidebarSimple";
import * as React from "react";

import {
  Card,
  EditGlyph,
  Icon,
  SearchGlyph,
  StageMark,
  Stream,
  StreamMessage,
  Terminal,
  TraceDiff,
  TraceKindCommand,
  TraceKindRead,
  TraceKindSubtask,
  TraceKindThought,
  TraceKindTool,
  TraceKindWeb,
  TraceList,
  TraceStep,
  TraceThought,
} from "../../packages/react/src/index";
import type { Round } from "./rounds";

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const NOT_REVIEWED = "The implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const DECIDED = "Decided by the council (Neon and Opus drafted, Astra checked, Fable decided; agent-trace/decision.md, revised after the final positions); the owner tried draft B (DECISIONS 482).";

/** Fixed moments, so every frozen time reads the same in every picture. */
const T0 = Date.UTC(2026, 10, 29, 19, 41, 0);
const at = (s: number) => T0 + s * 1000;
/** A step that is still going: it started a few seconds before the page did. */
const running = () => Date.now() - 4200;

function Cell({ title, width, children }: { title: string; width?: number; children: React.ReactNode }) {
  return (
    <div style={{ minWidth: 0, width: width === undefined ? undefined : `min(100%, ${width}px)` }}>
      <p style={label}>{title}</p>
      {children}
    </div>
  );
}

const grid: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-8) var(--basalt-space-6)", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 360px), 1fr))", maxWidth: 1180 };

// ---- 1. The nine states ----

function NineStates() {
  const [now] = React.useState(running);
  return (
    <TraceList label="Nine states">
      <TraceStep state="idle" title="Check the rollback plan" />
      <TraceStep state="queued" title="Query the payments database" />
      <TraceStep state="running" title={<>Searching deploys for <code>checkout-api</code></>} icon={SearchGlyph} start={now} />
      <TraceStep state="retrying" word="Retrying, 2 of 3" title="Querying the error rate" icon={TraceKindCommand} start={now} carried={1300} since={at(2)} />
      <TraceStep title={<>Searched deploys for <code>checkout-api</code></>} icon={SearchGlyph} result="3 deploys" start={at(0)} end={at(1.3)} />
      <TraceStep title="Checked the alert rules" result="12 rules" start={at(1.3)} end={at(2)} />
      <TraceStep state="warning" title="Read the latency dashboard" icon={TraceKindWeb} result="Data 4 min old" start={at(2)} end={at(3.1)} />
      <TraceStep state="failed" title="Query the error rate" icon={TraceKindCommand} result="HTTP 503" start={at(3.1)} end={at(4.4)}>
        <p>The metrics service answered 503 Service Unavailable.</p>
        <Terminal title="Error-rate query" lines={[{ kind: "command", text: "metrics query 'rate(http_5xx[5m])' --service checkout-api" }, { kind: "error", text: "error: 503 Service Unavailable" }]} />
      </TraceStep>
      <TraceStep state="skipped" title="Page the on-call engineer" />
      <TraceStep state="canceled" word="Canceled by Dana" title={<>Scale <code>orders-db</code></>} start={at(4.4)} end={at(6)} />
    </TraceList>
  );
}

// ---- 2. The four forms, nested ----

function Forms({ openAll = true }: { openAll?: boolean }) {
  return (
    <TraceList label="Agent’s steps">
      <TraceStep title="Thought about which deploy to check" icon={TraceKindThought} start={at(0)} end={at(4.2)} defaultOpen={openAll}>
        <TraceThought>
          <p>The alert started at 7:38 PM. Two deploys of checkout-api landed in the hour before it, so the newer one is the first to check.</p>
          <p>If the error rate rose with that deploy, a rollback is the fastest fix.</p>
        </TraceThought>
      </TraceStep>
      <TraceStep title={<>Searched deploys for <code>checkout-api</code></>} icon={SearchGlyph} result="3 deploys" start={at(4.2)} end={at(5.5)}>
        <Terminal title="Deploy search" lines={[{ kind: "command", text: "deploys list --service checkout-api --since 1h" }, { kind: "output", text: "d-4812  7:31 PM  v2.41.0" }, { kind: "output", text: "d-4807  6:58 PM  v2.40.3" }, { kind: "output", text: "d-4799  6:40 PM  v2.40.2" }]} />
      </TraceStep>
      <TraceStep title="Ran the error-rate query" icon={TraceKindCommand} result="2 attempts" start={at(6.8)} end={at(8.1)} carried={1300} since={at(5.5)} />
      <TraceStep title={<>Checked <code>orders-db</code></>} icon={TraceKindSubtask} result="4 steps" start={at(8.1)} end={at(17.2)} defaultOpen={openAll}>
        <TraceList label="Steps checking orders-db">
          <TraceStep title={<>Read <code>pool.yaml</code></>} icon={TraceKindRead} result="42 lines" start={at(8.1)} end={at(8.4)}>
            <Terminal title="pool.yaml" lines={[{ kind: "command", text: "cat config/pool.yaml" }, { kind: "output", text: "max_connections: 80" }]} />
          </TraceStep>
          <TraceStep title="Fetched the Postgres connection limits" icon={TraceKindWeb} href="https://www.postgresql.org/docs/current/runtime-config-connection.html" target="_blank" start={at(8.4)} end={at(10.9)} />
          <TraceStep title={<>Edited <code>pool.yaml</code></>} icon={EditGlyph} result={<TraceDiff added={18} removed={4} />} start={at(10.9)} end={at(12.6)} onPress={() => {}} />
          <TraceStep title="Called the connection checker" icon={TraceKindTool} result="Pool healthy" start={at(12.6)} end={at(17.2)} />
        </TraceList>
      </TraceStep>
      <TraceStep title="Read the runbook, section 4: rolling back a deploy" icon={BookOpenIcon} href="#runbook-4" start={at(17.2)} end={at(18.0)} />
      <TraceStep title="Wrote the summary for the incident channel, with the deploy, the error rate before and after, and the rollback’s time" icon={EditGlyph} result="96 words" start={at(18.0)} end={at(19.4)} />
    </TraceList>
  );
}

function Specimen() {
  return (
    <div style={grid}>
      <Cell title="Nine states"><NineStates /></Cell>
      <Cell title="Four forms: a fold (open and closed), a link in the same tab and a new tab, an overlay opener, plain rows; a sub-task nested"><Forms /></Cell>
    </div>
  );
}

// ---- 3. Widths: the pane, the narrow form ----

function Widths() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-8)", alignItems: "start" }}>
      <Cell title="The pane, 386 wide: one line" width={386}><Forms /></Cell>
      <Cell title="320 wide: the facts under the sentence" width={320}><Forms /></Cell>
      <Cell title="290 wide (a StreamMessage at 390)" width={290}><Forms /></Cell>
    </div>
  );
}

function InStream() {
  return (
    <Stream label="Conversation" style={{ maxWidth: 720 }}>
      <StreamMessage author="Incident agent" time="7:41 PM">
        <Forms openAll={false} />
        <p style={{ margin: 0 }}>The 5xx rate rose with deploy d-4812 at 7:31 PM. Rolling back to v2.40.3 brought it from 6.2% to 0.1%.</p>
      </StreamMessage>
    </Stream>
  );
}

// ---- 4. Focus on the first row, the ring whole (fault 5) ----

function FirstFocused() {
  const root = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => { root.current?.querySelector(".basalt-trace-step .basalt-disclosure-row")?.setAttribute("data-wt-force", "focus"); });
  return (
    <div ref={root}>
      <Card style={{ padding: "var(--basalt-space-4)" }}>
        <Forms openAll />
      </Card>
    </div>
  );
}

// ---- 5. A long result wraps in its surface ----

function LongResult() {
  return (
    <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-8)", alignItems: "start" }}>
      {[480, 290].map((w) => (
        <Cell key={w} title={`In a card, ${w} wide`} width={w}>
          <Card style={{ padding: "var(--basalt-space-4)" }}>
            <TraceList label="Steps with a long result">
              <TraceStep title="Queried the error rate by region" icon={TraceKindCommand} result="us-east-1 6.2%, us-west-2 0.4%, eu-west-1 0.1%, ap-southeast-2 0.1%" start={at(0)} end={at(2.4)} />
              <TraceStep state="failed" title="Fetched the status page" icon={TraceKindWeb} result="ECONNRESET after 3 retries from the edge proxy" start={at(2.4)} end={at(9.9)} href="https://status.example.com" />
              <TraceStep title="Searched the logs" icon={SearchGlyph} result="1,284 lines" start={at(9.9)} end={at(11.2)} />
            </TraceList>
          </Card>
        </Cell>
      ))}
    </div>
  );
}

// ---- 6. What changed from draft B ----

/** Draft B's row as it drew it (the word with no colon), from Basalt's own classes, for the comparison only. */
function DraftBRow() {
  return (
    <ol className="basalt-trace-list" aria-label="Draft B's failed row">
      <li className="basalt-trace-step" data-state="failed" data-form="plain">
        <div className="basalt-disclosure" data-marked="" data-wrap="">
          <div className="basalt-disclosure-row">
            <span className="basalt-disclosure-mark"><StageMark state="failed" /></span>
            <span className="basalt-disclosure-title"><span className="basalt-trace-word" data-state="failed">Failed</span> Query the error rate</span>
            <span className="basalt-disclosure-meta"><span>HTTP 503</span></span>
            <span className="basalt-disclosure-chevron" aria-hidden="true" />
          </div>
        </div>
      </li>
    </ol>
  );
}

function Glyph({ icon, name }: { icon: React.ComponentProps<typeof Icon>["icon"]; name: string }) {
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: "var(--basalt-space-2)", color: "var(--basalt-text-secondary)" }}>
      <Icon icon={icon} size={16} /><Icon icon={icon} size={24} />
      <span style={{ fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-tertiary)" }}>{name}</span>
    </span>
  );
}

const th: React.CSSProperties = { textAlign: "start", padding: "var(--basalt-space-2) var(--basalt-space-4) var(--basalt-space-2) 0", fontSize: "var(--basalt-text-xs-size)", fontWeight: 500, color: "var(--basalt-text-secondary)" };
const td: React.CSSProperties = { padding: "var(--basalt-space-2) var(--basalt-space-4) var(--basalt-space-2) 0", verticalAlign: "middle", fontSize: "var(--basalt-text-sm-size)", color: "var(--basalt-text-secondary)" };

function Changes() {
  return (
    <div style={{ display: "grid", gap: "var(--basalt-space-8)", maxWidth: 880 }}>
      <table style={{ borderCollapse: "collapse" }}>
        <thead><tr><th style={th}>What</th><th style={th}>Draft B (what the owner tried)</th><th style={th}>Built (the decision)</th><th style={th}>Why</th></tr></thead>
        <tbody>
          <tr><td style={td}>Wrote a file</td><td style={td}><Glyph icon={NotePencilIcon} name="Phosphor NotePencil" /></td><td style={td}><Glyph icon={EditGlyph} name="core edit" /></td><td style={td}>A component never draws Phosphor’s version of a core glyph.</td></tr>
          <tr><td style={td}>Read a file</td><td style={td}><Glyph icon={FileTextIcon} name="Phosphor FileText" /></td><td style={td}><Glyph icon={FileIcon} name="Phosphor File (TraceKindRead)" /></td><td style={td}>The glyph Basalt’s file rows draw: one noun, one glyph.</td></tr>
          <tr><td style={td}>Opens a sheet or dialog</td><td style={td}><Glyph icon={SidebarSimpleIcon} name="Phosphor SidebarSimple" /></td><td style={td}><Glyph icon={ArrowsOutSimpleIcon} name="Phosphor ArrowsOutSimple" /></td><td style={td}>A side panel glyph misdescribes a dialog; Basalt already uses the arrows for “opens a viewer”.</td></tr>
        </tbody>
      </table>
      <div style={grid}>
        <Cell title="Draft B: the word, then the sentence"><DraftBRow /></Cell>
        <Cell title="Built: the word ends in a colon, seen and said">
          <TraceList label="The built failed row">
            <TraceStep state="failed" title="Query the error rate" icon={TraceKindCommand} result="HTTP 503" />
          </TraceList>
        </Cell>
      </div>
    </div>
  );
}

export const ROUND_107: Round = {
  id: "107",
  title: "The agent trace, PR 1: the rows",
  summary:
    "TraceList, TraceStep (a fold, a link, an overlay opener and a plain row, in all nine states), TraceThought, TraceDiff and six kind glyphs, built from the council's decision on DisclosureRow's row and StageMark's faces. A passed step shows its kind glyph; every other state draws its mark, and every state but running and passed draws its word and a colon. The turn's head and what opens by itself are PR 2.",
  reviewed: false,
  steps: [
    {
      id: "specimen",
      name: "The nine states and the four forms",
      intro: "Every row is DisclosureRow's: the 16px seat, the sentence at text-sm, the result and the time, and the end seat (the chevron, the right arrow, the new-tab arrow, the overlay's arrows, or nothing). A passed row's seat holds its kind; a passed row with no kind keeps the check.",
      decisions: [
        "A passed step shows its kind glyph (the owner's preference, DECISIONS 482; foundations amended): passed is told by the ring's leaving, the past tense and the stopped time, and said by the hidden word.",
        "Every other state draws its StageMark; every state but running and passed draws its word before the sentence, with a colon.",
        "Times end at one x down the list, nested rows too: the end seat is on every row.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Press a fold row: it opens to its output, thought or sub-task.", "Tab through: the plain rows are not tab stops."],
      states: ["more-contrast", "forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <Specimen />,
    },
    {
      id: "widths",
      name: "The pane at 386, and the narrow form at 320 and 290",
      intro: "From 340 of the trace's own width a row is one line. Under 340 the result and the time go under the sentence, a middle dot between them, and the end seat stays on the first line. A stacked row is 46 with a fine pointer (44 on touch); more lines grow it.",
      decisions: ["Container sizes are Basalt's only: one step, at 340 (size-breakpoint-container-sm).", DECIDED, NOT_REVIEWED],
      tryIt: ["Compare the 386 pane with the 320 box: the facts move under the sentence."],
      widths: [1440],
      pages: true,
      demo: () => <Widths />,
    },
    {
      id: "stream",
      name: "In a StreamMessage, above the answer",
      intro: "The trace and the answer are the message's blocks. At 390 the trace is about 290 wide, so it is the narrow form, every row at least 44 on touch.",
      decisions: ["The turn's head that folds these steps is PR 2; here the steps are the list on its own.", DECIDED, NOT_REVIEWED],
      tryIt: ["Open the sub-task at 390: its steps are indented 24, the ring of its first row whole."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <InStream />,
    },
    {
      id: "focus",
      name: "The first row focused, the ring whole",
      intro: "The control ring at +2 outside the row. A detail that holds a list keeps space-1-5 above and below it, and the panel reaches space-1-5 past it at the sides, so no ring is cut (draft B lost the first ring's top edge at 390).",
      decisions: [DECIDED, NOT_REVIEWED],
      tryIt: ["Tab to the first row, then into the sub-task."],
      states: ["forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <FirstFocused />,
    },
    {
      id: "long-result",
      name: "A long result wraps inside its surface",
      intro: "The meta takes at most half the row; a result longer than that wraps inside the row and never leaves the card.",
      decisions: [DECIDED, NOT_REVIEWED],
      tryIt: ["Narrow the window: the result wraps, the time stays at the row's end."],
      states: ["forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <LongResult />,
    },
    {
      id: "rtl",
      name: "Right to left, and the end seat's cues",
      intro: "Only a fold's chevron mirrors: the same-tab arrow points to the start, the new-tab and overlay arrows never mirror. Every cue sits centred in its seat and takes the row's ink (Neon's review of #210).",
      decisions: [DECIDED, NOT_REVIEWED],
      tryIt: ["Hover the link rows: the arrow lifts with the sentence."],
      widths: [1440],
      pages: true,
      demo: () => (
        <div style={grid}>
          <Cell title="Left to right"><Forms openAll={false} /></Cell>
          <div dir="rtl"><Cell title="Right to left"><Forms openAll={false} /></Cell></div>
        </div>
      ),
    },
    {
      id: "changes",
      name: "What changed from draft B",
      intro: "Three glyphs changed by the icon rules, and the drawn word gained its colon.",
      decisions: ["The owner tried draft B; these four differences are the decision's, from the icon rules and Astra's check.", DECIDED, NOT_REVIEWED],
      tryIt: ["Compare each pair at 16 and 24."],
      widths: [1440],
      pages: true,
      demo: () => <Changes />,
    },
  ],
};
