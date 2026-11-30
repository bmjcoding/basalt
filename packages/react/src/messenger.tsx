import { ArrowsOutSimpleIcon } from "@phosphor-icons/react/dist/csr/ArrowsOutSimple";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { XCircleIcon } from "@phosphor-icons/react/dist/csr/XCircle";
import { messageTintStyle } from "@srasyndicate/basalt-tokens/message-tint-style";
import * as React from "react";

import { useArrival } from "./arrival";
import type { ArrivalProps } from "./arrival";
import { Button, IconButton } from "./button";
import { Avatar, Text } from "./composition";
import { DotSep } from "./dot-sep";
import { ArrowDownGlyph } from "./glyphs/arrow-down";
import { DownloadGlyph } from "./glyphs/download";
import { Icon } from "./icon";
import { inLevel, inPopupLevel, useFloatingLayer, usePanelLevel, usePopupLevel } from "./layers";
import { useMergedRef } from "./merged-ref";
import { safeHref } from "./safe-href";
import { watchScrollFade } from "./scroll-fade";
import { holdsFocusable } from "./scroll-stop";
import { QuietMore } from "./stream";
import type { IconComponent } from "./types";
import type { MessageTint, MessageTintKind } from "./message-tint";
import { join as classes } from "./utils";

// ---- The messenger (chat round, PR 1; Fable's decision, final with its revisions after the final positions) ----
// A two-sided thread of message bubbles beside the editorial `Stream`, which stays: yours on the end side on the plate of the level the thread sits in,
// theirs on the start side on the surface of the bubble's own level, each an in-flow panel (its parent's level plus one, Basalt's one rim, radius 12)
// with a 2px joined corner on the sender's side and a 2px seam between bubbles of one group. The app says what joins (`join`), the words and the data;
// Basalt draws. A bubble is a place, not a control: it is never a tab stop, and it takes `tabindex="-1"` only as a destination (a link opened it, or
// Jump to latest landed on it). A message that was not sent keeps its fill, takes a danger hairline, "Not sent" in its foot and XCircle in its top end
// corner. The actions are the app's nodes: in the wide thread (md, a container of 640 or more, a fine pointer, a window of 720 or more) the last of a
// group carries them in its foot and an earlier one in a lane beside it; everywhere else one More control sits beside every bubble. All of it is the
// stylesheet's: React renders every form and the layout picks one. Nothing runs when this module loads.

export type MessengerSize = "md" | "sm";

interface MessengerContext {
  you: string;
  /** The tint the thread paints (chat PR 4): a `MessageBlock` in your bubble on a filled tint is a neutral inset. */
  tint: MessageTintKind;
}
const MessengerContext = /* @__PURE__ */ React.createContext<MessengerContext>({ you: "You", tint: "neutral" });
/** Whose bubble a part is in, for a `MessageBlock`. */
const OwnContext = /* @__PURE__ */ React.createContext(false);

export interface MessengerProps extends Omit<React.ComponentProps<"ol">, "children"> {
  /** Names the thread ("Messages with Maren Solberg"), when no heading does. */
  label?: string;
  /** `"md"` (the default) or `"sm"`, the compact thread a card holds: 13px words, a 24px avatar, tighter padding, and always More beside every bubble. */
  size?: MessengerSize;
  /** The word the hidden prefix says for the reader's own messages. Default "You". */
  youLabel?: string;
  /**
   * The bubble colors (chat PR 4): a result of `messageTint` (from `useMessageTint`, or `@srasyndicate/basalt-tokens/palettes`), proved in both themes before
   * it paints. Its hooks are written on this list's root only; a result that is not `ok`, a neutral one, or one the engine did not make paints nothing, and
   * the thread is neutral. A sender is always told by side and by name or "You", never by the tint.
   */
  tint?: MessageTint | null;
  /** `Message`s, `StreamNote`s (centred here) and `EventLogRule`s (a day), oldest first. */
  children: React.ReactNode;
}

