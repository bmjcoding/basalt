import * as React from "react";

import { ActionShortcut } from "./action-shortcut";
import { Button } from "./button";
import { Icon } from "./icon";
import type { IconComponent } from "./types";
import { join } from "./utils";

// The composer's context (the chat round's decision, 6.2 item B6): what the text is for while it is not a new message, such as an edit or a reply, as one
// band across the frame's top with a divider under it. Nothing here runs when the module loads.

/** Not exported from the package. What a `Composer` hands the context band it holds: where the band says it is, and the way back to the text. */
export interface ComposerBand {
  /** The band's words (the title and the time) describe the text; its cancel answers Esc in the text. `null` when the band leaves. */
  register: (band: { describedBy: string; cancel: (() => void) | undefined } | null) => void;
  /** Puts focus back in the text, after Cancel. */
  focusText: () => void;
}

export const ComposerBandContext = /* @__PURE__ */ React.createContext<ComposerBand | null>(null);

export interface ComposerContextProps extends Omit<React.ComponentProps<"div">, "title" | "children"> {
  /** What the text is for: "Editing message", "Replying to Maren Solberg". */
  title: React.ReactNode;
  /** The glyph before the title: the core `EditGlyph` while editing, the app's own for a reply. Drawn at 16 in secondary ink. */
  icon?: IconComponent;
  /** When the message being edited or answered was sent, as it is shown ("8:14 AM"). */
  time?: React.ReactNode;
  /** The same time, machine-readable, for the `time` element. */
  dateTime?: string;
  /** One line of the other person's words, cut with an ellipsis, for a reply. None while editing: the text already holds the words. */
  excerpt?: React.ReactNode;
  /** Ends the edit or the reply. Esc in the composer's text does the same, and focus goes back to the text. Without it there is no Cancel. */
  onCancel?: () => void;
  /** Cancel's word. Default "Cancel". */
  cancelText?: string;
}

/**
 * The composer's context (`Composer`'s `context`): one line across the frame's top, 36 tall (44 at touch size), a divider under it and the frame's 12 to
 * the text: the glyph, the title, the time, a reply's excerpt, and Cancel with an Esc chip at the end. Not a box: no fill, no rim, no plate. Its title and
 * time describe the text, so a reader hears what the words are for.
 */
export function ComposerContext({ title, icon, time, dateTime, excerpt, onCancel, cancelText = "Cancel", className, ...props }: ComposerContextProps) {
  const band = React.useContext(ComposerBandContext);
  const headId = React.useId();
  const cancel = React.useRef(onCancel);
  cancel.current = onCancel;
  const cancels = onCancel !== undefined;
  React.useLayoutEffect(() => {
    if (!band) return undefined;
    band.register({ describedBy: headId, cancel: cancels ? () => cancel.current?.() : undefined });
    return () => band.register(null);
  }, [band, headId, cancels]);
  return (
    <div {...props} role="group" aria-labelledby={headId} className={join("basalt-composer-context", className)}>
      {icon ? <Icon icon={icon} size={16} /> : null}
      <span id={headId} className="basalt-composer-context-head">
        <span className="basalt-composer-context-title">{title}</span>
        {time ? <time className="basalt-composer-context-time" dateTime={dateTime}><bdi>{time}</bdi></time> : null}
      </span>
      {excerpt ? <span className="basalt-composer-context-excerpt">{excerpt}</span> : null}
      {onCancel ? (
        <ActionShortcut shortcut="Esc" className="basalt-composer-context-cancel">
          <Button variant="ghost" size="xs" edge="end" onClick={() => { cancel.current?.(); band?.focusText(); }}>{cancelText}</Button>
        </ActionShortcut>
      ) : null}
    </div>
  );
}
