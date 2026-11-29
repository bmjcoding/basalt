import * as React from "react";

import { ModalHost } from "./layers";

// The image viewer (the chat round, PR 3: Fable's decision, sections 2.8 and 6.2 B1): the diagram viewer's dialog with an image in it. This module is what an app
// (and a messenger's thumbnail, `MessageImage`) imports: it holds the types and a small component that loads the dialog (image-viewer-dialog.tsx) the first time
// an image is opened, or when `preloadImageViewer` is called on a thumbnail's first hover, focus or touch. The dialog shares the diagram viewer's zoom controller
// (`attachZoom`, diagram-zoom-core.ts) and its box. Nothing here runs when the module loads. The implementation has not been reviewed.

declare const process: { env: { NODE_ENV?: string } };

/** One image the viewer can show. */
export interface ImageViewerImage {
  /** The image's address, drawn as an `<img>`'s `src` as given (a `blob:` address of a pasted image included). */
  src: string;
  /** Its width and height in image pixels. Required, so nothing shifts while it loads; at "Actual size" one image pixel is one CSS pixel. */
  width: number;
  height: number;
  /** What the image shows, for a reader who cannot see it. `""` for an image the words around it already describe. */
  alt: string;
  /** The file's name: the dialog's title, and the end of Download's name ("Download north-pier.png"). Drawn as text, isolated (`bdi`). */
  name: string;
  /** The facts after the name ("1600 × 850", "4.2 KB", "You", "8:17 AM"), each drawn as text in its own `bdi` and joined by a middle dot. */
  facts?: readonly string[];
  /**
   * Where Download goes. Checked with `safeHref` (relative, `http` or `https`) before it is drawn; by default the image's `src`. `false`, or an address
   * that does not pass (a `blob:` or `data:` address), draws no Download unless the viewer has `onDownload`.
   */
  href?: string | false;
}

export interface ImageViewerProps {
  /** The images the viewer steps through with Previous and Next (a thread's images, in order). One image draws no Previous, Next or count. */
  images: readonly ImageViewerImage[];
  /** The image shown, as an index into `images`; `null` (or an index with no image) is closed. */
  index: number | null;
  /** Previous, Next and the arrow keys at Fit ask for another image: set `index` to it. They wrap from the last image to the first. */
  onIndexChange: (index: number) => void;
  /**
   * Close, Esc and a press on the scrim ask to close: set `index` to `null`. The dialog has closed (the page behind is live again) and runs its exit
   * after, still drawn; a request to open during the exit (another thumbnail) opens it again at once.
   */
  onClose: () => void;
  /**
   * Download for an image whose `href` the viewer will not draw as a link (a pasted image's `blob:` address, a file the app fetches with its own
   * credentials): a button that calls this instead. With it, every image has Download.
   */
  onDownload?: (image: ImageViewerImage, index: number) => void;
  /**
   * Where focus returns when the viewer closes: the thumbnail that opened it. By default, the element that held focus when it opened (a press on a
   * thumbnail focuses it everywhere but on touch in Safari, which is why a thumbnail passes itself).
   */
  opener?: React.RefObject<HTMLElement | null>;
}

type DialogModule = typeof import("./image-viewer-dialog");
let loading: Promise<DialogModule> | undefined;
const load = () => (loading ??= import("./image-viewer-dialog").catch((error) => { loading = undefined; throw error; }));

/** Starts loading the viewer's dialog, so the first press opens it at once: call it on a thumbnail's first hover, focus or touch. */
export function preloadImageViewer(): void {
  void load().catch(() => {});
}

const valid = (images: readonly ImageViewerImage[], index: number | null): index is number => index !== null && Number.isInteger(index) && index >= 0 && index < images.length;

/**
 * A dialog that shows one image at a time, zoomed and panned by the reader (the viewer of `docs/foundations.md`, "The viewer"): it opens at Fit, which
 * never enlarges an image past 100%, with focus on the image; "Zoom out", the level, "Zoom in", "Fit" and "Actual size" at the foot's start, Previous,
 * Next and Download at its end. Controlled: `index` opens it on an image and `null` closes it. The dialog loads on demand.
 */
export function ImageViewer({ images, index, onIndexChange, onClose, onDownload, opener }: ImageViewerProps) {
  const [mod, setMod] = React.useState<DialogModule | null>(null);
  const open = valid(images, index);
  // The nearest Basalt modal's popup, when the thread is in one: the viewer is written into it, as the diagram viewer is (layers.ts, ModalHost).
  const host = React.useContext(ModalHost);
  // What held focus when the viewer was asked to open: read once at the request (closed to open), before the dialog's chunk has loaded and the stage
  // has taken focus, so a focus that moved while the chunk loaded does not become the place focus returns to.
  const asked = React.useRef<{ open: boolean; to: HTMLElement | null }>({ open: false, to: null });
  if (open !== asked.current.open) {
    const at = typeof document === "undefined" ? null : document.activeElement;
    asked.current = { open, to: open && at instanceof HTMLElement && at !== document.body ? at : null };
  }
  const onCloseRef = React.useRef(onClose);
  onCloseRef.current = onClose;
  React.useEffect(() => {
    if (!open || mod) return undefined;
    let live = true;
    load().then((m) => { if (live) setMod(() => m); }, (error: unknown) => {
      if (process.env.NODE_ENV !== "production") console.warn(`Basalt ImageViewer: the viewer could not load (${String(error)})`);
      if (live) onCloseRef.current();
    });
    return () => { live = false; };
  }, [open, mod]);
  // Closed, the dialog stays drawn, with what it last showed, until its exit has run.
  const last = React.useRef<{ images: readonly ImageViewerImage[]; index: number } | null>(null);
  if (open) last.current = { images, index };
  const [exiting, setExiting] = React.useState(false);
  React.useEffect(() => { if (open) setExiting(true); }, [open]);
  const onExited = React.useCallback(() => setExiting(false), []);
  const shown = open ? { images, index } : exiting ? last.current : null;
  if (!shown || !mod) return null;
  return <mod.ImageViewerDialog open={open} onExited={onExited} images={shown.images} index={shown.index} onIndexChange={onIndexChange} onClose={onClose} onDownload={onDownload} opener={opener} returnTo={asked.current.to} host={host} />;
}
