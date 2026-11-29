# The Basalt HTML skill: sources

`.agent/skills/basalt-html/` is what an agent uses to write a standalone page. It is **built** from this folder; never edit the
files there by hand (a test fails if they drift from the build). The agent reads only `SKILL.md`, writes a body fragment, and runs
`compose.mjs`, which assembles the page. The skill stays cheap to read because the stylesheet and script are never in front of the
agent, and because `SKILL.md` holds only the rules every page needs and one line per module: a module's full usage is printed on
demand by `compose.mjs --usage core NAME …` (each module, then the modules it requires, then the classes, attributes and tags that
bring each in, read from the manifest; a module whose script builds a required module's markup, like the palette's rows, lists it in
`builds` and prints one line in place of that usage). `--usage` alone prints the index; an unknown name fails with it. After a page is composed,
compose prints the one-line warning of each module it added, which is that module's line in `SKILL.md`.

```
src/
  core.css, core.js        what every page gets (tokens come before core.css, from packages/tokens)
  modules/<name>.css|js    what a page gets only when its markup uses it (the accent module has no file here: build.mjs makes it from
                           packages/tokens/dist/css/accents.css, and a page gets it only when its markup sets data-accent)
  modules.json             the manifest: each module's classes, attributes, tags, text patterns, requirements, icons, byte budget and usage cap
  usage/<name>.md          the module's usage, in prose, printed by `compose.mjs --usage <name>` (core.md is layout, type, panels, buttons);
                           build.mjs copies them into the skill's parts/usage/
  icons.json               the Phosphor names a page can draw (Bold paths, at every size, are read from @phosphor-icons/react; the build fails for a name it hasn't got)
  compose.mjs              the tool an agent runs; copied into the skill folder as it is
  examples/*.body.html     the example bodies (two reports of unlike kinds and an interactive page), copied into the skill folder
build.mjs                  writes the skill folder: minified parts/, compose.mjs, examples/ (npm run build runs it)
test/                      html-skill (behaviour, both themes, axe), compose (detection, budgets, cheat-sheet mapping),
                           pixel (the example pages and a page with every component match #26), parity (against React)
```

The sources stay readable, with their comments. `build.mjs` minifies each file with esbuild (a dev dependency in the root
`package.json`) and keeps legal comments (`/*!`), which is where Phosphor's and Geist's licences ride.

## What joins the skill

