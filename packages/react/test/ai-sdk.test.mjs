// The AI SDK adapter (DECISIONS 491): `aiSdkTrace` and `AiSdkTrace` at @srasyndicate/basalt/ai-sdk. A fixture of synthetic parts in the shapes of the AI SDK's
// UI message parts (ai 7.0.184's `ui-messages.ts`; nothing here imports the SDK) through the mapper: every tool state on the nine, the kinds and the app's
// map, a sub-agent's nested list, the diffs, the details, the answer, sources and files, the turn's state with and without `useChat`'s status, and keys
// that hold as parts arrive. Then a render in Chromium against the built package: the turn's rows from a message streamed frame by frame, the rows' DOM kept
// across frames, nothing drawn for a message with no step, and the subpath outside the root index. Written and not run (DECISIONS 359).
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import path from "node:path";
import { after, before, describe, test } from "node:test";
import { pathToFileURL } from "node:url";

import { fixturePage, launch, pkg, settle } from "./support.mjs";

const { renderToStaticMarkup } = createRequire(import.meta.url)("react-dom/server");
const React = createRequire(import.meta.url)("react");
const { AiSdkTrace, aiSdkTrace, isAiSdkUIMessage } = await import(pathToFileURL(path.join(pkg, "dist", "ai-sdk.js")).href);
const kinds = {
  ...(await import(pathToFileURL(path.join(pkg, "dist", "trace-kind-command.js")).href)),
  ...(await import(pathToFileURL(path.join(pkg, "dist", "trace-kind-read.js")).href)),
  ...(await import(pathToFileURL(path.join(pkg, "dist", "trace-kind-web.js")).href)),
  ...(await import(pathToFileURL(path.join(pkg, "dist", "trace-kind-thought.js")).href)),
  ...(await import(pathToFileURL(path.join(pkg, "dist", "trace-kind-subtask.js")).href)),
  ...(await import(pathToFileURL(path.join(pkg, "dist", "trace-kind-tool.js")).href)),
  ...(await import(pathToFileURL(path.join(pkg, "dist", "glyphs", "search.js")).href)),
  ...(await import(pathToFileURL(path.join(pkg, "dist", "glyphs", "edit.js")).href)),
};

const html = (node) => (node === undefined || node === null ? "" : renderToStaticMarkup(node));
const text = (node) => html(node).replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const msg = (parts, role = "assistant") => ({ id: "m1", role, parts });
const tool = (name, state, extra = {}) => ({ type: `tool-${name}`, toolCallId: `call-${name}`, state, input: {}, ...extra });

// ---- The fixture: an on-call agent's turn (synthetic: a checkout service, its deploys and a runbook)

const RUN = [
  { type: "step-start" },
  { type: "reasoning", id: "r1", text: "The alert says checkout errors rose at 14:02.\n\nCheck the deploys first, then the error rate.", state: "done" },
  { type: "tool-searchDeploys", toolCallId: "c1", state: "output-available", input: { service: "checkout" }, output: [{ id: 41 }, { id: 42 }, { id: 43 }] },
  { type: "step-start" },
  { type: "dynamic-tool", toolName: "metrics__query_error_rate", toolCallId: "c2", state: "output-error", input: { service: "checkout" }, errorText: "HTTP 503 from the metrics API" },
  { type: "tool-apply_patch", toolCallId: "c3", state: "output-available", input: { file: "flags.yaml" }, output: { added: 18, removed: 4 } },
  { type: "data-diff", id: "d1", data: { added: 2, removed: 1, toolCallId: "c4" } },
  { type: "tool-write_file", toolCallId: "c4", state: "output-available", input: {}, output: { path: "notes.md" } },
  { type: "step-start" },
  { type: "text", text: "Deploy 42 raised the error rate.", state: "done" },
  { type: "text", text: "Rolling it back fixes it.", state: "done" },
  { type: "source-url", sourceId: "s1", url: "https://runbooks.example/checkout", title: "Checkout runbook" },
  { type: "file", mediaType: "image/png", filename: "error-rate.png", url: "https://files.example/error-rate.png" },
  { type: "custom", kind: "acme.note" },
];

