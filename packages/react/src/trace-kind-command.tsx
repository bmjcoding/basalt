import { TerminalWindowIcon } from "@phosphor-icons/react/dist/csr/TerminalWindow";

import type { IconComponent } from "./types";

// A trace step's kind (the agent-trace decision, section 6): ran a command (Basalt's panel glyph already). Phosphor Bold TerminalWindow at 16 in a passed step's seat, secondary, never Fill. Its own module,
// so an app that draws one kind loads one glyph.

/** Ran a command: give it to a `TraceStep`'s `icon`. */
export const TraceKindCommand: IconComponent = TerminalWindowIcon;
