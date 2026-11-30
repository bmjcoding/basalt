// The README's AI SDK example (DECISIONS 491), type-checked with the package (tsconfig.check.json includes test/**/*.tsx): SDK-shaped literals, `as const`
// included, assign to Basalt's own message type with no cast. Imported by no page. Synthetic data only.
import * as React from "react";

import { AiSdkTrace, aiSdkTrace } from "../src/ai-sdk";
import type { AiSdkChatStatus, AiSdkUIMessage } from "../src/ai-sdk";
import { StreamBlock, StreamMessage } from "../src/index";

// A synthetic message, as useChat holds it mid-turn.
const message = {
  id: "m7",
  role: "assistant",
  parts: [
    { type: "step-start" },
    { type: "reasoning", text: "Checkout errors rose at 14:02. Check the deploys first.", state: "done" },
    { type: "tool-searchDeploys", toolCallId: "c1", state: "output-available", input: { service: "checkout" }, output: [{ id: 41 }, { id: 42 }] },
    { type: "tool-queryErrorRate", toolCallId: "c2", state: "input-available", input: { since: "14:00" } },
  ],
} as const;

export function Turn({ status }: { status: AiSdkChatStatus }) {
  const { text } = aiSdkTrace(message, { status });
  return (
    <StreamMessage author="Checkout agent" time="2:41 PM" dateTime="2026-11-29T14:41">
      <AiSdkTrace
        label="Checkout agent’s steps"
        message={message}
        status={status}
        options={{
          kinds: { searchDeploys: "search", queryErrorRate: "search" },
          result: (call) => (call.name === "searchDeploys" && Array.isArray(call.output) ? `${call.output.length} deploys` : undefined),
        }}
      />
      {text ? <StreamBlock>{text}</StreamBlock> : null}
    </StreamMessage>
  );
}

// A list of messages, as useChat returns them, each its own trace.
export function Thread({ messages, status }: { messages: AiSdkUIMessage[]; status: AiSdkChatStatus }) {
  return (
    <>
      {messages.filter((m) => m.role === "assistant").map((m, i, all) => (
        <AiSdkTrace key={m.id} label="Agent’s steps" message={m} status={i === all.length - 1 ? status : undefined} />
      ))}
    </>
  );
}

export const used = React.createElement(Turn, { status: "streaming" });
