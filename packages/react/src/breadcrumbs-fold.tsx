import * as React from "react";

import { inLevel, ModalDepth } from "./layers";
import type { SurfaceLevel } from "./layers";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "./menu";
import type { BreadcrumbItem } from "./navigation";

// The folded middle of a long Breadcrumbs path (DECISIONS 497): the fold's button opens a Menu of the places it holds. Loaded on demand by Breadcrumbs
// when a path folds, and built on its own with the Menu inlined (build.mjs), so a path that never folds, and every Link and Pagination, never carries it.
// It reads nothing from a context of the main build: Breadcrumbs hands it the opener's modal depth and surface level, and the button.

export interface BreadcrumbsFoldProps {
  items: readonly BreadcrumbItem[];
  /** The fold's button: Breadcrumbs' ghost xs IconButton with the `more` glyph, made the Menu's trigger. */
  trigger: React.ReactElement;
  /** The opener's modal depth and surface level, handed across the lazy boundary: this module's own copies of those contexts see none. */
  depth: number;
  level: SurfaceLevel;
}

export default function BreadcrumbsFold({ items, trigger, depth, level }: BreadcrumbsFoldProps): React.JSX.Element {
  return (
    <ModalDepth.Provider value={depth}>{inLevel(level, (
      <Menu>
        <MenuTrigger render={trigger} />
        <MenuContent>
          {items.map((item, at) => (
            <MenuItem
              key={at}
              className="basalt-breadcrumbs-fold-item"
              label={typeof item.label === "string" ? item.label : undefined}
              disabled={!item.href}
              nativeButton={false}
              render={item.href ? ({ children: row, ...rowProps }: React.ComponentProps<"a">) => <a {...rowProps} href={item.href}>{row}</a> : undefined}
            >
              {item.label}
            </MenuItem>
          ))}
        </MenuContent>
      </Menu>
    ))}</ModalDepth.Provider>
  );
}
