import * as React from "react";

import { CodeBlock } from "./feedback";
import { EditGlyph } from "./glyphs/edit";
import { SearchGlyph } from "./glyphs/search";
import type { Moment, StageState } from "./run-format";
import { Trace, TraceDiff, TraceList, TraceStep, TraceThought } from "./trace";
import type { TraceProps, TraceStepProps } from "./trace";
import { TraceKindCommand } from "./trace-kind-command";
import { TraceKindRead } from "./trace-kind-read";
import { TraceKindSubtask } from "./trace-kind-subtask";
import { TraceKindThought } from "./trace-kind-thought";
import { TraceKindTool } from "./trace-kind-tool";
import { TraceKindWeb } from "./trace-kind-web";
import type { IconComponent } from "./types";

// ---- The AI SDK adapter (DECISIONS 491): Vercel's AI SDK message parts as a trace ----
// At `@srasyndicate/basalt/ai-sdk`, never the package's index, so an app that draws no AI SDK message loads none of it. Basalt imports nothing of the
// AI SDK: the types below are Basalt's own, written to the shapes of the SDK's UI message parts, so a `UIMessage` from `useChat` is assignable to
// `AiSdkUIMessage` with no cast and an app's type-check never compiles the SDK's declarations through Basalt.
//
// Matched against `ai` 7.0.184 (npm `latest` on 29 Nov 2026), `src/ui/ui-messages.ts`: text, custom, reasoning, tool (static `tool-${name}` and
// `dynamic-tool`, with the seven states `input-streaming`, `input-available`, `approval-requested`, `approval-responded`, `output-available`,
// `output-error`, `output-denied`), `source-url`, `source-document`, `file`, `reasoning-file`, `data-${name}`, `steering-message` and `step-start`.
// The 5.x and 6.x shapes are subsets of these (6 added the approval states, 7 the tool's `title`, custom, reasoning-file and steering parts): a
// `UIMessage` of 5.0.294, 6.0.339 and 7.0.184, typed with its own tools and data parts or not, was checked to assign to `AiSdkUIMessage` with no cast
// (tsc against each version's own declarations, outside the repo; the SDK is not a dependency, so the check is not in the suite).
//
// What becomes what: a reasoning part is a thought step (`TraceThought` in its detail); a tool part is a step, its kind glyph from a small tool-name map
// an app can extend, its state one of the nine, its output (or its error) the fold's detail; a tool whose output is itself a UI message (a sub-agent
// streamed with preliminary results, the SDK's own pattern) is a sub-task, its steps a nested `TraceList`; a `data-diff` part, or a tool output with
// numeric `added` and `removed`, is a `TraceDiff` in the row's result. Text parts are the answer: they are not drawn here, and the view hands them back
// for the app's own renderer, with the sources and files for the answer's bubble (`MessageFile`, `MessageImage`). `step-start` numbers each row's step;
// the SDK's steps are a sequence, not a nesting, so they draw no row. Keys come from the SDK's own ids (a tool's `toolCallId`, a data part's `id`) and
// otherwise from the part's place (a reasoning part's too: a provider may repeat its id), which the SDK only ever appends to, so a row keeps its key, its state and the reader's choice as parts arrive.
// Nothing here runs at import.

// ---- The SDK's shapes, as Basalt's own types

/** A text part: the answer's words (markdown, as the model wrote them). */
export interface AiSdkTextPart {
  type: "text";
  text: string;
  state?: "streaming" | "done";
}

/** A reasoning part: the model's thinking. */
export interface AiSdkReasoningPart {
  type: "reasoning";
  id?: string;
  text: string;
  state?: "streaming" | "done";
}

/** A tool call's seven states, as the SDK names them. */
export type AiSdkToolState = "input-streaming" | "input-available" | "approval-requested" | "approval-responded" | "output-available" | "output-error" | "output-denied";

/** A tool call's approval, once one is asked for. */
export interface AiSdkToolApproval {
  id: string;
  approved?: boolean;
  /** Why the approval is asked for. */
  requestReason?: string;
  /** Why it was granted or denied. */
  reason?: string;
  isAutomatic?: boolean;
}

