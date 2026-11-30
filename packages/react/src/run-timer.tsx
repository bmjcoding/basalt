import * as React from "react";

import { useLoops } from "./loops";
import { Reserve } from "./reserve";
import { formatRunTime } from "./run-format";
import type { Moment, RunTimeGrain, RunTimeScale } from "./run-format";
import { formatClock, formatDay } from "./time-format";
import { warnRun } from "./run-warn";
import { join } from "./utils";

declare const process: { env: { NODE_ENV?: string } };

// ---- A run's time (DECISIONS 316, 1.9) ----
// Tabular figures in Geist Mono at text-xs, tertiary, a `time` element with an ISO duration, never a live region. Under a minute it is "12.3 s" and
// changes every 100ms (on a rail at the minutes scale "45 s", by the second, its `dateTime` still to the tenth); to an hour "12 min 34 s", by the second; to a day "12 hr 34 min", by the minute; then "3 days". One shared interval, made by
// its first reader and cleared with its last: nothing runs at import. It stands in one `Reserve` cell as wide as the longest form its scale can show,
// end-aligned, never empty, so a column of times is one width from the first frame. Under reduced motion a running time counts whole minutes ("<1 min",
// "4 min"), drawn, said and in `dateTime` from one floored length, and changes once a minute; it is exact again at `end` (cimip-gaps-3 T1).

const ORDER: Record<RunTimeScale, number> = { seconds: 0, minutes: 1, hours: 2 };
/** The widest form each scale can show, in tabular figures. */
const WIDEST: Record<RunTimeScale, string> = { seconds: "00.0\u00a0s", minutes: "00\u00a0min 00\u00a0s", hours: "00\u00a0hr 00\u00a0min" };

/** The scale a length needs: seconds under a minute, minutes under an hour, hours after. */
const scaleFor = (ms: number): RunTimeScale => (ms < 60_000 ? "seconds" : ms < 3_600_000 ? "minutes" : "hours");

// ---- one shared interval
let listeners: Set<() => void> | undefined;
let timer: ReturnType<typeof setInterval> | undefined;
function subscribe(listener: () => void) {
  (listeners ??= new Set()).add(listener);
  // 100ms: the finest a time can change. A reader whose text has not changed renders nothing (React keeps the same string).
  if (timer === undefined) timer = setInterval(() => { for (const l of listeners ?? []) l(); }, 100);
  return () => {
    listeners?.delete(listener);
    if (!listeners?.size && timer !== undefined) { clearInterval(timer); timer = undefined; }
  };
}

// ---- one scale for a list's timers
interface ScaleContext { scale: RunTimeScale; whole: boolean; grow: (scale: RunTimeScale) => void }
const RunTimeScaleContext = React.createContext<ScaleContext | null>(null);

/**
 * A list's one scale for all its timers (`StageList`, `StageRail`, `RunTimeline`). A time that outgrows it is still written whole; every seat in the
 * list widens together, once, and development warns. `cap` is the widest the list allows (a rail stops at minutes). `whole` draws a time under a minute
 * in whole seconds ("45 s"), its `dateTime` kept to the tenth: a rail given the minutes scale.
 */
export function useRunTimeScale(given: RunTimeScale, cap: RunTimeScale = "hours", whole = false) {
  const [grown, setGrown] = React.useState<RunTimeScale>(given);
  const scale = ORDER[grown] > ORDER[given] ? grown : given;
  const value = React.useMemo<ScaleContext>(() => ({
    scale,
    whole,
    grow: (needed) => setGrown((was) => (ORDER[needed] > ORDER[was] && ORDER[needed] <= ORDER[cap] ? needed : was)),
  }), [scale, cap, whole]);
  return { scale, provide: (children: React.ReactNode) => <RunTimeScaleContext.Provider value={value}>{children}</RunTimeScaleContext.Provider> };
}

export interface RunTimerProps {
  /** When the work (this attempt) started. Left out, the timer holds its room and shows nothing. */
  start?: Moment;
  /** When it stopped. Given, the time is frozen at `end - start` (plus `carried`). */
  end?: Moment;
  /** What earlier attempts took, so a retry counts on from the frozen figure and never over the wait. */
  carried?: number;
  /** When the work first started (before any retry): what the held form says. Left out, `start`. */
  since?: Moment;
  /** The longest form the seat holds: "00.0 s" (the default), "00 min 00 s" or "00 hr 00 min". A list's `timeScale` sets it for all its timers. */
  scale?: RunTimeScale;
  /**
   * Under `data-loops="held"`, while running: "started" (the default) shows when the work first started ("Started 3:47 PM", with the date for another
   * day) in a seat that holds it; "hidden" hides the figure with its box kept and writes the current one on release. A finished time stays.
   */
  whenHeld?: "started" | "hidden";
  locale?: string;
  /**
   * Writes a length for an app in another language. It must return the same width for a scale's widest form. The seat's width follows it. While the
   * timer runs under reduced motion it is given the length floored to the whole minute and the grain `"minute"` (so a one-argument formatter writes
   * "3m 0s" and cannot keep ticking); otherwise the true length and `"exact"`.
   */
  format?: (ms: number, grain: RunTimeGrain) => string;
  /**
   * Says a length, when the drawn form is short for the ear ("3m 4s" spoken "3 minutes 4 seconds"). Given, the drawn figure is hidden from assistive
   * technology and this is read in its place, once: never a live region. `dateTime` stays the ISO duration. The held, hidden and started-at forms are
   * unchanged. Left out, the drawn figure is what is read (and with no `format` either, the under-a-minute "<1 min" is said "less than 1 minute").
   * It is given the same length and grain as `format`.
   */
  spoken?: (ms: number, grain: RunTimeGrain) => string;
  className?: string;
}

