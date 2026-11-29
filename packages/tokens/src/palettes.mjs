// Palettes (cimip-gaps-3 T9, DECISIONS 403): a named set of values for a closed list of hooks, chosen beside the theme. This module is the one
// definer, verifier and emitter: `definePalette` checks a definition's shape, `verifyPalette` measures every pair the decision's matrix names
// against Basalt's resolved surfaces and inks, `paletteCss` emits only what passes, and `paletteSwift` writes the same values for SwiftUI.
// It has no dependencies (hex arithmetic). `./palette-base.js` is written by packages/tokens/build.mjs from the theme tokens: Basalt's surfaces,
// washes, plates, inks and status colours as sRGB floats, so a palette verified in the browser gets the same numbers as one verified at build.
//
// Nothing here runs at import beyond defining constants.

import { base as BASALT } from "./palette-base.js";

const ID = /^[a-z][a-z0-9-]{0,31}$/;
const HEX = /^#[0-9a-f]{6}$/i;
const CORNERS = [0, 2, 4, 6, 8, 12];
const THEMES = ["light", "dark"];

// ---- The hooks: the definition's key, the custom property it writes ----

/** Every colour hook, in the order a palette block writes them: [path in the definition, custom property]. */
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
/** Every hook a palette block declares (the private duration included). */
export const HOOKS = [...COLOR_HOOKS.map(([, name]) => name), ...SHAPE_HOOKS, EDGE_DURATION];
/** The hooks that stand in for a line that steps under more contrast: reset to Basalt's there. Outline's two edges are decorative (no 3:1 floor, take A′
 * PR 1), so a palette may set a quiet one, and it must still step in the mode. */
export const MORE_CONTRAST_RESET = ["--basalt-chosen-edge", "--basalt-button-secondary-edge", "--basalt-button-secondary-edge-hover", "--basalt-button-outline-edge", "--basalt-button-outline-edge-hover", "--basalt-field-edge", "--basalt-field-edge-hover", "--basalt-field-edge-active"];

// The definition's shape: a key that is a pair, a nested group, or one of the two shape keys.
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
};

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

function walk(id, node, shape, where) {
  if (typeof node !== "object" || node === null || Array.isArray(node)) fail(id, `${where || "the definition"} is not an object`);
  for (const [key, value] of Object.entries(node)) {
    const at = where ? `${where}.${key}` : key;
    const kind = shape[key];
    if (kind === undefined) fail(id, `unknown key ${at}${at.startsWith("button.danger") ? " (danger has no hook: status colours are never a palette's)" : ""}`);
    if (value === undefined) continue;
    if (kind === "id") continue;
    if (kind === "pair") {
      if (typeof value !== "object" || value === null) fail(id, `${at} is not a { light, dark } pair`);
      for (const key2 of Object.keys(value)) if (!THEMES.includes(key2)) fail(id, `${at} has an unknown key ${key2}: a pair is { light, dark }`);
      for (const theme of THEMES) {
        if (typeof value[theme] !== "string" || !HEX.test(value[theme])) fail(id, `${at}.${theme} must be an opaque #rrggbb colour (no alpha), not ${JSON.stringify(value[theme])}`);
      }
    } else if (kind === "button-radius") checkCorner(id, at, value, true);
    else if (kind === "field-radius") checkCorner(id, at, value, false);
    else if (kind === "press") {
      if (value !== "scale" && value !== "none") fail(id, `${at} is "scale" or "none"`);
    } else walk(id, value, kind, at);
  }
}

const has = (def, path) => get(def, path) !== undefined;

/**
 * Checks a definition's shape and returns it frozen: an id of lowercase letters, digits and hyphens starting with a letter (32 at most; `basalt`
 * is Basalt's own look and is never defined), opaque `#rrggbb` pairs, no unknown key, corners from the allowed steps, and the sets that come
 * together (so no ink is ever measured against a fill it was not chosen for). Throws on the first fault, naming it.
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
  return deepFreeze(structuredClone(def));
}

function deepFreeze(node) {
  if (node && typeof node === "object") {
    for (const value of Object.values(node)) deepFreeze(value);
    Object.freeze(node);
  }
  return node;
}

// ---- Colour arithmetic: sRGB floats [r, g, b, a] ----

const fromHex = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255, 1];
/** `top` drawn over `under` (opaque), in sRGB, as a browser composites it. */
const over = (top, under) => {
  const a = top[3] ?? 1;
  return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
};
const withAlpha = (c, a) => [c[0], c[1], c[2], a];
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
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

// ---- The surfaces a pair is measured on (the decision's S) ----

