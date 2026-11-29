import * as React from "react";

import { IconButton } from "./button";
import { SettingsGlyph } from "./glyphs/settings";
import { ModalDepth, ModalHost, SurfaceLevelContext } from "./layers";
import { loadMessageTint } from "./message-tint";
import type { MessageTintChoice, MessageTintEngine, MessageTintPresetId } from "./message-tint";
import { useMediaQuery } from "./use-media";

// ---- The bubble colors setting (chat round, PR 4; Fable's decision, section 2.10 and 6.2 B3 to B5) ----
// The app places the trigger: a ghost IconButton with the core settings glyph and a Tooltip, both "Bubble colors" (the card head's action style). From 720 it
// opens a Popover at its opener's level plus one, `size-message-tint-width` (360) wide; under 720 a bottom Sheet (the date field's rule). Inside: the title and
// Reset (mounted, `aria-disabled` on Neutral, keeping focus); a preview of a theirs and a yours bubble (real `sm` bubbles on the popup's ground, no box round
// them) with "Theirs · Yours" and the choice's name; the six presets as one radio group; Custom, a Hue and a Strength slider with the hue's scale under Hue;
// and a last seat that holds what the engine did (a correction, or a status advisory) as a warning callout, taking no room when there is nothing to say.
// This module is the trigger alone: the tooltip and the popup load when the picker mounts (message-tint-popup.tsx, built on its own), and the engine on the
// trigger's first hover, focus or press, so placing the setting costs an IconButton up front. Nothing runs when this module loads.

/** The setting's words, for translation. */
export interface MessageTintWords {
  /** The trigger's name and tooltip, and the setting's title. Default "Bubble colors". */
  title: string;
  reset: string;
  /** The sheet's Close (under 720). */
  close: string;
  presets: string;
  custom: string;
  hue: string;
  strength: string;
  /** Under the preview: "Theirs · Yours". */
  sides: string;
  /** The preview's two bubbles; the second's link words are `yoursLink`, drawn after `yours`. */
  theirs: string;
  yours: string;
  yoursLink: string;
  /** A preset's name, by id. Default the engine's (Neutral, Cobalt, Slate, Stone, Pine, Plum), and "Custom". */
  name: (id: MessageTintPresetId | "custom") => string;
  /** A correction: `direction` is how the fill moved; `chosen` and `shown` the worst pair's ratio before and after, as "2.8". */
  corrected: (direction: "darker" | "lighter", chosen: string, shown: string) => string;
  /** A status advisory: which status the fill is close to. */
  advisory: (status: "danger" | "warning" | "success") => string;
}

const NAMES: Record<MessageTintPresetId | "custom", string> = { neutral: "Neutral", cobalt: "Cobalt", slate: "Slate", stone: "Stone", pine: "Pine", plum: "Plum", custom: "Custom" };
const ADVISORY = {
  danger: "Close to the error color. A failed message keeps its icon and “Not sent”.",
  warning: "Close to the warning color. Warnings keep their icon and words.",
  success: "Close to the success color. A success mark keeps its word.",
} as const;

const DEFAULT_WORDS: MessageTintWords = {
  title: "Bubble colors",
  reset: "Reset",
  close: "Close",
  presets: "Presets",
  custom: "Custom",
  hue: "Hue",
  strength: "Strength",
  sides: "Theirs · Yours",
  theirs: "Are we still on for 2:30?",
  yours: "Yes. The agenda is ",
  yoursLink: "here",
  name: (id) => NAMES[id],
  corrected: (direction, chosen, shown) => `${direction === "darker" ? "Darkened" : "Lightened"} so text stays readable (${chosen}:1 as chosen, ${shown}:1 as shown).`,
  advisory: (status) => ADVISORY[status],
};

export interface MessageTintPickerProps {
  /** The reader's choice (`useMessageTint().choice`). */
  choice: MessageTintChoice;
  /** A new choice (`useMessageTint().setChoice`): a preset, a custom hue and strength, or Neutral when Strength reaches 0 or Reset is pressed. */
  onChoiceChange: (choice: MessageTintChoice) => void;
  /** The setting's words. */
  words?: Partial<MessageTintWords>;
  /** The trigger's class. */
  className?: string;
  /** The trigger hung at a head's edge (`IconButton`'s `edge`): give "end" where it is a card head's action, as `CardHeader` hangs its own. */
  edge?: "start" | "end";
  /** Open once the engine has loaded, as a reader who pressed it would see it (a review page, a test). */
  defaultOpen?: boolean;
}