/**
 * Room for the held form of a run that started today, at its widest ("Started 12:59 PM"). A run that started on another day widens the seat once
 * when the hold is pressed, as a time that outgrows its scale does (DECISIONS 316, ruling 6): the dated form is not held from the first frame.
 */
function heldSample(locale: string | undefined) {
  return { heldSeat: `Started ${formatClock(new Date(2026, 11, 30, 12, 59), { locale }).text}` };
}

// ---- printing: a page being printed is held, so a running time prints the form the hold shows (DECISIONS 316, 1.11). The print media and the
// browser's own beforeprint are listened to by the first reader, never at import.
let printReaders: Set<() => void> | undefined;
let printQuery: MediaQueryList | undefined;
let printingNow = false;
function subscribePrint(notify: () => void) {
  if (typeof window === "undefined" || typeof window.matchMedia !== "function") return () => {};
  if (!printReaders) {
    printReaders = new Set();
    printQuery = window.matchMedia("print");
    const tell = () => { for (const n of printReaders ?? []) n(); };
    printQuery.addEventListener("change", tell);
    window.addEventListener("beforeprint", () => { printingNow = true; tell(); });
    window.addEventListener("afterprint", () => { printingNow = false; tell(); });
  }
  printReaders.add(notify);
  return () => { printReaders?.delete(notify); };
}
const printing = () => printingNow || (printQuery?.matches ?? false);
const usePrinting = () => React.useSyncExternalStore(subscribePrint, printing, () => false);

// ---- reduced motion, read before paint: the server cannot know the setting, so it writes the exact figure; the client reads it in a layout effect, so
// no exact figure is painted after hydration and the change to minutes lands once. The query is made by the first reader, never at import.
const REDUCED = "(prefers-reduced-motion: reduce)";
function useReducedBeforePaint() {
  const [reduced, setReduced] = React.useState(false);
  React.useLayoutEffect(() => {
    if (typeof window.matchMedia !== "function") return;
    const query = window.matchMedia(REDUCED);
    const apply = () => setReduced(query.matches);
    apply();
    query.addEventListener("change", apply);
    return () => query.removeEventListener("change", apply);
  }, []);
  return reduced;
}

function heldText(since: number, now: number, locale: string | undefined) {
  const clock = formatClock(since, { locale });
  const sameDay = new Date(since).toDateString() === new Date(now).toDateString();
  if (sameDay) return { show: "held", text: `Started ${clock.text}`, dateTime: clock.dateTime };
  return { show: "heldDay", text: `Started ${formatDay(since, { now, locale }).text}, ${clock.text}`, dateTime: clock.dateTime };
}

/**
 * How long a run, a stage or a step has taken (DECISIONS 316, 1.9). Counts from `start` while there is no `end`, frozen once there is; `carried` is
 * added. Never a live region: a run's announcer says its time once, at the end.
 */
