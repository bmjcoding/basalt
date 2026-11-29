import * as React from "react";

import { IconProvider } from "./icon-set";
import type { IconSet } from "./icon-set";
import { paletteMetas } from "./palette-bootstrap";
import type { PaletteConfig, PaletteOption } from "./palette-bootstrap";
import { SurfaceLevelContext } from "./layers";
import { paletteScopeContext } from "./palette-scope";
import { syncThemeColor } from "./theme-color";

// The palette's state for a React app (cimip-gaps-3 T9, DECISIONS 403), on theme.ts's pattern: one attribute on the root (`data-palette`, and
// `data-palette-source`) that the palette CSS reads, a saved id in `localStorage["basalt-palette"]` (the default is nothing saved, as System is for the
// theme), a link's palette for this tab in `sessionStorage["basalt-palette-url"]`, and a hook. The store belongs to the provider (it holds the config);
// its listeners are installed by the first subscriber and removed with the last, and nothing runs at import. Nothing is announced on a change: the
// control says its own state.


const KEY = "basalt-palette";
const URL_KEY = "basalt-palette-url";
const PARAM = "palette";

declare const process: { env: { NODE_ENV?: string } };

/** Where the palette shown came from: a link (`?palette=`, for this tab), a saved choice, or the config's default. */
export type PaletteSource = "url" | "stored" | "default";

interface Store {
  subscribe(notify: () => void): () => void;
  snapshot(): string;
  set(id: string): void;
}

const read = (storage: () => Storage, key: string) => {
  try {
    return storage().getItem(key);
  } catch {
    return null;
  }
};

let warnedConfig = false;

/** In development, once: the root's palette or the head's metas disagree with the config (the head was written from another config, or by hand). */
function checkHead(config: PaletteConfig) {
  if (process.env.NODE_ENV === "production" || warnedConfig) return;
  const root = document.documentElement.getAttribute("data-palette");
  const problems: string[] = [];
  if (root && !config.ids.includes(root)) problems.push(`the root's data-palette="${root}" is not in the config`);
  const wanted = paletteMetas(config);
  const names = ["basalt-palettes", "basalt-palette-default", "basalt-palette-url"];
  if (names.some((name) => document.querySelector(`meta[name="${name}"]`))) {
    for (const name of names) {
      const meta = document.querySelector(`meta[name="${name}"]`)?.getAttribute("content") ?? undefined;
      const want = wanted.find((m) => m.name === name)?.content;
      if (meta !== want) problems.push(`<meta name="${name}"> is ${meta === undefined ? "missing" : `"${meta}"`}, the config says ${want === undefined ? "none" : `"${want}"`}`);
    }
  }
  if (problems.length) {
    warnedConfig = true;
    console.warn(`PaletteProvider: the head disagrees with the config: ${problems.join("; ")}. Write the head from the same config (paletteBootstrap, paletteMetas).`);
  }
}

let warnedGround = false;
let warnedBasaltScope = false;

/**
 * The browser's chrome follows the palette's ground (cimip-gaps-3 T10): the live theme-color tag carries the palette's pair as `data-light` and `data-dark`,
 * or neither for a palette with no ground, and every later theme write keeps it. Only when some palette in the config has a ground, so an app with none
 * is as before. In development, once, a warning when the root's painted page colour is not the option's ground (a stale JSON beside a newer CSS).
 */
