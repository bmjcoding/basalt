import { BrainIcon } from "@phosphor-icons/react/dist/csr/Brain";

import type { IconComponent } from "./types";

// A trace step's kind (the agent-trace decision, section 6): thought (reasoning). Phosphor Bold Brain at 16 in a passed step's seat, secondary, never Fill. Its own module,
// so an app that draws one kind loads one glyph.

/** Thought: give it to a `TraceStep`'s `icon`. */
export const TraceKindThought: IconComponent = BrainIcon;