describe("the SDK's tool states on the nine", () => {
  const cases = [
    ["input-streaming", {}, "running", undefined],
    ["input-available", {}, "running", undefined],
    ["approval-requested", { approval: { id: "a1" } }, "queued", "Waiting for approval"],
    ["approval-responded", { approval: { id: "a1", approved: true } }, "running", undefined],
    ["approval-responded", { approval: { id: "a1", approved: false, reason: "Not during the freeze" } }, "canceled", "Denied"],
    ["output-available", { output: "ok" }, "success", undefined],
    ["output-available", { output: { id: "sub", parts: [], role: "assistant" }, preliminary: true }, "running", undefined],
    ["output-error", { errorText: "Timed out" }, "failed", undefined],
    ["output-denied", { approval: { id: "a1", approved: false, reason: "Not during the freeze" } }, "canceled", "Denied"],
  ];
  for (const [state, extra, stage, word] of cases) {
    test(`${state}${extra.preliminary ? " (preliminary)" : ""}${extra.approval?.approved === false ? " (denied)" : extra.approval?.approved ? " (approved)" : ""} is ${stage}`, () => {
      // While the chat streams: once it has ended, stream-owned work settles (see "the stream ends").
      const [step] = aiSdkTrace(msg([tool("deploy", state, extra)]), { status: "streaming" }).steps;
      assert.equal(step.props.state, stage);
      assert.equal(step.props.word, word);
      assert.equal(step.call.stage, stage);
      assert.equal(step.call.state, state);
    });
  }

  test("the sentence takes its state's tense, the name in Geist Mono's code; a tool's own title wins in every state", () => {
    assert.equal(html(aiSdkTrace(msg([tool("deploy", "input-available")])).steps[0].props.title), 'Calling <code translate="no">deploy</code>');
    assert.equal(html(aiSdkTrace(msg([tool("deploy", "output-available", { output: 1 })])).steps[0].props.title), 'Called <code translate="no">deploy</code>');
    assert.equal(html(aiSdkTrace(msg([tool("deploy", "output-error", { errorText: "x" })])).steps[0].props.title), 'Call <code translate="no">deploy</code>');
    assert.equal(html(aiSdkTrace(msg([tool("deploy", "approval-requested", { approval: { id: "a" } })])).steps[0].props.title), 'Call <code translate="no">deploy</code>');
    assert.equal(aiSdkTrace(msg([tool("deploy", "input-available", { title: "Deploy checkout 42" })])).steps[0].props.title, "Deploy checkout 42");
  });

  test("a denial's reason is the row's result", () => {
    const [step] = aiSdkTrace(msg([tool("deploy", "output-denied", { approval: { id: "a1", approved: false, reason: "Not during the freeze" } })])).steps;
    assert.equal(step.props.result, "Not during the freeze");
    assert.equal(step.props.children, undefined, "a denied call has no detail");
  });
});

describe("kinds", () => {
  const kindOf = (name, options) => aiSdkTrace(msg([tool(name, "output-available", { output: "ok" })]), options).steps[0];
  test("the defaults read the name with case, separators and an MCP-style prefix dropped", () => {
    for (const [name, kind] of [["search", "search"], ["grep", "search"], ["web_search", "web"], ["googleSearch", "web"], ["read_file", "read"], ["readFile", "read"], ["github__read_file", "read"], ["fs.write_file", "edit"], ["apply-patch", "edit"], ["text_editor", "edit"], ["bash", "command"], ["run_command", "command"], ["code_execution", "command"], ["task", "subtask"], ["getWeather", "tool"], ["acme__get_weather", "tool"]]) {
      assert.equal(kindOf(name).kind, kind, name);
    }
  });
  test("each kind draws the trace's named glyph", () => {
    const glyphs = { search: kinds.SearchGlyph, edit: kinds.EditGlyph, command: kinds.TraceKindCommand, read: kinds.TraceKindRead, web: kinds.TraceKindWeb, subtask: kinds.TraceKindSubtask, tool: kinds.TraceKindTool };
    for (const [name, kind] of [["search", "search"], ["edit", "edit"], ["bash", "command"], ["read", "read"], ["web_fetch", "web"], ["agent", "subtask"], ["getWeather", "tool"]]) {
      assert.equal(kindOf(name).props.icon, glyphs[kind], name);
    }
    assert.equal(aiSdkTrace(msg([{ type: "reasoning", text: "x", state: "done" }])).steps[0].props.icon, kinds.TraceKindThought);
  });
  test("the app's map is read first, by the exact name: a kind or its own glyph", () => {
    const Book = () => null;
    assert.equal(kindOf("queryMetrics", { kinds: { queryMetrics: "search" } }).kind, "search");
    assert.equal(kindOf("openRunbook", { kinds: { openRunbook: Book } }).props.icon, Book);
    assert.equal(kindOf("bash", { kinds: { bash: "tool" } }).kind, "tool", "the app's map beats a default");
  });
  test("a tool named for something an object's prototype holds is called another tool, never Object's", () => {
    for (const name of ["constructor", "toString", "valueOf", "hasOwnProperty", "__proto__", "mcp__constructor", "fs.toString"]) {
      const step = kindOf(name);
      assert.equal(step.kind, "tool", name);
      assert.equal(step.props.icon, kinds.TraceKindTool, name);
      assert.equal(kindOf(name, { kinds: {} }).kind, "tool", `${name}, with an app map that does not name it`);
    }
    const sub = { id: "s", role: "assistant", parts: [] };
    assert.equal(aiSdkTrace(msg([tool("constructor", "output-available", { output: sub })]), { kinds: {} }).steps[0].kind, "subtask", "a sub-agent named constructor is a sub-task");
  });
  test("a tool whose output is a UI message is a sub-task whatever its name", () => {
    const sub = { id: "s", role: "assistant", parts: [] };
    assert.equal(aiSdkTrace(msg([tool("research", "output-available", { output: sub })])).steps[0].kind, "subtask");
  });
});

