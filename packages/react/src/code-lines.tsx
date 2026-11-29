import * as React from "react";

import type { CodeToken } from "./syntax";

/** A run of one line's text, and its syntax colour when it has one. */
export interface CodeRun {
  text: string;
  color?: string;
}

/**
 * Cuts code into lines of runs, for a block whose lines each have a gutter. Tokens keep their colour; the whitespace
 * between them is a run of its own. A CRLF ends a line like an LF, and a final newline does not add an empty last line
 * (a `pre` doesn't show one either). Copy never reads this: it takes the source exactly as given.
 */
export function codeLines(code: string, tokens: CodeToken[] | null): CodeRun[][] {
  const runs: CodeRun[] = [];
  if (tokens) {
    let cursor = 0;
    for (const token of tokens) {
      if (token.offset > cursor) runs.push({ text: code.slice(cursor, token.offset) });
      runs.push({ text: token.content, color: token.color });
      cursor = token.offset + token.content.length;
    }
    if (cursor < code.length) runs.push({ text: code.slice(cursor) });
  } else {
    runs.push({ text: code });
  }
  let current: CodeRun[] = [];
  const lines: CodeRun[][] = [current];
  for (const run of runs) {
    run.text.split("\n").forEach((piece, i) => {
      if (i > 0) lines.push((current = []));
      if (piece) current.push({ text: piece, color: run.color });
    });
  }
  for (const line of lines) {
    const last = line.at(-1);
    if (last?.text.endsWith("\r")) {
      if (last.text === "\r") line.pop();
      else line[line.length - 1] = { ...last, text: last.text.slice(0, -1) };
    }
  }
  if (lines.length > 1 && current.length === 0 && code.endsWith("\n")) lines.pop();
  return lines;
}

const SPACE = /([ \t]+)/;

/**
 * One line's runs as words for a block that wraps (`CodeBlock wrap`): each run of characters between spaces is one `basalt-code-word`, which never
 * breaks inside, and the spaces stand between the words, so a wrapped line breaks at a space and nowhere else (never after a hyphen or a slash).
 * A word longer than the line is not broken: the block scrolls sideways for it, as an unwrapped block does. Colours are kept inside the words.
 *
 * The words are the same whatever the colours, so a server that sent coloured spans and a client that has not loaded the grammar yet draw the
 * same tree down to the words: spaces are joined into one text node across runs, and a word with no colour is one string child. React hydrates a
 * string child by its text alone, so the server's coloured spans inside a word are kept (the same trick the unwrapped lines use).
 */
export function codeWords(line: CodeRun[]): React.ReactNode[] {
  const out: React.ReactNode[] = [];
  let word: React.ReactNode[] = [];
  let coloured = false;
  const flush = () => {
    if (!word.length) return;
    const children = coloured ? word : word.join("");
    out.push(<span key={out.length} className="basalt-code-word">{children}</span>);
    word = [];
    coloured = false;
  };
  for (const run of line) {
    for (const piece of run.text.split(SPACE)) {
      if (!piece) continue;
      if (SPACE.test(piece)) {
        flush();
        const last = out.length - 1;
        if (typeof out[last] === "string") out[last] = out[last] + piece;
        else out.push(piece);
      } else if (run.color) {
        coloured = true;
        word.push(<span key={word.length} style={{ color: run.color }}>{piece}</span>);
      } else if (typeof word[word.length - 1] === "string") {
        word[word.length - 1] = (word[word.length - 1] as string) + piece;
      } else {
        word.push(piece);
      }
    }
  }
  flush();
  return out;
}

/** Whether a line ends in a backslash, so the next line continues it and takes an empty gutter. */
export const continues = (line: CodeRun[] | undefined) => line?.at(-1)?.text.endsWith("\\") ?? false;

/** A marked line's state (DECISIONS 488): a diff's added or removed line, or a line `highlight` points to. */
export type CodeLineMark = "added" | "removed" | "highlighted";

/** One line of a diff body: its state (none for an unchanged line), its text without the marker, and its own line ending ("\n", "\r\n" or none). */
export interface CodeDiffLine {
  state?: "added" | "removed";
  text: string;
  ending: string;
}

