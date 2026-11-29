// A titled CodeBlock's language mark (DECISIONS 488, sections 6, 8 and 12; the owner's answers, DECISIONS 490): which mark a block takes, from its
// `language` or its `mark` and never from its title, and each mark's module, loaded on demand and apart from the grammar, so a named mark, a language
// with no grammar and a preloaded grammar all work. The marks are generated (marks/generate.mjs) into src/marks/lang-<id>.ts; this module imports none
// of them statically, so the index carries no mark. Nothing here runs at import: the cache is made on the first load.
import * as React from "react";

/**
 * The marks Basalt ships (DECISIONS 488, 490), and `shell`: a shell block's generic terminal glyph (DECISIONS 503), Phosphor's TerminalWindow in secondary
 * ink, not a third-party mark. Basalt's own union; Go and Swift show the title alone (marks/manifest.json says why).
 */
export type LanguageMarkId = "typescript" | "javascript" | "python" | "rust" | "css" | "html" | "json" | "yaml" | "markdown" | "react" | "shell";

/** A mark drawn from its owner's file, one module each: every id but the shell's glyph. */
type OwnedMarkId = Exclude<LanguageMarkId, "shell">;

/** A language mark's two forms as image URLs (`data:` SVG): the owner's drawing for light grounds and for dark, and its name in words. */
export interface LanguageMark {
  name: string;
  onLight: string;
  onDark: string;
}

/** The mark's name in words, for the code region's name ("deploy.ts, TypeScript code"): known in the render, before the module arrives. */
export function languageMarkName(id: LanguageMarkId): string {
  switch (id) {
    case "typescript": return "TypeScript";
    case "javascript": return "JavaScript";
    case "python": return "Python";
    case "rust": return "Rust";
    case "css": return "CSS";
    case "html": return "HTML";
    case "json": return "JSON";
    case "yaml": return "YAML";
    case "markdown": return "Markdown";
    case "react": return "React";
    case "shell": return "Shell";
  }
}

/** A form as a CSS `url("…")` for a custom property: what would end a declaration or a string is escaped. */
export function languageMarkUrl(uri: string): string {
  return `url("${uri.replace(/[\\"\n\r\f;]/g, (c) => (c === "\n" ? "\\a " : c === "\r" ? "\\d " : c === "\f" ? "\\c " : c === ";" ? "\\3b " : `\\${c}`))}")`;
}

/** Whether a value names a mark in the set. */
export function isLanguageMarkId(value: unknown): value is LanguageMarkId {
  return typeof value === "string" && languageMarkFromId(value) !== undefined;
}

function languageMarkFromId(value: string): LanguageMarkId | undefined {
  switch (value) {
    case "typescript": case "javascript": case "python": case "rust": case "css": case "html": case "json": case "yaml": case "markdown": case "react": case "shell":
      return value;
    default:
      return undefined;
  }
}

/**
 * The mark a language takes by default (section 8's table): its name trimmed and in lower case, and nothing else looked at. TSX and JSX take
 * TypeScript's and JavaScript's mark (React is named, `mark="react"`). `bash`, `sh`, `zsh`, `shell` and `shellscript` take the shell's terminal glyph
 * (DECISIONS 503). `sql`, `swift`, `go`, anything else and no language take none.
 */
export function defaultLanguageMark(language?: string): LanguageMarkId | undefined {
  switch (language?.trim().toLowerCase()) {
    case "typescript": case "ts": case "mts": case "cts": case "tsx": return "typescript";
    case "javascript": case "js": case "mjs": case "cjs": case "jsx": return "javascript";
    case "python": case "py": return "python";
    case "rust": case "rs": return "rust";
    case "css": return "css";
    case "html": return "html";
    case "json": return "json";
    case "yaml": case "yml": return "yaml";
    case "markdown": case "md": return "markdown";
    case "bash": case "sh": case "zsh": case "shell": case "shellscript": return "shell";
    default: return undefined;
  }
}

/**
 * The mark a block draws, or none: none without a title, with `mark={false}`, or with a prompt unless it names one (a command line is not a file);
 * else the named mark, else the language's. An unknown name draws none.
 */
export function blockLanguageMark({ title, language, mark, prompt }: { title?: string; language?: string; mark?: LanguageMarkId | false; prompt?: string }): LanguageMarkId | undefined {
  if (!title || mark === false) return undefined;
  if (mark !== undefined) return languageMarkFromId(mark);
  if (prompt !== undefined) return undefined;
  return defaultLanguageMark(language);
}

type MarkModule = { languageMark: LanguageMark };

/** Each mark's module, one dynamic import a mark, so an app downloads only the marks it shows. */
function importMark(id: OwnedMarkId): Promise<MarkModule> {
  switch (id) {
    case "typescript": return import("./marks/lang-typescript.js");
    case "javascript": return import("./marks/lang-javascript.js");
    case "python": return import("./marks/lang-python.js");
    case "rust": return import("./marks/lang-rust.js");
    case "css": return import("./marks/lang-css.js");
    case "html": return import("./marks/lang-html.js");
    case "json": return import("./marks/lang-json.js");
    case "yaml": return import("./marks/lang-yaml.js");
    case "markdown": return import("./marks/lang-markdown.js");
    case "react": return import("./marks/lang-react.js");
  }
}

// Made on the first load, not on import.
let loaded: Map<LanguageMarkId, LanguageMark> | undefined;
let pending: Map<LanguageMarkId, Promise<LanguageMark | null>> | undefined;

/** The mark if it has loaded, else null. */
export function languageMarkNow(id: LanguageMarkId): LanguageMark | null {
  return loaded?.get(id) ?? null;
}

/** Loads a mark's module. Resolves null when it fails: the seat stays, empty, and nothing moves (section 12). The shell's glyph has no module: null. */
export function loadLanguageMark(id: LanguageMarkId): Promise<LanguageMark | null> {
  if (id === "shell") return Promise.resolve(null);
  loaded ??= new Map();
  pending ??= new Map();
  const ready = loaded.get(id);
  if (ready) return Promise.resolve(ready);
  let load = pending.get(id);
  if (!load) {
    load = importMark(id)
      .then((module) => {
        loaded!.set(id, module.languageMark);
        return module.languageMark;
      })
      // A mark is decoration: one that fails to load leaves its seat and the title.
      .catch(() => {
        pending!.delete(id);
        return null;
      });
    pending.set(id, load);
  }
  return load;
}

/**
 * Loads these marks (`"python"`, `"react"`), so a server render draws them in its first response; the client draws each when its module arrives,
 * into a seat already held. Unknown ids are skipped.
 */
export function preloadLanguageMarks(ids: readonly string[]): Promise<void> {
  return Promise.all(ids.filter(isLanguageMarkId).map(loadLanguageMark)).then(() => undefined);
}

/** A block's mark once it has loaded (null until then, and for none), loading it after the first paint if it has not. */
export function useLanguageMark(id: LanguageMarkId | undefined): LanguageMark | null {
  const [, setTick] = React.useState(0);
  const now = id ? languageMarkNow(id) : null;
  React.useEffect(() => {
    if (!id || id === "shell" || now) return;
    let live = true;
    loadLanguageMark(id).then((mark) => { if (mark && live) setTick((n) => n + 1); });
    return () => { live = false; };
  }, [id, now]);
  return now;
}
