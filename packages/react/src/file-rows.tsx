import { ArrowClockwiseIcon } from "@phosphor-icons/react/dist/csr/ArrowClockwise";
import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { FileIcon } from "@phosphor-icons/react/dist/csr/File";
import { ImageIcon } from "@phosphor-icons/react/dist/csr/Image";
import { XCircleIcon } from "@phosphor-icons/react/dist/csr/XCircle";
import * as React from "react";

import { IconButton } from "./button";
import { Text } from "./composition";
import { useConfirmPhase } from "./confirm-ink";
import { CONFIRM_MS } from "./constants";
import type { TooltipProps } from "./display";
import { Progress } from "./feedback";
import { viewOf } from "./file-queue";
import type { FileEntry, FileQueue } from "./file-queue";
import { CloseGlyph } from "./glyphs/close";
import { Icon } from "./icon";
import { join } from "./utils";

export interface FileRowsProps {
  /** The set to draw: `useFileQueue`'s, bound to a `FileDrop`. The rows come from it alone. */
  queue: FileQueue;
  /** Names the list; usually the field's label. */
  label: string;
  /** Called after Retry on a failed row: the entry is already `waiting` with no error, and focus is on its row's Remove. No Retry is drawn without it. */
  onRetry?: (entry: FileEntry) => void;
  /** Retry's word, shown in its tooltip; its name begins with it. Default "Retry". */
  retryText?: string;
  /** Retry's name, which begins with its word (WCAG 2.5.3). Default (name) => `Retry ${name}`. */
  retryLabel?: (name: string) => string;
  /** Remove's tooltip word. Default "Remove". */
  removeText?: string;
  /** Remove's name. Default (name) => `Remove ${name}`. */
  removeLabel?: (name: string) => string;
  /** The words for each state. Defaults: Waiting, Sending, Sent, Not sent. */
  stateLabels?: Partial<Record<"waiting" | "sending" | "sent" | "failed", string>>;
  className?: string;
}

declare const process: { env: { NODE_ENV?: string } };

// Retry's and Remove's tooltips, on demand (the composer's way, #196): Base UI's tooltip and its positioning are most of a tooltip's cost, so the rows' own
// import stays as it was and the tooltip arrives once a list has mounted (the rail's tooltip module, which is Tooltip alone). Until it is there each button
// stands alone with its name ("Retry scarlet-runner-bean.jpg"), so nothing a reader needs waits for it. Wrapping a button in the tooltip mounts a new
// button, so a row takes it only while focus is not inside the row (a focused Remove that remounted would drop focus). Nothing runs when the module loads.
type TipComponent = React.ComponentType<TooltipProps>;
let tipChunk: Promise<TipComponent> | undefined;
function loadTip() {
  tipChunk ??= import("./rail-tooltip").then((module) => module.RailTooltip as TipComponent, (error) => {
    tipChunk = undefined;
    throw error;
  });
  return tipChunk;
}
function useTip(): TipComponent | null {
  const [Tip, setTip] = React.useState<TipComponent | null>(null);
  React.useEffect(() => {
    let live = true;
    loadTip().then((loaded) => { if (live) setTip(() => loaded); }, () => {});
    return () => { live = false; };
  }, []);
  return Tip;
}
/** The tooltip for one row, once it has loaded and while focus is not inside the row; until then, none. */
function useRowTip(Tip: TipComponent | null, row: React.RefObject<HTMLElement | null>): TipComponent | null {
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    const el = row.current;
    if (!Tip || ready || !el) return undefined;
    let timer = 0;
    const attempt = () => { if (!el.contains(el.ownerDocument.activeElement)) setReady(true); };
    const later = () => { window.clearTimeout(timer); timer = window.setTimeout(attempt); };
    attempt();
    el.addEventListener("focusout", later);
    return () => { el.removeEventListener("focusout", later); window.clearTimeout(timer); };
  }, [Tip, ready, row]);
  return ready ? Tip : null;
}
let warnedRetry = false;

