// The message tint (chat round, PR 4; Fable's decision, section 2.9, final with its revisions after the final positions): a named colour role that tints
// the two bubble fills of a messenger thread, neutral by default. `messageTint(choice)` derives both themes from a preset or a hue and a strength on the
// prototype's curves, fits each colour into sRGB with T10's `fitChroma`, writes it as 8-bit hex, and proves the pair table on the hex that is painted;
// a pair under its floor steps the fill's lightness down (hue held, chroma refitted) until every pair passes, and a choice that cannot pass is `ok: false`
// and paints nothing. `messageTintStyle` (message-tint-style.js) is the only emitter. It is not an accent class and not a palette, and neither reads it.
//
// It imports the colour arithmetic (color.js) and Basalt's resolved colours (palette-base.js) only, never the palette verifier, so the chunk an app loads
// for it is small. Nothing runs at import beyond defining constants and functions.

import { contrast, deltaEok, fitChroma, fromHex, oklchToHex, over, toHex } from "./color.js";
import { graph as GRAPH, leaves as LEAVES } from "./palette-base.js";
import { markProved, messageTintStyle, messageTintSwatchStyle, MESSAGE_TINT_HOOKS } from "./message-tint-style.js";

export { messageTintStyle, messageTintSwatchStyle, MESSAGE_TINT_HOOKS };

/** The engine's version, for a stored result's provenance. */
export const MESSAGE_TINT_ENGINE = "basalt-message-tint 1 (chat PR 4)";

const THEMES = ["light", "dark"];
/** The lightness step of a correction: T10's. */
const STEP = 0.005;
/** A correction never goes under this lightness (a fill with light ink steps down to it)... */
const FLOOR_L = 0.24;
/** ...and a quiet fill in light, whose ink is dark, steps up no further than this, short of their fill (0.978). */
const CEILING_L = 0.95;
/** A correction aims this far over each floor. */
const AIM = 0.1;
/** Quiet tints end here; from the next strength a tint is filled. */
const QUIET_TOP = 45;

/** An input `messageTint` cannot take; `path` names it. */
export class MessageTintInputError extends Error {
  constructor(path, message) {
    super(`messageTint: ${path}: ${message}`);
    this.name = "MessageTintInputError";
    this.path = path;
  }
}

// ---- The presets: pinned (section 2.9). Slate and Stone are quiet tints on the curve; Cobalt, Pine and Plum are pinned fills. The strength of a pinned
// fill sets only their whisper and where the custom sliders start. Pine is at 165° (the decision): at 154° its light fill is 0.141 ΔEok from success. ----

const PRESET_LIST = [
  { id: "neutral", name: "Neutral", hue: 0, strength: 0 },
  { id: "cobalt", name: "Cobalt", hue: 264, strength: 75, pin: { dark: [0.45, 0.155], light: [0.47, 0.17] } },
  { id: "slate", name: "Slate", hue: 235, strength: 30 },
  // Stone is pinned in light where it passes as pinned (the decider's ruling 2 on #206): on the curve its light fill (#f0dfce) put success on its arrived fill
  // at 2.99:1; three steps lighter it is #f5e4d3 (3.13:1). Dark stays on the curve.
  { id: "stone", name: "Stone", hue: 68, strength: 30, pin: { light: [0.9277, 0.0293] } },
  { id: "pine", name: "Pine", hue: 165, strength: 65, pin: { dark: [0.4, 0.095], light: [0.4, 0.095] } },
  { id: "plum", name: "Plum", hue: 310, strength: 70, pin: { dark: [0.42, 0.115], light: [0.44, 0.125] } },
];

let presets;
/** The six presets, in the setting's order: `{ id, name, hue, strength }`, frozen. */
export function messageTintPresets() {
  presets ??= Object.freeze(PRESET_LIST.map(({ id, name, hue, strength }) => Object.freeze({ id, name, hue, strength })));
  return presets;
}

// ---- Basalt's own colours, as painted: each token resolved through its alias chain to its leaf, solid colours rounded to 8 bits ----

