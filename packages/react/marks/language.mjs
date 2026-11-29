// The language marks (DECISIONS 488, sections 4, 5 and 12): each form of a code block's mark from its drawing's own file, with only the changes its
// manifest entry lists and its licence permits. Shared by generate.mjs (which writes the modules and the notice) and fit.mjs (which works the view
// boxes out once). What does not draw is stripped as for a service mark (clean.mjs), and also an editor's own elements and attributes (Inkscape's
// and Sodipodi's), which a service mark's files do not carry. No path, proportion, opacity or other colour is changed, and no number is rounded.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { fit, strip, swap } from "./clean.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const read = (file) => fs.readFileSync(path.join(here, "source", file), "utf8");

/** Every field a language mark's entry must carry: section 4's clearing rule, plus what the generator and the contrast tests read. */
export const LANGUAGE_FIELDS = ["id", "name", "owner", "source", "file", "release", "fetched", "sha256", "licence", "terms", "forms", "permits", "inks", "changes", "viewBox"];

/** An editor's elements and attributes, the namespaces nothing then uses, and the accessible name a background image never exposes. */
export function stripEditor(svg) {
  let out = svg
    .replace(/<sodipodi:namedview\b[^>]*\/>/g, "")
    .replace(/<sodipodi:namedview\b[\s\S]*?<\/sodipodi:namedview>/g, "")
    .replace(/\s(?:inkscape|sodipodi):[\w-]+="[^"]*"/g, "")
    .replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\s(role|aria-labelledby|aria-label)="[^"]*"/g, ""));
  // A namespace declaration nothing in the file uses any more (rdf, cc and dc went with the metadata; inkscape and sodipodi above; svg's alias).
  out = out.replace(/<svg\b[^>]*>/, (tag) => tag.replace(/\sxmlns:(\w+)="[^"]*"/g, (all, ns) => (new RegExp(`[\\s<]${ns}:`).test(out.replace(tag, "")) ? all : "")));
  // A root sized in points with no view box (the PSF's file) draws in CSS pixels: the same box, written as the view box fit.mjs reads.
  out = out.replace(/<svg\b[^>]*>/, (tag) => {
    if (/\sviewBox=/.test(tag)) return tag;
    const size = (name) => {
      const m = new RegExp(`\\s${name}="([\\d.]+)(pt|px)?"`).exec(tag);
      return m ? Number(m[1]) * (m[2] === "pt" ? 96 / 72 : 1) : null;
    };
    const w = size("width"), h = size("height");
    return w && h ? tag.replace(/^<svg/, `<svg viewBox="0 0 ${w} ${h}"`) : tag;
  });
  // The white space an editor leaves inside a tag draws nothing either.
  return out.replace(/<[^>]+>/g, (tag) => tag.replace(/\s+/g, " ").replace(/\s+(\/?>)$/, "$1"));
}

/** react.dev's own logo (src/components/Logo.tsx) as SVG markup: its one `<svg>` element, with React's props written as SVG attributes, the
 *  spread of the caller's props and the 100% sizing dropped (the view box sets the size), and `currentColor` as the colour named. */
export function fromJsx(tsx, color) {
  const svg = tsx.slice(tsx.indexOf("<svg"), tsx.indexOf("</svg>") + "</svg>".length);
  return svg
    .replace(/\s*\{\.\.\.props\}/, "")
    .replace(/\s(width|height)="100%"/g, "")
    .replace(/strokeWidth=/g, "stroke-width=")
    .replace(/currentColor/g, color)
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .replace(/\s+\/>/g, "/>")
    .replace(/\s+>/g, ">");
}

/** One change of a form (the manifest's `forms.<theme>.changes`), applied to the stripped file. */
function apply(svg, change) {
  switch (change.op) {
    // The file's drawing names no fill (it draws in the default black): one fill set on the root, which its paths inherit.
    case "fill":
      return svg.replace(/<svg\b/, `<svg fill="${change.color}"`);
    // Every use of one of the file's colours as another (clean.mjs's swap, any case).
    case "recolour":
      return swap(svg, change.from, change.to);
    // A 1px inside edge on a tile that fills the view box, in the tile's hue moved in lightness (section 5): a rect stroked inside the tile's bounds,
    // drawn after the tile and before the letters, so the letters stay whole. Its width is `px` at the seat's size (`seat`, size-icon-sm).
    case "edge": {
      const [x, y, w, h] = change.tile;
      const width = (change.px * Math.max(w, h)) / change.seat;
      const rect = `<rect x="${x + width / 2}" y="${y + width / 2}" width="${w - width}" height="${h - width}" fill="none" stroke="${change.color}" stroke-width="${width}"/>`;
      const at = svg.indexOf(change.before);
      if (at < 0) throw new Error(`marks: the edge goes before ${change.before}, which the file does not have`);
      return `${svg.slice(0, at)}${rect}${svg.slice(at)}`;
    }
    default:
      throw new Error(`marks: no change "${change.op}"`);
  }
}

/** A language mark's two forms as SVG markup, unfitted: the drawing's file, stripped, with each form's changes. */
export function languageSvgs(mark) {
  const out = {};
  for (const theme of ["light", "dark"]) {
    const form = mark.forms[theme];
    const jsx = form.changes.find((c) => c.op === "jsx");
    let svg = jsx ? fromJsx(read(form.file), jsx.color) : stripEditor(strip(read(form.file)));
    for (const change of form.changes) if (change.op !== "jsx") svg = apply(svg, change);
    out[theme] = svg;
  }
  return out;
}

/** A language mark's two forms, fitted to the recorded view boxes. */
export function languageForms(mark) {
  const svgs = languageSvgs(mark);
  return { light: fit(svgs.light, mark.viewBox.light), dark: fit(svgs.dark, mark.viewBox.dark) };
}
