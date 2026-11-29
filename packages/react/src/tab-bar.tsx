import { breakpoint } from "@srasyndicate/basalt-tokens/breakpoints";
import * as React from "react";

import { ControlIcon } from "./control-icon";
import { MoreNavGlyph } from "./glyphs/more-nav";
import { CloseGlyph } from "./glyphs/close";
import { IconButton } from "./button";
import { Sheet, SheetClose, SheetContent, SheetTitle, SheetTrigger } from "./overlays";
import { Nav } from "./nav";
import type { IconComponent } from "./types";
import { useScreenKeyboardLayout } from "./screen-keyboard";
import { useKeysMark, useMediaQuery } from "./use-media";
import { join } from "./utils";
import { FootnoteContext, VersionContext, VersionPlaceContext } from "./version-place";

// The phone tab bar (decisions 96): the destinations of an app under 720, always glyph over label. It is navigation, so a
// `nav` of links with `aria-current="page"`, never a tablist. Solid `surface-page` with a hairline on top: the header is the
// one smoked surface, and nothing translucent sits under the thumb.

export interface TabBarProps extends Omit<React.ComponentProps<"nav">, "aria-label" | "aria-labelledby"> {
  /** The landmark's name. Default "Primary". */
  "aria-label"?: string;
  /** Three to five `TabBarItem`s; with more than five destinations, four of them and then a `TabBarMore` holding the rest. */
  children: React.ReactNode;
}

/**
 * The phone tab bar: fixed to the bottom under 720, 56px with its hairline inside plus the bottom safe area, and the side
 * insets in landscape. Not shown from 720 up or in print. Content pads past it by the bar, the inset and `space-6`, and
 * toasts sit above it, when it is a child of `AppShell` (`tabBar`).
 */
export function TabBar({ "aria-label": label = "Primary", className, children, ref, ...props }: TabBarProps) {
  const node = React.useRef<HTMLElement | null>(null);
  useKeysMark(node);
  // While an on-screen keyboard is up the bar is covered, as a platform's own tab bar is: it is not drawn, and what it pushed up comes down.
  useScreenKeyboardLayout();
  const setRef = React.useCallback(
    (element: HTMLElement | null) => {
      node.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) (ref as React.MutableRefObject<HTMLElement | null>).current = element;
    },
    [ref],
  );
  return (
    <nav {...props} ref={setRef} aria-label={label} data-pinned-edge="bottom" className={join("basalt-tabbar", className)}>
      <ul className="basalt-tabbar-list">{children}</ul>
    </nav>
  );
}

export interface TabBarItemProps extends Omit<React.ComponentProps<"a">, "children"> {
  /** The destination's glyph: a core glyph, drawn at 24 and in its selected form when it is the current page. */
  icon: IconComponent;
  /** The label, drawn at 12/16 under the glyph. One word where it can be. */
  children: string;
  /** This destination is the current page: `aria-current="page"`, the selected glyph and a 600 label, with no wash, pill or bar. */
  current?: boolean;
  /** Something new here: a 6px dot in the label's ink at the glyph's top end. These words are spoken with the name ("New activity"). Counts are spoken, never drawn. */
  dot?: string;
  /**
   * `"direct"` draws the dot in a 1px ring: something new addressed to the reader (a mention). The words in `dot` say it ("3 unread, 1 for you"). It is
   * separate from `current`, whose filled glyph still means the current page. Default `"plain"`.
   */
  dotKind?: "plain" | "direct";
}

/** The cell's glyph, label and dot, shared by a link and by More. */
function Cell({ icon, label, current, dot, dotKind }: { icon: IconComponent; label: string; current: boolean; dot?: string; dotKind?: "plain" | "direct" }) {
  return (
    <>
      <span className="basalt-tabbar-glyph">
        <ControlIcon icon={icon} size={24} selected={current} eager={current} />
        {dot ? <span className="basalt-tabbar-dot" data-kind={dotKind === "direct" ? "direct" : undefined} aria-hidden="true" /> : null}
      </span>
      <span className="basalt-tabbar-label" data-label={label}>{label}</span>
    </>
  );
}

/** One destination: a link that fills its cell. */
export function TabBarItem({ icon, children, current = false, dot, dotKind, className, ...props }: TabBarItemProps) {
  return (
    <li className="basalt-tabbar-entry">
      <a {...props} aria-current={current ? "page" : props["aria-current"]} className={join("basalt-tabbar-item", className)}>
        <Cell icon={icon} label={children} current={current} dot={dot} dotKind={dotKind} />
        {dot ? <span className="basalt-visually-hidden">, {dot}</span> : null}
      </a>
    </li>
  );
}