const statusOf = { "status-danger": true, "status-warning": true, "status-success": true };
// The resolved colours, made at the first measurement, never at import (AGENTS.md: no module-scope side effects; this module ships in React's dist).
let cache;
/** A token's colour in one theme, `[r, g, b, a]`: an opaque one as its 8-bit hex paints it, an alpha line at its alpha. */
function token(theme, name) {
  cache ??= { light: new Map(), dark: new Map() };
  const hit = cache[theme].get(name);
  if (hit) return hit;
  let leaf = name;
  const seen = new Set();
  while (GRAPH[theme][leaf] && !seen.has(leaf)) { seen.add(leaf); leaf = GRAPH[theme][leaf]; }
  const raw = statusOf[name] ? LEAVES[theme].statusHex[name] : LEAVES[theme][leaf];
  if (!raw) throw new Error(`messageTint: no colour for ${name} in ${theme}`);
  const c = raw[3] < 1 ? [...raw] : [...fromHex(toHex(raw))];
  cache[theme].set(name, c);
  return c;
}
const withAlpha = (c, a) => [c[0], c[1], c[2], a];
/** The selected wash (an arrived message): black at 7% in light, white at 9% in dark, as `state-selected`. */
const wash = (theme) => token(theme, "state-selected");
/** Selected text in a bubble (section 2.3 and T10 build answer 7; the decider's ruling 1 on #206): black at 60% in both themes on a filled tint, on the fill,
 *  the well and the arrived fill alike (at 24% it was the well's own colour, 1.22:1 to 1.44:1 from its grounds); elsewhere the bubble's band, black at 24%
 *  in light and white at 18% in dark (the stylesheet's `--_selection`). */
const BAND_FILLED = [0, 0, 0, 0.6];
const bubbleBand = (theme) => (theme === "light" ? token("light", "selection-fill") : [1, 1, 1, 0.18]);

// ---- Validation ----

const KEYS_PRESET = ["preset"];
const KEYS_CUSTOM = ["hue", "strength"];

/** The choice, checked and normalised (a custom choice at strength 0 is Neutral). Throws a `MessageTintInputError`. */
function normalise(choice) {
  if (!choice || typeof choice !== "object" || Array.isArray(choice)) throw new MessageTintInputError("choice", "is not an object");
  const keys = Object.keys(choice);
  if ("preset" in choice) {
    for (const key of keys) if (!KEYS_PRESET.includes(key)) throw new MessageTintInputError(key, "is not a key of a preset choice");
    const preset = PRESET_LIST.find((p) => p.id === choice.preset);
    if (!preset) throw new MessageTintInputError("preset", `is not one of ${PRESET_LIST.map((p) => p.id).join(", ")}`);
    return { choice: Object.freeze({ preset: preset.id }), preset };
  }
  for (const key of keys) if (!KEYS_CUSTOM.includes(key)) throw new MessageTintInputError(key, "is not a key of a custom choice (hue, strength)");
  const { hue, strength } = choice;
  if (typeof hue !== "number" || !Number.isFinite(hue) || hue < 0 || hue > 360) throw new MessageTintInputError("hue", "is not a number from 0 to 360");
  if (typeof strength !== "number" || !Number.isFinite(strength) || strength < 0 || strength > 100) throw new MessageTintInputError("strength", "is not a number from 0 to 100");
  return { choice: Object.freeze({ hue, strength }), preset: null };
}

/** True when `value` is a choice `messageTint` takes (a stored value read back, before it is used). */
export function isMessageTintChoice(value) {
  try { normalise(value); return true; } catch { return false; }
}

// ---- The curves (section 2.9; the prototype's) ----

const hex = (L, C, h) => oklchToHex([L, C, h]);

/** Theirs: a whisper of the hue at the level's own lightness. Its well a step deeper (the prototype's). */
function theirs(theme, hue, strength) {
  const s = strength / 100;
  const C = theme === "dark" ? Math.min(0.012, 0.014 * s) : Math.min(0.008, 0.01 * s);
  return { fill: hex(theme === "dark" ? 0.182 : 0.978, C, hue), well: hex(theme === "dark" ? 0.215 : 0.946, C * 1.1, hue) };
}

/** Yours, before any correction: `[L, C]` on the curve, or the preset's pin. */
function seedOf(theme, hue, strength, preset) {
  if (preset?.pin?.[theme]) return preset.pin[theme];
  if (strength <= QUIET_TOP) {
    const t = strength / QUIET_TOP;
    return theme === "dark" ? [0.285, 0.014 + 0.048 * t] : [0.922 - 0.014 * t, 0.008 + 0.032 * t];
  }
  const overMid = Math.max(0, (strength - 80) / 20);
  const sat = (strength - QUIET_TOP) / (100 - QUIET_TOP);
  const boost = Math.max(0, Math.cos(((hue - 110) * Math.PI) / 180)) * 0.11;
  return [(theme === "dark" ? 0.43 : 0.45) + overMid * (0.17 + boost), 0.09 + Math.min(1, sat) * 0.09];
}

