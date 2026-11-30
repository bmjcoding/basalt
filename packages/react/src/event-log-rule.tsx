import * as React from "react";

import { join } from "./utils";

// ---- A day rule (DECISIONS 162): a module of its own, so a root `TraceList` can hold one without loading the event log (the event-trace decision,
// section 4). `event-log.tsx` re-exports it. Nothing here runs at import.

export interface EventLogRuleProps extends Omit<React.ComponentProps<"li">, "children"> {
  /** A day ("Nov 17") or where new events begin ("New since you left"). */
  children: string;
}

/** A labelled rule: a hairline either side of a 12px tertiary word. Not focusable, and no line of its own to read. */
export function EventLogRule({ children, className, ...props }: EventLogRuleProps) {
  return <li {...props} className={join("basalt-event-rule", className)}><span aria-hidden="true" className="basalt-event-rule-line" /><span className="basalt-event-rule-word">{children}</span><span aria-hidden="true" className="basalt-event-rule-line" /></li>;
}
