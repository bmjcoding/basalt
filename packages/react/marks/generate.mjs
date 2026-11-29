// Writes the service marks (DECISIONS 292, 2.5 and 2.6) from manifest.json and the owners' files in source/, as the glyphs' generator writes the
// glyphs: one module a mark (packages/react/src/marks/<id>.ts, reached at @srasyndicate/basalt/marks/<id>, never from the package's index) and the HTML
// skill's part (tools/html-skill/src/marks.json, every mark, from which compose.mjs writes into a page only the marks it names). Each source file's
// hash is checked first, and no file in source/ may be unlisted. A file is never edited by hand: change the manifest or the source and run
// node packages/react/marks/generate.mjs
// It writes the language marks too (DECISIONS 488, sections 4 and 12): one module a mark (src/marks/lang-<id>.ts, @srasyndicate/basalt/marks/lang-<id>),
// loaded on demand by CodeBlock and never from the index; the "Language marks" part of THIRD-PARTY-MARKS.md, with each drawing's licence and notice; and
// each mark's inks for the palette emitter (packages/tokens/src/language-marks.mjs), which measures them on a palette's own wells.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { dataUri, fit, strip, swap } from "./clean.mjs";
import { LANGUAGE_FIELDS, languageForms } from "./language.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const repo = path.join(here, "..", "..", "..");
const manifest = JSON.parse(fs.readFileSync(path.join(here, "manifest.json"), "utf8"));
const sourceDir = path.join(here, "source");
const read = (file) => fs.readFileSync(path.join(sourceDir, file));

/** Every field the decision asks of an entry (2.5). */
export const FIELDS = ["id", "name", "says", "owner", "source", "file", "release", "fetched", "sha256", "terms", "forms", "ink", "changes", "viewBox", "departures"];

/** A mark's two forms as SVG markup: the owner's file with only 2.3's changes, by the manifest. */
export function forms(mark) {
  const out = {};
  for (const form of ["light", "dark"]) {
    const file = mark.forms[form] === "swapped" ? mark.forms.light : mark.forms[form];
    let svg = strip(read(file).toString("utf8"));
    if (mark.forms[form] === "swapped") svg = swap(svg, mark.swap.from, mark.swap.to);
    out[form] = fit(svg, mark.viewBox[form]);
  }
  return out;
}

/** The export's name: aws-ecs-service is awsEcsService. */
export const exportName = (id) => id.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());

