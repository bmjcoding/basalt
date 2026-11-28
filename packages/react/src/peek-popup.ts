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

// ---- a notification entry: the entry itself, raised (micro-details m4, G4; the decider's answer 2, which the three seats agreed) ----
//
// One controller per list (the list is the root), so the 400ms grace carries between entries and one plate is open. An entry whose title or line is cut opens
// one plate: the entry itself raised to level 3 on the edges of its own hover plate, drawn inside as `wrap` draws it (the title wrapping in its column, the
// line whole under it), the dot, its direct ring, the status mark, a current entry's 600, the "×N", the caret and the time on their pixels. Its state is the
// controller's, never re-read from `:hover` (the plate takes the pointer): lit while the pointer is on the entry or the plate (and not while the keys hold the
// bell), at rest otherwise, and the ring while the entry has keyboard focus. In the bell the keys wait 600ms; in a page list focus opens it at once.

/** An entry no longer whole: the marker and the padding that kept its first line go together. */
const unwhole = (entry: HTMLElement) => {
  entry.removeAttribute("data-whole");
  entry.style.removeProperty("padding-top");
};

/** Brings an entry's start clear of its port's fade, and never scrolls for its end: an entry that wraps in place keeps its pixels. */
function startInView(port: HTMLElement, entry: HTMLElement) {
  const box = port.getBoundingClientRect();
  const clear = parseFloat(getComputedStyle(port).scrollPaddingTop) || 0;
  const gap = entry.getBoundingClientRect().top - (box.top + port.clientTop + clear);
  if (gap < 0) port.scrollTop += gap;
}

/** Every one-line box in a notification list a plate's foot could cut through. */
const ENTRY_LINES = ".basalt-notification-title, .basalt-notification-line, .basalt-notification-time";

