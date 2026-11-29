// derivePalette (cimip-gaps-3 T10, DECISIONS 422, sections 5 and 6): a ground hue and strength and an optional accent hue in, a frozen palette
// definition out, with every move the correction made and every pair that still fails. It corrects only what it derived, by lightness alone, on a
// 0.005 grid counted from each value's seed, and the result's `ok`, `failures` and `advisories` come from the real verifyPalette run on the final
// definition. No dependency and nothing run at import beyond defining constants and functions.

import { STEP, STATUS_REACH, checkShape, definePalette, fitChroma, fromHex, measurePalette, oklchToHex, primarySelectionBand, remeasure, toHex, toOklch, verifyPalette } from "./palettes.js";
import { seeds as SEEDS, accentClasses as ACCENT_CLASSES } from "./palette-base.js";
import { NEUTRAL_HOOKS, STATUS_HOOKS } from "./palette-hooks.js";

const THEMES = ["light", "dark"];
const ID = /^[a-z][a-z0-9-]{0,31}$/;
const INPUT_KEYS = ["id", "ground", "accent", "pin", "correct", "own", "accentClass"];
/** The reach of a neutral or accent value's correction, in steps. */
const REACH = 60;
const SWEEPS = 4;

/** An input the derivation cannot take: thrown, never returned. `path` names the input. */
export class PaletteInputError extends Error {
  constructor(path, message) {
    super(`derivePalette: ${path}: ${message}`);
    this.name = "PaletteInputError";
    this.path = path;
  }
}

