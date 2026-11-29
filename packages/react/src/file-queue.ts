import * as React from "react";

import { formatFileSize } from "./file-size";
import { countOf, refusalSentence, sameFile, sortFiles } from "./file-refusal";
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
  input: HTMLInputElement | null;
  /** The `FileDrop` that holds the queue: a second one is ignored. */
  claim(owner: object): boolean;
  release(owner: object): void;
  /** The input's `accept`, set by the bound `FileDrop`. */
  accept: string | undefined;
  /** Reads the input after `input` or `change` (or on mount) and makes what it holds an addition to the set. */
  reconcile(kind: "input" | "change" | "mount"): void;
  /** The form's `reset` event: settled at a timer, or at the next `change`, whichever comes first. */
  resetStarted(event: Event): void;
  /** The form's submit: the refusal clears. */
  submitted(): void;
  /** Whether a `change` now is Basalt's own (a remove or clear), which the reconcile ignores. */
  readonly own: boolean;
  /** Retry on a failed row: the entry waits again with no error, and is returned for `onRetry`. */
  retry(id: string): FileEntry | undefined;
  /** The input is disabled, whatever made it so: the rows' actions follow. */
  setOff(off: boolean): void;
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
/** StatusLine's hold: events that come inside it are said together. */
const HOLD = 400;
const inFlight = (entries: readonly FileEntry[]) => entries.some((e) => e.state === "waiting" || e.state === "sending");

function clampProgress(value: number | null | undefined): number | null {
  if (value === null || value === undefined) return null;
  if (!Number.isFinite(value)) {
    if (process.env.NODE_ENV !== "production") console.warn(`Basalt useFileQueue: a progress of ${String(value)} isn't a number from 0 to 100; it is read as null (the end isn't known)`);
    return null;
  }
  return Math.min(100, Math.max(0, value));
}

