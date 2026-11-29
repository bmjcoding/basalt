import * as React from "react";

import { formatFileSize } from "./file-size";
import { countOf, refusalSentence, sortFiles } from "./file-refusal";
import { announceFileEvents } from "./file-speech";

// The file queue (blocks H3, Fable's decision): one set of files, owned here, that a `FileDrop` writes into its native input and `FileRows` draws, so the
// rows a reader sees and the files a form submits are one set through every pick, drop, refusal, remove and reset. The app owns transport: Basalt has no
// URL, request or retry policy; `onAdd`, `onRemove`, `FileRows`' `onRetry` and `update` are the whole surface. Nothing here runs when the module loads.

/** Where one file is in the app's sending. `attached`: the app sends nothing itself; the form carries the file. */
export type FileState = "attached" | "waiting" | "sending" | "sent" | "failed";

/** One file in the set. */
export interface FileEntry {
  /** Made by Basalt when the file joins; never reused. */
  readonly id: string;
  readonly file: File;
  readonly state: FileState;
  /** 0 to 100 while sending; `null` while the end isn't known. */
  readonly progress: number | null;
  /** Why a send failed, as a clause that follows "Not sent: ", such as "the connection dropped". */
  readonly error: string | undefined;
}

/** Why a file was refused, in the order the checks run: already held, a type `accept` does not take, over `maxSize`, the app's `check`, over `maxFiles`. */
export type FileRefusalReason = "duplicate" | "type" | "size" | "check" | "limit";

/** A file that never joined the set, and why. */
export interface FileRefusal {
  readonly file: File;
  readonly reason: FileRefusalReason;
  /** The app's own clause, for a `check` refusal. */
  readonly words?: string;
}

/** What happened to the set, for the one status line (`announce`). */
export type FileQueueEvent =
  | { kind: "added"; added: readonly FileEntry[]; refused: readonly FileRefusal[]; count: number; full: boolean }
  | { kind: "removed"; removed: readonly FileEntry[]; cause: "remove" | "reset" | "clear"; count: number }
  | { kind: "retried"; entry: FileEntry }
  | { kind: "failed"; entries: readonly FileEntry[] }
  | { kind: "settled"; sent: number; failed: number };

export interface FileQueueOptions {
  /** The most files the set holds: files past it are refused (counted, never named). A one-file field is `maxFiles: 1`, and a second file is refused until the first is removed. */
  maxFiles?: number;
  /** The largest file, in bytes, inclusive: a file of exactly `maxSize` passes. */
  maxSize?: number;
  /** The app's own test, given the file and the files held (and those already passed from the same batch): a clause that follows the name ("isn’t in landscape"), or nothing to take it. */
  check?: (file: File, held: readonly File[]) => string | undefined;
  /** The state a file joins in. Default `"attached"` (a form carries it); `"waiting"` for an app that sends each file itself. */
  initialState?: "attached" | "waiting";
  /** Called once with the files that just joined, after the input holds them: the app starts sending here. */
  onAdd?: (added: readonly FileEntry[]) => void;
  /** Called with the files that just left, and why, after the input no longer holds them: the app stops their sends here. A reset calls it once with every file. */
  onRemove?: (removed: readonly FileEntry[], cause: "remove" | "reset" | "clear") => void;
  /** What the files are, one and many, for the default words. Default `["file", "files"]`. */
  noun?: readonly [one: string, many: string];
  /** The accepted types in words, for a type refusal: "JPEG or PNG". */
  typesLabel?: string;
  /** One file's size. Default: FileInput's (en-US, decimal units, one decimal at most). */
  formatSize?: (bytes: number) => string;
  /** The refusal sentence for the field's error seat, in place of the default. */
  refusalLabel?: (refused: readonly FileRefusal[]) => string;
  /** The status line, in place of the default: every event not yet spoken, as one line. */
  announce?: (events: readonly FileQueueEvent[]) => string;
}

export interface FileQueue {
  /** The set, in the order files joined it (the order the form submits them in). React state: current on the next render. */
  readonly entries: readonly FileEntry[];
  /** What the last pick or drop refused. */
  readonly refused: readonly FileRefusal[];
  /** The refusal sentence, for `Field`'s `error` (with `invalid`). It clears on the next pick or drop, a reset, `clear()` and the form's submit; a Remove leaves it. */
  readonly refusal: string | undefined;
  /** Moves a file through the app's sending. `false`, and nothing done, for an id no longer in the set. Progress is clamped to 0 to 100; a value that isn't finite is `null`. */
  update(id: string, patch: { state?: FileState; progress?: number | null; error?: string }): boolean;
  /** Takes one file out of the set and the input, calls `onRemove`, and sends one bubbling `change`. */
  remove(id: string): void;
  /** Empties the set and the input, and clears the refusal. */
  clear(): void;
}