/** A tool part: `tool-${name}` for a tool the app declared, `dynamic-tool` (with `toolName`) for one it did not. */
export interface AiSdkToolPart {
  type: `tool-${string}` | "dynamic-tool";
  /** A dynamic tool's name; a static tool's is its `type` after `tool-`. */
  toolName?: string;
  toolCallId: string;
  /** The tool's own title for the call (AI SDK 7). Given, it is the row's sentence in every state. */
  title?: string;
  state: AiSdkToolState;
  input?: unknown;
  output?: unknown;
  errorText?: string;
  /** The output is a preliminary result (a generator tool still yielding, a sub-agent still working). */
  preliminary?: boolean;
  providerExecuted?: boolean;
  approval?: AiSdkToolApproval;
}

export interface AiSdkSourceUrlPart {
  type: "source-url";
  sourceId: string;
  url: string;
  title?: string;
}

export interface AiSdkSourceDocumentPart {
  type: "source-document";
  sourceId: string;
  mediaType: string;
  title: string;
  filename?: string;
}

export interface AiSdkFilePart {
  type: "file";
  mediaType: string;
  filename?: string;
  url: string;
}

export interface AiSdkReasoningFilePart {
  type: "reasoning-file";
  mediaType: string;
  url: string;
}

/** An app's own data part (`data-${name}`); `data-diff` is read as a change's size (`AiSdkDiffData`). */
export interface AiSdkDataPart {
  type: `data-${string}`;
  id?: string;
  data: unknown;
}

/** A provider's own content. Not drawn. */
export interface AiSdkCustomPart {
  type: "custom";
  kind: string;
}

/** A user message added while the run went on (experimental in the SDK). Not drawn. */
export interface AiSdkSteeringPart {
  type: "steering-message";
  id: string;
  parts: ReadonlyArray<AiSdkTextPart | AiSdkFilePart>;
}

/** The boundary between two of the SDK's steps (one model call each). */
export interface AiSdkStepStartPart {
  type: "step-start";
}

export type AiSdkPart =
  | AiSdkTextPart
  | AiSdkCustomPart
  | AiSdkReasoningPart
  | AiSdkToolPart
  | AiSdkSourceUrlPart
  | AiSdkSourceDocumentPart
  | AiSdkFilePart
  | AiSdkReasoningFilePart
  | AiSdkDataPart
  | AiSdkSteeringPart
  | AiSdkStepStartPart;

/** A UI message, as `useChat` holds it. */
export interface AiSdkUIMessage {
  id: string;
  role: "system" | "user" | "assistant";
  metadata?: unknown;
  parts: ReadonlyArray<AiSdkPart>;
}

/** `useChat`'s `status` for the message's chat: given for the latest message, it says whether the turn is still going. */
export type AiSdkChatStatus = "submitted" | "streaming" | "ready" | "error";

/** A `data-diff` part's data: the change's size, and the tool call it belongs to. */
export interface AiSdkDiffData {
  added: number;
  removed: number;
  /** The tool call the change belongs to: its row takes the diff as its result (and draws nothing until the call's part is there). Left out, the diff is a row of its own. */
  toolCallId?: string;
  /** A row of its own's sentence. Left out: the `edited` word ("Edited files"). */
  title?: string;
}

// ---- What the adapter hands an app

/** A step's kind: which glyph a passed row shows (the trace's named set, section 6 of the agent-trace decision). */
export type AiSdkKind = "search" | "edit" | "command" | "read" | "web" | "thought" | "subtask" | "tool";

/** One tool call, read from its part: what an app's callbacks receive. */
export interface AiSdkToolCall {
  /** The tool's name (`getWeather`, `web_search`). */
  name: string;
  id: string;
  state: AiSdkToolState;
  /** The state as the trace draws it. */
  stage: StageState;
  title?: string;
  input: unknown;
  output: unknown;
  errorText?: string;
  preliminary: boolean;
  providerExecuted: boolean;
  approval?: AiSdkToolApproval;
  /** The SDK step it ran in, from 0. */
  step: number;
}