describe("details and results", () => {
  test("a thought's paragraphs, a blank line apart; a reasoning part with no words is a plain row", () => {
    const [thought, empty, streaming] = aiSdkTrace(msg([
      { type: "reasoning", text: "First.\n\nSecond.", state: "done" },
      { type: "reasoning", text: "  ", state: "done" },
      { type: "reasoning", text: "Still", state: "streaming" },
    ]), { status: "streaming" }).steps;
    assert.equal(html(thought.props.children), '<div class="basalt-trace-thought"><p>First.</p><p>Second.</p></div>');
    assert.equal(thought.props.title, "Thought");
    assert.equal(thought.props.state, "success");
    assert.equal(empty.props.children, undefined, "nothing to open: not a fold");
    assert.equal(streaming.props.title, "Thinking");
    assert.equal(streaming.props.state, "running");
  });
  test("a failure's text is its detail, as paragraphs; an output is a wrapped code block, JSON unless it is a string", () => {
    const view = aiSdkTrace(msg(RUN));
    const failed = view.steps.find((s) => s.key === "tool:c2");
    assert.equal(html(failed.props.children), "<p>HTTP 503 from the metrics API</p>");
    const searched = view.steps.find((s) => s.key === "tool:c1");
    assert.equal(searched.props.children.props.language, "json");
    assert.equal(searched.props.children.props.wrap, true);
    assert.equal(searched.props.children.props.code, JSON.stringify([{ id: 41 }, { id: 42 }, { id: 43 }], null, 2));
    const plain = aiSdkTrace(msg([tool("bash", "output-available", { output: "ok\n" })])).steps[0];
    assert.equal(plain.props.children.props.language, undefined);
    assert.equal(plain.props.children.props.code, "ok\n");
    assert.equal(aiSdkTrace(msg([tool("bash", "input-available")])).steps[0].props.children, undefined, "a running call with no output is a plain row");
  });
  test("diffs: an output of only `added` and `removed` is the result with no detail; a data-diff naming its call is that call's result, never a row; one naming none is its own row", () => {
    const view = aiSdkTrace(msg([...RUN, { type: "data-diff", data: { added: 5, removed: 0, title: "Edited the runbook" } }, { type: "data-diff", data: { added: 1, removed: 1, toolCallId: "nobody" } }]));
    const patched = view.steps.find((s) => s.key === "tool:c3");
    assert.equal(text(patched.props.result), "+18 −418 lines added, 4 removed", "drawn, then said in words");
    assert.equal(patched.props.children, undefined);
    const wrote = view.steps.find((s) => s.key === "tool:c4");
    assert.equal(text(wrote.props.result), "+2 −12 lines added, 1 removed");
    assert.ok(wrote.props.children, "an output with more than the diff keeps its block");
    const own = view.steps.filter((s) => s.key.startsWith("data:diff:"));
    assert.equal(own.length, 1, "only the diff that names no call; one naming a call not (yet) in the message draws nothing");
    assert.equal(own[0].props.title, "Edited the runbook");
    assert.equal(own[0].props.icon, kinds.EditGlyph);
    assert.equal(aiSdkTrace(msg([{ type: "data-diff", data: { added: 1, removed: 0 } }])).steps[0].props.title, "Edited files");
    assert.equal(view.steps.some((s) => s.key === "data:diff:id:d1"), false, "a diff that names its call draws no row");
    // Streamed with the diff before its call: no row comes and goes.
    assert.deepEqual(aiSdkTrace(msg(RUN.slice(0, 7))).steps.map((s) => s.key), ["reasoning:1", "tool:c1", "tool:c2", "tool:c3"]);
  });
  test("a data-diff's title is its sentence only when it is a string; the row renders either way", () => {
    for (const title of [{ en: "Edited the runbook" }, ["a"], 7, "", null]) {
      const message = msg([{ type: "data-diff", id: "d", data: { added: 3, removed: 1, title } }]);
      assert.equal(aiSdkTrace(message).steps[0].props.title, "Edited files", JSON.stringify(title));
      let markup = "";
      assert.doesNotThrow(() => { markup = renderToStaticMarkup(React.createElement(AiSdkTrace, { label: "Agent’s steps", message })); }, JSON.stringify(title));
      assert.match(markup, /Edited files/);
      assert.match(markup, /3 lines added, 1 removed/);
    }
    const named = renderToStaticMarkup(React.createElement(AiSdkTrace, { label: "Agent’s steps", message: msg([{ type: "data-diff", data: { added: 1, removed: 0, title: "Edited the runbook" } }]) }));
    assert.match(named, /Edited the runbook/);
  });
  test("a data part's id and its place never make the same key", () => {
    const view = aiSdkTrace(msg([{ type: "data-status", id: "1", data: { line: "a" } }, { type: "data-status", data: { line: "b" } }, { type: "data-diff", id: "2", data: { added: 1, removed: 0 } }, { type: "data-diff", data: { added: 2, removed: 0 } }]), { data: (part) => ({ title: part.data.line }) });
    assert.deepEqual(view.steps.map((s) => s.key), ["data:status:id:1", "data:status:at:1", "data:diff:id:2", "data:diff:at:3"]);
    assert.equal(new Set(view.steps.map((s) => s.key)).size, 4);
  });
  test("the app's callbacks: sentence, result, output (null is none), times and its own data parts", () => {
    const start = Date.UTC(2026, 10, 29, 14, 2, 0);
    const view = aiSdkTrace(msg([tool("searchDeploys", "output-available", { output: [1, 2, 3] }), { type: "data-status", id: "x", data: { line: "Paged Dana" } }, { type: "data-other", data: {} }]), {
      title: (call) => (call.stage === "success" ? "Searched deploys" : undefined),
      result: (call) => `${call.output.length} deploys`,
      output: () => null,
      timing: () => ({ start, end: start + 1300 }),
      data: (part) => (part.type === "data-status" ? { title: part.data.line } : null),
    });
    const [searched, status] = view.steps;
    assert.equal(searched.props.title, "Searched deploys");
    assert.equal(searched.props.result, "3 deploys");
    assert.equal(searched.props.children, undefined);
    assert.equal(searched.props.start, start);
    assert.equal(searched.props.end, start + 1300);
    assert.equal(status.key, "data:status:id:x");
    assert.equal(status.props.title, "Paged Dana");
    assert.equal(view.steps.length, 2, "a data part the app draws no row for is not drawn");
  });
});

