// Palettes (cimip-gaps-3 T9, DECISIONS 403; T10, DECISIONS 422): a named set of values for a closed list of hooks, chosen beside the theme. This module
// is the one definer, verifier and emitter: `definePalette` checks a definition's shape, `verifyPalette` runs the pair table (contrast-pairs.js, the
// rows the shipped contrast tests also run) on the palette's effective colours, and every emitter (`paletteCss`, `paletteSwift`, `paletteJson`)
// verifies first under the same policy and writes only what passes. It has no dependencies (hex and OKLab arithmetic). `./palette-base.js` is written
// by packages/tokens/build.mjs from the theme tokens: Basalt's resolved colours as sRGB floats, the alias graph, the seeds and the scope rule, so a
// palette verified in the browser gets the same numbers as one verified at build.
//
// Nothing here runs at import beyond defining constants and functions; the pair table and its expansion are made at the first verification.

import { leaves as BASALT, graph as GRAPH, moreContrast as MORE, seeds as SEEDS, selectionBands as BANDS, accentClasses as ACCENT_CLASSES, scope as SCOPE, onInkFallback as ON_INK_FALLBACK, secondaryInkPair as SECONDARY_INK_PAIR } from "./palette-base.js";
import { contrastRows } from "./contrast-pairs.js";
import { NEUTRAL_HOOKS, NEUTRAL_GROUPS, STATUS_HOOKS, FOLLOWERS, DERIVED_TOKENS, SELECTION_FILL, ON_INK, COUNT_EDGE_HOVER, hookName, stripPaletteHooks } from "./palette-hooks.js";

export { NEUTRAL_HOOKS, STATUS_HOOKS, stripPaletteHooks };
// The derivation, from the same entry point (`@srasyndicate/basalt-tokens/palettes`). derive.js imports this module back; neither runs the other at import.
export { derivePalette, hueOf, PaletteInputError } from "./derive.js";

const ID = /^[a-z][a-z0-9-]{0,31}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const CORNERS = [0, 2, 4, 6, 8, 12];
const THEMES = ["light", "dark"];
const MODES = ["rest", "more"];
/** The engine's version, recorded in a palette's JSON. */
export const ENGINE = "basalt-palettes 2 (T10)";
/** One lightness step of the status correction and the derivation's correction. */
export const STEP = 0.005;
/** The most whole steps a status may move, either way. */
export const STATUS_REACH = 12;

// ---- The hooks: the definition's key, the custom property it writes ----

/** Every T9 colour hook, in the order a palette block writes them: [path in the definition, custom property]. */
export const COLOR_HOOKS = [
  ["link.ink", "--basalt-link-ink"],
  ["link.underline", "--basalt-link-underline"],
  ["chosen.line", "--basalt-chosen-line"],
  ["chosen.fill", "--basalt-chosen-fill"],
  ["chosen.ink", "--basalt-chosen-ink"],
  ["chosen.edge", "--basalt-chosen-edge"],
  ["checked.fill", "--basalt-checked-fill"],
  ["checked.ink", "--basalt-checked-ink"],
  ["checked.edge", "--basalt-checked-edge"],
  ["mark", "--basalt-brand-mark"],
  ["button.primary.fill", "--basalt-button-primary-fill"],
  ["button.primary.fillHover", "--basalt-button-primary-fill-hover"],
  ["button.primary.fillPress", "--basalt-button-primary-fill-press"],
  ["button.primary.ink", "--basalt-button-primary-ink"],
  ["button.primary.edge", "--basalt-button-primary-edge"],
  ["button.primary.fillDisabled", "--basalt-button-primary-fill-disabled"],
  ["button.primary.inkDisabled", "--basalt-button-primary-ink-disabled"],
  ["button.secondary.fill", "--basalt-button-secondary-fill"],
  ["button.secondary.fillHover", "--basalt-button-secondary-fill-hover"],
  ["button.secondary.fillPress", "--basalt-button-secondary-fill-press"],
  ["button.secondary.ink", "--basalt-button-secondary-ink"],
  ["button.secondary.edge", "--basalt-button-secondary-edge"],
  ["button.secondary.edgeHover", "--basalt-button-secondary-edge-hover"],
  ["button.outline.ink", "--basalt-button-outline-ink"],
  ["button.outline.edge", "--basalt-button-outline-edge"],
  ["button.outline.edgeHover", "--basalt-button-outline-edge-hover"],
  ["button.ghost.ink", "--basalt-button-ghost-ink"],
  ["button.ghost.inkHover", "--basalt-button-ghost-ink-hover"],
  ["field.edge", "--basalt-field-edge"],
  ["field.edgeHover", "--basalt-field-edge-hover"],
  ["field.edgeActive", "--basalt-field-edge-active"],
  // The confirmation (DECISIONS 468): a glyph at 3:1, never a word (every .ink hook is text at 4.5:1). Unset in a palette, it is currentColor, not initial.
  ["confirm.mark", "--basalt-confirm-mark"],
];
/** The confirmation's hook: a palette that leaves it unset writes currentColor, so its check keeps its own ink and Basalt's blue is never drawn on a palette's
 * grounds it was not proved on. Basalt's own block writes initial, which is Basalt's confirmation ink. */
const CONFIRM_MARK = "--basalt-confirm-mark";
/** The colour hooks Swift's palette does not carry: nothing in the Swift package draws a done state (DECISIONS 468). */
export const WEB_ONLY_HOOKS = [CONFIRM_MARK];
/** The corner hooks. (`button.press` is deprecated and emits nothing: Basalt no longer scales a press.) */
export const SHAPE_HOOKS = ["--basalt-button-radius", "--basalt-button-radius-lg", "--basalt-field-radius", "--basalt-field-radius-lg"];
/** The private duration of a field's edge transition: set in a palette that sets a field's hover or active edge, `initial` in every other block. */
export const EDGE_DURATION = "--_basalt-palette-edge-duration";
/** The neutral and status token hooks (T10): `--basalt-palette-<token>`. */
export const TOKEN_HOOKS = [...NEUTRAL_HOOKS, ...STATUS_HOOKS].map(([, token]) => hookName(token));
/** The derived properties no author sets: the plates and the chrome, from the palette's surfaces. */
export const DERIVED_HOOKS = DERIVED_TOKENS.map(hookName);
export { SELECTION_FILL, ON_INK, COUNT_EDGE_HOVER };
/** Every property a palette block declares: T9's 37 (#183 added the Secondary's hover fill; #190 took the press scale; DECISIONS 468 the confirmation mark), the 28
 * token hooks, the 5 derived, the 3 computed for the primary Button and the Secondary's hover pill edge (73; the press scale hook is gone, DECISIONS 456). */
export const HOOKS = [...COLOR_HOOKS.map(([, name]) => name), ...SHAPE_HOOKS, EDGE_DURATION, ...TOKEN_HOOKS, ...DERIVED_HOOKS, SELECTION_FILL, ON_INK, COUNT_EDGE_HOVER];
/** The hooks that stand in for a line that steps under more contrast: reset to Basalt's there. Outline's two edges are decorative (no 3:1 floor, take A′
 * PR 1), so a palette may set a quiet one, and it must still step in the mode. */
