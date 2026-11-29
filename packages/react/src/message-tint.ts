import * as React from "react";

// ---- The bubble colors (chat round, PR 4; Fable's decision, sections 2.9 and 2.10) ----
// A reader may tint the two bubble fills of a messenger thread: a new named colour role, neutral by default, derived and proved by one function in the
// tokens package (`messageTint`) before anything is painted. This module holds Basalt's own types for it, the on-demand loader of that engine (a neutral
// thread never loads it) and `useMessageTint`, which keeps a reader's validated choice. Nothing runs when this module loads.

export type MessageTintPresetId = "neutral" | "cobalt" | "slate" | "stone" | "pine" | "plum";
/** What a reader chose: a preset, or a hue (0 to 360) and a strength (0 to 100; 0 is Neutral, 1 to 45 a quiet tint, 46 to 100 a filled one). */
export type MessageTintChoice = { readonly preset: MessageTintPresetId } | { readonly hue: number; readonly strength: number };
export type MessageTintKind = "neutral" | "quiet" | "filled";

/** A theme's correction, as the engine made it: the pairs it cleared, each with its ratio as chosen and as shown. */
export interface MessageTintCorrection {
  readonly theme: "light" | "dark";
  readonly direction: "darker" | "lighter";
  readonly pairs: readonly { readonly subject: string; readonly on: string; readonly floor: number; readonly chosen: number; readonly shown: number }[];
}
/** A status the fill is close to: words for the reader, never a failure for a custom choice. */
export interface MessageTintAdvisory {
  readonly kind: "status";
  readonly theme: "light" | "dark";
  readonly status: "status-danger" | "status-warning" | "status-success";
  readonly distance: number;
  readonly floor: number;
}
/** What `messageTint` returns (the part Basalt's React reads): frozen, proved in both themes. */
export interface MessageTint {
  readonly ok: boolean;
  readonly kind: MessageTintKind;
  /** The preset's name, or "Custom". */
  readonly name: string;
  readonly choice: MessageTintChoice;
  readonly hue: number;
  readonly strength: number;
  readonly colors: { readonly light: Readonly<Record<string, string | null>>; readonly dark: Readonly<Record<string, string | null>> } | null;
  readonly corrected: readonly MessageTintCorrection[];
  readonly advisories: readonly MessageTintAdvisory[];
}
export interface MessageTintPreset { readonly id: MessageTintPresetId; readonly name: string; readonly hue: number; readonly strength: number }

/** The engine, as this package reads it. */
export interface MessageTintEngine {
  messageTint(choice: MessageTintChoice): MessageTint;
  messageTintPresets(): readonly MessageTintPreset[];
  messageTintStrip(): readonly { readonly hue: number; readonly light: string; readonly dark: string }[];
  messageTintSwatchStyle(result: MessageTint | null | undefined): Record<string, string>;
  isMessageTintChoice(value: unknown): boolean;
}

/** Neutral: no hook is set, and every pixel is the neutral thread. */
export const NEUTRAL_TINT: MessageTintChoice = { preset: "neutral" };

// The engine loads on first need (a choice that is not Neutral, or the setting opened), as one promise; a failed load is let go so the next need asks again.
let loading: Promise<MessageTintEngine> | undefined;
/** Loads the tint's engine on demand (the tokens package's `message-tint`, without the palette verifier). Call it early, on the setting's first hover or focus, to have it ready. */
export function loadMessageTint(): Promise<MessageTintEngine> {
  loading ??= import("@srasyndicate/basalt-tokens/message-tint").then((engine): MessageTintEngine => engine as unknown as MessageTintEngine).catch((error) => { loading = undefined; throw error; });
  return loading;
}

