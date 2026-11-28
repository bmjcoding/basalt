import * as React from "react";

/**
 * Asks before the page is left while something is unsaved (micro-details m3, F10): while `dirty` is true the page holds one `beforeunload` listener,
 * and the browser asks in its own words; at false, and on unmount, it is removed, so a page with nothing unsaved has no unload listener and stays
 * eligible for the back and forward cache. The app owns `dirty`: compare with the values the server last acknowledged (what was submitted, never what
 * the fields hold when the answer arrives), and hand the same boolean to the app's own router. Nothing runs at import.
 */
export function useUnsavedChanges(dirty: boolean): void {
  React.useEffect(() => {
    if (!dirty) return undefined;
    const ask = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      // The older browsers' way of asking; the words are the browser's own.
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", ask);
    return () => window.removeEventListener("beforeunload", ask);
  }, [dirty]);
}