/** The words the adapter writes, for translation. Each is plain text; a name is drawn in Geist Mono. */
export interface AiSdkWords {
  /** A reasoning step's sentence while it streams. Default "Thinking". */
  thinking: string;
  /** Once it has ended. Default "Thought". */
  thought: string;
  /** A tool row's sentence before the name, by tense: running ("Calling"), passed ("Called"), and every other state ("Call"). */
  calling: string;
  called: string;
  call: string;
  /** The drawn word on a step, and on the turn, while an approval is asked for (the agent-trace decision, section 8). Default "Waiting for approval". */
  waitingForApproval: string;
  /** The drawn word on a call that was denied. Default "Denied". */
  denied: string;
  /** A diff row of its own's sentence. Default "Edited files". */
  edited: string;
  /** Names a sub-agent's list of steps. Default "Steps of {name}". */
  subtaskLabel: (name: string) => string;
  /** The turn's result: its direct rows, and how many failed. Default "6 steps", "6 steps, 1 failed" (section 5). */
  steps: (steps: number, failed: number) => string;
}

const WORDS: AiSdkWords = {
  thinking: "Thinking",
  thought: "Thought",
  calling: "Calling",
  called: "Called",
  call: "Call",
  waitingForApproval: "Waiting for approval",
  denied: "Denied",
  edited: "Edited files",
  subtaskLabel: (name) => `Steps of ${name}`,
  steps: (steps, failed) => `${steps} ${steps === 1 ? "step" : "steps"}${failed ? `, ${failed} failed` : ""}`,
};

export interface AiSdkTraceOptions {
  /**
   * Tool name to kind (`{ queryMetrics: "search", openRunbook: BookOpenIcon }`): a kind from the named set, or the app's own Phosphor Bold glyph. Read
   * before the defaults, by the exact name. The defaults read the name with case, `_`, `-` and spaces dropped, and an MCP-style prefix (`github__`,
   * `fs.`) after it: `search`, `grep`, `glob` search; `web_search`, `google_search`, `web_fetch`, `fetch` the web; `read`, `read_file`, `view` read;
   * `edit`, `write`, `write_file`, `apply_patch`, `text_editor` edit; `bash`, `shell`, `run_command`, `code_execution` command; `task`, `agent`,
   * `subagent` sub-task. Any other tool is "called another tool". A tool whose output is a UI message is a sub-task whatever its name.
   */
  kinds?: Readonly<Record<string, AiSdkKind | IconComponent>>;
  /** A tool row's sentence, in its state's tense (`call.stage`). Return nothing for the default: the tool's `title`, else "Called `name`". */
  title?: (call: AiSdkToolCall) => React.ReactNode | undefined;
  /** A tool row's one fact before its time ("3 deploys", "HTTP 503"). Return nothing for the default: a diff, or a denial's reason. */
  result?: (call: AiSdkToolCall) => React.ReactNode | undefined;
  /**
   * A tool row's detail. Return `null` for none, nothing for the default: the error's text when it failed, a sub-agent's steps, else the output in a
   * wrapped `CodeBlock` (JSON for anything that is not a string; none for an output that is only `added` and `removed`, which the result draws). Output is closed until a reader opens it, and its block loads no grammar until then.
   */
  output?: (call: AiSdkToolCall) => React.ReactNode | null | undefined;
  /** When a tool call started and ended, for the row's time (the SDK's parts carry none). */
  timing?: (call: AiSdkToolCall) => { start?: Moment; end?: Moment } | undefined;
  /** An app's own data part as a row: return a `TraceStep`'s props, or nothing to draw none. `data-diff` is read before this is asked. */
  data?: (part: AiSdkDataPart) => TraceStepProps | null | undefined;
  /** `useChat`'s status, for the latest message: the turn's state follows it (see `aiSdkTrace`). */
  status?: AiSdkChatStatus;
  /**
   * How the message's run ended, when the app knows and the parts cannot say (it called `stop()`, or kept the outcome with a message from history): the
   * turn takes this state, and every row still running or waiting is canceled, a client tool's and an approval's too.
   */
  outcome?: AiSdkOutcome;
  words?: Partial<AiSdkWords>;
}

/** How a message's run ended: stopped by the reader or the app, or failed. */
export type AiSdkOutcome = "canceled" | "failed";

