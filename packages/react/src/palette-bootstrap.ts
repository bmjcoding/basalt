// The palette's configuration and head script (cimip-gaps-3 T9, DECISIONS 403), in a module of its own with no React, so a server can build the head
// from it and a Server Component can call it. One configuration feeds the inline script, the metas the static file reads, the runtime and the controls.
// The keys are `localStorage["basalt-palette"]` (the saved choice; the default is nothing stored) and `sessionStorage["basalt-palette-url"]` (a palette
// a link opened, for this tab), as the HTML skill's head line has them; `placement-and-state.test.mjs` holds the two scripts to the skill's line.

import type { IconSet } from "./icon-set";
import type { ThemeColorMeta } from "./theme-bootstrap";

/** One palette an app offers: its id (the CSS's `data-palette`), the word the controls show, and in React an icon set. */
export interface PaletteOption {
  /** Lowercase letters, digits and hyphens, starting with a letter, 32 at most. `basalt` is Basalt's own look. */
  id: string;
  /** The word the controls show. Basalt ships no word for any palette, `basalt` included. */
  label: string;
  /** Icons that replace core glyphs and system marks while this palette is active (React only). */
  icons?: IconSet;
  /**
   * The palette's page colour in each theme, for the browser's chrome (cimip-gaps-3 T10): read from the palette's verified JSON (`haze.palette.json`'s
   * `ground`) or `paletteGround(def)`, never copied by hand. Absent or null for a palette that sets no surface (the chrome keeps Basalt's).
   */
  ground?: { light: string; dark: string } | null;
}

export interface PaletteConfigInput {
  palettes: readonly PaletteOption[];
  /** The palette with nothing saved and no link: the first listed when omitted. */
  default?: string;
  /** Whether `?palette=<id>` opens a palette for this tab. Default true. With false, neither the parameter nor a value an earlier load left is read. */
  url?: boolean;
}

export interface PaletteConfig {
  readonly palettes: readonly PaletteOption[];
  readonly ids: readonly string[];
  readonly default: string;
  readonly url: boolean;
}

const ID = /^[a-z][a-z0-9-]{0,31}$/;
const HEX = /^#[0-9a-f]{6}$/;

/** Checks and freezes an app's palettes: throws on a bad id, a duplicate, a missing label or a default that is not listed. */
export function definePalettes(input: PaletteConfigInput): PaletteConfig {
  const palettes = input.palettes;
  if (!palettes.length) throw new Error("definePalettes: list at least one palette");
  const ids: string[] = [];
  for (const option of palettes) {
    if (typeof option.id !== "string" || !ID.test(option.id)) throw new Error(`definePalettes: the id ${JSON.stringify(option.id)} must match ${String(ID)}`);
    if (ids.includes(option.id)) throw new Error(`definePalettes: ${option.id} is listed twice`);
    if (typeof option.label !== "string" || !option.label.trim()) throw new Error(`definePalettes: ${option.id} needs a label (Basalt ships no word for a palette)`);
    // A ground reaches a head script and a meta, so it is two lowercase #rrggbb colours or nothing.
    if (option.ground != null && (typeof option.ground !== "object" || !HEX.test(String(option.ground.light)) || !HEX.test(String(option.ground.dark)))) throw new Error(`definePalettes: ${option.id}'s ground must be { light, dark }, each a lowercase #rrggbb colour (take it from the palette's JSON), not ${JSON.stringify(option.ground)}`);
    if (option.id === "basalt" && option.ground != null) throw new Error("definePalettes: basalt is Basalt's own look and has Basalt's ground");
    ids.push(option.id);
  }
  const fallback = input.default ?? (ids[0] as string);
  if (!ids.includes(fallback)) throw new Error(`definePalettes: the default ${JSON.stringify(fallback)} is not listed`);
  return Object.freeze({ palettes: Object.freeze(palettes.map((option) => Object.freeze({ ...option, ...(option.ground ? { ground: Object.freeze({ ...option.ground }) } : {}) }))), ids: Object.freeze(ids), default: fallback, url: input.url ?? true });
}

