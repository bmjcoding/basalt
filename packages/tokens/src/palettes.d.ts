// Types for the palette module (cimip-gaps-3 T9, DECISIONS 403; T10, DECISIONS 422). Copied into dist/js/palettes.d.ts by build.mjs.

/** An opaque sRGB colour, `#rrggbb`. */
export type Hex = `#${string}`;
/** A colour for each theme. */
export interface Pair { light: Hex; dark: Hex }
/** A corner step a palette may choose. */
export type Corner = 0 | 2 | 4 | 6 | 8 | 12;
/** Whole steps of 0.005 OKLCH lightness from Basalt's own status colour, -12 to 12; absent is 0. Never a colour. */
export interface Steps { light?: number; dark?: number }

/** The neutral hooks (T10): each group is whole or absent. */
export interface PaletteNeutrals {
  surface?: { 0: Pair; 1: Pair; 2: Pair; 3: Pair; sunken: Pair; sunkenStrong: Pair };
  text?: { primary: Pair; secondary: Pair; tertiary: Pair; disabled: Pair };
  action?: { primary: Pair; primaryHover: Pair; primaryPress: Pair; primaryText: Pair };
  chart?: { heat1: Pair; heat2: Pair; heat3: Pair; heat4: Pair; litTop: Pair; litMid: Pair; litBase: Pair };
  art?: { tone1: Pair; tone2: Pair; tone3: Pair; tone4: Pair };
}

/** A palette: values for the closed list of hooks. Every key is optional; an unset hook keeps Basalt's paint. */
export interface PaletteDefinition {
  /** Lowercase letters, digits and hyphens, starting with a letter, 32 at most. `basalt` is reserved for Basalt's own look. */
  id: string;
  link?: { ink?: Pair; underline?: Pair };
  chosen?: { line?: Pair; fill?: Pair; ink?: Pair; edge?: Pair };
  checked?: { fill?: Pair; ink?: Pair; edge?: Pair };
  /** The brand mark's colour, for a `BrandSvg tone="brand"` or `.basalt-brand-mark`. */
  mark?: Pair;
  button?: {
    primary?: { fill?: Pair; fillHover?: Pair; fillPress?: Pair; ink?: Pair; edge?: Pair; fillDisabled?: Pair; inkDisabled?: Pair };
    secondary?: { fill?: Pair; fillHover?: Pair; fillPress?: Pair; ink?: Pair; edge?: Pair; edgeHover?: Pair };
    outline?: { ink?: Pair; edge?: Pair; edgeHover?: Pair };
    ghost?: { ink?: Pair; inkHover?: Pair };
    /** The two corner steps (where Basalt draws 6, then 8), the first not above the second, or `full` for a capsule. */
    radius?: readonly [Corner, Corner] | "full";
    /** @deprecated Ignored since 29 Nov 2026: Basalt no longer scales a press. Accepted so existing palettes still validate. */
    press?: "scale" | "none";
  };
  field?: { edge?: Pair; edgeHover?: Pair; edgeActive?: Pair; radius?: readonly [Corner, Corner] };
  /**
   * The confirmation (DECISIONS 468): `mark` is the ink of the check that lands when the reader's own action finishes (a copy's check, a file row's Sent
   * mark), then settles to its own ink. A glyph only, proved at 3:1, never a word. Unset, a palette's check keeps its own ink (no blue); Basalt's own look
   * draws Basalt's confirmation ink. Web only: nothing in the Swift package draws a done state.
   */
  confirm?: { mark?: Pair };
  /** The neutral surfaces, inks, action set, chart marks and art tones (T10). */
  neutral?: PaletteNeutrals;
  /** A status's lightness correction for a tinted ground: steps only, never a colour. A step other than zero needs `neutral.surface`. */
  status?: { danger?: Steps; warning?: Steps; success?: Steps };
}

/** One side of a measured pair: its layers (top first) and the colour they composite to. */
export interface PaletteSide { layers: readonly string[]; hex: string }

/** One measured pair (or guard) under its floor. */
export interface PaletteFinding {
  kind: "contrast" | "step" | "order" | "equal" | "status" | "identical" | "guard" | "band";
  theme: "light" | "dark";
  /** `rest`, or `more` (prefers-contrast: more). */
  mode?: "rest" | "more";
  /** The row of the pair table (or the guard) that measured it. */
  reader?: string;
  /** Not set by the verifier: the assertion a row comes from is in contrast-pairs-from.js (ROW_FROM), out of the shipped bundle. */
  from?: string;
  /** The colour measured: a definition path (`link.ink`) or a Basalt token (`border-focus`). */
  subject: string;
  /** What it was measured on, or for the status distance, which status colour. */
  on: string;
  fg?: PaletteSide;
  bg?: PaletteSide;
  /** The WCAG ratio, raw; for a step row the ratio of two ratios; for the status distance, ΔEok. */
  ratio: number;
  /** The floor it needed. */
  floor: number;
  /** For a pinned value that fails: the nearest lightness that passes this pair, not applied. */
  suggestion?: { path: string; theme: "light" | "dark"; hex: Hex; lightness: number; note: string };
}
/** T9's name for a finding. */
export type PalettePair = PaletteFinding;

