import type { FileEntry, FileQueueEvent, FileRefusal } from "./file-queue";
import { countOf, isolate, someNames } from "./file-refusal";

/**
 * What a file queue's one status line says by default (blocks H3, section 2): every event not yet spoken, as one line, failures first so the line's hold can
 * never swallow one. A percentage is never said, and one file landing among others is not. Not exported from the package; pure, and loading it does nothing.
 */

export interface SpeechWords {
  noun: readonly [string, string];
  maxFiles?: number;
  refusal: (refused: readonly FileRefusal[]) => string;
}

const sentence = (text: string) => (text ? (/[.!?]$/.test(text) ? text : `${text}.`) : "");

function failedLine(entries: readonly FileEntry[]): string {
  if (!entries.length) return "";
  if (entries.length === 1) {
    const [only] = entries;
    return only!.error ? `${isolate(only!.file.name)} wasn’t sent: ${only!.error}.` : `${isolate(only!.file.name)} wasn’t sent.`;
  }
  return `${someNames(entries.map((e) => e.file.name))} weren’t sent.`;
}

function line(event: FileQueueEvent, words: SpeechWords): string {
  switch (event.kind) {
    case "added": {
      const parts: string[] = [];
      if (event.added.length === 1) parts.push(`Added ${isolate(event.added[0]!.file.name)}.`);
      else if (event.added.length > 1) parts.push(`Added ${countOf(event.added.length, words.noun)}.`);
      if (event.full && event.added.length && words.maxFiles !== undefined) parts.push(`The limit of ${words.maxFiles} is reached.`);
      if (event.refused.length) parts.push(sentence(words.refusal(event.refused)));
      return parts.join(" ");
    }
    case "removed": {
      if (!event.removed.length) return "";
      if (event.cause === "remove") {
        const gone = event.removed.length === 1 ? isolate(event.removed[0]!.file.name) : countOf(event.removed.length, words.noun);
        return `Removed ${gone}. ${event.count ? `${countOf(event.count, words.noun)} left.` : `No ${words.noun[1]} left.`}`;
      }
      return event.removed.length === 1 ? `Removed ${isolate(event.removed[0]!.file.name)}.` : `Removed all ${countOf(event.removed.length, words.noun)}.`;
    }
    case "retried":
      return `Sending ${isolate(event.entry.file.name)} again.`;
    case "failed":
      return failedLine(event.entries);
    case "settled":
      if (!event.sent) return "";
      if (!event.failed) return event.sent === 1 ? `${countOf(1, words.noun)} sent.` : `All ${countOf(event.sent, words.noun)} sent.`;
      return `${countOf(event.sent, words.noun)} sent, ${event.failed} not sent.`;
    default:
      return "";
  }
}

/** The default line for the events not yet spoken: the failures first (as one clause), then the rest in the order they came. */
export function announceFileEvents(events: readonly FileQueueEvent[], words: SpeechWords): string {
  const failures = events.flatMap((e) => (e.kind === "failed" ? e.entries : []));
  const rest = events.filter((e) => e.kind !== "failed");
  return [failedLine(failures), ...rest.map((e) => line(e, words))].filter(Boolean).join(" ");
}