function groundChrome(config: PaletteConfig, palette: string) {
  if (!config.palettes.some((option) => option.ground)) return;
  const live = document.head?.querySelector<HTMLMetaElement>('meta[data-basalt-theme-color="live"]');
  const ground = config.palettes.find((option) => option.id === palette)?.ground;
  if (live) {
    if (ground) {
      if (live.getAttribute("data-light") !== ground.light) live.setAttribute("data-light", ground.light);
      if (live.getAttribute("data-dark") !== ground.dark) live.setAttribute("data-dark", ground.dark);
    } else {
      live.removeAttribute("data-light");
      live.removeAttribute("data-dark");
    }
  }
  syncThemeColor();
  if (process.env.NODE_ENV === "production" || warnedGround || !ground || !document.body) return;
  // The painted page colour, through a real property on a probe (a token's text under a palette is a light-dark() pair): never getPropertyValue.
  const probe = document.createElement("span");
  probe.style.cssText = "position:absolute;width:0;height:0;overflow:hidden;background-color:var(--basalt-surface-page)";
  document.body.appendChild(probe);
  try {
    const painted = getComputedStyle(probe).backgroundColor.match(/\d+(\.\d+)?/g)?.slice(0, 3).map((n) => Math.round(Number(n)).toString(16).padStart(2, "0")).join("");
    const root = document.documentElement;
    const theme = root.getAttribute("data-theme");
    const dark = theme === "dark" || (theme !== "light" && (root.classList.contains("dark") || (!root.classList.contains("light") && matchMedia("(prefers-color-scheme: dark)").matches)));
    const want = (dark ? ground.dark : ground.light).slice(1);
    if (painted && painted !== want) {
      warnedGround = true;
      console.warn(`PaletteProvider: the page paints #${painted} under ${palette}, but its option's ground is #${want}. Read the ground from the same palette JSON the CSS was written from.`);
    }
  } finally {
    probe.remove();
  }
}

function createStore(config: PaletteConfig, onChange?: (id: string) => void): Store {
  const listeners = new Set<() => void>();
  // The choice made on this page, for when localStorage cannot hold it (blocked, or a write that throws): it stands until another tab's choice arrives.
  let session: string | undefined;
  let unsaved = false;
  const valid = (id: string | null | undefined): id is string => Boolean(id && config.ids.includes(id));

  const resolve = (): [string, PaletteSource] => {
    if (config.url) {
      let fromParam: string | null = null;
      try {
        fromParam = new URLSearchParams(location.search).get(PARAM);
      } catch { /* no location */ }
      if (valid(fromParam)) {
        try { sessionStorage.setItem(URL_KEY, fromParam); } catch { /* blocked: it lasts while the parameter is in the address */ }
        return [fromParam, "url"];
      }
      const left = read(() => sessionStorage, URL_KEY);
      if (valid(left)) return [left, "url"];
    } else if (read(() => sessionStorage, URL_KEY) !== null) {
      // With the URL policy off, a value an earlier load left is neither read nor kept.
      try { sessionStorage.removeItem(URL_KEY); } catch { /* blocked */ }
    }
    let saved: string | null;
    if (unsaved) saved = session ?? null;
    else {
      try {
        saved = localStorage.getItem(KEY);
      } catch {
        saved = session ?? null;
      }
    }
    if (valid(saved)) return [saved, "stored"];
    return [config.default, "default"];
  };

  const write = () => {
    const [palette, source] = resolve();
    const root = document.documentElement;
    if (root.getAttribute("data-palette") !== palette) root.setAttribute("data-palette", palette);
    if (root.getAttribute("data-palette-source") !== source) root.setAttribute("data-palette-source", source);
    groundChrome(config, palette);
  };
  const notify = () => {
    write();
    for (const listener of listeners) listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key !== null && event.key !== KEY) return;
    unsaved = false;
    notify();
  };

  return {
    subscribe(listener) {
      if (typeof document === "undefined") return () => {};
      if (listeners.size === 0) {
        checkHead(config);
        write();
        window.addEventListener("storage", onStorage);
      }
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
        if (listeners.size === 0) window.removeEventListener("storage", onStorage);
      };
    },
    snapshot() {
      return resolve().join(":");
    },
    set(id) {
      if (typeof document === "undefined" || !valid(id)) return;
      session = id === config.default ? undefined : id;
      try {
        if (id === config.default) localStorage.removeItem(KEY);
        else localStorage.setItem(KEY, id);
        unsaved = false;
      } catch {
        // Storage can be blocked, or refuse the write: the choice then lasts for this page, and reads do not undo it.
        unsaved = true;
      }
      // A choice saves: the link's palette is cleared for the tab, and the parameter leaves the address (every other parameter and the hash stay).
      try { sessionStorage.removeItem(URL_KEY); } catch { /* blocked */ }
      try {
        const url = new URL(location.href);
        if (url.searchParams.has(PARAM)) {
          url.searchParams.delete(PARAM);
          history.replaceState(history.state, "", url.pathname + url.search + url.hash);
        }
      } catch { /* no history */ }
      notify();
      onChange?.(id);
    },
  };
}