The skill draws what a static page an agent writes needs: a report, an explanation, a mockup, a dashboard or a small tool that works offline. A
part that only makes sense in a running app (one that needs an app's state, a server, a stream, a session or a live feed) is React's alone, and a
prototype of a React component is built in React (`.review/director/dev.mjs`), not as a skill page. A React component gets a module here only when
such a page needs it (owner, 29 Nov 2026, the HTML skill audit, item 4).

By that rule the audit took out eleven modules: `notifications`, `toast`, `wait`, `command-list`, `search`, `selection`, `option-chips`,
`choice-card`, `number`, `app-tile` and `captioned`. Their names, the classes, attributes and calls that brought them in, and what to write instead
are under `removed` in `src/modules.json`. `compose.mjs` refuses a `<!-- basalt:use NAME -->` or `--usage NAME` of one, and warns by name when a
body still uses one (the page is written; that markup is neither styled nor run). The owner kept `combobox`, the palette (⌘K), `link-rows`,
`link-tabs` and `tab-bar` (the app shell's phone form needs it), and `pane` stays because the `release` page is laid out in one.

## Add a module

1. Write `src/modules/<name>.css` (inside `@layer basalt { }`; element rules inside `@layer reset { }`), and `<name>.js` if it needs
   script. The CSS carries its own `prefers-reduced-motion`, `forced-colors` and `print` rules. Use `%panel%` for the in-flow panel
   selector. Lengths come from `--basalt-*` tokens (the lint covers this folder).
2. A script module is one IIFE on `window.Basalt`: `(function (B) { var _ = B._; … _.step(order, "name", fn); })(window.Basalt);`.
   `B._` has `esc`, `icon`, `announce`, `getTheme`, `setTheme`, `step` (an init step; the order says where it runs) and, once the kbd
   module is in, `_.kbd`. Add a public method with `B.name = …`. No work at load time beyond defining things.
3. Add it to `src/modules.json`, in the order its CSS should come in the cascade (later wins a tie): `classes` (every class its CSS
   styles), `attrs`, `tags`, `text` (regular expressions on the body, for an API call, each with its words in `textWords`, which `--usage` prints), `requires` (other modules), `icons` (names its
   script draws), and `budget` (bytes of minified CSS plus script).
4. Write `src/usage/<name>.md`: prose that starts with `# <name>`, with the markup an agent writes, the classes, attributes and tags it
   needs, and every rule that belongs to this module alone (a rule that is true of every page stays in `SKILL.md`). Give it a `usage` cap
   in `modules.json`, a little above its size; the build fails for a module with no usage file or a usage file with no module. Then add
   one line to `SKILL.md`'s "Modules" index, in the manifest's order: `- **name** \`trigger\`: the one mistake an agent would make.`
   (the trigger is the class, attribute or tag that brings the module; the part after it is the warning compose prints after a page
   that uses the module). Keep each line short and `SKILL.md` within its byte budget. The test checks that every class in the index and
   in the usage texts belongs to the core or to one module, that a usage names only its own module's classes (or the modules it
   requires, or a mention listed in the test), and that using one brings its module.
   A source stylesheet can write `%icon:X%` inside a `url("…")` for a mask: the build puts the Phosphor Bold glyph there as a data URI. A module's script can write `%glyph:name%` for the path of a core glyph (the drawn set, `packages/react/glyphs/source.mjs`): `links.js` draws the new-tab arrow from `external` this way. A source stylesheet writes a container or media width as `%bp-md%`, `%bp-lg%`, `%bp-container%`, `%bp-container-sm%`, `%bp-container-lg%` or `%bp-short%` (a window's height), and a script writes the confirmation's hold as `%duration-confirm%`: the build reads each from the tokens package, so no source carries the number.
5. `npm run build`, then `npm run test:html-skill`. Rendered output must match React: add the component to `test/parity.test.mjs`.

## Parity with React

The rounds below are the parity history. The modules the audit took out (above) left with their parity cases and behaviour tests, so the
rounds that ported them (the overlays, forms and selection, commands and the controls port) now hold only what remains.

