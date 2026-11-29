// Round 119: the agent trace, PR 3, a trace in a chat bubble (the agent-trace council: Neon and Opus drafted, Astra checked, Fable decided; .review/council/
// agent-trace/decision.md as revised after the final positions, sections 11, 13 and 17; DECISIONS 478, 482, 486; PR 1 merged as #210, DECISIONS 501; PR 2 as
// #220, DECISIONS 505). Round 108's scripted run, drawn as an agent's message in a `Messenger` (theirs, in a `MessageBlock`, above the answer), with the
// thread's `useFollowEnd` and Jump to latest; the same turn on the tints of #206; and the bubble's measure before and after. Built by Opus; the implementation
// has not been reviewed; tests written and not run (DECISIONS 359). Synthetic data only.

import { BookOpenIcon } from "@phosphor-icons/react/dist/csr/BookOpen";
import * as React from "react";

import {
  Avatar,
  CodeBlock,
  JumpToLatest,
  LoopsToggle,
  Message,
  MessageBlock,
  Messenger,
  RichText,
  RunAnnouncer,
  SearchGlyph,
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  Trace,
  TraceKindCommand,
  TraceKindThought,
  TraceStep,
  TraceThought,
  useFollowEnd,
} from "../../packages/react/src/index";
import type { MessageTint, MessageTintChoice } from "../../packages/react/src/index";
import { messageTint } from "../../packages/tokens/dist/js/message-tint.js";
import { Changes, END, PLAN, TURN, Turn, eventsAt, isShot, useClock } from "./round108";
import type { Round } from "./rounds";

declare global { interface Window { __BASALT_READY__?: Promise<unknown> } }

