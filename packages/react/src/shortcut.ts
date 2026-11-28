// A shortcut written as "⌘K", "Ctrl+K" or "Mod+Shift+P", read four ways: the keys to draw as chips, the words a screen reader says
// ("Command K"), the ARIA shortcut syntax ("Meta+K"), and which of a table of shortcuts a key event presses. Plain functions with
// nothing run at import, so a menu row can describe its shortcut without loading the chips.
//
// Bound and prose (m3 X2, DECISIONS 405 and 409). A chip that stands for a key the app binds is bound: each key keeps its identity and
// takes this machine's form, in the chips, the words and `aria-keyshortcuts` alike (⌃ ⌥ ⇧ on Apple's systems; Ctrl, Alt, Shift elsewhere;
// ↵ ⌫ ⇥ in a chord, Enter, Backspace, Tab elsewhere), with the leading modifiers in the platform's order. A key named in running text is
// prose and is drawn as written: only `Mod` adapts, and Enter beside it.

import { isApplePlatform, isComposingKey } from "./platform";

const SPOKEN: Record<string, string> = {
  "⌘": "Command", "⌥": "Option", "⌃": "Control", "⇧": "Shift", "↵": "Return", "⌫": "Delete", "⇥": "Tab",
  "←": "Left arrow", "↑": "Up arrow", "→": "Right arrow", "↓": "Down arrow", "Esc": "Escape", "Ctrl": "Control",
};

const ARIA: Record<string, string> = {
  "⌘": "Meta", "⌥": "Alt", "⌃": "Control", "⇧": "Shift", "↵": "Enter", "⌫": "Backspace", "⇥": "Tab",
  "←": "ArrowLeft", "↑": "ArrowUp", "→": "ArrowRight", "↓": "ArrowDown", "Esc": "Escape",
  "Cmd": "Meta", "Command": "Meta", "Ctrl": "Control", "Option": "Alt", "Opt": "Alt", "Return": "Enter", "Del": "Delete",
};

// What each way of writing a modifier means. `mod` is the platform's: Command on Apple's systems, Control elsewhere.
type Modifier = "mod" | "meta" | "ctrl" | "alt" | "shift";
const MODIFIER: Record<string, Modifier> = {
  Mod: "mod", "⌘": "meta", Cmd: "meta", Command: "meta", "⌃": "ctrl", Ctrl: "ctrl", Control: "ctrl",
  "⌥": "alt", Alt: "alt", Option: "alt", Opt: "alt", "⇧": "shift", Shift: "shift",
};
// A written ⌘ stays ⌘ on every machine: it names the Meta key, which is what an app that wrote it tests.
const FORM: Record<"apple" | "other", Record<Modifier, string>> = {
  apple: { mod: "⌘", meta: "⌘", ctrl: "⌃", alt: "⌥", shift: "⇧" },
  other: { mod: "Ctrl", meta: "⌘", ctrl: "Ctrl", alt: "Alt", shift: "Shift" },
};
// The order the leading modifiers are drawn in: ⌃ ⌥ ⇧ ⌘ on Apple's systems; a written ⌘, then Ctrl, Alt, Shift elsewhere.
const ORDER: Record<"apple" | "other", Record<Modifier, number>> = {
  apple: { ctrl: 0, alt: 1, shift: 2, mod: 3, meta: 3 },
  other: { meta: 0, mod: 1, ctrl: 1, alt: 2, shift: 3 },
};
// Return, Delete and Tab: glyphs in a chord on Apple's systems, words in a chord elsewhere; a key on its own is drawn as written.
type Editing = "enter" | "backspace" | "tab";
const EDITING: Record<string, Editing> = { "↵": "enter", Enter: "enter", Return: "enter", "⌫": "backspace", Backspace: "backspace", "⇥": "tab", Tab: "tab" };
const EDITING_FORM: Record<"apple" | "other", Record<Editing, string>> = {
  apple: { enter: "↵", backspace: "⌫", tab: "⇥" },
  other: { enter: "Enter", backspace: "Backspace", tab: "Tab" },
};
const SPOKEN_MODIFIER: Record<"apple" | "other", Record<Modifier, string>> = {
  apple: { mod: "Command", meta: "Command", ctrl: "Control", alt: "Option", shift: "Shift" },
  other: { mod: "Control", meta: "Command", ctrl: "Control", alt: "Alt", shift: "Shift" },
};
const SPOKEN_EDITING: Record<"apple" | "other", Record<Editing, string>> = {
  apple: { enter: "Return", backspace: "Delete", tab: "Tab" },
  other: { enter: "Enter", backspace: "Backspace", tab: "Tab" },
};

