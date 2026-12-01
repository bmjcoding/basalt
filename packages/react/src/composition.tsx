import { Avatar as BaseAvatar } from "@base-ui/react/avatar";
import { Separator as BaseSeparator } from "@base-ui/react/separator";
import * as React from "react";

import { Icon } from "./icon";
import { PeekText } from "./text-peek";
import type { IconComponent, Orientation, PartProps } from "./types";
import { join, withClass } from "./utils";

export interface SeparatorProps extends PartProps<"div"> {
  orientation?: Orientation;
}

export function Separator({ className, ...props }: SeparatorProps) {
  return <BaseSeparator {...props} className={withClass("basalt-separator", className)} />;
}

/** A presence dot's status colour: `success` (here), `warning` (away), `danger` (busy), `neutral` (offline, tertiary ink). The words are the app's. */
export type AvatarPresenceStatus = "success" | "warning" | "danger" | "neutral";

/** A presence: the dot's status and the words that say it. The dot alone is never the state. */
export interface AvatarPresence {
  status: AvatarPresenceStatus;
  /**
   * The state in the app's own words, said after the name as given, and shown beside the avatar by the app (WCAG 1.4.1). Words only ("In the shop",
   * "Away"), or the words a row shows beside it with how long ("Away 12 min"): write the length as `Presence since` draws it, with `formatElapsed`
   * and `useNow("minute")`, so the name and the words on the row tick together and say the same.
   */
  label: string;
}

export type AvatarSize = 24 | 32 | 40 | 48;

export interface AvatarProps extends React.ComponentProps<"span"> {
  name: string;
  src?: string;
  size?: AvatarSize;
  /**
   * The app's own initials, one or two letters, drawn in place of the ones Basalt takes from `name` (its first and last words), for a
   * name whose words are not in that order ("Doe, Jane Q" is "JD", not "DQ"). Drawn as given, upper-cased; `name` stays what is said.
   */
  initials?: string;
  fallback?: React.ReactNode;
  /**
   * A presence dot at the end-bottom corner: `size-dot` plus `size-cut` in the status colour, cut out of the avatar by a `size-cut` ring in its ground. Its `label`
   * joins the avatar's name ("Rosa Delgado, In the shop"). Show the same words beside the avatar: the dot alone is never the state (the words beside it, already
   * said, may then be `aria-hidden`).
   */
  presence?: AvatarPresence;
}

export function Avatar({ name, src, size = 32, initials: own, fallback, presence, className, style, ...props }: AvatarProps) {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const initials = own?.trim() ? own.trim().toLocaleUpperCase() : [words[0], words.length > 1 ? words[words.length - 1] : undefined].filter(Boolean).map((word) => Array.from(word!)[0]).join("").toLocaleUpperCase();
  const parts = (
    <>
      {src ? <BaseAvatar.Image src={src} alt="" className="basalt-avatar-image" /> : null}
      {/* The initials are generated content (DECISIONS 525, WCAG 2.5.3): drawn, never text in the tree, so a control holding the avatar is named by its own
          label ("Account: Rui Okafor") and not held to contain the letters. An app's own `fallback` is its node, as given. */}
      <BaseAvatar.Fallback aria-hidden="true" className="basalt-avatar-fallback" data-initials={fallback == null ? initials || "?" : undefined}>{fallback ?? null}</BaseAvatar.Fallback>
    </>
  );
  if (!presence) {
    return (
      <BaseAvatar.Root {...props} role="img" aria-label={name} className={join("basalt-avatar", className)} style={{ width: size, height: size, ...style }}>
        {parts}
      </BaseAvatar.Root>
    );
  }
  // The dot sits past the circle's clip, so the avatar and its dot share a seat: the seat is the one image, named with the presence's words.
  return (
    <span {...props} role="img" aria-label={`${name}, ${presence.label}`} data-presence={presence.status} className={join("basalt-avatar-seat", className)} style={style}>
      <BaseAvatar.Root className="basalt-avatar" style={{ width: size, height: size }}>{parts}</BaseAvatar.Root>
      <span className="basalt-avatar-dot" aria-hidden="true" />
    </span>
  );
}

export interface AvatarGroupProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** `Avatar`s, as direct children. Each is drawn at the group's `size`. */
  children: React.ReactNode;
  /** The group's name, holding the full count ("On the bench today: 7 people"): the avatars past `max` are not drawn, so this is where they are said. */
  label: string;
  /** How many avatars to draw; the rest are one "+N" circle at the end. Default: every avatar. */
  max?: number;
  /** Every avatar's size, and the "+N" circle's. Default 32. Overlap is `space-1-5` at 24 and 32, `space-2` at 40 and 48. */
  size?: AvatarSize;
}