/** One row of the trace, ready for a `TraceStep`: `<TraceStep key={step.key} {...step.props} />`. */
export interface AiSdkTraceStep {
  /** Stable while the message streams: a tool's `toolCallId`, a data part's `id`, else the part's place. */
  key: string;
  /** The part's index in `message.parts`. */
  part: number;
  /** The SDK step it belongs to, from 0 (counted by `step-start`). */
  step: number;
  kind: AiSdkKind | IconComponent;
  /** The tool call a tool row was made from. */
  call?: AiSdkToolCall;
  props: TraceStepProps;
}

/** One of the answer's text parts. */
export interface AiSdkAnswerText {
  key: string;
  /** The part's index in `message.parts`. */
  part: number;
  text: string;
  streaming: boolean;
}

/** A message read for the trace and the answer. */
export interface AiSdkTraceView {
  /** The turn's state, for `Trace`'s `state`. */
  state: StageState;
  /** The turn's drawn word, when it waits for an approval. */
  word?: string;
  /** The turn's default result ("6 steps, 1 failed"), for `Trace`'s `result`. */
  result?: string;
  /** The trace's direct rows, in the order the parts came. */
  steps: AiSdkTraceStep[];
  /** The answer's text parts, in order. */
  answer: AiSdkAnswerText[];
  /** The answer's text, its parts a blank line apart. */
  text: string;
  /** The answer has begun: a text part with words came after the last row. */
  answering: boolean;
  sources: Array<AiSdkSourceUrlPart | AiSdkSourceDocumentPart>;
  files: AiSdkFilePart[];
  /** Tool calls waiting for the reader's approval: the Approve control lives under the answer, never only in the trace (section 8). */
  approvals: AiSdkToolCall[];
}

// ---- Reading the parts

const isTool = (part: AiSdkPart): part is AiSdkToolPart => part.type === "dynamic-tool" || part.type.startsWith("tool-");
const isData = (part: AiSdkPart): part is AiSdkDataPart => part.type.startsWith("data-");

const TOOL_STATES: ReadonlyArray<string> = ["input-streaming", "input-available", "approval-requested", "approval-responded", "output-available", "output-error", "output-denied"];
const isString = (v: unknown): v is string => typeof v === "string";
/** Absent, or of the type the SDK gives it. */
const maybe = (v: unknown, is: (v: unknown) => boolean) => v === undefined || is(v);
const isBoolean = (v: unknown) => typeof v === "boolean";
const isTextState = (v: unknown) => v === "streaming" || v === "done";
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);

/** One part, by the discriminators the SDK names and the types of the fields Basalt reads; anything else is not a part. */
function isPart(value: unknown): boolean {
  if (!isObject(value) || !isString(value.type)) return false;
  const p = value;
  const type = p.type as string;
  switch (type) {
    case "text":
    case "reasoning":
      return isString(p.text) && maybe(p.state, isTextState) && maybe(p.id, isString);
    case "source-url":
      return isString(p.sourceId) && isString(p.url) && maybe(p.title, isString);
    case "source-document":
      return isString(p.sourceId) && isString(p.mediaType) && isString(p.title) && maybe(p.filename, isString);
    case "file":
      return isString(p.mediaType) && isString(p.url) && maybe(p.filename, isString);
    case "reasoning-file":
      return isString(p.mediaType) && isString(p.url);
    case "custom":
      return isString(p.kind);
    case "step-start":
      return true;
    case "steering-message":
      return isString(p.id) && Array.isArray(p.parts) && p.parts.every((q) => isObject(q) && (q.type === "text" || q.type === "file") && isPart(q));
  }
  if (type === "dynamic-tool" || type.startsWith("tool-")) {
    return (
      isString(p.toolCallId) && TOOL_STATES.includes(p.state as string) && (type !== "dynamic-tool" || isString(p.toolName)) && maybe(p.title, isString) &&
      maybe(p.errorText, isString) && maybe(p.preliminary, isBoolean) && maybe(p.providerExecuted, isBoolean) &&
      maybe(p.approval, (a) => isObject(a) && isString(a.id) && maybe(a.approved, isBoolean) && maybe(a.reason, isString) && maybe(a.requestReason, isString))
    );
  }
  if (type.startsWith("data-")) return "data" in p && maybe(p.id, isString);
  return false;
}

