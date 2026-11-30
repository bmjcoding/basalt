import { PreviewCard as BasePreviewCard } from "@base-ui/react/preview-card";
import * as React from "react";

import { FadePort, popupName } from "./fade-port";
import { inPopupLevel, useFloatingLayer, usePopupLevel } from "./layers";
import { usePortalScope } from "./palette-scope";
import { EDGE_PADDING, KEEP_AXIS, PopupInputContext, usePopupInput } from "./popup-input";
import type { Align, OpenChangeDetails, PartProps, PlacementOffset, PlacementProps, PopupActions, Side } from "./types";
import { withClass } from "./utils";

export interface HoverCardProps {
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean, details: OpenChangeDetails) => void;
  /** Called after the open or close transition has finished. */
  onOpenChangeComplete?: (open: boolean) => void;
  /** Imperative handle: `close()` closes; `unmount()` ends a closing animation you ran yourself. */
  actionsRef?: React.RefObject<PopupActions | null>;
  children?: React.ReactNode;
}

/**
 * A preview of what a link leads to (a person, a repository, a page), shown while the link is hovered or focused (the look port, M4; DECISIONS 497).
 * It is a popover opened by hover and focus, on the popover's own surface: its opener's level plus one, the neutral rim, radius 12, `shadow-overlay`,
 * at most `size-popover-max` across. Esc closes it, and it stays open while the pointer moves onto it. It holds nothing a touch reader needs: a tap
 * follows the link, so whatever the card says must also be reachable at the link's destination. For a control's name use `Tooltip`; for content a
 * reader acts on use `Popover`.
 */
export function HoverCard({ onOpenChange, onOpenChangeComplete, ...props }: HoverCardProps) {
  // A key that opens or closes the card (focus on the link, Esc) runs no transition; a pointer runs the popover's (micro-details m4, K8).
  const mark = usePopupInput<OpenChangeDetails>(onOpenChange, onOpenChangeComplete);
  return (
    <PopupInputContext.Provider value={mark}>
      <BasePreviewCard.Root {...props} onOpenChange={(open, details) => mark.change(open, details as OpenChangeDetails)} onOpenChangeComplete={mark.complete} />
    </PopupInputContext.Provider>
  );
}

export interface HoverCardTriggerProps extends PartProps<"a"> {
  /** Milliseconds the pointer rests on the link before the card opens. Base UI's default (600) when omitted. */
  delay?: number;
  /** Milliseconds after the pointer leaves before the card closes. Base UI's default (300) when omitted. */
  closeDelay?: number;
}

/**
 * The link the card previews. Bare (give it `href`), it is drawn as Basalt's `Link`: the link's ink, hairline underline, hover and press, ring and, on a
 * line of its own on touch, its 44px hit box, with the words in the link's own label. With `render` (your own `Link` or router link), it draws what you
 * render and only adds the card's behaviour.
 */
export function HoverCardTrigger({ className, render, children, ...props }: HoverCardTriggerProps) {
  if (render !== undefined) return <BasePreviewCard.Trigger {...props} render={render} className={withClass("basalt-hover-card-trigger", className)}>{children}</BasePreviewCard.Trigger>;
  return (
    <BasePreviewCard.Trigger {...props} className={withClass("basalt-link basalt-hover-card-trigger", className)}>
      <span className="basalt-link-label">{children}</span>
    </BasePreviewCard.Trigger>
  );
}

export interface HoverCardContentProps extends PartProps<"div">, PlacementProps {
  side?: Side;
  align?: Align;
  /** Distance from the link, in pixels, or a function of the placement. 6 by default, as a popover's. */
  sideOffset?: PlacementOffset;
}

/** The card: the popover's surface, placed as a popover is (on its axis, 8px from every edge of what is seen). */
export function HoverCardContent({ side = "bottom", align = "start", sideOffset = 6, anchor, alignOffset, collisionAvoidance, collisionBoundary, collisionPadding, sticky, dir, className, children, ...props }: HoverCardContentProps) {
  const portalScope = usePortalScope();
  const layer = useFloatingLayer();
  // One level above its opener (floor 1, cap 3), never a fixed level.
  const level = usePopupLevel();
  const input = React.useContext(PopupInputContext)?.input;
  return (
    <BasePreviewCard.Portal {...portalScope}>
      <BasePreviewCard.Positioner side={side} align={align} sideOffset={sideOffset} anchor={anchor} alignOffset={alignOffset} collisionAvoidance={collisionAvoidance ?? KEEP_AXIS} collisionBoundary={collisionBoundary} collisionPadding={collisionPadding ?? EDGE_PADDING} sticky={sticky} dir={dir} style={layer} className="basalt-positioner">
        <BasePreviewCard.Popup {...props} dir={dir} data-level={level} data-input={input} className={withClass("basalt-popover basalt-hover-card", className)}>
          <FadePort className="basalt-popover-scroll" labelledBy={popupName}>{inPopupLevel(level, children)}</FadePort>
        </BasePreviewCard.Popup>
      </BasePreviewCard.Positioner>
    </BasePreviewCard.Portal>
  );
}
