// Round 108: the agent trace, PR 2, the turn and streaming (the agent-trace council: Neon and Opus drafted, Astra checked, Fable decided; .review/council/
// agent-trace/decision.md as revised after the final positions; DECISIONS 478, 482, 486; PR 1 merged as #210, DECISIONS 501). `Trace` and its head, what
// opens by itself, the reader's rules, kept-mounted lists, focus, the `Terminal` context and an arriving row's fade, shown in one scripted reference run
// with Replay, Pause and the hold. Built by Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359). Synthetic data only.
//
// The run is a function of the script's clock `t` (ms since the run began), so Replay, Pause and Resume are only changes to the clock and every frame can
// be reproduced. A shot (?shot=1) plays the run fast from its start to the state's moment and pauses there, so every part opened or closed by itself
// got there by the run's own changes, not by a pose; `window.__BASALT_READY__` holds the shot until it has.

import { ArrowCounterClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowCounterClockwise";
import { ArrowsOutSimpleIcon } from "@phosphor-icons/react/dist/csr/ArrowsOutSimple";
import { BookOpenIcon } from "@phosphor-icons/react/dist/csr/BookOpen";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { FileTextIcon } from "@phosphor-icons/react/dist/csr/FileText";
import { NotePencilIcon } from "@phosphor-icons/react/dist/csr/NotePencil";
import { SidebarSimpleIcon } from "@phosphor-icons/react/dist/csr/SidebarSimple";
import * as React from "react";

import {
  Avatar,
  Button,
  CodeBlock,
  EditGlyph,
  Icon,
  JumpToLatest,
  LoopsToggle,
  RichText,
  RunAnnouncer,
  SearchGlyph,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Stream,
  StreamMessage,
  Terminal,
  Trace,
  TraceDiff,
  TraceKindCommand,
  TraceKindRead,
  TraceKindSubtask,
  TraceKindThought,
  TraceList,
  TraceStep,
  TraceThought,
  useFollowEnd,
} from "../../packages/react/src/index";
import type { RunEvent, StageState, TerminalLine } from "../../packages/react/src/index";
import type { Round } from "./rounds";

declare global { interface Window { __BASALT_READY__?: Promise<unknown> } }

const NOT_REVIEWED = "The implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const DECIDED = "Decided by the council (Neon and Opus drafted, Astra checked, Fable decided; agent-trace/decision.md, revised after the final positions); the owner tried draft B (DECISIONS 482) and approved the rows (#210, DECISIONS 501).";
export const isShot = () => typeof location !== "undefined" && new URLSearchParams(location.search).get("shot") === "1";

// ---- the script (CIMIP's incident agent answers Dana in INC-2291; synthetic) ----

export const END = 26_500;
export const TURN = { start: 600, end: 19_600 };

/** Where a stretch of the script is at `t`. */
const phase = (t: number, a: number, b: number) => (t < a ? "before" : t < b ? "running" : "done");
/** The first share of a text, for a stream that grows at its end. */
const grow = (text: string, t: number, a: number, b: number) => text.slice(0, Math.max(0, Math.min(text.length, Math.round((text.length * (t - a)) / (b - a)))));

const THOUGHT_1 = [
  "Dana is asking why checkout-api returns 503s from about 2:05 PM. Two causes fit a sudden start: a deploy just before it, or the database refusing connections.",
  "I’ll look for deploys first, then read the error rate to pin the start, then check orders-db.",
];
const THOUGHT_2 = "The pool is capped at 10 and all 10 are in use. With a 2 s acquire timeout, requests wait, then fail as 503s. That matches the rise at 2:04 PM.";
const POOL = "pool:\n  max_connections: 10   # 50 before deploy 4812\n  idle_timeout: 30s\n  acquire_timeout: 2s";
export const PLAN = "rollback:\n  incident: INC-2291\n  deploy: 4812\n  to: 4807\n  restores: db pool size 10 → 50\n  needs: approval from the incident commander\n  run_by: incident agent, after approval";
const QUERY = "metrics query 'rate(http_5xx{svc=\"checkout-api\"}[5m])' --since 1:30PM";
const ANSWER: ({ p: string } | { ul: string[] })[] = [
  { p: "Deploy 4812 at 2:03 PM cut checkout-api’s database pool from 50 connections to 10. All 10 are in use, so requests wait 2 seconds for a connection and then fail with a 503." },
  { ul: ["Errors rose from 0.2% to 5.8% at 2:04 PM, a minute after the deploy.", "orders-db logged 128 “too many clients” errors since 2:04 PM.", "No other service changed in that window."] },
  { p: "I recommend rolling back to 4807. I’ve written the plan and changed nothing. Approve it and I’ll run it." },
];
const ANSWER_LENGTH = ANSWER.reduce((n, b) => n + ("p" in b ? b.p.length : b.ul.join("").length), 0);

/** What the thread's one RunAnnouncer has said by `t`: the start, a failure with its reason, a retry when it starts, the end with its time, an approval needed. */
export function eventsAt(t: number): RunEvent[] {
  const all: [number, RunEvent][] = [
    [TURN.start, { id: "start", text: "The incident agent started on Dana’s question." }],
    [7_400, { id: "fail-1", text: "Failed: query the error rate. metrics-gateway returned 503." }],
    [8_400, { id: "retry-1", text: "Retrying the error-rate query, 2 of 3." }],
    [TURN.end, { id: "end", text: "The incident agent finished its steps in 19 seconds, 6 steps, 1 retried. Its answer is arriving." }],
    [26_000, { id: "approval", text: "Answer ready. A rollback of deploy 4812 waits for approval." }],
  ];
  return all.filter(([at]) => t >= at).map(([, e]) => e);
}

// ---- the clock ----

export interface Clock {
  t: number;
  /** A moment on the script's clock as a real one, for the timers. */
  real: (v: number) => number;
  /** Paused: a running step's time stops (it is given an end), as a paused run's does. */
  paused: boolean;
}

/** One stretch that runs from `a` to `b` and then passes, at `clock`. */
function timed(clock: Clock, a: number, b: number) {
  const p = phase(clock.t, a, b);
  return { show: p !== "before", state: (p === "done" ? "success" : "running") as StageState, start: clock.real(a), end: p === "done" ? clock.real(b) : clock.paused ? clock.real(clock.t) : undefined };
}

export interface Pose {
  /** The moment the shot pauses at. */
  at: number;
  /** Running times stay open (they tick, or under the hold read "Started …"), not stopped by the pause. */
  open?: boolean;
  /** What the shot does at `at` before it carries on to `then`. */
  act?: "scroll-up" | "open-plan" | "open-and-close-plan";
  until?: number;
}

const POSES: Record<string, Pose> = {
  thinking: { at: 2_500 },
  failed: { at: 7_900 },
  retrying: { at: 9_300 },
  subtask: { at: 15_200 },
  last: { at: 18_600 },
  answer: { at: END },
  "held-subtask": { at: 15_200, open: true },
  "subtask-reduced": { at: 15_200, open: true },
  scrolled: { at: 17_000, act: "scroll-up", until: 22_500 },
  sheet: { at: 19_500, act: "open-plan", until: 21_500 },
  "sheet-closed": { at: 19_500, act: "open-and-close-plan", until: 21_500 },
};

/** The pose a state names: its media suffix and the hold's prefix taken off ("failed-forced-colours" is "failed"). */
function poseOf(state: string): string {
  if (state.startsWith("held")) return "held-subtask";
  if (state === "subtask-reduced-motion") return "subtask-reduced";
  const name = state.replace(/-(reduced-motion|forced-colours|more-contrast)$/, "");
  return POSES[name] ? name : "answer";
}

const held = () => document.documentElement.getAttribute("data-loops") === "held";

/** The script's clock. Live, it plays from the start (a page held when it loads shows the end, paused: a demonstration does not start under the hold; Replay runs whatever the hold). */
export function useClock(pose: Pose | null) {
  const [s, set] = React.useState(() => ({ origin: Date.now(), pace: pose ? 8 : 1, paused: !pose && held(), pausedAt: !pose && held() ? END : 0, open: false, run: 0, stopAt: pose ? pose.at : END }));
  const [, tick] = React.useReducer((n: number) => n + 1, 0);
  const now = Date.now();
  const raw = s.paused ? s.pausedAt : Math.min(END, (now - s.origin) * s.pace);
  const t = Math.min(raw, s.stopAt);
  React.useEffect(() => {
    if (s.paused) return undefined;
    if (raw >= s.stopAt) { set((p) => ({ ...p, paused: true, pausedAt: p.stopAt })); return undefined; }
    const id = window.setInterval(tick, 50);
    return () => window.clearInterval(id);
  }, [s.paused, raw >= s.stopAt, s.stopAt]);
  // While it plays, a script moment is a real one at the script's own pace; paused, the stopped moment is now, so every frozen time reads its script length.
  const base = s.paused ? now - s.pausedAt : now - t;
  const clock: Clock = { t, real: (v) => base + v, paused: s.paused && !s.open };
  return {
    clock,
    run: s.run,
    done: t >= END,
    paused: s.paused,
    replay: () => set((p) => ({ origin: Date.now(), pace: 1, paused: false, pausedAt: 0, open: false, run: p.run + 1, stopAt: END })),
    pause: () => set((p) => ({ ...p, paused: true, pausedAt: Math.min(END, (Date.now() - p.origin) * p.pace) })),
    resume: () => set((p) => ({ ...p, paused: false, pace: 1, origin: Date.now() - p.pausedAt, stopAt: END })),
    /** Carries a paused shot on to `to`, at the shot's pace. */
    carryOn: (to: number) => set((p) => ({ ...p, paused: false, origin: Date.now() - p.pausedAt / p.pace, stopAt: to })),
    keepOpen: () => set((p) => ({ ...p, open: true })),
  };
}

// ---- the turn ----

const commandLines = (session: string[]): TerminalLine[] => session.map((line) => (line.startsWith("$ ") ? { kind: "command", text: line.slice(2) } : line.startsWith("error:") ? { kind: "error", text: line } : { kind: "output", text: line }));

function Answer({ chars }: { chars: number }) {
  let left = chars;
  const take = (text: string) => { const out = text.slice(0, Math.max(0, left)); left -= text.length; return out; };
  return (
    <RichText>
      {ANSWER.map((block, i) => {
        if ("p" in block) { const text = take(block.p); return text ? <p key={i}>{text}</p> : null; }
        const items = block.ul.map(take).filter(Boolean);
        return items.length ? <ul key={i}>{items.map((text, j) => <li key={j}>{text}</li>)}</ul> : null;
      })}
    </RichText>
  );
}

/** The agent's turn at the clock's `t` (round 119 draws it in a bubble: `block` wraps the trace in the bubble's MessageBlock). Six direct rows: the turn's count ("6 steps, 1 retried"), and the announcer's, are the same number. */
export function Turn({ clock, onOpenPlan, block }: { clock: Clock; onOpenPlan: (opener: HTMLElement) => void; block?: (trace: React.ReactNode) => React.ReactNode }) {
  const { t } = clock;
  const turn = timed(clock, TURN.start, TURN.end);
  const think = timed(clock, 600, 4_200);
  const search = timed(clock, 4_300, 5_600);
  // The query: the first attempt fails at 7,400, stands failed, retries at 8,400 and passes at 10,200. One row; its time carries the first attempt.
  const qA = 5_700, qFail = 7_400, qRetry = 8_400, qDone = 10_200;
  const qState: StageState = t < qFail ? "running" : t < qRetry ? "failed" : t < qDone ? "retrying" : "success";
  const qStart = clock.real(t < qRetry ? qA : qRetry);
  const qEnd = t < qFail ? (clock.paused ? clock.real(t) : undefined) : t < qRetry ? clock.real(qFail) : t < qDone ? (clock.paused ? clock.real(t) : undefined) : clock.real(qDone);
  const runbook = timed(clock, 10_300, 10_900);
  const sub = timed(clock, 11_000, 17_800);
  const psql = timed(clock, 11_300, 12_600);
  const pool = timed(clock, 12_700, 14_000);
  const think2 = timed(clock, 14_100, 16_400);
  const logs = timed(clock, 16_500, 17_600);
  const plan = timed(clock, 17_900, 19_400);

  const session = [`$ ${QUERY}`];
  if (t >= qFail) session.push("error: 503 Service Unavailable from metrics-gateway");
  if (t >= qRetry) session.push(`$ ${QUERY}`);
  if (t >= qDone) session.push("1:30 PM to 2:03 PM   0.2%", "2:04 PM              4.9%", "2:05 PM to now       5.8%");
  const logLines = ["$ logs search 'too many clients' --service orders-db --since 2:00PM"];
  if (t >= 16_900) logLines.push("2:04:02 PM  FATAL: sorry, too many clients already");
  if (t >= 17_200) logLines.push("2:04:02 PM  FATAL: sorry, too many clients already");
  if (t >= 17_600) logLines.push("… 126 more");

  const steps = (
    <>
      <TraceStep title={think.state === "running" ? "Thinking" : "Thought about where to look"} state={think.state} icon={TraceKindThought} start={think.start} end={think.end}>
        <TraceThought>{grow(THOUGHT_1.join("\n"), t, 600, 4_000).split("\n").filter(Boolean).map((p, i) => <p key={i}>{p}</p>)}</TraceThought>
      </TraceStep>
      {search.show ? (
        <TraceStep title={<>{search.state === "running" ? "Searching" : "Searched"} deploys for <code>checkout-api</code></>} state={search.state} icon={SearchGlyph} result={search.state === "success" ? "3 deploys" : undefined} start={search.start} end={search.end}>
          <Terminal title="Deploy search" lines={commandLines(["$ deploys list --service checkout-api --since 6h", "4812  2:03 PM   release-bot  db pool size 50 → 10", "4807  11:42 AM  lee.park     copy update", "4799  9:15 AM   release-bot  dependency bump"])} />
        </TraceStep>
      ) : null}
      {t >= qA ? (
        <TraceStep
          title={<>{qState === "success" ? "Queried" : qState === "failed" ? "Query" : "Querying"} the error rate for <code>checkout-api</code></>}
          state={qState}
          word={qState === "retrying" ? "Retrying, 2 of 3" : undefined}
          icon={TraceKindCommand}
          result={qState === "failed" ? "HTTP 503" : qState === "success" ? "2 attempts" : undefined}
          start={qStart}
          end={qEnd}
          carried={t < qRetry ? 0 : qFail - qA}
          since={clock.real(qA)}
        >
          {t >= qFail ? <p>metrics-gateway returned 503 Service Unavailable on attempt 1 of 3{t >= qRetry ? "; attempt 2 began 1 s later" : ""}.</p> : null}
          <Terminal title="Error-rate query" lines={commandLines(session)} />
        </TraceStep>
      ) : null}
      {runbook.show ? (
        <TraceStep title={<>{runbook.state === "running" ? "Reading" : "Read"} the runbook: checkout-api 5xx</>} state={runbook.state} icon={BookOpenIcon} result={runbook.state === "success" ? "6 steps" : undefined} start={runbook.start} end={runbook.end} href="#runbook-checkout-api-5xx" />
      ) : null}
      {sub.show ? (
        <TraceStep title={<>{sub.state === "running" ? "Checking" : "Checked"} <code>orders-db</code></>} state={sub.state} icon={TraceKindSubtask} result={sub.state === "success" ? "4 steps" : undefined} start={sub.start} end={sub.end}>
          <TraceList label="Steps checking orders-db">
            {psql.show ? (
              <TraceStep title={<>{psql.state === "running" ? "Running" : "Ran"} <code>psql</code> on <code>orders-db</code></>} state={psql.state} icon={TraceKindCommand} result={psql.state === "success" ? "10 of 10 in use" : undefined} start={psql.start} end={psql.end}>
                <Terminal title="psql" lines={commandLines(["$ psql orders-db -c \"select count(*) from pg_stat_activity where datname = 'orders'\"", ...(psql.state === "success" ? [" count", "-------", "    10", "(1 row)"] : [])])} />
              </TraceStep>
            ) : null}
            {pool.show ? (
              <TraceStep title={<>{pool.state === "running" ? "Reading" : "Read"} <code>config/pool.yaml</code></>} state={pool.state} icon={TraceKindRead} result={pool.state === "success" ? "4 lines" : undefined} start={pool.start} end={pool.end}>
                <CodeBlock code={POOL} language="yaml" title="config/pool.yaml" wrap />
              </TraceStep>
            ) : null}
            {think2.show ? (
              <TraceStep title={think2.state === "running" ? "Thinking" : "Thought about the pool"} state={think2.state} icon={TraceKindThought} start={think2.start} end={think2.end}>
                <TraceThought>{grow(THOUGHT_2, t, 14_100, 16_200) ? <p>{grow(THOUGHT_2, t, 14_100, 16_200)}</p> : null}</TraceThought>
              </TraceStep>
            ) : null}
            {logs.show ? (
              // Output arriving live: the step follows its run, and its Terminal is the silent form (never a log inside a trace).
              <TraceStep title={<>{logs.state === "running" ? "Searching" : "Searched"} logs for <code>too many clients</code></>} state={logs.state} icon={SearchGlyph} result={logs.state === "success" ? "128 matches" : undefined} start={logs.start} end={logs.end} autoOpen="running">
                <Terminal title="Log search" status={logs.state === "running" ? "running" : "done"} lines={commandLines(logLines)} />
              </TraceStep>
            ) : null}
          </TraceList>
        </TraceStep>
      ) : null}
      {plan.show ? (
        <TraceStep title={<>{plan.state === "running" ? "Writing" : "Wrote"} <code>rollback-4812.yaml</code></>} state={plan.state} icon={EditGlyph} result={plan.state === "success" ? <TraceDiff added={7} removed={0} /> : undefined} start={plan.start} end={plan.end} onPress={plan.state === "success" ? onOpenPlan : undefined} />
      ) : null}
    </>
  );
  const answerChars = Math.round(ANSWER_LENGTH * Math.max(0, Math.min(1, (t - TURN.end) / (END - 500 - TURN.end))));
  const trace = (
    <Trace label="Incident agent’s steps" state={turn.state} start={turn.start} end={turn.end} result={turn.state === "success" ? "6 steps, 1 retried" : undefined}>
      {steps}
    </Trace>
  );
  return (
    <>
      {block ? block(trace) : trace}
      {answerChars > 0 ? <Answer chars={answerChars} /> : null}
    </>
  );
}

// ---- the page: the room, the run's controls, the plan's sheet ----

const ROOM_CSS = `.r108-run { display: grid; gap: var(--basalt-space-3); max-width: 760px; }
.r108-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--basalt-space-2); }
.r108-clock { margin-inline-start: auto; color: var(--basalt-text-tertiary); font: 400 var(--basalt-text-xs-size) / var(--basalt-text-xs-line-height) var(--basalt-font-family-mono); font-variant-numeric: tabular-nums; }
.r108-room { position: relative; display: grid; border: var(--basalt-size-hairline) solid var(--basalt-border-hairline); border-radius: var(--basalt-radius-xl); background: var(--basalt-surface-raised); overflow: hidden; }
.r108-head { display: flex; justify-content: space-between; gap: var(--basalt-space-2); padding: var(--basalt-space-3) var(--basalt-space-4); border-bottom: var(--basalt-size-hairline) solid var(--basalt-border-divider); font-size: var(--basalt-text-sm-size); line-height: var(--basalt-text-sm-line-height); }
.r108-head > span { color: var(--basalt-text-secondary); }
.r108-port { height: 380px; overflow-y: auto; padding: var(--basalt-space-4); }
.r108-jump { position: absolute; inset-inline: 0; bottom: var(--basalt-space-3); display: flex; justify-content: center; pointer-events: none; }
.r108-jump > * { pointer-events: auto; }
.r108-runbook { max-width: 640px; padding-top: var(--basalt-space-4); color: var(--basalt-text-secondary); font-size: var(--basalt-text-sm-size); line-height: var(--basalt-text-sm-line-height); }
.r108-runbook h3 { margin: 0 0 var(--basalt-space-1); color: var(--basalt-text-primary); font-size: var(--basalt-text-sm-size); font-weight: 500; }
.r108-runbook p { margin: 0; }
@media (width < 720px) { .r108-port { padding: var(--basalt-space-3); } .r108-room { border-radius: var(--basalt-radius-lg); } }`;

/** The reference run. `state` names the moment a shot pauses at (see POSES). */
function Run({ state }: { state: string }) {
  const shot = isShot();
  const pose = shot ? POSES[poseOf(state)]! : null;
  const script = useClock(pose);
  const [planOpen, setPlanOpen] = React.useState(false);
  const opener = React.useRef<HTMLElement | null>(null);
  const port = React.useRef<HTMLDivElement>(null);
  const follow = useFollowEnd(port);
  const openPlan = (row: HTMLElement) => { opener.current = row; setPlanOpen(true); };

  // The hold, for the held picture: set before the step draws, taken off when it goes.
  React.useLayoutEffect(() => {
    if (!shot || !state.startsWith("held")) return undefined;
    document.documentElement.setAttribute("data-loops", "held");
    return () => document.documentElement.removeAttribute("data-loops");
  }, [shot, state]);

  // A shot waits until the run has reached its moment, done what the pose does there, and settled (the folds' height, the fades).
  const ready = React.useRef<((value?: unknown) => void) | null>(null);
  const [acted, setActed] = React.useState(false);
  if (shot && !ready.current && typeof window !== "undefined") window.__BASALT_READY__ = new Promise((resolve) => { ready.current = resolve; });
  React.useEffect(() => {
    if (!pose || !script.paused) return;
    // Esc's close and its focus return take the sheet's exit; the rest settle in the folds' height and the fades.
    const settle = () => window.setTimeout(() => ready.current?.(), pose.act === "open-and-close-plan" ? 2_000 : 900);
    if (!pose.act || acted) { settle(); return; }
    setActed(true);
    if (pose.act === "scroll-up") {
      // The reader scrolls back to the top of the thread before the turn ends: its fold waits.
      port.current?.scrollTo({ top: 0, behavior: "instant" });
      window.setTimeout(() => script.carryOn(pose.until!), 200);
      return;
    }
    // The reader opens the plan from its row (a real focus and press), the turn ends behind the sheet, and for the second picture they press Esc.
    const row = port.current?.querySelector<HTMLElement>(".basalt-trace-step[data-form='overlay'] > .basalt-disclosure > .basalt-disclosure-row");
    row?.focus();
    row?.click();
    window.setTimeout(() => script.carryOn(pose.until!), 400);
    if (pose.act === "open-and-close-plan") window.setTimeout(() => setPlanOpen(false), 1_400);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script.paused]);
  React.useEffect(() => { if (pose?.open && !script.paused) script.keepOpen(); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, []);

  return (
    <div className="r108-run">
      <style>{ROOM_CSS}</style>
      <div className="r108-bar" role="group" aria-label="The scripted run">
        <Button size="sm" variant="secondary" icon={ArrowCounterClockwiseIcon} onClick={script.replay}>Replay</Button>
        <Button size="sm" variant="secondary" disabled={script.done} onClick={script.paused ? script.resume : script.pause}>
          {script.paused && !script.done ? "Resume" : "Pause"}
        </Button>
        <LoopsToggle />
        <span className="r108-clock" aria-hidden="true">{(script.clock.t / 1000).toFixed(1)} s</span>
      </div>
      <section className="r108-room" aria-labelledby="r108-room-title">
        <div className="r108-head"><strong id="r108-room-title">INC-2291 · checkout-api 5xx</strong><span>Synthetic data</span></div>
        <div className="r108-port" ref={port}>
          <Stream label="INC-2291 agent thread" key={script.run}>
            <StreamMessage author="Dana Ortiz" avatar={<Avatar name="Dana Ortiz" />} time="2:11 PM">
              <p style={{ margin: 0 }}>@agent checkout-api has thrown 503s since about 2:05 PM. What changed?</p>
            </StreamMessage>
            {script.clock.t >= TURN.start ? (
              <StreamMessage author="Incident agent" avatar={<Avatar name="Incident agent" initials="IA" />} time="2:11 PM">
                <Turn clock={script.clock} onOpenPlan={openPlan} />
                {script.done ? <div><Button size="sm" variant="secondary" onClick={(event) => openPlan(event.currentTarget)}>Review the rollback</Button></div> : null}
              </StreamMessage>
            ) : null}
          </Stream>
        </div>
        <div className="r108-jump"><JumpToLatest follow={follow} /></div>
      </section>
      <RunAnnouncer key={script.run} label="Incident agent, INC-2291" events={eventsAt(script.clock.t)} />
      <section className="r108-runbook" id="runbook-checkout-api-5xx" aria-labelledby="r108-runbook-title">
        <h3 id="r108-runbook-title">Runbook: checkout-api 5xx</h3>
        <p>Check the last deploy, the error rate since it, and orders-db’s connections. If a deploy changed the pool, roll it back before scaling anything.</p>
      </section>
      <Sheet open={planOpen} onOpenChange={setPlanOpen}>
        <SheetContent side="right" finalFocus={opener}>
          <SheetHeader closeLabel="Close the plan">
            <SheetTitle>rollback-4812.yaml</SheetTitle>
            <SheetDescription>Written by the incident agent. Nothing runs until the incident commander approves.</SheetDescription>
          </SheetHeader>
          <SheetBody>
            <CodeBlock code={PLAN} language="yaml" title="rollback-4812.yaml" wrap />
          </SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---- the head's nine lines, still ----

const T0 = Date.UTC(2026, 10, 29, 20, 41, 0);
const at = (s: number) => T0 + s * 1000;

function Heads() {
  const [now] = React.useState(() => Date.now() - 4_200);
  const one = (label: string, props: Omit<React.ComponentProps<typeof Trace>, "label" | "children">) => (
    <Trace label={label} defaultOpen={false} {...props}>
      <TraceStep title="Searched deploys" icon={SearchGlyph} result="3 deploys" start={at(0)} end={at(1.3)} />
    </Trace>
  );
  return (
    <div style={{ display: "grid", gap: "var(--basalt-space-1)", maxWidth: 560 }}>
      {one("Not started", { state: "idle" })}
      {one("Queued", { state: "queued", word: "Waiting for approval", start: now })}
      {one("Working", { state: "running", start: now })}
      {one("Retrying", { state: "retrying", start: now, carried: 1_300, since: at(0) })}
      {one("Worked", { state: "success", start: at(0), end: at(19.4), result: "6 steps, 1 retried" })}
      {one("Worked, under a second", { state: "success", start: at(0), end: at(0.4), result: "1 step" })}
      {one("Warning", { state: "warning", start: at(0), end: at(19.4), result: "6 steps, 1 warning" })}
      {one("Failed", { state: "failed", start: at(0), end: at(19.4), result: "6 steps, 1 failed" })}
      {one("Skipped", { state: "skipped" })}
      {one("Canceled", { state: "canceled", start: at(0), end: at(754) })}
      {one("No times", { state: "success" })}
      {one("The app's head", { state: "success", start: at(0), end: at(19.4), head: (_state, time) => <>Checked the deploy in {time}</> })}
    </div>
  );
}

// ---- the glyphs that changed from draft B (the owner tried B) ----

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

export function Changes() {
  return (
    <table style={{ borderCollapse: "collapse", maxWidth: 880 }}>
      <thead><tr><th style={th}>What</th><th style={th}>Draft B (what the owner tried)</th><th style={th}>Built</th><th style={th}>Why</th></tr></thead>
      <tbody>
        <tr><td style={td}>Wrote a file</td><td style={td}><Glyph icon={NotePencilIcon} name="Phosphor NotePencil" /></td><td style={td}><Glyph icon={EditGlyph} name="core edit" /></td><td style={td}>A component never draws Phosphor’s version of a core glyph.</td></tr>
        <tr><td style={td}>Read a file</td><td style={td}><Glyph icon={FileTextIcon} name="Phosphor FileText" /></td><td style={td}><Glyph icon={FileIcon} name="Phosphor File (TraceKindRead)" /></td><td style={td}>The glyph Basalt’s file rows draw: one noun, one glyph.</td></tr>
        <tr><td style={td}>Opens a sheet or dialog</td><td style={td}><Glyph icon={SidebarSimpleIcon} name="Phosphor SidebarSimple" /></td><td style={td}><Glyph icon={ArrowsOutSimpleIcon} name="Phosphor ArrowsOutSimple" /></td><td style={td}>A side panel glyph misdescribes a dialog; Basalt already uses the arrows for “opens a viewer”.</td></tr>
      </tbody>
    </table>
  );
}

const RUN_STATES = ["thinking", "failed", "retrying", "subtask", "last", "failed-more-contrast", "failed-forced-colours", "more-contrast", "forced-colours", "subtask-reduced-motion", "held-subtask", "scrolled"];

export const ROUND_108: Round = {
  id: "108",
  title: "The agent trace, PR 2: the turn and streaming",
  summary:
    "Trace, the turn's head row that folds its steps (Working, then Worked for 19 s), what opens by itself, the reader's rules (touched is for good; focus and a selection hold a part open; above the end a close waits, and so does an opening that would move what they see), kept-mounted lists, focus, a Terminal that is never a log inside a trace, and an arriving row's fade, in one scripted run.",
  reviewed: false,
  steps: [
    {
      id: "run",
      name: "One live run, at six moments",
      intro: "CIMIP's incident agent answers Dana: it thinks, searches the deploys, fails a query and retries it, reads the runbook, checks orders-db as a sub-task, writes a plan, and folds when its work ends, as the answer begins. Each picture is the run played to that moment.",
      decisions: [
        "The turn opens while it runs and folds when it ends success; a thought or a sub-task opens while it runs; output opens once when it fails, stays open through the retry, and closes when the retry passes.",
        "Running is the ring, primary ink and a ticking time: no shimmer, no caret. A row that arrives fades in over duration-base, opacity only.",
        "The head reads Working, then Worked for 19 s with 6 steps, 1 retried; its mark is StageMark's, the check once it has passed.",
        "The pictures held (the hold, reduced motion) keep their running times open: under the hold the head reads Started and a step's time hides with its seat kept; under reduced motion a running time counts whole minutes.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Replay, then scroll the thread up before the turn ends: it stays open, and folds when you come back to the end.", "Open a step while it runs: the run never closes it again.", "Select a line of the thought before it ends: it stays open.", "Press the hold: the ring stops, the head reads Started."],
      states: RUN_STATES,
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 760,
      demo: ({ state }) => <Run state={state} />,
    },
    {
      id: "sheet",
      name: "A sheet opened from a row, over a turn that ended behind it",
      intro: "The reader opens the plan from its row while the turn is finishing. The press touched the turn, so it does not fold behind the sheet; Esc returns focus to the row, and its ring is drawn.",
      decisions: ["A press on any row inside a part touches every part that holds it (rule 1); onPress hands the app the row for the sheet's finalFocus.", DECIDED, NOT_REVIEWED],
      tryIt: ["Open Wrote rollback-4812.yaml, wait for the turn to end, press Esc."],
      states: ["sheet", "sheet-closed"],
      widths: [1440, 390],
      touch: true,
      height: 760,
      demo: ({ state }) => <Run state={state === "default" ? "sheet-closed" : state} />,
    },
    {
      id: "heads",
      name: "The head's lines",
      intro: "The one place every state's word is drawn. Not started, Queued (here the app's word), Working, Retrying, Worked for 19 s, Worked for 0.4 s, Finished with a warning in 19 s, Failed after 19 s, Skipped, Canceled after 12 min 34 s, the words alone with no times, and the app's own head.",
      decisions: ["The time comes from formatRunTime: tenths under a second, whole seconds cut to a minute, then minutes and seconds, in a time element with the ISO duration.", "With the app's word the head is the word alone, its time in the timer's seat; with the app's head the state's word is said before it, hidden.", DECIDED, NOT_REVIEWED],
      tryIt: ["Open a head: its steps start on its line, not indented."],
      states: ["more-contrast", "forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <Heads />,
    },
    {
      id: "changes",
      name: "The glyphs that changed from draft B",
      intro: "Three glyphs changed from what the owner tried, by the icon rules; the run above draws the built ones.",
      decisions: ["Unchanged since PR 1 (#210); shown again beside the run, as the brief asks.", DECIDED],
      tryIt: ["Compare each pair at 16 and 24."],
      widths: [1440],
      pages: true,
      demo: () => <Changes />,
    },
  ],
};