/** Yours at a lightness: the fill, and what is derived from it, each one opaque hex (a filled tint), or Basalt's inks (a quiet one). */
function yours(theme, kind, L, C, hue) {
  const [l, c, h] = fitChroma([L, C, hue]);
  const fill = hex(l, c, h);
  const F = fromHex(fill);
  if (kind === "filled") {
    const ink = token(theme, "neutral-100");
    return {
      L: l, fill,
      ink: toHex(ink),
      muted: toHex(over(withAlpha(ink, 0.86), F)),
      line: toHex(over(withAlpha(ink, 0.64), F)),
      well: toHex(over(withAlpha(F, 0.76), [0, 0, 0, 1])),
    };
  }
  // A quiet tint keeps Basalt's inks and lines (no hook), and its well is the prototype's: a deeper whisper in dark, the raised surface in light.
  return { L: l, fill, ink: null, muted: null, line: null, well: theme === "dark" ? hex(0.215, c * 0.45, h) : toHex(token("light", "surface-raised")) };
}

// ---- The pair table (section 2.9), on the hex that is painted ----

/** Every pair of one theme: `{ row, subject, on, ratio, floor, pass }`. A row the stylesheet decides by measuring (the mark, the failed rim) is listed as chosen. */
function pairsOf(theme, kind, own, their) {
  const out = [];
  const add = (row, subject, on, fg, bg, floor) => {
    const ground = bg[3] < 1 ? over(bg, [0, 0, 0, 1]) : bg;
    const ink = fg[3] < 1 ? over(fg, ground) : fg;
    const ratio = contrast(ink, ground);
    out.push({ theme, row, subject, on, ratio, floor, pass: ratio >= floor });
  };
  const F = fromHex(own.fill);
  const W = fromHex(own.well);
  const T = fromHex(their.fill);
  const TW = fromHex(their.well);
  const arrived = (G) => over(wash(theme), G);
  const filled = kind === "filled";
  const ink = filled ? fromHex(own.ink) : token(theme, "text-primary");
  const muted = filled ? fromHex(own.muted) : token(theme, "text-secondary");
  const primary = token(theme, "text-primary");
  const secondary = token(theme, "text-secondary");
  const yoursGrounds = [["your fill", F], ["your well", W], ["your fill under the selected wash", arrived(F)]];
  const theirGrounds = [["their fill", T], ["their well", TW], ["their fill under the selected wash", arrived(T)]];
  // Inks, 4.5.
  for (const [on, G] of yoursGrounds) { add("inks", "your ink", on, ink, G, 4.5); add("inks", "your muted ink", on, muted, G, 4.5); }
  for (const [on, G] of theirGrounds) { add("inks", "text-primary", on, primary, G, 4.5); add("inks", "text-secondary", on, secondary, G, 4.5); }
  // Selected text, 4.5 for the ink on the band, 1.5 for the band from its ground (T10 build answer 7).
  const band = filled ? BAND_FILLED : bubbleBand(theme);
  const theirBand = bubbleBand(theme);
  // On a filled tint the band is black at 60% (the decider's ruling 1 on #206), gated at 1.5:1 from each ground as every band is.
  for (const [on, G] of yoursGrounds) {
    const B = over(band, G);
    add("selection", "your ink", `the selected-text band over ${on}`, ink, B, 4.5);
    add("selection-band", "the selected-text band", on, B, G, 1.5);
  }
  for (const [on, G] of theirGrounds) {
    const B = over(theirBand, G);
    add("selection", "text-primary", `the selected-text band over ${on}`, primary, B, 4.5);
    add("selection-band", "the selected-text band", on, B, G, 1.5);
  }
  // A link's underline, 3: yours draws its own line on a filled tint, the input boundary at rest and secondary ink under the wash on a quiet one; theirs
  // the input boundary.
  const restLine = filled ? fromHex(own.line) : token(theme, "border-input");
  const washLine = filled ? fromHex(own.line) : secondary;
  add("line", filled ? "your underline" : "border-input", "your fill", restLine, F, 3);
  add("line", filled ? "your underline" : "text-secondary", "your fill under the selected wash", washLine, arrived(F), 3);
  add("line", "border-input", "their fill", token(theme, "border-input"), T, 3);
  add("line", "border-input", "their fill under the selected wash", token(theme, "border-input"), arrived(T), 3);
  // A bare link's focus ring, 3: your ink on a filled tint, else border-focus.
  const ring = filled ? ink : token(theme, "border-focus");
  add("ring", filled ? "your ink (the ring)" : "border-focus", "your fill", ring, F, 3);
  add("ring", filled ? "your ink (the ring)" : "border-focus", "your fill under the selected wash", ring, arrived(F), 3);
  add("ring", "border-focus", "their fill", token(theme, "border-focus"), T, 3);
  add("ring", "border-focus", "their fill under the selected wash", token(theme, "border-focus"), arrived(T), 3);
  // The status dots, 3, on their fill and on a quiet fill, each also under the wash.
  const dotGrounds = [["their fill", T], ["their fill under the selected wash", arrived(T)], ...(filled ? [] : [["your fill", F], ["your fill under the selected wash", arrived(F)]])];
  for (const status of ["status-success", "status-danger"]) for (const [on, G] of dotGrounds) add("dots", status, on, token(theme, status), G, 3);
  return out;
}

