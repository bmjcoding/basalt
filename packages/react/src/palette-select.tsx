import * as React from "react";

import { Select } from "./choice";
import { inPopupLevel, ModalDepth } from "./layers";
import type { SurfaceLevel } from "./layers";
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
  /** The opener's modal depth and surface level, handed across the lazy boundary: this module's own copies of those contexts see none. */
  depth: number;
  level: SurfaceLevel;
  /**
   * The enclosing `Field`'s and `Fieldset`'s state, handed across the same boundary: this module's copy of Base UI's field sees no field. Disabled, the
   * trigger is out of the tab order and nothing saves; required and invalid are said on the trigger; inside a field, the field's label names it.
   */
  disabled: boolean;
  required: boolean;
  invalid: boolean;
  labelledBy?: string;
}

export default function PaletteSelect({ name, describedBy, palette, palettes, source, setPalette: save, depth, level, disabled, required, invalid, labelledBy }: PaletteSelectProps): React.JSX.Element {
  const changed = React.useRef(false);
  const setPalette = (id: string) => { if (!disabled) save(id); };
  // A Select in a dialog sits above it (its depth) at its opener's level plus one, as the eager one does.
  return (
    <ModalDepth.Provider value={depth}>{inPopupLevel(level, (
    <Select
      aria-label={labelledBy ? undefined : name}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      aria-invalid={invalid || undefined}
      disabled={disabled}
      required={required || undefined}
      options={palettes.map((option) => ({ value: option.id, label: option.label }))}
      value={palette}
      onValueChange={(value) => { if (value) { changed.current = true; setPalette(value); } }}
      onOpenChange={(open, details) => {
        if (open) { changed.current = false; return; }
        // A press on an item closes the popup whichever item it is: on the one already shown it saves a palette a link opened (the decider's answer 3).
        if (details.reason === "item-press" && !changed.current && source === "url") setPalette(palette);
      }}
    />
    ))}</ModalDepth.Provider>
  );
}
