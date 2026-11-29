import { GlobeIcon } from "@phosphor-icons/react/dist/csr/Globe";

import type { IconComponent } from "./types";

// A trace step's kind (the agent-trace decision, section 6): fetched from the web. Phosphor Bold Globe at 16 in a passed step's seat, secondary, never Fill. Its own module,
// so an app that draws one kind loads one glyph.

/** Fetched from the web: give it to a `TraceStep`'s `icon`. */
export const TraceKindWeb: IconComponent = GlobeIcon;
