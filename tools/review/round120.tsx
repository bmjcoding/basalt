// Round 120: the trace as an event stream (the event-trace council: Opus drafted, Fable decided; .review/council/event-trace/decision.md; the owner picked
// shape A, minutes, newest first now, windowing and one name, DECISIONS 507; the build, DECISIONS 508). INC-2291's events in a root `TraceList time="clock"`:
// facts with their kind glyphs, stateful events with their marks and lengths, a day rule, the stream at 1440, 480, 420 and 390, newest first with its
// waiting count, "Earlier events" holding the reader's place, a fact with no icon, the stamp, and the three differences from the prototype's pane A beside
// it. Built by Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359). Synthetic data only.

import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { BellRingingIcon } from "@phosphor-icons/react/dist/csr/BellRinging";
import { ChartLineIcon } from "@phosphor-icons/react/dist/csr/ChartLine";
import { CloudArrowUpIcon } from "@phosphor-icons/react/dist/csr/CloudArrowUp";
import { DeviceMobileIcon } from "@phosphor-icons/react/dist/csr/DeviceMobile";
import { FlagCheckeredIcon } from "@phosphor-icons/react/dist/csr/FlagCheckered";
import { FunnelSimpleIcon } from "@phosphor-icons/react/dist/csr/FunnelSimple";
import { GitCommitIcon } from "@phosphor-icons/react/dist/csr/GitCommit";
import { HeartbeatIcon } from "@phosphor-icons/react/dist/csr/Heartbeat";
import { NoteIcon } from "@phosphor-icons/react/dist/csr/Note";
import { WebhooksLogoIcon } from "@phosphor-icons/react/dist/csr/WebhooksLogo";
import * as React from "react";

import { Button, CodeBlock, EditGlyph, EventLogRule, RunTimer, Terminal, TraceDiff, TraceList, TraceStep, formatClock } from "../../packages/react/src/index";
import type { IconComponent, StageState, TerminalLine } from "../../packages/react/src/index";
import { isShot } from "./round108";
import type { Round } from "./rounds";

declare global { interface Window { __BASALT_READY__?: Promise<unknown> } }

const NOT_REVIEWED = "The implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const DECIDED = "Decided by the council (Opus drafted, Fable decided; event-trace/decision.md); the owner picked shape A, minutes, newest first now, windowing and one name (DECISIONS 507).";

const TZ = "America/Chicago";
/** A moment of the incident, in Chicago's afternoon on Nov 29, 2026 (CST is UTC-6). */
const at = (h: number, m: number, s = 0) => Date.UTC(2026, 10, 29, h + 6, m, s);
const atDay = (day: number, h: number, m: number, s = 0) => Date.UTC(2026, 10, day, h + 6, m, s);

const ALERT = `{
  "alert": "checkout-api 5xx rate",
  "status": "firing",
  "value": 0.058,
  "threshold": 0.05,
  "labels": { "service": "checkout-api", "region": "us-east-1", "severity": "page" }
}`;
const WEBHOOK = `{
  "event": "incident.updated",
  "incident": "INC-2291",
  "status": "monitoring",
  "response": 200
}`;
const POOL_DIFF = `--- a/config/pool.yaml
+++ b/config/pool.yaml
 pool:
-  max_connections: 10
+  max_connections: 50`;
const DEPLOY_LOG: TerminalLine[] = [
  { kind: "command", text: "deploy apply checkout-api@4807 --region us-east-1" },
  { kind: "output", text: "rollout: 6 of 12 pods ready" },
  { kind: "error", text: "error: health check timed out after 30s on pod checkout-api-7f9c" },
];

/** Where the incident is: "end" (resolved), "failed" (the deploy has just failed, its output open), "running" (the canary draining). */
type Pose = "end" | "failed" | "running";

interface Ev { key: string; icon?: IconComponent; title: React.ReactNode; state?: StageState | "none"; word?: string; result?: React.ReactNode; at: number; start?: number; end?: number; carried?: number; since?: number; href?: string; detail?: React.ReactNode; steps?: Ev[]; open?: boolean }

