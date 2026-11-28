// Mod+Enter in a textarea presses its form's action (micro-details m3, F1; DECISIONS 405, 409). Not exported: `Textarea` and `InlineTextarea` take it
// as `submitOnModEnter`. Plain functions with nothing run at import.
import type * as React from "react";

import { isApplePlatform, isComposingKey, isModKey } from "./platform";

declare const process: { env: { NODE_ENV?: string } };
let warnedTwo = false;

/** Every submitter the form owns: its submit buttons (`form.elements` holds one outside the form that names it) and each image button whose form is this one. */
function submittersOf(form: HTMLFormElement): HTMLElement[] {
  const buttons = Array.from(form.elements).filter((el): el is HTMLButtonElement | HTMLInputElement =>
    (el instanceof HTMLButtonElement && el.type === "submit") || (el instanceof HTMLInputElement && el.type === "submit"));
  // `form.elements` leaves image buttons out.
  const images = Array.from(form.ownerDocument.querySelectorAll<HTMLInputElement>('input[type="image"]')).filter((el) => el.form === form);
  return [...buttons, ...images];
}

/**
 * A textarea's keydown, for `submitOnModEnter`. With Mod (Command on Apple's systems, Control elsewhere), Enter, no Shift, no Alt and nothing composing:
 * a field that is disabled, read-only or being written, or that has no form, is left alone. Otherwise the key is prevented (no new line) and the form's
 * action is resolved: no submitter submits the form; one is the action; several need the one whose `aria-keyshortcuts` names this chord (an
 * `ActionShortcut shortcut="Mod+Enter"`), else nothing runs and development warns once. An action that is disabled, `aria-disabled`, busy, or in a
 * waiting form runs nothing. Otherwise it is pressed (`click()`), so its own handlers, validation and the form's wait all apply.
 */
export function submitOnModEnter(event: React.KeyboardEvent<HTMLTextAreaElement>, writing: boolean): void {
  const native = event.nativeEvent;
  if (event.defaultPrevented || event.key !== "Enter" || event.shiftKey || event.altKey || isComposingKey(native) || !isModKey(native)) return;
  const field = event.currentTarget;
  const form = field.form;
  if (field.disabled || field.readOnly || writing || !form) return;
  event.preventDefault();
  if (form.hasAttribute("data-waiting")) return;
  const submitters = submittersOf(form);
  if (submitters.length === 0) {
    form.requestSubmit();
    return;
  }
  const chord = isApplePlatform() ? "meta+enter" : "control+enter";
  const named = submitters.length === 1 ? submitters : submitters.filter((el) => (el.getAttribute("aria-keyshortcuts") ?? "").toLowerCase().split(/\s+/).includes(chord));
  if (named.length !== 1) {
    if (process.env.NODE_ENV !== "production" && !warnedTwo) {
      warnedTwo = true;
      console.warn("Basalt: Mod+Enter found more than one submit action in this form; give the one it presses the shortcut (ActionShortcut shortcut=\"Mod+Enter\")");
    }
    return;
  }
  const action = named[0]!;
  if (action.matches(":disabled") || action.getAttribute("aria-disabled") === "true" || action.getAttribute("aria-busy") === "true") return;
  action.click();
}
