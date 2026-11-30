// The bubble colors' hook (chat round, PR 4), in a module of its own (the tests-resume run of 29 Nov, engineering): message-tint.ts holds the choice's plain
// values (NEUTRAL_TINT, isNeutralTint, readMessageTintChoice, loadMessageTint) and imports no React, so a Server Component can call them (README).
import * as React from "react";

import { isNeutralTint, loadMessageTint, NEUTRAL_TINT, readMessageTintChoice } from "./message-tint";
import type { MessageTint, MessageTintChoice, MessageTintState, UseMessageTintOptions } from "./message-tint";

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