function check() {
  const listed = new Set();
  for (const mark of manifest.marks) {
    for (const field of FIELDS) if (mark[field] === undefined) throw new Error(`marks: ${mark.id} has no ${field}`);
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(mark.id)) throw new Error(`marks: "${mark.id}" is not a lowercase id`);
    for (const [file, hash] of Object.entries(mark.sha256)) {
      const actual = crypto.createHash("sha256").update(read(file)).digest("hex");
      if (actual !== hash) throw new Error(`marks: ${file} does not match its recorded hash (${actual})`);
      listed.add(file);
    }
    for (const form of ["light", "dark"]) if (mark.forms[form] !== "swapped" && !mark.sha256[mark.forms[form]]) throw new Error(`marks: ${mark.id}'s ${form} form, ${mark.forms[form]}, has no hash`);
    if (mark.unofficial && !mark.edits?.every((e) => mark.sha256[e.from] && mark.sha256[e.to] && e.edit)) throw new Error(`marks: ${mark.id} is unofficial and must record each edit, from a hashed file to a hashed file`);
  }
  // Section 4's clearing rule, for each language mark: its file and hash, its licence quoted, the owner's terms (or that there are none), and a sentence
  // that permits each change a form makes to the file.
  for (const mark of manifest.languageMarks ?? []) {
    for (const field of LANGUAGE_FIELDS) if (mark[field] === undefined) throw new Error(`marks: language mark ${mark.id} has no ${field}`);
    if (!/^[a-z]+$/.test(mark.id)) throw new Error(`marks: "${mark.id}" is not a lowercase language id`);
    if (!mark.licence.quotes?.length) throw new Error(`marks: ${mark.id} quotes no licence for its drawing`);
    if (!mark.terms.quotes?.length) throw new Error(`marks: ${mark.id} quotes no terms (or says the owner publishes none)`);
    for (const [file, hash] of Object.entries(mark.sha256)) {
      const actual = crypto.createHash("sha256").update(read(file)).digest("hex");
      if (actual !== hash) throw new Error(`marks: ${file} does not match its recorded hash (${actual})`);
      listed.add(file);
    }
    for (const form of ["light", "dark"]) {
      if (!mark.sha256[mark.forms[form].file]) throw new Error(`marks: ${mark.id}'s ${form} form, ${mark.forms[form].file}, has no hash`);
      if (mark.forms[form].changes.length && !mark.permits.length) throw new Error(`marks: ${mark.id}'s ${form} form changes the file and no sentence permits it`);
    }
  }
  const files = fs.readdirSync(sourceDir, { recursive: true }).filter((f) => fs.statSync(path.join(sourceDir, f)).isFile()).map((f) => f.split(path.sep).join("/"));
  const unlisted = files.filter((f) => !listed.has(f));
  if (unlisted.length) throw new Error(`marks: ${unlisted.join(", ")} in source/ is in no manifest entry`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  check();
  const outDir = path.join(repo, "packages", "react", "src", "marks");
  fs.rmSync(outDir, { recursive: true, force: true });
  fs.mkdirSync(outDir, { recursive: true });
  const skill = {};
  for (const mark of manifest.marks) {
    const f = forms(mark);
    const onLight = dataUri(f.light), onDark = dataUri(f.dark);
    skill[mark.id] = onDark === onLight ? { onLight } : { onLight, onDark };
    fs.writeFileSync(path.join(outDir, `${mark.id}.ts`), [
      "// Generated by packages/react/marks/generate.mjs from marks/manifest.json and the owner's file. Do not edit.",
      `// ${mark.name} is a trademark of ${mark.owner.replace(/\.$/, "")}. It is not under this package's licence, and showing it implies no endorsement (THIRD-PARTY-MARKS.md).`,
      `// Source: ${mark.source}. Changes: ${mark.changes.join(", ")} (DECISIONS 292, 2.3).`,
      // An unofficial mark (DECISIONS 297) says so, with each edit made to the fetched file before the pipeline's own.
      ...(mark.unofficial ? [`// Unofficial: not its owner's own file (DECISIONS 297). Edits: ${mark.edits.map((e) => e.edit).join(" ")}`] : []),
      'import type { DiagramMark } from "../diagram-core";',
      "",
      `/** ${mark.unofficial ? `An unofficial mark for ${mark.name}` : `${mark.name}'s own mark`} for an architecture card (\`mark\` on ArchitectureNode). The card's words must name the service: ${mark.says.map((s) => `"${s}"`).join(", ")}. */`,
      `export const ${exportName(mark.id)}: DiagramMark = {`,
      `  onLight: ${JSON.stringify(onLight)},`,
      // A mark with one form for both grounds writes it once: onDark defaults to onLight.
      ...(onDark === onLight ? [] : [`  onDark: ${JSON.stringify(onDark)},`]),
      `  says: ${JSON.stringify(mark.says)},`,
      "};",
      "",
    ].join("\n"));
  }
  fs.writeFileSync(path.join(repo, "tools", "html-skill", "src", "marks.json"), `${JSON.stringify({ $comment: "Generated by packages/react/marks/generate.mjs from packages/react/marks/manifest.json. Do not edit. Every bundled mark's two forms as data URIs; compose.mjs writes into a page only the marks it names.", says: Object.fromEntries(manifest.marks.map((m) => [m.id, m.says])), unofficial: manifest.marks.filter((m) => m.unofficial).map((m) => m.id), marks: skill })}\n`);
  // The notice that ships in the package: each mark's owner, that each is its owner's trademark and not under the package's licence, and no endorsement.
  const owners = [...new Set(manifest.marks.map((m) => m.owner))];
  fs.writeFileSync(path.join(repo, "packages", "react", "THIRD-PARTY-MARKS.md"), [
    "<!-- Generated by packages/react/marks/generate.mjs from marks/manifest.json. Do not edit. -->",
    "# Third-party marks",
    "",
    "`@srasyndicate/basalt/marks/*` holds service marks for a diagram's architecture cards (DECISIONS 292). Each is its owner's own file, as its owner",
    "publishes it, with only what does not draw stripped, its view box fitted to its artwork and, where noted, its one fill swapped for white for dark grounds.",
    "The exceptions are marked **unofficial** below (DECISIONS 297): a drawing that is not its owner's own file (from Simple Icons or Devicon), or an owner's",
    "file edited before the steps above; the manifest records each edit.",
    "",
    "**Each mark is a trademark of its owner.** None is under this package's licence, and showing one implies no endorsement by, or affiliation with, its",
    "owner. Use each as its owner's terms allow; the terms that matter are quoted in `marks/manifest.json` in the Basalt repository, with each file's",
    "source, the date it was fetched and its hash. A mark is removed by deleting its manifest entry and its source file.",
    "",
    ...owners.flatMap((owner) => {
      const list = manifest.marks.filter((m) => m.owner === owner);
      const terms = [...new Set(list.map((m) => m.terms.url))];
      return [`## ${owner}`, "", `${list.map((m) => `${m.name} (\`${m.id}\`${m.unofficial ? ", unofficial" : ""})`).join(", ")}.`, "", `Source: ${[...new Set(list.map((m) => m.page ?? m.source))].join(", ")}. Terms: ${terms.join(", ")}.`, ...list.filter((m) => m.attribution).flatMap((m) => ["", m.attribution]), ""];
    }),
    ...languageNotice(),
  ].join("\n"));
  writeLanguageMarks(outDir);
  console.log(`marks: ${manifest.marks.length} written to packages/react/src/marks and tools/html-skill/src/marks.json; ${(manifest.languageMarks ?? []).length} language marks to packages/react/src/marks/lang-*.ts`);
}

/** The "Language marks" part of THIRD-PARTY-MARKS.md (DECISIONS 488, section 4): each mark's owner, source, the drawing's licence and what was changed,
 *  and, where the licence asks for it, the credit and the full licence text (MIT's notice for JavaScript and React, the CC BY credits for Rust and HTML5). */
export function languageNotice() {
  const marks = manifest.languageMarks ?? [];
  if (!marks.length) return [];
  return [
    "# Language marks",
    "",
    "`@srasyndicate/basalt/marks/lang-*` holds the language marks a titled `CodeBlock` shows before its title (DECISIONS 488). Each is drawn from its",
    "owner's or author's own file, with what does not draw stripped and its view box fitted to its artwork; where a form differs from the file, the change",
    "is listed and the drawing's licence permits it. The line above holds for these too: **each mark is a trademark of its owner,** none is under this",
    "package's licence, and showing one implies no endorsement by, or affiliation with, its owner. Two are **unofficial** drawings with no terms from an",
    "owner (DECISIONS 297, 490).",
    "",
    ...marks.flatMap((m) => [
      `## ${m.name} (\`lang-${m.id}\`${m.unofficial ? ", unofficial" : ""})`,
      "",
      `Owner: ${m.owner}. Source: ${m.source}${m.page && m.page !== m.source ? ` (${m.page})` : ""}, fetched ${m.fetched}. Licence of the drawing: ${m.licence.name} (${m.licence.url}). Terms: ${m.terms.url}.`,
      "",
      `Changes: ${describeChanges(m)}.`,
      ...(m.notice?.credit ? ["", m.notice.credit] : []),
      ...(m.notice?.text ? ["", "```", m.notice.text, "```"] : []),
      "",
    ]),
    `Not shipped: ${(manifest.languageNotShipped ?? []).map((n) => `${n.language} (${n.instead ?? "the title alone"})`).join(", ")}. The reasons are in \`marks/manifest.json\` in the Basalt repository. A shell block's terminal glyph is Basalt's own icon (Phosphor, MIT), not a third-party mark.`,
    "",
  ];
}

/** A language mark's changes in words: what every form had done, then each form's own. */
function describeChanges(mark) {
  const say = (c) => (c.op === "fill" ? `one fill set to ${c.color}` : c.op === "recolour" ? `${c.from} set to ${c.to}` : c.op === "edge" ? `a ${c.px}px inside edge in ${c.color}` : c.op === "jsx" ? `written as SVG markup in ${c.color}` : c.op);
  const forms = ["light", "dark"].map((t) => [t, mark.forms[t].changes.map(say)]).filter(([, list]) => list.length);
  return ["what does not draw stripped, the view box fitted to the artwork", ...forms.map(([t, list]) => `on ${t} grounds ${list.join(" and ")}`)].join("; ");
}

/** The language marks' modules, and their inks for the palette emitter. */
function writeLanguageMarks(outDir) {
  const marks = manifest.languageMarks ?? [];
  for (const mark of marks) {
    const f = languageForms(mark);
    fs.writeFileSync(path.join(outDir, `lang-${mark.id}.ts`), [
      "// Generated by packages/react/marks/generate.mjs from marks/manifest.json and the drawing's own file. Do not edit.",
      `// ${mark.name} is a trademark of ${mark.owner.replace(/\.$/, "")}. It is not under this package's licence, and showing it implies no endorsement (THIRD-PARTY-MARKS.md).`,
      `// Drawing: ${mark.source}. Licence: ${mark.licence.name}${mark.notice ? "; its notice is in THIRD-PARTY-MARKS.md" : ""}. Changes: ${describeChanges(mark)} (DECISIONS 488, sections 4 and 5).`,
      ...(mark.unofficial ? ["// Unofficial: not its owner's own file, and no terms from an owner (DECISIONS 297, 490)."] : []),
      'import type { LanguageMark } from "../language-marks";',
      "",
      `/** ${mark.unofficial ? `An unofficial mark for ${mark.name}` : `${mark.name}'s own mark`} for a titled code block's head (\`mark\` on CodeBlock, DECISIONS 488): the form for light grounds and the form for dark. */`,
      "export const languageMark: LanguageMark = {",
      `  name: ${JSON.stringify(mark.name)},`,
      `  onLight: ${JSON.stringify(dataUri(f.light))},`,
      `  onDark: ${JSON.stringify(dataUri(f.dark))},`,
      "};",
      "",
    ].join("\n"));
  }
  // The emitter's half of section 10: each form's inks, so a palette with its own wells draws only the marks whose every ink holds 3:1 on them.
  const inks = Object.fromEntries(marks.map((m) => [m.id, m.inks]));
  fs.writeFileSync(path.join(repo, "packages", "tokens", "src", "language-marks.mjs"), [
    "// Generated by packages/react/marks/generate.mjs from packages/react/marks/manifest.json. Do not edit.",
    "// Each language mark's inks that meet the well, per form (DECISIONS 488, section 10): a hex, or a hex at an alpha (`#b8b8b8@0.221`) drawn over the well.",
    "// The palette emitter measures every one on a palette's own wells in both themes and writes one property a mark: drawn, or not drawn.",
    "",
    `export const LANGUAGE_MARK_INKS = ${JSON.stringify(inks, null, 2).replace(/"([a-z]+)":/g, "$1:")};`,
    "",
  ].join("\n"));
}