const LEVELS_AND_WELLS = ["surface-page", "surface-raised", "surface-overlay", "surface-top", "surface-sunken", "surface-sunken-strong", "surface-well-2", "surface-well-3"];
const LEVELS = ["surface-0", "surface-1", "surface-2", "surface-3"];
const PLATES = ["plate-0", "plate-1", "plate-2", "plate-3"];

function surfacesOf(colors) {
  const pick = (name) => {
    const c = colors[name];
    if (!c) throw new Error(`palette verifier: the base has no colour ${name}`);
    return c;
  };
  const levels = LEVELS_AND_WELLS.map((name) => [name, pick(name)]);
  const washed = levels.flatMap(([name, c]) => ["state-hover", "state-selected"].map((wash) => [`${wash} over ${name}`, over(pick(wash), c)]));
  // The pill is the same fill at every level (surface-top, and in dark the selected wash over it); the page plate is surface-raised, already a level.
  const plates = [...PLATES.map((name) => [name, pick(name)]), ["the pill", pick("pill")]];
  return {
    levels,
    all: [...levels, ...washed, ...plates],
    pill: [["the pill", pick("pill")], ["the page plate", pick("surface-raised")]],
    chrome: [["the chrome over white", over(pick("surface-chrome"), [1, 1, 1, 1])], ["the chrome over black", over(pick("surface-chrome"), [0, 0, 0, 1])]],
    selectedOverLevels: levels.map(([name, c]) => [`state-selected over ${name}`, over(pick("state-selected"), c)]),
    raised: [["surface-raised", pick("surface-raised")]],
    // A Secondary's three fills with no palette fill (take A′, PR 1): each level's plate, and it under the hover and the selected wash as one colour.
    secondaryPlates: PLATES.flatMap((name) => [[name, pick(name)], [`state-hover over ${name}`, over(pick("state-hover"), pick(name))], [`state-selected over ${name}`, over(pick("state-selected"), pick(name))]]),
    pick,
  };
}

/**
 * Measures every pair of the decision's matrix (section 7) for both themes. `options.base` is the surfaces and inks to measure on, Basalt's own by
 * default (a later round hands in a palette's own neutrals). The status distance (ΔEok from danger, warning and success, against that theme's
 * danger-to-warning distance) is an advisory for an app's palette and a failure for Basalt's own (`options.own`).
 * Returns `{ ok, failures, advisories }`; each entry names the theme, the subject, what it was measured on, the ratio and the floor.
 */
