import { TreeStructureIcon } from "@phosphor-icons/react/dist/csr/TreeStructure";

import type { IconComponent } from "./types";

// A trace step's kind (the agent-trace decision, section 6): ran a sub-task. Phosphor Bold TreeStructure at 16 in a passed step's seat, secondary, never Fill. Its own module,
// so an app that draws one kind loads one glyph.

/** Ran a sub-task: give it to a `TraceStep`'s `icon`. */
export const TraceKindSubtask: IconComponent = TreeStructureIcon;
