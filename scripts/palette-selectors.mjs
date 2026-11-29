// The palette selector inventory (cimip-gaps-3 T10, build answer 6, section 6): the structural claim, checked at build with no browser. On a page where
// no element names a palette other than `basalt`, the only palette rules that may match an element are the ones main has: Basalt's own block and the
// chosen word's rules for `basalt`. So every selector a build emits that names `data-palette` or `palette-scope` either requires a named palette other
// than `basalt` (on a compound that has `[data-palette]`, with `:not([data-palette="basalt"]…)` on it, or `[data-palette="<id>"]` with another id,
// outside any `:not()`), or is in the fixed list its build passes. The tokens build, React's build and the skill's build call it on what they write, and
// throw on any other selector and on an empty collection. Nothing here runs at import beyond defining functions.

/**
 * The palette selectors main has, the fixed list (normal form): Basalt's own block, and the chosen word's rules for basalt (the palette choice marks
 * Basalt's own option when the root names basalt or no palette). Each matches on a page with no tint, as it did on main.
 */
export const MAIN_PALETTE_SELECTORS = [
  "[data-palette=basalt]",
  ":root[data-palette=basalt] .basalt-palette-choice [data-value=basalt]",
  ":root:not([data-palette]) .basalt-palette-choice [data-value=basalt]",
  ":root[data-palette=basalt] .basalt-palette-choice [data-slide] [data-value=basalt]",
  ":root:not([data-palette]) .basalt-palette-choice [data-slide] [data-value=basalt]",
];

/** Every selector (each of a rule's comma-separated list) in a stylesheet's text, comments taken out, at-rule preludes skipped. */
export function selectorsOf(css) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out = [];
  const walk = (block) => {
    let i = 0;
    while (i < block.length) {
      const open = block.indexOf("{", i);
      if (open < 0) break;
      const semi = block.indexOf(";", i);
      if (semi >= 0 && semi < open && block.slice(i, semi).trim().startsWith("@")) {
        i = semi + 1;
        continue;
      }
      const prelude = block.slice(i, open).trim();
      let depth = 1;
      let j = open + 1;
      for (; j < block.length && depth > 0; j++) depth += block[j] === "{" ? 1 : block[j] === "}" ? -1 : 0;
      const body = block.slice(open + 1, j - 1);
      if (prelude.startsWith("@")) walk(body);
      else {
        out.push(...splitList(prelude));
        // CSS nesting: a nested rule's selector is read too.
        if (body.includes("{")) walk(body);
      }
      i = j;
    }
  };
  walk(text);
  return out;
}

/** A selector list split at its top-level commas. */
function splitList(text) {
  const parts = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (c === "," && depth === 0) {
      parts.push(text.slice(start, i).trim());
      start = i + 1;
    }
  }
  parts.push(text.slice(start).trim());
  return parts.filter(Boolean);
}

/** A selector in one form: quotes and spaces inside brackets dropped, so `[data-palette="basalt"]` and `[data-palette=basalt]` read alike. */
const normal = (s) => s.replace(/\[\s*([\w-]+)\s*=\s*(["']?)([^\]"']*)\2\s*\]/g, "[$1=$3]").replace(/\s+/g, " ").trim();

/** The compounds of one complex selector (split at combinators outside brackets and parentheses). */
function compounds(selector) {
  const parts = [];
  let depth = 0;
  let cur = "";
  for (const c of selector) {
    if (c === "(" || c === "[") depth++;
    if (c === ")" || c === "]") depth--;
    if (depth === 0 && (c === " " || c === ">" || c === "+" || c === "~")) {
      if (cur.trim()) parts.push(cur.trim());
      cur = "";
      continue;
    }
    cur += c;
  }
  if (cur.trim()) parts.push(cur.trim());
  return parts;
}

/** The pseudo-class arguments of a compound: [name, inner text] for each top-level `:name(…)`. */
function pseudoArgs(compound) {
  const out = [];
  const re = /:([\w-]+)\(/g;
  let m;
  while ((m = re.exec(compound))) {
    let depth = 1;
    let j = m.index + m[0].length;
    for (; j < compound.length && depth > 0; j++) depth += compound[j] === "(" ? 1 : compound[j] === ")" ? -1 : 0;
    out.push([m[1], compound.slice(m.index + m[0].length, j - 1)]);
    re.lastIndex = j;
  }
  return out;
}

/** A compound with every `:not(…)` taken out: what it requires. */
const withoutNot = (compound) => {
  let s = compound;
  for (const [name, inner] of pseudoArgs(compound)) if (name === "not") s = s.replace(`:not(${inner})`, "");
  return s;
};

/** Whether a complex selector requires an element (its subject or an ancestor) that names a palette other than basalt. */
export function requiresTint(selector) {
  return compounds(normal(selector)).some((compound) => {
    const kept = withoutNot(compound);
    // A named palette other than basalt, outside any :not().
    for (const m of kept.matchAll(/\[data-palette=([^\]]*)\]/g)) if (m[1] && m[1] !== "basalt") return true;
    // [data-palette] with basalt excluded on the same compound (directly or inside a :where()/:is() there).
    // The bare attribute on the compound itself, or inside a :where()/:is() whose every argument is one compound holding it (`:where([data-palette])`).
    const onCompound = (inner) => splitList(inner).every((arg) => compounds(arg).length === 1 && /\[data-palette\]/.test(withoutNot(arg)));
    const bare = /\[data-palette\]/.test(kept.replace(/:(where|is)\((?:[^()]|\([^()]*\))*\)/g, "")) || pseudoArgs(kept).some(([name, inner]) => (name === "where" || name === "is") && onCompound(inner));
    const notBasalt = (text) => pseudoArgs(text).some(([name, inner]) => (name === "not" && /\[data-palette=basalt\]/.test(inner)) || ((name === "where" || name === "is") && notBasalt(inner)));
    if (bare && notBasalt(compound)) return true;
    // A :where()/:is() on the compound whose every argument requires one.
    return pseudoArgs(compound).some(([name, inner]) => (name === "where" || name === "is") && splitList(inner).every(requiresTint));
  });
}

/**
 * The faults in one emitted stylesheet: each selector naming data-palette or palette-scope that neither requires a tint nor is allowed. `allowed`
 * holds selectors in the normal form (quotes and spaces dropped). Returns { selectors, faults }.
 */
export function paletteSelectorFaults(css, allowed = []) {
  const ok = new Set(allowed.map(normal));
  // data-palette itself (never data-palette-note or another attribute that begins with it) and the scope classes.
  const selectors = selectorsOf(css).filter((s) => /data-palette(?![\w-])|palette-scope/.test(s));
  const faults = selectors.filter((s) => !ok.has(normal(s)) && !requiresTint(s));
  return { selectors, faults };
}

/** Throws unless `css` holds palette selectors and each requires a tint or is allowed; `where` names the file in the message. */
export function assertPaletteSelectors(css, allowed, where) {
  const { selectors, faults } = paletteSelectorFaults(css, allowed);
  if (!selectors.length) throw new Error(`palette selector inventory (${where}): no selector names data-palette or palette-scope; the inventory would prove nothing`);
  if (faults.length) throw new Error(`palette selector inventory (${where}): ${faults.length} selector${faults.length === 1 ? "" : "s"} can match on a page with no tint and ${faults.length === 1 ? "is" : "are"} not in the fixed list:\n  ${faults.join("\n  ")}`);
  return selectors.length;
}
