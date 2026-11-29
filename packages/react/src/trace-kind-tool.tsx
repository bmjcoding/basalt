import { WrenchIcon } from "@phosphor-icons/react/dist/csr/Wrench";

import type { IconComponent } from "./types";

// A trace step's kind (the agent-trace decision, section 6): called another tool. Phosphor Bold Wrench at 16 in a passed step's seat, secondary, never Fill. Its own module,
// so an app that draws one kind loads one glyph.

/** Called another tool: give it to a `TraceStep`'s `icon`. */
export const TraceKindTool: IconComponent = WrenchIcon;
