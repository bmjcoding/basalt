import * as React from "react";

import { Select } from "./choice";
import type { PaletteOption } from "./palette-bootstrap";

// The palette choice for five or more palettes (cimip-gaps-3 T9): a Select named "Palette", loaded on demand, only when the count is five or more, so a
// footer's two-to-four form never carries Base UI's select (the decider's note on 152 KB). Built on its own with the Select inlined (build.mjs), so it reads
// nothing from a context of the main build: the control hands it the palette, the options and the setter.

export interface PaletteSelectProps {
  name: string;
  describedBy?: string;
  palette: string;
  palettes: readonly PaletteOption[];
  source: string;
  setPalette: (id: string) => void;
}

export default function PaletteSelect({ name, describedBy, palette, palettes, source, setPalette }: PaletteSelectProps): React.JSX.Element {
  const changed = React.useRef(false);
  return (
    <Select
      aria-label={name}
      aria-describedby={describedBy}
      options={palettes.map((option) => ({ value: option.id, label: option.label }))}
      value={palette}
      onValueChange={(value) => { if (value) { changed.current = true; setPalette(value); } }}
      onOpenChange={(open, details) => {
        if (open) { changed.current = false; return; }
        // A press on an item closes the popup whichever item it is: on the one already shown it saves a palette a link opened (the decider's answer 3).
        if (details.reason === "item-press" && !changed.current && source === "url") setPalette(palette);
      }}
    />
  );
}