/** sRGB floats `[r, g, b, alpha]`, by token name, for each theme: what the verifier measures on. */
export interface PaletteBase {
  amount: number;
  chromeAlpha: { light: number; dark: number };
  light: Record<string, readonly number[]>;
  dark: Record<string, readonly number[]>;
}

/** The policy every emitter verifies under. */
export interface PalettePolicy {
  /** Basalt's own palette: the status distance and every accent class a failure, not an advisory. */
  own?: boolean;
  /** The accent class the product sets (`cobalt`): its rows a failure, not an advisory. */
  accentClass?: string;
}

export interface VerifyOptions extends PalettePolicy {
  /** The colours to measure on. Basalt's own by default; for tests only. */
  base?: PaletteBase;
}

export interface ChosenWordNames { root?: string; choice?: string; item?: string; pill?: string; pillEdge?: string; slide?: string }

/** What `derivePalette` takes. */
export interface DerivePaletteInput {
  id: string;
  /** The ground: a hue in degrees and a strength from 0 to 100. */
  ground?: { hue: number; strength: number };
  /** An accent hue in degrees: links, the chosen line and ink, the mark, the checked pair, the primary Button and a field's hover and active edge. */
  accent?: number;
  /** Values the caller writes: kept exactly, never moved by the correction. */
  pin?: Omit<PaletteDefinition, "id" | "status">;
  /** Correct what was derived (lightness only). Default true. */
  correct?: boolean;
  own?: boolean;
  accentClass?: string;
}
/** One value the correction moved. */
export interface PaletteMove {
  theme: "light" | "dark";
  path: string;
  from: string;
  to: string;
  /** Whole 0.005 lightness steps from the seed. */
  steps: number;
  lightness: number;
  seed?: Hex;
  cleared: readonly { reader: string; mode: "rest" | "more"; on: string; subject: string; before: number; after?: number; floor: number }[];
}
/** A value the correction could not bring to a pass: left at its seed. */
export interface PaletteExhausted {
  theme: "light" | "dark";
  path: string;
  why: "reach" | "opposed" | "guard";
  best: { reader: string; mode: "rest" | "more"; on: string; subject: string; ratio: number; floor: number } | null;
}
export interface DerivedPalette {
  ok: boolean;
  /** Frozen, always returned; no emitter publishes a failing one. */
  palette: Readonly<PaletteDefinition>;
  failures: readonly PaletteFinding[];
  advisories: readonly PaletteFinding[];
  moves: readonly PaletteMove[];
  exhausted: readonly PaletteExhausted[];
  input: { id: string; ground: { hue: number; strength: number } | null; accent: number | null; correct: boolean; own: boolean; accentClass: string | null };
}

/** An input the derivation cannot take; `path` names it. */
export declare class PaletteInputError extends Error {
  readonly path: string;
  constructor(path: string, message: string);
}

export declare const COLOR_HOOKS: readonly (readonly [string, string])[];
export declare const NEUTRAL_HOOKS: readonly (readonly [string, string])[];
export declare const STATUS_HOOKS: readonly (readonly [string, string])[];
export declare const SHAPE_HOOKS: readonly string[];
export declare const EDGE_DURATION: string;
export declare const TOKEN_HOOKS: readonly string[];
export declare const DERIVED_HOOKS: readonly string[];
export declare const SELECTION_FILL: string;
export declare const ON_INK: string;
export declare const COUNT_EDGE_HOVER: string;
export declare const HOOKS: readonly string[];
/** A code block's language marks under a palette (DECISIONS 488, section 10): one property a mark, `--basalt-palette-lang-<id>`. */
export declare const LANGUAGE_MARK_HOOKS: readonly string[];
/** Each language mark under a palette: whether it is drawn, and each ink under 3:1 on one of the palette's three wells. */
export declare function languageMarksUnder(def: PaletteDefinition | undefined, options?: object): Record<string, { drawn: boolean; failures: { theme: "light" | "dark"; well: string; ink: string; ratio: number }[] }>;
export declare const MORE_CONTRAST_RESET: readonly string[];
export declare const SWIFT_COLOR_NAMES: readonly string[];
export declare const SWIFT_TOKEN_NAMES: readonly string[];
export declare const ENGINE: string;
export declare const STEP: number;
export declare const STATUS_REACH: number;
/** The colour hooks the Swift palette does not carry (the confirmation mark: nothing in the Swift package draws a done state). */
export declare const WEB_ONLY_HOOKS: readonly string[];