/**
 * The thread: an ordered list of `Message`, `StreamNote` and `EventLogRule`, oldest first. It is not a live region and draws no scroller: the app's
 * port scrolls it, `useFollowEnd` follows its end while the reader is at it and counts what arrives below, and the app says a new message through its
 * `StatusLine`. A new sender's group starts `space-4` below the last entry; bubbles of one group stand `space-0-5` apart.
 */
export function Messenger({ label, size = "md", youLabel = "You", tint, className, style, ref, children, ...props }: MessengerProps) {
  // The hooks, from the one emitter: empty for anything it does not write, so the kind below is "neutral" exactly when nothing is painted.
  const hooks = React.useMemo(() => messageTintStyle(tint as Parameters<typeof messageTintStyle>[0]), [tint]);
  const kind: MessageTintKind = Object.keys(hooks).length && tint ? tint.kind : "neutral";
  const context = React.useMemo(() => ({ you: youLabel, tint: kind }), [youLabel, kind]);
  // A change of tint is instant (Astra's red team of #206): the commit that writes the new hooks also writes `data-tint-switching`, which zeroes every
  // transition in the thread, so a fill and its inks change together; the layout effect flushes style and the next commit takes the attribute off. The
  // first render is not a change.
  const key = JSON.stringify(hooks);
  const [applied, setApplied] = React.useState(key);
  const switching = key !== applied;
  const list = React.useRef<HTMLOListElement>(null);
  const listRef = useMergedRef(list, ref);
  React.useLayoutEffect(() => {
    if (!switching) return;
    if (list.current) void getComputedStyle(list.current).backgroundColor;
    setApplied(key);
  }, [switching, key]);
  return (
    <MessengerContext.Provider value={context}>
      <ol role="list" aria-label={label} {...props} ref={listRef} data-size={size} data-tint={kind === "neutral" ? undefined : kind} data-tint-switching={switching ? "" : undefined} style={kind === "neutral" ? style : ({ ...hooks, ...style } as React.CSSProperties)} className={classes("basalt-messenger", className)}>{children}</ol>
    </MessengerContext.Provider>
  );
}

/** Where a message stands in its sender's group: the app's rule (the author, the minutes between), never a number in Basalt. */
export type MessageJoin = "first" | "middle" | "last";

/** A message that was not sent: why, and what the reader can do. */
export interface MessageFailure {
  /** Why, in the app's words: "The connection dropped." Said in the corner control's name and tooltip, and the popover's description. */
  reason: string;
  /** The app's recovery, as buttons for the popover: a primary `sm` "Retry" and an outline `sm` "Edit". A press on one closes the popover. The outcome is the app's. */
  actions?: React.ReactNode;
  /** The state's word. Default "Not sent". */
  label?: string;
}

export interface MessageProps extends ArrivalProps, Omit<React.ComponentProps<"li">, "children" | "ref" | "tabIndex"> {
  /** The reader's own message: on the end side, on the plate, with no avatar and no sender row. */
  own?: boolean;
  /** Who said it: the sender row's name (theirs), and the hidden prefix (theirs; yours says `youLabel`). */
  author: string;
  /** The face beside theirs, on the group's last bubble. Default an `Avatar` of `author`. It is decoration: the name is what is read. */
  avatar?: React.ReactNode;
  /** When, as the app writes it ("8:14 AM"). Basalt does not format it. */
  time: string;
  /** The same moment for machines. */
  dateTime?: string;
  /** This message's place in its sender's group. Absent for a message alone. A message that was not sent never joins. */
  join?: MessageJoin;
  /** More of the sender row (theirs), after the name, in tertiary at 12: a `Presence`. */
  meta?: React.ReactNode;
  /** The app's status words after the time in the foot ("Sent", "Edited"), said in the hidden prefix too. Words only, no dashes. */
  status?: string;
  /** Not sent: the danger hairline, "Not sent" in the foot and the corner control. Its fill never changes. */
  failed?: MessageFailure;
  /**
   * The app's actions for this message: ghost `xs` IconButtons with 16px glyphs, each with a `Tooltip` and a name that says whose message it is (Edit,
   * Copy, Copy link). Up to four; more go in one menu. Write the same nodes for every message: Basalt draws them where the layout puts them.
   */
  actions?: React.ReactNode;
  /** The More control's name. Default "Actions for your message, {time}" or "Actions for the message from {author}, {time}". */
  actionsLabel?: string;
  /** The words, and what a bubble holds: a `StreamQuote`, a `CodeBlock`, a `MessageFile`, a `MessageImage`, a `MessageBlock`. */
  children: React.ReactNode;
}