declare const process: { env: { NODE_ENV?: string } };

/** What the line was given last, and its send count (StatusLine's `sendId`). */
interface Said {
  readonly text: string;
  readonly id: number;
}

/**
 * Not exported from the package. What `FileDrop` and `FileRows` read and drive: the one input the set is written into, and the parts of the set they draw.
 * Stable for the queue's life; the per-render readings are on `FileQueueView`.
 */
export interface FileQueueBinding {
  /** The bound input, or null while no `FileDrop` holds the queue. */
  readonly input: HTMLInputElement | null;
  /** The `FileDrop` that holds the queue binds its input: a second one is refused (false) and binds nothing. */
  claim(owner: object, input: HTMLInputElement): boolean;
  /** Whether `owner` is the surface that holds the queue: only it publishes its options. */
  owns(owner: object): boolean;
  release(owner: object): void;
  /** The input's `accept`, set by the bound `FileDrop` only. */
  setAccept(owner: object, accept: string | undefined): void;
  /** The input is disabled, whatever made it so: the rows' actions follow. Set by the bound `FileDrop` only. */
  setOff(owner: object, off: boolean): void;
  /** Reads the input after `input` or `change` (or on mount) and makes what it holds an addition to the set. */
  reconcile(kind: "input" | "change" | "mount"): void;
  /** The input's form's `reset` event (whichever form owns the input when it fires): settled once its dispatch is over and before anything else. */
  resetStarted(event: Event): void;
  /** The form's submit: the refusal clears. */
  submitted(): void;
  /** Whether a `change` now is Basalt's own (a remove or clear), which the reconcile ignores. */
  readonly own: boolean;
  /**
   * A Remove pressed on a row: `handoff` runs once the smaller set is verified in the input and before the row goes (so focus moves while both actions are
   * mounted); a write that fails moves nothing, unless its recovery emptied the set, when focus goes to the input.
   */
  removeFromRow(id: string, handoff: () => void): void;
  /** Retry on a failed row: the entry waits again with no error, and is returned for `onRetry`. */
  retry(id: string): FileEntry | undefined;
  /** The live region has put `text` on the page: the events in it are spoken, and the next event starts a new line. */
  delivered(text: string): void;
}

/** Not exported. A queue's reading for this render, for its parts. */
export interface FileQueueView {
  binding: FileQueueBinding;
  said: Said;
  off: boolean;
  full: boolean;
  noun: readonly [string, string];
  maxFiles: number | undefined;
  formatSize: (bytes: number) => string;
}

let views: WeakMap<FileQueue, FileQueueView> | undefined;

/** The binding and this render's reading behind a queue, for `FileDrop` and `FileRows`. */
export function viewOf(queue: FileQueue): FileQueueView | undefined {
  return views?.get(queue);
}

const DEFAULT_NOUN: readonly [string, string] = ["file", "files"];
/** Events kept for one line at most by a queue with no surface: no region acknowledges its lines, so it keeps the last of them. */
const MOST_PENDING = 50;
const inFlight = (entries: readonly FileEntry[]) => entries.some((e) => e.state === "waiting" || e.state === "sending");

function clampProgress(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value)) {
    if (process.env.NODE_ENV !== "production") console.warn(`Basalt useFileQueue: a progress of ${String(value)} isn't a number from 0 to 100; it is read as null (the end isn't known)`);
    return null;
  }
  return Math.min(100, Math.max(0, value));
}

type Actions = Pick<FileQueue, "update" | "remove" | "clear">;

interface CoreSetters {
  setEntries: (next: readonly FileEntry[]) => void;
  setRefused: (next: readonly FileRefusal[]) => void;
  setSaid: (next: Said) => void;
  setOff: (next: boolean) => void;
}

interface Core {
  binding: FileQueueBinding;
  actions: Actions;
  /** Ends the timers the queue has running (its unmount). */
  stop: () => void;
}