/**
 * Avatars in one overlapping row (look port O3): each later avatar over the one before, cut out of it by a `size-cut` ring in the ground (`--_surface`, or
 * `surface-page`). Past `max` the rest are one "+N" circle of the same size on the level plate (`text-xs` 500, tabular, primary ink), hidden from assistive
 * technology; the group is `role="group"`, named by `label`, which holds the full count.
 */
export function AvatarGroup({ children, label, max, size = 32, className, ...props }: AvatarGroupProps) {
  const all = React.Children.toArray(children).filter(React.isValidElement);
  const limit = max === undefined || !Number.isFinite(max) ? all.length : Math.max(0, Math.floor(max));
  const shown = all.slice(0, limit);
  const more = all.length - shown.length;
  return (
    <div {...props} role="group" aria-label={label} data-size={size} className={join("basalt-avatar-group", className)}>
      {shown.map((avatar) => React.cloneElement(avatar as React.ReactElement<{ size?: AvatarSize }>, { size }))}
      {more > 0 ? <span className="basalt-avatar-more" aria-hidden="true" style={{ width: size, height: size }}>+{more}</span> : null}
    </div>
  );
}

export interface EmptyStateProps extends Omit<React.ComponentProps<"section">, "title"> {
  title: React.ReactNode;
  description?: React.ReactNode;
  icon?: IconComponent;
  actions?: React.ReactNode;
  /** The title's heading level in the page outline; it never sets the size. Level 1 is for a page whose only heading is this one. */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  /**
   * The title's size, at 500 in primary ink at every level: `"base"` (the default, 14/20) in a panel or a list; `"md"` (16/24) for an empty state that
   * is a page's whole content under its title; `"lg"` (18/26).
   */
  titleSize?: "base" | "md" | "lg";
}

/** Guidance when a view has no content; never announced as an error on initial load. */
export function EmptyState({ title, description, icon, actions, headingLevel = 2, titleSize = "base", children, className, ...props }: EmptyStateProps) {
  const id = React.useId();
  return (
    <section {...props} aria-labelledby={id} className={join("basalt-empty-state", className)}>
      {icon ? <span className="basalt-empty-state-tile"><Icon icon={icon} size={20} className="basalt-empty-state-icon" /></span> : null}
      {React.createElement(`h${headingLevel}`, { id, className: "basalt-empty-state-title", "data-size": titleSize === "base" ? undefined : titleSize }, title)}
      {description ? <p className="basalt-empty-state-description">{description}</p> : null}
      {children}
      {actions ? <div className="basalt-empty-state-actions">{actions}</div> : null}
    </section>
  );
}

/** The steps of the type scale, small to large. `6xl` and `7xl` are display steps: a page writes the roles below on a heading, never a fixed step on a phone. */
export type TextSize = "xs" | "sm" | "base" | "md" | "lg" | "xl" | "2xl" | "3xl" | "4xl" | "5xl" | "6xl" | "7xl";
/**
 * The two display roles a heading takes (`Heading size`). Each is one name with three sizes that step at 720 and 1024 on the viewport and never
 * with its width: `"hero"` is 96/96, then 72/76 from 720 to 1023, then 44/48; `"display"` is 72/76, then 56/60, then 36/40.
 */
export type DisplayRole = "hero" | "display";
export type TextTone = "primary" | "secondary" | "tertiary" | "inherit";
export type TextWeight = "regular" | "medium" | "semibold";

/** Sizes of 20px and up: a new-tab arrow beside this text is drawn at 20px (see `.basalt-external` in the stylesheet). */
const LARGE: readonly (TextSize | DisplayRole)[] = ["xl", "2xl", "3xl", "4xl", "5xl", "6xl", "7xl", "hero", "display"];
/** The sizes that wrap as display type: balanced, at most `size-display-measure` wide, and a break-word safety net. */
const DISPLAY: readonly (TextSize | DisplayRole)[] = ["6xl", "7xl", "hero", "display"];

function typeStyle(size: TextSize | DisplayRole, weight: TextWeight): React.CSSProperties {
  // A role's size is the derived property for this window's band (--basalt-hero-size); a step's is its token (--basalt-text-6xl-size).
  const name = size === "hero" || size === "display" ? `--basalt-${size}` : `--basalt-text-${size}`;
  return { ...(LARGE.includes(size) ? { "--_external-size": "var(--basalt-size-icon-md)" } : null), "--_basalt-type-size": `var(${name}-size)`, "--_basalt-type-line": `var(${name}-line-height)`, "--_basalt-type-tracking": `var(${name}-tracking)`, "--_basalt-type-weight": `var(--basalt-font-weight-${weight})` } as React.CSSProperties;
}