const DEFAULT_ARRIVED = "Linked";
/** The avatar's size is the thread's (32, 28 in a narrow container, 24 in sm): the stylesheet's, so a container query can change it. */
const FACE = { width: "var(--_avatar)", height: "var(--_avatar)" } as React.CSSProperties;

/** The face beside theirs at the thread's size: Basalt's `Avatar` of the author, or the app's own element (an `Avatar` with a photo), given the same size. */
function face(avatar: React.ReactNode, author: string) {
  if (avatar == null) return <Avatar name={author} size={32} style={FACE} />;
  if (!React.isValidElement<{ style?: React.CSSProperties }>(avatar)) return avatar;
  return React.cloneElement(avatar, { style: { ...avatar.props.style, ...FACE } });
}

/** A message bubble. See the module note. */
export function Message({ own = false, author, avatar, time, dateTime, join, meta, status, failed, actions, actionsLabel, arrived, arrivedLabel = DEFAULT_ARRIVED, onArrivedEnd, className, children, ...props }: MessageProps) {
  const { you } = React.useContext(MessengerContext);
  const level = usePanelLevel();
  const arrival = useArrival<HTMLDivElement>({ arrived, onArrivedEnd });
  // A message that was not sent never joins.
  const place = failed ? undefined : join;
  const alone = place === undefined;
  const opens = alone || place === "first";
  const closes = alone || place === "last";
  const failedWord = failed?.label ?? "Not sent";
  const said = failed ? failedWord : status;
  const timeEl = <time dateTime={dateTime}>{time}</time>;
  const name = actionsLabel ?? (own ? `Actions for your message, ${time}` : `Actions for the message from ${author}, ${time}`);
  // The sender row draws the name (theirs, opening a group); the prefix in the bubble says who and when, so the drawn name is not read twice.
  const sender = !own && opens;
  const word = arrival.ever ? <span className="basalt-stream-word" data-on={arrival.on ? "" : undefined} aria-hidden={arrival.on ? undefined : true}>{arrivedLabel}</span> : null;
  return (
    <li {...props} data-own={own ? "" : undefined} data-join={place} data-failed={failed ? "" : undefined} className={classes("basalt-message", className)}>
      {sender ? (
        <div className="basalt-message-sender">
          <bdi className="basalt-message-author" aria-hidden="true">{author}</bdi>
          {meta ? <span className="basalt-message-meta">{meta}</span> : null}
          {word}
        </div>
      ) : word ? <div className="basalt-message-word">{word}</div> : null}
      <div className="basalt-message-row">
        {own ? null : <span className="basalt-message-avatar" aria-hidden="true">{closes ? face(avatar, author) : null}</span>}
        <div className="basalt-message-track">
          <div {...arrival.attrs} data-level={level} className="basalt-message-bubble">
            <span className="basalt-visually-hidden"><bdi>{own ? you : author}</bdi>, <bdi>{timeEl}</bdi>{said ? <>, {said}</> : null}. </span>
            {/* The corner control's seat floats at the end of the words' first line, so it is the words' first child. */}
            <div className="basalt-message-text"><OwnContext.Provider value={own}>{inLevel(level, <>{failed ? <FailedCorner failure={failed} word={failedWord} /> : null}{children}</>)}</OwnContext.Provider></div>
          </div>
          {/* The open side: in the wide thread an earlier bubble's lane (its time and the actions), everywhere else the More seat beside every bubble. */}
          <div className="basalt-message-side">
            {closes ? null : (
              <span className="basalt-message-lane">
                <bdi className="basalt-message-time" aria-hidden="true">{time}</bdi>
                {actions ? <span className="basalt-message-actions">{actions}</span> : null}
              </span>
            )}
            {/* An earlier bubble's time is in its lane, which only the wide thread draws: everywhere else More holds it, with or without actions. */}
            {actions || !closes ? (
              <span className="basalt-message-more">
                <QuietMore label={name}>{closes ? null : <bdi className="basalt-message-time">{time}</bdi>}{actions}</QuietMore>
              </span>
            ) : null}
          </div>
        </div>
      </div>
      {closes ? (
        <div className="basalt-message-foot">
          <span className="basalt-message-said" aria-hidden="true">
            <bdi className="basalt-message-time">{time}</bdi>
            {said ? <><DotSep /><span className={failed ? "basalt-message-failed-word" : undefined}>{said}</span></> : null}
          </span>
          {actions ? <span className="basalt-message-actions">{actions}</span> : null}
        </div>
      ) : null}
    </li>
  );
}

