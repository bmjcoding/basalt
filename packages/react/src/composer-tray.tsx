import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { XCircleIcon } from "@phosphor-icons/react/dist/csr/XCircle";
import * as React from "react";

import { IconButton } from "./button";
import { Tooltip } from "./display";
import { DotSep } from "./dot-sep";
import type { FileEntry, FileQueue, FileQueueView } from "./file-queue";
import { CloseGlyph } from "./glyphs/close";
import { Icon } from "./icon";
import { Spinner } from "./spinner";

// The composer's tray (the chat round's decision, 2.7, with its revisions): the files a message will carry, drawn from a `useFileQueue` inside the composer's
// frame, above the text. An image is a 64px tile (the rim, the image covering), any other file a 32px chip (the hairline); they wrap on one floor, 12 apart
// both ways. The words for each state are the queue's (FileRows'). The app owns transport, as everywhere the queue is drawn. Not exported from the package;
// nothing here runs when the module loads.

/** The words the tray draws and names, each with a default. */
export interface ComposerTrayWords {
  /** A ready tile's name. Default (name) => `Preview ${name}`. */
  preview?: (name: string) => string;
  /** Retry's name, which begins with its word (WCAG 2.5.3). Default (name) => `Retry ${name}`; a failed tile adds the failed state's word ("Retry plan.png: Not sent"). */
  retry?: (name: string) => string;
  /** Retry's word: on a failed tile's chip, and in a failed chip's Retry tooltip. Default "Retry". */
  retryText?: string;
  /** Remove's word, in a chip's Remove tooltip. Default "Remove". */
  removeText?: string;
  /** Remove's name. Default (name) => `Remove ${name}`. */
  remove?: (name: string) => string;
  /** The words for each state. Defaults: Waiting, Sending, Sent, Not sent (the queue's, as `FileRows` draws them). */
  states?: Partial<Record<"waiting" | "sending" | "sent" | "failed", string>>;
  /** A file's kind, after its size on a chip. Default: its extension in capitals ("PDF"), else its type's ("CSV"). */
  kind?: (file: File) => string;
}

/** A ready image, for the app's viewer: the object URL the tile draws (valid while the tile is mounted) and the image's own size, read from the image. */
export interface ComposerTrayImage {
  src: string;
  width: number;
  height: number;
}

const STATE_WORDS = { waiting: "Waiting", sending: "Sending", sent: "Sent", failed: "Not sent" } as const;
type StateWords = Record<"waiting" | "sending" | "sent" | "failed", string>;

/** "PDF" from "plan.pdf"; "CSV" from text/csv; nothing when neither says. */
function defaultKind(file: File): string {
  const dot = file.name.lastIndexOf(".");
  if (dot > 0 && dot < file.name.length - 1) {
    const ext = file.name.slice(dot + 1);
    if (ext.length <= 5 && /^[a-z0-9]+$/i.test(ext)) return ext.toUpperCase();
  }
  const sub = file.type.split("/")[1]?.split(/[+;.-]/)[0];
  return sub ? sub.toUpperCase() : "";
}

const isImage = (file: File) => file.type.toLowerCase().startsWith("image/");
const busyState = (entry: FileEntry) => entry.state === "waiting" || entry.state === "sending";

/** An object URL for the file while the tile is mounted, revoked when it goes. Made in an effect, so a render that never commits leaks none. */
function useObjectUrl(file: File): string | undefined {
  const [url, setUrl] = React.useState<{ file: File; src: string } | undefined>(undefined);
  React.useEffect(() => {
    const src = URL.createObjectURL(file);
    setUrl({ file, src });
    return () => URL.revokeObjectURL(src);
  }, [file]);
  return url && url.file === file ? url.src : undefined;
}

export interface ComposerTrayProps {
  queue: FileQueue;
  view: FileQueueView;
  /** Names the list. */
  label: string;
  words: ComposerTrayWords | undefined;
  onPreview: ((entry: FileEntry, image: ComposerTrayImage, opener: HTMLButtonElement) => void) | undefined;
  onRetry: ((entry: FileEntry) => void) | undefined;
  /** Where focus goes when the last item leaves: the composer's first action, else its text. */
  fallback: () => HTMLElement | null;
}

