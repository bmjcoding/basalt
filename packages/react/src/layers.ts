import * as React from "react";

import type { ControlSize } from "./button";
import { useScreenKeyboardLayout } from "./screen-keyboard";

// React context crosses portals. Each modal reserves space for its backdrop, content and
// floating children; a nested modal then covers the entire preceding level.
export const ModalDepth = /* @__PURE__ */ React.createContext(0);

// The popup of the nearest Basalt modal (Dialog, AlertDialog, Sheet, CommandMenu), or null on the page. While a modal is open, what is outside its popup is
// inert (Base UI's marks, and useModalOutside's guard over anything added to the page later), so a native modal opened from inside one (the diagram viewer)
// is written into this popup rather than at the end of the body: inside, it stays operable, a press in it is not a press outside, and the focus trap holds it.
// A `showModal` dialog draws in the top layer wherever it sits. Context crosses portals, as the depth does.
export const ModalHost = /* @__PURE__ */ React.createContext<React.RefObject<HTMLElement | null> | null>(null);

export function useModalLayer() {
  const parent = React.useContext(ModalDepth);
  // A modal is fixed to the window: while an on-screen keyboard is up it is laid out on what is still seen.
  useScreenKeyboardLayout();
  return {
    depth: parent + 1,
    popup: `calc(var(--basalt-layer-dialog) + ${parent * 4})`,
    backdrop: parent ? `calc(var(--basalt-layer-dialog) + ${parent * 4 - 1})` : "var(--basalt-layer-overlay)",
  };
}

export function useFloatingLayer() {
  const depth = React.useContext(ModalDepth);
  return depth ? { zIndex: `calc(var(--basalt-layer-dialog) + ${(depth - 1) * 4 + 2})` } : undefined;
}

// ---- Surface levels ----
//
// Depth is one of four levels: 0 is the page, 1 to 3 are panels, and 3 is the cap. A level is private:
// no prop sets it, and nothing outside the package reads it. Each panel renders its level as
// `data-level`, which the stylesheet turns into its fill; the context carries it to what the panel holds,
// across portals, as the modal depth does.
//
//   an in-flow panel (Card, TableContainer, CodeBlock, Callout, the preview card)   parent + 1
//   a non-modal popup (Menu, Select, Combobox, Popover)                             max(1, opener + 1), capped at 3
//   a modal (Dialog, AlertDialog, Sheet, CommandMenu)                               1, above its scrim; what it holds starts at 2
//   a Tooltip                                                                       3
//   a Toast (portalled; its rim and shadow part it from what it covers)             1
//
// The floor is 1 in both themes: in light, levels 1 to 3 are one white, so it changes no pixel there. A popup
// from the page or a sidebar is level 1 (`#0a0a0a` in dark); from a card or a modal it is 2. A modal's own
// panels sit one above it, so a menu opened from a dialog is level 2.

export type SurfaceLevel = 0 | 1 | 2 | 3;
export const SurfaceLevelContext = /* @__PURE__ */ React.createContext<SurfaceLevel>(0);

const cap = (level: number): SurfaceLevel => Math.min(level, 3) as SurfaceLevel;

/** The level of an in-flow panel: one above whatever it sits in. */
export function usePanelLevel(): SurfaceLevel {
  return cap(React.useContext(SurfaceLevelContext) + 1);
}

/** The level of a non-modal popup: one above its opener, with a floor of 1 and a cap of 3. */
export function usePopupLevel(): SurfaceLevel {
  return cap(Math.max(1, React.useContext(SurfaceLevelContext) + 1));
}

/** The level a modal (Dialog, AlertDialog, Sheet, CommandMenu) resets to above its scrim; its inner panels start at 2. */
export const MODAL_LEVEL: SurfaceLevel = 1;

/** The level of a band inside a modal (the command menu's input row): one above the modal, so 2. A band is not a box. */
export const BAND_LEVEL: SurfaceLevel = 2;