export function verifyPalette(def, options = {}) {
  definePalette(def);
  const base = options.base ?? BASALT;
  const failures = [];
  const advisories = [];
  for (const theme of THEMES) {
    const colors = base[theme];
    const S = surfacesOf(colors);
    const value = (path) => {
      const pair = get(def, path);
      return pair ? fromHex(pair[theme]) : undefined;
    };
    const measure = (subject, color, onto, floor, list = failures) => {
      for (const [on, bg] of onto) {
        const fg = color[3] < 1 ? over(color, bg) : color;
        const ratio = contrast(fg, bg);
        if (ratio < floor) list.push({ kind: "contrast", theme, subject, on, ratio, floor });
      }
    };
    const amount = base.amount ?? 0.72;
    const both = (subject, path, onto, floor) => {
      const c = value(path);
      if (!c) return;
      measure(subject, c, onto, floor);
      measure(`${subject} at ${amount}`, withAlpha(c, amount), onto, floor);
    };
    const one = (subject, path, onto, floor) => {
      const c = value(path);
      if (c) measure(subject, c, onto, floor);
    };

    one("link.ink", "link.ink", [...S.all, ...S.chrome], 4.5);
    one("link.underline", "link.underline", S.all, 3);
    one("chosen.line", "chosen.line", S.levels, 3);
    const chosenFill = value("chosen.fill");
    if (chosenFill) {
      one("chosen.ink", "chosen.ink", [["chosen.fill", chosenFill]], 4.5);
      for (const name of ["border-focus", "status-danger", "status-warning", "status-success", "text-tertiary"]) measure(name, S.pick(name), [["chosen.fill", chosenFill]], 3);
    } else {
      one("chosen.ink", "chosen.ink", [...S.pill, ...S.all], 4.5);
    }
    const checkedFill = value("checked.fill");
    if (checkedFill) {
      one("checked.ink", "checked.ink", [["checked.fill", checkedFill]], 4.5);
      if (value("checked.edge")) one("checked.edge", "checked.edge", S.all, 3);
      else measure("checked.fill", checkedFill, S.all, 3);
    }
    one("mark", "mark", [...S.all, ...S.chrome], 3);

    const primary = ["fill", "fillHover", "fillPress"].map((k) => [`button.primary.${k}`, value(`button.primary.${k}`)]).filter(([, c]) => c);
    if (primary.length) {
      const ink = value("button.primary.ink");
      measure("button.primary.ink", ink, primary, 4.5);
      measure(`button.primary.ink at ${amount}`, withAlpha(ink, amount), primary, 4.5);
      if (value("button.primary.edge")) one("button.primary.edge", "button.primary.edge", S.all, 3);
      else for (const [name, c] of primary) measure(name, c, S.all, 3);
    }
    // A disabled pair identical to the enabled one (the palette's, or Basalt's where the palette sets none) says nothing: it fails.
    const off = [value("button.primary.fillDisabled"), value("button.primary.inkDisabled")];
    const on = [value("button.primary.fill") ?? S.pick("action-primary"), value("button.primary.ink") ?? S.pick("action-primary-text")];
    if (off[0] && off[1] && sameColor(off[0], on[0]) && sameColor(off[1], on[1])) {
      failures.push({ kind: "identical", theme, subject: "button.primary.fillDisabled and inkDisabled", on: "the enabled fill and ink", ratio: 1, floor: Infinity });
    }

    // Take A′, PR 1: a palette's Secondary fill is proved on its three fills, rest, hover and press, each the palette's or derived from Basalt's wash (the
    // fill under state-hover or state-selected, as one colour, as the CSS mixes it): its ink and the ink at opacity-amount, primary and secondary text at
    // 4.5:1 on all three; the count pill's edge, the input boundary at 3:1 on rest and hover and secondary ink at 3:1 on the press fill, where the pill's
    // edge is secondary ink. The fill itself is decorative (the label names the button): no 3:1 floor. With no fill, its ink is proved on the plates and
    // their derived hover and press fills.
    const secondaryFill = value("button.secondary.fill");
    let fills = null;
    if (secondaryFill) {
      const hover = value("button.secondary.fillHover") ?? over(S.pick("state-hover"), secondaryFill);
      const press = value("button.secondary.fillPress") ?? over(S.pick("state-selected"), secondaryFill);
      fills = [["button.secondary.fill", secondaryFill], [value("button.secondary.fillHover") ? "button.secondary.fillHover" : "the fill under state-hover", hover], [value("button.secondary.fillPress") ? "button.secondary.fillPress" : "the fill under state-selected", press]];
      both("button.secondary.ink", "button.secondary.ink", fills, 4.5);
      for (const name of ["text-primary", "text-secondary"]) measure(name, S.pick(name), fills, 4.5);
      measure("border-input", S.pick("border-input"), fills.slice(0, 2), 3);
      measure("the count pill's edge on the press fill (text-secondary)", S.pick("text-secondary"), fills.slice(2), 3);
    } else {
      both("button.secondary.ink", "button.secondary.ink", S.secondaryPlates, 4.5);
    }
    both("button.outline.ink", "button.outline.ink", S.all, 4.5);
    // Outline's two edges are decorative, as the hairline is (take A′, PR 1): no 3:1 floor. They step under more contrast (MORE_CONTRAST_RESET).
    one("button.ghost.ink", "button.ghost.ink", S.all, 4.5);
    one("button.ghost.inkHover", "button.ghost.inkHover", S.all, 4.5);
    for (const key of ["edge", "edgeHover", "edgeActive"]) one(`field.${key}`, `field.${key}`, S.all, 3);
    // The confirmation mark (DECISIONS 468, question 8): a glyph, at 3:1 on every level, well and wash (S.all), and on the Secondary's three fills at rest,
    // hovered and pressed: the palette's own where it sets them, else each level's plate and it under the two washes (S.secondaryPlates). Ghost and outline
    // are transparent, so their hover and press are the washes over a level, already in S.all.
    one("confirm.mark", "confirm.mark", [...S.all, ...(fills ?? S.secondaryPlates)], 3);

    // The status distance. Its subjects are every colour the palette sets, lines and edges included, except an ink only ever drawn on the
    // palette's own fill and the disabled pair.
    const status = ["status-danger", "status-warning", "status-success"].map((name) => [name, S.pick(name)]);
    const floor = deltaEok(S.pick("status-danger"), S.pick("status-warning"));
    const exempt = new Set(["checked.ink", "button.primary.ink", "button.primary.fillDisabled", "button.primary.inkDisabled"]);
    if (chosenFill) exempt.add("chosen.ink");
    if (secondaryFill) exempt.add("button.secondary.ink");
    for (const [path] of COLOR_HOOKS) {
      const c = value(path);
      if (!c || exempt.has(path)) continue;
      for (const [name, s] of status) {
        const distance = deltaEok(c, s);
        if (distance < floor) (options.own ? failures : advisories).push({ kind: "status", theme, subject: path, on: name, ratio: distance, floor });
      }
    }
  }
  return { ok: failures.length === 0, failures, advisories };
}

