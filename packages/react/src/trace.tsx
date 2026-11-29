import { ArrowsOutSimpleIcon } from "@phosphor-icons/react/dist/csr/ArrowsOutSimple";
import * as React from "react";

import { DisclosureRow, DisclosureShell } from "./disclosure-row";
import { DotSep } from "./dot-sep";
import { GoArrow } from "./go-arrow";
import { Icon } from "./icon";
import { NewTabGlyph, NewTabWords, opensNewTab } from "./new-tab";
import { STAGE_WORDS } from "./run-format";
import type { Moment, RunTimeGrain, RunTimeScale, StageState } from "./run-format";
import { rendered } from "./run-stage";
import { RunTimer, useRunTimeScale } from "./run-timer";
import { warnRun } from "./run-warn";
import { safeHref } from "./safe-href";
import { StageFaces } from "./stage-faces";
import type { IconComponent } from "./types";
import { join } from "./utils";

declare const process: { env: { NODE_ENV?: string } };

// ---- The agent trace, PR 1: the rows (the agent-trace council, `.review/council/agent-trace/decision.md`; DECISIONS 478, 482, 486) ----
// An agent's work as a list of sentence rows on `DisclosureRow`'s grid and the run family's marks, words and timer: no second status system. A row is
// the mark's 16px seat, space-2, the sentence (text-sm, 400), the meta (a result in tertiary at text-xs, then the time in `RunTimer`'s seat, space-3
// apart) and the 16px end seat, on every row, so the times end at one x from the first row. Four forms: a fold (a button that opens its detail: output, a
// `TraceThought` or a nested `TraceList`), a link (an `a`), an overlay opener (a button with `aria-haspopup="dialog"`) and a plain row. A fold's sentence
// is cut while closed and wraps open (`DisclosureRow`'s rule); the other three always wrap, since they cannot be opened. 28 tall with a fine pointer, 44
// on touch and under 720. Hover lifts the sentence to primary and the meta to secondary, on interactive rows only; no wash, rim, fill or divider.
//
// The seat: every state draws its `StageMark` except passed, whose seat holds the step's kind glyph (the one exception to "a passed stage is its outline
// check"; the owner, DECISIONS 482). The ring fades straight to the kind, in StageMark's own face stack. Every state's word but running's and passed's is
// drawn before the sentence with a colon ("Failed: Query the error rate"); those two are said, visually hidden, in the same place. So only a passed row
// has a kind glyph and no drawn word. A passed step with no `icon` keeps the check.
//
// Under 340 of the trace's own width (the root list is its container) the result and time go under the sentence, a middle dot between them, and the
// end seat stays on the first line; heights there are minimums (44 on touch for one sentence line and one facts line, 46 with a fine pointer).
// Depth is indent only (the detail's 24), two levels below the turn at most, with no guide line.
//
// What opens by itself, the reader's rules, the turn's head (`Trace`), kept-mounted lists, the `Terminal` context and an arriving row's fade are PR 2.
// Nothing here runs at import.

/**
 * The word said, visually hidden, before a passed step's sentence: "Done" (the owner, DECISIONS 494, from the words review), since "Passed: Thought about…"
 * reads oddly for a thought or a read. One constant, no prop; an app's `word` still replaces it. The rest of the run family keeps `STAGE_WORDS.success`.
 */
const PASSED_WORD = "Done";

/** Drawn before the sentence: every state's word but running's and passed's (their tense carries them), and any word the app gives. */
const DRAWN: Record<StageState, boolean> = { idle: true, queued: true, running: false, success: false, failed: true, skipped: true, canceled: true, retrying: true, warning: true };

/** Who opened or closed a part: the reader's press, or the run (PR 2). */
export type TraceOpenBy = "reader" | "run";

/** How many `TraceList`s hold this one: 0 for the root (a flat record, or the turn's own steps). */
const ListDepth = /* @__PURE__ */ React.createContext(0);

const safeRel = (target: string | undefined, rel: string | undefined) =>
  opensNewTab(target) ? [...new Set([...(rel?.split(/\s+/).filter(Boolean) ?? []), "noopener", "noreferrer"])].join(" ") : rel;