/** Hands a panel's level to what it holds. */
export function inLevel(level: SurfaceLevel, children: React.ReactNode) {
  return React.createElement(SurfaceLevelContext.Provider, { value: level }, children);
}

// ---- The card context (take A′, the a2 council's decision, items 2 and 4) ----
//
// Whether a part sits in a `Card`, by position, as the level is: `Card` sets it, and a modal or a popup resets it wherever it resets the level, so what
// a dialog or a menu opened from a card holds is not in the card. Private, as the level is: no prop sets it.
//
// The size a control takes where the app names none: unset (`md`) everywhere but a card's form. In a card, a `Field` and a `Form` make it `lg` for every
// control they hold, and a `CardFooter` for the buttons it holds (a field in a foot keeps its ordinary size): 36, radius 8; compact density steps it to 32
// and 6, touch keeps 44. An explicit size always wins: the context changes which size a control takes, never what a size is. A `Composer` resets both
// defaults and the card context, so what it holds (its own actions, a Field in them) takes the size it takes outside a card.

export const CardContext = /* @__PURE__ */ React.createContext(false);
export const ControlSizeDefault = /* @__PURE__ */ React.createContext<ControlSize | undefined>(undefined);
/** The default for a Button or an IconButton alone: a `CardFooter` sets it. */
export const ButtonSizeDefault = /* @__PURE__ */ React.createContext<ControlSize | undefined>(undefined);

/** A control's size: its own, else the context's default (`lg` in a card's form, and for a button in a card's foot), else `md`. */
export function useControlSize(own: ControlSize | undefined, button = false): ControlSize {
  const fallback = React.useContext(ControlSizeDefault);
  const buttons = React.useContext(ButtonSizeDefault);
  return own ?? (button ? buttons : undefined) ?? fallback ?? "md";
}

/** Whether this part sits in a card (a modal, a popup or a composer resets it). */
export function useInCard(): boolean {
  return React.useContext(CardContext);
}

/**
 * For a form's part (`Field`, `Form`): whether it sits in a card, and what wraps what it holds. In a card, what it holds takes `lg` where it names no
 * size; elsewhere the default passes through unchanged.
 */
export function useCardForm(): { inCard: boolean; wrap: (children: React.ReactNode) => React.ReactElement } {
  const inCard = React.useContext(CardContext);
  const inherited = React.useContext(ControlSizeDefault);
  return { inCard, wrap: (children) => React.createElement(ControlSizeDefault.Provider, { value: inCard ? "lg" : inherited }, children) };
}

/** For a `CardFooter`: in a card, the buttons it holds take `lg` where they name no size; its other controls keep theirs. */
export function useCardFoot(): (children: React.ReactNode) => React.ReactElement {
  const inCard = React.useContext(CardContext);
  const inherited = React.useContext(ButtonSizeDefault);
  return (children) => React.createElement(ButtonSizeDefault.Provider, { value: inCard ? "lg" : inherited }, children);
}

/** A `Card` hands its level and the card context to what it holds. */
export function inCardLevel(level: SurfaceLevel, children: React.ReactNode) {
  return React.createElement(CardContext.Provider, { value: true }, inLevel(level, children));
}

/** Clears the card context and both size defaults. */
function outOfCard(children: React.ReactNode) {
  return React.createElement(CardContext.Provider, { value: false }, React.createElement(ControlSizeDefault.Provider, { value: undefined }, React.createElement(ButtonSizeDefault.Provider, { value: undefined }, children)));
}

/** A modal's or a popup's level, handed to what it holds with the card context reset: a dialog or a menu opened from a card is not in the card. */
export function inPopupLevel(level: SurfaceLevel, children: React.ReactNode) {
  return outOfCard(inLevel(level, children));
}

/** What a `Composer` holds is not in a card's form, wherever the composer sits: its actions, and a Field among them, take their ordinary sizes. */
export function outOfCardForm(children: React.ReactNode) {
  return outOfCard(children);
}