/**
 * A value that is a UI message: what a sub-agent's preliminary results yield. A string `id`, one of the three roles, and `parts` an array whose every
 * element is a part the SDK names (text, reasoning, a tool, a source, a file, data, custom, steering or a step boundary) with the fields Basalt reads
 * of the types the SDK gives them. A tool's own JSON that only looks like a message (a transcript of typed paragraphs, `{ role: "user", parts: ["a"] }`)
 * is output, drawn as it came, and is never read as parts.
 */
export function isAiSdkUIMessage(value: unknown): value is AiSdkUIMessage {
  if (!isObject(value)) return false;
  return isString(value.id) && (value.role === "assistant" || value.role === "user" || value.role === "system") && Array.isArray(value.parts) && value.parts.every(isPart);
}

const asDiff = (value: unknown): { added: number; removed: number } | undefined => {
  if (!value || typeof value !== "object") return undefined;
  const v = value as { added?: unknown; removed?: unknown };
  return typeof v.added === "number" && typeof v.removed === "number" && Number.isFinite(v.added) && Number.isFinite(v.removed) ? { added: v.added, removed: v.removed } : undefined;
};

/** The SDK's state on the nine. */
function stageOf(part: AiSdkToolPart): StageState {
  switch (part.state) {
    case "input-streaming":
    case "input-available":
      return "running";
    case "approval-requested":
      return "queued";
    case "approval-responded":
      return part.approval?.approved === false ? "canceled" : "running";
    case "output-available":
      return part.preliminary ? "running" : "success";
    case "output-error":
      return "failed";
    case "output-denied":
      return "canceled";
    default:
      return "running";
  }
}

const DEFAULT_KINDS: Readonly<Record<string, AiSdkKind>> = {
  search: "search", grep: "search", glob: "search", find: "search", filesearch: "search", codesearch: "search",
  websearch: "web", websearchpreview: "web", googlesearch: "web", webfetch: "web", fetch: "web", urlcontext: "web", browse: "web",
  read: "read", readfile: "read", view: "read",
  edit: "edit", write: "edit", writefile: "edit", editfile: "edit", applypatch: "edit", texteditor: "edit", strreplacebasededittool: "edit",
  bash: "command", shell: "command", exec: "command", runcommand: "command", codeexecution: "command", codeinterpreter: "command",
  task: "subtask", agent: "subtask", subagent: "subtask",
};

const squash = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, "");

/** A part's text, as a string whatever a sub-agent's output held. */
const wordsOf = (text: unknown) => (typeof text === "string" ? text : "");

/** A data part's key: its own id, else its place, under different prefixes so an id never meets an index. */
const keyOf = (id: unknown, index: number) => (isString(id) ? `id:${id}` : `at:${index}`);

/** An own entry of a map, never one its prototype holds (a tool named `constructor` is not `Object`). */
const ownOf = <T,>(map: Readonly<Record<string, T>> | undefined, key: string): T | undefined => (map && Object.hasOwn(map, key) ? map[key] : undefined);

/** A tool's kind: the app's map by its exact name, then the defaults by the squashed name and by what follows an MCP-style prefix. */
function kindOf(name: string, kinds: AiSdkTraceOptions["kinds"]): AiSdkKind | IconComponent {
  const own = ownOf(kinds, name);
  if (own) return own;
  const whole = ownOf(DEFAULT_KINDS, squash(name));
  if (whole) return whole;
  const tail = name.split(/__|\./).pop();
  return (tail && tail !== name && ownOf(DEFAULT_KINDS, squash(tail))) || "tool";
}

const KIND_ICONS: Readonly<Record<AiSdkKind, IconComponent>> = {
  search: SearchGlyph, edit: EditGlyph, command: TraceKindCommand, read: TraceKindRead, web: TraceKindWeb, thought: TraceKindThought, subtask: TraceKindSubtask, tool: TraceKindTool,
};
const iconOf = (kind: AiSdkKind | IconComponent): IconComponent => (typeof kind === "string" ? KIND_ICONS[kind] : kind);