type PopupModule = typeof import("./message-tint-popup");
// Assigned on first use, so loading this module does nothing; a failed load is let go so the next mount asks again.
let popupLoading: Promise<PopupModule> | undefined;
const loadPopup = () => (popupLoading ??= import("./message-tint-popup").catch((error) => { popupLoading = undefined; throw error; }));

/**
 * The bubble colors setting: a ghost settings IconButton that opens the presets and the custom sliders, with a live preview. Give it the reader's choice and
 * keep the new one (`useMessageTint`); pass the hook's `tint` to `Messenger`. Until its popup has loaded the trigger is the same button, and a press made
 * meanwhile opens the setting once it has; a focus it holds when the popup arrives stays on it.
 */
export function MessageTintPicker({ choice, onChoiceChange, words: given, className, edge, defaultOpen = false }: MessageTintPickerProps) {
  const words = React.useMemo(() => ({ ...DEFAULT_WORDS, ...given }), [given]);
  const narrow = useMediaQuery("(width < 720px)");
  // The page's contexts the popup's own copy of Basalt cannot read: the trigger's level, and the modal it may sit in.
  const surface = React.useContext(SurfaceLevelContext);
  const depth = React.useContext(ModalDepth);
  const host = React.useContext(ModalHost);
  const [open, setOpen] = React.useState(false);
  const [engine, setEngine] = React.useState<MessageTintEngine | null>(null);
  const [Popup, setPopup] = React.useState<PopupModule["default"] | null>(null);
  // The trigger's reading direction and language, read as it opens, so the portalled popup keeps them (Neon's review of #206; the date popup's rule).
  const [setting, setSetting] = React.useState<{ dir: "ltr" | "rtl"; lang: string | undefined }>({ dir: "ltr", lang: undefined });
  const button = React.useRef<HTMLButtonElement>(null);
  const focused = React.useRef(false);
  const mounted = React.useRef(true);
  React.useEffect(() => {
    mounted.current = true;
    loadPopup().then((module) => { if (!mounted.current) return; focused.current = document.activeElement === button.current; setPopup(() => module.default); }, () => {});
    return () => { mounted.current = false; };
  }, []);
  React.useLayoutEffect(() => { if (Popup && focused.current) button.current?.focus({ preventScroll: true }); }, [Popup]);
  // The engine loads on the first hover or focus, so a press finds it ready; a press before it (or the popup) has loaded opens once both have.
  const prime = React.useCallback(() => loadMessageTint().then((loaded) => { if (mounted.current) setEngine(() => loaded); return loaded; }), []);
  const readSetting = React.useCallback(() => {
    const el = button.current;
    if (el) setSetting({ dir: getComputedStyle(el).direction === "rtl" ? "rtl" : "ltr", lang: el.closest("[lang]")?.getAttribute("lang") ?? undefined });
  }, []);
  const openWhenReady = React.useCallback(() => { Promise.all([prime(), loadPopup()]).then(() => { if (!mounted.current) return; readSetting(); setOpen(true); }, () => {}); }, [prime, readSetting]);
  React.useEffect(() => { if (defaultOpen) openWhenReady(); }, [defaultOpen, openWhenReady]);
  const change = (next: boolean) => {
    if (!next) { setOpen(false); return; }
    if (engine) { readSetting(); setOpen(true); }
    else openWhenReady();
  };
  const ready = Boolean(Popup && engine);
  const trigger = (
    <IconButton ref={button} icon={SettingsGlyph} label={words.title} variant="ghost" edge={edge} className={className}
      onPointerEnter={() => { prime().catch(() => {}); }} onFocus={() => { prime().catch(() => {}); }}
      onClick={Popup ? (ready ? undefined : openWhenReady) : openWhenReady} />
  );
  if (!Popup) return trigger;
  return <Popup trigger={trigger} open={open} onOpenChange={change} narrow={narrow} surface={surface} depth={depth} host={host} engine={engine} choice={choice} onChoiceChange={onChoiceChange} words={words} dir={setting.dir} lang={setting.lang} />;
}