export interface TraceStepProps {
  /** The sentence, in its state's tense: "Searching deploys" while it runs, "Searched deploys" once it passed. `code` in it is Geist Mono at the row's size. */
  title: React.ReactNode;
  /** Any of the nine states. Left out: passed. */
  state?: StageState;
  /** The step's kind at 16, shown in the seat once it has passed: a core glyph (`SearchGlyph`, `EditGlyph`), a `TraceKind` module, or the app's Phosphor Bold glyph. */
  icon?: IconComponent;
  /** The app's word for the state ("Retrying, 2 of 3", "Waiting for approval", "Canceled by Dana"). Always drawn, in its state's ink, before the sentence. */
  word?: string;
  /** One fact before the time: "3 deploys", "HTTP 503", a `TraceDiff`. It wraps inside the row when it is too long for its room. */
  result?: React.ReactNode;
  /** When the step (this attempt) started. Given, the row holds its time's seat from its first frame. */
  start?: Moment;
  end?: Moment;
  /** What earlier attempts took (`RunTimer`'s `carried`); give `since` with it. */
  carried?: number;
  since?: Moment;
  /** Writes the step's time (see `RunTimer`'s `format`). */
  format?: (ms: number, grain: RunTimeGrain) => string;
  /** Says the step's time (see `RunTimer`'s `spoken`). */
  spoken?: (ms: number, grain: RunTimeGrain) => string;
  /** The detail: output (`Terminal`, `CodeBlock wrap`), a `TraceThought`, or a nested `TraceList`. Given, the row folds. */
  children?: React.ReactNode;
  open?: boolean;
  defaultOpen?: boolean;
  /** Called when the row opens or closes; `by` is "reader" for a press. */
  onOpenChange?: (open: boolean, by: TraceOpenBy) => void;
  /** A fold row's sentence wraps while closed too. */
  wrap?: boolean;
  /** Keep a closed detail in the document for find-in-page, which then opens it. */
  hiddenUntilFound?: boolean;
  /**
   * A link row (checked with `safeHref`; one it refuses is drawn as a plain row and development warns). Its end seat holds the core right arrow, or with
   * `target="_blank"` the new-tab arrow and the hidden words, and `rel` gains `noopener noreferrer` (DECISIONS 95): there is no prop for the cue.
   */
  href?: string;
  target?: string;
  rel?: string;
  /** The words a row that opens a new tab adds to its name, for translation. Default "(opens in a new tab)". */
  newTabLabel?: string;
  /** An overlay row: a button with `aria-haspopup="dialog"`. The app opens its `Sheet` or `Dialog`; `opener` is the row, for the overlay's `finalFocus`. */
  onPress?: (opener: HTMLElement) => void;
  className?: string;
}

/** The seat: the state's mark, or a passed step's kind, in one face stack. */
function Seat({ state, icon }: { state: StageState; icon?: IconComponent }) {
  return <StageFaces state={state} passed={icon} />;
}

/** One row of a trace. See the module note. */
export function TraceStep({
  title, state = "success", icon, word, result, start, end, carried, since, format, spoken, children, open, defaultOpen, onOpenChange, wrap = false,
  hiddenUntilFound, href, target, rel, newTabLabel, onPress, className,
}: TraceStepProps) {
  const safe = href === undefined ? null : safeHref(href);
  const hasDetail = rendered(children);
  if (process.env.NODE_ENV !== "production") {
    if (href !== undefined && safe === null) warnRun("TraceStep", `\`href\` ${JSON.stringify(href)} is not a safe link (safeHref refused it): the row is drawn as a plain row.`);
    if ((href !== undefined || onPress) && hasDetail) warnRun("TraceStep", "a step is one form: a link or an overlay row draws no detail. Give the detail to a fold row, or open it in the overlay.");
    if (href !== undefined && onPress) warnRun("TraceStep", "`href` and `onPress` together: the row is a link, and `onPress` is not called.");
  }
  const form = safe !== null ? "link" : href === undefined && onPress ? "overlay" : href === undefined && hasDetail ? "fold" : "plain";
  const newTab = form === "link" && opensNewTab(target);

  const drawn = word !== undefined || DRAWN[state];
  const said = word ?? (state === "success" ? PASSED_WORD : STAGE_WORDS[state]);
  const sentence = (
    <>
      {drawn ? <><span className="basalt-trace-word" data-state={state}>{said}:</span>{" "}</> : <span className="basalt-visually-hidden">{said}: </span>}
      {title}
      {newTab ? <NewTabWords label={newTabLabel} /> : null}
    </>
  );
  const timed = start !== undefined;
  const hasResult = rendered(result);
  // The facts: a hidden ", " before them and between them, so the row is heard with its pauses ("Failed: Query the error rate, HTTP 503, 1.3 s"). The dot is
  // drawn only in the narrow form; at the row's end the time's seat starts space-3 after the result.
  const meta = hasResult || timed ? (
    <>
      <span className="basalt-said">, </span>
      {hasResult ? <span className="basalt-trace-result">{result}</span> : null}
      {hasResult && timed ? <DotSep spaced className="basalt-trace-dot" /> : null}
      {timed ? <RunTimer start={start} end={end} carried={carried} since={since} format={format} spoken={spoken} whenHeld="hidden" /> : null}
    </>
  ) : undefined;

  const item = (row: React.ReactNode) => (
    <li className={join("basalt-trace-step", className)} data-state={state} data-form={form} data-facts={meta ? "" : undefined} data-word={drawn ? "" : undefined}>
      {row}
    </li>
  );

  if (form === "fold") {
    return item(
      <DisclosureRow
        title={sentence}
        mark={<Seat state={state} icon={icon} />}
        meta={meta}
        wrap={wrap}
        open={open}
        defaultOpen={defaultOpen}
        hiddenUntilFound={hiddenUntilFound}
        onOpenChange={(next) => onOpenChange?.(next, "reader")}
      >
        {children}
      </DisclosureRow>,
    );
  }

  const cue = form === "link" ? (newTab ? <NewTabGlyph /> : <GoArrow />) : form === "overlay" ? <Icon icon={ArrowsOutSimpleIcon} size={16} /> : null;
  const inside = <DisclosureShell mark={<Seat state={state} icon={icon} />} title={sentence} meta={meta} end={cue} />;
  return item(
    <div className="basalt-disclosure" data-marked="" data-wrap="">
      {form === "link" ? (
        <a className="basalt-disclosure-row" href={safe!} target={target} rel={safeRel(target, rel)} data-new-tab={newTab ? "" : undefined}>{inside}</a>
      ) : form === "overlay" ? (
        <button type="button" className="basalt-disclosure-row" aria-haspopup="dialog" onClick={(event) => onPress?.(event.currentTarget)}>{inside}</button>
      ) : (
        <div className="basalt-disclosure-row">{inside}</div>
      )}
    </div>,
  );
}

