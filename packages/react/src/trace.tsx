import { ArrowsOutSimpleIcon } from "@phosphor-icons/react/dist/csr/ArrowsOutSimple";
import * as React from "react";

import { DisclosureRow, DisclosureShell } from "./disclosure-row";
import { DotSep } from "./dot-sep";
import { GoArrow } from "./go-arrow";
import { Icon } from "./icon";
import { glyphStill } from "./glyph-still";
import { useLoops } from "./loops";
import { NewTabGlyph, NewTabWords, opensNewTab } from "./new-tab";
import { STAGE_WORDS, formatRunTime } from "./run-format";
import type { Moment, RunTimeGrain, RunTimeScale, StageState } from "./run-format";
import { rendered } from "./run-stage";
import { RunTimer, useRunTimeScale } from "./run-timer";
import { warnRun } from "./run-warn";
import { safeHref } from "./safe-href";
import { StageFaces } from "./stage-faces";
import { InTrace } from "./trace-context";
import { tracePort } from "./trace-port";
import type { TracePort } from "./trace-port";
import type { IconComponent } from "./types";
import { join } from "./utils";

declare const process: { env: { NODE_ENV?: string } };

// ---- The agent trace (the agent-trace council, `.review/council/agent-trace/decision.md`; DECISIONS 478, 482, 486): the rows (PR 1), the turn and streaming (PR 2), the bubble (PR 3) ----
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
// The turn (`Trace`) is one head row that folds the turn's steps: "Working", then "Worked for 19 s", its mark always `StageMark`'s (a turn that passed
// shows the check once). What opens by itself: the turn while it is queued, running or retrying, folding when it ends success (any other ending stays
// open); a step holding a thought or a sub-task while it runs; output once, when it fails or warns, closing when its retry passes. The reader wins: a part
// moves by itself only while untouched (a press on its row, or on any row inside it, makes it theirs for good; so does find-in-page), never over their
// focus or a selection that touches its detail (the part stays open and becomes theirs), and never under what they read: above the end of what scrolls
// the trace a close waits, and so does an opening that is not wholly below what they see, and both are read again when they return. The mark, the drawn
// word, the result and the announcer never wait. A panel that holds a `TraceList` stays mounted while closed (`hidden="until-found"`), so a nested choice
// survives a parent's fold; one holding output or a thought is unmounted. Focus moves only when a part goes from open to closed with focus inside its
// detail, and then to its own row. A row that arrives fades in (`duration-base`, `ease-out`, opacity only; 100ms under reduced motion; at once under the
// hold). A `Terminal` inside a trace is never a `log` (trace-context.ts).
//
// In a `Message` bubble (PR 3) a trace is in theirs, in a `MessageBlock`, above the answer: the bubble's track takes its full measure from the trace's first
// frame (the trace is an inline-size container, so a `fit-content` bubble would give it no width), and what it draws reads Basalt's public inks on their fill,
// which every tint keeps (the tokens' tests sweep it). At 390 it is the narrow form. Never in the reader's own bubble; development warns there, and outside a `MessageBlock`. The reader's
// rules read the thread's port as they read any scroller: `useFollowEnd` brings a following reader to the end, and that scroll is what lands a part that
// waited. Nothing here runs at import.

/**
 * The word said, visually hidden, before a passed step's sentence: "Done" (the owner, DECISIONS 494, from the words review), since "Passed: Thought about…"
 * reads oddly for a thought or a read; and before an app's own `head` on a turn that passed (the owner, DECISIONS 503). One constant, no prop; an app's
 * `word` still replaces it. The rest of the run family keeps `STAGE_WORDS.success`.
 */
const PASSED_WORD = "Done";

/** Drawn before the sentence: every state's word but running's and passed's (their tense carries them), and any word the app gives. */
const DRAWN: Record<StageState, boolean> = { idle: true, queued: true, running: false, success: false, failed: true, skipped: true, canceled: true, retrying: true, warning: true };

/** Who opened or closed a part: the reader's press (or find-in-page), or the run. */
export type TraceOpenBy = "reader" | "run";

