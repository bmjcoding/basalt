import { attachPeek, measurer, placeRow, textCut, type Adapter, type PeekController, type PeekExtension, type PeekHost, type RowParts } from "./peek-plate";
import { revealIn } from "./scroll-fade";

// The row plate of a popup's rows (micro-details m4, G4; DECISIONS 405 and 409): a Menu's rows, Select's and Combobox's options, the filter checklist, the
// command rows and the mention picker. Its own lazy entry (use-peek.ts loads it for a popup's rows), so a part with only cut text never loads the keys' wait on
// the lit row, the whole-row fallback or its paging. It runs on the shared controller (peek-plate.ts, inlined here by the build) through its extension:
//
//   the keys        the row the keys are on opens after 600ms with no further key, at once within the grace; a popup a key opened starts that wait at once
//   the highlight   moving on closes the plate and starts the grace; a filtered list closes it and ends the grace
//   no plate fits   the row is shown whole in place (data-whole) and stays whole while the popup is open, its start brought into view once
//   PageDown/Up     while the lit row is shown whole and taller than its port, the port steps by 90% of its client height and the highlight stays
//
// Nothing here runs when the module loads.

/** A popup row the plate may answer: not a row the keys pass over (a natively disabled row, a disabled mention option or checklist row), not one already whole. */
const POPUP_ROW = '.basalt-menu-item:not(:disabled):not([data-whole]):not(.basalt-mention-option[aria-disabled="true"]):not(.basalt-filter-row[data-disabled])';
/** The row the keys or the pointer are on: Base UI's highlight, cmdk's selection. */
const LIT = '.basalt-menu-item[data-highlighted], .basalt-menu-item[data-selected="true"]';
/** The lit row while it is shown whole. */
const LIT_WHOLE = '.basalt-menu-item[data-highlighted][data-whole], .basalt-menu-item[data-selected="true"][data-whole]';
/** A row's own scrolling port. */
const PORT = ".basalt-menu-scroll, .basalt-filter-rows, .basalt-command-list";

function popupAdapter(root: HTMLElement, cut: (el: Element | null) => boolean): Adapter {
  const win = root.ownerDocument.defaultView!;
  const touch = win.matchMedia("(hover: none)");
  const idle = () => root.closest("[data-idle]") !== null || root.hasAttribute("data-idle");
  const partsOf = (row: HTMLElement): RowParts => {
    const first = row.firstElementChild as HTMLElement | null;
    const gutter = first && first.matches(".basalt-menu-check, .basalt-icon:not(.basalt-menu-item-chevron), .basalt-command-slot") && !first.matches(":last-child") ? first : null;
    const name = row.querySelector<HTMLElement>(":scope > .basalt-menu-item-label")!;
    const detail = row.querySelector<HTMLElement>(":scope > .basalt-menu-item-description");
    const cells = [...row.children].filter((el): el is HTMLElement => el instanceof HTMLElement && el !== gutter && el !== name && el !== detail && !el.hidden && el.getClientRects().length > 0);
    return { gutter, name, nameBox: name, detail, cells, chosen: row.matches(LIT) && !idle() };
  };
  return {
    targetOf: (node) => {
      const row = node instanceof Element ? node.closest<HTMLElement>(POPUP_ROW) : null;
      return row && root.contains(row) && row.querySelector(":scope > .basalt-menu-item-label") ? row : null;
    },
    isCut: (row) => {
      if (touch.matches || !row.matches(POPUP_ROW)) return false;
      const label = row.querySelector(":scope > .basalt-menu-item-label");
      // An authored `Text lines` inside a row only cuts, and the row's plate reads it.
      const inner = [...row.querySelectorAll<HTMLElement>(".basalt-text[data-lines]")].some((text) => textCut(text, cut));
      return cut(label) || cut(row.querySelector(":scope > .basalt-menu-item-description")) || inner;
    },
    fill: (row, plate) => placeRow(row, partsOf(row), plate, true),
    focusTarget: () => null,
    // A press on the plate is a press on its row, by the pointer (a click with a press count, so the popup closes with its motion).
    press: (row) => { row.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, view: win })); },
  };
}