const own = <T>(table: Record<string, T>, key: string): T | undefined => (Object.prototype.hasOwnProperty.call(table, key) ? table[key] : undefined);

/**
 * "⌘K" becomes ["⌘", "K"]; "Ctrl+K" becomes ["Ctrl", "K"]; a word such as "Esc" or "F12" is one key. "Mod" is the platform's modifier: with
 * `apple` (see `isApplePlatform`) "Mod+Enter" is ["⌘", "↵"], without it ["Ctrl", "Enter"].
 *
 * Prose (the default): a shortcut with no "Mod" reads the same either way. `bound`, for a chip that stands for a key the app binds: every key
 * takes this machine's form, so "Mod+Shift+P" is ["⇧", "⌘", "P"] on Apple's systems and ["Ctrl", "Shift", "P"] elsewhere, a written "⌥" is
 * "Alt" off Apple's systems, a written "Ctrl" is "⌃" on them, and an explicit "⌘" stays "⌘". Only the leading run of modifiers is sorted; a
 * sequence ("g i") keeps its order, and a key on its own ("↵", "Esc") is drawn as written.
 */
export function shortcutKeys(shortcut: string, apple = false, bound = false): string[] {
  const keys = split(shortcut);
  if (!bound) {
    const mod: Record<string, string> = apple ? { Mod: "⌘", Enter: "↵" } : { Mod: "Ctrl" };
    return keys.includes("Mod") ? keys.map((key) => own(mod, key) ?? key) : keys;
  }
  const platform = apple ? "apple" : "other";
  const chord = keys.some((key) => own(MODIFIER, key) !== undefined);
  let lead = 0;
  while (lead < keys.length && own(MODIFIER, keys[lead]!) !== undefined) lead++;
  const order = ORDER[platform];
  const leading = keys.slice(0, lead).map((key) => MODIFIER[key]!).sort((a, b) => order[a] - order[b]);
  const form = (key: string) => {
    const modifier = own(MODIFIER, key);
    if (modifier) return FORM[platform][modifier];
    const editing = chord ? own(EDITING, key) : undefined;
    return editing ? EDITING_FORM[platform][editing] : key;
  };
  return [...leading.map((modifier) => FORM[platform][modifier]), ...keys.slice(lead).map(form)];
}

function split(shortcut: string): string[] {
  return shortcut
    .split(/[\s+]+/)
    .filter(Boolean)
    .flatMap((piece) => (piece.length > 1 && /^[A-Za-z0-9]+$/.test(piece) ? [piece === "Escape" ? "Esc" : piece] : Array.from(piece)));
}

/**
 * The words a screen reader says: "Command K". Give `apple` for a bound shortcut (its keys from `shortcutKeys(…, apple, true)`), so each key is
 * named as this machine names it: Return and Delete on Apple's systems, Enter and Backspace elsewhere, Option or Alt. Without it the words are
 * prose's, as written.
 */
export function spokenShortcut(keys: readonly string[], apple?: boolean): string {
  if (apple === undefined) return keys.map((key) => own(SPOKEN, key) ?? key).join(" ");
  const platform = apple ? "apple" : "other";
  return keys
    .map((key) => {
      const modifier = own(MODIFIER, key);
      if (modifier) return SPOKEN_MODIFIER[platform][modifier];
      const editing = own(EDITING, key);
      return editing ? SPOKEN_EDITING[platform][editing] : (own(SPOKEN, key) ?? key);
    })
    .join(" ");
}

/** The value of `aria-keyshortcuts`: "Meta+K". */
export function ariaShortcut(keys: readonly string[]): string {
  return keys.map((key) => own(ARIA, key) ?? (key.length === 1 ? key.toUpperCase() : key)).join("+");
}

/* ------------------------------------------------------------ matching (m3 K5) */

/**
 * A key event, as `pressedShortcut` reads it: a DOM `KeyboardEvent` and a React one both fit. Basalt's own type, so no third-party
 * declaration is in the signature.
 */
export interface ShortcutKeyEvent {
  key: string;
  code: string;
  metaKey: boolean;
  ctrlKey: boolean;
  altKey: boolean;
  shiftKey: boolean;
  defaultPrevented?: boolean;
  isComposing?: boolean;
  keyCode?: number;
  getModifierState?(key: string): boolean;
  nativeEvent?: { isComposing?: boolean; keyCode?: number; key?: string; getModifierState?(key: string): boolean };
}