/** Checks a definition's shape and returns it frozen; throws on a bad id, a non-hex colour, an unknown key, a bad corner, a set that must come together, a partial neutral group or a bad status step. */
export declare function definePalette<T extends PaletteDefinition>(def: T): Readonly<T>;
/** The shape check alone, for a derivation's pin. */
export declare function checkShape(node: object, where?: string, id?: string): void;
/** Runs the pair table on a palette's effective colours, both themes and both modes, then the guards. */
export declare function verifyPalette(def: PaletteDefinition, options?: VerifyOptions): { ok: boolean; failures: PaletteFinding[]; advisories: PaletteFinding[] };
/** The pair table on Basalt's own base; the rows that gate a named palette only are `reported`. */
export declare function verifyBasalt(options?: VerifyOptions): { ok: boolean; failures: PaletteFinding[]; reported: PaletteFinding[] };
/** Throws when a palette fails under the policy, listing each failing pair and its value. */
export declare function assertPalette(def: PaletteDefinition, options?: VerifyOptions): void;
/** One line describing a finding. */
export declare function describePair(pair: PaletteFinding): string;
/** Which selected-text band a palette's primary fills take in one theme, and each band's worst numbers. */
export declare function primarySelectionBand(def: PaletteDefinition | null, theme: "light" | "dark", options?: VerifyOptions & { visibleOnly?: boolean }): { band: "inverse" | "ordinary" | null; worst: { inverse: { show: number; ink: number }; ordinary: { show: number; ink: number } } | null };
/** Every property a palette block declares (73), with its value or `initial` (`currentColor` for `--basalt-confirm-mark` in a palette that leaves it unset). */
export declare function paletteDeclarations(def: PaletteDefinition | undefined): [string, string][];
/** The palette choice's three first-frame rules for one id. */
export declare function chosenWordCss(id: string, names?: ChosenWordNames): string;
/** The CSS for a list of palettes; verifies each first under the policy and throws on a failure. */
export declare function paletteCss(defs: readonly PaletteDefinition[], options?: VerifyOptions & { chosenWord?: ChosenWordNames | false }): string;
/** Basalt's own block (every hook initial), the scope rule and its more-contrast twin. */
export declare function basaltPaletteCss(): string;
/** The same values as a `Basalt.Palette` initialiser; verifies first under the policy. */
export declare function paletteSwift(def: PaletteDefinition, options?: PalettePolicy): string;
/** The frozen definition, its ground, the policy and the engine's version, as JSON; verifies first under the policy. */
export declare function paletteJson(def: PaletteDefinition, options?: PalettePolicy, extra?: { moves?: readonly PaletteMove[]; input?: object }): string;
/** The plates (opaque hex) and the chrome (the page at its alpha) a palette's surfaces give, in one theme. */
export declare function derivedColors(def: PaletteDefinition, theme: "light" | "dark"): Record<string, string | { hex: Hex; alpha: number }>;
/** A status colour moved by whole lightness steps from Basalt's own, as hex. */
export declare function statusHex(token: "status-danger" | "status-warning" | "status-success", theme: "light" | "dark", steps: number): Hex;
/** Every result of the pair table on a definition (or on Basalt's own base, with null), both themes and both modes. */
export declare function measurePalette(def: PaletteDefinition | null, options?: VerifyOptions): (PaletteFinding & { pass: boolean; key: string })[];
/** The page colour a palette sets, or null for one that sets no surface. */
export declare function paletteGround(def: PaletteDefinition): { light: Hex; dark: Hex } | null;
/** A palette from a ground hue and strength and an optional accent hue; invalid input throws a PaletteInputError. */
export declare function derivePalette(input: DerivePaletteInput): DerivedPalette;
/** A colour's OKLCH hue. */
export declare function hueOf(hex: string): number;
/** A token sheet with every palette hook taken off. */
export declare function stripPaletteHooks(css: string): string;
/** The WCAG contrast of two sRGB colours, raw. */
export declare function contrast(a: readonly number[], b: readonly number[]): number;
/** ΔEok between two sRGB colours. */
export declare function deltaEok(a: readonly number[], b: readonly number[]): number;

// The message tint (chat round, PR 4): the same declarations as `@srasyndicate/basalt-tokens/message-tint`.
export { messageTint, messageTintStyle, messageTintSwatchStyle, messageTintPresets, messageTintStrip, isMessageTintChoice, MessageTintInputError, MESSAGE_TINT_ENGINE, MESSAGE_TINT_HOOKS } from "./message-tint.js";
export type { MessageTint, MessageTintChoice, MessageTintKind, MessageTintPair, MessageTintCorrection, MessageTintAdvisory, MessageTintPreset, MessageTintPresetId, MessageTintStop, MessageTintColors, MessageTintTheme } from "./message-tint.js";
