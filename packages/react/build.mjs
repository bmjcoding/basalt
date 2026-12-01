// Builds @srasyndicate/basalt:
//   dist/*.js           the components, one ES module per source file (React, Base UI, Phosphor and Shiki stay external)
//   dist/*.d.ts         type declarations
//   dist/components.css the component styles, with the tokens package's accent classes, in @layer basalt
//   dist/styles.css     tokens + components: the one stylesheet most apps import
//   dist/fonts.css      Geist Sans and Mono @font-face rules, with the variable font files, and the Geist Fallback face (three, one per weight)
//   dist/base.css       the opt-in page base, the tokens package's base.css as it ships: never part of styles.css
//   .demo/              a page with every component in both themes, for the browser tests

import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as esbuild from "esbuild";

import { minifyCss } from "./minify-css.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const dist = path.join(here, "dist");
const require = createRequire(import.meta.url);
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });

// Finds an installed package's directory. Some (geist) don't export their package.json, so look for the directory itself.
const packageDir = (name) => {
  for (let dir = here; dir !== path.dirname(dir); dir = path.dirname(dir)) {
    const candidate = path.join(dir, "node_modules", name);
    if (fs.existsSync(path.join(candidate, "package.json"))) return candidate;
  }
  throw new Error(`can't find ${name}; run npm install`);
};

// The command panel is the one lazy module (CommandMenu loads it on first open), and it is built on its own: the
// siblings it needs and the four Phosphor icons it draws are inlined into command-panel.js, so it shares no file with
// the rest of the package. A bundler that finds its dynamic import must make command-panel.js an entry of its own, and
// every file that entry shares with an ordinary import (utils, icon, kbd, Phosphor's icon base) is merged into one chunk
// that the ordinary import then loads, whatever it needs: Spinner paid 12.7 KB for a 1 KB component, Skeleton 12 KB.
// The panel is loaded on demand, so a second copy of those few files costs nothing until a menu opens.
// A code block's language marks (DECISIONS 488, section 12) are their own entries under dist/marks, each loaded on demand by language-marks.ts as
// "./marks/lang-<id>.js": kept as that import in every build, so no bundle here inlines a mark (the marks sit beside the entries, as dist/marks).
const external = ["react", "react/*", "react-dom", "react-dom/*", "@base-ui/react", "@base-ui/react/*", "@phosphor-icons/react", "@phosphor-icons/react/*", "cmdk", "shiki", "shiki/*", "elkjs", "elkjs/*", "./marks/lang-*"];
// The notice (without its comment marks) that the panel's banner carries and that the opt-in Phosphor plugin (src/tooling/phosphor.ts) puts
// in front of the icons it trims. It is one string, so the two comments are identical and a bundler that holds both keeps one copy.
const phosphorNotice = `Bundles four icons from @phosphor-icons/react.\n${fs.readFileSync(path.join(packageDir("@phosphor-icons/react"), "LICENSE"), "utf8").trim().replaceAll("*/", "* /")}`;
// The composer's tray (below) bundles its own set: the same licence, its own first line.
const trayPhosphorNotice = `Bundles icons from @phosphor-icons/react.\n${fs.readFileSync(path.join(packageDir("@phosphor-icons/react"), "LICENSE"), "utf8").trim().replaceAll("*/", "* /")}`;
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/command-panel.tsx")],
  outdir: dist,
  external: external.filter((name) => !name.startsWith("@phosphor-icons")),
  // A published component boundary must retain this for React Server Component consumers.
  // The second comment is a legal comment (/*!): Phosphor's whole MIT notice, which its licence requires beside any copy of the
  // icons, and which a consumer's minifier keeps.
  banner: { js: `"use client";\n/*! ${phosphorNotice}\n*/` },
});

