// The confirmation ink's phase (DECISIONS 468): the check that lands when the reader's own action finishes takes the confirmation ink as it lands, then
// goes back to its own ink. One hook for the two readers that draw it, a button's done seat and a file row's Sent mark. The stylesheet does the painting:
// the reader carries `data-confirm` (or `data-confirming`) "in" while lit and "out" while its ink settles, and the colour's transition exists only while
// the attribute does, so a hover's ink change never lags the words beside it.
import { durationSlow } from "@srasyndicate/basalt-tokens/durations";
import * as React from "react";

import { glyphOf } from "./control-seat";
import type { IconComponent } from "./types";

export type ConfirmPhase = "in" | "out";

/**
 * Whether a done glyph is the core check, decided by the glyph's name on the prop, before the icon set's lookup, so a set that replaces the check keeps the
 * ink. Any other done glyph (a refusal's close, an app's own) keeps the control's ink.
 */
export const isConfirmCheck = (icon: IconComponent | undefined) => Boolean(icon && glyphOf(icon)?.name === "check");

/**
 * The phase for a reader: "in" while `on`; when `on` ends, "out" for `duration-slow` (the ink easing back) and then nothing, or nothing at once when
 * `fades` is false (a check that became a close: a close never fades out of blue).
 */
export function useConfirmPhase(on: boolean, fades = true): ConfirmPhase | undefined {
  const [phase, setPhase] = React.useState<ConfirmPhase | undefined>(on ? "in" : undefined);
  const [was, setWas] = React.useState(on);
  let shown = phase;
  if (was !== on) {
    // Seen while rendering, so the attribute and the glyph change in one commit and the transition starts with the glyph.
    shown = on ? "in" : fades && phase === "in" ? "out" : undefined;
    setWas(on);
    setPhase(shown);
  }
  React.useEffect(() => {
    if (phase !== "out") return undefined;
    const t = setTimeout(() => setPhase((now) => (now === "out" ? undefined : now)), durationSlow);
    return () => clearTimeout(t);
  }, [phase]);
  return shown;
}
