// An app pays only for what it imports: dist is one module per source file, and the package
// declares only its CSS as side effects. Guards the regression where Shiki's grammars (≈1 MB)
// landed in every bundle, even one importing just Button.
import assert from "node:assert/strict";
import nodeFs from "node:fs";
import path from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import * as esbuild from "esbuild";

import { MARGIN, TABLE, measureExport, measurePackage, measureStyles, measureSubpaths, runtimeExports } from "./export-sizes.mjs";

const here = path.dirname(fileURLToPath(import.meta.url));
const pkg = path.join(here, "..");

async function bundle(name) {
  const result = await esbuild.build({
    stdin: { contents: `import { ${name} } from "./dist/index.js"; console.log(${name.split(", ").join(", ")});`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: true, format: "esm", write: false, metafile: true,
    external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  // files that contribute bytes; the metafile also lists ones parsed then shaken away
  const used = Object.values(result.metafile.outputs)[0].inputs;
  return { bytes: result.outputFiles[0].contents.length, inputs: Object.keys(used).filter((f) => used[f].bytesInOutput > 0) };
}

/**
 * What an app that splits its bundle loads up front for one root import: the entry and every chunk it imports
 * statically, all the way down (dynamic imports excluded, and React). The entry file alone understates it, because
 * esbuild moves code shared with a lazy entry into chunks the entry imports.
 */
async function graph(name) {
  const result = await esbuild.build({
    stdin: { contents: `import { ${name} } from "./dist/index.js"; console.log(${name});`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: true, format: "esm", splitting: true, outdir: path.join(pkg, ".bundle-check"), write: false, metafile: true,
    external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  const outputs = result.metafile.outputs;
  const entry = Object.keys(outputs).find((file) => outputs[file].entryPoint === "<stdin>");
  const seen = new Set();
  const visit = (file) => {
    if (seen.has(file)) return;
    seen.add(file);
    for (const imported of outputs[file].imports) if (!imported.external && imported.kind !== "dynamic-import") visit(imported.path);
  };
  visit(entry);
  const files = [...seen];
  const inputs = [...new Set(files.flatMap((file) => Object.entries(outputs[file].inputs).filter(([, input]) => input.bytesInOutput > 0).map(([input]) => input)))];
  return { bytes: files.reduce((sum, file) => sum + outputs[file].bytes, 0), chunks: files.length, inputs, entryBytes: outputs[entry].bytes };
}

/**
 * What an app fetches after its first paint for one import under splitting: every file reached only by a dynamic import (the glyph engine's file, and for
 * a CodeBlock the grammars), counted once, with the files it shares with the static graph left out. `names` is the import list.
 */
async function lazyGraph(names, extra = "") {
  const result = await esbuild.build({
    stdin: { contents: `import { ${names} } from "./dist/index.js"; console.log(${names}); ${extra}`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: true, format: "esm", splitting: true, outdir: path.join(pkg, ".bundle-check"), write: false, metafile: true,
    external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  const outputs = result.metafile.outputs;
  const entry = Object.keys(outputs).find((file) => outputs[file].entryPoint === "<stdin>");
  const seen = new Set();
  const visit = (file) => { if (seen.has(file)) return; seen.add(file); for (const imported of outputs[file].imports) if (!imported.external && imported.kind !== "dynamic-import") visit(imported.path); };
  visit(entry);
  const lazy = new Set();
  const visitLazy = (file) => { if (seen.has(file) || lazy.has(file)) return; lazy.add(file); for (const imported of outputs[file].imports) if (!imported.external) visitLazy(imported.path); };
  for (const file of seen) for (const imported of outputs[file].imports) if (imported.kind === "dynamic-import" && !imported.external) visitLazy(imported.path);
  const engine = [...lazy].filter((file) => Object.keys(outputs[file].inputs).some((input) => /glyph-flight/.test(input)));
  return { bytes: engine.reduce((sum, file) => sum + outputs[file].bytes, 0), files: engine.length };
}

// DECISIONS 260 (busy controls, under DECISIONS 246: a raise a decided feature needs is allowed, and said with its numbers): every Button, IconButton and TextButton now waits for a
// promise from its handler, so the wait (wait.ts: the 300/400ms mark, the press guard, the form's wait and the joined ref, 1,119 bytes minified after a trim from 1,266) is in each one's static
// graph. Measured after the trim, each limit the measurement rounded up to the next 50: Button 17,379 (16,150 to 17,400), CopyButton 18,292 (to 18,300), DirectoryList 19,739 (to 19,750),
// Drawer 17,928 (to 17,950), NotificationCentre 147,283 (to 147,300), PeriodStepper 17,671 (to 17,700), Reveal 19,335 (to 19,350), TextButton 10,291 (9,200 to 10,300), the toolbar set
// 58,309 (to 58,350). Review fix (Astra): a handler on the element given as `render` is taken into the press (takeClick, about 250 bytes), so each rose again:
// Button 17,631 (to 17,650), CopyButton 18,545 (18,550), DirectoryList 19,991 (20,000), Drawer 18,180 (18,200), NotificationCentre 147,581 (147,600), PeriodStepper 17,923
// (17,950), Reveal 19,587 (19,600), TextButton 10,555 (10,600), the toolbar set 58,604 (58,650).
// The repo review (23 Nov 2026, engineering fixes; limits are soft, the owner's word): takeClick waits for both of two promised handlers to settle before it frees a
// press (Promise.allSettled, about 90 bytes in every button's graph), the modal guard survives a changed ref and watches for outside controls, a required Field reaches
// Select, and LinkTabs checks a destination before it navigates. Measured, each limit rounded up to the next 50: Button 17,741 (17,750), CopyButton 18,655 (18,700),
// DirectoryList 20,118 (20,150), Drawer 18,290 (18,300), NotificationCentre 152,654 (152,700), PeriodStepper 18,033 (18,050), Reveal 19,716 (19,750), TextButton
// 10,665 (10,700), the toolbar set 58,706 (58,750), LinkTabs 142,054 (142,100), SearchDialog 89,168 (89,200). The safe-sinks rule (the owner, Fable, Astra and Muse): LinkTabs checks with
// safeHref before onNavigate, 142,115 (142,150); the modal guard looks only at what is added and skips portals and the toasts, SearchDialog 89,530 (89,550).
// Merged with main after PR #127 (DECISIONS 326's text-toggle seat, about 185 bytes on every Button) the two raises add up, measured on the merged tree, each
// limit rounded up to the next 50: Button 17,939 (17,950), CopyButton 18,853 (18,900), DirectoryList 20,316 (20,350), Drawer 18,488 (18,500), NotificationCentre
// 152,857 (152,900), Reveal 19,914 (19,950), TextButton 11,516 (11,550), the toolbar set 58,907 (58,950), LinkTabs 142,115 (142,150), Terminal 41,704 (41,750),
// RunTimeline 41,838 (41,850).
// DECISIONS 221 (the owner: "size limits can be raised yes"): Button 15,600 to 16,150 and Reveal 18,000 to 18,100 (here), the toolbar set 56,050 to 56,350, Terminal 26,600 to 27,000, Pagination
// 21,600 to 21,750 and NotificationCentre 141,850 to 142,150 with the plugin (below and icons.test.mjs): the controls now draw a core glyph through the morph, and the part every control carries
// (control-icon.tsx, about 780 bytes in Button) is in each one's static graph; the engine itself is lazy, with its own limit. Measured: Button 16,119, Reveal 18,076, the toolbar set 56,336,
// Terminal 26,956, Pagination 21,719, NotificationCentre 142,101; each limit is the measurement rounded up to the next 50.
// The whole static chunk graph, under splitting, for single imports. CommandMenu's lazy panel must not drag the
// keyboard machinery, the icons or anything else into an import that never mentions it.
// DECISIONS 326: a text toggle's seat holds its glyph and hands over to the check (button.tsx), about 185 bytes on every Button: Button 17,835 (17,650 to 17,850), Drawer 18,384 (18,200 to 18,400).
// Raised in DECISIONS 336 (reserved room), each to its measured size rounded up to the next 50, measured again merged with main at db0bc418 (#129 to #131): Button's `edge` and its words form's done seat (DoneSeat, so a copy with words keeps them) reach every Button-based export: Button 17,950 to 18,550, Drawer 18,500 to 19,100 (from main's).
// cimip-gaps-3 E5: E1 had raised this limit to main's measure, because PR #143 built the lazy diagram-actions.js in the main build, so it imported
// Button's dist chunk and an app's bundler put Button and Base UI's button in a chunk every root import loaded. diagram-actions is built on its own now
// (build.mjs), and the limit is the measure on the E5 branch, rounded up to the next 50: Sparkline 23,197 on main, 4,765 (23,200 to 4,800).
// cimip-gaps-3 T2 (measured with this file's own graph() and bundle() on origin/main (ac962cec, and the same on c67926bf) and on the T2 head; each limit the head's measure rounded up to the
// next 50, raised only by the increase): Sparkline 4,765 on main, 9,060 on the head (4,800 to 9,100: the side scale from the data's own range, the real-pixel plot and its
// ResizeObserver, times and their lane by formatClock and formatDay, two marks and their key, and the image's name from the data).
// cimip-gaps-3 t4 (forms and controls), measured with this file's own graph() on origin/main ac962cec and again on c67926bf (the same figures), and on the t4 head; each limit raised by the increase alone.
// Reserve's `block` and its development check (Reserve is in Button, so in everything that draws one) add 117 to 120 bytes: Button 18,544 to 18,662 (18,550 to 18,668),
// Drawer 19,106 to 19,224 (19,100 to 19,218; main was already 6 over its limit), NotificationCentre 153,260 to 153,378 (153,300 to 153,418), DirectoryList 20,925 to 21,043
// (20,950 to 21,068), Reveal 20,521 to 20,639 (20,550 to 20,668), CopyButton 19,485 to 19,603 (19,500 to 19,618), ReleaseNotes 68,405 to 68,523 (68,450 to 68,568), StageBadge
// 5,414 to 5,531 (5,450 to 5,567), RunTimer 6,091 to 6,209 (6,100 to 6,218), RunStage 22,181 to 22,301 (22,200 to 22,320), StageList with RunStage 22,948 to 23,066 and StageRail
// with RunStage 22,900 to 23,018 (22,950 to 23,068 each), the toolbar set 59,197 to 59,330 (59,200 to 59,333). FilterResult's `spoken` and `reserve` and Reserve: SearchDialog
// 89,981 to 90,327 (89,950 to 90,296; main was already 31 over). OptionChip's count and its seat: OptionChips 37,972 to 38,517 (38,400 to 38,945).
// The stream's merge (cimip-gaps-3 T1, T2, T3, T4 and T6 in one tree, DECISIONS 394), measured with this file's graph() on origin/main 6a78d57c and on the combined head:
// Button 18,544 to 18,672 (+128: T4's Reserve block and the stream's other shared bytes; main's 18,550 to 18,678). Drawer was over its limit on main before
// this stream (19,106 against 19,100); it measures 19,234 on the combined head, so its limit is that figure and a small margin, 19,250.
// cimip-gaps-3 t7 (cut content fades, DECISIONS 399), measured with this file's graph() and bundle() on origin/main 4e438ecb and on the t7 head; each limit rises by
// the increase alone: scroll-fade.ts (the band, the strips, the protected item, the two-axis reveal, about 5.8 KB) and the ports' helpers (fade-port.tsx, the
// keyboard stop). Re-measured after Astra's fix pass 1 (the Listbox's kept option, the popover port's name, the status peek's kept port), and again on the
// merge with origin/main 8b090549 (T5, which moved none of these five: the same main figures): Listbox 3,358 to 10,173 (+6,815: 3,400 to 10,215); SearchDialog 90,327 to 98,748 (+8,421: 90,350 to 98,771, its dialog's and results' fade);
// NotificationCentre 156,110 to 164,955 (+8,845: 156,150 to 164,995); Text 17,568 to 23,692 (+6,124: 17,600 to 23,724, the lazy peek plate's status port
// inlined by bundle(); built on its own so no root import's graph carries the fade); Terminal 43,980 to 50,042 (+6,062: 43,991 to 50,053).
// cimip-gaps-3 E6 (G161, IconButton's `icon` as an element, told apart by React.isValidElement (a runtime React import in button.js, +25 in every graph that holds a
// Button) and drawn inert in the glyph's place; this file's graph() on origin/main 1b4749df, again on d8c9ac79 with the same figures, and on the E6 head):
// Button 18,672 on main, 18,697 with E6 (+25), so 18,678 to 18,703; Drawer 19,234 to 19,259 (+25), so 19,250 to 19,275.
// micro-details m2 (DECISIONS 419), measured with this file's own graph() and bundle() on origin/main 79453efb and on the m2 head; each limit rises by the increase alone: NumberTicker's default format goes through formatNumber (number-format.ts). Sparkline's graph 9,060 to 9,696 (+636; 9,100 to 9,736).
// micro-details m7 (DECISIONS 405, 409), measured with this file's own graph() on origin/main d67696d1 and on the m7 head; the limit rises by the increase alone:
// Drawer's finalFocus (the record of where focus came from, read from focusin and focusout, and the close that returns it), 19,259 to 20,148 (+889; 19,275 to 20,164).
// m7 fix pass 1 (Astra): the section's own onFocus and onBlur in place of a listener effect, and finalFocus read from the closing render: 19,936 (+677 on
// main's 19,259), so the limit is 19,275 + 677 = 19,952. Re-measured at the merge with origin/main f754e174: main 19,271, the head 19,948 (+677), so it stands.
// cimip-gaps-3 T9 (palettes, DECISIONS 403), measured with this file's own graph() and bundle() on origin/main ea1e6ce8 and on the T9 head merged with it
// (after fix pass 4); each limit rises by the increase alone: every Icon looks its glyph or slot up once in the nearest icon set (icon-set.tsx, with its
// shared context), a toggle decides its seat from the drawn glyph, a portalled part reads its palette scope (palette-scope.ts), and a cut Text's plate takes
// its opener's scope and, under a palette, its own ink. Button 18,709 to 19,292 (+583; 18,703 to 19,286, already over on main), Drawer 19,948 to 20,531 (+583; 19,952 to 20,535), SearchDialog 99,491 to 100,327 (+836; 99,492 to 100,328), TextButton 11,528 to 11,959 (+431; 11,550 to 11,981), LinkTabs 153,687 to 154,437 (+750; 146,522 to 147,272, already over on main), Text 27,470 to 27,741 (+271; 27,471 to 27,742), Toolbar, ToolbarButton, ToolbarIconButton, ToolbarLink, ToolbarInput, ToolbarGroup, ToolbarSeparator 59,482 to 60,088 (+606; 59,473 to 60,079, already over on main), PeriodStepper 18,426 to 18,945 (+519; 18,430 to 18,949), ShareBar 8,458 to 8,832 (+374; 8,500 to 8,874), DirectoryList 21,090 to 21,672 (+582; 21,103 to 21,685), Reveal 20,686 to 21,268 (+582; 20,678 to 21,260, already over on main), CopyButton 19,650 to 20,234 (+584; 19,653 to 20,237), ReleaseIndex 31,224 to 31,599 (+375; 31,239 to 31,614), ReleaseNotes 68,887 to 69,489 (+602; 68,999 to 69,601), StageMark 22,797 to 23,323 (+526; 22,846 to 23,372), RunStage 40,759 to 41,402 (+643; 40,760 to 41,403), StageList, RunStage 42,014 to 42,657 (+643; 42,015 to 42,658), StageRail, RunStage 42,359 to 43,002 (+643; 42,360 to 43,003).
// Take A′ PR 2, cards (the a2 council's item 2), measured with this file's own graph() on origin/main 3ee1d58a and on the PR 2 head after fix pass 1
// (Astra's review); each limit rises by the increase alone, so a limit main was already over keeps main's own overrun: a control takes its size from the card's
// form where it names none (useControlSize, the control and button defaults and the card context in layers.ts, read by Button, IconButton and the fields), a
// CardFooter's default reaches its buttons alone, and a popup, a modal or a composer resets the card context. Main to head: Button 19,292 to 19,482 (+190; 19,286 to 19,476); Drawer 20,531 to 20,722 (+191; 20,535 to 20,726); SearchDialog 100,327 to 100,705 (+378; 100,328 to
// 100,706); LinkTabs 154,437 to 154,596 (+159; 147,272 to 147,431); ToastProvider 102,603 to 102,791 (+188; 101,750 to 101,938); NotificationCentre 169,542 to
// 169,933 (+391; 168,662 to 169,053); the toolbar set 60,088 to 60,287 (+199; 60,079 to 60,278); PeriodStepper 18,945 to 19,133 (+188; 18,949 to 19,137);
// DirectoryList 21,672 to 21,862 (+190; 21,685 to 21,875); Reveal 21,268 to 21,458 (+190; 21,260 to 21,450); CopyButton 20,234 to 20,425 (+191; 20,237 to
// 20,428); ReleaseNotes 69,489 to 69,859 (+370; 69,601 to 69,971); RunStage 41,402 to 41,671 (+269; 41,403 to 41,672); StageList with RunStage 42,657 to 42,926
// (+269; 42,658 to 42,927); StageRail with RunStage 43,002 to 43,271 (+269; 43,003 to 43,272); Stats with Stat 12,215 to 12,484 (+269; 11,966 to 12,235);
// Terminal 51,363 to 51,535 (+172; 50,183 to 50,355).

// The confirmation colour (DECISIONS 468, PR #200; the limits are soft, the owner's word), measured with a copy of this file's graph() on origin/main
// e8134346 and on the head (not by running this file: tests are paused, DECISIONS 359, and that copy puts main over several limits already); each limit rises by
// the increase alone: a done seat's phase hook (confirm-ink.ts, its glyph-name check and duration-slow) and the morph
// predicate the seat reads while rendering, in every graph that holds a Button. Button 19,476 to 19,959 (+483); Drawer 20,726 to 21,210 (+484); LoopsToggleIcon 20,000 to 20,499 (+499); SheetHeader 82,000 to 82,499 (+499); SearchDialog 100,706 to 101,204 (+498); useConfirm 800 to 804 (+4); CONFIRM_MS 400 to 404 (+4); ToastProvider 101,938 to 102,424 (+486); NotificationCentre 169,053 to 169,601 (+548); Toolbar set 60,278 to 60,824 (+546); ReleaseNotes 69,971 to 70,453 (+482).
// Then fix pass 2 (Astra's red team of #200): the done seat keeps the last change it showed, so the colour's timing and a done glyph replaced while done
// stays on (a refused copy retried within its window) crossfade from it; measured the same way on f7b05aa7 and on the fix, each limit rising by the
// increase alone. Button 19,959 to 20,286 (+327); Drawer 21,210 to 21,537 (+327); LoopsToggleIcon 20,499 to 20,830 (+331); SheetHeader 82,499 to 82,829 (+330); SearchDialog 101,204 to 101,536 (+332); ToastProvider 102,424 to 102,750 (+326); NotificationCentre 169,601 to 169,933 (+332); Toolbar set 60,824 to 61,154 (+330); ReleaseNotes 70,453 to 70,781 (+328). (LoopsToggle, +330, stays under its 40,000.)
// The look port, M1 (DECISIONS 497, rule 1), measured with this file's own graph() on origin/main 6d487238 and on the head (not by running this file,
// DECISIONS 359): `Kbd plain` adds 52 to Kbd's static graph, 11,784 to 11,836; main was already over its 11,000, so the limit rises by the increase alone, to 11,052.
// The tests resume (DECISIONS 517; the R2 group). This file ran last on 22 Nov ("Full run, part 1"); from then until 29 Nov limits were raised from copies of
// graph() and bundle() run while tests were paused, and some were kept under main's own figure ("main's overrun, not absorbed"). On the R2 head each failing
// limit was measured with this file's own functions, and its growth was traced merge by merge: the package built at every first-parent merge of main from
// #124 (23 Nov) to #233, each part measured with the same function (all lazy files left out of the static graph, so the lazy popups' sharing, fixed on this
// head in build.mjs, does not hide a module's own growth). Every byte of growth below came from a merged, decided feature, named by its PR and DECISIONS
// entry; nothing was an eager import or a lost split once build.mjs's lazy popups (the date popup, the bubble colours' popup and the composer's tray) were
// built with Base UI inlined and ChoiceCard left display.tsx. Each limit below is the head's measure rounded up to the next 50. The merges: #141 a pressed
// toggle's held Pause and crossfade (361); #158 and #161 T2 and T5 (394, 396); #162 t7, cut content fades (399); #172 to #181 micro-details m1 to m7
// (405, 409, 419); #177 T9 palettes and icon sets (403); #184 Take A' cards; #186, #197 the file drop (460, 466); #188 the calendar (464); #193, #196, #206
// the chat round's messenger, composer and bubble colours (462, 465, 485, 493); #200 the confirmation colour (468, 473); #201 the morphs (468, 477); #203 the
// scroll-fade fix (479); #204 the icon lift (468, 470, 489); #205, #208, #209, #211 the logic audit's fixes (480); #210, #220 the agent trace (486, 501,
// 505); #212 code block lines (488, 501); #216 to #227 the look port (497 to 500); #229 the event trace (507, 508); #233 geometry (511 to 516). The lazy
// notification shape (#205) reads Base UI's form context, which a Button's chunk also reaches, so a Button-based graph carries one more shared chunk (+86).
// Tests resume: Sparkline 9,831 (#209 +134, #222 +1; 9,736 to 9,850); Button 20,623 and Drawer 21,863 (#204 +216, #205's shared chunk +86; 20,286 to
// 20,650 and 21,537 to 21,900).
// CIMIP re-vendor gaps, item 5: Sparkline's `timeZoneName` (zoneName from time-format.ts) 9,831 to 10,110 (+279; 9,850 to 10,150).
for (const [name, limit] of [["Spinner", 2_500], ["Sparkline", 10_150], ["Skeleton", 2_500], ["Badge", 3_000], ["NumberTicker", 7_000], ["Button", 20_650], ["Kbd", 11_052], ["AmbientMark", 1_500], ["LoopsToggle", 40_000], ["LoopsToggleIcon", 20_830], ["Reflow", 8_000], ["createTravellers", 1_000], ["entranceVerdict", 2_000], ["Listbox", 10_215], ["OpenList", 2_500], ["NoticeBar", 2_000], ["SearchTrigger", 5_500], ["SearchResult", 2_000], ["Drawer", 21_900]]) {
  test(`${name} alone, with splitting, loads only its own static graph (${limit} bytes at most)`, async () => {
    const { bytes, chunks, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name}: ${bytes} bytes in ${chunks} chunks (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki/.test(f)), []);
    if (!["Button", "Kbd", "LoopsToggle", "LoopsToggleIcon", "Drawer"].includes(name)) assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons/.test(f)), []);
  });
}

// The image viewer (the chat round, PR 3): what an app pays up front for `ImageViewer` is the loader and its types, never the dialog, the buttons, the zoom or
// Base UI, which load with image-viewer-dialog.js the first time an image opens (section 5.2, "Sizes": the entry's cost with and without the viewer). Measured
// on the PR 3 head with this file's graph(): ImageViewer 805 bytes and preloadImageViewer 334; each limit the measurement rounded up to the next 50. Fix pass 1
// (Astra's review of PR 192): ImageViewer reads what held focus at the request to open, before the dialog loads (805 to 1,014, +209), so its limit rises by
// that alone, 850 to 1,059. Fix pass 2 (Astra's second review): the dialog stays drawn through its exit, and a request to open during it reopens it (1,014
// to 1,229, +215), so 1,059 to 1,274.
for (const [name, limit] of [["ImageViewer", 1_274], ["preloadImageViewer", 350]]) {
  test(`${name} alone loads only the viewer's loader (${limit} bytes at most), never its dialog, zoom, buttons or Base UI`, async () => {
    const { bytes, chunks, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name}: ${bytes} bytes in ${chunks} chunks (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /image-viewer-dialog|diagram-zoom-core|button|@base-ui|@phosphor-icons|dialog/.test(f)), []);
  });
}

test("the image viewer's dialog is its own lazy module: imported only by import(), built with what it needs inlined, and holding none of the diagram's engine", () => {
  const loader = nodeFs.readFileSync(path.join(pkg, "dist", "image-viewer.js"), "utf8");
  assert.match(loader, /import\("\.\/image-viewer-dialog\.js"\)/);
  assert.ok(!/from "\.\/image-viewer-dialog\.js"/.test(loader), "the loader imports the dialog statically");
  const dialog = nodeFs.readFileSync(path.join(pkg, "dist", "image-viewer-dialog.js"), "utf8");
  assert.ok(!/from "\.\/chunk-/.test(dialog), "the dialog shares a chunk with the static graph");
  for (const word of ["measureViewerFigure", "revealIn", "viewerHint", "drawnSize"]) assert.ok(!dialog.includes(word), `the dialog holds the diagram's ${word}`);
});

// The overlays and search batch (DECISIONS 155). A sheet's head and the search dialog are Base UI's dialog plus a Button for the close, and nothing else:
// no cmdk (the command panel is the one lazy module), no Phosphor, and the listbox, the opening list, the notice bar and the trigger load no Base UI at all.
// cimip-gaps-2 B5 (DECISIONS 246: trim first, then the raise a feature needs): every modal lays itself out above an on-screen keyboard (the shared
// watcher, screen-keyboard.ts, trimmed to about 2.4 KB), so SearchDialog rose from about 87,300 to 88,162; merged with main (5ad5345a), whose own
// changes added about 490 bytes, it measures 88,683, so its limit is 88,700.
// SearchDialog 89,550 (main's) to 89,950 in DECISIONS 336: its top is held where a full result has it (DialogContent's held top for a dialog that is not a form), and Close is hung.
// The stream's merge: SearchDialog was over its limit on main before this stream (89,981 against 89,950); with T4's FilterResult and Reserve it measures
// 90,327 on the combined head (origin/main 6a78d57c: 89,981), so its limit is that figure and a small margin, 90,350.
// cimip-gaps-3 E6 (G161, IconButton's `icon` as an element, told apart by React.isValidElement (a runtime React import in button.js, +25 in every graph that holds a
// Button) and drawn inert in the glyph's place; this file's graph() on origin/main 1b4749df, again on d8c9ac79 with the same figures, and on the E6 head):
// SearchDialog 98,748 on main, 98,879 with E6 (+131), so 98,771 to 98,902.
// cimip-gaps-3 t8 (DECISIONS 407), measured with this file's graph() on origin/main 1b4749df and again on d8c9ac79 (the same figure), and on the t8 head: SearchDialog 98,748 to 99,313 (+565: the query's
// fade at rest, the watcher started only while there are words and its refreshes on value, focus, blur and the fonts), so its limit rises by that alone, 98,771 to 99,336.
// Combined on the merge of main (E6) into t8: 98,902 (E6) + 565 (t8) = 99,467.
// micro-details m3 PR 3, forms (F5; DECISIONS 405, 409), measured with this file's own graph() on origin/main e77b083e and on the m3 head merged with it: SearchDialog
// takes inputProps (a search over code or ids turns the browser's correction off), 99,456 on main and 99,491 on the head (+35), so 99,467 to 99,492 (the head's figure
// plus one byte, the test being strict).
// Tests resume: SearchDialog 102,542 (#208 +231, #204 +226, #217 the look port's dialogs +458, #222 +9; 101,536 to 102,550).
// CIMIP re-vendor gaps, item 7: DialogContent's real form for `form`, a hidden sibling whose owner is given by the `form` attribute (no form ever nested,
// nothing drawn twice: the review pass of #237), 102,542 to 103,402 (+860; 102,550 to 103,450).
for (const [name, limit] of [["SheetHeader", 82_829], ["SearchDialog", 103_450]]) {
  test(`${name} alone, with splitting, loads Base UI's dialog and the close button and no command panel (${limit} bytes at most)`, async () => {
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name}: ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki|\/dist\/command/.test(f)), []);
  });
}

// DECISIONS 154, the controls port: each new export alone, with splitting. Measured: TextButton 8,570, SwitchRow 24,794, SwitchRowGroup 10,977,
// OptionChips 37,699 (Base UI's radio group), LinkTabs 140,720 (it carries the Select under 720, DECISIONS 154 A15: Base UI's select and its popup), LinkTab 649 (3,898 once its label takes ChosenLabel, the selected state a Tab's children take: join 2 in integration-nov15b, DECISIONS 138 A, 145, 149; the limit is the measured bytes rounded up to the next 50), TabsPanels 519, useConfirm 399, CONFIRM_MS 185; the limits sit just above.
// cimip-gaps-2 B6 (DECISIONS 246: trim first, then a raise the feature needs): LinkTabs carries the Select, and `Select toolbar` (the unseen labels that hold its width) adds 212 bytes
// after a 67-byte trim (no attribute, no class on the labels): measured 141,669, from main's 141,457, so the limit goes from 141,500 to 141,700.
// micro-details m1 (DECISIONS 405, 409), measured with this file's own graph() on origin/main d67696d1 and on the m1 head: LinkTabs' Select carries the glide's
// touch mark (plate.tsx). LinkTabs 149,315 to 150,397 (+1,082; 142,150 to 143,232, by the increase alone: main was already over its limit, by 7,165).
// micro-details m4 (DECISIONS 405 and 409), measured with this file's own graph() on origin/main 8213e73b (m1, m3, m5, m7) and on the m4 head merged with it:
// LinkTabs' Select marks a key's open (popup-input.ts) and reads a cut value on the text plate. Main measures 150,397, already 7,165 over its limit (main's
// own overrun, recorded here and not absorbed); m4 adds 3,135 (153,532), so the limit rises by that alone, 143,232 to 146,367. Fix pass 2 (Astra's re-review
// of 54ecbb5f): the popup's document takes the opening event as its last input (popup-input.ts), the rows' controller is seeded from a key heard while it
// loaded. 153,687 on the head, +3,290 over main, so 143,232 to 146,522.
// Blocks H1 fix pass 6 (picks-29nov decision, section 4): OptionChips `equalWidth` (the unseen labels in each label cell, the reason line, the count's default).
// Measured with the size table (npm run sizes) on the pass's merge base and on its head, 38,624 to 39,381 (+757); the limit rises by that alone, 38,945 to 39,702.
// Icon details PR 2 (DECISIONS 468): SwitchRow's seat morphs (check-seat.tsx, the control's glyph slot, and Base UI's Checkbox.Indicator, which reads the
// checked state). Measured with this file's graph() on origin/main c939fdc7 and on the PR 2 head merged with it: 28,785 to 29,716 (+931), so the limit rises by
// that alone, 25,500 to 26,431. Main was already over its limit, by 3,285 (main's own overrun, recorded here and not absorbed).
// Tests resume: TextButton 12,231 (#204 +158, #205's shared chunk +86; 11,981 to 12,250); SwitchRow 26,686 (#201 the morphs, #204 +156; 26,431 to
// 26,700); OptionChips 40,197 (#188's chips, option-chips.js +925, #204 +148; 39,702 to 40,200); LinkTabs 154,996, main's overrun absorbed at last (T9
// recorded main at 153,687 against 146,522): #162 t7's fades +7,200, #176 m1 +1,082, #180 m4 +3,272, then #177 T9 +748, #184 +159, #204 +148, #219 the
// look port's M1 +52, and the glide's travel restored on this head (plate.tsx, +174: a row's first resize report no longer snaps the plate) (147,431 to 155,200).
for (const [name, limit, baseUi] of [["TextButton", 12_250, true], ["SwitchRow", 26_700, true], ["SwitchRowGroup", 11_600, true], ["OptionChips", 40_200, true], ["LinkTabs", 155_200, true], ["LinkTab", 3_900, false], ["TabsPanels", 900, false], ["useConfirm", 804, false], ["CONFIRM_MS", 404, false]]) {
  test(`${name} alone, with splitting, loads only its own static graph (${limit} bytes at most)`, async () => {
    const { bytes, chunks, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name}: ${bytes} bytes in ${chunks} chunks (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki/.test(f)), []);
    if (!baseUi) assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons/.test(f)), [], `${name} loads more than it is`);
  });
}