`test/parity.test.mjs` renders each component in Chromium next to its React counterpart in both themes and compares computed styles
(height, padding, radius; font size, weight, line height; text, fill and border colours; the focus outline). Every difference that
exists today is in `test/parity-differences.mjs` with its reason and source. The list only shrinks: a new difference fails the test,
and so does an entry that no longer differs. `PARITY_REPORT=1 npm run test:html-skill` prints what the run found. Loops (the spinners) are read at their first frame. A native `input[type=range]`
can't be read this way (Chromium doesn't resolve its `::-webkit-` parts in computed style), so `parity-1.test.mjs` measures the range's track,
thumb and fill by pixel instead, and pins the rest of the first parity PR's behaviour (number field, braille, ring, accent reader, forced colours). `parity-2.test.mjs` pins the second's (the palette's levels and rows, the glide, a focusable row's ring, the bar's removal, the selected table row, the segment's sliding pill and its fallbacks, a tab's icon). `parity-3.test.mjs` pins the third's, part A of batch 7 (the status family in forced colours on Canvas and on a lit row, beside React's; the links module: the social row, the new-tab arrow, icon only, the long form; the site bar in print). The status family's computed styles are compared with React's in every status in `parity.test.mjs`. `parity.test.mjs` also compares the overlay layer (the dialog and alert dialog, the sheet on every side, the popover, the menu, the tooltip, the toast and the notification centre, opened in React and in the skill, read against their trigger) and holds the one recorded difference, the site header's Menu-to-Close morph. `parity-4.test.mjs` pins the fourth's behaviour (focus in, trap and wrap, Esc, focus back, light dismiss, the menu's keys and typeahead, the tooltip, the toast's stack, clocks and announcements, the centre's glide and ring, reduced motion, forced colours, touch, axe), on the shared animation clock. The fifth, step 3 of batch 7 (the figures: the description list, the meter, the stat's source line, the terminal and the time chart), is compared in `parity.test.mjs` too (the chart's every drawn line, label and gap against React's, the terminal's gutter and marks) and `parity-5.test.mjs` pins its behaviour: the chart drawn from the data in its body, its reading by keyboard, hover and touch, its table, the missing-data hatch, narrow labels at 390, a group's shared gutter, the meter's reading and glide, the terminal's replay and copy (on the shared animation clock), reduced motion, forced colours, axe.

The sixth, step 4 of batch 7 (forms and selection: the select, the checkbox, radio and switch, the choice card, the pressed toggle, a table's checkbox column and the loops hold), is compared in `parity.test.mjs` too (every state of each part, the select's open list and its rows read as computed style, one recorded difference: the native popup has no shared glide plate) and `parity-6.test.mjs` pins its behaviour: labels and names, the keys on every control, the form's value, the mixed state, the select's typeahead and two-line rows, select-all and its count, the table's columns unmoved through selection (0px), the hold stopping every loop and its remembered state across tabs, then reduced motion, forced colours, touch and axe. A CSS mask can draw a core glyph: a source stylesheet writes `%glyph-mask:check%` inside a `url("…")` and the build puts the glyph's strokes there as a data URI (the pressed toggle's check).

The seventh, step 5 of batch 7 (navigation and layout: the site header in place of the old `.topbar` with its links, shared pill and narrow menu, `nav`, the app shell with its rail, the phone tab bar and the `glyph` module), is compared in `parity.test.mjs` too (the `NAVIGATION` cases: each part in React and in the skill at the same width, in both themes, with no difference) and `parity-7.test.mjs` pins its behaviour: a `.topbar` written before this step still renders the bar, the menu's focus, Esc, return and trap, `aria-current`, the glide and its fallbacks, the rail and its tooltips, the tab bar's safe area and More sheet, the layout tokens, the coarse-pointer link margin, then reduced motion, forced colours, touch and axe. A source stylesheet or script writes `%bp-md%`, `%bp-lg%` or `%bp-container%` for a breakpoint, and the build substitutes the value from the generated tokens (a media query cannot read a token). The core glyphs are drawn at build time into `parts/glyphs.json` (rest and selected, from `packages/react/glyphs/source.mjs`); compose adds the ones a page names (`data-glyph`) or a module draws, as it adds icons. Compose reads markup and code for what a page uses, never comments (HTML, script or style).

The eighth, step 6 of batch 7 (tables and filters: the still table, the table additions of decision 95, the multi-select filter and its result line), is compared in `parity.test.mjs` too (the `TABLES` cases: the still table with its sort control in every state, the empty row, compact density and the scroll hint, the pinned columns at 390 with the table scrolled, the chips on desktop and touch, the checklist with and without its search band, and the result line, in React and in the skill at the same width, in both themes, with no difference) and `parity-8.test.mjs` pins its behaviour: header positions, column widths and alignment held to the hundredth of a pixel through a sort in every column, a filter to one row and to none, a page of long text and a load (at 1440 and 390, both themes), the page's `scrollbar-gutter`, the sort cycle and `aria-sort`, the whole cell as the button and its ring, the pinned columns' place, opaque fill, divider and focus reveal, a pinned cell's pixels against React's, the chips and the checklist chosen by count, Clear's x from "Any" to "N of N", the keys between the search band and the rows, the result line spoken once on the shared clock, then reduced motion, forced colours, touch and axe. A source stylesheet draws no gradient (the test forbids it), so a pinned cell's wash is the cell's `::before`, which differs from React's flat gradient image by at most one level of 255 in rounding.

The ninth, step 7 of batch 7 (commands: the command list in the page and list plus preview, two-line rows in the palette and `.rows`, and `size-list-width` in place of `.split`'s raw 20rem), is compared in `parity.test.mjs` too (the `COMMANDS` cases: the panel, band, held list, rows one and two lines, the lit row and the shared plate in use, the foot, the no-match state, the split at 1440, a push at 815, the push at 390 with its Back band and detail, and the palette's two-line row, in React and in the skill, in both themes, with no difference) and `parity-9.test.mjs` pins its behaviour: focus in the field (a combobox with `aria-activedescendant`), the keys, the plate shown only while the list is in use, the held height (0px through a no-match query), the count spoken once after 400ms on the shared clock, ⌘K's one owner, the split at 816 and the push at 815, the push's focus to the heading and Back's return (the field with a hardware keyboard, the region on touch), two-line rows and the plate's glide between them, the palette's description, then reduced motion, forced colours, touch and axe. The list's module extends the palette's (`Basalt._.palette`: its rows, filter and what choosing an item does), so a page with a list also carries the palette's script.

The tenth, step 8 of batch 7 (art: the stage and paired art under the site header, and framed art), is compared in `parity.test.mjs` too (the `ART` cases: the stage at 1440 and 390 with the bar over it, the paired pictures, a frame in every aspect with its caption and credit, in a card, failed and while it loads, in React and in the skill, in both themes, with no difference) and `parity-10.test.mjs` pins its behaviour: the pair that is shown for the page's theme (the toggle's, the system's, a class root, a nested root) and the one that is downloaded, the stage's pull-up, level and headroom, the bar smoked from the top and after a scroll, a frame's box held to 0px through a load, the placeholder, the fade's timing, the failure with and without words, no script, then print, reduced motion, forced colours and axe. The bar never clears over a stage here: React's clears only over a stage that declared its headroom passed by the test helper, and a page has no test run, so the skill declares none (DECISIONS 108's note) and a stage is smoked from the top. The same PR brings the status rim to the `callout` (DECISIONS 82): the callout's parity case compares every border side of every status at three levels, and `parity-10.test.mjs` pins the rim at every level it can sit on and in forced colours.

The eleventh, step 9 of batch 7 (the rest of the overlays: the combobox and the sparkline), is compared in `parity.test.mjs` too (the `REST` cases: the closed field with its placeholder, caret and focus ring, a chosen value, the open popup with its rows, the check, the two-line row, the lit row, the shared plate and the disabled row, the empty sentence, touch, and the sparkline with data, a decimal and one sample, empty, loading and loading with nothing yet, in React and in the skill, in both themes, with no difference) and `parity-11.test.mjs` pins its behaviour: the combobox's roles and what the script writes (the hidden input that takes the `name`, the caret, the popup, the listbox named by the field), the keys (down and up through none at each end, enter, esc and esc again), filtering by label and description with case and accents ignored, the chosen label showing every row, emptying the field clearing the choice, the value written back (the hidden input, `comboboxchange`, `Basalt.combobox`), focus staying in the field through a click, the caret, a click away and Tab, the popup's place and flip, the shared plate gliding on the shared clock, the placeholder in forced colours (E1), then reduced motion, forced colours, touch and axe; and the sparkline's name and words, its empty and loading states, a hostile label, bad JSON, a redraw, the hold on every loop, reduced motion, forced colours and axe. The combobox's rows are the menu's (React's Combobox renders `MenuItem`'s classes), copied into its own CSS as the select's list copies them, so it needs the popover and glide modules but not the menu; the sparkline's value is React's number ticker as it stands at rest (the words for a screen reader, a box for each character), since the skill has no value to ease.

The twelfth (the motion rules, DECISIONS 136, 143 and 148) is `parity-12.test.mjs`, with `motion-rules.test.mjs` for behaviour: the loops toggle's icon form (named by its `title` alone, one name and no description, as React's), the narrow menu's pause row (its place, box, words and pressed state against React's `SiteHeader` at 390 in both themes and forced colours), an ambient mark and its loop, the chart's entrance (the same marks, count, duration, delays and fill), and a new data set mid-entrance gliding bars, lines and markers from where they are drawn. A real print (`beforeprint`) and the print media query each settle a running entrance, and `Basalt.pageChange()` tells the entrance a page changed without a reload.