/** How many `TraceList`s hold this one: 0 for the root (a flat record, or the turn's own steps). */
const ListDepth = /* @__PURE__ */ React.createContext(0);
/** The trace's root port (made by `Trace`, or by a root `TraceList` with no turn around it). */
const RootPort = /* @__PURE__ */ React.createContext<TracePort | null>(null);
/** The part that holds this row (the turn, or a step's detail): a press inside touches it, and it touches the part that holds it. */
const PartTouch = /* @__PURE__ */ React.createContext<(() => void) | null>(null);
/** Set by a step's detail: a `TraceList` inside it says it has mounted, and from then the step keeps its panel mounted. */
const ListHost = /* @__PURE__ */ React.createContext<(() => void) | null>(null);
/** Whether the list a row stands in has drawn its first frame: a row that mounts after it is an arrival, and fades in. */
const ListDrawn = /* @__PURE__ */ React.createContext<React.RefObject<boolean> | null>(null);

// ---- What opens by itself (section 8)

/** When a part opens by itself: the turn's rule, or a step's `autoOpen`. */
type Rule = "turn" | "running" | "failure" | "never";

/**
 * What the run wants a part to be once its state is `state`, from what it wanted before: the turn opens while queued, running or retrying and closes when it
 * ends success; a thought or sub-task opens while it runs or retries and closes when it ends success; output opens when it fails or warns and closes when
 * its retry passes. Any other state leaves the want as it was (a turn that failed stays open; output stays open through its retry).
 */
function wantFor(rule: Rule, state: StageState, was: boolean): boolean {
  if (rule === "never") return false;
  if (state === "success") return false;
  if (rule === "turn") return state === "queued" || state === "running" || state === "retrying" ? true : was;
  if (rule === "running") return state === "running" || state === "retrying" ? true : was;
  return state === "failed" || state === "warning" ? true : was;
}

/** Focus is inside `node`. */
const holdsFocus = (node: Element) => { const active = document.activeElement; return !!active && active !== document.body && node.contains(active); };
/** A selected range touches `node`: it starts in it, ends in it or runs across it, dragged either way (never the anchor alone). */
function holdsSelection(node: Node) {
  const selection = document.getSelection();
  if (!selection) return false;
  for (let i = 0; i < selection.rangeCount; i += 1) {
    const range = selection.getRangeAt(i);
    if (!range.collapsed && range.intersectsNode(node)) return true;
  }
  return false;
}
const panelOf = (host: HTMLElement | null) => host?.querySelector<HTMLElement>(":scope > .basalt-disclosure > .basalt-disclosure-panel") ?? null;
const rowOf = (host: HTMLElement | null) => host?.querySelector<HTMLElement>(":scope > .basalt-disclosure > .basalt-disclosure-row") ?? null;

interface PartOptions {
  rule: Rule;
  state: StageState;
  /** The part arrived after its list's first frame (output that arrives failed has turned failed, and opens). */
  arrival: boolean;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, by: TraceOpenBy) => void;
  /** The turn's own port (it makes it; a step reads the root's). */
  port?: TracePort | null;
}

/**
 * One part that folds (the turn, or a fold step): its effective open state, the reader's press, the touch it hands to the rows inside it, and the run's
 * opening and closing under the reader's rules. Controlled (`open` given), Basalt never opens or closes it, and still calls `onOpenChange(next, "run")`
 * when the run would, under the same rules.
 */