describe("a sub-agent", () => {
  const inner = (parts) => ({ id: "sub", role: "assistant", parts });
  test("its steps are a nested, named list that follows its run, and its words follow them", () => {
    const [step] = aiSdkTrace(msg([tool("research", "output-available", { preliminary: true, output: inner([tool("web_search", "input-available"), { type: "text", text: "Found the incident." }]) })]), { status: "streaming" }).steps;
    assert.equal(step.props.state, "running");
    assert.equal(step.props.autoOpen, "running");
    const markup = html(step.props.children);
    assert.match(markup, /aria-label="Steps of research"/);
    assert.match(markup, /Calling <code translate="no">web_search<\/code>/);
    assert.match(markup, /<p>Found the incident\.<\/p>/);
  });
  test("one level of lists below the turn's: a sub-agent inside a sub-agent is output", () => {
    const deep = inner([tool("dig", "output-available", { output: inner([tool("bash", "output-available", { output: "ok" })]) })]);
    const [step] = aiSdkTrace(msg([tool("research", "output-available", { output: deep })])).steps;
    const markup = html(step.props.children);
    assert.equal((markup.match(/basalt-trace-list/g) ?? []).length, 1, "one nested list, no third");
    assert.match(markup, /Called <code translate="no">dig<\/code>/);
  });
  test("isAiSdkUIMessage reads the shape: a string id, a role, and parts that are each an object with a string type", () => {
    assert.equal(isAiSdkUIMessage(inner([])), true);
    assert.equal(isAiSdkUIMessage(inner([{ type: "text", text: "x" }])), true);
    assert.equal(isAiSdkUIMessage({ parts: [] }), false);
    assert.equal(isAiSdkUIMessage({ role: "user", parts: [] }), false, "no id");
    assert.equal(isAiSdkUIMessage({ id: 7, role: "user", parts: [] }), false, "an id that is not a string");
    assert.equal(isAiSdkUIMessage({ id: "x", role: "tool", parts: [] }), false, "not one of the three roles");
    assert.equal(isAiSdkUIMessage({ id: "x", role: "user", parts: ["a", "b"] }), false, "parts that are strings");
    assert.equal(isAiSdkUIMessage({ id: "x", role: "assistant", parts: [null] }), false, "a null part");
    assert.equal(isAiSdkUIMessage({ id: "x", role: "system", parts: [{ sku: "X" }] }), false, "a part with no type");
    assert.equal(isAiSdkUIMessage({ id: "x", role: "system", parts: [{ type: 3 }] }), false, "a type that is not a string");
    assert.equal(isAiSdkUIMessage("text"), false);
    assert.equal(isAiSdkUIMessage(null), false);
  });
  test("only the parts the SDK names, with their fields' types, make a message: anything else stays output, its JSON kept", () => {
    const transcript = { id: "t1", role: "assistant", parts: [{ type: "paragraph", text: "Checkout errors rose." }, { type: "heading", text: "Summary" }] };
    const malformed = [
      transcript,
      { id: "t2", role: "assistant", parts: [{ type: "dynamic-tool", toolName: 7, toolCallId: "c", state: "input-available" }] },
      { id: "t3", role: "assistant", parts: [{ type: "tool-bash", toolCallId: "c", state: "running" }] },
      { id: "t4", role: "assistant", parts: [{ type: "tool-bash", state: "input-available" }] },
      { id: "t5", role: "assistant", parts: [{ type: "text", text: { value: "x" } }] },
      { id: "t6", role: "assistant", parts: [{ type: "reasoning", text: "x", state: "thinking" }] },
      { id: "t7", role: "assistant", parts: [{ type: "source-url", url: "https://example.com" }] },
      { id: "t8", role: "assistant", parts: [{ type: "data-status" }] },
      { id: "t9", role: "assistant", parts: [{ type: "tool-bash", toolCallId: "c", state: "output-error", errorText: { code: 503 } }] },
    ];
    for (const output of malformed) {
      assert.equal(isAiSdkUIMessage(output), false, JSON.stringify(output));
      const [step] = aiSdkTrace(msg([tool("lookup", "output-available", { output })])).steps;
      assert.equal(step.kind, "tool");
      assert.equal(step.props.children.props.code, JSON.stringify(output, null, 2), "the original JSON, whole");
      assert.doesNotThrow(() => html(step.props.children));
    }
    // A real sub-agent result keeps its content: its rows and its words.
    const real = { id: "s1", role: "assistant", parts: [{ type: "step-start" }, tool("bash", "output-available", { output: "ok" }), { type: "dynamic-tool", toolName: "github__read_file", toolCallId: "r1", state: "input-available", input: {} }, { type: "text", text: "Deploy 42 is the cause.", state: "done" }, { type: "data-note", id: "n", data: 1 }, { type: "source-url", sourceId: "s", url: "https://example.com" }] };
    assert.equal(isAiSdkUIMessage(real), true);
    const [sub] = aiSdkTrace(msg([tool("research", "output-available", { output: real })])).steps;
    const markup = html(sub.props.children);
    assert.match(markup, /Called <code translate="no">bash<\/code>/);
    assert.match(markup, /github__read_file/);
    assert.match(markup, /<p>Deploy 42 is the cause\.<\/p>/);
  });
  test("a tool output that only looks like a message is output: it never throws and draws in the code block", () => {
    for (const output of [{ role: "user", parts: ["a", "b"] }, { role: "system", parts: [{ sku: "X" }] }, { role: "assistant", parts: [null] }, { role: "user", parts: [] }, { id: "x", role: "user", parts: [{ type: 1 }] }]) {
      const [step] = aiSdkTrace(msg([tool("lookup", "output-available", { output })])).steps;
      assert.equal(step.kind, "tool", JSON.stringify(output));
      assert.equal(step.props.autoOpen, undefined);
      assert.equal(step.props.children.props.code, JSON.stringify(output, null, 2), "the output, as JSON");
      assert.doesNotThrow(() => html(step.props.children));
    }
  });
});