/** A colour's OKLCH hue, for "our blue is #2563eb". */
export function hueOf(hex) {
  if (typeof hex !== "string" || !/^#[0-9a-f]{6}$/i.test(hex)) throw new PaletteInputError("hueOf", `${JSON.stringify(hex)} is not an opaque #rrggbb colour`);
  return toOklch(fromHex(hex))[2];
}

// ---- The model (the draft's curves) ----

const GROUNDS = new Set(["surface-0", "surface-1", "surface-2", "surface-3", "surface-sunken", "surface-sunken-strong", "art-tone-1", "art-tone-2"]);
const FILLS = new Set(["action-primary", "action-primary-hover", "action-primary-press"]);

/** A Basalt lightness carried through the ground's curve. */
export function groundLightness(theme, L, strength) {
  const s = strength / 100;
  if (s === 0) return L;
  if (theme === "dark") {
    const lift = 0.22 * s ** 0.6;
    const f3 = lift ** 3;
    return Math.cbrt(f3 + L ** 3 * (1 - f3));
  }
  return L * (1 - 0.025 * s);
}

/** The chroma a neutral step takes at the ground hue. */
function groundChroma(theme, token, strength) {
  const s = strength / 100;
  if (GROUNDS.has(token)) return (theme === "dark" ? 0.048 : 0.025) * s;
  if (FILLS.has(token)) return 0.03 * s;
  return 0.022 * s;
}

// The accent's role targets at the accent hue (OKLCH [L, C]), and its on-fill ink seeds (the draft's).
const ACCENT_TARGETS = {
  light: {
    "link.ink": [0.45, 0.15], "link.underline": [0.54, 0.12], "chosen.line": [0.5, 0.16], "chosen.ink": [0.44, 0.15], mark: [0.5, 0.16], "checked.fill": [0.44, 0.16],
    "button.primary.fill": [0.44, 0.16], "button.primary.fillHover": [0.39, 0.15], "button.primary.fillPress": [0.35, 0.14], "field.edgeHover": [0.54, 0.12], "field.edgeActive": [0.44, 0.16],
  },
  dark: {
    "link.ink": [0.82, 0.12], "link.underline": [0.68, 0.11], "chosen.line": [0.78, 0.14], "chosen.ink": [0.84, 0.11], mark: [0.78, 0.14], "checked.fill": [0.8, 0.14],
    "button.primary.fill": [0.8, 0.14], "button.primary.fillHover": [0.86, 0.12], "button.primary.fillPress": [0.72, 0.14], "field.edgeHover": [0.68, 0.11], "field.edgeActive": [0.8, 0.14],
  },
};
const ON_FILL = { light: [0.995, 0.004], dark: [0.13, 0.025] };
const ON_FILL_PATHS = ["checked.ink", "button.primary.ink"];

// ---- The correction's parties, by rank: the most specific first ----

const RANK = [
  ["neutral.art.tone1", "neutral.art.tone2", "neutral.art.tone3", "neutral.art.tone4"],
  ["neutral.chart.heat1", "neutral.chart.heat2", "neutral.chart.heat3", "neutral.chart.heat4", "neutral.chart.litTop", "neutral.chart.litMid", "neutral.chart.litBase"],
  ["status.danger", "status.warning", "status.success"],
  ["checked.fill", "button.primary.fill", "button.primary.fillHover", "button.primary.fillPress"],
  ["link.ink", "link.underline", "chosen.line", "chosen.ink", "mark", "checked.ink", "button.primary.ink", "field.edgeHover", "field.edgeActive"],
  ["neutral.action.primary", "neutral.action.primaryHover", "neutral.action.primaryPress"],
  ["neutral.action.primaryText"],
  ["neutral.text.tertiary"],
  ["neutral.text.secondary"],
  ["neutral.text.primary"],
].flatMap((group, rank) => group.map((path) => [path, rank]));
const RANK_OF = new Map(RANK);
const ORDER = RANK.map(([path]) => path);
const GROUND = /^(surface-|state-hover$|state-selected$|plate-|pill$|white$|black$)/;

const get = (node, path) => path.split(".").reduce((n, k) => (n == null ? undefined : n[k]), node);
const set = (node, path, value) => {
  const keys = path.split(".");
  let n = node;
  for (const k of keys.slice(0, -1)) n = n[k] ??= {};
  n[keys.at(-1)] = value;
};
const wrap = (h) => ((h % 360) + 360) % 360;

function validate(input) {
  if (typeof input !== "object" || input === null || Array.isArray(input)) throw new PaletteInputError("input", "is not an object");
  for (const key of Object.keys(input)) if (!INPUT_KEYS.includes(key)) throw new PaletteInputError(key, `is not an input (the inputs are ${INPUT_KEYS.join(", ")})`);
  if (typeof input.id !== "string" || !ID.test(input.id)) throw new PaletteInputError("id", `${JSON.stringify(input.id)} must match ${ID}`);
  if (input.id === "basalt") throw new PaletteInputError("id", "basalt is reserved for Basalt's own look");
  let ground = null;
  if (input.ground !== undefined) {
    const g = input.ground;
    if (typeof g !== "object" || g === null) throw new PaletteInputError("ground", "is { hue, strength }");
    for (const key of Object.keys(g)) if (key !== "hue" && key !== "strength") throw new PaletteInputError(`ground.${key}`, "is not an input (a ground is { hue, strength })");
    if (typeof g.hue !== "number" || !Number.isFinite(g.hue)) throw new PaletteInputError("ground.hue", `must be a finite number of degrees, not ${String(g.hue)}`);
    if (typeof g.strength !== "number" || !Number.isFinite(g.strength)) throw new PaletteInputError("ground.strength", `must be a finite number from 0 to 100, not ${String(g.strength)}`);
    if (g.strength < 0 || g.strength > 100) throw new PaletteInputError("ground.strength", `${g.strength} is outside 0 to 100 (it is not clamped)`);
    ground = { hue: wrap(g.hue), strength: g.strength };
  }
  let accent = null;
  if (input.accent !== undefined) {
    if (typeof input.accent !== "number" || !Number.isFinite(input.accent)) throw new PaletteInputError("accent", `must be a finite number of degrees, not ${String(input.accent)}`);
    accent = wrap(input.accent);
  }
  if (input.pin !== undefined) {
    if (typeof input.pin !== "object" || input.pin === null) throw new PaletteInputError("pin", "is part of a definition");
    if ("id" in input.pin || "status" in input.pin) throw new PaletteInputError("pin", "may not hold the id or a status (status colours are never a palette's)");
    try {
      checkShape(input.pin, "pin");
    } catch (error) {
      throw new PaletteInputError("pin", error.message.replace(/^palette "\(pin\)": /, ""));
    }
  }
  for (const key of ["correct", "own"]) if (input[key] !== undefined && typeof input[key] !== "boolean") throw new PaletteInputError(key, "is true or false");
  if (input.accentClass !== undefined && !ACCENT_CLASSES.includes(input.accentClass)) throw new PaletteInputError("accentClass", `${JSON.stringify(input.accentClass)} is not an accent class Basalt ships (${ACCENT_CLASSES.join(", ")})`);
  return { id: input.id, ground, accent, pin: input.pin, correct: input.correct ?? true, own: Boolean(input.own), accentClass: input.accentClass };
}

/** Every pinned path (each a pair or a shape key), from a pin. */
function pinnedPaths(pin, prefix = "", out = new Set()) {
  if (!pin) return out;
  for (const [key, value] of Object.entries(pin)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (value && typeof value === "object" && !Array.isArray(value) && !("light" in value || "dark" in value)) pinnedPaths(value, path, out);
    else out.add(path);
  }
  return out;
}

function merge(target, source) {
  for (const [key, value] of Object.entries(source ?? {})) {
    if (value && typeof value === "object" && !Array.isArray(value) && !("light" in value || "dark" in value)) target[key] = merge({ ...target[key] }, value);
    else target[key] = structuredClone(value);
  }
  return target;
}

/**
 * Derives a palette. Invalid input throws a PaletteInputError naming it; a valid definition that fails returns `ok: false`. The palette is always
 * returned, frozen; no emitter publishes a failing one.
 */
export function derivePalette(input) {
  const { id, ground, accent, pin, correct, own, accentClass } = validate(input);
  const policy = { own, accentClass };
  const def = { id };
  // The seeds: [L, C, h] for every value the derivation writes, per theme. The correction moves L from here on a 0.005 grid.
  const seeds = { light: new Map(), dark: new Map() };
  if (ground && ground.strength > 0) {
    for (const [path, token] of NEUTRAL_HOOKS) {
      const pair = {};
      for (const theme of THEMES) {
        const lch = [groundLightness(theme, SEEDS[theme][token][0], ground.strength), groundChroma(theme, token, ground.strength), ground.hue];
        seeds[theme].set(path, lch);
        pair[theme] = oklchToHex(lch);
      }
      set(def, path, pair);
    }
  }
  if (accent !== null) {
    for (const path of [...Object.keys(ACCENT_TARGETS.light), ...ON_FILL_PATHS]) {
      const pair = {};
      for (const theme of THEMES) {
        const [L, C] = ON_FILL_PATHS.includes(path) ? ON_FILL[theme] : ACCENT_TARGETS[theme][path];
        seeds[theme].set(path, [L, C, accent]);
        pair[theme] = oklchToHex([L, C, accent]);
      }
      set(def, path, pair);
    }
  }
  const pinned = pinnedPaths(pin);
  merge(def, pin);
  for (const path of pinned) for (const theme of THEMES) seeds[theme].delete(path);
  // A palette that pins its surfaces keeps them; the plates follow them.
  try {
    definePalette(def);
  } catch (error) {
    throw new PaletteInputError("pin", error.message.replace(/^palette "[^"]*": /, ""));
  }

  const moves = [];
  const exhausted = [];
  if (correct) correctPalette(def, seeds, pinned, policy, moves, exhausted);

  const palette = definePalette(def);
  const verdict = verifyPalette(palette, policy);
  const failures = suggestAll(verdict.failures, palette, pinned, policy);
  return deepFreeze({ ok: verdict.ok, palette, failures, advisories: verdict.advisories, moves, exhausted, input: { id, ground, accent, correct, own, accentClass: accentClass ?? null } });
}

function deepFreeze(node) {
  if (node && typeof node === "object" && !Object.isFrozen(node)) {
    for (const value of Object.values(node)) deepFreeze(value);
    Object.freeze(node);
  }
  return node;
}

// ---- The correction (section 6) ----

const lum = (hex) => {
  const c = fromHex(hex.slice(0, 7));
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
};

/** The movable party a failing result belongs to, and which way it moves (+1 lighter, -1 darker), or null. */
function ownerOf(r, movable) {
  const statusOk = (path) => !path.startsWith("status.") || r.bg.layers.every((l) => GROUND.test(l.split("@")[0]));
  const pick = (paths) => paths.filter((p) => movable.has(`${r.theme}|${p}`) && statusOk(p)).sort((a, b) => RANK_OF.get(a) - RANK_OF.get(b))[0];
  if (r.kind === "step") {
    // A failing step row belongs to the ink in its numerator, which moves away from its ground; the denominator's ink never moves for it.
    const path = pick(r.fg.sources);
    return path ? { path, dir: lum(r.fg.hex) >= lum(r.bg.hex) ? 1 : -1 } : null;
  }
  if (r.kind === "order") {
    const later = pick(r.fg.sources);
    if (later) return { path: later, dir: lum(r.fg.hex) >= lum(r.bg.hex) ? 1 : -1 };
    const earlier = pick(r.below?.fg?.sources ?? []);
    return earlier ? { path: earlier, dir: lum(r.below.fg.hex) >= lum(r.bg.hex) ? -1 : 1 } : null;
  }
  if (r.kind !== "contrast") return null;
  const fg = pick(r.fg.sources);
  const bg = pick(r.bg.sources);
  const path = [fg, bg].filter(Boolean).sort((a, b) => RANK_OF.get(a) - RANK_OF.get(b))[0];
  if (!path) return null;
  const away = path === fg && !(bg && path === bg) ? lum(r.fg.hex) >= lum(r.bg.hex) : lum(r.bg.hex) > lum(r.fg.hex);
  return { path, dir: away ? 1 : -1 };
}

function correctPalette(def, seeds, pinned, policy, moves, exhausted) {
  const movable = new Set();
  const surfaces = Boolean(def.neutral?.surface);
  for (const theme of THEMES) {
    for (const path of ORDER) {
      if (pinned.has(path)) continue;
      if (path.startsWith("status.")) {
        if (surfaces) movable.add(`${theme}|${path}`);
      } else if (seeds[theme].has(path)) movable.add(`${theme}|${path}`);
    }
  }
  // The selected-text band is fixed before anything moves: the inverse band, unless on the seeds all three primary fills show only the ordinary band.
  const band = Object.fromEntries(THEMES.map((theme) => [theme, def.button?.primary?.fill ? primarySelectionBand(def, theme, { visibleOnly: true }).band ?? "inverse" : "inverse"]));
  const options = { ...policy, band };
  const offsets = new Map();
  const valueAt = (theme, path, k) => {
    if (path.startsWith("status.")) return k;
    const [L, C, h] = seeds[theme].get(path);
    if (L + k * STEP < 0 || L + k * STEP > 1) return null;
    return oklchToHex(fitChroma([L + k * STEP, C, h]));
  };
  const apply = (target, theme, path, k) => {
    if (path.startsWith("status.")) {
      const name = path.split(".")[1];
      target.status ??= {};
      target.status[name] = { ...target.status[name], [theme]: k };
      if (k === 0) {
        delete target.status[name][theme];
        if (!Object.keys(target.status[name]).length) delete target.status[name];
        if (!Object.keys(target.status).length) delete target.status;
      }
    } else get(target, path)[theme] = valueAt(theme, path, k);
  };
  // A held row (T10 build answer 7) is reported, never corrected: it owns no move and is in no guard.
  const failingOf = (results) => results.filter((r) => !r.pass && r.advisory !== "held" && !(r.advisory === "accent" && !(policy.own || policy.accentClass === r.accent)));
  let results = measurePalette(def, options);
  const reasons = new Map();
  for (let sweep = 0; sweep < SWEEPS; sweep++) {
    let moved = false;
    for (const theme of THEMES) {
      for (const path of ORDER) {
        const key = `${theme}|${path}`;
        if (!movable.has(key)) continue;
        const mine = failingOf(results).map((r) => [r, ownerOf(r, movable)]).filter(([r, o]) => o && o.path === path && r.theme === theme);
        if (!mine.length) continue;
        const dirs = new Set(mine.map(([, o]) => o.dir));
        if (dirs.size > 1) {
          reasons.set(key, { theme, path, why: "opposed", best: best(mine.map(([r]) => r)) });
          continue;
        }
        const dir = [...dirs][0];
        const passed = new Set(results.filter((r) => r.pass && r.advisory !== "held").map((r) => r.key));
        const reach = path.startsWith("status.") ? STATUS_REACH : REACH;
        const before = mine.map(([r]) => r);
        let found = null;
        let closest = null;
        let why = "reach";
        for (let k = 1; k <= reach; k++) {
          const offset = dir * k;
          if (valueAt(theme, path, offset) === null) break;
          const candidate = structuredClone(def);
          apply(candidate, theme, path, offset);
          // A move that would change which band selected text on the primary fills shows is not made.
          if (def.button?.primary?.fill && (primarySelectionBand(candidate, theme, { visibleOnly: true }).band ?? "inverse") !== band[theme]) {
            why = "guard";
            continue;
          }
          if (path.startsWith("status.") && statusGuardFails(candidate, theme, path)) {
            why = "guard";
            continue;
          }
          const next = measurePalette(candidate, options);
          const failing = failingOf(next);
          const stillMine = failing.filter((r) => r.theme === theme && ownerOf(r, movable)?.path === path);
          const regressed = failing.some((r) => passed.has(r.key));
          const cleared = before.filter((r) => next.find((n) => n.key === r.key)?.pass);
          if (!closest || cleared.length > closest.cleared) closest = { cleared: cleared.length, best: best(stillMine.length ? stillMine : before.map((r) => next.find((n) => n.key === r.key) ?? r)) };
          if (!stillMine.length && !regressed) {
            found = { offset, next, candidate };
            break;
          }
          if (regressed) why = "regress";
        }
        if (!found) {
          reasons.set(key, { theme, path, why: why === "regress" ? "guard" : why, best: closest?.best ?? best(before) });
          continue;
        }
        const from = path.startsWith("status.") ? 0 : get(def, path)[theme];
        const previous = offsets.get(key) ?? 0;
        if (previous === found.offset) continue;
        apply(def, theme, path, found.offset);
        offsets.set(key, found.offset);
        reasons.delete(key);
        const cleared = before.map((r) => ({ reader: r.reader, mode: r.mode, on: r.on, subject: r.subject, before: r.ratio, after: found.next.find((n) => n.key === r.key)?.ratio, floor: r.floor }));
        const seedL = path.startsWith("status.") ? null : seeds[theme].get(path)[0];
        moves.push({
          theme,
          path,
          from: path.startsWith("status.") ? `${previous} steps` : from,
          to: path.startsWith("status.") ? `${found.offset} steps` : get(def, path)[theme],
          steps: found.offset,
          lightness: Math.round(found.offset * STEP * 1e4) / 1e4,
          ...(seedL !== null ? { seed: oklchToHex(fitChroma(seeds[theme].get(path))) } : {}),
          cleared,
        });
        results = found.next;
        moved = true;
      }
    }
    if (!moved) break;
  }
  for (const entry of reasons.values()) exhausted.push(entry);
}

function best(list) {
  if (!list.length) return null;
  const worst = list.reduce((a, r) => (r.ratio / (r.floor || 1) < a.ratio / (a.floor || 1) ? r : a));
  return { reader: worst.reader, mode: worst.mode, on: worst.on, subject: worst.subject, ratio: worst.ratio, floor: worst.floor };
}

function statusGuardFails(def, theme, path) {
  const { failures } = verifyPalette(definePalette(def), {});
  return failures.some((f) => f.kind === "guard" && f.theme === theme && f.subject === path && f.reader !== "status-step");
}

/**
 * A failure owned by a pinned value carries the nearest lightness of that value that passes this pair, as a suggestion, not applied. The value is the
 * pinned party among the pair's foreground and background layers (a pinned ink, a pinned fill under a mark). Each candidate is substituted into the
 * definition and the same row's same pair measured again as it is painted (fix pass 1: `@amount` and every layer included), so a suggestion always
 * clears the pair it names.
 */
function suggestAll(findings, palette, pinned, policy) {
  if (!pinned.size) return findings;
  const id = (r) => `${r.theme}|${r.mode}|${r.reader}|${r.on}|${r.subject}`;
  const failing = new Map(measurePalette(palette, policy).filter((r) => !r.pass && (r.kind === "contrast" || r.kind === "step")).map((r) => [id(r), r]));
  return findings.map((f) => {
    const r = failing.get(id(f));
    if (!r) return f;
    // A step's denominator counts too (fix pass 2): a pinned resting Ghost ink that removes the ink step is the pinned value to advise on.
    const den = r.den ? [...(r.den.fg.sources ?? []), ...(r.den.bg.sources ?? [])] : [];
    // Every pinned source the pair names is tried in turn (fix pass 3, Astra's third review): when the first cannot clear the row (a pinned primary
    // ink already at the step's largest numerator), another pinned value may.
    const paths = [...new Set([...r.fg.sources, ...r.bg.sources, ...den])].filter((p) => pinned.has(p) && get(palette, p)?.[r.theme]);
    for (const path of paths) {
      const [L, C, h] = toOklch(fromHex(get(palette, path)[r.theme]));
      // Advice searches the whole lightness range (fix pass 2, Astra's finding 4): REACH caps only what the derivation changes on its own.
      for (let k = 1; k <= Math.ceil(1 / STEP); k++) {
        for (const dir of [1, -1]) {
          const next = L + dir * k * STEP;
          if (next < 0 || next > 1) continue;
          const hex = oklchToHex(fitChroma([next, C, h]));
          const candidate = structuredClone(palette);
          // A fresh pair, so a value pinned as the same object at two paths moves at this path alone.
          set(candidate, path, { ...get(candidate, path), [r.theme]: hex });
          if (remeasure(candidate, r, policy)?.pass) return { ...f, suggestion: { path, theme: f.theme, hex, lightness: Math.round(next * 1e4) / 1e4, note: "the nearest lightness of this pinned value that passes this pair as it is painted; not applied (a pinned value is never moved)" } };
        }
      }
    }
    return f;
  });
}

export { toHex };