// The corner control's tooltip and popover load when a failed message mounts (message-failed.tsx, built on its own with Base UI inlined), so a thread
// with no failed message carries none of them. Assigned on first use, so loading this module does nothing.
type FailedModule = typeof import("./message-failed");
let failedLoading: Promise<FailedModule> | undefined;
const loadFailed = () => (failedLoading ??= import("./message-failed").catch((error) => { failedLoading = undefined; throw error; }));

/**
 * The corner control of a message that was not sent: a ghost `xs` IconButton with XCircle at 16, in a seat at the end of the words' first line, drawn at
 * once with its name. Hover or focus opens its `Tooltip`; a press opens a `Popover` (its opener's level plus one) with the state, the reason and the app's
 * actions. While the popover is open its own tooltip is closed and its description cleared; no other tooltip is touched. Esc returns focus to the
 * control. Until the two popups have loaded the control is the same button, and a focus it holds when they arrive stays on it.
 */
function FailedCorner({ failure, word }: { failure: MessageFailure; word: string }) {
  const level = usePopupLevel();
  const layer = useFloatingLayer();
  const [Popup, setPopup] = React.useState<FailedModule["FailedPopup"] | null>(null);
  const button = React.useRef<HTMLButtonElement>(null);
  const focused = React.useRef(false);
  // A press made while the popups are still loading is kept and replayed once they arrive: the popover opens then. If the load fails, the press is let go
  // and the next press asks again (the loader keeps no rejected promise).
  const pressed = React.useRef(false);
  const mounted = React.useRef(true);
  const load = React.useCallback(() => loadFailed().then((module) => {
    if (!mounted.current) return;
    focused.current = document.activeElement === button.current;
    setPopup(() => module.FailedPopup);
  }), []);
  React.useEffect(() => {
    mounted.current = true;
    load().catch(() => {});
    return () => { mounted.current = false; };
  }, [load]);
  React.useLayoutEffect(() => { if (Popup && focused.current) button.current?.focus({ preventScroll: true }); }, [Popup]);
  const press = () => { pressed.current = true; load().catch(() => { pressed.current = false; }); };
  const trigger = <IconButton ref={button} icon={XCircleIcon} iconSlot="status-danger" label={`${word}: ${failure.reason}`} variant="ghost" size="xs" className="basalt-message-failed-control" onClick={Popup ? undefined : press} />;
  return (
    <span className="basalt-message-seat">
      {/* The app's recovery buttons are given the popover's level here, in the package's own context, so a popup one of them opens stands one above it. */}
      {Popup ? <Popup trigger={trigger} level={level} layer={layer} initialOpen={pressed.current} tip={`${word} · ${failure.reason}`} mark={<Icon icon={XCircleIcon} slot="status-danger" size={16} />} title={word} reason={failure.reason} actions={failure.actions ? inPopupLevel(level, failure.actions) : undefined} /> : trigger}
    </span>
  );
}

export interface MessageBlockProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** What it holds is already a panel (a `Card`, a `Callout`): the block draws nothing round it. */
  panel?: boolean;
  /** Anything a bubble holds that is not words, a quote, code, a file or an image: a `DisclosureRow`, an `ActivityList`, a `Trace` (theirs only), a badge, the app's own. */
  children: React.ReactNode;
}