const NOT_REVIEWED = "The implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const DECIDED = "Decided by the council (Neon and Opus drafted, Astra checked, Fable decided; agent-trace/decision.md, sections 11, 13 and 17); the owner approved the rows (#210, DECISIONS 501) and the turn (#220, DECISIONS 505).";

const tintOf = (choice: MessageTintChoice | null): MessageTint | null => {
  if (!choice) return null;
  const r = messageTint(choice as Parameters<typeof messageTint>[0]) as unknown as MessageTint;
  return r.ok && r.kind !== "neutral" ? r : null;
};

const ROOM_CSS = `.r119-room { position: relative; display: grid; max-width: 760px; border: var(--basalt-size-hairline) solid var(--basalt-border-hairline); border-radius: var(--basalt-radius-xl); background: var(--basalt-surface-raised); overflow: hidden; }
.r119-head { display: flex; flex-wrap: wrap; justify-content: space-between; gap: var(--basalt-space-2); padding: var(--basalt-space-3) var(--basalt-space-4); border-bottom: var(--basalt-size-hairline) solid var(--basalt-border-divider); font-size: var(--basalt-text-sm-size); line-height: var(--basalt-text-sm-line-height); }
.r119-head > span { color: var(--basalt-text-secondary); }
.r119-port { height: 440px; overflow-y: auto; padding: var(--basalt-space-4); }
.r119-bar { display: flex; flex-wrap: wrap; align-items: center; gap: var(--basalt-space-2); margin-bottom: var(--basalt-space-3); }
.r119-clock { margin-inline-start: auto; color: var(--basalt-text-tertiary); font: 400 var(--basalt-text-xs-size) / var(--basalt-text-xs-line-height) var(--basalt-font-family-mono); font-variant-numeric: tabular-nums; }
.r119-label { margin: 0 0 var(--basalt-space-2); color: var(--basalt-text-secondary); font-size: var(--basalt-text-xs-size); line-height: var(--basalt-text-xs-line-height); }
.r119-stack { display: grid; gap: var(--basalt-space-6); max-width: 760px; }
@media (width < 720px) { .r119-port { padding: var(--basalt-space-3); } .r119-room { border-radius: var(--basalt-radius-lg); } }`;

/** The thread before Dana's question, so the port has somewhere to scroll back to. */
function History() {
  return (
    <>
      <Message author="Lee Park" avatar={<Avatar name="Lee Park" />} time="2:06 PM" join="first">Checkout is failing for some customers in us-east. I’m seeing 503s on the payment step.</Message>
      <Message author="Lee Park" avatar={<Avatar name="Lee Park" />} time="2:07 PM" join="last">Opened INC-2291 and paged Dana.</Message>
      <Message own author="Dana Ortiz" time="2:09 PM" status="Sent">On it. The dashboards show the error rate climbing from about 2:05 PM.</Message>
    </>
  );
}

// ---- the run, in a bubble ----

interface Pose { at: number; act?: "scroll-up" | "scroll-up-return"; until?: number }
const POSES: Record<string, Pose> = {
  first: { at: 2_500 },
  failed: { at: 7_900 },
  subtask: { at: 15_200 },
  answer: { at: END },
  scrolled: { at: 17_000, act: "scroll-up", until: 22_500 },
  returned: { at: 17_000, act: "scroll-up-return", until: 22_500 },
};
function poseOf(state: string): string {
  const name = state.replace(/-(reduced-motion|forced-colours|more-contrast)$/, "");
  return POSES[name] ? name : "answer";
}

/** Round 108's run, as the incident agent's message in the room's thread. `state` names the moment a shot pauses at. */
function BubbleRun({ state }: { state: string }) {
  const shot = isShot();
  const pose = shot ? POSES[poseOf(state)]! : null;
  const script = useClock(pose ? { at: pose.at } : null);
  const [planOpen, setPlanOpen] = React.useState(false);
  const opener = React.useRef<HTMLElement | null>(null);
  const port = React.useRef<HTMLDivElement>(null);
  const follow = useFollowEnd(port);
  const openPlan = (row: HTMLElement) => { opener.current = row; setPlanOpen(true); };

  // A shot waits until the run has reached its moment, done what the pose does there, and settled.
  const ready = React.useRef<((value?: unknown) => void) | null>(null);
  const step = React.useRef(0);
  if (shot && !ready.current && typeof window !== "undefined") window.__BASALT_READY__ = new Promise((resolve) => { ready.current = resolve; });
  React.useEffect(() => {
    if (!pose || !script.paused) return;
    const settle = (ms = 900) => window.setTimeout(() => ready.current?.(), ms);
    if (!pose.act) { settle(); return; }
    if (step.current === 0) {
      // The reader scrolls back to the top of the thread before the turn ends: its fold waits, the answer arrives below them.
      step.current = 1;
      port.current?.scrollTo({ top: 0, behavior: "instant" });
      window.setTimeout(() => script.carryOn(pose.until!), 200);
      return;
    }
    if (pose.act === "scroll-up" || step.current === 2) { settle(); return; }
    // Then they press Jump to latest: at the end, the fold that waited lands.
    step.current = 2;
    port.current?.querySelector<HTMLElement>(".basalt-jump-to-latest")?.click();
    settle(1_200);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [script.paused]);

  return (
    <div>
      <style>{ROOM_CSS}</style>
      <div className="r119-bar" role="group" aria-label="The scripted run">
        <LoopsToggle />
        <span className="r119-clock" aria-hidden="true">{(script.clock.t / 1000).toFixed(1)} s</span>
      </div>
      <section className="r119-room" aria-labelledby="r119-room-title">
        <div className="r119-head"><strong id="r119-room-title">INC-2291 · checkout-api 5xx</strong><span>Synthetic data</span></div>
        <div className="r119-port" ref={port}>
          <Messenger label="INC-2291" key={script.run}>
            <History />
            <Message own author="Dana Ortiz" time="2:11 PM" status="Sent">@agent checkout-api has thrown 503s since about 2:05 PM. What changed?</Message>
            {script.clock.t >= TURN.start ? (
              <Message author="Incident agent" avatar={<Avatar name="Incident agent" initials="IA" />} time="2:11 PM">
                <Turn clock={script.clock} onOpenPlan={openPlan} block={(trace) => <MessageBlock>{trace}</MessageBlock>} />
              </Message>
            ) : null}
          </Messenger>
          <JumpToLatest follow={follow} />
        </div>
      </section>
      <RunAnnouncer key={script.run} label="Incident agent, INC-2291" events={eventsAt(script.clock.t)} />
      <Sheet open={planOpen} onOpenChange={setPlanOpen}>
        <SheetContent side="right" finalFocus={opener}>
          <SheetHeader closeLabel="Close the plan">
            <SheetTitle>rollback-4812.yaml</SheetTitle>
            <SheetDescription>Written by the incident agent. Nothing runs until the incident commander approves.</SheetDescription>
          </SheetHeader>
          <SheetBody><CodeBlock code={PLAN} language="yaml" title="rollback-4812.yaml" wrap /></SheetBody>
        </SheetContent>
      </Sheet>
    </div>
  );
}

// ---- the turn, finished and opened by the reader, on the tints ----

const T0 = Date.UTC(2026, 10, 29, 22, 11, 0);
const at = (s: number) => T0 + s * 1000;

/** A finished turn the reader has opened: every ink a trace draws (a passed kind, a failed word, a warning, a skipped row, a link) on their fill. */
function Opened() {
  return (
    <Trace label="Incident agent’s steps" state="warning" start={at(0)} end={at(19.4)} result="6 steps, 1 failed" defaultOpen>
      <TraceStep title="Thought about where to look" icon={TraceKindThought} start={at(0)} end={at(3.6)}>
        <TraceThought><p>Two causes fit a sudden start: a deploy just before it, or the database refusing connections.</p></TraceThought>
      </TraceStep>
      <TraceStep title={<>Searched deploys for <code>checkout-api</code></>} icon={SearchGlyph} result="3 deploys" start={at(3.7)} end={at(5)} />
      <TraceStep title={<>Query the error rate for <code>checkout-api</code></>} state="failed" icon={TraceKindCommand} result="HTTP 503" start={at(5.1)} end={at(6.8)}>
        <p>metrics-gateway returned 503 Service Unavailable on all 3 attempts.</p>
      </TraceStep>
      <TraceStep title="Read the error dashboard" state="warning" result="Data 4 min old" start={at(6.9)} end={at(8)} />
      <TraceStep title="Page the on-call engineer" state="skipped" />
      <TraceStep title="Read the runbook: checkout-api 5xx" icon={BookOpenIcon} result="6 steps" start={at(8.1)} end={at(8.7)} href="#runbook-checkout-api-5xx" />
    </Trace>
  );
}

/** The thread on a tint (#206): Dana's question in yours, the agent's opened turn and answer in theirs. */
function Tinted({ choice, arrived = false, select = false }: { choice: MessageTintChoice | null; arrived?: boolean; select?: boolean }) {
  const tint = React.useMemo(() => tintOf(choice), [choice]);
  React.useEffect(() => {
    if (!select) return undefined;
    // Selects from a passed step's sentence into the answer, as a reader's drag would.
    const timer = window.setTimeout(() => {
      const from = document.querySelector("[data-r119-select] .basalt-trace-step:nth-child(2) .basalt-disclosure-title");
      const to = document.querySelector("[data-r119-select] .r119-answer");
      if (!from || !to) return;
      const range = document.createRange();
      range.setStart(from, 0);
      range.setEnd(to, Math.min(1, to.childNodes.length));
      const selection = window.getSelection();
      selection?.removeAllRanges();
      selection?.addRange(range);
    }, 120);
    return () => window.clearTimeout(timer);
  }, [select]);
  return (
    <div style={{ maxWidth: 760, paddingInline: "var(--basalt-space-1-5)" }}>
      <Messenger label="INC-2291" tint={tint}>
        <Message own author="Dana Ortiz" time="2:11 PM" status="Sent">@agent checkout-api has thrown 503s since about 2:05 PM. What changed?</Message>
        <Message author="Incident agent" avatar={<Avatar name="Incident agent" initials="IA" />} time="2:11 PM" arrived={arrived} data-r119-select={select ? "" : undefined}>
          <MessageBlock><Opened /></MessageBlock>
          <p className="r119-answer">Deploy 4812 at 2:03 PM cut checkout-api’s database pool from 50 connections to 10. I couldn’t read the error rate: the metrics gateway is returning 503 too.</p>
        </Message>
      </Messenger>
    </div>
  );
}

const TINTS: Record<string, MessageTintChoice | null> = { default: { preset: "plum" }, cobalt: { preset: "cobalt" }, stone: { preset: "stone" }, pine: { preset: "pine" }, slate: { preset: "slate" }, neutral: null };

// ---- the measure, before and after ----

/** Three moments of one agent message: the trace's first frame (no step yet), its first step, and the finished turn with the answer. Before: main's track. */
function Measure({ before }: { before: boolean }) {
  const one = (label: string, node: React.ReactNode) => (
    <div>
      <p className="r119-label">{label}</p>
      <Messenger label={label}>
        <Message author="Incident agent" avatar={<Avatar name="Incident agent" initials="IA" />} time="2:11 PM">{node}</Message>
      </Messenger>
    </div>
  );
  return (
    <div className={before ? "r119-before" : undefined}>
      <style>{ROOM_CSS}</style>
      {/* Before: main's fit-content track, put back for the picture (an unlayered rule outranks the layer on purpose, and only here). */}
      {before ? <style>{".r119-before .basalt-message-track { grid-template-columns: fit-content(var(--_max)) var(--_side) !important; }"}</style> : null}
      <p className="r119-label">{before ? "Before: main, the bubble's track is fit-content, so a bubble holding only a trace has no width and widens when the answer arrives." : "After: the bubble is its full measure from the trace's first frame, and keeps that width."}</p>
      <div className="r119-stack">
        {one("The trace's first frame", <MessageBlock><Trace label="Incident agent’s steps" state="queued" defaultOpen={false}><></></Trace></MessageBlock>)}
        {one("The first step", <MessageBlock><Trace label="Incident agent’s steps" state="success" start={at(0)} end={at(3.6)} defaultOpen><TraceStep title="Thought about where to look" icon={TraceKindThought} start={at(0)} end={at(3.6)} /></Trace></MessageBlock>)}
        {one("The finished turn and the answer", (
          <>
            <MessageBlock><Trace label="Incident agent’s steps" state="success" start={at(0)} end={at(19)} result="6 steps, 1 retried" defaultOpen={false}><TraceStep title="Thought about where to look" icon={TraceKindThought} start={at(0)} end={at(3.6)} /></Trace></MessageBlock>
            <RichText><p>Deploy 4812 at 2:03 PM cut checkout-api’s database pool from 50 connections to 10. I recommend rolling back to 4807.</p></RichText>
          </>
        ))}
      </div>
    </div>
  );
}

export const ROUND_119: Round = {
  id: "119",
  title: "The agent trace, PR 3: a trace in a chat bubble",
  summary:
    "An agent's turn in a Messenger: the trace in theirs, in a MessageBlock, above the answer. The bubble is its full measure from the trace's first frame and keeps that width as steps, the fold and the answer arrive; its rows read Basalt's inks on their fill under every tint; selected text takes the bubble's own ink; and the reader's rules read the thread's port and its follow (a fold above the end waits and lands on Jump to latest).",
  reviewed: false,
  steps: [
    {
      id: "bubble",
      name: "One live run, as the agent's message",
      intro: "Round 108's run, drawn in the incident room's thread: Dana asks in her own bubble; the incident agent answers in theirs, the trace above the answer. Each picture is the run played to that moment: the first step, the failure, the sub-task, the finished turn folded with the answer, and a reader who scrolled back before the turn ended, then pressed Jump to latest.",
      decisions: [
        "A trace in a bubble is in theirs, in a MessageBlock, above the answer, space-2 apart; never in the reader's own bubble (development warns, and for one outside a MessageBlock).",
        "The bubble's track takes its full measure from the trace's first frame: a trace is an inline-size container, so a fit-content bubble would give it no width.",
        "At 390 the trace in the bubble is about 210 wide in this framed room (240 in a port that spans the screen), so it is the narrow form: the facts under the sentence, rows of at least 44.",
        "The thread's useFollowEnd keeps a reader at the end as the trace grows and folds; scrolled back, the fold waits and the line they read does not move; Jump to latest lands it. A step is never counted as a new message.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Scroll the thread up before the turn ends: it stays open; press Jump to latest and it folds.", "Open a step while it runs: the run never closes it again.", "Press the hold: the ring stops, the head reads Started."],
      states: ["first", "failed", "subtask", "scrolled", "returned", "first-more-contrast", "more-contrast", "first-forced-colours", "forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 640,
      demo: ({ state }) => <BubbleRun state={state} />,
    },
    {
      id: "tint",
      name: "On the bubble tints",
      intro: "The same turn, finished and opened by the reader, on the tints of #206: Plum (the lowest tertiary and warning contrast on their fill in the sweep), Cobalt, Stone, Pine, Slate and neutral; then Plum arrived (the selected wash) and Plum with text selected across a step and the answer.",
      decisions: [
        "A MessageBlock in theirs draws nothing, on the neutral fill and under every tint; the trace reads Basalt's public inks on their fill.",
        "Their fill is a whisper at a fixed lightness: tertiary holds 4.97:1 at worst on it, Failed in status-danger 5.95:1 and the warning triangle 3.82:1; arrived, tertiary is drawn as secondary, danger holds 5.09:1 and the triangle 3.27:1.",
        "Selected text in a trace takes the bubble's band and ink (primary), never a row's secondary or tertiary: the rows' ink is now a private name of the trace's own.",
        DECIDED,
        NOT_REVIEWED,
      ],
      tryIt: ["Select from a step's sentence into the answer: one band, one ink."],
      states: ["cobalt", "stone", "pine", "slate", "neutral", "arrived", "selected", "more-contrast", "forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 760,
      demo: ({ state }) => {
        const name = state.replace(/-(more-contrast|forced-colours)$/, "");
        return <Tinted key={state} choice={TINTS[name] !== undefined ? TINTS[name]! : TINTS.default!} arrived={name === "arrived"} select={name === "selected"} />;
      },
    },
    {
      id: "measure",
      name: "The bubble's measure, before and after",
      intro: "Three moments of one agent message. Before (main): the bubble's fit-content track gives a trace no width, so it is a slit until words arrive, and widens with the answer. After: it is its full measure from the trace's first frame.",
      decisions: ["The fix is draft A's: a track that holds a trace is minmax(0, the measure), on either side.", DECIDED, NOT_REVIEWED],
      tryIt: ["Compare the three bubbles' widths."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 640,
      demo: ({ state }) => <Measure before={state === "before"} />,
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