const PRESET_IDS: readonly string[] = ["neutral", "cobalt", "slate", "stone", "pine", "plum"];
/** A choice's shape, checked without the engine: a preset id, or a hue and a strength in range. The engine checks it again before it derives. */
export function readMessageTintChoice(value: unknown): MessageTintChoice | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const keys = Object.keys(value);
  const v = value as Record<string, unknown>;
  if (keys.length === 1 && typeof v.preset === "string" && PRESET_IDS.includes(v.preset)) return { preset: v.preset as MessageTintPresetId };
  if (keys.length === 2 && typeof v.hue === "number" && typeof v.strength === "number" && Number.isFinite(v.hue) && Number.isFinite(v.strength) && v.hue >= 0 && v.hue <= 360 && v.strength >= 0 && v.strength <= 100) {
    return { hue: v.hue, strength: v.strength };
  }
  return null;
}
/** Neutral: the Neutral preset, or a custom choice at strength 0. */
export const isNeutralTint = (choice: MessageTintChoice) => ("preset" in choice ? choice.preset === "neutral" : choice.strength === 0);

export interface UseMessageTintOptions {
  /** Where the choice is kept, in `localStorage`. Default "basalt-message-tint". Give `null` to keep it in memory only. */
  storageKey?: string | null;
  /** The choice before one is read, and when nothing is stored. Default Neutral. A product may set another. */
  defaultChoice?: MessageTintChoice;
}

export interface MessageTintState {
  /** The reader's choice, validated. */
  choice: MessageTintChoice;
  /** The proved result for `Messenger`'s `tint`: null while Neutral, while the engine loads, and for a choice that could not be made to pass. */
  tint: MessageTint | null;
  /** Keeps a new choice (stored, then derived). Anything that is not a choice is Neutral. */
  setChoice: (choice: MessageTintChoice) => void;
}

const read = (key: string | null): MessageTintChoice | null => {
  if (!key) return null;
  try {
    const raw = window.localStorage.getItem(key);
    return raw == null ? null : readMessageTintChoice(JSON.parse(raw));
  } catch {
    return null;
  }
};
const write = (key: string | null, choice: MessageTintChoice) => {
  if (!key) return;
  try { window.localStorage.setItem(key, JSON.stringify(choice)); } catch { /* a full or refused store keeps the choice for this page only */ }
};

/**
 * Keeps a reader's bubble colors: a validated choice, kept in `localStorage` (`storageKey`, default "basalt-message-tint"), falling back to Neutral on
 * anything it cannot read. The engine is a dynamic import, so a neutral thread never loads it. The stored choice is read after the first render (the
 * server's render and the first frame are the default), so only colour changes after hydration. Pass `tint` to `Messenger`, and `choice` and `setChoice`
 * to `MessageTintPicker`.
 */
export function useMessageTint({ storageKey = "basalt-message-tint", defaultChoice = NEUTRAL_TINT }: UseMessageTintOptions = {}): MessageTintState {
  const fallback = readMessageTintChoice(defaultChoice) ?? NEUTRAL_TINT;
  const [choice, setChoiceState] = React.useState<MessageTintChoice>(fallback);
  const [tint, setTint] = React.useState<MessageTint | null>(null);
  // The newest derivation wins: a slow load for an older choice never paints over a newer one.
  const turn = React.useRef(0);
  const derive = React.useCallback((next: MessageTintChoice) => {
    const mine = ++turn.current;
    if (isNeutralTint(next)) { setTint(null); return; }
    loadMessageTint().then((engine) => {
      if (mine !== turn.current) return;
      let result: MessageTint | null = null;
      try { result = engine.isMessageTintChoice(next) ? engine.messageTint(next) : null; } catch { result = null; }
      setTint(result && result.ok && result.kind !== "neutral" ? result : null);
    }, () => { if (mine === turn.current) setTint(null); });
  }, []);
  React.useEffect(() => {
    const stored = read(storageKey) ?? fallback;
    setChoiceState(stored);
    derive(stored);
    if (!storageKey) return undefined;
    // Another tab of the same app changed it: follow.
    const onStorage = (event: StorageEvent) => {
      if (event.key !== storageKey) return;
      const next = read(storageKey) ?? fallback;
      setChoiceState(next);
      derive(next);
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
    // The fallback is read once per key: a new object each render must not re-read the store.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey, derive]);
  const setChoice = React.useCallback((next: MessageTintChoice) => {
    const valid = readMessageTintChoice(next) ?? NEUTRAL_TINT;
    setChoiceState(valid);
    write(storageKey, valid);
    derive(valid);
  }, [storageKey, derive]);
  return { choice, tint, setChoice };
}