/** Text as paragraphs, a blank line apart; nothing for text with no words, so a row with nothing to show is not a fold. */
const paragraphs = (text: unknown) => {
  if (typeof text !== "string") return undefined;
  const nodes = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean).map((p, i) => <p key={i}>{p}</p>);
  return nodes.length ? nodes : undefined;
};

const printed = (value: unknown) => {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value, null, 2) ?? String(value); } catch { return String(value); }
};

/** How deep a sub-agent's list may be: one level below the turn's own (two below the turn, the trace's cap). */
const MAX_DEPTH = 1;

interface Read {
  steps: AiSdkTraceStep[];
  answer: AiSdkAnswerText[];
  sources: Array<AiSdkSourceUrlPart | AiSdkSourceDocumentPart>;
  files: AiSdkFilePart[];
  approvals: AiSdkToolCall[];
  /** The index of the last part that drew a row, -1 for none. */
  lastRow: number;
  /** A row whose stream had ended was settled (canceled): the run was cut off. */
  interrupted: boolean;
}

/**
 * What is settled because its stream has ended: nothing while the chat streams; work only the stream could finish once it is over (reasoning or a call's
 * input still streaming, a call the provider runs, a preliminary result), while an approval and a client tool can still complete with the chat idle; and
 * everything unfinished once the run failed or the app gave its outcome.
 */
type Settle = "none" | "stream" | "all";

const unfinished = (stage: StageState) => stage === "running" || stage === "queued" || stage === "retrying";

/** Whether a call's work belonged to the stream (it cannot go on once the stream has ended). */
const streamOwned = (part: AiSdkToolPart) =>
  part.state === "input-streaming" || (part.state === "input-available" && part.providerExecuted === true) || (part.state === "output-available" && part.preliminary === true);