/** A diff body cut into its lines, its two sides (each without markers, to be coloured apart), and what Copy takes. */
export interface CodeDiff {
  lines: CodeDiffLine[];
  /** The unchanged and removed lines, joined by LF: the old side, coloured on its own. */
  oldSide: string;
  /** The unchanged and added lines, joined by LF: the new side, coloured on its own. */
  newSide: string;
  /** The new side as Copy takes it: every unchanged and added line, its marker removed, with its own line ending. */
  copy: string;
  added: number;
  removed: number;
}

/**
 * Reads a diff body (`CodeBlock diff`): the marker is one character at column zero, `+` added, `-` removed and a space unchanged. A line that starts with
 * anything else, or is empty, is unchanged and keeps every character; only that one character is taken (`++x` is the added line `+x`). Headers are not
 * parsed. A CRLF ends a line like an LF and is kept as that line's ending, and a final newline does not add an empty last line (as `codeLines`).
 */
export function parseDiff(code: string): CodeDiff {
  const lines: CodeDiffLine[] = [];
  let start = 0;
  while (start <= code.length) {
    const at = code.indexOf("\n", start);
    const end = at === -1 ? code.length : at;
    // A final newline ends the last line; it does not start another.
    if (at === -1 && start === code.length && lines.length > 0) break;
    let body = code.slice(start, end);
    let ending = at === -1 ? "" : "\n";
    if (at !== -1 && body.endsWith("\r")) {
      body = body.slice(0, -1);
      ending = "\r\n";
    }
    const marker = body[0];
    if (marker === "+") lines.push({ state: "added", text: body.slice(1), ending });
    else if (marker === "-") lines.push({ state: "removed", text: body.slice(1), ending });
    else if (marker === " ") lines.push({ text: body.slice(1), ending });
    else lines.push({ text: body, ending });
    if (at === -1) break;
    start = at + 1;
  }
  const oldLines = lines.filter((l) => l.state !== "added");
  const newLines = lines.filter((l) => l.state !== "removed");
  return {
    lines,
    oldSide: oldLines.map((l) => l.text).join("\n"),
    newSide: newLines.map((l) => l.text).join("\n"),
    copy: newLines.map((l) => l.text + l.ending).join(""),
    added: lines.filter((l) => l.state === "added").length,
    removed: lines.filter((l) => l.state === "removed").length,
  };
}

/** Whether a diff body's first lines look like a unified diff's header (`--- a/x`, `+++ b/x`, `@@ … @@`, `diff --git`), which `diff` does not parse. */
export function looksLikeDiffHeader(code: string): boolean {
  return code.split("\n", 4).some((line) => /^(?:--- |\+\+\+ |@@ |diff --git )/.test(line));
}

/**
 * A diff's lines as runs, each side coloured apart: a removed line takes the old side's runs, every other line the new side's, so a removed comment opener
 * never colours the lines that stay. A side with no tokens is plain text.
 */
export function diffRuns(diff: CodeDiff, oldTokens: CodeToken[] | null, newTokens: CodeToken[] | null): CodeRun[][] {
  const oldRuns = codeLines(diff.oldSide, oldTokens);
  const newRuns = codeLines(diff.newSide, newTokens);
  let o = 0;
  let n = 0;
  return diff.lines.map((line) => {
    if (line.state === "removed") return oldRuns[o++] ?? [];
    if (line.state === undefined) o++;
    return newRuns[n++] ?? [];
  });
}

/** A highlight as the reader's numbers: one line, or a list of lines and inclusive ranges. */
export type CodeHighlight = number | readonly (number | readonly [number, number])[];

/**
 * The 0-based indexes of the lines `highlight` points to, in a block of `count` lines whose first is numbered `first`. A number outside the block is
 * ignored, a range is clipped to the block before anything iterates (so `[1, 1e9]` costs the block's length, not a billion), and a number that is not an
 * integer is ignored; a range's ends may be any numbers and are taken in either order.
 */