function entriesExtension(root: HTMLElement, cut: (el: Element | null) => boolean): PeekExtension {
  const doc = root.ownerDocument;
  const win = doc.defaultView!;
  const touch = win.matchMedia("(hover: none)");
  const inBell = root.closest(".basalt-popover") !== null;
  let host: PeekHost | null = null;
  const entryOf = (node: EventTarget | null) => {
    const entry = node instanceof Element ? node.closest<HTMLElement>(".basalt-notification") : null;
    return entry && root.contains(entry) && !entry.hasAttribute("data-whole") ? entry : null;
  };
  const focused = () => {
    const active = doc.activeElement;
    return active instanceof HTMLElement && active.matches(".basalt-notification:focus-visible") && root.contains(active) ? active : null;
  };
  const portOf = (entry: HTMLElement) => entry.closest<HTMLElement>(".basalt-notifications-scroll");
  const lit = (entry: HTMLElement) => {
    if (portOf(entry)?.hasAttribute("data-keys")) return false;
    return host !== null && (host.hovered() === entry || (host.plateHovered() && host.current() === entry));
  };
  const isCut = (entry: HTMLElement) => {
    if (touch.matches || entry.hasAttribute("data-whole")) return false;
    const inner = [...entry.querySelectorAll<HTMLElement>(".basalt-text[data-lines]")].some((text) => textCut(text, cut));
    return cut(entry.querySelector(".basalt-notification-title")) || cut(entry.querySelector(".basalt-notification-line")) || inner;
  };
  const fill = (entry: HTMLElement, plate: HTMLDivElement): boolean => {
    plate.replaceChildren();
    plate.dataset.kind = "entry";
    const on = lit(entry);
    plate.toggleAttribute("data-chosen", on);
    plate.toggleAttribute("data-lit", on);
    plate.removeAttribute("data-option");
    const style = getComputedStyle(entry);
    plate.style.direction = style.direction;
    const r = entry.getBoundingClientRect();
    const inset = parseFloat(getComputedStyle(entry, "::before").top) || 0;
    const plateStyle = getComputedStyle(plate);
    const rim = parseFloat(plateStyle.borderTopWidth);
    // The copy is drawn as `wrap` draws it: in a list that wraps, inert (a picture of the entry; a press on it is a press on the entry).
    const list = doc.createElement("ul");
    list.className = "basalt-notifications-list";
    list.setAttribute("data-wrap", "");
    list.style.margin = "0";
    list.style.padding = "0";
    list.inert = true;
    const copy = entry.cloneNode(true) as HTMLElement;
    for (const el of [copy, ...copy.querySelectorAll("[id]")]) el.removeAttribute("id");
    // An app's own cut `Text` in the entry (its line, say) is whole in the raised entry: the list owns the interaction, so its clamp is released here.
    for (const text of copy.querySelectorAll(".basalt-text[data-lines]")) { text.removeAttribute("data-lines"); text.removeAttribute("data-cut"); text.removeAttribute("tabindex"); }
    copy.removeAttribute("data-peeking");
    copy.removeAttribute("data-hovered");
    copy.toggleAttribute("data-pressing", on);
    copy.setAttribute("tabindex", "-1");
    // The first line, the dot, the mark and the time keep their pixels: the copy starts on the entry's edges (inside the rim), its first line where the entry's
    // is (not centred in a touch row's 44: that would move it once the title wraps).
    const first = entry.querySelector<HTMLElement>(".basalt-notification-text") ?? entry;
    const top = r.top + inset;
    const textTop = first.getBoundingClientRect().top;
    const content = Math.max(...[...entry.children].map((child) => child.getBoundingClientRect().bottom));
    copy.style.boxSizing = "border-box";
    copy.style.width = `${r.width}px`;
    copy.style.minHeight = "0";
    copy.style.alignContent = "start";
    copy.style.marginInline = `${-rim}px`;
    copy.style.paddingTop = `${Math.max(0, textTop - top - rim)}px`;
    copy.style.paddingBottom = `${Math.max(0, r.bottom - inset - rim - content)}px`;
    const item = doc.createElement("li");
    item.append(copy);
    list.append(item);
    plate.append(list);
    plate.style.width = `${r.width}px`;
    plate.style.paddingBottom = "";
    // Placed against the plate's own frame (a popover's shell may hold a fixed box), then lifted inside what is seen.
    plate.style.left = "0px";
    plate.style.top = "0px";
    const origin = plate.getBoundingClientRect();
    plate.style.left = `${r.left - origin.left}px`;
    plate.style.top = `${top - origin.top}px`;
    // The foot never ends inside a line of the list below it: it runs on to that line's end.
    const foot = plate.getBoundingClientRect().bottom;
    let extra = 0;
    for (const el of root.querySelectorAll<HTMLElement>(ENTRY_LINES)) {
      if (entry.contains(el)) continue;
      const line = el.getBoundingClientRect();
      if (!line.height || line.top < r.top) continue;
      const own = getComputedStyle(el);
      const lh = parseFloat(own.lineHeight) || line.height;
      const k = Math.max(0, Math.min(Math.floor((foot - line.top) / lh), Math.round(line.height / lh) - 1));
      const lineTop = line.top + k * lh;
      const leading = Math.max(0, (Math.min(lh, line.height) - parseFloat(own.fontSize) * 1.2) / 2);
      if (foot < Math.min(lineTop + lh, line.bottom) - leading && foot > lineTop + leading) extra = Math.max(extra, Math.min(lineTop + lh, line.bottom) - leading + 1 - foot);
    }
    if (extra) plate.style.paddingBottom = `${extra}px`;
    // The plate never leaves the entry: when what is seen has no room for it below the entry's top (8px from the edge), the entry wraps in place instead.
    const v = win.visualViewport;
    const roomBottom = (v?.offsetTop ?? 0) + (v?.height ?? doc.documentElement.clientHeight);
    return plate.getBoundingClientRect().bottom <= roomBottom - 8;
  };
  const adapter: Adapter = {
    targetOf: entryOf,
    isCut,
    fill,
    focusTarget: focused,
    // A press on the plate is a press on the entry, once (a group toggles once), by the pointer.
    press: (entry) => { entry.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true, detail: 1, view: win })); },
  };
  return {
    adapter,
    mount: root.closest<HTMLElement>(".basalt-popover") ?? doc.body,
    keyTarget: focused,
    portOf,
    // In the bell the keys wait as a popup's rows do; in a page list focus opens it at once.
    keysWait: inBell,
    ring: (entry) => focused() === entry,
    whole: (entry) => {
      // No plate fits below the entry: it wraps in place, its first line, dot, mark, count, caret and time on their pixels (a one-line entry centred in a
      // touch row's 44 keeps its first line: the padding takes the shift), and its start brought into view only when the fade hides it. In the bell it stays
      // whole while the bell is open (the list unmounts with it); anywhere until that entry is drawn again with other content.
      const text = entry.querySelector(".basalt-notification-text") ?? entry;
      const was = text.getBoundingClientRect().top;
      entry.setAttribute("data-whole", "");
      const moved = was - text.getBoundingClientRect().top;
      if (Math.abs(moved) > 0.01) entry.style.paddingTop = `${parseFloat(getComputedStyle(entry).paddingTop) + moved}px`;
      const port = portOf(entry);
      if (port) startInView(port, entry);
    },
    key: (event) => {
      const entry = focused();
      const port = entry ? portOf(entry) : null;
      if (!entry || !port || !entry.hasAttribute("data-whole") || entry.offsetHeight <= port.clientHeight) return false;
      event.preventDefault();
      event.stopPropagation();
      port.scrollTop += (event.key === "PageDown" ? 1 : -1) * Math.round(port.clientHeight * 0.9);
      return true;
    },
    start: (h) => {
      host = h;
      // An entry drawn again with other words (the same id, a new title or line) is no longer whole: the marker and its padding go, and it is measured
      // afresh. Its words are what is watched: a group opening, the time ticking on and the controller's own marks are not a redraw.
      const redrawn = new win.MutationObserver((records) => {
        for (const record of records) {
          const node = record.target instanceof Element ? record.target : record.target.parentElement;
          if (!node || node.closest(".basalt-notification-time")) continue;
          const entry = node.closest<HTMLElement>(".basalt-notification[data-whole]");
          if (entry && root.contains(entry)) unwhole(entry);
        }
      });
      redrawn.observe(root, { childList: true, characterData: true, subtree: true });
      return () => {
        host = null;
        redrawn.disconnect();
        for (const entry of root.querySelectorAll<HTMLElement>(".basalt-notification[data-whole]")) unwhole(entry);
      };
    },
  };
}

/**
 * Attaches the entry plate to a notification list (the bell's or a page's): one controller for the list. `byKeys`: the last input before it attached was a
 * key. Focus already on an entry with the keyboard's ring counts too (a Tab that landed while this file was loading), so that entry's wait starts at once.
 */
export function attachEntriesPeek(root: HTMLElement, byKeys = false): PeekController {
  const active = root.ownerDocument.activeElement;
  const keyed = byKeys || (active instanceof HTMLElement && root.contains(active) && active.matches(".basalt-notification:focus-visible"));
  return attachPeek(root, "popup", undefined, () => {}, { byKeys: keyed, extension: entriesExtension(root, measurer(root.ownerDocument)) });
}
