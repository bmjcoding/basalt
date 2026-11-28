import * as React from "react";

import type { PaletteSelectProps } from "./palette-select";
import { FieldGroupContext } from "./field-group";
import { useFieldsetDisabled } from "./fieldset-context";
import { ModalDepth, SurfaceLevelContext } from "./layers";
import { usePalette } from "./palette";
import { Pill } from "./pill";
import { join } from "./utils";

// The palette's two controls (cimip-gaps-3 T9, DECISIONS 403). Both read `usePalette`. While the palette came from a link, one tertiary line says so
// and that choosing one saves it; choosing the palette already shown saves it too, so both handle the press on the checked item themselves (a radio
// does not report a second choice of its checked value). No colour dots: the word and the live change say it.

/** The words, for translation. Basalt ships no word for a palette: each palette's word is its `label` in the config. */
export interface PaletteWords {
  /** The group's name and its visible label. Default "Palette". */
  label?: string;
  /** The line shown while the palette came from a link. Default "From the link you opened. Choose one to save it." */
  fromLink?: string;
}

export const wordsOf = (words?: PaletteWords) => ({ label: "Palette", fromLink: "From the link you opened. Choose one to save it.", ...words });

export interface PaletteChoiceControlProps extends Omit<React.ComponentProps<"div">, "children" | "onChange"> {
  words?: PaletteWords;
}

/**
 * The palette choice for a footer or a settings row: `ThemeChoiceControl`'s contract word for word. Two to four palettes are words in the segmented
 * control's drawing with radio semantics (one tab stop, the arrows move and choose, Home and End), the chosen word at 600 with its width reserved, on the
 * sliding pill, right in the first frame from the root's `data-palette`. Five or more are a `Select` labelled "Palette", by count and never by viewport.
 */
export function PaletteChoiceControl({ words, className, ...props }: PaletteChoiceControlProps): React.JSX.Element {
  const text = wordsOf(words);
  const { palette, palettes, source, setPalette, ready } = usePalette();
  // Handed to the five-or-more form, which is built on its own and reads no context of the main build.
  const depth = React.useContext(ModalDepth);
  const level = React.useContext(SurfaceLevelContext);
  // And the enclosing Field's and Fieldset's state, which reach the eager controls through Base UI's field and not this form's own copy of it.
  const field = React.useContext(FieldGroupContext);
  const fieldsetDisabled = useFieldsetDisabled();
  // Disabled by its Field or Fieldset: no stop, no choice by key or press, nothing saved (fix pass 4).
  const off = Boolean(field?.disabled) || fieldsetDisabled;
  const label = React.useId();
  const note = React.useId();
  const group = React.useRef<HTMLDivElement>(null);
  const fromLink = source === "url";
  const line = fromLink ? <p id={note} className="basalt-palette-choice-note">{text.fromLink}</p> : null;

  if (palettes.length >= 5) {
    // Five or more: a Select named "Palette", by count and never by viewport, loaded on demand. While it loads the trigger's room is held with nothing drawn
    // in it, so nothing under it moves; a streamed server render resolves it and sends the trigger. Until hydration it shows the server's palette.
    const PaletteSelect = loadSelect();
    return (
      <div {...props} className={join("basalt-palette-choice", className)}>
        <span className="basalt-palette-choice-label" aria-hidden="true">{text.label}</span>
        <React.Suspense fallback={<span className="basalt-palette-choice-pending" />}>
          <PaletteSelect
            name={text.label}
            labelledBy={field?.labelId}
            describedBy={join(field?.descriptionId, field?.errorId, fromLink ? note : undefined) || undefined}
            disabled={off}
            required={Boolean(field?.required)}
            invalid={Boolean(field?.invalid)}
            palette={palette}
            palettes={palettes}
            source={source}
            setPalette={setPalette}
            depth={depth}
            level={level}
          />
        </React.Suspense>
        {line}
      </div>
    );
  }

  const ids = palettes.map((option) => option.id);
  const move = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (off) return;
    const keys: Record<string, number> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    const at = ids.indexOf(palette);
    let next = -1;
    if (event.key in keys) {
      const rtl = group.current ? getComputedStyle(group.current).direction === "rtl" : false;
      const step = keys[event.key]! * (rtl && (event.key === "ArrowRight" || event.key === "ArrowLeft") ? -1 : 1);
      next = (at + step + ids.length) % ids.length;
    } else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = ids.length - 1;
    if (next < 0) return;
    event.preventDefault();
    const value = ids[next]!;
    setPalette(value);
    group.current?.querySelector<HTMLElement>(`[data-value="${value}"]`)?.focus();
  };
  return (
    <div {...props} className={join("basalt-palette-choice", className)}>
      <span id={label} className="basalt-palette-choice-label">{text.label}</span>
      <div ref={group} role="radiogroup" aria-disabled={off || undefined} aria-labelledby={label} aria-describedby={fromLink ? note : undefined} onKeyDown={move} className="basalt-segmented">
        <Pill />
        {palettes.map((option) => {
          const checked = palette === option.id;
          return (
            <button
              key={option.id}
              type="button"
              role="radio"
              aria-checked={checked}
              tabIndex={checked ? 0 : -1}
              disabled={off}
              data-disabled={off ? "" : undefined}
              data-value={option.id}
              data-pressed={ready && checked ? "" : undefined}
              className="basalt-segment"
              // A click, Space or Enter: the checked word saves a palette a link opened.
              onClick={() => { if (!off) setPalette(option.id); }}
            >
              <span className="basalt-palette-choice-word" data-label={option.label}>{option.label}</span>
            </button>
          );
        })}
      </div>
      {line}
    </div>
  );
}

// The five-or-more form, made lazily on first use (never when a module loads).
let lazySelect: React.LazyExoticComponent<React.ComponentType<PaletteSelectProps>> | undefined;
const loadSelect = () => (lazySelect ??= React.lazy(() => import("./palette-select")));