describe("the view", () => {
  test("rows in the parts' order, numbered by step; text, sources and files handed back; custom parts drawn nowhere", () => {
    const view = aiSdkTrace(msg(RUN));
    assert.deepEqual(view.steps.map((s) => s.key), ["reasoning:1", "tool:c1", "tool:c2", "tool:c3", "tool:c4"]);
    assert.deepEqual(view.steps.map((s) => s.step), [0, 0, 1, 1, 1]);
    assert.equal(view.text, "Deploy 42 raised the error rate.\n\nRolling it back fixes it.");
    assert.deepEqual(view.answer.map((a) => a.key), ["text:9", "text:10"]);
    assert.equal(view.answering, true);
    assert.deepEqual(view.sources.map((s) => s.url), ["https://runbooks.example/checkout"]);
    assert.deepEqual(view.files.map((f) => f.filename), ["error-rate.png"]);
    assert.equal(view.result, "5 steps, 1 failed");
  });
  test("the words can be replaced, for translation", () => {
    const view = aiSdkTrace(msg([{ type: "reasoning", text: "x", state: "streaming" }, tool("deploy", "approval-requested", { approval: { id: "a" } })]), {
      status: "streaming",
      words: { thinking: "Réflexion", waitingForApproval: "En attente d’approbation", call: "Appeler", steps: (n) => `${n} étapes` },
    });
    assert.equal(view.steps[0].props.title, "Réflexion");
    assert.equal(view.steps[1].props.word, "En attente d’approbation");
    assert.match(html(view.steps[1].props.title), /^Appeler /);
    assert.equal(view.result, "2 étapes");
  });
});