/** The words a row draws for each state. */
const STATE_WORDS = { waiting: "Waiting", sending: "Sending", sent: "Sent", failed: "Not sent" } as const;

/**
 * One band a file in the set (blocks H3): a kind glyph, the name (cut to one line, read whole on its plate), the meta line (the size, then the state in words,
 * a send's progress on the same line, or why it failed), Retry on a failed row and Remove. Frameless: bands divided by hairlines, never a panel. Drawn from
 * the queue only, in the order the files joined; nothing while the set is empty. A failed send stays failed until `update`, Retry or Remove ends it. Remove
 * focuses the Remove of the row that takes its place, else the previous row's, else the queue's input. A sibling of the `Field`, in the same column.
 */
export function FileRows({ queue, label, onRetry, retryText = "Retry", retryLabel = (name) => `Retry ${name}`, removeText = "Remove", removeLabel = (name) => `Remove ${name}`, stateLabels, className }: FileRowsProps) {
  const view = viewOf(queue);
  const list = React.useRef<HTMLUListElement | null>(null);
  const Tip = useTip();
  const entries = queue.entries;
  if (!view || !entries.length) return null;
  const words = { ...STATE_WORDS, ...stateLabels };
  const off = view.off;
  // Remove hands focus on once the smaller set is verified in the input and before the row goes, while the target and the input are both mounted (a block
  // may unmount the whole list with its last row): the Remove of the row that takes its place, else the previous row's, else the queue's input. A Remove
  // whose write fails moves nothing (its recovery emptying the set sends focus to the input).
  const remove = (entry: FileEntry) => {
    const at = entries.findIndex((e) => e.id === entry.id);
    const to = entries[at + 1] ?? entries[at - 1];
    view.binding.removeFromRow(entry.id, () => {
      const row = to ? Array.from(list.current?.querySelectorAll<HTMLElement>("[data-file-id]") ?? []).find((el) => el.dataset.fileId === to.id) : undefined;
      const target = row?.querySelector<HTMLElement>(".basalt-file-row-remove") ?? view.binding.input;
      target?.focus();
    });
  };
  const retry = (entry: FileEntry, row: HTMLElement | null) => {
    // Retry leaves with the failure: focus moves to the row's Remove before the button goes, then the entry waits again, so a second press cannot send twice.
    row?.querySelector<HTMLElement>(".basalt-file-row-remove")?.focus();
    const again = view.binding.retry(entry.id);
    if (again) onRetry?.(again);
  };
  return (
    <ul ref={list} className={join("basalt-file-rows", className)} aria-label={label}>
      {entries.map((entry) => {
        const name = entry.file.name;
        const retryName = retryLabel(name);
        if (process.env.NODE_ENV !== "production" && onRetry && !warnedRetry && !retryName.startsWith(retryText)) {
          warnedRetry = true;
          console.warn(`Basalt FileRows: Retry's name "${retryName}" does not begin with its word "${retryText}" (WCAG 2.5.3)`);
        }
        return (
          <FileRow
            key={entry.id}
            entry={entry}
            words={words}
            size={view.formatSize(entry.file.size)}
            off={off}
            retryText={onRetry && entry.state === "failed" ? retryText : undefined}
            retryName={retryName}
            removeText={removeText}
            removeName={removeLabel(name)}
            onRetry={retry}
            Tip={Tip}
            onRemove={remove}
          />
        );
      })}
    </ul>
  );
}

interface FileRowProps {
  entry: FileEntry;
  words: Record<"waiting" | "sending" | "sent" | "failed", string>;
  size: string;
  off: boolean;
  retryText: string | undefined;
  retryName: string;
  removeText: string;
  removeName: string;
  onRetry: (entry: FileEntry, row: HTMLElement | null) => void;
  onRemove: (entry: FileEntry) => void;
  Tip: TipComponent | null;
}

/**
 * Whether a row has just reached Sent on screen: true from the render where its entry changes to `sent` while the row is mounted, for `duration-confirm`. A row
 * mounted already sent never lights (DECISIONS 468).
 */