export interface TabBarMoreProps {
  /** The cell's glyph. Default: the core set's More. */
  icon?: IconComponent;
  /** The cell's label and the sheet's title. Default "More". */
  label?: string;
  /** The label of the page under More that is current, if one is: More then takes the current look, and its name says which. */
  current?: string;
  /** Something new under More, drawn as the cell's dot. */
  dot?: string;
  /** `"direct"` rings the dot: something new under More is addressed to the reader. Default `"plain"`. */
  dotKind?: "plain" | "direct";
  /** The destinations that did not fit: `NavItem`s, drawn as `Nav` rows in the bottom sheet. */
  children: React.ReactNode;
  /**
   * Rows that are not destinations, under the sheet's title and above the `Nav`, a divider under them: each child full width, 44 tall, on the `Nav`
   * rows' inset (`LoopsToggle`'s Button form, "Pause animations", say). They are outside the `nav` landmark, and a press on one leaves the sheet open.
   */
  before?: React.ReactNode;
}

/** Whether an element is drawn: `display: none` on it or an ancestor (the tab bar from 720) leaves it no boxes. */
const shown = (element: Element | null): element is HTMLElement => Boolean(element?.isConnected && element.getClientRects().length > 0);

/**
 * Where focus goes when More's sheet closes and More is not shown (the window is 720 or wider): the current page's link in the app shell's sidebar, which
 * holds every destination there, then the shell's brand link. Neither, outside an `AppShell`: Base UI's own return.
 */
function wideTarget(more: HTMLElement | null): HTMLElement | null {
  const shell = more?.closest(".basalt-app-shell");
  if (!shell) return null;
  const current = [...shell.querySelectorAll<HTMLElement>('a[aria-current="page"]')].find((link) => !link.closest(".basalt-tabbar") && shown(link));
  if (current) return current;
  const brand = shell.querySelector<HTMLElement>(".basalt-app-brand a");
  return shown(brand) ? brand : null;
}

/**
 * Where focus goes when the sheet closes while the window is wide: the wide target, or Base UI's own return when there is none, but only while focus is
 * still in the sheet or nowhere (the body), as Base UI's own check does. Focus the app has moved elsewhere stays there (`false`: no return).
 */
function wideReturn(more: HTMLElement | null): HTMLElement | boolean {
  const doc = more?.ownerDocument ?? document;
  const active = doc.activeElement;
  if (active && active !== doc.body && !active.closest(".basalt-tabbar-sheet")) return false;
  return wideTarget(more) ?? true;
}

/**
 * The last cell when there are more than five destinations: a button that opens the rest in a bottom `Sheet`. Inside `AppShell` with a `version`,
 * the sheet's last row is that version, under a divider (DECISIONS 320, 1.2).
 */
export function TabBarMore({ icon = MoreNavGlyph, label = "More", current, dot, dotKind, before, children }: TabBarMoreProps) {
  const [open, setOpen] = React.useState(false);
  const version = React.useContext(VersionContext);
  const footnote = React.useContext(FootnoteContext);
  const wide = useMediaQuery(`(width >= ${breakpoint.md}px)`);
  const trigger = React.useRef<HTMLButtonElement>(null);
  const closeOnLink = (event: React.MouseEvent) => { if ((event.target as Element).closest("a")) setOpen(false); };
  // The explicit name replaces the content's, so the dot's words are in it too (the hidden ", {dot}" under it was never read).
  const name = [label, ...(current ? [current, "current page"] : []), ...(dot ? [dot] : [])].join(", ");
  // Widening past 720 closes the sheet, as SiteMenu does: the bar and its More are gone (CSS), and the sheet is portalled, so nothing else would close it.
  React.useEffect(() => {
    if (wide && open) setOpen(false);
  }, [wide, open]);
  return (
    <li className="basalt-tabbar-entry">
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetTrigger ref={trigger} aria-label={name} data-current={current ? "" : undefined} className="basalt-tabbar-item basalt-tabbar-more">
          <Cell icon={icon} label={label} current={Boolean(current)} dot={dot} dotKind={dotKind} />
        </SheetTrigger>
        {/*
          Closed by widening (or by Esc once wide), focus cannot go back to More, which CSS has hidden: it goes to the shell's own copy of where the reader
          is. Only then: Base UI treats any `finalFocus` function as an explicit target and skips its own check that focus is still in the sheet, so under
          720 the prop is left unset and a page heading a router focused after a link in the sheet keeps focus. The wide target makes the same check itself.
        */}
        <SheetContent side="bottom" className="basalt-tabbar-sheet" finalFocus={wide ? () => wideReturn(trigger.current) : undefined}>
          <div className="basalt-tabbar-sheet-head">
            <SheetTitle>{label}</SheetTitle>
            <SheetClose render={<IconButton icon={CloseGlyph} label={`Close ${label.toLowerCase()}`} edge="end" />} />
          </div>
          {before != null ? <div className="basalt-tabbar-before">{before}</div> : null}
          <Nav aria-label={label} onClick={closeOnLink}>{children}</Nav>
          {footnote != null ? <div className="basalt-tabbar-footnote"><VersionPlaceContext.Provider value="more">{footnote}</VersionPlaceContext.Provider></div> : null}
          {version ? <div className="basalt-tabbar-version" onClick={closeOnLink}><VersionPlaceContext.Provider value="more">{version}</VersionPlaceContext.Provider></div> : null}
        </SheetContent>
      </Sheet>
    </li>
  );
}