export interface TraceListProps extends Omit<React.ComponentProps<"ol">, "children"> {
  /** Names the list ("Agent’s steps"; a sub-task’s: "Steps checking the database"). Required on every list; development warns. */
  label?: string;
  /** One scale for every time in the list and the lists inside it (`RunTimer`'s). Only the root list's is read. */
  timeScale?: RunTimeScale;
  /** `TraceStep` rows, oldest first, append-only. */
  children: React.ReactNode;
}

/**
 * The list of a trace's steps: an `ol` named by `label`. On its own it is a flat record with no head (a run’s record on a review page); inside a `TraceStep` it is a
 * sub-task's steps, indented to the sentence. The root list is the trace's container, for the narrow form under 340. Two levels below the turn at most: a
 * third nested list warns in development (flatten the rest into the step's output, or open it in a `Sheet`).
 */
export function TraceList({ label, timeScale = "seconds", className, children, ...props }: TraceListProps) {
  const depth = React.useContext(ListDepth);
  const root = depth === 0;
  const ref = React.useRef<HTMLOListElement>(null);
  const { provide } = useRunTimeScale(timeScale);
  if (process.env.NODE_ENV !== "production") {
    if (!label && !props["aria-label"] && !props["aria-labelledby"]) warnRun("TraceList", "name the list with `label` (the agent's steps; a sub-task's own steps).");
    if (depth >= 2) warnRun("TraceList", "a trace nests two levels below its turn at most: flatten the rest into the step's output, or open it in a Sheet.");
  }
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" || !root) return;
    // A trace in a bubble is PR 3 (the bubble's track gives a fit-content bubble no width yet).
    if (ref.current?.closest(".basalt-message-bubble")) warnRun("TraceList", "a trace in a Message bubble is not supported yet: put it in a StreamMessage, above the answer.");
  }, [root]);
  const list = (
    // An explicit list role: WebKit exposes a list drawn with no markers, outside a navigation landmark, as a group, so list navigation would miss the
    // steps and a sub-task's boundary (as Stream and ActivityList already say). Its items stay listitems.
    <ol role="list" {...props} ref={ref} aria-label={label ?? props["aria-label"]} className={join("basalt-trace-list", className)} data-root={root ? "" : undefined}>
      <ListDepth.Provider value={depth + 1}>{children}</ListDepth.Provider>
    </ol>
  );
  // Only the root sets the scale, so every time in the trace, nested ones too, is one column of one width.
  return root ? provide(list) : list;
}

export interface TraceThoughtProps extends React.ComponentProps<"div"> {}

/**
 * Reasoning, in a step's detail: secondary at text-sm, paragraphs space-2 apart, at most `size-prose-width` wide. While it streams it grows at its end with
 * no caret (a blinking caret is a loop the motion rules do not list); the row's ring says it is still going. Never a live region.
 */
export function TraceThought({ className, ...props }: TraceThoughtProps) {
  return <div {...props} className={join("basalt-trace-thought", className)} />;
}

export interface TraceDiffProps {
  added: number;
  removed: number;
  /** Says the counts. Left out: "18 lines added, 4 removed". */
  spoken?: (added: number, removed: number) => string;
  className?: string;
}

const lines = (n: number) => `${n} ${n === 1 ? "line" : "lines"}`;
const defaultDiffWords = (added: number, removed: number) => `${lines(added)} added, ${removed} removed`;

/**
 * A change's size, "+18 −4", in a step's result: tabular figures, monochrome (until the diff-colour round decides otherwise, DECISIONS 481), drawn and
 * hidden from assistive technology, with the counts said in words in its place.
 */
export function TraceDiff({ added, removed, spoken = defaultDiffWords, className }: TraceDiffProps) {
  return (
    <span className={join("basalt-trace-diff", className)}>
      <span aria-hidden="true">{`+${added}\u00a0\u2212${removed}`}</span>
      <span className="basalt-visually-hidden">{spoken(added, removed)}</span>
    </span>
  );
}