// The one source of the resolution, shared by the inline script and the static file: a valid `?palette=` (or a value the link left for this tab)
// when the URL policy is on, then a valid saved id, then the default. An id not listed is ignored and never written. Every storage call is guarded.
const RESOLVE =
  'function(i,d,u,g){var r=document.documentElement,p=null,s="default",k=function(v){return!!v&&i.indexOf(v)>=0};' +
  'if(u){try{p=new URLSearchParams(location.search).get("palette")}catch(e){}' +
  'if(k(p)){s="url";try{sessionStorage.setItem("basalt-palette-url",p)}catch(e){}}' +
  'else{p=null;try{p=sessionStorage.getItem("basalt-palette-url")}catch(e){}if(k(p))s="url";else p=null}}' +
  'if(!p){try{p=localStorage.getItem("basalt-palette")}catch(e){}if(k(p))s="stored";else p=null}' +
  'if(!p)p=d;r.setAttribute("data-palette",p);r.setAttribute("data-palette-source",s);' +
  // The browser's chrome (T10): with grounds, the live theme-color tag the theme's script made takes the palette's ground, or Basalt's for one with none.
  'var m=g&&document.querySelector("meta[data-basalt-theme-color=live]");if(m){var x=Object.prototype.hasOwnProperty.call(g,p)?g[p]:null;if(x){m.setAttribute("data-light",x[0]);m.setAttribute("data-dark",x[1])}else{m.removeAttribute("data-light");m.removeAttribute("data-dark")}' +
  'var t=r.getAttribute("data-theme"),w=t==="dark"||t!=="light"&&(r.classList.contains("dark")||!r.classList.contains("light")&&matchMedia("(prefers-color-scheme: dark)").matches);' +
  'm.content=w?m.getAttribute("data-dark")||"#000000":m.getAttribute("data-light")||"#fafafa"}}';

/**
 * The palette's head script, for the document's `<head>` after the theme's: it writes `data-palette` (always, `basalt` included) and
 * `data-palette-source` (`url`, `stored` or `default`) on `<html>` before the first frame. The app inlines it:
 * `<script dangerouslySetInnerHTML={{ __html: paletteBootstrap(config) }} />`. Under `script-src 'self'`, serve
 * `@srasyndicate/basalt/head/palette.js` instead, after the metas `paletteMetas(config)` returns.
 */
export function paletteBootstrap(config: PaletteConfig): string {
  const grounds = groundsOf(config);
  return `(${RESOLVE})(${JSON.stringify(config.ids)},${JSON.stringify(config.default)},${config.url ? "true" : "false"}${grounds ? `,${JSON.stringify(grounds)}` : ""});`;
}

/** Each palette's ground as `[light, dark]`, by id; null when no palette has one (the script then touches no tag). */
function groundsOf(config: PaletteConfig): Record<string, [string, string]> | null {
  const grounds: Record<string, [string, string]> = {};
  for (const option of config.palettes) if (option.ground) grounds[option.id] = [option.ground.light, option.ground.dark];
  return Object.keys(grounds).length ? grounds : null;
}

/**
 * The browser's chrome with no script (cimip-gaps-3 T10): the static `theme-color` pair in the default palette's ground, or Basalt's (`themeColorMeta`'s
 * values) when the default palette has none. Render it in `<head>` in place of `themeColorMeta`; the root carries `data-palette={config.default}`.
 */
export function paletteThemeColorMeta(config: PaletteConfig): readonly [ThemeColorMeta, ThemeColorMeta] {
  const ground = config.palettes.find((option) => option.id === config.default)?.ground;
  return [
    { name: "theme-color", media: "(prefers-color-scheme: light)", content: ground?.light ?? "#fafafa", "data-basalt-theme-color": "" },
    { name: "theme-color", media: "(prefers-color-scheme: dark)", content: ground?.dark ?? "#000000", "data-basalt-theme-color": "" },
  ];
}

/**
 * The three facts the static head file reads, as `<meta>` tags to write before it: the ids, the default and, only when the URL policy is off, `off`.
 * A server writes them from the config, never by hand.
 */
export function paletteMetas(config: PaletteConfig): readonly { name: string; content: string }[] {
  const metas = [
    { name: "basalt-palettes", content: config.ids.join(" ") },
    { name: "basalt-palette-default", content: config.default },
  ];
  if (!config.url) metas.push({ name: "basalt-palette-url", content: "off" });
  // The grounds (T10), only when a palette has one: `id:#light:#dark`, space-separated.
  const grounds = groundsOf(config);
  if (grounds) metas.push({ name: "basalt-palette-grounds", content: Object.entries(grounds).map(([id, [light, dark]]) => `${id}:${light}:${dark}`).join(" ") });
  return metas;
}

/** The static head file (`dist/head/palette.js`): the same resolution, its ids, default and URL policy read from the metas before it. */
export const paletteHeadFile =
  '(function(){var m=function(n){var e=document.querySelector(\'meta[name="\'+n+\'"]\');return e?e.getAttribute("content")||"":""};' +
  'var i=m("basalt-palettes").split(/\\s+/).filter(Boolean);if(!i.length)return;var d=m("basalt-palette-default");if(i.indexOf(d)<0)d=i[0];' +
  'var g=null;m("basalt-palette-grounds").split(/\\s+/).forEach(function(e){var q=e.split(":");if(q.length===3&&/^#[0-9a-f]{6}$/.test(q[1])&&/^#[0-9a-f]{6}$/.test(q[2])){g=g||{};g[q[0]]=[q[1],q[2]]}});' +
  `(${RESOLVE})(i,d,m("basalt-palette-url")!=="off",g)})();`;