// The glyph engine is the other lazy module (a control's glyph change loads it on first need, control-icon.tsx), built the same way and for the same reason:
// every file it shares with an ordinary import would otherwise become a chunk of its own that the ordinary import then loads, and a core glyph's module
// (HomeGlyph, 3 KB) would pay for the split. The few files it needs (the glyph's drawing, the engine's timing) are inlined, so it shares nothing with the
// rest of the package and costs a second copy of them only when a glyph first changes. (It overlaps with `MorphIcon`'s static copy of the engine in an app that
// uses both: lazy bytes after the first paint, and the trade for leaving every glyph module as it is.)
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/glyph-flight.tsx")],
  outdir: dist,
  external: external.filter((name) => !name.startsWith("@phosphor-icons")),
  plugins: [{ name: "lazy-flight", setup(build) { build.onResolve({ filter: /^\.\/glyph-flight$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./glyph-flight.js", external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The diagrams' motion is the third (an animated figure loads it the first time it is drawn, diagram-figure.tsx), built the same way and for the same reason: it
// draws the foot's two buttons with Button and the hold's state (useLoops), and in the main build those would become chunks that every ordinary import then loads
// (Spinner paid 16 KB for them). Inlined here, it shares no file with the rest of the package: even importing ./loops.js from it put loops.ts in every
// import's static graph (an app's bundler assigns the shared chunk before it shakes). Its copy of the hold's state keeps in step with the page's through the
// root's data-loops attribute, which every copy watches (loops.ts). A glyph change in its buttons still loads the one glyph engine (./glyph-flight.js).
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/diagram-motion.tsx")],
  outdir: dist,
  external: external.filter((name) => !name.startsWith("@phosphor-icons")),
  plugins: [{ name: "lazy-flight", setup(build) { build.onResolve({ filter: /^\.\/glyph-flight$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./glyph-flight.js", external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// Diagram interop (DECISIONS 311, 314): a subpath outside the index (@srasyndicate/basalt/diagram-interop) built as one
// standalone ESM module so it shares no chunk with still diagrams or any root export (0 bytes added to every root import).
// Embeddable marks and attributions are derived directly from marks/manifest.json's terms at build time, and NODE_ENV is
// defined to "production" so native browser ESM (without a bundler) never hits `process is not defined`.
const marksManifest = JSON.parse(fs.readFileSync(path.join(here, "marks", "manifest.json"), "utf8"));
const embeddableMarks = marksManifest.marks
  .filter((m) => !m.unofficial && (m.terms?.quotes ?? []).some((q) => /architectur\w* diagrams?|for your diagrams|Apache-2\.0/i.test(q)))
  .map((m) => m.id);
const markAttributions = Object.fromEntries(
  marksManifest.marks
    .filter((m) => embeddableMarks.includes(m.id) && m.attribution)
    .map((m) => [m.id, m.attribution]),
);
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/diagram-interop.ts")],
  outdir: dist,
  external,
  plugins: [{ name: "lazy-diagram-layout", setup(build) { build.onResolve({ filter: /^\.\/diagram-layout$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./diagram-layout.js", external: true } : undefined)); } }],
  define: {
    "process.env.NODE_ENV": '"production"',
    __BASALT_EMBEDDABLE_MARKS__: JSON.stringify(JSON.stringify(embeddableMarks)),
    __BASALT_MARK_ATTRIBUTIONS__: JSON.stringify(JSON.stringify(markAttributions)),
  },
});

// elkjs as an ES module of its own (DECISIONS 306, 1.8): elkjs's own file, verbatim and unmodified, inside a wrapper that gives it a module and no global
// require, written to dist/diagram-elk.js with its notice. Imported only by diagram-layout, on demand: bundled as CommonJS by an app, elkjs put the
// bundler's CommonJS helpers in the chunk every component's bundle shares.
fs.mkdirSync(dist, { recursive: true });
{
  const elk = fs.readFileSync(path.join(packageDir("elkjs"), "lib", "elk.bundled.js"), "utf8");
  fs.writeFileSync(path.join(dist, "diagram-elk.js"), `/*! elkjs 0.12.1 (https://github.com/kieler/elkjs), the Eclipse Layout Kernel: EPL-2.0 OR GPL-3.0-or-later, used under EPL-2.0, unmodified. */
const elkModule = { exports: {} };
(function (module, exports, require, define) {
${elk}
}).call(globalThis, elkModule, elkModule.exports, undefined, undefined);
export default elkModule.exports;
`);
  // Its licence goes with the copy (Neon's B11 of the code review): the package redistributes the file, so it carries the text it is distributed under.
  fs.mkdirSync(path.join(dist, "elkjs"), { recursive: true });
  fs.copyFileSync(path.join(packageDir("elkjs"), "LICENSE.md"), path.join(dist, "elkjs", "LICENSE.md"));
}

// The diagram viewer is the fourth (DECISIONS 310, 9.13): "Expand" loads it at its first hover, focus or touch, and it brings the form dialog's box (on a native
// <dialog>, no Base UI dialog), the sheet's parts and the buttons with it, inlined for the same reason as the motion's. It imports the figure and the engine only as types: the figure hands them over when it opens
// the viewer (ViewerKit), so this chunk never holds a second copy of the engine.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/diagram-viewer.tsx")],
  outdir: dist,
  external: external.filter((name) => !name.startsWith("@phosphor-icons")),
  plugins: [{ name: "lazy-flight", setup(build) { build.onResolve({ filter: /^\.\/glyph-flight$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./glyph-flight.js", external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The image viewer's dialog (the chat round, PR 3) is built the same way and for the same reason as the diagram viewer's: `ImageViewer` (image-viewer.tsx, in the
// static graph) loads it the first time an image opens, and it brings the form dialog's box on a native <dialog>, the sheet's parts, the buttons and the shared zoom
// controller with it, inlined, so it shares no file with the rest of the package. It reads the modal it may sit in from `ImageViewer`, which hands it over.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/image-viewer-dialog.tsx")],
  outdir: dist,
  external: external.filter((name) => !name.startsWith("@phosphor-icons")),
  plugins: [{ name: "lazy-flight", setup(build) { build.onResolve({ filter: /^\.\/glyph-flight$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./glyph-flight.js", external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// A diagram's actions (an app's own buttons in the foot, diagram-actions.tsx) are one more lazy module, loaded by the figure only when `actions` has an entry, and built
// the same way and for the same reason: built in the main build, the file imported Button's dist chunk, and an app's bundler, which makes every dynamic
// import an entry and assigns shared chunks before it shakes, put Button, Spinner and Base UI's button in a chunk that every root import then loaded
// (formatRunTime went from 649 bytes to 19,114, Spinner from 1,643 to 18,635; cimip-gaps-3 E5). Inlined here, it shares no file with the rest of the
// package and costs a second copy of Button only when a figure with actions draws its foot. That copy has its own WaitContext, as the viewer's has: a
// form's wait outside the figure does not reach the foot's buttons, which wait on their own handlers as before.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/diagram-actions.tsx")],
  outdir: dist,
  external: external.filter((name) => !name.startsWith("@phosphor-icons")),
  plugins: [{ name: "lazy-flight", setup(build) { build.onResolve({ filter: /^\.\/glyph-flight$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./glyph-flight.js", external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});


// The plate that shows cut text whole (peek-plate.ts) is one more lazy module, loaded by use-peek.ts on the first hover of a cut part. Since cimip-gaps-3 t7 its
// status plate fades a long message (scroll-fade.ts), which the static graph's ports share; built in the main build, an app's bundler put the fade's chunk in
// every root import's graph (Skeleton 2,500 to 6,370; the E5 reason below). Built here, the fade and the cell-peek timings are inlined: it shares no file
// with the static graph, and a page pays for a second copy of the fade only when a cut part is first hovered.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/peek-plate.ts")],
  outdir: dist,
  external,
});

// A popup's rows (peek-popup.ts, micro-details m4, G4) are a lazy module of their own, loaded by use-peek.ts for a Menu's, a Select's, a Combobox's, the
// checklist's, the command rows' and the mention picker's rows, built the same way with the shared controller inlined: a part with only cut text loads
// peek-plate.js and never the keys' wait on the lit row, the whole-row fallback or its paging.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/peek-popup.ts")],
  outdir: dist,
  external,
});

// The notification list's first load (notification-shape.tsx, cimip-gaps-3 T3 fix 1, item 8) is one more lazy module: a list that waits for its first answer
// loads it, and a bell or a page list that never waits does not (built in the main build, the bell's static graph carried LoadingShape's 13.9 KB). It is
// built here for the E5 reason: LoadingShape, its measuring and its clock (page-start) are inlined, so it shares no file with the static graph. Even a
// React-only file shared with it (in-shape, measured) put a chunk of about 90 bytes into every root import's graph, because an app's bundler assigns chunks
// before it shakes. The one piece of shared state a drawing needs, the context that tells a part it is drawn in a shape, stays the package's own: the list
// wraps its stand-ins in in-shape's provider itself (notifications.tsx), so the parts inside read the shared context and not this copy's. The copy's clock
// counts a list drawn more than a second into its page from its own drawing, as the package's does; it does not see a held reload paint.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/notification-shape.tsx")],
  outdir: dist,
  external,
  banner: { js: `"use client";` },
});

// The root's map for the imports plugin (src/tooling/imports.ts): every name the root exports at run time, and the module that holds it, read from the barrel's source.
// `export * from "./glyph-set"` is the one star, and glyph-set is itself a list of `export { X } from "./glyphs/x"`: each glyph maps to its own module. Every
// `export` statement in the barrel must be one of the three forms below (`export { … } from "./x";`, `export type { … } from "./x";`, `export * from "./x";`, double
// quotes, a relative path); any other fails the build here, naming its line, so the plugin never misses a name (test/bundle.test.mjs holds the map to the root's exports).
const rootMap = {};
const BARREL_FORM = /export\s+(type\s+)?(\*|\{[^{}]*\})\s*from\s*"(\.\/[^"]+)"\s*;/y;
const readBarrel = (file, dir) => {
  // Comments become spaces of the same length, so a position still names its line.
  const source = fs.readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (comment) => comment.replace(/[^\n]/g, " "));
  for (const start of source.matchAll(/(?<![\w$.])export\b/g)) {
    BARREL_FORM.lastIndex = start.index;
    const statement = BARREL_FORM.exec(source);
    if (!statement) {
      const line = source.slice(0, start.index).split("\n").length;
      throw new Error(`the imports map: ${path.relative(here, file)}:${line} is an export the map cannot read: ${source.split("\n")[line - 1].trim()}`);
    }
    const [, type, clause, from] = statement;
    if (type) continue;
    const target = path.join(dir, from);
    if (clause === "*") {
      if (!fs.existsSync(`${target}.ts`)) throw new Error(`the imports map: ${from} is a star export with no .ts source`);
      readBarrel(`${target}.ts`, path.dirname(target));
      continue;
    }
    for (const raw of clause.slice(1, -1).split(",")) {
      const item = raw.trim();
      if (!item || item.startsWith("type ")) continue;
      const [local, exported = local] = item.split(/\s+as\s+/);
      rootMap[exported] = [`./${path.relative(path.join(here, "src"), target).split(path.sep).join("/")}.js`, local];
    }
  }
};
readBarrel(path.join(here, "src", "index.ts"), path.join(here, "src"));

// The release notes' Sources popup is the fourth (a source line loads it on first use, release-notes.tsx), built the same way and for the same reason: a
// page of releases draws no popup until a reader asks for one, so the popup, its positioning and Floating UI are not in ReleaseNotes' first load. It
// imports nothing of Basalt's (the page draws what it holds and hands it in), and Base UI's popover is inlined too: left external, an app's bundler
// finds Base UI's popover in both this lazy file and the static Popover (feedback.tsx) and makes it a shared chunk that every import of that module
// then loads (ReleaseIndex went from 31 KB to 144 KB for an accordion), because it assigns chunks before it shakes. Only React stays external.
const reactOnly = ["react", "react/*", "react-dom", "react-dom/*"];
// Base UI reads use-sync-external-store, which is CommonJS that requires React: an ES module cannot inline it (its require would fail in a browser), and
// left external it would be one more module shared with the static graph. Basalt needs React 19, which has useSyncExternalStore itself, and Base UI's
// selector path (with-selector) runs only before React 19, so the two are answered from React here.
const storeFromReact = {
  name: "store-from-react",
  setup(build) {
    build.onResolve({ filter: /^use-sync-external-store\/shim(\/with-selector)?(\.js)?$/ }, (args) => ({ path: args.path, namespace: "store-from-react" }));
    build.onLoad({ filter: /.*/, namespace: "store-from-react" }, (args) => ({
      contents: /with-selector/.test(args.path)
        ? 'import { useSyncExternalStore } from "react"; export function useSyncExternalStoreWithSelector(subscribe, getSnapshot, getServerSnapshot, selector) { return useSyncExternalStore(subscribe, () => selector(getSnapshot()), getServerSnapshot ? () => selector(getServerSnapshot()) : undefined); }'
        : 'export { useSyncExternalStore } from "react";',
      loader: "js",
    }));
  },
};

// The composer's tray (composer-tray.tsx, the chat round's PR 2) is one more lazy module, loaded by the composer only when it has a queue, and built the same
// way and for the same reason as a diagram's actions: its IconButtons, their morph engine and its Phosphor glyphs come inlined with it, so a composer that
// carries no files is what it was, and the tray shares no file with the rest of the package. Its copy of IconButton has its own contexts: the composer
// resets the card form round it anyway, so the tray's buttons take the size they take outside a card, as the composer's own do.
// Base UI is inlined too, as it is in the other lazy tooltips (the rail's, the stream's More, a failed message's): left external, an app's bundler found
// Base UI's tooltip (and the form context display.tsx reads) in both this file and the root's display chunk and put them in a chunk every root import
// loaded, with esbuild's CommonJS helpers for the store beside it (Badge alone went from 690 bytes to 117 KB; the tests-resume run of 29 Nov). A tray
// tooltip under a TooltipProvider still draws with the provider's own primitive (display.tsx's tooltip host), so it joins the app's delay group.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/composer-tray.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact, { name: "lazy-flight", setup(build) { build.onResolve({ filter: /^\.\/glyph-flight$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./glyph-flight.js", external: true } : undefined)); } }],
  // Like the command panel, the tray carries copies of Phosphor's icons (Retry, the kind glyphs, XCircle, and the key glyphs ⌘ ⌥ ⌃ its tooltips' chips
  // draw), so it carries Phosphor's whole MIT notice as a legal comment (/*!), which its licence requires beside any copy and a consumer's minifier keeps.
  banner: { js: `"use client";\n/*! ${trayPhosphorNotice}\n*/` },
});
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/release-sources.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact],
  banner: { js: `"use client";` },
});

// A stream message's More popover (stream-more.tsx) is built the same way as the Sources popup and for the same reason: a stream draws no popup until a
// reader on touch presses More, so Base UI's popover is inlined and the message's own import carries none of it.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/stream-more.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact],
  banner: { js: `"use client";` },
});

// A failed message's corner tooltip and popover (message-failed.tsx; chat round, PR 1, Astra's review of #193) are built the same way as the stream's More
// popover and for the same reason: a thread draws no popup until a message fails, so Base UI's tooltip and popover are inlined here and a Message's own
// import carries none of them.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/message-failed.tsx")],
  outdir: dist,
  external: reactOnly,
  // The fade port's row plates stay the package's own lazy modules, as the palette Select's do.
  plugins: [storeFromReact, { name: "lazy-peek", setup(build) { build.onResolve({ filter: /^\.\/(peek-plate|peek-popup)$/ }, (args) => (args.kind === "dynamic-import" ? { path: `${args.path}.js`, external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The palette choice's five-or-more form (cimip-gaps-3 T9, the decider's note on its size): a footer with two to four palettes never draws a Select, so
// the Select is inlined here and loaded only when the count is five or more. It takes the palette and its setter as props, so it reads no context of
// the main build (its icon set and palette scope are the shared ones, kept on global symbols).
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/palette-select.tsx")],
  outdir: dist,
  external: reactOnly,
  // The Select's plates (micro-details m4) stay the package's own lazy modules: this file asks for them as the main build does, and never inlines them.
  plugins: [storeFromReact, { name: "lazy-peek", setup(build) { build.onResolve({ filter: /^\.\/(peek-plate|peek-popup)$/ }, (args) => (args.kind === "dynamic-import" ? { path: `${args.path}.js`, external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The folded middle of a long Breadcrumbs path (the look port's M3, DECISIONS 497): Breadcrumbs loads it when a path folds, built the same way as the palette's
// Select, with the Menu inlined, so a path that never folds (and Link and Pagination beside it) carries no Menu. Breadcrumbs hands it the depth and the level.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/breadcrumbs-fold.tsx")],
  outdir: dist,
  external: reactOnly,
  // The package's own lazy modules the Menu reaches (the morph's flight, the plates for cut text) stay lazy: asked for as the main build does, never inlined.
  plugins: [storeFromReact, { name: "lazy-own", setup(build) { build.onResolve({ filter: /^\.\/(glyph-flight|peek-plate|peek-popup)$/ }, (args) => (args.kind === "dynamic-import" ? { path: `${args.path}.js`, external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The rail's tooltip for the version at the foot is the fifth (AppShell loads it when the rail shows a version), built the same way and, like the Sources
// popup, with Base UI's tooltip inlined, so the shell's own import is what it was. The composer's Send and FileRows' Retry and Remove load it too. Under an
// app's TooltipProvider the inlined Tooltip draws with the provider's own Base UI primitive (display.tsx, tooltipHostContext), so it takes the provider's
// delay and group; with no provider it uses its own copy.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/rail-tooltip.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact, { name: "lazy-flight", setup(build) { build.onResolve({ filter: /^\.\/glyph-flight$/ }, (args) => (args.kind === "dynamic-import" ? { path: "./glyph-flight.js", external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The anchored popover is the sixth (cimip-gaps-3 T2: Stat's hint and a rail stage's detail load it the first time one opens, lazy-popover.ts), built the
// same way and for the same reason as the Sources popup: Base UI's popover is inlined and nothing of Basalt's is imported (the level and layer are handed in),
// so a Stat or a StageRail that never opens one is what it was.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/anchored-popover.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact],
  banner: { js: `"use client";` },
});

// The trace's newest-first feed (trace-feed.tsx; the event-trace review of #229, Neon's size ruling) is one more lazy module, loaded the first time a root
// TraceList with order="newest" mounts, so an agent's turn and an oldest-first stream carry none of the gate, the release dock, the core arrow-up or the glyph
// engine. Built on its own with Basalt's own code inlined (the gate is newest-first.tsx's, which EventLog keeps in the static graph), React left external.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/trace-feed.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact, { name: "lazy-modules", setup(build) { build.onResolve({ filter: /^\.\/(glyph-flight|peek-plate|peek-popup)$/ }, (args) => (args.kind === "dynamic-import" ? { path: `${args.path}.js`, external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The date popup (blocks H1: the popover from 720 and the sheet under it, date-popup.tsx) is one more lazy module, loaded the first time a DateField or a
// folded Calendar opens one, so neither loads a popover or a dialog until then. Built in the main build it would reach the static graph's chunks (the
// E5 reason above), so it is built here with Basalt's own code inlined (the calendar, the sheet, Button) and, since the tests-resume run of 29 Nov, Base UI
// inlined too, as the release notes' Sources popup is and for its reason. Left external (so the sheet would be the app's one copy of Base UI's dialog), an
// app's bundler, which assigns shared chunks before it shakes, found Base UI's popover, dialog and button in both this file and the root's chunks and put
// them in chunks every root import loaded, with esbuild's CommonJS helpers for Base UI's store beside them in every import: Skeleton alone went from 382
// bytes to 120 KB, and a constant (CONFIRM_MS) from 169 to 957. Nesting holds with the copy: a popover or a sheet opened from inside a Basalt Dialog takes
// its picks and presses and closes alone on Escape, the dialog staying open (test/lazy-popups-nest.test.mjs), because Basalt's modal depth and host are
// read by the part and handed in. The palette scope and the icon set are global already. Its own copy of Button has its own WaitContext, as diagram-actions'
// has: nothing in the popup submits a form.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/date-popup.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact, { name: "lazy-modules", setup(build) { build.onResolve({ filter: /^\.\/(glyph-flight|peek-plate|peek-popup|date-popup)$/ }, (args) => (args.kind === "dynamic-import" ? { path: `${args.path}.js`, external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

// The bubble colors setting's popup (chat round, PR 4, message-tint-popup.tsx) is one more lazy module, loaded when a MessageTintPicker mounts, so placing the
// setting costs its IconButton up front and no tooltip, popover, sheet or slider. Built as the date popup is, for the same reason: Basalt's own code inlined
// (the popover, the sheet, the sliders, the callout, a preview Messenger) and Base UI inlined with it (left external, its tooltip, popover, dialog, slider and
// form context were shared into every root import's chunks: Badge alone at 117 KB in the tests-resume run of 29 Nov). The page's contexts it needs (the
// opener's level, the modal depth and host) are read by the picker and handed in; its DirectionProvider is its own copy's, so the sliders read it. Its
// tooltip draws with a TooltipProvider's own primitive where there is one (display.tsx's tooltip host), as the other lazy tooltips do.
await esbuild.build({
  bundle: true,
  format: "esm",
  platform: "neutral",
  target: "es2022",
  jsx: "automatic",
  logLevel: "warning",
  entryPoints: [path.join(here, "src/message-tint-popup.tsx")],
  outdir: dist,
  external: reactOnly,
  plugins: [storeFromReact, { name: "lazy-modules", setup(build) { build.onResolve({ filter: /^\.\/(glyph-flight|peek-plate|peek-popup|date-popup|message-failed|stream-more)$/ }, (args) => (args.kind === "dynamic-import" ? { path: `${args.path}.js`, external: true } : undefined)); } }],
  banner: { js: `"use client";` },
});

await esbuild.build({
  // One module per source file: with "sideEffects" limited to CSS, an app's bundler drops
  // every module it doesn't import (an app using Button never loads Menu, Base UI's menu or Shiki).
  // The core glyphs are modules of their own (src/glyphs), so an app that imports HomeGlyph bundles only HomeGlyph.
  entryPoints: [
    // index.ts is not bundled: it is a barrel of `export { … } from "./module"` and is written as one, below, so each export comes from the module that holds it.
    ...fs.readdirSync(path.join(here, "src")).filter((f) => /\.tsx?$/.test(f) && !f.endsWith(".d.ts") && !["command-panel.tsx", "glyph-flight.tsx", "diagram-motion.tsx", "diagram-motion-core.ts", "diagram-interop.ts", "diagram-viewer.tsx", "image-viewer-dialog.tsx", "diagram-actions.tsx", "composer-tray.tsx", "diagram-zoom-core.ts", "diagram-elk.ts", "release-sources.tsx", "rail-tooltip.tsx", "stream-more.tsx", "message-failed.tsx", "anchored-popover.tsx", "notification-shape.tsx", "peek-plate.ts", "peek-popup.ts", "palette-select.tsx", "date-popup.tsx", "message-tint-popup.tsx", "breadcrumbs-fold.tsx", "trace-feed.tsx", "index.ts"].includes(f)).map((f) => path.join(here, "src", f)),
    ...fs.readdirSync(path.join(here, "src", "glyphs")).filter((f) => /\.ts$/.test(f)).map((f) => path.join(here, "src", "glyphs", f)),
    // The service marks (DECISIONS 292, 2.6): one module a mark under dist/marks, at @srasyndicate/basalt/marks/<id>, never imported by the index, so an
    // app pays for the marks it imports and no others. Generated by marks/generate.mjs.
    ...fs.readdirSync(path.join(here, "src", "marks")).filter((f) => /\.ts$/.test(f)).map((f) => path.join(here, "src", "marks", f)),
    // Development tooling (the headroom and geometry checks): their own entries under dist/testing, imported by no component and not exported from the root.
    ...fs.readdirSync(path.join(here, "src", "testing")).filter((f) => /\.ts$/.test(f) && f !== "index.ts").map((f) => path.join(here, "src", "testing", f)),
    // Build tooling (the opt-in Phosphor weights plugin): its own entry under dist/tooling, at @srasyndicate/basalt/phosphor.
    ...fs.readdirSync(path.join(here, "src", "tooling")).filter((f) => /\.ts$/.test(f)).map((f) => path.join(here, "src", "tooling", f)),
  ],
  define: { __PHOSPHOR_NOTICE__: JSON.stringify(phosphorNotice), __BASALT_ROOT_MAP__: JSON.stringify(JSON.stringify(rootMap)) },
  plugins: [{ name: "lazy-modules", setup(build) { build.onResolve({ filter: /^\.\/(command-panel|glyph-flight|diagram-motion|diagram-viewer|image-viewer-dialog|diagram-layout|diagram-text|diagram-actions|composer-tray|diagram-elk|release-sources|rail-tooltip|stream-more|message-failed|anchored-popover|notification-shape|peek-plate|peek-popup|palette-select|date-popup|message-tint-popup|breadcrumbs-fold|trace-feed)$/ }, (args) => (args.kind === "dynamic-import" ? { path: `${args.path}.js`, external: true } : undefined)); } }],
  outdir: dist,
  bundle: true,
  splitting: true,
  // Beside the entries, not in a folder: the lazy panel is imported as "./command-panel.js" from wherever its importer lands.
  chunkNames: "[name]-[hash]",
  format: "esm",
  platform: "neutral",
  target: "es2022",
  // The "use client" directive is added after the build, to the modules that need it (below).
  jsx: "automatic",
  external,
  logLevel: "warning",
});

// The package entry is a barrel with no directive of its own, so a React Server Component can import a function or a constant from it: each export is
// re-exported from the module that holds it, and that module is a client module (it has the directive) only if it draws or holds state. Bundled, the
// entry would hold every component's code and have to be one client module whole. Written as it is in src/index.ts, with the extensions Node and bundlers need.
const barrel = await esbuild.transform(fs.readFileSync(path.join(here, "src", "index.ts"), "utf8"), { loader: "ts", format: "esm", target: "es2022" });
fs.writeFileSync(path.join(dist, "index.js"), barrel.code.replace(/\bfrom "(\.\/[^"]+)"/g, 'from "$1.js"'));
// The testing entry (`@srasyndicate/basalt/testing`) is a barrel too, so headroom.js and geometry.js stay standalone with no shared root chunk.
const testingBarrel = await esbuild.transform(fs.readFileSync(path.join(here, "src", "testing", "index.ts"), "utf8"), { loader: "ts", format: "esm", target: "es2022" });
fs.mkdirSync(path.join(dist, "testing"), { recursive: true });
fs.writeFileSync(path.join(dist, "testing", "index.js"), testingBarrel.code.replace(/\bfrom "(\.\/[^"]+)"/g, 'from "$1.js"'));

// With code splitting, esbuild leaves a bare `import "./chunk-….js";` in a file whose chunk it imported and then used nothing from (a
// component's helper that only another entry draws). The package declares its JavaScript free of side effects, so an app's bundler drops
// each of them, and esbuild says so with an `ignored-bare-import` warning on every build (16 of them for an app that imports Button).
// Nothing a module needs is lost: every chunk that holds code is still imported by name from some file, which is checked here.
const chunkImport = /^import "\.\/(chunk-[A-Z0-9]+\.js)";\n/gm;
const built = fs.readdirSync(dist).filter((f) => f.endsWith(".js"));
for (const file of built) {
  const source = fs.readFileSync(path.join(dist, file), "utf8");
  const stripped = source.replace(chunkImport, "");
  if (stripped !== source) fs.writeFileSync(path.join(dist, file), stripped);
}
const imported = built.map((file) => fs.readFileSync(path.join(dist, file), "utf8")).join("\n");
for (const chunk of built.filter((f) => f.startsWith("chunk-"))) {
  if (imported.includes(`"./${chunk}"`)) continue;
  // The one chunk nothing imports by name is a source file with no runtime code (types only): it holds nothing but comments, and goes.
  if (fs.readFileSync(path.join(dist, chunk), "utf8").replace(/\/\/.*|\s/g, "") !== "") throw new Error(`${chunk} holds code and is imported by no file once its bare imports are gone`);
  fs.rmSync(path.join(dist, chunk));
}

// A React Server Component can use what a module exports only if the module is not a client module: a function or a constant imported from one is a
// reference there (`formatStamp()` throws, `CONFIRM_MS / 1000` is NaN). So `"use client"` goes on the modules that draw or hold state, and only on them: a module
// whose own code, and the shared chunks it imports, import none of React, Base UI, Phosphor or cmdk holds no component and no hook, and carries none. A chunk
// never carries it (an app reaches a chunk only through a module). Another module a file imports decides for itself. The package's "index" is a barrel that
// imports React nowhere, so it has none: every component it re-exports comes from a module that has it. Which modules those are is checked by the packed
// consumer (scripts/verify-packages.mjs) and by test/server-modules.test.mjs.
const clientImport = /^(react|react-dom|@base-ui|@phosphor-icons|cmdk)(\/|$)/;
const staticImports = (source) => [...source.matchAll(/(?:\bfrom|^import)\s*"([^"]+)"/gm)].map((match) => match[1]);
const needsClient = (file, seen = new Set()) => {
  if (seen.has(file)) return false;
  seen.add(file);
  return staticImports(fs.readFileSync(path.join(dist, file), "utf8")).some((specifier) => clientImport.test(specifier) || (/^\.\/chunk-/.test(specifier) && needsClient(specifier.slice(2), seen)));
};
for (const file of fs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith(".js") && !path.basename(f).startsWith("chunk-") && !["command-panel.js", "glyph-flight.js", "diagram-motion.js", "diagram-interop.js", "diagram-viewer.js", "image-viewer-dialog.js", "diagram-actions.js", "composer-tray.js", "diagram-elk.js", "release-sources.js", "rail-tooltip.js", "anchored-popover.js", "notification-shape.js", "peek-plate.js", "peek-popup.js", "palette-select.js", "date-popup.js", "message-tint-popup.js", "breadcrumbs-fold.js", "trace-feed.js"].includes(f))) {
  const code = fs.readFileSync(path.join(dist, file), "utf8");
  if (needsClient(file)) fs.writeFileSync(path.join(dist, file), `"use client";\n${code}`);
}

// A lazy module (one a sibling reaches by `import("./x.js")`) is an entry of its own in an app's bundle, and an app's bundler assigns shared chunks before
// it shakes, so whatever the lazy module reaches through a dist chunk lands in a chunk that every root import loads (cimip-gaps-3 E5: diagram-actions.js
// built here reached Button's chunk, and formatRunTime went from 649 bytes to 19,114). So a chunk a lazy module reaches may import React and nothing else:
// no other chunk, no Base UI, Phosphor, cmdk or Shiki. A lazy module that needs more is built on its own above, with what it needs inlined.
{
  const topImports = (source) => [...source.matchAll(/^import\s[^;"]*?"([^"]+)"/gm)].map((match) => match[1]);
  const reactOnlyImport = /^(react|react-dom)(\/|$)/;
  const files = fs.readdirSync(dist).filter((f) => f.endsWith(".js"));
  const lazy = new Set(files.flatMap((file) => [...fs.readFileSync(path.join(dist, file), "utf8").matchAll(/\bimport\(\s*"\.\/([^"/]+\.js)"\s*\)/g)].map((match) => match[1])));
  for (const file of lazy) {
    for (const chunk of topImports(fs.readFileSync(path.join(dist, file), "utf8")).filter((specifier) => /^\.\/chunk-/.test(specifier))) {
      const beyond = topImports(fs.readFileSync(path.join(dist, chunk), "utf8")).filter((specifier) => !reactOnlyImport.test(specifier));
      if (beyond.length) throw new Error(`the lazy ${file} imports ${chunk.slice(2)}, which imports ${beyond.join(", ")}: an app's bundler would put that in a chunk every root import loads. Build ${file} on its own (as diagram-actions is) or keep what it shares to React-only code`);
    }
  }
}

execFileSync(path.join(path.dirname(require.resolve("typescript/package.json")), "bin", "tsc"), ["-p", here], { stdio: "inherit" });

// The declarations name their siblings as Node's resolution needs ("./glyph-set.js"), so an app type-checked under node16 or nodenext can name a glyph.
// The rule, and why, is declaration-specifiers.mjs (its test runs the same code): only real module specifiers, never a comment. A specifier that names
// nothing in dist fails the build, as a declaration that points nowhere would fail an app.
{
  const { nodeSpecifier, rewriteSpecifiers } = await import(pathToFileURL(path.join(here, "declaration-specifiers.mjs")).href);
  for (const file of fs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith(".d.ts"))) {
    const source = fs.readFileSync(path.join(dist, file), "utf8");
    const written = rewriteSpecifiers(source, nodeSpecifier(fs, path, path.dirname(path.join(dist, file)), file));
    if (written !== source) fs.writeFileSync(path.join(dist, file), written);
  }
}

// The two head scripts as files (dist/head/theme.js and dist/head/loops.js), for an app whose content policy forbids an inline script (`script-src 'self'`): it
// serves the file from its own origin and loads it with a plain `<script src>` in `<head>` (no `async`, `defer` or `type="module"`, which would run it after the
// first frame). Each file is the exported string itself, character for character (test/content-policy.test.mjs), so the two forms never drift.
const { themeBootstrap } = await import(pathToFileURL(path.join(dist, "theme-bootstrap.js")).href);
const { loopsBootstrap } = await import(pathToFileURL(path.join(dist, "loops-bootstrap.js")).href);
fs.mkdirSync(path.join(dist, "head"), { recursive: true });
fs.writeFileSync(path.join(dist, "head", "theme.js"), themeBootstrap);
fs.writeFileSync(path.join(dist, "head", "loops.js"), loopsBootstrap);
// The palette's head script as a file (cimip-gaps-3 T9): it reads its ids, default and URL policy from three metas placed before it (paletteMetas), with the
// same logic and precedence as paletteBootstrap's inline script, so a page under `script-src 'self'` gets the same first frame.
const { paletteHeadFile } = await import(pathToFileURL(path.join(dist, "palette-bootstrap.js")).href);
fs.writeFileSync(path.join(dist, "head", "palette.js"), paletteHeadFile);

// The accent classes are generated with the tokens and ship with the components, whose Badge is the one reader of them.
const accents = fs.readFileSync(require.resolve("@srasyndicate/basalt-tokens/accents.css"), "utf8");
// `%glyph-mask:name%` in the stylesheet is a core glyph's drawing as a mask (glyph-mask.mjs).
const { withGlyphMasks } = await import(pathToFileURL(path.join(here, "glyph-mask.mjs")).href);
// Basalt's own palette block and the palette choice's first-frame rules for basalt (cimip-gaps-3 T9) ship with the components too; a palette's own CSS is opt-in
// (palettes/<id>.css, written by paletteCss in the tokens package).
const paletteBase = fs.readFileSync(require.resolve("@srasyndicate/basalt-tokens/palette-base.css"), "utf8");
const components = `${withGlyphMasks(fs.readFileSync(path.join(here, "src/styles/components.css"), "utf8"))}\n${accents}\n${paletteBase}`;

// Geist Sans and Mono, variable (SIL OFL 1.1, licence shipped beside the files).
const geist = path.join(packageDir("geist"), "dist", "fonts");
fs.mkdirSync(path.join(dist, "fonts"), { recursive: true });
for (const [dir, file] of [["geist-sans", "Geist-Variable.woff2"], ["geist-mono", "GeistMono-Variable.woff2"]]) {
  fs.copyFileSync(path.join(geist, dir, file), path.join(dist, "fonts", file));
}
fs.copyFileSync(path.join(packageDir("geist"), "LICENSE.txt"), path.join(dist, "fonts", "OFL.txt"));
const fonts = [
  "/* Geist Sans and Geist Mono, variable fonts. SIL Open Font License 1.1: see fonts/OFL.txt. */",
  '@font-face { font-family: "Geist"; src: url("./fonts/Geist-Variable.woff2") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }',
  '@font-face { font-family: "Geist Mono"; src: url("./fonts/GeistMono-Variable.woff2") format("woff2"); font-weight: 100 900; font-style: normal; font-display: swap; }',
  "/* Geist Fallback: a local face that stands in for Geist until it arrives, so the swap moves a page as little as it can (DECISIONS 137). One face",
  "   per Basalt weight, because Arial has a regular and a bold and Geist's three weights differ in width: size-adjust is Geist's width over",
  "   Arial's, measured on the Geist file above (400: 102.4%, 500: 104.7%, 600 against Arial Bold: 99.5%, on 3,100 characters of English), and",
  "   the overrides are Geist's own ascent (1.005em) and descent (0.295em) divided by that size-adjust, so a baseline sits where Geist's will. It",
  "   reduces the shift and does not promise the same wrap at every width: a line within a percent of Geist's width can still break elsewhere. Where",
  "   Arial is not installed the next family in font-family-sans answers. */",
  '@font-face { font-family: "Geist Fallback"; src: local("Arial"), local("ArialMT"); font-weight: 400; font-style: normal; size-adjust: 102.4%; ascent-override: 98.1%; descent-override: 28.8%; line-gap-override: 0%; }',
  '@font-face { font-family: "Geist Fallback"; src: local("Arial"), local("ArialMT"); font-weight: 500; font-style: normal; size-adjust: 104.7%; ascent-override: 96%; descent-override: 28.2%; line-gap-override: 0%; }',
  '@font-face { font-family: "Geist Fallback"; src: local("Arial Bold"), local("Arial-BoldMT"); font-weight: 600; font-style: normal; size-adjust: 99.5%; ascent-override: 101%; descent-override: 29.6%; line-gap-override: 0%; }',
  "",
].join("\n");
fs.writeFileSync(path.join(dist, "fonts.css"), fonts);
const tokens = fs.readFileSync(require.resolve("@srasyndicate/basalt-tokens/tokens.css"), "utf8");
// The two style sheets ship without their comments and whitespace (minify-css.mjs); the commented source stays in the repository and in the demo page below.
fs.writeFileSync(path.join(dist, "components.css"), minifyCss(components));
fs.writeFileSync(path.join(dist, "styles.css"), minifyCss(`${tokens}\n${components}`));
// The palette selector inventory (cimip-gaps-3 T10, build answer 6): every selector the stylesheet holds that names data-palette or a scope requires a
// palette other than basalt, or is one main has; the build throws otherwise, and on none at all.
{
  const { assertPaletteSelectors, MAIN_PALETTE_SELECTORS } = await import("../../scripts/palette-selectors.mjs");
  console.log(`palette selector inventory: ${assertPaletteSelectors(fs.readFileSync(path.join(dist, "styles.css"), "utf8"), MAIN_PALETTE_SELECTORS, "styles.css")} selectors in styles.css, each requiring a tint or main's own`);
}
// The consumer lint's view of this release (lint/manifest.mjs): every component, its props and the values its fix-it messages print, so `basalt-lint`
// and the shareable Stylelint config read the same contract without a parser. No module imports it.
{
  const { buildManifest } = await import("./lint/manifest.mjs");
  fs.writeFileSync(path.join(dist, "lint-manifest.json"), `${JSON.stringify(buildManifest(await import("oxc-parser"), dist))}\n`);
}

// The page base: one source (the tokens package's), two doors. Opt-in, so styles.css never includes it.
fs.copyFileSync(require.resolve("@srasyndicate/basalt-tokens/base.css"), path.join(dist, "base.css"));

// The demo page: every component, both themes, bundled with React for the browser tests.
const demo = path.join(here, ".demo");
fs.mkdirSync(demo, { recursive: true });
await esbuild.build({
  entryPoints: [path.join(here, "test/demo.tsx")],
  outfile: path.join(demo, "demo.js"),
  bundle: true,
  format: "esm",
  platform: "browser",
  target: "es2022",
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "warning",
});
fs.cpSync(path.join(dist, "fonts"), path.join(demo, "fonts"), { recursive: true });
// The demo draws with the sheet as it ships (styles.css, comments and whitespace out), so the pixel proof of a build compares what an app gets.
fs.writeFileSync(path.join(demo, "styles.css"), `${fonts}\n${fs.readFileSync(path.join(dist, "styles.css"), "utf8")}`);
fs.writeFileSync(
  path.join(demo, "index.html"),
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Basalt components</title>
<link rel="stylesheet" href="styles.css"><style>
body{margin:0;background:var(--basalt-surface-page);font-family:var(--basalt-font-family-sans)}
.themes{display:grid;grid-template-columns:1fr 1fr}
.theme{background:var(--basalt-surface-page);color:var(--basalt-text-primary);padding:32px;display:flex;flex-direction:column;gap:24px;min-width:0}
.row{display:flex;gap:8px;align-items:center;flex-wrap:wrap}
.h{margin:0;font:var(--basalt-font-weight-semibold) var(--basalt-text-sm-size)/var(--basalt-text-sm-line-height) var(--basalt-font-family-sans);color:var(--basalt-text-secondary)}
@media (max-width:900px){.themes{grid-template-columns:1fr}.theme{padding:16px}}
</style></head><body><div id="root"></div><script type="module" src="demo.js"></script></body></html>\n`,
);
console.log("basalt components built");
