import * as React from "react";

import type { DatePopupProps } from "./date-popup";

// The date popup (the popover from 720 and the bottom sheet under it, blocks H1 2.4), made lazily on first use (never when a module loads): a calendar
// that never folds and a date field that is never opened load neither Base UI's popover nor its dialog, as `Stat`'s hint does.
let lazy: React.LazyExoticComponent<React.ComponentType<DatePopupProps>> | undefined;

export function lazyDatePopup() {
  lazy ??= React.lazy(() => import("./date-popup"));
  return lazy;
}