function useLanded(sent: boolean) {
  const [lit, setLit] = React.useState(false);
  const [was, setWas] = React.useState(sent);
  let shown = lit;
  if (was !== sent) {
    shown = sent;
    setWas(sent);
    setLit(sent);
  }
  React.useEffect(() => {
    if (!lit) return undefined;
    const t = setTimeout(() => setLit(false), CONFIRM_MS);
    return () => clearTimeout(t);
  }, [lit]);
  return shown;
}

function FileRow({ entry, words, size, off, retryText, retryName, removeText, removeName, onRetry, onRemove, Tip: loaded }: FileRowProps) {
  const row = React.useRef<HTMLLIElement | null>(null);
  const Tip = useRowTip(loaded, row);
  const tip = (content: string, button: React.ReactElement) => (Tip ? <Tip content={content}>{button}</Tip> : button);
  const { file, state } = entry;
  // A row that reaches Sent in view: its check circle arrives in the confirmation ink, holds for duration-confirm and eases to secondary (DECISIONS 468).
  // The word stays secondary. Leaving Sent (a new send of the same entry) unlights at once.
  const confirming = useConfirmPhase(useLanded(state === "sent"), state === "sent");
  const image = file.type.toLowerCase().startsWith("image/");
  const sized = <span className="basalt-file-row-size"><bdi>{size}</bdi></span>;
  let meta: React.ReactNode;
  if (state === "failed") {
    meta = (
      <span className="basalt-file-row-failed">
        <Icon icon={XCircleIcon} slot="status-danger" size={16} />
        {/* "Not sent:" is one phrase in the danger ink, its colon inside; then the reason in secondary. With no reason, no colon. */}
        <span><span className="basalt-file-row-not-sent">{entry.error ? `${words.failed}:` : words.failed}</span>{entry.error ? <span className="basalt-file-row-reason"> {entry.error}</span> : null}</span>
      </span>
    );
  } else if (state === "sending") {
    // "Sending" stays beside the size; the bar and its value are the Progress, which drops to a second line whole where the track cannot keep space-16.
    // The bar's name is the word and the file, read by assistive technology; the word on the line is drawn for the eye.
    meta = <>{sized}<span className="basalt-file-row-state" aria-hidden="true">{words.sending}</span><Progress className="basalt-file-row-progress" value={entry.progress} label={<span className="basalt-visually-hidden">{`${words.sending} ${file.name}`}</span>} /></>;
  } else if (state === "sent") {
    meta = <>{sized}<span className="basalt-file-row-state"><Icon icon={CheckCircleIcon} slot="status-success" size={16} />{words.sent}</span></>;
  } else if (state === "waiting") {
    meta = <>{sized}<span className="basalt-file-row-state">{words.waiting}</span></>;
  } else meta = sized;
  return (
    <li ref={row} className="basalt-file-row" data-state={state} data-file-id={entry.id} data-confirming={confirming}>
      <span className="basalt-file-row-seat"><Icon icon={image ? ImageIcon : FileIcon} slot={image ? "file-image" : "file"} size={16} /></span>
      <div className="basalt-file-row-text">
        <Text as="span" size="sm" lines={1} className="basalt-file-row-name"><bdi>{file.name}</bdi></Text>
        <div className="basalt-file-row-meta">{meta}</div>
      </div>
      <span className="basalt-file-row-actions">
        {/* Retry is a ghost icon button (Phosphor Bold ArrowClockwise: Basalt's counter-clockwise clock already means history), its word in a tooltip and its
            name the word and the file; Remove has its own tooltip beside it, so both icon-only controls answer a hover alike. */}
        {retryText ? tip(retryText, <IconButton className="basalt-file-row-retry" size="sm" icon={ArrowClockwiseIcon} label={retryName} disabled={off} onClick={() => onRetry(entry, row.current)} />) : null}
        {tip(removeText, <IconButton className="basalt-file-row-remove" size="sm" icon={CloseGlyph} label={removeName} edge="end" disabled={off} onClick={() => onRemove(entry)} />)}
      </span>
    </li>
  );
}