// The keys a shortcut writes by name, as `KeyboardEvent.key` says them.
const NAMED: Record<string, string> = {
  "↵": "Enter", Return: "Enter", "⌫": "Backspace", "⇥": "Tab", Esc: "Escape", Del: "Delete", Space: " ", PgUp: "PageUp", PgDn: "PageDown",
  "←": "ArrowLeft", "↑": "ArrowUp", "→": "ArrowRight", "↓": "ArrowDown",
};

interface Parsed {
  meta: boolean;
  ctrl: boolean;
  alt: boolean;
  shift: boolean;
  key: string;
  kind: "letter" | "digit" | "named" | "other";
}

function parse(shortcut: string, apple: boolean): Parsed | undefined {
  const held = new Set<Modifier>();
  const rest: string[] = [];
  for (const key of split(shortcut)) {
    const modifier = own(MODIFIER, key);
    if (modifier) held.add(modifier === "mod" ? (apple ? "meta" : "ctrl") : modifier);
    else rest.push(key);
  }
  // A sequence ("g i") or modifiers alone never match.
  if (rest.length !== 1) return undefined;
  const key = own(NAMED, rest[0]!) ?? rest[0]!;
  const kind = /^\p{L}$/u.test(key) ? "letter" : /^[0-9]$/.test(key) ? "digit" : key.length > 1 || key === " " ? "named" : "other";
  return { meta: held.has("meta"), ctrl: held.has("ctrl"), alt: held.has("alt"), shift: held.has("shift"), key, kind };
}

/** Rule 1: a key no shortcut answers (already handled, composing, a dead key, an unidentified key, or one typed with AltGraph). */
export function unmatchableKey(event: ShortcutKeyEvent): boolean {
  const native = event.nativeEvent;
  if (event.defaultPrevented || isComposingKey(event) || (native && isComposingKey(native))) return true;
  if (event.key === "Dead" || event.key === "Unidentified") return true;
  const altGraph = typeof event.getModifierState === "function" ? event.getModifierState("AltGraph") : native?.getModifierState?.("AltGraph");
  return Boolean(altGraph);
}

// Rule 2: Control, Command and Alt exactly; Shift unless the key is punctuation written without it (the character carries its own Shift).
function held(p: Parsed, event: ShortcutKeyEvent): boolean {
  if (event.ctrlKey !== p.ctrl || event.metaKey !== p.meta || event.altKey !== p.alt) return false;
  return p.kind === "other" && !p.shift ? true : event.shiftKey === p.shift;
}

const single = (key: string) => Array.from(key).length === 1;

/**
 * The shortcut this key event presses, or undefined. Give it every shortcut that could fire, so a match by character wins over one by position.
 *
 * Shortcuts are written as the chips take them ("Mod+K", "Mod+Shift+P", "Alt+1", "Ctrl+N"; `Space` is the word). The rule (m3 K5):
 * nothing matches a key that is already handled, composing, `Dead`, `Unidentified`, `Process` or typed with AltGraph; Control, Command and
 * Alt are exact (`Mod` is Command on Apple's systems and Control elsewhere), and Shift is too except for punctuation written without it.
 * Every shortcut is tried by character first (a letter in either case); only if none matched, a shortcut holding Mod, Control, Command or Alt
 * is tried by position: a letter by `code` when the character typed is outside ASCII (a Cyrillic or Greek layout, or macOS's Option), a digit
 * by `code` when the character is not an ASCII letter or digit (AZERTY's number row). A latin layout follows its keycaps; a single key with no
 * modifier matches by character only. A sequence never matches.
 */
export function pressedShortcut(event: ShortcutKeyEvent, shortcuts: string | readonly string[]): string | undefined {
  if (unmatchableKey(event)) return undefined;
  const apple = isApplePlatform();
  const table = (typeof shortcuts === "string" ? [shortcuts] : shortcuts).map((shortcut) => [shortcut, parse(shortcut, apple)] as const);
  const typed = event.key;
  for (const [shortcut, p] of table) {
    if (!p || !held(p, event)) continue;
    if (p.kind === "letter" ? typed.toLowerCase() === p.key.toLowerCase() : typed === p.key) return shortcut;
  }
  if (!single(typed)) return undefined;
  const ascii = typed.charCodeAt(0) < 128;
  for (const [shortcut, p] of table) {
    if (!p || !(p.meta || p.ctrl || p.alt) || !held(p, event)) continue;
    if (p.kind === "letter" && /^[a-z]$/i.test(p.key) && !ascii && event.code === `Key${p.key.toUpperCase()}`) return shortcut;
    if (p.kind === "digit" && !/^[A-Za-z0-9]$/.test(typed) && event.code === `Digit${p.key}`) return shortcut;
  }
  return undefined;
}
