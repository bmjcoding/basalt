import { Popover as BasePopover } from "@base-ui/react/popover";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import * as React from "react";

import { FadePort, popupName } from "./fade-port";
import { usePortalScope } from "./palette-scope";
import { EDGE_PADDING, KEEP_AXIS, usePopupInput } from "./popup-input";

// The corner control's tooltip and popover of a message that was not sent (chat round, PR 1; Astra's review of #193, item 4), loaded when a failed message
// mounts (messenger.tsx), so a thread with no failed message carries no popup, no positioning and no Floating UI. Built on its own (build.mjs, as the
// stream's More popover is) with Base UI's tooltip and popover inlined. It imports of Basalt's only what holds no context of its own: the portal scope (a
// global context), popup-input.ts (its placement constants and the key mark) and the fade port (PopoverContent's scroll and cut-edge fade). The message
// draws the trigger, the glyph and the words, and hands the app's actions in already at the popover's level, in the package's own context. The classes and
// placement are Tooltip's and PopoverContent's. Nothing runs when this module loads.

export interface FailedPopupProps {
  /** The corner control (a ghost xs IconButton), rendered as both triggers so focus returns to it. */
  trigger: React.ReactElement<{ "aria-describedby"?: string }>;
  /** The popover's level: its opener's plus one. */
  level: number;
  /** The floating layer's stacking, from the page. */
  layer?: React.CSSProperties;
  /** The tooltip's words: "Not sent · {reason}". */
  tip: string;
  /** XCircle at 16, drawn by the message. */
  mark: React.ReactNode;
  /** The state's word, the popover's title: "Not sent". */
  title: string;
  /** Why, the popover's description. */
  reason: string;
  /** The app's recovery buttons, at the popover's level. A press on one closes the popover, unless it opens a popup of its own. */
  actions?: React.ReactNode;
  /** Open at once: the press that asked for it came while this module was loading. */
  initialOpen?: boolean;
}

export function FailedPopup({ trigger, level, layer, tip, mark: glyph, title, reason, actions, initialOpen = false }: FailedPopupProps) {
  const portalScope = usePortalScope();
  const [open, setOpen] = React.useState(initialOpen);
  const [tipOpen, setTipOpen] = React.useState(false);
  const input = usePopupInput<{ event?: Event; reason?: string }>();
  const id = React.useId();
  // While the popover is open its own tooltip is closed and its description cleared, and it does not come back on its own when the popover closes.
  React.useEffect(() => { if (open) setTipOpen(false); }, [open]);
  const shown = tipOpen && !open;
  const press = (event: React.MouseEvent) => {
    const control = (event.target as Element).closest("button, a[href]");
    if (control && !control.hasAttribute("aria-haspopup")) setOpen(false);
  };
  const described = React.cloneElement(trigger, { "aria-describedby": [trigger.props["aria-describedby"], shown ? id : undefined].filter(Boolean).join(" ") || undefined });
  return (
    <BasePopover.Root open={open} onOpenChange={(next, details) => { input.change(next, details); setOpen(next); }} onOpenChangeComplete={input.complete}>
      <BaseTooltip.Root open={shown} onOpenChange={(next) => setTipOpen(next && !open)} disabled={open}>
        <BaseTooltip.Trigger render={<BasePopover.Trigger render={described} />} />
        <BaseTooltip.Portal {...portalScope}>
          <BaseTooltip.Positioner side="top" sideOffset={6} collisionPadding={EDGE_PADDING} collisionAvoidance={KEEP_AXIS} className="basalt-positioner basalt-tooltip-positioner">
            <BaseTooltip.Popup id={id} role="tooltip" data-level={3} className="basalt-tooltip">{tip}</BaseTooltip.Popup>
          </BaseTooltip.Positioner>
        </BaseTooltip.Portal>
      </BaseTooltip.Root>
      <BasePopover.Portal {...portalScope}>
        <BasePopover.Positioner side="top" align="end" sideOffset={6} collisionPadding={EDGE_PADDING} collisionAvoidance={KEEP_AXIS} style={layer} className="basalt-positioner">
          <BasePopover.Popup data-level={level} data-input={input.input} className="basalt-popover basalt-message-failed-popover">
            {/* PopoverContent's port: a long reason in a short window scrolls with its cut edges faded, and is a stop while it holds nothing to focus. */}
            <FadePort className="basalt-popover-scroll" labelledBy={popupName}>
              <div className="basalt-message-failed-head">
                {glyph}
                <BasePopover.Title className="basalt-popover-title basalt-message-failed-title">{title}</BasePopover.Title>
              </div>
              <BasePopover.Description className="basalt-popover-description basalt-message-failed-reason">{reason}</BasePopover.Description>
              {actions ? <div className="basalt-message-failed-actions" onClick={press}>{actions}</div> : null}
            </FadePort>
          </BasePopover.Popup>
        </BasePopover.Positioner>
      </BasePopover.Portal>
    </BasePopover.Root>
  );
}