/** A running row's start, so its length reads `elapsed` now and ticks on. */
const ago = (elapsed: number) => Date.now() - elapsed;

function rollbackSteps(pose: Pose): Ev[] {
  if (pose === "running") return [{ key: "drain", icon: FunnelSimpleIcon, title: "Draining the canary", state: "running", at: at(14, 6, 36), start: ago(8_000) }];
  const drain: Ev = { key: "drain", icon: FunnelSimpleIcon, title: "Drained the canary", state: "success", result: "0 requests left", at: at(14, 6, 36), start: at(14, 6, 36), end: at(14, 7, 16) };
  if (pose === "failed") {
    return [drain, { key: "deploy", icon: CloudArrowUpIcon, title: "Deploy 4807 to us-east-1", state: "failed", result: "health check timed out", at: at(14, 7, 20), start: at(14, 7, 20), end: at(14, 8, 4), open: true, detail: <Terminal title="Deploy log" lines={DEPLOY_LOG} /> }];
  }
  return [
    drain,
    { key: "deploy", icon: CloudArrowUpIcon, title: "Deployed 4807 to us-east-1", state: "success", result: "2 attempts", at: at(14, 7, 20), start: at(14, 8, 24), end: at(14, 9, 16), carried: 44_000, since: at(14, 7, 20), detail: <Terminal title="Deploy log" lines={DEPLOY_LOG} /> },
    { key: "pool", icon: EditGlyph, title: "Restored the pool to 50 connections", state: "success", result: <TraceDiff added={1} removed={1} />, at: at(14, 9, 20), start: at(14, 9, 20), end: at(14, 9, 48), detail: <CodeBlock code={POOL_DIFF} language="diff" title="config/pool.yaml" wrap /> },
    { key: "health", icon: HeartbeatIcon, title: "Checked health on 12 pods", state: "success", result: "12 of 12 healthy", at: at(14, 10, 4), start: at(14, 10, 4), end: at(14, 10, 40) },
  ];
}

/** INC-2291's events at a pose, oldest first. Most are facts; the page, the rollback and its steps have states. */
function incident(pose: Pose): Ev[] {
  const out: Ev[] = [
    { key: "alert", icon: BellRingingIcon, title: "Alert fired: checkout-api 5xx above 5%", result: "5.8%", at: at(14, 4, 12), detail: <CodeBlock code={ALERT} language="json" title="Alert payload" wrap /> },
    { key: "page", icon: DeviceMobileIcon, title: "Paged Dana Ortiz, on call, who acknowledged", state: "success", at: at(14, 4, 44), start: at(14, 4, 44), end: at(14, 6, 16) },
    { key: "note", icon: NoteIcon, title: "Dana Ortiz noted: “Rolling back 4812. Its pool cut from 50 to 10 matches the start.”", at: at(14, 6, 20) },
  ];
  const ended = pose === "end";
  out.push({
    key: "rollback", icon: ArrowCounterClockwiseIcon, title: ended ? "Rolled back deploy 4812 to 4807" : "Rolling back deploy 4812 to 4807", state: ended ? "success" : "running",
    result: ended ? "4 steps, 1 retried" : undefined, at: at(14, 6, 28), start: ended ? at(14, 6, 28) : ago(pose === "running" ? 28_000 : 96_000), end: ended ? at(14, 10, 44) : undefined, steps: rollbackSteps(pose),
  });
  if (!ended) return out;
  out.push(
    { key: "webhook", icon: WebhooksLogoIcon, title: "Webhook delivered: status page set to Monitoring", result: "HTTP 200", at: at(14, 10, 52), detail: <CodeBlock code={WEBHOOK} language="json" title="Webhook body" wrap /> },
    { key: "metric", icon: ChartLineIcon, title: "Error rate fell below 1%", result: "0.3%", at: at(14, 11, 28) },
    { key: "resolved", icon: FlagCheckeredIcon, title: "Dana Ortiz resolved INC-2291", result: "open 8 min 12 s", at: at(14, 12, 24), href: "#r120-review" },
  );
  return out;
}

