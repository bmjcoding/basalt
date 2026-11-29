// Builds the Basalt tokens from the DTCG source in tokens/:
//
//   dist/css/tokens.css   every token as a --basalt-* custom property; light by default,
//                         dark under [data-theme="dark"] / .dark, and with the OS
//                         preference when the page sets neither
//   dist/css/accents.css  the accent classes: one [data-accent] rule per class, in @layer basalt
//   dist/css/shadcn.css   the shadcn/ui variable names, mapped onto Basalt's
//   dist/css/breakpoints.css  the breakpoints as @custom-media rules, for apps that build with PostCSS
//   dist/css/base.css     the opt-in page base (src/base.css, copied as written): the body rule, selected text and the three smoothing rules, in @layer basalt
//   dist/js/tokens.js     resolved values per theme, and the accent classes, for TypeScript and charts
//   dist/js/breakpoints.js the breakpoint numbers alone (the 720, 1024, 480, 340 and 640 of the media and container queries, and the
//                         480 of the short window's height query)
//   dist/js/durations.js   the duration numbers alone, in milliseconds (a confirmation's hold)
//   dist/json/tokens.json resolved values with sRGB hex and OKLCH, for native generators
//   dist/js/palettes.js   the palette definer, verifier and emitter (src/palettes.mjs), with dist/js/palette-base.js: Basalt's resolved
//                         surfaces, washes, plates, inks and status colours as sRGB floats, so it needs no colour library at run time
//                         Basalt ships no palette (the owner on #177, 28 Nov): an app defines its own with definePalette, verified
//   dist/css/palette-base.css  Basalt's own block ([data-palette="basalt"], every hook initial) and the palette choice's first-frame rules for
//                         basalt and for no attribute; the React package appends it to components.css
//
// Style Dictionary parses the DTCG files and resolves references; the transforms and the
// file layout are ours, because Basalt writes colours as OKLCH and themes by selector.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import { formatHex, formatHex8, rgb } from "culori";
import StyleDictionary from "style-dictionary";

const here = path.dirname(fileURLToPath(import.meta.url));
const src = (name) => path.join(here, "tokens", name);
const dist = path.join(here, "dist");
const PREFIX = "basalt";
const THEMES = ["light", "dark"];

const round = (n, digits) => Math.round(n * 10 ** digits) / 10 ** digits;

/** A DTCG colour value as a culori colour. */
export function toColor(value) {
  if (typeof value === "string") throw new Error(`unresolved colour ${value}`);
  if (value.colorSpace !== "oklch") throw new Error(`colour space ${value.colorSpace} is not used by Basalt`);
  const [l, c, h] = value.components;
  return { mode: "oklch", l, c, h, alpha: value.alpha ?? 1 };
}

function cssColor(value) {
  const { l, c, h, alpha } = toColor(value);
  const body = `${round(l, 4)} ${round(c, 4)} ${round(h ?? 0, 2)}`;
  return alpha === 1 ? `oklch(${body})` : `oklch(${body} / ${round(alpha, 4)})`;
}

const unit = (v) => (typeof v === "object" ? `${v.value}${v.unit}` : String(v));

// A letter-spacing step (text.<step>.tracking) is a plain number in the source: DTCG's dimension has only px and rem, and tracking is in em, a size that
// follows the text. The build writes the em, and every output still calls the token a dimension.
const isTracking = (token) => token.path[0] === "text" && token.path.at(-1) === "tracking";

function cssValue(token) {
  const v = token.$value;
  switch (token.$type) {
    case "color":
      return cssColor(v);
    case "dimension":
    case "duration":
      return unit(v);
    case "cubicBezier":
      return `cubic-bezier(${v.join(", ")})`;
    case "fontFamily":
      return v.map((f) => (/\s/.test(f) ? `"${f}"` : f)).join(", ");
    case "fontWeight":
      return String(v);
    case "number":
      return isTracking(token) ? `${v}em` : String(v);
    case "shadow":
      return v
        .map((s) => [s.inset ? "inset" : "", unit(s.offsetX), unit(s.offsetY), unit(s.blur), unit(s.spread), cssColor(s.color)].filter(Boolean).join(" "))
        .join(", ");
    default:
      throw new Error(`no CSS form for $type ${token.$type} (${token.path.join(".")})`);
  }
}

/** color.surface.page -> --basalt-surface-page; space.0-5 -> --basalt-space-0-5 */
export const varName = (tokenPath) => `--${PREFIX}-${(tokenPath[0] === "color" ? tokenPath.slice(1) : tokenPath).join("-")}`;

/** A reference such as {color.neutral.98} as var(--basalt-neutral-98), so the CSS reads like the source. */
function cssReference(token) {
  const original = token.original.$value;
  if (typeof original === "string" && /^\{[^}]+\}$/.test(original)) return `var(${varName(original.slice(1, -1).split("."))})`;
  return null;
}

async function resolve(theme) {
  const sd = new StyleDictionary({
    source: [src("primitives.tokens.json"), src(`theme.${theme}.tokens.json`)],
    usesDtcg: true,
    log: { verbosity: "silent", warnings: "disabled" },
    platforms: { basalt: {} },
  });
  const { allTokens } = await sd.getPlatformTokens("basalt");
  return allTokens;
}

const isThemed = (token) => token.filePath.includes("theme.");

const resolved = Object.fromEntries(await Promise.all(THEMES.map(async (t) => [t, await resolve(t)])));

// The two themes must define exactly the same semantic tokens.
const semanticNames = (t) => resolved[t].filter(isThemed).map((tok) => varName(tok.path)).sort();
const [lightNames, darkNames] = THEMES.map(semanticNames);
const missing = lightNames.filter((n) => !darkNames.includes(n)).concat(darkNames.filter((n) => !lightNames.includes(n)));
if (missing.length) throw new Error(`themes differ: ${missing.join(", ")}`);

// ---- Palette hooks (cimip-gaps-3 T10, DECISIONS 422). A hooked token reads var(--basalt-palette-<token>, <its declaration today>); a token that holds a
// hooked token's value by a primitive reads that token's hook (FOLLOWERS); the plates and the chrome read a derived property with today's literal as the
// fallback; shadow-hairline's second ring reads surface-0's. The fallback is the string the build emitted before, so taking every wrapper off gives the
// sheet before T10 byte for byte (asserted below). The theme sources are not edited.
const { NEUTRAL_HOOKS, STATUS_HOOKS, FOLLOWERS, HAIRLINE, DERIVED_TOKENS, hookName, stripPaletteHooks } = await import(pathToFileURL(path.join(here, "src", "palette-hooks.mjs")).href);
const HOOKED = new Set([...NEUTRAL_HOOKS, ...STATUS_HOOKS].map(([, t]) => t));
const DERIVED = new Set(DERIVED_TOKENS);
const hooked = (theme, name, value) => {
  const bare = name.slice(PREFIX.length + 3);
  if (HOOKED.has(bare) || DERIVED.has(bare)) return `var(${hookName(bare)}, ${value})`;
  const follows = FOLLOWERS[theme][bare];
  if (follows) return `var(${hookName(follows)}, ${value})`;
  if (bare === HAIRLINE.token) {
    const layers = value.split(", ");
    if (layers.length !== 2) throw new Error(`${HAIRLINE.token} is no longer two layers`);
    const parts = layers[HAIRLINE.layer].split(" ");
    const colour = parts.slice(4).join(" ");
    layers[HAIRLINE.layer] = `${parts.slice(0, 4).join(" ")} var(${hookName(HAIRLINE.follows)}, ${colour})`;
    return layers.join(", ");
  }
  return value;
};
const plainDecl = (token, indent = "  ") => `${indent}${varName(token.path)}: ${cssReference(token) ?? cssValue(token)};`;
const decl = (token, indent = "  ", theme = null) => {
  const value = cssReference(token) ?? cssValue(token);
  return `${indent}${varName(token.path)}: ${theme && isThemed(token) ? hooked(theme, varName(token.path), value) : value};`;
};