export interface TextProps extends React.ComponentProps<"p"> {
  as?: "p" | "span" | "div";
  /** A step of the scale. `"6xl"` and `"7xl"` wrap as display type; the roles `"hero"` and `"display"` are for a `Heading`. */
  size?: TextSize;
  tone?: TextTone;
  /** Regular by default; `"6xl"` and `"7xl"` are display type and default to semibold. */
  weight?: TextWeight;
  mono?: boolean;
  /** Tabular figures, so columns of numbers don't shift. */
  tabular?: boolean;
  /**
   * Cut to this many lines with an ellipsis (a whole number, 1 or more). The element becomes a block box. The clamp's height is capped at that many of the
   * reader's own lines (`1lh`), so a user's line height (WCAG 1.4.12) shows whole lines and no part of the next.
   */
  lines?: number;
  /**
   * While the text is cut, its whole text opens over it on the level-3 plate. The text is the focus stop, and the plate opens on hover, keyboard focus and,
   * on touch, a hold of 500ms; inside a control (a link, a button, a summary, a label or a widget role), that control is the stop, the plate opens from its
   * hover and keyboard focus, and a long press stays the control's. Without hover there is no plate inside a control: the text shows whole at rest. Default true. Set false only for an excerpt whose whole text is one press away (a card or row that links to it). Read only
   * with `lines`.
   */
  peek?: boolean;
}

export function Text({ as = "p", size = "base", tone = "primary", weight, mono = false, tabular = false, lines, peek = true, className, style, ...props }: TextProps): React.JSX.Element {
  const display = DISPLAY.includes(size);
  const cut = lines !== undefined && Number.isInteger(lines) && lines >= 1 ? lines : undefined;
  // Display type is 600, as it is through Heading and as the skill's .text-6xl and .text-7xl are: a weight that is asked for still wins.
  const all = {
    ...props,
    "data-tone": tone,
    "data-mono": mono ? "" : undefined,
    "data-display": display ? "" : undefined,
    "data-lines": cut,
    "data-peek": cut && !peek ? "off" : undefined,
    className: join("basalt-text", tabular && "basalt-tabular", className),
    style: { ...typeStyle(size, weight ?? (display ? "semibold" : "regular")), ...(cut ? { "--_lines": cut } : null), ...style } as React.CSSProperties,
  };
  if (cut && peek) return <PeekText as={as} props={all} />;
  return React.createElement(as, all);
}

export interface HeadingProps extends React.HTMLAttributes<HTMLHeadingElement> {
  level?: 1 | 2 | 3 | 4 | 5 | 6;
  /**
   * A step of the scale, or one of the two display roles: `"hero"` (a page's one `h1` when its first screen is type) and `"display"` (a section's
   * headline on a page set at display size, an inner page's `h1`). A role steps at 720 and 1024; a display size is 600, balanced, at most
   * `size-display-measure` wide, with no `<br>` (two sentences meant as two lines are two `<span className="basalt-text-line">` blocks).
   */
  size?: TextSize | DisplayRole;
  ref?: React.Ref<HTMLHeadingElement>;
}

/** Heading level is document structure; size is its visual role. */
export function Heading({ level = 2, size = "2xl", className, style, ...props }: HeadingProps): React.JSX.Element {
  return React.createElement(`h${level}`, { ...props, "data-display": DISPLAY.includes(size) ? "" : undefined, className: join("basalt-heading", className), style: { ...typeStyle(size, "semibold"), ...style } });
}

export function InlineCode({ className, ...props }: React.ComponentProps<"code">) {
  // Code is left as written by a page translator (m2 I3); a caller's `translate` wins.
  return <code translate="no" {...props} className={join("basalt-inline-code", className)} />;
}

export interface VisuallyHiddenProps extends React.ComponentProps<"span"> {
  as?: "span" | "div" | "p";
}

/**
 * Text for assistive technology only: it is in the accessibility tree and takes no room on screen (the `.basalt-visually-hidden`
 * class, which an element can also carry itself). Use it for what the eye gets from layout, such as the word "to" between two
 * times; never for the only copy of a control's label that sighted people also need.
 */
export function VisuallyHidden({ as = "span", className, ...props }: VisuallyHiddenProps): React.JSX.Element {
  return React.createElement(as, { ...props, className: join("basalt-visually-hidden", className) });
}