/**
 * A part of a bubble that paints Basalt's own inks (a `DisclosureRow`, an `ActivityList`, an agent's `Trace` in theirs, a badge, the app's own). A bubble
 * holding a trace is its full measure from the trace's first frame. On the neutral fill and a quiet tint it
 * draws nothing; in your bubble on a filled tint it is a neutral inset (the bubble's level plus one, radius 8, `space-2` by `space-3`, no rim), since those
 * parts paint Basalt's inks. What it holds reads Basalt's public inks, never the bubble's private ones; an inset restates the standard selected-text pair.
 */
export function MessageBlock({ panel = false, className, children, ...props }: MessageBlockProps) {
  const { tint } = React.useContext(MessengerContext);
  const own = React.useContext(OwnContext);
  const level = usePanelLevel();
  const inset = !panel && own && tint === "filled";
  return <div {...props} data-panel={panel ? "" : undefined} data-inset={inset ? "" : undefined} data-level={inset ? level : undefined} className={classes("basalt-message-block", className)}>{inset ? inLevel(level, children) : children}</div>;
}

export interface MessageFileProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The file's name, cut with an ellipsis and read whole on hover, focus or a hold. */
  name: string;
  /** Its size, as the app writes it ("3.9 KB"). */
  size?: string;
  /** Its kind, in words ("PDF", "Spreadsheet"). */
  kind?: string;
  /** The kind's glyph at 16. Default Phosphor's File (the icon set's `file` slot). */
  icon?: IconComponent;
  /**
   * Where the file is: Download is a link to it with the `download` attribute. Checked by `safeHref` (relative, `http`, `https`, `mailto`, `tel`); an empty
   * or unsafe address draws no link (a `blob:` file is the app's `onDownload`).
   */
  href?: string;
  /** Download is a button that calls this, where the app fetches the file itself. */
  onDownload?: () => void;
  /** Download's name. Default "Download {name}". */
  downloadLabel?: string;
}

/**
 * A file in a bubble: a panel on its own surface (the bubble's level plus one, radius 8, the rim), the kind's glyph in a 28 seat, the name at 13 and
 * 500, its size and kind at 12 in secondary, and a ghost `sm` Download at the end. Files stand `space-2` apart.
 */
export function MessageFile({ name, size, kind, icon = FileIcon, href, onDownload, downloadLabel, className, ...props }: MessageFileProps) {
  const level = usePanelLevel();
  const label = downloadLabel ?? `Download ${name}`;
  // The file's address is data (a message's attachment), so it is checked before it is drawn (the safe-sinks rule): an empty or unsafe one draws no link,
  // and Download is then the app's `onDownload`, or nothing.
  const safe = href !== undefined ? safeHref(href) : null;
  const facts = [size, kind].filter(Boolean) as string[];
  return (
    <div {...props} data-level={level} className={classes("basalt-message-file", className)}>
      <span className="basalt-message-file-seat" aria-hidden="true"><Icon icon={icon} slot={icon === FileIcon ? "file" : undefined} size={16} /></span>
      <span className="basalt-message-file-words">
        <Text as="span" size="sm" weight="medium" lines={1} className="basalt-message-file-name"><bdi>{name}</bdi></Text>
        {facts.length ? (
          <span className="basalt-message-file-facts">
            {facts.map((fact, i) => <React.Fragment key={i}>{i ? <DotSep spaced /> : null}<bdi>{fact}</bdi></React.Fragment>)}
          </span>
        ) : null}
      </span>
      {safe !== null ? (
        <IconButton icon={DownloadGlyph} label={label} variant="ghost" size="sm" render={<a href={safe} download />} nativeButton={false} />
      ) : onDownload ? (
        <IconButton icon={DownloadGlyph} label={label} variant="ghost" size="sm" onClick={onDownload} />
      ) : null}
    </div>
  );
}