/** The extension: the popup's own shell is the mount (never the port, whose fade would mask the plate), and the lit row is what the keys rest on. */
function popupExtension(root: HTMLElement, cut: (el: Element | null) => boolean): PeekExtension {
  const doc = root.ownerDocument;
  const adapter = popupAdapter(root, cut);
  const keyTarget = () => adapter.targetOf(root.querySelector(LIT));
  const portOf = (row: HTMLElement) => row.closest<HTMLElement>(PORT);
  const mount = root.closest<HTMLElement>(".basalt-menu, .basalt-popover, .basalt-dialog, .basalt-command-page") ?? doc.body;

  /** Whether focus is in the popup or in the field that drives it (a combobox's input, the mention picker's textarea, the command menu's field). */
  const drives = (el: Element | null): boolean => {
    if (!el) return false;
    if (mount.contains(el)) return true;
    for (const name of ["aria-activedescendant", "aria-controls"]) {
      const id = el.getAttribute(name);
      const to = id ? doc.getElementById(id) : null;
      if (to && (root.contains(to) || to.contains(root))) return true;
    }
    return false;
  };

  return {
    adapter,
    mount,
    keyTarget,
    portOf,
    whole: (row) => {
      row.setAttribute("data-whole", "");
      const port = portOf(row);
      if (port) revealIn(port, row);
    },
    // PageDown and PageUp scroll the port by 90% of its client height (the listbox's step) and move no highlight, so the reader pages to the row's last line and
    // back; taken here, where focus is in the popup or in the field that drives it, and the default prevented, so the step is one number in every browser.
    key: (event) => {
      const row = root.querySelector<HTMLElement>(LIT_WHOLE);
      const port = row ? portOf(row) : null;
      if (!row || !port || row.offsetHeight <= port.clientHeight || !drives(doc.activeElement)) return false;
      event.preventDefault();
      event.stopPropagation();
      port.scrollTop += (event.key === "PageDown" ? 1 : -1) * Math.round(port.clientHeight * 0.9);
      return true;
    },
    start: (host: PeekHost) => {
      // The highlight moved (a key, the pointer) or the list changed under it.
      let lit: HTMLElement | null = keyTarget();
      const onRows = (records: MutationRecord[]) => {
        const plate = host.plate();
        const filtered = records.some((record) => record.type === "childList" && [...record.addedNodes, ...record.removedNodes].some((node) => node instanceof HTMLElement && node !== plate && (node.matches(".basalt-menu-item") || node.querySelector(".basalt-menu-item") !== null)));
        // A filtered list ends the grace, with or without a plate open.
        if (filtered) { if (host.current()) host.close(true); else host.endGrace(); }
        const now = keyTarget();
        const current = host.current();
        if (now === lit && !filtered) {
          // The same row, its state changed (lit or not): the plate takes its row's pairing.
          if (current && current === now) host.refresh();
          return;
        }
        lit = now;
        host.release(now);
        // The highlight moving on closes a plate and starts the grace; the pointer resting on the plate keeps it (WCAG 1.4.13): Base UI clears a row's
        // highlight when the pointer leaves it for the plate.
        if (current && !now) host.settle();
        else if (current && current !== now) host.close();
        else if (current) host.refresh();
        if (host.byKeys()) host.armKeys();
      };
      const rows = new host.win.MutationObserver(onRows);
      rows.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-highlighted", "data-selected", "data-idle"] });
      // A popup a key opened: the row the keys are already on starts its wait now.
      if (host.byKeys()) host.armKeys();
      return () => {
        rows.disconnect();
        for (const row of root.querySelectorAll("[data-whole]")) row.removeAttribute("data-whole");
      };
    },
  };
}

/** Attaches the row plate to a popup's rows. `byKeys`: the popup was opened (or the rows lit) by a key. */
export function attachPopupPeek(root: HTMLElement, zIndex: string | undefined, byKeys: boolean): PeekController {
  return attachPeek(root, "popup", zIndex, () => {}, { byKeys, extension: popupExtension(root, measurer(root.ownerDocument)) });
}
