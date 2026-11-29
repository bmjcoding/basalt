import * as React from "react";

// ---- Inside a trace (the agent-trace decision, sections 9 and 13) ----
// Set by `Trace` and `TraceList` for everything they hold. A `Terminal` reads it: inside a trace its window is a named region whatever its `status`,
// never a `log`, because the thread's one `RunAnnouncer` is the agent's voice and a live tool must not open a second channel. It changes a role only,
// never a pixel. A module of its own, so `Terminal` never imports the trace. Nothing here runs at import.

/** True inside a `Trace` or a `TraceList`. Not exported from the package. */
export const InTrace = /* @__PURE__ */ React.createContext(false);
