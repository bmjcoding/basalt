// Types for the message tint (chat round, PR 4; Fable's decision, section 2.9). Copied into dist/js/message-tint.d.ts by build.mjs.

/** A preset's id. */
export type MessageTintPresetId = "neutral" | "cobalt" | "slate" | "stone" | "pine" | "plum";
/** What a reader chose: a preset, or a hue (0 to 360) and a strength (0 to 100; 0 is Neutral, 1 to 45 quiet, 46 to 100 filled). */
export type MessageTintChoice = { readonly preset: MessageTintPresetId } | { readonly hue: number; readonly strength: number };
export type MessageTintKind = "neutral" | "quiet" | "filled";
export type MessageTintTheme = "light" | "dark";

/** One measured pair of the tint's table, on the hex that is painted. */
export interface MessageTintPair {
  readonly theme: MessageTintTheme;
  /** `inks`, `selection`, `selection-band`, `line`, `ring` or `dots`. */
  readonly row: string;
  readonly subject: string;
  readonly on: string;
  /** The WCAG ratio, raw. */
  readonly ratio: number;
  readonly floor: number;
  /** False for a row measured and reported, not gated (the filled band's 1.5:1 from its ground, until the decider rules). */
  readonly gate: boolean;
  readonly pass: boolean;
}

/** A theme's correction: the fill's lightness as chosen and as shown, and each pair it cleared with its ratio both ways. */
export interface MessageTintCorrection {
  readonly theme: MessageTintTheme;
  readonly direction: "darker" | "lighter";
  readonly from: { readonly lightness: number; readonly hex: string };
  readonly to: { readonly lightness: number; readonly hex: string };
  readonly pairs: readonly { readonly row: string; readonly subject: string; readonly on: string; readonly floor: number; readonly chosen: number; readonly shown: number }[];
}

/** A status the fill is close to (T9's policy): ΔEok under danger-to-warning in that theme. Words for the reader, never a failure for a custom choice. */
export interface MessageTintAdvisory {
  readonly kind: "status";
  readonly theme: MessageTintTheme;
  readonly status: "status-danger" | "status-warning" | "status-success";
  readonly distance: number;
  readonly floor: number;
}

/** The hooks' values in one theme: a hex, a Basalt token (`var(--basalt-…)`), or null where the hook is not set. */
export type MessageTintColors = Readonly<Record<string, string | null>>;

/** What `messageTint` returns, frozen. */
export interface MessageTint {
  readonly ok: boolean;
  readonly engine: string;
  readonly kind: MessageTintKind;
  /** The preset's name, or "Custom". */
  readonly name: string;
  readonly choice: MessageTintChoice;
  readonly hue: number;
  readonly strength: number;
  /** Null for Neutral and for a result that is not `ok`. */
  readonly colors: { readonly light: MessageTintColors; readonly dark: MessageTintColors } | null;
  readonly corrected: readonly MessageTintCorrection[];
  readonly advisories: readonly MessageTintAdvisory[];
  /** The gated pairs still under their floor when `ok` is false. */
  readonly failures: readonly MessageTintPair[];
  readonly pairs: readonly MessageTintPair[];
  readonly reported: readonly MessageTintPair[];
  /** Per theme, whether the failure glyph and the failed rim under more contrast are `status-danger` (true) or the bubble's ink and the mode's rim. */
  readonly marks: Readonly<Record<MessageTintTheme, { readonly danger: boolean; readonly onFill: number; readonly onWash: number }>>;
}

export interface MessageTintPreset { readonly id: MessageTintPresetId; readonly name: string; readonly hue: number; readonly strength: number }
export interface MessageTintStop { readonly hue: number; readonly light: string; readonly dark: string }

/** An input `messageTint` cannot take; `path` names it. */
export declare class MessageTintInputError extends Error {
  readonly path: string;
  constructor(path: string, message: string);
}

export declare const MESSAGE_TINT_ENGINE: string;
export declare const MESSAGE_TINT_HOOKS: readonly string[];
/** The six presets, in the setting's order. */
export declare function messageTintPresets(): readonly MessageTintPreset[];
/** True when `value` is a choice `messageTint` takes. */
export declare function isMessageTintChoice(value: unknown): value is MessageTintChoice;
/** A tint from a choice, derived, proved and corrected in both themes; invalid input throws a `MessageTintInputError`. */
export declare function messageTint(choice: MessageTintChoice): MessageTint;
/** The hooks as `light-dark()` pairs for an element's style; empty for Neutral, a result that is not `ok`, or one the engine did not make. */
export declare function messageTintStyle(result: MessageTint | null | undefined): Record<string, string>;
/** A preset's swatch colours (`--_message-swatch-theirs`, `--_message-swatch-yours`); empty for Neutral. */
export declare function messageTintSwatchStyle(result: MessageTint | null | undefined): Record<string, string>;
/** The hue slider's scale: twelve stops, 0° to 360°, the fill shown at strength 65 in each theme. */
export declare function messageTintStrip(): readonly MessageTintStop[];