describe("the turn's state", () => {
  const ended = [{ type: "step-start" }, tool("bash", "output-available", { output: "ok" })];
  test("running while a row runs; queued, with its word, while a call waits for approval and nothing runs", () => {
    assert.equal(aiSdkTrace(msg([tool("bash", "input-available")])).state, "running");
    const waiting = aiSdkTrace(msg([tool("deploy", "approval-requested", { approval: { id: "a" } })]));
    assert.equal(waiting.state, "queued");
    assert.equal(waiting.word, "Waiting for approval");
    assert.deepEqual(waiting.approvals.map((c) => c.name), ["deploy"]);
    assert.equal(aiSdkTrace(msg([tool("deploy", "approval-requested", { approval: { id: "a" } }), tool("bash", "input-available")])).state, "running");
  });
  test("while the chat streams, running until the answer begins after the last row; then success, so the turn folds", () => {
    assert.equal(aiSdkTrace(msg(ended), { status: "streaming" }).state, "running", "between steps");
    assert.equal(aiSdkTrace(msg([...ended, { type: "step-start" }, { type: "text", text: "", state: "streaming" }]), { status: "streaming" }).state, "running", "an empty text part is not the answer");
    assert.equal(aiSdkTrace(msg([{ type: "text", text: "Checking." }, ...ended]), { status: "streaming" }).state, "running", "text before the last row is not the answer beginning");
    assert.equal(aiSdkTrace(msg([...ended, { type: "text", text: "Done.", state: "streaming" }]), { status: "streaming" }).state, "success");
    assert.equal(aiSdkTrace(msg(ended), { status: "submitted" }).state, "running");
  });
  test("with no status (history) or a ready chat, a turn whose rows ended has passed, failures named in its result", () => {
    assert.equal(aiSdkTrace(msg(ended)).state, "success");
    assert.equal(aiSdkTrace(msg(ended), { status: "ready" }).state, "success");
    const view = aiSdkTrace(msg([...ended, tool("query", "output-error", { errorText: "503" })]));
    assert.equal(view.state, "success");
    assert.equal(view.result, "2 steps, 1 failed");
  });
  test("an errored chat fails the turn and cancels what was still going", () => {
    const view = aiSdkTrace(msg([tool("bash", "input-available"), tool("deploy", "approval-requested", { approval: { id: "a" } })]), { status: "error" });
    assert.equal(view.state, "failed");
    assert.deepEqual(view.steps.map((s) => s.props.state), ["canceled", "canceled"]);
    assert.deepEqual(view.approvals, []);
  });
  test("an errored chat stops every ring: reasoning still streaming is canceled, and so is what a sub-agent still had going", () => {
    const sub = { id: "sub", role: "assistant", parts: [
      { type: "reasoning", text: "Looking", state: "streaming" },
      tool("bash", "output-available", { output: "ok" }),
      tool("web_search", "input-available"),
      tool("deploy", "approval-requested", { approval: { id: "a" } }),
    ] };
    const parts = [{ type: "reasoning", text: "Checking the deploys", state: "streaming" }, { type: "reasoning", text: "Done thinking", state: "done" }, tool("research", "output-available", { preliminary: true, output: sub })];
    const errored = aiSdkTrace(msg(parts), { status: "error" });
    assert.equal(errored.state, "failed");
    assert.deepEqual(errored.steps.map((s) => s.props.state), ["canceled", "success", "canceled"]);
    assert.equal(errored.steps[0].props.title, "Thought", "a cut-off thought is not still thinking");
    const markup = html(errored.steps[2].props.children);
    const states = [...markup.matchAll(/<li[^>]*class="basalt-trace-step"[^>]*data-state="([a-z]+)"/g)].map((m) => m[1]);
    assert.deepEqual(states, ["canceled", "success", "canceled", "canceled"], "inside the sub-agent: the unfinished cancel, the finished keep their state");
    assert.doesNotMatch(markup, /basalt-spinner/, "no ring left inside");
    // Without the error the same message still runs, inside and out.
    const live = aiSdkTrace(msg(parts), { status: "streaming" });
    assert.deepEqual(live.steps.map((s) => s.props.state), ["running", "success", "running"]);
    assert.deepEqual([...html(live.steps[2].props.children).matchAll(/<li[^>]*class="basalt-trace-step"[^>]*data-state="([a-z]+)"/g)].map((m) => m[1]), ["running", "success", "running", "queued"]);
  });
});