test("Spinner and Sparkline, with splitting, pull neither the keyboard machinery nor any icon", async () => {
  for (const name of ["Spinner", "Sparkline"]) {
    const { inputs } = await graph(name);
    const own = inputs.filter((f) => /\/dist\/(keyboard|kbd|shortcut|icon)\.js$|@phosphor-icons|\/dist\/command/.test(f));
    assert.deepEqual(own, [], `${name} loads ${own.join(", ")}`);
  }
});

// The hold's state is opt-in: an app that never imports useLoops loads none of it, whatever else it imports.
test("the hold's hook adds nothing to a bundle that does not import it, and is small on its own", async () => {
  for (const name of ["Spinner", "Badge", "Button", "Skeleton", "Progress", "Sparkline", "CommandMenu", "ToastProvider"]) {
    const { inputs } = await graph(name);
    assert.deepEqual(inputs.filter((f) => /\/dist\/loops\.js$/.test(f)), [], `${name} loads the hold's state`);
  }
  const { bytes, inputs } = await graph("useLoops");
  assert.ok(bytes < 2_500, `useLoops alone: ${bytes} bytes`);
  assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|shiki|\/dist\/(keyboard|kbd|icon|spinner|display)\.js$/.test(f)), []);
});

// The theme's state is opt-in, like the hold's: an app that never imports useTheme loads none of it. Measured:
// themeBootstrap 379, StatusLine 504, VisuallyHidden 258, useMediaQuery 260 (limits sit just above). useTheme was 1,520 bytes; knowing who wrote the root's theme (a theme the app set by hand survives
// a change of the system's scheme, DECISIONS 146 B) and writing data-theme-choice made it 1,889, with the head script in a module of its own so a bundle that imports only the hook does not carry it.
// Micro-details m6 (DECISIONS 420), measured with this file's graph() on main (6fd29305) and on the branch: the live theme-color tag (theme-color.ts, with
// the property that keeps React's hydration off it) and the theme-switch window (theme-switch.ts) took useTheme from 1,889 to 3,005 bytes (+1,116; cap
// 2,000 to 3,116), and the head script's live tag took themeBootstrap from 454 to 865 (+411; cap 600 to 1,011). Each cap rose by the increase alone.
// themeColorMeta alone is 414.
test("the theme's hook adds nothing to a bundle that does not import it, and is small on its own", async () => {
  for (const name of ["Spinner", "Badge", "Button", "Popover", "Menu", "FilterResult", "CommandMenu", "ToastProvider", "useLoops"]) {
    const { inputs } = await graph(name);
    assert.deepEqual(inputs.filter((f) => /\/dist\/theme\.js$/.test(f)), [], `${name} loads the theme's state`);
  }
  for (const [name, limit] of [["useTheme", 3_116], ["themeBootstrap", 1_011], ["themeColorMeta", 600], ["StatusLine", 1_000], ["VisuallyHidden", 600], ["useMediaQuery", 600]]) {
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name} alone: ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|shiki|\/dist\/(keyboard|kbd|icon|spinner|display)\.js$/.test(f)), [], `${name} loads more than it is`);
  }
});