/** What a queue holds for its life, made once on its first render: the binding its parts drive and the three actions an app calls. Nothing runs at import. */
function createCore(opts: React.RefObject<FileQueueOptions>, prefix: string, set: CoreSetters): Core {
  const { setEntries, setRefused, setSaid, setOff } = set;
  const timers = new Set<number>();
  let input: HTMLInputElement | null = null;
  let accept: string | undefined;
  let held: readonly FileEntry[] = [];
  let made = 0;
  let owner: object | null = null;
  let own = false;
  let pair = false;
  let pairTimer = 0;
  let reset: Event | null = null;
  let resetTimer = 0;
  // The events not yet acknowledged by the live region, and each line sent with how many of them it covers.
  let pending: FileQueueEvent[] = [];
  let sends: { text: string; covers: number }[] = [];
  let sendCount = 0;

  const nounOf = () => opts.current.noun ?? DEFAULT_NOUN;
  const sizeOf = () => opts.current.formatSize ?? formatFileSize;
  const sentenceOf = (list: readonly FileRefusal[]) => {
    const o = opts.current;
    return o.refusalLabel ? o.refusalLabel(list) : refusalSentence(list, { noun: nounOf(), typesLabel: o.typesLabel, maxSize: o.maxSize, maxFiles: o.maxFiles, formatSize: sizeOf() });
  };
  const later = (run: () => void) => {
    const t = window.setTimeout(() => { timers.delete(t); run(); });
    timers.add(t);
    return t;
  };
  const cancel = (t: number) => { window.clearTimeout(t); timers.delete(t); };

  /**
   * The set written into the input, then read back to confirm: the input must hand back the very File objects written, in order (every browser of the
   * floor does), so a file with the same name, size, type and time but other bytes is never taken for one in the set. A write that throws, or a read-back
   * that is not those objects, is a failure: it fails closed.
   */
  const write = (files: readonly File[]): boolean => {
    if (!input) return true;
    try {
      if (!files.length) input.value = "";
      else {
        const transfer = new DataTransfer();
        for (const file of files) transfer.items.add(file);
        input.files = transfer.files;
      }
    } catch {
      return false;
    }
    const now = input.files ? Array.from(input.files) : [];
    return now.length === files.length && now.every((file, i) => file === files[i]);
  };

  // The line. Every event stays in the line until the live region has shown a line that covers it (its acknowledgement), failures first, so neither a
  // clock nor the region's hold can drop one. Each send rises, so the same words twice are said twice. Only a queue with no surface (no region to
  // acknowledge) keeps a bounded tail.
  const emit = (event: FileQueueEvent) => {
    pending.push(event);
    if (!input && pending.length > MOST_PENDING) {
      const dropped = pending.length - MOST_PENDING;
      pending = pending.slice(dropped);
      sends = sends.map((s) => ({ ...s, covers: Math.max(0, s.covers - dropped) }));
    }
    const o = opts.current;
    const text = o.announce ? o.announce(pending) : announceFileEvents(pending, { noun: nounOf(), maxFiles: o.maxFiles, refusal: sentenceOf });
    sends.push({ text, covers: pending.length });
    sendCount += 1;
    setSaid({ text, id: sendCount });
  };

  const commit = (next: readonly FileEntry[]) => {
    held = next;
    setEntries(next);
  };

  /** Both emptied: the one state the input and the set can always share. The app hears it as a reset. Development logs it. */
  const emptyBoth = () => {
    const all = held;
    try { if (input) input.value = ""; } catch { /* nothing more can be done: the set empties regardless */ }
    if (process.env.NODE_ENV !== "production") console.error("Basalt FileDrop: the input could not be written, so the set and the input are both emptied");
    commit([]);
    setRefused([]);
    if (all.length) {
      opts.current.onRemove?.(all, "reset");
      emit({ kind: "removed", removed: all, cause: "reset", count: 0 });
    }
  };

  /** Puts the set back in the input (a canceled chooser, a pair to repair, a refused batch). If it will not go back, both are emptied. */
  const restore = () => {
    if (!write(held.map((e) => e.file))) emptyBoth();
  };

  /** Writes `next` into the input. A failed write puts the previous set back and publishes nothing; if that fails too, both are emptied. */
  const publish = (next: readonly FileEntry[]): boolean => {
    if (write(next.map((e) => e.file))) return true;
    restore();
    return false;
  };

  /** One bubbling `change` of Basalt's own, which the reconcile ignores: `Field`'s validity, `required` and the app's `onChange` follow. */
  const sendChange = () => {
    if (!input) return;
    own = true;
    try { input.dispatchEvent(new Event("change", { bubbles: true })); } finally { own = false; }
  };

  const leave = (gone: readonly FileEntry[], next: readonly FileEntry[], cause: "remove" | "reset" | "clear") => {
    commit(next);
    if (cause !== "remove") setRefused([]);
    if (gone.length) {
      opts.current.onRemove?.(gone, cause);
      emit({ kind: "removed", removed: gone, cause, count: next.length });
    }
  };

  /**
   * The reset, once its event has finished dispatching (so it is known whether it was canceled): a canceled one changes nothing; one that went through
   * empties the set once and tells the app once, with every entry. It runs before anything else touches the set (a pick, a Remove, `update`, Retry, the
   * next reset), so nothing reads or writes the set the reset has already taken out of the form. `keepInput` is the reconcile's: a pick after the reset is
   * already in the input and joins the empty set; otherwise the input is emptied too, so it can never hold a file with no row.
   */
  const settleReset = (keepInput = false) => {
    const event = reset;
    if (!event || event.eventPhase !== 0) return;
    reset = null;
    cancel(resetTimer);
    pair = false;
    if (event.defaultPrevented) return;
    // The rows go; the input goes with them, verified, so it never holds a file with no row.
    if (!keepInput && input && input.files?.length && !write([])) {
      try { input.value = ""; } catch { /* nothing more can be done */ }
      if (process.env.NODE_ENV !== "production" && input.files?.length) console.error("Basalt FileDrop: the input could not be emptied after a reset");
    }
    leave(held, [], "reset");
  };

  const binding: FileQueueBinding = {
    get input() { return input; },
    get own() { return own; },
    claim(by, element) {
      if (owner && owner !== by) return false;
      owner = by;
      input = element;
      return true;
    },
    owns: (by) => owner === by,
    release(by) {
      if (owner !== by) return;
      owner = null;
      input = null;
    },
    setAccept(by, next) {
      if (owner === by) accept = next;
    },
    setOff(by, next) {
      if (owner === by) setOff(next);
    },
    reconcile(kind) {
      if (!input || own) return;
      // A reset that has gone through is settled first, a remount's included: its files never come back into a new input.
      settleReset(true);
      // A disabled input takes no files, whoever set them (a script's `change` included): the set goes back.
      if (input.matches(":disabled")) {
        if (kind === "change" && pair) { pair = false; cancel(pairTimer); }
        restore();
        return;
      }
      const now = input.files ? Array.from(input.files) : [];
      const holds = () => now.length === held.length && now.every((file, i) => file === held[i]!.file);
      if (kind === "change" && pair) {
        // The `change` the browser sends after its `input`: the set is already in the input, so it adds nothing and calls nothing.
        pair = false;
        cancel(pairTimer);
        if (!holds()) restore();
        return;
      }
      // A chooser canceled into an empty input puts the set back and calls nothing.
      if (!now.length) {
        if (held.length) restore();
        return;
      }
      if (holds()) return;
      const o = opts.current;
      const sorted = sortFiles(now, held.map((e) => e.file), { accept, maxFiles: o.maxFiles, maxSize: o.maxSize, check: o.check });
      const added: FileEntry[] = sorted.accepted.map((file) => ({ id: `${prefix}file-${(made += 1)}`, file, state: o.initialState ?? "attached", progress: null, error: undefined }));
      const next = [...held, ...added];
      if (!publish(next)) return;
      commit(next);
      setRefused(sorted.refused);
      if (kind === "input") {
        // The browser fires `change` in the same task as `input`: a timer cannot fall between them, so the mark ends at one if no `change` comes.
        pair = true;
        cancel(pairTimer);
        pairTimer = later(() => { pair = false; });
      }
      const full = o.maxFiles !== undefined && next.length >= o.maxFiles;
      // Files that join on mount are not spoken; a refusal on mount is.
      if (kind !== "mount" || sorted.refused.length) emit({ kind: "added", added: kind === "mount" ? [] : added, refused: sorted.refused, count: next.length, full });
      if (added.length) o.onAdd?.(added);
    },
    resetStarted(event) {
      // An earlier reset whose dispatch is over is settled first, so a second (canceled or not) never takes its place.
      settleReset();
      reset = event;
      cancel(resetTimer);
      resetTimer = later(() => settleReset());
    },
    submitted() {
      setRefused([]);
    },
    retry(id) {
      settleReset();
      const was = held.find((e) => e.id === id);
      if (!was || was.state !== "failed") return undefined;
      const entry: FileEntry = { ...was, state: "waiting", progress: null, error: undefined };
      commit(held.map((e) => (e.id === id ? entry : e)));
      emit({ kind: "retried", entry });
      return entry;
    },
    removeFromRow: () => {},
    delivered(text) {
      if (!text) return;
      // The latest line sent with these words is on the page: the events it covers are spoken; the lines sent after it keep the rest.
      for (let i = sends.length - 1; i >= 0; i -= 1) {
        const line = sends[i]!;
        if (line.text !== text) continue;
        pending = pending.slice(line.covers);
        sends = sends.slice(i + 1).map((s) => ({ ...s, covers: Math.max(0, s.covers - line.covers) }));
        return;
      }
    },
  };

  const removeEntry = (id: string, handoff?: () => void) => {
    settleReset();
    const gone = held.find((e) => e.id === id);
    if (!gone) return;
    const next = held.filter((e) => e.id !== id);
    if (!publish(next)) {
      if (handoff && !held.length) input?.focus();
      return;
    }
    handoff?.();
    leave([gone], next, "remove");
    sendChange();
  };
  binding.removeFromRow = removeEntry;

  const actions: Actions = {
    update(id, patch) {
      settleReset();
      const was = held.find((e) => e.id === id);
      if (!was) return false;
      const state = patch.state ?? was.state;
      const entry: FileEntry = {
        ...was,
        state,
        progress: "progress" in patch ? clampProgress(patch.progress) : was.progress,
        // The reason is a failure's: it goes when the entry leaves `failed`, unless the patch gives one.
        error: "error" in patch ? patch.error : state === "failed" ? was.error : undefined,
      };
      const before = held;
      const next = held.map((e) => (e.id === id ? entry : e));
      commit(next);
      if (state === "failed" && was.state !== "failed") emit({ kind: "failed", entries: [entry] });
      if (inFlight(before) && !inFlight(next)) {
        const sent = next.filter((e) => e.state === "sent").length;
        const failed = next.filter((e) => e.state === "failed").length;
        if (sent || failed) emit({ kind: "settled", sent, failed });
      }
      return true;
    },
    remove(id) {
      removeEntry(id);
    },
    clear() {
      settleReset();
      const all = held;
      if (!all.length) {
        setRefused([]);
        return;
      }
      if (!publish([])) return;
      leave(all, [], "clear");
      sendChange();
    },
  };

  return { binding, actions, stop: () => { for (const t of timers) window.clearTimeout(t); timers.clear(); } };
}

