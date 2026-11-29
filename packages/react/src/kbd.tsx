import { CommandIcon } from "@phosphor-icons/react/dist/csr/Command";
import { ControlIcon } from "@phosphor-icons/react/dist/csr/Control";
import { OptionIcon } from "@phosphor-icons/react/dist/csr/Option";
import type * as React from "react";

import { useApplePlatform, useShortcutsVisible } from "./keyboard";
import { shortcutKeys, spokenShortcut } from "./shortcut";
import { join } from "./utils";

// ⌘ ⌥ ⌃ have no glyph in Geist or Geist Mono, so they are Phosphor's Command, Option and Control.
// Every other key (letters, ⇧ ↵ ⌫ ⇥, arrows, "Esc") stays text in Geist Mono.
const MODIFIERS = { "⌘": CommandIcon, "⌥": OptionIcon, "⌃": ControlIcon } as const;

export interface KbdProps extends React.ComponentProps<"kbd"> {
  /**
   * Marks this chip as a shortcut the app binds (a trigger's chip, a legend): it is hidden on a touch
   * device until a hardware key is pressed, and it names this machine's keys ("Mod+Shift+P" is ⇧⌘P on
   * Apple's systems and Ctrl Shift P elsewhere; a written ⌘ stays ⌘). A bare `Kbd` in running text is
   * documentation: it always shows and is drawn as written (only `Mod` adapts).
   */
  shortcut?: boolean;
  /**
   * The keys without the fill (DECISIONS 497): Geist Mono at 12/16, 2px apart, tertiary, lifting to secondary on a lit row. For a shortcut in a popup
   * row (Menu and command rows draw theirs this way) or a tooltip; a key on its own, in text, a legend or a trigger, stays a chip.
   */
  plain?: boolean;
}

/**
 * A key or a shortcut, e.g. "⌘K": one chip per key, a fill with no border. Written as a string it is
 * split into its keys and read out in words ("Command K"); a menu row passes `aria-hidden` and carries
 * the shortcut itself. Show real shortcuts only, one per row, never on the primary fill. Pass `shortcut`
 * when the chip stands for a key the app binds, so touch devices without a keyboard don't show it.
 */
export function Kbd({ className, children, shortcut, plain = false, ...props }: KbdProps) {
  const form = plain ? { "data-plain": "" } : null;
  if (shortcut) return <ShortcutChip {...props} {...form} className={className}>{children}</ShortcutChip>;
  return <Chip {...props} {...form} className={className}>{children}</Chip>;
}

// A separate component, so a bare Kbd never installs the reveal listener. A shortcut chip is bound (m3 X2): it names this machine's keys.
function ShortcutChip(props: React.ComponentProps<"kbd">) {
  useShortcutsVisible();
  return <Chip {...props} bound data-shortcut="" />;
}

/**
 * Not exported from the package: a bound shortcut that stays visible on a touch screen (`ShortcutList`'s rows). It names this machine's keys as
 * a `Kbd shortcut` does, and carries no `data-shortcut`, so it is not hidden until a hardware key is pressed and installs no listener.
 */
export function BoundKbd(props: React.ComponentProps<"kbd">) {
  return <Chip {...props} bound />;
}

// Each key chip is left as written by a page translator (m2 I3), never the outer kbd, so the hidden spoken words still translate. A caller's `translate` wins.
function Chip({ className, children, bound = false, ...props }: React.ComponentProps<"kbd"> & { bound?: boolean }) {
  if (typeof children !== "string") {
    return (
      <kbd {...props} className={join("basalt-kbd", className)}>
        <kbd className="basalt-kbd-key" translate={props.translate ?? "no"}>{children}</kbd>
      </kbd>
    );
  }
  return <KeysChip {...props} className={className} shortcut={children} bound={bound} />;
}

// "Mod" is one form for the machine's platform, at its natural width: ⌘↵ on a Mac draws as a hand-written "⌘↵" does. A bound chip names every key
// this machine's way (⌃ ⌥ ⇧ on Apple's systems, Ctrl Alt Shift elsewhere); prose is drawn as written. The platform is read at the first client render
// (it never changes, so there is nothing to subscribe to); a server-rendered page draws the "not Apple's" form and settles at hydration.
function KeysChip({ shortcut, bound, className, ...props }: Omit<React.ComponentProps<"kbd">, "children"> & { shortcut: string; bound: boolean }) {
  const apple = useApplePlatform();
  const keys = shortcutKeys(shortcut, apple, bound);
  return (
    <kbd {...props} className={join("basalt-kbd", className)}>
      <span className="basalt-visually-hidden">{bound ? spokenShortcut(keys, apple) : spokenShortcut(keys)}</span>
      {keys.map((key, index) => {
        const Glyph = MODIFIERS[key as keyof typeof MODIFIERS];
        return (
          <kbd key={index} className="basalt-kbd-key" translate={props.translate ?? "no"} aria-hidden="true">
            {Glyph ? <Glyph size={12} weight="bold" className="basalt-icon" aria-hidden="true" focusable="false" /> : key}
          </kbd>
        );
      })}
    </kbd>
  );
}