export const MORE_CONTRAST_RESET = ["--basalt-chosen-edge", "--basalt-button-secondary-edge", "--basalt-button-secondary-edge-hover", "--basalt-button-outline-edge", "--basalt-button-outline-edge-hover", "--basalt-field-edge", "--basalt-field-edge-hover", "--basalt-field-edge-active"];

// The definition's shape: a key that is a pair, a nested group, a status's steps, or one of the two shape keys.
const neutralShape = Object.fromEntries(Object.entries(NEUTRAL_GROUPS).map(([group, members]) => [group, Object.fromEntries(members.map((m) => [m, "pair"]))]));
const SHAPE = {
  id: "id",
  link: { ink: "pair", underline: "pair" },
  chosen: { line: "pair", fill: "pair", ink: "pair", edge: "pair" },
  checked: { fill: "pair", ink: "pair", edge: "pair" },
  mark: "pair",
  button: {
    primary: { fill: "pair", fillHover: "pair", fillPress: "pair", ink: "pair", edge: "pair", fillDisabled: "pair", inkDisabled: "pair" },
    secondary: { fill: "pair", fillHover: "pair", fillPress: "pair", ink: "pair", edge: "pair", edgeHover: "pair" },
    outline: { ink: "pair", edge: "pair", edgeHover: "pair" },
    ghost: { ink: "pair", inkHover: "pair" },
    radius: "button-radius",
    // Deprecated and ignored (Basalt no longer scales a press); still validated, so a typo fails and an existing palette passes.
    press: "press",
  },
  field: { edge: "pair", edgeHover: "pair", edgeActive: "pair", radius: "field-radius" },
  confirm: { mark: "pair" },
  neutral: neutralShape,
  status: { danger: "steps", warning: "steps", success: "steps" },
};
const STATUS_WORDS = "status colours are never a palette's";

const get = (def, path) => path.split(".").reduce((node, key) => (node == null ? undefined : node[key]), def);

function fail(id, message) {
  throw new Error(`palette ${id ? `"${id}"` : "(no id)"}: ${message}`);
}

function checkCorner(id, where, value, full) {
  if (value === "full") {
    if (!full) fail(id, `${where} may not be "full": a capsule field needs more inline padding, which is layout`);
    return;
  }
  if (!Array.isArray(value) || value.length !== 2) fail(id, `${where} is two corners ([first, second]) ${full ? 'or "full"' : ""}`.trim());
  for (const corner of value) if (!CORNERS.includes(corner)) fail(id, `${where} corner ${JSON.stringify(corner)} is not one of ${CORNERS.join(", ")}`);
  if (value[0] > value[1]) fail(id, `${where}'s first corner (${value[0]}) is above its second (${value[1]})`);
}

function checkSteps(id, at, value) {
  if (typeof value !== "object" || value === null || Array.isArray(value)) fail(id, `${at} is a number of lightness steps per theme ({ light, dark }); ${STATUS_WORDS}`);
  for (const [key, steps] of Object.entries(value)) {
    if (!THEMES.includes(key)) fail(id, `${at} has an unknown key ${key}: steps are { light, dark }`);
    if (typeof steps === "string") fail(id, `${at}.${key} is a colour; ${STATUS_WORDS}, only a lightness correction of Basalt's own`);
    if (steps === undefined) continue;
    if (!Number.isInteger(steps) || steps < -STATUS_REACH || steps > STATUS_REACH) fail(id, `${at}.${key} must be a whole number of steps from -${STATUS_REACH} to ${STATUS_REACH}, not ${JSON.stringify(steps)}`);
  }
}

function walk(id, node, shape, where) {
  if (typeof node !== "object" || node === null || Array.isArray(node)) fail(id, `${where || "the definition"} is not an object`);
  for (const [key, value] of Object.entries(node)) {
    const at = where ? `${where}.${key}` : key;
    const kind = shape[key];
    if (kind === undefined) fail(id, `unknown key ${at}${at.startsWith("button.danger") ? ` (danger has no hook: ${STATUS_WORDS})` : ""}`);
    if (value === undefined) continue;
    if (kind === "id") continue;
    if (kind === "pair") {
      if (typeof value !== "object" || value === null) fail(id, `${at} is not a { light, dark } pair`);
      for (const key2 of Object.keys(value)) if (!THEMES.includes(key2)) fail(id, `${at} has an unknown key ${key2}: a pair is { light, dark }`);
      for (const theme of THEMES) {
        if (typeof value[theme] !== "string" || !HEX.test(value[theme])) fail(id, `${at}.${theme} must be an opaque #rrggbb colour (no alpha), not ${JSON.stringify(value[theme])}`);
      }
    } else if (kind === "steps") checkSteps(id, at, value);
    else if (kind === "button-radius") checkCorner(id, at, value, true);
    else if (kind === "field-radius") checkCorner(id, at, value, false);
    else if (kind === "press") {
      if (value !== "scale" && value !== "none") fail(id, `${at} is "scale" or "none"`);
    } else walk(id, value, kind, at);
  }
}

const has = (def, path) => get(def, path) !== undefined;

/** The shape check alone (no id, no sets that come together): what a derivation's `pin` is held to before it is merged. */
export function checkShape(node, where = "", id = "(pin)") {
  walk(id, node, SHAPE, where);
}

/**
 * Checks a definition's shape and returns it frozen: an id of lowercase letters, digits and hyphens starting with a letter (32 at most; `basalt`
 * is Basalt's own look and is never defined), opaque `#rrggbb` pairs, no unknown key, corners from the allowed steps, the sets that come together
 * (so no ink is ever measured against a fill it was not chosen for), each neutral group whole, and status steps as whole numbers from -12 to 12 that
 * only a palette with its own surfaces may take. Throws on the first fault, naming it.
 */
export function definePalette(def) {
  const id = def?.id;
  if (typeof id !== "string" || !ID.test(id)) fail(id, `the id ${JSON.stringify(id)} must match ${ID}`);
  if (id === "basalt") fail(id, "the id basalt is reserved for Basalt's own look, which has no definition");
  walk(id, def, SHAPE, "");
  const together = (paths, message) => {
    const set = paths.filter((p) => has(def, p));
    if (set.length && set.length !== paths.length) fail(id, message);
  };
  together(["button.primary.fill", "button.primary.fillHover", "button.primary.fillPress", "button.primary.ink"], "button.primary's fill, fillHover, fillPress and ink are all four or none");
  if (has(def, "button.primary.edge") && !has(def, "button.primary.fill")) fail(id, "button.primary.edge needs the primary fill, its states and its ink");
  together(["button.primary.fillDisabled", "button.primary.inkDisabled"], "button.primary's fillDisabled and inkDisabled are a pair");
  together(["checked.fill", "checked.ink"], "checked.fill and checked.ink are both or neither");
  if (has(def, "checked.edge") && !has(def, "checked.fill")) fail(id, "checked.edge needs checked.fill and checked.ink");
  // A Secondary fill needs its ink; its hover and press steps are each optional (unset, each is the fill under Basalt's wash) and each needs the fill.
  if (has(def, "button.secondary.fill") && !has(def, "button.secondary.ink")) fail(id, "button.secondary.fill needs button.secondary.ink");
  for (const key of ["fillHover", "fillPress"]) if (has(def, `button.secondary.${key}`) && !has(def, "button.secondary.fill")) fail(id, `button.secondary.${key} needs button.secondary.fill`);
  if (has(def, "chosen.fill") && !has(def, "chosen.ink")) fail(id, "chosen.fill needs chosen.ink");
  for (const [group, members] of Object.entries(NEUTRAL_GROUPS)) {
    const node = def.neutral?.[group];
    if (node === undefined) continue;
    const missing = members.filter((m) => node[m] === undefined);
    if (missing.length) fail(id, `neutral.${group} is whole or absent: it has no ${missing.join(", ")}`);
  }
  // A status step exists for a tinted ground: without the palette's own surfaces, a step could only rescue a brand's fill, which T9 forbids.
  const stepped = STATUS_HOOKS.some(([path]) => THEMES.some((t) => (get(def, path)?.[t] ?? 0) !== 0));
  if (stepped && !def.neutral?.surface) fail(id, "a status step other than zero needs neutral.surface: the correction is for a tinted ground only");
  return deepFreeze(structuredClone(def));
}

