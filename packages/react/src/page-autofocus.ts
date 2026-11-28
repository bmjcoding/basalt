import * as React from "react";

/**
 * Puts focus in a page's one field on load, only where it helps (micro-details m3, L6): once, after mount (so the server and the hydrating render are
 * untouched), with `{ preventScroll: true }`, when the device has a fine pointer and can hover, the address has no fragment, focus is still on the
 * page's body, and the element is not disabled. Otherwise it does nothing and never tries again. Never on touch: the keyboard would rise unasked and
 * cover the field. Use it for a field that is the page's one job with nothing to read first (a search page, a sign-in step); never a bare `autoFocus`.
 */
export function usePageAutoFocus(ref: React.RefObject<HTMLElement | null>, enabled = true): void {
  React.useEffect(() => {
    const element = ref.current;
    if (!enabled || !element) return;
    const doc = element.ownerDocument;
    const view = doc.defaultView;
    if (!view?.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
    if (view.location.hash) return;
    if (doc.activeElement && doc.activeElement !== doc.body) return;
    if ((element as HTMLElement & { disabled?: boolean }).disabled || element.matches(":disabled")) return;
    element.focus({ preventScroll: true });
    // Once, at mount: a later change of `enabled` or `ref` does not try again.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, after mount
  }, []);
}
