import * as React from "react";
import { createPortal } from "react-dom";

import { Button, IconButton } from "./button";
import { attachZoom } from "./diagram-zoom-core";
import type { ZoomController, ZoomState } from "./diagram-zoom-core";
import { DotSep } from "./dot-sep";
import { ChevronLeftGlyph } from "./glyphs/chevron-left";
import { ChevronRightGlyph } from "./glyphs/chevron-right";
import { CloseGlyph } from "./glyphs/close";
import { DownloadGlyph } from "./glyphs/download";
import { MinusGlyph } from "./glyphs/minus";
import { PlusGlyph } from "./glyphs/plus";
import type { ImageViewerImage } from "./image-viewer";
import { Icon } from "./icon";
import { useShortcutsVisible } from "./keyboard";
import { inPopupLevel } from "./layers";
import { usePortalScope } from "./palette-scope";
import { safeHref } from "./safe-href";

// The image viewer's dialog (the chat round, PR 3; Fable's decision 2.8 and 6.2 B1), loaded on demand by `ImageViewer` (image-viewer.tsx) and not exported
// from the package. It is the diagram viewer's dialog with an image in it: the form dialog's box on a native modal <dialog> (the window less space-4 from 720,
// the whole window under it), the sheet's head, body and foot, and the diagram viewer's zoom controller (`attachZoom`) with the image as its layer. It is
// built on its own (build.mjs), with the buttons inlined, for the reason the diagram viewer is: no Base UI dialog, and no chunk shared with the static graph.
// The implementation has not been reviewed.
//
// Fit never enlarges an image past 100% (the controller's `fitCap`); the range is Fit or 100%, whichever is less, to 400%, on the shared ladder. The image
// is bare in the stage: no radius and no edge of its own, since the stage cuts it square once it is zoomed.

const P = "basalt-image-viewer";
/**
 * Two presses this close in time (ms) and space (px) are one double press: the first press has already zoomed (a press on the image zooms, below), so the
 * second is let go, and a double press is one toggle between Fit and Actual size. A platform's own double-click time, not a motion.
 */
const DOUBLE_MS = 400;
const DOUBLE_TRAVEL = 24;

const EMPTY: ZoomState = { zoom: 1, level: 100, fit: 1, min: 1, max: 4, atMin: false, atMax: false, atFit: true, atActual: true, listOpen: false };