const primitives = resolved.light.filter((t) => !isThemed(t));
const themedAll = (t) => resolved[t].filter(isThemed);

// An accent class is a theme token at color.accent.<name>, with a value in each theme. It is not a custom property of its own:
// the class rule writes both themes into one light-dark() value, so a theme nested inside an accent root still gets its own.
const isAccent = (token) => token.path[0] === "color" && token.path[1] === "accent";
const themed = (t) => themedAll(t).filter((token) => !isAccent(token));
const accentClasses = themedAll("light").filter(isAccent).map((token) => ({
  name: token.path[2],
  description: token.original.$description,
  light: token.$value,
  dark: resolved.dark.find((d) => d.path.join(".") === token.path.join(".")).$value,
}));

for (const { name } of accentClasses) {
  if (!/^[a-z]+$/.test(name) || name === "none") throw new Error(`accent class "${name}" must be lowercase letters, and "none" is reserved for no accent`);
}

/** What each alias replaces when a person asks for more contrast: the semantic token, and the alias that stands in for it. */
const MORE_CONTRAST = {
  "border-hairline": "line-contrast",
  "border-rim": "line-contrast",
  "border-rim-top": "line-contrast",
  "border-divider": "line-contrast",
  "text-tertiary": "ink-contrast",
  "border-field": "field-contrast",
  // A hovered edge is never fainter than the edge at rest (decision 145): it steps to secondary ink, a colour the theme already has.
  "border-hover": "text-secondary",
  // A diagram's focal table draws its header rule as the other theme's input boundary (DECISIONS 281, 1.18).
  "diagram-focal-rule": "diagram-focal-rule-contrast",
  // A diagram card's arrival rim (DECISIONS 292, 1.12): the rim it replaces is the input boundary's value in the mode, and secondary ink is under 3:1
  // against that, and the same colour as a traced neighbour's rim (border-hover). It steps to primary ink, a colour the theme already has.
  "diagram-hit": "text-primary",
};
for (const [token, alias] of Object.entries(MORE_CONTRAST)) {
  for (const name of [token, alias]) if (!lightNames.includes(`--${PREFIX}-${name}`)) throw new Error(`more contrast: --${PREFIX}-${name} does not exist`);
}
const MORE_CONTRAST_SELECTORS = [":root", '[data-theme="light"]', '[data-theme="dark"]', ".light", ".dark", ':root:not([data-theme="light"]):not(.light)'].join(", ");

const header = "/* Generated by packages/tokens/build.mjs from tokens/*.tokens.json. Do not edit. */\n";
// A follower must stay the value of the token it follows, or wrapping it in that token's hook would change it under a palette.
for (const theme of THEMES) {
  const byName = Object.fromEntries(themedAll(theme).map((t) => [varName(t.path).slice(PREFIX.length + 3), t]));
  const same = (a, b) => JSON.stringify(toColor(a.$value)) === JSON.stringify(toColor(b.$value));
  for (const [follower, followed] of Object.entries(FOLLOWERS[theme])) {
    if (!byName[follower] || !byName[followed]) throw new Error(`palette followers: ${follower} or ${followed} does not exist`);
    if (!same(byName[follower], byName[followed])) throw new Error(`palette followers (${theme}): ${follower} no longer resolves to the value of ${followed}`);
    if (cssReference(byName[follower]) === `var(--${PREFIX}-${followed})`) throw new Error(`palette followers (${theme}): ${follower} is an alias of ${followed} now; take it out of FOLLOWERS`);
  }
  const hair = byName[HAIRLINE.token].$value[HAIRLINE.layer].color;
  if (JSON.stringify(toColor(hair)) !== JSON.stringify(toColor(byName[HAIRLINE.follows].$value))) throw new Error(`palette followers (${theme}): ${HAIRLINE.token}'s second ring is no longer ${HAIRLINE.follows}`);
}

/** The token sheet, its declarations written by `d(token, indent, theme)`. */
const tokenSheet = (d) => [
  header,
  ":root {",
  ...primitives.map((t) => d(t, "  ", null)),
  "}",
  "",
  ':root, [data-theme="light"], .light {',
  "  color-scheme: light;",
  ...themed("light").map((t) => d(t, "  ", "light")),
  "}",
  "",
  '[data-theme="dark"], .dark {',
  "  color-scheme: dark;",
  ...themed("dark").map((t) => d(t, "  ", "dark")),
  "}",
  "",
  "@media (prefers-color-scheme: dark) {",
  '  :root:not([data-theme="light"]):not(.light) {',
  "    color-scheme: dark;",
  ...themed("dark").map((t) => d(t, "    ", "dark")),
  "  }",
  "}",
  "",
  "/* More contrast (decisions 138 and 139, part D). A person who asks for it (prefers-contrast: more) gets three aliases and no new",
  "   colour: lines (the hairline, the divider, the rim and the pill's hairline) are drawn in the input boundary's value, and tertiary ink,",
  "   a hovered edge (decision 145) and a field's boundary as secondary, and a diagram card's arrival rim as primary (DECISIONS 292). The same declarations are made on every selector that sets a theme, after all of",
  "   them and at the system-dark rule's own specificity, so they win in both themes and under a theme chosen with data-theme. A var()",
  "   is substituted where it is declared, so each alias reads the theme of the element it is on. */",
  "@media (prefers-contrast: more) {",
  `  ${MORE_CONTRAST_SELECTORS} {`,
  ...Object.entries(MORE_CONTRAST).map(([token, alias]) => `    ${varName(["color", token])}: var(${varName(["color", alias])});`),
  `    ${varName(["shadow", "hairline"])}: 0px 0px 0px 1px var(${varName(["color", "line-contrast"])}), 0px 0px 0px 1px var(${varName(["color", "surface-0"])});`,
  "  }",
  "}",
  "",
  "/* Reduced motion: no movement; state changes become short fades. Components remove their",
  "   transforms under the same query. */",
  "@media (prefers-reduced-motion: reduce) {",
  "  :root {",
  `    ${varName(["duration", "base"])}: 100ms;`,
  `    ${varName(["duration", "slow"])}: 100ms;`,
  `    ${varName(["duration", "slower"])}: 100ms;`,
  `    ${varName(["duration", "figure"])}: 100ms;`,
  `    ${varName(["duration", "stagger"])}: 0ms;`,
  "  }",
  "}",
  "",
  "/* Print (DECISIONS 306, 1.7): the light set, whatever theme the screen shows, on the root and on every selector that sets a theme, last, so",
  "   it wins over each of them. Generated from the light tokens, so it cannot drift. --_dkm is the diagram marks' theme switch (components.css),",
  "   set to the light form. An app that prints dark on purpose overrides this with its own CSS. */",
  "@media print {",
  `  ${MORE_CONTRAST_SELECTORS} {`,
  "    color-scheme: light;",
  "    --_dkm: initial;",
  ...themed("light").map((t) => d(t, "    ", "light")),
  "  }",
  "}",
  "",
].join("\n");
const css = tokenSheet(decl);
// The default-pixel proof's build-time half (section 12.1): every wrapper taken off gives the sheet before T10, byte for byte.
if (stripPaletteHooks(css) !== tokenSheet(plainDecl)) throw new Error("tokens.css: taking the palette hooks off does not give the sheet without them");