function read(parts: ReadonlyArray<AiSdkPart>, options: AiSdkTraceOptions, words: AiSdkWords, depth: number, settle: Settle): Read {
  const out: Read = { steps: [], answer: [], sources: [], files: [], approvals: [], lastRow: -1, interrupted: false };
  // A diff that names its call is that call's result, wherever it came in the parts, and never a row (so nothing is drawn and then taken away when the
  // call's part arrives after it).
  const diffs = new Map<string, { added: number; removed: number }>();
  const owned = (data: AiSdkDiffData | undefined) => typeof data?.toolCallId === "string";
  for (const part of parts) {
    if (part.type !== "data-diff") continue;
    const data = (part as AiSdkDataPart).data as AiSdkDiffData | undefined;
    const diff = asDiff(data);
    if (diff && owned(data)) diffs.set(data!.toolCallId!, diff);
  }
  let step = -1;
  const push = (row: AiSdkTraceStep) => { out.steps.push(row); out.lastRow = row.part; };

  parts.forEach((part, index) => {
    const at = Math.max(step, 0);
    if (part.type === "step-start") { step += 1; return; }
    if (part.type === "text") { out.answer.push({ key: `text:${index}`, part: index, text: wordsOf(part.text), streaming: part.state === "streaming" && settle === "none" }); return; }
    if (part.type === "source-url" || part.type === "source-document") { out.sources.push(part); return; }
    if (part.type === "file") { out.files.push(part); return; }
    if (part.type === "reasoning") {
      // Reasoning still streaming once its stream has ended (a Stop, an error, a message from history) was cut off: no ring is left.
      const streaming = part.state === "streaming";
      const running = streaming && settle === "none";
      if (streaming && !running) out.interrupted = true;
      const text = wordsOf(part.text).trim();
      push({
        key: `reasoning:${index}`, part: index, step: at, kind: "thought",
        props: { title: running ? words.thinking : words.thought, state: running ? "running" : streaming ? "canceled" : "success", icon: TraceKindThought, children: text ? <TraceThought>{paragraphs(part.text)}</TraceThought> : undefined },
      });
      return;
    }
    if (isTool(part)) {
      const name = part.type === "dynamic-tool" ? wordsOf(part.toolName) : part.type.slice("tool-".length);
      const call: AiSdkToolCall = {
        name, id: part.toolCallId, state: part.state, stage: stageOf(part), title: part.title, input: part.input, output: part.output, errorText: part.errorText,
        preliminary: part.preliminary === true, providerExecuted: part.providerExecuted === true, approval: part.approval, step: at,
      };
      if (unfinished(call.stage) && (settle === "all" || (settle === "stream" && streamOwned(part)))) { call.stage = "canceled"; out.interrupted = true; }
      if (part.state === "approval-requested" && call.stage === "queued") out.approvals.push(call);
      const sub = isAiSdkUIMessage(part.output) ? part.output : undefined;
      const kind = sub ? ownOf(options.kinds, name) ?? "subtask" : kindOf(name, options.kinds);
      const denied = part.state === "output-denied" || (part.state === "approval-responded" && part.approval?.approved === false);
      const word = call.stage === "queued" && part.state === "approval-requested" ? words.waitingForApproval : denied ? words.denied : undefined;

      const verb = call.stage === "running" ? words.calling : call.stage === "success" || call.stage === "warning" ? words.called : words.call;
      const title = options.title?.(call) ?? part.title ?? <>{verb} <code translate="no">{name}</code></>;

      const outputDiff = part.state === "output-available" ? asDiff(part.output) : undefined;
      const diff = diffs.get(part.toolCallId) ?? outputDiff;
      // An output that is nothing but the diff says all it has in the result.
      const onlyDiff = !!outputDiff && Object.keys(part.output as object).every((key) => key === "added" || key === "removed");
      const result = options.result?.(call) ?? (diff ? <TraceDiff added={diff.added} removed={diff.removed} /> : denied ? part.approval?.reason : undefined);

      let detail: React.ReactNode = options.output?.(call);
      if (detail === undefined) {
        if (part.state === "output-error") detail = paragraphs(part.errorText ?? "");
        else if (sub && depth < MAX_DEPTH) {
          // The end reaches inside: a sub-agent still yielding while the chat streams is live. Once the parent's stream has ended, or the sub-agent's own
          // has (its result is final), everything it left unfinished is canceled: its tools ran on the server inside the call, so none of them is a client
          // tool or an approval the reader can still answer. Finished steps keep theirs.
          const own: Settle = settle === "none" && part.preliminary === true ? "none" : "all";
          const inner = read(sub.parts, options, words, depth + 1, own);
          // Its steps, then its own answer's words, as paragraphs under them (what the parent model read).
          const said = paragraphs(inner.answer.map((a) => a.text).join("\n\n"));
          const nodes = [
            inner.steps.length ? <TraceList key="steps" label={words.subtaskLabel(part.title ?? name)}>{inner.steps.map((s) => <TraceStep key={s.key} {...s.props} />)}</TraceList> : null,
            said ? <React.Fragment key="answer">{said}</React.Fragment> : null,
          ].filter(Boolean);
          detail = nodes.length ? nodes : undefined;
        } else if (part.state === "output-available" && !onlyDiff && part.output !== undefined && part.output !== null && part.output !== "") {
          detail = <CodeBlock code={printed(sub ?? part.output)} language={typeof part.output === "string" ? undefined : "json"} wrap />;
        }
      }
      const time = options.timing?.(call);
      push({
        key: `tool:${part.toolCallId}`, part: index, step: at, kind, call,
        props: {
          title, state: call.stage, icon: iconOf(kind), word, result, start: time?.start, end: time?.end, children: detail ?? undefined,
          // A sub-agent's list follows its run (the trace's own default reads it too); anything else is output, opened once by a failure.
          autoOpen: sub && depth < MAX_DEPTH ? "running" : undefined,
        },
      });
      return;
    }
    if (isData(part)) {
      if (part.type === "data-diff") {
        const data = part.data as AiSdkDiffData | undefined;
        const diff = asDiff(data);
        if (!diff || owned(data)) return;
        // Only a string title is the sentence: the data is the app's `unknown`, and an object there would reach React as a child.
        const title = isString(data?.title) && data.title.trim() !== "" ? data.title : words.edited;
        push({ key: `data:diff:${keyOf(part.id, index)}`, part: index, step: at, kind: "edit", props: { title, icon: EditGlyph, result: <TraceDiff added={diff.added} removed={diff.removed} /> } });
        return;
      }
      const props = options.data?.(part);
      if (props) push({ key: `data:${part.type.slice("data-".length)}:${keyOf(part.id, index)}`, part: index, step: at, kind: "tool", props });
    }
    // custom, reasoning-file and steering-message parts draw nothing.
  });
  return out;
}