describe("the stream ends (a Stop, an error, a message from history)", () => {
  const sub = { id: "sub", role: "assistant", parts: [
    { type: "reasoning", text: "Looking", state: "streaming" },
    tool("bash", "output-available", { output: "ok" }),
    tool("web_search", "input-available"),
  ] };
  // A turn cut off mid-reasoning: the SDK's end chunks never came, so the parts still say they stream.
  const STOPPED = [
    { type: "step-start" },
    { type: "reasoning", text: "Checking the deploys", state: "streaming" },
    tool("lookup", "input-streaming"),
    tool("web_search", "input-available", { providerExecuted: true }),
    tool("research", "output-available", { preliminary: true, output: sub }),
    tool("searchDeploys", "output-available", { output: [1] }),
    { type: "text", text: "So far", state: "streaming" },
  ];
  const nested = (step) => [...html(step.props.children).matchAll(/<li[^>]*class="basalt-trace-step"[^>]*data-state="([a-z]+)"/g)].map((m) => m[1]);

  test("Stop mid-reasoning: the chat is ready, and the stream's own work, inside the sub-agent too, is canceled; the turn is canceled", () => {
    const view = aiSdkTrace(msg(STOPPED), { status: "ready" });
    assert.deepEqual(view.steps.map((s) => s.props.state), ["canceled", "canceled", "canceled", "canceled", "success"]);
    assert.equal(view.steps[0].props.title, "Thought", "a cut-off thought is not still thinking");
    assert.deepEqual(nested(view.steps[3]), ["canceled", "success", "canceled"], "inside: the unfinished cancel, the finished keep theirs");
    assert.doesNotMatch(html(view.steps[3].props.children), /basalt-spinner/);
    assert.equal(view.state, "canceled");
    assert.deepEqual(view.answer.map((a) => a.streaming), [false], "no answer part is streaming once the stream has ended");
    // While it streamed, the same parts were live.
    const live = aiSdkTrace(msg(STOPPED), { status: "streaming" });
    assert.deepEqual(live.steps.map((s) => s.props.state), ["running", "running", "running", "running", "success"]);
    assert.deepEqual(nested(live.steps[3]), ["running", "success", "running"]);
    assert.deepEqual(live.answer.map((a) => a.streaming), [true]);
  });

  test("an interrupted message from history (no status) settles the same way; the app's outcome names how it ended", () => {
    const view = aiSdkTrace(msg(STOPPED));
    assert.deepEqual(view.steps.map((s) => s.props.state), ["canceled", "canceled", "canceled", "canceled", "success"]);
    assert.equal(view.state, "canceled");
    assert.deepEqual(view.answer.map((a) => a.streaming), [false]);
    const failed = aiSdkTrace(msg([...STOPPED, tool("getLocation", "input-available"), tool("deploy", "approval-requested", { approval: { id: "a" } })]), { outcome: "failed" });
    assert.equal(failed.state, "failed", "the outcome is the head's");
    assert.deepEqual(failed.steps.map((s) => s.props.state), ["canceled", "canceled", "canceled", "canceled", "success", "canceled", "canceled"], "and the rows': a client tool and an approval cancel too");
    assert.deepEqual(failed.approvals, []);
    assert.equal(aiSdkTrace(msg(STOPPED), { status: "streaming", outcome: "canceled" }).state, "canceled", "the outcome wins over a status");
  });

  test("a ready chat waiting on a real approval stays queued with its word; a client tool waiting for its output keeps running", () => {
    const waiting = aiSdkTrace(msg([{ type: "step-start" }, tool("bash", "output-available", { output: "ok" }), tool("deploy", "approval-requested", { approval: { id: "a1" } })]), { status: "ready" });
    assert.equal(waiting.state, "queued");
    assert.equal(waiting.word, "Waiting for approval");
    assert.deepEqual(waiting.steps.map((s) => s.props.state), ["success", "queued"]);
    assert.equal(waiting.steps[1].props.word, "Waiting for approval");
    assert.deepEqual(waiting.approvals.map((c) => c.id), ["call-deploy"]);
    const approved = aiSdkTrace(msg([tool("deploy", "approval-responded", { approval: { id: "a1", approved: true } })]), { status: "ready" });
    assert.equal(approved.steps[0].props.state, "running", "approved and waiting for the app to send it on");
    const client = aiSdkTrace(msg([tool("getLocation", "input-available")]), { status: "ready" });
    assert.equal(client.steps[0].props.state, "running", "the app's addToolOutput can still finish it");
    assert.equal(client.state, "running");
    assert.equal(aiSdkTrace(msg([tool("getLocation", "input-available")]), { status: "ready", outcome: "canceled" }).steps[0].props.state, "canceled", "unless the app says the run ended");
  });
});