/** The set written into the input, then read back to confirm. A write that throws, or an input that does not read back as the set, is a failure. */
function writeFiles(input: HTMLInputElement, files: readonly File[]): boolean {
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
  return now.length === files.length && now.every((file, i) => sameFile(file, files[i]!) && file.type === files[i]!.type);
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
  const timers: number[] = [];
  let held: readonly FileEntry[] = [];
  let made = 0;
  let owner: object | null = null;
  let own = false;
  let pair = false;
  let pairTimer = 0;
  let reset: Event | null = null;
  let resetTimer = 0;
  let pending: FileQueueEvent[] = [];
  let spokenAt = 0;
  let sendCount = 0;

  const nounOf = () => opts.current.noun ?? DEFAULT_NOUN;
  const sizeOf = () => opts.current.formatSize ?? formatFileSize;
  const sentenceOf = (list: readonly FileRefusal[]) => {
    const o = opts.current;
    return o.refusalLabel ? o.refusalLabel(list) : refusalSentence(list, { noun: nounOf(), typesLabel: o.typesLabel, maxSize: o.maxSize, maxFiles: o.maxFiles, formatSize: sizeOf() });
  };
  const later = (run: () => void) => {
    const t = window.setTimeout(() => {
      const at = timers.indexOf(t);
      if (at >= 0) timers.splice(at, 1);
      run();
    });
    timers.push(t);
    return t;
  };

  // The line: an event that comes before the last one was spoken (inside the hold) joins it, so the hold never swallows one; each send rises.
  const emit = (event: FileQueueEvent) => {
    const now = Date.now();
    if (now >= spokenAt) pending = [];
    pending.push(event);
    spokenAt = now + HOLD;
    const o = opts.current;
    const text = o.announce ? o.announce(pending) : announceFileEvents(pending, { noun: nounOf(), maxFiles: o.maxFiles, refusal: sentenceOf });
    sendCount += 1;
    setSaid({ text, id: sendCount });
  };

  const commit = (next: readonly FileEntry[]) => {
    held = next;
    setEntries(next);
  };

  /** Writes `next` into the input. A failed write puts the previous set back; if that fails too, both are emptied and the app is told (a reset). */
  const publish = (next: readonly FileEntry[]): boolean => {
    const input = binding.input;
    if (!input) return true;
    if (writeFiles(input, next.map((e) => e.file))) return true;
    if (writeFiles(input, held.map((e) => e.file))) return false;
    const all = held;
    try { input.value = ""; } catch { /* zero is the one state both can always reach */ }
    if (process.env.NODE_ENV !== "production") console.error("Basalt FileDrop: the input could not be written, so the set and the input are both emptied");
    commit([]);
    setRefused([]);
    if (all.length) {
      opts.current.onRemove?.(all, "reset");
      emit({ kind: "removed", removed: all, cause: "reset", count: 0 });
    }
    return false;
  };

  /** One bubbling `change` of Basalt's own, which the reconcile ignores: `Field`'s validity, `required` and the app's `onChange` follow. */
  const sendChange = () => {
    const input = binding.input;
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

  /** The reset, once it has gone through: the set empties once and the app hears once. A canceled reset changes nothing. */
  const settleReset = () => {
    const event = reset;
    if (!event) return;
    reset = null;
    window.clearTimeout(resetTimer);
    pair = false;
    if (event.defaultPrevented) return;
    leave(held, [], "reset");
  };

  const binding: FileQueueBinding = {
    input: null,
    accept: undefined,
    get own() { return own; },
    claim(by) {
      if (owner && owner !== by) return false;
      owner = by;
      return true;
    },
    release(by) {
      if (owner === by) { owner = null; binding.input = null; }
    },
    reconcile(kind) {
      const input = binding.input;
      if (!input || own) return;
      if (kind !== "mount") settleReset();
      const now = input.files ? Array.from(input.files) : [];
      const holds = () => now.length === held.length && now.every((file, i) => file === held[i]!.file);
      if (kind === "change" && pair) {
        // The `change` the browser sends after its `input`: the set is already in the input, so it adds nothing and calls nothing.
        pair = false;
        window.clearTimeout(pairTimer);
        if (!holds()) writeFiles(input, held.map((e) => e.file));
        return;
      }
      // A chooser canceled into an empty input puts the set back and calls nothing.
      if (!now.length) {
        if (held.length) writeFiles(input, held.map((e) => e.file));
        return;
      }
      if (holds()) return;
      const o = opts.current;
      const sorted = sortFiles(now, held.map((e) => e.file), { accept: binding.accept, maxFiles: o.maxFiles, maxSize: o.maxSize, check: o.check });
      const added: FileEntry[] = sorted.accepted.map((file) => ({ id: `${prefix}file-${(made += 1)}`, file, state: o.initialState ?? "attached", progress: null, error: undefined }));
      const next = [...held, ...added];
      if (!publish(next)) return;
      commit(next);
      setRefused(sorted.refused);
      if (kind === "input") {
        // The browser fires `change` in the same task as `input`: a timer cannot fall between them, so the mark ends at one if no `change` comes.
        pair = true;
        window.clearTimeout(pairTimer);
        pairTimer = later(() => { pair = false; });
      }
      const full = o.maxFiles !== undefined && next.length >= o.maxFiles;
      // Files that join on mount are not spoken; a refusal on mount is.
      if (kind !== "mount" || sorted.refused.length) emit({ kind: "added", added: kind === "mount" ? [] : added, refused: sorted.refused, count: next.length, full });
      if (added.length) o.onAdd?.(added);
    },
    resetStarted(event) {
      reset = event;
      window.clearTimeout(resetTimer);
      // A reset event comes before the reset: the set is emptied once the browser has emptied the input.
      resetTimer = later(settleReset);
    },
    submitted() {
      setRefused([]);
    },
    retry(id) {
      const was = held.find((e) => e.id === id);
      if (!was || was.state !== "failed") return undefined;
      const entry: FileEntry = { ...was, state: "waiting", progress: null, error: undefined };
      commit(held.map((e) => (e.id === id ? entry : e)));
      emit({ kind: "retried", entry });
      return entry;
    },
    setOff(next) {
      setOff(next);
    },
  };

  const actions: Actions = {
    update(id, patch) {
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
      const gone = held.find((e) => e.id === id);
      if (!gone) return;
      const next = held.filter((e) => e.id !== id);
      if (!publish(next)) return;
      leave([gone], next, "remove");
      sendChange();
    },
    clear() {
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

  return { binding, actions, stop: () => { for (const t of timers.splice(0)) window.clearTimeout(t); } };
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
  const refusal = refused.length ? (options.refusalLabel ? options.refusalLabel(refused) : refusalSentence(refused, { noun, typesLabel: options.typesLabel, maxSize: options.maxSize, maxFiles: options.maxFiles, formatSize: options.formatSize ?? formatFileSize })) : undefined;
  const queue = React.useMemo<FileQueue>(() => ({ entries, refused, refusal, update: actions.update, remove: actions.remove, clear: actions.clear }), [entries, refused, refusal, actions]);
  views ??= new WeakMap();
  views.set(queue, {
    binding,
    said,
    off,
    full: options.maxFiles !== undefined && entries.length >= options.maxFiles,
    noun,
    maxFiles: options.maxFiles,
    formatSize: options.formatSize ?? formatFileSize,
  });
  return queue;
}

/** "12 photos added": the full surface's first line. */
export const fullWords = (count: number, noun: readonly [string, string]) => `${countOf(count, noun)} added`;