/**
 * Reads an AI SDK UI message for the trace: its rows (`TraceStep` props, keyed), the turn's state, and the answer, sources and files the trace does not
 * draw. Pure: it reads only `message` and `options`, and returns a new view each call.
 *
 * The turn's state: the app's `outcome` when it gives one; failed when `status` is "error"; running while a row runs; queued, with "Waiting for
 * approval", while a call waits for one and nothing runs; running while `status` is "submitted" or "streaming" and the answer has not begun (the model
 * is between steps); canceled when the stream ended with work cut off; else success, so the turn folds when the answer begins (the agent-trace decision,
 * section 8). With no `status` (a message from history) the stream has ended.
 *
 * What settles when the stream ends ("ready" after a Stop, "error", or no status): reasoning and a call's input still streaming, a call the provider
 * runs and a preliminary result are canceled, inside a sub-agent's steps too, and no answer part is `streaming`. An approval asked for, and a client
 * tool waiting for its output, keep their states, since either can complete while the chat is idle; give `outcome` when the app knows the run ended.
 * Under "error" or an `outcome`, everything still running or waiting is canceled.
 */
export function aiSdkTrace(message: AiSdkUIMessage, options: AiSdkTraceOptions = {}): AiSdkTraceView {
  const words: AiSdkWords = { ...WORDS, ...options.words };
  const { status, outcome } = options;
  const live = status === "submitted" || status === "streaming";
  const settle: Settle = outcome !== undefined || status === "error" ? "all" : live ? "none" : "stream";
  const got = read(message.parts, options, words, 0, settle);
  const answering = got.answer.some((a) => a.part > got.lastRow && a.text.trim() !== "");
  const states = got.steps.map((s) => s.props.state ?? "success");
  let state: StageState;
  let word: string | undefined;
  if (outcome !== undefined) state = outcome;
  else if (status === "error") state = "failed";
  else if (states.some((s) => s === "running" || s === "retrying")) state = "running";
  else if (got.approvals.length) { state = "queued"; word = words.waitingForApproval; }
  else if (live && !answering) state = "running";
  else if (got.interrupted) state = "canceled";
  else state = "success";
  const failed = states.filter((s) => s === "failed").length;
  return {
    state, word, result: got.steps.length ? words.steps(got.steps.length, failed) : undefined, steps: got.steps, answer: got.answer,
    text: got.answer.map((a) => a.text).join("\n\n"), answering, sources: got.sources, files: got.files, approvals: got.approvals,
  };
}

// ---- The helper

export interface AiSdkTraceProps extends Omit<TraceProps, "children" | "state" | "label"> {
  /** The message, as `useChat` holds it; give it again as it streams. */
  message: AiSdkUIMessage;
  /** Names the list of steps ("Incident agent's steps"). */
  label: string;
  /** `useChat`'s status, for the latest message. Leave it out for a message from history. */
  status?: AiSdkChatStatus;
  /** The turn's state, replacing the one read from the parts and `status`. */
  state?: StageState;
  /** How the parts are read: kinds, sentences, results, output, times, data parts and words. */
  options?: Omit<AiSdkTraceOptions, "status">;
}

/**
 * An AI SDK message's work as a `Trace`: one turn whose steps are the message's reasoning and tool calls, drawn as the parts arrive. Draws nothing while
 * the message has no step. The answer is the app's: put this above it in the `StreamMessage` (`aiSdkTrace(message).text`, in the app's own renderer).
 */
export function AiSdkTrace({ message, label, status, state, word, result, options, ...props }: AiSdkTraceProps) {
  const view = aiSdkTrace(message, { ...options, status });
  if (!view.steps.length) return null;
  return (
    <Trace {...props} label={label} state={state ?? view.state} word={word ?? (state === undefined ? view.word : undefined)} result={result ?? view.result}>
      {view.steps.map((step) => <TraceStep key={step.key} {...step.props} />)}
    </Trace>
  );
}