function usePart({ rule, state, arrival, open: controlled, defaultOpen, onOpenChange, port: own }: PartOptions) {
  const rootPort = React.useContext(RootPort);
  const port = own ?? rootPort;
  const parentTouch = React.useContext(PartTouch);
  const host = React.useRef<HTMLElement | null>(null);
  const [initial] = React.useState(() => (rule === "failure" && !arrival ? false : wantFor(rule, state, false)));
  // A part that wants to be open when it first draws opens with no motion only where nothing moves: present when its list first drew, or arriving while
  // the reader is at the end. An arrival above a reader scrolled back starts closed and asks the reader's rules on its first frame (rule 4), as does a
  // controlled part (the app hears `onOpenChange(true, "run")`).
  const [auto, setAuto] = React.useState(() => initial && controlled === undefined && (!arrival || !port || port.atEnd()));
  // The reader's choice (and an app's `defaultOpen`): once there is one, nothing opens or closes the part by itself again.
  const [choice, setChoice] = React.useState<boolean | null>(defaultOpen ?? null);
  const [by, setBy] = React.useState<TraceOpenBy | undefined>(undefined);
  const { held } = useLoops();
  const open = controlled ?? choice ?? auto;
  const live = React.useRef({ want: initial, open, touched: defaultOpen !== undefined, controlled, onOpenChange, parentTouch, stop: null as (() => void) | null });
  live.current.open = open;
  live.current.controlled = controlled;
  live.current.onOpenChange = onOpenChange;
  live.current.parentTouch = parentTouch;

  const stopWaiting = () => { live.current.stop?.(); live.current.stop = null; };
  // Touched: the part is the reader's from now, as it is now. A part that would have closed under focus or a selection becomes theirs the same way.
  const claim = () => {
    const l = live.current;
    if (l.touched) return;
    l.touched = true;
    stopWaiting();
    if (l.controlled === undefined) setChoice(l.open);
  };
  const attempt = () => {
    const l = live.current;
    if (l.touched || l.want === l.open) { stopWaiting(); return; }
    const next = l.want;
    const el = host.current;
    const atEnd = port ? port.atEnd() : true;
    // Rule 3, a close waits above the end; rule 4, so does an opening unless the part is wholly below what the port shows.
    const waits = next ? !atEnd && !(el && port?.below(el)) : !atEnd;
    if (waits) {
      if (!l.stop && port) l.stop = port.whenAtEnd(() => { stopWaiting(); attempt(); });
      return;
    }
    stopWaiting();
    // Rule 2: focus or a selection inside the detail gives the close up, and the part becomes the reader's.
    const panel = panelOf(el);
    if (!next && panel && (holdsFocus(panel) || holdsSelection(panel))) { claim(); return; }
    // The run's own move, controlled or not: under the hold it lands at once whoever applies it.
    setBy("run");
    if (l.controlled === undefined) setAuto(next);
    l.onOpenChange?.(next, "run");
  };

  // A change of state (or of rule: a row that became a fold when its detail arrived): the want moves, and the part follows it if the reader's rules allow
  // (the mark, word and time already changed with the render).
  const key = `${rule}:${state}`;
  const seen = React.useRef(key);
  React.useLayoutEffect(() => {
    if (seen.current === key) return;
    seen.current = key;
    live.current.want = wantFor(rule, state, live.current.want);
    attempt();
  });
  React.useEffect(() => () => stopWaiting(), []);
  // A part whose first frame is not what the run wants (an arrival above the reader, or a controlled part) asks the reader's rules once it is in the page.
  React.useLayoutEffect(() => {
    if (live.current.want !== live.current.open) attempt();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Focus moves only when the effective state goes from open to closed with focus inside the detail, and then to the part's own row.
  const was = React.useRef(open);
  React.useLayoutEffect(() => {
    if (was.current && !open) {
      const panel = panelOf(host.current);
      if (panel && holdsFocus(panel)) rowOf(host.current)?.focus();
    }
    was.current = open;
  }, [open]);

  /** The reader's press on the part's own row (or find-in-page opening it). */
  const press = (next: boolean) => {
    const l = live.current;
    l.touched = true;
    stopWaiting();
    if (l.controlled === undefined) setChoice(next);
    setBy("reader");
    l.parentTouch?.();
    l.onOpenChange?.(next, "reader");
  };
  /** A press on any row inside: this part and every part that holds it are the reader's. */
  const touch = React.useCallback(() => { claim(); live.current.parentTouch?.(); }, []);
  // Under the hold the run's own fold lands at once: the panel (the stylesheet, by `data-by`) and the row's chevron (no morph).
  return { host, open, by, still: held && by === "run", press, touch };
}

/** A duration token in milliseconds, read off the element (the script never writes its own number). */
const tokenMs = (el: Element, name: string) => {
  const value = getComputedStyle(el).getPropertyValue(name).trim();
  return value.endsWith("ms") ? Number.parseFloat(value) : Number.parseFloat(value) * 1000;
};

/** A row that arrives after its list's first frame fades in: `duration-base` on `ease-out`, opacity only; `duration-fast` under reduced motion; at once under the hold or in print. */
function useArrival(ref: React.RefObject<HTMLElement | null>) {
  const drawn = React.useContext(ListDrawn);
  const [arrival] = React.useState(() => drawn?.current === true);
  const { held } = useLoops();
  const fade = React.useRef<Animation | null>(null);
  React.useLayoutEffect(() => {
    const el = ref.current;
    if (!arrival || !el || held || typeof el.animate !== "function" || window.matchMedia?.("print").matches) return;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    fade.current = el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: tokenMs(el, reduced ? "--basalt-duration-fast" : "--basalt-duration-base") || 0, easing: getComputedStyle(el).getPropertyValue("--basalt-ease-out").trim() || "ease-out" });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // The hold lands a fade in flight at once.
  React.useEffect(() => { if (held) fade.current?.finish(); }, [held]);
  return arrival;
}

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
  /**
   * When the row opens by itself, until the reader touches it: `"running"` (a thought, a sub-task, a tool whose output arrives live: open while it runs or
   * retries, closed once it ends success), `"failure"` (output: closed, opened once when it fails or warns, kept open through the retry, closed when the retry
   * passes) or `"never"`. Left out: `"running"` when a direct child is a `TraceList` or a `TraceThought`, else `"failure"`. An app that wraps either in its
   * own component says it here.
   */
  autoOpen?: "running" | "failure" | "never";
  /** Controlled: Basalt never opens or closes the row, and still calls `onOpenChange(next, "run")` when the run would. */
  open?: boolean;
  /** The app's starting choice: given, the row is the reader's from the first frame and never moves by itself. */
  defaultOpen?: boolean;
  /** Called when the row opens or closes; `by` is "reader" for a press (or find-in-page), "run" when it moved by itself. */
  onOpenChange?: (open: boolean, by: TraceOpenBy) => void;
  /** A fold row's sentence wraps while closed too. */
  wrap?: boolean;
  /** Keep a closed output in the document for find-in-page, which then opens it (a detail that holds a `TraceList` is always kept). */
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
  /** The row's `id`, on its `li` (a link to one step). */
  id?: string;
  className?: string;
}

/** The seat: the state's mark, or a passed step's kind, in one face stack. */
function Seat({ state, icon }: { state: StageState; icon?: IconComponent }) {
  return <StageFaces state={state} passed={icon} />;
}

/** One row of a trace. See the module note. */
export function TraceStep({
  title, state = "success", icon, word, result, start, end, carried, since, format, spoken, children, autoOpen, open, defaultOpen, onOpenChange, wrap = false,
  hiddenUntilFound, href, target, rel, newTabLabel, onPress, id, className,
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

  // The row and its rules, whatever its form now (a step that is plain while it runs can become an overlay opener once it has passed).
  const item = React.useRef<HTMLLIElement | null>(null);
  const arrival = useArrival(item);
  // The default reads the step's direct children: a thought or a sub-task follows its run; anything else is output, opened once by a failure or a warning.
  const directList = React.Children.toArray(children).some((child) => React.isValidElement(child) && child.type === TraceList);
  // Only a fold opens: a link, an overlay opener and a plain row have no detail, so the run never proposes one (and never calls `onOpenChange` for one).
  const rule: Rule = form !== "fold" ? "never" : autoOpen ?? (directList || React.Children.toArray(children).some((child) => React.isValidElement(child) && child.type === TraceThought) ? "running" : "failure");
  const part = usePart({ rule, state, arrival, open, defaultOpen, onOpenChange });
  const Still = glyphStill();
  const host = part.host;
  const setHost = React.useCallback((el: HTMLLIElement | null) => { item.current = el; host.current = el; }, [host]);
  // A panel that holds a list stays mounted while closed, from the first time a list in it mounts (through the app's own wrapper too) or from the first frame for a direct list.
  const [holdsList, setHoldsList] = React.useState(directList);
  const hostList = React.useCallback(() => setHoldsList(true), []);
  const parentTouch = React.useContext(PartTouch);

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
  const meta = facts(result, timed ? <RunTimer start={start} end={end} carried={carried} since={since} format={format} spoken={spoken} whenHeld="hidden" /> : null);

  const li = (row: React.ReactNode) => (
    <li ref={setHost} id={id} className={join("basalt-trace-step", className)} data-state={state} data-form={form} data-facts={meta ? "" : undefined} data-word={drawn ? "" : undefined}>
      {row}
    </li>
  );

  if (form === "fold") {
    return li(
      <Still.Provider value={part.still}>
      <DisclosureRow
        title={sentence}
        mark={<Seat state={state} icon={icon} />}
        meta={meta}
        wrap={wrap}
        open={part.open}
        hiddenUntilFound={hiddenUntilFound || holdsList || directList}
        onOpenChange={part.press}
        data-by={part.by}
      >
        <PartTouch.Provider value={part.touch}>
          <ListHost.Provider value={hostList}>
            <Still.Provider value={false}>{children}</Still.Provider>
          </ListHost.Provider>
        </PartTouch.Provider>
      </DisclosureRow>
      </Still.Provider>,
    );
  }

  const cue = form === "link" ? (newTab ? <NewTabGlyph /> : <GoArrow />) : form === "overlay" ? <Icon icon={ArrowsOutSimpleIcon} size={16} /> : null;
  const inside = <DisclosureShell mark={<Seat state={state} icon={icon} />} title={sentence} meta={meta} end={cue} />;
  // A press on a link or an overlay opener touches every part that holds it, so a turn the reader is working in never folds under them (or behind their sheet).
  return li(
    <div className="basalt-disclosure" data-marked="" data-wrap="">
      {form === "link" ? (
        <a className="basalt-disclosure-row" href={safe!} target={target} rel={safeRel(target, rel)} data-new-tab={newTab ? "" : undefined} onClick={() => parentTouch?.()}>{inside}</a>
      ) : form === "overlay" ? (
        <button type="button" className="basalt-disclosure-row" aria-haspopup="dialog" onClick={(event) => { parentTouch?.(); onPress?.(event.currentTarget); }}>{inside}</button>
      ) : (
        <div className="basalt-disclosure-row">{inside}</div>
      )}
    </div>,
  );
}

/**
 * A row's facts: a hidden ", " before them and between them, so the row is heard with its pauses ("Failed: Query the error rate, HTTP 503, 1.3 s"); the result,
 * then the time's seat. The dot is drawn only in the narrow form; at the row's end the time's seat starts space-3 after the result.
 */
function facts(result: React.ReactNode, time: React.ReactNode) {
  const hasResult = rendered(result);
  const hasTime = rendered(time);
  if (!hasResult && !hasTime) return undefined;
  return (
    <>
      <span className="basalt-said">, </span>
      {hasResult ? <span className="basalt-trace-result">{result}</span> : null}
      {hasResult && hasTime ? <DotSep spaced className="basalt-trace-dot" /> : null}
      {time}
    </>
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
  // Inside a turn, the turn owns the scale (its head's time is in the same column) and the port; a root list with no turn makes its own.
  const inherited = React.useContext(RootPort);
  const owns = root && inherited === null;
  const { provide } = useRunTimeScale(timeScale);
  const [port] = React.useState(() => tracePort(() => ref.current));
  React.useEffect(() => (owns ? port.start() : undefined), [owns, port]);
  // Its first frame drawn: a row that mounts after it is an arrival.
  const drawn = React.useRef(false);
  React.useEffect(() => { drawn.current = true; }, []);
  // A list inside a step's detail tells the step it is there, so the step keeps its panel mounted while closed from now on.
  const host = React.useContext(ListHost);
  React.useLayoutEffect(() => { if (!root) host?.(); }, [root, host]);
  if (process.env.NODE_ENV !== "production") {
    if (!label && !props["aria-label"] && !props["aria-labelledby"]) warnRun("TraceList", "name the list with `label` (the agent's steps; a sub-task's own steps).");
    if (depth >= 2) warnRun("TraceList", "a trace nests two levels below its turn at most: flatten the rest into the step's output, or open it in a Sheet.");
  }
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" || !root) return;
    // In a bubble (PR 3): theirs only, in a MessageBlock (the trace paints Basalt's own inks, as a DisclosureRow does).
    const bubble = ref.current?.closest(".basalt-message-bubble");
    if (!bubble) return;
    const block = ref.current?.closest(".basalt-message-block");
    if (bubble.closest(".basalt-message[data-own]")) warnRun("TraceList", "a trace is never in the reader's own bubble: it is the agent's work, in the agent's message.");
    else if (!block || !bubble.contains(block)) warnRun("TraceList", "in a Message bubble a trace goes in a MessageBlock (it paints Basalt's own inks, as a DisclosureRow does).");
  }, [root]);
  const list = (
    // An explicit list role: WebKit exposes a list drawn with no markers, outside a navigation landmark, as a group, so list navigation would miss the
    // steps and a sub-task's boundary (as Stream and ActivityList already say). Its items stay listitems.
    <ol role="list" {...props} ref={ref} aria-label={label ?? props["aria-label"]} className={join("basalt-trace-list", className)} data-root={root ? "" : undefined}>
      <ListDepth.Provider value={depth + 1}>
        <ListDrawn.Provider value={drawn}>{children}</ListDrawn.Provider>
      </ListDepth.Provider>
    </ol>
  );
  if (!owns) return list;
  // Only the root sets the scale, so every time in the trace, nested ones too, is one column of one width.
  return (
    <RootPort.Provider value={port}>
      <InTrace.Provider value={true}>{provide(list)}</InTrace.Provider>
    </RootPort.Provider>
  );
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

// ---- The turn (PR 2) ----

export interface TraceProps extends Omit<React.ComponentProps<"div">, "children" | "title" | "onChange"> {
  /** Names the list of steps ("Incident agent's steps"). */
  label: string;
  /** The turn's state, any of the nine. */
  state: StageState;
  /** When the turn started; with `end`, its time is frozen. */
  start?: Moment;
  end?: Moment;
  /** What earlier attempts took (`RunTimer`'s `carried`); give `since` with it. */
  carried?: number;
  since?: Moment;
  /** The app's word for the turn's state ("Waiting for approval", "Retrying, 2 of 3", "Timed out"): drawn alone as the line, in its state's ink, the time after it. */
  word?: string;
  /**
   * The head's whole line, replacing the default for its state; Basalt says the state's word before it, hidden (`word`, else "Done" for a turn that passed,
   * the trace's own word, DECISIONS 494 and 503, else `STAGE_WORDS[state]`), so the line does not repeat it. `time` is an ended turn's.
   */
  head?: (state: StageState, time: string | undefined) => React.ReactNode;
  /** A short fact after the head's words ("6 steps, 1 retried"): the turn's direct rows, a step retried counted once. */
  result?: React.ReactNode;
  /** One scale for every time in the turn, the head's too (`RunTimer`'s). */
  timeScale?: RunTimeScale;
  /** Controlled: Basalt never opens or closes the turn, and still calls `onOpenChange(next, "run")` when the run would. */
  open?: boolean;
  /** The app's starting choice: given, the turn is the reader's from the first frame (a run's record on a page: `defaultOpen`). */
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, by: TraceOpenBy) => void;
  /** `TraceStep` rows, oldest first, append-only. */
  children: React.ReactNode;
}

/** The head's default lines are written from the state's word; only failed's word is drawn in its own ink ("Failed" in status-danger at 500). */
function defaultLine(state: StageState, time: React.ReactNode) {
  switch (state) {
    case "idle": return "Not started";
    case "queued": return "Queued";
    case "running": return "Working";
    case "retrying": return "Retrying";
    case "success": return time ? <>Worked for {time}</> : "Worked";
    case "warning": return time ? <>Finished with a warning in {time}</> : "Finished with a warning";
    case "failed": return <><span className="basalt-trace-word" data-state="failed">Failed</span>{time ? <> after {time}</> : null}</>;
    case "skipped": return "Skipped";
    case "canceled": return time ? <>Canceled after {time}</> : "Canceled";
  }
}

const unfinished = (state: StageState) => state === "queued" || state === "running" || state === "retrying";
const ended = (state: StageState) => state === "success" || state === "warning" || state === "failed" || state === "canceled";

/**
 * An agent's turn: one head row ("Working", then "Worked for 19 s") that folds the turn's steps, which start on the head's line. See the module note. The head's
 * mark is always `StageMark`'s, and it is the one place every state's word is drawn. The turn's own steps panel stays mounted while closed, so find-in-page
 * reaches a folded turn's sentences and every nested row keeps the reader's choice.
 */
export function Trace({
  label, state, start, end, carried = 0, since, word, head, result, timeScale = "seconds", open, defaultOpen, onOpenChange, children, className, ...props
}: TraceProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const [port] = React.useState(() => tracePort(() => root.current));
  React.useEffect(() => port.start(), [port]);
  const { provide } = useRunTimeScale(timeScale);
  const part = usePart({ rule: "turn", state, arrival: false, open, defaultOpen, onOpenChange, port });
  const Still = glyphStill();
  const host = part.host;
  const setHost = React.useCallback((el: HTMLDivElement | null) => { host.current = el; }, [host]);

  // An ended turn's time, in the line: formatRunTime's, tenths under a second ("0.4 s", never "0 s"), whole seconds cut to a minute ("19 s"), then
  // "12 min 34 s" and up, in a `time` with the ISO duration. `carried` is added first. With no `start` or `end` the line is the words alone.
  const from = start === undefined ? undefined : new Date(start).getTime();
  const to = end === undefined ? undefined : new Date(end).getTime();
  const length = from !== undefined && to !== undefined ? Math.max(0, to - from + carried) : undefined;
  const written = length === undefined || !ended(state) ? undefined : formatRunTime(length, "exact", { whole: length >= 1000 });
  const time = written ? <time dateTime={written.dateTime}>{written.text}</time> : null;

  // The line: the app's `head` (the state's word said before it), the app's `word` alone, or the state's default line.
  const line = head ? (
    <><span className="basalt-visually-hidden">{word ?? (state === "success" ? PASSED_WORD : STAGE_WORDS[state])}: </span>{head(state, written?.text)}</>
  ) : word !== undefined ? (
    <span className="basalt-trace-word" data-state={state}>{word}</span>
  ) : defaultLine(state, time);
  // The time's seat: a running head's (ticking; "Started 2:41 PM" under the hold, in a seat that holds that form from the first frame), and with the app's
  // `word`, the time ticking while unfinished and frozen once ended (given its `end`). An ended default or `head` line carries its time in its words.
  // An ended turn's word with no `end` has no time to show: it is not drawn rather than counted on.
  const seat = start !== undefined && (unfinished(state) || (word !== undefined && head === undefined && end !== undefined));
  const meta = facts(result, seat ? <RunTimer start={start} end={end} carried={carried} since={since} whenHeld="started" /> : null);

  return (
    <div {...props} ref={root} className={join("basalt-trace", className)} data-state={state}>
      <RootPort.Provider value={port}>
        <InTrace.Provider value={true}>
          {provide(
            <div ref={setHost} className="basalt-trace-step basalt-trace-head" data-state={state} data-form="fold" data-facts={meta ? "" : undefined}>
              <Still.Provider value={part.still}>
                <DisclosureRow title={line} mark={<StageFaces state={state} />} meta={meta} open={part.open} hiddenUntilFound onOpenChange={part.press} data-by={part.by}>
                  <PartTouch.Provider value={part.touch}>
                    <ListHost.Provider value={null}>
                      <Still.Provider value={false}>
                        <TraceList label={label} timeScale={timeScale}>{children}</TraceList>
                      </Still.Provider>
                    </ListHost.Provider>
                  </PartTouch.Provider>
                </DisclosureRow>
              </Still.Provider>
            </div>,
          )}
        </InTrace.Provider>
      </RootPort.Provider>
    </div>
  );
}