/** The failure glyph's ink and the failed rim under more contrast, by one measurement: danger where it is 3:1 on your fill and under the wash, else your ink
 *  and the mode's own rim (section 2.5). */
function markOf(theme, kind, own) {
  const F = fromHex(own.fill);
  const danger = token(theme, "status-danger");
  const onFill = contrast(danger, F);
  const onWash = contrast(danger, over(wash(theme), F));
  const holds = onFill >= 3 && onWash >= 3;
  const ink = kind === "filled" ? own.ink : "var(--basalt-text-primary)";
  return {
    holds,
    onFill,
    onWash,
    mark: holds ? "var(--basalt-status-danger)" : ink,
    rim: holds ? "var(--basalt-status-danger)" : "var(--basalt-border-input)",
  };
}

// ---- One theme: the seed, then the correction ----

function deriveTheme(theme, kind, hue, strength, preset) {
  const their = theirs(theme, hue, strength);
  const [L0, C0] = seedOf(theme, hue, strength, preset);
  const at = (L) => {
    const own = yours(theme, kind, L, C0, hue);
    return { own, pairs: pairsOf(theme, kind, own, their) };
  };
  const chosen = at(L0);
  const failing = chosen.pairs.filter((p) => !p.pass);
  if (!failing.length) return { theme, their, ...chosen, failing: [], correction: null };
  // Lightness steps away from the ink (down under white ink and under Basalt's light ink in dark; up under its dark ink in light, where a step down would
  // only lower every ratio), hue held and chroma refitted, to the first step where every pair is 0.1 over its floor; failing that, the first where every
  // pair passes; never under 0.24 nor, stepping up, over 0.95.
  const dir = theme === "light" && kind === "quiet" ? 1 : -1;
  let passing = null;
  for (let k = 1; ; k++) {
    const L = L0 + dir * k * STEP;
    if (dir < 0 ? L < FLOOR_L - 1e-9 : L > CEILING_L + 1e-9) break;
    const next = at(L);
    if (next.pairs.every((p) => p.ratio >= p.floor + AIM)) { passing = next; break; }
    if (!passing && next.pairs.every((p) => p.pass)) passing = next;
  }
  if (!passing) return { theme, their, ...chosen, failing, correction: null };
  const key = (p) => `${p.row}|${p.subject}|${p.on}`;
  const after = new Map(passing.pairs.map((p) => [key(p), p.ratio]));
  const correction = {
    theme,
    direction: dir < 0 ? "darker" : "lighter",
    from: { lightness: chosen.own.L, hex: chosen.own.fill },
    to: { lightness: passing.own.L, hex: passing.own.fill },
    pairs: failing.map((p) => ({ row: p.row, subject: p.subject, on: p.on, floor: p.floor, chosen: p.ratio, shown: after.get(key(p)) })),
  };
  return { theme, their, ...passing, failing: [], correction };
}

// ---- Status distance (T9's policy): ΔEok from danger, warning and success against danger-to-warning in that theme ----