/**
 * The tray: one list, in the order the files joined. Remove focuses the Remove of the item that takes its place, else the previous item's, else the
 * composer's first action. Retry focuses its own item's Remove before the entry waits again, so a second press cannot send twice. Nothing while the set is empty.
 */
export function ComposerTray({ queue, view, label, words, onPreview, onRetry, fallback }: ComposerTrayProps) {
  const list = React.useRef<HTMLUListElement | null>(null);
  const entries = queue.entries;
  if (!entries.length) return null;
  const states: StateWords = { ...STATE_WORDS, ...words?.states };
  const retryName = words?.retry ?? ((name: string) => `Retry ${name}`);
  const removeName = words?.remove ?? ((name: string) => `Remove ${name}`);
  const kind = words?.kind ?? defaultKind;
  const off = view.off;
  const removeOf = (id: string) => Array.from(list.current?.querySelectorAll<HTMLElement>("[data-file-id]") ?? []).find((el) => el.dataset.fileId === id)?.querySelector<HTMLElement>(".basalt-composer-tray-remove") ?? null;
  const remove = (entry: FileEntry) => {
    const at = entries.findIndex((e) => e.id === entry.id);
    const to = entries[at + 1] ?? entries[at - 1];
    view.binding.removeFromRow(entry.id, () => {
      const target = (to ? removeOf(to.id) : null) ?? fallback();
      target?.focus();
    });
  };
  const retry = (entry: FileEntry) => {
    removeOf(entry.id)?.focus();
    const again = view.binding.retry(entry.id);
    if (again) onRetry?.(again);
  };
  return (
    <ul ref={list} className="basalt-composer-tray" aria-label={label}>
      {entries.map((entry) => {
        const name = entry.file.name;
        const shared = { entry, states, off, retryName: retryName(name), removeName: removeName(name), onRemove: remove, onRetry: onRetry ? retry : undefined };
        return isImage(entry.file)
          ? <Tile key={entry.id} {...shared} retryText={words?.retryText ?? "Retry"} previewName={(words?.preview ?? ((n: string) => `Preview ${n}`))(name)} onPreview={onPreview} />
          : <Chip key={entry.id} {...shared} retryText={words?.retryText ?? "Retry"} removeText={words?.removeText ?? "Remove"} size={view.formatSize(entry.file.size)} kind={kind(entry.file)} />;
      })}
    </ul>
  );
}

interface ItemProps {
  entry: FileEntry;
  states: StateWords;
  off: boolean;
  retryName: string;
  removeName: string;
  onRemove: (entry: FileEntry) => void;
  onRetry: ((entry: FileEntry) => void) | undefined;
}

/** Remove on a tile: a 20px disc at the tile's top end corner, 6px outside it; its box is 24 on a fine pointer and 44 at touch size, laid along the row. The ring is the disc's. */
function TileRemove({ name, off, onPress }: { name: string; off: boolean; onPress: () => void }) {
  return (
    <button type="button" className="basalt-composer-tile-remove basalt-composer-tray-remove" aria-label={name} disabled={off} onClick={onPress}>
      <span className="basalt-composer-tile-disc" aria-hidden="true"><Icon icon={CloseGlyph} size={16} /></span>
    </button>
  );
}

/**
 * An image: a 64px tile, border-box, radius 8, the rim, the image covering. Ready (attached or sent) it is a button that opens the app's viewer, once the
 * image has loaded and its own size is known. Waiting or sending, the image is dimmed under a spinner. Failed, the whole tile is the Retry button, the same
 * dim with XCircle and "Retry" on a chip, and the 45% danger hairline over the frame's fill (no red wash).
 */
