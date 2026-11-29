import { acceptsFile } from "./file-accept";
import type { FileRefusal } from "./file-queue";

/**
 * The checks a file takes on its way into a file queue, and the sentence that names what was refused (blocks H3, section 2). Not exported from the package;
 * pure, and loading it does nothing.
 */

export interface FileChecks {
  accept?: string;
  maxFiles?: number;
  maxSize?: number;
  check?: (file: File, held: readonly File[]) => string | undefined;
}

/** The same file: its name, size and modified time. */
export const sameFile = (a: File, b: File) => a.name === b.name && a.size === b.size && a.lastModified === b.lastModified;

/**
 * Sorts an incoming batch against the files already held, one file at a time, in the order they arrived. Each takes the first reason that applies:
 * `duplicate` (the same name, size and modified time as a held file or one already accepted from this batch, the same object offered twice included),
 * `type` (`accept`, as the chooser means it), `size` (over `maxSize`; a file of exactly `maxSize` passes), `check` (the app's own test, given the held
 * files and those accepted so far), then `limit`: a file that passed every check takes a place while one is left, and is refused by the limit after. Each
 * occurrence is decided against what has actually joined, so a file refused by the limit is never "held" for the files after it.
 */
export function sortFiles(incoming: readonly File[], held: readonly File[], checks: FileChecks): { accepted: File[]; refused: FileRefusal[] } {
  const accepted: File[] = [];
  const refused: FileRefusal[] = [];
  const room = checks.maxFiles === undefined ? Infinity : Math.max(0, checks.maxFiles - held.length);
  for (const file of incoming) {
    const joined = [...held, ...accepted];
    if (joined.some((other) => other === file || sameFile(other, file))) refused.push({ file, reason: "duplicate" });
    else if (!acceptsFile(checks.accept, file)) refused.push({ file, reason: "type" });
    else if (checks.maxSize !== undefined && file.size > checks.maxSize) refused.push({ file, reason: "size" });
    else {
      const words = checks.check?.(file, joined);
      if (words) refused.push({ file, reason: "check", words });
      else if (accepted.length < room) accepted.push(file);
      else refused.push({ file, reason: "limit" });
    }
  }
  return { accepted, refused };
}

/** A file's name as a default string writes it: inside U+2068 and U+2069, so a name never reorders the sentence in a right-to-left page. */
export const isolate = (name: string) => `\u2068${name}\u2069`;

/** Up to three names, then "and 4 more": "a", "a and b", "a, b and c", "a, b, c and 4 more". */
export function someNames(names: readonly string[]): string {
  const shown = names.slice(0, 3).map(isolate);
  const more = names.length - shown.length;
  const all = more > 0 ? [...shown, `${more} more`] : shown;
  return all.length <= 1 ? all.join("") : `${all.slice(0, -1).join(", ")} and ${all[all.length - 1]}`;
}

export interface RefusalWords {
  noun: readonly [string, string];
  typesLabel?: string;
  maxSize?: number;
  maxFiles?: number;
  formatSize: (bytes: number) => string;
}

/** "2 photos", "1 photo". */
export const countOf = (n: number, noun: readonly [string, string]) => `${n} ${n === 1 ? noun[0] : noun[1]}`;

/**
 * The default refusal sentence, for the field's error seat. One file: "lemon-balm.heic not added: it isn’t JPEG or PNG." Several: "2 photos not added:
 * lemon-balm.heic isn’t JPEG or PNG; borage-label-scan.jpg is over 10 MB." A clause names up to three files, then "and 4 more"; the limit is counted, never
 * named ("3 are over the limit of 12"); the app's own clause follows each name it refused. Empty for nothing refused.
 */
export function refusalSentence(refused: readonly FileRefusal[], words: RefusalWords): string {
  if (!refused.length) return "";
  const types = words.typesLabel;
  const size = words.maxSize === undefined ? "" : words.formatSize(words.maxSize);
  const limit = words.maxFiles ?? 0;
  if (refused.length === 1) {
    const [only] = refused;
    const name = isolate(only!.file.name);
    const why = only!.reason === "duplicate" ? "it is already added"
      : only!.reason === "type" ? (types ? `it isn’t ${types}` : "it isn’t a type this field takes")
      : only!.reason === "size" ? `it is over ${size}`
      : only!.reason === "check" ? `it ${only!.words ?? ""}`.trimEnd()
      : "";
    // The limit is counted, never named.
    if (only!.reason === "limit") return `${countOf(1, words.noun)} not added: the limit of ${limit} is reached.`;
    return `${name} not added: ${why}.`;
  }
  const by = (reason: FileRefusal["reason"]) => refused.filter((r) => r.reason === reason).map((r) => r.file.name);
  const clauses: string[] = [];
  const grouped = (names: string[], one: string, many: string) => { if (names.length) clauses.push(`${someNames(names)} ${names.length === 1 ? one : many}`); };
  // In the order the reasons are checked, so the sentence reads as the checks ran.
  grouped(by("duplicate"), "is already added", "are already added");
  grouped(by("type"), types ? `isn’t ${types}` : "isn’t a type this field takes", types ? `aren’t ${types}` : "aren’t types this field takes");
  grouped(by("size"), `is over ${size}`, `are over ${size}`);
  for (const r of refused) if (r.reason === "check") clauses.push(`${isolate(r.file.name)} ${r.words ?? ""}`.trimEnd());
  const over = by("limit").length;
  if (over) clauses.push(`${over} ${over === 1 ? "is" : "are"} over the limit of ${limit}`);
  return `${countOf(refused.length, words.noun)} not added: ${clauses.join("; ")}.`;
}
