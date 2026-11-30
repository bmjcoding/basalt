import { DirectionProvider } from "@base-ui/react/direction-provider";
import * as React from "react";

import { Button } from "./button";
import { Tooltip } from "./display";
import { Callout, Popover, PopoverContent, PopoverTitle, PopoverTrigger } from "./feedback";
import { StatusLine } from "./filter-result";
import { Slider } from "./forms";
import { CheckGlyph } from "./glyphs/check";
import { Icon } from "./icon";
import { ModalDepth, ModalHost, SurfaceLevelContext, usePanelLevel } from "./layers";
import type { SurfaceLevel } from "./layers";
import { Messenger } from "./messenger";
import { isNeutralTint, NEUTRAL_TINT } from "./message-tint";
import type { MessageTint, MessageTintChoice, MessageTintEngine, MessageTintPresetId } from "./message-tint";
import type { MessageTintWords } from "./message-tint-picker";
import { Sheet, SheetBody, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "./overlays";

// The bubble colors setting's popup (chat round, PR 4): the trigger's tooltip, the popover from 720 and the bottom sheet under it, and what they hold, loaded
// when a `MessageTintPicker` mounts (message-tint-picker.tsx), so a page that places the trigger carries no popup, no slider and no positioning up front.
// Built on its own (build.mjs, as the date popup is) with Basalt's own code and Base UI inlined (since the tests-resume run of 29 Nov: left external, its Base UI
// was shared into every root import's chunks). Basalt's contexts it needs from the page (the opener's level, the modal depth and host) are read by the picker and handed in; the palette
// scope, the icon set and the tooltip host are global already. Nothing runs when this module loads.

export interface TintPopupProps {
  /** The picker's trigger (a ghost settings IconButton), rendered as the tooltip's and the popup's trigger, so focus returns to it. */
  trigger: React.ReactElement;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Under 720: the sheet. */
  narrow: boolean;
  /** The level the trigger sits on, from the page. */
  surface: SurfaceLevel;
  depth: number;
  host: React.RefObject<HTMLElement | null> | null;
  /** The engine, once loaded; the popup opens only with it. */
  engine: MessageTintEngine | null;
  choice: MessageTintChoice;
  onChoiceChange: (choice: MessageTintChoice) => void;
  words: MessageTintWords;
  /** The trigger's reading direction and language, read when it opens: the portalled popup keeps them, so its rows, arrows, sliders and scale follow the
   *  trigger's subtree (as the date popup's do). */
  dir?: "ltr" | "rtl";
  lang?: string;
}

export default function TintPopup({ trigger, open, onOpenChange, narrow, surface, depth, host, engine, choice, onChoiceChange, words, dir, lang }: TintPopupProps) {
  const body = engine ? <TintBody engine={engine} choice={choice} onChoiceChange={onChoiceChange} words={words} sheet={narrow} /> : null;
  const shown = open && Boolean(engine);
  // First focus on opening: the presets' one tab stop (the chosen preset, or the first), found in this popup alone.
  const popup = React.useRef<HTMLDivElement | null>(null);
  const firstFocus = React.useCallback(() => popup.current?.querySelector<HTMLElement>('.basalt-tint-presets [role="radio"][tabindex="0"]') ?? true, []);
  // Base UI reads direction from its own provider, not the DOM: the sliders measure a press and turn the horizontal arrows by it, so the trigger's direction
  // is given to it here too (as Toolbar does), and the mirrored hue scale and its input agree (Astra's red team of #206).
  return (
    <DirectionProvider direction={dir ?? "ltr"}>
    <ModalDepth.Provider value={depth}>
      <ModalHost.Provider value={host}>
        <SurfaceLevelContext.Provider value={surface}>
          {narrow ? (
            <Sheet open={shown} onOpenChange={onOpenChange}>
              {/* The trigger's tooltip stays closed while the setting is open. */}
              <Tooltip content={words.title} disabled={shown}><SheetTrigger render={trigger} /></Tooltip>
              <SheetContent side="bottom" ref={popup} dir={dir} lang={lang} className="basalt-tint-sheet" initialFocus={firstFocus}>
                <SheetHeader closeLabel={words.close}>
                  <div className="basalt-tint-head">
                    <SheetTitle>{words.title}</SheetTitle>
                    <ResetButton choice={choice} onChoiceChange={onChoiceChange} words={words} />
                  </div>
                </SheetHeader>
                <SheetBody className="basalt-tint-sheet-body">{body}</SheetBody>
              </SheetContent>
            </Sheet>
          ) : (
            <Popover open={shown} onOpenChange={onOpenChange}>
              <Tooltip content={words.title} disabled={shown}><PopoverTrigger render={trigger} /></Tooltip>
              <PopoverContent side="bottom" align="end" ref={popup} dir={dir} lang={lang} className="basalt-tint-popover" initialFocus={firstFocus}>
                <div className="basalt-tint-head">
                  <PopoverTitle className="basalt-tint-title">{words.title}</PopoverTitle>
                  <ResetButton choice={choice} onChoiceChange={onChoiceChange} words={words} />
                </div>
                {body}
              </PopoverContent>
            </Popover>
          )}
        </SurfaceLevelContext.Provider>
      </ModalHost.Provider>
    </ModalDepth.Provider>
    </DirectionProvider>
  );
}

/** A number for the last seat's words, never rounded up past what it is: 4.47 is "4.4", so a failing pair never reads as passing. */
const tenth = (ratio: number) => (Math.floor(ratio * 10) / 10).toFixed(1);

/** What the engine did, in words: a correction that cleared a text pair (the worst text pair across both themes, as chosen and as shown), then a status
 *  advisory, or nothing. */
function said(result: MessageTint | null, words: MessageTintWords): string[] {
  if (!result) return [];
  const out: string[] = [];
  // Only a correction that cleared a text pair (floor 4.5) is announced (the decider's ruling 2 on #206): a lift for a 3:1 mark (the success dot on your
  // arrived fill) is the curve's own fit, kept in `corrected` and not said. The words quote the worst text pair across both themes.
  let worst: { direction: "darker" | "lighter"; chosen: number; shown: number } | null = null;
  for (const c of result.corrected) {
    for (const p of c.pairs) {
      if (p.floor < 4.5 || p.chosen >= p.floor) continue;
      if (!worst || p.chosen < worst.chosen) worst = { direction: c.direction, chosen: p.chosen, shown: p.shown };
    }
  }
  if (worst) out.push(words.corrected(worst.direction, tenth(worst.chosen), tenth(worst.shown)));
  const order = ["status-danger", "status-warning", "status-success"] as const;
  const near = order.find((status) => result.advisories.some((a) => a.status === status));
  if (near) out.push(words.advisory(near.slice(7) as "danger" | "warning" | "success"));
  return out;
}

/** Reset: mounted always, `aria-disabled` on Neutral so a focus on it stays (the multi-select filter's Clear rule). */
function ResetButton({ choice, onChoiceChange, words }: { choice: MessageTintChoice; onChoiceChange: (choice: MessageTintChoice) => void; words: MessageTintWords }) {
  const neutral = isNeutralTint(choice);
  return <Button variant="ghost" size="xs" className="basalt-tint-reset" disabled={neutral} focusableWhenDisabled onClick={() => onChoiceChange(NEUTRAL_TINT)}>{words.reset}</Button>;
}

function TintBody({ engine, choice, onChoiceChange, words, sheet }: { engine: MessageTintEngine; choice: MessageTintChoice; onChoiceChange: (choice: MessageTintChoice) => void; words: MessageTintWords; sheet: boolean }) {
  const presets = React.useMemo(() => engine.messageTintPresets(), [engine]);
  const results = React.useMemo(() => new Map(presets.map((p) => [p.id, engine.messageTint({ preset: p.id })])), [engine, presets]);
  const result = React.useMemo(() => {
    try { return engine.isMessageTintChoice(choice) ? engine.messageTint(choice) : null; } catch { return null; }
  }, [engine, choice]);
  const strip = React.useMemo(() => engine.messageTintStrip(), [engine]);
  // The sliders show the choice: a preset's own hue and strength, a custom one's, and on Neutral the last hue a reader had (Cobalt's to start).
  const chosenPreset = "preset" in choice ? presets.find((p) => p.id === choice.preset) : undefined;
  // The last hue is kept after each render that shows a tint, never written during render.
  const [lastHue, setLastHue] = React.useState(264);
  const hue = chosenPreset ? (chosenPreset.id === "neutral" ? lastHue : chosenPreset.hue) : (choice as { hue: number }).hue;
  const strength = chosenPreset ? chosenPreset.strength : (choice as { strength: number }).strength;
  const neutral = isNeutralTint(choice);
  React.useEffect(() => { if (!neutral) setLastHue(hue); }, [neutral, hue]);
  const name = chosenPreset ? words.name(chosenPreset.id) : words.name("custom");
  const lines = said(result && result.ok ? result : null, words);
  return (
    <div className="basalt-tint" data-sheet={sheet ? "" : undefined}>
      <TintPreview result={result && result.ok ? result : null} words={words} name={name} />
      <div className="basalt-tint-section">
        <PresetGroup presets={presets} results={results} engine={engine} chosen={chosenPreset?.id ?? null} onChoose={(id) => onChoiceChange({ preset: id })} words={words} />
      </div>
      <div className="basalt-tint-section basalt-tint-custom">
        <span className="basalt-tint-label" aria-hidden="true">{words.custom}</span>
        <div className="basalt-tint-slider">
          <Slider
            label={words.hue}
            min={0}
            max={360}
            step={1}
            value={hue}
            format={{ style: "unit", unit: "degree", unitDisplay: "narrow", maximumFractionDigits: 0 }}
            // Moving Hue from Neutral lands on a quiet tint, Slate's and Stone's strength (the decision's B12; the prototype jumped to 60).
            onValueChange={(value) => onChoiceChange({ hue: value as number, strength: strength === 0 ? 30 : strength })}
          />
          <span className="basalt-tint-strip" aria-hidden="true" style={{ backgroundImage: `linear-gradient(to right, ${strip.map((s) => `light-dark(${s.light}, ${s.dark})`).join(", ")})` }} />
        </div>
        <div className="basalt-tint-slider">
          <Slider
            label={words.strength}
            min={0}
            max={100}
            step={5}
            value={strength}
            format={{ style: "unit", unit: "percent", maximumFractionDigits: 0 }}
            onValueChange={(value) => onChoiceChange((value as number) === 0 ? NEUTRAL_TINT : { hue, strength: value as number })}
          />
        </div>
      </div>
      {/* The last seat: what the engine did. With nothing to say it takes no room, and it is last so it can come and go without moving anything above it. */}
      {lines.length ? <Callout status="warning" className="basalt-tint-said" title={lines[0]}>{lines[1] ? lines[1] : null}</Callout> : null}
      <StatusLine delay={600}>{lines.join(" ")}</StatusLine>
    </div>
  );
}

/** The preview: a theirs and a yours bubble, real `sm` bubbles on the popup's own ground (no box round them), then "Theirs · Yours" and the choice's name. */
function TintPreview({ result, words, name }: { result: MessageTint | null; words: MessageTintWords; name: string }) {
  return (
    <div className="basalt-tint-preview">
      <Messenger size="sm" tint={result} aria-hidden="true" className="basalt-tint-thread">
        <PreviewBubble own={false}>{words.theirs}</PreviewBubble>
        <PreviewBubble own>{words.yours}<span className="basalt-tint-link">{words.yoursLink}</span>.</PreviewBubble>
      </Messenger>
      <div className="basalt-tint-caption">
        <span>{words.sides}</span>
        <span className="basalt-tint-name">{name}</span>
      </div>
    </div>
  );
}

/** A bubble as a `Message` draws it (its fill, rim, radius, padding and inks), with no avatar, sender row, foot or More: a sample, not a message. */
function PreviewBubble({ own, children }: { own: boolean; children: React.ReactNode }) {
  const level = usePanelLevel();
  return (
    <li className="basalt-message" data-own={own ? "" : undefined}>
      <div className="basalt-message-row">
        <div className="basalt-message-track">
          <div className="basalt-message-bubble" data-level={level}><div className="basalt-message-text">{children}</div></div>
        </div>
      </div>
    </li>
  );
}

/**
 * The presets: one radio group, two columns, one tab stop (the chosen preset, or the first when the choice is custom), the arrows moving by direction (left
 * and right mirrored right to left), Home and End. Each is the hairline at rest and chosen; chosen is the plate, primary ink, the name at 600 (its width
 * reserved) and the core check in a seat every preset keeps. The swatch is two squares, theirs then yours.
 */
function PresetGroup({ presets, results, engine, chosen, onChoose, words }: { presets: readonly { id: MessageTintPresetId }[]; results: Map<MessageTintPresetId, MessageTint>; engine: MessageTintEngine; chosen: MessageTintPresetId | null; onChoose: (id: MessageTintPresetId) => void; words: MessageTintWords }) {
  const labelId = React.useId();
  const refs = React.useRef<(HTMLButtonElement | null)[]>([]);
  const stop = chosen ? presets.findIndex((p) => p.id === chosen) : 0;
  const move = (from: number, event: React.KeyboardEvent<HTMLButtonElement>) => {
    const rtl = getComputedStyle(event.currentTarget).direction === "rtl";
    const n = presets.length;
    const step = { ArrowDown: 1, ArrowUp: -1, ArrowRight: rtl ? -1 : 1, ArrowLeft: rtl ? 1 : -1 }[event.key];
    const to = event.key === "Home" ? 0 : event.key === "End" ? n - 1 : step !== undefined ? (from + step + n) % n : -1;
    if (to < 0) return;
    event.preventDefault();
    onChoose(presets[to]!.id);
    refs.current[to]?.focus();
  };
  return (
    <>
      <span id={labelId} className="basalt-tint-label">{words.presets}</span>
      <div role="radiogroup" aria-labelledby={labelId} className="basalt-tint-presets">
        {presets.map((preset, index) => {
          const on = preset.id === chosen;
          const name = words.name(preset.id);
          return (
            <button
              key={preset.id}
              ref={(node) => { refs.current[index] = node; }}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={index === stop ? 0 : -1}
              data-chosen={on ? "" : undefined}
              className="basalt-tint-preset"
              onClick={() => onChoose(preset.id)}
              onKeyDown={(event) => move(index, event)}
            >
              <span className="basalt-tint-swatch" aria-hidden="true" style={engine.messageTintSwatchStyle(results.get(preset.id)) as React.CSSProperties}>
                <span data-side="theirs" />
                <span data-side="yours" />
              </span>
              <span className="basalt-tint-preset-name" data-label={name}>{name}</span>
              <span className="basalt-tint-check" aria-hidden="true">{on ? <Icon icon={CheckGlyph} size={16} /> : null}</span>
            </button>
          );
        })}
      </div>
    </>
  );
}