/**
 * One set of files, for a `FileDrop` to write into its input and `FileRows` to draw. Bind it to one `FileDrop`; the rows come from it alone. The app sends:
 * `onAdd` hands it the files that joined, `update` moves each through `waiting`, `sending`, `sent` or `failed`, and `onRemove` says which to stop. A refused
 * file never joins the set: `refusal` names it, for the field's error seat.
 */
export function useFileQueue(options: FileQueueOptions = {}): FileQueue {
  const opts = React.useRef(options);
  opts.current = options;
  const prefix = React.useId();
  const [entries, setEntries] = React.useState<readonly FileEntry[]>([]);
  const [refused, setRefused] = React.useState<readonly FileRefusal[]>([]);
  const [said, setSaid] = React.useState<Said>({ text: "", id: 0 });
  const [off, setOff] = React.useState(false);
  const [core] = React.useState(() => createCore(opts, prefix, { setEntries, setRefused, setSaid, setOff }));
  React.useEffect(() => () => core.stop(), [core]);

  const { binding, actions } = core;
  const noun = options.noun ?? DEFAULT_NOUN;
  const [one, many] = noun;
  const maxFiles = options.maxFiles;
  const formatSize = options.formatSize ?? formatFileSize;
  const full = maxFiles !== undefined && entries.length >= maxFiles;
  const refusal = refused.length ? (options.refusalLabel ? options.refusalLabel(refused) : refusalSentence(refused, { noun, typesLabel: options.typesLabel, maxSize: options.maxSize, maxFiles, formatSize })) : undefined;
  // A new queue object whenever anything its parts draw changes (the limit, the disabled state, the line, the words), so a memoized surface or list that
  // receives it draws the change too.
  const queue = React.useMemo<FileQueue>(
    () => ({ entries, refused, refusal, update: actions.update, remove: actions.remove, clear: actions.clear }),
    // oxlint-disable-next-line react-hooks/exhaustive-deps -- the view's values are listed so the object changes with them; they are read through viewOf
    [entries, refused, refusal, actions, off, said, full, maxFiles, one, many, formatSize],
  );
  views ??= new WeakMap();
  if (!views.has(queue)) views.set(queue, { binding, said, off, full, noun: [one, many], maxFiles, formatSize });
  return queue;
}

/** "12 files added" (the default noun): the full surface's first line. */
export const fullWords = (count: number, noun: readonly [string, string]) => `${countOf(count, noun)} added`;