function deepFreeze(node) {
  if (node && typeof node === "object") {
    for (const value of Object.values(node)) deepFreeze(value);
    Object.freeze(node);
  }
  return node;
}

// ---- Colour arithmetic: sRGB floats [r, g, b, a], OKLab and OKLCH ----

/** `#rrggbb` as sRGB floats. */
export const fromHex = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255, 1];
const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
/** sRGB floats as `#rrggbb`, each channel rounded to 8 bits. */
export const toHex = (c) => `#${c.slice(0, 3).map((v) => byte(v).toString(16).padStart(2, "0")).join("")}`;
/** `top` drawn over `under` (opaque), in sRGB, as a browser composites it. */
const over = (top, under) => {
  const a = top[3] ?? 1;
  return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
};
const withAlpha = (c, a) => [c[0], c[1], c[2], a];
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const luminance = (c) => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
/** The WCAG ratio, raw: never rounded, so 4.499 never passes as 4.5. */
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const oklab = (c) => {
  const [r, g, b] = c.slice(0, 3).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
/** The Euclidean distance in OKLab (ΔEok), as the accent classes are measured. */
export const deltaEok = (a, b) => {
  const [x, y] = [oklab(a), oklab(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
/** An sRGB colour's OKLCH [L, C, h]. */
export const toOklch = (c) => {
  const [L, A, B] = oklab(c);
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
};
function oklchToLinear([L, C, h]) {
  const rad = (h * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const inGamut = (lch) => oklchToLinear(lch).every((v) => v >= -1e-7 && v <= 1 + 1e-7);
/** Into sRGB with lightness and hue held: chroma bisected in 28 fixed steps. */
export function fitChroma([L, C, h]) {
  const l = Math.min(1, Math.max(0, L));
  const hue = ((h % 360) + 360) % 360;
  if (inGamut([l, Math.max(0, C), hue])) return [l, Math.max(0, C), hue];
  let lo = 0;
  let hi = Math.max(0, C);
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut([l, mid, hue])) lo = mid;
    else hi = mid;
  }
  return [l, lo, hue];
}
/** An OKLCH colour as `#rrggbb`, fitted into sRGB first. */
export function oklchToHex(lch) {
  return toHex([...oklchToLinear(fitChroma(lch)).map((v) => gamma(Math.min(1, Math.max(0, v)))), 1]);
}

// ---- The effective colours: Basalt's, the definition's over them, the followers by the graph, the recipes, the status steps ----

const HOOKED_PATH = Object.fromEntries([...NEUTRAL_HOOKS].map(([path, token]) => [token, path]));
const STATUS_PATH = Object.fromEntries(STATUS_HOOKS.map(([path, token]) => [token, path]));
const DERIVED = new Set(DERIVED_TOKENS);
const PLATE_UNDER = { light: ["surface-0", "surface-1", "surface-2", "surface-3"], dark: ["surface-1", "surface-2", "surface-3", "surface-3"] };

/** A colour of a base by name, following the alias graph where the base holds only the leaves (the shipped table keeps no alias's own floats). */
function pickColor(base, theme, name) {
  let at = name;
  for (let i = 0; i < 16 && !base[theme][at] && GRAPH[theme][at]; i++) at = GRAPH[theme][at];
  if (!base[theme][at]) throw new Error(`palette verifier: the base has no colour ${name}`);
  return base[theme][at];
}

/** A status colour moved by whole lightness steps from Basalt's own (hue and chroma held, chroma refitted to sRGB), as `#rrggbb`. */
export function statusHex(token, theme, steps) {
  const [L, C, h] = SEEDS[theme][token];
  return oklchToHex([L + steps * STEP, C, h]);
}
const statusSteps = (def, token, theme) => get(def, STATUS_PATH[token])?.[theme] ?? 0;

/** The plates and the chrome a palette's surfaces give, as emitted: opaque hex plates, and the page at the chrome's alpha. */
export function derivedColors(def, theme, base = BASALT) {
  const surface = (token) => fromHex(get(def, HOOKED_PATH[token])[theme]);
  const selected = pickColor(base, theme, "state-selected");
  const out = {};
  PLATE_UNDER[theme].forEach((under, level) => { out[`plate-${level}`] = toHex(over(selected, surface(under))); });
  out["surface-chrome"] = { hex: get(def, HOOKED_PATH["surface-0"])[theme].toLowerCase(), alpha: base.chromeAlpha[theme] };
  return out;
}

function resolver(def, theme, mode, options) {
  const base = options.base ?? BASALT;
  const B = base[theme];
  const G = GRAPH[theme];
  const memo = new Map();
  const surfaces = Boolean(def && get(def, "neutral.surface"));
  const derived = surfaces ? derivedColors(def, theme, base) : null;
  const named = Boolean(def);
  const value = (name) => {
    if (memo.has(name)) return memo.get(name);
    const out = compute(name);
    memo.set(name, out);
    return out;
  };
  const hookValue = (path) => ({ c: fromHex(get(def, path)[theme]), src: path });
  function compute(name) {
    if (name === "white") return { c: [1, 1, 1, 1], src: null };
    if (name === "black") return { c: [0, 0, 0, 1], src: null };
    const at = name.indexOf("@");
    if (at > 0) {
      const inner = value(name.slice(0, at));
      const amount = name.slice(at + 1) === "amount" ? base.amount : Number(name.slice(at + 1));
      return { c: withAlpha(inner.c, amount * (inner.c[3] ?? 1)), src: inner.src, alpha: amount };
    }
    if (name.startsWith("hook:")) return hookValue(name.slice(5));
    if (name === "pill") {
      const top = value("surface-top");
      return { c: theme === "light" ? top.c : over([1, 1, 1, 0.09], top.c), src: top.src };
    }
    if (name === "on-ink") return named ? (has(def, "button.primary.ink") ? hookValue("button.primary.ink") : value("action-primary-text")) : value("text-primary");
    if (name === "on-ink-quiet") {
      if (!named) return value("text-secondary");
      const ink = value("on-ink");
      return { c: withAlpha(ink.c, base.amount), src: ink.src, alpha: base.amount };
    }
    // A resting Ghost's ink as painted (fix pass 2): the palette's where it sets one, else secondary ink, as components.css reads it.
    if (name === "ghost-ink") return has(def, "button.ghost.ink") ? hookValue("button.ghost.ink") : value("text-secondary");
    if (name === "primary-fill") return has(def, "button.primary.fill") ? hookValue("button.primary.fill") : value("action-primary");
    if (name === "primary-fill-hover") return has(def, "button.primary.fillHover") ? hookValue("button.primary.fillHover") : value("action-primary-hover");
    if (name === "primary-fill-press") return has(def, "button.primary.fillPress") ? hookValue("button.primary.fillPress") : value("action-primary-press");
    // A Secondary's hover and press fills (#183): the palette's where it sets them, else its fill under Basalt's hover or selected wash, as one colour.
    if (name === "secondary-hover" || name === "secondary-press") {
      const key = name === "secondary-hover" ? "fillHover" : "fillPress";
      if (has(def, `button.secondary.${key}`)) return hookValue(`button.secondary.${key}`);
      const fill = hookValue("button.secondary.fill");
      return { c: over(value(name === "secondary-hover" ? "state-hover" : "state-selected").c, fill.c), src: fill.src };
    }
    if (name === "primary-band") {
      const band = options.band?.[theme] ?? primarySelectionBand(def, theme, options).band ?? "inverse";
      return value(band === "ordinary" ? "selection-fill" : "selection-fill-inverse");
    }
    if (mode === "more" && MORE[name]) return value(MORE[name]);
    if (def && HOOKED_PATH[name] && has(def, HOOKED_PATH[name])) return hookValue(HOOKED_PATH[name]);
    if (def && STATUS_PATH[name] && statusSteps(def, name, theme) !== 0) return { c: fromHex(statusHex(name, theme, statusSteps(def, name, theme))), src: STATUS_PATH[name] };
    const follows = FOLLOWERS[theme][name];
    if (def && follows && has(def, HOOKED_PATH[follows])) return value(follows);
    if (derived && DERIVED.has(name)) {
      const d = derived[name];
      return { c: typeof d === "string" ? fromHex(d) : withAlpha(fromHex(d.hex), d.alpha), src: null };
    }
    if (G[name]) {
      const target = value(G[name]);
      // A status token is the party for its own pairs whether or not a step moved it (the correction may step it).
      return STATUS_PATH[name] ? { ...target, src: STATUS_PATH[name] } : target;
    }
    if (!B[name]) throw new Error(`palette verifier: the base has no colour ${name}`);
    return { c: B[name], src: STATUS_PATH[name] ?? null };
  }
  return value;
}

/** A stack's colour, composited from the bottom up; a translucent bottom layer is drawn over `under`. */
function composite(value, stack, under) {
  let c = under;
  const layers = [];
  for (let i = stack.length - 1; i >= 0; i--) {
    const v = value(stack[i]);
    layers.push(v);
    c = c ? over(v.c, c) : v.c[3] < 1 ? over(v.c, [0, 0, 0, 1]) : v.c;
  }
  return { c, layers: layers.reverse() };
}

// ---- The selected-text band a palette's primary fills take (section 4) ----

/**
 * Which band selected text on a palette's primary fills shows, for one theme: the inverse band when on all three fills it is 1.5:1 from the fill
 * and the palette's ink 4.5:1 on it, else the ordinary band by the same two floors, else none (the definition fails). With no primary fills the
 * action set's fixed inverse band. `worst` gives each band's lowest numbers. `visibleOnly` uses the 1.5 floor alone (the correction's target).
 */
export function primarySelectionBand(def, theme, options = {}) {
  if (!def || !has(def, "button.primary.fill")) return { band: "inverse", worst: null };
  const base = options.base ?? BASALT;
  const fills = ["fill", "fillHover", "fillPress"].map((k) => fromHex(get(def, `button.primary.${k}`)[theme]));
  const ink = fromHex(get(def, "button.primary.ink")[theme]);
  const worst = {};
  for (const band of ["inverse", "ordinary"]) {
    const wash = pickColor(base, theme, band === "inverse" ? "selection-fill-inverse" : "selection-fill");
    let show = Infinity;
    let read = Infinity;
    for (const fill of fills) {
      const painted = over(wash, fill);
      show = Math.min(show, contrast(painted, fill));
      read = Math.min(read, contrast(ink, painted));
    }
    worst[band] = { show, ink: read };
  }
  const holds = (b) => worst[b].show >= 1.5 && (options.visibleOnly || worst[b].ink >= 4.5);
  return { band: holds("inverse") ? "inverse" : holds("ordinary") ? "ordinary" : null, worst };
}

// ---- The verifier ----

let expanded;
/** The table's pairs per theme, expanded once. */
function table() {
  if (expanded) return expanded;
  expanded = {};
  for (const theme of THEMES) {
    expanded[theme] = contrastRows().filter((row) => !row.themes || row.themes.includes(theme)).map((row) => {
      if (row.kind === "floor") return { row, items: row.pairs(theme, { accentClasses: ACCENT_CLASSES }) };
      if (row.kind === "step") return { row, items: row.steps(theme) };
      if (row.kind === "order") return { row, items: row.seqs(theme) };
      return { row, items: row.equals(theme) };
    });
  }
  return expanded;
}

const hexOf = (c) => (c[3] !== undefined && c[3] < 1 ? `${toHex(c)}${byte(c[3]).toString(16).padStart(2, "0")}` : toHex(c));
const subjectOf = (stack, layers, named) => {
  const top = stack[0];
  const name = top.split("@")[0];
  const v = layers[0];
  // What a primary Button holds beside its label: the palette's ink, or (on Basalt's own base) today's primary and secondary inks.
  const onInk = (quiet) => v.src ?? (named ? "action-primary-text" : quiet ? "the note (text-secondary)" : "the count (text-primary)");
  const path = name.startsWith("hook:") ? name.slice(5) : name === "on-ink" ? onInk(false) : name === "on-ink-quiet" ? onInk(true) : name === "ghost-ink" ? (v.src ?? "text-secondary") : name;
  const alpha = top.includes("@") ? top.split("@")[1] : name === "on-ink-quiet" && named && v.alpha ? String(v.alpha) : null;
  return alpha ? `${path} at ${alpha === "amount" ? BASALT.amount : alpha}` : path;
};
const sources = (layers) => [...new Set(layers.map((l) => l.src).filter(Boolean))];

/** What a pair was measured on: a Secondary's hover or press fill is named for the palette's hook, or as the fill under Basalt's wash (#183). */
const onOf = (pair, def) => {
  const top = pair.bg[0];
  if (top !== "secondary-hover" && top !== "secondary-press") return pair.on;
  const [key, wash] = top === "secondary-hover" ? ["fillHover", "state-hover"] : ["fillPress", "state-selected"];
  return def && has(def, `button.secondary.${key}`) ? `button.secondary.${key}` : `the fill under ${wash}`;
};

/** Measures one pair: { ratio, fg, bg } with each side's layers, composited hex and the definition paths it reads. */
function measure(value, pair) {
  const bg = composite(value, pair.bg, null);
  const fg = composite(value, pair.fg, bg.c);
  return { ratio: contrast(fg.c, bg.c), fg: { layers: pair.fg, hex: hexOf(fg.c), sources: sources(fg.layers), c: fg.c }, bg: { layers: pair.bg, hex: hexOf(bg.c), sources: sources(bg.layers), c: bg.c }, fgLayers: fg.layers };
}

/**
 * Runs every row of the pair table for one theme and mode. Returns every measured result (pass or fail), each with its identity, so the correction can
 * compare runs pair by pair.
 */
function runTable(def, theme, mode, options) {
  const value = resolver(def, theme, mode, options);
  // `basalt`: the run is on Basalt's own base (no definition), for a row whose paint a palette never shows (the confirmation ink, DECISIONS 468).
  const ctx = { has: (path) => Boolean(def) && has(def, path), accentClasses: ACCENT_CLASSES, basalt: !def };
  const out = [];
  for (const { row, items } of table()[theme]) {
    if (!row.modes.includes(mode)) continue;
    if (row.when && !row.when(ctx)) continue;
    if (row.hook && !def) continue;
    const base = { theme, mode, reader: row.id, gate: row.gate, advisory: row.advisory };
    if (row.kind === "floor") {
      for (const pair of items) {
        const m = measure(value, pair);
        let pass = row.strict ? m.ratio > row.floor : m.ratio >= row.floor;
        if (!pass && pair.alt) pass = measure(value, pair.alt).ratio >= row.floor;
        out.push({ ...base, kind: "contrast", subject: row.subject ?? subjectOf(pair.fg, m.fgLayers, Boolean(def)), on: onOf(pair, def), fg: m.fg, bg: m.bg, ratio: m.ratio, floor: row.floor, pass, key: `${theme}|${mode}|${row.id}|${pair.on}|${pair.fg.join("+")}|${pair.bg.join("+")}`, accent: row.advisory ? pair.fg[0].replace(/^accent-/, "") : undefined });
      }
    } else if (row.kind === "step") {
      for (const step of items) {
        const num = measure(value, step.num);
        const den = measure(value, step.den);
        const ratio = num.ratio / den.ratio;
        const pass = row.strict ? ratio > row.floor : ratio >= row.floor;
        out.push({ ...base, kind: "step", subject: subjectOf(step.num.fg, num.fgLayers, Boolean(def)), on: step.on, fg: num.fg, bg: num.bg, den: { fg: den.fg, bg: den.bg, ratio: den.ratio }, numRatio: num.ratio, ratio, floor: row.floor, pass, key: `${theme}|${mode}|${row.id}|${step.on}|${step.num.fg.join("+")}|${step.num.bg.join("+")}` });
      }
    } else if (row.kind === "order") {
      for (const seq of items) {
        const ms = seq.pairs.map((p) => measure(value, p));
        for (let i = 1; i < ms.length; i++) {
          const [lo, hi] = [ms[i - 1].ratio, ms[i].ratio];
          const pass = seq.orEqual ? hi >= lo : hi > lo;
          out.push({ ...base, kind: "order", subject: subjectOf(seq.pairs[i].fg, ms[i].fgLayers, Boolean(def)), on: `${seq.on}: after ${seq.pairs[i - 1].fg.join(" over ")}`, fg: ms[i].fg, bg: ms[i].bg, below: { fg: ms[i - 1].fg, ratio: lo }, ratio: hi, floor: lo, pass, key: `${theme}|${mode}|${row.id}|${seq.on}|${i}` });
        }
      }
    } else {
      for (const eq of items) {
        const [a, b] = [composite(value, eq.a, null), composite(value, eq.b, null)];
        const pass = toHex(a.c) === toHex(b.c);
        out.push({ ...base, kind: "equal", subject: eq.a.join(" over "), on: eq.on, fg: { layers: eq.a, hex: hexOf(a.c), sources: sources(a.layers) }, bg: { layers: eq.b, hex: hexOf(b.c), sources: sources(b.layers) }, ratio: contrast(a.c, b.c), floor: 1, pass, key: `${theme}|${mode}|${row.id}|${eq.on}` });
      }
    }
  }
  return out;
}

/**
 * One result of the table measured again on another definition, the same row and the same pair, its layers resolved anew (fix pass 1: a suggestion is
 * proved on the pair as it is painted, `@amount` and every layer included). `result` is a result of `measurePalette` (it carries its key). Returns
 * `{ ratio, pass }`, or null for a row that is not a floor or a step.
 */
export function remeasure(def, result, options = {}) {
  const entry = table()[result.theme].find((e) => e.row.id === result.reader);
  if (!entry) return null;
  const { row, items } = entry;
  const value = resolver(def, result.theme, result.mode, options);
  const prefix = `${result.theme}|${result.mode}|${row.id}|`;
  if (row.kind === "floor") {
    const pair = items.find((p) => `${prefix}${p.on}|${p.fg.join("+")}|${p.bg.join("+")}` === result.key);
    if (!pair) return null;
    const m = measure(value, pair);
    let pass = row.strict ? m.ratio > row.floor : m.ratio >= row.floor;
    if (!pass && pair.alt) pass = measure(value, pair.alt).ratio >= row.floor;
    return { ratio: m.ratio, pass };
  }
  if (row.kind === "step") {
    const step = items.find((st) => `${prefix}${st.on}|${st.num.fg.join("+")}|${st.num.bg.join("+")}` === result.key);
    if (!step) return null;
    const ratio = measure(value, step.num).ratio / measure(value, step.den).ratio;
    return { ratio, pass: row.strict ? ratio > row.floor : ratio >= row.floor };
  }
  return null;
}

/** Every result of the table on a definition (or on Basalt's own base, with `def` null), both themes and both modes. */
export function measurePalette(def, options = {}) {
  const out = [];
  for (const theme of THEMES) for (const mode of MODES) out.push(...runTable(def, theme, mode, options));
  return out;
}

const GROUND = /^(surface-|state-hover$|state-selected$|plate-|pill$|white$|black$)/;
/** A status pair whose background is the palette's ground: a surface, well, wash, plate or the chrome. */
const onGround = (r) => r.bg.layers.every((l) => GROUND.test(l.split("@")[0]));

/** The guards a status step must meet: the smallest step that holds, chroma 0.10 or more, ΔEok 0.12 or more from the other two. */
function statusGuards(def, options) {
  const out = [];
  if (!def?.status) return out;
  for (const theme of THEMES) {
    for (const [path, token] of STATUS_HOOKS) {
      const steps = statusSteps(def, token, theme);
      if (!steps) continue;
      const hex = statusHex(token, theme, steps);
      const [, chroma] = toOklch(fromHex(hex));
      if (chroma < 0.1) out.push({ kind: "guard", theme, mode: "rest", reader: "status-chroma", subject: path, on: "its chroma", ratio: chroma, floor: 0.1, fg: { layers: [token], hex }, bg: { layers: [], hex: "" } });
      for (const [, other] of STATUS_HOOKS) {
        if (other === token) continue;
        const otherSteps = statusSteps(def, other, theme);
        const otherHex = otherSteps ? statusHex(other, theme, otherSteps) : toHex(BASALT[theme].statusHex[other]);
        const d = deltaEok(fromHex(hex), fromHex(otherHex));
        if (d < 0.12) out.push({ kind: "guard", theme, mode: "rest", reader: "status-distance", subject: path, on: other, ratio: d, floor: 0.12, fg: { layers: [token], hex }, bg: { layers: [other], hex: otherHex } });
      }
      // The smallest step that holds: one step nearer zero must fail a pair on the palette's ground.
      const nearer = structuredClone(def);
      nearer.status[path.split(".")[1]][theme] = steps - Math.sign(steps);
      const needed = measurePalette(nearer, options).some((r) => !r.pass && r.advisory !== "held" && r.theme === theme && r.fg.sources.includes(path) && onGround(r));
      if (!needed) out.push({ kind: "guard", theme, mode: "rest", reader: "status-step", subject: path, on: "one step nearer zero", ratio: steps, floor: steps - Math.sign(steps), fg: { layers: [token], hex }, bg: { layers: [], hex: "" } });
    }
  }
  return out;
}

/** T9's status distance (an advisory for an app's palette, a failure for Basalt's own), against the corrected status colours. */
function statusDistance(def, options) {
  const out = [];
  for (const theme of THEMES) {
    const status = STATUS_HOOKS.map(([, token]) => {
      const steps = statusSteps(def, token, theme);
      return [token, steps ? fromHex(statusHex(token, theme, steps)) : BASALT[theme].statusHex[token]];
    });
    const floor = deltaEok(status[0][1], status[1][1]);
    const chosenFill = has(def, "chosen.fill");
    const exempt = new Set(["checked.ink", "button.primary.ink", "button.primary.fillDisabled", "button.primary.inkDisabled"]);
    if (chosenFill) exempt.add("chosen.ink");
    if (has(def, "button.secondary.fill")) exempt.add("button.secondary.ink");
    for (const [path] of COLOR_HOOKS) {
      const pair = get(def, path);
      if (!pair || exempt.has(path)) continue;
      for (const [name, s] of status) {
        const distance = deltaEok(fromHex(pair[theme]), s);
        if (distance < floor) out.push({ kind: "status", theme, mode: "rest", reader: "status-distance", subject: path, on: name, ratio: distance, floor, fg: { layers: [`hook:${path}`], hex: pair[theme] }, bg: { layers: [name], hex: toHex(s) } });
      }
    }
  }
  return out;
}

const strip = ({ pass, key, gate, advisory, accent, ...finding }) => {
  const clean = (side) => side && { layers: side.layers, hex: side.hex };
  return { ...finding, fg: clean(finding.fg), bg: clean(finding.bg), ...(finding.den ? { den: { fg: clean(finding.den.fg), bg: clean(finding.den.bg), ratio: finding.den.ratio } } : {}) };
};

/**
 * Proves a palette: runs the pair table on its effective colours in both themes, each row in the modes its assertion runs in, then T9's hook rows,
 * the status guards and the selected-text band on its primary fills. `options.own` makes it Basalt's own (the status distance and every accent class
 * a failure); `options.accentClass` names the class a product sets (its rows a failure). `options.base` stays for tests only.
 * Returns `{ ok, failures, advisories }`; a finding names the theme, the mode, the reader, the foreground and the painted background (each with its
 * layers and composited hex), the measured value and the floor, and keeps T9's `subject` and `on`.
 */
export function verifyPalette(def, options = {}) {
  definePalette(def);
  const results = measurePalette(def, options);
  const failures = [];
  const advisories = [];
  for (const r of results) {
    if (r.pass) continue;
    // A held row (T10 build answer 7) is measured and reported under a palette, never a failure; on Basalt's own base (verifyBasalt) it gates.
    if (r.advisory === "held") advisories.push(strip(r));
    else if (r.advisory === "accent" && !(options.own || options.accentClass === r.accent)) advisories.push(strip(r));
    else failures.push(strip(r));
  }
  failures.push(...statusGuards(def, options));
  for (const theme of THEMES) {
    if (!has(def, "button.primary.fill")) continue;
    const { band, worst } = primarySelectionBand(def, theme, options);
    if (!band) failures.push({ kind: "band", theme, mode: "rest", reader: "primary-selection-band", subject: "button.primary", on: "the selected-text bands", ratio: Math.max(worst.inverse.ink, worst.ordinary.ink), floor: 4.5, fg: { layers: ["hook:button.primary.ink"], hex: get(def, "button.primary.ink")[theme] }, bg: { layers: ["selection-fill-inverse", "selection-fill"], hex: "" }, worst });
  }
  // A disabled pair identical to the enabled one (the palette's, or Basalt's where the palette sets none) says nothing: it fails.
  for (const theme of THEMES) {
    const value = resolver(def, theme, "rest", options);
    const off = [get(def, "button.primary.fillDisabled"), get(def, "button.primary.inkDisabled")].map((p) => p && fromHex(p[theme]));
    const on = [has(def, "button.primary.fill") ? fromHex(def.button.primary.fill[theme]) : value("action-primary").c, has(def, "button.primary.ink") ? fromHex(def.button.primary.ink[theme]) : value("action-primary-text").c];
    if (off[0] && off[1] && sameColor(off[0], on[0]) && sameColor(off[1], on[1])) failures.push({ kind: "identical", theme, mode: "rest", reader: "primary-disabled", subject: "button.primary.fillDisabled and inkDisabled", on: "the enabled fill and ink", ratio: 1, floor: Infinity });
  }
  for (const finding of statusDistance(def, options)) (options.own ? failures : advisories).push(finding);
  return { ok: failures.length === 0, failures, advisories };
}

/**
 * The pair table on Basalt's own base: what the tokens build gates on. The rows that gate a named palette only (a primary Button's count and note,
 * a known defect on Basalt's own, logged for the lead) are returned as `reported`, not as failures.
 */
export function verifyBasalt(options = {}) {
  const results = measurePalette(null, options);
  const failures = [];
  const reported = [];
  for (const r of results) {
    if (r.gate === "palette") reported.push(strip(r));
    else if (!r.pass) failures.push(strip(r));
  }
  return { ok: failures.length === 0, failures, reported };
}

// Equal as painted: the same 8-bit sRGB colour (Basalt's own are floats from OKLCH).
const sameColor = (a, b) => Boolean(a && b) && [0, 1, 2].every((i) => Math.round(a[i] * 255) === Math.round(b[i] * 255));

const fmtLayers = (side) => (side ? `${side.layers.join(" over ")}${side.hex ? ` (${side.hex})` : ""}` : "");
const describe = (p) =>
  p.kind === "status"
    ? `${p.theme}: ${p.subject} is ΔEok ${p.ratio.toFixed(4)} from ${p.on}, under the ${p.floor.toFixed(4)} between danger and warning`
    : p.kind === "identical"
      ? `${p.theme}: ${p.subject} are identical to ${p.on}`
      : p.kind === "guard"
        ? `${p.theme}: ${p.subject} fails the ${p.reader} guard on ${p.on} (${Number(p.ratio).toFixed(4)}, needs ${p.floor})`
        : p.kind === "band"
          ? `${p.theme}: neither selected-text band holds on ${p.subject}'s fills (inverse: ${p.worst.inverse.show.toFixed(3)}:1 from the fill, the ink ${p.worst.inverse.ink.toFixed(3)}:1 on it; ordinary: ${p.worst.ordinary.show.toFixed(3)}:1 and ${p.worst.ordinary.ink.toFixed(3)}:1; needs 1.5 and 4.5)`
          : p.kind === "step"
            ? `${p.theme}${p.mode === "more" ? " (more contrast)" : ""}: ${p.reader}: ${fmtLayers(p.fg)} on ${fmtLayers(p.bg)} over ${fmtLayers(p.den?.fg)} on ${fmtLayers(p.den?.bg)} is ${p.ratio.toFixed(4)}x, needs ${p.floor}x`
            : p.kind === "order"
              ? `${p.theme}${p.mode === "more" ? " (more contrast)" : ""}: ${p.reader}: ${p.subject} on ${p.on} is ${p.ratio.toFixed(3)}:1, not above ${p.floor.toFixed(3)}:1`
              : p.kind === "equal"
                ? `${p.theme}${p.mode === "more" ? " (more contrast)" : ""}: ${p.reader}: ${fmtLayers(p.fg)} is not ${fmtLayers(p.bg)} (${p.on})`
                : `${p.theme}${p.mode === "more" ? " (more contrast)" : ""}: ${p.reader}: ${p.subject} on ${p.on} is ${p.ratio.toFixed(3)}:1, needs ${p.floor}:1 (${fmtLayers(p.fg)} on ${fmtLayers(p.bg)})`;

/** Throws when a palette fails under the policy (`{ own, accentClass }`), listing each failing pair and its value. */
export function assertPalette(def, options = {}) {
  const { failures } = verifyPalette(def, options);
  if (failures.length) throw new Error(`palette "${def.id}" fails ${failures.length} pair${failures.length === 1 ? "" : "s"}:\n${failures.map((p) => `  ${describe(p)}`).join("\n")}`);
}

/** One line per pair, for a report. */
export const describePair = describe;

// ---- CSS ----

const RADIUS = { 0: "0px", 2: "var(--basalt-radius-2xs)", 4: "var(--basalt-radius-xs)", 6: "var(--basalt-radius-sm)", 8: "var(--basalt-radius-md)", 12: "var(--basalt-radius-lg)" };
const corners = (value) => (value === undefined ? ["initial", "initial"] : value === "full" ? ["var(--basalt-radius-full)", "var(--basalt-radius-full)"] : value.map((c) => RADIUS[c]));
const pairCss = (pair) => `light-dark(${pair.light.toLowerCase()}, ${pair.dark.toLowerCase()})`;
const rgbAlpha = (hex, alpha) => {
  const [r, g, b] = fromHex(hex).slice(0, 3).map(byte);
  return `rgb(${r} ${g} ${b} / ${alpha})`;
};

/** The declarations of one palette block: every hook (73), `initial` for those the palette leaves unset (the one exception: an unset confirmation mark is
 * `currentColor`). `def` undefined is Basalt's own block, every hook `initial`. */
export function paletteDeclarations(def) {
  const lines = COLOR_HOOKS.map(([path, name]) => {
    const pair = def && get(def, path);
    // A palette that sets no confirmation mark keeps the check's own ink (currentColor in `color` is the inherited ink); Basalt's own block is initial.
    const unset = def && name === CONFIRM_MARK ? "currentColor" : "initial";
    return [name, pair ? pairCss(pair) : unset];
  });
  const [button, buttonLg] = corners(def?.button?.radius);
  const [field, fieldLg] = corners(def?.field?.radius);
  lines.push(["--basalt-button-radius", button], ["--basalt-button-radius-lg", buttonLg], ["--basalt-field-radius", field], ["--basalt-field-radius-lg", fieldLg]);
  lines.push([EDGE_DURATION, def?.field?.edgeHover || def?.field?.edgeActive ? "var(--basalt-duration-fast)" : "initial"]);
  for (const [path, token] of NEUTRAL_HOOKS) {
    const pair = def && get(def, path);
    lines.push([hookName(token), pair ? pairCss(pair) : "initial"]);
  }
  for (const [, token] of STATUS_HOOKS) {
    const sides = THEMES.map((theme) => (def ? statusSteps(def, token, theme) : 0));
    lines.push([hookName(token), sides.some(Boolean) ? `light-dark(${THEMES.map((theme, i) => (sides[i] ? statusHex(token, theme, sides[i]) : `var(--basalt-${token}-${theme})`)).join(", ")})` : "initial"]);
  }
  const surfaces = def && get(def, "neutral.surface");
  const derived = surfaces ? Object.fromEntries(THEMES.map((theme) => [theme, derivedColors(def, theme)])) : null;
  for (const token of DERIVED_TOKENS) {
    if (!derived) lines.push([hookName(token), "initial"]);
    else if (token === "surface-chrome") lines.push([hookName(token), `light-dark(${THEMES.map((t) => rgbAlpha(derived[t][token].hex, derived[t][token].alpha)).join(", ")})`]);
    else lines.push([hookName(token), `light-dark(${derived.light[token]}, ${derived.dark[token]})`]);
  }
  const bands = THEMES.map((theme) => (def ? primarySelectionBand(def, theme).band ?? "inverse" : "inverse"));
  lines.push([SELECTION_FILL, bands.every((b) => b === "inverse") ? "initial" : `light-dark(${THEMES.map((theme, i) => `var(--basalt-${BANDS[theme][bands[i]]})`).join(", ")})`]);
  // The action ink as the scope rule restates it (a constant, so a bundle that never writes Basalt's own block drops the scope rule's strings).
  lines.push([ON_INK, def ? `var(--basalt-button-primary-ink, ${ON_INK_FALLBACK})` : "initial"]);
  // A Secondary's count pill takes its press edge on hover under a palette that sets its own surfaces (T10 build answer 4): secondary ink, in the pair form
  // the scope rule restates, so it follows a theme set inside the palette.
  lines.push([COUNT_EDGE_HOVER, surfaces ? SECONDARY_INK_PAIR : "initial"]);
  return lines;
}

const block = (selector, lines, indent) => `${indent}${selector} {\n${lines.map(([name, v]) => `${indent}  ${name}: ${v};`).join("\n")}\n${indent}}`;

/**
 * The palette choice's chosen word in the first frame, for one id: the theme choice's own three rules (the chosen paint keyed on the root's
 * `data-palette`, its clear while the shared pill slides, one attribute more specific, and the forced-colours form, as specific as the first
 * and after it), so the result never depends on which sheet loads last. `names` lets the HTML skill write the same rules in its own classes.
 */
export function chosenWordCss(id, names = {}) {
  const n = {
    root: ":root",
    choice: ".basalt-palette-choice",
    item: "",
    pill: "var(--_pill)",
    pillEdge: "var(--_pill-edge)",
    slide: "[data-slide]",
    ...names,
  };
  const chosen = id === "basalt" ? `${n.root}[data-palette="basalt"] ${n.choice} ${n.item}[data-value="basalt"], ${n.root}:not([data-palette]) ${n.choice} ${n.item}[data-value="basalt"]` : `${n.root}[data-palette="${id}"] ${n.choice} ${n.item}[data-value="${id}"]`;
  const sliding = id === "basalt"
    ? `${n.root}[data-palette="basalt"] ${n.choice} ${n.slide} ${n.item}[data-value="basalt"], ${n.root}:not([data-palette]) ${n.choice} ${n.slide} ${n.item}[data-value="basalt"]`
    : `${n.root}[data-palette="${id}"] ${n.choice} ${n.slide} ${n.item}[data-value="${id}"]`;
  return [
    `  ${chosen} { background: var(--basalt-chosen-fill, ${n.pill}); color: var(--basalt-chosen-ink, var(--basalt-text-primary)); font-weight: var(--basalt-font-weight-semibold); box-shadow: ${n.pillEdge}; }`,
    `  @media (prefers-reduced-motion: no-preference) and (forced-colors: none) { ${sliding} { background: transparent; box-shadow: none; } }`,
    `  @media (forced-colors: active) { ${chosen} { forced-color-adjust: none; background: Highlight; color: HighlightText; box-shadow: none; } }`,
  ].join("\n");
}

/**
 * The CSS for a list of palettes, inside `@layer basalt`: per palette, one block that declares every hook as a `light-dark()` pair (or `initial`),
 * its more-contrast reset, all behind `@supports (color: light-dark(white, black))` so a palette is whole or absent; then the palette choice's
 * first-frame rules for each id. Verifies each palette first under the policy (`{ own, accentClass }`) and throws on a failure, so it proves what it
 * emits. `options.chosenWord` writes the choice's rules in other class names (the HTML skill's); `false` leaves them out.
 */
export function paletteCss(defs, options = {}) {
  for (const def of defs) assertPalette(def, options);
  const out = ["@layer basalt {", "  @supports (color: light-dark(white, black)) {"];
  for (const def of defs) {
    const selector = `[data-palette="${def.id}"]`;
    out.push(block(selector, paletteDeclarations(def), "    "));
    out.push(`    @media (prefers-contrast: more) { ${selector} { ${MORE_CONTRAST_RESET.map((name) => `${name}: initial;`).join(" ")} } }`);
  }
  out.push("  }");
  if (options.chosenWord !== false) for (const def of defs) out.push(chosenWordCss(def.id, options.chosenWord || {}));
  out.push("}", "");
  return out.join("\n");
}

/**
 * Basalt's own block (every hook `initial`, so `basalt` inside any palette is Basalt), then the scope rule: on any `[data-palette]` element every hooked
 * token, the plates and the chrome, and every token that follows one, restated as a light-dark() pair of the two theme blocks' declarations, so a scope
 * that is not a theme element resolves the tokens in its own palette (section 2.3); and its more-contrast twin. components.css and compose.mjs carry it.
 */
export function basaltPaletteCss() {
  return [
    "@layer basalt {",
    "  @supports (color: light-dark(white, black)) {",
    block('[data-palette="basalt"]', paletteDeclarations(undefined), "    "),
    // A scope in a palette but basalt (build answer 6): a basalt element takes Basalt's own block only, and an empty attribute names no palette.
    block('[data-palette]:where(:not([data-palette="basalt"], [data-palette=""]))', SCOPE.rule, "    "),
    `    @media (prefers-contrast: more) {\n${block('[data-palette]:where(:not([data-palette="basalt"], [data-palette=""]))', SCOPE.more, "      ")}\n    }`,
    "  }",
    "}",
    "",
  ].join("\n");
}

// ---- The ground, for the browser's chrome colour ----

/** The page colour a palette sets, `{ light, dark }` (`#rrggbb`), or null for a palette that sets no surface. */
export function paletteGround(def) {
  const pair = get(def, "neutral.surface.0");
  return pair ? { light: pair.light.toLowerCase(), dark: pair.dark.toLowerCase() } : null;
}

// ---- JSON ----

/** The frozen definition, its ground, the policy and the engine's version as JSON (verified first under the same policy). */
export function paletteJson(def, options = {}, extra = {}) {
  assertPalette(def, options);
  const { advisories } = verifyPalette(def, options);
  return `${JSON.stringify({ id: def.id, engine: ENGINE, policy: { own: Boolean(options.own), accentClass: options.accentClass ?? null }, ground: paletteGround(def), palette: def, moves: extra.moves ?? [], advisories: advisories.map(describe), ...(extra.input ? { input: extra.input } : {}) }, null, 2)}\n`;
}

// ---- Swift ----

const swiftCamel = (s) => s.replace(/^--basalt-(palette-)?/, "").replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const swiftNum = (n) => {
  const r = Math.round(n * 1e6) / 1e6;
  return `${r}`;
};
const swiftRGBA = (hex) => {
  const [r, g, b] = fromHex(hex);
  return `Basalt.RGBA(red: ${swiftNum(r)}, green: ${swiftNum(g)}, blue: ${swiftNum(b)}, alpha: 1)`;
};
const swiftCorner = (c) => (c === "full" ? "Basalt.Radius.full" : `${c}`);

/** The Swift property for each T9 colour hook, in `Basalt.Palette`'s order (not the web-only confirmation mark). */
export const SWIFT_COLOR_NAMES = COLOR_HOOKS.filter(([, name]) => !WEB_ONLY_HOOKS.includes(name)).map(([, name]) => swiftCamel(name));
/** The Swift property for each T10 token hook and plate (`surface0`, `textPrimary`, `statusDanger`, `plate0`). */
export const SWIFT_TOKEN_NAMES = [...TOKEN_HOOKS, ...DERIVED_HOOKS.filter((n) => !n.endsWith("chrome"))].map(swiftCamel);

/** The same values as a `Basalt.Palette` initialiser (the type is in Tokens.swift). Verifies first under the policy. */
export function paletteSwift(def, options = {}) {
  assertPalette(def, options);
  const args = [`id: ${JSON.stringify(def.id)}`];
  for (const [path, name] of COLOR_HOOKS) {
    const pair = get(def, path);
    if (WEB_ONLY_HOOKS.includes(name)) continue;
    // Qualified names, so the expression compiles in an app after `import BasaltTokens` as well as inside the package.
    if (pair) args.push(`${swiftCamel(name)}: Basalt.ThemedColor(light: ${swiftRGBA(pair.light)}, dark: ${swiftRGBA(pair.dark)})`);
  }
  const b = def.button?.radius;
  if (b) args.push(`buttonRadius: ${b === "full" ? "Basalt.Radius.full" : swiftCorner(b[0])}`, `buttonRadiusLarge: ${b === "full" ? "Basalt.Radius.full" : swiftCorner(b[1])}`);
  const f = def.field?.radius;
  if (f) args.push(`fieldRadius: ${swiftCorner(f[0])}`, `fieldRadiusLarge: ${swiftCorner(f[1])}`);
  for (const [path, token] of NEUTRAL_HOOKS) {
    const pair = get(def, path);
    if (pair) args.push(`${swiftCamel(token)}: Basalt.ThemedColor(light: ${swiftRGBA(pair.light)}, dark: ${swiftRGBA(pair.dark)})`);
  }
  for (const [, token] of STATUS_HOOKS) {
    const sides = THEMES.map((theme) => statusSteps(def, token, theme));
    if (!sides.some(Boolean)) continue;
    // A side that did not move is Basalt's own token.
    const side = (theme, i) => (sides[i] ? swiftRGBA(statusHex(token, theme, sides[i])) : `Basalt.Colors.${swiftCamel(token)}.${theme}`);
    args.push(`${swiftCamel(token)}: Basalt.ThemedColor(light: ${side("light", 0)}, dark: ${side("dark", 1)})`);
  }
  if (get(def, "neutral.surface")) {
    const derived = Object.fromEntries(THEMES.map((theme) => [theme, derivedColors(def, theme)]));
    for (const level of [0, 1, 2, 3]) args.push(`plate${level}: Basalt.ThemedColor(light: ${swiftRGBA(derived.light[`plate-${level}`])}, dark: ${swiftRGBA(derived.dark[`plate-${level}`])})`);
  }
  return `Basalt.Palette(\n  ${args.join(",\n  ")}\n)`;
}
