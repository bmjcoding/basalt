import { FileIcon } from "@phosphor-icons/react/dist/csr/File";

import { useIcon } from "./icon-set";
import type { IconGlyphProps } from "./types";

// A trace step's kind (the agent-trace decision, section 6): read a file. Phosphor Bold File, the glyph Basalt's file rows draw (one noun, one glyph), at 16
// in a passed step's seat. It draws through the `file` slot here, in its own module, so an `IconProvider` that replaces the file rows' glyph replaces this one
// too; `TraceStep` never checks an icon's identity and imports no kind.

/** Read a file: give it to a `TraceStep`'s `icon`. */
export function TraceKindRead(props: IconGlyphProps) {
  const Drawn = useIcon(FileIcon, "file");
  return <Drawn {...props} />;
}