interface PaletteContextValue {
  readonly config: PaletteConfig;
  readonly store: Store;
  readonly server: string;
}

const PaletteContext = /* @__PURE__ */ React.createContext<PaletteContextValue | null>(null);

export interface PaletteProviderProps {
  config: PaletteConfig;
  /** The palette the server drew (read from the app's own cookie), so the first client render and the icons match it. The config's default when omitted. */
  serverPalette?: string;
  /** Called with the id after a person chooses a palette: an app that renders on the server can write its cookie here. */
  onChange?: (id: string) => void;
  children?: React.ReactNode;
}

// `basalt` is Basalt's own look: it always draws Basalt's icons, whatever a config lists for the reserved id.
const iconsOf = (config: PaletteConfig, id: string): IconSet => (id === "basalt" ? {} : config.palettes.find((option) => option.id === id)?.icons ?? {});
const hasIcons = (config: PaletteConfig) => config.palettes.some((option) => option.id !== "basalt" && option.icons);

/**
 * The app's palettes, for `usePalette`, the controls and the icons. It gives the active palette's `icons` to an `IconProvider` when any palette in the
 * config has a set (Basalt's own drawings for one with none). Colours and corners are CSS and are right in the first frame; a server-rendered page
 * draws the saved palette's icon set at hydration unless the server knew it (`serverPalette`).
 */
export function PaletteProvider({ config, serverPalette, onChange, children }: PaletteProviderProps): React.JSX.Element {
  const change = React.useRef(onChange);
  change.current = onChange;
  const store = React.useMemo(() => createStore(config, (id) => change.current?.(id)), [config]);
  const server = serverPalette && config.ids.includes(serverPalette) ? serverPalette : config.default;
  const value = React.useMemo(() => ({ config, store, server }), [config, store, server]);
  // The store runs from the provider, not from whichever control subscribes: a link's palette left by an earlier load is cleared under url: false, and
  // another tab's choice is followed, with no chooser on the page.
  React.useEffect(() => store.subscribe(() => {}), [store]);
  return (
    <PaletteContext.Provider value={value}>
      {hasIcons(config) ? <ActiveIcons>{children}</ActiveIcons> : children}
    </PaletteContext.Provider>
  );
}

function ActiveIcons({ children }: { children?: React.ReactNode }) {
  const { palette } = usePalette();
  const config = React.useContext(PaletteContext)?.config;
  return <IconProvider icons={config ? iconsOf(config, palette) : {}}>{children}</IconProvider>;
}

export interface PaletteState {
  /** The palette in use. */
  palette: string;
  /** Where it came from: a link, a saved choice or the default. */
  source: PaletteSource;
  /** The palettes the app offers. */
  palettes: readonly PaletteOption[];
  /** Chooses a palette: saved for the origin (the default is nothing saved); a link's palette is cleared and its parameter leaves the address. */
  setPalette: (id: string) => void;
  /** False until the client has read the page: on the server and while it hydrates. */
  ready: boolean;
}

const NONE: PaletteState = { palette: "basalt", source: "default", palettes: [], setPalette: () => {}, ready: false };
const noSubscribe = () => () => {};

/**
 * The page's palette. On the server, and on the first client render of a hydrating page, it is the config's default (or `serverPalette`) with
 * `ready: false`, so the first frame matches; the real answer follows at once. Outside a `PaletteProvider` it is `basalt`, and `setPalette` does nothing.
 */
export function usePalette(): PaletteState {
  const context = React.useContext(PaletteContext);
  const server = context ? `${context.server}:default:server` : "basalt:default:server";
  const value = React.useSyncExternalStore(context?.store.subscribe ?? noSubscribe, context?.store.snapshot ?? (() => server), () => server);
  return React.useMemo(() => {
    if (!context) return NONE;
    const [palette, source, isServer] = value.split(":") as [string, PaletteSource, string | undefined];
    return { palette, source, palettes: context.config.palettes, setPalette: context.store.set, ready: isServer === undefined };
  }, [context, value]);
}

export interface PaletteScopeProps extends React.ComponentProps<"div"> {
  /** The palette this subtree is drawn in: another product's content in view. `basalt` is Basalt's own look inside any palette. */
  palette: string;
  /** The theme this subtree is drawn in, when it differs from the page's (a light card on a dark page). */
  theme?: "light" | "dark";
}