export interface ImageViewerDialogProps {
  /** Whether the dialog is open. Closed, it stays mounted until its exit has run, then calls `onExited` (`ImageViewer` unmounts it). */
  open: boolean;
  onExited: () => void;
  images: readonly ImageViewerImage[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  onDownload?: (image: ImageViewerImage, index: number) => void;
  opener?: React.RefObject<HTMLElement | null>;
  /** What held focus when the viewer was asked to open (read by `ImageViewer` at the request, before the dialog's chunk had loaded): focus returns there without an opener. */
  returnTo?: HTMLElement | null;
  /** The popup of the Basalt modal the opener sits in (layers.ts, ModalHost), read by `ImageViewer` in the static graph and handed over. */
  host?: React.RefObject<HTMLElement | null> | null;
}

/** A key chip as `Kbd` draws a chip whose child is not a string: the hint is `aria-hidden`, so no spoken words go with it. */
const Key = ({ k }: { k: string }) => <kbd className="basalt-kbd"><kbd className="basalt-kbd-key" translate="no">{k}</kbd></kbd>;

/**
 * Download's destination: a file at a relative, `http` or `https` address. `safeHref` also passes `mailto:` and `tel:`, which are not files; under a
 * Download label they would open a mail or phone handler, so they draw no link.
 */
function fileHref(value: unknown): string | null {
  const href = safeHref(value);
  if (href === null) return null;
  try {
    return /^https?:$/.test(new URL(href, "https://basalt.invalid/").protocol) ? href : null;
  } catch {
    return null;
  }
}

/** The level as the readout writes it: whole per cent, and "<1%" for a very long image whose Fit is under 1%. */
const levelText = (state: ZoomState) => (state.zoom < 0.01 ? "<1%" : `${state.level}%`);
/** The level as it is said. */
const levelWords = (state: ZoomState) => (state.zoom < 0.01 ? "under 1%" : `${state.level}%`);

/** A whole number of CSS pixels at least 1, from the app's width or height. */
const px = (n: number) => (Number.isFinite(n) && n >= 1 ? Math.round(n) : 1);

export function ImageViewerDialog({ open, onExited, images, index, onIndexChange, onClose, onDownload, opener, returnTo, host }: ImageViewerDialogProps) {
  const portalScope = usePortalScope();
  const image = images[index]!;
  const count = images.length;
  const many = count > 1;
  const width = px(image.width), height = px(image.height);
  const base = React.useId();
  const titleId = `${base}-title`, descId = `${base}-facts`, keysId = `${base}-keys`, levelId = `${base}-level`;
  // The key hint is a legend (data-kbd-hint): on touch it shows once a hardware key is pressed, which this installs the listener for.
  useShortcutsVisible();

  const dialogRef = React.useRef<HTMLDialogElement>(null);
  const stageRef = React.useRef<HTMLDivElement>(null);
  const sizerRef = React.useRef<HTMLDivElement>(null);
  const layerRef = React.useRef<HTMLDivElement>(null);
  const statusRef = React.useRef<HTMLSpanElement>(null);
  const zoomRef = React.useRef<ZoomController | null>(null);
  const [zoom, setZoom] = React.useState<ZoomState>(EMPTY);
  const [into] = React.useState<HTMLElement | null>(() => host?.current ?? null);
  // The direction the dialog reads in, always written: the opener's (or what held focus at the request), else that of the place it is written into (a
  // modal's popup or the body), which it would inherit anyway. The arrows and the words that describe them both read this one value.
  const resolveDir = (): "rtl" | "ltr" => {
    const from = openerRef.current?.current ?? returnRef.current ?? into ?? document.body;
    return getComputedStyle(from).direction === "rtl" ? "rtl" : "ltr";
  };
  // Where focus returns: the opener, else what held focus when the viewer was asked to open. Held in refs, so a new ref object changes nothing.
  const openerRef = React.useRef(opener);
  openerRef.current = opener;
  const returnRef = React.useRef(returnTo ?? null);
  returnRef.current = returnTo ?? returnRef.current;
  // Read at each opening (the first, and a reopen during an exit, which may come from a thumbnail of the other direction).
  const [dir, setDir] = React.useState<"rtl" | "ltr">(resolveDir);

  // ---- The zoom: the stage, the sizer and the layer, wired once the dialog's content exists ----
  React.useLayoutEffect(() => {
    const stage = stageRef.current, sizer = sizerRef.current, layer = layerRef.current, status = statusRef.current;
    if (!stage || !sizer || !layer || !status) return undefined;
    const rest = Number.parseFloat(getComputedStyle(stage).getPropertyValue("--_rest")) || 300;
    // The image's host: Fit never enlarges (fitCap 1), a very long image's Fit is its fraction under 1%, and a Shift chord on the number pad
    // (Shift+NumpadSubtract) is left to the browser; Shift that types a literal plus (or a digit on a layout that needs it) still zooms.
    const z = attachZoom({ stage, sizer, layer, status, rest, fitCap: 1, fractionalFit: true, takesKey: (e) => !(e.shiftKey && e.code.startsWith("Numpad")), onChange: setZoom });
    zoomRef.current = z;
    return () => { z.destroy(); zoomRef.current = null; };
  }, []);

  // A new image opens at Fit from its start, whatever the last one was zoomed to, and its name, place and level are said once; the last image's pending
  // level is dropped (`fresh`). New means another image by identity (its address and size), or a step the reader took (Previous, Next, the arrows): not
  // a move of the same image in the list, so older attachments loaded above it, or new ones added after it, keep the reader's zoom and place.
  const [steps, setSteps] = React.useState(0);
  const said = React.useRef({ name: image.name, at: index + 1, of: count });
  said.current = { name: image.name, at: index + 1, of: count };
  const first = React.useRef(true);
  React.useLayoutEffect(() => {
    const z = zoomRef.current;
    z?.size(width, height, true);
    if (first.current) { first.current = false; return; }
    const { name, at, of } = said.current;
    if (statusRef.current) statusRef.current.textContent = `${name}, ${at} of ${of}, zoom ${z ? levelWords(z.state()) : ""}`;
  }, [image.src, width, height, steps]);

  const hasEnd = many || Boolean(onDownload) || (image.href !== false && fileHref(image.href ?? image.src) !== null);
  // Whether the end group is on a row of its own (a phone): its first glyph then hangs on Zoom out's line (the stylesheet's data-wrapped).
  const zoomGroupRef = React.useRef<HTMLDivElement>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const [wrapped, setWrapped] = React.useState(false);
  React.useLayoutEffect(() => {
    const zoomGroup = zoomGroupRef.current, end = endRef.current;
    if (!zoomGroup || !end) return undefined;
    const read = () => setWrapped(end.offsetTop > zoomGroup.offsetTop + zoomGroup.offsetHeight / 2);
    read();
    const observer = new ResizeObserver(read);
    observer.observe(end.parentElement ?? end);
    return () => observer.disconnect();
  }, [many, hasEnd]);

  const go = React.useCallback((step: 1 | -1) => {
    if (!many) return;
    setSteps((n) => n + 1);
    onIndexChange((index + step + count) % count);
  }, [many, index, count, onIndexChange]);
  const goRef = React.useRef(go);
  goRef.current = go;

  // ---- The stage's own keys and presses: the arrows at Fit, and a double press between Fit and Actual size ----
  React.useLayoutEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;
    // m3 X1: no composition guard: the stage holds no text.
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      // At Fit nothing scrolls, so the inline arrows go to the previous and next image, mirrored right to left. Zoomed, they scroll the stage (the browser's own).
      if (!zoomRef.current?.state().atFit || !many) return;
      e.preventDefault();
      goRef.current((e.key === "ArrowRight") !== (dir === "rtl") ? 1 : -1);
    };
    let last: { t: number; x: number; y: number } | null = null;
    // A press on the image zooms, about the pointer (the owner, 29 Nov 2026, trying the build): at Fit to Actual size (or one step in where Fit is already
    // 100%, a small image), and zoomed back to Fit. The cursor says which (zoom-in, zoom-out). A press that travelled is a pan: the controller stops its
    // click (and prevents its default) before this sees it. A press beside the image, on the stage's padding, does nothing.
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0) return;
      const now = e.timeStamp;
      const twice = last !== null && now - last.t <= DOUBLE_MS && Math.hypot(e.clientX - last.x, e.clientY - last.y) <= DOUBLE_TRAVEL;
      last = twice ? null : { t: now, x: e.clientX, y: e.clientY };
      if (twice) return;
      if (!(e.target instanceof Element) || !e.target.closest(`.${P}-img`)) return;
      const z = zoomRef.current;
      if (!z) return;
      const s = z.state();
      const at = { x: e.clientX, y: e.clientY };
      if (!s.atFit) z.fit(); else if (!s.atActual && s.fit < 1) z.actual(at); else if (!s.atMax) z.zoomIn(at);
    };
    stage.addEventListener("keydown", onKey);
    stage.addEventListener("click", onClick);
    return () => { stage.removeEventListener("keydown", onKey); stage.removeEventListener("click", onClick); };
  }, [many, dir]);

  // ---- The dialog ----
  // `open` is the app's: Close, Esc (the browser's cancel) and a press on the scrim close the native dialog at once and ask the app (onClose), which
  // sets `index` to null; the dialog then runs its exit and only after it says so (onExited), so `ImageViewer` unmounts it. A request to open again
  // during the exit (another thumbnail) reopens this dialog and cancels that exit: each exit is numbered, and only the latest may finish.
  const openRef = React.useRef(open);
  openRef.current = open;
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  const onExitedRef = React.useRef(onExited);
  onExitedRef.current = onExited;
  const exit = React.useRef(0);
  // A closing is settled once, as the dialog closes: focus goes back and the app is asked. The browser's close event comes later, as a task of its own (in
  // Chromium about a frame later), and a thumbnail pressed before it asks to open while the app still holds the old index: were the app asked only then, it
  // would close the viewer the reader had just reopened. So a close the viewer makes (Close, the scrim, Esc) settles at once, and the close event settles
  // only a close that came another way.
  const settled = React.useRef(false);
  const settle = React.useCallback(() => {
    const d = dialogRef.current;
    // A close event queued by an earlier cleanup (Strict Mode's second setup, a remount) arrives after the dialog has opened again: it is not a close.
    if (!d || d.open || settled.current) return;
    settled.current = true;
    const to = openerRef.current?.current ?? returnRef.current;
    if (to?.isConnected) to.focus({ preventScroll: true });
    // Closed by the reader: the app is asked. Closed by the app, it already knows.
    if (openRef.current) onCloseRef.current();
  }, []);
  const close = React.useCallback(() => { const d = dialogRef.current; if (d?.open) { d.close(); settle(); } }, [settle]);
  // Listeners, for the dialog's whole life.
  React.useLayoutEffect(() => {
    const d = dialogRef.current;
    if (!d) return undefined;
    const restore = () => { const to = openerRef.current?.current ?? returnRef.current; if (to?.isConnected) to.focus({ preventScroll: true }); };
    const onClosed = settle;
    // Esc: the browser's cancel comes just before it closes the dialog, in the same task; the viewer closes it here itself, so it settles at once.
    const onCancel = () => close();
    let down = false;
    const outside = (e: MouseEvent) => { const r = d.getBoundingClientRect(); return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom; };
    const onDown = (e: PointerEvent) => { down = e.target === d && outside(e); };
    const onScrim = (e: MouseEvent) => { if (down && e.target === d && outside(e)) close(); down = false; };
    // m3 X1: no composition guard: the viewer holds no text field.
    const onTab = (e: KeyboardEvent) => {
      // Esc closes the viewer from any stop. A control that is off but keeps focus (Actual size at 100%, the first image's Previous) is Base UI's
      // focusable-when-disabled button, which cancels every key but Tab, so the browser's own cancel never comes: the viewer closes itself.
      if (e.key === "Escape" && !e.defaultPrevented && e.target instanceof Element && e.target.closest('[aria-disabled="true"]') && d.contains(e.target)) {
        e.preventDefault();
        close();
        return;
      }
      if (e.key !== "Tab" || e.defaultPrevented) return;
      const all = Array.from(d.querySelectorAll<HTMLElement>('a[href],button:not([disabled]),[tabindex]:not([tabindex="-1"])')).filter((n) => n.getClientRects().length && !n.closest("[hidden]"));
      if (!all.length) return;
      const head = all[0]!, tail = all[all.length - 1]!, at = document.activeElement;
      if (e.shiftKey && (at === head || at === d)) { e.preventDefault(); tail.focus(); } else if (!e.shiftKey && at === tail) { e.preventDefault(); head.focus(); }
    };
    d.addEventListener("close", onClosed);
    d.addEventListener("cancel", onCancel);
    d.addEventListener("pointerdown", onDown);
    d.addEventListener("click", onScrim);
    d.addEventListener("keydown", onTab);
    // In a modal, the viewer closes as the modal starts to close (Base UI marks its popup `data-closed`), so the two leave together.
    const parent = into ? new MutationObserver(() => { if (into.hasAttribute("data-closed")) close(); }) : null;
    if (into) parent?.observe(into, { attributes: true, attributeFilter: ["data-closed"] });
    return () => {
      exit.current++;
      parent?.disconnect();
      d.removeEventListener("close", onClosed);
      d.removeEventListener("cancel", onCancel);
      d.removeEventListener("pointerdown", onDown);
      d.removeEventListener("click", onScrim);
      d.removeEventListener("keydown", onTab);
      // Unmounted while open (the page went on): closed, and focus goes back to the opener.
      if (d.open) { d.close(); restore(); }
    };
  }, [close, settle, into]);
  // Open and closed, as the app says.
  React.useLayoutEffect(() => {
    const d = dialogRef.current;
    if (!d) return;
    const run = ++exit.current;
    const restore = () => { const to = openerRef.current?.current ?? returnRef.current; if (to?.isConnected) to.focus({ preventScroll: true }); };
    if (open) {
      d.removeAttribute("data-exiting");
      if (!d.open) {
        // An opening: the first, or one asked for during the last one's exit (which `run` has just cancelled). Each opening starts as the first did, at Fit
        // from the image's start and in its opener's direction, whatever the last opening was zoomed to or read in. Within an opening, a gallery update
        // keeps the reader's zoom (the sizing effect above).
        // The direction first (written on the element now, as React writes it next), so Fit's start is the new opening's start edge.
        settled.current = false;
        const next = resolveDir();
        d.dir = next;
        setDir(next);
        zoomRef.current?.size(width, height, true);
        try {
          d.showModal();
        } catch {
          // Still in the top layer through its exit (the `overlay` transition), where a browser may refuse to show it again: the exit is ended at once
          // (`run` has already cancelled its completion), and it is shown.
          for (const a of d.getAnimations({ subtree: true })) if ((a.effect as KeyframeEffect | null)?.target === d) a.finish();
          d.showModal();
        }
        stageRef.current?.focus({ preventScroll: true });
      }
      return;
    }
    // Its exit is a fade alone (the stylesheet): the box and what it holds keep still, and the page stays locked (data-exiting) until the exit has run, so
    // a page scrollbar coming back cannot move the box while it is still seen.
    d.setAttribute("data-exiting", "");
    // Closed by the app while open: focus goes back to the opener here, now, before an exit with no transitions can unmount the dialog and its queued
    // close event with it (that event, if it runs, restores the same place and asks no one, since `open` is already false).
    if (d.open) { d.close(); restore(); }
    // Its exit: the box's and the scrim's transitions, or at once where there are none. Only this exit may finish, and only while still closed.
    const exits = d.getAnimations({ subtree: true }).filter((a) => (a.effect as KeyframeEffect | null)?.target === d);
    const done = () => { if (run === exit.current && !d.open) { d.removeAttribute("data-exiting"); onExitedRef.current(); } };
    if (!exits.length) done(); else void Promise.all(exits.map((a) => a.finished.catch(() => {}))).then(done);
  }, [open]);

  const z = () => zoomRef.current;
  const href = image.href === false ? null : fileHref(image.href ?? image.src);
  const download = onDownload ? (
    <Button variant="secondary" size="sm" icon={DownloadGlyph} aria-label={`Download ${image.name}`} onClick={() => onDownload(image, index)}>Download</Button>
  ) : href ? (
    // A link, with a link's role and keys, drawn as a secondary Button (the markup Button draws for words and a glyph). Its address passed fileHref (relative,
    // http or https); `download` names the file, and a cross-origin address opens as its server says.
    <a className="basalt-button" data-variant="secondary" data-size="sm" href={href} download={image.name} aria-label={`Download ${image.name}`}>
      <Icon icon={DownloadGlyph} size={16} />
      <span className="basalt-button-label">Download</span>
    </a>
  ) : null;
  // Said in the direction the arrows go: right to left, the left arrow is the next image.
  const keys = many
    ? `Plus and minus zoom, zero fits the image, and at Fit the ${dir === "rtl" ? "right and left" : "left and right"} arrows go to the previous and next image; zoomed, the arrows scroll. Escape closes the viewer.`
    : "Plus and minus zoom, zero fits the image, and zoomed, the arrows scroll. Escape closes the viewer.";

  return createPortal(
    // In a modal, Esc closes the viewer alone (the browser's cancel): the key goes no further, so the modal's own dismissal never sees it.
    <dialog ref={dialogRef} {...portalScope} dir={dir} className={`basalt-dialog ${P}`} data-form="" data-level={1} aria-labelledby={titleId} aria-describedby={descId} onKeyDown={into ? stopEscape : undefined}>
      {inPopupLevel(1, <>
        <header className="basalt-sheet-head">
          <div className="basalt-sheet-head-text">
            <h2 id={titleId} className={`basalt-dialog-title ${P}-title`} tabIndex={-1}><bdi>{image.name}</bdi></h2>
            <p id={descId} className={`basalt-dialog-description ${P}-facts`}>
              {(image.facts ?? []).map((fact, i) => <React.Fragment key={i}>{i ? <DotSep spaced /> : null}<bdi>{fact}</bdi></React.Fragment>)}
              {many ? <>{image.facts?.length ? <DotSep spaced /> : null}<bdi>{`${index + 1} of ${count}`}</bdi></> : null}
            </p>
          </div>
          <IconButton icon={CloseGlyph} label="Close" edge="end" className="basalt-sheet-close" onClick={close} />
        </header>
        {/* The port holds the stage and draws its focus ring above it (::after), so a zoomed image never covers the ring. */}
        <div className={`${P}-port`}>
          <div ref={stageRef} className={`${P}-stage`} data-press={zoom.atFit ? (zoom.atMax ? undefined : "in") : "out"} tabIndex={0} role="group" aria-label="Zoomed image" aria-describedby={`${levelId} ${keysId}`} data-level={2}>
            <div ref={sizerRef} className={`${P}-sizer`}>
              <div ref={layerRef} className={`${P}-layer`}>
                <img key={image.src} className={`${P}-img`} src={image.src} alt={image.alt} width={width} height={height} draggable={false} decoding="async" />
              </div>
            </div>
          </div>
        </div>
        {/* The level a screen reader reads with the stage: the drawn readout is hidden from it, and the status line speaks only a change. */}
        <span id={levelId} hidden>{`Zoom ${levelWords(zoom)}`}</span>
        <span id={keysId} hidden>{keys}</span>
        <footer className={`basalt-sheet-foot ${P}-foot`}>
          <div className={`${P}-row`}>
            <div ref={zoomGroupRef} className={`${P}-zoom`}>
              {/* At a limit a control is disabled as Basalt's are: it stays mounted and focusable, loses its ink and takes no hover or press. Fit and Actual
                  size are actions, never drawn pressed; the level is the only number. */}
              <IconButton icon={MinusGlyph} size="sm" edge="start" label="Zoom out" disabled={zoom.atMin} focusableWhenDisabled onClick={() => { if (!zoom.atMin) z()?.zoomOut(); }} />
              <span className={`${P}-level`} aria-hidden="true" data-reserve="400%"><span>{levelText(zoom)}</span></span>
              <IconButton icon={PlusGlyph} size="sm" label="Zoom in" disabled={zoom.atMax} focusableWhenDisabled onClick={() => { if (!zoom.atMax) z()?.zoomIn(); }} />
              <Button variant="secondary" size="sm" disabled={zoom.atFit} focusableWhenDisabled onClick={() => { if (!zoom.atFit) z()?.fit(); }}>Fit</Button>
              <Button variant="secondary" size="sm" disabled={zoom.atActual} focusableWhenDisabled onClick={() => { if (!zoom.atActual) z()?.actual(); }}>Actual size</Button>
            </div>
            <p className={`${P}-hint`} data-kbd-hint="" aria-hidden="true">
              <span><Key k="+" /> <Key k="−" /> zoom</span>
              <span><Key k="0" /> fit</span>
              {/* The arrows change the image only at Fit: zoomed they scroll, and the entry keeps its room unseen, so nothing in the row moves. */}
              {many ? <span data-off={zoom.atFit ? undefined : ""}><Key k="←" /> <Key k="→" /> previous, next</span> : null}
              <span><Key k="Esc" /> close</span>
            </p>
            {many || download ? (
              <div ref={endRef} className={`${P}-end`} data-steps={many ? "" : undefined} data-wrapped={wrapped ? "" : undefined}>
                {many ? <IconButton icon={ChevronLeftGlyph} size="sm" label="Previous image" className={`${P}-step`} onClick={() => go(-1)} /> : null}
                {many ? <IconButton icon={ChevronRightGlyph} size="sm" label="Next image" className={`${P}-step`} onClick={() => go(1)} /> : null}
                {download}
              </div>
            ) : null}
          </div>
          <span ref={statusRef} className="basalt-visually-hidden" role="status" />
        </footer>
      </>)}
    </dialog>,
    into ?? document.body,
  );
}

// m3 X1: no composition guard: it only stops an Esc from reaching the modal round the viewer, which holds no text field.
const stopEscape = (event: React.KeyboardEvent) => { if (event.key === "Escape") event.stopPropagation(); };