function statusDistance(theme, fill) {
  const F = fromHex(fill);
  const floor = deltaEok(token(theme, "status-danger"), token(theme, "status-warning"));
  return ["status-danger", "status-warning", "status-success"].map((status) => ({ theme, status, distance: deltaEok(F, token(theme, status)), floor }));
}

// ---- The result ----

const deepFreeze = (node) => {
  if (node && typeof node === "object" && !Object.isFrozen(node)) {
    for (const value of Object.values(node)) deepFreeze(value);
    Object.freeze(node);
  }
  return node;
};

/**
 * A tint for a messenger thread, from `{ preset }` (`neutral`, `cobalt`, `slate`, `stone`, `pine`, `plum`) or `{ hue, strength }` (0 to 360, 0 to 100;
 * strength 0 is Neutral, 1 to 45 a quiet tint on Basalt's inks, 46 to 100 a filled tint with white ink). Returns `{ ok, kind, name, choice, colors,
 * corrected, advisories, failures, pairs }`, frozen: `colors` the hooks' values per theme (null for Neutral), `corrected` each theme's correction with each
 * pair's ratio as chosen and as shown, `advisories` the status distances under the floor (words for the reader, never a failure for a custom choice),
 * `failures` the pairs that still fail when `ok` is false. Invalid input throws a `MessageTintInputError`.
 */
export function messageTint(choice) {
  const { choice: normal, preset } = normalise(choice);
  const hue = preset ? preset.hue : normal.hue;
  const strength = preset ? preset.strength : normal.strength;
  const name = preset ? preset.name : "Custom";
  if (strength === 0) {
    return markProved(deepFreeze({ ok: true, engine: MESSAGE_TINT_ENGINE, kind: "neutral", name: preset ? preset.name : "Neutral", choice: normal, hue, strength, colors: null, corrected: [], advisories: [], failures: [], pairs: [], marks: { light: { danger: true, onFill: 0, onWash: 0 }, dark: { danger: true, onFill: 0, onWash: 0 } } }));
  }
  const kind = strength <= QUIET_TOP ? "quiet" : "filled";
  const themes = THEMES.map((theme) => deriveTheme(theme, kind, hue, strength, preset));
  const failures = themes.flatMap((t) => t.failing);
  const ok = failures.length === 0;
  const colors = {};
  const marks = {};
  for (const t of themes) {
    const mark = markOf(t.theme, kind, t.own);
    marks[t.theme] = { danger: mark.holds, onFill: mark.onFill, onWash: mark.onWash };
    colors[t.theme] = {
      "--basalt-message-own-fill": t.own.fill,
      "--basalt-message-own-ink": t.own.ink,
      "--basalt-message-own-ink-muted": t.own.muted,
      "--basalt-message-own-line": t.own.line,
      "--basalt-message-own-well": t.own.well,
      "--basalt-message-own-mark": mark.mark,
      "--basalt-message-own-failed-rim": mark.rim,
      "--basalt-message-own-selection": kind === "filled" ? "rgb(0 0 0 / 0.6)" : null,
      "--basalt-message-their-fill": t.their.fill,
      "--basalt-message-their-well": t.their.well,
    };
  }
  const advisories = themes.flatMap((t) => statusDistance(t.theme, t.own.fill)).filter((d) => d.distance < d.floor).map((d) => ({ kind: "status", ...d }));
  const result = {
    ok,
    engine: MESSAGE_TINT_ENGINE,
    kind,
    name,
    choice: normal,
    hue,
    strength,
    colors: ok ? colors : null,
    corrected: themes.map((t) => t.correction).filter(Boolean),
    advisories,
    failures,
    pairs: themes.flatMap((t) => t.pairs),
    marks,
  };
  return markProved(deepFreeze(result));
}

/**
 * The hue slider's scale: twelve stops from 0° to 360°, each the fill `messageTint` shows at strength 65 in each theme, `{ hue, light, dark }`. The setting
 * draws them as one gradient (mirrored right to left); it is decoration, hidden from assistive technology.
 */
export function messageTintStrip() {
  return Object.freeze(Array.from({ length: 12 }, (_, i) => {
    const hue = Math.round((i * 360) / 11);
    const [light, dark] = THEMES.map((theme) => deriveTheme(theme, "filled", hue, 65, null).own.fill);
    return Object.freeze({ hue, light, dark });
  }));
}