// shadcn/ui's variable names, so its components and blocks pick up Basalt unchanged.
const SHADCN = {
  background: "surface-page", foreground: "text-primary",
  card: "surface-raised", "card-foreground": "text-primary",
  popover: "surface-overlay", "popover-foreground": "text-primary",
  primary: "action-primary", "primary-foreground": "action-primary-text",
  secondary: "surface-raised", "secondary-foreground": "text-primary",
  muted: "surface-sunken", "muted-foreground": "text-secondary",
  accent: "state-hover", "accent-foreground": "text-primary",
  destructive: "status-danger",
  border: "border-hairline", input: "border-input", ring: "border-focus",
  radius: "radius-md",
};
for (const target of Object.values(SHADCN)) {
  if (!lightNames.includes(`--${PREFIX}-${target}`) && !primitives.some((t) => varName(t.path) === `--${PREFIX}-${target}`)) throw new Error(`shadcn alias target --${PREFIX}-${target} does not exist`);
}
// A var() is substituted where it is declared, so the aliases are declared again on every selector that sets a theme: a theme nested
// below the root then resolves them against its own tokens. At the root the output is the same as before.
// A tinted palette scope too (cimip-gaps-3 T10; build answer 6: never a basalt element or an empty attribute): it restates the tokens in its own
// palette, so the aliases are declared again there.
const shadcn = [header, "/* Load after tokens.css. */", ':root, [data-theme="light"], [data-theme="dark"], .light, .dark, [data-palette]:where(:not([data-palette="basalt"], [data-palette=""])) {', ...Object.entries(SHADCN).map(([k, v]) => `  --${k}: var(--${PREFIX}-${v});`), "}", ""].join("\n");