The fourteenth (the controls port, DECISIONS 154) is `parity-14.test.mjs`: the skill's `option-chips` module against React's `OptionChips` (the legend, the count, a resting, a chosen and an unavailable chip and their seats, the +2 focus ring, forced colours) and its `link-tabs` module against `LinkTabs` (the row, the current link, a resting link and the underline at 36, 48 and 56, in both themes), then their behaviour: choosing moves no chip (0px), an unavailable chip is reached by the arrow keys and never chosen, a 56 row is 48 in a container under 640, and under 720 the row is replaced by a select of the same links (the form at 719 and 720, one navigation exposed and one Tab stop at each width, nothing moving between the markup and the script, choosing navigates, `linktabsnavigate` for a page that routes itself (focus stays on the select; on the default a new page loads), the "Go to" label before the page's name and in the select's name, a letter or arrow on the closed select held and never navigating, 44 tall on touch). The switch row, the button forms, the text button and the tabs' shared seat are React's alone.

The sixteenth (versions and release notes, DECISIONS 320) is `parity-16.test.mjs`: the `release` module and the version link, written by `tools/changelog/skill-body.mjs` from the made-up fixtures, beside React's `ReleaseNotes` and `VersionLink` from the same records, in both themes at 1440 and 390 (a release, its header, an entry, the source line, the sources panel, the version link in a footer and at the foot), with no difference; `release.test.mjs` pins the module's behaviour (the folds written open and closed by the script to `hidden="until-found"`, no script, print, the arrival, the copied addresses, the version link's tooltip in the rail).

The log slots, status bar, command block, event log, source stamp, inline-label rows, filter toolbar, notice bar, listbox, open list, drawer and `Reflow` are React's alone: the skill has no module for them (DECISIONS 167, Q8). Whether the skill gets the links and the charts is not decided.

The panels, art and parts port (DECISIONS 162) is `parity-panels-art-parts.test.mjs`: the skill's flat table and two-line cell (`data-flat`, `.table-call`), the closing block (`data-closing`, which brings the type-layout module for `--basalt-section-gap`), captioned columns (`.captioned`), the app tile (`.app-tile`: a 120-point polygon clip and the hairline as a mask of the same outline, so no script and no page-level definitions) and the period stepper (`.period`) rendered beside React's in both themes and compared by computed style, the tile by pixel at every size (a pixel may differ by anti-aliasing at the edge only), then the stepper's room (0px through the whole-span view), its ends' focus, its row under 640px of its container, forced colours, print and axe.

## The pixel baseline

`test/pixel.test.mjs` compares the pages compose.mjs builds with the pages recorded in `test/fixtures/baseline-*.html` (the two examples
and `kitchen-sink.body.html`, one of every component), pixel for pixel, in both themes at 1440 and 390 wide. The fixtures began as PR #26's
two templates, byte for byte. A PR that changes a pixel on purpose re-records them in the same commit: `npm run build`, then
`node tools/html-skill/test/record-baseline.mjs`. The diff of the fixtures then shows what moved, and the PR shows a before and after of every
region that differs. It does not delete or loosen the test. (Fonts stay out of the fixtures: each has a `<!-- basalt:fonts -->` placeholder.)

## What compose.mjs does with a style, a title and a reference

A body's `<style>` moves to the head after Basalt's, with its `media` kept as written (so print-only CSS stays print-only); any other attribute on it
(`type`, `nonce`, `blocking`, `title`) is refused by name, because compose.mjs writes the style itself and would lose it. The page's title is the body's
non-empty `<title>`, else its first `<h1>` read as text (an image in it by its `alt`), else "Untitled page". After the page's own line and the modules'
warnings, it prints one warning listing each `src`, `href`, `data`, `srcset` or `poster` on a tag, and each `url()` or `@import` in a style, that leaves
the file (not a `#fragment`, a `data:` or `blob:` URL, `mailto:` or `tel:`, nor a `link rel="canonical"`): a page is one file with no network, so each is
something that will not load offline. An `<a href>` is listed too, marked "(a link)", since it is the reader's to follow and not a load. The page is still
written and the exit is still 0. `compose()` returns the same list as `external`. A chart that throws while it is drawn (a `locale` the browser
rejects) leaves that figure empty and the charts after it drawn, with the reason in the console.

## What a composed page needs from a Content-Security-Policy

A page is one file with no network, so a policy can allow almost nothing. Measured on the two examples and the Blacksand page (no `on*=""` handler, no `eval` or `new Function`, no URL that leaves the file), the least policy that gives no violation is:

```
default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:
```

`img-src data:` is needed wherever the page draws a `data:` URL as an image, a CSS background or an icon: a form control's marks, a framed image, a stage's picture, a `<link rel="icon">`; leave it out for a page with none. With `'unsafe-inline'` replaced by a hash (`'sha256-…'`) for each inline `<script>` and `<style>` block, every script still runs and the only thing blocked is the `style=""` attribute that many components carry, so `style-src-attr 'unsafe-inline'` is the one thing a strict policy cannot drop. The scripts write their styles through the CSSOM, which a policy allows. With scripts off a page follows the system theme and its text is readable, but its icons are not drawn (an icon-only button such as the theme toggle is an empty box), the tabs' other panels stay `hidden`, and a disclosure's content stays closed. `test/audit-fixes-c2.test.mjs` composes the two examples and loads them under both policies.

## The head

A body may carry `<meta name="description" content>`, named metas for `robots`, `author`, `referrer` and `keywords`, `<meta property="og:…" content>`, `<meta name="twitter:…" content>`, `<link rel="icon" href="data:…">`, `<link rel="apple-touch-icon" href="data:…">` and `<link rel="canonical" href>`; `compose.mjs` lifts them into the head after the title, in the order written, and refuses any other `meta` or `link` with that list (it owns the charset, viewport and colour scheme, and an icon is a `data:` URL because a page makes no request). Body microdata stays where written: a `meta` with `itemprop` and `content` and none of `name`, `http-equiv`, `charset` or `property`; or a `link` with `itemprop` and `href` and no `rel`. Other tags carrying `itemprop` pass through the same head checks as tags without it. Inside an `svg`, a `math`, a `template`, a script, a style or a comment a tag is left as written.

## Fonts

`compose.mjs` inlines both Geist faces on every page. It does not drop the mono face, because whether a page draws it cannot be decided from its text.

## Known limits

The input contract is a complete HTML body fragment using the documented markup, not every string that a browser can recover as HTML. The composer is a small tokenizer, not an HTML validator or tree builder. Its checks catch the tested cases that consume the suffix, but acceptance does not certify arbitrary malformed HTML. An open ordinary HTML element can contain the final script; that script need not be a direct child of `body`.

Foreign elements keep their actual namespace, regardless of their spelling. HTML inside SVG belongs in `foreignObject`; HTML inside MathML belongs in `annotation-xml` with a literal `encoding="text/html"`. Foreign-content breakout tags, unmatched foreign end tags, encoded annotation encodings, and `mglyph` or `malignmark` directly inside MathML text integration points are refused. For the last two, supply a complete MathML fragment without that exception, or put HTML in an annotation. SVG scripts are refused: put executable scripts in HTML. Comments must use the normal `<!-- text -->` ending. These are conservative authoring restrictions, including some browser-recoverable input.

Automatic init detection is a lexical convenience, not a JavaScript parser. It recognises a direct `Basalt.init(...)` or `Basalt?.init(...)` call in an inline executable HTML script, including an HTML integration point but excluding an inert template. Comments, quoted strings, template literals and regular expressions are not calls. Script types must be literal, and a literal direct init call in an event handler is refused; put that call in an inline HTML script instead. An author-owned init call must actually execute exactly once. The composer does not evaluate JavaScript: it cannot prove conditional execution, follow aliases or computed names, inspect template substitutions or external scripts, or protect its suffix from `document.write`, document replacement, or code that changes Basalt. Those cases and JavaScript grammar beyond this lexical scan have no automatic exactly-once guarantee. For example, `if (false) Basalt.init()` suppresses the automatic call but never initialises the page. Make the direct call unconditional, or let the composer add it.

The palette keeps its original scrim and painting on the page. Inside a native modal, its scrim uses a manual top-layer popover to escape clipping and transforms while retaining the host’s focus scope. Its logical host closes it when that host closes or is removed. Dialogs and sheets may open above a palette; their keys belong to them, and closing them resumes the palette.

## Budgets

In `src/modules.json`: `budgets.skillMd` (the context an agent pays for `SKILL.md`: a cap, 11,950 bytes as this is written, that has been raised with
the owner's approval each time the index grew), `budgets.core` (the CSS and script of every page), a `budget` per module, and a `usage` cap per usage
text (the context an agent pays for one module, on demand). There is no cap on the page with every module: the tests bound it by the sum of the parts'
caps, the icons, the glyphs and the page shell, so no byte can arrive that a part's own cap does not govern. They are tested. Raising one needs the
owner's approval, as the old 80 KiB cap did.