export interface MessageImageProps extends Omit<React.ComponentProps<"figure">, "children" | "onClick"> {
  src: string;
  /** What the image shows, for a reader who cannot see it. */
  alt: string;
  /** Its own width and height in pixels: required, so its frame is drawn at its aspect ratio before it loads and nothing shifts. */
  width: number;
  height: number;
  /** The file's name, in the caption. */
  name?: string;
  /** Its facts, in the caption after the name ("3.9 KB · 850 × 1600"). */
  facts?: string;
  /**
   * The press: the app opens its viewer (`ImageViewer`). The button is passed, so focus can return to it (the viewer's `opener`). Without it the image is not a control: a still picture with no
   * button, no expand cue and no zoom cursor, so nothing offers an action that does nothing.
   */
  onOpen?: (opener: HTMLButtonElement) => void;
  /** The button's name. Default "Open image {name}" (or "Open image" with no name). */
  openLabel?: string;
}

/**
 * An image in a bubble: a button holding a frame at the image's own aspect ratio, at most `size-message-image-width` (360) on its longer side, radius 8
 * and the rim (`border-hover` on hover), `cursor: zoom-in`, with an expand cue (a 24 chip with the hairline) at its top end on hover and focus; under it
 * the caption, the name and the facts at 12 in secondary.
 */