function Tile({ entry, states, off, retryName, removeName, previewName, retryText, onRemove, onRetry, onPreview }: ItemProps & { previewName: string; retryText: string; onPreview: ComposerTrayProps["onPreview"] }) {
  const src = useObjectUrl(entry.file);
  const [natural, setNatural] = React.useState<{ src: string; width: number; height: number } | null>(null);
  const [broken, setBroken] = React.useState(false);
  const name = entry.file.name;
  const failed = entry.state === "failed";
  const busy = busyState(entry);
  const loaded = natural && natural.src === src ? natural : null;
  const picture = src && !broken
    ? (
        <img
          className="basalt-composer-tile-image"
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          onLoad={(event) => { const img = event.currentTarget; setNatural({ src, width: img.naturalWidth, height: img.naturalHeight }); }}
          onError={() => setBroken(true)}
        />
      )
    : <span className="basalt-composer-tile-glyph"><Icon icon={ImageIcon} slot="file-image" size={20} /></span>;
  const failedChip = (word: string) => (
    <span className="basalt-composer-tile-chip" aria-hidden="true">
      <Icon icon={XCircleIcon} slot="status-danger" size={16} />
      <span>{word}</span>
    </span>
  );
  let face: React.ReactNode;
  if (failed && onRetry) {
    face = (
      <button type="button" className="basalt-composer-tile-face" aria-label={`${retryName}: ${states.failed}`} disabled={off} onClick={() => onRetry(entry)}>
        {picture}
        {failedChip(retryText)}
      </button>
    );
  } else if (!failed && !busy && onPreview && loaded) {
    face = (
      <button type="button" className="basalt-composer-tile-face" aria-label={previewName} disabled={off} onClick={(event) => onPreview(entry, { src: loaded.src, width: loaded.width, height: loaded.height }, event.currentTarget)}>
        {picture}
      </button>
    );
  } else {
    const word = failed ? states.failed : entry.state === "waiting" ? states.waiting : entry.state === "sending" ? states.sending : undefined;
    face = (
      <span className="basalt-composer-tile-face" role="img" aria-label={word ? `${name}, ${word}` : name}>
        {picture}
        {failed ? failedChip(states.failed) : null}
      </span>
    );
  }
  return (
    <li className="basalt-composer-tile" data-state={entry.state} data-file-id={entry.id}>
      {face}
      {busy ? <span className="basalt-composer-tile-busy" aria-hidden="true"><Spinner size={16} /></span> : null}
      <TileRemove name={removeName} off={off} onPress={() => onRemove(entry)} />
    </li>
  );
}

/**
 * Any other file: a chip 32 tall (44 at touch size), radius 6 (8 at touch size), the hairline; the kind glyph at 16 (a spinner while it waits or sends),
 * the name at text-xs 500 cut with an ellipsis, then its size and kind in secondary and the state's word; a ghost xs Retry when it failed and a ghost xs
 * Remove. Failed: the danger hairline and "Not sent" in the danger colour.
 */
function Chip({ entry, states, off, retryName, removeName, retryText, removeText, size, kind, onRemove, onRetry }: ItemProps & { size: string; kind: string; retryText: string; removeText: string }) {
  const image = isImage(entry.file);
  const failed = entry.state === "failed";
  const busy = busyState(entry);
  const word = failed ? states.failed : entry.state === "waiting" ? states.waiting : entry.state === "sending" ? states.sending : undefined;
  return (
    <li className="basalt-composer-chip" data-state={entry.state} data-file-id={entry.id}>
      <span className="basalt-composer-chip-glyph">{busy ? <Spinner size={16} /> : <Icon icon={image ? ImageIcon : FileIcon} slot={image ? "file-image" : "file"} size={16} />}</span>
      <span className="basalt-composer-chip-words">
        <span className="basalt-composer-chip-name"><bdi>{entry.file.name}</bdi></span>
        <span className="basalt-composer-chip-meta">
          <bdi>{size}</bdi>
          {/* Each fact isolated, so right to left keeps their order (size, kind, state). */}
          {kind ? <><DotSep spaced /><bdi>{kind}</bdi></> : null}
          {word ? <><DotSep spaced /><bdi className="basalt-composer-chip-state">{word}</bdi></> : null}
        </span>
      </span>
      {/* Retry is R1 (the owner's pick, 29 Nov): the clockwise arrow, Basalt's one Retry glyph (the counter-clockwise clock is history), with its word in a
          tooltip; Remove answers a hover too, so the two read as one pair. */}
      {failed && onRetry ? <Tooltip content={retryText}><IconButton size="xs" icon={ArrowClockwiseIcon} label={retryName} disabled={off} onClick={() => onRetry(entry)} /></Tooltip> : null}
      <Tooltip content={removeText}><IconButton className="basalt-composer-tray-remove" size="xs" icon={CloseGlyph} label={removeName} disabled={off} onClick={() => onRemove(entry)} /></Tooltip>
    </li>
  );
}
