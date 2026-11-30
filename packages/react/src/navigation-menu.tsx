import { NavigationMenu as BaseNavigationMenu } from "@base-ui/react/navigation-menu";
import * as React from "react";

import { ChevronDownGlyph } from "./glyphs/chevron-down";
import { Icon } from "./icon";
import { useFloatingLayer, usePopupLevel } from "./layers";
import { usePortalScope } from "./palette-scope";
import { GlidePlate } from "./plate";
import { EDGE_PADDING, KEEP_AXIS } from "./popup-input";
import type { SiteHeaderLink } from "./site-nav";
import type { IconComponent } from "./types";
import { join } from "./utils";

// The navigation menu (DECISIONS 497, the look port's M3): a site's bar of pill links in which an entry can open a panel of links. Its triggers are SiteNav's own
// items (the 32px pill in a 44px hit area, the pill's hover, secondary ink to primary, the shared glide) with a chevron that turns while the panel is open, and
// the open trigger keeps its pill. The panel is a popup (its opener's level plus one, floor 1, cap 3, never a fixed level): radius 12, the rim, shadow-overlay
// and space-1 of padding, holding an optional featured tile (surface-sunken-strong at radius 8) and the links in two columns as the popup's two-line rows (the
// one popup row: the 32px plate at radius 8, secondary ink lifting to primary, the description tertiary lifting to secondary; nothing cut, a long one wraps). It opens on hover, on a press and
// on Enter, Space or the down arrow, and Esc closes it. It is its own module, so `SiteNav` and the site header never carry Base UI's navigation menu.

/** One link in a panel. */
export interface NavigationMenuLink {
  href: string;
  /** The link's words, its name. */
  label: string;
  /**
   * A second line under the label: 13/18, tertiary at rest, lifting to secondary on the lit row. Part of the link's name. Nothing in the panel is cut: a
   * long label or description wraps and the row grows (a row is at most `size-popover-max` wide), since no plate would show a cut row whole.
   */
  description?: string;
  /** This link is the current page: `aria-current="page"`, primary ink at 600, no plate. */
  current?: boolean;
}

/** The panel's featured tile: one link drawn larger, at the panel's start. */
export interface NavigationMenuFeature {
  href: string;
  label: string;
  description?: string;
  /** A glyph at 20 above the words. */
  icon?: IconComponent;
}

/** An entry that opens a panel. */
export interface NavigationMenuGroup {
  /** The trigger's words, its name. */
  label: string;
  links: NavigationMenuLink[];
  feature?: NavigationMenuFeature;
}

/** A plain pill link (`SiteHeaderLink`) or a group that opens a panel. */
export type NavigationMenuEntry = SiteHeaderLink | NavigationMenuGroup;

export interface NavigationMenuProps extends Omit<React.ComponentProps<"nav">, "children"> {
  items: NavigationMenuEntry[];
  /** The landmark's name. Default "Primary". */
  "aria-label"?: string;
}

const isGroup = (entry: NavigationMenuEntry): entry is NavigationMenuGroup => Array.isArray((entry as NavigationMenuGroup).links);

/** The pill's words, as SiteNavLink draws them: the label reserves its 600 width. */
function Pill({ label, chevron = false }: { label: string; chevron?: boolean }) {
  return (
    <span className="basalt-site-pill">
      <span className="basalt-site-label" data-label={label}>{label}</span>
      {chevron ? <span className="basalt-navigation-menu-chevron"><Icon icon={ChevronDownGlyph} size={16} /></span> : null}
    </span>
  );
}

function Panel({ group }: { group: NavigationMenuGroup }) {
  const { feature } = group;
  return (
    <BaseNavigationMenu.Content className="basalt-navigation-menu-content">
      {feature ? (
        <BaseNavigationMenu.Link href={feature.href} className="basalt-navigation-menu-feature">
          {feature.icon ? <Icon icon={feature.icon} size={20} /> : null}
          <span className="basalt-navigation-menu-feature-label">{feature.label}</span>
          {feature.description ? <span className="basalt-navigation-menu-feature-description">{feature.description}</span> : null}
        </BaseNavigationMenu.Link>
      ) : null}
      <ul className="basalt-navigation-menu-links">
        {group.links.map((link) => (
          <li key={link.href + link.label}>
            <BaseNavigationMenu.Link
              href={link.href}
              active={Boolean(link.current)}
              data-described={link.description ? "" : undefined}
              className="basalt-menu-item basalt-navigation-menu-link"
            >
              <span className="basalt-menu-item-label">{link.label}</span>
              {link.description ? <span className="basalt-menu-item-description">{link.description}</span> : null}
            </BaseNavigationMenu.Link>
          </li>
        ))}
      </ul>
    </BaseNavigationMenu.Content>
  );
}

/**
 * A site's bar of pill links where an entry can open a panel of links: `SiteNav`'s row with groups. A plain entry is a pill link; a group is a pill trigger with a
 * chevron, and its panel holds its links in two columns and an optional featured tile. Under 720 the bar's links leave it, as `SiteNav`'s do: give the site's
 * narrow menu (`SiteMenu`) the groups' links.
 */
export function NavigationMenu({ items, className, ...props }: NavigationMenuProps) {
  const portalScope = usePortalScope();
  const layer = useFloatingLayer();
  const level = usePopupLevel();
  return (
    <BaseNavigationMenu.Root
      aria-label="Primary"
      {...props}
      data-size="md"
      data-orientation="row"
      className={join("basalt-site-links", "basalt-navigation-menu", className)}
    >
      <GlidePlate navigation />
      <BaseNavigationMenu.List className="basalt-site-links-list">
        {items.map((entry) =>
          isGroup(entry) ? (
            <BaseNavigationMenu.Item key={`group:${entry.label}`} value={entry.label}>
              <BaseNavigationMenu.Trigger className="basalt-site-link basalt-navigation-menu-trigger">
                <Pill label={entry.label} chevron />
              </BaseNavigationMenu.Trigger>
              <Panel group={entry} />
            </BaseNavigationMenu.Item>
          ) : (
            <BaseNavigationMenu.Item key={entry.href + entry.label}>
              <BaseNavigationMenu.Link href={entry.href} active={Boolean(entry.current)} className="basalt-site-link">
                <Pill label={entry.label} />
              </BaseNavigationMenu.Link>
            </BaseNavigationMenu.Item>
          ),
        )}
      </BaseNavigationMenu.List>
      <BaseNavigationMenu.Portal {...portalScope}>
        {/* Below its trigger, from its start; 8px from every edge of what is seen, on its own axis. */}
        <BaseNavigationMenu.Positioner side="bottom" align="start" sideOffset={6} collisionAvoidance={KEEP_AXIS} collisionPadding={EDGE_PADDING} style={layer} className="basalt-positioner">
          <BaseNavigationMenu.Popup data-level={level} className="basalt-navigation-menu-popup">
            <BaseNavigationMenu.Viewport className="basalt-navigation-menu-viewport" />
          </BaseNavigationMenu.Popup>
        </BaseNavigationMenu.Positioner>
      </BaseNavigationMenu.Portal>
    </BaseNavigationMenu.Root>
  );
}