export function highlightedLines(highlight: CodeHighlight | undefined, first: number, count: number): Set<number> {
  const out = new Set<number>();
  if (highlight === undefined || count <= 0) return out;
  const last = first + count - 1;
  const items = typeof highlight === "number" ? [highlight] : Array.isArray(highlight) ? highlight : [];
  for (const item of items as readonly unknown[]) {
    if (typeof item === "number") {
      if (Number.isInteger(item) && item >= first && item <= last) out.add(item - first);
    } else if (Array.isArray(item) && typeof item[0] === "number" && typeof item[1] === "number" && !Number.isNaN(item[0]) && !Number.isNaN(item[1])) {
      const lo = Math.max(Math.ceil(Math.min(item[0], item[1])), first);
      const hi = Math.min(Math.floor(Math.max(item[0], item[1])), last);
      for (let i = lo; i <= hi; i++) out.add(i - first);
    }
  }
  return out;
}

const andList = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} and ${list[list.length - 1]}`);

/** The one hidden sentence that describes a highlighted block: "Line 121 is highlighted." or "Lines 121 and 125 to 127 are highlighted." */
export function highlightSentence(lines: Set<number>, first: number): string {
  if (lines.size === 0) return "";
  const sorted = [...lines].sort((a, b) => a - b).map((i) => i + first);
  const runs: [number, number][] = [];
  for (const n of sorted) {
    const run = runs[runs.length - 1];
    if (run && n === run[1] + 1) run[1] = n;
    else runs.push([n, n]);
  }
  const words = runs.map(([a, b]) => (a === b ? String(a) : `${a} to ${b}`));
  return sorted.length === 1 ? `Line ${words[0]} is highlighted.` : `Lines ${andList(words)} are highlighted.`;
}

/** The one hidden sentence that describes a diff: "2 lines added, 1 line removed.", either half alone when the other is zero. */
export function diffSentence(added: number, removed: number): string {
  const half = (n: number, what: string) => `${n} ${n === 1 ? "line" : "lines"} ${what}`;
  const parts = [added ? half(added, "added") : "", removed ? half(removed, "removed") : ""].filter(Boolean);
  return parts.length ? `${parts.join(", ")}.` : "";
}

export interface CodeLineProps {
  /** What sits in the gutter: a prompt, a status mark, or nothing (an empty seat). */
  gutter?: React.ReactNode;
  /** No gutter seat at all: a numbered block with no prompt has only the numbers' column. */
  bare?: boolean;
  /**
   * The line's number, in a column of its own before the gutter (`CodeBlock lineNumbers`): a real span, `aria-hidden` and never selected, so
   * copy and a screen reader never take it. `null` keeps the column's seat empty.
   */
  number?: number | null;
  kind?: string;
  /** In a stage transcript given `keep`, a line older than the newest stages: it steps back once, to tertiary ink. */
  receded?: boolean;
  /** A marked line (`CodeBlock diff` or `highlight`): its band, and the sign the caller puts in the gutter. */
  mark?: CodeLineMark;
  children?: React.ReactNode;
}

/**
 * One line of a block with a gutter: 16px plus `space-2` at the start, then the text. The gutter is chrome. It is
 * `user-select: none`, so a selection never takes it, and what is in it that is only a symbol (a prompt) is `aria-hidden`.
 * `CodeBlock` with a prompt and `Terminal` draw their lines with this one.
 */
export function CodeLine({ gutter, bare = false, number, kind, receded, mark, children }: CodeLineProps) {
  return (
    <span className="basalt-code-line" data-kind={kind} data-receded={receded ? "" : undefined} data-line={mark}>
      {number !== undefined ? <span className="basalt-code-number" aria-hidden="true">{number}</span> : null}
      {bare ? null : <span className="basalt-code-gutter">{gutter}</span>}
      <span className="basalt-code-text">{children}</span>
    </span>
  );
}

/** A prompt in the gutter: a real span that assistive technology and a selection both skip. */
export function CodePrompt({ children }: { children: React.ReactNode }) {
  return <span className="basalt-code-prompt" aria-hidden="true">{children}</span>;
}