// The accent classes. A product sets one with data-accent on its root, or none; the rule writes --basalt-accent-ink as a light-dark()
// pair, so each element picks its own theme's value and a nested theme root needs no restating. Behind @supports, a browser without
// light-dark() never defines the variable and the reader's fallback gives the ink dot. "none" and any unknown name reset it
// (initial is the guaranteed-invalid value, so var(--basalt-accent-ink, <ink>) falls back to the ink). The property stays unregistered.
const ACCENT_VAR = `--${PREFIX}-accent-ink`;
// The confirmation mute (DECISIONS 468, question 4): an accent class nearer the confirmation ink than danger is to warning, in either theme (the accent
// tests' own bar, measured the same way: ΔEok in OKLab on the serialized 8-bit hex), would put one blue on a screen with two meanings. Its rule also
// writes --basalt-confirm-mute: currentColor, first in the confirmation's chain, so the check keeps its own ink in that product whatever its palette
// says. A class far enough off writes initial, and so do none and unknown names, so a nested root that is not that class shows the confirmation again.
const CONFIRM_MUTE = `--${PREFIX}-confirm-mute`;
const hexOf = (value) => rgb(formatHex(toColor(value)));
const oklabOf = (c) => {
  const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const [r, g, b] = [c.r, c.g, c.b].map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
const deltaEok = (a, b) => {
  const [x, y] = [oklabOf(hexOf(a)), oklabOf(hexOf(b))];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
const themedValue = (theme, dotted) => {
  const token = themedAll(theme).find((t) => t.path.join(".") === dotted);
  if (!token) throw new Error(`no ${theme} token ${dotted}`);
  return token.$value;
};
const mutesConfirm = (c) => THEMES.some((theme) => deltaEok(theme === "light" ? c.light : c.dark, themedValue(theme, "color.confirm.glyph")) < deltaEok(themedValue(theme, "color.status.danger"), themedValue(theme, "color.status.warning")));
const known = accentClasses.map((c) => `:not([data-accent="${c.name}"])`).join("");
const accents = [
  header,
  `/* Load with the components. One accent class a product, or none; ${ACCENT_VAR} is read only by Badge's accent tone. ${CONFIRM_MUTE} is currentColor on a class`,
  `   too near the confirmation ink (DECISIONS 468), so a finished action's check keeps its own ink there, and initial everywhere else. */`,
  "@layer basalt {",
  "  @supports (color: light-dark(white, black)) {",
  ...accentClasses.map((c) => `    [data-accent="${c.name}"] { ${ACCENT_VAR}: light-dark(${cssColor(c.light)}, ${cssColor(c.dark)}); }`),
  "  }",
  ...accentClasses.map((c) => `  [data-accent="${c.name}"] { ${CONFIRM_MUTE}: ${mutesConfirm(c) ? "currentColor" : "initial"}; }`),
  `  [data-accent="none"], [data-accent]${known} { ${ACCENT_VAR}: initial; ${CONFIRM_MUTE}: initial; }`,
  "}",
  "",
].join("\n");

// Resolved values, for JavaScript and for native generators.
const entry = (token) => {
  if (token.$type === "color") {
    const c = toColor(token.$value);
    return { type: "color", oklch: cssColor(token.$value), hex: c.alpha === 1 ? formatHex(c) : formatHex8(c) };
  }
  return { type: isTracking(token) ? "dimension" : token.$type, css: cssValue(token) };
};
const json = {
  primitives: Object.fromEntries(primitives.map((t) => [varName(t.path).slice(PREFIX.length + 3), entry(t)])),
  ...Object.fromEntries(THEMES.map((th) => [th, Object.fromEntries(themedAll(th).map((t) => [varName(t.path).slice(PREFIX.length + 3), entry(t)]))])),
};

const write = (rel, text) => {
  const file = path.join(dist, rel);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};
write("css/tokens.css", css);
write("css/shadcn.css", shadcn);

// The breakpoints. A media query cannot read a custom property, so CSS writes the number (range syntax, with a lint exception that
// names the token); apps that build with PostCSS can use these named queries from the same source instead, and a script reads the numbers.
// The key is the token's name after `size-breakpoint-`, in camelCase: `container-sm` is `containerSm`.
const BREAKPOINTS = ["md", "lg", "container", "container-sm", "container-lg", "short"];
const breakpointKey = (name) => name.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
const breakpointPx = Object.fromEntries(BREAKPOINTS.map((name) => {
  const token = primitives.find((t) => t.path.join(".") === `size.breakpoint-${name}`);
  if (!token || token.$value.unit !== "px") throw new Error(`size-breakpoint-${name} must be a px token`);
  return [breakpointKey(name), token.$value.value];
}));
// The durations, in milliseconds, for a script that holds a timer (a confirmation's hold) so it never carries the number. Every
// `duration` token with a name of its own (the loops are groups) is here; a duration must be in ms for the number to be a count of them.
const durationMs = Object.fromEntries(primitives.filter((t) => t.path[0] === "duration" && t.path.length === 2).map((t) => {
  if (t.$value.unit !== "ms") throw new Error(`duration-${t.path[1]} must be a ms token`);
  return [t.path[1], t.$value.value];
}));
const breakpointsCss = [
  header,
  "/* Named media queries for apps that build with PostCSS (postcss-custom-media). Basalt's own CSS writes range syntax directly. */",
  `@custom-media --${PREFIX}-phone (width < ${breakpointPx.md}px);`,
  `@custom-media --${PREFIX}-md (width >= ${breakpointPx.md}px);`,
  `@custom-media --${PREFIX}-lg (width >= ${breakpointPx.lg}px);`,
  `@custom-media --${PREFIX}-rail (${breakpointPx.md}px <= width < ${breakpointPx.lg}px);`,
  `@custom-media --${PREFIX}-short (height < ${breakpointPx.short}px);`,
  "",
].join("\n");
write("css/breakpoints.css", breakpointsCss);
write("css/accents.css", accents);
write("css/base.css", fs.readFileSync(path.join(here, "src", "base.css"), "utf8"));
write("json/tokens.json", JSON.stringify(json, null, 2) + "\n");
const accentsJson = Object.fromEntries(accentClasses.map((c) => [c.name, { light: entry({ $type: "color", $value: c.light }), dark: entry({ $type: "color", $value: c.dark }) }]));
write("js/tokens.js", `${header}export const tokens = ${JSON.stringify(json, null, 2)};\nexport const accents = ${JSON.stringify(accentsJson, null, 2)};\n/** The breakpoints in CSS pixels, so a script never carries the number: matchMedia(\`(width >= \${breakpoint.md}px)\`). */\nexport const breakpoint = ${JSON.stringify(breakpointPx, null, 2)};\n/** The durations in milliseconds, so a script that holds a timer never carries the number: setTimeout(done, duration.confirm). */\nexport const duration = ${JSON.stringify(durationMs, null, 2)};\nexport default tokens;\n`);
// The breakpoints alone, so a component or a page script can import them without the whole token table.
write("js/breakpoints.js", `${header}/** The breakpoints in CSS pixels, so a script never carries the number: matchMedia(\`(width >= \${breakpoint.md}px)\`). */\nexport const breakpoint = ${JSON.stringify(breakpointPx, null, 2)};\n`);
// The durations alone, for the same reason.
// Each also as a constant of its own (`durationConfirm`), so a bundler that keeps one drops the rest: a property of an object is not known to be free of side effects.
const durationConst = (name) => `duration${name[0].toUpperCase()}${name.slice(1)}`;
write("js/durations.js", `${header}${Object.entries(durationMs).map(([n, ms]) => `/** The \`duration-${n}\` token in milliseconds. */\nexport const ${durationConst(n)} = ${ms};`).join("\n")}\n/** The durations in milliseconds, so a script that holds a timer never carries the number: setTimeout(done, duration.confirm). */\nexport const duration = { ${Object.keys(durationMs).map((n) => `${JSON.stringify(n)}: ${durationConst(n)}`).join(", ")} };\n`);
write("js/durations.d.ts", `${header}${Object.entries(durationMs).map(([n, ms]) => `export declare const ${durationConst(n)}: ${ms};`).join("\n")}\nexport declare const duration: { ${Object.entries(durationMs).map(([n, ms]) => `readonly ${n}: ${ms}`).join("; ")} };\n`);
write("js/breakpoints.d.ts", `${header}export declare const breakpoint: { ${Object.entries(breakpointPx).map(([n, px]) => `readonly ${n}: ${px}`).join("; ")} };\n`);
write(
  "js/tokens.d.ts",
  `${header}export interface ColorToken { type: "color"; oklch: string; hex: string }\nexport interface ValueToken<Type extends string = string> { type: Type; css: string }\nexport type AccentClass = ${accentClasses.map((c) => JSON.stringify(c.name)).join(" | ")};\nexport interface AccentColors { light: ColorToken; dark: ColorToken }\nexport declare const accents: Record<AccentClass, AccentColors>;\nexport declare const breakpoint: { ${Object.entries(breakpointPx).map(([n, px]) => `readonly ${n}: ${px}`).join("; ")} };\nexport declare const duration: { ${Object.entries(durationMs).map(([n, ms]) => `readonly ${n}: ${ms}`).join("; ")} };\nexport declare const tokens: {\n${Object.entries(json).map(([scope, entries]) => `  ${scope}: {\n${Object.entries(entries).map(([name, value]) => `    ${JSON.stringify(name)}: ${value.type === "color" ? "ColorToken" : `ValueToken<${JSON.stringify(value.type)}>`};`).join("\n")}\n  };`).join("\n")}\n};\nexport default tokens;\n`,
);
// ---- Palettes (cimip-gaps-3 T9, DECISIONS 403; T10, DECISIONS 422). The verifier measures on Basalt's own resolved colours, written here as sRGB
// floats so the module needs no colour library at run time (culori stays a dev dependency), and resolves a palette's effective colours through the
// same alias graph the token sheet has, written here from the sources, so the verifier's graph is the sheet's. Every name the pair table reads is in
// it, with each step of its alias chain. The pill is surface-top in light and, in dark, the selected wash's 9% of neutral-100 over it, mixed in sRGB.
const { contrastRows, PAIR_THEMES } = await import(pathToFileURL(path.join(here, "src", "contrast-pairs.mjs")).href);
const floats = (value) => {
  const c = rgb(toColor(value));
  return [c.r, c.g, c.b, c.alpha ?? 1].map((n) => Math.round(n * 1e9) / 1e9);
};
const bare = (token) => varName(token.path).slice(PREFIX.length + 3);
const colourTokens = Object.fromEntries(THEMES.map((theme) => [theme, Object.fromEntries(resolved[theme].filter((t) => t.$type === "color").map((t) => [bare(t), t]))]));
const accentNames = accentClasses.map((c) => c.name);
const SPECIAL = /^(white|black|pill|on-ink|on-ink-quiet|primary-fill|primary-fill-hover|primary-fill-press|primary-band|secondary-hover|secondary-press|ghost-ink)$/;
const wanted = new Set([...HOOKED, ...DERIVED, ...Object.keys(FOLLOWERS.light), ...Object.keys(FOLLOWERS.dark), "surface-page", "surface-raised", "surface-overlay", "surface-top", "surface-well-2", "surface-well-3",
  "state-hover", "state-selected", "selection-fill", "selection-fill-inverse", "neutral-100", "neutral-0", "border-input", "border-focus", "border-field", "border-hairline"]);
for (const [token, alias] of Object.entries(MORE_CONTRAST)) wanted.add(token).add(alias);
for (const theme of PAIR_THEMES) {
  for (const row of contrastRows()) {
    const stacks = [];
    const add = (pair) => pair && stacks.push(pair.fg, pair.bg, ...(pair.alt ? [pair.alt.fg, pair.alt.bg] : []));
    if (row.kind === "floor") for (const pair of row.pairs(theme, { accentClasses: accentNames })) add(pair);
    if (row.kind === "step") for (const step of row.steps(theme)) { add(step.num); add(step.den); }
    if (row.kind === "order") for (const seq of row.seqs(theme)) for (const pair of seq.pairs) add(pair);
    if (row.kind === "equal") for (const eq of row.equals(theme)) stacks.push(eq.a, eq.b);
    for (const layer of stacks.flat()) {
      const name = layer.split("@")[0];
      if (!SPECIAL.test(name) && !name.startsWith("hook:")) wanted.add(name);
    }
  }
}
const paletteBase = { amount: Number(primitives.find((t) => t.path.join(".") === "opacity.amount").$value), chromeAlpha: {} };
const paletteGraph = {};
const paletteSeeds = {};
const selectionBands = {};
for (const theme of THEMES) {
  const colors = {};
  const graph = {};
  const queue = [...wanted];
  while (queue.length) {
    const name = queue.shift();
    if (colors[name]) continue;
    const token = colourTokens[theme][name];
    if (!token) throw new Error(`palette base (${theme}): no colour token ${name}`);
    colors[name] = floats(token.$value);
    const ref = cssReference(token);
    if (ref) {
      const target = ref.slice(`var(--${PREFIX}-`.length, -1);
      graph[name] = target;
      queue.push(target);
    }
  }
  colors.pill = theme === "light" ? colors["surface-top"] : colors["surface-top"].map((v, i) => (i === 3 ? 1 : Math.round((0.09 * 1 + 0.91 * v) * 1e9) / 1e9));
  // The status colours as they are serialized (8-bit hex), for the status distance, as the accent classes' guard measures them.
  colors.statusHex = Object.fromEntries(["status-danger", "status-warning", "status-success"].map((n) => [n, colors[n].map((v, i) => (i === 3 ? v : Math.round(v * 255) / 255))]));
  paletteBase[theme] = colors;
  paletteGraph[theme] = graph;
  paletteBase.chromeAlpha[theme] = toColor(colourTokens[theme]["surface-chrome"].$value).alpha;
  // The OKLCH of every hooked token's Basalt value, the derivation's seeds (the status colours from their primitives).
  paletteSeeds[theme] = Object.fromEntries([...HOOKED].map((name) => {
    const { l, c, h } = toColor(colourTokens[theme][name].$value);
    return [name, [l, c, h ?? 0]];
  }));
  // Which primitive each selection band is, for the palette's primary band property.
  selectionBands[theme] = { ordinary: graph["selection-fill"], inverse: graph["selection-fill-inverse"] };
}

// The scope rule (section 2.3): on a [data-palette] element that is not a theme element, every hooked token, the plates and the chrome, and every
// token that follows one, restated as light-dark(<the light block's declaration>, <the dark block's declaration>), or as the one declaration when the
// two are the same text; shadow-hairline layer by layer. Then the more-contrast aliases that read one, the same way. Computed from the token graph.
const lightDecls = Object.fromEntries(themed("light").map((t) => [bare(t), decl(t, "", "light").replace(/^[^:]+: /, "").replace(/;$/, "")]));
const darkDecls = Object.fromEntries(themed("dark").map((t) => [bare(t), decl(t, "", "dark").replace(/^[^:]+: /, "").replace(/;$/, "")]));
const closure = new Set([...HOOKED, ...DERIVED, ...Object.keys(FOLLOWERS.light), ...Object.keys(FOLLOWERS.dark), HAIRLINE.token]);
const readsClosure = (value) => [...value.matchAll(/var\(--basalt-([\w-]+)/g)].some((m) => closure.has(m[1]) || m[1].startsWith("palette-"));
for (let grew = true; grew; ) {
  grew = false;
  for (const name of Object.keys(lightDecls)) {
    if (closure.has(name)) continue;
    if (readsClosure(lightDecls[name]) || readsClosure(darkDecls[name])) {
      closure.add(name);
      grew = true;
    }
  }
}
/** A list split at its top-level commas (a shadow's layers). */
const splitTop = (value) => {
  const out = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "(") depth++;
    else if (value[i] === ")") depth--;
    else if (value[i] === "," && depth === 0) {
      out.push(value.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(value.slice(start).trim());
  return out;
};
const scopeValue = (name) => {
  const [l, d] = [lightDecls[name], darkDecls[name]];
  if (l === d) return l;
  if (name.startsWith("shadow-")) {
    const [ll, dl] = [splitTop(l), splitTop(d)];
    if (ll.length !== dl.length) throw new Error(`scope rule: ${name}'s layers differ between the themes`);
    return ll.map((layer, i) => {
      const [lp, dp] = [layer.split(" "), dl[i].split(" ")];
      if (lp.slice(0, 4).join(" ") !== dp.slice(0, 4).join(" ")) throw new Error(`scope rule: ${name}'s geometry differs between the themes`);
      const [lc, dc] = [lp.slice(4).join(" "), dp.slice(4).join(" ")];
      return `${lp.slice(0, 4).join(" ")} ${lc === dc ? lc : `light-dark(${lc}, ${dc})`}`;
    }).join(", ");
  }
  if (colourTokens.light[name]?.$type !== "color") throw new Error(`scope rule: ${name} differs between the themes and is not a colour`);
  // A token that reads the same hook in both themes takes it once, round the pair of its fallbacks: the same value, shorter.
  const hook = /^var\((--basalt-palette-[\w-]+), (.*)\)$/;
  const [lh, dh] = [hook.exec(l), hook.exec(d)];
  if (lh && dh && lh[1] === dh[1]) return `var(${lh[1]}, ${lh[2] === dh[2] ? lh[2] : `light-dark(${lh[2]}, ${dh[2]})`})`;
  return `light-dark(${l}, ${d})`;
};
const scopeRule = Object.keys(lightDecls).filter((name) => closure.has(name)).map((name) => [`--${PREFIX}-${name}`, scopeValue(name)]);
const scopeMore = [
  ...Object.entries(MORE_CONTRAST).filter(([token, alias]) => closure.has(token) || closure.has(alias)).map(([token, alias]) => [varName(["color", token]), `var(${varName(["color", alias])})`]),
  [varName(["shadow", "hairline"]), `0px 0px 0px 1px var(${varName(["color", "line-contrast"])}), 0px 0px 0px 1px var(${varName(["color", "surface-0"])})`],
];
write("js/palette-base.js", `${header}/** Basalt's resolved colours, as sRGB floats [r, g, b, alpha], for the palette verifier: every leaf the pair table reaches through its alias chain. */
export const leaves = ${JSON.stringify({ ...paletteBase, ...Object.fromEntries(THEMES.map((theme) => [theme, Object.fromEntries(Object.entries(paletteBase[theme]).filter(([name]) => !paletteGraph[theme][name]))])) })};

/** The alias graph per theme: a token that is \`var(--basalt-<target>)\` in the sheet, by name. */
export const graph = ${JSON.stringify(paletteGraph)};
/** What each alias replaces under more contrast. */
export const moreContrast = ${JSON.stringify(MORE_CONTRAST)};
/** The OKLCH [L, C, h] of every hooked token's Basalt value: the derivation's seeds. */
export const seeds = ${JSON.stringify(paletteSeeds)};
/** The primitive each selection band is, per theme. */
export const selectionBands = ${JSON.stringify(selectionBands)};
/** The accent classes Basalt ships. */
export const accentClasses = ${JSON.stringify(accentNames)};
/** The scope rule's declarations, and its more-contrast twin's (section 2.3): read only by basaltPaletteCss. */
export const scope = ${JSON.stringify({ rule: scopeRule, more: scopeMore })};
/** The action ink as the scope rule restates it: the fallback of a palette's on-ink. */
export const onInkFallback = ${JSON.stringify(scopeRule.find(([prop]) => prop === "--basalt-action-primary-text")[1])};
/** Secondary ink as the scope rule restates it: a palette's count pill edge on a Secondary's hover fill (T10 build answer 4). */
export const secondaryInkPair = ${JSON.stringify(scopeRule.find(([prop]) => prop === "--basalt-text-secondary")[1])};
/** Every name, aliases included (the alias's own floats are its target's): for tests and readers that index the table by name. Pure, so a bundle that does not read it drops it. */
export const base = /* @__PURE__ */ expandBase();
function expandBase() {
  const out = { ...leaves };
  for (const theme of ["light", "dark"]) {
    const colors = { ...leaves[theme] };
    for (const name of Object.keys(graph[theme])) {
      let at = name;
      while (!leaves[theme][at] && graph[theme][at]) at = graph[theme][at];
      if (leaves[theme][at]) colors[name] = leaves[theme][at];
    }
    out[theme] = colors;
  }
  return out;
}
`);
for (const name of ["palette-hooks.mjs", "contrast-pairs.mjs", "contrast-pairs-from.mjs", "derive.mjs", "color.mjs", "message-tint.mjs", "message-tint-style.mjs"]) write(`js/${name.replace(/\.mjs$/, ".js")}`, `${header.replace("tokens/*.tokens.json", `src/${name}`)}${fs.readFileSync(path.join(here, "src", name), "utf8")}`);
write("js/palettes.js", `${header.replace("tokens/*.tokens.json", "src/palettes.mjs")}${fs.readFileSync(path.join(here, "src", "palettes.mjs"), "utf8")}`);
write("js/palettes.d.ts", fs.readFileSync(path.join(here, "src", "palettes.d.ts"), "utf8"));
for (const name of ["message-tint.d.ts", "message-tint-style.d.ts"]) write(`js/${name}`, fs.readFileSync(path.join(here, "src", name), "utf8"));
// The message tint (chat round, PR 4): every preset derives and passes its pair table in both themes, uncorrected where the decision pinned it, and stands
// at T9's status distance from danger, warning and success; a preset that does not stops the build (the decision's section 2.9).
{
  const tint = await import(pathToFileURL(path.join(dist, "js", "message-tint.js")).href);
  for (const preset of tint.messageTintPresets()) {
    const result = tint.messageTint({ preset: preset.id });
    if (!result.ok) throw new Error(`the message tint's ${preset.name} fails:\n${result.failures.map((p) => `  ${p.theme}: ${p.subject} on ${p.on} ${p.ratio.toFixed(3)}:1 (floor ${p.floor})`).join("\n")}`);
    if (result.advisories.length) throw new Error(`the message tint's ${preset.name} is within the status distance:\n${result.advisories.map((a) => `  ${a.theme}: ${a.status} ${a.distance.toFixed(3)} (floor ${a.floor.toFixed(3)})`).join("\n")}`);
    for (const c of result.corrected) console.log(`message tint: ${preset.name} corrected in ${c.theme}, ${c.direction} (${c.from.hex} to ${c.to.hex}): ${c.pairs.map((p) => `${p.subject} on ${p.on} ${p.chosen.toFixed(2)} to ${p.shown.toFixed(2)}`).join("; ")}`);
    if (result.reported.length) console.log(`message tint: ${preset.name}, the filled band's 1.5:1 from its ground, reported and not gated until the decider rules: ${Math.min(...result.reported.map((p) => p.ratio)).toFixed(2)}:1 to ${Math.max(...result.reported.map((p) => p.ratio)).toFixed(2)}:1 on ${result.reported.length} grounds`);
  }
}
const palettesKit = await import(pathToFileURL(path.join(dist, "js", "palettes.js")).href);
// Basalt ships no palette (the owner on #177, 28 Nov): Beryl is an example for the tests, the proof and the review round (test/palettes/beryl.mjs, beside
// Ochre), verified here as Basalt's own (the status distance a failure, as the decision measured it) and written into the Swift test targets as an app
// writes a palette. Nothing of it is in dist.
const beryl = (await import(pathToFileURL(path.join(here, "test", "palettes", "beryl.mjs")).href)).default;
// The pair table on Basalt's own base, then on every example palette (section 4): a gate the test pause does not stop. The rows that gate a named
// palette only are printed for Basalt under the known defect's heading.
{
  const own = palettesKit.verifyBasalt();
  if (!own.ok) throw new Error(`the pair table fails on Basalt's own base:\n${own.failures.map((p) => `  ${palettesKit.describePair(p)}`).join("\n")}`);
  const short = own.reported.filter((p) => p.ratio < p.floor);
  if (short.length) {
    console.log(`basalt tokens: known defect, logged for the lead (T9's note, DECISIONS 422 section 17): a primary Button's count and note in today's inks on Basalt's own action fills (a gate on a named palette only):`);
    for (const p of short.filter((p) => p.mode === "rest")) console.log(`  ${p.theme}: ${p.subject} on ${p.on} ${p.ratio.toFixed(3)}:1`);
  }
}
palettesKit.assertPalette(beryl, { own: true });
palettesKit.assertPalette((await import(pathToFileURL(path.join(here, "test", "palettes", "ochre.mjs")).href)).default);
// The derivation's examples (blue haze, the strong blue, a warm tint, haze with an accent): each derived, corrected, and passing, or the build stops.
{
  const derived = await import(pathToFileURL(path.join(here, "test", "palettes", "derived.mjs")).href);
  for (const input of derived.default) {
    const result = palettesKit.derivePalette(input);
    if (!result.ok) throw new Error(`derivePalette(${JSON.stringify(input)}) fails:\n${result.failures.map((p) => `  ${palettesKit.describePair(p)}`).join("\n")}`);
  }
  if (palettesKit.derivePalette(derived.refused).ok) throw new Error("the refused example passes: a pale pinned underline must fail");
}
const paletteBaseCss = `${header.replace("tokens/*.tokens.json", "src/palettes.mjs")}/* Basalt's own palette block (every hook initial, so basalt inside a palette with no neutral group is Basalt) and the palette choice's chosen word in the first frame for basalt and for a root with no attribute. */\n${palettesKit.basaltPaletteCss()}@layer basalt {\n${palettesKit.chosenWordCss("basalt")}\n}\n`;
write("css/palette-base.css", paletteBaseCss);
// The palette selector inventory (cimip-gaps-3 T10, build answer 6): every selector the tokens package emits that names data-palette requires a palette
// other than basalt, or is one main has (Basalt's own block, the chosen word for basalt); the build throws otherwise, and on none at all.
{
  const { assertPaletteSelectors, MAIN_PALETTE_SELECTORS } = await import("../../scripts/palette-selectors.mjs");
  console.log(`palette selector inventory: ${assertPaletteSelectors(`${css}\n${shadcn}\n${paletteBaseCss}`, MAIN_PALETTE_SELECTORS, "the tokens package's CSS")} selectors, each requiring a tint or main's own`);
}

// ---- Swift: the tokens for the Apple apps, committed so SwiftPM can consume the repository.

const camel = (s) => s.replace(/-([a-z0-9])/g, (_, c) => c.toUpperCase());
const num = (n) => {
  const r = Math.round(n * 1e6) / 1e6;
  return Number.isInteger(r) ? `${r}` : `${r}`;
};
const swiftRGBA = (value) => {
  const c = rgb(toColor(value));
  return `RGBA(red: ${num(c.r)}, green: ${num(c.g)}, blue: ${num(c.b)}, alpha: ${num(c.alpha ?? 1)})`;
};
/** A length in Swift points. A rem is resolved at 16 points to the rem, the same 16px the web's root size starts from. */
const REM = 16;
const isRem = (token) => token.$value.unit === "rem";
const px = (token) => (isRem(token) ? token.$value.value * REM : token.$value.value);
const doc = (token, indent) => {
  const d = token.original.$description;
  const rem = isRem(token) ? `Written ${token.$value.value}rem; resolved here at ${REM} points to the rem (${px(token)}).` : "";
  return d || rem ? `${indent}/// ${[d, rem].filter(Boolean).join(" ")}\n` : "";
};
const byPrefix = (prefix) => primitives.filter((t) => t.path[0] === prefix);
const swiftColors = themed("light")
  .filter((t) => t.$type === "color")
  .map((t) => {
    const dark = resolved.dark.find((d) => d.path.join(".") === t.path.join("."));
    return `${doc(t, "    ")}    public static let ${camel(t.path.slice(1).join("-"))} = ThemedColor(\n      light: ${swiftRGBA(t.$value)},\n      dark: ${swiftRGBA(dark.$value)}\n    )`;
  });
const ident = (k) => (/^\d/.test(k) ? `s${k.replace("-", "_")}` : camel(k));
const textSteps = [...new Set(byPrefix("text").map((t) => t.path[1]))];
const stepName = (k) => ({ "2xs": "xs2", "2xl": "xl2", "3xl": "xl3", "4xl": "xl4", "5xl": "xl5", "6xl": "xl6", "7xl": "xl7" })[k] ?? camel(k);
/**
 * The resolver (cimip-gaps-3 T10, section 9): a token's colour under a palette and a contrast setting, following the chain the CSS follows, written from
 * the same alias graph, so it cannot drift from the web's. Per theme: a hooked token or plate is the palette's value or its own declaration; a follower
 * reads the hook of the token it equals; an alias follows its target; under Increase Contrast the more-contrast aliases come first.
 */
function swiftResolver() {
  const tokensOf = themed("light").filter((t) => t.$type === "color");
  const names = tokensOf.map((t) => bare(t));
  const inEnum = new Set(names);
  const prop = (token) => camel(token);
  const hookProp = new Map([...[...HOOKED].map((t) => [t, camel(t)]), ...["plate-0", "plate-1", "plate-2", "plate-3"].map((t) => [t, camel(t)])]);
  for (const name of hookProp.values()) if (!palettesKit.SWIFT_TOKEN_NAMES.includes(name)) throw new Error(`swift resolver: no palette property ${name}`);
  const side = (theme) => names.map((name) => {
    const token = colourTokens[theme][name];
    const ref = cssReference(token);
    const target = ref ? ref.slice(`var(--${PREFIX}-`.length, -1) : null;
    const own = target && inEnum.has(target) ? `side(.${prop(target)}, dark: ${theme === "dark"}, increased: increased)` : `Colors.${prop(name)}.${theme}`;
    const follows = FOLLOWERS[theme][name];
    const hook = hookProp.get(name) ?? (follows ? hookProp.get(follows) : undefined);
    return `      case .${prop(name)}: return ${hook ? `${hook}?.${theme} ?? ${own}` : own}`;
  });
  const more = Object.entries(MORE_CONTRAST).map(([token, alias]) => `        case .${prop(token)}: return side(.${prop(alias)}, dark: dark, increased: true)`);
  return `    /// Every colour token Basalt's views paint, for \`color(_:increased:)\`.
    public enum Token: String, Sendable, CaseIterable {
${names.map((n) => `      case ${prop(n)} = ${JSON.stringify(n)}`).join("\n")}
    }

    /// The token's colour under this palette (cimip-gaps-3 T10), following the alias chain the CSS follows; with \`increased\` (Increase Contrast) the
    /// more-contrast aliases first. Under \`Palettes.basalt\` it is Basalt's own token. Generated from the same graph as the web's token sheet.
    public func color(_ token: Token, increased: Bool = false) -> ThemedColor {
      ThemedColor(light: side(token, dark: false, increased: increased), dark: side(token, dark: true, increased: increased))
    }

    func side(_ token: Token, dark: Bool, increased: Bool) -> RGBA {
      if increased {
        switch token {
${more.join("\n")}
        default: break
        }
      }
      return dark ? darkSide(token, increased: increased) : lightSide(token, increased: increased)
    }

    private func lightSide(_ token: Token, increased: Bool) -> RGBA {
      switch token {
${side("light").join("\n")}
      }
    }

    private func darkSide(_ token: Token, increased: Bool) -> RGBA {
      switch token {
${side("dark").join("\n")}
      }
    }`;
}

const swift = `// Generated by packages/tokens/build.mjs from tokens/*.tokens.json. Do not edit.

import Foundation

/// Basalt's design tokens. Colours follow the light and dark themes; every other value is in
/// points (sizes), seconds (durations) or em (tracking).
public enum Basalt {}

extension Basalt {
  /// An sRGB colour. Every Basalt colour is inside sRGB, so it looks the same on every display.
  public struct RGBA: Sendable, Equatable {
    public let red: Double
    public let green: Double
    public let blue: Double
    public let alpha: Double

    public init(red: Double, green: Double, blue: Double, alpha: Double) {
      self.red = red
      self.green = green
      self.blue = blue
      self.alpha = alpha
    }
  }

  /// A colour with a value per theme.
  public struct ThemedColor: Sendable, Equatable {
    public let light: RGBA
    public let dark: RGBA

    public init(light: RGBA, dark: RGBA) {
      self.light = light
      self.dark = dark
    }
  }

  /// Semantic colours. Use these, never raw values.
  public enum Colors {
${swiftColors.join("\n\n")}
  }

  /// An accent class: the one colour a product adds, for its council-approved role (N1: "needs you"), painted as a dot or icon
  /// beside ink words. Never a fill, wash, border, link, focus ring, selection, checked control or status.
  public enum AccentClass: String, Sendable, CaseIterable {
${accentClasses.map((c) => `${c.description ? `    /// ${c.description}\n` : ""}    case ${c.name}`).join("\n")}

    /// The class's colour in each theme.
    public var color: ThemedColor {
      switch self {
${accentClasses.map((c) => `      case .${c.name}:\n        return ThemedColor(\n          light: ${swiftRGBA(c.light)},\n          dark: ${swiftRGBA(c.dark)}\n        )`).join("\n")}
      }
    }
  }

  /// A palette (cimip-gaps-3 T9, DECISIONS 403): values for the closed list of hooks, chosen beside the theme. Each colour is optional; an unset one
  /// is Basalt's own token, which \`Palette.resolve\` returns. The corners are where Basalt draws \`Radius.sm\` (the first) and \`Radius.md\` (the second);
  /// \`pressScale\` is deprecated and ignored (Basalt no longer scales a press); it is kept so existing initializers compile. A value type, so an app can make its own. Status colours, the focus ring and type are never a palette's.
  public struct Palette: Sendable, Equatable, Identifiable {
    public let id: String
${palettesKit.SWIFT_COLOR_NAMES.map((n) => `    public let ${n}: ThemedColor?`).join("\n")}
    public let buttonRadius: Double?
    public let buttonRadiusLarge: Double?
    public let fieldRadius: Double?
    public let fieldRadiusLarge: Double?
    public let pressScale: Double
    // The token hooks (cimip-gaps-3 T10): the neutral surfaces, inks, action set, chart marks and art tones, the status colours a lightness correction
    // moved (a side that did not move is Basalt's own), and the plates the palette's surfaces give. Read them through \`color(_:increased:)\`.
${palettesKit.SWIFT_TOKEN_NAMES.map((n) => `    public let ${n}: ThemedColor?`).join("\n")}

    public init(
      id: String,
${palettesKit.SWIFT_COLOR_NAMES.map((n) => `      ${n}: ThemedColor? = nil,`).join("\n")}
      buttonRadius: Double? = nil,
      buttonRadiusLarge: Double? = nil,
      fieldRadius: Double? = nil,
      fieldRadiusLarge: Double? = nil,
      pressScale: Double = 0.98,
${palettesKit.SWIFT_TOKEN_NAMES.map((n) => `      ${n}: ThemedColor? = nil`).join(",\n")}
    ) {
      self.id = id
${palettesKit.SWIFT_COLOR_NAMES.map((n) => `      self.${n} = ${n}`).join("\n")}
      self.buttonRadius = buttonRadius
      self.buttonRadiusLarge = buttonRadiusLarge
      self.fieldRadius = fieldRadius
      self.fieldRadiusLarge = fieldRadiusLarge
      // Nothing below .98 and nothing above 1, as on the web.
      self.pressScale = min(max(pressScale, 0.98), 1)
${palettesKit.SWIFT_TOKEN_NAMES.map((n) => `      self.${n} = ${n}`).join("\n")}
    }

    /// Basalt's own look as a member of the type, so a modifier reads \`.basaltPalette(.basalt)\`; an app's own palettes are its own members.
    public static var basalt: Palette { Palettes.basalt }

${swiftResolver()}
  }

  /// Basalt ships no palette: \`basalt\` is Basalt's own look (every hook unset). An app defines its own (\`paletteSwift\` writes one from a definition
  /// \`definePalette\` made and \`paletteCss\` verified).
  public enum Palettes {
    public static let basalt = Palette(id: "basalt")
    /// The stored key, as on the web.
    public static let storageKey = "basalt-palette"
    /// The palette with this id among an app's own, or \`basalt\` for an id none of them has (or none).
    public static func named(_ id: String?, in palettes: [Palette]) -> Palette { palettes.first { $0.id == id } ?? basalt }
  }

  /// Spacing on a 4pt base: \`s4\` is 16.
  public enum Space {
${byPrefix("space").map((t) => `    public static let ${ident(t.path[1])}: Double = ${px(t)}`).join("\n")}
  }

  public enum Radius {
${byPrefix("radius").map((t) => `    public static let ${stepName(t.path[1])}: Double = ${px(t)}`).join("\n")}
  }

  /// Backdrop blur radii in points. Use the header blur once per screen: translucent layers never stack.
  public enum Blur {
${byPrefix("blur").map((t) => `${doc(t, "    ")}    public static let ${camel(t.path.slice(1).join("-"))}: Double = ${px(t)}`).join("\n")}
  }

  public enum Size {
${byPrefix("size").map((t) => `${doc(t, "    ")}    public static let ${camel(t.path.slice(1).join("-"))}: Double = ${px(t)}`).join("\n")}
  }

  /// Aspect ratios, width over height: the four a framed picture takes. \`photo\` is the default.
  public enum Aspect {
${byPrefix("aspect").map((t) => `${doc(t, "    ")}    public static let ${t.path[1]}: Double = ${t.$value}`).join("\n")}
  }

  /// A step of the type scale: size and line height in points, tracking in em.
  public struct TypeStyle: Sendable, Equatable {
    public let size: Double
    public let lineHeight: Double
    public let tracking: Double
  }

  public enum TypeScale {
${textSteps
  .map((k) => {
    const v = (part) => {
      const value = primitives.find((t) => t.path.join(".") === `text.${k}.${part}`).$value;
      return typeof value === "object" ? value.value : value; // tracking is a number; the size and the line height are { value, unit }
    };
    return `    public static let ${stepName(k)} = TypeStyle(size: ${v("size")}, lineHeight: ${v("line-height")}, tracking: ${v("tracking")})`;
  })
  .join("\n")}
  }

  /// Geist's three weights. In-between weights render differently on native, so Basalt uses whole steps.
  public enum Weight: Int, Sendable, CaseIterable {
${byPrefix("font").filter((t) => t.path[1] === "weight").map((t) => `    case ${t.path[2]} = ${t.$value}`).join("\n")}
  }

  /// Durations in seconds. Exits run at 0.75 of their entry.
  public enum Duration {
${byPrefix("duration").filter((t) => t.path.length === 2).map((t) => `    public static let ${t.path[1]}: Double = ${t.$value.value / 1000}`).join("\n")}
  }

  /// A cubic Bézier timing curve.
  public struct Curve: Sendable, Equatable {
    public let x1: Double
    public let y1: Double
    public let x2: Double
    public let y2: Double
  }

  /// Timing curves. None overshoots.
  public enum Easing {
${byPrefix("ease").filter((t) => t.path[1] !== "linear").map((t) => `    public static let ${t.path[1] === "in" ? "`in`" : camel(t.path[1])} = Curve(x1: ${t.$value[0]}, y1: ${t.$value[1]}, x2: ${t.$value[2]}, y2: ${t.$value[3]})`).join("\n")}
  }
}
`;
// The consumer's view of paletteSwift (cimip-gaps-3 T9): the emitted expression in a test that imports BasaltTokens as an app does (no @testable), so
// \`swift build --build-tests\` typechecks what an app would paste. Generated with Tokens.swift, so the two cannot drift.
const consumerOut = path.join(here, "..", "..", "Tests", "BasaltTokensTests", "PaletteConsumerTests.swift");
fs.writeFileSync(consumerOut, `// Generated by packages/tokens/build.mjs from test/palettes/beryl.mjs (an example; Basalt ships no palette). Do not edit.
// An app's view of paletteSwift: the emitted initialiser compiles after a plain \`import BasaltTokens\`, keeps the example's values, and is found by its id.
import XCTest
import BasaltTokens

final class PaletteConsumerTests: XCTestCase {
  func testAnAppWritesItsOwnPalette() {
    let palette = ${palettesKit.paletteSwift(beryl).replace(/\n/g, "\n    ")}
    XCTAssertEqual(palette.id, "beryl")
    XCTAssertEqual(palette.buttonRadius, 4)
    XCTAssertEqual(palette.fieldRadiusLarge, 6)
    XCTAssertNotNil(palette.buttonPrimaryFill)
    XCTAssertEqual(Basalt.Palettes.named("beryl", in: [.basalt, palette]), palette)
    XCTAssertEqual(Basalt.Palettes.named("nope", in: [.basalt, palette]).id, "basalt")
  }
}
`);
// The same example for the UI tests, as an app's own member of the type (internal to the test target), so they read \`.basaltPalette(.beryl)\`.
fs.writeFileSync(path.join(here, "..", "..", "Tests", "BasaltUITests", "ExamplePalettes.swift"), `// Generated by packages/tokens/build.mjs from test/palettes/beryl.mjs and test/palettes/derived.mjs (examples; Basalt ships no palette). Do not edit.
import BasaltTokens

extension Basalt.Palette {
  /// Beryl, the tests' example palette, as an app adds its own.
  static let beryl = ${palettesKit.paletteSwift(beryl).replace(/\n/g, "\n  ")}

  /// Blue haze with a 255° accent (cimip-gaps-3 T10): derivePalette's example (test/palettes/derived.mjs), derived and corrected at build, as an app writes one.
  static let hazeAccent = ${palettesKit.paletteSwift(palettesKit.derivePalette((await import(pathToFileURL(path.join(here, "test", "palettes", "derived.mjs")).href)).hazeAccent).palette).replace(/\n/g, "\n  ")}
}
`);
const swiftOut = path.join(here, "..", "..", "Sources", "BasaltTokens", "Tokens.swift");
fs.mkdirSync(path.dirname(swiftOut), { recursive: true });
fs.writeFileSync(swiftOut, swift);

console.log(`basalt tokens: ${primitives.length} primitives, ${lightNames.length} semantic per theme`);