describe("streaming: keys hold as parts arrive", () => {
  test("every row keeps its key from the frame it first appears in", () => {
    const frames = [];
    for (let n = 1; n <= RUN.length; n += 1) frames.push(aiSdkTrace(msg(RUN.slice(0, n)), { status: n < RUN.length ? "streaming" : "ready" }));
    // A tool part is updated in place as its state moves: the same key in each state.
    const live = ["input-streaming", "input-available", "output-available"].map((state) => aiSdkTrace(msg([...RUN.slice(0, 2), { ...RUN[2], state, output: state === "output-available" ? RUN[2].output : undefined }]), { status: "streaming" }));
    assert.deepEqual(live.map((v) => v.steps[1].key), ["tool:c1", "tool:c1", "tool:c1"]);
    assert.deepEqual(live.map((v) => v.steps[1].props.state), ["running", "running", "success"]);
    const seen = new Map();
    frames.forEach((view, frame) => view.steps.forEach((step, i) => {
      if (!seen.has(i)) seen.set(i, step.key);
      assert.equal(step.key, seen.get(i), `frame ${frame}, row ${i}`);
    }));
    assert.equal(new Set(frames.at(-1).steps.map((s) => s.key)).size, frames.at(-1).steps.length, "keys are unique");
  });
});

// ---- The render

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const open = async (body, options = {}) => {
  const { page, errors } = await fixturePage(browser, body, { viewport: { width: 900, height: 900 }, ...options });
  await settle(page);
  page.errors = errors;
  return page;
};

const STREAMED = `
import { AiSdkTrace } from "./dist/ai-sdk.js";
const RUN = ${JSON.stringify(RUN)};
function App() {
  const [n, setN] = React.useState(1);
  window.next = (to) => setN(to);
  const done = n >= RUN.length;
  return <div style={{ padding: 24, width: 600 }}>
    <AiSdkTrace label="Checkout agent’s steps" message={{ id: "m1", role: "assistant", parts: RUN.slice(0, n) }} status={done ? "ready" : "streaming"} />
    <div id="empty"><AiSdkTrace label="Nothing" message={{ id: "m2", role: "assistant", parts: [{ type: "text", text: "Hi." }] }} /></div>
  </div>;
}
createRoot(document.getElementById("root")).render(<App />);`;

describe("AiSdkTrace", () => {
  test("draws the turn from a streamed message, keeps each row's element as parts arrive, and folds when it passes", async () => {
    const page = await open(STREAMED);
    const rows = () => page.evaluate(() => [...document.querySelectorAll(".basalt-trace-head .basalt-trace-list[data-root] > .basalt-trace-step")].map((li) => ({ state: li.dataset.state, form: li.dataset.form })));
    assert.equal(await page.locator(".basalt-trace").count(), 0, "a step-start alone draws no trace");
    await page.evaluate(() => window.next(2));
    await settle(page);
    assert.equal(await page.locator(".basalt-trace-head").getAttribute("data-state"), "running");
    assert.deepEqual(await rows(), [{ state: "success", form: "fold" }]);
    await page.evaluate(() => { window.first = document.querySelector(".basalt-trace-list[data-root] > .basalt-trace-step"); });
    for (let n = 3; n <= 9; n += 1) { await page.evaluate((to) => window.next(to), n); await settle(page); }
    assert.equal(await page.evaluate(() => document.querySelector(".basalt-trace-list[data-root] > .basalt-trace-step") === window.first), true, "the first row is the same element");
    assert.deepEqual((await rows()).map((r) => r.state), ["success", "success", "failed", "success", "success"]);
    assert.equal(await page.locator(".basalt-trace-head").getAttribute("data-state"), "running", "between steps, before the answer");
    await page.evaluate((to) => window.next(to), 14);
    await settle(page);
    assert.equal(await page.locator(".basalt-trace-head").getAttribute("data-state"), "success");
    assert.match(await page.locator(".basalt-trace-head > .basalt-disclosure > .basalt-disclosure-row").textContent(), /5 steps, 1 failed/);
    assert.equal(await page.locator(".basalt-trace-head > .basalt-disclosure > .basalt-disclosure-row").getAttribute("aria-expanded"), "false", "the turn folds when it passes");
    assert.equal(await page.locator("#empty").innerHTML(), "", "a message with no step draws nothing");
    assert.deepEqual(page.errors, []);
  });

  test("the subpath stays outside the root index", async () => {
    const root = await import(pathToFileURL(path.join(pkg, "dist", "index.js")).href);
    assert.equal("AiSdkTrace" in root, false);
    assert.equal("aiSdkTrace" in root, false);
  });
});