// Equal as painted: the same 8-bit sRGB colour (Basalt's own are floats from OKLCH).
const sameColor = (a, b) => Boolean(a && b) && [0, 1, 2].every((i) => Math.round(a[i] * 255) === Math.round(b[i] * 255));

const describe = (p) =>
  p.kind === "status"
    ? `${p.theme}: ${p.subject} is ΔEok ${p.ratio.toFixed(4)} from ${p.on}, under the ${p.floor.toFixed(4)} between danger and warning`
    : p.kind === "identical"
      ? `${p.theme}: ${p.subject} are identical to ${p.on}`
      : `${p.theme}: ${p.subject} on ${p.on} is ${p.ratio.toFixed(3)}:1, needs ${p.floor}:1`;

/** Throws when a palette fails, listing each failing pair and its ratio. */
export function assertPalette(def, options = {}) {
  const { failures } = verifyPalette(def, options);
  if (failures.length) throw new Error(`palette "${def.id}" fails ${failures.length} pair${failures.length === 1 ? "" : "s"}:\n${failures.map((p) => `  ${describe(p)}`).join("\n")}`);
}

/** One line per pair, for a report. */
export const describePair = describe;

// ---- CSS ----

const RADIUS = { 0: "0px", 2: "var(--basalt-radius-2xs)", 4: "var(--basalt-radius-xs)", 6: "var(--basalt-radius-sm)", 8: "var(--basalt-radius-md)", 12: "var(--basalt-radius-lg)" };
const corners = (value) => (value === undefined ? ["initial", "initial"] : value === "full" ? ["var(--basalt-radius-full)", "var(--basalt-radius-full)"] : value.map((c) => RADIUS[c]));

/** The declarations of one palette block: every hook, `initial` for those the palette leaves unset (the one exception: an unset confirmation mark is
 * `currentColor`). `def` undefined is Basalt's own block, every hook `initial`. */
export function paletteDeclarations(def) {
  const lines = COLOR_HOOKS.map(([path, name]) => {
    const pair = def && get(def, path);
    // A palette that sets no confirmation mark keeps the check's own ink (currentColor in `color` is the inherited ink); Basalt's own block is initial.
    const unset = def && name === CONFIRM_MARK ? "currentColor" : "initial";
    return [name, pair ? `light-dark(${pair.light.toLowerCase()}, ${pair.dark.toLowerCase()})` : unset];
  });
  const [button, buttonLg] = corners(def?.button?.radius);
  const [field, fieldLg] = corners(def?.field?.radius);
  lines.push(["--basalt-button-radius", button], ["--basalt-button-radius-lg", buttonLg], ["--basalt-field-radius", field], ["--basalt-field-radius-lg", fieldLg]);
  lines.push([EDGE_DURATION, def?.field?.edgeHover || def?.field?.edgeActive ? "var(--basalt-duration-fast)" : "initial"]);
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
 * first-frame rules for each id. Verifies each palette first and throws on a failure, so this is the only emitter and it proves what it emits.
 * `options.chosenWord` writes the choice's rules in other class names (the HTML skill's); `false` leaves them out.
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

/** Basalt's own block: every hook `initial`, so `basalt` inside any palette is Basalt. components.css carries it. */
export function basaltPaletteCss() {
  return ["@layer basalt {", "  @supports (color: light-dark(white, black)) {", block('[data-palette="basalt"]', paletteDeclarations(undefined), "    "), "  }", "}", ""].join("\n");
}

// ---- Swift ----

const swiftCamel = (s) => s.replace(/^--basalt-/, "").replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const swiftNum = (n) => {
  const r = Math.round(n * 1e6) / 1e6;
  return `${r}`;
};
const swiftRGBA = (hex) => {
  const [r, g, b] = fromHex(hex);
  return `Basalt.RGBA(red: ${swiftNum(r)}, green: ${swiftNum(g)}, blue: ${swiftNum(b)}, alpha: 1)`;
};
const swiftCorner = (c) => (c === "full" ? "Basalt.Radius.full" : `${c}`);

/** The Swift property for each colour hook, in `Basalt.Palette`'s order. */
export const SWIFT_COLOR_NAMES = COLOR_HOOKS.filter(([, name]) => !WEB_ONLY_HOOKS.includes(name)).map(([, name]) => swiftCamel(name));

/** The same values as a `Basalt.Palette` initialiser (the type is in Tokens.swift). */
export function paletteSwift(def) {
  definePalette(def);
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
  return `Basalt.Palette(\n  ${args.join(",\n  ")}\n)`;
}