function Step({ ev, newest }: { ev: Ev; newest?: boolean }) {
  const steps = ev.steps ? (newest ? [...ev.steps].reverse() : ev.steps) : undefined;
  return (
    <TraceStep
      title={ev.title} state={ev.state} word={ev.word} icon={ev.icon} result={ev.result} at={ev.at}
      start={ev.state && ev.state !== "none" ? ev.start : undefined} end={ev.end} carried={ev.carried} since={ev.since} href={ev.href}
      defaultOpen={ev.open}
    >
      {steps ? <TraceList label="Steps: rolling back deploy 4812">{steps.map((s) => <Step key={s.key} ev={s} newest={newest} />)}</TraceList> : ev.detail}
    </TraceStep>
  );
}

const ROOM_CSS = `.r120-panes { display: flex; flex-wrap: wrap; gap: var(--basalt-space-6); align-items: flex-start; }
.r120-pane { display: grid; gap: var(--basalt-space-2); }
.r120-label { margin: 0; color: var(--basalt-text-secondary); font-size: var(--basalt-text-xs-size); line-height: var(--basalt-text-xs-line-height); }
.r120-room { position: relative; display: grid; border: var(--basalt-size-hairline) solid var(--basalt-border-hairline); border-radius: var(--basalt-radius-xl); background: var(--basalt-surface-raised); overflow: hidden; }
.r120-head { display: flex; justify-content: space-between; gap: var(--basalt-space-2); padding: var(--basalt-space-3) var(--basalt-space-4); border-bottom: var(--basalt-size-hairline) solid var(--basalt-border-divider); font-size: var(--basalt-text-sm-size); line-height: var(--basalt-text-sm-line-height); }
.r120-head > span { color: var(--basalt-text-secondary); }
.r120-port { box-sizing: content-box; overflow-y: auto; padding: var(--basalt-space-3) var(--basalt-space-4); }
.r120-earlier { display: flex; margin-bottom: var(--basalt-space-2); }
#r120-reading > .basalt-disclosure > .basalt-disclosure-row { outline: var(--basalt-size-hairline) dashed var(--basalt-text-tertiary); outline-offset: var(--basalt-space-0-5); }
.r120-stack { display: grid; gap: var(--basalt-space-6); }
.r120-pair { display: flex; flex-wrap: wrap; gap: var(--basalt-space-6); align-items: flex-start; }
@media (width < 720px) { .r120-port { padding: var(--basalt-space-3); } .r120-room { border-radius: var(--basalt-radius-lg); } }`;

/** A room: a framed port of a set content width (the stream's own width), or the page's width when none is given. */
function Room({ title, width, height = 560, port, children }: { title: string; width?: number; height?: number; port?: React.Ref<HTMLDivElement>; children: React.ReactNode }) {
  return (
    <section className="r120-room" style={width ? { width: width + 32 + 2 } : undefined} aria-label={title}>
      <div className="r120-head"><strong>{title}</strong><span>{width ? `${width} wide` : "Synthetic data"}</span></div>
      <div className="r120-port" ref={port} style={{ height, ...(width ? { width } : null) }}>{children}</div>
    </section>
  );
}

function Stream({ pose = "end", time = "clock", label = "INC-2291 events" }: { pose?: Pose; time?: "clock" | "stamp"; label?: string }) {
  return (
    <TraceList label={label} time={time} timeZone={TZ} timeScale="minutes">
      <EventLogRule key="day">Nov 29</EventLogRule>
      {incident(pose).map((ev) => <Step key={ev.key} ev={ev} />)}
    </TraceList>
  );
}

/** Resolves the shot's wait once the page has settled. */
function useReady(ms = 900) {
  const ready = React.useRef<((value?: unknown) => void) | null>(null);
  if (isShot() && !ready.current && typeof window !== "undefined") window.__BASALT_READY__ = new Promise((resolve) => { ready.current = resolve; });
  return () => window.setTimeout(() => ready.current?.(), ms);
}