export function MessageImage({ src, alt, width, height, name, facts, onOpen, openLabel, className, style, ...props }: MessageImageProps) {
  const level = usePanelLevel();
  const ratio = width > 0 && height > 0 ? width / height : 1;
  return (
    <figure {...props} className={classes("basalt-message-image", className)} style={{ "--_ratio": ratio, ...style } as React.CSSProperties}>
      {onOpen ? (
        <button type="button" className="basalt-message-image-open" aria-label={openLabel ?? (name ? `Open image ${name}` : "Open image")} onClick={(event) => onOpen(event.currentTarget)}>
          <span className="basalt-message-image-frame" data-level={level}>
            <img src={src} alt={alt} width={width} height={height} decoding="async" className="basalt-message-image-img" />
            <span className="basalt-message-image-cue" aria-hidden="true"><Icon icon={ArrowsOutSimpleIcon} size={16} /></span>
          </span>
        </button>
      ) : (
        <span className="basalt-message-image-open" data-static="">
          <span className="basalt-message-image-frame" data-level={level}>
            <img src={src} alt={alt} width={width} height={height} decoding="async" className="basalt-message-image-img" />
          </span>
        </span>
      )}
      {name || facts ? (
        <figcaption className="basalt-message-image-caption">
          {name ? <bdi className="basalt-message-image-name">{name}</bdi> : null}
          {facts ? <bdi className="basalt-message-image-facts">{facts}</bdi> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}

// ---- Following the end ----

/** What `useFollowEnd` knows about its port. */
export interface FollowEnd {
  /** The reader is at the end: what arrives is followed. */
  atEnd: boolean;
  /** How many messages arrived below while the reader was away from the end. */
  unread: number;
  /** Goes to the end at once and focuses the first new message, a place with no ring (the last message, with none new). */
  jump: () => void;
  /**
   * A ref for the port, for a port that mounts on its own later than the component that calls the hook (a child that shows it once its data loads): put
   * it on the port, beside the app's own ref or in its place. A port given only as the hook's ref object is read after each render of the caller.
   */
  ref: (element: HTMLElement | null) => void;
}

/** How near the end, in px, still counts as at it: a fraction of a pixel of rounding never leaves it. */
const NEAR = 2;

/**
 * Follows a thread's end while the reader is at it, and counts the messages that arrive below while they are not. `port` is the app's scroller round the
 * `Messenger`: it opens at the end (unless an entry in it has arrived by a link), and its cut edges fade by the shipped scroll fade (16px). While it
 * overflows and holds nothing focusable it is a tab stop. The app says a new message through its `StatusLine`. Give the port as a ref object, or leave it out
 * and put `follow.ref` on the port.
 */
export function useFollowEnd(port?: React.RefObject<HTMLElement | null>): FollowEnd {
  const [atEnd, setAtEnd] = React.useState(true);
  const [unread, setUnread] = React.useState(0);
  const state = React.useRef({ atEnd: true, top: 0, first: null as HTMLElement | null, count: 0 });
  // The port as mounted. A ref object stays the same when the element it holds mounts later (after the thread loads), so the element is read after every
  // render and the port is attached in the same layout pass that mounts it: before an app's own effect scrolls it, and with no render in between.
  const attached = React.useRef<{ box: HTMLElement; detach: () => void } | null>(null);
  const bind = (box: HTMLElement | null) => {
    if (attached.current?.box === box) return;
    attached.current?.detach();
    attached.current = box ? { box, detach: attach(box) } : null;
  };
  React.useLayoutEffect(() => { const box = port?.current; if (box) bind(box); else if (port && attached.current && !attached.current.box.isConnected) bind(null); });
  // A callback ref, stable, that attaches the port in the commit that mounts it (and lets it go when it unmounts).
  const bindRef = React.useRef(bind);
  bindRef.current = bind;
  // React calls it with null in the commit that removes the port, before the node leaves the page, so null always lets the port go (Neon's review of #193).
  const ref = React.useCallback((element: HTMLElement | null) => { bindRef.current(element); }, []);
  React.useLayoutEffect(() => () => { attached.current?.detach(); attached.current = null; }, []);
  function attach(box: HTMLElement) {
    const s = state.current;
    // A new port starts with nothing unread: what a port before it counted is gone with it.
    s.first = null;
    s.count = 0;
    setUnread(0);
    const end = () => { box.scrollTop = box.scrollHeight; s.top = box.scrollTop; };
    const messages = () => [...box.querySelectorAll<HTMLElement>(".basalt-message")];
    // The messages already counted or shown, so a message the app moves, or older ones it puts above while the reader is away, are never new. A set built
    // here, inside the effect: nothing is allocated when the module loads.
    const known = new WeakSet<HTMLElement>(messages());
    // Only the reader leaves the end, by scrolling back: content that grows (a late font, a code block's hint) or a port that shrinks while they follow
    // it is followed, even when a scroll's read lands between the growth and the observer that sees it.
    const read = () => {
      const following = s.atEnd && box.scrollTop >= s.top - NEAR;
      if (following && box.scrollHeight - box.clientHeight - box.scrollTop > NEAR) end();
      const now = following || box.scrollHeight - box.clientHeight - box.scrollTop <= NEAR;
      s.top = box.scrollTop;
      if (now === s.atEnd) return;
      s.atEnd = now;
      setAtEnd(now);
      if (now) { s.first = null; s.count = 0; setUnread(0); }
    };
    // It opens at the end, unless an entry in it arrived by a link (that entry places itself).
    if (!box.querySelector("[data-arrived]")) end();
    else { s.atEnd = false; setAtEnd(false); }
    read();
    let frame = 0;
    const onScroll = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; read(); }); };
    box.addEventListener("scroll", onScroll, { passive: true });
    // The tab stop: while it overflows and holds nothing focusable (WCAG 2.1.1), measured as `useScrollStop` measures it: on the port's size and its
    // children's, and on every change that can make something focusable or not.
    const stop = () => {
      const on = (box.scrollHeight > box.clientHeight || box.scrollWidth > box.clientWidth + 1) && !holdsFocusable(box);
      if (on && !box.hasAttribute("tabindex")) { box.setAttribute("tabindex", "0"); box.setAttribute("data-follow-stop", ""); }
      else if (!on && box.hasAttribute("data-follow-stop")) { box.removeAttribute("tabindex"); box.removeAttribute("data-follow-stop"); }
    };
    // What grows while the reader is at the end is followed.
    const grow = new ResizeObserver(() => { read(); stop(); });
    const watch = () => { grow.disconnect(); grow.observe(box); for (const child of box.children) grow.observe(child); };
    watch();
    // What arrives at the tail while the reader is away is counted, once.
    const arrivals = new MutationObserver((records) => {
      watch();
      stop();
      if (!records.some((record) => record.type === "childList" && (record.addedNodes.length || record.removedNodes.length))) return;
      // New is what stands after the last message already known: the tail is found again after every change, so a removed newest message makes the
      // one before it the tail, and older messages put above it (history) are never counted.
      const all = messages();
      let at = all.length - 1;
      while (at >= 0 && !known.has(all[at]!)) at -= 1;
      const fresh = all.slice(at + 1);
      for (const node of all) known.add(node);
      if (!fresh.length) return;
      // A reader who scrolled back in the frame before this append has not been read yet: the port has moved from where it was, so it is read first and
      // the append is counted against where they are (shadcn logic audit, P3).
      if (s.atEnd && box.scrollTop >= s.top - NEAR) { end(); return; }
      if (s.atEnd) read();
      if (s.atEnd) return;
      s.first ??= fresh[0] ?? null;
      s.count += fresh.length;
      setUnread(s.count);
    });
    arrivals.observe(box, { childList: true, subtree: true, attributes: true, attributeFilter: ["tabindex", "disabled", "href", "inert", "hidden", "class", "style", "open"] });
    stop();
    const fade = watchScrollFade(box, { axis: "block", ring: 4 });
    return () => {
      if (frame) cancelAnimationFrame(frame);
      box.removeEventListener("scroll", onScroll);
      grow.disconnect();
      arrivals.disconnect();
      fade.stop();
      if (box.hasAttribute("data-follow-stop")) { box.removeAttribute("tabindex"); box.removeAttribute("data-follow-stop"); }
    };
  }
  const jump = React.useCallback(() => {
    const box = attached.current?.box;
    if (!box) return;
    const s = state.current;
    const target = (s.first?.isConnected ? s.first : null) ?? [...box.querySelectorAll<HTMLElement>(".basalt-message")].pop() ?? null;
    box.scrollTop = box.scrollHeight;
    // The reader is at the end from this moment: what arrives before the scroll's next frame is followed, not counted, and the control goes at once.
    s.atEnd = true;
    s.first = null;
    s.count = 0;
    setAtEnd(true);
    setUnread(0);
    const bubble = target?.querySelector<HTMLElement>(".basalt-message-bubble");
    if (bubble) {
      // A message it lands on may never have arrived by a link, so the control makes it a destination itself. A focus that came from a key would have the
      // fade bring the bubble whole into view (scroll-fade.ts): the jump is to the end, so the end is put back after it.
      bubble.setAttribute("tabindex", "-1");
      bubble.focus({ preventScroll: true });
      box.scrollTop = box.scrollHeight;
    }
    s.top = box.scrollTop;
  }, []);
  return { atEnd, unread, jump, ref };
}

export interface JumpToLatestProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The thread's `useFollowEnd`. */
  follow: FollowEnd;
  /** The words with nothing new. Default "Jump to latest". */
  label?: string;
  /** The words with new messages below. Default "1 new message", "{n} new messages", the count isolated. */
  unreadLabel?: (count: number) => React.ReactNode;
}