test("Button alone stays small and pulls in neither Shiki nor other Base UI parts", async () => {
  const { bytes, inputs } = await bundle("Button");
  // Tests resume (DECISIONS 517, see the note above the first limits): 30,663 on the R2 head (#201 the morphs +128, #204 the icon lift +432, #220 the agent
  // trace's glyph stillness +188; 30,000 to 30,700).
  assert.ok(bytes < 30_700, `Button bundle is ${bytes} bytes`);
  assert.ok(!inputs.some((f) => f.includes("shiki")), "Shiki is in a Button-only bundle");
  assert.ok(!inputs.some((f) => /@base-ui\/react\/esm\/(menu|dialog|select)\//.test(f)), "unrelated Base UI parts are in a Button-only bundle");
});

// Navigation is a module of its own so that Link, Breadcrumbs and Pagination never pay for its tooltip. Nav draws the rail's
// tooltip and so carries Base UI's Tooltip (a Tooltip alone is 108 KB, the three parts together 114 KB), and nothing else of
// Base UI, no cmdk or Shiki.
test("Nav, NavGroup and NavItem carry the shared pill and the rail's tooltip, and no popup they do not draw", async () => {
  const { bytes, inputs } = await bundle("Nav, NavGroup, NavItem");
  assert.ok(inputs.some((f) => /@base-ui\/react\/tooltip\//.test(f)), "the rail's tooltip is in");
  // micro-details m1 (DECISIONS 405, 409), measured with this file's own bundle() on origin/main d67696d1 and on the m1 head: the glide's touch mark (plate.tsx) is
  // in the shared module Nav uses, though Nav's kind marks nothing. 125,241 to 126,323 (+1,082; 125,000 to 126,082, by the increase alone: main was already 241 over).
  // micro-details m3 PR 1, keys (X1, K5, X2; DECISIONS 405, 409), measured with this file's own graph() and bundle() on origin/main 091bbd19 (m1, m5, m7) and on the m3 head merged with it. A limit main was under becomes the head's figure plus one byte (the test is strict), with no rounding; a limit main was already over rises by this branch's increase alone, so main's own overrun stays its own: the rail's tooltip draws its shortcut as a bound chip (shortcut.ts's table). Nav 126,323 on main (241 over before m1, kept by m1's
  // rule), 127,519 on the head (+1,196), so 126,082 to 127,278.
  // Tests resume: 129,833 on the R2 head (#200 +194, #201 +128, #204 +368, #219 the look port's M1 +52, #220 +186, #224 -6, and the lazy popups' Base UI,
  // which bundle() inlines, now built on their own, and the glide's travel restored (plate.tsx +174); 127,278 to 130,050).
  assert.ok(bytes < 130_050, `Nav bundle is ${bytes} bytes`);
  assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki/.test(f)), []);
  assert.ok(!inputs.some((f) => /@base-ui\/react\/(menu|dialog|select|popover|combobox)\//.test(f)), "an unrelated Base UI part is in a Nav-only bundle");
});

test("Breadcrumbs, Link and Pagination do not pull in the navigation, its pill or the tooltip", async () => {
  for (const name of ["Breadcrumbs", "Link", "Pagination"]) {
    const { inputs } = await bundle(name);
    assert.deepEqual(inputs.filter((f) => /\/dist\/(nav|plate|display)\.js$|@base-ui\/react\/tooltip\//.test(f)), [], `${name} loads the navigation`);
    // The look port, M3 (DECISIONS 497): a folded path's Menu is its own lazy module, never in Breadcrumbs' static graph.
    assert.deepEqual(inputs.filter((f) => /\/dist\/(menu|breadcrumbs-fold)\.js$|@base-ui\/react\/menu\//.test(f)), [], `${name} loads the Menu up front`);
  }
});

// The look port, M3 (DECISIONS 497): NavigationMenu is a module of its own, so SiteNav, SiteHeader and a site's footer never carry Base UI's navigation menu.
test("SiteNav, SiteNavList and SiteHeader do not pull in the navigation menu; NavigationMenu does", async () => {
  for (const name of ["SiteNav", "SiteNavList", "SiteHeader"]) {
    const { inputs } = await bundle(name);
    assert.deepEqual(inputs.filter((f) => /\/dist\/navigation-menu\.js$|@base-ui\/react\/navigation-menu\//.test(f)), [], `${name} loads the navigation menu`);
  }
  const { inputs } = await bundle("NavigationMenu");
  assert.ok(inputs.some((f) => /@base-ui\/react\/navigation-menu\//.test(f)), "NavigationMenu carries Base UI's navigation menu");
});

test("Menu does not pull in Shiki", async () => {
  const { inputs } = await bundle("Menu");
  assert.ok(!inputs.some((f) => f.includes("shiki")));
});

// cimip-gaps-3 T3 fix 1 (item 9): a Text without `lines` loads no plate. Its static graph under splitting, which is what an app loads up front, holds no
// peek-plate code, and the plate is still reachable as a lazy file (the positive control: a cut Text can still fetch it).
test("Text loads the cut-text plate only on demand: none in its static graph, one lazy file reachable", async () => {
  const { inputs } = await graph("Text");
  assert.deepEqual(inputs.filter((f) => /peek-plate|cell-peek/.test(f)), [], "no plate in what loads up front");
  const result = await esbuild.build({
    stdin: { contents: `import { Text } from "./dist/index.js"; console.log(Text);`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: true, format: "esm", splitting: true, outdir: path.join(pkg, ".bundle-check"), write: false, metafile: true,
    external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  const lazy = Object.values(result.metafile.outputs).filter((output) => Object.keys(output.inputs).some((input) => /dist\/peek-plate\.js$/.test(input)));
  assert.equal(lazy.length, 1, "the plate is one lazy file");
  assert.notEqual(lazy[0].entryPoint, "<stdin>");
  // micro-details m4 fix pass 1 (Astra): a popup's rows are a lazy file of their own, fetched only for a popup's rows, so a cut Text never downloads the keys'
  // wait on the lit row, the whole-row fallback or its paging.
  assert.equal(Object.keys(lazy[0].inputs).some((input) => /dist\/peek-popup\.js$/.test(input)), false, "the text plate's file holds no popup rows");
  const popup = Object.values(result.metafile.outputs).filter((output) => Object.keys(output.inputs).some((input) => /dist\/peek-popup\.js$/.test(input)));
  assert.equal(popup.length, 1, "the popup rows are one lazy file of their own");
  assert.notEqual(popup[0], lazy[0]);
});

// MorphIcon is 6,713 bytes: the morph engine (the allow-list and flight identity) and the drawing, and no glyph. It takes every glyph
// by reference (`glyph={CloseGlyph}`), so an app pays only for the glyphs it imports. When it took the 21 actions by name it carried
// all of them (9,706 bytes, limit 10,500); the limit is back at 8,000.
// Representative single imports. Each of these once dragged in a neighbouring component's
// primitives (a Popover or Tooltip from a module-scope alias, Base UI from NumberTicker's module).
// cimip-gaps-3 T2 (measured with this file's own graph() and bundle() on origin/main (ac962cec, and the same on c67926bf) and on the T2 head; each limit the head's measure rounded up to the
// next 50, raised only by the increase): Sparkline alone 4,631 on main, 8,926 on the head (8,000 to 8,950), for the same parts as above.
// cimip-gaps-3 T3 (item 3, Text lines): measured with this file's own bundle() on origin/main ac962cec and on the T3 head: Text 922 on main, 17,398 with T3. The
// growth is the text plate (peek-plate.js, 14,851 bytes), a dynamic import that this unsplit bundle inlines; under splitting Text's static graph is 2,390 (1,056
// on main) and a Text without `lines` runs no hook and loads nothing. The limit rises by the increase, 4,000 to 17,400. T3 fix 1 (item 4: the cut text's ref
// keeps a callback ref's cleanup, through useMergedRef): 17,568 measured, the limit 17,400 to 17,600. Re-measured at the merge with origin/main c67926bf: main 922,
// the head 17,568.
// micro-details m2 (DECISIONS 419), measured with this file's own graph() and bundle() on origin/main 79453efb and on the m2 head; each limit rises by the increase alone: NumberTicker's default format goes through formatNumber (number-format.ts: the locale, the kept formatters and the unit glue). Sparkline's bundle
// 8,926 to 9,562 (+636; 8,950 to 9,586).
// micro-details m1 (DECISIONS 405, 409), measured with this file's own bundle() on origin/main d67696d1 and on the m1 head: the peek plate's option cursor
// (peek-plate.ts), which Text's lines carry. Text 23,692 to 23,761 (+69; 23,724 to 23,793).
// micro-details m3 PR 1, keys (X1, K5, X2; DECISIONS 405, 409), measured with this file's own graph() and bundle() on origin/main 091bbd19 (m1, m5, m7) and on the m3 head merged with it. A limit main was under becomes the head's figure plus one byte (the test is strict), with no rounding; a limit main was already over rises by this branch's increase alone, so main's own overrun stays its own: Text's cut-text plate leaves a composing Esc to the input method (peek-plate.ts, X1): 23,761 on main, 23,841 on the head (+80), so 23,793 to 23,842.
// micro-details m4 (DECISIONS 405 and 409), measured with this file's own bundle() on origin/main 8213e73b and on the m4 head merged with it: a Text's bundle
// inlines the lazy text plate (peek-plate.ts): the visual viewport as its room, the controller's extension point and the keys' wait for text in a popup, and
// the closed face's clamp. The popup rows and the notification entries are their own lazy file (peek-popup.ts, fix pass 1), which a Text never references.
// 23,841 to 27,448 (+3,607), so 23,842 to 27,449. Fix pass 2: a Text inside a notification entry leaves it to the list's controller (one plate). 27,470 on
// the head, so 27,449 to 27,471.
// Tests resume: Text 27,940 (#186 the file drop's cut name +184, #221 the look port's O3 +15; 27,742 to 27,950); Sparkline 9,697 (#209 +134, #222 +1; 9,586
// to 9,700). Integrated (DECISIONS 517 to 525): Text 28,063, the +123 being two fixes in the plate's controller (peek-plate.ts) that restore documented
// behaviour: a plate dismissed by Esc opens again once the pointer has left its row, and leaving a row that was shown whole ends its hover (m4); 27,950 to 28,100.
// CIMIP re-vendor gaps, item 5: Sparkline's `timeZoneName` (zoneName from time-format.ts) 9,697 to 9,976 (+279; 9,700 to 10,000).
for (const [name, limit] of [["Spinner", 4_000], ["Skeleton", 2_000], ["Badge", 2_000], ["Text", 28_100], ["Icon", 2_000], ["NumberTicker", 6_000], ["MorphIcon", 8_000], ["TextMorph", 8_000], ["Sparkline", 10_000]]) {
  test(`${name} alone is small and loads no Base UI`, async () => {
    const { bytes, inputs } = await bundle(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|@radix-ui|shiki/.test(f)), []);
  });
}

// The core glyphs are modules of their own: an app that imports one bundles that glyph and the small drawing code, and
// no other glyph, no Base UI and no Phosphor. Measured: Home 2,947, Search 3,183, Close 2,838 (the drawing code is ~2.5 KB of each,
// the glyph's own numbers 0.1 to 0.6 KB); the limits sit just above.
for (const [name, limit] of [["HomeGlyph", 3_000], ["SearchGlyph", 3_250], ["CloseGlyph", 2_900]]) {
  test(`${name} alone is small, and bundles no other glyph`, async () => {
    const { bytes, inputs } = await bundle(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|@radix-ui|shiki/.test(f)), []);
    const glyphs = inputs.filter((f) => /\/glyphs\/[^/]+\.js$|chunk-/.test(f) && !/glyph\.js$/.test(f));
    assert.ok(glyphs.length <= 2, `${name} pulls ${glyphs.join(", ")}`);
  });
}

test("MorphIcon alone carries the engine and no glyph; Stepper carries the three it draws, and Button's new-tab arrow", async () => {
  // which glyphs' drawings a bundle holds: each glyph module declares `name: "…"` once (a chunk may hold a glyph module, so read the text)
  const glyphsIn = async (name) => {
    const out = await esbuild.build({
      stdin: { contents: `import { ${name} } from "./dist/index.js"; console.log(${name});`, resolveDir: pkg, loader: "js" },
      bundle: true, minify: false, format: "esm", write: false, external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
    });
    return [...out.outputFiles[0].text.matchAll(/^\s+name: "([a-z-]+)",$/gm)].map((m) => m[1]).sort();
  };
  assert.deepEqual(await glyphsIn("MorphIcon"), [], "MorphIcon carries a glyph of its own");
  // Stepper wraps Button, and Button draws the new-tab arrow (`external`) for a link that opens one (DECISIONS 95), so it comes with it.
  assert.deepEqual(await glyphsIn("Stepper"), ["check", "chevron-left", "chevron-right", "external"]);
});

test("an imported glyph that is never used costs nothing", async () => {
  const result = await esbuild.build({
    stdin: { contents: `import { HomeGlyph, SearchGlyph } from "./dist/index.js"; console.log(1);`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: true, format: "esm", write: false, external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  assert.ok(result.outputFiles[0].contents.length < 100, `${result.outputFiles[0].contents.length} bytes for glyphs nobody draws`);
});

test("one glyph's bundle holds that glyph's drawing and not another's", async () => {
  const out = await esbuild.build({
    stdin: { contents: `import { HomeGlyph } from "./dist/index.js"; console.log(HomeGlyph);`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: false, format: "esm", write: false, external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  const text = out.outputFiles[0].text;
  assert.match(text, /name: "home"/);
  for (const other of ["search", "notifications", "calendar", "sandboxes"]) assert.ok(!text.includes(`name: "${other}"`), `${other} is in a Home-only bundle`);
});

// Kbd draws ⌘ ⌥ ⌃ as Phosphor's Command, Option and Control, so those three icons come with it. Nothing else:
// not the rest of Phosphor, and no Base UI.
// micro-details m3 PR 1, keys (X1, K5, X2; DECISIONS 405, 409), measured with this file's own graph() and bundle() on origin/main 091bbd19 (m1, m5, m7) and on the m3 head merged with it. A limit main was under becomes the head's figure plus one byte (the test is strict), with no rounding; a limit main was already over rises by this branch's increase alone, so main's own overrun stays its own: a bound chip names this machine's keys (shortcut.ts's table of each key's identity, chip and words, and the platform's order of a chord's
// modifiers). Kbd's bundle is 9,682 on main and 10,862 on the head (+1,180), so 10,000 to 10,863. Its static graph (10,996) stays under its 11,000.
// The look port, M1 (DECISIONS 497, rule 1): `Kbd plain`, the keys without the fill in a popup row, adds 52 (10,914 in export-sizes.json), so 10,863 to 10,915.
test("Kbd alone is small and carries only the three modifier icons", async () => {
  const { bytes, inputs } = await bundle("Kbd");
  assert.ok(bytes < 10_915, `Kbd bundle is ${bytes} bytes`);
  assert.deepEqual(inputs.filter((f) => /@base-ui|cmdk|@radix-ui|shiki/.test(f)), []);
  const icons = inputs.filter((f) => /@phosphor-icons\/react\/dist\/csr\//.test(f)).map((f) => path.basename(f)).sort();
  assert.deepEqual(icons, ["Command.es.js", "Control.es.js", "Option.es.js"]);
});

test("a Tooltip does not pull in Popover, and a Popover does not pull in Tooltip", async () => {
  const tooltip = await bundle("Tooltip");
  assert.ok(!tooltip.inputs.some((f) => /@base-ui\/react\/esm\/popover\//.test(f)), "Popover is in a Tooltip-only bundle");
  const popover = await bundle("Popover");
  assert.ok(!popover.inputs.some((f) => /@base-ui\/react\/esm\/tooltip\//.test(f)), "Tooltip is in a Popover-only bundle");
});

test("CommandMenu loads cmdk and Radix on first open, not with the import", async () => {
  const result = await esbuild.build({
    stdin: { contents: `import { CommandMenu } from "./dist/index.js"; console.log(CommandMenu);`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: true, format: "esm", splitting: true, outdir: path.join(pkg, ".bundle-check"), write: false, metafile: true,
    external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  const outputs = Object.entries(result.metafile.outputs).map(([file, output]) => ({
    file,
    third: Object.keys(output.inputs).filter((f) => output.inputs[f].bytesInOutput > 0 && /node_modules\/(cmdk|@radix-ui)\//.test(f)),
    bytes: output.bytes,
  }));
  const entry = outputs.find((o) => o.file.endsWith("stdin.js"));
  assert.deepEqual(entry.third, [], "cmdk or Radix code is in the initial bundle");
  assert.ok(entry.bytes < 100_000, `initial bundle is ${entry.bytes} bytes`);
  // not only the entry file: every chunk it imports up front
  const initial = await graph("CommandMenu");
  assert.deepEqual(initial.inputs.filter((f) => /node_modules\/(cmdk|@radix-ui)\//.test(f)), [], "cmdk or Radix code is in the initial static graph");
  assert.ok(initial.bytes < 100_000, `initial static graph is ${initial.bytes} bytes in ${initial.chunks} chunks`);
  const lazy = outputs.filter((o) => o.third.some((f) => f.includes("cmdk")));
  assert.equal(lazy.length, 1, "cmdk arrives in one chunk of its own");
  assert.ok(lazy[0].file.includes("command-panel"), `loaded with ${lazy[0].file}`);
});

// dist is one module per source file, so loading one must do nothing: no registry, set or cache
// built at module scope, and no `var X = Primitive.Part;` alias that a bundler has to keep.
test("no module in dist builds a registry or reads a primitive's part when it loads", async () => {
  const fs = await import("node:fs");
  const dist = path.join(pkg, "dist");
  const files = fs.readdirSync(dist).filter((f) => f.endsWith(".js")).map((f) => path.join(dist, f));
  assert.ok(files.length > 20);
  const offenders = [];
  for (const file of files) {
    // command-panel.js is the lazy module: it loads on first open, and its Maps are Phosphor's icon tables, bundled in
    if (path.basename(file) === "command-panel.js") continue;
    // The release notes' Sources popup and the rail's tooltip are lazy too, with Base UI inlined so they share no chunk (build.mjs): its module-level
    // tables are Base UI's own, and load only when a reader first reaches for a source line, or a rail shows a version.
    // The anchored popover (cimip-gaps-3 T2: Stat's hint and a rail stage's detail) is the third, the same way: Base UI's popover inlined, its tables
    // (ariaHiddenCounterMap, uncontrolledElementsSet) allocated only when a hint or a rail's node first opens one.
    // A stream message's More popover (cimip-gaps-3 T5) is the fourth, the same way: its tables load only when a reader on touch first presses More.
    // A failed message's corner tooltip and popover (chat round, PR 1) are the fifth: their tables load only when a failed message is drawn.
    // The composer's tray (chat round, PR 2) is the sixth, built on its own with Phosphor inlined: its Maps are the icons' weight tables, allocated only
    // when a composer with a queue first loads it.
    // The folded middle of a long Breadcrumbs path (the look port's M3, DECISIONS 497) is the seventh, built on its own with Base UI's menu inlined: its tables
    // load only when a path that folds is drawn.
    // The palette choice's five-or-more form (cimip-gaps-3 T9, DECISIONS 403), the date popup (blocks H1) and the bubble colours' popup (chat round, PR 4)
    // are built on their own with Base UI inlined (build.mjs; for the date and colours popups since the tests-resume run, DECISIONS 517): their tables are Base
    // UI's own and Phosphor's, allocated only when a footer with five palettes, a DateField's popup or a MessageTintPicker first loads them.
    if (["release-sources.js", "rail-tooltip.js", "anchored-popover.js", "stream-more.js", "message-failed.js", "composer-tray.js", "breadcrumbs-fold.js", "palette-select.js", "date-popup.js", "message-tint-popup.js"].includes(path.basename(file))) continue;
    const source = fs.readFileSync(file, "utf8");
    // `var x = /* @__PURE__ */ new Set()` is still an allocation at load
    for (const match of source.matchAll(/^(?:var|let|const) \w+ = (?:\/\*.*?\*\/ )?(?:new (?:Map|Set|WeakMap|WeakSet|Intl\.\w+|RegExp)\(|Base\w+\.\w+;)/gm)) offenders.push(`${path.relative(dist, file)}: ${match[0]}`);
  }
  assert.deepEqual(offenders, []);
});

// The regex above is a net; this is the behaviour. Loading a module allocates no Set, Map, WeakMap, WeakSet or Intl
// formatter. React is loaded first, so only our own modules are counted.
test("importing the keyboard, motion, sparkline and ticker modules allocates no registry or formatter", async () => {
  const { execFileSync } = await import("node:child_process");
  const script = `
    import { pathToFileURL } from "node:url";
    await import("react"); await import("react/jsx-runtime");
    const counts = {};
    const count = (key, Base) => class extends Base { constructor(...args) { super(...args); counts[key] = (counts[key] ?? 0) + 1; } };
    for (const key of ["Set", "Map", "WeakMap", "WeakSet"]) globalThis[key] = count(key, globalThis[key]);
    for (const key of ["NumberFormat", "DateTimeFormat"]) Intl[key] = count("Intl." + key, Intl[key]);
    const dist = process.argv[1];
    const modules = ["keyboard", "shortcut", "motion", "number-ticker", "sparkline", "spinner", "loops", "status-size", "utils"];
    for (const name of modules) await import(pathToFileURL(dist + "/" + name + ".js"));
    console.log(JSON.stringify(counts));
  `;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script, path.join(pkg, "dist")], { encoding: "utf8", cwd: pkg });
  assert.deepEqual(JSON.parse(out.trim().split("\n").at(-1)), {});
});

// A relative specifier that points nowhere is the quietest way to ship a broken package: the module loads, and the lazy
// import 404s on first use. Every relative import in dist, static or dynamic, names a file that exists.
test("every relative import in dist resolves to a file in dist", async () => {
  const fs = await import("node:fs");
  const dist = path.join(pkg, "dist");
  const missing = [];
  for (const name of fs.readdirSync(dist).filter((f) => f.endsWith(".js"))) {
    const source = fs.readFileSync(path.join(dist, name), "utf8");
    for (const match of source.matchAll(/(?:from\s*|import\s*\(\s*|^import\s*)"(\.\.?\/[^"]+)"/gm)) {
      if (!fs.existsSync(path.resolve(dist, match[1]))) missing.push(`${name}: ${match[1]}`);
    }
  }
  assert.deepEqual(missing, []);
  assert.ok(fs.readdirSync(dist).some((f) => /^command-panel\.js$/.test(f)));
});

// Phosphor's MIT licence requires its copyright and permission notice with every copy. command-panel.js inlines four of its
// icons, so it carries the whole notice as a legal comment (/*!), which a consumer's minifier keeps.
test("command-panel.js keeps Phosphor's full MIT notice as a preserved legal comment, even through a minifier", async () => {
  const mit = nodeFs.readFileSync(path.join(pkg, "..", "..", "node_modules", "@phosphor-icons", "react", "LICENSE"), "utf8").trim();
  const source = nodeFs.readFileSync(path.join(pkg, "dist", "command-panel.js"), "utf8");
  assert.ok(source.includes(mit), "the whole licence text is in the file");
  assert.match(source, /\/\*! Bundles four icons from @phosphor-icons\/react/);
  const minified = await esbuild.transform(source, { minify: true, format: "esm", loader: "js", legalComments: "inline" });
  assert.ok(minified.code.includes(mit), "and survives minification");
});

// Toast is in the default bundle (an app mounts the provider once, near its root), so it is kept lean. Base UI's toast is 77,043 bytes
// by itself with the old Toast around it; the marks (three Phosphor icons), braille, the controller (queue, grouping, timers, the
// announcer) and the running state bring it to about 91,000. The limits sit just above what is measured. NotificationCentre was 140,000
// before DECISIONS 103 (F2) gave it the hover glide: the plate's script (plate.tsx, shared with Menu and navigation) is about 2,500 bytes,
// so its limit is 146,000; 147,700 since DECISIONS 268 kept popovers below their opener (an 18-byte default); 147,900 for Clear all (DECISIONS 269, 98 bytes).
// cimip-gaps-2, B7 (DECISIONS 265, the rise accepted under DECISIONS 246): the pending ring (Phosphor's Circle), a group's disclosure chevron (core
// chevron-right and chevron-down), the reveal's track, the lifted errors and the shared Clear all take NotificationCentre's static graph to 152,538
// (the limit 147,900 to 152,550).
// cimip-gaps-2 B5 (DECISIONS 246, 274): the stack stands above an on-screen keyboard (the shared watcher), closes toasts that echoed a page on a
// page change, and swipes upward under 720 where it hangs from the bar; ToastProvider measures 93,451, so its limit is 93,500.
// The full-run fix (DECISIONS 246): a control that is not disabled no longer writes aria-disabled="false" (a toolbar passes its own false through), 4
// bytes in Button and IconButton: NotificationCentre 152,550 measured, so its limit is 152,600.
// DECISIONS 326: a text toggle's seat holds its glyph and hands over to the check (button.tsx), about 185 bytes on every Button: NotificationCentre 152,753 (152,600 to 152,800).
// NotificationCentre 152,900 (main's) to 153,200 in DECISIONS 336: its head's and foot's controls are hung at their edges, and Button's edge and done seat.
// 153,200 to 153,250 in the code review's fix round of 336 (finding 4): the bell takes `edge` when it is last in a bar; 153,211 measured.
// cimip-gaps-3 E2 (DECISIONS 246, measured with this file's own graph() on origin/main 9f17176f, after #152, and on the E2 head; each limit the head's
// measure rounded up to the next 50): ToastProvider 94,053 on main, 94,456 with E2 (+403: the toast's group role, F6 to the promised action), 93,500 to
// 94,500; NotificationCentre 153,235 on main, 153,260 with E2 (+25: initialFocus), 153,250 to 153,300.
// cimip-gaps-3 T3 (item 8, measured with graph() on origin/main ac962cec and on the T3 head): NotificationCentre 153,260 on main, 167,117 with T3's first
// build (+13,857, nearly all of it LoadingShape for the first load). T3 fix 1 (Astra's item 8) moves the first load into a lazy module built on its own
// (notification-shape.js, build.mjs), so a bell that never waits carries none of it: 155,936 measured (+2,676 on main: wrap, counts, the direct mark, the
// reasons, the stand-ins and the loader). The limit is that measure rounded up to the next 50: 153,300 to 155,950. Re-measured at the merge with origin/main
// c67926bf: main 153,260, the head 155,936; then 155,982 once the first load's fallback is busy (a held first paint waits for the shape's code), the limit
// 155,950 to 156,000.
// The stream's merge (T3 and T4 both raised it): NotificationCentre 153,260 on origin/main 6a78d57c, 156,110 on the combined head (+2,850), so main's 153,300 to 156,150.
// cimip-gaps-3 E6 (G161, IconButton's `icon` as an element, told apart by React.isValidElement (a runtime React import in button.js, +25 in every graph that holds a
// Button) and drawn inert in the glyph's place; this file's graph() on origin/main 1b4749df, again on d8c9ac79 with the same figures, and on the E6 head):
// NotificationCentre 164,955 on main, 165,086 with E6 (+131), so 164,995 to 165,126.
// Micro-details m5 (DECISIONS 405, 409, L3 and L4; this file's graph() on origin/main 79453efb and on the m5 head): the toast's action is a Basalt Button, so
// it waits on a promise as every Button does (the decision's own choice, over a second copy of the wait's markup), and toast.promise keeps the wait's two
// timings: ToastProvider 94,466 on main, 101,643 with m5 (+7,177, nearly all of it Button's own graph, which an app with any Button already loads), so
// 94,500 to 101,650; useToast 3,436 on main, 4,152 with m5 (+716: promise's timers, the shared result builder, the queued seat), so 4,000 to 4,200.
// m5 fix 1, measured again on the merged tree (origin/main d67696d1, which measures as 79453efb did): ToastProvider 101,741 (the press's eviction guard,
// the disposed flag, the shared focus handoff; +98), so 101,650 to 101,750; useToast 4,220 (+68), so 4,200 to 4,250.
// micro-details m1 (DECISIONS 405, 409), measured with this file's own graph() and bundle() on origin/main d67696d1, again on f754e174 (m5) merged, and on the m1 head; each limit rises by the
// increase alone: the touch mark (attachPress in plate.tsx, data-pressing on a popup's row and a notification entry under a still finger) rides wherever the
// glide does, and the peek plate's option cursor (peek-plate.ts) wherever a row peeks. NotificationCentre's graph 165,086 to 166,168 (+1,082; 165,126 to 166,208); on f754e174 165,098 to 166,180, the same +1,082.
// micro-details m3 PR 1, keys (X1, K5, X2; DECISIONS 405, 409), measured with this file's own graph() and bundle() on origin/main 091bbd19 (m1, m5, m7) and on the m3 head merged with it. A limit main was under becomes the head's figure plus one byte (the test is strict), with no rounding; a limit main was already over rises by this branch's increase alone, so main's own overrun stays its own: useToast reads a toast's keys with the shared shortcut functions in place of its own regex (X2), each ARIA alternative on its own: 4,220 on
// main, 5,920 on the head (+1,700, shortcut.ts's bound table), so 4,250 to 5,921. ToastProvider and NotificationCentre do not move.
// micro-details m4 (DECISIONS 405 and 409), measured with this file's own graph() on origin/main 8213e73b and on the m4 head merged with it: the bell's entries
// open as the entry itself raised (use-peek-rows.ts loads the lazy plate) and its Popover marks a key's open (popup-input.ts). NotificationCentre 166,180 to
// 168,506 (+2,326), so 166,208 to 168,534. Fix pass 2: the bell's controller is seeded from a Tab that landed while it loaded, an entry wraps in place on its
// pixels when its plate has no room below it, and an entry drawn again with other words is measured afresh. 168,661 on the head, so 168,534 to 168,662.
// Tests resume: ToastProvider 104,098 (#204 +426, #211 +112, #220 +188, #205 +21, and DECISIONS 521's collapsed Close out of the tab order +54; 102,750 to 104,100); useToast 5,980 (#211 the toast's state edges +60;
// 5,921 to 6,000); NotificationCentre 171,506 (#205 the notification shape's stand-ins +2,099, of which its lazy file is most, #208 +313, #204 +434, #206
// +18, #219 +52, #220 +188, #222 +9, the glide's travel restored (plate.tsx +174), less the lazy popups now built on their own; 169,933 to 171,700).
// CIMIP's re-vendor gaps, stages 4-5 (BACKLOG, 30 Nov): `NotificationEntry directCount` (the entry's own count of what is for the reader, in the unread
// and "for you" counts and the ring) +168, measured 171,848 on the head; 171,700 to 171,850.
for (const [name, limit] of [["ToastProvider", 104_100], ["useToast", 6_000], ["NotificationCentre", 171_850]]) {
  test(`${name} alone stays lean and loads no Shiki, cmdk or grammar`, async () => {
    // The static graph under splitting: what loads first. A control's glyph engine loads on demand and is not in it (and has a limit of its own, below).
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /shiki|cmdk/.test(f)), []);
  });
}

// The toolbar (DECISIONS 135): Base UI's toolbar and its roving focus, the direction provider, and Basalt's own controls as items, so
// the whole set weighs what its Button, Input and Link do plus the toolbar. The root alone is 23,575 bytes; every part, 53,764. Combined in integration-nov15b: the controls batch's Button (DECISIONS 154) and the links batch's Link arrow (DECISIONS 152) both ride in the set, which measures 56,008, over the 56,000 each side kept, so the limit was 56,050 (the measured bytes rounded up to the next 50); DECISIONS 221 raised it to 56,350 for the glyph morphs' shell in Button and IconButton.
// DECISIONS 326: a text toggle's seat holds its glyph and hands over to the check (button.tsx), about 185 bytes on every Button: the toolbar parts 58,803 (58,650 to 58,850).
// The toolbar's parts 58,950 (main's) to 59,200 in DECISIONS 336: Button's edge and done seat.
// The stream's merge: the toolbar set 59,197 on origin/main 6a78d57c, 59,340 on the combined head (+143), so main's 59,200 to 59,343.
// cimip-gaps-3 E6 (G161, IconButton's `icon` as an element, told apart by React.isValidElement (a runtime React import in button.js, +25 in every graph that holds a
// Button) and drawn inert in the glyph's place; this file's graph() on origin/main 1b4749df, again on d8c9ac79 with the same figures, and on the E6 head):
// the whole toolbar set 59,340 on main, 59,470 with E6 (+130), so 59,343 to 59,473.
// Tests resume: the toolbar set 61,708 (#206 the bubble colours' tooltip and popover changes +1,096, #220 +188, #227 +15, less the lazy popups now built on
// their own; 61,154 to 61,750).
for (const [name, limit] of [["Toolbar", 25_000], ["Toolbar, ToolbarButton, ToolbarIconButton, ToolbarLink, ToolbarInput, ToolbarGroup, ToolbarSeparator", 61_750]]) {
  test(`${name.length > 10 ? "Every toolbar part" : name} stays small and loads no Shiki, cmdk or grammar (${limit} bytes at most)`, async () => {
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /shiki|cmdk|@radix-ui/.test(f)), []);
  });
}

// The figures (decision 94): the description list and the stat are plain markup; the meter carries Base UI's Meter and nothing
// else of it; the terminal carries a Button, an Icon and the braille spinner, and never Shiki or cmdk.
for (const [name, limit] of [["DescriptionList, DescriptionItem", 1_500]]) {
  test(`${name} alone is small and loads no Base UI, no Phosphor and no Shiki`, async () => {
    const { bytes, inputs } = await bundle(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|@radix-ui|shiki/.test(f)), []);
  });
}
// cimip-gaps-3 T2 (item 2, decided): a Stat that links draws the core arrow, and its label's hint is Phosphor's Info opening a popover that loads on demand
// (anchored-popover.js). The unsplit bundle() inlines that dynamic import, so the stat is measured as an app that splits loads it, with graph(): its static
// graph loads no Base UI and no Shiki, and of Phosphor only Info. 2,533 on origin/main 6a78d57c, 10,999 on the combined head (+8,466), so 3,500 to 11,966
// (the stat measured with bundle() before, at 2,399 against 3,500; the lazy popover is checked on its own, at the end of this file).
// Tests resume: 12,684 on the R2 head (#184 the cards' control size +269, #204 +148, #219 +52; 12,235 to 12,700).
test("Stats with Stat loads no Base UI and no Shiki up front, and of Phosphor only the hint's Info (12,700 bytes at most)", async () => {
  const { bytes, inputs } = await graph("Stats, Stat");
  assert.ok(bytes < 12_700, `Stats, Stat is ${bytes} bytes (limit 12,700)`);
  assert.deepEqual(inputs.filter((f) => /@base-ui|cmdk|@radix-ui|shiki/.test(f)), []);
  const marks = inputs.filter((f) => /@phosphor-icons/.test(f)).map((f) => path.basename(f).replace(/\.es\.js$|\.mjs$|\.js$/, ""));
  assert.deepEqual([...new Set(marks)].filter((m) => !/^(IconBase|context|SSRBase)$/.test(m)), ["Info"]);
});

// The panels, art and parts (DECISIONS 162): the app tile, the captioned columns and the table call are plain markup, so they load no Base UI, no Phosphor and no Shiki;
// the period stepper is two IconButtons, a status line and the core chevrons, so it carries a Button and nothing else of Base UI.
// PeriodStepper 18,050 to 18,150 in DECISIONS 336: the IconButton it draws carries `edge`.
// cimip-gaps-3 E5: E1 had raised this limit to main's measure, because PR #143 built the lazy diagram-actions.js in the main build, so it imported
// Button's dist chunk and an app's bundler put Button and Base UI's button in a chunk every root import loaded. diagram-actions is built on its own now
// (build.mjs), and the limit is the measure on the E5 branch, rounded up to the next 50: PeriodStepper 21,274 on main, 18,285 (21,300 to 18,300; E1's quiet arrival is the 155 over the old 18,150).
// cimip-gaps-3 E6 (G161, IconButton's `icon` as an element, told apart by React.isValidElement (a runtime React import in button.js, +25 in every graph that holds a
// Button) and drawn inert in the glyph's place; this file's graph() on origin/main 1b4749df, again on d8c9ac79 with the same figures, and on the E6 head):
// PeriodStepper 18,284 on main, 18,414 with E6 (+130), so 18,300 to 18,430.
// Tests resume: PeriodStepper 20,284 (#204 +422, #201 +128, #220 +191, #205's shared chunk, and #200's +1,023 of which 19,137 had absorbed most; 19,137 to
// 20,300).
for (const [name, limit, plain] of [["AppTile", 1_500, true], ["CaptionedColumns, CaptionedColumn", 1_000, true], ["TableCall", 800, true], ["PeriodStepper", 20_300, false]]) {
  test(`${name} alone is small and loads no Shiki or cmdk${plain ? ", no Base UI and no Phosphor" : ""} (${limit} bytes at most)`, async () => {
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki/.test(f)), []);
    if (plain) assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons/.test(f)), []);
    else assert.ok(!inputs.some((f) => /@base-ui\/react\/(esm\/)?(menu|dialog|select|popover|progress|meter)\//.test(f)), "an unrelated Base UI part is in a PeriodStepper-only bundle");
  });
}

test("Meter carries Base UI's Meter and no other part, no Phosphor and no Shiki", async () => {
  const { bytes, inputs } = await bundle("Meter");
  assert.ok(bytes < 14_000, `Meter bundle is ${bytes} bytes`);
  assert.ok(inputs.some((f) => /@base-ui\/react\/(esm\/)?meter\//.test(f)), "Base UI's Meter is in");
  assert.deepEqual(inputs.filter((f) => /@phosphor-icons|cmdk|@radix-ui|shiki/.test(f)), []);
  assert.ok(!inputs.some((f) => /@base-ui\/react\/(esm\/)?(menu|dialog|select|popover|progress)\//.test(f)), "an unrelated Base UI part is in a Meter-only bundle");
});

// The charts port (DECISIONS 153): the trend helper is a few hundred bytes and does not pull the chart in; the share bar, coverage strip and marks row are plain elements and load no
// Base UI and no icon; the range meter carries Base UI's Meter and nothing else of it; the phase chart is the chart plus its lane. Measured (bytes): trailingMean 435, ShareBar 1,022,
// CoverageStrip 1,379, MarksRow 683, RangeMeter 9,454, TimeChart 46,915, PhaseChart 49,465. The short bar plot (`compact`, DECISIONS 160) added 120 bytes to TimeChart (46,973 to 47,093); PhaseChart is 49,643.
// cimip-gaps-3 T2 (measured with this file's own graph() and bundle() on origin/main (ac962cec, and the same on c67926bf) and on the T2 head; each limit the head's measure rounded up to the
// next 50, raised only by the increase): ShareBar 1,411 on main, 8,197 on the head (1,500 to 8,250: tones, the floors and the one-line fit measured before paint, the legend, parts
// that are links or buttons through safeHref, and the core new-tab arrow); CoverageStrip 1,570, 2,297 (2,000 to 2,300: the events' lane and sentence). Neither loads Base UI or Phosphor.
// T2 fix pass 1 (Astra): ShareBar keeps the caller's ref (useMergedRef): 8,197 to 8,458 measured, so 8,250 to 8,500.
// The icon lift (DECISIONS 468, PR 3; Astra's red team of #204): ShareBar carries Icon's data-tall and the new-tab cue's Link, 8,832 with bundle() on origin/main
// 8aa3476e and 8,980 on the lift head merged with it (+148); main was under, so the limit is the head's figure plus one, 8,874 to 8,981.
for (const [name, limit] of [["trailingMean", 800], ["ShareBar", 8_981], ["CoverageStrip", 2_300], ["MarksRow", 1_200]]) {
  test(`${name} alone is small and loads no Base UI, no Phosphor and no Shiki (${limit} bytes at most)`, async () => {
    const { bytes, inputs } = await bundle(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|@radix-ui|shiki/.test(f)), []);
  });
}

// The allowance was 400 and rose to 600 in the wording audit's batch (W3: the hidden space in the headline and the legend, W8's `DateAge` separator): TimeChart measures 47,541, 568 over, rounded up to the next 50.
// It rose to 1,050 with one Mod key across platforms (DECISIONS 244, the owner's word on the size, 246): TimeChart's chips carry the platform rule, 48,001, 1,028 over, rounded up to the next 50.
test("the short bar plot's `compact` prop, the wording audit's word boundaries, the platform rule and the date line's reason add under 1,200 bytes to TimeChart (it was 46,973 before the prop)", async () => {
  const { bytes } = await bundle("TimeChart");
  // 1,050 to 1,100 in DECISIONS 336: the legend reserves every form a value can show and no reason (legendForms).
  // 1,100 to 1,200 in the pixel review's fix round of 336 (finding 1): on a gap day the date line says the gap's reason, and reserves both forms; 48,163 measured.
  // micro-details m3 PR 1, keys (X1, K5, X2; DECISIONS 405, 409), measured with this file's own graph() and bundle() on origin/main 091bbd19 (m1, m5, m7) and on the m3 head merged with it. A limit main was under becomes the head's figure plus one byte (the test is strict), with no rounding; a limit main was already over rises by this branch's increase alone, so main's own overrun stays its own: the chart's key hints are Kbd chips, which carry the bound table. TimeChart 48,637 on main (464 over the 1,200 allowance before
  // this branch), 49,829 on the head (+1,192), so the allowance rises by the increase alone, 1,200 to 2,392.
  // The look port, M1 (DECISIONS 497, rule 1): the chart's key hints draw Kbd, whose `plain` form adds 52, so the allowance rises by that alone, 2,392 to 2,444.
  // Tests resume (DECISIONS 517): 49,881 on the R2 head. The m3 keys' +1,192 and M1's +52 are counted above; main's overrun, now absorbed, is #137 the
  // reserved room's legend seats (+161) and #173 micro-details m2's tabular figures and glued units (DECISIONS 419, +484), less #158's -45 (2,444 to 2,950).
  assert.ok(bytes < 46_973 + 2_950, `TimeChart bundle is ${bytes} bytes; the prop, the boundaries, the platform rule, the legend's forms, the date line's reason, the bound keys and Kbd's plain form may add 2,950`);
});

test("RangeMeter carries Base UI's Meter and no other part, no Phosphor and no Shiki; TimeChart and PhaseChart load no Shiki or cmdk", async () => {
  const meter = await bundle("RangeMeter");
  assert.ok(meter.bytes < 12_000, `RangeMeter bundle is ${meter.bytes} bytes`);
  assert.ok(meter.inputs.some((f) => /@base-ui\/react\/(esm\/)?meter\//.test(f)), "Base UI's Meter is in");
  assert.ok(!meter.inputs.some((f) => /@base-ui\/react\/(esm\/)?(menu|dialog|select|popover|progress)\//.test(f)));
  // micro-details m3 PR 1, keys (X1, K5, X2; DECISIONS 405, 409), measured with this file's own graph() and bundle() on origin/main 091bbd19 (m1, m5, m7) and on the m3 head merged with it. A limit main was under becomes the head's figure plus one byte (the test is strict), with no rounding; a limit main was already over rises by this branch's increase alone, so main's own overrun stays its own: PhaseChart 51,885 on main, 53,077 on the head (+1,192, the bound table in its chart's Kbd chips), so 52,000 to 53,078; TimeChart's 49,829 stays under 50,000.
  // The look port, M1 (DECISIONS 497, rule 1): Kbd's `plain` form adds 52 to the chart's key hints; PhaseChart 53,077 to 53,129 in export-sizes.json, so 53,078 to 53,130.
  for (const [name, limit] of [["TimeChart", 50_000], ["PhaseChart", 53_130]]) {
    const { bytes, inputs } = await bundle(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki/.test(f)), [], name); // the chart's key hint draws Kbd, which carries the shortcut icons: that was so before this port
  }
});

test("Terminal does not pull in Shiki, cmdk or an unrelated Base UI part", async () => {
  const { bytes, inputs } = await graph("Terminal");
  // Stages and runs (DECISIONS 316): stage lines, RunTimer and the Prohibit mark took it from about 32,300 to 40,670 (40,000 to 40,700); reported on the PR.
  // The review round of 316: the failed outcome and the command that never steps back, and RunTimer's print and redraw guards: 41,435 (to 41,450).
  // DECISIONS 326: the head's copy button and the glyph seat every Button carries: 41,627 (to 41,650).
  // 41,750 (main's) to 42,200 in DECISIONS 336, then 42,550 with the open items' ruling (the shared copy state, copy-result.ts, and the close on a refused icon-only copy): its copies are hung, its words form keeps its words with the done seat, and a refused copy shows the close.
  // cimip-gaps-3 E1 (DECISIONS 246): RunTimer's `spoken` and its fresh-words tick add 313. E5: with the shared chunk gone (diagram-actions built on its own, build.mjs)
  // Terminal measures 42,889 (43,011 on main), so the limit is 43,050 to 42,900. It was 42,570 before PR #143, already 20 over the old 42,550.
  // cimip-gaps-3 T1 and T2 in one PR (measured with this file's graph() on origin/main c67926bf and on the combined head; the limit is main's 42,900 plus the
  // combined increase): T1's minute grain for RunTimer (read before paint, its tick on the minute's machine value and scale) and T2's warning stage line (its
  // mark and word): 42,889 on main, 43,744 on the head (+855), so 42,900 to 43,755.
  // cimip-gaps-3 t6: CodeLine draws a line number's column (CodeBlock lineNumbers), which Terminal shares: measured with this file's graph() at 42,889 on
  // origin/main ac962cec, again at 42,889 on origin/main c67926bf (merge prep), and 43,007 on the t6 head (+118), so the limit rises by the increase, 42,900 to 43,018.
  // The stream's merge (T1, T2 and T6 each raised it): 43,007 on origin/main 6a78d57c, 43,980 on the combined head (+973), so main's 43,018 to 43,991.
  // cimip-gaps-3 t7: the transcript fades (scroll-fade.ts): 43,980 on origin/main 4e438ecb and on 8b090549, 50,042 on the t7 head (+6,062), so 43,991 to 50,053.
  // cimip-gaps-3 E6 (G161, IconButton's `icon` as an element, told apart by React.isValidElement (a runtime React import in button.js, +25 in every graph that holds a
  // Button) and drawn inert in the glyph's place; this file's graph() on origin/main 1b4749df, again on d8c9ac79 with the same figures, and on the E6 head):
  // Terminal 50,042 on main, 50,172 with E6 (+130), so 50,053 to 50,183.
  // The icon lift (DECISIONS 468, PR 3): data-tall from the glyph as given, and the lift's rules; this file's graph() on origin/claude/icon-morphs ff7d8b2c
  // (55,594, already over: tests are paused, DECISIONS 359, so that overrun is not this branch's) and on the lift head merged with it (55,820, +226): 50,355 to 50,581.
  // CodeBlock lines (DECISIONS 488, PR 1, #212): CodeLine's `mark` (its `data-line` attribute), which Terminal shares; the new code-lines helpers are
  // tree-shaken out of Terminal. +21 by the size table on the head merged with origin/main c2ae722e (52,873 to 52,894; this file's graph() measures
  // 56,246 on that head, main's overrun, not this branch's, tests being paused under DECISIONS 359), so the limit rises by the increase alone: 50,581 to 50,602.
  // The agent trace, PR 2 (agent-trace decision.md, section 9): Terminal reads the trace's context (trace-context.ts), so inside a trace its window is never
  // a log. This file's graph() on origin/main 6d487238 (56,246) and on the PR 2 head (56,326, +80): the limit rises by the increase alone, 50,602 to 50,682.
  // Tests resume: 53,225 on the R2 head (#177 T9 +835, #184 +172, #193 +13, #200 +880, #204 +226, #209 +328, #212 +21, #220 +80, #229 +27; 50,682 to 53,250).
  assert.ok(bytes < 53_250, `Terminal bundle is ${bytes} bytes`);
  assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki/.test(f)), []);
  assert.ok(!inputs.some((f) => /@base-ui\/react\/(esm\/)?(menu|dialog|select|popover|tooltip)\//.test(f)));
});

// The glyph engine (src/glyph-flight.tsx) is the one lazy module a control loads: its own file, which carries its own copy of the glyph drawing and the
// engine, so that no other module is re-split for it. What an app fetches for it, once, after its first paint: measured 7,568 bytes minified (3.4 KB gzipped); DECISIONS 221
// alone; the limit is that rounded up to the next 50. An app that also uses MorphIcon fetches the same file (the overlap is lazy bytes, never up front).
// Icon details PR 2 (DECISIONS 468): the two drawn pairs and the forced reversal (glyph-motion.ts, which the engine's file carries). Measured with this file's
// lazyGraph() on origin/main c939fdc7 and on the PR 2 head merged with it, the same for every row below: 8,779 to 8,907 (+128), so the limit rises by that
// alone, 7,600 to 7,728. Main was already over its limit, by 1,179 (main's own overrun, recorded here and not absorbed).
// The icon lift (DECISIONS 468, PR 3): a frame in flight keeps the seat's data-tall. lazyGraph() on origin/claude/icon-morphs ff7d8b2c, 8,907, and on the lift head
// merged with it, 9,117 (+210): the limit rises by that alone, 7,728 to 7,938.
// The agent trace, PR 2, after the reviews of #220: a seat the run moved under the hold swaps at once (glyph-still.ts, one context on a registered symbol so
// the engine's own copy finds the trace's). lazyGraph() on origin/main 94417942, 9,117, and on the PR 2 head, 9,310 (+193): 7,938 to 8,131. Main's overrun
// (9,117 against 7,938) is main's, not absorbed.
// Tests resume: main's overrun, now absorbed, was #141 a pressed toggle's held Pause and its crossfade (DECISIONS 361, +919), #177 T9 (+101) and #200 (+191);
// with PR 2's, the icon lift's and the agent trace's rows above, the engine is 9,310 on the R2 head (8,131 to 9,350).
const ENGINE_LIMIT = 9_350;
for (const [label, names] of [["a toggle", "Button"], ["a done seat", "IconButton"], ["navigation", "NavItem, TabBarItem"], ["the copy buttons", "CodeBlock, Terminal"], ["an app that already uses MorphIcon", "Button, IconButton, CopyGlyph, CheckGlyph, MorphIcon"]]) {
  test(`the glyph engine is one lazy file of at most ${ENGINE_LIMIT} bytes that an eager control fetches: ${label}`, async () => {
    const { bytes, files } = await lazyGraph(names);
    assert.equal(files, 1, "one file, and no second engine");
    assert.ok(bytes > 6_000 && bytes <= ENGINE_LIMIT, `the engine is ${bytes} bytes (limit ${ENGINE_LIMIT})`);
  });
}

// The page's parts (DECISIONS 137) are plain elements and class names: each one alone is a few hundred bytes and loads no Base UI, no icon, no keyboard
// machinery. Measured with splitting, the whole static graph (bytes, before this change in brackets): Lead 347, PageRow 374, PageSections 380, PageSection 361,
// SectionIntro 358, SectionActions 360, Columns 399 and ColumnsItem 391 in a production build (1,146 and 849 in development, which carry the warning); Heading 933 (805) and Text 1,056 (904), which gained the two display roles and two steps.
test("Lead, PageRow, PageSections, PageSection, SectionIntro, SectionActions, Columns and ColumnsItem are each under 600 bytes alone and load nothing else; Heading and Text grew by under 200", async () => {
  for (const name of ["Lead", "PageRow", "PageSections", "PageSection", "SectionIntro", "SectionActions", "Columns", "ColumnsItem"]) {
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < 600, `${name} alone: ${bytes} bytes`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|shiki|\/dist\/(keyboard|kbd|icon|display|composition)\.js$/.test(f)), [], `${name} loads more than it is`);
  }
  // Text was 904 here (DECISIONS 137); cimip-gaps-3 T2 drew its cut lines (+1,491), m4 (+26) and the look port's O3 (+15) since, and it shares the Shiki
  // runtime chunk every root import carries: 2,597 on the R2 head (tests resume, DECISIONS 517), so its base is 2,450 and the 200 stays the display roles'.
  for (const [name, before] of [["Heading", 805], ["Text", 2_450]]) {
    const { bytes } = await graph(name);
    assert.ok(bytes < before + 200, `${name} alone: ${bytes} bytes, was ${before}`);
  }
});

// The icon form of LoopsToggle is what a site's header draws on every page: it must not load the settings row's Switch (DECISIONS 143, defect F).
test("LoopsToggleIcon alone loads the icon button and the hold, and not Switch", async () => {
  const { bytes, inputs } = await graph("LoopsToggleIcon");
  // Tests resume: 20,754 on the R2 head (#200 the confirmation colour, recorded in the first limits' loop, and #204 +209; 20,000 to 20,850).
  assert.ok(bytes < 20_850, `${bytes} bytes`);
  assert.deepEqual(inputs.filter((f) => /@base-ui\/react\/switch\//.test(f)), [], "Base UI's switch");
  const all = await graph("LoopsToggle");
  assert.ok(all.inputs.some((f) => /@base-ui\/react\/switch\//.test(f)), "LoopsToggle, which draws every form, does load Base UI's switch");
  assert.ok(all.bytes - bytes > 5_000, `the icon form is ${all.bytes - bytes} bytes lighter than the whole control`);
});

// Links and rows (DECISIONS 152). The cards, the rows and the back link are plain markup and the core arrow glyphs: no Base UI part, no Phosphor
// and no Shiki. The three that carry a button (Reveal, DirectoryList's show all, CopyButton) carry Base UI's Button and nothing else.
// Measured: LinkCard 5,174 bytes, LinkTile 4,597, BackLink 4,004, BigLinkList 391, DirectoryList 16,729, Reveal 16,328, CopyButton 15,495.
// cimip-gaps-2, B7: `useReveal` takes `focusFirst` (a group's entries follow its row, so a keyboard open keeps focus there), 6 and 8 bytes: Reveal
// 19,600 to 19,650 (19,606 measured) and DirectoryList 20,000 to 20,050 (20,008). The full-run fix (no aria-disabled="false" on a control that is
// not disabled, DECISIONS 246): CopyButton 18,551 measured, 18,550 to 18,600.
// DECISIONS 326: a text toggle's seat holds its glyph and hands over to the check (button.tsx), about 185 bytes on every Button: DirectoryList 20,212 (20,050 to 20,250), Reveal 19,810 (19,650 to 19,850), CopyButton 18,749 (18,600 to 18,800).
// DirectoryList 20,350 to 20,950, Reveal 19,950 to 20,550 and CopyButton 18,900 to 19,500 (from main's) in DECISIONS 336: Button's edge and done seat.
// The stream's merge (several batches): DirectoryList 20,925 to 21,053 (+128; main's 20,950 to 21,078), Reveal 20,521 to 20,649 (+128; 20,550 to 20,678), CopyButton
// 19,485 to 19,613 (+128; 19,500 to 19,628), measured with graph() on origin/main 6a78d57c and on the combined head.
// cimip-gaps-3 E6 (G161, IconButton's `icon` as an element, told apart by React.isValidElement (a runtime React import in button.js, +25 in every graph that holds a
// Button) and drawn inert in the glyph's place; this file's graph() on origin/main 1b4749df, again on d8c9ac79 with the same figures, and on the E6 head):
// DirectoryList 21,053 on main, 21,078 with E6 (+25), so 21,078 to 21,103; CopyButton 19,613 to 19,638 (+25), so 19,628 to 19,653. Reveal 20,649 to 20,674 stays under 20,678.
// The icon lift (DECISIONS 468, PR 3; Astra's red team of #204): Icon's data-tall (worked out from the glyph as given) and Link's glyph-only mark, measured with
// graph() on origin/main 8aa3476e and on the lift head merged with it. Main was under each of these, so each limit is the head's figure plus one: LinkCard
// 6,418 to 6,566 (+148; 6,500 to 6,567), BigLinkRow 5,989 to 6,137 (+148; 6,000 to 6,138), DirectoryRow 6,371 to 6,519 (+148; 6,500 to 6,520).
// Tests resume: DirectoryList 23,317, Reveal 22,913 and CopyButton 21,563 (#184 the cards' control size +193, #200 +813, #208 the audit's fixes +315 (not
// CopyButton), #204 +218, #205's shared chunk; 21,875 to 23,350, 21,450 to 22,950, 20,428 to 21,600).
for (const [name, limit, base] of [["LinkCard", 6_567, false], ["LinkTile", 6_000, false], ["BackLink", 5_500, false], ["BigLinkList", 1_000, false], ["BigLinkRow", 6_138, false], ["DirectoryRow", 6_520, false], ["DirectoryList", 23_350, true], ["Reveal", 22_950, true], ["CopyButton", 21_600, true]]) {
  test(`${name} alone, with splitting, loads only its own static graph (${limit} bytes at most)`, async () => {
    const { bytes, chunks, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name}: ${bytes} bytes in ${chunks} chunks (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /cmdk|@radix-ui|shiki|@phosphor-icons/.test(f)), []);
    if (!base) assert.deepEqual(inputs.filter((f) => /@base-ui/.test(f)), [], `${name} loads a Base UI part it does not use`);
    assert.deepEqual(inputs.filter((f) => /@base-ui\/react\/(menu|dialog|select|popover|tooltip|accordion|tabs)\//.test(f)), []);
  });
}

// What every export costs, held to a recorded table (A1-16). `test/export-sizes.json` has the minified size of each runtime export alone, of the
// whole package up front (the entry and every chunk it imports statically) and of `styles.css`, minified and gzipped, as `npm run sizes -w
// packages/react` measured them; each may grow by 5% and no more. A rise is a decision: run the script, read the diff it prints (what moved, in
// bytes and per cent), and commit the new table with the change that explains it. The limits above stay as they were: where one is tighter than
// the table's rule it still guards, and where it is looser the table does.
const recorded = () => JSON.parse(nodeFs.readFileSync(TABLE, "utf8"));
const ceiling = (bytes) => Math.ceil(bytes * (1 + MARGIN));
const ADVICE = "run `npm run sizes -w packages/react`, read the diff it prints, and commit the new table with the change that explains it";

test("the size table names every runtime export of the package, and nothing that is not one", async () => {
  const table = Object.keys(recorded().exports).sort();
  const exported = await runtimeExports();
  assert.deepEqual(exported.filter((name) => !table.includes(name)), [], `exports with no recorded size: ${ADVICE}`);
  assert.deepEqual(table.filter((name) => !exported.includes(name)), [], `recorded sizes for exports that are gone: ${ADVICE}`);
});

// One build per export, four at a time: 19 seconds alone, but past the runner's two-minute limit when every test file runs beside it (the first full run
// after the cimip-gaps-2 stream timed out at 120 s), so it has a limit of its own.
test("every runtime export alone stays within 5% of its recorded minified size", { timeout: 600_000 }, async () => {
  const { exports } = recorded();
  const names = Object.keys(exports);
  const over = [];
  let next = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let i = next++; i < names.length; i = next++) {
      const { bytes } = await measureExport(names[i]);
      if (bytes > ceiling(exports[names[i]])) over.push(`${names[i]}: ${bytes} bytes against ${exports[names[i]]} recorded (limit ${ceiling(exports[names[i]])})`);
    }
  }));
  assert.deepEqual(over.sort(), [], `an export grew past its recorded size: ${ADVICE}`);
});

test("the whole package up front, tracked subpaths, and styles.css, minified and gzipped, stay within 5% of their recorded sizes", async () => {
  const table = recorded();
  const whole = await measurePackage();
  const styles = measureStyles();
  const subpaths = await measureSubpaths();
  const pairs = [
    ["the whole package, minified", whole.bytes, table.package.bytes],
    ["the whole package, gzipped", whole.gzip, table.package.gzip],
    ["styles.css as shipped", styles.bytes, table.styles.bytes],
    ["styles.css, gzipped", styles.gzip, table.styles.gzip],
  ];
  for (const [name, was] of Object.entries(table.subpaths ?? {})) {
    const now = subpaths[name];
    assert.ok(now, `subpath ${name} missing from measureSubpaths()`);
    pairs.push([`subpath ${name}, minified`, now.bytes, was.bytes], [`subpath ${name}, gzipped`, now.gzip, was.gzip]);
  }
  for (const [label, now, was] of pairs) {
    assert.ok(now <= ceiling(was), `${label}: ${now} bytes against ${was} recorded (limit ${ceiling(was)}); ${ADVICE}`);
  }
  // The style sheets ship minified: no comment is left in them (a /*! legal comment would be the one kept).
  assert.ok(!/\/\*(?!!)/.test(nodeFs.readFileSync(path.join(pkg, "dist", "styles.css"), "utf8")), "styles.css still holds a comment");
  assert.ok(!/\/\*(?!!)/.test(nodeFs.readFileSync(path.join(pkg, "dist", "components.css"), "utf8")), "components.css still holds a comment");
});

// Loading a module does nothing, for every file in dist (the lazy command panel apart: it loads on first open, and the Maps it builds are Phosphor's icon
// tables, bundled in, and the other lazy modules built with Base UI inlined, listed in the test above; and the three head scripts, dist/head/theme.js, dist/head/loops.js and dist/head/palette.js (cimip-gaps-3 T9), by name, which are not modules: each is a classic script that runs in a document's head, and reads the page's
// storage as it loads, which is what it is for; test/content-policy.test.mjs runs them in a page). Each file is imported in turn in one process, chunks first, with React loaded beforehand; a Set, Map, WeakMap, WeakSet or Intl
// formatter that the file itself allocates while it loads (the frame that called `new` is in this package's dist) is counted against it, and so is any throw.
test("importing every file in dist allocates no registry or formatter, reads no browser global, and throws nothing", async () => {
  const { execFileSync } = await import("node:child_process");
  const dist = path.join(pkg, "dist");
  const files = nodeFs.readdirSync(dist, { recursive: true }).filter((f) => f.endsWith(".js") && !["command-panel.js", "release-sources.js", "rail-tooltip.js", "anchored-popover.js", "stream-more.js", "message-failed.js", "composer-tray.js", "breadcrumbs-fold.js", "palette-select.js", "date-popup.js", "message-tint-popup.js"].includes(path.basename(f)) && !["head/theme.js", "head/loops.js", "head/palette.js"].includes(f.split(path.sep).join("/"))).sort((a, b) => Number(path.basename(b).startsWith("chunk-")) - Number(path.basename(a).startsWith("chunk-")) || a.localeCompare(b));
  assert.ok(files.length > 200, `${files.length} files in dist`);
  const script = `
    import { pathToFileURL } from "node:url";
    await import("react"); await import("react/jsx-runtime");
    let current = "";
    const offenders = [];
    const count = (key, Base) => class extends Base { constructor(...args) { super(...args); if ((new Error().stack.split("\\n")[2] ?? "").includes(dist + "/")) offenders.push(current + ": new " + key); } };
    for (const key of ["Set", "Map", "WeakMap", "WeakSet"]) globalThis[key] = count(key, globalThis[key]);
    for (const key of ["NumberFormat", "DateTimeFormat"]) Intl[key] = count("Intl." + key, Intl[key]);
    const [dist, ...files] = process.argv.slice(1);
    for (const file of files) {
      current = file;
      try { await import(pathToFileURL(dist + "/" + file).href); } catch (error) { offenders.push(file + ": threw " + error.message); }
    }
    console.log(JSON.stringify(offenders));
  `;
  const out = execFileSync(process.execPath, ["--input-type=module", "-e", script, dist, ...files], { encoding: "utf8", cwd: pkg, maxBuffer: 1 << 24 });
  assert.deepEqual(JSON.parse(out.trim().split("\n").at(-1)), []);
});

// First-load chunking (DECISIONS 265, batch B0). An app that splits its bundle draws its shell up front and its forms and popups in a route it loads later, and
// imports everything from the root. esbuild places a module by which entries reach it before tree shaking, and every `export … from` in the root is a path, so
// without the imports plugin the route's modules ride in a chunk the first screen loads (measured: 341 KB up front, Base UI's combobox, select and menu in it).
// With the plugin the first screen loads exactly what it would if each import named its own module. The limit is the measurement (160,341 bytes) rounded up to the next 1,000.
async function firstScreen({ plugin, entry = "shell.jsx" } = {}) {
  const { basaltImportsEsbuild } = await import(path.join(pkg, "dist", "tooling", "imports.js"));
  const result = await esbuild.build({
    absWorkingDir: path.join(here, "fixtures", "split-app"), entryPoints: [entry],
    outdir: path.join(pkg, ".bundle-check"), bundle: true, minify: true, format: "esm", splitting: true, write: false, metafile: true, jsx: "automatic",
    define: { "process.env.NODE_ENV": '"production"' }, external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
    plugins: plugin ? [basaltImportsEsbuild()] : [],
  });
  const outputs = result.metafile.outputs;
  const start = Object.keys(outputs).find((file) => outputs[file].entryPoint === entry);
  const seen = new Set();
  const visit = (file) => { if (seen.has(file)) return; seen.add(file); for (const imported of outputs[file].imports) if (!imported.external && imported.kind !== "dynamic-import") visit(imported.path); };
  visit(start);
  // What contributes bytes, from the package and its dependencies (the app's own file and the plugin's small barrels left out).
  const inputs = [...new Set([...seen].flatMap((file) => Object.entries(outputs[file].inputs).filter(([input, { bytesInOutput }]) => bytesInOutput > 0 && /\/dist\/|node_modules/.test(input)).map(([input]) => input)))].sort();
  const later = [...new Set(Object.keys(outputs).filter((file) => !seen.has(file)).flatMap((file) => Object.keys(outputs[file].inputs)))];
  return { bytes: [...seen].reduce((sum, file) => sum + outputs[file].bytes, 0), inputs, later };
}

test("a split app's first screen, through the imports plugin, loads what it would if each import named its own module, and none of a later route's", async () => {
  const through = await firstScreen({ plugin: true });
  const direct = await firstScreen({ entry: "shell-direct.jsx" });
  assert.deepEqual(through.inputs, direct.inputs, "the same files up front as imports that name each module");
  const route = through.inputs.filter((f) => /@base-ui\/react\/(esm\/)?(combobox|select|menu|dialog|field|input)\//.test(f));
  assert.deepEqual(route, [], "none of the route's popups and fields are up front");
  assert.ok(through.inputs.some((f) => /@base-ui\/react\/(esm\/)?tooltip\//.test(f)), "the rail's tooltip, which Nav draws, is");
  // After the cimip-gaps-2 stream (DECISIONS 246): the shell now draws B5's phone layout (the on-screen keyboard's watcher, screen-keyboard.ts, 2,441
  // bytes, and what is pinned, pinned-edges.ts, 2,107) and B4's facts under the title (DotLine, 532) and capped shell (app-shell.js 1,340 to 1,812), with
  // Nav's sm size (135). Measured 166,056 bytes through the plugin (160,165 to 165,860 for the same files named directly); the limit is that rounded
  // up to the next 1,000, from 161,000.
  // Tests resume (DECISIONS 517): 166,066 on main #124 (23 Nov), 174,530 on the R2 head (+8,464, all Basalt's own code: app-shell.js +2,172 with T5's
  // phone title and page head and the composer's shell seat, and the shared chunks +6,132, the shell's Nav and plate among them: #141 +916, #176 m1's touch
  // mark +1,082, #178 m3's keys +1,196, #177 T9's icon set +801, #200, #201, #204 and #220's seats); the limit rounded up to the next 1,000, to 175,000.
  assert.ok(through.bytes < 175_000, `first screen ${through.bytes} bytes (limit 175,000)`);
});

test("the imports plugin changes where code lands, not what the route gets: the route still loads every part it draws", async () => {
  const { later } = await firstScreen({ plugin: true });
  for (const part of ["combobox", "select", "menu", "dialog", "field"]) assert.ok(later.some((f) => new RegExp(`@base-ui/react/(esm/)?${part}/`).test(f)), `Base UI's ${part} loads with the route`);
});

test("the imports plugin's map holds every name the root exports at run time, each from a module that exports it", async () => {
  const { rootMap } = await import(path.join(pkg, "dist", "tooling", "imports.js"));
  const map = rootMap();
  const exported = await runtimeExports();
  assert.deepEqual([...map.keys()].sort(), exported);
  const modules = new Map();
  for (const [name, { module, local }] of map) {
    modules.set(module, modules.get(module) ?? await import(path.join(pkg, "dist", module)));
    assert.ok(local in modules.get(module), `${name}: ${module} exports ${local}`);
  }
});

test("the plugin reads a file's imports from the root by esbuild's parser, and takes the whole root for a form it cannot place", async () => {
  const { readRootImports } = await import(path.join(pkg, "dist", "tooling", "imports.js"));
  const cases = [
    ["semicolon-free.ts", 'export type Local = { id: string }\nimport { Button } from "@srasyndicate/basalt"\nexport const x: Local = { id: String(Button) }\n', ["Button"]],
    ["comment.js", '// import { Menu } from "@srasyndicate/basalt";\n/* import { Dialog } from "@srasyndicate/basalt" */\nimport { Button } from "@srasyndicate/basalt";\nconsole.log(Button);\n', ["Button"]],
    ["default.js", 'import Default, { A } from "@srasyndicate/basalt";\nconsole.log(Default, A);\n', null],
    ["typed.ts", 'import { type A, B } from "@srasyndicate/basalt";\nexport const y: A = B;\n', ["B"]],
    ["reexport.js", 'export { A as B } from "@srasyndicate/basalt";\n', ["A"]],
    ["multi-line.tsx", "import {\n  Button,\n  // a comment\n  Menu as M,\n} from '@srasyndicate/basalt'\nexport const C = () => <M><Button>Don't</Button></M>\n", ["Button", "Menu"]],
    ["type-only.ts", 'import type { MenuProps } from "@srasyndicate/basalt";\nimport { Spinner } from "@srasyndicate/basalt/other";\nexport const p: MenuProps | null = null; console.log(Spinner);\n', []],
    ["template.js", 'import { Button } from "@srasyndicate/basalt";\nconst s = `import { Menu } from "@srasyndicate/basalt"`;\nconsole.log(Button, s);\n', null],
    ["dynamic.js", 'import { Button } from "@srasyndicate/basalt";\nconst later = () => import("@srasyndicate/basalt");\nconsole.log(Button, later);\n', ["Button"]],
    ["namespace.js", 'import * as B from "@srasyndicate/basalt";\nconsole.log(B);\n', null],
    ["star.js", 'export * from "@srasyndicate/basalt";\n', null],
    ["jsx-in-plain.js", 'import { Button } from "@srasyndicate/basalt";\nexport const C = () => <Button />;\n', null],
  ];
  for (const [file, source, expected] of cases) assert.deepEqual(await readRootImports(source, file, esbuild.transform), expected, file);
  // The build's own loader for an extension is the one used: JSX in a .js file is read when the build says so.
  assert.deepEqual(await readRootImports(cases.at(-1)[1], "jsx-in-plain.js", esbuild.transform, { ".js": "jsx" }), ["Button"]);
});

// A dependency with its own nested copy of the package keeps it: the plugin rewrites only an import that resolves to the root beside it.
test("the imports plugin never rewrites a file that resolves another copy of Basalt", async () => {
  const { basaltImportsEsbuild } = await import(path.join(pkg, "dist", "tooling", "imports.js"));
  const root = path.join(pkg, ".bundle-check", "nested-copy");
  nodeFs.rmSync(root, { recursive: true, force: true });
  const write = (file, text) => { nodeFs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true }); nodeFs.writeFileSync(path.join(root, file), text); };
  write("app.js", 'import { Button } from "@srasyndicate/basalt";\nimport { fromDependency } from "dep";\nconsole.log(Button, fromDependency);\n');
  write("node_modules/dep/package.json", JSON.stringify({ name: "dep", version: "1.0.0", type: "module", main: "index.js" }));
  write("node_modules/dep/index.js", 'import { Button } from "@srasyndicate/basalt";\nexport const fromDependency = Button;\n');
  write("node_modules/dep/node_modules/@srasyndicate/basalt/package.json", JSON.stringify({ name: "@srasyndicate/basalt", version: "0.0.1", type: "module", exports: { ".": "./index.js" }, sideEffects: false }));
  write("node_modules/dep/node_modules/@srasyndicate/basalt/index.js", 'export const Button = "the nested copy";\n');
  try {
    const result = await esbuild.build({
      absWorkingDir: root, entryPoints: ["app.js"], bundle: true, format: "esm", write: false, metafile: true,
      external: ["react", "react-dom", "react/jsx-runtime", "@base-ui/react", "@base-ui/react/*", "@phosphor-icons/react", "@phosphor-icons/react/*", "cmdk", "shiki", "shiki/*"],
      logLevel: "silent", plugins: [basaltImportsEsbuild()],
    });
    const inputs = Object.keys(result.metafile.inputs);
    assert.ok(result.outputFiles[0].text.includes("the nested copy"), "the dependency's own copy is what it gets");
    assert.ok(inputs.some((f) => /node_modules\/dep\/node_modules\/@srasyndicate\/basalt\/index\.js$/.test(f)), "the nested copy is resolved as esbuild would resolve it");
    assert.ok(inputs.some((f) => f.startsWith("basalt-imports:") && f.endsWith(`${path.sep}app.js`)), "the app's own import is still rewritten");
    assert.ok(!inputs.some((f) => f.startsWith("basalt-imports:") && f.includes(`${path.sep}dep${path.sep}`)), "the dependency's import is not");
  } finally {
    nodeFs.rmSync(root, { recursive: true, force: true });
  }
});

// DECISIONS 320, 2.15: the version link, the release notes and the versions are each a module of their own, so an app that shows only the foot's link
// loads only that (VersionLink takes the rail's tooltip from AppShell, which loads it on demand). The Sources popup loads on a reader's first reach for a
// source line (release-sources.js, built on its own with Base UI's popover inlined, so it makes no shared chunk), and AppShell's rail tooltip for the
// version the same way (rail-tooltip.js). Measured with splitting: VersionLink 2,107, ReleaseIndex 31,035 (Base UI's accordion), ReleaseNotes 67,232
// (the accordion, the callout, the copy and text buttons; 173,798 with the popup up front); each limit is the measurement rounded up to the next 50.
// ReleaseNotes measured 67,535 once #127 was merged in (DECISIONS 328's Button and TextButton changes, which its copy and text buttons carry).
// ReleaseNotes 67,650 (main's) to 68,250 in DECISIONS 336: Button's edge and done seat.
// The repo review's press guard (Promise.allSettled in takeClick, in every button) merged in: ReleaseNotes 67,639, so 67,650.
// cimip-gaps-3 E2 (DECISIONS 246, this file's graph() on origin/main 9f17176f and the E2 head): ReleaseNotes 68,285 on main, 68,405 with E2 (+120: DotLine
// holds each fact with its dot, and the read ", " is inline text), so 68,250 to 68,450.
// The stream's merge: ReleaseNotes 68,405 on origin/main 6a78d57c, 68,533 on the combined head (+128), so main's 68,450 to 68,578.
// cimip-gaps-3 T5 (this file's graph() on origin/main 4e438ecb and on the T5 head): ReleaseNotes 68,533 on main, 68,708 with T5 (+175: Callout's `meta`,
// the head row a callout draws only when it is given one), so the limit goes up by that increase, 68,578 to 68,753.
// micro-details m2 (DECISIONS 419), measured with this file's own graph() and bundle() on origin/main 79453efb and on the m2 head; each limit rises by the increase alone: the release date's month and day glued through formatToParts (release-date.ts). VersionLink 2,111 to 2,300 (+189; 2,150 to 2,339), ReleaseIndex 31,035 to
// 31,224 (+189; 31,050 to 31,239), ReleaseNotes 68,629 to 68,875 (+246; 68,753 to 68,999).
// Tests resume: ReleaseIndex 31,863 (#204 +148, #212 +2, #224 the look port's M4 +35, T9's remainder; 31,614 to 31,900); ReleaseNotes 71,596 (#204 +298,
// #224 +257, #227 +15, #233 geometry's status label +266; 70,781 to 71,600).
for (const [name, limit] of [["VersionLink", 2_339], ["ReleaseIndex", 31_900], ["ReleaseNotes", 71_600]]) {
  test(`${name} alone, with splitting, loads only its own static graph (${limit} bytes at most)`, async () => {
    const { bytes, chunks } = await graph(name);
    assert.ok(bytes < limit, `${name}: ${bytes} bytes in ${chunks} chunks (limit ${limit})`);
  });
}

test("VersionLink loads none of the release notes, the versions or the tooltip", async () => {
  const { inputs } = await graph("VersionLink");
  assert.deepEqual(inputs.filter((input) => /release-notes|release-index|display\.js|@base-ui/.test(input)), []);
});

test("ReleaseNotes loads no popup up front: no popover, no positioning, no Floating UI until a source line is pressed", async () => {
  const { inputs } = await graph("ReleaseNotes");
  assert.deepEqual(inputs.filter((input) => /@floating-ui\/(dom|core|react-dom)|floating-ui-react|@base-ui\/react\/popover|release-sources|useAnchorPositioning/.test(input)), []);
});

// AppShell measured alone (the size table): 103,887 before the version, 115,101 with the rail's tooltip up front, 104,373 with it on demand; with
// splitting its static graph measures 104,964, so the limit is 105,000.
// cimip-gaps-3 T5 (graph() on origin/main 4e438ecb and on the T5 head): 104,924 on main, 105,239 with T5 (+315: `rail`, `banner`, `footnote` and the
// title context a phone page head registers in), so the limit goes up by that increase, 105,000 to 105,315.
test("AppShell loads the rail's tooltip for the version on demand", async () => {
  const { inputs, bytes } = await graph("AppShell");
  assert.deepEqual(inputs.filter((input) => /rail-tooltip/.test(input)), []);
  // Tests resume: 105,353 on the R2 head (#196 the composer's shell seat +146; 105,315 to 105,400).
  assert.ok(bytes < 105_400, `AppShell: ${bytes} bytes (limit 105,400)`);
});

// cimip-gaps-3 T5: a stream message's More popover (the quiet actions' touch form) loads the first time a reader reaches for More, from stream-more.js,
// built on its own with Base UI's popover inlined. With it up front StreamMessage measured 130,133 in the size table; on demand, 19,640 (15,052 on origin/main 4e438ecb before the quiet actions, the seat and the time link).
test("StreamMessage loads no popup up front: no popover, no positioning, no Floating UI until More is pressed", async () => {
  const { inputs } = await graph("StreamMessage");
  assert.deepEqual(inputs.filter((input) => /@floating-ui\/(dom|core|react-dom)|floating-ui-react|@base-ui\/react\/popover|stream-more|useAnchorPositioning/.test(input)), []);
});

// The chat round, PR 1 (Astra's review of #193, item 4): a failed message's corner tooltip and popover load when a failed message mounts, from
// message-failed.js, built on its own with Base UI's tooltip and popover inlined, so a plain Message carries neither. With them up front Message measured
// 181,264 in the size table; on demand its static graph measures 34,595 (this file's graph() on the fix-pass head), so the limit is 34,650. Fix pass 2
// (Astra's second review): a press made while the popups load is kept and replayed, and the app's recovery actions are handed in at the popover's level
// (inPopupLevel): 34,595 to 34,782 (+187), so the limit rises by the increase, 34,650 to 34,850.
test("Message loads no tooltip and no popover up front: no Base UI popup, no positioning, no Floating UI until a message fails", async () => {
  const { inputs, bytes } = await graph("Message");
  assert.deepEqual(inputs.filter((input) => /@floating-ui\/(dom|core|react-dom)|floating-ui-react|@base-ui\/react\/(popover|tooltip)|message-failed|stream-more|useAnchorPositioning/.test(input)), []);
  // Tests resume: 37,491 on the R2 head (#200 +829, #204 +217, #206 the bubble colours +72, #221 the look port's O3 +332, and the chat round's later PRs;
  // 34,850 to 37,500). Integrated: 37,525, the +34 being the avatar's initials drawn as generated content (DECISIONS 525, WCAG 2.5.3); 37,500 to 37,550.
  assert.ok(bytes < 37_550, `Message: ${bytes} bytes (limit 37,550)`);
});

// DECISIONS 316, ruling 3: TextButton draws its end icon through ControlIcon, so a chevron that opens something in place morphs; measured 11,412 (10,600 to 11,450).
// Stages and runs (DECISIONS 316): each new part has its own limit, the measured static graph rounded up to the next 50. StageMark carries Phosphor's five
// circled marks (one file each, as Terminal imports its marks) and the ring; StageBadge, RunTimer, RunAnnouncer and formatRunTime load no Phosphor, and none
// of them loads Base UI.
// cimip-gaps-3 E5: E1 had raised this limit to main's measure, because PR #143 built the lazy diagram-actions.js in the main build, so it imported
// Button's dist chunk and an app's bundler put Button and Base UI's button in a chunk every root import loaded. diagram-actions is built on its own now
// (build.mjs), and the limit is the measure on the E5 branch, rounded up to the next 50: RunTimer 24,162 on main, 6,091 (24,200 to 6,100; E1's
// `spoken` and the rail's whole seconds are about 312 of it); RunStage 38,512, 22,181 (38,550 to 22,200); StageList, RunStage 39,277, 22,948 (39,300 to 22,950); StageRail,
// RunStage 39,229, 22,900 (39,250 to 22,950). StageMark 14,451 (31,147 on main), StageBadge 5,414 (22,072), RunAnnouncer 582 (19,047) and formatRunTime 649 (19,114)
// are under the limits E1 left as they were, and none of them loads Base UI again.
// cimip-gaps-3 T1 (idle: Phosphor's CircleDashed, the badge's `states` seat, RunTimer's minute grain, the empty link before an idle node) and T2 (warning:
// Phosphor's Warning and the warning status; the clock seat, formatClock and formatStatTime; the stage's own disclosure, its chevron morph, ControlIcon and the
// popup level; the rail's popover, lazy in anchored-popover.js, built on its own with Base UI's popover inlined, so none of these loads Base UI) ship in one PR.
// Measured with this file's graph() on origin/main c67926bf and on the combined head; each limit is main's plus the combined increase: StageMark 14,451 to
// 22,797 (+8,346; 14,500 to 22,846); StageBadge 5,414 to 5,724 (+310; 5,450 to 5,760); RunTimer 6,091 to 6,897 (+806; 6,100 to 6,906, T1's alone); formatRunTime
// 649 to 818 (+169; 750 to 919: T1's minute grain in run-format.ts); RunStage 22,181 to 39,733 (+17,552; 22,200 to 39,752); StageList, RunStage 22,948 to 40,985
// (+18,037; 22,950 to 40,987); StageRail, RunStage 22,900 to 41,330 (+18,430; 22,950 to 41,380).
// The stream's merge (T1, T2 and T4's Reserve), measured with graph() on origin/main 6a78d57c and on the combined head, main's limit plus the combined increase:
// StageBadge 5,414 to 5,841 (+427; 5,450 to 5,877), RunTimer 6,091 to 7,016 (+925; 6,100 to 7,025), RunStage 22,181 to 39,851 (+17,670; 22,200 to 39,870),
// StageList, RunStage 22,948 to 41,103 (+18,155; 22,950 to 41,105), StageRail, RunStage 22,900 to 41,448 (+18,548; 22,950 to 41,498). StageMark (22,797) and
// formatRunTime (818) stay under 22,846 and 919.
// micro-details m2 (DECISIONS 419), measured with this file's own graph() and bundle() on origin/main 79453efb and on the m2 head; each limit rises by the increase alone: the glued value and unit (run-format.ts, the month and day in time-format.ts). RunTimer 7,016 to 7,286 (+270; 7,025 to 7,295), RunStage 39,851 to 40,130 (+279; 39,870 to 40,149),
// StageList, RunStage 41,103 to 41,385 (+282; 41,105 to 41,387), StageRail, RunStage 41,448 to 41,730 (+282; 41,498 to 41,780).
// micro-details m4 (DECISIONS 405 and 409), measured with this file's own graph() on origin/main 8213e73b and on the m4 head merged with it (fix pass 2, which
// found these three unmeasured at the first merge): a stage's run button carries its press's cause to the lazy anchored popover (causeOf, popup-input.ts), and
// the popover marks a key's open and close. RunStage 40,130 to 40,759 (+629; 40,149 to 40,760), StageList, RunStage 41,385 to 42,014 (+629; 41,387 to 42,015),
// StageRail, RunStage 41,730 to 42,359 (+629; 41,780 to 42,360).
// The agent trace, PR 1 (agent-trace decision.md): StageMark's faces move into stage-faces.tsx so a trace's seat can pass to its kind glyph, and formatRunTime
// takes the rail's whole-second form. Measured with this file's graph() on origin/main 3a307999 and on the PR 1 head merged with it; each limit rises by the
// increase alone: StageMark 24,231 to 24,455 (+224; 23,372 to 23,596), formatRunTime 1,643 to 1,682 (+39; 919 to 958), RunStage 42,717 to 42,940 (+223;
// 41,672 to 41,895), StageList, RunStage 43,969 to 44,192 (+223; 42,927 to 43,150), StageRail, RunStage 44,314 to 44,535 (+221; 43,272 to 43,495, one
// measure earlier); RunTimer 8,134 to 8,133. Main already measures over these limits (StageMark 24,231 against 23,372; tests paused since 24 Nov, DECISIONS
// 359): this PR does not settle that drift.
// Tests resume: StageMark 23,667 (#210 the agent trace's faces +224; 23,596 to 23,700); RunTimer 7,372 (#209 +60, #229 the event trace's clock +27; 7,295
// to 7,400); RunStage 42,235, StageList with RunStage 43,483, StageRail with RunStage 43,826 (#209 +61, #210 +223, #219 +52, #229 +27; 41,895 to 42,250,
// 43,150 to 43,500, 43,495 to 43,850).
for (const [name, limit, phosphor] of [["StageMark", 23_700, true], ["StageBadge", 5_877, false], ["RunTimer", 7_400, false], ["RunAnnouncer", 600, false], ["formatRunTime", 958, false], ["RunStage", 42_250, true], ["StageList, RunStage", 43_500, true], ["StageRail, RunStage", 43_850, true]]) {
  test(`${name} alone loads no Base UI${phosphor ? "" : " and no Phosphor"} (${limit} bytes at most)`, async () => {
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|cmdk|shiki/.test(f)), [], `${name} loads Base UI, cmdk or Shiki`);
    assert.deepEqual(inputs.filter((f) => /run-timeline/.test(f)), [], `${name} pays for RunTimeline's counter`);
    const marks = inputs.filter((f) => /@phosphor-icons/.test(f)).map((f) => path.basename(f).replace(/\.es\.js$|\.mjs$|\.js$/, ""));
    if (phosphor) assert.deepEqual([...new Set(marks)].filter((m) => !/^(IconBase|context|SSRBase)$/.test(m)).sort(), ["CheckCircle", "Circle", "CircleDashed", "MinusCircle", "Prohibit", "Warning", "XCircle"]);
    else assert.deepEqual(marks, []);
  });
}

// RunTimeline carries its toggle (TextButton, and so Base UI's button and the press wait) and the shared stage parts; StageList does not carry it (above).
// Main raised the limit to 41,850 for the safe-sinks merge (measured 41,838, above). The top edge's fade (DECISIONS 337: the cut row, measured on each
// scroll, focus and landing) adds about 730 bytes: measured 42,569 on the merged tree, so the limit is 42,600.
// cimip-gaps-3 E1 (DECISIONS 246): RunStep's `format` and `spoken` and RunTimer's add 371. E5: with the shared chunk gone (diagram-actions built on its own,
// build.mjs) it measures 42,941 (46,635 on main), so the limit is 46,650 to 42,950.
// cimip-gaps-3 T1: the idle mark (CircleDashed) and RunTimer's minute grain: 42,930 on main, 48,818 here (+5,888), so the limit is 42,950 to 48,838.
// The stream's merge (T1's idle and minute grain, T2's warning and its toggle count, T4's Reserve): 42,930 on origin/main 6a78d57c, 52,504 on the combined head (+9,574), so
// main's 42,950 to 52,524.
// The agent trace, PR 1: StageMark's shared faces, 57,002 on origin/main 3a307999 to 57,226 (+224), so 52,524 to 52,748 (main is already over it).
test("RunTimeline with RunStep loads Base UI's button and nothing else of Base UI (52,748 bytes at most)", async () => {
  const { bytes, inputs } = await graph("RunTimeline, RunStep");
  // Tests resume: 54,125 on the R2 head (#173 m2 +272, #174 m5 +12, #177 T9 +641, #203 the scroll-fade fix +78, #204 +194, #209 +55, #210 the agent trace's
  // faces +228, #229 +27; 52,748 to 54,150). Integrated with R1 (DECISIONS 519): 54,233, the +108 being R1's run-timeline fix that restores documented
  // behaviour (a window that comes back after keep={false} starts at its end again), so 54,150 to 54,250.
  assert.ok(bytes < 54_250, `RunTimeline bundle is ${bytes} bytes (limit 54,250)`);
  assert.deepEqual(inputs.filter((f) => /cmdk|shiki/.test(f)), []);
  assert.ok(!inputs.some((f) => /@base-ui\/react\/(esm\/)?(menu|dialog|select|popover|progress|meter|tooltip)\//.test(f)), "an unrelated Base UI part");
});

// The agent trace, PR 1 (agent-trace decision.md, sections 6 and 13): each part's limit is its graph() on the PR 1 head (merged with origin/main 666aebaa; TraceStep 64,786) rounded up to the next 50. TraceStep carries
// DisclosureRow (Base UI's collapsible), the shared faces, RunTimer and the overlay's ArrowsOutSimple, and no kind glyph; each kind is its own module and loads
// one Phosphor glyph and no Base UI; TraceList, TraceThought and TraceDiff load neither.
// PR 2 (the turn and streaming: what opens by itself, the reader's rules, the root's port in trace-port.ts and the Terminal context in trace-context.ts),
// this file's graph() on origin/main 94417942 and on the PR 2 head after the reviews of #220 (the arrival's guard, the port's direct reading and its
// watch while a part waits, the held seat's swap): TraceStep 64,782 to 71,180 (+6,398), so 64,800 to 71,198; TraceList 1,808 to 3,723 (+1,915), so 2,000
// to 3,915; TraceThought and TraceDiff unchanged. Trace is new: 66,845 (with "Done" before an app's head, DECISIONS 503), rounded up to the next 50. Trace carries DisclosureRow (Base
// UI's collapsible), StageMark's faces and RunTimer, and neither a kind glyph nor the overlay's ArrowsOutSimple (TraceStep's alone).
// The event stream (event-trace decision, DECISIONS 508; Neon's size ruling on #229): the clock (time-format.ts, Reserve) and the day rule are eager; the
// newest-first feed (the gate, the release dock, the core arrow-up and its glyph engine) is trace-feed.js, loaded on demand and built on its own, so no
// trace part reaches newest-first.tsx. This file's graph() on the fix-pass head, merged with origin/main 65d04530: Trace 72,270, TraceStep 77,916, TraceList
// 11,021, each rounded up to the next 50 (the size table: Trace 62,960 to 68,372, TraceStep 67,305 to 74,027, TraceList 2,803 to 10,090).
for (const [name, limit, marks] of [
  ["Trace", 72_300, null], ["TraceStep", 77_950, null], ["TraceList", 11_050, []], ["TraceThought", 1_400, []], ["TraceDiff", 1_600, []],
  ["TraceKindCommand", 4_000, ["TerminalWindow"]], ["TraceKindRead", 3_800, ["File"]], ["TraceKindWeb", 6_650, ["Globe"]],
  ["TraceKindThought", 6_950, ["Brain"]], ["TraceKindSubtask", 5_300, ["TreeStructure"]], ["TraceKindTool", 5_250, ["Wrench"]],
]) {
  test(`${name} stays at ${limit} bytes${marks ? `, loads no Base UI and ${marks.length ? `only Phosphor's ${marks[0]}` : "no Phosphor"}` : " and no kind glyph"}`, async () => {
    const { bytes, inputs } = await graph(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /cmdk|shiki|run-timeline/.test(f)), [], `${name} loads cmdk, Shiki or RunTimeline's counter`);
    // The fixture's own entry ("<stdin>") is an input too, and no file: only the package's files and its dependencies are read.
    assert.ok(!inputs.filter((f) => f !== "<stdin>").some((f) => /\bfunction planRows\b/.test(nodeFs.readFileSync(path.resolve(pkg, f), "utf8"))), `${name} loads the newest-first feed up front`);
    const glyphs = [...new Set(inputs.filter((f) => /@phosphor-icons/.test(f)).map((f) => path.basename(f).replace(/\.es\.js$|\.mjs$|\.js$/, "")))].filter((m) => !/^(IconBase|context|SSRBase)$/.test(m)).sort();
    if (marks) {
      assert.deepEqual(inputs.filter((f) => /@base-ui/.test(f)), [], `${name} loads Base UI`);
      assert.deepEqual(glyphs, marks);
    } else {
      assert.ok(!glyphs.some((g) => /^(TerminalWindow|File|Globe|Brain|TreeStructure|Wrench)$/.test(g)), `${name} loads a kind glyph: ${glyphs.join(", ")}`);
      assert.ok(!inputs.some((f) => /trace-kind-/.test(f)), `${name} imports a kind module`);
    }
  });
}

// cimip-gaps-3 T2: Stat's hint and a rail stage's detail open the anchored popover, which is lazy (anchored-popover.js, built on its own with Base UI's
// popover inlined): neither Stat nor StageRail has it in its static graph, and each reaches it only through a dynamic import.
test("Stat and StageRail load the anchored popover only on demand", async () => {
  for (const name of ["Stat", "StageRail"]) {
    const result = await esbuild.build({
      stdin: { contents: `import { ${name} } from "./dist/index.js"; console.log(${name});`, resolveDir: pkg, loader: "js" },
      bundle: true, minify: true, format: "esm", splitting: true, outdir: path.join(pkg, ".bundle-check"), write: false, metafile: true,
      external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
    });
    const outputs = result.metafile.outputs;
    const entry = Object.keys(outputs).find((file) => outputs[file].entryPoint === "<stdin>");
    const seen = new Set();
    const visit = (file) => { if (seen.has(file)) return; seen.add(file); for (const imported of outputs[file].imports) if (!imported.external && imported.kind !== "dynamic-import") visit(imported.path); };
    visit(entry);
    const holds = (file) => Object.keys(outputs[file].inputs).some((input) => /dist\/anchored-popover\.js$/.test(input));
    assert.deepEqual([...seen].filter(holds), [], `${name} loads the anchored popover up front`);
    assert.ok(Object.keys(outputs).some((file) => !seen.has(file) && holds(file)), `${name} never reaches the anchored popover`);
    const dynamic = [...seen].flatMap((file) => outputs[file].imports.filter((imported) => imported.kind === "dynamic-import").map((imported) => imported.path));
    assert.ok(dynamic.some((file) => holds(file)), `${name} reaches the anchored popover only through a dynamic import`);
    const statics = [...seen].flatMap((file) => Object.keys(outputs[file].inputs));
    assert.deepEqual(statics.filter((input) => /@base-ui\/react\/(esm\/)?popover/.test(input)), [], `${name} loads Base UI's popover up front`);
  }
});

// cimip-gaps-3 T9 (DECISIONS 403, test 10): an icon set's cost, measured with bundle() on the T9 head (the default Button is in the Button limit above, with its
// +427 for the lookup): IconProvider alone 259 bytes, defineGlyph with the renderer 2,794, one glyph (CloseGlyph) 2,836, Icon 745 (384 on main); each limit
// the measure rounded up to the next 50. The icon lift (DECISIONS 468, PR 3): Icon works out tallness from the glyph as given and draws data-tall, 745 to 863
// bytes with bundle() on origin/claude/icon-morphs ff7d8b2c and the lift head merged with it, so 800 to 900.
for (const [name, limit] of [["IconProvider", 300], ["defineGlyph", 2_850], ["Icon", 900]]) {
  test(`${name} alone, for an icon set, is small and loads no Base UI, Phosphor or engine`, async () => {
    const { bytes, inputs } = await bundle(name);
    assert.ok(bytes < limit, `${name} bundle is ${bytes} bytes (limit ${limit})`);
    assert.deepEqual(inputs.filter((f) => /@base-ui|@phosphor-icons|cmdk|glyph-flight|glyph-motion/.test(f)), []);
  });
}

// cimip-gaps-3 T9, the decider's note on PaletteChoiceControl's size: the five-or-more form (palette-select.js, the Select inlined) loads on demand, so a
// two-to-four-palette app's static graph is the control alone, measured with graph() at 4,331 bytes (153,375 before); fix pass 2 hands the form its opener's
// modal depth and level (layers.ts), 4,457; fix pass 3 hands it the enclosing Field's and Fieldset's state too (field-group.ts, fieldset-context.ts), 4,765 on
// the head merged with origin/main e77b083e; fix pass 4 applies that disabled state to the two-to-four form's radios too, 4,853 on the head merged with
// origin/main ea1e6ce8; the limit is that rounded up to the next 50.
test("PaletteChoiceControl alone, with splitting, carries no Base UI select up front (4,900 bytes at most)", async () => {
  const { bytes, inputs } = await graph("PaletteChoiceControl");
  assert.ok(bytes < 4_900, `PaletteChoiceControl: ${bytes} bytes`);
  assert.deepEqual(inputs.filter((f) => /@base-ui/.test(f)), []);
});

// The owner's picks, 29 Nov, Build A: Retry's and Remove's tooltips in FileRows load on demand (the composer's way, #196), so the rows' static graph stays
// near its size before the tooltips (40,092 on origin/main 10614120; 39,736 measured with the tooltip on demand) and holds no Base UI tooltip; the tooltip
// is still reachable as a lazy file (the positive control). Written and not run (DECISIONS 359).
test("FileRows loads its tooltips only on demand: its static graph stays near 40 KB with no Base UI tooltip, and the tooltip is one lazy file away", async () => {
  const { bytes, inputs } = await graph("FileRows");
  // Tests resume: 41,272 on the R2 head (#200's done seat +1,092 and #204 +219, less #197's -354, which the 41,000 had not seen; 41,000 to 41,300).
  assert.ok(bytes < 41_300, `FileRows: ${bytes} bytes up front (limit 41,300; it was 143,343 with the tooltip loaded up front)`);
  assert.deepEqual(inputs.filter((f) => /@base-ui\/react\/tooltip\/|\/dist\/rail-tooltip\.js$/.test(f)), [], "no tooltip in what loads up front");
  const result = await esbuild.build({
    stdin: { contents: `import { FileRows } from "./dist/index.js"; console.log(FileRows);`, resolveDir: pkg, loader: "js" },
    bundle: true, minify: true, format: "esm", splitting: true, outdir: path.join(pkg, ".bundle-check"), write: false, metafile: true,
    external: ["react", "react-dom", "react/jsx-runtime"], logLevel: "silent",
  });
  const lazy = Object.values(result.metafile.outputs).filter((output) => Object.keys(output.inputs).some((input) => /dist\/rail-tooltip\.js$/.test(input)));
  assert.ok(lazy.length >= 1, "the tooltip is reachable as a lazy file");
});