export function RunTimer({ start, end, carried = 0, since, scale: own = "seconds", whenHeld = "started", locale, format, spoken, className }: RunTimerProps) {
  const list = React.useContext(RunTimeScaleContext);
  const scale = list?.scale ?? own;
  const { held: loopsHeld } = useLoops();
  const inPrint = usePrinting();
  const held = loopsHeld || inPrint;
  const reduced = useReducedBeforePaint();
  const running = start !== undefined && end === undefined;
  // One grain for the drawn figure, the spoken words and `dateTime`: whole minutes while running under reduced motion and not held, else exact.
  const grain: RunTimeGrain = reduced && running && !held ? "minute" : "exact";
  const [now, setNow] = React.useState(() => Date.now());
  // The shared interval asks every 100ms; the timer draws again only when its written figure or its spoken words change (every 100ms under a
  // minute, by the second to an hour, by the minute after, or as often as `spoken` changes; once a minute at the minute grain).
  const textAt = React.useRef<(t: number) => string>(() => "");
  const shown = React.useRef("");
  React.useEffect(() => {
    if (!running || held) return;
    setNow(Date.now());
    return subscribe(() => { const t = Date.now(); if (textAt.current(t) !== shown.current) setNow(t); });
  }, [running, held]);

  if (process.env.NODE_ENV !== "production" && carried && since === undefined) warnRun("RunTimer", "`carried` is given without `since`: the held form would show when this attempt started, not when the work first did.");

  const from = start === undefined ? undefined : new Date(start).getTime();
  // Clock skew never hands a negative length on; `carried` is added before the floor, so a retry counts on.
  const lengthAt = (t: number) => { const raw = from === undefined ? 0 : (end === undefined ? t : new Date(end).getTime()) - from + carried; return Number.isFinite(raw) ? Math.max(0, raw) : 0; };
  const ms = lengthAt(now);
  // What the app's formatters and the default forms are given: floored to the whole minute at the minute grain (Basalt floors before it calls them).
  const atGrain = (at: number) => (grain === "minute" ? Math.floor(at / 60_000) * 60_000 : at);
  const length = formatRunTime(atGrain(ms), grain);
  const whole = list?.whole === true;
  const draw = (at: number) => {
    const g = atGrain(at);
    if (format) return format(g, grain);
    // A rail at the minutes scale writes whole seconds under a minute (`formatRunTime`'s whole form, shared with a trace's head); `dateTime` stays to the tenth.
    return formatRunTime(g, grain, { whole }).text;
  };
  const text = from === undefined ? "\u00a0" : draw(ms);
  // What the tick compares: the drawn figure and, when given, the spoken words, so neither goes stale while the other holds; at the minute grain also
  // the machine value (an app's formatter can hold its text across many minutes, and `dateTime` must still move each minute; with a `format`, at the exact
  // grain too); and always the scale the length needs, so a list widens at 60 s however the app writes the figure. A render that changes no text writes no text.
  const spokenKey = (at: number) => (spoken ? `\u0000${spoken(atGrain(at), grain)}` : "");
  // At the exact grain an app's `format` can hold its text too (whole minutes): the exact `dateTime` is then compared at whole seconds, so it never goes
  // stale under a coarse figure (shadcn logic audit, item 24). Without a `format` the figure is Basalt's own, and its `dateTime` moves with it.
  const machineAt = (at: number) => (grain === "minute" ? formatRunTime(atGrain(at), grain).dateTime : format ? (at < 60_000 ? `${Math.floor(at / 1000)}S` : formatRunTime(at, grain).dateTime) : "");
  const machineKey = (at: number) => `\u0000${machineAt(at)}\u0000${scaleFor(at)}`;
  textAt.current = (t) => { if (from === undefined) return "\u00a0"; const at = lengthAt(t); return draw(at) + spokenKey(at) + machineKey(at); };
  shown.current = from === undefined ? text : text + spokenKey(ms) + machineKey(ms);

  // A time that outgrows its scale is written whole; the list widens every seat together.
  const needed = from === undefined ? scale : scaleFor(ms);
  const outgrown = ORDER[needed] > ORDER[scale];
  React.useEffect(() => {
    if (!outgrown) return;
    if (process.env.NODE_ENV !== "production") warnRun("RunTimer", `a time of ${length.text} outgrew its "${scale}" scale; give the list a wider \`timeScale\`.`);
    list?.grow(needed);
  }, [outgrown, needed, scale, list, length.text]);

  const startedForm = whenHeld === "started";
  const showHeld = held && running && startedForm;
  const hidden = held && running && !startedForm;
  const first = since ?? start;
  const heldForm = showHeld && first !== undefined ? heldText(new Date(first).getTime(), now, locale) : null;

  // The spoken form stands for the drawn figure only: never for the held or started-at form, nor for a timer with no start. With no `format` and no
  // `spoken`, the minute grain's under-a-minute form is said in words ("less than 1 minute"); an app's `format` alone is read as drawn.
  const said = heldForm || from === undefined ? undefined : spoken ? spoken(atGrain(ms), grain) : format ? undefined : length.spoken;
  const widestMs = scale === "seconds" ? 59_900 : scale === "minutes" ? 3_599_000 : 86_340_000;
  const alternatives: Record<string, React.ReactNode> = { time: text, widest: format ? format(widestMs, "exact") : WIDEST[scale] };
  // The default minute forms fit every scale's seat ("<1 min" is as wide as "00.0 s"); an app's own forms are held too while reduced motion is on.
  if (format && reduced) Object.assign(alternatives, { minuteFirst: format(0, "minute"), minuteWidest: format(Math.floor(widestMs / 60_000) * 60_000, "minute") });
  if (startedForm) Object.assign(alternatives, heldSample(locale));
  if (heldForm) alternatives[heldForm.show] = heldForm.text;
  return (
    <time
      className={join("basalt-run-timer", className)}
      dateTime={heldForm ? heldForm.dateTime : from === undefined ? undefined : length.dateTime}
      data-held={hidden ? "" : undefined}
      data-running={running ? "" : undefined}
      suppressHydrationWarning
    >
      <Reserve live show={heldForm ? heldForm.show : "time"} alternatives={alternatives} aria-hidden={said === undefined ? undefined : true} />
      {said === undefined ? null : <span className="basalt-visually-hidden" suppressHydrationWarning>{said}</span>}
    </time>
  );
}