// ---- 1. the reference stream, at the page's width (1440 and 390) ----
function Reference({ state }: { state: string }) {
  const pose: Pose = state.startsWith("failed") ? "failed" : state.startsWith("running") ? "running" : "end";
  return (
    <div>
      <style>{ROOM_CSS}</style>
      <Room title="INC-2291 · checkout-api 5xx"><Stream pose={pose} /></Room>
    </div>
  );
}

// ---- 2. the same stream in panes of 480, 420 and 390 of its own width ----
function Panes({ state }: { state: string }) {
  const pose: Pose = state.startsWith("failed") ? "failed" : state.startsWith("running") ? "running" : "end";
  return (
    <div className="r120-panes">
      <style>{ROOM_CSS}</style>
      {[480, 420, 390].map((w) => (
        <div className="r120-pane" key={w}>
          <p className="r120-label">{w >= 480 ? "From 480: one line" : "Under 480: the clock, the result, the length under the sentence"}</p>
          <Room title="INC-2291" width={w}><Stream pose={pose} /></Room>
        </div>
      ))}
    </div>
  );
}

// ---- 3. newest first: three events arrive while the reader is scrolled down, then the reader presses the count ----
function Newest({ state }: { state: string }) {
  const port = React.useRef<HTMLDivElement>(null);
  // The rollback opened by the reader, so the port has somewhere to scroll.
  const all = incident("end").reverse().map((ev) => (ev.key === "rollback" ? { ...ev, open: true } : ev));
  const [shown, setShown] = React.useState(() => all.slice(3));
  const done = useReady(1_100);
  const phase = state.replace(/-(more-contrast|forced-colours)$/, "");
  React.useEffect(() => {
    if (phase === "default") { done(); return; }
    // The reader scrolls down, then the three newest events arrive above them.
    port.current?.scrollTo({ top: 120, behavior: "instant" });
    const arrive = window.setTimeout(() => setShown(all), 400);
    const press = phase === "released" ? window.setTimeout(() => port.current?.closest(".r120-room")?.querySelector<HTMLElement>(".basalt-event-feed-dock .basalt-back-to-top")?.click(), 900) : undefined;
    done();
    return () => { window.clearTimeout(arrive); if (press) window.clearTimeout(press); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div>
      <style>{ROOM_CSS}</style>
      <Room title="INC-2291 · newest first" height={180} port={port}>
        <TraceList label="INC-2291 events" time="clock" timeZone={TZ} timeScale="minutes" order="newest">
          <EventLogRule key="day">Nov 29</EventLogRule>
          {shown.map((ev) => <Step key={ev.key} ev={ev} newest />)}
        </TraceList>
      </Room>
    </div>
  );
}

// ---- 4. "Earlier events": the day before loads above the reader, who keeps their place ----
const EARLIER: Ev[] = [
  { key: "e-commit", icon: GitCommitIcon, title: "Merged “Cut the checkout pool to 10” into main", at: atDay(28, 16, 40) },
  { key: "e-build", icon: CloudArrowUpIcon, title: "Built checkout-api 4812", state: "success", result: "214 tests", at: atDay(28, 16, 44), start: atDay(28, 16, 44), end: atDay(28, 16, 52, 30) },
  { key: "e-deploy", icon: CloudArrowUpIcon, title: "Deployed 4812 to us-east-1", state: "success", at: atDay(28, 17, 2), start: atDay(28, 17, 2), end: atDay(28, 17, 6, 10) },
  { key: "e-note", icon: NoteIcon, title: "Lee Park noted: “Pool change is live; watching latency.”", at: atDay(28, 17, 9) },
];
function Earlier({ state }: { state: string }) {
  const port = React.useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const done = useReady(1_200);
  const after = state.startsWith("after");
  React.useEffect(() => {
    // The reader scrolls to the rollback, then (after) the day before loads above them.
    const el = port.current;
    const row = el?.querySelector<HTMLElement>("#r120-reading");
    if (el && row) el.scrollTop += row.getBoundingClientRect().top - el.getBoundingClientRect().top - 24;
    if (after) window.setTimeout(() => setLoaded(true), 400);
    done();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const rows = incident("end");
  return (
    <div>
      <style>{ROOM_CSS}</style>
      <p className="r120-label">The dashed box marks the reader's row for this picture; it is the review page's, not Basalt's.</p>
      <Room title="INC-2291 · a window of the stream" height={240} port={port}>
        {loaded ? null : (
          <div className="r120-earlier">
            <Button variant="secondary" size="sm" loading={loading} onClick={() => { setLoading(true); window.setTimeout(() => { setLoaded(true); setLoading(false); }, 600); }}>Earlier events</Button>
          </div>
        )}
        <TraceList label="INC-2291 events" time="clock" timeZone={TZ} timeScale="minutes">
          {loaded ? [<EventLogRule key="d28">Nov 28</EventLogRule>, ...EARLIER.map((ev) => <Step key={ev.key} ev={ev} />)] : null}
          <EventLogRule key="d29">Nov 29</EventLogRule>
          {rows.map((ev) => (ev.key === "rollback" ? <ReadingStep key={ev.key} ev={ev} /> : <Step key={ev.key} ev={ev} />))}
        </TraceList>
      </Room>
    </div>
  );
}
/** The row the reader is on, given an id so the picture can mark it (the mark is the review page's, not Basalt's). */
function ReadingStep({ ev }: { ev: Ev }) {
  return <TraceStep id="r120-reading" defaultOpen title={ev.title} state={ev.state} icon={ev.icon} result={ev.result} at={ev.at} start={ev.start} end={ev.end}><TraceList label="Steps: rolling back deploy 4812">{ev.steps!.map((s) => <Step key={s.key} ev={s} />)}</TraceList></TraceStep>;
}

// ---- 5. a fact with no icon beside one with; 6. the stamp ----
function Facts() {
  return (
    <div className="r120-pair">
      <style>{ROOM_CSS}</style>
      <div className="r120-pane">
        <p className="r120-label">With a kind glyph, and without one (the seat is kept and empty; development warns)</p>
        <Room title="Facts" width={420} height={170}>
          <TraceList label="Facts" time="clock" timeZone={TZ}>
            <TraceStep key="a" icon={NoteIcon} title="Dana Ortiz noted: “Watching checkout.”" at={at(14, 6, 20)} />
            <TraceStep key="b" title="Dana Ortiz noted: “Still watching.”" at={at(14, 7, 2)} />
            <TraceStep key="c" icon={CloudArrowUpIcon} state="success" title="Deployed 4807 to us-east-1" at={at(14, 7, 20)} start={at(14, 7, 20)} end={at(14, 8, 4)} />
          </TraceList>
        </Room>
      </div>
      <div className="r120-pane">
        <p className="r120-label">time="stamp": to the second, 24-hour</p>
        <Room title="INC-2291" width={480} height={360}><Stream time="stamp" /></Room>
      </div>
    </div>
  );
}

// ---- 7. the three differences from the prototype's pane A, each beside it ----
// Pane A as the owner tried it: the shipped trace with nothing added. The clock is written through RunTimer's `format` on a zero-length run, the length
// into `result`, and every row is a passed step (heard "Done:"). Ported from the prototype's shapes.tsx, on this round's data.
const clockText = (t: number) => formatClock(t, { timeZone: TZ }).text;
const stampText12 = (t: number) => new Intl.DateTimeFormat("en-US", { timeZone: TZ, hour: "numeric", minute: "2-digit", second: "2-digit" }).format(t);
function PaneA({ pose = "end", seconds = false }: { pose?: Pose; seconds?: boolean }) {
  const write = (t: number) => () => (seconds ? stampText12(t) : clockText(t));
  const step = (ev: Ev): React.ReactNode => {
    const length = ev.start !== undefined && ev.state && ev.state !== "none" ? <RunTimer start={ev.start} end={ev.end} carried={ev.carried} since={ev.since} whenHeld="hidden" /> : null;
    const result = ev.result || length ? <>{ev.result}{ev.result && length ? ", " : null}{length}</> : undefined;
    return (
      <TraceStep key={ev.key} title={ev.title} state={ev.state === "none" ? undefined : ev.state} icon={ev.icon} result={result} start={0} end={0} format={write(ev.at)} spoken={write(ev.at)} href={ev.href} defaultOpen={ev.open}>
        {ev.steps ? <TraceList label="Steps: rolling back deploy 4812">{ev.steps.map(step)}</TraceList> : ev.detail}
      </TraceStep>
    );
  };
  return (
    <TraceList label="INC-2291 events (pane A)">
      <EventLogRule key="day" style={{ paddingInline: 0 }}>Nov 29</EventLogRule>
      {incident(pose).map(step)}
    </TraceList>
  );
}
function Differences({ state }: { state: string }) {
  const pose: Pose = state.startsWith("running") ? "running" : "end";
  return (
    <div className="r120-stack">
      <style>{ROOM_CSS}</style>
      <div className="r120-pair">
        <div className="r120-pane"><p className="r120-label">1. Pane A at 420, as the owner tried it: one line</p><Room title="Pane A" width={420}><PaneA pose={pose} /></Room></div>
        <div className="r120-pane"><p className="r120-label">Built at 420: the stacked form (one line from 480)</p><Room title="Built" width={420}><Stream pose={pose} /></Room></div>
      </div>
      <div className="r120-pair">
        <div className="r120-pane"><p className="r120-label">2. The draft's seconds: “2:04:12 PM”</p><Room title="Pane A, seconds" width={480} height={300}><PaneA seconds /></Room></div>
        <div className="r120-pane"><p className="r120-label">Built: time="stamp", the 24-hour stamp “14:04:12”</p><Room title="Built, stamp" width={480} height={300}><Stream time="stamp" /></Room></div>
      </div>
      <div className="r120-pair">
        <div className="r120-pane"><p className="r120-label">3. Pane A on a 390 phone (332 of its own width, under the trace's 340): the length's seat, then the clock</p><Room title="Pane A" width={332}><PaneA pose={pose} /></Room></div>
        <div className="r120-pane"><p className="r120-label">Built at the same width: the clock leads, the length trails</p><Room title="Built" width={332}><Stream pose={pose} /></Room></div>
      </div>
    </div>
  );
}

export const ROUND_120: Round = {
  id: "120",
  title: "The trace as an event stream",
  summary:
    "A root TraceList with time=\"clock\" is any stream of events: when each event happened in the time seat, a row with no state (a fact: its kind glyph, no word), stateful events with their marks, words and lengths, day rules, one line from 480 and the clock leading the facts under it, newest first with the event log's wait and count, and \"Earlier events\" holding the reader's place.",
  reviewed: false,
  steps: [
    {
      id: "reference",
      name: "The reference stream",
      intro: "INC-2291's events at the page's width: at rest once resolved, with the failed deploy open, and while the canary drains.",
      decisions: [
        "A row with no state (state=\"none\", the default in a stream) is a fact: its kind glyph at 16 in secondary, no word drawn or said, its sentence secondary. A passed step in a stream still says “Done:”.",
        "The clock is formatClock's (\"2:04 PM\"), in the list's locale and zone, drawn as the timer's seat is, end-aligned in a seat that holds the list's own widest forms; nested rows' clocks are in the same column.",
        "A stateful event (the page, the rollback, its steps) draws its mark, word and colon as a trace step does, its length after the result, the clock after that.",
        "A day is an EventLogRule in the root list, on the list's own line.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Open the alert's payload.", "Open the rollback and its deploy.", "Press the hold: the ring stops; the clocks do not tick."],
      states: ["failed", "running", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 680,
      demo: ({ state }) => <Reference state={state} />,
    },
    {
      id: "panes",
      name: "At 480, 420 and 390 of its own width",
      intro: "The same stream in three panes. From 480 a row is one line; under it the facts go under the sentence: the clock, the result, the length.",
      decisions: [
        "A stream is one line from 480 of its own width (size-breakpoint-container), not the trace's 340: three facts do not fit under it.",
        "Under 480 the clock leads the facts line and the length's seat trails unseen, so a ticking length grows into free room and nothing moves.",
        "Every row has its clock, so every stacked row has its facts line from its first frame: 46 tall with a fine pointer, 44 on touch.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Watch the running rows: their lengths tick, and nothing beside them moves."],
      states: ["failed", "running", "more-contrast", "forced-colours", "running-more-contrast", "running-forced-colours"],
      widths: [1440],
      pages: true,
      height: 720,
      demo: ({ state }) => <Panes state={state} />,
    },
    {
      id: "newest",
      name: "Newest first",
      intro: "The same stream newest first. The reader has scrolled down; three events arrive and wait behind “3 new events”; then the reader presses it.",
      decisions: [
        "order=\"newest\" is the event log's feed, one behaviour in Basalt: a new row shows at once only while the reader is at the head and not engaged, and otherwise waits out of the DOM, so what they read moves 0px.",
        "A press lands the rows, brings the head into view and focuses the first new row. A day rule's row lands under it, and is never counted.",
        "The shared hook finds the first kept event and skips rules: with a day rule leading the list, the event log's own hook let a same-day row land at once (a fix that changes EventLog too).",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Scroll down, then reload the step: the count waits; press it."],
      states: ["waiting", "released", "waiting-more-contrast", "waiting-forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 560,
      demo: ({ state }) => <Newest key={state} state={state} />,
    },
    {
      id: "earlier",
      name: "Earlier events",
      intro: "A window of the stream, the reader scrolled to the rollback. Earlier events loads the day before above them; the row they were on stays where it was.",
      decisions: [
        "The control is the app's: a secondary sm Button, “Earlier events”, loading while it fetches, on the list's start edge, space-2 from it, on the side the older rows are.",
        "Rows put above the first kept row are history: no fade, never counted, never past the gate. The root list reads the first kept row's top before and after and corrects the scroll by what is left.",
        "When the control goes with the load (nothing earlier is left), focus moves to the first row loaded.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Scroll to the rollback, then press Earlier events."],
      states: ["after"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 520,
      demo: ({ state }) => <Earlier key={state} state={state} />,
    },
    {
      id: "facts",
      name: "A fact with no icon, and the stamp",
      intro: "A fact with its kind glyph, one without (its seat kept and empty), and a passed step; then the stream with time=\"stamp\".",
      decisions: ["With no icon a fact's seat is kept and empty and development warns: a stream of empty seats is dead space.", "time=\"stamp\" writes formatStamp's 24-hour stamp, the form foundations already rules for a log's seconds.", DECIDED, NOT_REVIEWED],
      tryIt: ["Compare the two facts' sentences: they start at one x."],
      widths: [1440],
      pages: true,
      height: 520,
      demo: () => <Facts />,
    },
    {
      id: "prototype",
      name: "What differs from the prototype's pane A",
      intro: "Pane A as the owner tried it (the shipped trace with the clock written through RunTimer's format and the length in the result) beside the build, for each of the three differences.",
      decisions: [
        "1. A pane between 340 and 479 wide is the stacked form, not the one line he saw at 420: each event is two lines (46 with a fine pointer).",
        "2. Seconds are the 24-hour stamp (“14:04:12”), not the draft's “2:04:12 PM”.",
        "3. Under 480 the clock leads the facts line instead of ending it, so the length's reserved seat no longer shows as a gap before the clock.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Compare each pair."],
      states: ["running"],
      widths: [1440],
      pages: true,
      height: 1800,
      demo: ({ state }) => <Differences state={state} />,
    },
  ],
};