const unreadWords = (count: number) => <><bdi>{count}</bdi> {count === 1 ? "new message" : "new messages"}</>;

/**
 * Go to the newest: Back to top's control at the other end. A secondary `sm` Button with the core arrow-down and the words, the hairline and
 * `shadow-overlay`, level 1, in a zero-height dock at the port's bottom, `space-2` above its edge, shown while the reader is away from the end. It fades and
 * never slides. Put it inside the port, after the `Messenger`. A view that holds it leaves Back to top out (one floating scroll control a view).
 */
export function JumpToLatest({ follow, label = "Jump to latest", unreadLabel = unreadWords, className, ...props }: JumpToLatestProps) {
  // As Back to top: it never leaves while it holds focus (a reader who tabbed to it and then reached the end by the wheel); it goes when focus leaves.
  const [focused, setFocused] = React.useState(false);
  const shown = !follow.atEnd || focused;
  return (
    <div {...props} className={classes("basalt-jump-dock", className)}>
      <Button size="sm" variant="secondary" icon={ArrowDownGlyph} className="basalt-back-to-top basalt-jump-to-latest" data-level={1} data-shown={shown ? "" : undefined} tabIndex={shown ? undefined : -1} aria-hidden={shown ? undefined : true} onFocus={() => setFocused(true)} onBlur={() => setFocused(false)} onClick={follow.jump}>
        {follow.unread > 0 ? unreadLabel(follow.unread) : label}
      </Button>
    </div>
  );
}
