// The confirmation ink's readers (DECISIONS 468): every CSS declaration that reads --basalt-confirm-glyph, the palette's --basalt-confirm-mark or the
// accent mute --basalt-confirm-mute, directly or through a custom property that aliases one. Shared by confirm.test.mjs. Not a test file: it declares none.
import { declarations } from "./accent-readers.mjs";

export const CONFIRM_VARS = ["--basalt-confirm-glyph", "--basalt-confirm-mark", "--basalt-confirm-mute"];
/** The one value every reader writes: the mute first, then a palette's mark, then Basalt's own. */
export const CONFIRM_CHAIN = "var(--basalt-confirm-mute, var(--basalt-confirm-mark, var(--basalt-confirm-glyph)))";
const VARIANTS = ':is([data-variant="secondary"], [data-variant="outline"], [data-variant="ghost"])';
/** The whole list, in components.css: the done seat of a secondary, outline or ghost button while it shows the check, and a file row's Sent mark as it lands. */
export const ALLOWED = [
  { selector: `.basalt-button${VARIANTS}[data-confirm="in"] > .basalt-button-swap`, property: "color" },
  { selector: '.basalt-file-row[data-confirming="in"] .basalt-file-row-state > .basalt-icon', property: "color" },
];
/** In the HTML skill: the copy seat of a default, secondary, outline or ghost .btn (the copy module's, which the terminal's copy uses too). */
export const ALLOWED_SKILL = [
  { selector: '.btn:is(:not([data-variant]), [data-variant="secondary"], [data-variant="outline"], [data-variant="ghost"])[data-confirm="in"] .copy-seat', property: "color" },
];

/** The declarations in `sheets` that read a confirmation variable or an alias of one. */
export function confirmReaders(...sheets) {
  const all = sheets.flatMap(declarations);
  const carriers = new Set(CONFIRM_VARS);
  for (let grew = true; grew; ) {
    grew = false;
    for (const d of all) {
      if (d.property.startsWith("--") && !carriers.has(d.property) && [...carriers].some((c) => d.value.includes(`var(${c}`))) {
        carriers.add(d.property);
        grew = true;
      }
    }
  }
  return all.filter((d) => [...carriers].some((c) => d.value.includes(`var(${c}`)));
}