/**
 * A subtree in another palette (and, with `theme`, another theme): it writes `data-palette` (and `data-theme`) on its element. A scope is whole: every
 * palette block declares every hook, so nothing leaks in from the palette outside it. A popup opened from inside keeps the scope's palette and theme, and
 * the subtree takes the scope's palette's icons from the provider's config (Basalt's own for `basalt`, an id the config does not list, or no provider).
 *
 * A scope in any palette but `basalt` is a surface (cimip-gaps-3 T10): it stands on its own ground. It writes the level it sits in as `data-level` (the
 * same level, not one more: a scope is not a panel), so the level's aliases are recomputed in its own palette, and paints that level's fill with its
 * palette's ink; every rule that does this names the scope's own palette. A `basalt` scope is the plain element it was on main: it unsets the hooks and
 * nothing else (build answer 6). Inside a palette that sets a `neutral` group that is not Basalt's look, because the tokens it inherits are the tint's: it
 * is not supported yet, and in development the scope says so once. A `data-level` the host passes (a popup rendered through the scope) is kept. A raw
 * `data-palette` on an app's own element is not a scope and is unsupported.
 */
export function PaletteScope({ palette, theme, children, className, ...props }: PaletteScopeProps): React.JSX.Element {
  const context = React.useContext(PaletteContext);
  // A palette-only scope inside a scope with a theme keeps that theme for its popups: the DOM inherits it, and the portal must say it.
  const outer = React.useContext(paletteScopeContext());
  const shown = theme ?? outer?.theme;
  const scope = React.useMemo(() => ({ palette, theme: shown }), [palette, shown]);
  const icons = context ? iconsOf(context.config, palette) : {};
  const Scope = paletteScopeContext();
  const level = React.useContext(SurfaceLevelContext);
  // A host's own level wins (fix pass 4, Astra's fourth review): a popup rendered through the scope (`render={<PaletteScope …/>}`) passes the popup's
  // data-level, which is kept as main kept it. Otherwise a tinted scope writes the level it sits in; a basalt scope writes none, as on main.
  const own = (props as Record<string, unknown>)["data-level"];
  const hosted = own !== undefined && own !== null;
  const element = React.useRef<HTMLDivElement | null>(null);
  const page = usePalette().palette;
  // Development only, once (build answer 6, item 5): a basalt scope whose DOM parent carries a tint's neutral hooks is the unsupported case. The DOM, not
  // context, so an app's own portal and a raw tinted ancestor are read as they are drawn. One hook a group: a group is whole or absent.
  React.useEffect(() => {
    if (process.env.NODE_ENV === "production" || palette !== "basalt" || warnedBasaltScope) return;
    const parent = element.current?.parentElement;
    if (!parent) return;
    const style = getComputedStyle(parent);
    const tinted = ["surface-0", "text-primary", "action-primary", "chart-heat-1", "art-tone-1"].some((token) => style.getPropertyValue(`--basalt-palette-${token}`).trim() !== "");
    if (!tinted) return;
    warnedBasaltScope = true;
    console.warn("Basalt PaletteScope: a basalt scope sits inside a palette that sets a neutral group, so it inherits that palette's surfaces and inks; this is not supported yet. For Basalt's colours on Basalt's ground there, scope a palette with no neutral group (definePalette({ id })) instead.");
  }, [palette, page]);
  const { ref: given, ...rest } = props as typeof props & { ref?: React.Ref<HTMLDivElement> };
  const ref = React.useCallback((node: HTMLDivElement | null) => {
    element.current = node;
    if (typeof given === "function") given(node);
    else if (given) (given as React.MutableRefObject<HTMLDivElement | null>).current = node;
  }, [given]);
  return (
    <div {...rest} ref={ref} className={className ? `basalt-palette-scope ${className}` : "basalt-palette-scope"} data-level={hosted ? (own as string | number) : palette === "basalt" ? undefined : level} data-palette={palette} data-theme={theme}>
      <Scope.Provider value={scope}>
        <IconProvider icons={icons}>{children}</IconProvider>
      </Scope.Provider>
    </div>
  );
}
