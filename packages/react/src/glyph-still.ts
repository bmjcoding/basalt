import * as React from "react";

// ---- A glyph seat whose change lands at once ----
// Read by the glyph engine (glyph-flight.tsx, loaded on demand): a glyph that changes inside it swaps, with no morph and no crossfade. Set by the agent
// trace round the row of a fold the run moved under the hold (`data-loops="held"`: every self-open and self-close lands at once), and reset for the detail
// under it. The engine is built as its own file with its own copy of what it imports (build.mjs), so the context is one object kept on a registered symbol
// and made by the first reader: both copies of this module find the same context. Not exported from the package; nothing here runs at import.

type Store = { [key: symbol]: React.Context<boolean> | undefined };

/** The one `GlyphStill` context, shared by every copy of this module. */
export function glyphStill(): React.Context<boolean> {
  const store = globalThis as unknown as Store;
  const key = Symbol.for("@srasyndicate/basalt/glyph-still");
  return (store[key] ??= React.createContext(false));
}
