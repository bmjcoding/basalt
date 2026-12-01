# Basalt foundations

The decisions under every Basalt component, and why each was made. The values live in
`packages/tokens/tokens/*.tokens.json`; this page explains them. Change a value there,
and change the reason here.

Basalt is one system for every SRA Syndicate product: Blacksand, srasyndicate.io,
baileymjones.com, N1 and what comes after. It's monochrome. A product adds colour through one
of Basalt's accent classes, in its named roles, and nowhere else; under a palette (below), a product's own colours take the palette's
named roles too, and in a messenger thread a reader's chosen tint paints the two bubble fills ([The message tint](#the-message-tint)). One colour of
Basalt's own marks a finished action's check as it lands ([Confirmation](#confirmation)). A diagram's card may carry a service's own mark
([Service marks](#service-marks)), and a titled code block's head its language's own mark ([Language marks](#language-marks)), each in its owner's colours.

## Principles

- **Meet WCAG 2.2 AA by construction.** Every text, boundary and focus pair is tested on
  every surface it can appear on (`packages/tokens/test/contrast.test.mjs`). A token change
  that breaks a pair fails the build. **One exception: a run timeline's tail.** In a `RunTimeline` with `keep`, a finished step
  older than the newest `keep` recedes: the first is `text-tertiary`, then `text-secondary` at `opacity-recede-2` to `-5` (0.5, 0.32,
  0.2, 0.12) over its own ground, and a failed step the same from `status-danger` (0.88 first), so it stays a muted red. The first
  step is 4.5:1 on every surface; the rest are below it on purpose. It is allowed because the page offers the same content at full
  contrast, by WCAG's own technique (G174): a control that is itself 4.5:1 sits directly above the tail, opens the whole record in
  full ink and in full, and says when the tail holds a failure. Five things hold it: a step that is running, waiting or retrying
  never recedes; a failure was said when it happened and stood in full while it was among the newest; everything a tail row says
  stays in the accessibility tree; under more contrast and in forced colours nothing recedes; and no other text in Basalt uses these
  tokens. The window's top edge fades the one tail row it cuts, from transparent at the edge to opaque at that row's bottom, only when the row is at the
  second step or deeper and the edge crosses its words; it never fades a whole row, a row holding focus, or a step that runs, waits or retries,
  and under more contrast and in forced colours the edge is a plain cut. A test holds each to it. **A second: the band of a scrolling cut.** Text inside a fade
  band is below 4.5:1 on purpose (primary ink over about its outer two fifths, an ink near 4.5:1 over all of it), held by behaviour: the band exists only where
  more is hidden, every word rests at full contrast a scroll away in the same port, focus and the active row are never under it, and under more contrast and
  in forced colours there is none. `data-fades="off"` on the root turns every fade off; a page that must meet 1.4.3 to the letter offers a control that sets it
  (G174).
- **The page is the darkest layer, in both themes.** Anything closer to you is lighter.
  Light mode never puts a full white page in front of you.
- **Borders build structure; shadows exist only for things that float.**
- **Panels have one rim:** a 1px edge in two solid colours, at most 8% white on top and 6%
  on the other sides in dark, uniform in light. No gradient along or across an edge, no inner
  glow or sheen, no blur, no animation, no outer frame, no light falloff on the page. Never
  on controls or chips. One panel draws its rim in a colour: a status callout, and a message that was not sent, in its status colour at 45%
  over its own fill, still one solid colour on every side (see [Callouts](#lines-states-and-actions) and [The messenger](#the-messenger)); every
  other panel, a toast included, keeps the neutral rim. Under more contrast every side is the input boundary's value, one solid colour (see [More contrast](#more-contrast)). See [Elevation](#elevation).
- **Cut content fades.** Where a scrollport's edge hides more content, the content fades to nothing at that edge and is never
  sliced: over `size-scroll-fade` (20px) on an inline edge and `size-scroll-fade-block` (16px) on a block edge, never more than a
  quarter of the port. Only a side that hides content fades, and by no more than the distance hidden, so the band grows from nothing as
  the reader leaves an end and is gone when they reach one; a port whose content fits has no mask. The fade is a mask on the content:
  it paints no colour and follows whatever is behind it, and it never sits on a box that draws a rim, a shadow, a fill or a focus
  ring, which are drawn on the box around the port and stay solid; a classic scrollbar and a bar held at the port's edge stay solid
  too. It follows the reader's scroll and never a clock, so reduced motion and the hold keep it. A focused item, the row the keys are
  on and a newly chosen item are brought clear of the band with room for the ring, measured after the move; and a band never reaches a
  focused item or the row the keys are on, shortening to the room left and to nothing where they meet the edge. Every faded port can
  be scrolled by keyboard. Faded content stays in the accessibility tree and takes clicks. Under more contrast, in forced colours,
  under reduced transparency where the browser reports it, in print, and with `data-fades="off"` on the root, the mask is off and the
  edge is a plain cut; before script runs there is no fade. Not faded (the owner, DECISIONS 397): text that ends in an ellipsis or a
  clamp, a table scrolled sideways, a field being typed in (one with focus; a `SearchField` and the search dialog's field fade at rest when their words overflow, and are plain while focused), a diagram's stage, and the window's own edge. The run timeline keeps its
  own measured fade on its tail row and fades no other row. The focused or chosen item is brought clear of the edge with room for its
  ring whether or not the fade is drawn, so under more contrast, in forced colours and with `data-fades="off"` the same reveal runs (a
  sideways strip of tabs or segments included; it has no edge buttons). **A floating scroller contains its scroll**
  (`overscroll-behavior: contain`, micro-details m4, S2): a port or shell inside a surface that leaves the flow (a menu, a popover, the
  bell's list, a dialog, the command and palette lists, a styled select's picker) does not pass a wheel past its end on to the page. An
  in-flow box (a code block, a textarea, a listbox, a terminal, a table) never contains it: scrolling down a page does not stop because
  the pointer crossed one.
- **No ornament that signals "generated":** no gradient borders, no glow, no bounce, and no
  scale on press. Colour never carries meaning alone.
- **Default words follow the owner's rules for words.** A string a component ships (a label, a status, an empty state, an announcement, a key hint) is written in US English, in
  sentence case, as a plain fact with no slogan, and a status names the step it is in. `.agent/skills/site-words/SKILL.md` has the rules and how a rewrite is approved. A word that
  belongs to one product's rhythm or subject (such as a week, a check-in or a run) is not a default: the product sets it.
  (Micro-details m2, DECISIONS 419.) **Characters:** words Basalt ships and pages write use “ ” and ‘ ’, and an apostrophe is `’`;
  never converted inside a reader's input, code, identifiers or URLs. An ellipsis is the one character `…`, never three periods. A menu
  item or button that asks for more input before it acts ends in `…` ("Rename…", "Move to…"); one that acts or opens a view at once does
  not ("Open", "Copy code"). Status words, busy buttons (they keep their resting label under the ring) and announcements get no `…`;
  the prompts "Select…", "Search…" and "Search commands" are unchanged. Developer-facing text (console warnings, thrown errors,
  comments) stays ASCII. **Glue:** a no-break space (U+00A0) joins a value and its unit ("10&nbsp;MB", "12.3&nbsp;s"), a clock and its
  period or zone ("6:42&nbsp;PM", "18:52:07&nbsp;CST"), a short month and day ("Nov&nbsp;4"), a quarter and year ("Q1&nbsp;2027"),
  shortcut text outside `Kbd` ("⌘&nbsp;K") and a two-word product name. Never a phrase or a sentence, and the space is always written,
  never dropped. Basalt's formatters glue only where they write a breakable space between the two; a separator `Intl` writes (U+202F,
  a direction mark, a comma, its own U+00A0) is kept, and the space between two pairs ("1&nbsp;hr 5&nbsp;min") and before a year stays
  breakable. **Locale:** the default is `en-US` everywhere (DECISIONS 207), so a server render and the browser agree. An app that
  localizes resolves the reader's language from `Accept-Language` or `navigator.languages`, never from where they are, and passes
  `locale`. **Left as written:** code, a key chip, an identifier and a product's name carry `translate="no"`, so a page translator leaves
  them; React sets it on `CodeBlock`'s and `Terminal`'s code, `InlineCode`, `CommandBlock`'s command, each `Kbd` key chip (never the
  spoken words), `AppBrand`'s name and a `mono` `TableCell` or `DescriptionItem` value (never its missing words), before the caller's
  props, so a caller can change it.
- **One smoked surface.** The only translucent, blurred surface is an app's sticky header
  bar ([Chrome](#chrome-the-smoked-header)). Every dialog, sheet, menu, popover, toast and the
  command menu is solid. Use the class once per viewport; translucent layers never stack. Over art
  at the top of a site's page the same bar may be clear, with no fill and no blur
  ([The clear bar](#the-clear-bar-over-art)).
- **Native is first-class.** Tokens are platform-neutral and generate CSS, TypeScript and
  Swift (Kotlin when an Android app needs it). Components are native per platform; tokens, icons and type are shared.

## Colour

All colours are OKLCH and inside sRGB, so every display shows the same colour. The neutrals
are achromatic (no tint) and named by HSL lightness: `neutral-4` is `#0a0a0a`.

**Browser chrome.** A page's `theme-color` is its ground (`surface-page`: `#fafafa` in light, `#000000` in dark, or the palette's), never
animated. A static pair scoped by `prefers-color-scheme` serves a page before or without script. The head script keeps one tag of its own
first, for the theme shown, and a palette that changes the ground sets that tag's light and dark colours. An app with its own `theme-color`
renders no Basalt pair, and Basalt then writes none. (DECISIONS 420: React's `themeColorMeta` and `themeBootstrap`, the skill's compose and
core.)

**Selected text** is a wash, `selection-fill` (black at 24% in light, white at 24% in dark), with its ink lifted to `selection-ink`
(`text-primary`), on every surface. On an inverse fill (a primary button, a focal diagram card) the fill is `selection-fill-inverse` and the
ink the surface's own. In forced colours it is the system's `Highlight` and `HighlightText`, and more contrast does not step it. The page
base and the skill's core draw it. A component never repaints a page's selection, with one exception: a message bubble's bare words take the bubble's own
band, the page's in light and white at 18% in dark, and a filled tint's black at 60% in both themes (chat PR 4, closing T10 build answer 7; see [The message
tint](#the-message-tint)). (DECISIONS 420: the ink holds 5.81:1 or better on the band
over every ground, and every band shows at least 1.7:1 against its ground.)

### Surfaces

Depth is four levels, `surface-0` to `surface-3`. A role token is one of them, so naming the
levels changed no pixel.

| Level | Dark | Light | Roles that use it |
|---|---|---|---|
| `surface-0` | `#000` | `#fafafa` | `surface-page`: the page, and app sidebars |
| `surface-1` | `#0a0a0a` | `#fff` | `surface-raised`: a panel on the page (cards, tables, code blocks); inputs; a menu, select or popover opened from the page or a sidebar; a dialog, sheet or command menu (a modal resets to level 1); and a toast (always level 1) |
| `surface-2` | `#111111` | `#fff` | `surface-overlay`: a panel in a panel, a popup opened from a card or a modal (a menu from a table row, or from a dialog), a modal's inner panels |
| `surface-3` | `#171717` | `#fff` | `surface-top`: the deepest panel, a popup opened from a level-2 panel (the cap), tooltips; under the selected pill in a segmented control and in vertical tabs (dark adds the selected wash) |

| Role | Dark | Light | Use |
|---|---|---|---|
| `surface-sunken` | `#0a0a0a` | `#f5f5f5` | Wells and code blocks on the page |
| `surface-well-2`, `surface-well-3` | `#111111`, `#171717` | `#f5f5f5` | A well one or two levels deeper (see below) |
| `surface-sunken-strong` | `#111111` | `#f0f0f0` | Table headers, segmented-control tracks (bands, not boxes) |
| `surface-chrome` | `#000` at 92.5% | `#fafafa` at 96% | The fill of a sticky header bar, the page colour with alpha. The only translucent surface; see [Chrome](#chrome-the-smoked-header) |

Dark steps up from true black in small increments, as Linear does. Nothing above the page
is pure black, so large moving surfaces never smear on OLED (pixels at `#000` switch fully
off and lag when they turn back on). Light sits the page just below white, as Vercel does,
so white cards lift without a shadow. In print the tokens are the light set, whatever theme the screen shows: the tokens build writes
it, and an app that prints dark on purpose overrides it.

**Depth is by level, and the level is not a prop.** It is a private context, rendered as
`data-level`, that crosses portals as the modal depth does:

- an in-flow panel (Card, TableContainer, CodeBlock, Callout, the preview card, a message bubble) is its parent's
  level plus one, with level 3 the cap. A message bubble's fill is the exception to its level's surface on one side: yours is the
  plate of the level the thread sits in, as a secondary Button's fill is (theirs is its own level's surface). A tinted fill (a later
  PR) does not step with the level; its inks are proved on the fill itself;
- a non-modal popup (Menu, Select, Combobox, Popover) is its opener's level plus one, with a
  floor of 1 and a cap of 3. A menu opened from the page or a sidebar is level 1 (`#0a0a0a`, 1.06:1
  on the page, its rim 1.19:1 on the page); from a card, a table row or a modal, level 2
  (`#111111`); from a level-2 panel, level 3 (`#171717`). The floor is 1 in both themes: in light,
  levels 1 to 3 are one white, so it changes no pixel there;
- a modal (Dialog, AlertDialog, Sheet, CommandMenu) resets to level 1 above its scrim, so what it
  holds starts at 2: a card, a code block or a menu opened inside a dialog is `#111111`. The modal
  depth that stacks z-index is a separate context and is unchanged;
- a Tooltip is the inverse fill and has no level (the look port, M4; DECISIONS 497, rule 3): `action-primary` under `action-primary-text` (17.94 /
  17.93; its plain keys at `opacity-amount`, 8.54 / 9.65), no rim, `shadow-overlay`, 12/16, `space-1-5` by `space-2-5`, radius 6, no caret. In forced
  colours it is `Canvas` and `CanvasText` with a 1px `CanvasText` border. `RailTooltip` is the same tooltip; the cut cell's plate, `TextPeek` and the
  chart readouts stay level 3. A Toast is 1, whatever it was shown from: it is portalled and does not sense what is under it, and
  its rim and `shadow-overlay` separate it from a menu or a dialog of the same level. Over a level-2 menu it is a step
  darker than what it covers, which is rare and which the rim answers. In light nothing changes, because levels 1 to 3
  are one white (the owner, 9 Nov 2026: "Near-black, like menus", overruling the council's no-majority default of level 3,
  which was the grey he had objected to before).

A grey menu on the black page was the complaint that moved the floor from 2 to 1 (the owner, 9 Nov
2026, with the council: 4–0 on `#0a0a0a`, 3–1 on opener plus one). The page is `#000` and the rim carries
the edge, so a level-1 popup is near black without being OLED-smeared.

In light, levels 1 to 3 are one white. Nesting shows by the rim (and a shadow when the panel
floats), never by a darker fill: a darker panel on a lighter one would read as sunken, the
opposite of raised. Wells follow the same rule in dark (a code block in a card is level 2,
`#111111`; in a dialog, which is level 1, a code block is level 2 as well) and stay `#f5f5f5` in light. Inputs keep their fill and their 3:1
border at every level.

**The nesting guard.** Most grouping is not a panel:

1. Group with space or a divider first.
2. A panel is for a distinct object: a code block, a table, a preview, a callout.
3. Go at most one panel deeper inside any in-flow panel (a card holding a preview that holds a
   code block is three rimmed boxes whose fills step about 1.05:1 each: nested boxes).
4. Level 3 is the cap; beyond it, use a divider. A message bubble in a card may hold one object (a file, an image, a code block, a
   quote's well): three surfaces, the cap. Nothing inside that object is a panel (chat round, PR 1).
5. Bands (a table header, a settings row) are not boxes.
6. Floating surfaces are a layer, not nesting: they follow the popup and modal rules above.

### Text

| Role | Dark | Light | Worst case on any surface |
|---|---|---|---|
| `text-primary` | `#f4f4f4` | `#171717` | 16.2:1 / 15.7:1 |
| `text-secondary` | `#bababa` | `#4d4d4d` | 9.27:1 / 7.4:1 |
| `text-tertiary` | `#979797` | `#6b6b6b` | 6.11:1 / 4.68:1 |
| `text-disabled` | `#6c6c6c` | `#a3a3a3` | Exempt (disabled controls only) |

On a hover or selected wash, tertiary text becomes secondary, and tertiary is not drawn inside your message bubble (as on a
secondary Button: its fill is the plate, where light's tertiary is 4.37:1; it is drawn as secondary there). In light the wash takes tertiary
below 4.5:1 (4.01:1 at worst); in dark the lifted tertiary holds 4.76:1 or better on a wash, and the step is
kept as a rule so both themes behave alike (DECISIONS 166). Four text levels were considered and rejected: Linear's fourth (`#62666d`) is 3.0 to
3.45:1, which fails AA.

### Lines, states and actions

- **Hairline:** `0 0 0 1px` at 14.5% white (dark) or 8% black (light), with a second 1px
  ring in the page colour behind it, so the translucent line mixes against the same colour
  on any background (Vercel's technique). Badges, avatars and Back to top keep it, and an outline Button's edge is the hairline drawn inside its box (a
  secondary Button has no edge: it is its plate). Decorative; it carries no required information: a control's label or glyph names it.
- **Rim:** a panel's edge, and the only edge a panel has. A real 1px `border` (so forced colours
  keep it), 6% white on the sides and bottom and 8% white on top in dark (`border-rim` and
  `border-rim-top`), and 8% black on every side in light, where a lit top on a white panel would
  not show. On Card, TableContainer, CodeBlock, Callout, the preview card, Popover, Menu, Select
  and Combobox popups, Dialog, AlertDialog, CommandMenu, Sheet (its inner edge) and Toast. Never on a control, chip, badge or pill,
  and never on a Tooltip, which is the inverse fill (below).
- **Divider:** rules between table rows, menu groups and card sections: 6% white in dark, 8% black
  in light, never brighter than the rim (the header bar's line and the phone tab bar's top hairline are the exceptions; see
  [Chrome](#chrome-the-smoked-header)).
- **Input boundary:** 38% white or 45% black, 3.4:1 or better on every surface (WCAG 1.4.11).
  Vercel's inputs measure 1.35:1, and Linear's borders 1.3:1; neither passes.
- **Focus:** a 2px outline with a 2px offset in the secondary text colour, 7.4:1 or better.
  A field flush with a clipping edge takes the focus outline inset (offset −2px) around its visible
  band. A modal palette whose input is its only focus stop shows none. Against the fills and rim
  composites it touches the inset ring is 8.0:1 or better in dark and 7.1:1 in light.
  Outlines survive Windows forced-colours mode; box-shadow rings don't. **No state is ever marked by an outline:**
  selected, active, current and pressed never draw one. A diagram's contour says what a part is in the data (a flowchart's shape, a
  critical task, a blocked card, a backbone activity), always with a word. It is the part's own edge, never a ring added to it, and it is
  never selected, active, current or pressed. Focus is a 2px ring at +2 outside the control, drawn inside at −2
  only where +2 would be cut or would cross a neighbour: a field or band flush with a clipping edge (the search dialog's
  band, a flush listbox, an inline-label row), a sortable header cell, a phone tab bar cell, a ghost control hung at an edge whose box ends less than 4 from the edge of its room, a segment of a track while it
  scrolls (a track that fits keeps +2; cimip-gaps-3 t4), a cut cell of a still table (a focus stop, which shows its own ring after Esc has closed its plate), and a
  calendar's day (the cells abut: the ring is drawn round the day's plate, on the cell's edge; blocks H1), and a joined member (a `ButtonGroup`'s or
  `ToggleGroup`'s: at +2 it would cross its neighbour; on a primary member it is doubled, see [Joined controls](#lines-states-and-actions)).
  A focusable row (a link or button in a list, not a listbox option) takes the same control ring at +2, outside the
  row, and its list keeps at least `space-1-5` (6px) between a row and any clipping edge so the ring is never cut. A
  full-bleed band that holds its own control focuses that control. A band that is itself the link or button takes the
  flush-field −2 inset above. A sortable table header is exactly that band (see the still table below). Navigation
  items are focusable rows: their ring goes around the hugging pill (see [Navigation](#navigation)). So are the
  notification centre's entries: links or buttons, which join the hover glide on navigation's rules (below), and the disclosure row (see [The conversation stream](#the-conversation-stream)). Otherwise Basalt ships none:
  the rows of Menu, Select, Combobox and CommandMenu are options and show the plate, breadcrumbs and pagination are
  inline, a `PanelList` row is a band that is itself the link or button (the flush −2 inset; see [Lists and facts](#lists-and-facts)), and any other settings or list row is the app's own markup. The accordion trigger is the one full-width band that is
  itself a button; it keeps the ring it was built with
  and is open for the panel.
- **Hover and selected:** washes of 6% and 9% white, or 4% and 7% black, so they work on any
  surface. A hovered control's hairline steps up to 24% white or 16% black (`border-hover`; `text-secondary` under [more contrast](#more-contrast)). A hover wash is a row of a
  list, not a plate: it runs full bleed and never lifts ink.
- **Chosen, one of many** (a segment, a tab, the current page, a navigation item) is the label at 600 in primary ink,
  against 400 in secondary at rest, on the furniture's own shape: a raised pill in a track, the underline under a
  horizontal tab, the plate under the current page, the inverse fill under a chosen day (blocks H1, the look port M4; a calendar's days rest in primary ink:
  they are data, not a selector's labels, so the weight step stands without an ink step). Every label reserves its 600 width (as navigation's label does), so
  choosing moves nothing: every other item's box is exactly where it was. The weight is the cue that does not rest on
  colour (WCAG 1.4.1, technique G182): a wash alone is about 1.2:1, and the pill (1.14:1 in light, 1.35:1 in dark
  against its track) and the ink step (1.75:1 in dark, 2.12:1 in light) support it without carrying it. The information that must reach
  3:1 (1.4.11) is the label, which is text and holds 4.5:1 on its fill at every level. An icon in a chosen
  item draws its selected form (closed and filled), with a label beside it or without one, in the same box, so it moves nothing
  (decision 145), a 16 by 16 box at size 16, one centre line with the words, 6px apart, wherever the words sit (beside them, in a span, or with the icon inside
  that span). In a segment or tab the live words and icon keep their start edges inside the reserved width, including a plain label; the spare width sits at the end, so a resting label sits a little before the centre of its item and nothing inside the item moves when it is chosen (DECISIONS 150 for a label with an icon; DECISIONS 156, 3 to 1, for a plain label). The 600 is on the label, not on the item (decision 149), and every label Basalt can draw twice reserves its width and is 600 when chosen: plain text,
  text with plain elements, icons and components (a Phosphor icon beside words, an app's own small component, words in a span, a tab an
  app draws as a link whose children are its words). The second copy of such a label is there for its width only: it holds no `id`, no
  `name`, no reference and no control, in the committed DOM after mount and after every update; native-element copies are cleaned in props and need no observer, while opaque component copies are checked and observed in the DOM. The narrow case that is not
  reserved keeps its weight and moves nothing, and still reads as chosen by its pill, underline or plate and its primary ink: words
  Basalt never sees (an app's own `render` that supplies them), and a label that holds a control (an `input`, including a hidden one, `select`, `textarea`, `button` or form), a frame (`iframe`, `object` or `embed`), media (`video`, `audio` or `canvas`), a script, a style, a dialog, a template or a slot, including one a component renders, which cannot be drawn twice safely; React and the HTML skill share this decline set. In the HTML skill a chosen
  segment or tab is 600 itself until the script has drawn its label (and with the script off), then the weight sits on the label; a declined label is marked `data-bare` and keeps 400. Its script still widens resting items once on initialization (possibly after a painted frame); the composer reserving labels and drawing glyphs before the first frame is a later batch (decision 150). The pill is `surface-top`; in dark it is
  `surface-top` plus the selected wash, as one solid fill (`#2c2c2c` on a `#111111` track), so a 36px pill in a vertical
  track reads as a pill and not as a wash; in light it is white on the track. **The pill's edge is its hairline and
  nothing else** (`border-hairline`, 1px, no offset and no blur): it sits in the flow, so it casts no shadow. Pagination
  is the weak case of the cue: a numeral at 600 against 400 on the level's plate with the pill's hairline (DECISIONS 497: no stroke of its own; the plate is
  1.28 to 1.35:1 on its ground in dark and 1.17:1 in light, the numeral on it at least 12.68:1 and 14.70:1). A calendar's chosen day is not the weak case: it is the inverse fill (DECISIONS 497, rule 4), a
  checked box's, and the 600, `aria-selected`, the field's text and the agenda's heading carry it with the fill. **In forced colours** the chosen segment, the chosen vertical tab and the
  current page are `Highlight` with `HighlightText`, the horizontal tab keeps its `Highlight` underline, and each keeps
  its 600; none draws an outline, so the focus ring shows on the chosen item as on any other, and the current page's box
  shadow is cleared. Status: decided by the council and approved by the owner (DECISIONS 138 and 139); the implementation hasn't been reviewed.
- **A share bar's form at hydration** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed): `ShareBar form="auto"` draws the inline form on the server and measures before the first client paint, so server
  HTML can change form once at hydration; a page that knows its form pins it (`form="inline"` or `"legend"`).
- **Server-rendered component labels (current limit):** opaque components render a second live instance for width, so hard-coded ids and controls can be duplicated in server HTML until hydration (permanently without scripts), and declining an unsafe component at hydration can change 600 to 400 and shift layout; a complete fix needs a larger server-safe reservation contract. The copied component is a second live instance on the client too, so its effects run twice.
- **A wash over an opaque fill** (a pinned table's hover and selected washes) is one colour: the wash's colour at its
  own alpha mixed over the fill with `color-mix`, in sRGB, as a browser composites it. It is never a gradient, an image or
  a pseudo-element layer. In a still table a hovered or selected row's wash is on every cell of the row, pinned or not, in React
  and in the skill alike (decision 149): each cell is that one colour, a pinned cell stays opaque in every state, and no column,
  header or row height moves. Status: decided by the council and approved by the owner (DECISIONS 138, 139 and 149); the implementation hasn't been reviewed.
- **The active row** (the row a keyboard or pointer is on, in Menu, ContextMenu, a Menubar's menus, Select, Combobox, CommandMenu and CommandList;
  one popup row for all of them, DECISIONS 497) is a plate and a lift. An open submenu's trigger is lit the same way. The plate is a rounded rectangle (radius 8) in the selected wash, painted as one solid
  `background-color` per level and never a layered image (forced colours turns an image into a backplate):
  in dark the next level plus the wash, `#262626` on level 1 (1.31:1 against the panel) and `#2c2c2c` on level 2
  (1.35:1), and at the cap, which has no next level, the wash alone over `surface-3` (`#2c2c2c`, 1.28:1); in light
  the 7% wash (`#ededed` on white, 1.17:1). The lift is the ink: a rest row's label and glyph are secondary
  (10.24:1 on level 1 in dark, 8.45:1 in light) and the active row's go to primary (13.64:1 and 15.33:1 on the
  plate). A hint (a host, a region, a count) lifts from tertiary to secondary on the plate (in light tertiary
  falls under 4.5:1 there; in dark it holds 4.76:1 or better, and the step is kept as a rule, DECISIONS 166); a shortcut's plain keys lift from tertiary to secondary (see [Keyboard keys](#keyboard-keys)). There is no weight change: the active row is where the
  keyboard is, not a choice, and a weight that followed the arrow keys would flicker (a chosen item, whose 600 width is
  reserved, is a different state and does take weight); the chosen value is the check. There is no bar, no inset outline and no ↵ chip, except the opening list's cursor row, which keeps one (DECISIONS 155, V6): the owner ruled the vertical bar and the outline AI
  tells (9 Nov 2026), and the plate with the ink step is the cue that does not rest on colour (1.4.1) and says where
  focus is (2.4.7). A chosen value (a Select option, a checked item) is a check in primary ink at the row's start, in a
  16px slot that every row of the
  popup keeps, a row with no check and no glyph too, when any row has one, so labels align, with no extra weight; its label stays secondary until lit. A
  Combobox's check is at the row's end instead (DECISIONS 497), in a 16px seat every row keeps, so its labels start flush with their group's heading.
  **Danger** keeps its colour at rest and lit, its word and its glyph, and a lit danger row's plate is tinted: the danger colour at 12% mixed in sRGB
  over the popup's own level, one solid colour (the owner's Option B, DECISIONS 498; 5.19:1 or better for the danger words on it, in both themes and
  both contrast modes). This is the one red fill Basalt draws, on a lit danger row in a popup only; "never a red fill" holds everywhere else. With the
  glide the row's own plate draws the tint over the shared one. Group labels are tertiary, 12/16, weight 500 (5.33:1 or better), and
  start where the option text does: at the row's text edge, and past the check or glyph column when the popup has one, never at the plate's edge (the
  owner, DECISIONS 500).
  In forced colours the lit row is `Highlight` with `HighlightText` for its label, glyph, hint and chip text and border,
  `forced-color-adjust: none` on the row (Chromium otherwise paints a Canvas backplate behind forced text and the
  label renders as a black box), a solid plate, a danger row taking the same pairing, and the panel on `Canvas` with
  a real `CanvasText` border. With a fine pointer the plate is one shared element that glides between rows (see
  [Motion](#motion)); each row's own plate is the fallback.
- **Tabs and segments.** Horizontal tabs keep a 2px underline that slides under the active tab: it is horizontal, not the
  vertical line the owner ruled out, unless `variant="contained"`: the segmented control's track and sliding pill, with tab semantics (DECISIONS 497, rule 7;
  a `surface-sunken-strong` track at radius 8 with `space-1` of padding, 28px tabs at radius 6, drawn at 44 on touch and under 720 and keeping their 6 as a segment
  does, no divider, one size; in forced colours the chosen tab is `Highlight` with `HighlightText`). The chosen underline is as wide as the tab's content (label, icon, count), never
  its padding, and still slides. The row hangs as the edge rule says, and a row that scrolls keeps the ring's 4 clear on every side,
  bringing a focused tab fully into view, so the ring is always at +2 (DECISIONS 358). A horizontal tab (and a link tab) is radius 8 on its top corners from 36px, as a 36px control is; compact (32) keeps 6 (DECISIONS 167). Vertical tabs are a column of 36px pills (radius 8) in a track (padding 4, radius
  12, `surface-sunken-strong`), the chosen one raised as the segmented control's pill is; there is no divider. The
  chosen tab's pill slides as the segmented control's does (see [Motion](#motion)). The segmented control keeps its
  horizontal size (28px segments in a track of padding 2 and radius 8) and takes the dark pill fill above. In all four
  (and in pagination) the chosen label is 600 against 400, each reserving its 600 width, as above. On touch every
  item stays at least 44px, and a segment keeps its radius of 6: it is nested in a track of 8 with 2 of padding.
- **Settings and list rows** are full-bleed bands, not plates: each row spans the card edge to edge, dividers run edge to
  edge, and a row you can act on takes the hover wash (the card clips the corners). A choose-one list inside a card uses
  the menu plate. There is no settings-row component; this is the pattern for an app's own markup.
  A ruled list on the page (a directory, the big link rows) is not a settings row: it takes the ink lift and no hover wash
  (DECISIONS 152).
- **Primary action:** the inverse of the page (near-white on dark, near-black on light),
  brightening to pure white or black on hover, and stepping to `action-primary-press` (the
  action colour 85% toward the page: about `#bfbfbf` in dark, `#333333` in light) while pressed.
  Its text is 11.4:1 or better on the pressed fill. A secondary Button presses to its plate under the selected wash, as one colour; ghost,
  outline and danger buttons press to the selected wash. A press is a colour step and nothing moves (see
  [Motion](#motion)), a joined member's included: a scale there would open the seam. A latched toggle, a filter trigger with values chosen and the current page keep their fill through a press: the change on
  release is the response. **A dropdown's opener takes no press step** (a Select, the Combobox caret, a Menu's trigger in any render, the filter
  trigger, the search trigger, a stream's or message's More): while it is held it shows what it shows unheld (its hover under a hovering pointer,
  else its rest), on touch too, and its open state and popup are the response. The rows inside keep their press (DECISIONS 476). **A choice that
  latches on release takes no press step** (a choice card, an option chip, a multi-select chip, a switch row, a calendar day or row): while it is
  held it shows what it shows unheld, on touch too, and the choice on release is the response, one step from its hover (or rest) to its new state,
  never through a third fill (DECISIONS 496). A choice box (a checkbox, a radio, a switch) keeps its press.
- **The button ladder** (take A′, PR 1; the a2 council's decision): primary, secondary, outline, ghost, by how loud each is. **Secondary** (the default
  Button) is its level's plate (`--basalt-plate`, `plate-0` to `plate-3`) with primary ink and no edge; hover is the plate under the hover wash and a
  press the plate under the selected wash, each one colour (no new token: 4% and 7% black in light, 6% and 9% white in dark, the washes' own alphas); disabled is
  the hover wash with disabled ink; loading keeps the resting fill and ink. Its label holds 9.56:1 or better on the press fill, a note or zero count 5.46:1 and
  the amount 5.86:1 (dark; 12.61, 5.94 and 5.93 in light). **A secondary holds no tertiary ink**: tertiary falls under 4.5:1 on the hover and press fills.
  **Outline** is transparent with primary ink and the hairline as its edge, inside the box, in both themes; hover is the hover wash with the edge at
  `border-hover`, a press the selected wash with the same edge; it never latches. Its edge is decorative: the label or glyph names the button, as ghost has no
  edge at all. **Ghost** is words or a glyph in secondary ink with no fill until hovered. **A limit:** in light the plate is within 1.07:1 of a sunken ground (a
  well, a header band, a track), so a secondary there is told by its label alone; use outline there.
- **Joined controls** (`ButtonGroup`, `ToggleGroup`; the look port, batch O2, DECISIONS 492, 497, 498, 500). Buttons, IconButtons, an Input or a MenuTrigger
  joined as one object (`role="group"`, named): a pager's previous and next, a field and its button, a split button (a Button, then an IconButton with
  `ChevronDownGlyph` as a `MenuTrigger`). The variants, fills, washes and latched state are the members' own. Outer corners keep each member's radius for its
  size; **a joined inner corner is 0**. One seam divides two members, inset on the later one's start edge: 1px of `border-divider` between secondary or ghost
  members; **between two primary members 1px of `action-primary-text`** (17.94 / 17.93 on the fill, unchanged under more contrast, no new token); between
  members that draw an edge (outline, danger, a field and its button, a secondary under more contrast) the two edges overlapped by `size-hairline`. Mixed
  variants take no seam. A hovered member is raised so its edge is drawn whole. A member's focus ring is drawn inside it at −2; **a ring that touches the
  inverse fill is doubled** (a joined primary member here, and a calendar's chosen day): on a primary member the `border-focus` ring at −2 and 2px of `action-primary-text` inside it, so the ring meets that ink
  (9.27 / 8.10) and not the fill (1.65 / 2.12). A joined member's press is its colour step alone (never a scale, which would open the seam). In forced
  colours the seam is the members' own system borders, overlapped. **Toggle Group** is the same strip of ghost toggles (`pressed`, each on or off by
  itself) in a `Toolbar`: each member on its own hairline edge, overlapped, so the strip's edge and the lines between members are those edges; pressed is
  the latched fill and the glyph's selected form, a text toggle keeping its reserved 16px seat. One of many stays `SegmentedControl`. Status: decided by
  the look-port council (Fable decided; DECISIONS 492, 497, 498) with the owner's thumbs up on the port (DECISIONS 500); the implementation hasn't been reviewed.
- **Status:** danger, success and warning, each a dot beside a text label, never a coloured
  badge fill. Danger is also a text colour (4.77:1 or better, including on the hover and selected washes; light `#ba1d27`). There is no filled red button:
  a destructive action is red text on a red hairline, quieter than the primary action, with
  focus starting on Cancel. In tables a status is a plain dot and word, not a pill per row. Light warning is `oklch(0.60 0.137 62)` (DECISIONS 167, Q9g): 3.22:1 and 3.08:1 on a selected row over `surface-sunken` and `surface-sunken-strong`, where the old 0.62 measured 2.98:1 and 2.85:1. The council named the same chroma, 0.142, which is outside sRGB at that lightness, so the chroma is the largest the gamut holds (0.138, taken down to 0.137 for a margin); hue is unchanged.
- **Disabled** keeps its control's shape with the disabled text colour and a fainter line.
- **Selected rows** (a table) are the selected wash as a band, edge to edge (on every cell of the row, pinned columns included), with no bar and no edge mark, in
  forced colours too. The state is carried by the row's checked box and by a count in words, not by the wash
  (about 1.2:1): the first column is a checkbox column (a `Checkbox` per row, labelled "Select {name}", and a header
  box that is mixed while some rows are selected), and the count ("3 of 12 selected") is written in a polite live
  region by the app. Basalt ships no helper for the column or the count: the column is the app's own markup on
  `Table`, `TableCell` and `Checkbox`, given a first column
  `var(--basalt-select-column)` wide (`size-control-md`, 32, on a pointer; `size-tap-min`, 44, on touch and under 720, where the column
  holds the checkbox's whole hit area and nothing reaches the next column), the box centred in it, and never more than `space-4` from the column's start: a column a word heads is sized
  for its word, and its boxes start on the cell's line, under the word. The row takes `selected`.
  Outside a table the same selection is `SelectableList` (see [Lists and facts](#lists-and-facts)), which draws the boxes, the all box and the count.
  Do not mark selection with a vertical line.
- **The still table** (the owner's rule, decision 71: header positions, column widths and alignment never move, through
  sort, filter, paging or loading). `Table` takes `columns` and is then `table-layout: fixed` from a `colgroup`: every
  column has a width except one, which takes the rest, and `minWidth` is where the container scrolls sideways instead of
  squeezing the columns. Widths are never measured from content. A cell truncates with an ellipsis, never a hard clip (a
  link in a cell is a block that carries its own), and **a cut cell can always be read**. While a cell is cut it is a focus stop (a cell
  that is whole is not, and opens nothing), and on hover (after the tooltip's wait) or focus its whole value opens in place over it:
  a level-3 plate with the rim and `shadow-overlay`, radius 8, its text starting exactly where the cell's does and wrapping at the
  container's end edge, never past the viewport (a cell scrolled half out of view brings the plate in). Esc closes it without moving
  the pointer or focus, the pointer can move onto it, and it stays until hover and focus have both left (WCAG 1.4.13); it is
  `aria-hidden`, because the cell already holds the value. Opened by the keyboard, the control ring at +2 goes round the plate; after
  Esc, and for any cut cell in focus, the cell shows its own ring, the flush-field −2 inset. The row is at least 40px (32 compact, 44
  comfortable and on touch) and no column moves.
  Each cut cell is one added tab stop, and the count is measured in the review round. A column of one fixed form (a date, a time,
  a status word) is sized for its longest form under WCAG 1.4.12 spacing, about 1.3 times its width at rest, so only free text is ever
  cut. A header's label is sized to fit its column under WCAG 1.4.12 text spacing, as a fixed-form column is: a sortable header is
  the whole cell as a button, and a plate over it would take its pointer and cover its indicator, so a cut sortable label opens no plate
  (its accessible name already holds the whole label); a plain header keeps the plate (DECISIONS 142). The plate fades in over `duration-base` on `ease-out` and out at 0.75× on `ease-in`, and never scales, because a scale would
  move the text; under reduced motion it still only fades. In forced colours it is `Canvas` with a `CanvasText` border.
  **Status:** decided by the council (DECISIONS 138) and approved by the owner (DECISIONS 139); the implementation has not been
  reviewed. **A column is hidden only by the reader's choice** (the Columns menu, `DataTableColumns`; the look port, batch O4, and the owner's answer to
  question 2, DECISIONS 498), never by width: its width goes to the one remainder column (the text column while it shows, else the pinned name, so
  hiding the text column makes the name the remainder; see [Table column types](#table-column-types-and-the-one-remainder)), every other column keeps its width and alignment, the pinned
  name, the select column and the action seat (`size-control-5xl`, 56) cannot be hidden, and sort, filter, paging and loading still move nothing. The
  headers after a hidden column move, by the reader's own choice. **The sort control is the whole header cell** (decision 84): a
  press anywhere in it sorts, and the cell is the button, so it takes the flush-field −2 inset focus ring and has no wash.
  Every sortable header reserves a 16px seat for the indicator **after the label, in every column** (DECISIONS 261), so the
  indicator arriving moves no column. A start-aligned label never moves. In a numeric (end-aligned) column the label rests on the
  numbers' edge, over the empty seat, and moves aside to make room while the indicator shows (hover, keyboard focus, sorted, and
  always on touch, where the caret always shows): a transform on the label alone, over `duration-base` on `ease-out` and back at
  0.75× on `ease-in`, and on a fine pointer the indicator fades in over `duration-fast` once the label has cleared its seat. Under
  reduced motion the label does not move: it keeps its place beside the seat, as on touch. Column widths, alignment, the header's
  height and every other column never move. Hover and focus lift the label from secondary to primary and show a tertiary up-down
  caret in the seat (always, on touch); sorted, the direction arrow takes the seat in primary and the label stays primary. The arrow is
  one drawing that turns (DECISIONS 468): half a turn between ascending and descending over `duration-slow` on `ease-out`, clockwise from up to
  down and back the other way, on touch as anywhere and at once under reduced motion. While a header is unsorted its hidden arrow already points
  the way its first sort goes (`TableHead` writes `data-first-sort` on the `th`), so a first sort never spins, and an arrow that leaves drops at
  once. Under an icon set that replaces either arrow, the two swap. Nothing else in the header moves. There is no weight change. `aria-sort` is on the `th`, only on the sorted column. **A press cycles three states:** the column's first
  direction, then the reverse, then the table's own order (the order it loaded in) with no column lit and no `aria-sort` anywhere.
  Text starts ascending; a numeric column, or one with `firstSort="descending"` (a time), starts descending. Rows always sort from
  the table's own order, never from the order on screen, so ties keep it and the third press gives it back row for row (`sortRows`,
  and the HTML skill's own sort). An app may load the table sorted on a named column; the third press still returns its own order.
  The header band is 32px, and 44 on touch. **A column explainer** (`TableHeadExplainer`, given to a `TableHead` as
  `explainer`; the HTML skill's `.explainer` inside a sortable `th`) says what a column means. It is only for a column a reader could
  misread without it (a term of art, a coined name, a measurement whose method changes the reading), never a plain name; one to
  three sentences and at most one link, never a control; if most headers need one, the table needs a better caption. It is a
  popover, not a Tooltip (it can hold a link): the opener's level plus one, the neutral rim, radius 12, `shadow-overlay`,
  `space-4` inside and at most `size-popover-max` wide, growing from .98 over `duration-base` on `ease-out` and leaving at 0.75× on
  `ease-in` (a fade only, under reduced motion). It opens from the header itself, on hover after the tooltip's wait (600ms, at once
  within 400ms of another closing), at once on keyboard focus, and on a long press (500ms) on touch, where the header raises no text
  selection or callout; a tap sorts. A press before the wait sorts and cancels it, and a sort press closes an open one, which stays
  shut until the pointer and focus have left. It sits above the header, on the column's start edge (its end edge on a numeric
  column) and kept inside the window, else beside the header (the end side, then the start side), never below, so never over its
  own column; with no room it opens nothing (a long press first scrolls the page up to make room), and it closes, focus or not, when its
  header leaves the view or the room goes. WCAG 1.4.13 applies: Esc dismisses it without moving the pointer or focus, the pointer can
  move onto it (a pause in the gap between header and card keeps it), and it stays until hover and focus have both left. Inside a modal
  it is written into the modal's own layer, so its link stays reachable.
  Its words are the sort button's description; the button's name stays the label and it is never a popup trigger. Tab from an open
  header goes into its link, then on. **On a header that does not sort** the opener is the header cell itself: it becomes a focus stop
  (`tabindex="0"`) described by the card's words, with the −2 inset ring of the still table's other stops, and opens the same way
  (hover after the wait, keyboard focus, a long press); a press there does nothing else. The cell keeps its role and its name, the
  column header, so a screen reader hears the column and then what it means, and nothing new is drawn in the header (a small trigger
  would need a seat that every header of its kind then reserves, and a second stop in a sortable header). The HTML skill's explainer
  stays on sortable headers; this form is React's alone. A header with one is sized for its label under WCAG 1.4.12, as every header is. A table
  without explainers loads none of its code. **Status:** the three states, the arrow after the label and the explainer were picked
  by the owner (DECISIONS 257, 261), built by Opus, reviewed by Astra. When no row matches, one row spans every
  column under the unchanged header with a sentence and an action that names what hid the rows (`TableEmpty`; DECISIONS 207): a search alone gets a sentence that names the term
  (`No runs match “zzq”.`) and "Clear search"; a chosen filter gets "Clear filters", which in the mixed case clears the search too. It is outside the sticky rules.
  **At 390** the table scrolls and `pinned` leaves the name sticking, and the select column and the name when there is
  one. A pinned cell is opaque at its level in every state (rest, hover, selected, forced colours: the row's wash is laid
  over the panel's fill as one cell background), and a header or action focused from the keyboard scrolls clear of the pinned
  columns (the container's `scroll-padding-inline-start`, finished on keyboard focus for a cell that is only half covered). A tap
  never scrolls the table: it focuses before it clicks, and a scroll then would carry what was under the finger away (DECISIONS 261). **The
  scrolled-edge divider** is one of the few vertical lines Basalt allows, and a **meter's target tick** is another (see
  [Vertical lines](#vertical-lines)): each is structure (a 1px `border-divider` at the pinned edge, drawn only while the
  table is actually scrolled; a labelled scale tick on a meter's slot) and never a selection, sort, active or status
  mark. The owner's ruling against the vertical bar is about marks, and these are not marks. Another structural edge is
  added to this list by name, with its reason, never by a general exception. **App guidance:** set `scrollbar-gutter: stable` on the page's
  scroller. A filter that shortens the page removes a classic scrollbar, which widens the page and so the one remainder
  column, and every header after it moves; reserving the gutter prevents it. Fixed layout alone cannot (an overlay
  scrollbar never shows the problem, which is why a test on a Mac cannot either).
  **A cell that wraps** (`TableCell wrap`, `TableRowHead wrap`; the HTML skill's `data-wrap`; cimip-gaps-3 T3): every other cell is one
  cut line; a wrap cell says nothing cut. The row height is a floor, as it already is for a row holding a `TableCall`. A table with a wrap
  column is a wrap table, and in it every body cell (a `TableCall` cell and a flat table's cells included) has the block padding a one-line
  row has round its line, `(row − 18) / 2` (11 at 40, 7 compact, 13 comfortable and on touch), so one line is exactly the row and two are
  58 / 50 / 62. Its cells align to the top: every cell's first line is centred on the row's floor, and a box taller than a line (a badge, a
  control) is centred on that line and overhangs it, so a neighbour's badge cannot grow a one-line row and a grown row keeps its short cells
  on its first line (see [Multi-line rows](#multi-line-rows); DECISIONS 511, 514). Widths still come from the `colgroup`, so no column,
  header or alignment moves. A wrap cell is never cut: it is no focus stop and opens no plate. `numeric` wins (a number is one line; with
  both, development warns). Use it on every cell of a column or none, for a column of sentences, rules or paths. That column is the remainder while
  it shows, never under `size-select-min` (160), and never a fixed width; hidden by the reader, it yields the remainder to the name and takes it back
  when restored. A fixed-form column (a number, a date, a time, a status) never wraps: it is sized for its
  longest form. A value that often passes three lines belongs in what the row opens. **A row that opens what it names** (`TableRow
  linked`; the HTML skill's `tr[data-linked]`): the row stays a `tr`, and its link stays the one keyboard and screen-reader control (no
  `tabindex` and no role on the row). A plain press on the rest of the row is handed to that link (`data-row-opener`, else the first link or
  enabled button in its row head, else its first link; with none, development warns and the row does nothing), only when the event is not
  cancelled, is the primary button with no modifier, is not on the link, another control, a field, a label, a `summary`, an editable
  region or a cut cell, the pointer moved less than 6px, and nothing is selected. **Native link gestures stay on the anchor**: the row
  never opens a window and never answers a middle or modified click; those work on the link as the browser does them. A press on a cut cell
  reads it (focus and its plate). The cells take the pointer cursor (not a cut cell or a control), the hover wash, and while the row is
  hovered the opener's underline lifts to its ink; a press steps a row that is not selected to the selected wash on every cell, pinned or
  not, as one `color-mix` colour. No chevron column, no outline, no bar; text in the row can still be selected.
- **Table additions** (council, DECISIONS 95). **A row header** is a `th scope="row"` in the body (`TableRowHead`): 13/18 at
  500 in primary, start-aligned, with the cell's height, padding and divider, on the row's own fill, so the hover and
  selected washes run through it, and with no band fill (the 12px secondary band names columns across the top; a row
  header names one row, inside it). Data cells stay 400; the step is structure, not state. A row header never sorts. When a
  table is pinned the row header is the pinned name column, opaque at its level in every state as any pinned cell is.
  **A not-observed cell** (`TableCell notObserved`) says "Not observed" in `text-tertiary` (4.5:1 or better on every level, proved),
  lifting to `text-secondary` on the hover and selected washes, where tertiary alone fails. It has no
  mark, no swatch and no dash (the dash already means a range, and "none", and is the ordinary em dash the owner
  disliked). In a numeric column the words end on the numbers' edge. It is spoken as the words, with the headers around
  it. Missing is not zero: `0` stays a digit in primary, and an empty string stays blank, which says nothing. A column
  that can hold the words is wide enough for them at 13px inside its padding (112px). **Sorting** (app guidance: `Table`
  does not sort data itself) puts a not-observed value after every observed value in both directions, and an empty string
  after the observed values too; a total or mean says what it skipped. Every example and review round that sorts follows
  it. **Narrow tables** stay the still table: pin the row header and scroll, never cards, never a hidden column. Facts a reader
  needs beside the name and does not compare down the table live in the name cell's second line (`TableCall`) at every width. Values
  a reader compares or sorts stay columns at every width: pin the name and scroll. A column is never dropped or folded as the table
  narrows. **The
  scroll hint** (`TableScrollHint`, directly under the container) is one line, "Scroll sideways to see all 6 columns" (the
  count is the table's), `text-tertiary`, 12/16, `aria-hidden`, shown only while the table overflows its container and
  never changed while it scrolls, so nothing in the table moves; a column cut by the edge is not a cue when the next
  column is numeric, because an end-aligned column shows only its empty start.
- **The flat table and the two-line cell** (DECISIONS 162, D18b). A `TableContainer` with `flat` draws no border, radius, fill or shadow and adds no level, so a
  panel that holds the table (a `Card`) has one box and not two: what it holds keeps the card's level, and the card's own `space-5` (20) inset is the table's
  inset (the slab's 20 to 32px went with the slab, D18a): its bands, dividers and washes run to the card's rim, and its first and last cells are padded by
  the card's 20, so its first words stand under the card's title; a last cell that is the 56 icon-action seat keeps the seat's zero inset, its button
  centred in it (DECISIONS 511, 514). The header band keeps its fill (`surface-sunken-strong`); how a square band reads inside a rounded
  card the owner has seen and approved (DECISIONS 163: "yep these are fine"). A flat table's cells are padded `space-2` above and below, and a cell holding a
  `TableCall` is padded `space-2` above and below in every table, flat or rimmed, so a two-line call row is 54 in every density (cimip-gaps-3 T3). In a wrap
  table both take the row's padding instead, `(row − 18) / 2`, so a call row there is 60, 52 compact and 64 comfortable and on touch. `TableCall` is a two-line cell's content: a call in primary at
  500 over what it changes in secondary at 400, `space-0-5` (2px) apart, wrapping inside its column, so the row grows and no column moves. The panel's head
  (a title and a count on one line, `gap` `space-1` by `space-4`, `space-5` below) and its note (`text-sm` tertiary, `space-4` above) are the app's markup; the
  count's dot is the accent `Badge` dot, `size-dot`, never an 8px brass fill (consent row 4). Line heights are each size's token (consent row 3). Status: the
  implementation hasn't been reviewed.
- **Selected is shown by shape or weight, never by colour alone** (council, DECISIONS 95 and 138; one state, one look).
  Wherever Basalt says on, selected or chosen it adds a cue that is not colour: one of many is its label at 600 on its pill,
  underline or plate; any of many, and on, is a check in a reserved seat or a filled choice box; a glyph closes and fills.
  The ink steps to primary with it. The wash alone, and the ink step alone, are never the cue. The silhouette follows the
  furniture the state sits in; the weight, the ink step and the shape do not change.
- **Reserved room.** A seat is room held so nothing moves when a word or state changes (DECISIONS 326, 328, 329). A drawn box (a border, a
  fill or a plate) hugs what it shows, with equal padding on facing sides, and never holds room for a word, a mark or a row that is
  not showing. Facing sides are measured to what is drawn: a mark's own drawing, not its 16px seat (a filter chip is 8 before its seat
  and 12 after its words, which puts the plus 10.6 and the words 12 from the edge), and a mark that fills its seat takes the words'
  padding (an option chip is 12 and 12). The seat is an unseen cell around the box: what it shows sits against the edge that faces its
  fixed neighbour, and the spare room falls where the row is already open. A seat is never put where its spare room opens a gap
  between two things a fixed distance apart, and it is centred only where its row is. A control's box never changes size, so a seat
  inside a control is never empty: at rest it holds its mark's rest form and, on, its on form. A control whose words change is as wide
  as its widest words, centred; a control with words at its start and an amount at its end anchors each to its own end. Room every
  row of a list, menu or table shares is a column, not a seat, and every row keeps it. A box changes face by fading out and in; no
  width animates. A label's 600 width (DECISIONS 150) stands.
- **A height is room too.** A panel, a dialog or a list in a box is as tall as what it shows. Room held so that what follows does not
  move is open page under the box, never paint inside it: the in-page command list's panel hugs its rows over its unfiltered height,
  and the search dialog's top is held while its box ends under its results. A window that its content scrolls in (a live transcript,
  `SearchPassages`' `rows`, `TabsPanels stacked`, `StageList`'s `reserveDetail`, a pane) is a field, not a seat: it is for the open
  page or a work area, never inside a card or a panel, where it would leave the box empty.
- **An optical correction belongs to one lockup** (micro-details m1, T4). It lives in that component's CSS as a token or a value derived
  from the lockup's own sizes, carries a comment saying what it corrects, and is looked at enlarged in both themes; a glyph's correction is
  drawn in the glyph (`glyphs/source.mjs`), never faked with a margin. There is no ±1px utility, class or prop, and one named exception with a
  token: the icon lift ([Icons](#icons), Beside a line of text). An app never writes a raw nudge against a Basalt part. The Callout's icon sits on
  its title's first line, lifted by `size-icon-lift`.
- **A wrapped choice's mark sits on its first line.** A choice label is one grid row of mark and words, centred in any spare height,
  with the mark at the row's top and a margin that makes its box one line tall (`(1lh − the mark's size) / 2`, the mark taking the
  label's font), so a one-line choice is where it was and a wrapped one keeps its mark beside its first line, at raised line spacing
  too (WCAG 1.4.12). `SelectableItem` and `ChoiceCard` keep their own first-line margin.
- **A capsule that leads with a glyph centres the glyph's box on its cap:** its start inset is half the height it is drawn at, less half
  the glyph's box, derived from the height in force. `Nav size="sm"` is 8 at 32, 6 compact and 14 at 44 on touch; its end, gap and
  glyphless form keep their padding. The default Nav keeps `space-3` at every density: that start is the 18px line the app footnote,
  the version and the More sheet's rows stand on, so the compact default pill (a 24px glyph box 12 from its start) is the recorded
  exception. Text-only pills (the site pill, a count) keep their padding: the gap lost at their ink is under a pixel.
- **A ghost control at an edge.** A ghost `Button` or `IconButton` that starts or ends a head, a bar, a band or a row puts what it
  shows on the box's content line: its glyph, or its words. Its own box hangs past the line into the head's padding by its inset (its
  inline padding with words; half the size it is drawn at, less its glyph's own size, when icon-only: 6 at 28, 8 at 32, 14 at the 44
  it is on touch), and the head's padding is the same on both sides. It hangs only into room the head says it has: the head's padding
  on that side less any safe-area inset there (`--basalt-edge-room`, or `-start` and `-end`), and never by more than that room, so the
  whole target stays inside the padding and clear of a notch or a corner. A head that says nothing gives no room, and nothing hangs.
  A part with no padding of its own (a drawer, a release) is not a head: its edge control hangs into the room of the box the part
  sits in, where that box says so (`AppShell`'s main for a drawer and release notes directly inside it; the skill's page for release notes), and stands
  on the line with its edge anywhere else. A composer is a head since take A′ (item 5): its frame has padding and says its own room.
  `edge="start"` or `"end"` does it (`data-edge` in the skill); no component writes a margin for it. The hang is plate and hit area,
  never layout, and stops inside the box's rim. Its focus ring follows the rule every control has: at +2 where the hung box keeps 4
  from the edge of its room, inside at −2 only where it does not (a 44px control on a 16px line). On touch a hung control with words is
  as wide as its words and takes what it lacks of 44 as hit area. A drawn control sits on the line with its edge. A control centred in
  its row (a period's arrows, pagination) is not at an edge. A row of horizontal tabs or link tabs is: its first label is on the
  line and every tab's box hangs by its padding, narrowed only where a box declares less room (DECISIONS 358).
- **The last thing in a box** carries no padding of its own toward the box's edge: the box's padding is the only room under it. A
  44px tap box there is hit area and reaches into that padding, never across the rim (DECISIONS 331).
- **The choice card** (`ChoiceCard`, in a `ChoiceCardGroup`) is a native radio (one of many) or checkbox (any of many)
  wearing a card: the whole card is the label and the input is visually hidden but focusable. Plain `Card` gets no selected
  prop, because paint without semantics ends up on a `div` nothing can operate. A real choice box (`size-choice`, the
  checked control's own look) sits in a seat reserved on every choice card, on its header line, inline-end of the title,
  empty at rest with the input boundary, so choosing moves no title. Selected is the selected wash as one solid fill at the
  card's own level (the active-row plate, `--basalt-plate`, the token `plate-1` on level 1: about `#262626` on level 1 in dark and `#ededed` on
  white), with the rim and the level unchanged: level is position, and a chosen card is not nested deeper. The title stays
  primary with no weight change; tertiary content steps to secondary on the fill. Hover on an unselected card is the
  hover wash alone, with no further step on a selected one; a press takes no step (the choice on release is the response, DECISIONS 496); focus is the control ring at +2
  outside the card, so the grid keeps at least `space-1-5` to any clipping edge (the group's `space-4` gap does); state
  changes crossfade over `duration-fast`, the same 100ms under reduced motion. In forced colours the wash drops, the card
  keeps `Canvas` with a `CanvasText` edge, and the checked box is `Highlight` with `HighlightText`. Not used: a coloured
  or ink ring round the chosen card (it reads as focus and breaks the one neutral rim), a darker or lighter card fill (it
  vanishes in light and reads as a level in dark), and the wash alone. **A choice card holds words only:
  choose, don't hold controls.** A link that explains the options goes beside or under the group; a field for the chosen
  option goes under the group. (A link or button inside the label lights the card under it, makes near-misses choose, overlaps
  touch targets, and is invalid HTML.) `ChoiceCard` still accepts any children, and the rule is the app's; it warns at no time.
- **The pressed toggle** (`pressed` on a secondary or ghost `Button`, and on `IconButton`; it writes `aria-pressed`). Never
  primary (a latched primary reads as the action), never danger (a latched red reads as an error) and never outline. Pressed is one rung up
  (take A′, PR 1): the press fill, the level's plate under the selected wash as one solid fill (never a layered wash, so forced colours can replace it), for
  secondary and ghost alike, so a latched toggle is never a resting secondary. The label steps to `text-primary` with no weight change, no edge appears (an
  edge that appears only when on would mark a state with an outline), a ghost gains its rectangle, and the radius does not change. Under more contrast the
  edge belongs to the variant, never to the state: a latched secondary keeps the edge every secondary has in the mode, at `border-hover`; a latched ghost gains
  none, and its fill, its primary ink and its glyph's selected form or check carry it. A disabled latched toggle (its own or a fieldset's) draws disabled, never the press fill; its glyph's selected form or check keeps the state. A filter trigger with values chosen takes the same press fill without the toggle's semantics (see "The multi-select filter", below). A text toggle carries its glyph (`icon`) in a 16px seat before the label. Pressed, the seat shows the
  glyph's selected form, or the core check where the glyph has none; the two crossfade over `duration-fast`. The seat is never
  empty, and both states are one width. An IconButton toggle carries no check: the press fill, the ink step and the glyph's
  selected form (a core glyph closes and fills (pause fills its bars); a `fillSafe` Phosphor glyph fills) say it. On the press fill the label holds 9.56:1
  or better in dark and 12.60:1 in light. In dark a latched ghost's label does not gain contrast on its own fill (0.98 to 1.04 times the resting label's;
  1.55 in light): the fill (1.69:1 or more from its level in dark, 1.36:1 in light), the ink step (1.75:1 and 2.12:1) and the glyph carry the state. A
  press of a latched toggle keeps its fill; the glyph and fill change on release. In forced colours it is `Highlight` with `HighlightText` for the fill, the label and the seat, at rest,
  hovered, pressed and focused. Reduced motion is the 100ms crossfade. A text-only on/off with no glyph to fill is a
  `Switch`; exactly one of many is a segmented control, never toggle buttons.
- **External links** (`Link`, and a `Button` or `IconButton` rendered as an anchor; council, DECISIONS 95). The arrow means
  "opens in a new tab" and nothing else, so it comes automatically from `target="_blank"`, with no prop and no opt-out;
  a same-tab link to another site gets no new-tab arrow (DECISIONS 152: the right arrow means going on in the site and the left arrow back; see [Links and rows](#links-and-rows)). It is the core `external` glyph after the label, `aria-hidden`, never
  underlined, 16px beside 12 to 16px text and in Buttons xs to lg, 20px beside text of 20px and up (`Text` and `Heading` at xl or larger set a private size for what they hold) and in an xl Button, where it takes the trailing-icon
  slot at the button's own gap (a new-tab Button has no other trailing icon). In running text it adds no space: the glyph's
  own side bearing, a word joiner (U+2060) before it and `nowrap` keep it with the last word, so it never starts a line.
  In a still-table cell the label truncates and the arrow stays whole. Ink: `text-secondary` at rest, lifting to the
  link's own ink on hover and focus with the underline; a Button's own ink; `LinkText` or `ButtonText` in forced colours
  through `currentColor`. Spoken: a visually hidden " (opens in a new tab)" inside the link or button, after the label, one
  translatable string (`newTabLabel`); an IconButton gets it in its label and no second glyph; a link that holds only a
  logo skips the glyph and keeps the phrase. Open a new tab only where leaving would lose the user's place.
- **Badges, pending and pairs** (council, DECISIONS 95). `pending` (waiting, in review, queued) is a hollow 6px ring, a 1px
  border in the badge word's own ink (`text-secondary` in `Badge`, `currentColor`), in the status dot's seat, with the app's
  word ("Pending", "In review", "Queued"). No colour: waiting is not a warning. The ring is `aria-hidden`, the word is
  spoken, the plain variant carries the same mark, and in forced colours it is a border in the word's own ink (see **Status in forced
  colours**). With no `status` a badge is the word alone (a count, a fact); `neutral` asked for by name (Idle, Draft) draws the
  tertiary dot; a running badge (a braille `Spinner` first) draws no dot, the cell taking its seat. At most two badges
  sit on one object (`BadgePair`): the status first, right after the name, then one neutral fact, `space-2` apart and
  `space-2` after the name. Never two statuses; a third fact goes in words. When the name and the pair don't fit on one line
  the pair moves under the name as a unit, the name truncates only when it alone is wider than the row, and a badge never
  truncates. Spoken in DOM order. A boxed badge is `size-badge` (22) tall with `space-2-5` (10) from its edge to the dot or the word on each
  side, the hairline included, and the dot `space-1-5` from its word (spacing round 1).
- **Status in forced colours** (council, DECISIONS 106). A filled dot is a fill, which forced colours drop, so every status dot
  (success, warning, danger, neutral, accent) is drawn as its own border (`box-sizing: border-box`, a border of half `size-dot`,
  no background) with forced colours left on: the browser paints it in the system colour of where it sits (`CanvasText` on
  Canvas, `HighlightText` on a lit row, `LinkText` in a link). Every settled status is the same disc there; the word says
  which. The pending ring is a 1px border in `currentColor`, braille is `currentColor` and left to the browser, and an
  outline badge's edge is a real 1px border in the word's own ink. **No dot, ring or edge names a system colour**: a named one
  fails on a lit row (measured on a lit row: a `CanvasText` fill 2.31:1 in dark and 1.86:1 in light against Chromium's Highlight
  plate; the border disc 9.10:1 and 11.31:1). A lit row names its status word and badge among its `HighlightText` parts, so the dot
  follows. The nav dot, the checked radio's dot and the notification centre's dots are drawn the same way. The badge keeps
  its box: border-box, its inline padding reduced by the hairline, so the border changes nothing.
- **The multi-select filter** (`MultiSelect`; decisions 82 and 83). One rule picks the control: one of many is a pill in a
  track (`SegmentedControl`), except one of many that wraps, with eight values or fewer, which is chips with radio semantics and no track
  (`OptionChips`, below; DECISIONS 154, A4); any of many is a check with no track. Up to six values are independent chips: 32px, or 36
  inside a 44px target on touch, radius 6 (8 at 36), 13/18 at 500 (14 on touch), 8px apart. Off is a hairline and a
  tertiary plus in the chip's 16px seat; on is the selected wash, primary ink and the check in the same seat, so turning
  one on moves nothing, and it is never colour alone: the glyph changes shape. The plus morphs to the check over `duration-slow` on
  `ease-out` (a drawn pair, DECISIONS 468); under reduced motion the two crossfade over 100ms (`duration-fast`), which is opacity only and so kept. Hover brightens the label and the line a step; a press takes
  no step of its own (the chip latches on release, DECISIONS 496) and never a scale. The semantics are checkboxes in a labelled group:
  Tab reaches each chip and Space toggles it, and the visible "2 of 4" (or "Any") is the group's description, not live.
  **Seven or more values, or any use in a toolbar, are a trigger and a checklist**: a non-modal popup of popup rows, with
  the same checkbox group, a count and Clear in its footer. The switch depends on the count and the `toolbar` prop, never
  the viewport. A trigger with values chosen is its Secondary one rung up: the press fill, with no edge, at rest, hovered, pressed and while its checklist is open, as a latched toggle is. Under more contrast it keeps the Secondary's edge at `border-hover`. It is never `aria-pressed` and never `Highlight`. Its value carries the state ("Any" becomes the first chosen name and "+N", in primary ink), and the fill repeats it. Disabled, it is a disabled Secondary, its value in disabled ink. (Take A′ PR 1: ruled by the decider alone after the final positions; neither reviewer has seen it.) **Clear** is always mounted, in place, with the same label; at zero it is `aria-disabled`, not `disabled`
  (activation is suppressed and keyboard focus stays on it), and it never hides and never moves focus. In the chips' head Clear follows the label and the count follows Clear, `space-2` apart ("Status · Clear · 2 of 4"), so Clear never
  moves as the count changes and the count's spare room is the row's open end ("Any" and "N of N" share one grid cell, tabular
  figures). The checklist's footer is the count at its start and Clear at its end, both on the popup's line, `space-4` in, with Clear
  hung by its padding. What is spoken
  is one polite, atomic result line outside the filter (`FilterResult`: "Showing 3 of 24 runs"), updated after the text
  has held still for 400ms, so three toggles are one announcement. **The checklist's rows scroll inside `size-popup-max-height`
  (360), with the search band and the foot outside them**: nine 40px rows show whole and the tenth is the first to scroll. **From
  ten values it has a search band**: 40px (`size-control-xl`), 14/20 text (16 on touch), the next level's fill, a divider below and
  the −2 inset ring, because the popup has other stops. Focus opens in the band with a hardware keyboard; on touch the checklist
  opens without focusing it, so no keyboard rises over the list. ↓ goes from the band to the first row, ↑ from the first row comes
  back, and typing on a row goes to the band. Esc clears the text first, and only the next one closes. The count still counts every
  value, and no match is one line ("No service matches.", from the filter's own label). In forced colours every part of a chip uses a system
  pair: off is `ButtonText` on a real border; on is `Highlight` with `HighlightText` for the label and the check, and it
  stays that way on hover.
- **Checked controls** (checkbox, radio, switch) fill with the primary action colour; a switch
  also moves its thumb. Off is quiet: a tertiary thumb on an input-bordered track.
- **Toasts** are level 1, fixed, never tinted and never given a status rim. Status is a mark in a 16px seat, and the
  title says it in words: success is CheckCircle, warning is Warning and danger is XCircle (the same icons as a
  callout), and danger's title is in the danger ink. A neutral toast has no mark and no empty seat. Work that is running
  puts braille in that seat and updates the same toast in place to its result, so the title never moves; the seat is
  kept for the result, even an unmarked one, and the clock starts at the result. In forced colours the marks keep their
  shapes (an icon, not a fill) in the system foreground. Its one action is a `primary` `xs` Button; a toast of one line (a title and no
  description) is centred on its action and Dismiss, and a title that wraps keeps the mark and the controls on its first line (the look port, DECISIONS 497).
  - **How long it lives.** A toast times out (5000ms, with the line) only when it is not the only copy of its information
    or action. It names where the rest lives (`home`: `"center"`, the notification center (`"centre"` is the older spelling and still works), `"row"`, the row in place, the app's own key, or
    "the page" when it only echoes a change the page already shows), and an action needs a home that is not the page.
    With no home it stays until it is dismissed, and the type does not let a `timeout` be set on it. The centre is the
    durable copy that lets a toast go. **A toast does not outlive the page it echoed:** one whose only home is the page closes when the page
    changes without a reload (`useRouteFocus` says so; an app with its own router calls `pageChanged()`), on screen or still queued; the only
    copy, running work and a toast with a lasting home (the centre, the row, a key) stay. Over the next page's controls an echo of the last
    one would only take taps (found by CoachStakk's takes). Status: decided on the no-council path (DECISIONS 265, batch B5); not yet reviewed. There is no ⌘Z chip on a toast's button: the app's key goes in
    `aria-keyshortcuts`.
  - **What a screen reader hears.** Only the result, once, from two live regions that hold only text and exist before the
    first toast: assertive for danger, polite for the rest. Running steps are never announced. The visible stack is a
    named region ("Notifications") and is not itself live, so nothing is read twice. F6 lands on the newest toast's action, as the spoken
    hint says; with no toast that has one it lands on the region. Each toast is a named group, not a dialog: it never counts as an open dialog.
    While the region itself holds focus, its box draws nothing and the control ring follows the front toast's box at +2, so the next Tab moves the ring 0px, including in forced colours (DECISIONS 156).
  - **The stack.** Three at most, bottom right at `space-4` from the edges; from 720 it stands above what is pinned at the bottom (an app's
    foot, and an on-screen keyboard). **Under 720 it hangs from the bar** (DECISIONS 274, the owner's pick of option B; found by CoachStakk's
    CS19, where a stack at the bottom took the tap meant for a form's last action): full width, `space-2` below the bar's line, or `space-4`
    from the top edge and its safe area with no bar. What covers the top moves it down: a band stuck under the bar when the page measures what
    is pinned, and the part of the page an on-screen keyboard's view has panned past, so it stays under the bar while a keyboard is up. The front
    toast is at the top and the ones behind peek below it; a toast enters from the top edge it hangs from and leaves to it (opacity only under
    reduced motion), and a swipe up or to the side dismisses it. The bottom (the tab bar, a foot, a form's last action) is never under it. Cards behind peek at the shipped .05 scale and the frontmost toast's height, so they show
    even behind a taller toast. It expands on hover and focus. A toast that is the only copy, a focused one, and one whose action is waiting
    for its answer, is never removed to make room: the newcomer waits in a queue and enters as room appears; a timed toast is closed instead,
    oldest first. Repeats group ("×3", on a `group` key) and errors never do. A drag of more than 40px dismisses it, by
    distance alone. A pull the other way, on the axis the drag took, moves by its square root and springs back on `duration-slow` `ease-out` when
    let go. A copy that follows the pointer during a drag (a drag proxy) is `aria-hidden` and `inert`, and so is the slot a reordered item leaves.
    An element dragged itself (a toast's swipe) is never `inert`: it captures the pointer, starts no drag on a control inside it, and keeps its
    focus. The line and the clock pause together on hover, on focus, in a blurred window, in a hidden tab and, for that toast alone, while its
    action waits for its answer.
  - **On touch.** On touch Dismiss and the action keep their pointer size (24 and the action's own height,
    radius 6) and take their 44px as hit area inside the toast's padding, so a toast is one height on every pointer: Dismiss all round, the
    action above and below and, where its words are narrower, on its start side, away from Dismiss. A hit area drawn by a pseudo-element is
    a hairline larger on each side (46), never under 44.
  - **Its action waits.** A toast's action is a Button: when its handler returns a promise it waits as every Button does (busy from the press,
    a second press, Enter or Space calls nothing, the ring after 300ms and for at least 400ms, its label and width kept). Dismiss and a swipe
    still close the toast; the work carries on, and its later update is a no-op. An update keeps the action's element whenever an action is
    there before and after, and Dismiss always keeps its own, so focus on either survives it; an update that takes away the focused action
    moves focus to the toast first, inside the stack, so F6's way back is kept.
  - **Undo and changes shown before the answer.** Basalt ships no optimistic store, cache or rollback: the app owns its state, the snapshot,
    the Undo and what lasts. Four cases:
    1. **Reversible and low-risk** (archive, mute, pin, move to trash, a toggle): the app changes its state at once and keeps a snapshot; the
       trigger does not wait (a handler that returns nothing, or `waitForAnswer={false}`). A toast says what changed and offers Undo
       (`action: { label: "Undo", keys: "Mod+Z", onClick }`). It times out only when Undo lasts somewhere else (`home: "row"`, `"center"` or
       `"key"`), as the lifetime rule says. **Undo succeeded:** close the toast when the restored item is back in view; otherwise update it to
       the result with `action: undefined` (a settled toast's update keeps what it is not given, the action included). **The change failed:**
       restore the snapshot and update the same toast to `status: "danger"` with what happened and Retry, no `home` (it stays and is announced
       assertively); `show` a new one if it was closed. A rollback is never silent. **The app's key** (Mod+Z) and the action call the same
       function, which returns the one Undo already under way instead of starting a second: the key does not pass through the button's guard.
    2. **Irreversible or high-impact** (delete for good, revoke, billing, access): never shown before the answer. `AlertDialog` first; its
       confirm waits on the answer.
    3. **Confirmed in place** (copy, a quick toggle): the control confirms itself (`CopyButton`, `IconButton done`); no toast.
    4. **Forms and sheets** wait on the answer (`Form`, the submit button) and keep what was typed on failure.

    Status: decided by the council (micro-details m5, DECISIONS 405, 409); the implementation hasn't been reviewed.
- **The notification centre** is the durable record the toasts point to: a bell IconButton (32px, a 6px ink dot while
  anything is unread, and the count in its accessible name and never drawn, so the button never changes width) that opens
  a popover at its opener's level plus one, below the bell with its end edge on the bell's, with a header band (title, count, "Mark all as read") and a footer ("View
  all" at its end and, when the app offers it, "Clear all" at its start, disabled in place once nothing is left; DECISIONS 269). An entry is a link or a button with four seats: a 6px dot, the status mark (a 16px seat, always there so titles
  line up), the words and the time. The time is absolute, as a stat's source line is: the clock for today, the date for another day
  ("4:41&nbsp;AM", "Nov&nbsp;7", as `formatStatTime` and `formatDay` write them); the app writes it, and Basalt formats no date there. A
  relative age is written only beside its date (DECISIONS 162 V13), so an app writes one in the row only when the entry's own action opens a
  view that shows the absolute time. Never a `title`: it shows for neither touch nor keyboard, and the time stays in the row's one name
  (micro-details m2). Unread is the dot and primary ink, with no weight change; read is the same row with
  the dot's seat empty and the title in secondary ink, so "Mark all as read" moves nothing. The mark's seat stays even when no
  entry has a mark: it is a column, so marks line up to be scanned, and a status entry arriving while the centre is open has
  somewhere to go without moving every title. The app owns the entries,
  their read state, persistence and the "View all" page; the component is presentational. **The hover glide** is navigation's,
  in the same plumbing: one plate follows the pointer between entries (40 or 58 tall; 44 or 58 on touch); the first key hides it and the resting
  hover, so only the shipped rounded control ring at +2, outside the row, shows; the next pointer move brings the plate back.
  Off on touch, under reduced motion and in forced colours, where each entry paints its own. Its US name is `NotificationCenter`
  (`NotificationCenterProps`); `NotificationCentre` and `NotificationCentreProps` stay as aliases.
  - **Pending** (waiting on the reader, in review, queued) is the toast's ring with nothing in it: Phosphor's Circle at 16 in the mark's
    seat, the same drawing as CheckCircle and XCircle, in secondary ink and no colour, because waiting is not a warning. Badge's 6px ring is
    pending's mark in a badge; in the entry's 16px seat it would sit beside the 6px unread dot as a second, hollow dot and read as a read
    state, so the entry draws the ring at the size of its own marks. Like every mark it is `aria-hidden`, and the title says it in words
    ("Waiting on you: approve release 4.2"). In forced colours it is `CanvasText`, as the other marks are.
  - **Grouped repeats.** The app groups (an entry's `entries`, one level deep) and writes the group's title, naming who and what ("Sam, Priya
    and Marcus mentioned you"); the row draws the four seats, then after the title the toast's count ("×3", `aria-hidden`, spoken ", 3 times")
    and the core chevron on the disclosure's convention (`DisclosureRow`'s: to the end while closed, mirrored right to left, and down while open).
    The title is cut first; the count and the chevron always show, and the time keeps the column every time ends on. `count` stands for more
    than the entries listed, and is the app's only as a whole number above 0 (else the entries are counted). A group's row is a button with `aria-expanded`; its entries open in place under it on
    the reveal's track (0fr to 1fr over `duration-slow` on `ease-out`, back at 0.75× on `ease-in`, at once under reduced motion; `inert`
    while closed), indented by the dot's and the mark's seats and their gaps, so their seats sit under the group's words. Focus stays on the row (the entries are the next tab stops) and choosing the row never leaves the center. One unread rule serves
    the row, the dot, the count and "Mark all as read": a group is unread while any of its entries is, and its own `unread` is ignored; the
    unread count counts entries, not groups. Errors are never grouped, as the toast never groups them: a `danger` entry inside a group is
    drawn at the top level right after it, and a group left with none is not drawn. A `current` group is `aria-current` too. In the HTML skill
    the list drawn again (`setEntries`) keeps each group open or closed, by id, and gives focus back to the entry that held it.
  - **The page form** (`NotificationList`) is the same rows in the page: the app's own notifications page ("View all" opens it), and on a
    phone the tab bar's destination, because a bell does not fit a phone's header beside the page's buttons. A tab bar's cells are links to
    pages, so the phone form is a page, never a sheet: the app's `TabBarItem` with `NotificationsGlyph` links to it and carries the
    new-activity `dot` ("3 unread", spoken; counts are never drawn), and from 720 the app shows the bell in its header instead. It has no
    popover, no title (the page's heading names the list, `aria-labelledby`), no rim and no glide: each entry paints its own plate, the
    page's solid plate where it has no level. Its head band holds the count and "Mark all as read", its count lined up with the entries'
    dots; `head={false}` drops it, for a list of entries in a sidebar or a page column. With `onClearAll` a foot holds "Clear all" at its start, as the
    center's does (no "View all": this is that page). Paging is the app's (`ListBand` under it).
  - **The current entry** (`current`, in a list of entries beside the page they open) is `aria-current` and its title at 600 from 400, the
    selected rule's one of many; the title is one cut line, so nothing moves. Keep a `current` list's titles short: wrapped at 600 a title
    may break differently from 400.
  - **Rows that wrap, counts, mentions, reasons and the first load** (cimip-gaps-3 T3; the bell and the page list share each). `wrap` on either
    container lets titles and lines wrap whole (no cap; an app that wants one passes `<Text as="span" lines={2}>` as the title, read whole by
    the cut-text rule inside a control); the dot, the mark, the time and a count stay on the title's first line, group rows wrap too, and the
    name stays the content's own. A page list of sentences sets it; the bell leaves it off. An entry keeps its node when it is read (keyed by
    `id`), so focus is never dropped. **`count` on any entry**: a whole number above 1 draws "×N" in the group count's seat and type after the
    title (spoken ", N times"), with no chevron; the title cuts first and the count always shows. There is no badge seat: another quantity goes
    in the words. **The ringed dot**, one more named mark beside the unread dot: the 6px dot inside a 1px ring, 1px apart, 10px across on the
    plain dot's centre, in `text-primary`, drawn as a border and a fill (never an outline, never a gradient), never moving, growing or animating.
    One dot means unread; a dot in a ring means unread and for you (`direct`: a mention, a reply, an assignment). It is on the bell (while any
    unread entry is direct, an unread child of a group included; a group's own flag is ignored), in the dot's seat of each unread direct entry
    (reaching 2px into the gaps, the seat keeping its 6px), and on the phone tab bar's cell (`dotKind="direct"`). It is ink only, in every
    product, and in forced colours the disc and the ring take the system colour of where they sit. In words: the bell's name "Notifications, 3
    unread, 1 for you"; an unread direct entry's hidden prefix "Unread, for you: "; the page list's head "3 unread · 1 for you"; the centre's
    head keeps "3 unread" drawn (the longer line does not fit beside the title and the button at 360) and says ", 1 for you" (`directLabel`).
    **An action off, with its reason** (`markAllReadReason`, `clearAllReason`): given while the action would otherwise run, the button stays
    mounted and focusable (`aria-disabled`), is described by the reason, and the reason is drawn as one line (it may wrap) under the head's (or
    the foot's) row, inside the band, from the band's start edge, `text-sm` secondary, `space-1` above; otherwise it is neither drawn nor
    referenced. **The first load** (`loading` with no entries): the body is a `LoadingShape` of `loadingRows` stand-in entries (default 3; even
    ones two lines: 58, 40, 58), the waiting and shown phases one height, the shape's grace (300) and hold (400), `loadingLabel` said once after
    the grace; the count's seat is blank (never "0 unread"), both actions are off with no reason, and the bell has no dot and its bare name.
    `loading` with entries shown changes nothing: each action keeps its state, its focus and its reason. `empty` (default "Nothing yet.") is
    drawn only once the list is known to be empty; a failed first read is the app's `empty`, with its words and a link.
- **A popup opens below its opener, never beside it** (the owner's word, DECISIONS 268). A popover, a menu, a select, a combobox and
  a filter's checklist open under the control (above it only when that side has more room) and never jump to its side when they are
  taller than the room; they fit the room they have and scroll inside. A submenu opens beside its row, and a tooltip and an app's
  own `side` keep theirs.
- **Callouts** keep a neutral fill at their own level, with no tint. Status is the icon and the words, and success,
  warning and danger also draw the rim in their status colour, mixed in sRGB at 45% over the callout's own level (the
  danger Button's hairline recipe, but one solid colour on every side, in both themes). The icon takes the status
  colour and only danger's title does; the body stays secondary. Info and a plain note keep the neutral rim and a
  secondary icon. The rim is decorative (about 1.7 to 2.8:1): the icon (3:1) and the words (4.5:1) carry the status, so
  those are the pairs the tests prove on every level. In forced colours the rim and the icon are `CanvasText`: the
  status is the icon's shape and the words. "Danger is text plus a hairline in the danger colour, never a red fill"
  stands, and the danger callout is an instance of it: a hairline on a panel. A message that was not sent is the second
  instance (chat round, PR 1): its own fill, the danger hairline at 45% over that fill, "Not sent" in its foot and XCircle in its
  corner (see [The messenger](#the-messenger)).
  **A callout with no body is one line** (the look port, M4; DECISIONS 497): the icon, the title (with its `meta`) and `actions` are centred on one line,
  the actions at its end with no margin above; when the line is too narrow the actions wrap under the title, `space-2` below it. A callout with a body is
  unchanged.
  **A fact beside the title** (`meta`, cimip-gaps-3 T5): a `Presence`, a `Badge` or a time after the title on its baseline, `space-2` from it,
  moving whole to a line of its own before it shrinks; plain words in it at 13/18 in secondary. With `heading` the heading holds the title alone. The
  status icon is never replaced. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **Figures and transcripts** (decision 94; the council voted, the implementation has not been reviewed by the panel).
  - **Description list** (`DescriptionList`, `DescriptionItem`). Facts about one thing: a `dl` of `div` rows, each one `dt`
    and one or more `dd`, on the page with no rim and no level of its own; inside a card only when the card is the object
    (its dividers then stay inside the card's padding). The label column is a fixed 160px (`size-description-label`), never
    sized to its longest label, so every list on a page shares one value edge; a long label wraps inside it. The list is
    its own container and stacks, label over value `space-0-5` apart, when its own width is under 480px (30rem), whatever
    the viewport; with `narrow="line"` it keeps each label and value on one row there instead, the label column at 80px (see
    [Lists and facts](#lists-and-facts)). The label is 13/18 at 400 in secondary ink on the value's baseline; the value is 14/20 at 400 in primary
    ink with tabular numerals, start-aligned. Mono is for identifiers only (a `mono` option), at 13px on the 20px line.
    Rows take `space-2-5` above and below, so a one-line row is 40px, with a `border-divider` between rows (drawn inside
    the row, as the table's is), never above the first or below the last; the first and last rows lose their outer
    padding. Several values in one row stack `space-1` apart. A missing value says "Not observed" in tertiary ink, with no
    mark, as a table cell does (decision 95); a value that is absent rather than unmeasured says so in the app's words, in the
    same ink (see [Lists and facts](#lists-and-facts)). The gap between the label column and the value is `space-4`.
  - **Meter** (`Meter`, on Base UI's Meter): how much of a cap is used, and not `Progress` (a task finishing). The head has
    the label at the start (13/18 at 500, primary) and the reading at the end: the value in primary at 500 with tabular
    numerals, then "of" with the cap and its unit in secondary ("1,240 of 2,000 min"), reserving the width of the cap
    written as the value, so a new value never moves the label. The track is an outlined slot, `space-2` (8px) tall,
    `radius-full`, a 1px `border-input` edge, transparent inside; the fill is `text-primary` from the start edge, inside
    the border, and stops at the slot's end over the cap. The slot is the cap and never rescales. No red fill, no hatch,
    no zones, no indeterminate state. The foot is always there (12/16, secondary, tabular numerals), so a change of state
    never adds a line: at the start what is left ("760 min left") or, over the cap, the overage in words ("24,000 over")
    in primary ink with no status colour and no dot; at the end the target's words with a 2px legend line drawn like the
    tick. The target tick is 2px (`size-indicator`) in secondary ink, reaching 4px past the slot on each side (16px on the
    8px slot), with a 2px cut on each side in the colour of the level it sits on, drawn as a border and not a shadow, so
    forced colours keep it. It is `aria-hidden`; its words are in the foot and in `aria-valuetext`. The fill glides over
    `duration-slow` on `ease-out` when the value changes, and jumps under reduced motion. `role="meter"` named by its
    label; `aria-valuenow` is clamped to the cap, and the true value, the overage and the target are in `aria-valuetext`
    ("124,000 of 100,000 requests, 24,000 requests over the cap"). Not focusable, not live. In forced colours the slot is
    `Canvas` with a `CanvasText` edge, the fill `CanvasText`, and the tick `CanvasText` with its cut in `Canvas`.
  - **Stat with provenance** (`Stats`, `Stat`). The skill's `.stat` look is unchanged (label 13/18 at 500 secondary, figure
    24/30 at 600 with tabular numerals, note 12/16 secondary, `space-1` between, on the page and never boxed), with one
    more slot after the note: the source line, sans 12/16 at 400 in tertiary ink with tabular numerals, the time, a middle
    dot and the source ("4:41 AM · Scale", read and scanned as "4:41 AM, Scale": the dot is `DotSep`, below). It is pinned to the foot of the
    stat's grid cell, so sources line up across a row even when one stat has no note. The time is always absolute, in a
    `time` element with a `datetime`, never "2 min ago": the clock alone for today, the date added for another day ("Nov
    7, 8:02 AM"), the year only when it differs. A clock a person reads follows the locale (12-hour in `en-US`, with a numeric hour, never "08:02 AM"; `locale` defaults to `en-US`
    on every part that writes a time, so a server's render and the browser's agree). With no source the slot is left out. A row of stats is one `dl`; each stat
    is a `div` whose label is the `dt` and whose figure, note and source are `dd`s.
    **A stat that links, a value not observed, a hint** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed). With `href` the `<a>` is inside the figure's `dd`, round the figure,
    and its `::after` is stretched over the stat (`position: relative`), so the whole cell (label, figure, note and source) is the target at every pointer (a stat is
    52px tall at least). Its name is `aria-labelledby` the label's words (a span, so the hint's name is not swept in), the figure and, on a new-tab link, the
    hidden new-tab words, whose id is last: "Tide height 2.4 m (opens in a new tab)" (a name from `aria-labelledby` replaces the link's content, and every Basalt
    link says these words in its name); `aria-describedby` is the note alone. The cue at rest is the core `arrow-right` at 20 after the figure, `space-2` away,
    secondary (16 beside missing words; the core `external` for a new tab). Hover anywhere lifts the label and the arrow to primary; nothing travels, no
    underline, wash, box or press scale. Focus is the control ring at +2 round the cell, radius 6. With `href` the note and the source hold nothing that acts
    (development warns); a stat that acts without going anywhere is a `Button`. `missing` draws `NOT_OBSERVED`, or the app's absence words given as `value`,
    at `text-base` 400 in tertiary inside the figure's 30px line, so notes and sources stay level across a row; never a dash, a blank or a zero. `hint` is an icon
    button `space-1` after the label's words: Phosphor Bold `Info` at 16 in a 20px seat, secondary at rest and primary on hover, the control ring at +2, the
    label's line still 18px, a 44 by 44 hit box on touch with no change to layout, above the stretched link. It opens a `Popover` below, start-aligned, titled
    `hintTitle` or the label; its name is `hintLabel`, else "About" and the label, else "More information" (development warns). The skill's `stats` draws all three.
  - **Words joined by a dot** (`DotSep`, `DotLine`; the skill's `.dot-sep`; the wording audit's W8). A status line is words with a middle dot between them ("In design · Pilot planned"). The dot is
    drawn by the stylesheet (`::before`, with an empty alternative text, so it is not read; a plain `content` first for a browser that does not take the alternative), and the words are joined for a
    screen reader and a text scan by a ", " in the same element, inline and drawn at no size (`basalt-said`), so the text (`innerText` too) and the accessible name both read "In design, Pilot planned" and
    never "In design · , Pilot planned" or "In design , Pilot planned". The drawing is as it was (the dot, and a space each side where `spaced` is set); `Stat`'s source line, `DateAge`'s age and
    `OptionChips`' unavailable note are built from the same `DotSep`. Where a line wraps, the dot stays with the word before it and the next line starts with a word: a spaced dot's own
    spaces do not wrap, and `DotLine` holds each fact and its dot in one span that does not wrap (`basalt-dot-keep`), the fact in a box-less span (`display: contents`) that wraps as the line does,
    so after an inline block (a badge) the dot stays too and only the dot is glued to the fact's end; a line that never wraps says `--basalt-dot-line-wrap: nowrap` (`AppHeader`'s facts do). A count's spoken ", 3 times" (a toast, a notification group) is the same kind of text.
  - **A value, its unit and its label are words apart.** Where a number and its unit (or a label and its figure) are separate elements with no space between them, a visually hidden space ends the first, so the
    text and the accessible name read "9,586 a day" and not "9,586a day": the `TimeChart`'s headline and its legend rows, `Stat`'s label, figure and note, a `Meter`'s unseen wording and a share bar's figure.
    The hidden space takes no room, so nothing moves; in the skill a value and its unit have a space in the markup or a `.visually-hidden` one.
  - **Terminal transcript** (`Terminal`, and `CodeBlock`'s `prompt`). A sibling of `CodeBlock` on the same frame (well,
    level, radius 8, title row, copy button). Lines are Geist Mono 13/20. A command is primary with its prompt in the
    gutter in tertiary; output is secondary with an empty gutter; a result line carries the callout's mark in the gutter
    (CheckCircle in the success colour, Warning in the warning colour, XCircle in the danger colour, each `role="img"` and
    named "Done", "Warning" or "Error"), and only an error's text takes danger ink. No syntax colour. The gutter is shared
    with `CodeBlock`: 16px plus `space-2` at the start of every line; the prompt is a real span, `aria-hidden` and
    `user-select: none`, so a selection and a screen reader take neither it nor a mark (generated content is read aloud as
    "$" in Chromium). `CodeBlock`'s optional `prompt` puts every line in the gutter, and a line after a trailing `\` gets an
    empty one; copy still takes `code` exactly as given. The terminal's copy button says "Copy commands" and copies the
    commands only, one per line. Static by default: a `figure` with a named `pre` (`tabindex="0"`) and no live region. A
    live transcript is `role="log"` only while lines arrive, never idle, paused or finished, and a stage transcript (`stages`,
    declared when it mounts and not read from its lines) is never one at any moment, because its run's `RunAnnouncer` speaks; it has a fixed height of nine
    lines that scrolls inside, so arriving lines never move the page, and follows new lines only while the reader is at
    the end. Its window draws no scrollbar on either axis (the owner, DECISIONS 312), and neither does a `RunTimeline`'s. Each stays
    a named tab stop that the keys, the wheel and a finger scroll. A static `Terminal` and a `CodeBlock` keep the system's. A replay has a pause control, and every word that changes in place in the head reserves its widest form.
    Long lines scroll sideways, as `CodeBlock`'s do unless it is given `wrap` (see [Lists and facts](#lists-and-facts)). (Decision 98.) The gutter is one column for the whole block, `CodeBlock`'s
    too: the prompt's width plus 1ch, at least 24px, measured by the browser and never counted in characters, so `$` is exactly
    24px and a longer prompt ("PS>") or a wide glyph widens the column for every line and the text of every line starts on one
    edge. The terminal is the container for its own head: under 30rem of its own width (not the viewport's) the copy button is
    the icon alone (Copy, morphing to Check as drawn, announcing "Copied", or the close and "Copy failed" after a refused write) and keeps its name "Copy commands", so a live head is two rows
    at 390. A finished run's head keeps the callout's marks in the 16px seat (CheckCircle in the success colour; XCircle with
    "Failed, exit 1" in danger ink) and "Done" in the head's secondary ink. A replay that hasn't started shows one sentence in the
    log's box, "Press Play to start", in tertiary ink, which leaves when the first line arrives; Play and Replay make the region a
    `log` first and show the first line one frame later, so a screen reader hears it and the box is never blank for an interval. A replay copies every command whatever the playhead, and a stream the app drives
    copies what has arrived; with nothing to copy the button is off and never says "Copied". The title row's hairline, in a
    terminal and a `CodeBlock`, is a real `CanvasText` border in forced colours.
- **Loading:** progress tracks are filled with the input-boundary colour (3:1); skeletons use
  `surface-placeholder` and a calm 2s pulse; in forced colours a skeleton is a 1px `ButtonBorder` edge inside its own box and no fill (DECISIONS 167). Two spinners, one job each. The ring is for a wait: it
  is the default, and it turns in 640ms in a button, in the command menu's loading slot and wherever
  a spinner stands without a visible word. Braille is for a status: work that runs while a word
  beside it says so, in a table, a list row, a toast or a log line; never in a button, and never
  without its word. One more place has the ring: the running form of a `StageMark`, a 16px status mark whose other states are
  circles of its size, so the mark keeps its outline from queued to passed. It is the ring with or without a word beside it.
  Braille keeps the 6px status seat (a `Badge`, a table, a list row, a toast) and a log's gutter. One object has one running
  mark, never both. Braille is Basalt's own six-dot cell drawn in SVG, 6 by 10 with 2px dots on
  whole pixels, stepping through ten frames (⠋⠙⠹⠸⠼⠴⠦⠧⠇⠏) in 800ms; unlit dots are not drawn. It
  takes the status dot's place and gap, in its word's colour. Spinners on a page share one clock.
  Under reduced motion no loop runs: the ring stands still at its drawing, at full opacity, and braille holds its first frame.
  **A page can hold every loop.** `data-loops="held"` on `<html>` stops every loop Basalt draws,
  portals included: braille, the ring, a busy Button's ring, a busy TextButton's underline, the indeterminate Progress bar,
  Sparkline's loading line, Skeleton's pulse and a written field's fill, a queued `StageMark`'s breath, and the page's ambient loop (its marks hold at full opacity); under the hold nothing
  starts by itself: an entrance is drawn at rest and a demonstration does not send itself. There is no per-spinner prop, and the attribute
  can't be set on a subtree. Braille holds its first frame and the ring stands still at its
  drawing, at full opacity; nothing is hidden, swapped for another glyph or announced, and the
  words still say the work is running. Skeleton and the loading line hold at their reduced-motion
  look. The indeterminate Progress bar holds as the track only, with the indicator hidden, under the hold and under reduced motion: a still bar reads as a value (30% done, or a full-width bar that reads as
  done), so none is drawn. Its label still says the work is running and it keeps its indeterminate
  semantics (no `aria-valuenow`). Held is one look whatever the OS says: it outranks
  reduced motion, whose still ring is the same drawing, and reduced motion never turns it on. Releasing
  jumps to now: every loop rejoins the shared clock, and nothing resumes from where it stopped.
  `useLoops()` keeps the state (lazy, no module-scope side effects), stored in `localStorage`
  (`basalt-loops`) for this app's origin in this browser and carried across the app's tabs by the
  `storage` event; the server renders "running". `loopsBootstrap` is a line for the head, beside the
  theme's, so a stored hold applies before the first frame; under a policy that forbids inline scripts it is the same line as a file
  (`head/loops.js`, as the theme's is `head/theme.js`), loaded with a plain `<script src>` in the head. This is the mechanism WCAG 2.2.2
  (Pause, Stop, Hide, Level A) asks for beside content that runs for more than five seconds:
  reduced motion is an OS setting a reader may not have set, and it freezes no text and stops nothing starting, so it is not one.
  **The control is `LoopsToggle`, in the form the place needs, with the fixed name "Pause animations"** (it does not change when
  pressed; `aria-pressed` or the switch's state says it is on): on a site, an icon-only ghost toggle (`LoopsToggleIcon`, which loads no `Switch`) with the core `pause` glyph, its bars filled while held, in both forms, named by its `title` alone (the browser's own tooltip on a fine pointer; no `aria-label` beside it, so a screen reader hears the name once; no `Tooltip`) in the
  site header's end cluster, first in it (before any tools and the primary Button), on any page with an ambient loop or a loop that can run past five seconds;
  in an app, a pressed toggle in the head band of the view that shows running work, in either of two forms: the Button form (`form="button"`,
  secondary or ghost, labelled "Pause animations", `size` `md` or `sm`) or the icon form (`LoopsToggleIcon`, the same ghost icon toggle as a site's), and a settings row (the
  label, the description "Moving art and spinners hold still. Your work keeps running.", and a `Switch`); a menu row
  (`LoopsToggleMenuItem`, cimip-gaps-3 t6): a `MenuCheckboxItem`, "Pause animations", checked while held, with the switch form's
  description, which wraps as a Menu's descriptions do (`description` replaces it, `false` gives one line), one store write per press, the
  menu staying open; in a menu, on is a check, so **never a `Switch` in a menu**; and a command, "Pause
  animations", reading "Resume animations" while held. Nothing is announced when the hold changes: the control speaks its own
  state. **The app's own text is its part too:** while held, an elapsed time shows when the work
  started ("Started 3:47 PM", with the date for another day) and a streaming count or step line
  hides while the status word stays; on release the current text is written. A result lands as
  usual: the word turns to Passed or Failed and a toast speaks once. A column that holds an
  elapsed time is wide enough for the held form. **A run is the one exception to both sentences about an elapsed time.** Its head
  timer alone takes the held form ("Started 3:47 PM", from when the run first started), in a seat that holds it. A stage's, a step's,
  a rail node's and a stage line's own running time is not given the held form, and its column is not sized for it: it hides with
  `visibility: hidden`, its box kept, and the current figure is written on release. Under the hold every change of a stage's state
  lands at once. A step line under a name (a two-line cell) hides
  with `visibility: hidden` while held, which keeps its box and takes it out of the accessibility
  tree; on release the current text is written into the same box, so neither the hold nor its
  release moves a row. (A step line in a column of its own just empties.) Under reduced motion an app's own rewriting elapsed time follows
  the same grain as `RunTimer`, whole minutes while it runs (`useReducedMotion()`). A Select's placeholder
  is `GrayText` in forced colours, as Input's and the Combobox's are, so it never looks like a
  chosen value. **Braille's size follows its word's cap height:**
  16 beside 12 to 16px text, 20 beside 18 to 24px, 24 beside 30px and up. In a status the seat is
  the braille cell's width and the gap equals it (6, 9 and 12px, `size-dot` times 1, 1.5 and 2), so
  words start at 12, 18 and 24 whichever mark is in the seat; the 6px dot stays 6px and centres in
  the wider seat on whole pixels (1 + 6 + 2 at 20, 3 + 6 + 3 at 24). The 20 cell (9 by 15) sits in a
  9 by 16 box, one hairline below, so it lands on whole pixels in any even line. A plain `Badge`
  takes the size and sets the seat and the gap, and a braille `Spinner` inside it takes the same
  size. A plain `Badge` sets no font size of its own: it is a word in its line (a cell, a row, a heading) and takes that line's size, which is what lets
  its `size` follow the word's cap height. So an app imports `base.css`, or sets the same on `body` itself, as it sets the page's colour, and a
  plain badge outside a component is never the browser's 16px (cimip-gaps-2, B6: kept by design). The toast's 16px mark seat is unchanged. Status: decided by the council (DECISIONS 99); the
  implementation hasn't been reviewed. `LoopsToggle` and the ambient loop: decided by the council (DECISIONS 136) and approved by the
  owner (DECISIONS 139); the implementation hasn't been reviewed.
- **A control that asks the server is busy until the answer, and never sends twice** (DECISIONS 255, 260). Every button waits for its own
  press: when the `onClick` of a `Button`, `IconButton` or `TextButton` returns a promise, the control is busy until it settles. A press while
  it is busy is ignored (the handler is never called twice, and a submit or a link is stopped too), and the control is `aria-busy` and
  `aria-disabled`, keeps its focus, its label and its width, and keeps its own `disabled` untouched. Its mark shows only once the wait has run
  300ms (`WAIT_SHOW_AFTER_MS`), so an answer inside that shows nothing and never flashes, and once shown it stays at least 400ms
  (`WAIT_MIN_SHOWN_MS`), so it never blinks: the shaped skeleton's two timings (DECISIONS 247, 248), one rule for every wait. `toast.promise`
  keeps the same two timings: no running toast for work under 300ms, and once on screen it stays 400ms before its result, either way. The minimum is
  the mark's alone: presses, `aria-busy` and `aria-disabled` end with the answer, so a Retry pressed while the mark finishes goes through. A
  handler on the element given as `render` is guarded the same way. The cursor is `progress` from the press. A rejection ends the wait at once and is raised again, never swallowed: the app says why (a `StatusLine`, a
  toast, the field's error). The app's own `loading` still works and wins: it shows the mark at once. A `Form` whose `onSubmit` or
  `onFormSubmit` returns a promise waits the same way: the page's own submit is cancelled (the app's handler is the submit), a second submit, by a
  button or by Enter, is ignored, and its submit buttons (inside it, or outside it with `form`, which follow the form they belong to even
  when it is replaced) are busy. A `MenuItem` whose `onClick` returns a promise closes its menu as any item does, and the menu waits:
  its trigger is busy and unavailable (`aria-disabled`, never disabled, so focus stays where it returned) and the menu does not open
  again, by pointer or key, until the answer. `waitForAnswer={false}` turns the wait off
  for a press meant to repeat ("Add another"); `useWaitMark` gives an app's own wait the same two timings. **A Button's and IconButton's mark** is the ring over the kept
  label, as `loading` draws it. **A TextButton's own mark** has no box and no seat, so nothing moves in its line: the words step down an ink
  (primary to secondary; the quiet form's secondary to tertiary, both 4.5:1; in the smoked bar, where tertiary never sits, the quiet form stays secondary and the dashed underline carries the state) and the underline, its affordance, turns dashed (a shape, so the
  state is never colour alone) in the ink and breathes from 35% to full on `duration-loop-fade`, as Sparkline's loading line does. Under
  reduced motion and held, it stands still, dashed and full; in forced colours it
  is dashed in the system's ink. Braille is not used: it is never in a button. **A field being written into** by something else (an
  agent's draft, a summary written again) is `writing` on `Textarea` or `Input`: read-only and `aria-busy` at once and until the writing ends (a key typed in the look's tail is
  typed, at the end of the new text, where the caret is left), and after the same 300ms,
  for at least 400ms, its words dim to secondary ink, its boundary turns dashed (the shape of a wait, as TextButton's underline is, drawn as an inset outline so nothing moves; a focused field keeps its solid boundary under the ring) and its fill is a skeleton's, `surface-placeholder` with the skeleton's calm 2s pulse,
  on the fill alone so the words and the boundary hold still. It is not the disabled look, even with its pulse still: the boundary is dashed, the ink is not
  `text-disabled`, and the radius, size and focus ring stay, so nothing moves when it starts or ends. Empty, the pulse alone (the
  placeholder hides). Text replaces text: each new value is painted as it comes, in the same ink, with no fade (a fade on every update is a
  flash), and an empty value while writing keeps the text shown until the next text arrives, so the field is never blanked between drafts;
  it never remounts. Under reduced motion and the hold the fill stands still at `surface-placeholder`, as a skeleton does; in forced colours
  its boundary is dashed in `ButtonText`, never `GrayText`. The state belongs to the control and not to `Field`, which also holds controls
  nothing writes into (a segmented control, a select). **A dashed field boundary has two named uses, and no component has both** (the owner's pick, 29 Nov).
  A field being written into (`writing` on `Input`, `Textarea` and the search box): the boundary dashed in its own ink for as long as the writing lasts, with
  dimmed words and the skeleton's fill; the shape of a wait. A file target under a drag that carries files (`FileDrop`, `FileInput`, the skill's file field):
  1px, 4 on 3 off (`size-drop-dash`, `-gap`), in the resting edge's ink, on the drag wash, only while the drag is over the box; the shape of "drop here". The
  two never meet on one control (a file field has no `writing`, and a text field takes no file drag), and they differ in all but the dash: one lasts for a
  write and holds a pulsing fill and dimmed words, the other lasts for a pointer gesture and holds the wash. A third use is a design decision. The HTML skill's `.btn` has `aria-busy` (the mark at once, as `loading` draws it), and its
  `wait` module gives it the wait for a promise on the same two timings (`Basalt.wait`), which the toast's action and `toast.promise` use;
  TextButton's mark and the written field are React's alone, because the skill has no text button and no written field. Status: decided by Opus
  under the no-council path (DECISIONS 226, 260), with the owner's direction (DECISIONS 255); the implementation is reviewed by Astra.

#### Pointer and touch

Decided by the council (micro-details m1, DECISIONS 405 and 409; Fable decided, the implementation hasn't been reviewed).

- **The pressable set.** A pressable is an element whose whole box does one thing on press: Button, IconButton and an anchor Button,
  TextButton; a tab, a link tab, a segment and a page link; a choice label and the label-less checkbox, radio and switch, a choice card, a
  chip, an option chip and a switch row; a popup's option rows (Menu, Select, Combobox, CommandMenu, the filter checklist, mentions) and an
  in-flow listbox option; the select, menu and search triggers, the file input and the file drop, a sort header, an accordion trigger and the disclosures; a
  nav item, a site link, a tab bar cell and a notification entry; and the button-rooted parts (a stat's hint, a stream's More, a tray's
  band, a run stage's line and node, an open row's button, a share item that acts, the footer's toggle), and a calendar's day and a day list's row
  (blocks H1). Never in it: a text field, prose,
  code, a table cell or a linked row's cells, a static panel row, a field's label, description, hint or error, a scrollport, and a gesture
  surface (the slider, a chart, the heatmap, the diagram stage, a toast). React writes these rules on its classes, never on a bare
  `button` or `a`; the skill's core may name elements, because it owns its page. Content links (`Link`, rich text's anchors,
  breadcrumbs, link cards, directory and big link rows, tiles, social, profile, version and back links, the skip link) are a second list.
- **A calendar's day** (blocks H1) is a 44 target on touch and under 720, 36 on a fine pointer from 720. With less room than seven targets the grid
  takes back its panel's inset, and under that it folds to a button that opens the month; a sheet with less safe width than seven targets lists the
  month's days, one row each. No column is ever narrowed.
- **No selection on a control.** Every pressable computes `-webkit-user-select: none` and `user-select: none`, both, always: a click, a
  double click or a drag that starts on a control never paints its label. A choice card is a control in all of it, as a native label is: its
  title, description and body take no selection (DECISIONS 502), and its input still names and describes it. An option chip and a switch row
  likewise, every word in them. Content links, field labels and descriptions, a switch's description, table data and
  linked rows, `PanelRow`, passages, `menu-text` and a `Kbd` in prose stay selectable. No `-webkit-touch-callout` is added: a link's
  long-press menu is the platform's.
- **Hover only where a pointer hovers.** Hover paint (a wash, an ink lift, an edge lift, an underline brightening, an arrow's 2px travel)
  is written under `@media (hover: hover)`. Hover travel (the plate and pill glides, the numeric sort label's slide, the tab bar's
  circle) keeps the stricter `(prefers-reduced-motion: no-preference) and (forced-colors: none) and (hover: hover) and (pointer: fine)`.
  `:active` and `:focus-visible` are never gated: a rule that joins hover with focus or press is split. Both queries describe the
  primary input, so on a mouse-primary laptop with a touch screen a finger can leave hover paint until the pointer next moves; it
  carries no state, so that is accepted. The lint `basalt/hover-gate` fails a `:hover` outside the gate in React's and the skill's
  sheets; a rule that only removes or pins paint carries its exception with a reason.
- **Cursors.** A pressable shows the hand (`pointer`), and `not-allowed` when it is disabled or unavailable (a full file drop is unavailable: its words say why); the label-less checkbox, radio
  and switch take the hand too, and inside a choice label take the label's. An option row (a popup's rows, a listbox option, the
  skill's `.menu-item`, `.combobox-option`, `.filter-row` and `.row[role="option"]`) keeps the arrow whether it can run or not: it is
  pointed at, and its lit plate is the pointer's answer; a row's peek plate takes its row's. A real link shows the browser's own; a
  linked row's cells the hand. A filtered-out open row is `not-allowed` (DECISIONS 168). Busy is `progress`, a text field the text
  cursor, the pannable stage `grab`. No cursor reaches assistive technology, and **the cursor never replaces the words that say why an
  action can't run.**
- **A second tap presses again.** Every pressable and content link declares `touch-action: manipulation`, so a double tap on a stepper,
  Next or a sort header presses twice instead of zooming. Panning and pinch zoom are untouched and page zoom is never disabled. It does
  not apply to a non-replaced inline box (Pointer Events 3), so a link inside a sentence gets no promise and keeps its wrap. Never on a
  field, a scrollport, a table cell, a static row or the page.
- **A press.** Every pressable and content link computes `-webkit-tap-highlight-color: transparent`, in both themes, never a themed
  tint, and the highlight is removed only where a press is visible, or where the control is a dropdown's opener, whose popup is the response, or a choice
  that latches on release (a choice card, an option chip, a multi-select chip, a switch row, a calendar day), whose new state is the response.
  A press is the next rung on the control's own ladder (never on a dropdown's opener, which takes none): where hover is
  a wash, the selected wash; where the control is words only, its hover step (a tab, a segment, a link, TextButton, the disclosures),
  so a finger sees what a pointer sees. A page link presses to primary on the selected wash. An unchecked choice box presses to the
  selected wash, its edge at secondary ink; a checked or mixed checkbox and a checked switch as a primary Button
  (`action-primary-press`); a checked radio changes nothing. A choice card, an option chip, a multi-select chip, a switch row and a calendar day
  take no press (they latch on release, DECISIONS 496); the file input (from its native input, never from Clear) presses to the selected wash over its
  raised fill as one colour, the edge at secondary ink unless invalid; the select trigger takes no press. The file drop presses as the file input does, its edge at primary ink
  under more contrast (so it never steps back from its hover); a full file drop draws no press. The accordion's caret and the skill's plain disclosure chevron
  lift from secondary to primary. A popup's option row and a notification entry press to everything the lit row has; an in-flow
  listbox option steps its own box (the chosen option's plate) from the hover wash to the selected one. Colour only, in at `duration-instant` and out over the control's own
  `duration-fast`, kept under reduced motion; never a scale (nothing scales on press) and never on a disabled, read-only,
  unavailable or busy control. A pressed control keeps every ink promotion its lit, hovered or selected state has, and tertiary text
  on a press fill is secondary for the press.
- **The touch mark.** A still finger sets no `:active` on a popup's row, so the glide (`attachPlate` in React, `_.glide` in the skill)
  marks the row `data-pressing` from a touch `pointerdown` until release, cancel, a scroll of the list or 8px of travel, one row at a
  time, and the row paints as the lit row. It moves no highlight and leaves activation to the click. The skill's core adds one empty,
  passive `touchstart` listener so WebKit paints `:active` under a finger (not checked on a phone).
- **Forced colours.** No press paint is drawn: an unchecked choice stays `Canvas` with its `ButtonText` edge and a checked one stays
  `Highlight` with `HighlightText` through the press, as a selected choice card's box does (a choice card draws no press of its own); a pressed page link takes no `Highlight`;
  the washes drop and the ink lifts are system text; the two chevrons are `CanvasText`. A pressed option row is `Highlight` with
  `HighlightText`, by `:active` and by `data-pressing`, and a pressed notification entry is as its hovered one. An ordinary Button or
  IconButton draws no press paint in forced colours: the system's colours hold, and the focus ring, the action and any state change
  (`Highlight` for a latch) are the response (DECISIONS 456).

### More contrast

When a person asks for more contrast (`prefers-contrast: more` on the web; Increase Contrast on Apple platforms, which SwiftUI reads
as `colorSchemeContrast == .increased`), Basalt answers with three aliases and no new colour, and one role token that carries a
field's. **Lines** (the hairline, the divider, the rim and its top edge, and the pill's hairline) are drawn as `border-input`
(`line-contrast`): 3:1 or better on every surface, and on every side one solid colour. **Tertiary ink** is drawn as `text-secondary`
(`ink-contrast`). **A field's boundary** (an input, a select, a number field, a choice box, a switch, a choice card's box, an option chip's edge, a switch row's edge and the search trigger's) is
`border-field`, which equals `border-input` outside the mode and is drawn as `text-secondary` (`field-contrast`) inside it, 7.4:1 or better on every surface,
so a field keeps the strongest line; it is a role token of its own so that `border-input` itself does not step, and the progress and
slider tracks, a link's underline and a chart's baseline stay on it (stepping it would take a progress indicator against its track from
5.3:1 to 2.2:1). **A hovered edge** (`border-hover`) is drawn as `text-secondary`, so a hovered edge is never fainter than the edge at
rest (a chip, a pressed toggle). **A secondary Button** gains a 1px edge inside its box in every state, the variant's and never the state's: the hairline
at rest and while loading, `border-hover` on hover, on a press (a dropdown's opener: only while hovered) and while latched, the hairline at 50% when disabled (the aliases draw these as `border-input`
and `text-secondary`: 3.35:1 or better against its fill and 4.30:1 against the ground at rest in dark, 3.24 and 3.79 in light). A latched ghost gains no edge.
**An outline Button's** two edge tokens step, and a palette's two outline edge hooks are reset in the mode, so its edge is Basalt's there. Surfaces, primary and secondary ink, focus, actions, status, and the hover and
selected washes do not change: the washes stay at their values so danger text keeps 4.5:1 on them (doubling the
selected wash put it at 3.5:1). The aliases are declared on every selector that sets a theme, after all of them, so the mode works
in both themes and under a theme chosen with `data-theme`; each alias reads the theme of the element it is on. The contrast tests
prove every text pair at 4.5:1 and every boundary at 3:1 in the mode too. A diagram's focal node draws its quiet ink at full strength, and its structure lines (`diagram-structure`) stay on the input boundary
as a chart's baseline does (DECISIONS 281). A service mark does not change in the mode. A diagram card's arrival rim (`diagram-hit`) is drawn as `text-primary`: the rim it
replaces is the input boundary's value in the mode, and secondary ink is under 3:1 against that (DECISIONS 292). The smoked header takes its opaque fallback (`surface-page`, no filter), and a clear bar is never clear. On Apple platforms a native bar that uses a material takes the solid page colour (cimip-gaps-3 T1). Status: decided by the council and approved by the owner
(DECISIONS 138, 139 and 145); the implementation hasn't been reviewed.

### Accent classes

A product adds colour through one of Basalt's accent classes, in its named roles, and nowhere else.
Basalt ships one class today, **cobalt**: `accent.cobalt` is `oklch(0.72 0.14 264)` in dark and
`oklch(0.47 0.17 264)` in light, inside sRGB, 8.36:1 and 6.78:1 on the page.

- **A product sets one class, or none.** It writes `data-accent="cobalt"` on its root, or
  `data-accent="none"` (or nothing). A class is one ink per theme and sets one custom property,
  `--basalt-accent-ink`, as a `light-dark()` pair, so a theme nested inside an accent root still gets its own value.
  `none` and any name Basalt doesn't know reset it, and the reader falls back to `--basalt-text-primary`: a typo
  is monochrome, never another product's colour. The property is unregistered. A browser without `light-dark()`
  never gets the variable and shows the ink dot. shadcn's `--accent` is unrelated: it stays a neutral hover wash.
- **A subtree changes the class only** to show another product's own content where no other accent is in view
  (N1's demo on a monochrome site), or to `none` for shared or exported output. A portal that leaves such a
  subtree carries the attribute to its destination.
- **The accent paints only a product's council-approved role** (N1: "needs you"), as a dot or icon beside ink
  words. The word stays ink. Today `Badge` is the one reader (`status="accent"`): the dot reads
  `var(--basalt-accent-ink, var(--basalt-text-primary))`, with no accent hairline and no fill, and in forced
  colours it is `CanvasText`.
- **It is never** a fill, wash, border, link, focus ring, selection, checked control, the header or a mark, and never
  code styling, a status or the primary Button. On a chart it is only the one labelled mark that is that role, with a
  cue that isn't colour.
- **Every class passes the same tests** (`packages/tokens/test/accents.test.mjs`): 4.5:1 on every surface level and
  on the hover and selected washes over each, in both themes, on the serialized values; unclamped sRGB; at least as
  far (ΔEok, on the serialized hex) from every status colour as danger is from warning in that theme, which keeps
  an accent from reading as a status; and confinement: no read of the variable from chrome, code, focus, selection,
  links, the primary Button, checked controls or status colours, aliases included. Syntax-keyword blue is at hue 255,
  nine degrees from cobalt, so the confinement test is what keeps the two apart. A class is added as one token entry
  plus its tests, after the council approves it and a product's role for it.
- The council converged on the mechanism (8 Nov 2026) and the owner approved cobalt only for now.
- A palette, not an accent, is what colours a link, a chosen mark, a checked control and the primary Button ([Palettes](#palettes)).
- **An accent near the confirmation ink mutes it** ([Confirmation](#confirmation)): a class nearer it than danger is to warning, in either theme, also
  writes `--basalt-confirm-mute: currentColor`, so a finished action's check keeps its own ink inside that product. Cobalt is one (ΔEok 0.063 in dark,
  0.037 in light); `none` and unknown names write `initial`.

### Confirmation

**Confirmation** is the check that lands when the reader's own action finishes, on the control or row they acted on, for the moment it lands: a copy
that succeeded, a file row that reaches Sent. It takes one colour of Basalt's own, deep cobalt, and goes back to its ink. (DECISIONS 468: the owner's
pick, "in the middle of the cobalt and the royal that still passes the contrast"; the council's round on the icon details.)

- **The token:** `confirm.glyph` (`--basalt-confirm-glyph`), `oklch(0.66 0.16 265)` in dark and `oklch(0.435 0.185 265)` in light, the midpoint of cobalt and a
  royal blue in OKLCH, each theme on its own, inside sRGB. As a glyph it holds 3:1 on every level and well, each under the hover and selected washes, and
  on every Secondary plate at rest, hovered and pressed; its lowest is 3.31:1 in dark (a pressed Secondary at level 2) and 5.82:1 in light (one at level 0).
- **A glyph only, and the check only.** Never a word, an edge, a fill, a selection, a status or any glyph but the check: as a word it would fail 4.5:1 in
  dark, and a refusal's close keeps its control's ink. Swift has the generated colour and no reader.
- **The readers, the whole list:** `Button` and `IconButton` (secondary, outline and ghost) while `done` shows the core check, so `CodeBlock`'s and
  `Terminal`'s copy on success; a `FileRows` row's `CheckCircle` when the row reaches Sent while on screen; the HTML skill's copy and terminal copy on success.
  Not readers: a primary or danger Button (the ink fails on an inverse fill, and danger stays danger), chips, `SwitchRow`, a pressed toggle, choice boxes,
  checked rows, and every morph that is not a finished action. `packages/tokens/test/confirm.test.mjs` fails on any other reader.
- **Arrive and settle.** The colour arrives with the glyph (over `duration-slow` beside a morph, over the 100ms crossfade otherwise) and leaves the same
  way. On a button, `data-confirm` is `in` while the check shows and `out` for `duration-slow` as it leaves, and the colour's transition exists only then,
  so a hover never lags; a check that becomes a close unlights at once, and a close that becomes a check while `done` stays on (a refused copy
  retried) crossfades with it over 100ms, the colour with them. An `IconButton` that is a toggle (`pressed` or `aria-pressed`) never takes the ink, as a
  text toggle never draws a done seat. A file row's check circle fades in over `duration-slow` in the ink, holds for
  `duration-confirm` and eases to secondary; a row mounted already sent never lights. The check is decided by the glyph's name before the icon set's
  lookup, so a set that replaces it keeps the ink.
- **Green and blue.** Blue is the moment the reader's own action lands, on the thing they acted on, and it never stays. Green is a status that stays, in a
  message about the system (a callout, toast, notification, badge, stage mark), beside its word. Shape does not tell them apart (Sent is a check circle);
  time and place do.
- **The chain:** a reader's colour is `var(--basalt-confirm-mute, var(--basalt-confirm-mark, var(--basalt-confirm-glyph)))`. The mute is first: an accent
  class too near the ink ([Accent classes](#accent-classes)) shows no confirmation colour, whatever its palette says. In N1, the check stays grey wherever
  N1 writes `data-accent="cobalt"`.
- **A palette's hook** is `confirm.mark` (`--basalt-confirm-mark`), proved as a glyph at 3:1 on the palette's levels, wells and washes and on the Secondary's
  three fills (the palette's own where it sets them), with the status distance. A palette that sets none writes `currentColor`, so its check keeps its own
  ink and Basalt's blue is never drawn on grounds it was not proved on; a `basalt` scope writes `initial` and gets the blue. It is not reset under more contrast.
- **Modes:** none in forced colours; no step under more contrast; under reduced motion the colour stays and rides the 100ms crossfade; the hold of loops
  (`data-loops="held"`) does not stop it; nothing to do in print.
- **Beside keyword blue** (a copy in a code block) the two are ΔEok 0.158 apart in dark and 0.096 in light; confinement keeps them apart, as it keeps cobalt
  and the keyword apart.

### Palettes

A palette is a named set of values for a **closed list of hooks**, chosen beside the theme with `data-palette="<id>"` on the root (or on a
subtree with `PaletteScope`). Every hook is a custom property Basalt never sets; each reader keeps today's declaration as its fallback, so with
no palette (or `data-palette="basalt"`) every pixel is Basalt's. A palette's colours are opaque `light-dark()` pairs in `@layer basalt`, behind
`@supports (color: light-dark(white, black))`, so a theme nested inside a palette root, system dark, print (the light value) and more contrast all
resolve as they do for the theme. (cimip-gaps-3 T9, DECISIONS 403; decided by the council's heavy round under the owner's handoff.)

**Basalt ships no palette.** An app defines its own with `definePalette` (`@srasyndicate/basalt-tokens/palettes`), or derives one with
`derivePalette`, and every emitter verifies it before writing it; Basalt's own look is `basalt`, every hook unset. There is no builder, picker or
preview (the owner, 28 Nov). The tests, the pixel proof and the review round use example palettes (Beryl, Ochre, and the derived blue haze, strong
blue, warm tint and haze with an accent) that are never exported.

| Role | Hooks (`--basalt-…`) | Reads | Falls back to |
|---|---|---|---|
| Link | `link-ink`, `link-underline` | `Link`, a rich-text link, a `TextButton` that is not quiet | `text-primary`, `border-input` |
| Chosen | `chosen-line`, `-fill`, `-ink`, `-edge` | the horizontal tab's line, the pill, a chosen segment, vertical tab and current page | `text-primary`, the pill (the level's plate for the page), `text-primary`, the hairline |
| Checked | `checked-fill`, `-ink`, `-edge` | Checkbox, Radio, Switch on, an option chip's seat, a choice card's box | `action-primary`, `action-primary-text`, none |
| Mark | `brand-mark` | `BrandSvg tone="brand"`, `.basalt-brand-mark` (opt-in only) | the text colour |
| Buttons | `button-primary-…` (fill and its hover and press, ink, edge, the disabled pair), `button-secondary-…` (fill, hover fill, press, ink, edge, hover edge), `button-outline-…` (ink, edge, hover edge), `button-ghost-…` (ink, hover ink) | each variant's own paints | today's tokens; danger has no hook |
| Fields | `field-edge`, `-edge-hover`, `-edge-active` | Input, Textarea, Select, Combobox, NumberField, FileInput, FileDrop, SearchTrigger, SearchField's host | `border-field`, then the resting edge |
| Shape | `button-radius`, `-radius-lg`, `field-radius`, `-radius-lg` | where Basalt draws `radius-sm` (the first step) and `radius-md` (the second) | Basalt's |
| Confirmation | `confirm-mark` | the check of a finished action as it lands ([Confirmation](#confirmation)); a glyph at 3:1, never a word | unset in a palette, the check's own ink (`currentColor`); in `basalt`, `confirm-glyph` |

- **Paints Basalt does not draw today** (a primary's edge, a checked edge, a field's hover and active edge, the current page's own hover and
  press, a primary Button's note and count in its ink) exist only under a palette and never in forced colours, and an edge from them is never
  drawn on a disabled control. Every value they read falls back to today's paint, so an explicit `basalt` scope inside a palette that sets no `neutral` group is Basalt. One
  exception (blocks H3): `FileDrop`'s hover edge is drawn with no palette (secondary ink at 1px, primary under more contrast), as the pressable
  box it is, the way `SwitchRow`'s and `OptionChip`'s edges lift; a palette's `field-edge-hover` replaces it.
- **A scope is whole:** every palette block declares every hook (`initial` for those it leaves, with one exception: an unset `confirm-mark` is
  `currentColor`, so a palette's check keeps its own ink), so nothing leaks in from the palette outside it, and a popup opened from inside a scope keeps
  its palette and its theme.
- **Corners:** a palette sets both steps or neither, each one of 0, 2, 4, 6, 8 or 12, the first not above the second; Buttons may be `full` (a
  capsule), fields never. A two-line Button caps at `radius-lg`. A large Button or field takes the first step under compact density. A Button that
  is part of a field follows its field.
- **`button.press`** is deprecated and ignored (DECISIONS 456): a palette may still name it, so existing palettes validate, and Basalt never scales a press.
- **Under a palette that sets a checked fill, a checked control keeps its fill while it is pressed** (a checked checkbox, a switch that is on):
  its ink is proved on that fill only. With no palette, or one that sets none, the press is `action-primary-press`. A selected checkbox choice card's
  box keeps its checked fill through a press under any palette or none, since the card takes no press (DECISIONS 496).
- **Under a palette a primary Button's note and count are its ink**: a positive count's number and pill edge in the ink, the note and a zero count
  at `opacity-amount`.
- **Under a palette that sets its own surfaces a Secondary's count pill takes its press edge on hover**: `text-secondary`, in both themes, a zero count's
  too. On a tinted ground the input boundary falls under 3:1 on the hover fill in dark: on a few hues at strength 50, on every hue from 75 (2.80:1 at
  worst). A palette on Basalt's own grounds, and a `basalt` scope, keep `border-input` there.
- **A secondary Button's fill** (take A′, PR 1): `button.secondary.fill` needs `button.secondary.ink`; `fillHover` and `fillPress` are each optional and
  each needs `fill`. Unset, each is the resting fill (the palette's, or Basalt's plate) under the hover or the selected wash, as one colour, and the verifier
  proves the inks on the derived colour. A palette that sets a fill is proved on its three fills: its ink, the ink at `opacity-amount`, `text-primary` and
  `text-secondary` at 4.5:1 on all three, the input boundary (the count pill's edge) at 3:1 on rest and, where the palette sets no surfaces, on hover;
  secondary ink at 3:1 on the hover fill where it does, and (the pill's edge there) at 3:1 on the press fill. A palette that sets a Secondary ink and no fill is proved on `plate-0` to `plate-3` and their derived hover and press fills. **The
  outline edges and the Secondary fill are decorative** in the matrix: their inks are proved, with no 3:1 floor, so a palette may set a quiet outline edge, and
  it is reset under more contrast.
- **What a palette may never change:** status colours (except the lightness correction below) and danger's form, the focus ring's style (its
  colour is the palette's secondary ink, below), the 600 and the shape of every chosen item, no outline as a state, no vertical bar, the rim and
  every line (Basalt's alpha lines over the palette's ground), the order of the levels, the one smoked surface, type, spacing, density, control
  heights, the 44px targets, motion beyond the press on or off. More contrast and forced colours outrank it: under more contrast the chosen edge,
  the secondary Button's edges, the outline Button's edges and the field edges are Basalt's.
- **Proof:** every emitter (`paletteCss`, `paletteSwift`, `paletteJson`, the CLI and compose) verifies first under one policy (`{ own, accentClass }`).
  The verifier runs the pair table the shipped contrast tests run (`contrast-pairs.js`: every floor, order and step, each in the modes its
  assertion runs in) on the palette's effective colours, then the palette's own hook rows, raw ratios, in both themes and under more contrast; the
  status distance (ΔEok from danger, warning and success against danger-to-warning) is a failure for a palette verified as Basalt's own
  (`{ own: true }`, as the examples are) and an advisory for an app's, and so is an accent class unless the product names the class it sets.
  `basalt-palette <file.mjs>` and `compose.mjs --palettes` run the same proof. Selected text in a message bubble is a gate under every palette
  (chat PR 4 closed T10 build answer 7 in the bubble, not in primary ink): the bubble's band is white at 18% in dark, so primary ink holds 4.90:1 or
  better on it over the arrived plate on every swept ground and the band stays 1.63:1 or more from its ground, with no ground refused and no move changed.
- **Neutrals** (cimip-gaps-3 T10, DECISIONS 422; the owner: "Tint everything"). Each group is whole or absent, every value an opaque pair; the
  hook is `--basalt-palette-<token>`, and each token reads it with its own declaration as the fallback, so with no palette the token sheet is
  Basalt's, character for character once the wrappers are off:

  | Group | Tokens |
  |---|---|
  | `neutral.surface` | `surface-0` to `-3`, `surface-sunken`, `surface-sunken-strong` |
  | `neutral.text` | `text-primary`, `-secondary`, `-tertiary`, `-disabled` |
  | `neutral.action` | `action-primary`, `-primary-hover`, `-primary-press`, `-primary-text` |
  | `neutral.chart` | `chart-heat-1` to `-4`, `chart-lit-top`, `-mid`, `-base` |
  | `neutral.art` | `art-tone-1` to `-4` |
  | `status` (steps) | `status-danger`, `-warning`, `-success` |

  Tokens that hold one of those values by a primitive follow it (the focus colour, the more-contrast inks, `text-inverse`, `art-field`,
  `surface-placeholder` and the hairline's second ring), and the plates and the chrome are computed from the palette's surfaces. No author sets an
  input boundary: lines stay Basalt's alpha lines over the palette's ground.
- **Status is lightness only, from Basalt's own:** a palette with its own surfaces may move a status colour by whole steps of 0.005 OKLCH
  lightness, at most 12 either way, only as far as a pair on its own ground needs; hue and chroma stay Basalt's, and a status is never written as
  a colour. **A value the caller writes is pinned:** a correction never moves it; a pinned value that fails is a failure naming the nearest
  lightness that would pass. **Focus follows the palette's secondary ink** (there is no focus hook), proved at 3:1 on every ground it can lie over.
- **A tinted scope stands on its own ground:** a `PaletteScope` in any palette but `basalt` restates the tokens in its own palette, paints
  the fill of the level it sits in with its palette's ink, and its inks are proved on its own surfaces only (in the HTML skill, an element
  with `class="palette-scope"` and a named `data-palette`; compose refuses a named palette without the class). Every rule that does this
  names the scope's own palette, so it holds wherever the scope is mounted, moved or cloned, and on a page where nothing names a palette
  but `basalt` no scope rule matches any element. A palette with no `neutral` group stands on Basalt's ground the same way.
- **A `basalt` scope unsets hooks and nothing else:** it is the plain element it was, with no paint, the level and the tokens it inherits
  (a themed one keeps its plate-0), and a host's `data-level` and a page's own rules on it keep their paint. Inside a palette with no
  `neutral` group that is Basalt's own look. Inside a palette that sets one it is not supported yet, because the tokens it inherits are
  the tint's: compose refuses it on a page composed with such a palette, and `PaletteScope` warns in development. A raw `data-palette` on
  an app's own element is not a scope. For Basalt's colours on Basalt's ground inside a tinted page, scope a palette defined with an id
  alone (`definePalette({ id: "plain" })`): it verifies, and its scope restates Basalt's tokens on Basalt's level fill. A popup the skill's script builds (a tooltip, the diagram viewer) copies its opener's
  palette only, as before.
  One stated limit: a primary Button that a disabled fieldset turns off, in a tint inside a `basalt` scope inside a tint (three scopes deep),
  draws as Basalt's own, without the palette's disabled pair.
- **Selected text on a palette's primary fills** takes whichever band holds there: the inverse band when it shows 1.5:1 from each fill and the
  palette's ink reads 4.5:1 on it, else the ordinary band, else the palette fails.
- **Deriving:** `derivePalette({ id, ground: { hue, strength }, accent, pin, correct })` turns a ground hue and strength (0 to 100) and an optional
  accent hue into a frozen definition, corrects only what it derived (lightness only, on a 0.005 grid, reporting every move), and is proved by the
  same verifier; an invalid input throws, a definition that fails returns `ok: false`. `basalt-palette --derive --id haze --hue 245 --strength 50
  --out src/palettes/haze` writes `haze.css` and `haze.palette.json` (with `--swift`, `haze.swift`); the app reads the option's `ground` from the
  JSON, renders `<html data-palette={palettes.default}>`, and puts `paletteBootstrap(palettes)` after the theme's script, so the browser's chrome and
  the first frame are the palette's with or without script. At run time (a tenant's hue) load the engine on demand, as any heavy dependency:
  `const { derivePalette, paletteCss } = await import("@srasyndicate/basalt-tokens/palettes")`; the app mounts the CSS itself. The skill:
  `compose.mjs --derive-palette id=haze,hue=245,strength=50`.
- **The offline diagram exporters keep Basalt's fixed theme colours** (`paletteFor(theme)`): an exported file is shared output, as for an accent.
- React: `definePalettes`, `paletteBootstrap` (or the file
  `head/palette.js` with `paletteMetas`), `PaletteProvider`, `usePalette`, `PaletteScope`, `PaletteChoiceControl` (the theme choice's contract,
  a `Select` from five palettes) and `PaletteMenuGroup`. A saved palette is `localStorage["basalt-palette"]`; a link's `?palette=` lasts the tab
  and is saved only by a choice. SwiftUI: `Basalt.Palette` (written by `paletteSwift` from a definition), `.basaltPalette(_:)` and
  `Basalt.Palettes.named(_:in:)` over an app's own list. The HTML skill: `compose.mjs --palettes basalt,./own.mjs`.

### The message tint

**Status.** Chat round, PR 4: decided by the council (Fable's decision, sections 2.9, 2.10 and 3 item 1, revised after the final positions); the owner
asked for it ("a little settings icon for altering the message bubble colors for theirs:yours", "both"). Built by Opus; the implementation has not been
reviewed and its tests are written, not run (DECISIONS 359). React's alone, with its engine in the tokens package.

A reader may tint the bubbles of a messenger thread. **Neutral is the default**, and a product may set another (`useMessageTint`'s `defaultChoice`). The
tint is a named colour role of its own: it paints only the two bubble fills (yours and theirs, theirs at a whisper of the hue), what Basalt draws bare on
them (the inks, a link's underline and ring, the well, the failure glyph, the selected-text band), the setting's preview and the hue slider's scale. It is
**not an accent class and not a palette**, and neither reads it; accent classes keep "never a fill". **A sender is always told by side and by name or
"You"**, never by the tint.

- **One function derives and proves it:** `messageTint({ preset } | { hue, strength })` (`@srasyndicate/basalt-tokens/palettes`, or `/message-tint` alone)
  fits each colour into sRGB on T10's colour math, writes it as 8-bit hex, and proves the pair table on the hex that is painted, in both themes: your
  inks on your fill, your well and your arrived fill (4.5); `text-primary` and `text-secondary` on theirs, their well and their arrived fill (4.5); the
  ink on the selected-text band over each (4.5) and the band 1.5:1 from each of those grounds (a filled tint's band is black at 60% in both themes, on
  the fill, the well and the arrived fill alike: 1.54:1 to 2.65:1 on every filled tint); the underline and the input boundary, the focus ring of a bare link (your ink on a filled tint), and the
  success and danger dots, each also under the selected wash (3). A pair under its floor steps the fill's lightness away from the ink (hue held, chroma
  refitted), aiming 0.1 over each floor, never under 0.24; a choice that cannot pass is `ok: false` and the thread stays neutral.
- **Strength 0 is Neutral; 1 to 45 a quiet tint** on Basalt's own inks; **46 to 100 a filled one** with white ink, its muted ink, underline and well
  derived from the fill. Presets are pinned and pass as pinned, with nothing corrected (a build test): Neutral, Cobalt, Slate, Stone (pinned in light at
  `#f5e4d3`), Pine (165°) and Plum.
- **One stated limit:** a tint is proved on Basalt's own inks. A quiet tint under a palette that sets `neutral.text` is not proved on the palette's inks
  (`BACKLOG`: `messageTint` takes a `base`, as `verifyPalette` does).
- **`messageTintStyle` is the only emitter**, and it writes only a result the engine proved in the page (`ok`, frozen, made by `messageTint`): the hooks
  (`--basalt-message-own-fill`, `-own-ink`, `-own-ink-muted`, `-own-line`, `-own-well`, `-own-mark`, `-own-failed-rim`, `-own-selection`,
  `--basalt-message-their-fill`, `-their-well`) as `light-dark()` pairs on a `Messenger` root (its `tint`) and the setting's preview, nowhere else. Each
  reader's fallback is the neutral thread's paint.
- **The status distance** (T9's policy: ΔEok from danger, warning and success against danger-to-warning in that theme) fails a preset at build and is an
  advisory in words for a custom choice.
- **Modes:** more contrast steps every bubble's rim by the alias; your failed bubble's rim is full danger where danger holds 3:1 on its fill, else the
  mode's rim, and theirs is full danger (gated on their fill). The failure glyph reads its own side's fill the same way. Forced colours read no hook. Print
  takes the light values.
- **A change of tint is instant,** as a theme switch is: the thread's new fills and inks change in one frame, with no transition (`data-tint-switching`), so
  no frame paints a new ink on an old fill.
- **The setting** (`MessageTintPicker`): a ghost settings IconButton with a `Tooltip`, both "Bubble colors", placed by the app (a card head's action); a
  `Popover` at its opener's level plus one, `size-message-tint-width` (360) wide, from 720, and a bottom `Sheet` under 720. Inside: the title and Reset
  (mounted, `aria-disabled` on Neutral); the preview (a theirs and a yours `sm` bubble on the popup's ground, no box), "Theirs · Yours" and the choice's
  name; the presets as one radio group (two columns, the hairline at rest and chosen, chosen the plate, 600 with its width reserved and the core check;
  the swatch two 12px squares, theirs then yours); Custom, "Hue" (0 to 360, read "85°") with the engine's twelve-stop scale under it and "Strength" (0 to
  100, "95%"; Hue moved from Neutral lands on 30); and a last seat, a warning `Callout` with the correction (only one that cleared a text pair: "Darkened so text stays readable (2.6:1 as chosen, 4.6:1
  as shown).", the worst text pair across both themes; a lift for a 3:1 mark stays in `corrected` and is not said) or the advisory (one at a time,
  danger first: "Close to the error color. A failed message keeps its icon and “Not sent”.", "Close to the warning color. Warnings keep their icon
  and words.", "Close to the success color. A success mark keeps its word."), taking no room when there is
  nothing to say, with one debounced polite line saying the same. `useMessageTint` keeps a validated choice in `localStorage` and loads the engine on
  demand, so a neutral thread never loads it.

### Keyboard keys

A key is a chip: a fill (`surface-kbd`, 8% white or 6% black) with no border, 20px tall and at
least 20 wide, 4px of padding either side, radius 4, in Geist Mono 400 at 12/16. One chip per
key, 2px apart, so the keys of a shortcut read as one object. Text is `text-secondary` (7.47:1 or
better in dark, 6.50:1 in light, on the chip over every surface), and `text-primary` on a hover or
selected wash. ⌘ ⌥ ⌃ have no glyph in Geist, so they are Phosphor's Command, Option and Control,
Bold at 12px in the text colour (a mark inside the chip, which is 20px tall, `size-kbd`; the choice box's check and dash are the other 12px mark); "Esc" is the word; letters, ⇧ ↵ ⌫ ⇥ and the arrows stay in Geist
Mono.

**Keys in a row or a tooltip are plain** (DECISIONS 497, rule 1). In a popup row and in a tooltip a shortcut is the keys without the fill: Geist Mono
400 at `text-xs`, `space-0-5` apart, tertiary at rest and secondary on a lit row (by the keys, the pointer or an open submenu; 6.11:1 or better at rest,
7.23:1 or better on every plate); in a tooltip the tooltip's ink at `opacity-amount`. There is no tracking. ⌘ ⌥ ⌃ stay Phosphor's at 12 with or without
the fill. A key on its own (in text, a legend such as the command foot's, a trigger) stays a chip. `Kbd plain` draws the form; Menu, ContextMenu, a
Menubar's menus and the command rows use it. The bindings, `aria-keyshortcuts`, the words and the touch and hardware-key rule below are unchanged. In
forced colours plain keys have no edge, only the row's system ink.

Show a chip only for a real shortcut the app binds, at most one shortcut per row, at the row's end
in Menu and CommandMenu (plain there, above), in the CommandMenu footer and in tooltips; never on the primary fill (the
chip is 2.23:1 there). **An icon-only control's shortcut is in its tooltip** (`Tooltip shortcut`), never in chips beside it (the owner's pick for
the composer's Send, 29 Nov, Build C): the tooltip shows the control's name and the key, and writes `aria-keyshortcuts` on the control beside any
it already carries. `ActionShortcut`'s chips beside a control stay for a control with words (a form's "Save" with ⌘↵). The chip is `aria-hidden`. The item carries `aria-keyshortcuts` ("Meta+K")
and an `aria-describedby` that says it in words ("Command K"), so the name stays "Copy" and not
"Copy C".

On a touch device with no keyboard a shortcut chip has nothing to show, so it hides. A chip that
stands for a key the app binds (`data-shortcut`: Menu and CommandMenu rows, the CommandMenu footer,
tooltip shortcuts, a trigger's chip) and any words that only make sense beside one (`data-kbd-hint`:
a legend, the footer whole, its divider included) are `display: none` on `(hover: none) and
(pointer: coarse)` until a hardware key is pressed. The first Tab or Escape, or any key with
Command, Control or Alt held (never Shift alone, an arrow or "Unidentified"), sets
`<html data-keyboard="hardware">` and remembers it in `sessionStorage` for the tab. Nothing replaces
a hidden chip: the row keeps its word, and a trigger is [icon][word][chip] on a fine pointer and
[icon][word] on touch, at least 44px. A bare `Kbd` in running text is documentation and shows on
every device. The CommandMenu input carries `aria-describedby` for its footer only while the chips
show; `aria-keyshortcuts` always stays. A hybrid device shows chips after its first hardware key.

**One modifier across platforms.** **Status:** decided by the owner (DECISIONS 244: "we just need to add device detection and account for windows machines vs. macos (and I guess linux too lol)
wth the keybindings like this"; found by the first app's ⌘↵ chips in a form dialog's foot) and taken into Basalt without a vote; the implementation hasn't been reviewed. A shortcut is written once with `Mod`
(`"Mod+Enter"`, `"Mod K"`): the platform's modifier, **Command on Apple's systems** (macOS, and iPadOS or iOS with a keyboard) and **Control on Windows, Linux and ChromeOS**. `Kbd`,
`ActionShortcut`, `Menu` and `CommandMenu` rows, `Tooltip` and `useShortcuts` take it. The chips are ⌘ on Apple's systems and the word "Ctrl" elsewhere; beside `Mod`, Enter is ↵ on Apple's systems and "Enter"
elsewhere ("Mod+Enter" is ⌘↵ or Ctrl Enter). `aria-keyshortcuts` is `Meta+Enter` or `Control+Enter`, and the words a screen reader says are "Command" or "Control" ("Command Return", "Control Enter").
The rule is one exported function, `isApplePlatform()`, which reads `navigator.userAgentData.platform`,
else `navigator.platform`, else the user agent, and the key-event check that goes with it, `isModKey(event)`: the `Mod` key alone, with no stray Control or Meta. An app
binds with `pressedShortcut` (below) or `isModKey` and writes the same shortcut as `Mod`, so the hint and the binding cannot disagree; `CommandList`'s `bindShortcut` is bound this way (⌘K on Apple's systems, Ctrl K elsewhere, and
each is left alone on the other). `useApplePlatform()` is the same answer as a hook.

**A bound shortcut names this machine's keys; a key in text is drawn as written.** **Status:** decided by the council (micro-details m3, X2, DECISIONS 405 and 409; the owner handed X2 to the
council by name), replacing a sentence from the unreviewed implementation of DECISIONS 244 that `docs/status.md` held as "owner decision pending". A chip that stands for a key the app binds is
*bound*: `Kbd shortcut`, `ActionShortcut`, `Menu`, `CommandMenu` and `CommandList` rows, the command foot's legend, `Tooltip` shortcuts, `ShortcutList` and a toast's `action.keys`; in the HTML skill a
palette item's chips, the foot legends, a tooltip's keys and `data-kbd` without `data-doc`. A key named in running text is *prose*: a bare `Kbd` and the skill's `data-doc`. Prose is
drawn as written, in the order written: only `Mod` adapts, and Enter beside it (a manual's "press ⌥ on a Mac" stays true on a Windows machine). A bound shortcut keeps each key's identity and takes this
machine's form, in the chips, the spoken words and `aria-keyshortcuts` alike, all three from the same keys:

| Written | Chip on Apple's systems | Chip elsewhere | Spoken (Apple / elsewhere) | `aria-keyshortcuts` |
|---|---|---|---|---|
| `Mod` | ⌘ | `Ctrl` | Command / Control | `Meta` / `Control` |
| `⌃`, `Ctrl`, `Control` | ⌃ | `Ctrl` | Control / Control | `Control` |
| `⌥`, `Alt`, `Option`, `Opt` | ⌥ | `Alt` | Option / Alt | `Alt` |
| `⇧`, `Shift` | ⇧ | `Shift` | Shift / Shift | `Shift` |
| `⌘`, `Cmd`, `Command` | ⌘ | ⌘ | Command / Command | `Meta` |
| `↵`, `Enter`, `Return`, in a chord | ↵ | `Enter` | Return / Enter | `Enter` |
| `⌫`, `Backspace`, in a chord | ⌫ | `Backspace` | Delete / Backspace | `Backspace` |
| `⇥`, `Tab`, in a chord | ⇥ | `Tab` | Tab / Tab | `Tab` |
| `↵`, `⌫`, `⇥` or their words, alone | as written | as written | as the chord row | as the chord row |
| `Esc`, arrows, letters, digits, `F12`, `Space`, `Del` | as written | as written | as written | as written |

A chord is a shortcut that holds a modifier. Off Apple's systems a chord is words throughout (`Ctrl` `Shift` `Enter`); a key on its own keeps what was written, so the command foot's `↵ Run`, `↑↓ Move`
and `Esc Clear` draw the same pixels on every machine and the foot's width never depends on the platform. An explicit `⌘` stays ⌘ on every machine: it names the Meta key, and an app that wrote it may be
testing `metaKey`, so a shortcut meant for both platforms is written with `Mod`. The modifiers that lead a chord are drawn in the platform's order: ⌃ ⌥ ⇧ ⌘ on Apple's systems; a written ⌘, then Ctrl,
Alt, Shift elsewhere (`"Mod+Shift+P"` is ⇧⌘P on a Mac and Ctrl Shift P on Windows). Only the leading run is sorted; a sequence (`"g i"`) keeps its order. The chip itself is unchanged (a word chip takes
its natural width on one line), and off Apple's systems no Phosphor ⌃ or ⌥ is drawn. `ShortcutList` is bound and stays visible on touch (its rows carry no `data-shortcut`).

**Which key fires a shortcut** (K5, the same council decision). One algorithm in both codebases, given a key event and the whole table of shortcuts that could fire: (1) nothing matches a key
that is already handled (`defaultPrevented`), composing (see [Text entry](#text-entry)), `Dead`, `Unidentified` or `Process`, or typed with AltGraph; (2) Control, Command and Alt are exact (`Mod` is
Command with no Control on Apple's systems and Control with no Command elsewhere), and Shift is too when the key is a letter, a digit or a named key or the shortcut writes Shift (a punctuation
character written without Shift carries its own); (3) every shortcut in the table is tried by character first, a letter in either case; (4) only when none matched, a shortcut holding Mod, Control,
Command or Alt is tried by position: a letter by `event.code` when the character typed is outside ASCII (a Cyrillic, Greek, Hebrew or Arabic layout, or the character macOS's Option makes), a digit
by `event.code` when the character is not an ASCII letter or digit (AZERTY's unshifted number row); punctuation and named keys never match by position; (5) a bare single key (`useShortcuts`'s `j`, `G`,
`?`) matches by character only. A Latin layout always follows its keycaps (AZERTY's ⌘Q is Q, never ⌘A); a non-Latin layout gets the QWERTY position. A reader on a non-Latin layout has no single-key
shortcuts. React exports it as `pressedShortcut(event, shortcuts)`, which returns the shortcut pressed or nothing; give it every shortcut that could fire. On macOS, Option with E, U, I, N or the grave
key is a dead key and matches nothing: don't bind them with Option. Not verified: a physical non-QWERTY keyboard, a real input method, Windows.

A `Mod` chip is one form, the machine's, at its natural width: "Mod+Enter" on a Mac draws exactly like a hand-written "⌘↵". The platform is read at the first client render (it never changes, so
nothing subscribes to it): an app that renders on the client (`createRoot`) is right on its first frame. A server-rendered page has no machine to ask, so its server HTML and the hydrating render use one fixed
answer, Control, and its `Mod` chips settle once at hydration, with no mismatch warning; the chip's width can change then on a Mac (Ctrl is wider than ⌘), and a page without scripts keeps Control. More
bound chips settle at that moment (a written `Shift`, `Alt` or a chord's Enter); they sit at a row's end or beside a control, so only their own start edge moves. A prose string with no `Mod` is
untouched. A toast's `action.keys` takes `Mod` too ("Mod+Z" is `Meta+Z` or `Control+Z`). The HTML skill's `kbd` module takes the same `Mod` (`data-kbd="Mod Enter"`, the same sources in
the same order); its chips are drawn after load.

## Type

### Code syntax

`CodeBlock` uses Shiki's TextMate grammars, the same grammar format used by editors, with a
small Basalt theme. The interface stays monochrome; syntax is a functional exception confined
to code. Four hues, as in most editor themes: keywords and markup tags blue, strings green,
constants amber, functions, types and classes purple. Comments are tertiary grey; operators and
punctuation are secondary grey; identifiers stay in the text colour. Each hue has one
lightness and chroma per theme (dark L 0.80 C 0.09, light L 0.50 C 0.12), so no role shouts
and light mode is no louder than dark. The colours are separate from status and product
accents. Every syntax colour, including comments, meets 4.5:1 on every surface in both
themes and stays inside sRGB.

The source is the `color.syntax` group, generated into CSS, TypeScript and Swift.

**Diff lines** (DECISIONS 488). A `CodeBlock` given `diff` shows added and removed lines in the status hues, because there they are status. An added line is a
`code-line-added` band with the core plus at 16 in `status-success` in the gutter; a removed line is a `code-line-removed` band with the core minus in
`status-danger`. Band and sign always go together. The sign is the line's state for a reader who cannot tell the hues apart; it is named "Added" or
"Removed" for assistive technology and no word is drawn beside it (the plus and minus are a diff's signs, not status marks). `diff` reads a hunk's body,
not its headers: each line's first character is its marker (`+`, `-` or a space; any other first character, or an empty line, is unchanged and keeps every
character), the marker is never drawn, selected or copied, and the old side and the new side are coloured apart, so a removed comment opener never colours
the lines that stay. The block is described by one hidden sentence ("2 lines added, 1 line removed.").

**Highlighted lines.** `highlight` points a reader to lines with `code-line-highlight`, a neutral band, and the core chevron-right at 16 in secondary ink
in the gutter, named "Highlighted", with line numbers on or off. With numbers on, the line's number also lifts to primary ink. Lines are named by the numbers
a reader sees, counted from `startLine`; a number outside the block is ignored and a range is clipped to it. The block is described by one hidden sentence
("Lines 121 and 125 to 127 are highlighted.").

**The gutter.** A block with `diff` or `highlight` has one mark seat (16px plus `space-2`, `CodeLine`'s) on every line, after the numbers' column, so no
line's text moves when a line is marked. One seat, one band a row: a diff ignores `highlight`, and a block with `prompt` draws neither (the prompt has the
seat); each warns in development.

**The band** runs the block's whole width, through both inline paddings and across everything the block scrolls, drawn by the row's own box and never by a
shadow. It is square, never a bar, an edge or an outline. A wrapped line's band covers all its visual lines; its sign is on the first.

**Ink on a band.** Tertiary ink steps to secondary on a marked row: comments and the line number. Every syntax colour, primary and secondary ink are 4.5:1
on each band and each sign is 3:1, in both themes and under more contrast; the contrast tests and the palette verifier read every band (the lowest text pair
is the light string colour on the highlight band, 4.67:1; the lowest sign the light success plus on the added band, 3.94:1). The bands are opaque, one value
a theme, the same on levels 1 to 3, and not palette hooks: a palette never sets them, and its effective inks and statuses are proved on them. A band has no
floor against its well, because every state has a shape.

| Token | Dark | Light |
|---|---|---|
| `code-line-added` | `oklch(0.299 0.064 148)` #13361A | `oklch(0.946 0.060 148)` #D3F9D7 |
| `code-line-removed` | `oklch(0.299 0.070 22.2)` #4B1D1D | `oklch(0.940 0.030 25.3)` #FFE4E1 |
| `code-line-highlight` | `oklch(0.289 0 0)` #2B2B2B | `oklch(0.934 0 0)` #E9E9E9 |

**Numbers.** A diff's numbers follow the new side, counted from `startLine`; a removed line has an empty number seat. Two number columns are not drawn.

**Where the hues may be.** The band hues and the coloured signs appear only on a `CodeBlock`'s diff rows: not on a table row, a list, a file tree, a log or
a count ("+18 −4" in a trace stays monochrome). A removed line is not danger: "danger is text plus a hairline, never a red fill" governs controls, callouts
and messages and is unchanged. The syntax colours stay syntax.

**Forced colours:** no band is drawn; the three glyphs are `CanvasText` and the code is system text. **Print:** bands and glyphs print
(`print-color-adjust: exact`); where a printer drops backgrounds the glyphs remain. Nothing here moves, so reduced motion changes nothing.

**Copy.** An ordinary block copies its source exactly, as before. A diff's button is "Copy updated code" and copies the new side: every unchanged and added
line, its marker removed, with its own line ending (CRLF, indentation, empty lines and a final newline kept as written). A diff with no new side (a deletion
only) has no Copy button: a button that copies nothing and then says it copied is false.

Pass the language explicitly; a title is a display label, not a language detector. Twelve
grammars ship with the package: shell, CSS, HTML, JavaScript, JSON, JSX, Python, SQL, Swift,
TSX, TypeScript and YAML, including their common aliases. Plain text, unsupported languages
and logs over 100,000 UTF-16 code units stay plain. Each grammar is its own chunk in the app's
bundle, loaded the first time a block in that language renders; nothing comes from a CDN.
Until then the code shows as plain text, and colour arrives without moving the layout. An app
that wants highlighted HTML from the server awaits `preloadCodeLanguages([...])` before
rendering. CSS variables switch colours with the theme.
Source is rendered as React text, with its whitespace preserved; copying an ordinary block always uses the
original source (a diff's Copy takes its new side, above). Comments stay upright, by choice.

### Language marks

Decided by the council (DECISIONS 488) with the owner's answers (DECISIONS 490: Go and Swift the name alone, Python the PSF's own file, marks on by
default, JSON and YAML kept; DECISIONS 503: a shell block takes a terminal glyph). Approved by the owner (DECISIONS 503). Neon reviewed the code; it had no red team.

A titled `CodeBlock` shows its language's mark before the title: 16px (`size-icon-sm`), centred on the title's line, `space-2` before the words, never
shrinking. The mark is the language's own, in its own colours, in a form for dark grounds and a form for light. It is the only colour in a code block's head.

**What it identifies.** The mark comes from the `language` the author passed, or from `mark`, and never from the title: a title is any words. TSX and JSX
take TypeScript's and JavaScript's mark; a framework's mark is named (`mark="react"`). A shell block (`bash`, `sh`, `zsh`, `shell`, `shellscript`)
takes no brand's mark: it takes a terminal glyph, Phosphor Bold's TerminalWindow at 16 in secondary ink, in the same seat (DECISIONS 503). It is Basalt's
own icon, not a third-party mark, so it needs no manifest entry and no palette verdict, and it follows every other rule here: from the language, never the
title; none in forced colours; printed. A block with a `prompt` is a command line, not a file, and takes none unless it names one; a `Terminal` never takes one. A language outside the set shows its title alone, never a stand-in glyph. `mark={false}` draws none.

**Words say it too.** The mark is hidden from assistive technology and the block's region is named with the language in words ("deploy.ts, TypeScript
code"), so the mark never carries a fact alone. It is not a control or a status: it does not change on hover, press, copy or any state, and a failed, stale
or deprecated block is said in words.

**Where it may be.** In a titled code block's head and nowhere else: not a tab, a file tree, a menu, a badge, a chip, a list row or a `Terminal`. Another
place is a design question of its own. A mark is never the accent, a status or a syntax colour, and no syntax colour takes a mark's hue.

**The set.** A mark is in Basalt's set only if its manifest entry clears it: the drawing's own source and licence, the owner's terms, and the sentence that
permits each change (DECISIONS 488). Each form is the owner's file. A form is changed for a theme only where the drawing's licence allows it, and then by one
of: one fill swapped for white or black; the brand's hue with only its OKLCH lightness moved (to 3.2:1); a 1px inside edge on a tile, in the tile's hue at
3.2:1; or a colouring the brand itself publishes. Where the terms forbid a change the file is shown as it is. Every ink of every form is 3:1 on levels 1 to
3 in both themes, on unrounded values; an unchangeable file's ink under 3:1 is a recorded exception the test names (Python's on light: the light end of its
blue, its yellow and the file's own shadow; and the shadow in dark), and a form with no ink at 3:1 on some well is not in the set. Nothing is drawn behind a
mark: no tile, plate or edge of ours, except the inside edge above. A language mark may hold its own lettering (the letters are the mark); a diagram's
service marks keep their rule.

The set is TypeScript, JavaScript, Python, Rust, CSS, HTML, JSON, YAML, Markdown and React (`LanguageMarkId`); JSON's and YAML's are unofficial drawings
with no terms from an owner, kept on the precedent of DECISIONS 297. Go and Swift are the title alone (DECISIONS 490). Bash's drawing is the FSF's under
the Free Art License, whose guide asks that its colours not be changed, so its mark did not clear; shell blocks take the terminal glyph instead (`shell`). `marks/manifest.json` records
each entry's file, hash, licence, terms and changes, and `THIRD-PARTY-MARKS.md` carries each owner, licence, change and notice (the MIT notices for
JavaScript and React, the CC BY credits for Rust and HTML5).

**Modes.** More contrast changes nothing. In forced colours the mark, and the shell's glyph, is not drawn and holds no seat. In print it prints in the light form
(`print-color-adjust: exact`, with the `-webkit-` form). Under a palette that sets its own surfaces, a mark whose forms are not 3:1 on that palette's wells
is not drawn there, in either theme; it is never greyed or recoloured. The palette's block writes one property a mark (`--basalt-palette-lang-<id>`); a
palette written before the marks has none and draws no mark until it is emitted again. Python's exception is Basalt's own grounds only: under a palette with
its own light wells it is not drawn.

**Loading.** Each mark is one module (`@srasyndicate/basalt/marks/lang-<id>`), outside the index, loaded on demand and apart from the grammar (a Rust block
with no grammar has Rust's mark). The 16px seat and its gap are in the first frame, on the server and through hydration; the mark paints into the seat when
it arrives, in place, with no fade, and a mark that fails to load leaves its seat. No mark means no seat. `preloadCodeLanguages([...])` also loads each
language's default mark, and `preloadLanguageMarks([...])` loads named ones, so a server render draws them. The HTML skill writes into a page only the
marks it names. The owner may remove any.

### Interface type

Geist Sans and Geist Mono (SIL OFL 1.1), variable fonts, at three weights: 400, 500, 600. A `b` or `strong` inside a Basalt part (`Text`, `Prose`, a callout, the header and the rest that hold an app's words) is 600, as the HTML skill's core draws it (DECISIONS 167).
In-between weights such as 510 or 590 were considered: SwiftUI and Compose map only whole
steps, so they'd render differently on native.

| Token | Size / line | Tracking | Use |
|---|---|---|---|
| `text-7xl` | 96 / 96 | −0.045em | The hero, from 1024 |
| `text-6xl` | 72 / 76 | −0.04em | Display from 1024; the hero from 720 to 1023 |
| `text-5xl` | 56 / 60 | −0.035em | The display role from 720 to 1023, and the most a display headline takes in a column narrower than 7 of 12 |
| `text-4xl` | 40 / 44 | −0.03em | A large title in an app; not a site's hero (that is the hero role) |
| `text-3xl` | 30 / 36 | −0.025em | Page title |
| `text-2xl` | 24 / 30 | −0.02em | Section |
| `text-xl` | 20 / 28 | −0.015em | The lead from 720 |
| `text-lg` | 18 / 26 | −0.01em | The lead under 720, and an app's lead |
| `text-md` | 16 / 24 | −0.005em | Body in docs and marketing; a card's title, at 500 |
| `text-base` | 14 / 20 | 0 | Body and controls in apps; the rows of every popup (13 / 18 in compact); a card's description, and a field's label in a card, at 500 |
| `text-sm` | 13 / 18 | 0 | Tables, sidebars, and popup rows in compact density |
| `text-xs` | 12 / 16 | 0.01em | Labels, captions, a field's helper text |

Tabular figures for tables, stats, description values, badges and counts, timers, timestamps (`time`), meters and charts, and opt-in
`Text tabular` (`.num` in the HTML skill) for amounts; proportional figures in running sentences (micro-details m2, DECISIONS 419). Tabular
figures stop equal-length numbers from jittering ("11" to "88"); a change in digit count ("9" to "10") still widens the box unless its
seat holds the widest form (`Reserve`'s `widest`, a `Table` column's width). Set with `font-variant-numeric`, never
`font-feature-settings`, which replaces an element's whole feature list. Mono for identifiers, code and keys, and **every rule that sets
the mono family also sets `font-variant-ligatures: none`**: code reads character by character, in a fallback mono or an app's own font
too (Geist Mono ships no ligatures today).

**How words wrap** (m2). A heading is balanced (`text-wrap: balance`: a `Heading`, an app section's, a card's, a dialog's and an empty
state's title, a popover's, a prose page's `h1` to `h4`, and in the skill a dialog's, a popover's and a callout's title); a paragraph is pretty
(`text-wrap: pretty`: a `p` `Text` that is not cut, mono or display, a prose page's and `RichText`'s paragraphs and items, and the
descriptions of a card, a dialog, an empty state, a callout and a popover). Unchanged: `RichText`'s headings (an app's own markdown, 14/20),
`h5` and `h6`, mono text, table cells, spans and divs. The shorthand `text-wrap`, never the `text-wrap-style` longhand (above the
browser floor). **The clamp guard:** `text-wrap` inherits, and on the floor's Chrome `white-space` is a shorthand that sets the same
wrap mode, so a cut text's base rule sets `text-wrap: wrap` and the one-line rule's `white-space: nowrap` comes after it at the same
specificity: no clamp takes a balance or a pretty from its parent, and a one-line cut stays one line. **Quotes hang:** a block quote's
opening mark hangs into the quote's own start padding (`hanging-punctuation: first` on `RichText`'s and the skill's `blockquote` and on
`StreamQuote`'s words; Safari, and flush elsewhere, as before). Never on a paragraph, which has no padding to hang into, and never
`last` (Basalt never justifies).

**Smoothing** is grayscale (`antialiased`) in dark and the system's own (`auto`) in light, on macOS only: in dark the system's makes 400
read close to 500 and runs 500 into 600, and in light grayscale thins 12 and 13px secondary ink. It is set by the opt-in page base
(`base.css`, three rules by theme, a nested theme following its own) and the HTML skill's core, never by a component, so a component
import never repaints a page Basalt does not own and a control matches the text beside it. No colour or contrast value changes, and
there is no print rule.

**Cut text** (`Text lines`, cimip-gaps-3 T3). `lines={1}` is one line with an ellipsis; `lines={n}` a clamp of n lines whose height is
capped at n of the reader's own lines (`1lh`, in the clamp's own rule), so a user's line height (WCAG 1.4.12) shows whole lines and
no part of the next. **Cut text can always be read** (`peek`, default true): while it is cut its whole text opens over it on the
level-3 plate (the rim, `shadow-overlay`, radius 8, its first line on the pixel the text starts on, at most the wider of the text and
`size-popover-max`, inside the viewport), on hover after 600ms (at once within 400ms of another), at once on keyboard focus, and on a
500ms touch and hold; Esc closes it without moving focus, the pointer can move onto it, it stays until hover and focus have both left
(WCAG 1.4.13), and it is `aria-hidden`. Outside a control the cut text is a focus stop of its own (the control ring at +2, radius 6 for
one line and 8 for a clamp, after Esc); each is one tab stop, so in a long list of static lines wrap instead of cutting. **Inside a
control** (the nearest ancestor that is a link, a button, a `summary`, a `label` or carries a widget role; never a bare `tabindex`) the
control is the stop: the plate opens from the control's hover and keyboard focus, Esc leaves focus on it and presses nothing, and a
press on the plate is a press on the control. Without hover there is no plate inside a control, and a long press stays the browser's:
the clamp lifts and the text is whole at rest, as a listbox's options are on touch. A control's own label is written to fit; `lines`
inside a control is for data (a file name, a title), and `peek={false}` there only when pressing the control shows the whole text (an
excerpt on a card that links to its article). Inside a listbox option, an open-list row or a popup's row (a Menu's row, a Select's or a Combobox's option, a
command row, a checklist or mention row) `lines` only cuts: those read their own rows (micro-details m4, G4).
A `title` or a `Tooltip` is never the way to read it. `Text` without `lines` runs no hook and loads nothing.

`text-6xl` and `text-7xl` are px, as the ten steps before them are, and the ten do not change; whether the whole scale moves to rem
so a reader's text-size setting reaches the type is a round of its own (the council split 2 to 1, and sol would have rem for every
new display value). Under the type the sans family is `Geist, "Geist Fallback", ui-sans-serif, system-ui, sans-serif`:

- **Geist Fallback** is a local face that stands in for Geist until it arrives, so the swap moves a page as little as it can.
  `fonts.css` keeps `font-display: swap` and adds one face per weight (400, 500 and 600), each from the local Arial (the 600 from Arial
  Bold), because Arial has a regular and a bold and Geist's three weights differ in width. Each has the `size-adjust` that is Geist's width
  over that Arial's, measured on the Geist file Basalt ships (102.4%, 104.7% and 99.5%, on 3,100 characters of English), and an
  `ascent-override` and `descent-override` that are Geist's own ascent (1.005em) and descent (0.295em) divided by it, with the line gap 0, so
  a baseline sits where Geist's will. Line heights are explicit in every step, so the swap never changes a line box's height.
- **It reduces the shift and does not promise the same wrap at every width.** A line within a percent of Geist's width can still break
  elsewhere: at 376 and 380 wide the sample hero is two lines in Geist and three in the fallback. Where Arial is not installed
  (a `local()` face matches a font's own name, not a system's alias for it) the next family answers. Apps preload the one Geist file,
  `@srasyndicate/basalt/fonts/Geist-Variable.woff2` (`<link rel="preload" as="font" type="font/woff2" crossorigin>`); it covers all three
  weights. The preload's `href` is the URL the stylesheet asks for: the same file through the same bundler, so a hashed name matches. Geist
  Mono is not preloaded; it loads when mono text first draws. Serve the files `immutable` with a year's `max-age` only from a versioned or
  hashed URL. The HTML skill inlines Geist, so its pages show the fallback only if the font fails.

### Display type

A page's large headlines and its lead (the council voted DECISIONS 137; the owner approved it in DECISIONS 139).

**Status:** decided by the council and approved by the owner (DECISIONS 137 and 139); the implementation has not been reviewed.

Two roles, hero and display, set a page's large headlines. Each is one name with three sizes, and it takes the one for the band the window
is in. A role steps at the breakpoints, on the viewport, and never with the window's width: no `clamp`, no viewport or container units in
type. `Heading size` takes `"6xl"`, `"7xl"`, `"hero"` and `"display"`; the roles are for headings, and `Text size` takes the fixed steps.

| Role | 1024 and up | 720 to 1023 | Under 720 |
|---|---|---|---|
| Hero | `text-7xl` 96 / 96, −0.045em | `text-6xl` 72 / 76, −0.04em | `text-hero-narrow` 44 / 48, −0.03em |
| Display | `text-6xl` 72 / 76, −0.04em | `text-5xl` 56 / 60, −0.035em | `text-display-narrow` 36 / 40, −0.025em |
| Lead | `text-xl` 20 / 28 | `text-xl` 20 / 28 | `text-lg` 18 / 26 |

- **The hero** is a page's one `h1` when its first screen is type. A first screen that shares the window with art or a figure sets its
  `h1` at display. One hero per page. **Display** is a section's headline on a page set at display size, and an inner page's `h1`.
- **All display type** is 600 in primary ink, `text-wrap: balance`, at most `size-display-measure` (13em, about 28 characters of Geist at
  600) wide, in the full row or a span of seven columns or more; anything narrower takes `text-5xl` at most.
- **Breaks:** never a `<br>`. A break that is right at 1440 is wrong at 390. Two sentences meant as two lines are two block spans
  (`.basalt-text-line`), each balanced on its own.
- **The phone size is a row width.** The narrow sizes are for the 288px row at 320 (WCAG 1.4.10): at 44px and −0.03em most words fit it
  (Geist 600 sets "Responsibility" in 279px), and a word that does not fit breaks. `overflow-wrap: break-word` is the net, never the plan:
  a headline that needs it has a word too long for its size, and a page's own check lists the words it broke, since an overflow check
  cannot see them. Docs and examples show the roles on a phone and never a fixed `6xl` or `7xl` there: a fixed 96px breaks "Plain" at
  320 under text spacing.
- **Line height 1.0 at 96.** Geist's accented capitals are 0.952em tall and its descenders 0.162em: at 96/96 only an accented capital over
  a descender can touch, as in any display setting near 1. Lines under 1 were not adopted.
- **The lead** is the paragraph under a display headline: weight 400, secondary ink, `size-prose-width` on the row's start edge,
  `text-wrap: pretty`, `space-6` under the headline (`space-4` under 720), with the actions `space-8` below it (`space-6`). The part is
  `Lead`. The HTML skill's `.lead` (16/24, under a report's `h1`) stays as it is; its `.text-lead` is this one.
- **Why steps:** a viewport term takes back part of a reader's zoom, wraps a headline differently at every width, and has no equivalent
  on native. Steps keep one stated size, three shapes to review, and the same values in Swift. At 200% page zoom the window moves down a
  band: a 1440 window's hero is 72 CSS px, 144 device px.
- **On Apple platforms** a role takes its large values in a regular width and its narrow values in a compact one, scaled with Dynamic Type
  relative to `.largeTitle`; `size-display-measure` is generated as a number of ems (13).
- A site's own display weight and case (the personal site's 300, Castle's 800 capitals) and its own grid are the site's and not Basalt's.

## Space, size, radius

- **Space:** a 4px base, with Tailwind-compatible names (`space-4` is 16px), plus the half
  steps 0.5, 1.5, 2.5 and 3.5 (2, 6, 10 and 14px) for control padding and optical spacing, and `space-32` (128px), the large section gap. There is no step above it: a larger length is a size with a role (a label column is `size-description-label`, 160), not a gap.
- **Component sizes are tokens too:** the tab underline (2), tracks (4), dots (6), choice boxes,
  the switch, kbd and badge heights, table rows, and the widths of dialogs, sheets, toasts,
  popovers, tooltips and the command menu, all under `size-*`. Component CSS has no raw
  lengths; Stylelint enforces it. Where a raw value is right (a breakpoint in a container query, which cannot read a token; a size that follows the window or
  the text, in a viewport or font-relative unit; the screen-reader clip) it carries a lint exception on the line before, with its reason.
- **Controls:** 24, 28, 32, 36 and 40px tall, and from DECISIONS 154 44, 48, 52 and 56 (`size-control-2xl` to `-5xl`; 64, `-6xl`, is the least height of a
  two-line button); 32 is the app default, and
  `data-density="compact"` moves controls down one step (24px is the floor; 56 to 52, 52 to 48, 48 to 44, 44 to 40) and uses 13px
  control text. Set it on `<html>` so portalled menus inherit it; a nested
  `data-density="default"` restores regular sizes. A popup row (Menu, ContextMenu, a Menubar's menus, Select, Combobox, and the command menu and
  list: one popup row, DECISIONS 497) is a 32px plate (`size-menu-row`, which is `size-control-md`) in a 36px hit area, radius 8, its text and glyph
  `space-2` from the plate's edge and `space-2` apart; compact steps the plate to 28; on touch a hit area is at least 44px, and a combobox's text entry is 16px. All shared control targets stay at least 44px on
  touch, and in any window under 720 whatever the pointer (the phone's layout is the touch layout: a phone-width window with a mouse draws the same 44px
  controls, rows and link boxes; text entry alone stays 16px only on a coarse pointer, since it is there to stop iOS zooming), regardless of density, except a chart's day, which is reached by drag and by the keys (a press lands on the nearest day, the keys reach every day, and "View as table" holds every value, so the day is not a target of its own); the phase lane's marks keep 44px. A notification entry is at least 44 tall on touch, its line centred (a one-line entry is 40 otherwise
  and its plate stays 40; a two-line entry is 58 already). A `Link` on a line of its own has a 44px hit box on touch with no change
  to layout and no change to its look (its block margin takes back what the box adds, the underline stays and no wash is drawn); a link in a
  sentence (a paragraph, a list item, prose, a hint, an error, a callout's text) keeps its line, as WCAG 2.5.8 allows, because a taller
  box would lie over the lines above and below it, and no two targets overlap. Links stacked one per line keep their lines too: each link's words
  are a label painted over every neighbour's box, so a box only takes room that no words are in and a tap on a link's own words is always that link's
  (the same for a link in a description value and a `TextButton`). The HTML skill's bare anchors have no label to raise: links stacked in a
  column (`.stack`) each give up the side of their box that meets a neighbour, so their boxes meet and never overlap; a row of links keeps whole boxes. Status of the width rule and the stacked links: decided on the no-council path
  (DECISIONS 265, batch B5); not yet reviewed. **Status:** decided by the council (DECISIONS 138) and
  approved by the owner (DECISIONS 139); the implementation has not been reviewed. Choice labels provide their target without enlarging the
  glyph; a standalone choice must be placed inside a target of at least that size by its
  consumer. Text entry is 16px on touch to avoid iOS focus zoom.
- **Radius by role,** by the size a box is drawn at (so a 32px control drawn at 44 on touch is 8, and a `NumberField`
  group drawn at 40 is 8): 2 (a coverage strip's cells, `radius-2xs`, and a joined corner of a message bubble), 4 (badges, checkboxes), 6 (controls up to 32px, inputs included), 8 (controls 36px and up, code
  blocks and callouts), 12 (cards, menus, dialogs, message bubbles), 16 (bottom sheets, and the narrow menu's bottom corners; full-height
  side sheets are square), full (whatever is a circle or a capsule by meaning: avatars, dots, the navigation hover pill, the
  switch, the radio, the slider's track and thumb, progress, meter, the tab bar's circle, and the bottom sheet's grabber). A nested radius is the outer
  radius minus the padding: a segmented control on touch is a track of 8 holding 44px segments of 6. A joined inner corner is 0 (a `ButtonGroup`'s members, between two members; DECISIONS 498). Under a palette a Button's and a field's
  two steps are the palette's (and a Button may be `full`); see [Palettes](#palettes). 8 also takes a diagram's node and
  table card; 12 a diagram's group; full a flowchart's start or end (DECISIONS 281). **An app tile is a superellipse of exponent 5 at every size and takes no radius** (DECISIONS 162, vote 6; the shape is drawn by the tile's clip, and its hairline follows it). Status: decided by the council and approved by the owner (DECISIONS 138 and 139; the tile, DECISIONS 162); the implementation hasn't been reviewed.
- **Heads over bodies** (spacing round 1). A dialog's first block sits `space-4` under its title, or under its description when it has one (the
  ordinary dialog; title to description stays `space-2` and to the actions `space-6`; the form dialog, the alert dialog and the search dialog keep their own). A
  popover's title is 14/20; a title over anything but its description is `space-2` above it, and a description over what follows (a control, a link, a line)
  `space-3`, title to description staying `space-1` (CountNames' divided head, a stage's popover and the explainers keep their own rhythm). A card header that ends
  the card or sits on its footer keeps the card's `space-5` below it (see [Cards](#cards-the-inset-the-head-the-foot-and-a-form)). A code block's head is 36 on a fine pointer and 44 on touch or under 720, the
  divider included, its Copy hung into the band's block padding, in React and the skill.

### Cards: the inset, the head, the foot and a form

Take A′, item 2 (the a2 council: Neon drafted, Astra checked, Fable decided, revised after both final positions). **Status:** decided by the council; the owner's
approval is the PR that builds it; the implementation has not been reviewed.

- **The inset is `space-5` (20)** on `CardHeader`, `CardContent` and `CardFooter`, at every density and width, through one private property. Its readers follow
  it: a flat table's inset is the card's, framed art's corner is the card's 12 less its 20 (square), and an icon-only link row and a composer hang into the
  card's 20. The HTML skill's `.card` and `.panel-pad` are 20 (`.lg` 24 from 720), a `.panel-head` 20 at its sides; SwiftUI's `BasaltCard` pads `space-5`.
- **`CardTitle` is 16/24 at 500** (`text-md`, with `text-md-tracking`, as every other `text-md` title carries), balanced. **`CardDescription` is 14/20**
  (`text-base`) in secondary ink, `space-1` under the title. A chart's or a diagram's figure title stays 14/20 at 600; `ChoiceCard` and `LinkCard` keep their own titles.
- **The parts own the room between them** (Astra's fourth review). In a `Card` each part is 20 from the next, whatever they are (a head over a body, a body
  over the foot, a head over the foot), and the first and last are 20 from the rim: block margins of the inset that collapse, so an element that draws no
  box (a hidden input, `display: none`, `[hidden]`, a template) adds nothing and a `display: contents` wrapper passes its parts through. Each part keeps
  what it holds inside it (its own formatting context). A `Card` is block flow for this; one an app makes a flex or grid container takes the margins side by
  side. **Supported compositions with a `Form`:** a `Form` that is the card's child holding its parts (header, content, foot), which is block flow too, so its
  parts are 20 apart and an app's gap on it has nothing to add; a `Form` inside `CardContent` holding `Field`s, which keeps its own gap (`space-4`, or the
  app's). A `Field` straight in a card's child `Form` is `space-4` from a `Field` and 20 from a part (the larger wins). Card parts outside a `Card` keep their
  former geometry (`space-4`, the foot `space-3` and ruled), so nothing outside a card moves.
- **The foot is the card's actions row:** end-aligned, `space-2` between its buttons, the inset at its sides and under it, and it draws no rule, as a dialog's actions row
  has none. `CardFooter divided` restores the rule for a foot that is a section of its own (a note, a count), with `space-3` above and below. The rule goes by
  what the foot is, never by whether a `form` element is present.
- **The head.** `CardHeader divided` draws the rule under the head: a ruled head is a band, and its words take the card's 20 on all four sides, so a
  description has 20 under its last line. `CardHeader action` puts one control at the head's end, `space-3` from the words: the
  words wrap and the control never shrinks. **The head's action is a ghost icon on the title's line** (the owner's change on PR 2): an `IconButton`, ghost
  unless the app names a variant, with no border or fill at rest, its glyph secondary, and ghost's own hover and press unchanged (the glyph lifts to primary over the hover wash), centred on the title's first line and hung by
  `edge="end"` into the head's padding so its glyph's end edge is the card's inset (its 32, 44 on touch, and its +2 ring kept). An icon-only Button never shrinks anywhere (`flex: none`), in React and the skill.
- **A form in a card is one step up.** Where the app names no size, a control inside a `Field` or a `Form` in a card, and a button in `CardFooter` (its
  buttons alone: another control in a foot keeps its size), is `lg` (36, radius 8), and a field's label is 14/20 at 500. It covers Button, IconButton, Input, Select, Combobox, NumberField, MultiSelect (its chips and its
  trigger), FileInput (its Clear keeps `xs`), a SearchField in a `Field` (over a list, in no `Field`, it keeps its size), a Textarea's corner, and a segmented control (32px segments in a 36px track). A `FormGrid` in a card is 36 throughout, in columns and stacked. An explicit size wins;
  compact density steps it to 32 and 6; touch stays 44 with 16px entry. The context changes which size a control takes, never what `lg` is. A toolbar, a
  table action or a filter in a card that is not in a `Field` or a `Form` keeps its own size. **A `Composer` resets it, and the card context with it:** everything
  inside a `Composer` takes the size it takes outside a card (Send at `md`, the app's actions as written, a `Field` among them), wherever the composer sits.
  In the skill, a `.field` or a `form` in a `.card` steps its controls without `data-size` (chips, a `.file-field` and a `.segment` too, each
  keeping its own `data-size`) and its label up the same way, and never what leaves the flow (a `.float`, a native popover or dialog opened from it). A
  `role="search"` form is never a card form, in React (a `Form role="search"`, a `SearchField`'s own form) or the skill. The skill decides by position as
  React's context does: a `.card` inside a `.float`, a popover or a dialog makes its own card form again, and a card inside a card's form is still in that form,
  at the nearest boundary the stylesheet can see (a popover inside a custom element's shadow root is not one; mark its host). React's context crosses an
  app's own portal, so an unsized control portalled straight out of a card's `Form` keeps `lg`; Basalt's modals and popups clear it.
  The two named additions (FileInput and SearchField, and the skill's `.panel-head` at 20 on every panel) are the decider's answers on PR 2, ruled alone.
- **Position is a context.** `Card` gives what it holds the card context, as it gives its level; a modal or a popup resets it wherever it resets the level, so
  a dialog or a menu opened from a card holds no card form.

## Geometry and placement

Where things sit relative to each other: the composition scale, density, the still table's column types, wrapping rows, shared edges, label and
value, and the order of a review page. **Status:** decided by the council (DECISIONS 511, objections answered in 512) and approved by the owner with
his three answers, capped, side by side and closed (DECISIONS 513, 514). The HTML skill and the review hub build it (geometry PR 2: the wrap table,
`<col data-type>`, `.table-group`, `.pair`, a status as a `dlist` label, and the hub's order); React has not yet, and `checkGeometry` is written beside them
and runs once tests resume. The implementation has not been reviewed.

### The composition scale

| Relation | Value | Owner |
|---|---|---|
| **Atom:** a mark and its own word inside one component | The component's shipped value (`space-1-5` in Badge, Button and a status; `space-0-5` in a two-line lockup), never used between components | The component |
| **Pair:** two things read as one fact, side by side (title and badge, link and status, label and control, badge and badge) | `space-2` (8), a `gap` on the parent; never a space character, never a margin on the child. Words share a baseline; a box centres on the line | The parent (`Cluster`, `BadgePair`, the skill's `.pair`, the hub's generator) |
| **Track:** pairs in rows whose second members line up | A fixed label column, then a grid gap of exactly `space-4` (16); the column sets the value's start, so a short label's end may sit more than 16 from its value | The list's grid |
| **Group:** blocks about one topic | `space-4` (16); a card's parts keep their 20 | The stack (`Stack`, `Form`, `.stack`) |
| **Sub-section** | `space-8` (32), as nested app sections ship | `AppSections` |
| **Section** | `space-12` (48), `space-8` (32) under 720, on app and review pages; site pages keep `--basalt-section-gap` | `AppSections`, `.section`, `PageSections` |

A component sets no outer margin for composition. Margins that ship for another reason stay: a `Link`'s hit-box margin, a card part's collapsed 20,
`FilterToolbar`'s 20.

### Density

- **Density is per region and changes block size only** (`data-density`, `data-row-density` on the region's root). Rows are at least 40, 32 compact
  and 44 comfortable; in a wrap table a cell's block padding is `(row − 18) / 2`, 11, 7 and 13 (other tables keep their shipped padding). Controls step down one in compact, with their shipped 13/18 text and 12/16
  descriptions. There is no comfortable step for controls, and a popup opened from a compact region keeps the page's density.
- **What never changes with density:** atom, pair, track and group gaps; insets; start edges; column widths; section gaps; body, table and label type. A
  control's own box and text do change (a compact icon button is 28, not 32), so what follows it in a row starts earlier while the gap stays 8.
- **Touch and narrow windows beat density:** on a coarse pointer at any width, and in any window under 720 whatever the pointer, rows and targets are at
  least 44, under the target rules in [Space, size, radius](#space-size-radius) and their named exceptions.
- **A toolbar and the table under it** are set to the same step by the author. Nothing couples them automatically.

### Table column types and the one remainder

Every data table is fixed layout from a `colgroup`, and every column has a type (React `columns[].type`, the skill's `<col data-type>`, the hub's
`columns: [{ head, type }]`). Exactly one visible column has no width and takes the rest: the text column while it shows, else the name. When the reader
hides the text column (the Columns menu), the pinned name takes the rest and every other column keeps its width; restored, the text column takes the
rest back.

| Type | Width | Align | Lines |
|---|---|---|---|
| `select` | 32 on a fine pointer from 720; 44 on touch and in any window under 720 | centre | none |
| `name` (the row header, pinned at 390) | `size-description-label` (160); the remainder when the table has no text column | start | one, cut with the plate |
| `number` | `size-column-number` (112) | end, tabular | one |
| `status`, `date`, `time` | `size-column-fixed` (128) | start | one, never cut |
| `text` | the remainder while it shows, never under `size-select-min` (160), never a fixed width | start | wraps; the only column that does, unless the name carries its detail line (`TableCall`) instead |
| `action` (header words hidden) | One icon button: the 56 seat (`size-control-5xl`) with no cell inset, its button centred (28 in 56, 44 on touch), as `.basalt-row-actions` ships. A text button or several controls: their rendered width under WCAG 1.4.12 plus both cell insets, end-aligned | see width | one |

- **A width is a default; the fit is the law.** A fixed column holds its longest form and its header label under WCAG 1.4.12 spacing, inside both cell
  insets (the 56 seat has none), with the 16px sort seat and its `space-1` gap when it sorts. It widens in whole `space-4` steps until it does.
- **The pinned column is the row's identity,** never a rank or a step number.
- **A table with no text column is capped** (the owner's answer 1, DECISIONS 513). The name is still the remainder, but the table is at most its fixed
  columns plus `size-list-width` (320) for the name, on the start edge, so the numbers sit next to their names. Two such tables may sit side by side from
  1024 when both fit the row; otherwise they stack. The cap goes by the columns a table declares: a table that declares a text column keeps the full row
  when the reader hides it.
- **A table group** (`TableGroup`, `.table-group`; the parent owns it). Every table in a group is one width, under one cap: the largest among its tables,
  never wider than its container. Tables with the same ordered column types after the name share each slot's width, so every edge lines up. Tables whose
  types differ share the width and the name's start only, unless the parent names the slots they share.

**In React** (geometry PR 3): `Table columns` takes `{ type }` per column and writes each default width into the `colgroup`; a width given on a typed
column is its fit (whole `space-4` steps), and a `text` column never takes one. The remainder is settled first (the visible text column, else the name,
whatever width either was given), so there is always exactly one. A typed table's `minWidth` defaults to its declared fixed columns plus `size-select-min`
(160), whatever the reader has hidden, so the name is never crushed at 390 and a hidden column's width goes to the remainder. The frame is a border box;
the cap is written on the `TableContainer` (`data-capped`) from its own `Table`'s columns, on the server too, never on a flat one. `shownColumns` keeps a
hidden column in the list as `hidden`, so the table still declares it, and the Columns menu offers every typed fixed column. `TableGroup` shares widths
by type order, and by `slot` across unlike tables; a named slot lines up by both edges only when the columns after it match, and development says when
they do not. A server render draws each table at its own cap and widths (the group's, for tables of one schema at their defaults); a widened slot or an
unlike schema arrives at hydration. A cell still says it is a number with `numeric` (it also seats the header's sort arrow); development warns when a
`number` column's cell does not. `DescriptionItem status` draws the status label.

### Multi-line rows

- **One column wraps:** the text column, or the name carrying its detail line (`TableCall`), never both.
- **A wrap table** is a typed table with a wrap column, or the skill's untyped plain table, where every cell can wrap. In one, every body cell (a `TableCall`
  cell and a flat table's cells included) is padded `(row − 18) / 2` above and below (11, 7 and 13): the least room from a text line box to a divider.
- **The first line.** In a wrap table cells align to the top, and every cell's first line is centred on the row's floor (20 from the top at 40). A box
  taller than a line (a 22px badge, a control) is centred on that line and overhangs it by half the difference, as `PanelRow`'s actions do. It never grows a
  one-line row; at 44 a 44px control fills the floor with no clearance, by design.
- **Rows of known shape stay centred.** In a typed table with no wrap column, one-line rows, a `TableCall` row (54) and a flat table's `space-2` cells are
  unchanged.
- **Two prose fields in a row** are fact rows: the text column holds label and value pairs, an 80 label (`size-field-label-inline`) plus `space-4`. Never
  a second wrapping column, and never hidden behind a click.
- **A value and its note** are a `TableCall`, the value over the note, never joined by a space.
- **A table on a review page is always typed.** The untyped plain table is for a small table nobody compares down.

### Shared edges

- **The frame edge** is the page row's content start, measured from the row, never the viewport. Headings, leads, toolbars, unboxed lists, description
  lists and every panel's rim stand on it.
- **The content edge** is the rim plus the container's inset: `space-4` (16) in a `TableContainer`, `PanelList`, `Callout` and `CodeBlock`; `space-5` (20) in
  a `Card`. The container publishes it as `--basalt-content-inset`.
- **A flat table in a card:** its bands, dividers and washes run to the card's rim, and its first and last cells are padded by the card's inset, so its first
  words stand under the card's title. A last cell that is the 56 icon-action seat has no inset: its button is centred in the seat.
- **A lone table is never wrapped in a card:** one box, not two.
- **A leading seat** (a check, an avatar, a mark, a list number) stands on the edge and the words follow at the seat plus its gap. A numbered index is a
  `space-5` seat, then `space-2`.
- **What may hang past an edge:** ghost controls with `edge`, focus rings, washes, dividers and header bands. Text and list markers never enter the gutter.

### Label and value

- **One value edge:** a label column of `size-description-label` (160) plus `space-4`, so values start at 176 in a description list, a status board and
  adjacent lists alike.
- **A long label wraps inside its column.** A status label keeps its mark, the shipped status mark, on the first line.
- **Narrow:** under 480 of the list's own width it stacks, `space-0-5` apart, as shipped, or keeps one row with `narrow="line"` at 80.
- **A status in front of a value** is its own typed column in a table, or the label of a description list, never a run of words joined by a space.

### Review and data pages

The page owns the order (the hub's `page.mjs`, the skill's guidance):

1. The title and a one-line lead.
2. The summary: the questions as an index (a number seat, the link, the state in one shared column) beside at most four headline figures. Copy answers sits
   in this head.
3. The questions, each with its ask and choices; two or three are side by side from 1024 (the owner's answer 2, DECISIONS 513). A note is behind "Add note", and open once
   it holds text.
4. The one table the decision rests on, open.
5. Every other section, a closed disclosure band whose head says what it holds, a count and its headline (the owner's answer 3, DECISIONS 513).
6. The copied answer text, closed, with Copy repeated after the last question. No sticky bar.

**Never collapsed:** the summary, the questions, the decision's table. **Collapsed by default:** every other section, the notes, the copied text.

| | 1440×900 | 390×844 |
|---|---|---|
| **On the first screen** at default text (a failing check) | Title, lead, the whole index with its states, the figures, and every ask and its choices on a page of two or three questions (else the first question's) | Title, lead, the whole index with its states |
| **Closed height** (reported, not failed, until measured on three hubs) | 3 screens, 2,700 | 5 screens, 4,220 |

The budget yields to enlarged text and is never met by shrinking type, clipping or fixing a height.

### The geometry check

`checkGeometry` in `@srasyndicate/basalt/testing`, beside `checkHeadroom`, used by `packages/react/test/geometry.test.mjs` and the skill's own tests. It is
the contract for this section: it checks the declared relations, never every gap on the page, and it is written from this table, not from the built CSS.

| # | Measures | Passes at |
|---|---|---|
| C1 | **Pair:** between the two members' facing border boxes on one line, in a declared pair; where the first member is bare text (no border, fill or inline padding), from the end of its last glyph's advance. No whitespace-only text node between two inline boxes | 8 ± 0.5; none |
| C2 | **Track:** value starts in one list; the grid gap; label end to value start; the stacked gap | Equal ± 0.5; 16 ± 0.5; at least 16; 2 ± 0.5 |
| C3 | **Text clearance,** in wrap tables only: a cell's first and last text line box to its edges (controls are not measured here); ink clearance on one named prose cell, a controlled 2× raster per density. A typed table with no wrap column is checked against its shipped floor (`space-2` round a `TableCall` and in a flat table) | At least `(row − 18) / 2` − 0.5; ink at least 10, 8 compact, 12 at 44 |
| C4 | **First line,** in wrap tables: the centre of each cell's first text line, or of its control's hit box, across a row | Within 1 |
| C5 | **Columns,** in typed tables: fixed layout; `col` spans equal leaf headers; one visible column with no width; at most one that wraps; numeric cells end-aligned and tabular. The remainder is the text column at first, the name while the text column is hidden, and the text column again once restored, with every fixed width as it was | Exact |
| C6 | **Fit:** each fixed form and header label under WCAG 1.4.12 spacing inside its cell's insets; each control's hit box inside its cell's border box (the 56 seat has no inset) | No overflow |
| C7 | **Group:** table widths, and each shared slot's start and end measured from its own table's start. One schema shares every slot; unlike schemas share only the slots the parent names | Equal ± 0.5 |
| C8 | **Content edge:** the first word or named seat of a head, a field and a flat table's first cell, from the container's rim | The inset ± 0.5 |
| C9 | **Density,** compact against default: start edges, insets, table column edges, value edges, and pair, track and group gaps (not the x of what follows a control that shrank). Rows and targets under compact at 390 coarse, 390 with a fine pointer, and 1440 with a coarse pointer | Δ 0 ± 0.5; at least 44 in each case |
| C10 | **Review page:** first-screen membership (at 1440×900, every ask and its choices on a page of two or three questions); every question's note and Copy reachable by keyboard; no sideways page scroll | Exact; closed height is reported |

It runs in both themes, at 1440 fine and 390 coarse, at 200% text (nothing clipped; budgets yield), and in forced colours (every status mark has a visible
edge).

## Elevation

Depth is [levels](#surfaces), and a panel's edge is its rim. Page-level panels have a rim and
nothing else; shadows start at things that float. Menus and popovers use `shadow-overlay`,
dialogs and sheets `shadow-modal` over a scrim, and both are the drop shadow alone: no 1px ring
layer and no page-coloured backing ring, because the rim is the edge. Tables run 40px rows by
default, 32px for logs (`density="compact"`) and 44px for touch.

The rim is one thing, kept to one rule: two solid colours, no gradient along or across the edge, no
inner glow or sheen, no blur, no animation, no outer frame, and no light falloff on the page. The
top is lit by 2 points in dark (8% against 6% white), capped at 8% so it reads as an edge and
not as a highlight. In light every side is the same. Blur belongs only to the header chrome material
(below), never to a panel or its rim.

The Toast's drain line is drawn on the straight part of its bottom rim, 1px, in `text-tertiary`. A status callout's rim, and a
message's that was not sent, is the one coloured rim: the status colour at 45% over the panel's own fill (the callout's level; the
bubble's own fill), one solid colour on every side, so it is never the sole cue and no gradient or glow comes with it.

### Chrome: the smoked header

An app's own sticky header bar is the one smoked surface in Basalt. Dialogs, sheets, menus, popovers,
toasts, tooltips and the command menu stay solid, as they are: an opaque panel on a scrim is the
overlay, and a translucent layer on a translucent layer is the failure mode.

- **Tokens.** `surface-chrome` is the page colour with alpha: `#000` at 92.5% in dark, `#fafafa` at 96% in light (the owner's midpoint between the first smoke, 85% and 92%, and solid; DECISIONS 146 E). Over a white picture the dark bar is `#131313`, a shadow of what passes under, not a window onto it. `blur-chrome` is 12px. There is no `saturate()` and no brightness filter: on a
  monochrome page they tint noise or do nothing.
- **The class.** Put `basalt-chrome` on the app's `<header>`. It is a plain class (no component: a header
  is the app's own layout) that sets `position: sticky; top: 0` on the sticky layer, the fill,
  `backdrop-filter: blur(var(--basalt-blur-chrome))` with the `-webkit-` prefix, a 1px bottom
  `border-hairline` line, and primary ink. The bar's line is the exception to "a divider is never brighter than the
  rim" (see Lines): the bar sits on level 0, is not a panel and has no rim, so in dark its line is the hairline
  (14.5% white) where a divider is 6%. In light it is black 8% either way. The council decided this by majority (3-1).
- **Fallbacks, all to opaque.** Without `backdrop-filter` (`@supports not`), under
  `prefers-reduced-transparency: reduce`, under `prefers-contrast: more`, and in print, the fill is opaque `surface-page` and there is
  no filter (more contrast: blurred words passing under the layer ghost beside the title, and the reader who asked for contrast is the one least able
  to part them; cimip-gaps-3 T1). In forced colours it is `Canvas` and `CanvasText` with a real bottom border and no filter.
- **Ink.** Only `text-primary` and `text-secondary` may sit on it. Over a pure white plate the dark bar
  holds secondary at 9.60:1 (tertiary 6.32:1), and over a pure black plate the light
  bar holds it at 7.42:1 (tertiary 4.68:1); primary is 15.73:1 or better. Tertiary passes on the bare bar, and in dark it now passes on the selected wash too (5.00:1 over white; it was 4.0:1 before DECISIONS 166), but in light it still falls to 4.01:1 there, so the rule keeps it off the bar in both themes. The class sets primary ink and
  promotes tertiary text (`Text tone="tertiary"`, a Sparkline axis) to secondary inside it, and no Basalt
  part draws tertiary text on the bar without a fill of its own. An app does not put tertiary there.
- **A pressed ghost Button takes primary ink.** Inside the bar only, a ghost Button held down shows `text-primary`
  on the selected wash (secondary ink is 7.59:1 there in dark, 6.34:1 in light; it was 4.40:1 at 85%, before the midpoint; primary is 13.2:1 or better). The wash stays. The council decided this by majority (3-1); elsewhere a ghost keeps its ink.
- **No danger Button on the bar.** Destructive actions don't belong in global chrome (the owner's rule). Danger
  text would now pass on the bar's washes at the midpoint (5.05:1 pressed in dark over white, 4.79:1 in light over black); the rule is the owner's.
- **Under a dialog's scrim the bar stays filtered.** It is the one blurred surface and the scrim over it is
  unblurred, so the two never stack blur (the council decided this 4-0, and it is what is built).
- **Use it once per viewport.** This is a usage rule, not a guarantee. Basalt ships one filtered class and
  no filtered overlay, and a browser test opens the dialogs, sheet, command menu, menus, popovers, tooltip
  and toast together to prove that, but an app can put `basalt-chrome` on a second element. Don't:
  translucent layers never stack, so no smoked dialog under, over or inside the header, and no blur on a
  scrim (80% in dark, 40% in light, unblurred).
- **Where it can go.** The bar sticks to its scroller, so an `overflow` ancestor between the bar and the
  scroller (anything but the scroller itself) stops it sticking. `backdrop-filter` also makes the bar the
  containing block for any `position: fixed` descendant, so a fixed element inside the `<header>` is
  clipped to the bar: portal it out. Basalt's own overlays already portal.
- **Use it where something scrolls under the bar.** If nothing does, an opaque `surface-page` bar is
  the same bar without the layer (`solid` on `SiteHeader` and `AppHeader`).

#### The clear bar over art

A site's header may be clear, with no fill and no blur, over full-bleed art at the top of its page, and only there (decision 104; the
council voted 8.5, 8.5 and 8, a three-member round, DECISIONS 93).

**Status:** decided by the council (DECISIONS 104); the implementation has not been reviewed.

- **When it may be clear.** `SiteHeader` only (never `AppHeader`, never the opaque form `solid`), over a [stage](#art) that has declared its
  headroom passed, at the very top of the page, while the page is at scroll 0. Smoked is the default and the fallback: no stage, a stage
  that has not declared its headroom, no script, reduced transparency, more contrast, forced colours and print all keep the smoked bar. Clear is an
  enhancement the art earns.
- **What clear is.** No fill, no blur and a transparent hairline: the line is a transparent border, so the bar is 56px in both states and
  nothing moves when it arrives. The bar sits on the art with no scrim, gradient, text-shadow or blend. The ink is always the theme's own
  and never changes (art that does not fit the theme gets the smoked bar from the top, not a second ink). The focus ring is the standard
  ring.
- **Why this holds AA without a scrim.** The art keeps the [headroom](#art) quiet: no pixel of it is lighter than `art-quiet-limit` in dark
  or darker than it in light, so the weakest ink in the bar, `text-secondary` (links at rest), holds 4.5:1 on it (6.53:1 in dark, 4.60:1 in
  light), and the focus ring and the icons hold 3:1. `text-primary` holds on the selected and hover washes over the limit (8.64:1 and
  9.51:1 in dark, 8.42:1 and 8.97:1 in light, at worst). One tone further (tone 3) secondary falls to about 2.7:1, which is why the limit
  stops at tone 2. The contrast tests carry these pairs.
- **The change.** From the first pixel of scroll the bar is the smoked bar again. One `IntersectionObserver` on a 1px sentinel at the
  document's top reports where the page is (there is no scroll handler, and the rubber band above the top counts as the top). The fill
  (`surface-chrome`) and the line (`border-hairline`) fade in over `duration-base` on `ease-out`, and back to clear at 0.75 of that on
  `ease-in`. The blur (`blur-chrome`) switches at once, in both directions, and the ink does not change. Under reduced motion it is the
  duration tokens' 100ms fade. A departure from the top that the observer first reports past the headroom's slack (24px: `size-stage-headroom` less
  `size-header`) switches all of it at once, because art past the headroom is already under the bar and there is no fade for it to show
  through. That is what the build catches: an instant anchor, a `scrollTo`, a restored scroll position, a scroll the browser does not
  animate. A scroll the browser animates (Page Down, Space, or an anchor with smooth scrolling on) is first reported inside the slack, so
  it gets the decided fade. A page that opens at the top is clear in its first frame when script runs, with no fade from smoked; without
  script it stays smoked.
- **The menu from a clear bar** is the narrow menu, unchanged: a solid top sheet on Base UI's Dialog, its first row drawing the bar in
  place, focus on Close. Closing returns the bar to the state it was in.
- **Fallbacks.** Reduced transparency and more contrast: opaque `surface-page` with its hairline, from the first frame, at the top and scrolled. Forced colours: `Canvas` and
  `CanvasText` with a real line. Print: the bar is static and opaque, decorative stage art does not print and the stage takes its place in
  the flow. Without `backdrop-filter`: clear still works at the top, since it uses no filter, and the scrolled state is the smoked bar's
  opaque fallback, `surface-page` with its hairline. (The HTML skill's top bar prints the same way: static and opaque.)
- **Translucent layers never stack.** A clear bar has no fill, so it is not a layer. Nothing translucent goes on a stage, and a panel on a
  stage is solid, at level 1, with its rim.

Portals inherit a shared modal-depth context. A menu, select, combobox or popover opened
inside a modal sits above its parent. A necessary nested confirmation has a backdrop above
the previous popup. Tooltips use their intended layer, a tooltip role and an explicit
trigger description while open, preserving any existing description. Keep one focused task at a
time; layering support is not a reason to stack unrelated tasks.

**Level is position, not importance.** A surface in the page's flow is its parent plus one, whatever its
role: a hero, a console or a featured card on the page is level 1, and its input band and the panels
inside it are level 2. Only a surface that leaves the flow (opened above the page, out of the flow,
overlapping other content: a menu, popover, dialog, sheet, toast or tooltip) carries a shadow, and its level
follows the popup and modal rules above: a popup is its opener plus one (a floor of 1), a modal is 1, a toast is 1. Don't use `float` or an explicit level to make an in-flow panel look more important;
use space, type and the content. A static picture of a floating surface in documentation is drawn as
that surface. `data-level` is written only to re-base a subtree (a page, a portal, a specimen frame),
never to promote a panel.

The command menu is a modal panel at level 1 (`#0a0a0a` in dark). Its search is a well (DECISIONS 497): `surface-sunken-strong`, 32px at
radius 6 (44 at radius 8 on touch and under 720, with 16px text on a coarse pointer), `space-1-5` in from the panel's edges, `border-field` drawn
round it under more contrast; there is no band and no divider. Its rows are the one popup row: a 32px plate (28 when compact) in a 36px hit area,
radius 8, 4px in from each side of the list, 8px between the glyph and the label, plain keys; the plate stays
lit when the pointer leaves a row, as cmdk does everywhere. Menu, Select and Combobox clear it, as Base UI does, but their rows
touch (the 4px gap between plates is drawn inside the rows, 2px above and below each plate), so a pointer crossing the gap never
leaves one. A panel's padding is 4px inline and 2px block, so a plate is 4px from the rim on every side. It is summoned from the
keyboard many times a day, so it neither opens nor closes with motion, its backdrop included.

**Status:** decided by the council (DECISIONS 103); the well, the row and the opt-in foot by the look port (DECISIONS 497); the implementation has
not been reviewed. A three-member round (DECISIONS 93).

### The command list in the page

`CommandList` is the command panel set in the page, not a new surface: the same cmdk body, well, rows and plate, in a level-1 panel
in the flow (its parent plus one) with its rim and no scrim or shadow.

- **Focus lives in the field**: a combobox with `aria-activedescendant` on a `listbox` of `option`s in labelled groups. ↑ and ↓ move
  with wrap and snap the plate; ↵ runs the row; Tab leaves (the list is one stop in the page's order); Esc clears the query and does
  nothing when it is empty, and never blurs or closes anything. **No autofocus on load**: it would steal a screen reader's start and
  raise a phone's keyboard.
- **The field's well takes the control ring at +2**, because in the page it is one stop among many (the well is `space-1-5` in from the panel's
  edge, so the ring is never cut). The modal's field is its only stop and stays ringless, except while the empty block (below) holds a tab stop:
  then it is one stop among two, and its well takes the same ring while the field has focus.
- **The plate shows only while the list is in use**: while the field has focus or the pointer is over the list. It fades, as Menu's
  does, when neither is true, and while the field has focus it stays when the pointer leaves, because it marks what ↵ will run. A page
  at rest with one row lit reads as a selection that isn't there, except the opening list, whose cursor row is lit at rest because the cursor is its state. (The modal's plate is always lit: the modal exists only while it is used.)
- **The panel is as tall as its rows**, up to `size-popup-max-height` (360), and scrolls inside past it. On the open page the list's
  unfiltered height is kept as page under the panel, so what is below it never moves and the box never holds an empty band. Inside a
  card, a panel, a dialog or any other surface the list holds no room: the surface ends under what it shows, and what follows inside
  it moves with the list (`reserve={false}`, `data-reserve="off"` in the skill, says the same for an app's own painted box). Beside a
  preview, the list and the pane share the row's height.
- **The foot is opt-in** (`hints`, DECISIONS 497), in the list and the modal alike, drawn as shipped: a band with the count at the start ("9
  commands", "3 of 9") and the key legend at the end as chips (`data-kbd-hint`, hidden on touch); the modal's legend is "↵ Run" and "Esc Close".
  Without it nothing is drawn under the rows, and the count is still the one line that is spoken, unseen. The count is spoken once, through a
  polite, atomic live region after 400ms of stillness (`FilterResult`'s rule), never on opening. `noun` names what is counted (singular) and
  `count` replaces the line (a server's own total, a noun that does not take an s). With `filter={false}` every row given is shown, so the line is
  the total whatever is typed. The modal's foot, when shown, is at least `size-kbd` plus `space-2` above and below (36px), and inside its 480px
  cap the list gives up the room. The field carries `aria-describedby` for the legend only while it shows.
- **No row shown** is one centred stack (`space-6` by `space-4`, `space-3` between, 13/18 secondary) in the panel's flow, with its own
  padding, outside the listbox, so a button or a link is valid there: with words typed, "Nothing matches “zzz”." and a ghost `sm` "Clear
  search" (which empties the search and focuses the field); with no words and no rows, "Nothing to show." and no button. `empty` (a node, or
  a function of `{ search, clear }`) replaces the sentence and the button, and Basalt keeps the stack. It is not live: the count already said
  "0 of 7". A key other than Esc stops in the block, so cmdk's Enter never eats a button's or a link's own activation.
- **Until cmdk arrives** the rows are drawn as they will be and what is typed is kept, then becomes the first search. cmdk stays behind
  its dynamic import, loaded when the list first mounts.
- **Where the modal command menu sits** (DECISIONS 167, Q7c): its top is `max(16px, 12vh)` and its height is capped at 480px or what the window leaves under it, as the skill's palette is.
- **⌘K belongs to one command surface per page.** A page with a modal `CommandMenu` gives ⌘K to the modal, and its list has no
  shortcut of its own. A page whose command surface is in the page gives ⌘K to that list (`bindShortcut`): focus the field, select its
  text and scroll it into view, and that page has no modal. The component offers the binding; the app chooses which surface owns it.
  A ⌥ plus letter chip on a row is ignored while typing, as in the modal, so it can't be used from inside the field.

#### List plus preview

A pattern on the in-page list (`detail`), not a new surface: the list, and a pane the app renders for the active command.

- **Two level-1 panels `space-4` apart**: the list a fixed `size-list-width` (320px), the pane the rest, equal in height, with no line
  between (Basalt allows only the vertical lines it names under [Vertical lines](#vertical-lines); space groups these). The pane scrolls inside if it is taller.
- **It answers its own width, not the viewport's**: side by side from `size-list-width` + `space-4` + `size-breakpoint-container`
  = 816px of its container's content width, so the pane is never narrow beside the list (and what is in it, a description list or a
  chart, never goes to its narrow form); below that, the push. The container query writes the number, because it can't read a token,
  and names all three.
- **Hover lifts a row's ink only.** The plate, which marks what the pane shows, moves only by ↑ ↓ in the field or by a press (a press
  glides it, a key snaps it), and it stays lit when focus leaves. A pointer crossing other rows to reach the pane would otherwise repaint
  half the component.
- **↵ runs the pane's primary action**: its first button, so ↵ is never a surprise. Tab goes into the pane's controls in order. The pane
  is a `region` named by its heading and isn't live: the option's name already says the row on each arrow.
- **The push, under 816**: the list alone, a chevron at each row's end on the title line. A tap or ↵ replaces it with the detail, the
  same panel with a Back band at its top (a ghost `sm` button, a chevron-left and the list's name, labelled "Back to …"). It enters
  from 8px along the reading direction with a fade over `duration-slow` on `ease-out` (a fade alone under reduced motion; the travel
  flips under `:dir(rtl)`). Focus moves to the detail's heading (`tabindex="-1"`, no ring, since nothing operates it). Back keeps the
  query, the scroll and the active row, and returns focus to the field with a hardware keyboard, or to the list's region on touch, so a
  phone's keyboard doesn't spring up. It isn't the pane below (the pane would sit below the fold, and a tap would change something you
  can't see) and isn't a sheet (a modal on a page that has none, hiding the list you came from).

### Placing a popup

Every anchored popup (Menu and its submenus, Select, Combobox, the filter checklist, Popover and `AnchoredPopover`, Tooltip, the mention picker; every
`.float[popover]` in the skill) is placed inside **what is seen**: the visual viewport, so an on-screen keyboard or a pinch shrinks the room (micro-details m4,
M3; DECISIONS 405 and 409).

- **The order.** It flips to the other side of its own axis when it does not fit and that side has more room; it swaps its alignment (start for end, by
  the opener's direction) before it is pushed along the edge; then it shrinks to the room left and scrolls inside its port. **It never flips to the
  other axis** (DECISIONS 268): a submenu with no room on its side goes to the other side and never below; a tooltip with no room above goes below and
  never beside. It follows a keyboard opening or closing, a pinch and a scroll while it is open.
- **React's limit under a pinch** (DECISIONS 526). A pinch made after a React popup opens is Base UI's to place, and Base UI keeps it in the layout
  viewport's room, 8px in and beside its opener, not inside what the pinch leaves seen: at 2× a corner menu can sit outside the view.
  `micro-m4.test.mjs` holds the limit as it is.
- **8px** (`space-2`) from every edge, in both stacks; a value an app or a part passes stays (the sources panels keep their 16). Its offset from the opener
  stays 6.
- **Never taller than the room.** The shell's `max-height` is the room (`--available-height`) and its port shrinks; a part's own cap
  (`size-popup-max-height`, the command list's half window) is a second limit under it, never a height over it. A sideways popup takes its width from the room on its side
  and its height from the whole vertical room.
- **Page chrome is not a wall.** A popup may cover the sticky header and the tab bar; the portal and the layer order keep it from sliding under them. An
  app's own wall is `collisionBoundary`. The mention picker keeps its own ceiling: it opens above a caret only into the room under what is pinned at the top.

### Two-line rows

A row may carry a `description` (`CommandItem`, `MenuItem`, `MenuRadioItem`, `MenuCheckboxItem`, and Select's and Combobox's options).
The padding is the one-line row's, so a two-line plate is the one-line plate plus `text-sm`'s line height:

| | one line: row / plate | two lines: row / plate |
|---|---|---|
| Menu, ContextMenu, Menubar, Select, Combobox, command menu and list | 36 / 32 | 54 / 50 |
| The same, compact | 32 / 28 | 48 / 44 |

- **Type and ink.** The title is 14/20 at 400, secondary at rest and primary when lit. The description is 13/18 at 400, tertiary at rest
  and secondary when lit (in light tertiary on the plate falls under 4.5:1; in dark the step is kept as a rule, DECISIONS 166), with no weight change; compact is 13/18 over 12/16. The 20 and 18
  line boxes touch, with no gap.
- **Where things sit.** The glyph, a check seat, a key chip and a time sit on the title line, centred on it; the description runs from the
  text's edge to the row's end, under the chip's column too. The title is one line and truncates with an ellipsis. In Select, Combobox and the command menu
  and list the description truncates too and never wraps, so a row's height is known. **In a Menu the description wraps** (DECISIONS 275, the owner's option B, from
  the pictures in round 56): the menu stays at most `size-popover-max` (320) wide, a description longer than that wraps inside it, and the row grows by the
  description's line (18) for each line it takes. The row's own plate covers the whole taller row, the shared plate takes each row's own height as it glides
  (as between a one-line and a two-line row), and the title line keeps its glyph, check and chip.
- **Mixed lists.** One-line and two-line rows may share a list, each its own height, and the shared plate changes height as it glides.
  A row with no description is one line: it holds no empty second line.
- **Danger.** The title and the glyph take the danger ink; the description keeps its own.
- **Names.** An option's name is its content in reading order: title, description, hint. The key chip stays `aria-hidden`.
- **Search.** Descriptions are search keywords, ranked below title matches. **A command row marks only the ranges its app supplies**
  (`matches`: ranges on the label, the description and the reason, each on its own string), drawn as `SearchMatch` (primary at 600, no
  fill; on a danger or unavailable title the mark keeps the title's ink and is 600 only; `CanvasText` at 600 in forced colours,
  `HighlightText` lit). No width is reserved: the list reorders on every key. Basalt marks nothing from its own score, and Menu, Select
  and Combobox mark nothing.
- **A command that cannot run** (`unavailable`, its reason; cimip-gaps-3 t6) stays where the order put it, is lit if it is first, and the
  arrows, Home, End and the pointer land on it: the plate means "the keys are here". Enter, a click or a tap runs nothing and closes
  nothing; focus and the light stay, and the reason is spoken at once through a polite line inside the surface, again on every press. The
  title and glyph are `text-disabled` at rest and lit; the reason is the second line in the description's inks (tertiary at rest,
  secondary lit). **Its reason wraps where a description cuts**: it is the only statement of why, so the row grows by the description's
  line for each line it takes (54/50, then 18 a line; compact 48/44, then 16), as a Menu's description does. No key chip, no
  `aria-keyshortcuts`; `aria-disabled="true"`, named title then reason. Unavailable wins over danger; a description stays a search
  keyword. Beside a preview the pane shows the reason in its empty form and ↵ presses nothing; the push pushes nothing. In forced colours,
  at rest the title and glyph are `GrayText` and the reason `CanvasText`; lit, all of it is `HighlightText` on `Highlight`.
- **Where to use it.** Freely in the command menu and the list. In Menu and Select, describe a choice only when the label alone can't tell the
  choices apart (a visibility, a role, a plan, a model), never to explain an obvious action ("Copy link" stays one line). A described
  menu is as wide as its content, up to `size-popover-max` (320), and then a Menu's descriptions wrap (Select's and Combobox's truncate).
- **Words that are not a row** (`MenuText`, cimip-gaps-3 t6; the skill's `.menu-text`). A line under a group's label: 13/18 at 400 in tertiary (the menu's ink for
  what cannot be chosen; a row rests in secondary at 14/20 with a plate), `space-3` at each side (the label's edge), `space-1` below, wrapping inside the menu's 320
  (it widens the menu as a described row does). Never lit, no plate, no tab stop, no disabled state; the arrows and type-ahead skip it, because it is not an item.
  In a `MenuGroup` it describes the group (`aria-describedby`, wired by the group); with no group it describes the menu. More contrast steps it by the alias;
  forced colours give `CanvasText`.

### Popup rows: width, height and the plate

One contract for the rows of a Menu (items, checkbox and radio rows, submenu triggers), Select's and Combobox's options, the filter checklist, the
CommandMenu and CommandList, and the mention picker, in both stacks where the part exists (micro-details m4, X5, G5 and G4; DECISIONS 405 and 409). One
principle decides every case: **text is cut only where a plate can answer; anywhere else it is whole at rest.**

- **Width.** A Menu, a submenu, the filter checklist and the mention picker are content-sized, at least their shipped minimum and at most
  `size-popover-max` (320), never wider than the room. A Select's and a Combobox's list is at least its field's width and at most the wider of its field
  and 320, inside the room: a 200px field's list grows to 320, a 480px field's list matches it. The bell keeps its width and is never wider than the room.
  The seats (the check, a glyph, key chips, a badge, the chevrons) never shrink.
- **The cut.** A one-line label is one line with an ellipsis, where a plate can answer. Described rows are as decided (DECISIONS 275): the title is one
  line; a Menu's description wraps; a Select's, a Combobox's and a command row's is cut; an unavailable reason wraps. A group heading wraps in place and is
  never cut (it is not a control and gets no plate); `MenuText` and a popover's, a dialog's and a sheet's title and description wrap long words too.
- **Height.** A row's height is a minimum: the text sets the height above it, and the touch floor (`size-menu-row-touch`, 44, under `(pointer: coarse)`
  or a window under 720) is a minimum too. At rest nothing moves: every row is the height it was, in every density (a 20px key chip on an 18px compact
  line keeps the line's height). Under a reader's own spacing (WCAG 1.4.12) or enlarged text a title and its description never overlap; the row grows,
  and the shared plate takes its height.
- **The row plate** (where hover exists): a row whose title or description is cut opens whole on the row plate the listbox ships (DECISIONS 168 and
  170): the row raised to level 3 (the rim, `shadow-overlay`, radius 8, the row's own inline edges), every seat and the title's first line on their pixels,
  the title carrying on, then the description whole, wrapping anywhere and growing downward. It keeps the row's state (the lit row's fill and primary
  ink, danger's colour, the disabled ink), fades over `duration-base` and never scales, and is `aria-hidden`.
  - **Pointer:** after 600ms of rest on the row, at once within 400ms of another plate closing; the 100ms bridge; the pointer can move onto it (WCAG 1.4.13).
  - **Keys:** the row the keys are on (the focused row, the highlighted option while focus stays in a field) opens after the same 600ms with no further key,
    at once within the grace. Any key restarts the wait, typing included; a plate closed by typing or by the list being filtered ends the grace, as Esc
    does. **Why keys wait in a popup** and not in the listbox: Esc already means "close this" there, and a plate that opened on every arrow would make
    closing a select from a long option take two presses. The listbox and the open list (in the page) stay at once.
  - **Esc:** the first Esc closes only the plate (captured, so the popup and a dialog round it stay; the highlight and focus do not move), and that
    row's plate stays closed until the highlight or the pointer leaves it. The second Esc closes the popup.
  - A press on the plate is a press on its row; focus never goes to it. It closes when the highlight moves, the pointer has left row and plate, the
    list is filtered or the popup closes, and a scroll carries it with its row. It is mounted in the popup itself (a press on it is not an outside press,
    and it takes the pointer inside a modal), never in the port, whose fade would mask it, and it stays inside the room.
  - **Forced colours:** on the lit row (the only mark of where the keys are) the plate takes the lit row's pairing: `Highlight` with `HighlightText` for
    every word, glyph, check, chevron, hint and chip, a danger row the same; over a row that is not lit, and on a closed face's text plate, `Canvas` with
    `CanvasText` (a notification entry's plate follows the entry's own pairing, below). The rim is `CanvasText` on both.
- **No hover** (`(hover: none)`): no plate; a row's title and description wrap at rest, the seats on the first line, and the 44px floor holds.
- **Rows the keys pass over** are never cut: a natively disabled row (Base UI always skips it), a disabled mention option, a disabled checklist row, and
  in the skill a disabled menu or combobox row. They wrap at rest and open no plate. A disabled row the keys reach (React's Menu, Select and Combobox,
  the command rows) keeps its ellipsis and its plate, so a long disabled menu row is wrapped in the skill and cut in React.
- **Where no plate can be mounted:** in the skill's styled native picker an option's label and description wrap and are never cut; in the platform's own
  picker the platform draws them. In the skill a row is cut only once the peek script has run (its mark on the root), so a page without script shows
  rows whole.
- **When no plate fits the room:** no plate opens; the row is shown whole in place (wrapped, as without hover) and stays whole while the popup is open.
  Its start is brought into view once, and nothing scrolls the port back to it while it stays lit. While the lit row is taller than its port, PageDown and
  PageUp scroll the port by 90% of its client height (the listbox's step) and move no highlight; the arrows, Home and End move the highlight as ever. The
  shared plate takes the grown row's height, and a popup above its opener grows upward. A closed face whose plate would not fit opens none.
- **Closed faces:** a Select's value and the toolbar trigger's value, cut by an ellipsis, open on the text plate from the trigger: after 600ms of hover
  (400ms grace), at once on keyboard focus, closed when the list opens. On touch the face stays cut, and opening it reads it. A Select's value, plain or after
  a prefix (not a numeric one, whose cell is its widest option), is a one-line clamp that still wraps for sizing (the decider's answer 1): a value that fits
  moves 0px at every size, compact and on touch; its box is the font size plus `space-1-5`, so no tail or ring is clipped; and it never raises the field's
  minimum width, so two fields in a `1fr` row at 342 hold 165 and 165. A long placeholder is cut as a value is. The skill's select is native: nothing.
- **Notification entries** (the decider's answer 2, which Astra, Neon and Muse agreed; it replaces the decision's text-plate paragraph): an entry whose title
  or line is cut opens **one plate, the entry itself raised**: the row plate, level 3, the rim, `shadow-overlay`, radius 8, on the edges of the entry's own
  hover plate, growing downward; it never moves off the entry. Inside it the entry is drawn as `wrap` draws it: the title wraps in its column and the line is whole under it, and the dot
  (with its direct ring), the status mark, the title's first line, "×N", the caret and the time stay on their pixels (under 720 a one-line entry's first line
  too, not re-centred). It keeps the entry's state: the hover fill and lifted inks while the pointer is on the entry or the plate (not while the keys hold
  the bell), unread, the current entry's 600, the mark's colour. One controller for the list, so the grace carries between entries and one plate is open.
  Pointer: 600ms, at once within the 400ms grace, the 100ms bridge, hoverable. Keys: in the bell they wait 600ms (at once within the grace) and the first
  Esc closes only the plate; in a page list focus opens it at once. The plate carries the entry's ring while the entry has focus. A press on it is a press
  on the entry, once. In forced colours a pointer-lit plate is `Highlight` with `HighlightText` over an opaque `Canvas`; a plate the keys opened with the
  pointer elsewhere is `Canvas` with `CanvasText` and the ring; the rim is `CanvasText`. An app's own cut `Text` in an entry is the list's to open: one plate,
  with that text whole in it. Without hover there is no plate and the entry wraps at rest; `wrap` cuts nothing; an entry whose plate has no room below its
  top in what is seen (8px from the edge) wraps in place (`data-whole`), every seat and its first line on their pixels and its start brought clear of the
  fade only when the fade hides it: in the bell until it closes, anywhere until that entry is drawn again with other words. The 44px floor holds.
- **The limit:** this is the popup path only. It is not a promise that every string survives 200% text everywhere.

### ContextMenu, Menubar, and the Combobox's groups and chips

From the look port (DECISIONS 492, 497, 498 and 500); the implementation hasn't been reviewed.

- **ContextMenu** is Menu's own panel and rows opened where the reader asks: a right click, a long press on touch, or the context-menu key or
  Shift+F10 on a focused element inside its area. It is its opener's level plus one, with the rim, `shadow-overlay` and radius 12, and takes every
  Menu part (items, checkbox and radio rows, groups and their labels, `MenuText`, separators, submenus). Its area draws nothing and holds off the
  system's own long-press callout. What it offers is reachable another way too: a long press is not every reader's gesture.
- **Menubar** is a toolbar, not a panel: a 1px `border-hairline` drawn inside the strip (a real border, so more contrast and forced colours keep
  it), no fill, no rim and no shadow, radius 8, `space-1` of padding. Its triggers are ghost `sm` Buttons (28, radius 6), `space-0-5` apart; an
  open one is the latched fill with primary ink (`Highlight` in forced colours), never an outline, and a dropdown's opener takes no press step. On
  touch and under 720 the triggers are 44 (radius 8) and the strip grows to hold them (radius 12). The arrows move between triggers; once one menu is
  open, hovering or arrowing to another opens that one instead. Its menus are Menu's.
- **The Combobox's groups.** An option may name its `group`: options are listed under their group's heading (12/16 at 500, tertiary, the
  heading starting where the option text does), in the order each group first appears, ungrouped options first under no heading. The chosen
  value's check is at the row's end, in a 16px seat every row keeps.
- **The Combobox's chips** (`multiple`). The chosen values are chips in a field's frame: the field's own fill and boundary (`border-field`), at
  least 36 tall at radius 8, growing a row at a time, the control ring round the frame while its text has focus. A chip is 24 tall
  (`size-control-xs`), radius 6, the level's plate, 12/16 at 500 in primary ink; its remove is a 24 target holding the 16px close glyph, named
  "Remove" and the option's label. Clear is a ghost `xs` Button at the frame's end. On touch and under 720 a chip is one remove button with a 44
  hit box (at least 44 wide; each chip row sits in a 44 band, so rows are 44 apart) and Clear is 44, filling the first band. Text entry is 16px on a coarse pointer. `MultiSelect` stays the toolbar's filter.

### Overlays and search

Ported from the approved sites and decided by the council in DECISIONS 155 (a four-member vote; the owner's "port what is approved" in DECISIONS 151). The
implementation hasn't been reviewed.

- **The popover stays 320.** All four refused a wider size: N1's popover drew at `size-popover-max`, so none is built. A **wide dialog** (`size="wide"`) is
  `size-dialog-width-wide`, 992px, decided in DECISIONS 158 (Q1; 3 to 1; DECISIONS 155's `118ch` was withdrawn, because on Basalt's dialog it draws 1,251.7px): 118 characters of Geist Mono at 14px (991.17px) rounded up, kept in px because the dialog's own face is not mono and Basalt's type sizes are px; capped by the viewport less 2 × `space-4`, with the dialog's own padding and scroll. Its first focus is
  its title (`tabindex="-1"`, no ring), so Enter on opening runs nothing. A wide `form` is not a reading dialog: it keeps a form's first focus, on its first field (the title when a touch opened it), so Enter on opening is a field's own (DECISIONS 242).
- **Scrim.** Dialogs and sheets keep Basalt's `scrim` (black at 80% in dark, 40% in light); a product may re-point the token (4 to 0).
- **Dialogs** (the look port, rule 9; DECISIONS 497 and 500). Titles are `text-md` 16/24 at 600 in a Dialog, an Alert Dialog and a Sheet (the form dialog's head
  keeps 20/28 and the wide sheet 18/26). The ordinary `Dialog` keeps 480 and `space-6`, title to description `space-2`, and has a corner Close: a ghost `sm`
  IconButton `space-4` from the top and the end, a 44 hit area on touch, on by default (`closeButton={false}`), closing as Esc does and last in the tab order.
  An `AlertDialog` is `size-dialog-width-sm` (400) with no corner Close; `danger` floats an XCircle at 20 in `status-danger` beside its title, with no box, and
  its action stays Button's `danger` (red words and hairline), beside an `outline` Cancel that takes first focus. A sheet is one column at `space-5`; its Close
  is 28 on a fine pointer from 720 and 44 on touch or under 720, and its head and foot rules are opt-in (`divided`; a `data-form` dialog stays ruled); its foot
  may stack full-width buttons (`SheetFooter stacked`, the primary written first). A bottom sheet may take `handle`: a grabber `space-16` by `space-1-5`,
  `radius-full`, in `border-input` (3:1), `aria-hidden`, in a 44 tall strip; a drag down past a quarter of its height, or a flick, dismisses it, and a visible
  Close or Cancel, Esc and the scrim always close it too (WCAG 2.5.7). In forced colours the grabber is drawn as its own border. The in-flow `Drawer` is
  unchanged. Status: decided (DECISIONS 497), the owner's thumbs up (500); the implementation not yet reviewed.
- **A sheet's anatomy.** A head band (the title at `text-md` 16/24, a count at `text-sm` in tertiary, a close), a scrolling body and a foot, edge to edge with
  no padding of the sheet's own; in a `divided` sheet a `border-divider` under the head and above the foot; the head and the foot keep the safe areas. Motion is the sheet's own (300ms in,
  225ms out), and **its scrim runs the panel's clock on every side** (300ms in on `ease-out`, 225ms out together; 100ms and 75ms under reduced motion;
  micro-details m4, X4): a modal surface and its scrim run one duration. A sheet that swaps its body in place (`step`) moves focus to its own title and scrolls the body to the top, so the new title is read out. A focused control's ring is never cut by the sheet: the scrolling body keeps `space-1-5` at each end, and a sheet's held actions keep
  `space-1-5` of clear room above their divider (B5 fix pass 1).
- **A wide side sheet** (`SheetContent size="wide"`, cimip-gaps-3 T5; `size-sheet-width-wide`, 720): a record read while the list stays behind it. From
  720 it is 720 at most the window less `space-12`, so a strip of scrim stays to press; its body (679, the 720 counting its 1px rim; DECISIONS 525) clears `size-breakpoint-container-lg`, so the
  parts in it draw their wide forms. Under 720 the window's width. Its title takes the page's `h1` step, 18/26, and its sections follow at 16/24; **the
  standard sheet is 16/24 and the form dialog keeps 20/28.** First focus is its title, as a wide dialog's is. A form stays a form dialog; a whole workspace stays a
  page. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **The drawer** is a region in the flow with two titled halves: no portal, scrim, level reset, sheet motion, shadow, fill, rim or corner radius. Its top is a
  `border-divider` and nothing else (4 to 0; the prototype's brighter line broke the divider rule). Its height is the app's, in 24px rows. Under 720 it is a page that
  replaces the record, with a Back button, its halves stacked on a divider. When it closes with focus inside (its own Back, the browser's Back), focus goes to `finalFocus`,
  else to the element it came from when it entered, if that is still there; a focus that came from no element (a script's move from no focus, Safari's press on a button)
  leaves nothing to return to, and `finalFocus` is the app's answer (m7). With focus outside it nothing moves. Each half's head (its title and actions) sits
  `space-3` above its body, as far as the half's own top (spacing round 1).
- **Search.** The trigger is a button shaped like a field from 720 (`size-search-trigger` 200 by 44, a 1px `border-field` edge, radius 8, the word `aria-hidden`) and a
  44px icon button under it. The dialog is `size-command-width` (560) wide. Its top is held where it opens (the top it has at a full result's height) and its
  results area is as tall as its rows, up to a full result's height, scrolling inside past it: the field and the count never move, and
  the box ends under what it shows (DECISIONS 329, superseding the fixed height). Its Close is hung at the band's end, on the line the
  count and the results end on. A result is a link sized to its picture with 6px above and below: 72 for a 48 by 60 pack, 60 for a 96 by 48 logo, 48 at
  least (the 48 is a floor, not a size). Results are links and tab stops, each with the control ring at +2, 8px from the panel's edge, and a hover wash that runs
  full bleed and lifts no ink (the name and the detail both keep their ink: tertiary passes 4.5:1 on the wash over the dialog's level, 6.00:1 in dark and 4.88:1 in light, secondary 9.12:1 and 7.74:1, so no step is needed); there is no active row (3 to 1; one member wanted options in a listbox with arrow keys). The field's mark is a real 2px outline at −2
  round its band (no majority, the vote's first option stands). The browser's own clear × is hidden: the band has one ×. The count is `FilterResult`'s debounced line.
- **The listbox and the opening list.** A listbox is a single choice that stays in the page, with one tab stop, `aria-activedescendant`, and a choice that follows
  the arrow keys; the chosen option has the core check in its gutter (the open list keeps its cursor chevron; DECISIONS 167) and primary ink, and its weight does not change. Hover and press fill the option's own box, the chosen option's plate: the hover wash, and the selected wash on a press. The option answers across the list's full width (the decider's ruling in micro-details m1, 28 Nov 2026, applying DECISIONS 48). Rows that open have the name as a button stretched
  over the row, one cursor row with the one tab stop, a `↵` chip on it only (`aria-hidden`, hidden on touch, 4 to 0), and a filter that leaves every row in place: a
  non-match steps to tertiary ink, hides its cells, and the cursor skips it (4 to 0; no match mark). Rows are 24 (radius 6), two lines 48 and a coarse pointer's 44
  (radius 8), by the drawn-box rule. Focus is the control ring on the listbox's own box: 2px at +2 with corners of radius 8 (DECISIONS 159, the owner, on a 2 to 2 deadlock in DECISIONS 157, Q2; not square), the list 6px from a clipping edge, or the same ring inside at −2 where the list is flush (its outer curve is the box's corner, 8, its inner 6). The list has no fill or border, so the radius draws nothing at rest, and the rows scroll in a box inside it, so the rounded corners clip no row.
  **Cut text is read whole on a plate (DECISIONS 168 and 170; `peek-plate.ts`).** A listbox option or an open-list row whose name or second line is cut shows it whole on the row
  itself, raised to level 3: the rim, `shadow-overlay`, radius 8, the row's own inline edges. Every word that was showing stays on its pixel (the check or chevron, the name's first line,
  the trailing word or the cells, the `↵` chip), and only the cut text carries on: the name runs on under the cells across the row's width, then the detail whole. It grows downward, and its foot
  never ends inside a line of text (where it would, it runs on to the end of that line, at most one). It keeps the row's state: the chosen option, or the cursor row while the list holds focus,
  keeps its chosen fill. It is the still table's cut cell in behaviour: it opens on hover after the tooltip's wait (600ms, then at once within 400ms of another) or at once on keyboard focus,
  Esc closes it and moves neither the pointer nor focus, it stays while the pointer is on it or focus stays (WCAG 1.4.13), it fades over `duration-base` and never scales (opacity only under
  reduced motion), and it is `aria-hidden` because the row holds the words. A press on it is a press on its row (it chooses the option, or opens the row), and the listbox takes focus
  without the keyboard ring, as a press on an option does. Opened by the keyboard on the open list it carries the control ring at +2 round the plate and the row's own ring gives way; the
  listbox keeps its ring on the list. A part whose text is not cut opens nothing. The open list keeps its "…" at rest. On touch the listbox has no hover, so its options wrap at rest (the
  name and detail wrap, the mark and the trailing word sit on the first line; the 44px floor holds) and none is cut, and the open list opens its plate on a 500ms long press: the release opens
  nothing, and a touch elsewhere closes it. Right to left mirrors the plate's edges and seats, and in forced colours it is `Canvas` with a `CanvasText` rim.
- **Search in a page or a panel, with results from a server** (`SearchField`, `SearchPassages`, `SearchPassage`, `SearchMatch`, `markMatches`). A search
  over one place (a document, a channel's history, a project's records) that runs on the app's server and returns passages, drawn in the page or a
  panel, never the site search dialog (whose results are a fixed-height area of picture rows). `SearchField` is an `Input` in a `role="search"` form
  with the core search glyph 10px inside its start in tertiary. While there are words, a 24px clear button (the core ×, "Clear search") sits 4px inside
  its end, or 10px on touch, where it keeps its 24 and takes a 44 × 44 hit area inside the field and never scales on press. Its seat (32, or 44 on touch)
  is held only while it shows; with no words the end is 10px, and a placeholder wider than that ends in an ellipsis. The words start 34px in, in every
  state, and the field's width never depends on the button. Words wider than the field fade at each side that hides more while the field isn't focused
  (see Cut content fades), and are plain while it is. The browser's own × is hidden. The first Esc
  empties the words and goes no further; the next is the app's (`onEscape`: it closes its search, and nothing round the field closes with it); an
  Esc that cancels an input method's composition is the input method's. A `disabled` or `readOnly` field cannot be cleared: its × is disabled and
  Esc leaves the words. The count line is the app's `FilterResult` (drawn at once in
  tertiary, spoken once it holds still). `SearchPassages` is an ordered list in the server's ranking that keeps `space-1-5` from its edges; a `SearchPassage`
  is a link (`href`) or a button with the notification entry's row geometry (a plate inset 2px, radius 8, 12px to the words, the control ring at +2):
  a head line of the source (who said it, or the section it is in) in primary at 400, cut, and the meta at its end (`text-sm`, tertiary, tabular,
  lifting to secondary on the plate), then the passage in secondary at `text-base`, wrapping (its length is the server's). A **match** is a `mark` in
  primary ink at 600 with no fill: monochrome, so the ink and the weight are the mark, never a highlighter colour; in forced colours it keeps its
  weight in `CanvasText`. `markMatches(text, ranges)` draws a server's ranges (UTF-16 offsets, joined where they overlap or touch, clamped, a boundary
  inside a code point widened to the whole of it, in any order) and never parses HTML. `current` is the passage shown beside the results: `aria-current` and the source at 600. **A results budget** is the caller's: `rows` (and `lines`, two by default) make the list as tall as that many passages, scrolling inside, so the field and the count never move; it is a window for the open page or a results pane, never for a short list inside a card; unset, the list grows with its page. The query, its paging and any grouping are the app's. The site search's `SearchResults` keeps its counts (three logo rows, five picture rows and "See all") as a shop's presets that any app sets (`logoRows`, `rows`, `all`; the skill's `--_logos`, `--_packs`, `--_alls`), found by the agnosticism audit (cimip-gaps-2, F7). **Loading:** the first
  results are a `LoadingShape` of stand-in passages (bones in the list's own shape); a changed query keeps the last results on screen
  (`refreshing`) and shows `Refreshing` ("Searching") only after a second; no results is the app's sentence in the list's place. React's alone (the
  HTML skill has no search over a server).
- **The notice bar** is a full-width band above the header, in the level-1 fill with a `border-divider` under it (no majority, the first option stands), `text-sm`
  secondary with its first words primary at 600; it is a named region, not a live region, and under 720 it keeps 6px more above its line.

## Navigation

`Nav`, `NavGroup` and `NavItem` are an app's sidebar and its collapsed rail, drawn X's way (decisions 42, 45, 48 and 49, the
glyph ink in 55 and the glide in 69 and 70). Their markup is a `nav` landmark with a name, lists of links, optional group
labels, and `aria-current="page"` on the current link.

- **The item** is a link whose row is the column, so the target is the whole row, and a pill inside it that hugs its
  content. The pill is 48 tall and fully round, 12 before the glyph and 20 after the label, with the glyph at 24 and the
  label at 18/26 (`text-lg`), 16 between them: never larger than the app title it sits beside (the title is 600 always, a label 400
  until it is current). Glyph and label are both primary ink at rest. Each row carries 2px above and
  below its pill, so neighbouring rows touch and a pointer crossing between them never leaves a row. The column keeps at
  least `space-1-5` of inline padding so the focus ring never clips.
- **Hover** is the hugging pill at the selected wash (9% white, 7% black; `#171717` over the dark page and `#e8e8e8` over the
  light one, about 1.17:1), never the column's width. The label stays primary on it (16.2:1 in dark, 14.6:1 in light). **Pressed**
  is the same pill: hover already sits at the wash, so there is no further step, and on touch the pill is the press. Nothing
  scales.
- **Current page** is the glyph's selected form and the label at 600, with no background, no bar and no outline. The label
  reserves its 600 width, so becoming current moves nothing. A current item that is hovered has both.
- **The rail** is a 48px circle around the glyph. The label is the item's accessible name, and a tooltip shows it on hover
  and on focus. Group labels stay as the group's accessible name. Counts and dots are spoken with the name and are not drawn
  in the rail.
- **Count and dot.** A count is a number in secondary ink after the label, and a dot is a 6px dot in the label's own ink;
  its words ("New activity") are spoken with the name. Never a coloured disc.
- **The glide** is the hover glide above, in navigation. One shared pill per list travels between items on `duration-base`
  and `ease-out`, constant, and changes its width to hug each item. Entering from outside it appears in place at once.
  Leaving, a move in progress freezes and the pill fades in place over `duration-fast` on `ease-in`; a return during that
  fade (the grace) travels from there. **The first key hides it at once** and the focus ring shows: the control ring at +2
  around the hugging pill, and a hover resting under the pointer is hidden too, so only the ring shows; the next pointer move
  brings the glide back in place. It is off on touch, under reduced motion and in forced colours. Each item paints its own
  pill otherwise, which is also how it looks with no script: in at once, out over `duration-fast`. In forced colours the
  hovered item is `Highlight` with `HighlightText` and no backplate.
- **Touch and density.** A row is at least 48 tall on touch. Compact steps the pill down to 40 (a 40px rail circle), with a
  floor of 44 on touch, so a row is still 48.
- **The second size** (`Nav size="sm"`): a quieter list under the main one, such as recent items, saved views or a workspace's
  projects. The same item, hover, glide, current page, ring and rail, a step smaller: a 32px pill (`size-control-md`), the label at
  13/18 (`text-sm`), the glyph at 16, 8 before the glyph and 12 after the label (12 either side with no glyph), 8 between, and a count
  at 12/16. Each row still carries 2px above and below its pill (a 36px row). Under the main list it starts `space-4` below it. Compact steps it to 28, and on touch it is 44. In the rail
  it is a 32px circle on the same centre line. It is the main list's size that marks the main list: never two main lists, and never the
  small size for the app's own destinations.

### Links and rows

The link card and tile, the directory, the big link rows, the arrow link, the back link, show all and the copy button with words (DECISIONS 152: the council
voted, four members, 3 of 4 deciding, on the owner's handoff, from his approved site prototypes; the implementation hasn't been reviewed by the panel). Candidates D5a, D5b, D5c, D6 and X8.

- **The arrow.** After a link, card or row that goes on in the site: the core `arrow-right` (16px; 24 on a card, 20 under 720). Before a
  back link: `arrow-left`. Up-right (`external`) is the new-tab cue and nothing else, so a link, card or row that opens a new tab draws
  that in the arrow's place, never both. Secondary ink at rest, primary on hover and focus; it travels 2px (`space-0-5`) in its own direction
  over `duration-base` on `ease-out`, not under reduced motion (vote 2, no majority: the prototype's picture lift on a tile is dropped, a 2-2 tie
  that kept the option with less change). In a right-to-left page it turns and travels the other way.
- **The link card** (`LinkCard`) is one link round a media window, a heading, a sentence and a state; no rim, no level (not a `Card`). The
  heading is the display role by default; on an app page `titleSize` is `md` or `base`, with a 16px arrow and the foot a step down (cimip-gaps-3 T1:
  the title 16/24 or 14/20 at 600, `space-4` or `space-3` above it under media and none without, `space-4` to the arrow, the foot `text-base` or
  `text-sm` `space-2` or `space-1` below, `space-4` apart, and a 44px hit area on touch with no change to layout); the sentence and the state sit on one baseline `space-8` apart and stack under 720. **The tile** (`LinkTile`)
  is a link round a picture, a brand line, a name (`text-md`, 500, a real heading, underlined on hover) and details, with a foot row outside
  the link, because a link cannot hold a button. Link radius 6 so the ring has a shape.
- **The directory** (`DirectoryList`, `DirectoryRow`): a head, then rows ruled by `border-divider`, each one link of three fixed columns:
  the name (600) and the state (end-aligned, tabular) at 160px (`size-description-label`'s value) and the sentence the rest; one column
  under 720 with the state starting. A row is `size-row` (56px, a new token) at least. **One list with one name, always.** Text is `text-md`
  (DECISIONS 152, consent row 1: the prototypes' 15px). **The big link rows** (`BigLinkList`, `BigLinkRow`): one line, 600, `text-2xl`
  and `text-3xl` from 1024 (the prototype's fluid 22 to 36 is gone: no clamp), two columns from 720 to 1023.
- **The arrow link** is `Link` with `arrow="end"` or `"start"`: no underline, 500, `text-md`, a 44px target, the arrow its cue (WCAG 1.4.1). **The back
  link** (`BackLink`) is a `nav` with one link: `text-base`, secondary lifting to primary with no underline, a 44px target.
- **Show all** (`Reveal`, and `DirectoryList`'s `shown`): a secondary large button under a rule; `aria-expanded` and `aria-controls`; the
  rest is `inert` and hidden while closed. It opens as a grid row going `0fr` to `1fr` over `duration-slow` on `ease-out` and closes at 0.75× on `ease-in`;
  under reduced motion it is simply there. The clip keeps `space-2` beside the rows so a ring is whole and lets go at the transition's own end. A
  keyboard open puts focus on the first new row only once the clip has let go (vote 5, no majority); a pointer open leaves it on the button.
- **The copy button** (`CopyButton`): a `Button` of any variant and size that copies a string. Of words alone it says its words, then
  "Copied" for 1500ms, both centred in one `Reserve` cell so its width never changes. A copy control with a glyph (`CodeBlock`,
  `Terminal`, the skill's `[data-copy]` with a glyph) keeps its words: its glyph is the check for 1500ms after a write that succeeded,
  and the close after one that was refused. An icon-only copy does the same: the check, or the close, for
  1500ms. Copy and check are the drawn pair and change as the icon-only copy does (the morph at
  `slow` on `ease-out`, at once under reduced motion; the skill swaps at once); copy and close are not a pair and crossfade over
  `duration-fast`. Each has a visually hidden `role="status"`. It says
  Copied only after the write succeeded; a refused or missing clipboard leaves the button as it was.
- **A cut table cell that holds a link** is unchanged (vote 7: no majority, so DECISIONS 142 stands: no plate).
- **Values the builder chose where the ballot gave none, and the council left standing** (DECISIONS 157: no member objected): the link card's spacing (`space-10` above the heading, `space-5`
  before the foot) and heading size (the `display` role), the directory's column gap (`space-6`) and head spacing (`space-3`), the show-all rule's padding (`space-4`),
  the tile's foot gap (`space-1-5`); the prototypes set these on the site's own unit grid, which is not ported.

### The address and history

Basalt adds no router, no query library and no hook that writes the address (m7, DECISIONS 405 and 409). Its seam is controlled values and
real links. **No Basalt component calls `history.back()`, pushes, replaces or listens for `popstate`**: `Dialog`, `Sheet`, `Drawer` and
`Stepper` stay controlled, and an app makes one routed by deriving its `open` or `value` from the address.

| What changes | In the address | Written by |
|---|---|---|
| A destination: a page, a linked view (`Nav`, `LinkTabs`, a link) | path or query | push, by a real link |
| A record opened over a list | path or query | push, by a real link |
| The page of a list (`Pagination`, `ListBand`) | yes; page 1 writes nothing | push, by a real link (`hrefForPage`) |
| Filters, committed search text, sort, page size | yes; a default writes nothing | **replace**, and the page returns to 1 in the same write (page size: the page holding the first row, in the same write) |
| A panel of one view (`Tabs`), a step of one task (`Stepper`) | only as a mirror, so a reload keeps it | replace; never push |
| Menus, popovers, tooltips, the command menu, alert dialogs, task and form dialogs, toasts, expanded rows, hover, focus, half-typed text, a pane's scroll, a table's selected rows | never | |
| Secrets, tokens, a form's answers, anything personal | never | |

- **A linked view is `LinkTabs`; a panel is `Tabs`.** If each choice must be copied, opened in a new tab and stepped by Back, it is a link.
  `Tabs` keeps its tablist for panels of one view, and gets no `hrefForTab` (in development it warns on a `value` that matches no tab).
- **Filters replace.** A reader refining a list is not travelling; five chips must not be five presses of Back.
- **Page numbers push.** Paging is the one list act a reader treats as going somewhere.

**Who answers Back.**

| Surface | Browser Back |
|---|---|
| A routed record: a detail in a `Sheet` or `Dialog`, or the page a `Drawer` becomes under 720 | closes it; Forward opens it again |
| A routed flow, each step its own address | the step before |
| Task and form dialogs, `AlertDialog`, the command menu, the search dialog | leaves the page, and the dialog with it |
| An in-flow `Drawer`, a `Tabs` panel, a step of one task, a pushed detail in the command menu | leaves the page; their own Back controls go back inside it |
| Menu, popover, combobox list, tooltip, toast | never theirs. A toast is never closed by trapping Back; one whose home is the page goes when the page does |

1. **Open from a real link** to the record's address. Opening pushes exactly one entry.
2. **The entry says where it came from.** The app marks the pushed entry in its own history state (`history.state`, or its router's
   location state): that it was opened from the page beneath, and which record it is. Every later replace on that entry carries the mark
   forward. Nothing about this lives in a variable: a flag set at open is wrong after Forward and after a reload.
3. **Open is derived from the address**, in render, and a traversal is rendered once. A close control changes only the address.
4. **Close, Esc and the scrim** read the current entry's mark. Marked: go back one entry (the sheet closes when the address changes).
   Not marked (a pasted link, a new tab): replace the entry with the parent's address. Never `history.back()` on an unmarked entry: that
   leaves the site.
5. **Back from a pasted link is the reader's real history.** The app does not invent a parent entry.
6. **Focus after closing** goes to the link that opened the record if it is still there, else to that record's row in the list, else to the
   list's heading; never to nothing. `Dialog` and `Sheet` take it as `finalFocus`, and so does `Drawer`.
7. **Only the outermost routed surface has an entry.** A task dialog inside a routed sheet adds none: Esc closes the inner one, Back closes both.
8. **Text entered in a routed surface does not hold Back.** No "discard changes?" step and no traversal guard. An app that must not lose it
   saves a draft.
9. **A routed flow:** Next pushes; the flow's own Back goes back one entry when the step's entry is marked, else replaces with the step
   before; an address for a step whose earlier answers are missing replaces to the first unfinished step; Done replaces the last step with
   the result. After Done, every step of that flow replaces to the result, so Back cannot reach a live Done again. The app owns completion
   and drafts; a replace alone does not stop a second send.
10. **A step of one task** (`Stepper` inside a page or dialog) writes no entry. It may be mirrored by replace.

**Deep links.** Not everything held in state belongs in the address: working state in a shared link turns Back into a tour of it. The test
is this: **paste the address into a new window, with nothing in memory or storage, and the same view renders**: the same page, filters, sort,
list page and open record. A reload is the same test. Reading an address:

- Read the real path and query; never assume the page the app last showed.
- A value the app owns is checked against what exists: an unknown filter value is dropped; a page that is not a whole number from 1 up
  (`2x`, `-4`, `abc`) is 1, and one past the end is the last; an unknown panel or step is the first. A broken value never blanks a page.
- Each correction is written back by **replace**, so the address never keeps a value the view does not show and Back cannot loop through it.
- A write keeps what it does not own: other query keys, the fragment, and the entry's history state.
- Defaults write nothing. A set repeats its name (`?status=a&status=b`) in the options' order; never a comma list.
- Anchors are deep links: a shipped `id` on a section or heading stays.

React `Tabs` listens for no fragment (generated panel ids, several groups on a page). Copying a link is the app's `CopyButton`.

## Site structure

The site header, its narrow menu, the app shell and the phone tab bar (decision 96; the council voted 8.5, 8.5 and 8, a three-member
round; the owner's ordering of the build is in DECISIONS 93). The components are `SiteHeader`, `AppShell`, `AppHeader`, `TabBar`,
`TabBarItem` and `TabBarMore`, with `Sheet side="top"` and a `NavItem` without a glyph as the two additions to what shipped. The layout
lengths are tokens (see [Layout](#layout)), and the two breakpoints are written as numbers in range-syntax media queries, which cannot
read a custom property, each with a lint exception that names its token.

**Status:** decided by the council (DECISIONS 96); the implementation has not been reviewed. The capped shell, the pane, `Nav`'s second
size, the primary kept under 720 and the facts under the title were decided by Opus on the no-council path (DECISIONS 226 and 265; found
by CIMIP, cimip-gaps-2 batch B4); the code review is Astra's and the owner sees the pictures before merge.

### The site header

The one smoked bar of a marketing or docs site: the shipped `basalt-chrome`, with its opaque fallback, and used once per viewport.

- **The bar** is 56px, border box, its 1px hairline inside, at every width and every density (compact shrinks what sits in the bar,
  not the bar). The top safe area is padding above it, so the bar's sticky offset and the page's `scroll-padding-top` are 56 plus the
  inset (`scroll-padding-top` also adds a step, `space-4`). Its inline padding is the gutter (`space-6`, `space-4` under 720) or
  `env(safe-area-inset-left/right)`, whichever is larger, and the inner row is 72rem wide.
- **The order:** the brand, the links beside it (start-aligned, never centred), a spacer, then the actions.
- **The brand** is the 32px header lockup an app passes in (`brand/` ships them), a link home in a target at least 44 by 44 (a mark with no word keeps the 44 width,
  the mark at its start), with no wash; its ring is the control ring at +2 round the lockup, radius 6.
- **The links** are `text-base` (14/20) at 400 in `text-secondary`, each on a 32px hugging pill (`radius-full`, `space-3` either
  side). Each link's hit area is 44px tall at every pointer, with 2px either side of the pill, so pills are 4px apart and
  neighbouring hit areas touch and a pointer crossing between them never leaves a link.
- **Hover** is the pill at the selected wash with the ink to primary. One shared pill glides between links with `Nav`'s rules
  unchanged (in place on entry, frozen and faded on leave, hidden by the first key, off on touch, under reduced motion and in
  forced colours, where each link paints its own).
- **The current page** is primary ink at 600 with its 600 width reserved, no background, no underline, no bar, and
  `aria-current="page"`. **Focus** is the control ring, 2 at +2, round the pill. **Forced colours** are `Nav`'s rule: the current
  page keeps its 600, and hover is `Highlight` with `HighlightText`.
- **A navigation menu** (`NavigationMenu`, DECISIONS 497) is this row with groups. A group's trigger is one of these pills, a button, with the core chevron at 16
  `space-1` after its words in the link's ink; while its panel is open the trigger keeps its pill and primary ink and the chevron has turned half a turn. The panel is
  a popup at its opener's level plus one, `radius-lg`, the rim, `shadow-overlay`, `space-1` of padding: an optional featured tile (`surface-sunken-strong` at radius 8,
  `size-menu-min` wide) and the links in two columns as the popup's two-line rows (the one popup row, each at most `size-popover-max`), lit on hover by the plate and
  the ink step, focused by the control ring at +2; the current page is primary at 600 with no plate. It opens on hover, a press, Enter, Space or the down arrow, and Esc
  closes it. It is a module of its own, so `SiteNav` and the header never carry Base UI's navigation menu. Under 720 its links leave the bar as `SiteNav`'s do.
- **The end cluster** is, in order: `LoopsToggle`'s icon form (only on a page with an ambient loop or a loop that can run past five seconds), up to two tools (ghost icon controls that stay at every width: a search trigger, a basket; `SiteHeader`'s `tools` slot), and at most one primary Button. Never a danger Button. The loops toggle is first and stays in the bar at every width; the narrow menu has its own row for it (below). The theme choice is in [the site footer](#the-site-footer), not the bar: the header has no theme control (`themeToggle` is deprecated and kept for one release). A count beside a tool is not decided here (D11d, in the Controls batch). **Status:** decided by the council (DECISIONS 146, 3 to 0, the loops toggle's place 2 to 1); the implementation hasn't been reviewed.
- **How many links:** they must fit at 720 beside the brand and the actions, five at most; the rest go in the footer. This is a rule
  for the site, not something the component measures.
- **The skip link** is the page's first stop, unseen until it has focus. With a sticky bar it then hangs under the bar, `space-2` below
  the bar's line, on the brand's start edge at every width, so it covers nothing the bar holds and the bar never moves; without a bar it
  sits at the page's top start. It reads the bar's real bottom edge from script when it takes focus, and again on scroll and resize while it holds focus, so a bar that is not at the top of the viewport (a notice above it) is still cleared; with no script or no bar it is where the stylesheet puts it (DECISIONS 142). It leaves the flow, so it floats as a tooltip does: level 3, the rim, `shadow-overlay`, radius 8, and its
  ring (+2) stays under the bar's line. Otherwise it looks like a link: primary ink, the input-boundary underline brightening on hover.
  **Status:** decided by the council (DECISIONS 138) and approved by the owner (DECISIONS 139); the implementation has not been reviewed.
- **The opaque form** is the same bar on `surface-page` with no `backdrop-filter` (`solid`), for a product whose content does not
  scroll under it (N1's chrome is solid, DECISIONS 1; whether that covers N1's sticky header is the owner's open question, so until
  he answers N1's header is solid).

### The narrow menu

Under 720 the links and the primary action leave the bar; the brand, `LoopsToggle` and the tools (when the page has them) and a Menu button stay. The trigger is the icon only (DECISIONS 146 C, 2 to 1). The bar's buttons are
44px whatever the pointer, radius 8.

- **The trigger** is a ghost icon button with the core Menu glyph at `IconButton`'s own 16px, named "Menu", with `aria-expanded`,
  `aria-controls` and `aria-haspopup="dialog"`. It morphs to Close over `duration-slow` (the drawn pair).
- **The menu** is `Sheet side="top"` on Base UI's Dialog, so it keeps the dialog contract: a real focus trap, an inert page, Escape,
  focus return. It has the scrim, level 1, `shadow-modal` and bottom corners of 16 (`radius-xl`). Its first row redraws the bar in
  place: the brand, the tools if the bar has them and Close on the Menu button's exact box, with a divider under it. When the page has a loops toggle (the
  site header's `loopsToggle`, passed once), the next row, below the band and before the links, is `LoopsToggle`'s Button form, the pressed
  toggle "Pause animations" at the band's own gutter and 44 tall: the open menu covers the bar, so this is how the hold is reached while it is
  open, and it is the same control, so it and the bar's icon always show one state. The icon is not added to the band. A page with no
  loops toggle has no such row, and nothing else in the menu moves. The HTML skill's narrow menu has the same row (DECISIONS 148): when its bar has a `[data-loops-toggle]`, the first row after the band is the pressed-toggle button "Pause animations". (Decided by the council, DECISIONS 143, 2 to 1; the implementation hasn't been reviewed.) The list unrolls beneath from the
  band's edge. It is as tall as its content and scrolls inside at the viewport's height (`overscroll-behavior: contain`); the page
  under it does not scroll.
- **Its rows** are `Nav` rows without a glyph (`NavItem` takes `icon` optionally): the 48px pill at 18/26, primary at rest, the
  current row at 600, each row at least `space-1-5` from the sheet's edge so a ring never clips. The bar's one action sits at the
  foot, full width, 44px.
- **Focus:** on open, focus lands on Close. Escape, the scrim, Close or a link closes it, and focus goes back to Menu. Widening past
  720 closes it and focuses the current link in the bar.
- **An account** (`SiteHeader account`, cimip-gaps-3 T5): for an app page under a site header, one ghost control (a `Button` or `IconButton` that opens a
  `Menu`), named for the person. From 720 it is last in the bar (`loopsToggle`, `tools`, `action`, `account`), hung at the end. Under 720 with a narrow
  menu it leaves the bar and is a row of the menu, under the links and above the foot's action: the same control, at the band's gutter, 44 tall, a
  divider above it; with no narrow menu it stays in the bar in Menu's place. It is drawn in both places and the stylesheet shows one, so it takes no `id`
  and mounts twice. The page under it: `SitePage` > `SiteHeader` > `AppPage` > `AppPageHead`, then `AppSections` > `SiteFooter`. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.

### The site footer

The end of every site page (`SiteFooter` and `SitePage`; the HTML skill's `.site-footer` and `.site-page`, in its `topbar` module). **Status:** decided by the council (DECISIONS 146 A, a three-member round); the implementation hasn't been reviewed.

- **It sits on the page at level 0:** no fill, no rim, no shadow. One 1px `border-divider` runs the width of the row, never full-bleed, with half a section gap above it (64 from 1024, 48 from 720, 32 under) and `space-8` inside.
- **The order:** the brand, an optional sentence (at most `size-prose-width`) and `SocialLinks`; the links; then the base, the legal line and the theme choice. The legal line (tertiary, 13/18) and the theme choice are required.
- **The links** are a line (one unlabelled list of up to six, beside the brand, start-aligned as in the bar) or labelled groups. Each is the pill link at `sm`: a 28px pill in a 32px hit area on a fine pointer, 44 on touch, at 13/18, hung so the words start on the group label's edge (never closer than `space-1-5` to the gutter's edge). A group label is an `h2`, 13/18 at 500 in primary, in sentence case, never uppercase or mono. All the links are one `nav` named "Footer".
- **From 1024** the brand takes tracks 1 to 4 and the groups tracks 5 to 12, four a row (2 to 1: opus had tracks 1 to 3 and three a row); from 720 the brand takes the row and the groups sit under it, four a row. **Under 720** a labelled group is a disclosure: a 44px row with the label and the core chevron, a divider between, closed unless the group holds the current page; without script every group is open, two a row. Eight closed groups are one phone screen.
- **On a short page** the footer sits at the window's foot (the page is a column at least `100svh` tall, `SitePage`); on a long page it ends the page.
- **The site's own:** its words, which groups and links, the note, the brand, the legal text, and what the footer sits on.

### The theme choice

Three states, System, Light and Dark, where System is nothing stored (DECISIONS 146 B; **Status:** decided by the council; the implementation hasn't been reviewed). In the site footer it is a radio group in the segmented control's drawing, labelled "Theme" (`ThemeChoiceControl`; the skill's `.theme-choice`): one tab stop, the arrows move and choose, Home and End go to the ends; the chosen word is 600 in primary on the raised pill with its 600 width reserved. The head script also writes `data-theme-choice` on the root, and CSS draws the chosen word from it before any script, so the right word is chosen in the first frame. In an app with no footer it is a ghost `IconButton` showing the theme in use (a sun or a moon), named for the choice ("Theme: System"), opening a menu of three radio rows (`ThemeMenu`); in a settings row it is the same three-word control. The site header has no theme control. The HTML skill has both forms: `.theme-choice` in the footer, and `data-theme-menu` (a ghost icon button that shows the theme in use, is named "Theme: System" and opens the page's own `.menu` of three radio rows) for a report's bar or an app header; its old two-state `data-theme-toggle` is deprecated and works for one release, as React's `themeToggle` does.

### Parts for a site's own bar

`SiteBrand` (the brand link), `SiteNav` and `SiteNavList` (the pill link list, `md` in a bar, `sm` in a footer, a row or a column, optionally hung), `SiteMenu` (the narrow menu's trigger and sheet) and `useSitePhase` are exported, with `basalt-chrome` for the smoke, so a site that draws its own bar keeps the behaviour (the glide, the 44px hit area, the current page, the first key, the narrow menu's focus) and builds the shape itself. No site's shape comes into Basalt. `SiteHeader` has the slots `brand`, `links`, `tools` and `action`, and never centres. (DECISIONS 146 C, 3 to 0; the implementation hasn't been reviewed.)

### A bar that arrives, or leaves and returns

`useSitePhase` (and `SiteHeader`'s `phase`, the skill's `data-phase-after`): three phases from one `IntersectionObserver` on two 1px sentinels, no scroll handler. **Rest:** the row's slot is in the window. **Between:** the slot has left and the trigger (`after`: the first screen, the hero, its mark) has not reached the bar's line. **Pinned:** the trigger's bottom has passed the line. Where the page is decides the phase, never the direction of the scroll. The header is one element in a slot that keeps the resting row's height; pinned, the same element is `position: fixed` and drops in from above its own top edge over `duration-slower` on `ease-out`, leaves at 0.75 on `ease-in`, and fades under reduced motion (opacity only). The observer's root margin is long downward, so a jump past a sentinel that starts below the fold still counts; a jump past the line (an anchor, `scrollTo`, a restored scroll), the opening state and a return to rest straight from pinned switch at once; a turn mid-exit travels back from where the bar has reached. Focus inside the bar holds it while the page is between. The focused skip link is `space-2` from the window's top while the page is between. An anchor lands at the bar's line plus `space-4` in every phase (`scroll-padding-top` on the root). The site's CSS restyles the row and the bar by `data-form="row" | "bar"`. (DECISIONS 146 D; the implementation hasn't been reviewed.)

### The brand's lockup

`lockup={{ x1, x2 }}` on `SiteBrand` (and on `SiteHeader`) takes the two header drawings `brand/` ships (`lockup-header-1x` and `-2x`), each a `viewBox` and one path (`lockupDrawing(file)` reads them from the file's text; its `title` build note is never read into the page), each defined once as a `symbol` and drawn with `use`; the stylesheet shows the 1x drawing and swaps to the 2x drawing from `min-resolution: 2dppx`, so only one is rendered, no file or `id` repeats and no title makes a tooltip. It draws in the text colour, so it stays in forced colours. **A brand file has one way in** (the wording audit's W1): every file in `brand/` carries a `<title>` build note, which a browser shows as a tooltip inside a link and can announce, and the files are never edited. In React a file's text goes in as `<BrandSvg source={file} />` (or through `lockupDrawing(file)` for a lockup, above): its title is dropped when the text is read, and the drawing is `aria-hidden`, `focusable="false"` and `pointer-events: none`. In the HTML skill an `<svg data-brand>` is finished by `compose.mjs` the same way, and `sites/build.mjs` does it for every `brand/` svg it includes (`brandSvg`): the root takes `aria-hidden="true" focusable="false" data-brand` and the title is removed, and nothing else of the drawing changes. The link round it carries the name (`aria-label`). The quiet zone round a lockup on art is the headroom check's: it reads each `data-quiet` box grown by `space-1-5` on every side, so a zone needs no CSS. (DECISIONS 146 F; the implementation hasn't been reviewed.)

### The app shell

One grid, and the document scrolls: the page is never moved into an inner pane of its own. Pages set `scrollbar-gutter: stable` (the
shell sets it on the document it is in). A page's own pane beside it (`PaneLayout`, below) is the sidebar's pattern, sticky and scrolling
only what overflows it, and the document still scrolls the page.

Under a mouse or trackpad the shell's document does not bounce past its ends on the block axis (`overscroll-behavior-y: none` on the root, for
a fine primary pointer and no touch screen; m7, S3). The inline axis is never touched: it is the browser's swipe between pages. A site page and
a report keep the platform's bounce. An app that wants it back sets `overscroll-behavior-y` on its own root.

- **1024 and up:** a 256px sidebar on `surface-page`, edged by a 1px `border-divider`, sticky at `100dvh`, its list scrolling inside
  only when `Nav` overflows. Its brand band is the header's 56px, level with the header, and draws no line of its own. `Nav` with its
  groups, and account items (a second `Nav`) pinned to its foot.
- **720 to 1023:** the rail, 72px: `Nav`'s collapsed form (the 48px circle, 12px either side), the label as name and tooltip, counts
  spoken. There is no collapse toggle. The shell hands `Nav` the rail, so the app does not measure.
- **Under 720:** no sidebar and no rail: the phone tab bar.
- **The header** (`AppHeader`) spans the content column only, never the sidebar, and its line ends at the sidebar's edge. 56px,
  sticky, smoked by default. It holds the page title (the page's `h1`) at 18/26, 600, then the actions at its end. On a phone it spans
  the full width with the same geometry, still sticky. The page's main is capped at 72rem (the site header's row length) and
  start-aligned. Its **opaque form** is the same bar without the layer (`solid`): only one
  smoked surface per viewport, ever.
- **The primary under 720** stays in the bar with its words, 44 tall and radius 8 like the bar's other buttons; the title gives way to it
  (the title is cut first, never the action). An app keeps the primary's words short. It does not go into the tab bar, which is
  navigation, or a sheet, which would hide the page's main action behind a second press; the site header's moves into its narrow menu
  because that menu exists, and an app's bar has none.
- **Facts under the title** (`facts`): one line under the `h1` of what the page is about at a glance, such as a reference, a status (a
  plain `Badge` with its `status`, so a word says it) and a time. 13/18 (`text-sm`) at 400 in secondary ink, joined by dots (`DotLine`:
  drawn as dots, read as commas), cut with an ellipsis from its end, never wrapped, so an app keeps them short and puts them in order of
  importance (on a phone the line has about half the bar). The title (26) and the line (18) are 44 together, centred in the
  56px bar at every width, so the bar never grows. Only primary and secondary ink sit on the smoked bar. The facts are not in the heading.
- **The capped form** (`capped`): the whole shell, sidebar and page together, at most `--basalt-shell-width` and centred in the window,
  so on a wide display the navigation and the page stay together and the space is shared by both sides. The width is
  `size-sidebar-width` plus `size-page-width` (1408px at 16px text): **at the cap the page is exactly its own 72rem cap**, and under the
  cap nothing differs from the uncapped shell. In the capped form the page fills its column, so an app that sets `--basalt-shell-width`
  on the root for another cap widens the page with it. The header spans the content column as always and so ends at the shell's end;
  the margins either side are the page. The skip link moves in with the brand: in any app shell it starts on the brand link's start edge
  (the sidebar's `space-3` and the band's `space-1-5` + `space-3` in from the shell's start from 1024; the 44px link centred in the rail from
  720; the gutter under 720, where the bar has no brand), as it does under a site header. Under 1024 the window is narrower than any cap.
- **A page with a pane** (`PaneLayout`): a column of `size-sidebar-width` at the page's end, the gutter between, that stays in view. It
  is sticky `space-6` under the bar, at most the window less the bar, `space-6` above and `space-16` below (the main's own foot, so read
  to the page's end it never slides under the bar), and scrolls inside only when what
  it holds is taller (`overscroll-behavior: contain`), as the sidebar does; while it overflows it is a tab stop so the keys can scroll it.
  It keeps `space-1-5` round its content so a ring never clips, and it is positioned, so a visually hidden label inside cannot stretch
  the page. It is a `region` named by the app (`paneLabel`), at level 0 with no fill or rim of its own: what it holds groups by space and
  dividers. It answers its own width: beside the page from `size-sidebar-width` + `size-gutter` + `size-breakpoint-container-lg` =
  920px, so the page beside it is never under 640; narrower, it follows the page in the flow with no height of its own. The page comes
  first in the source, which is the reading order at every width. In print it is in the flow. **What scrolls a part inside it** is the
  pane while it sits beside the page and the window while it follows the page: `usePaneScroller()` returns the pane's element or `null`
  (the skill's pane carries `data-scroller` while it scrolls), so a part that follows scrolling, such as a list's band or a back-to-top
  control, names its scroll owner from it and never assumes the window. It holds supporting content (a summary,
  details, a checklist, an outline), never the page itself.
- **The foot** (`foot`): a band pinned to the content column's bottom that holds still (a message field, an action bar). See
  [The keyboard and what is pinned](#the-keyboard-and-what-is-pinned).
- **The app page's rhythm and ladder** (`AppSections`, `AppSection`, `AppSectionHead`, `AppPageHead`, `Cluster`; cimip-gaps-3 T5). The heading ladder of
  an app page: the `h1` at 18/26 and 600 (the bar's title, and `AppPageHead`'s), a section at 16/24 and 600, a sub-section at 14/20 and 600. **A head's size
  comes from its position, never its outline level:** `level` sets the tag alone (2 at the top, 3 in a sub-section, one more per depth to 6; a record
  sheet's sections pass `level={3}` and keep 16/24). Sections are `space-12` (48) apart from 720 and `space-8` (32) under it; inside a `TabsPanel`
  `space-10` (40) from 720, by position; sub-sections `space-8` at every width. A section is its head then its body, `space-4` apart, and is named by its
  head. A head's description is 14/20 at 400 in secondary, `space-1` under the title, at most the prose width. **A head's actions** are `sm` controls at
  its end, a wrapping row whose every row takes its height in the flow (never a fixed height), so nothing reaches over the title, the description or the
  body. The head answers its own width: under 480 the actions go under the text, at the start, `space-2` below; from 480 they are beside it (the text
  keeps at least 340), their first row centred on the title's line by a margin that is never positive where controls are drawn at their own size (one
  row adds 0px), and where they are drawn at 44 the head's first line is 44 and the title takes the difference above it. A top-level head in the
  shell's `main` hangs a last ghost control with `edge="end"` on the page's line; in a `Card` it does not hang. The shell's `main` keeps its `space-6`
  above and `space-16` below; nothing adds them twice. `AppPageHead` (the page's own head: its `h1`, its facts wrapping, its actions) is `space-8`
  above the page from 720 and `space-6` under 720. `Cluster` is a wrapping row of controls, `space-2` apart. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **A long page title on a phone** (`AppHeader phoneTitle="page"`). The bar never grows and never takes two lines. Under 720 the bar's `h1` and facts
  are not drawn (it keeps its 56px and its actions) and the title is the page's: an `AppPageHead phoneOnly` the app puts first in the shell's `main`,
  with the same title and facts, so the `h1` is inside the landmark, after the banner, where the skip link lands. The bar, `space-4`, the title and
  facts, `space-6`, the page. Once the page's title has passed under the bar's real bottom edge the bar echoes it (the bar title's drawing, one line,
  cut, hidden from assistive technology), fading in over `duration-fast` (opacity only, the same under reduced motion); with no script it stays
  hidden. Both headings are in the markup and the stylesheet shows one, so one `h1` is exposed at every width with no change at hydration;
  `shownHeading` gives `useRouteFocus` the one shown, and focus follows across 720. `title` is optional: without it the page gives its own `h1` with
  `AppPageHead`. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **The rail at every width** (`rail`): from 720 the 72px rail, never the sidebar, with everything the 720 to 1023 rail does; under 720 the tab bar.
  Capped, the default cap is `size-rail-width` plus `size-page-width` (1224px); an app's own `--basalt-shell-width` wins. The skip link starts 14px
  in from the shell's start. There is no collapse toggle. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **A banner** (`banner`): a `ConnectionBar`, a direct child of the content column after the header and before `main`. See
  [Logs, status and forms](#logs-status-and-forms).
- **The lockup and a shared note** (`AppBrand`, `AppFootnote`, `footnote`). `AppBrand` is the mark in a square seat (36 with a second line, 32
  without; Basalt draws no box, fill or rim round it), `space-2-5`, then the name at 14/20 and 600 over a second line at 12/16 in secondary (never
  tertiary: it also sits on the smoked site bar), each one line, cut; the link's whole name is `brandLabel`. In the rail only the mark is drawn, at
  32. The brand's 32px lockup in a header takes a minimum height of 32, so it draws as before. `AppFootnote` sits in the sidebar under the account
  items and above the version, on the nav glyphs' start edge, a divider on top with `space-3` above and below it: a first line at 12/16 in
  secondary, a `detail` at 12/16 in tertiary (secondary under more contrast), a ghost `sm` action at the end; in the rail its `railTrigger` alone (the
  app's ghost `IconButton` opening its own `Popover`), centred above the version; under 720 a row of More's sheet. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **Safe areas:** the page's viewport meta needs `viewport-fit=cover` for `env(safe-area-inset-*)` to work; without it the insets
  read 0 on a phone. (The HTML skill's compose writes `viewport-fit=cover` into the page's viewport meta whenever the page uses a module that needs the insets, such as the phone tab bar.)

### The phone tab bar

- **The surface** is solid `surface-page` for every product, a hairline on top, no shadow and no blur; `Canvas` with a `CanvasText`
  line in forced colours; not shown in print. The header is the one smoked surface, and nothing translucent sits under the thumb.
- **Height:** 56 with the hairline inside, plus `env(safe-area-inset-bottom)` below and the side insets in landscape. Content pads
  past it by the bar, the inset and `space-6`. At phone widths the toasts hang from the header, never over it (DECISIONS 274). A cell's glyph circle sits 2px below the cell's top, with the label under it.
- **The cells:** three to five equal, each a link filling its cell, with `aria-current="page"` on the current one, in a `nav` named
  "Primary", never a `tablist`. Each is the glyph at 24 over a 12/16 label, always both; glyph and label are primary ink at rest, the
  label at 400. The current one is the selected glyph and the label at 600, with no wash, no pill and no bar.
- **Press and hover** are a 32px circle at the selected wash behind the glyph; the first key hides it. **Focus** is the control ring
  inset by its own width on the full cell (the flush-field rule: the cell is itself a link and meets the screen's edge).
- **A new-activity mark** is a 6px dot in the label's ink at the glyph's top end, its words in the link's name. Counts are spoken,
  not drawn. `dotKind="direct"` rings it (the notification centre's ringed dot, in primary ink): something new is addressed to the
  reader, and the words say so ("3 unread, 1 for you"). It is separate from `current`: the filled glyph still means the current page.
- **More than five destinations:** four, then More, a button that opens the bottom `Sheet` with the rest as `Nav` rows. More takes the
  current look while one of its pages is current, and its name says which.
- **More's other rows** (cimip-gaps-3 T5). `TabBarMore before`: rows that are not destinations (the "Pause animations" Button), under the sheet's
  title and above the `Nav`, a divider under them, each full width and 44 tall on the rows' inset, outside the `nav` landmark; a press on one leaves
  the sheet open. The shell's `footnote` is a row above the version row: the same lines, at least 44 tall, the action at the end. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.

### The keyboard and what is pinned

What covers the window's edges, so that nothing a reader needs is under it. Status: decided on the no-council path (DECISIONS 226 and 265,
cimip-gaps-2 batch B5); not yet reviewed. Found by CIMIP and CoachStakk.

- **An on-screen keyboard.** On iOS and iPadOS, and in Chrome and Edge on Android, a keyboard covers the window's bottom and only the visual
  viewport shrinks; `100dvh` does not. While one is up (the visual viewport is at least 120px shorter than the window, at a scale of 1, so a
  pinch or a browser's own bars are not one) the root carries `data-screen-keyboard`, `--basalt-keyboard-inset`, `--basalt-viewport-top` and
  `--basalt-viewport-height`, and what is fixed to the window is laid out on what is seen. **Chrome is covered:** the tab bar and the phone's
  status bar are not drawn, as a platform's own bars are covered, and `--basalt-bottom-offset` is 0. **The task rides above it:** the foot stands on
  the keyboard (from 720 the toasts do too; under 720 they hang from the bar); a bottom sheet stands on it at 90% of what is seen; a side sheet, a full-screen form and the sidebar are what is
  seen; a dialog is centred in it; a held form keeps its top while it is seen; the command menu hangs from the top of what is seen; the header and a
  band stuck under it stay at the top of what is seen; the safe area the keyboard covers is not padded. The root's scroll padding adds what the
  keyboard covers, the field that raised it is brought out from under what is pinned, and a page scrolled to its end stays at its end. Popups
  anchored to a field (a select, a combobox, a menu) are Base UI's, whose placement reads the visual viewport: they flip or shrink above the keyboard
  (every popup's placement is in [Placing a popup](#placing-a-popup)).
  A page with `interactive-widget=resizes-content` never has one (the window itself shrinks). Nothing is written while no keyboard is up.
- **Measured pinned sizes.** `--basalt-sticky-offset` and `--basalt-bottom-offset` are fixed values. (The top of what sticks under the bar is
  `--basalt-sticky-top`, below.) A page that pins more (a strip under the bar,
  a list's band from 720, a foot) opts into the measured form (`usePinnedEdges`; `AppShell` does when it has a foot): every element marked
  `data-pinned-edge="top"` or `"bottom"` that is sticky or fixed and drawn now is counted, and the root carries `data-pinned-measured`,
  `--basalt-pinned-top` and `--basalt-pinned-bottom`. They take the fixed values' place in the root's scroll padding (plus `space-4`, as before), so a
  control that focus brings into view is never under them (WCAG 2.4.11), and the toast stack stands above what is at the bottom. Basalt's bars,
  `ListBand`, the tab bar, the status bar and the foot carry the mark (a page's own `.basalt-sticky-bar` counts as a top part without it); an app
  marks its own. A part that carries something outside its own box marks it `data-pinned-extent` (the status bar's message band, stacked above it
  under 720), and the cover is the union. A part that becomes pinned or stops (a class, a style or `hidden`, with no change of size) is measured
  again.
- **A scroller that is an element** (a pane, a column an app scrolls, a sheet's body) is a scroll owner, and reads the same properties as its own.
  A sticky part is pinned to the box it sticks in (its nearest ancestor that clips overflow), so the measured form writes `data-pinned-measured`,
  `--basalt-pinned-top` and `--basalt-pinned-bottom` on that box, and the stylesheet pads it as it pads the root; a fixed part counts for the
  window. While a keyboard is up, every scroll owner (one that measures its own parts, or any element marked `data-scroll-owner`) also carries
  `--basalt-keyboard-inset`, `--basalt-viewport-top` and `--basalt-viewport-height` as its own share: what of its box the keyboard covers, what is
  hidden above what is seen, and how much of it is still seen, and is padded by them. Its share is written again when the page or any
  scroller scrolls, and when a scroll owner mounts or changes size while the keyboard is up. Custom properties inherit, so a part inside a scroll owner
  (a sticky foot, a band) reads that owner's values and needs no other source.
- **Where things stick under the bar** (cimip-gaps-3 T5). `--basalt-sticky-offset` stays the bar's own height: the header and the sidebar's brand
  band read it for theirs, so it is never zeroed or grown. `--basalt-banner-height` is written on the root by a `ConnectionBar` while it is drawn and
  sticky, and `--basalt-sticky-top` (the offset plus the banner) is the `top` of anything that sticks under the bar: a list's band and its sentinel's
  scroll margin, Back to top's dock, a pane's top and height, the foot's cap, the skip link's fallback and the unmeasured scroll padding. A rule that
  re-declares the offset for a scroller re-declares this with it. Apps use it for their own strips under the bar. Both are derived, not tokens. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **A short window** (cimip-gaps-3 T5; `size-breakpoint-short`, 480, a window's height). Under 480 CSS px of height **nothing is pinned to the window's
  top or bottom**: a 56px bar, a 56px tab bar and one 44px foot row would be more than a third of the window (a phone held sideways, 320 by 225). The
  header (`AppHeader`, `SiteHeader`, keeping its fill and height; one with `phase` stays in its slot), a page's own `.basalt-sticky-bar`, a
  `ConnectionBar`, a list's band, the foot (no cap: it ends the column), the tab bar (in the flow at the end of the shell, still in the landmark
  tree) and the status bar (its message band in the flow above it) all scroll with the page. `--basalt-sticky-top` and `--basalt-bottom-offset` are
  0, so the scroll padding is `space-4` at both ends; the offset itself is untouched. The sidebar, the rail and a pane stay beside the page. The skip
  link hangs under the bar while the bar is in view and `space-2` from the window's top otherwise; phone toasts hang `space-4` from the top once the
  bar has gone. The rules win in every state (a keyboard, a foot, a banner, a phase) by specificity. An app that pins a bar of its own with its own
  unlayered rule follows the same query. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **A status bar outside the shell** (`StatusBar pinned`, cimip-gaps-3 T5). From 720 it sticks to the bottom of its column (`bottom: 0`), so it spans
  exactly that column and never crosses a rail or a sidebar: still 44, solid, its divider on top, the bottom safe area as padding. **Its column must
  reach the bottom:** the bar's parent is a flex column at least as tall as what scrolls it, the page above the bar growing (`flex: 1 0 auto`);
  `SitePage` is one. What it covers is measured on the box it sticks in, never written on the root. In `AppShell`'s `foot` a status bar that is the
  foot's only child sits flush (the foot drops its padding and its divider) and is counted once. Under 720 the fixed phone form, and one foot. From
  720 a pinned bar is not drawn while an on-screen keyboard is up. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **The foot** (`AppShell`'s `foot`) holds still: the content column is at least the window's height and the page takes the room between, so on a
  short page the foot rests at the window's bottom and on a long page it sticks in the same place. Under 720 it sits on the tab bar, and on the
  keyboard while one is up; at the page's end the page's last line is above it, never under it. It is a band, not a box: solid `surface-page` with a
  `border-divider` on top (the header is the one smoked surface), no shadow, its contents on the page's width and edges, the home indicator's safe
  area kept where no tab bar holds it. It is never taller than the window less what covers the top and one 44px row; past that it scrolls inside,
  and a tray in it gives way first.
- **The tray** (`Tray`, `TrayRow`) is the rows that wait on the reader (someone asking to join, a change to approve, a reply that is due), docked
  where they work: above a field in a foot, or at a page's head. From 720 it is one level-1 panel (the rim, radius 12), a row each on a divider:
  a mark at the start (a pending `Badge`, an avatar), the words (13/18, `text-sm`, primary; they wrap and are never cut) and the row's `sm` actions at
  the end, at least 40 tall (44 on touch and under 720). The parts share one first-line box (cimip-gaps-3 T5): the words' own line in a row without
  actions, and the height its `sm` controls are drawn at in a row with them (28, 24 compact, 44 where Basalt draws them at 44); the words take the
  difference at the top only, the actions centre in it and the mark is that tall and hangs evenly past it, so a glyph, a badge, a 24 avatar, the first
  line and the buttons share one centre line, and a mark never makes a wrapped row taller. Rows that report (`stay`) stand above the rows that wait,
  and inside each kind the app's order holds (Basalt never sorts by time or name); under 720 the reports are above the band. **Rows hold still under a
  pointer:** while a mouse or a pen is over the tray (its panel, or the sheet's rows) no drawn row moves on screen and the row under the pointer is
  never replaced: a row that leaves keeps its seat (an empty box of its measured height, inert, its dividers kept) unless no live row remains; a row
  that arrives is drawn where it belongs if that moves no drawn row, else at whichever end moves none, else it waits; measured on every change, never
  assumed from where the tray is docked. A row the reader's own press inside the tray brought (Show opening a list, in the press's task or the next) is
  drawn where it belongs at once: the reader asked for it. When the pointer leaves (or the window, or the page is hidden) seats close and every row takes its place,
  at once. Rows are never remounted; keyboard and touch hold nothing. `label` may be a function of what the tray holds (`{ waiting, reporting }`), and
  `sheetLabel` names the phone's sheet. Under 720 the rows that wait are one band, the panel's whole width: a
  button (`aria-haspopup="dialog"`) that says how many in the app's words at 500 and "Show" in secondary, with the hover wash and the flush −2 ring,
  which opens them in a bottom sheet titled with the tray's name; a row that only reports (work under way, a connection) stays a row of the tray.
  Focus is never lost to a row that leaves: the row now at its place takes it (or the one before); after the last the sheet closes by itself and
  focus goes to the app's field (an ordinary close, Esc or Close, returns it to the band). The handoff remembers the focused row itself, not a blur
  event, so it holds where a browser drops a removed element's focus without one. The tray is a named region, not a live region: the app says a new row through its one `StatusLine`.
- **The HTML skill** draws none of these: the keyboard's layout, the measured sizes, the foot and the tray are React's alone (they need a script that
  watches the page, and the skill's pages have no app foot). The skill does take the 44px targets under 720 whatever the pointer.

### Vertical lines

Basalt allows a short list of vertical lines. Each is structure, and none is a selection, sort, active or status mark (the owner's
ruling against the vertical bar is about marks): the 1px divider at a pinned table column's edge while the table is scrolled,
the app sidebar's 1px edge, a meter's labelled target tick, the vertical `Separator` between groups of controls (1px
`border-divider`, as tall as the controls), the edges between a `NumberField`'s value and its steppers (part of the
field's own boundary), a resizable pane's handle (1px `border-divider`, with its grip; `Resizable`), the seam between joined members (1px `border-divider`, 1px `action-primary-text` between two primary members, or two
outline edges overlapped by `size-hairline`; a `ButtonGroup`'s or `ToggleGroup`'s), a diagram's connector (a line that joins two nodes and ends in a head, with its stems, rails and buses), a
sequence diagram's lifeline and the activation bar on it, a frame's sides, a time scale's tick lines and its labelled today line, and a stage list's or a run timeline's connector: a 1px line in `border-input` that joins one stage's
mark to the next. It is drawn between every two consecutive marks, beside an open detail too, and it never fills, breaks, moves or
changes colour with a stage's state: the mark and its word carry the state. A rail's links are horizontal and are not on this list;
they fill as their stage passes, repeating the check before them. A connector is never drawn without both its nodes and its head, and neither is ever a mark of state.
Status: decided by the council and approved by the owner (DECISIONS 138 and 139); the diagram's connector and lifeline decided by the
council (DECISIONS 281, a handoff); the implementation hasn't been reviewed.

## Charts

A series over time, as lines or as bars (decision 101; the council voted 8.5, 8.5 and 8, a three-member round, DECISIONS 93). The
components are `TimeChart` and `ChartGroup` (the name `Chart` stays unexported: it was renamed `Sparkline`, and a test guards it). This page holds every rule the build follows; the colours and lengths are tokens.

**Status:** decided by the council (DECISIONS 101); the implementation has not been reviewed.

**The idea: ink is the kind of value, and shape is which series.** Primary ink means something was observed. Secondary ink means it
was planned. The input-boundary hatch means it is missing. Divider ink is structure and tertiary ink is a label. So no series ever
takes a colour, a lighter ink or the accent: series are told apart by dash, marker and name.

### Text and size

- **Text** is `text-xs` (12/16) everywhere in the chart: the axes, the lane's words, the direct labels and the legend. Axis labels are
  tertiary and every number is tabular. Nothing is under 12px at any width.
- **The chart is laid out in real CSS pixels** at its measured width (a `ResizeObserver`), and never scales text through a `viewBox`.
  It is narrow by its **own** width (under `size-breakpoint-container`, 480px), whatever the viewport.
- **The plot is 240px tall at every width** (`size-chart-plot`). Nothing scrolls sideways.

### Axes

- A line's scale needn't start at zero. A bar chart always does. The 1px `chart-baseline` (`border-input`) is drawn only where the
  scale reaches zero, after the hatch.
- **3 to 6 gridlines** on round steps (1, 2, 2.5, 5 times a power of ten), horizontal only, 1px `chart-grid` (`border-divider`). They
  are decorative: they drop in forced colours, so the plan's `GrayText` is never mistaken for one. There are no vertical gridlines.
- **The unit is written once, on the top tick.** There are no x tick marks.
- **The y gutter** is as wide as the widest label plus `space-2`. Charts stacked in one figure (`ChartGroup`) share one gutter and one
  right margin, so their plots start and end at one x.
- **X labels** are at least 56px apart: every day when there is room (the weekday too when a day is 80px or wider), every k days back
  from the latest for two weeks or less, otherwise Mondays, weekly or every few weeks. The picked day's label lifts to primary and a
  neighbour it would touch steps aside.
- **Two lanes are always reserved, so the plot never moves:** above the plot, the gap's words (one 16px line, two when narrow), and
  below it, the axis.

### Marks

- **A line** is 2px (`size-chart-line`), `chart-observed`, round joins and caps, joined straight, with no area fill.
- **Markers** are 8px (`size-chart-mark`): a disc, a square and a diamond **of equal area**, each ringed 2px (`size-cut`) in the
  panel's own colour, so the ring cuts the marker out of the plan, the grid, the hatch and the other series behind it, but never out
  of its own line. They show when a day is at least 16px wide (two markers); otherwise only the active day, the latest day, the days
  beside a gap and an isolated point keep theirs.
- **A bar** is 60% of its day, from 2 to 24px (`size-chart-bar-min`, `-max`), square at both ends (the end is the value, and a rounded
  end would move where it seems to be). **One series per bar chart:** a second becomes a line over the bars, or a second chart.
- **A day that isn't final** is the same mark, hollow: a 2px outline in observed ink on the surface, with "Today so far" in the legend
  and values written "34 min so far". Hollow means "not final" here as the pending badge's ring does.
- **Zero is a value.** A rest day's 0 draws no bar and reads "0 min". Missing is never drawn as zero.

### Ink and series

- **Every observed series is primary.** Secondary is the plan's alone. Missing is the hatch.
- **Series are told apart by dash, marker and name:** series 1 solid with a disc; series 2 dashed 6 on 4 off (`size-chart-dash`, `-gap`)
  with butt caps and a square; series 3 a round dot every 6px and a diamond. Three observed series at most; past that, small multiples
  on one scale.
- **Direct labels:** each line's name (and the plan's) at its last observed point, in a reserved right margin, 12/16 secondary, only
  when the chart is at least 480px wide and has two or more series. The legend names every series, so they drop when narrow.
- **The accent** paints only the product's one labelled role (DECISIONS 37), with a word, never a series, a bar or a line.

### The plan

The plan is secondary ink, never a series, and never carries a marker: a marker means a measurement happened.

- **A value plan** is a 2px `chart-plan` stroke across each day's whole slot (the meter's tick laid across a day). Equal neighbours
  join. There are no risers: a change is a gap in the line, so a daily plan reads as targets and not as a second skyline.
- **On bars** the stroke is in front of the bar and cut 2px out of it in the surface colour (the meter's tick and its cut, one
  `size-cut`). A cut never hides where a bar ends: above the plan it is drawn only if at least 2px of bar stays above it; below the
  plan, only if the bar reaches through the line.
- **Behind an observed line.** A line hides nothing, and a cut in an observed line would read as a break, which only missing data
  may draw.
- **A band** is two 1px `chart-plan` edges that step with no risers, with the `chart-band` (hover wash) fill between: the fill is
  decorative, the edges carry it. In forced colours the fill drops and the edges stay.
- **Order of drawing:** gridlines, the picked day's plate, the band, the hatch, the baseline, bars, cuts, the plan, the lines (last
  series first), the lane's words, the axes, the direct labels.

### Missing data

- **The hatch** is 1px lines at 45 degrees on a 4px pitch (`size-hatch-pitch`) in `chart-missing` (`border-input`), over the plot's
  full height. In a bar chart it fills the whole missing slot and no bar is drawn.
- **A line breaks** and never joins a gap. No zero is plotted. A known plan still shows across the gap.
- **When one series of several is missing,** the hatch still marks the days, its words name the series ("Watch not observed"), and the
  observed series draws over it, its markers ringed.
- **The reason in words** goes in the reserved lane above the plot, 12/16 tertiary, from where the gap starts: the full words if they
  fit ("Watch not observed · not worn, travel"), then "Watch not observed", then "Not observed". Only the last gap may step back to
  fit, and never over an earlier one. The reason is always also in the summary, the table, the day's accessible description and the date line; the readout's value says 'Not observed' alone.
  **The headline chart** has no legend rows, so whenever it has a gap it shows a "Not observed" key above the plot, the hatch swatch and the words, as the series charts' legend does (DECISIONS 167, Q11a, 4 to 0); a gap whose lane words do not fit is then never a hatch with no word.
- **The table** says "Not observed" in tertiary with no mark (DECISIONS 95), and the reason in its Note column.

### The legend is the readout

- It sits above the plot, under the title and the source line: a date line, then each key. A key is a 16px swatch (`size-icon-sm`)
  drawn like its mark, the name, and its value for the picked day.
- **Nothing moves.** Every value reserves the widest form it can show ("10 h 59 m", "140 min so far", and "Not observed" for a series
  that can be missing), and so does the date line: picking a day changes words, never positions. A gap's reason is
  never in the legend; on that day the date line says it.
- **It returns to the latest day** when the pointer leaves, but **never while keyboard focus is inside the chart**: then the focused
  day is the one shown, whatever the pointer does.
- **The picked day** is a full-height `state-selected` plate behind the marks, its axis date lifting from tertiary to primary, and its
  markers showing even where density hid them. Keyboard focus adds the control ring round the day at +2.
- **Hover, a tap and a key** all pick a day. A tap holds until a tap outside; a sideways drag scrubs; `touch-action: pan-y` keeps
  vertical scrolling. There is no tooltip: a floating box would be a level-3 surface with a shadow over the data it describes.

### Keyboard and screen readers

- **The plot is one tab stop:** a `role="grid"` with `aria-roledescription="chart"`, named by the title and described by the summary
  and a sentence about the keys. It owns one `row` with no box of its own, and each day is a focusable `gridcell` in it with a roving
  `tabindex` (a focus stop needs a widget role; an image is not one), named by its full sentence:
  the day, each series' value or "not observed" and its reason, the plan, and where the value sits against it.
- **Keys:** ← → a day, Page Up and Page Down a week (Page Up is earlier), Home and End the ends. Tab leaves; nothing is trapped.
- **No live region.** Moving focus is the announcement, so a hover never talks and nothing is read twice. The SVG is `aria-hidden`.
- **The key hint** is a legend with `data-kbd-hint`: hidden on touch until a hardware key is pressed.
- **The table** is disclosed in the same figure ("View as table", `aria-expanded`): a still table (fixed layout, the date a pinned row
  header, newest first, numbers end-aligned) with a scroll hint when it overflows.
- **The summary** is a required `figcaption` the app writes: the direction, the extremes, the plan, and each gap with its reason.

### Motion

See [motion](motion.md#charts). A value that changes in place glides with the marks, the scale, its gridlines and labels over
`duration-slow` on `ease-out`; a new peak widens the scale at once and it eases back when it shrinks. The first paint is at rest, unless the
chart is its page's one entrance (see [Motion](#motion)).

### Forced colours

Observed is `CanvasText`. The plan, the band's edges and the hatch are `GrayText`. The band fill and the plate drop. Cuts and rings are
`Canvas`. The baseline is `CanvasText`. The active day is a 2px `Highlight` outline. Line paths keep `fill: none`.

### Chart tokens

| Token | Value | Use |
|---|---|---|
| `chart-observed` | `text-primary` | Lines, markers, bars, the "so far" outline |
| `chart-plan` | `text-secondary` | The plan stroke and the band's edges |
| `chart-band` | `state-hover` | The band's fill (decorative) |
| `chart-missing` | `border-input` | The hatch |
| `chart-grid` | `border-divider` | Gridlines (decorative) |
| `chart-baseline` | `border-input` | The zero line, only at zero |
| `chart-axis` | `text-tertiary` | Axis labels and the gap's words |
| `size-chart-line` | 2px | Observed lines and the plan stroke |
| `size-chart-mark` | 8px | A marker's diameter (the square and diamond have the same area) |
| `size-cut` | 2px | The surface cut: a marker's ring, the plan's cut out of a bar, and the meter's tick |
| `size-hatch-pitch` | 4px | The hatch's pitch (the line is `size-hairline`, the angle 45 degrees) |
| `size-chart-bar-max`, `-min` | 24px, 2px | A bar is 60% of its day, between these |
| `size-chart-dash`, `-dash-gap` | 6px, 4px | Series 2's dash; series 3's dot pitch; series 2's gap |
| `size-chart-plot` | 240px | The plot's height at every width |

**Not tokens, by choice:** the plate (`state-selected`), the legend swatch (`size-icon-sm`), the focus ring, the lane heights (the text
line plus `space-1`), the 60% bar share and the 56px label spacing are rules, not lengths.

The colour roles are aliases, so they cost no new colour, but each joins the contrast tests on every level, on the band and on the
plate, in both themes. The tightest pair is the hatch on the light plate, at 3.27:1.

### The lit figure, the headline frame and N1's figures

**Status:** decided by the council (DECISIONS 153, in the stream `components-nov14`; ported from the owner's approved site prototypes with the council's
changes); the implementation hasn't been reviewed. The votes that had no majority left what is already decided standing, as the notes say. The small bar plot
(vote 10, a four-way split) was held for the owner, who chose option (a): a short `TimeChart kind="bar"` (DECISIONS 160), below.

- **Lit marks** (`TimeChart`'s `lit`, vote 1, 3 to 1): each solid mark (a bar, a marker) takes one vertical gradient in plot coordinates, lightest at the top
  of the plot, so a taller mark reaches brighter ink. Three neutral stops, `chart-lit-top`, `-mid` (at 55%) and `-base`, each 3:1 on levels 0 to 3 and on the picked
  day's plate, in both themes. A line is one stroke in the top stop. No series takes a colour: they are the same neutral ink, told apart by dash, marker and name. The
  default chart is flat `chart-observed`, as before.
- **The trend** (`TimeChart`'s `trend`, votes 2 to 5): one series' readings as small dots (`size-track`, 4px, tertiary ink at full strength) and their trailing mean
  (`trailingMean`: a 7-day window, at least 3 readings; one missing day between two readings keeps its trend, two in a row stop it) as one straight 2px line that
  breaks at a gap and never bridges it. No area under the line (4 to 0 on the dots, 3 to 1 on the area). The picked day is one head dot on the line (`size-chart-mark`
  ringed `size-cut`), with no cursor, halo or plate. How the line curves (vote 3) and the kit's two reference lines (vote 6) had no majority, so the line is joined
  straight and the guides are Basalt's gridlines, gutter and baseline rule: for the owner's review page, where three of four members wanted the kit's two labelled guides.
- **The headline frame** (`TimeChart`'s `headline`, votes 7 to 9): a 14/20, 500, secondary title and "View as table" in one 28px row; the picked day's number as the
  headline (`text-4xl` under 720px, `text-5xl` from it, in a seat as wide as its widest form, tabular, ending the seat, so a shorter number or the dash of a day with no reading is `space-2` from the unit and the unit never moves); the unit beside it (the one place a headline carries the unit, a
  written exception to "the unit is written once, on the top tick": the top tick keeps it too); one context line as tall as its tallest form. There is no live region
  and no hand-built toggle; the table opens in the same figure as the still table; the key hint stays a legend; the `figcaption` is required. The number glides over
  `duration-slow` when a day is picked (vote 9 had no majority; the glide, with the readable text the target, is the vote's option that stands), and its real value is in the
  text from the first frame. It takes one series, and the legend rows of a chart that does not set it are unchanged, with their reserved widths.
- **The phase chart** (`PhaseChart`, votes 11, 16 and 17): a `TimeChart` with a trend, the one second plot height (`size-chart-plot-sm`, 96px, fixed at every width), and a
  lane of one choice a week (seven days a choice; lanes of other lengths are in the backlog) on the plot's own axis, with the open week's plate behind both. The chart ships no word for the period (DECISIONS 207):
  the lane's name, the previous and next buttons, the numbered name (a function of the index), the status line and the Enter hint are required props, each a whole string the product writes, as `PeriodStepper`'s `previousLabel` and `nextLabel` are. A press on a day, or Enter on the focused day, opens its week; the days stay grid cells
  with a roving tab stop, and there is no live region. The chosen call takes primary ink on the `state-selected` plate with no weight change, and the plate slides over
  `duration-slow` on `ease-out` (3 to 1; none under reduced motion; in forced colours it is a 1px `Highlight` outline). The lane's choices are 44px on touch. Where a week's
  slot is under 44px (twelve choices do not fit a phone), the lane is marks (a changed week's mark is larger) and previous and next controls step through the weeks, with the
  open week in words in a seat as tall as the tallest; a keyboard still reaches every mark. The headline frame's `text-4xl` and `text-5xl` figure is used, over N1's own 22px
  phase read (DECISIONS 157, consent row C6).
- **The share bar** (`ShareBar`, votes 12 and 13; tones, the legend and parts that act (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed)): N1's form without its gloss: 8px (a plan) or 12px (a tally) tall, a 4px
  gap, full radius. A part is as long as its share with a floor of 8px on `sm` (`space-2`) and 12px on `md` (`space-3`), the floor taken from the other parts so
  the bar keeps its width; a part is never widened to its words. Its ink is `tone`: `neutral` (`chart-observed`, the default), `success`, `warning` or `danger`
  (the status inks; no token or colour is ever passed in, and no lighter grey ranks a part); it paints the segment and the legend's swatch, never the words, and
  every segment and swatch is `CanvasText` in forced colours. **One line or the legend, all or none:** the inline form (each part's share and name under it, one
  line each, `nowrap`) only when every part's words fit their own segment less `space-2` (the last part its whole segment), so neighbours' words are always 8px
  apart; on a coarse pointer a part that acts must also be 44px wide. Otherwise the bar is drawn alone, then `space-2`, then one list in the bar's order, items
  inline and wrapping `space-3` apart (`space-1` between lines): a swatch (a pill `space-2-5` by `size-dot`, drawn as a border in the part's ink), `space-1-5`,
  the share (`text-sm`, 600, primary, tabular), `space-1`, the name (`text-sm`, 400, secondary). An item never breaks between its swatch, share and first word,
  and nothing breaks inside a word. In the legend, hover of an item or its segment and focus of an item show a 2px (`size-indicator`) `text-primary` line
  `space-1` under the segment, as long as it, inside the gap (it takes no room), fading over `duration-fast` (kept under reduced motion), and lift the name to
  primary; no other segment dims; `Highlight` in forced colours. `form` is `auto` (measured before the first client paint, when fonts are ready, on a resize and
  when the parts or `format` change), `inline` or `legend`; a server render in `auto` draws the inline form. **Parts that act:** `href` (through `safeHref`,
  with `target` and `rel`) is one `<a>` a part, `onSelect` one `<button>` (`href` wins, development warns); the root stays a `ul` and each part one `li`, and the
  link or button is the same element in both forms, so a change of form never drops focus. Inline the whole part is the target; in the legend the item is and the
  segments are decoration (no hit padding is ever added inside the bar). The name carries TextButton's underline at rest; hover lifts it and the underline to
  the ink; the control ring at +2, radius 6, round the part or the item (the bar adds no padding: like a focusable row's list, keep `space-1-5` from any
  clipping edge); a legend item that acts is 44px tall on touch. A new-tab part draws the `external` arrow and says so. No pressed state: a press that narrows a
  list is a shortcut to that list's filter, which shows what is applied. The shares are whole percents that add to 100. The bar is decoration; a part of
  nothing is left out, and a part that is more than nothing but rounds to 0 reads "<1%" (spoken "less than 1%", DECISIONS 157, Q4, 4 to 0; the implementation hasn't been reviewed), and a part that rounds to 100 beside a part that is not empty reads ">99%" (spoken "more than 99 percent", DECISIONS 167, Q11b, 4 to 0), because "100%" would say the rest is nothing; every other share is a whole number.
- **The coverage strip** (`CoverageStrip`, vote 14, consent rows 6 to 8): a cell a day, lit when recorded and Basalt's hatch when not (no dashed edge), 48px tall with a
  2px gap and a 2px corner (`radius-2xs`) as a strip of slivers (84 days is a quarter), or seven squares with a 4px gap and `radius-sm` for a week. The cells are hidden from
  assistive technology; the words ("78 of 84 days recorded. Not recorded: Aug 31 to Sep 2 (watch not worn), Oct 28 to 29.") are built from the cells; a range of days writes the month once when both ends share it, in the locale's order ("Oct 20 to 21", "20 to 21 Oct" in `en-GB`).
  **A day with an event** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed): `event` (true, or the event's note) is independent of `recorded`: the cell is untouched (lit or the hatch) and the count counts
  `recorded` alone. The mark is a `size-dot` disc in `text-primary` centred under its cell in a lane `size-dot` tall, `space-1` below the cells, held whenever any
  day has an event, in both forms; where a cell is narrower than the dot (84 days at 390) the mark is as wide as its cell, full radius, so neighbours never overlap.
  No colour and no tone; `CanvasText` in forced colours. The words add a sentence after the missing one, built the same way, its label word (`eventLabel`,
  "Events") after the same dot, inline and `aria-hidden`: "Markets: Oct 3, Oct 17 to 18 (harvest fair), Nov 1." With no event the output is as before.
- **The marks row** (`MarksRow`, vote 15, consent rows 9 to 11): one kind of reading across a run of days in the form of the thing measured: columns standing on the row's floor with
  8px top corners, pills, and blocks with 8px corners; a rest day is a 6px dot (`size-dot`), a missing day the hatch. It is 56px tall (`size-chart-row`, a default the app can
  set). **A written exception to "a bar is square at both ends"** (3 to 1). The marks glide to a new height over `duration-slow`.
- **The range meter** (`RangeMeter`, vote 18, consent rows 14 and 15): `Meter`'s slot (8px, a 1px input boundary, nothing inside) with its own target tick drawn twice, at the
  plan's two ends, and the reading a dot (`size-meter-marker`, 12px) ringed `size-cut`. `role="meter"`, with the plan in `aria-valuetext`. The ticks and the marker come from one
  scale. No band, no fill.
- **The short bar plot** (`TimeChart`'s `compact`, vote 10 option (a), chosen by the owner, DECISIONS 160; the implementation hasn't been reviewed): a `kind="bar"` chart at
  `plotSize="sm"` (96px) that draws no gridlines, no y labels and no gutter for them, so the plot takes the figure's width. Everything else is `TimeChart` as it ships: one series,
  square-ended bars at the 60%-of-the-day rule, zero draws no bar, a day not observed is the hatch with its reason in words, the baseline at zero, the x labels, the legend that is the
  readout, the key hint, "View as table" and the required `figcaption`. The values are in the legend, each day's sentence and the table, so the plot needs no scale of its own. Use it
  where a `Sparkline` (a line and one number) is too little and a full chart too much: counts a day with exact values, keys and a table. It is ignored for a line chart, for the 240px
  plot and past the first series: no look was decided for those. It gives up the personal site's quantised 3px marks and its Monday ruler, which were not chosen.
- **Motion:** the share bar, coverage strip, marks row and range meter draw at rest and are never a page's one entrance. A lit trend or bar `TimeChart` can be the one (the
  line draws, a bar scales from its baseline, the readings and the head dot fade; the headline's number is the real value throughout).
- **The sparkline's scale, times and marks** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed). The foot row is gone: the scale is a gutter at the plot's start, the peak at the plot's top edge and
  the floor at its bottom edge (`text-xs`, `chart-axis`, tabular, end-aligned, as wide as its wider label, `space-2` from the plot). It runs from 0 to the data's
  own peak (a series under 0 from its lowest to its highest), with no floor of 1; an all-zero series draws on the floor with the "0" label alone. A new peak widens
  it at once and it eases back. Without `format` the scale is whole from a peak of 100 and two significant figures under it ("0.04", "1.5", "42"), the ceiling and
  the floor written with the peak's decimal places. The plot is drawn in real CSS pixels at its measured width, 64px tall; the line keeps its 1px `text-secondary`;
  no baseline, gridline or fill. With `times` (one moment a sample, ascending) a sample's x is its moment, and a 16px lane `space-1` under the plot writes the first
  and last moments and the midpoint when the three stay 56px apart (clocks under 48 hours, days past it). `marks` (two at most, inside the span) are chart markers on
  the line at their moment: the first a diamond, the second a square, 8px (`size-chart-mark`), `chart-observed`, ringed `size-cut` in the surface's colour, with a
  key under the lane ("2:14 PM Calibration", `text-xs` secondary, `space-3` apart). **A sparkline's mark draws no line through the plot.** The `svg` is one image
  named from the data ("Queue latency, 142 ms, 2:00 PM to 2:30 PM, peak 224 ms, Calibration at 2:14 PM"); the scale, the lane and the key are `aria-hidden`.
  `timeZoneName`, as `SourceStamp`'s, writes the zone's name after each clock, joined by a no-break space, in the lane, the key and the image's name ("2:14 PM CST
  Calibration"); a day is written without it, and left out no zone is written. A name too long for the lane's ends wraps inside
  their halves, as a `SourceStamp`'s words wrap, and is never shortened.
- **`NumberTicker`'s digits are generated content** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed): each strip's ten digits and every character that is not a digit (`content: attr(data-ch)`,
  `white-space: pre`, so a space keeps its width) are drawn by the stylesheet with an empty alternative, so the ticker's text is the only text in the DOM:
  `textContent`, `innerText`, find-in-page, a copy and a snapshot hold the value once. No pixel changes.
- **Neutral:** every colour here is neutral. N1's verdigris and brass and the kit's own colours stay with the sites; a product colour over these is D17.

| Token | Value | Use |
|---|---|---|
| `chart-lit-top`, `-mid`, `-base` | `neutral-100`, `-64`, `-52` in dark; `neutral-9`, `-30`, `-52` in light | The lit gradient's three stops; the top is a lit line's stroke |
| `size-chart-plot-sm` | 96px | The phase chart's plot |
| `size-chart-row` | 56px | A marks row's default height |
| `size-meter-marker` | 12px | A range meter's marker, inside its `size-cut` ring |
| `radius-2xs` | 2px | A coverage strip's cell and a heatmap's (Swift: `Radius.xs2`) |
| `chart-heat-1` | `neutral-42` in dark, `neutral-52` in light | A heatmap's first level |
| `chart-heat-2` | `neutral-59` in dark, `neutral-36` in light | The second |
| `chart-heat-3` | `neutral-75` in dark, `neutral-20` in light | The third |
| `chart-heat-4` | `neutral-100` in dark, `neutral-9` in light | The fourth, which holds the peak |

Widths the prototype set by hand are derived from tokens, with no new one: a marks column is `min(44%, 28px)` (`space-6` + `space-1`), a pill `min(26%, space-3)`, a block
`min(64%, 44px)` (`space-10` + `space-1`), a missing seat `min(72%, 52px)`, a seven-day strip at most 240px.

### The heatmap

`Heatmap` (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed): a value a day, weeks across and weekdays down. **An hours-by-day heatmap is undecided.**

- **Anatomy,** top to bottom and start-aligned at every width: the title and source (as `TimeChart`), the readout, the key, the grid, the cut note, the key hint,
  the `figcaption` (required) and "View as table". `text-xs` in the figure, numbers tabular, nothing under 12px.
- **Cells** are squares of one whole-pixel size, as large as fits the measured width, 12 to 20px, 2px apart, `radius-2xs`. **Nothing scrolls sideways:** when
  the weeks do not fit at 12px the newest that fit are drawn and a tertiary line under the grid says so ("Showing Sep 3 to Nov 25. Earlier days are in the
  table."; `cutNote` gets the first and last day drawn as written dates, the year on both when they differ). More than 53 weeks warns.
- **Labels:** the second, fourth and sixth rows' weekdays in a start gutter (the widest plus `space-2`); a month's name above the column where it begins, and of
  two under `space-2` apart the one with fewer columns is left out; `chart-axis`. The month row is `aria-hidden` and outside the grid.
- **Levels:** 0 is an empty cell with a 1px `border-input` edge; above 0 four fills, `chart-heat-1` to `-4`. Not observed is the chart's hatch with no edge; zero
  is a value and missing is never zero. `thresholds` are the lower bounds of levels 2 to 4; left out, whole data takes `floor(peak × k / 4) + 1` (a peak of 8 is 1
  to 2, 3 to 4, 5 to 6, 7 and over) and other data a quarter, a half and three quarters of the peak. A value takes the highest level whose bound it reaches, so
  the peak is always level 4.
- **The key** says the ranges in words, never ends alone: a 12px swatch drawn like its cell and its range through `formatShort` ("0", "1 to 7", "24 and over"),
  then "Not observed" with the hatch when any day is missing, `space-3` apart, wrapping. It never shows a level no value can be in and never the same words twice
  (a peak of 3 is levels 2, 3 and 4; of 2, levels 2 and 4; of 1, level 4; of 0, the "0" item alone); data that is not whole reads "Under 0.2", "0.2 to under 0.4",
  "0.6 and over", at the fewest decimal places (three at most) at which every bound differs.
- **The readout** is the picked day ("Wed, Nov 25, 2026 · 26 batches"; a missing day "Not observed" and why), every seat holding its widest form; it returns to the
  latest observed day when the pointer leaves, never while focus is in the grid. The picked day's mark is a `size-track` disc in `chart-observed` ringed `size-cut`
  in the surface's colour: a data mark, never a frame. Keyboard focus adds the control ring at +2 above its neighbours; the grid keeps `space-1` round itself.
- **Pointer:** hover picks; a tap picks the nearest day and holds until a tap outside; a drag that starts sideways scrubs (`touch-action: pan-y`). A day is a
  chart's day: under 44px, reached by drag and by the keys.
- **Keyboard and names:** one tab stop; `role="grid"` named by the title and described by the summary and the key sentence; seven rows, each with its weekday as a
  hidden `rowheader`; a day is a `gridcell` with a roving `tabindex`, named by its sentence ("Wednesday, November 25, 2026: 26 batches"). ← → a week, ↑ ↓ a day
  (across a week's edge), Page Up and Down four weeks (Up is earlier), Home and End the ends. No live region and no tooltip; the hint is a `data-kbd-hint` legend.
- **The table** is the still table: fixed layout from a `colgroup`, the date a pinned row header, newest first, the value end-aligned, a Note for `why`, "Not
  observed" in tertiary, the scroll hint when it overflows; it holds every day, drawn or not.
- **Motion:** at rest, never a page's entrance; a changed value's fill crosses over `duration-slow` on `ease-out`. Nothing loops.
- **Forced colours:** level is shape: 0 an empty `CanvasText` edge, 1 a centred dot, 2 a centred square, 3 a 2px frame and a centred square, 4 solid `CanvasText`,
  missing the `GrayText` hatch, focus `Highlight`, the picked disc `CanvasText` cut in `Canvas`. More contrast steps nothing.
- **A written exception:** a heatmap's levels are an order, not a measure. Each fill is 3:1 on its surface; two neighbouring levels need not be 3:1 against each
  other, because the value is always in the readout, the cell's name, the key's ranges and the table, and in forced colours the level is a shape. The contrast
  tests gate each fill and the picked disc's ring on every level and report the neighbours.

## Diagrams

Boxes and the lines between them, in eight types: architecture, flowchart, data flow, sequence, database schema, state, timeline and
deployment (DECISIONS 281; the owner's prototype, one draft, a check and a decision, revised after the final positions by DECISIONS 282;
DECISIONS 359 for the last three). A dependency figure is an architecture and a swimlane is a data flow. The components are
`ArchitectureDiagram`, `FlowchartDiagram`, `DataFlowDiagram`, `SequenceDiagram`, `SchemaDiagram`, `StateDiagram`, `TimelineDiagram` and
`DeploymentDiagram`, and the HTML skill's `diagram` module.

**Status:** decided by the council (DECISIONS 281, a handoff); the implementation has not been reviewed.

The parts of DECISIONS 301 (cardinality and far keys, activations and frames, the text art, nested groups, four end lanes, link cards,
two-line labels, spatial keys, a trace on touch, marks on steps and participants, right to left, export and automatic layout) were
decided by the council from two drafts and a check (DECISIONS 306, revised by 313). **Status:** the implementation has not been reviewed.

Six planning types (DECISIONS 359, decided by the council from two drafts and a check): gantt, kanban, journey, service blueprint, story
map and schedule. The components are `GanttDiagram`, `KanbanDiagram`, `JourneyDiagram`, `ServiceBlueprintDiagram`, `StoryMapDiagram` and
`ScheduleDiagram`. The state, timeline and deployment types and both folds were decided by the council (DECISIONS 359, a handoff).
**Status:** the implementation has not been reviewed.
Automatic layout leads with build time: place with `placeDiagram` and pass `placement`, and
elkjs (EPL-2.0 OR GPL-3.0-or-later, used under EPL-2.0) never reaches the browser.

**The idea: the words are in the boxes, the lines say how they connect, and the key says what each line means.** A diagram is
monochrome. Nothing takes a colour, the accent or a status, with one exception: a service's own mark on an architecture
card keeps its owner's colours ([Service marks](#service-marks)). One node may be focal, and it is inverted ink.

### The figure

- The drawing stands alone by default. `chrome` opts into the header, key, keyboard and touch hints, caption, and list disclosure.
  Set `chrome` to `true` for all five, or pass an object with `header`, `key`, `hint`, `caption` and `list` flags.
  Set `zoom` to `true` independently to add "Expand". To restore the full figure, use `chrome zoom` in React or
  `"chrome": true, "zoom": true` in the HTML skill.
- When shown, the title and source precede the drawing, followed by the key, hints, summary and controls.
  The title and summary are required even when visually hidden. A hidden title is a span, and generated header facts remain
  available to assistive technology. The summary stays in the figure's `figcaption`.
- **The title** is the figure's name: `text-base` at 600 in primary ink (14/20), at every `heading` level. It is a figure's title, not a card's (`CardTitle` is 16/24 at 500).
  `heading` (2 to 6, 3 by default) places the title in the page's outline and changes no size. The size is what Basalt's own styles give: a page that sizes bare heading elements with unlayered rules resizes the title too, as it would any Basalt part drawn as a heading, so size a page's headings by class or with `Heading`, or keep element rules in a layer ordered before `basalt`. A figure's title is not a section's
  heading and is not sized to match the headings beside it, so on a page with larger headings it is smaller than they are. A chart's
  title is still `text-md` (BACKLOG, the chart title's size). (DECISIONS 386.)
- **The list's sub-headings** ("Parts", "Connections", "Participants", "Messages", a schema table's name) are at `heading` when the title is hidden and one level under a visible
  title, capped at `h6`, at `text-sm` and 600 in primary ink over the list's items in secondary ink, `space-4` above and `space-2`
  below. A sequence's band or frame is a heading one level further down, at 500; an architecture's group line is a paragraph at 500.
  The list is the drawing in words and keeps the drawing's sizes on any page.
- The words under the title are `text-xs` or `text-sm`: the drawing's, the key's, the summary's and the list's. Nothing is under 12px.
  The drawing is laid out in real CSS pixels at its own measured width, never scaled through a `viewBox`, and nothing scrolls sideways. The one place a reader may scale and scroll it is its viewer (below), where the
  scale is theirs, as a browser's zoom is.
- A node is a panel one level above what the figure sits in: the rim, no shadow, radius 8, `space-2-5` by `space-3`. Its lines are a
  kind (`text-xs` Mono, tertiary), a name (`text-sm` 600) and a detail (`text-xs` secondary, Mono only for an identifier). A Mono
  detail breaks only at its spaces, never at a hyphen, and keeps the ordinary hyphen so a copy is exact (the decider's answers, review round 64).
- **The focal node** is inverted: `diagram-focal` under `diagram-focal-ink`, its quiet lines at `opacity-amount`. One at most. The key
  says what it marks.
- A line of facts about the whole figure (a journey's actor and scenario, a schedule's finish and its assumptions) is under the source:
  `text-xs`, its first part 500 in primary ink, the rest secondary.
- A date, a time, a count, a duration and a schedule's number are Geist with tabular figures. Mono stays for a kind and an
  identifier: on a kind line the kind is Mono, and a time, a duration or a count that shares the line is Geist. A time scale's tick
  labels are `chart-axis` on every type.

### Lines

- Three kinds, named by their look; the key gives each its meaning. **Main:** 2px, primary ink, a filled head. **Plain:** 1px,
  secondary ink, a filled head. **Dashed:** 1px, secondary ink, 6 on 4 off, an open head.
- **A line's state** (failing, degraded) is written in words, in its label first or else in the key, and is never a fourth kind, a mark or a
  colour (backlog four, 4).
- Lines are orthogonal, with elbows of 8 or half the shorter leg. One head, `size-diagram-head`, at the far end. A line ends on the
  shape drawn, not on its box. A 1px line sits on half pixels, a 2px line on whole ones, and a head snaps with its line.
- **Ports are derived.** Nodes in a row or a column face each other; otherwise a line leaves sideways and enters from above or below.
  A side's one line is at its middle. A straight line keeps the middle; one other takes the quarter point toward its far end, and
  two or more share that half evenly. A port is on the flat part of its side, never nearer a corner than the corner's radius, and
  two ports on a side are at least `size-diagram-head` apart: a card whose side holds more than its height allows grows to the least
  height at which both hold (48 for a straight line and two others), and its row takes that height. A side never stacks a figure. An
  author names a side only to change that.
- **Crossings:** place to avoid them; lines to one port share one lane and join; of two bypasses from one side, the farther-going
  leaves higher and takes the outer lane. A crossing that is left is cut: the line underneath breaks `size-cut` each side of the one
  on top. The horizontal run is on top, and a traced line is on top of an untraced one.
- **A label** is `text-xs` Mono in secondary ink, one line, or two where the author writes a break (never a break of the engine's, but a
  state's label, which the engine writes from the transition's event, guard and action, and breaks in one place: after the event), never cut. On its own line it has a ground-colour plate; beside its line
  it is `space-2` clear of the stroke. Seats are taken along the run's clear shaft (the run without its head). A seat is taken only if
  the label, grown `space-1`, overlaps no node as drawn (the diamond or the capsule, not its box), label, head, boundary, rule or other
  line. A seat is measured from its line's place before the half-pixel snap, so whether it fits never turns on which way a half pixel
  fell, and from the first width a diagram draws at, it draws at every wider one (the decider's answers, review round 64).

### Fit

- **The drawn layout is used only when it fits:** the figure is at least 640 wide (`size-breakpoint-container-lg`), every track is at
  least `size-diagram-node` (a table `size-diagram-table`) and as wide as its widest unbreakable content, every label has a clean seat
  and no line passes through a node. Otherwise the figure is stacked. This is a measured fit, not a breakpoint.
- **Stacked** is one column in the author's order, at most 480 wide (`size-breakpoint-container`) on the start edge. Architecture and
  flowchart are a spine with indented branches: a rail and a trunk at the start, one lane at the end, every route taken from the order.
  A line that leaves or passes a spine card runs in an end gutter outside the cards (lanes `space-3-5` apart, four at most; the gutter is
  its lanes and `space-3`), down into a card's top or up into its bottom. A line whose stacked route (a stem, a trunk, a rail or the end lane) would
  pass a card it does not end on is planned again as an end line in that gutter, outside every card and group box, in the author's order, and the
  stack is measured once more (backlog four, 1). A data flow is its steps in order with bypasses in that gutter. A sequence is a strip of participants and a numbered list that names each message's sender,
  receiver and kind. A schema is its cards in an auto-fit grid with no lines, because every foreign-key row writes its target. A stacked
  group whose first card is entered by a turn has `space-12` above; its label stays in the first `space-8`. Stacked, a group's label gives
  way to the lines at its top edge: it slides along the edge, on the start side, and is never set over a line that has room to pass.
- **One column is at most 480 wide, drawn or stacked.** A drawn layout of one column (architecture, flowchart, data flow,
  schema) is at most `size-breakpoint-container` wide on the start edge, as the stack is, or its track's least width where that
  is more. The room beside it is open page. Two columns or more share the figure's width.
- **Several end lines into one card nest:** the line from the outermost lane turns lowest and enters nearest the end edge; each
  line from a lane further in turns `space-5` higher and enters `space-3` further in. Their labels are seated `space-2-5` clear of
  the innermost entry, each on its own turn's height, taken before the half-pixel snap.
- **Automatic layout** (`layout: "auto"`): the author leaves placement out and elkjs gives each card a column and a row. Nothing
  else of elk's is read. Basalt sizes, routes, seats and stacks the figure as it does an authored one, and chooses each line's sides
  from its router's four shapes, the line with the fewest clean shapes first. A main line that passes a layer keeps a way there:
  cells no card takes. A decision's point that a line leaves takes no other line, and a line turns back only where there is a gutter
  (DECISIONS 322). It tries the type's direction, then the other, then
  stacks; a figure is never scaled. A `col` or `row` left on a card is not read: there are no hints. elkjs is loaded on demand, or
  not at all where `placement` is given; the HTML skill places at build time.
- **A stack that would still overlap draws no lines** (the decider's answers, review round 64): a drawing known to overlap is never drawn, and all its lines go,
  not some. It is dressed as where scripting is off: no line in the key, no key hint, no roving stops, and the list open (the toggle
  stays and reads "Hide the list"), and where the key sits one line in `text-xs` and secondary ink, first in the key, says "Too many connections to
  draw at this width. Each one is in the list below." This is the one exception to every edge and label being present at every width; a development
  build says so.
- A name or a label is never cut at any width.
- **A planning figure stacked** keeps every mark its type exists for that fits in one column, says the rest in words, and lists in its key
  only what it drew. "Expand" holds the drawn layout. None is the viewer alone at any width.
- **A matrix** (kanban, journey, service blueprint, story map) has equal tracks `space-4` apart. A track's minimum is `size-diagram-node`
  or the widest unbreakable thing in any column, a head's count included: the fit is measured, never counted.
- **An empty cell holds its track and says so in words:** "None" in a blueprint or a journey, and in a story map a slot with a 1px
  dashed `diagram-structure` contour and "No stories".
- **Dashed means one thing in a type:** a gantt's today line, a kanban's blocked card, a blueprint's lines of interaction, a story
  map's empty slot. Nothing is dashed in a journey or a schedule.
- **A gantt's bar is never widened.** Where its shortest bar would be under `space-2` at its true width the track is not drawn: the figure
  stacks, and the stack keeps its tracks only while the same holds there. A gantt whose domain is more than 512 times its shortest bar is
  never drawn.

### The types

- **Architecture:** a group is a transparent box with a 1px dashed `diagram-structure` edge, radius 12, its label at the top start.
  Its extent is its members'. A group may hold groups, two levels in all; an inner group is `space-4` inside the outer and radius 8. A box's edge is a line: no run lies on it, and a line with an end outside a box crosses its edge once, at a right angle. A gap's lanes keep its
  middle while each is outside the boxes beside it and `space-3` clear of their edges; otherwise they are laid evenly in the clear
  band, the part of the gap outside those boxes. A row on which a box starts stands `space-4` lower, so `space-8` is clear above the
  box and a lone run there is `space-4` from the card and from the edge. With less than `space-2` a lane the figure is stacked.
  A dependency figure (`dependents`) is an architecture: each card's count of dependents is the engine's, a line in a cycle is dashed in
  the direction it was written, and automatic layout ranks by longest path from the sources.
  A card for several of one kind (`replicas`, DECISIONS 405) says how many copies run: `× 3` at the end of its kind line, in Geist with tabular
  figures, `space-2` after the kind's last word and never broken from it; with no kind it is the kind line alone, on the name's edge. It is one
  card with one rim, never a stacked shape, and a deployment's host draws the same. Every line drawn to or from the card is true of each copy,
  or of whichever copy answers. A line to one particular copy needs that copy as its own node. A range or a rule ("2 to 6", "autoscales") is
  the detail's words.
- **Flowchart:** shape carries type: a step is the box, a start or end a capsule, a decision a diamond behind its words. **Every
  flowchart shape has a 1px `diagram-structure` contour** in place of the rim, because the shape has to be seen at 3:1. A decision is
  at least `space-16` tall and never flatter than 5:1. A decision is never taller than it is wide: a width at which one would be is not
  a width the flowchart is drawn at.
- **Data flow:** lanes are bands ruled apart with the divider, named at the start. A node's kind line is its step number. A step may be a
  decision: the flowchart's diamond with its step number inside. Every line that leaves it is labelled, and every step then takes the
  contour. One process a figure: a second participant is a sequence or a second figure.
- **Sequence:** a head per participant; a lifeline is 1px `diagram-structure`, dashed 4 on 4 off; a message is a 56px row with its
  number and label above the line and a note below, on plates that mask the lifelines; a self-call is a small loop; a reply is dashed;
  a band is a ruled line of words. **A bar** on a lifeline (`size-diagram-activation`, the head's fill, a 1px `diagram-structure`
  edge) shows a participant working, from the message that starts it to the one that ends it. **A frame** (`opt`, `loop`, `alt`) is a
  transparent box round a run of messages, 1px solid `diagram-structure`, radius 12, as wide as the participants inside it: structure,
  never a panel. Its operator is in a tab at its top start, its condition beside it, and an `alt`'s later branches start under a
  dashed rule and the word `else`. Every word of a frame is plated. Frames nest two deep. In a run, messages not yet reached are
  quiet: label `text-secondary`, line `diagram-edge-dim`. **As text** (`variant: "text"`) the same data is box-drawing characters in a
  code block, and a transcript where the art does not fit; it never scrolls sideways, no character is written over a word, and no
  line is ever hidden.
- **Schema:** a table is a card with a header band and 28px rows (a key seat, the name, the type or "→ table"). A foreign key is a
  plain line from a dot on its row to a head on the referenced row. It comes from the column's own record. Where the author states
  how many (`cardinality`, on every foreign key or none), the dot and the head give way to crow's-foot marks in the line's ink, inside
  `size-diagram-foot` at each end, and the column gap is `space-12` plus `space-3`: three lanes at most, none nearer a table than the
  zone plus `radius-xs`. A lane is shared by runs that are never beside each other (their spans overlap or come within `space-8`). A
  bar's ink is the pixel that ends at its distance. A key two or more columns away is drawn along a corridor: a row gap clear of the
  tables between, or the margin above or below. A line that cannot be drawn clean is left out alone, and its row still writes the target.
- **State:** a state is the node; a composite state is a group. A transition's label is `event`, then `[guard] / action` on a second
  line, written by the engine, 28 characters a line. Transitions that leave one state on one event are numbered in the order they are
  tried, and the key says so. The start is a plain line from a `size-diagram-head` dot, `space-10` long: before the figure's initial
  state on the side the figure reads from, and above a composite's initial state, under its label's band, in every layout. Its room is
  added and never taken from a gap: the composite's box is `space-8` plus `space-10` above that row, and the row stands `space-10`
  lower. A mark never lies on a line; with no place `space-4` clear of every line's end the figure is stacked;
  stacked it has its own `space-8` under a group's label. A final state carries a `space-3-5` ring and dot in its top end corner.
  Entry and exit actions are in the card under a rule. No mover: a state figure does not know the current state.
- **Timeline:** points on one linear scale, never even gaps. Each event is a dot (`size-dot`) on the axis and a card that flies from a
  straight 1px `diagram-structure` stem at its time, `radius-md` in from the card's start corner, in two lanes above the axis and two
  below. Seats are derived, latest first; a timeline with an event that has no seat is stacked. Ticks are at least `size-diagram-node`
  apart; a tick's label is Geist with tabular figures in `chart-axis` and gives way only to a stem through it or a break's words. A
  card's kind line is its time in Geist, then its kind in Mono. A break in the scale is the author's: a `space-8` gap
  with two slashes, and the length left out written under it by the engine. Stacked, a rail joins the marks and each card writes the
  gap since the one before. A span is a gantt's.
- **Deployment:** one environment a figure, named in the source line. Groups nest three deep, here only; the inner two are radius 8,
  and no line runs through a label at any level. An artifact is a row of its host card, as a schema's column is of its table, and a
  line may land on it. `× 3` at the end of a host's kind line, in Geist, says how many copies run, as on an architecture's card.
- **Gantt:** a row a task on one time scale. The names are a `size-diagram-table` column; the scale is inset `space-2` at each end. A bar
  is 16 tall, `plate-0` under a 1px `diagram-edge` contour, square at both ends, because its ends are its dates. A milestone is a diamond
  of the same ink on its day. Tick lines are `chart-grid`; today is a 1px dashed `diagram-structure` line, named above the axis. No
  dependency line is drawn: a row writes what it comes after.
- **Kanban:** a count of cards in states at one moment, and read-only: nothing drags. A head is its title and its count in words ("3, max
  2 · Over limit"), every card counted, the heads in one row. Over its limit a column's count is 600 and its rule 2px. A blocked card says
  "Blocked" and its reason and has a dashed contour.
- **Journey:** one actor, one scenario, and a scale of five steps the author names. Each stage's head writes its level. The line is the
  chart's: straight, 2px, one ink, an 8px disc a stage. Stacked it is a strip over the stage cards.
- **Service blueprint:** stages across, five layers down, and three rules in fixed gaps, each named on the rule: the lines of interaction
  and internal interaction dashed 4 on 4 in `diagram-structure`, the line of visibility 2px solid. Stacked, all three are inside every
  stage. An empty cell is the word "None" with no box. Arrows are optional, main or plain, straight or through a gutter, and
  unlabelled.
- **Story map:** a backbone of activities (a contour, never inverted) with their steps, slices down, and one release cut: a 2px rule after
  the slice it names.
- **Schedule:** a network on the architecture router, placed as an architecture is. Its numbers are computed. A task's contour is its
  kind: 2px for a critical task, 1px for one with float, each with its word. A line is main only where its finish sets the next task's
  start on a critical path. Stacked it is its cards in the author's order, each writing what it comes after and which sets its start.

### The key, the summary and the list

- The key is under the drawing and is built from the marks actually drawn, each swatch drawn like its mark. The author writes the
  words. Main, dashed and the focal node must have them. A schema's key starts with the key seats it uses, the letters set as the
  seat sets them, then "Primary key" and "Foreign key" (built in; the decider's answers, review round 64). A schema that draws
  cardinality shows each form drawn ("Exactly one", "Zero or one", "One or many", "Zero or many"), and a sequence each frame operator
  drawn, the letters set as the tab sets them ("Only if", "Repeats", "One of these"): built in, because they are notation.
  A state's key shows the start mark ("Starts here"), the final mark ("Ends here") and, where drawn, the order ("Tried in this order: the
  first that holds is taken"); a timeline's the event ("An event, at its time") and a break ("Time left out of the scale"); an architecture's
  and a deployment's count ("How many copies run"): built in, because they are notation. The words for the planning types' notation are built in and an app
  can replace them: a gantt's bar, milestone and today, a kanban's "Over its limit" and "Blocked", a blueprint's three rules, a story map's
  backbone, and a schedule's two lines, two contours and "ES, EF: earliest start and finish · LS, LF: latest start and finish". A
  journey's line and a story map's cut must have the author's words.
- The summary is required. "View as list" opens the same facts as real lists in the same figure: the parts and connections, a
  flowchart's steps with each exit written once, a data flow's steps, a sequence's messages, a schema's tables. With the
  disclosure off, this structured list stays in the accessibility tree and its duplicate links leave the tab order.
  Without script, or when layout drops connections, the list and fallback explanation show and the list's links use native tab order.
- **The foot** holds the figure's controls in one fixed order, `space-2` apart, wrapping from the start edge: "View as list", "Expand",
  a sequence's run button, "Draw again", "Pause animations", the app's own actions, then "Clear highlight", which is last so that nothing moves when it
  mounts. The foot appears only when it has another control. Looping motion keeps its pause button with any chrome setting.
  Each is a secondary small button with words. **An app's own actions** (`actions`) are the author asking for a control: words
  only, in the order given, one press each and never a menu, three at most by intent (a development build warns past three, and past 24
  characters in a label, and draws them as written). Each is busy on its own until its promise settles. They exist once script runs, as
  "Expand" does, and their code is loaded only by a figure that has some. A press settles a running entrance and hands the action the
  figure it was pressed in. The foot does not print.
- The figure's words are in the HTML before script runs, and where scripting is off the list is open. Before script the figure is
  stacked unless it is at least its least width (the track minimums and gaps summed, never under 640); a figure of more than six
  columns is stacked until script. A timeline is stacked until script.

### Keyboard, tracing and motion

- Where a layout traces (it draws at least one line that ends on a card) the drawing is one tab stop: a `role="group"` with
  `aria-roledescription="diagram"`, named by the title and described by the summary. Each card is a stop in one roving set, named by a
  sentence that begins with its visible name and says what it is, where it sits, and what it connects from and to, including line-kind words: a toggle button
  (`role="button"`, `aria-pressed`, no role description) or, with `href`, a native link. The card Tab lands on is described by the
  sentence about the keys, and no other card is (G17 of cimip-gaps-3, DECISIONS 385 and 392). Basalt's foot buttons are named by their words, then the
  figure's title; an app's action keeps its own name and is described by the title. → ↓ ← ↑ move to the nearest part in that direction: first a part in the same row
  or column, then the lowest of tracks along the arrow plus twice the tracks across it. The rule runs on a part's column and rows,
  never on its measured centre, and a figure whose parts cannot all be reached that way keeps the author's order. Stacked, the keys
  are the author's order. Home and End the ends. No live region. The SVG is `aria-hidden`. A layout change keeps focus on the same card
  and never moves it; into a layout with no stops, the card keeps focus as a picture until focus leaves it.
- **A stop does something.** Where a layout does not trace, no card is a stop: each is a picture (`role="img"`) named by its sentence,
  read in the author's order as before script, and a linked card is a native link in the page's tab order. There is no key hint.
- **Tracing** a node (hover, or keyboard focus) lifts its lines to primary ink and dims the rest to `diagram-edge-dim`. It changes ink
  and never weight, dash or head, so the key stays true.
- **A card may be a link** (`href`): the card is the link (in the roving set where its layout traces), Enter follows it, and its cue is the arrow
  after its name ([Links and rows](#links-and-rows)); a press is a colour step.
- **A press holds the trace:** a click, a tap, Enter, Space or an assistive technology's click on a card keeps its trace up after the
  pointer and focus leave. A press on the held card, a press on the drawing's ground, or Esc with focus in the figure releases it. One
  card at most is held. While focus or a pointer is on another card, that card's trace shows and the held one returns after. The held
  card carries the underline: `size-indicator` in primary ink (the focal card's own ink on the focal card) on its bottom inside edge, as
  wide as its content and never its padding (a terminal's stays on the straight part of its bottom edge); a decision's is under its words, as wide as their box, inside the diamond and clear of its
  four points. `Highlight` in forced colours. It fades over `duration-fast`, with or without reduced motion. The rim does not change and
  nothing moves. It does not print. **Status:** not yet heard in a screen reader.
- **On touch** a hint line says a tap highlights, a card that answers a tap is at least 44px tall, and "Clear highlight" is last in the
  foot, `aria-disabled` until a card is held; with focus on it when the layout stops tracing, it stays until focus leaves it. It is not
  drawn for a fine pointer or in the viewer. A linked card follows its link and is never held. Nothing is announced but the pressed
  state.
- A diagram is still unless its author asks for motion (`motion="animated"`); see [Motion in a diagram](#motion-in-a-diagram). A
  trace's ink changes over `duration-fast`, at once under reduced motion.
- A planning figure with no lines (gantt, kanban, journey, story map, timeline, a blueprint without arrows) has no stops, no trace, no
  hints and no "Clear highlight". A schedule's numbers are words in its card.
- A timeline's hovered card, or its focused linked card, lifts its own stem and dot, and nothing dims.


### The viewer

"Expand", in the figure's foot beside "View as list", opens the figure in a dialog: the window less `space-4` from 720, the whole
window under it, in the form dialog's box, on a native modal `<dialog>` in the viewer's own chunk, drawing and behaving as `Dialog` does, the
rim included, with the sheet's head, body and foot. "Expand" is words only. Decided by the council's decider alone as part 9 of DECISIONS 301
(DECISIONS 310, the owner's ask), revised after the pixel review; no draft and no check. **Status:** the implementation has not been reviewed.

- **What it holds** is the drawn layout, drawn again from the same data at the stage's inner width, never under the figure's least
  drawn width and never over the page row unless that is more. The least drawn width is the first width the engine draws the figure
  at, found once for its data. The stack is held only when nothing is drawn. A text sequence holds the art at its own width, never the
  transcript. A linked card is followed on a click, a tap or Enter, and a link that stays in this tab closes the viewer first.
- **Laid out at 100%, zoomed by the reader.** The layout is made in real CSS pixels and never measured while zoomed. The zoom is
  one `transform: scale()` on that layer: never a `viewBox`, CSS `zoom`, a canvas or a picture, and no layer is held at an old
  size. Under `scale(3)` the figure is the pixels a 3x screen draws.
- **Fit** is the whole drawing in the stage (padding `space-6`, `space-4` under 720), 200% at most, and is how it opens. The limits
  are Fit or 100%, whichever is less, and 400%. Buttons and keys step through 25, 33, 50, 67, 75, 100, 125, 150, 200, 300 and 400,
  and a step lands at once. The level is written between the buttons and spoken once it rests. The drawing is what is drawn: a
  one-column figure is fitted and scrolled as its column, not as the width it was laid out in.
- **Zoom:** "Zoom out", "Zoom in" and "Fit"; `+`, `−` and `0` while focus is in the stage; Ctrl or Command with the wheel and a
  trackpad pinch, about the pointer; two fingers on touch, about their midpoint.
- **Pan is a scroll:** the stage scrolls both ways. A drag past `space-1`, one finger on touch, the wheel, and the scrolling keys
  with the stage focused. No momentum and no rubber band. A drag does not select.
- **The foot** holds the figure's key at its real size, then one row: the zoom controls at the start, the key hint, and at the end "View
  as list", which puts the list in the stage in place of the drawing, and after it the app's own actions (all but those marked
  `inViewer: false`). The end group wraps and is never cut: it is at the row's end while it shares the row, and starts on the start edge
  on a row of its own. An action pressed here is handed the viewer's drawing: the drawn layout at 100% whatever the zoom, with the list
  open or closed. On a phone each row of actions takes 52px from the stage.
- **Focus** opens on the stage (the flush field's inset ring). Esc always closes, held or not. It opens with nothing held, and a hold
  made in it ends with it. Its hints say Esc closes, and never that it clears; a second press releases a held card. Focus returns to
  "Expand".
- **A trace works. Nothing else moves:** no entrance, flow, mover or run plays in the viewer, and the page's figure holds its
  loops while it is open.
- **Under 100%** the words are under 12px and a hairline may be thinner than a device pixel: an overview, with no size or
  contrast claim. It does not print: the page prints as always.
- **It holds an image as well as a figure** (`ImageViewer`; the chat round's decision, 2.8 and B1, Fable deciding after Neon, Opus and Astra,
  29 Nov 2026; the implementation has not been reviewed). The same dialog, stage and zoom, with the image as the layer at one image pixel to one
  CSS pixel, bare in the stage (no radius, no edge), the stage a level-2 band in the level-1 dialog. **Fit never enlarges an image:** it is the
  whole image at 100% at most, and the range is Fit or 100%, whichever is less, to 400%. The head holds the file's name, its facts and "1 of 2",
  and Close; the foot's row holds "Zoom out", the level, "Zoom in", "Fit" and **"Actual size"** (100%) at the start, the key hint, then
  "Previous", "Next" and "Download {name}" at the end. Fit and Actual size are actions, never drawn pressed, disabled where they would do
  nothing; the level is the only number. On a row of its own the end group's first glyph is on Zoom out's line. **The arrows at Fit:** where
  nothing scrolls, the inline arrows go to the previous and next image (mirrored right to left), wrapping; zoomed, they scroll. **A press on
  the image zooms** about the pointer (the owner, 29 Nov 2026): at Fit to Actual size (one step in where Fit is already 100%), zoomed back to
  Fit, and the cursor says which (`zoom-in`, `zoom-out`); a double press is one toggle, and a drag pans and never zooms. **Its exit is a fade
  alone** (the owner, 29 Nov 2026): the box and what it holds keep still, and the page keeps its lock until the exit has run; the entry keeps
  the dialog's own motion. A new image (another by its address, or a step the reader took) opens at Fit from
  its start; the same image moved in the gallery (older attachments loaded above it, new ones after) keeps the reader's zoom and place.
  Under 1% (a very long image) Fit is the fraction itself, read "<1%"; a drawing's Fit stays the whole per cent. A Shift chord on the
  number pad is the browser's. Closing asks the app at once and the dialog runs its exit after; a thumbnail pressed during the exit opens
  it again. The stage's ring is drawn above the image, so a zoomed
  image never covers it, and the arrows' hint keeps its room unseen while zoomed. Focus returns to the thumbnail that opened it, whoever
  closes it, and the dialog takes its direction from it, either way. Download is a link (a native anchor) only to a relative, `http` or
  `https` destination that `safeHref` passes; an app with a `blob:` image hands the viewer `onDownload`, a button. The dialog loads on demand.
### Motion in a diagram

Decided by the council for the owner's handoff (DECISIONS 287 to 291 and 292). **Status:** the implementation has not been reviewed.

Still is the default and is the drawing above, unchanged. Animated adds an entrance and, where the data names them, a flow line, a pulse
or a packet. Motion never carries a fact alone, and it runs only where lines are drawn.

- **The entrance plays when the figure comes into view** (two fifths of the drawing, or of the window for a taller one), by itself, once a figure
  a page load, on every figure that asks for it. It is not the page's one entrance and is not stored between visits, unless the figure
  asks for `entrance: "first-visit"`: then a mark is stored when an entrance that played finishes or gives way to the reader, and later
  visits are at rest. A visit at rest by mode stores nothing.
- **Trace:** each line draws along its length at `speed-diagram-trace`, between `duration-diagram-line-min` and `-line-max`, on
  `ease-in-out`, in the author's order (a schema's by where each starts), `duration-diagram-stagger` apart. A head fades in over
  `duration-slow` as its line is 85% drawn. Each line is revealed on its own.
- **A sequence:** its messages go in order, `duration-diagram-step` apart. A message's label lifts from secondary to primary ink over
  `duration-slower`, then its arrow draws over `duration-diagram-arrow`.
- **Every word is at rest in the first frame,** edge labels included. An entrance ends inside `duration-diagram-limit` (five seconds):
  the stagger or the step shrinks to fit.
- **It never plays** when the figure is still, under reduced motion, in forced colours, under the hold or in print. **It settles at
  once** when a node is hovered or focused, a key is pressed in the drawing, one of the figure's controls is used, the hold is set, the
  page prints or the figure's data changes.
- **Measured again** (the faces arriving, a change of width, a parent's render), a figure whose lines are the same is not written to; a
  pending figure stays pending on its new lines; a running entrance carries on, on the new lines, from the clock it started on, with
  every line that was whole still whole; a layout with no lines is at rest. A loop starts again on the new lines.
- **Flow** (`flow` on an edge): cuts of `size-cut` in the ground colour every `size-diagram-flow` march toward the head at
  `speed-diagram-flow`. Cuts exist only while they move: held, traced, still and printed, the line is solid, so the key stays true. A line
  with under 48px showing does not flow. A dashed line's own dashes march, one period every 625ms, and sit where the key draws them
  whenever they are not moving.
- **Pulse** (`pulse`, a route of nodes): a solid bead of `size-diagram-bead`, at most two fifths of the line showing, one hairline proud
  of its line on each side, at `speed-diagram-pulse`. It leaves from a card's edge and is taken in at the line's end, rests
  `duration-diagram-rest` at each card, and starts again `duration-diagram-pause` after the route.
- **Packet** (`packet`, a route of nodes): a `size-dot` dot with a hairline ring in the ground colour. A leg runs at
  `speed-diagram-packet`, between `duration-diagram-leg-min` and `-leg-max`, on `ease-in-out`; the dot stops `space-1` short of the line's
  end, is taken in over `duration-base`, and rests `duration-diagram-rest`. It sends itself every `duration-diagram-repeat` (`repeat`), or
  once for each new `send` value.
- **A card a mover rests on** takes its arrival step: its rim `diagram-hit`; the focal card's fill and edge `diagram-focal-hit`.
- **One mover a figure:** a pulse or a packet, never both. A second message waits for the first, and one may wait. Flow is a state of a
  line and never runs on an edge the mover travels.
- **The loops** (flow, a pulse, a packet that repeats) run only while the figure is in view, the tab is showing and no node is traced.
  `data-loops="held"` clears them to rest. A figure that can loop draws "Pause animations", the hold's own button (`LoopsToggle`'s
  Button form at `size="sm"`), in its foot after "View as list" (WCAG 2.2.2). A trace stops them; they start again
  `duration-diagram-pause` after it ends. Neither motion button prints.
- **A text sequence** builds by ink: a message's label and arrow lift to their resting ink at its turn. No line is hidden and there is
  no caret.
- **Drawn again** (`replay`, DECISIONS 405): the author asks, and the foot draws "Draw again". A press plays the entrance from its first frame,
  inside `duration-diagram-limit`, starting on the press; the lines are never hidden to wait. It ends a run, clears a trace and sends nothing;
  a send waits for its end. It plays under the hold, which never stops what the reader started, and the hold set while it plays settles it.
  There is no button under reduced motion, in forced colours or in a layout that draws no lines, and none in the viewer. Nothing but a press
  in the figure's own foot starts one: the button, or an app's action calling `replay()` inside its press (before its first `await`). An app
  never presses it for the reader, and `data-entrance` is Basalt's own state, not an API. `replay()` on a figure without `replay` returns false with a
  development error that says to set `replay` on the figure; under reduced motion, in forced colours or with no lines drawn it returns false and says
  nothing. A motion
  button that leaves while it holds focus hands focus to the control before it in the foot.
- **A sequence's run** (`run`): "Play the run" sends one packet through every message in order. It may pass five seconds; while it
  runs the button reads "Stop the run" and stops it. The hold does not stop it.
- **Reduced motion:** the figure is still; a run steps through its messages by colour alone. **Forced colours:** the figure is still; a
  run's dot is `Highlight` with a `Canvas` ring. **More contrast:** a card's arrival rim is `text-primary`. **Print:** at rest, every
  line whole.

### Service marks

Decided by the council for the owner's handoff (DECISIONS 287 to 291 and 292). **Status:** the implementation has not been reviewed.

An architecture card, a data flow's step and a sequence's participant may carry its service's own mark: 16px (`size-icon-sm`), in the top end corner inside the padding, with nothing
behind it. The card's first line keeps `space-6` clear of it. A participant's head keeps `space-6` clear on both sides, so its name stays
over its lifeline; a stacked chip draws the mark before the name.

- **A mark is its owner's file and Basalt never recolours it.** It has a form for light grounds and a form for dark grounds; a card takes
  the form for its ground, and the focal card the other theme's. A one-colour mark with one published file and no rule against it gets its
  second form by swapping its one fill for white or black. Nothing else is done to a file but stripping what does not draw and fitting
  the view box to the artwork.
- **A mark is decoration.** It is hidden from assistive technology and not drawn in forced colours, and it never carries a fact alone:
  the card's words name the service. It is not a control or a status and does not change on hover, trace or arrival.
- **A mark is in Basalt's set only if** it is the owner's own file, has both forms, reads at 16px on every ground, holds no lettering,
  and its ink is 3:1 on levels 1 to 3 in both themes. A service without one is its name alone, never a stand-in. On the dark theme's
  focal card AWS's orange, green and teal and CodeRabbit's orange are 2.57 to 2.71:1; that is recorded and accepted, and the test names
  them. **The exceptions** (the owner's word, DECISIONS 297): Jenkins, ServiceNow and BlazeMeter carry unofficial one-colour drawings
  (Simple Icons' and Devicon's), black on light grounds and white on dark, and Bedrock carries AWS's service icon with its tile removed and
  its glyph in the tile's teal. Each is marked unofficial in the manifest, with every edit made to the fetched file.
- **Each mark is recorded** in `packages/react/marks/manifest.json`: its source, the date fetched, its terms, its forms and what was done
  to the file. Each is one module (`@srasyndicate/basalt/marks/<id>`), outside the package's index, and the HTML skill writes into a page
  only the marks it names. The owner decided to bundle them and may remove any (DECISIONS 291).
- An app's own mark is `{ onLight, onDark }`, two URLs it has the right to show, drawn in the same seat.
- **In print** a mark prints (`print-color-adjust: exact`, with the `-webkit-` form), in the form of the theme the page prints in.

### Forced colours and more contrast

- Forced colours: lines `CanvasText`, a dimmed line `GrayText`, a traced line `Highlight`; contours `CanvasText`; boundaries, lifelines
  and rules `GrayText`; plates and cuts `Canvas`; the focal node `CanvasText` under `Canvas` ink, with `forced-color-adjust: none` on
  it and every colour inside set by hand (Chromium otherwise paints a `Canvas` backplate under its words); the focus ring `Highlight`.
- More contrast: the aliases apply. The focal node's quiet ink goes to full strength. `diagram-structure` and `diagram-edge-dim` are
  the input boundary and do not step.
- Print: the lines, the key's swatches, a card's mark and every focal node's fill (with a mark or without, DECISIONS 298) print whatever
  the reader's "Background graphics" setting (`print-color-adjust: exact`, with the `-webkit-` form).
- Forced colours: cardinality marks follow their line; an activation's edge is `CanvasText`; a frame's edges are `GrayText`; a
  linked name is `LinkText`, underlined.
- Forced colours, planning: a bar `Canvas` under `CanvasText`, the focal bar `CanvasText`; tick and level lines drop; the today line, a
  dashed rule and an empty slot `GrayText`; the line of visibility, the cut, the over-limit rule, a blocked contour and the journey's line
  `CanvasText`; a critical task 2px `CanvasText`.
- Print: a figure prints untraced, in its resting ink, and in the light theme whatever the screen shows. The foot does not print: no
  control is drawn on paper, and the list prints only where the reader opened it.
- Right to left: the figure mirrors and its words do not, drawn and stacked (stacked, the rail and the trunk run down the right, a
  branch is indented from the right, and the end lines and the end gutter are on the left). Identifiers are isolated left to right as
  runs; named sides swap; the arrow keys stay physical; the text art stays left to right. Every string an author writes is a first-strong
  isolate, so a line that starts with digits or ends in a mark keeps its order. A timeline mirrors: the earliest event is at the right.
- Right to left, planning: the figure mirrors, drawn and stacked, and a gantt's time runs right to left.
- SVG and PNG export default to the page surface. Set `background: "transparent"` to omit the canvas fill and cut the ground
  plates out of the strokes beneath them. Cards, structural contours and focal fills retain their Basalt roles.
  Set `theme` separately to `"page"` (default), `"light"` or `"dark"`. The painted header and key follow the figure's chrome,
  and SVG always carries the title and summary as metadata. The title also supplies the filename. A linked card's arrow is omitted. A PNG is drawn through an image, so under a content policy `img-src` must allow
  `blob:` or `data:`; where it allows neither, `diagramToPng` rejects with an error that says so and no file is made (the SVG needs neither).
  The skill's "Download PNG" then says so in a note under the foot's buttons and is switched off; the console names the `img-src` to allow.
  A figure that is not displayed cannot be measured: the promise rejects with an error that says so and no file is made.

### Diagram tokens

| Token | Value | Dark | Light | Use |
|---|---|---|---|---|
| `diagram-edge-main` | `text-primary` | `#f4f4f4` | `#171717` | The main line and its head; a traced line |
| `diagram-edge` | `text-secondary` | `#bababa` | `#4d4d4d` | Plain and dashed lines, their heads, a foreign key's line and dot |
| `diagram-edge-dim` | `border-input` | white 38% | black 45% | Every other line while one node is traced |
| `diagram-structure` | `border-input` | white 38% | black 45% | A group's boundary, a lifeline, a flowchart shape's contour |
| `diagram-focal` | `action-primary` | `#ededed` | `#171717` | The focal node's fill and edge |
| `diagram-focal-ink` | `action-primary-text` | `#000` | `#fff` | Ink on the focal node |
| `diagram-focal-rule` | `black-8` in dark, `white-6` in light | black 8% | white 6% | The focal table's header rule (decorative: it is the other theme's divider, because the focal fill is the other theme's ground) |

| Token | Value | Use |
|---|---|---|
| `size-diagram-node` | 144px | The least width of a node's track in a drawn layout |
| `size-diagram-table` | 224px | The least width of a schema table |
| `size-diagram-lane` | 120px | A data flow's lane-name column |
| `size-diagram-step` | 56px | A sequence's message row |
| `size-diagram-head` | 8px | An arrowhead's length and its width |
| `size-diagram-guide-dash` | 4px | A lifeline's dash, on and off |
| `size-diagram-activation` | 8px | An activation bar's width |
| `size-diagram-foot` | 14px | The room of a cardinality mark at a line's end |

The motion tokens (DECISIONS 292). The motion tokens do not collapse under reduced motion: nothing they time runs there.

| Token | Value | Use |
|---|---|---|
| `duration-diagram-line-min` | 400ms | The shortest a traced line takes to draw |
| `duration-diagram-line-max` | 900ms | The longest |
| `duration-diagram-stagger` | 220ms | Between one traced line's start and the next |
| `duration-diagram-step` | 320ms | Between one sequence message's start and the next |
| `duration-diagram-arrow` | 500ms | A sequence message's arrow drawing |
| `duration-diagram-limit` | 5000ms | An entrance ends inside it; the stagger or the step shrinks to fit |
| `duration-diagram-leg-min` | 500ms | The shortest leg of a packet |
| `duration-diagram-leg-max` | 1100ms | The longest |
| `duration-diagram-rest` | 400ms | A mover's rest at a stop, while the stop holds its arrival step |
| `duration-diagram-pause` | 1200ms | Between two runs of a pulse; and before loops resume after a trace |
| `duration-diagram-repeat` | 4000ms | Between a repeating packet landing and its next start |
| `speed-diagram-trace` | 300 | A traced line, in pixels a second, clamped by the two line durations |
| `speed-diagram-packet` | 250 | A packet's leg (4ms a pixel), clamped by the two leg durations |
| `speed-diagram-pulse` | 120 | A pulse's bead |
| `speed-diagram-flow` | 16 | A flow line's march |
| `size-diagram-bead` | 24px | A pulse's bead, along the line |
| `size-diagram-flow` | 12px | From one flow cut to the next (a cut is `size-cut`, so 10 on, 2 off) |
| `diagram-hit` | `text-secondary`; `text-primary` under more contrast | A card's rim while a mover rests on it |
| `diagram-focal-hit` | `action-primary-hover` (`#fff` dark, `#000` light) | The focal card's fill and edge while a mover rests on it |

Under more contrast `diagram-focal-rule` is drawn as `diagram-focal-rule-contrast` (`black-45` in dark, `white-38` in light: the other
theme's input boundary, 1.18), the way the other aliases of that mode are declared.

**Not tokens, by choice:** the gaps, the rail (`space-3`), the trunk (`space-8`), the branch indent (`space-12`), the entry inset
(`space-6`), the end gutter (lanes at `space-3-5`, four at most), the turn stagger (`space-5`), the schema's gap where marks are drawn
(`space-12` plus `space-3`), a corridor's lanes (`space-3`), the viewer's zoom steps and limits (ratios, the reader's) and the
quarter-point slots are rules made of the space scale. So are the gantt's bar height (`space-4`), its floor and its scale inset
(`space-2`), its bound (512), a journey's level pitch (`space-8`; `space-6` in the strip) and the matrix gap (`space-4`); the start stub
(`space-10`), the gap above a row that holds a composite's start mark (`space-16` plus `space-10`), the final mark (`space-3-5`), a state's gaps (`space-16` plus `space-4`, and `space-16`), a deployment's column gap
(`space-16` twice), a timeline's lanes (`space-6` above, `space-10` below, `space-3` between), its break (`space-8`) and its tick
(`space-1-5`).

## Layout

The layout lengths and breakpoints (decision 101). Each is a token under `size`, emitted to CSS, JavaScript and Swift.

**Status:** decided by the council (DECISIONS 101); the implementation has not been reviewed. The names were counted one by one,
because no whole set had two of three votes; the owner is asked to look at them as a close call.

| Token | Value | What it is |
|---|---|---|
| `size-header` | 56px | The sticky bar: its border box, its hairline inside. The top safe area is padding above it |
| `size-tab-bar` | 56px | The phone tab bar, its hairline inside, before the bottom safe area |
| `size-sidebar-width` | 256px | The app sidebar from the large breakpoint; also a page's own aside |
| `size-rail-width` | 72px | The rail, from the medium breakpoint to the large |
| `size-page-width` | 72rem | The inner row, gutters inside: the header's row and a data page |
| `size-prose-width` | 34rem | A prose page's text column |
| `size-gutter` | `space-6` (24px) | The row's inline padding |
| `size-gutter-narrow` | `space-4` (16px) | The same, under the medium breakpoint |
| `size-section-gap` | `space-32` (128px) | The space between a page's sections, from the large breakpoint |
| `size-section-gap-md` | `space-24` (96px) | The same, from the medium breakpoint to the large |
| `size-section-gap-narrow` | `space-16` (64px) | The same, under the medium breakpoint |
| `size-display-measure` | 13em | The widest line of display type, in the headline's own em |
| `size-breakpoint-md` | 720px | Below it: the phone (tab bar, the menu sheet, the narrow gutter) |
| `size-breakpoint-lg` | 1024px | From it, the sidebar; below it, down to md, the rail |
| `size-breakpoint-container-sm` | 340px | A component's own width: from it up to `size-breakpoint-container` a two-line `Button`'s note shares the label's line |
| `size-breakpoint-container` | 480px | A component's own width: a description list stacks and a chart goes narrow |
| `size-breakpoint-container-lg` | 640px | A component's own width: under it the 56px tabs step to 48, stacked panels turn off and the period stepper takes its own row |
| `size-breakpoint-short` | 480px | A window's height (cimip-gaps-3 T5): under it nothing is pinned to the window's top or bottom. `breakpoint.short` |
| `size-sheet-width-wide` | 720px | A wide side sheet (cimip-gaps-3 T5): the large container breakpoint plus the body's two `space-5`, with room for a classic scrollbar |
| `size-description-label` | 160px | The description list's label column |
| `size-list-width` | 320px | The list column of a list with a preview pane; the pane is pushed instead below this + `space-4` + `size-breakpoint-container` (816px) |

- **A rem token** stays a rem in CSS and JavaScript, so the measure follows the reader's text size. In Swift the generator resolves it
  to points at 16 to the rem (72rem is 1152, 34rem is 544), and the generated doc comment says so.
- **Derived properties** are set by Basalt's layout CSS and are not tokens, because each adds what only the device knows:
  - `--basalt-gutter`: `size-gutter`, or `size-gutter-narrow` under 720. Apps use this one.
  - `--basalt-section-gap`: `size-section-gap`, `size-section-gap-md` from 720 to 1023, or `size-section-gap-narrow` under 720.
  - `--basalt-hero-size`, `-line-height` and `-tracking`, and the same for `--basalt-display-*` and `--basalt-lead-*`: what a role resolves to in the
    window's band (see [Display type](#display-type)).
  - `--basalt-sticky-offset`: `size-header` plus `env(safe-area-inset-top)`, the bar's own height, and the hook a page sets (a bar that is not 56
    high sets it on the root). The `top` of anything sticky under the bar is `--basalt-sticky-top`, the offset plus a sticky `ConnectionBar`'s
    height (see [Where things stick under the bar](#the-keyboard-and-what-is-pinned)); with `space-4` added that is the page's `scroll-padding-top`,
    so an anchor lands below the bar.
  - `--basalt-bottom-offset`: `size-tab-bar` plus `env(safe-area-inset-bottom)` under 720 in an app with a tab bar, else 0 (and 0 while an
    on-screen keyboard is up: the bar is covered). It is the page's bottom padding, and from 720 where the toast stack sits.
  - `--basalt-pinned-top` and `--basalt-pinned-bottom`: the measured form (see [The keyboard and what is pinned](#the-keyboard-and-what-is-pinned)),
    what really covers each edge, while a page opts in.
  - `--basalt-keyboard-inset`, `--basalt-viewport-top` and `--basalt-viewport-height`: while an on-screen keyboard is up, what it covers at the
    bottom, where what is seen starts, and how tall it is.
  - `--basalt-shell-width`: `size-sidebar-width` plus `size-page-width`, the capped app shell's width. An app sets it on the root for
    another cap.
- **Breakpoints in CSS** are range syntax with the number written and a lint exception that names the token, because a media or
  container query cannot read a custom property: `@media (width < 720px)`, `@container (width < 480px)`. Range syntax means there is no
  719/719.98 pair to keep in step and no gap on a fractional viewport. Components answer their **own** width (`@container`); pages
  answer the viewport.
- **For apps with PostCSS,** the tokens package generates `breakpoints.css` (`@custom-media --basalt-phone (width < 720px)`, `-md`,
  `-lg`, `-rail`). **In script,** `@srasyndicate/basalt-tokens/breakpoints` exports `breakpoint.md`, `.lg`, `.container`, `.containerSm` and `.containerLg`, so
  ``matchMedia(`(width >= ${breakpoint.md}px)`)`` never carries the number, and `@srasyndicate/basalt-tokens/durations` exports `duration` (every
  named duration in milliseconds: `duration.confirm`), so a timer never carries one either. The HTML skill reads both at build time
  (`%bp-container-lg%`, `%duration-confirm%`), and `packages/tokens/test/repeated-numbers.test.mjs` holds every number written in a query to its token.
- **A prose page** (`Prose`) has a column of `size-prose-width` on the row's **start edge**, never centred: its first letter lines up
  with the brand above it and with every chart and table. A data page fills the row.
- **On Apple platforms** the sidebar width is `navigationSplitViewColumnWidth(Basalt.Size.sidebarWidth)`, the system's bars stay native,
  the compact size class is the phone, and measures are `@ScaledMetric` so a prose column grows with Dynamic Type.
- **The HTML skill's build** substitutes these values instead of hand-writing 720 (DECISIONS 91, batch 7): its sources write `%bp-md%`,
  `%bp-lg%` and `%bp-container%` in range syntax, and the build reads them from the generated tokens.

### App pages and a page before the app

`AppPage` is the `main` of an app page under a `SiteHeader` (no shell): the page row with the shell main's block padding, `space-6` above and
`space-16` below. `MessagePage` is one message on the page's surface when there is no app to show (signed out, no access, maintenance, a link that
expired), never a loading screen (that is `PageWait`): the page's one `main`, at least `100svh`, a block of the prose width centred both ways by auto
margins that fall to 0 when it is taller than the window, so its top is never cut; its lines start on its start edge, with no panel, rim, header, tab
bar or smoke. A brand (`space-6` under it), the `h1` at 18/26, a description at 14/20 in secondary (`space-2` under the title), what the app adds
(`space-4` above), then a `Cluster` of actions (`space-6` above). `Cluster` is layout only. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.

### The page: the row, the sections and the columns

**Status:** decided by the council and approved by the owner (DECISIONS 137 and 139); the implementation has not been reviewed.

- **The page base** is opt-in: `base.css` sets `body` to no margin, `surface-page`, primary ink and the sans family at `text-base`, in `@layer basalt`.
  It sets nothing on `html` and resets nothing else. No component stylesheet styles `body` (cimip-gaps-3 T1).
- **The page row** (`PageRow`) is `size-page-width` with `--basalt-gutter` inside, the site header's row exactly, so every headline, lead, table
  and chart starts under the brand. It is the row of the first screen too: art that wants more is full-bleed in a `Stage`, never a wider
  row. The side safe area replaces the gutter where it is larger, as the header's padding does.
- **Sections** (`PageSections` holds `PageSection`s, each with a `SectionIntro` for its headline, lead and `SectionActions`) are one section
  gap apart (`--basalt-section-gap`: 128, 96, 64). A page's first section starts half a gap below the bar; a section's head is half a gap
  above its body; the page ends one gap above its footer.
- **No screens of empty page.** The widest empty band on a page is one section gap, art excepted. A first screen is as tall as what it holds:
  no section is sized from the viewport (`vh`, `svh`), and none is made tall to be scrolled through. A page is also tested, not only
  styled: the first line of the next section's headline shows on the first screen at 1440×900, 1280×720 and 390×844. That test yields when a
  reader enlarges text or spacing, and it is never met by shrinking type, clipping, or fixing a height.
- **Columns** (`Columns`, with `ColumnsItem span` for an item's own) are twelve tracks on the row, the gutter as the column gap and
  `space-8` as the row gap: layouts `2`, `3`, `4`, `7-5`, `5-7`, `8-4` and `4-8`, or an item's own span. From 720 to 1023 `2` and `3` hold,
  `4` becomes two rows of two and everything else stacks; under 720 every item takes the full row, in source order. **An item's own span holds
  from 1024 only** (DECISIONS 144): from 720 to 1023 the layout's rule decides, so an unnamed layout's items, and an item that sets its own span,
  are a full row there, and a hand-written 7 + 5 cannot escape the stacking of a named `7-5`. A display headline never sits in a span under 7:
  `ColumnsItem` warns in development when it holds a display or hero heading in a `span` under 7, and `Columns` does the same for the items a named
  layout makes under 7 tracks from 1024 (every item of `2`, `3` and `4`, the 5 of `7-5` and `5-7`, the 4 of `8-4` and `4-8`); the heading is drawn as written
  and the warning costs a production build nothing. Columns are a page's: a component lays out its own items by its own width (the auto-fit grid).
- **Layout changes at 720 and 1024 only,** on the viewport, and a component answers its own container at 340, 480 and 640 (`size-breakpoint-container-sm`, `size-breakpoint-container` and `size-breakpoint-container-lg`). The display roles, the lead, the section
  gap and the columns change at those two widths, so a page has three shapes to check. **No new breakpoint:** 900 and 1280 are not adopted
  (the row is already 672 to 975 wide at 900, and past 1152 nothing has room to change at 1280). A site's art may answer its own measures as a
  container query on the art.

### Panes, carousels and scroll areas

The look port, batch O4 (DECISIONS 492, 497, 498, 500). Status: decided by the look-port council (Fable decided) with the owner's thumbs up on the port; the
implementation hasn't been reviewed.

- **Resizable** is two panes and a handle. The handle is a 1px `border-divider` line (a named vertical line) with a grip on it: `space-2` by `space-6`,
  `radius-full`, the level's plate with an inset `border-input` edge (3:1). Its hit area is `space-6` (24) wide on a fine pointer and `size-tap-min` (44) on
  touch. A hovering pointer and a drag brighten the line to `border-hover`; the grip keeps its `border-input` edge. Focus is the +2 ring round the grip. It is
  a `separator` with a value in percent: the arrows move 2 (Shift 10), Home and End go to the limits, and a press with no drag steps to the default, the
  maximum and the minimum in turn and says the value (WCAG 2.5.7). Under 720 the panes stack with a divider between them and there is no handle. Forced
  colours: the line `CanvasText`, the grip `ButtonFace` with a `ButtonText` edge.
- **Carousel** is a native scroll-snap track with no scrollbar: three slides across from 1024, two from 720, `size-carousel-peek` (84%) of the track under
  it, `space-4` apart. Its head is the title (`text-md` 600), the count ("1–3 of 6", `text-sm`, secondary, tabular, in a seat as wide as its widest form,
  said politely) and the joined secondary `sm` pair; an arrow is off at its end and keeps focus, and scrolls by one slide (at once under reduced motion). The
  track fades the edge that hides more. No autoplay, no dots.
- **Scroll Area** is the fade port as a component: the content fades at each edge that hides more (Cut content fades), the frame draws the +2 ring while
  the port is a keyboard stop, and where the system draws classic bars the port's is thin, `border-input` on a clear track. The page's scrollbar is untouched.

## Art

Full-bleed art at the top of a page, and pictures in the flow (decision 104; the council voted 8.5, 8.5 and 8, a three-member round, DECISIONS
93). The components are `Stage` and `PairedArt` (the stage), `FramedArt` (a figure), and the headroom check, a test helper.

**Status:** decided by the council (DECISIONS 104); the implementation has not been reviewed.

### The stage

Full-bleed art at the top of a page, behind a clear [site header](#the-clear-bar-over-art). One stage at the top, which is the page's first content, and at most one [closing block](#the-closing-block) at the end (DECISIONS 162, vote 2).

- **Level 0.** It is the page painted with art: no rim, radius, shadow, line or fade is added where it ends. It ends on `art-field`, the page
  colour, so there is no seam. A soft end is the art's own pixels.
- **It starts at y = 0 under the bar,** pulled up by `size-header` plus the top safe area (the sticky offset), and its content starts below
  the headroom. Its height is the hero's, not the stage's. While its art loads it shows `art-field`.
- **Paired art.** The stage takes a dark and a light version and shows the one for the page's theme, including a theme chosen with the toggle
  (the theme roots choose, as the tokens do, so `prefers-color-scheme` alone is not enough). Art drawn with the art tokens swaps by itself.
  It is never dimmed, inverted, tinted, filtered or blended. A picture with one version is not a stage: it goes in a frame.
- **Decorative.** Stage art is hidden from assistive technology. In forced colours it is not drawn (the stage is `Canvas`), and in print it
  does not print.
- **What is on it** is ink in quiet zones and solid level-1 panels with their rim: never glass, a scrim or a translucent card. A credit goes
  under the stage in the flow, never on the art.
- **The headroom** is the top `size-stage-headroom` (80px: the bar's 56 plus `space-6`) plus the top safe area, across the full width. It
  holds no pixel past `art-quiet-limit`: nothing lighter in dark, nothing darker in light. The stage declares that its headroom passed (the
  `headroom` prop), and `SiteHeader` clears only over a stage that declares it. The same limit holds for any ink the stage's content puts on
  the art: its zone is marked `data-quiet`, and the drawn art keeps detail out of it. How the art leaves room is the art's; a quiet zone need
  not be a box. The top safe area is unverified on a real notch.

### The closing block

A second form of `Stage` (`closing`), at the page's end (DECISIONS 162, vote 2, 4 to 0; Blacksand's "The way in"). **Level 0 on `art-field`,** as the stage is.
**No headroom and no pull-up:** there is no bar above it, so it has no headroom marker and declares none (`headroom` has no effect), and the bar is not
changed by it. The air above it and its top padding are `--basalt-section-gap` (128, 96 or 64 by width: consent rows 5 and 6, the prototype's slopes
snapped to the page's own steps, the ends equal); its bottom padding is the art's room to the floor, `--basalt-stage-room`, which the app sets. Its art
layer is the stage's (absolute, `inset: 0`, clipped, `pointer-events: none`, hidden from assistive technology), and its words and actions sit in `data-quiet`
zones, which `checkHeadroom` reads grown by `space-1-5` (`stage: ".basalt-stage[data-closing]"`: a closing block has no headroom marker, so only its zones are read, and it must have one). **Its marks keep out of those zones at every width:** place them in pixels inside the top padding, never by a percentage of the block's height, which lands on the words when they wrap taller on a phone (round 45 drew stars on its headline at 390 that way). **Its art is held still:** a mark that carries `data-ambient` is drawn at full opacity and does not
loop, because a page has one ambient loop and it is the top stage's (the 24-mark cap and the one hold stand). In forced colours and print the art is not
drawn, the block is `Canvas` and its bottom padding is `space-16`. The sky, the dunes and the grain are the site's own. **A drawing with labels set on it
is not ported** (vote 3, 3 to 1): it recomposes for its box, which foundations already calls the site's own (DECISIONS 146 F). Status: the implementation
hasn't been reviewed.

### The headroom check

A test helper for a product's own browser tests, and Basalt's, imported from `@srasyndicate/basalt/testing` (a module of its own; the root
export and the components never import it, so it is not in an app's bundle). `checkHeadroom(browser, { load })` renders the page at 390 and
1440, in each theme, at 1x and 2x, with the bar's ink and the stage's content hidden, reads every device pixel of the headroom and of each
`data-quiet` zone, and fails if any pixel crosses the limit, naming the worst one. Nothing samples at run time: a cross-origin image cannot be
read, and it would cost every page. The pixels come from a screenshot decoded on the page's own canvas, so the browser resolves every colour,
`oklab()` and `oklch()` included. Each `data-quiet` box is read grown by `space-1-5` on every side, so a zone needs no CSS (DECISIONS 146 F). Add the product's own art breakpoints to `widths`.

### Framed art

A picture in the flow is a distinct object, so a panel's geometry.

- **The rim** is a real 1px border outside the art (`border-rim`, lit on top in dark), never laid over its pixels. **Radius 12** on the page
  (`radius-lg`); inside a panel the nested-radius rule (a card's 12 less its 20 of padding is square). **No shadow:** it does not float.
- **Drawn art** goes in the same frame (`art` in place of `src`, an inline `svg` or `canvas`): it keeps its proportions and fills the box (`fit="slice"`, the default; `meet` shows all of it on `art-field`), held at its `anchor` (`end floor` is `xMaxYMax`), and its lines do not scale (`vector-effect: non-scaling-stroke`). `Stage` takes the same `fit` and `anchor`, `slice` by default too; a drawing's own `preserveAspectRatio` stands unless a `fit` or an `anchor` is passed. A drawing that must recompose for its box is the site's own, and so is one with labels set on it (DECISIONS 146 F and 162, vote 3).
- **An aspect ratio is always set,** from the four tokens (`aspect-photo`, 3:2, is the default) or any other (`ratio`, `"21 / 9"` or a number), so the frame
  reserves its box before the art loads and nothing shifts. The art fills it with `object-fit: cover`. **Any child** (a map, a video, an embed) takes the same frame,
  fills it and speaks for itself: it is never hidden or named as one image, so its own controls and words stay reachable (look port O3).
- **While it loads,** and if it fails, the frame shows `surface-placeholder` and nothing else: no shimmer (a placeholder is not running work, so it does not loop), no spinner, no
  blurred preview (blur belongs to the chrome). Once decoded the art fades in over `duration-base` on `ease-out` (100ms, opacity only, under
  reduced motion). If it fails, meaningful art shows its alt text in secondary at 13/18, centred; decorative art shows nothing.
- **Caption and credit** are a `figcaption` under the frame, `space-2` below it, start-aligned, at most `size-prose-width`: the caption is
  `text-sm` in secondary and the credit a line of its own at `text-xs` in tertiary. Never over the art.
- **Print and forced colours:** framed art is content, so it prints and keeps its pixels, and its rim is `CanvasText`.

### Art tokens

| Token | Dark | Light | Use |
|---|---|---|---|
| `art-field` (`color.art.field`) | `neutral-0` | `neutral-98` | The ground of drawn art and of a stage: the page colour |
| `art-tone-1` | `neutral-7` | `neutral-94` | The first step off the field: a horizon, a far ridge, a shadow |
| `art-tone-2` | `neutral-20` | `neutral-75` | Middle forms, and the last tone a quiet zone may hold |
| `art-tone-3` | `neutral-42` | `neutral-52` | Detail starts here: lit edges, lines, stars. Never in a quiet zone |
| `art-tone-4` | `neutral-75` | `neutral-30` | Strong forms and highlights |
| `art-mark` | `text-primary` | `text-primary` | The strongest point art may reach |
| `art-quiet-limit` | `art-tone-2` | `art-tone-2` | No pixel past it in the headroom or a quiet zone: `#333333` in dark, `#bfbfbf` in light |
| `size-stage-headroom` | 80px | 80px | `size-header` plus `space-6`; the safe area is added by the layout CSS (`--basalt-stage-headroom`) |
| `aspect-square`, `-photo`, `-screen`, `-wide` | 1, 1.5, 1.6, 1.7778 | | 1:1, 3:2 (the default), 16:10, 16:9 |

- **Drawn art is monochrome:** greys from the tones, named by their distance from the field and not by light or dark, so one drawing swaps
  between the themes by itself. It never goes past `art-mark`, and gradients are only between neighbouring tones. No accent. **A text ink is not an art tone** (DECISIONS
  162, vote 1, 3 to 1): a drawing's lines take the tone nearest the ink they were drawn in, `text-primary` to `art-mark` (the same colour), `text-secondary` to
  `art-tone-4`, `text-tertiary` to `art-tone-3` and primary at 30% to `art-tone-2`; stroke widths are the drawing's own, and text drawn in the SVG stays a text
  ink. SRA's windows and curve are the first drawings to take them (in dark the mid lines get a little lighter and the fine lines a little darker).
- **Photographs are content:** they keep their own colour, in a frame, as they are.
- Every colour is an existing neutral, so no primitive is new. The contrast tests carry `text-primary`, `text-secondary` and `border-focus` on
  `art-quiet-limit`, and `text-primary` on `state-selected` and `state-hover` over it, in both themes.
- **On Apple platforms** the system bar is transparent at the scroll edge and a material once content scrolls under it, so it does this
  itself; the art tokens generate to Swift like every colour (`Basalt.Colors.artField`, `Basalt.Aspect.photo`).

## Motion

| Token | Value | Use |
|---|---|---|
| `duration-instant` | 0 | Hover-in colour, selection |
| `duration-fast` | 100ms | Hover-out, toggles, colour changes |
| `duration-base` | 150ms | Tooltips, menus, popovers, the hover glide in popup rows and in navigation |
| `duration-slow` | 200ms | Dialogs, accordions, tab indicator and panel, the segmented and vertical-tab pill, a value glide (`useGlide`) |
| `duration-slower` | 300ms | Sheets and drawers, a travelling spinner, a travel's leg of up to 150px |
| `duration-figure` | 600ms | A figure's own motion: each mark of a page's one entrance, and the longest leg of a travel the eye follows. Never a control, popup, panel, page or block |

`duration-stagger` is 22ms: the step between the marks of one figure entering, shrunk so every start falls within `duration-slow`
of the first. Under reduced motion `duration-figure` is 100ms and `duration-stagger` is 0.
A diagram's own durations and speeds (`duration-diagram-*`, `speed-diagram-*`) are in [Motion in a diagram](#motion-in-a-diagram);
they time nothing but a diagram.

Loops are not on this scale: they repeat while work is happening. `duration-loop-ring` is 640ms,
`duration-loop-braille` 800ms, `duration-loop-fade` 1200ms and `duration-loop-ambient` 6000ms, the middle period of a page's
one ambient loop (each mark runs 0.6 to 1.4 times it).

**A theme switch is instant.** For the change that applies a theme or palette, every transition's duration and delay is zero and nothing
else is touched (`data-theme-switching`), so loops keep their phase and a movement already running finishes on its own time. What the
choice itself moves (the theme choice's pill, a closing menu) moves as usual. (DECISIONS 420: the attribute is set, the theme written, style
flushed and the attribute removed in one call; an app can see it but does not set it.)

| Curve | Value | For |
|---|---|---|
| `ease-out` | `cubic-bezier(.16, 1, .3, 1)` | Entries, and every move that answers input |
| `ease-in` | `cubic-bezier(.4, 0, 1, 1)` | Exits, at three quarters of the entry |
| `ease-in-out` | `cubic-bezier(.65, 0, .35, 1)` | A rest-to-rest travel the eye follows: TravelSpinner, and a traveller crossing a figure (see Travel), and loop pulses |
| `ease-linear` | `cubic-bezier(0, 0, 1, 1)` | Spinners |

Nothing overshoots: Vercel's overlays overshoot by 10% (`cubic-bezier(.175, .885, .32, 1.1)`);
Basalt's settle. A press is a colour step over `duration-fast` on `ease-out`, on `:active` only, never when
disabled, loading or busy. Nothing scales or moves on press, on any control; there is no `basalt-press` utility. A popup (Menu, Select,
Combobox, Popover, Tooltip) enters from opacity 0 and scale .98, from where it grew
(`--transform-origin`), with no offset, in `duration-base` on `ease-out`, and leaves at three
quarters of that on `ease-in`. A Dialog enters the same way from its own centre (it grows from no opener), in `duration-slow`, and leaves at three quarters of that on `ease-in`. The horizontal tab underline, and the panel that moves 8px with it, run on
`duration-slow` `ease-out`; the panel never remounts. Four kinds of thing loop, and nothing else: a mark that says work is running
(the ring, braille, a busy Button's ring, a busy TextButton's underline, the indeterminate Progress bar, Sparkline's loading line, Skeleton's pulse and a written field's fill), a
queued stage's mark, a page's one ambient loop, opacity only, in its art, and an animated diagram's live lines (a flow line, a pulse, a packet that repeats);
`data-loops="held"` stops all four. **A queued stage's mark** (`StageMark` at `queued`: work that waits to start) breathes by opacity alone,
from `opacity-queued` (0.65) to 1 and back on `duration-loop-fade` and `ease-in-out`, in secondary ink, on the shared clock, and is 3:1 or
better against its ground at every moment. It is the `StageMark` only: a `Badge`'s pending ring, a dot and a word never breathe. It is
still, at full, under reduced motion, under the hold, in forced colours and in print. A stage that has finished never loops.

**The sliding pill.** A one-of-many control, the segmented control and vertical tabs, holds one pill, and it slides to
the chosen item by `transform` and size (`width`, and `height` for the vertical list) on `duration-slow` and `ease-out`,
constant whatever the distance. It is a transition, so a second change turns it from wherever it has reached. The
chosen label's ink changes at the press, over `duration-fast`; it does not wait for the pill. The shared pill is an
enhancement over each item painting its own pill: it is drawn only once the chosen item has been measured, and never
under reduced motion or in forced colours. Under reduced motion each item paints its own pill and fades it over 100ms;
in forced colours the chosen item is `Highlight` with `HighlightText`, with no backplate box. A tap on touch is a
choice, so it slides there too, and a target stays at least 44px. The horizontal underline already slides and is
unchanged. A control where several items can be on has no single pill to move, and does not slide.

**The hover glide.** In the popup rows of Menu, Select, Combobox and CommandMenu, and in navigation, one plate per popup or list follows the
pointer between rows on `duration-base` and `ease-out`, constant whatever the distance; each row's own plate is the
fallback underneath. The primitive stays the authority on which row is active (Base UI's highlight, cmdk's selection);
the glide only paints it.

- **Entering from outside**, the plate appears on that row in place, at once, with no flight from a stale row.
- **Leaving**, a move in progress freezes where it is, and the plate fades in place over `duration-fast` on `ease-in`.
  This is the grace: if the pointer reaches a row while the fade runs, the plate travels from where it is and returns to
  full opacity. Once the fade is done, it appears in place again.
- **The keyboard** moves the highlight at once, with no travel, because in a popup the plate is the keyboard position:
  arrows, Home and End snap it. The last input decides: a pointer glides, a key snaps. In navigation the first key hides the
  glide and the focus ring shows instead (see [Navigation](#navigation)).
- **The command menu** keeps its plate when the pointer leaves, as it always has: it is the selected row, so it never
  fades, and the pointer moves it from that row to the next. **The command list in the page** shows its plate only while the field has
  focus or the pointer is over the list, and fades it, as Menu's does, when neither is true; with a preview pane the plate marks what the
  pane shows, so it stays lit and moves only by the arrows or a press.
- **The notification centre** is the third kind: its entries are links and buttons, so the glide follows the pointer on navigation's rules, one
  plate between entries of 40 and 58 tall, hidden by the first key (with the resting hover), back on the next pointer move.
- **Off** on touch (`(hover: none)`, a coarse pointer or a touch `pointerType`), where the row under the finger shows
  its own plate on press; under reduced motion, where each row lights on its own, in at once and out with a 100ms fade, with
  no travel; and in forced colours, where each row is `Highlight` with `HighlightText`.
- The shared plate is pointer-inert and hidden from assistive technology, and the page is correct without script.

**What persists, stays.** A control or word that is in both states does not remount. Only the
part that changed moves: shared letters stay put, and a change to a panel moves the panel, not the
page.

**What persists, stays** has one more line: a filtered or sorted list moves what stays to its place and never replaces it (see
[Items that move to their places](#items-that-move-to-their-places) and [motion](motion.md)).

**The entrance.** One figure on a page's first screen may draw its marks once, at load, on a first visit: each mark over
`duration-figure` on `ease-out`, `duration-stagger` apart, the step shrunk so every start falls within `duration-slow` of the first.
A bar scales from its baseline, a line draws along its length, a mark fades in; nothing translates, clips or blurs. An entrance draws
one figure's marks inside a frame that is already there. Words, numbers, controls, cards, panels, images and sections never enter;
they are at rest in the first frame, and nothing enters on scroll. A control used mid-entrance takes over: every mark glides from where
it is drawn over `duration-slow`, and the visit counts as seen. The page's path is stored as seen in `localStorage`
(`basalt-entrance:<path>`) when the entrance finishes or gives way, never before it plays. A second visit, reduced motion, the root
hold, a hidden tab, a page opened below its first screen, a script that starts more than a second after navigation, print and no
script all draw the figure at rest, and the hold or printing that arrives while it runs settles it at once, with no new animation (printing is the print media query changing, or the browser's own `beforeprint`, which a real print fires without a media change). A page
change without a reload counts as a load (DECISIONS 143): the app tells the entrance when the change began (`markPageChange()`, the skill's
`Basalt.pageChange()`), and the same gates apply from then: a first visit to that path, on its first screen, within a second of the change;
with nothing reported, the document's own clock is used. A path reached that way is stored as seen when its entrance finishes or gives way.
The skill's chart glides every mark from where it is drawn when a new data set arrives mid-entrance, as React's does. One a page, and only for a figure whose marks carry the page's point: a `Chart` with `entrance`.
A brand mark's own entrance is the brand player's rule and is not counted here. Status: decided by the council (DECISIONS 136) and approved by the owner (DECISIONS 139); the implementation hasn't been reviewed.
A diagram's entrance is a rule of its own and is not this one: it plays when its figure comes into view, on every figure that asks for
it ([Motion in a diagram](#motion-in-a-diagram)).

**Travel.** A traveller that leaves a resting place and stops at another on screen, carrying something the reader follows, moves by
transform on `ease-in-out`: a leg is `duration-slower` up to 150px, 2ms a pixel above that, and `duration-figure` from 300px (so a
diagram puts a stop at least every 300px); it rests 200ms (`duration-slow`) at a stop while the stop takes its colour step, and a run
ends inside five seconds. Each trigger is its own traveller: a second leaves from the start while the first keeps its course, and with
two in flight a third lands the oldest at once, its outcome written. Under reduced motion the traveller appears at its destination
with a 100ms fade and the outcome is written at once. The hold does not stop a travel the reader started, and nothing sends itself
under it. The timing is `travelLeg`, `travelRun` and `createTravellers`, exported; a run ends inside five seconds for every plan it accepts (no leg is made shorter than 100ms, and a plan whose rests and shortest legs cannot fit, more than 17 legs, 16 stops, is refused with an error); `TravelSpinner` keeps its single `duration-slower`
leg, because it answers an accept in an app. Anything that answers a pointer or key in place (the pill, the plate), an entry or exit,
scroll and a loop is not a travel. Basalt's own diagrams move their packet on slower legs of their own, hold one mover at a time and let a run the reader starts pass five
seconds with a button that stops it ([Motion in a diagram](#motion-in-a-diagram)). The hold still never stops what the reader started. Status: decided by the council (DECISIONS 136) and approved by the owner (DECISIONS 139); the implementation hasn't been reviewed.

**An ambient loop.** One a page, only in its art (a `Stage`'s art or a framed drawing; a closing block's art is held still, DECISIONS 162), and never on text, a control, a data mark, a
panel, a rim, a block or anything that carries information. Opacity only, from 1 to 0.2 and back on `ease-in-out`: no translate,
scale, rotate, blur, glow or colour change. Each mark's period is 0.6 to 1.4 times `duration-loop-ambient` (6000ms), with its own
phase, so no two are in step; a looping mark is no wider than `size-dot` (6px), and a page has at most 24. It joins the root hold
(`data-loops="held"` holds every mark at full opacity, and releasing rejoins the shared clock), and it is still under reduced motion,
in forced colours and in print. `ambient(index)` and `AmbientMark` are the React parts. A page with an ambient loop shows
`LoopsToggle` in its header's end cluster (WCAG 2.2.2). Status: decided by the council (DECISIONS 136) and approved by the owner (DECISIONS 139); the implementation hasn't been reviewed.

**Items that move to their places.** When a filter or a sort changes a list or a grid, each item that stays moves by transform from
where it is drawn to its new place over `duration-slow` on `ease-out`, whatever the distance; an arrival fades in place over
`duration-slow`; a leaver is the same element, out of the flow where it stood, inert and painted under the movers, fading over 0.75 of
`duration-fast` on `ease-in`. A second change starts every item from where it is drawn, opacity included. If focus is in an item that
leaves, it goes to the next item that stays in the order drawn, else the one before, else the result line (`tabindex="-1"`), without
scrolling. The box's height glides on the same clock, clipped at its edge with a `space-1-5` margin so a +2 ring stays whole; nothing
above or beside it moves, and what follows it moves once, with it. Only items on screen move, and past 48 that would move the change
lands at once (a chosen limit, not a measured budget): an item that stays where it was is not one, so swapping two of 49 animates. Under reduced motion items and the box take their places at once, arrivals
fade over 100ms and leavers go at once. No item is ever replaced. A table keeps the still-table rule and is not part of this.
`Reflow` and `ReflowItem` are the React parts. Status: decided by the council (DECISIONS 136) and approved by the owner (DECISIONS 139); the implementation hasn't been reviewed.

**A number beside a figure** is its real value in the first frame, the entrance included, and never counts up. A later change in place
glides with the marks over `duration-slow` (`NumberTicker glide`, with the readable text the target). Status: decided by the council (DECISIONS 136) and approved by the owner (DECISIONS 139); the implementation hasn't been reviewed.

Under `prefers-reduced-motion`: no transform, no size and no position animates (a press keeps its
colour step). `duration-base`,
`duration-slow`, `duration-slower` and `duration-figure` are 100ms and `duration-stagger` is 0, so state changes become short fades; the toast
stack sits at its final offsets and only fades; Progress width jumps; NumberTicker is plain
tabular text at the same width and baseline (in the sentence's own line, and the same in forced colours, where it does not roll); the toast drain is not drawn; Sparkline snaps its
scale and labels; a travelling spinner appears at its destination with the same fade; an entrance is not played and a list's items take their places at once; an ambient loop is still; a tab change is
a 100ms crossfade; a glyph that swaps (a plus to a check, an empty seat to a check) crossfades over `duration-fast` all the same, because it is opacity only; the horizontal tab underline does not move; the segmented and vertical-tab pill and the hover glide do
not travel (each item shows its own pill or plate, fading over 100ms). No loop runs: each holds still at its resting drawing, and none is cut to 100ms.

The components and what each does are in [Motion and primitives](motion.md).

## Icons

Basalt has a core set of its own, drawn by the design council (decisions 38 to 40, 54 and 55): the
core actions, navigation and Blacksand's product nouns. Each glyph is a module of
`@srasyndicate/basalt` (`HomeGlyph`), and the long tail is Phosphor (MIT), Bold at 16, 20 and 24.
A product's own logo is its own; the social marks are Phosphor's (below). **Icon sets** (`IconProvider`, a palette's `icons`): core glyphs are
replaced by name and system marks by slot (the select and sort carets, the eight status marks, the attachment, a file and an image file (`file`, `file-image`, the file rows' kind glyphs), the two theme marks, email, and a text area's grip, `resize`); the
nearest provider is the whole set, `{}` is Basalt's own, and a part with no entry draws its own glyph. A `defineGlyph` drawing morphs only
between its own rest and selected and turns only in its own group; a change in one of the core set's drawn pairs swaps. Seats, sizes and ink
never change; the key glyphs and service marks are never replaced. A diagram's service marks and a code block's language marks are not icons: they are their owners' files, in their owners' colours, with rules of their own
([Service marks](#service-marks), [Language marks](#language-marks)).

- **Which set draws a glyph.** Wherever a component draws check, close, the chevrons, copy, plus, minus or search, it draws the core
  set's glyph; Phosphor Bold draws what the core set lacks (the status marks, the sort caret, the social
  marks), and the key glyphs ⌘ ⌥ ⌃ stay Phosphor's. A component never draws Phosphor's version of a core glyph. **Status:** decided by the
  council (DECISIONS 138) and approved by the owner (DECISIONS 139); the implementation has not been reviewed.
- **A trace's kinds** (the agent-trace council; see [The trace](#the-trace)). A passed trace step shows what it did, at 16 in secondary, never Fill:
  searched is the core `search`, edited or wrote a file the core `edit`, and the rest are Phosphor Bold, each its own module typed `IconComponent` so an
  app that draws one loads one: ran a command `TerminalWindow` (`TraceKindCommand`), read a file `File` (`TraceKindRead`, through the `file` slot, so an
  icon set that replaces the file rows' glyph replaces it too), fetched from the web `Globe` (`TraceKindWeb`), thought `Brain` (`TraceKindThought`), ran
  a sub-task `TreeStructure` (`TraceKindSubtask`), called another tool `Wrench` (`TraceKindTool`). An app's own kinds are its own Phosphor Bold glyphs.
  A row that opens a sheet or dialog ends in Phosphor Bold `ArrowsOutSimple`, Basalt's "opens a viewer" cue.
- **Drawing.** Actions are exactly three straight lines (copy, edit, trash, download and send are the
  agreed exceptions, drawn richer, and pause is two closed bars; DECISIONS 361; send, cimip-gaps-3 t6: an arrowhead of straight lines with
  its notch and a fold, the same drawing at rest and selected, which does not mirror by itself: a component that seats it in a direction
  mirrors it under `:dir(rtl)`). Every other glyph is eight cubic slots on the 24 grid, and an
  unused slot is an invisible point. The stroke is a constant 2.25 units on 24 (1.5px at 16,
  1.875 at 20, 2.25 at 24), with round caps and joins, and a point is drawn 1.5 times the stroke.
  Colour is `currentColor`.
- **Rest and selected come from one drawing.** Most navigation and product glyphs have one
  intentional opening at the object's own joint, 2 units of air between the caps. Selected closes
  it, fills every closed loop and turns the strokes inside a loop into holes. Actions keep their
  drawing, except pause: its two bars fill when selected, because it is the glyph of a held toggle (DECISIONS 361).
- **Morphs.** Only rest and selected, a rotation group (the four arrows, the four chevrons, plus
  and close), and the six drawn pairs menu and close, play and pause, copy and check, chevron-down and
  download, plus and check, and chevron-right and check, both ways (the last two DECISIONS 468: the plus's bar end and upright foot travel to the
  check's corner; the chevron's point lands on the corner on both strokes, so it turns a quarter as one joined shape). Every other change swaps at once. A morph in flight keeps its identity: a
  request for where it is going does nothing, a request for where it came from runs it back, and a
  request for another member of its group turns on; anything else swaps at once. They run at
  `slow` on `ease-out`. Under reduced motion a change swaps at once, except in a pressed toggle's seat, where it crossfades over `duration-fast` on `ease-out` (DECISIONS 361). Status: Basalt's controls draw their core glyphs through the morph (engineering restoring DECISIONS 38 and 55); the implementation hasn't been reviewed.
- **Sizes.** Glyphs are drawn at 16, 20 and 24, and at 12 only as a mark inside a box: a choice box's check or dash (the core's) and a key chip's ⌘ ⌥ ⌃ (Phosphor Bold's, which the core does not draw), the chip drawn at its real height, `size-kbd`, and ⌘ ⌥ ⌃ in a shortcut, with or without its fill (DECISIONS 497). Status: decided by the council and approved by the owner (DECISIONS 138 and 139); the implementation hasn't been reviewed.
- **The inventory** gains `send` (the fifth richer action) and `keyboard` (an object glyph: a case wider than `more-nav`'s box, three keys
  and a spacebar, open at the top right corner; selected closes it, fills the case and cuts the keys out). Once they ship no component
  draws Phosphor's paper plane or keyboard (cimip-gaps-3 t6).
- **Done is two glyphs, no third.** The core `check` does it (a "Resolve" or "Mark complete" row or button); Phosphor's `CheckCircle` says
  it happened, beside its word. In a `Menu` that holds checkbox or radio rows, a completing action takes no glyph, because a leading check
  there means on.
- **The long tail** is Phosphor Bold at 20 and up, as at 16, so its line is the core's. Fill only
  for selected navigation and object identities whose drawing keeps its silhouette (`fillSafe`).
  Danger is the XCircle, everywhere. **Retry is `ArrowClockwise`, everywhere** (the owner's pick, 29 Nov): Basalt's `HistoryGlyph` is the counter-clockwise
  clock, so that direction already means history.

- **Beside a line of text** (DECISIONS 468, the council; the owner's value, and his answer on controls, DECISIONS 470). A tall glyph beside one
  line of text sits with its bottom on the baseline: `size-icon-lift`, 1.5px, above the capitals' centre. 1.5px is the owner's chosen value
  ("bottom on the baseline" is his name for it), not a measurement of the font: the lifted ink ends about 0.76px above the baseline at 16px and
  about on it at 14px, and no one corrects it from the metrics. It is applied whole or not at all, by `translate`, so no layout, line height or
  neighbour moves, and it moves a glyph **with its own box, never inside one**.
  - *When:* the glyph is at least as large as the text (16 beside 12 to 16px, 20 beside up to 20, 24 beside up to 24). Beside larger text the
    capitals are as tall as the glyph and nothing dips: no lift. The stylesheet's expression is a step, never a ramp: no part of the lift is ever drawn.
  - *Which glyphs:* tall ones. A core glyph is tall when `source.mjs` draws it in the `rich` family, and a mark when it is in the `line` family
    (menu, plus, close, minus, check, more, play, external, the four arrows and the four chevrons); `pause` is drawn rich only so its bars can fill,
    and is a mark, as its pair `play` is (`mark: true` in `source.mjs`). There is no numeric cutoff. The generator writes `tall` into each tall
    glyph's module. Phosphor Bold glyphs are tall, except the select and sort carets Basalt draws itself. Tallness is worked out from the glyph a
    part was given, before the icon set's lookup, and drawn as `data-tall` on the SVG, so a Phosphor glyph and a replaced glyph keep it; an icon
    set's own component that drops the attribute stays centred.
  - *Three cases, and nowhere else.* **A head's icon-only action group** beside a one-line title moves as one, glyph, plate, ring and hit area
    (`CardHeader`'s action, `AppSectionHead` and a sub-section's head while the actions are beside the title, the drawer's head, `Stat`'s hint);
    every icon-only group lifts, whatever it holds, a lone close or More included, straight in the group or in a `Cluster`, so the actions of two
    heads side by side stay level, and a group that holds a text button stays. `AppPageHead` and the sheet heads are 18px and up: no lift. **A tall glyph on a line of a text block**
    moves alone: the status mark of `Callout`, `Toast` and a notification, `FileRows`' Sent and Not sent marks, the terminal head's state (a code
    caption's) and the terminal's tall gutter marks, `DisclosureRow`'s lead mark and `PanelRow`'s glyph lead; `StageMark` in `StageList`,
    `RunTimeline` and the rail's list form lifts as a seat, its ring with it, so a stage never hops between states (a run step's own finding mark
    lifts only when it is tall), and each end of a connector follows the seat beside it, so the gaps stay `space-1`. **A link's logo or leading
    glyph** beside its words moves alone: `SocialLinks`, `ProfileLinks`, a tall glyph in a `Link` or a `TextButton`; a link that is only a glyph
    is an icon alone. The HTML skill draws the same where it has the part (a `.panel-head`, a `.section-head` laid out as a `.cluster` (a plain one
    stacks its button under the title), `.callout`, the terminal,
    `.run-stages`, `.run-steps` and a rail's rows, `.links`, `.profile-links`).
  - *Never:* a glyph centred in a control never moves (the owner: "centered.", DECISIONS 470): `Button`, `ToolbarButton`, a chip, a segment, a
    tab, `NavItem`, a popup row, a trigger, a field's adornment, `SwitchRow`, an accordion trigger, a one-line band, `Badge`. Nor does a mark
    (except inside a head's group, which moves as one), an icon alone, an icon above its label (`TabBar`, the horizontal `StageRail`), an icon
    centred on a block of several lines, a drawn form control, a dot, braille, `Kbd`, a swatch, an avatar, an app's own node in an `IconButton`,
    or `Toast`'s close.
  - *The new-tab arrow* is a mark, so it centres on the capitals at every text size, as it does in a `Button` and a `LinkCard`: its box's centre,
    worked from the size it is drawn at, half the cap height (`font-cap-height`, 0.71, Geist's own, sans and mono) above the baseline. The move grows with the text: about 3px at
    14px, 4px at 16, 6px at 24 and 30px at 72, where the arrow's centre used to sit under the baseline.
- **Site icons** (council, DECISIONS 106 and 107). The set for a site's links is Phosphor Bold's own logos, at 16, 20 and 24:
  GithubLogo, XLogo, LinkedinLogo, InstagramLogo, YoutubeLogo, and EnvelopeSimple for email, with TerminalWindow for a palette
  or panel glyph (not a social link). Substack, Bluesky, Threads, TikTok, Medium and RSS have no mark here: a service
  without one is its name alone, never a stand-in glyph and never a brand's own file (Bluesky's and Substack's guidelines forbid
  the recolouring and redrawing Basalt's icons need, and a solid mark among Bold lines reads heavier). The new-tab arrow is the
  core `external` glyph, not Phosphor's ArrowUpRight.
- **A social link** is a glyph and the service's name, one pattern for a footer and a profile (`SocialLink` in `SocialLinks`;
  the skill's `.links`). The glyph is before the name, `space-1-5` apart. The name is underlined in `border-input` at rest,
  brightening to `currentColor` on hover, and the glyph is never underlined. Glyph and name are secondary at rest and primary on
  hover and on focus, with the control ring at +2: no wash and no weight change (it is a link, not a Button). A link
  takes its container's text size (13/18 in a footer, 14/20 in a profile row), and the glyph is 16 beside 12 to 16px text and 20
  beside 18 to 24px (the status seat's rule). It opens in the same tab by default, and the visible name is its accessible name;
  `target="_blank"` draws the core arrow after the name and adds the phrase (none on `mailto:`). In forced colours it is
  `LinkText`, glyph and arrow included.
- **A row of social links.** Links are `space-4` apart and wrap. On touch each link is at least 44 by 44 as real layout, and the
  16px gap becomes 8px of hit area on either side, so neighbours touch and a wrapped line never overlaps the next. A row never
  goes in the site header's bar.
- **Icon only** is allowed only for a row made entirely of marks (an author card): ghost IconButtons rendered as links, 32px
  (44 on touch), `space-1` apart, each named for its service, pressing as IconButton does, a colour step. A new-tab mark has no arrow and
  keeps the phrase in its name. A row that needs Email or a service without a mark is the labelled row.
- **The long form** is a profile list (`ProfileLinks`; the skill's `.rows` with `.profile-links`): a row per service, the
  glyph in the row's seat and the handle as the hint. A service without a mark keeps an empty seat (the glyph's 16px and the
  row's `space-3` gap, on the start side) only when another row in the list has a glyph, so every name starts at one x, as the
  notification centre's mark seat does. The seat is padding, not an element, and it belongs to this list: it never re-indents
  a menu or palette row without an icon (whether Menu's rows should line up the same way is a separate question).
- **The skill draws Phosphor Bold at every size,** as above; it has no Regular weight.

Icons take `currentColor`, default to the secondary text colour, and turn primary when active.
Navigation glyphs in a sidebar or rail are primary at rest, like their labels. On iOS, system
concepts (back, share, settings) use SF Symbols.

## Controls of DECISIONS 154

Decided by the council on 15 Nov 2026 (DECISIONS 154, a vote of four on the ports from the owner's approved prototypes). **Status:** the
implementation hasn't been reviewed. Each part below is ported from a site the owner approved (DECISIONS 151); the council changed only what
broke a rule, and each change is named.

- **Sizes (D11a).** Controls take four rungs above 40: 44 (`size-control-2xl`), 48 (`3xl`), 52 (`4xl`) and 56 (`5xl`), radius 8 at every one (the
  drawn-box rule), 16px text. `Button`, `IconButton`, `Input`, `Select`, `Combobox`, `NumberField` and `MultiSelect` (`controlSize`) take them, and
  the prop sets the pixels. Button text is 600 at 44 and up and 500 at the shipped sizes (A6). The prototype's 15px text is 16 (`text-md`). Compact
  steps every rung down one, and a touch target stays 44.
- **Outline (A7; quieter in take A′, PR 1).** `Button` variant `outline`: transparent, the hairline as a 1px edge drawn inside the box (about 1.20:1 in
  light, decorative: the label names the button), primary ink; hover is the hover wash with the edge at `border-hover`; a press is the selected wash with the
  same edge. Under more contrast the two tokens step (`border-input`, then `text-secondary`), and a palette's outline edges are reset there. It never toggles.
- **The amount (D11b, A8).** `amount` after the label, in tabular figures, in a seat as wide as the widest amount named in `amountReserve`, so the
  label and the button never move. Its ink is the label's at `opacity-amount` (0.72) on primary, secondary and outline, where that holds 4.5:1 on every
  fill and surface (the contrast test proves it), and the label's full ink on ghost and danger, where it would not in light (the council's consent row 11,
  by the AA rule and not by vote; in dark the lifted secondary would hold, and the rule is kept, DECISIONS 166). Full ink in forced colours.
- **The count pill (D11d, A11, A12).** `count` on a `Button`: an outlined pill 24 tall in `border-input`, the number 600, secondary at zero and
  primary above, never a fill and never a colour. On the press fill (a pressed or latched secondary, a latched ghost) its edge is `text-secondary`, a zero
  count's too (5.45:1 dark, 5.94:1 light): there the input boundary is 2.97:1 at dark levels 2 and 3 (take A′, PR 1). At rest and on hover it stays `border-input` (3.10:1 or better). Under a palette that sets its own surfaces the edge is `text-secondary` on the hover fill too: on a tinted ground the input boundary falls to 2.80:1 there in dark (see [Palettes](#palettes)). In forced colours a latched toggle's pill is `HighlightText`, edge and number, as its label is. The pill hugs its figures, 24 at least. The button holds a seat for two tabular digits round it and the pill ends that seat (0 to 99
  never moves the button; a third digit widens it). It is `aria-hidden`; the button's name carries the count. Under a palette a primary Button's
  count and note are its ink (the zero count and the note at `opacity-amount`); see [Palettes](#palettes).
- **Two lines (D11b).** `note` on a `Button`: the label (14/20, a `<code>` in it is mono) over a note (13/18, secondary), start-aligned, at least 64
  (`size-control-6xl`); in a container 340 to 480 wide they share one line at 48, 12px apart. A disabled one keeps the label's ink on the note.
- **Done (D11c, A9, A10).** `IconButton` `done`: the plus becomes the core check, in the confirmation ink as it lands on a ghost, secondary or outline button
  and then the button's own ink ([Confirmation](#confirmation), DECISIONS 468), in one shared seat. Plus and check are a drawn pair, so it morphs over
  `duration-slow` (DECISIONS 468); under reduced motion, and for a pair the morphs do not allow, it is a 100ms crossfade (DECISIONS 138, C10). No fill, no selected plate, and the name does not change: a `StatusLine` outside says what
  happened. `useConfirm` holds it for `CONFIRM_MS`, the `duration-confirm` token (1500ms, which the copy buttons now share).
- **Full width (X12).** `Button` `fullWidth`: as wide as its space, label centred, nothing else changes.
- **The text button (D5d, A1).** `TextButton`: no box and no control height, the surrounding text's font, primary ink, a 1px `border-input` underline
  3px off that goes to the ink on hover, radius 4 for the focus ring, an optional `iconEnd` that is not underlined, a quiet form in secondary ink. It
  has no pressed state: a choice between two is a `SegmentedControl`. On touch one on a line of its own has a 44px hit box that changes no layout; one
  in a sentence keeps its line. It takes no `Button` box.
- **The switch row (D9a, A2, A3).** `SwitchRow` in a `SwitchRowGroup`: one checkbox drawn as a row, an optional tile, a name and a kind, and a 16px
  seat where the plus morphs to the check over `duration-slow` (DECISIONS 468), and the two crossfade over 100ms under reduced motion. A tile is nested 8 from the row's start, top and bottom; with no tile the words start `space-3` in, as the seat ends (`space-2` under 720). The edge is `border-field` at rest and checked (`border-input` outside more contrast); hover lifts the ink to
  primary and the edge to `text-secondary` (not `border-hover`, which is fainter than the boundary and would drop it under 3:1). On is the selected
  wash and primary ink. It is 52 tall from 720 wide with a 36px tile and a 14/20 name, and 48 under 720 with a 32px tile and a 13/18 name: the
  council could not draw the ballot's 48 (a 36px tile, 12px of padding and two edges make 50) and kept the approved prototype's values. The row is not
  a filter: no count, no Clear and no seven-or-more rule; what it does to the page is said once by a `FilterResult` (400ms). In forced colours on
  is `Highlight` with `HighlightText` and no outline.
- **Option chips (D9b, A4, A5).** `OptionChips`: one of many, eight at most, as chips that wrap with no track: a fieldset with a legend and a small
  count; a chip 44 tall, radius 8, padding 12 on both sides, 16px, 8px apart, with a round 16px seat every chip reserves (a ring at rest, filled
  with a 12px check when chosen). The chosen chip is the selected wash and primary ink and its edge does not change. A value that cannot be chosen
  takes `unavailable` (the words): the disabled look, its words kept, `aria-disabled` and reachable, never chosen by a click, Space or an arrow key
  landing on it. **Values of one fixed form** (times, sizes, dates) take `equalWidth` (blocks H1, fix pass 6; React's alone, since option chips left the HTML skill in its audit): each
  label sits in a cell that also holds every option's label unseen (`visibility: hidden`, `aria-hidden`, not selectable), so every chip is as wide as
  the widest label with no measuring, right on the server's first frame in any font (where only some chips carry a count, every chip holds the
  figure's seat and its gap, empty and not read on a chip with none, so the group stays one width); the chips still wrap and hug, so they line up in columns at every
  width. The label is centred in its cell, in tabular figures. The legend's count is off there by default (beside a time it reads as a stray figure or
  an hour); elsewhere it is on (DECISIONS 154). An unavailable chip keeps its place, its width and the disabled look, and its reason leaves the chip:
  its name still ends with it, and under the chips one line a reason names its values in `text-sm` secondary ink, 8 below them ("Taken: 8:00 AM, 1:00
  PM."), and describes the group. A calendar's unavailable day takes the same disabled ink and adds its own mark, a 1px line through its numeral, because a numeral has
  no room for words: its reason is in the day's name and the day line (blocks H1). The line through is the calendar's, not an option chip's look.
- **Link tabs (D12, A13, A14, A15).** `LinkTabs` and `LinkTab`: a `nav` of links on a hairline, the current one `aria-current="page"` with a real 2px
  underline element (`Highlight` in forced colours) that does not slide, the control ring at +2 outside (never an inset outline), 36, 48 or 56 tall
  (56 steps to 48 in a container under 640), 24px between two labels, every link keeping its padding on both sides and the row hung so each line's first label is on the content line, the underline as wide as the label (DECISIONS 358). **Under 720 wide the row is replaced by a `Select` of the
  same links** (A15, 3 to 1, Castle's form; Grok's write-in, the row at every width with the `Select` left to the app, lost): both are in the server's markup and CSS alone
  chooses at `size-breakpoint-md`, so nothing moves or flashes on load, and the one not shown is `display: none`, out of the accessibility tree and the Tab order. The
  `Select` is Basalt's own, drawn at Castle's 44 for Castle's 48 row (36 for the 36 row in a container under 640 on a wide window, 48 for the 56 row, the bar's narrow height; a 36 Select is 44 on a coarse pointer and in any window under 720, as Basalt's is (B5); what is below moves across 720 by the row's height less the Select's: −8, 4 and 8px), and its value is the current link's `href`, always the row's `aria-current`. **It navigates at once and says so first** (DECISIONS 158, Q2, 3 to 1: WCAG 3.2.2's own exception for a change of context the user has been advised of): a "Go to" label (`goToLabel`; in the skill, the text of `.link-tabs-select-label`) is drawn before the current page's name inside the trigger, in secondary ink on the Select's one line (the multi-select trigger's form, a label then its value, so the height does not change and nothing moves at 390), and its words start the Select's accessible name ("Go to Everything"; WCAG 2.5.3, Label in Name), so the nav's name alone is not enough. **Only a real choice navigates:** a choice from the open list (a click, or Enter on the highlighted option). No key on the closed `Select` does: a typed letter changes the value and fires `change` on a native select and calls Base UI's `onValueChange` (reason `none`) on the closed trigger, and both are held, so the value stays the current page's; the arrow keys open the list in React and navigate nowhere. Navigating is `onNavigate(href)` for an app's router, else `window.location.assign`. With `onNavigate` (or the skill's cancelled `linktabsnavigate`) routing in place, focus stays on the `Select`; on the default a new page loads and focus starts over there. The prototype's route effect that moved focus to the page's heading is X10 and is not ported. `Tabs` takes the same `size`. A link tab takes the selected state a `Tab` takes (DECISIONS 138
  A, 145, 149; the ballot's D12 row): the current link's label is 600 in primary ink and a resting one 400 in secondary, every label reserves its 600 width and
  starts at the same edge, so choosing a page moves no link and no word (`LinkTab`'s label takes `ChosenLabel`; the skill's link tabs draw the label before the
  underline through `reserve()`). Castle's own row is 500 at rest; Basalt's rule wins where the two differ. Status: built; the owner approved it (DECISIONS 161: "a link tab is 400 at rest and 600 when current").
- **Panels that share one seat (X6).** `TabsPanels stacked`: every panel stays mounted in one grid cell, so the view is as tall as its tallest panel and
  a change of tab moves nothing under it; the panels not shown are `visibility: hidden` and inert. It turns off under 640 (its own width), and it is off
  by default.

## Parts of DECISIONS 162

Decided by the council on 17 Nov 2026 (DECISIONS 162, a vote of four on the last port batches from the owner's approved prototypes). **Status:** the implementation
hasn't been reviewed. D17 (an accent as a fill, and a product's palette) was not voted: it waits for a research round on colour and contrast. The flat table and
the closing block are described with [the table](#lines-states-and-actions) and [the stage](#the-closing-block).

### Captioned columns

`CaptionedColumns` is a short head over a sentence, in columns (vote 4, 4 to 0; Blacksand's "what follows" list and its drawing's captions): one part in two sizes, each
with the approved values, and a description list (`dl` of items, a `dt` and a `dd` in each). **Large:** each item has a `border-divider` rule on top and `space-6` of
padding above and below, the head `text-xl` at 600 in primary (tracking from the token), `space-3` above a `text-md` 400 sentence in secondary. **Small:** one `size-hairline`
rule over the whole list and `space-5` under it, `space-6` between rows, the head `text-base` at 500 in primary, `space-1` above a `text-base` 400 sentence in secondary.
The gutter is `size-gutter` in both. **The count is the app's** (`columns`, 1 to 4): the part has no breakpoints, because the approved pages differ (3 from 900px
for large; 2 from 480 and 4 from 960 of the container for small) and the breakpoints are the app's container. Neither `Card`, `Stat` nor `DescriptionList` is this shape.

### The app tile

`AppTile` draws the picture an app gives it, clipped to the icon shape, with a 1px hairline round it (votes 5 and 6, 4 to 0; N1's integrations). **The shape is a
superellipse of exponent 5 at every size and takes no radius**; the hairline follows it, drawn over the picture and half a pixel outside it, `border-hairline`,
non-scaling. It is flat: a tile in the flow does not float, so no shadow. Nothing is drawn over the picture, and none is recoloured, dimmed, cropped, turned or
animated. Sizes: 20, 32, 36, 40, 44, 48 and 52 (or the parent's, square). It is decorative (`aria-hidden`), **always beside the company's name,** and not drawn in
forced colours. Each tile carries its own clip, so none can be left unclipped by a page that forgot a definition. **Basalt ships no company's picture for a tile,** in the
package, the reference or the skill: the tile shows what a product has the right to show, and the tests and the round use a neutral stand-in. There is no
fallback when the picture is missing. The one set of company files Basalt ships is a diagram's service marks, by the owner's decision ([Service marks](#service-marks)).

### The period stepper

`PeriodStepper` is two icon buttons round a label that says which stretch of time is shown (consent rows 1 to 3 and vote 7, 4 to 0; N1's week stepper). It is not
`Stepper` (back and next through a short flow) and not `Pagination`. The buttons are `IconButton`s, ghost, 32px, the core `chevron-left` and `chevron-right`
(`Pagination`'s), `space-1` from the label. The label is `text-base` at 500 in primary, centred, tabular, on one line, in a seat of at least `space-32` (128px).
**At the first or last period the button stops but keeps focus** (`aria-disabled`, `focusableWhenDisabled`), so a keyboard user is not dropped. **With no periods** (the
whole span shown) both buttons are `visibility: hidden` and keep their room, so nothing moves. **It is spoken once:** the label is shown at once and, when it changes after the stepper mounts, a polite
status line says its words, with a hidden prefix ("Week 8, build, "), after it has held still for 400ms, so six presses in a second speak once. The period a
page arrives on is read in place and never announced (the live line starts empty). **Under 640px of
the app's container** it takes its own row under the tabs: full width, the buttons at the ends, 52px tall, `space-2` of inline padding, a `border-divider` line above (DECISIONS 167), each button at
least 44 by 44. The buttons are a press, an explicit act, so WCAG 3.2.2 is not engaged.

## Lists and modals

**Status.** Picked by the owner from Opus's prototype (DECISIONS 224, 226), with no council vote. The implementation has not been reviewed. Three of the prototype's defects, found
in Sol's ballot, are not copied (see "Defects" below). `Pagination` is fixed in place, `ListBand` and the form `Dialog` are new in this round, and a numeric `Select`, a toolbar
`MultiSelect` that holds its width, and a `FilterToolbar` with a search are the parts of a filtered, paged list. Back to top (DECISIONS 225) was prototyped separately and is
built here after the owner's word on Opus's second prototype (DECISIONS 227 and 228): Back to top and the list's foot, below. Their implementation has not been reviewed either.

**The rule: tasks open in the center; columns open at their side.** A task, meaning anything with an end (a form, a confirmation, a choice that is applied), opens as a centered
`Dialog` over the scrim from 720. Under 720 a task that holds text entry is a full-screen modal, and a decision stays a centered `AlertDialog`. A side `Sheet` is only the narrow
form of a column the page docks when it is wide enough, and it opens from the side where the column docks. Under 720 that column is a bottom `Sheet`, as is a short list opened
from the bottom of the screen. The top `Sheet` stays the site's narrow menu. (The owner's DECISIONS 222: lists are paginated with a choice of how many to show, and can be filtered;
a form or task opens as a centered modal over a darkened page, not a side panel.)

A diagram's viewer is not a task: it is a figure at the window's size ([Diagrams](#the-viewer)). It uses the dialog's box and the
full-screen modal under 720, and the scrim always closes it.

### Everything that changes a list sits above it

The filters come first (`FilterToolbar`), then one band (`ListBand`) with the count, the pager and the page size. Only the rows below change, so nothing above can be pushed. A bar
under the list moves whenever the list's height does, drops rows away from the pointer when the reader picks a larger page, and leaves a keyboard's next Tab outside the new page
(found by: the first app's lists, where a bar under the rows moved 891px across their pages). It is for a list of rows in a rimmed panel and for a still table alike.

- **The band** is one row on the page's own fill, with no rim: the count at the start, the pager in the centre, the page size at the end (`size-select-min` is not for a number).
  From 720 it is `position: sticky` under the app's bar, opaque in the page colour (it is not the one smoked surface), at `layer-sticky`, with a `border-divider` line under it
  only while it is stuck (an observed sentinel says so; in forced colours the line is `CanvasText`). When the page or the size changes while it is stuck, the window returns to where
  the band rests (one helper in `ListBand`, not one per list), so the new page's first row shows under the band and Next, Next, Next is one place on screen. Under 720 it does not
  stick: the bar and the tab bar already take 112 of a phone's height. It is `container-type: inline-size`; in print it is static.
- **The scroller** is the window unless the app names one (`scroller`, an element or a ref): a list in a pane that scrolls on its own sticks to that pane's top, returns that pane to
  where the band rests after a page change, and its Back to top watches and moves that pane. In a pane the band rests at the pane's top edge (`--basalt-sticky-offset` is 0 there;
  an app with a sticky header of its own inside the pane sets the property in its own CSS). The return waits for the page or size the press asked for, however long the app takes to
  load it, and forgets the press when a filter changes or the app moves somewhere else.
- **Pages as links** (m7): `hrefForPage` makes the band's and the foot's pages real links (`Pagination`'s), followed by the browser; `onNavigate` sends a plain press to the app's
  router, and the band then returns to rest and moves focus as it does for a press in the button form. `onPageSizeChange` is also given the page that holds the reader's first
  row at the new size, so an app that writes the address does both in one replace. The band's geometry is the same in both forms.
- **The count** is "1–25 of 214", `text-sm`, secondary, tabular, in a seat as wide as its widest form for the unfiltered total ("888–888 of 888"), so a shorter count moves nothing.
  A list read from a server gives the widest count it will show (`seatTotal`) so the seat is drawn before the first answer. A list whose `FilterResult` already says the total
  drops it from the count (`rangeTotal={false}`: "1–25", in the band and the foot). It is blank for no matches. The band keeps its rows then: it is the list's fixed head, and nothing above the rows moves.
- **A selection** (the look port, batch O4; DECISIONS 498) takes the band's row in place: while rows are selected (`selected` above 0) the band's row is
  unseen and inert and the selection bar is drawn in the same cell: "2 selected" (`text-sm`, secondary, tabular), the app's actions as Secondary buttons, a
  vertical `Separator` and a ghost Clear. The cell is as tall as the taller of the two, so the table never moves. The count is said politely; Clear takes
  focus to the table's select-all box. A row's actions are a ghost `sm` IconButton with `MoreGlyph`, centred in a 56 seat (`size-control-5xl`) at the row's end, opening a Menu.
- **The page size** is a `Select` of the app's sizes (10, 25, 50 and 100 unless it gives others) followed by the words "per page", named by the app's noun and those words ("Orders
  per page"): the visible words are inside the name (WCAG 2.5.3), the noun is the app's. The size a list starts at is the app's too (the examples start at 25; it is not a default),
  and so is whether it remembers the reader's choice. A new size keeps the reader's first row in view (page 3 at 25 per page is page 6 at 10).
- **It is spoken once.** A page or size change is said by the band's own polite status line after 400ms of stillness ("Page 2 of 9. Orders 26 to 50 of 214."). A search or a filter
  (a change of the app's `filterKey`) clears the line, and only `FilterResult` speaks a filter ("Showing 37 of 214 orders"): two numbers with two jobs, each beside the control that
  drives it. A total that changes by itself (rows arriving in a live list) is neither, so it never swallows a page change said with it; without a `filterKey`, a change of the total is
  read as a filter.
- **Narrow.** Under `size-breakpoint-container-lg` (640) of the band's own width the numbers go (under `size-breakpoint-md`, 720, on a coarse pointer, where the wide form's three tracks cannot hold 44px targets and the page size covered Next from 640 to 690): Previous, the count and Next, with the page size after them. It is a row that wraps by what it measures, and both parts are reserved widths, so it never changes with its content: one row where they fit (a 193px pager and a 132px page size in 358), and where they do not (a 343 band on touch needs 340.1, and the 292px card) the page size is the end of a second row, so nothing overflows. The count is centred between the arrows (its seat holds the widest form and the text sits in the middle of it). The page size is a `sm` Select with a real `<label>` ("per page"); the band, Back to top and the list are one element, so the band sticks within the list.
- **At one page or none** (cimip-gaps-3 T3). In the narrow form the band marks itself whole (`data-whole`): the pager is not drawn (no hidden arrows holding 44px seats), and the band's own range starts the row, on the gutter, with the page size at its end, on one row. With a second page the pager returns and the count is centred between its arrows, as above; the wide form is unchanged. `onePage="size"` shows the page size alone at one page or none (and at a total of 0): in the wide form the range and the pager keep their seats unseen, in the narrow form neither is drawn; a smaller size that makes a second page fills the seats and the select does not move. The `Select` is one mounted element through every state, so it never loses focus when the page count crosses one. **The stated limit:** in a band too narrow for the pager and the page size on one row (about 340 of its own width: a 343 band on touch, the 292 card), a second page adds the second row, at the reader's own change of size or a filter; a held, empty pager seat there would be the dead room DECISIONS 227 removed, so it is not held by default. **The held seat** (G144). A list that sets `keepFootRoom`, and any list while its `total` is `null` (not known yet), keeps the pager in the narrow row at one page or none: unseen and inert (no tab stop, no landmark, nothing spoken), with the band's own range drawn from the gutter over the start of its seat. The band is then the size it has with more pages: one row where the pager and the page size fit, and where they do not, the range on the first row and the page size ending the second (on touch 108 tall in place of 60: two 44px rows, `space-1` between them, `space-2` above and below). No width is named: the held seat is the pager's own box, so it wraps where the pager will. The spare room is the page's (DECISIONS 328): the band has no rim or fill of its own, and nothing drawn is wider than what it shows. `keepFootRoom` holds the seat through every total, so a late total, a filter and a change of size never change the band's height. `null` alone holds it until the total is known: a total of one page then lets the seat go, once. `null` is for the time before the first answer; while a later answer is on its way the app keeps the last total. The seat is only as wide as the band knows: a list whose total starts as `null` gives `seatTotal` (or `maxTotal`), or the seat grows when the total arrives and the row can wrap then (a development warning says so).

### Back to top and the list's foot

**Back to top** (`BackToTop`, part of `ListBand`; DECISIONS 227 and 228, the owner's design: "someone is scrolling down and then the scroll back up to top appears at the top of the screen during
scrolling, and if someone physically scrolls up the scroll back up to top goes away"). It replaces a corner button and its position-only rule.

- **Where.** At the top of the screen, centred on the list, `space-2` under the bar, and from 720 `space-2` under the band where it is stuck. It sits in a dock of zero height right after the
  band (the dock is `position: sticky`; from 720 the band's measured height is added to its top), so it floats over the rows and takes no room: nothing moves when it appears or leaves. It is
  clear of the tab bar, the toasts and the bottom safe area (they are at the bottom), and of any other floating scroll control (one a view: a view that already floats a "go to the
  newest" control leaves Back to top out with `backToTop={false}`). The one floating scroll control a view may hold is this or "go to the newest" (`JumpToLatest`, the
  messenger's), and both share this look (chat round, PR 1).
- **When.** It appears while the reader scrolls down, once the list's top is more than one window above the window's top (a page of 10 rows never reaches it), and it stays while they rest. It
  leaves when they scroll up. The direction turns only after `space-2` (8px) of travel back from the furthest point reached, and the scroll position is held between the page's two ends, so an
  overscroll's bounce is never a turn. It never leaves while it holds focus (it goes when focus leaves), and it is not drawn while a modal is open. One passive scroll listener, once a frame:
  the header's phases are decided by position and never by direction, and this control is about direction, by the owner's design.
- **Look.** A secondary `sm` Button with the core `arrow-up` and "Back to top", solid (the header is the one smoked surface), its plate with the hairline plus `shadow-overlay` because it floats over any content (take A′, PR 1: it keeps both over the new plate fill),
  level 1 like a toast, at every width: 28 tall with radius 6 on a fine pointer, 44 with radius 8 on touch (radius by role); no full radius, which would be a new role for one control. It is not a
  second glass pill. In forced colours it is ButtonFace with a ButtonText border and no shadow.
- **Motion.** It fades and never slides: opacity over `duration-fast` on `ease-out` in, 0.75 of that on `ease-in` out, visibility going at the end of the fade so a hidden button is never a focus stop.
  Under reduced motion it is the same fade and `transform` leaves the transition list.
- **A press** goes to the top at once, with and without reduced motion (the distance is screens long, and a smooth scroll would only stream rows past; a large moving area is a vestibular trigger),
  and focuses the list's heading with `preventScroll` before the jump: the start of what the reader came back for, with the search, the filters and the band after it in the Tab order. Its name
  is "Back to top": it names the place, not a mechanism.

**The list's foot** (under 720, with more than one page). The band's Previous, count and Next again, centred under the rows, with no seat under it (the page's own bottom padding is all that follows;
DECISIONS 227: the empty seat and the off-centre pager were what the owner objected to). It holds no page size: that is a setting and stays at the top with the filters. It is a `nav` named by the app
("Order pages, end of list"). It is not drawn from 720 (the band is stuck there), nor with one page or none, unless the app holds its room (`keepFootRoom`, opt-in, as cimip-gaps-3 T3 decided: on by default it would put empty room under every
short list, and kept once drawn it would make the same results a different height by filter history). At one page or none the held foot draws nothing: its arrows
and its count are hidden (`visibility: hidden`, no landmark, no name), since the band above already says the range. Use it for a list whose rows arrive after the
first frame and that expects more than one page, so those rows move nothing under the list. It holds the band's pager seat too (the held seat, above), so they move nothing over the list either. A press changes the page, returns the window at once to where the band rests (the band
under the bar and the first row under it), moves focus to the band's own Previous or Next, and the band's status line says the page once; Back to top goes, since the window moved up.
As followed links (`hrefForPage` with no `onNavigate`, and the band's `id`), the foot's links carry the band arrow's id as their fragment (`id-pager-previous`, `id-pager-next`;
an href with a fragment of its own keeps it), so the next document opens at the band with that arrow focused, by the browser alone: the arrow's `scroll-margin-top` puts the
band's top on the bar's lower edge. Without an `id` development warns.

**The ring fix.** The band's narrow form and the foot set an arrow, the count and the next arrow `space-1` apart, so an arrow's +2 focus ring (2px wide, ending 4px out) touched the count's text. The
count keeps `space-1` more on each side: 8px between an arrow and the count, the ring clearing it by 4px.

### Long lists

**A list renders a bounded set, and every row it renders is real.** Find in page, selection, screen readers, the keys and print see every
rendered row. A long table or document list pages with `ListBand` and `Pagination`; a feed loads earlier entries on request (`Stream`, the
event log, a stream of events in the trace); a popup (`Select`, `Combobox`, `CommandMenu`, a `MultiSelect` checklist) that would hold hundreds of items searches on the server
instead and says how many matches it left out. Basalt has no virtualizer and no component uses `content-visibility: auto`. The measured
costs in the package README ("Long lists") are evidence for the workloads they measured, not limits; a product screen whose interaction
misses the 200 ms budget is what opens the question of a virtualizer, and that component would keep row and set positions announced, focus
across what it unmounts, variable row heights at 390 and under text spacing, and a route to print.

### Pagination: seven fixed slots

Past seven pages the pager is seven slots: `1 2 3 4 5 … N`, then `1 … p−1 p p+1 … N`, then `1 … N−4 N−3 N−2 N−1 N`. Every slot, the gap included, is as wide as the widest page
number the list can reach (its unfiltered count at the smallest size; `maxPages`), at 600 in tabular figures: a list that can reach 22 pages reserves "22" (a 36px slot), one of 49 pages "49". The
box reserves `min(7, maxPages)` slots in one cell, so with fewer pages the numbers sit centered between the arrows and nothing moves. Previous and Next are always there and stop at
an end without leaving focus (`aria-disabled`, as the period stepper's arrows do). At one page or none a bare pager renders nothing, as before; in the band (`keepRoom`) it is `visibility: hidden` and keeps its room with `role="none"`, never an empty `nav` landmark (the stepper's `whole`);
the count stays. It never wraps. The gap glyph is the core `more` (a component never draws Phosphor's version of a core glyph; engineering). A press on a number moves focus to the
button that holds the current page; Previous and Next keep focus. A bare `Pagination` is its own container and goes to Previous, "Page 3 of 22" and Next under 640 of its width. With `hrefForPage` the pages are
links, followed by the browser; `onNavigate` takes a plain press of one (the primary button, no modifier key) for an app's router, with an href that passed `safeHref`, while a
modified press, a middle click and the link's own menu stay the browser's (m7). A pager with an `id` names its arrows `id-previous` and `id-next`, in both forms, at an end or not. The look
port (DECISIONS 497): the current page is the numeral at 600 against 400 on the level's plate (`--basalt-plate`) with the pill's hairline, no stroke of its own; the hover wash of
DECISIONS 145 item 3 stays. A bare pager is 36 (`size-control-lg`, radius 8; 32 and 6 under compact) with `space-2-5` inside, so a one-figure page is square, and "Previous" and
"Next" in words beside their chevrons from 640 of its width (the name stays "Previous page" and "Next page"); under 640 the words go and each arrow is square. In a `ListBand`
(the band and its foot) it stays ghost `sm`, 28, with the chevrons alone. Every target is 44 on touch and under 720. The figures are tabular, and a link-mode page is the same
box as a button's. The shipped pager moved Next by 51.5px across 22 pages and 57.3px across 49 at 1440, and wrapped in a 292px card at 390.

### A number's select and a trigger that holds its width

- **A numeric select** (`Select numeric`) is as wide as its widest option, below `size-select-min`, and does not follow its value's width: every option is drawn in the trigger's one cell, unseen.
- **A `MultiSelect toolbar` trigger** reserves the width of its widest value ("Any", or the longest label with the largest "+N"), so choosing values moves nothing after it (found by: the
  first app's filters, which grew by up to 80px without it and pushed the result line). The cost is some empty room in "Status Any". A trigger in a narrow column fills it and cuts the value with an ellipsis.

### Filters over a list

`FilterToolbar` over rows: the `search` field first (the app's own, named for what it searches, "Search orders", `size-search-trigger` wide from 720, a row of its own under it), then
the filters (an array; each sits in its own column under 720), then `FilterResult` on a full row after them. There is no sort on a list that already has an order that matters (a list
ordered by urgency or by time). **A search or a filter returns to page 1.** The empty state follows DECISIONS 207, in the panel in place of the rows, one sentence and one button: a
search alone says "No orders match “zzq”." with **Clear search** (focus goes to the search field); a filter says "No orders match these filters." with **Clear filters**, which clears
a search too, and with a search the sentence names the term: "No orders match “zzq” with these filters." (focus goes to the first filter's trigger, since the button leaves with the
empty state). The band keeps its room: the count is blank, the pager hidden. The words are the app's. On a phone the toolbar may fold its filters and sort under one trigger (`narrow="fold"`), the result held above the fold; Clear filters then sends focus to the Filters trigger while the fold is closed (see [Forms and controls](#forms-and-controls-cimip-gaps-3-t4)).

**Sorting a list** (cimip-gaps-3 T3). A list has no column heads: `aria-sort` belongs to a `th`, a list has no column tracks to hold a head still, and a list often sorts
by something it does not draw; lines a reader compares down columns are a still table. The sort control sits in `FilterToolbar`'s `sort` slot as a `Select toolbar`; a
`SegmentedControl radio` only when every order's whole words fit one row of a 390 screen (358 of content). Each option names the field and the direction in words
("Newest first", "Title A to Z", "Most reused"): there is no separate direction control and no cleared state, since the list's own order is one of the options. Rows that
stay move by transform under `Reflow`'s rules, and every item keeps its node, its focus and its open state (stable keys, never a remount). A sort returns a paged list to
page 1, as a search does. The result count does not change on a sort, so the app says the order once through `StatusLine` ("Sorted by title, A to Z."). `sortLabel={false}`
(or `""`) draws no word beside the control and no empty span, for a `Select` that shows the word itself (`valuePrefix="Sort"`).

### The form dialog

`DialogContent form` is the centered modal for a form or task, at 480 (`size-dialog-width`) over the `scrim`, level 1, the rim, radius 12, `shadow-modal`; what it holds starts at 2. Its parts are the
sheet's head, body and foot (DECISIONS 155) in the dialog's box, unchanged: a held head with the title (`text-xl` 20/28) and a 44px Close on a divider, a body that scrolls and opens with
the description (so the held head stays one line), and a held foot with Cancel, then the primary. A form that moves from a sheet to a dialog keeps its parts.

- **Height.** At most the window less `space-4` above and below, with the head and foot held and the body scrolling (528px at 1440 by 560).
- **Its top is held where it opened** (where a dialog of its height would sit, never nearer the window's edge than `space-4`), and it grows downward: an error under a field adds its height and the title does not move. It re-centres only on a window resize.
- **The scrim closes it only while nothing has been entered** (the owner, DECISIONS 233: "it makes sense to have the guard if there's information filled in, but if there's no info filled it can minimize/close"). Esc, Close and Cancel always close it. "Entered" is read at the press, by the fields' structure: every selected option of a select (one or many), whether a checkbox or radio is checked (a checked group included), the files a file input holds, and the text of the rest (a Select, a Switch, a Combobox: each keeps a hidden input), against what they held when the form opened, so a field typed into and emptied again counts as nothing entered. **The app's own answer wins** (`dirty`): for a custom control with no input, or defaults that load after the form opened, the app says whether anything is entered. The form's state lives only while it is open: opened by any means it starts with nothing entered and no remembered input, and closed by any means both go. **Drafts and discards are the app's:** Basalt keeps no draft, and an app that keeps one across a close holds the values in its own state. There is no "discard changes?" step: one task at a time.
- **Focus** on opening goes to the first field; when a touch opened it, to the title (`tabindex="-1"`, no ring), so no keyboard rises over a form before it is seen. The choice is by the input that
  opened it (a key press on the opener focuses the field even in touch emulation); a controlled dialog falls back to the primitive's reading. On closing, focus returns to the opener.
- **Under 720 it is a full-screen modal:** the whole window, square, no rim or shadow (no edge meets the page), level 1, rising from the bottom on the sheet's motion (300ms in, 225ms
  out), the head under the top safe area and the foot over the bottom one, the foot's two actions equal 44px buttons, Cancel first. A centered box at 390 is a 358px box inside 16px of scrim on a
  screen that is already short, and a bottom sheet leaves a strip of page at the top that invites a stray tap and promises a drag. An alert dialog (a decision) stays centered at every width.
- **Motion** is the dialog's own (a scale from .98 and a fade over `duration-slow`); under reduced motion it only fades.
- **It has a real form** (CIMIP's re-vendor, item 7): a hidden, `noValidate` `<form>` after its parts, never around them, and every field and button in the
  dialog that no form of the app's own holds belongs to it by the `form` attribute (given as the content changes, and taken back from one that moves into an
  app's form), so a `type="submit"` action in the foot is the form's: Enter in a one-line field presses it ([Enter in a form](#text-entry), F1) and so does a
  text area's `submitOnModEnter`. The browser's own submit is cancelled (the page never navigates); the app works in the action's press or in `onSubmit` on
  the content. A form of the app's own inside it (a `Form` with its fields' validation, its action named by `form="…"`) works as it always has: no form is
  ever nested in another, and nothing is drawn again when one comes or goes.
- **Found by** the first app's tasks (a create form, a publish form and a people search) and its docked reading column; how that app applied the rule is in its own record
  (DECISIONS 222 and 224). A non-modal side panel is not proposed.

### Form gaps: columns, a choice in a field, and a label's action

**Status:** decided by the owner in the first app (DECISIONS 237, 239 to 241: a sliding pill for a required choice with nothing chosen at first, two columns on one grid, a text button on a
label's row) and taken into Basalt without a vote (DECISIONS 242, under DECISIONS 234); the implementation hasn't been reviewed. Found by that app's multi-column create form (Opus's prototype,
round 2). React's alone: the HTML skill's `forms`, `segment` and `dialog-form` modules draw none of it, and none is added.

- **The form grid** (`FormGrid`, `FormGridItem`, and `column`, `row` and `rows` on `Field`). Fields in columns that line up. Every cell takes four tracks a row: label, control, hint and error, and is a subgrid on them, so the cells beside
  each other share every track: a label, a control's top and bottom, a hint and an error on one row sit on the same pixel across the columns (measured 0px at 1440, 1024 and 720, with errors showing). The spaces are Basalt's and each is held by its
  track as a margin: the field gap (`space-1-5`) inside a field, the form gap (`space-4`) above a label that is not in the first row, `space-8` between columns. A ratio sets the columns (`columns="3-2"`). A field that spans rows keeps its label on the
  first row's label track and its hint and error on the last row's; its control (a `Textarea`) fills what is between, so its bottom is the bottom of the control beside it, until a reader drags it: then it only grows, up to its cap, and the room opens below the cells beside it (the last hint track takes it, with the field's own hint and error after), never between a neighbour's label, control and hint ([the grip](#a-text-areas-grip)). Every control is `size-control-md` (32) tall: the input, the combobox, the
  segmented control (28 segments in a 2px track), and a `Switch`'s row (its 18px switch centred in the 32); in a card it is `size-control-lg` (36) throughout (32 segments in the
  36 track, the switch centred in 36), as [a form in a card](#cards-the-inset-the-head-the-foot-and-a-form) is. Every edge is straight: a field's label, control and hint start at its column's edge, and a control ends at it. **It answers the
  width it is given, not the window:** it is the columns where its own width is at least `size-breakpoint-container-lg` (640) and the window at least `size-breakpoint-md` (720), and
  one column in the markup's order anywhere else (a phone, the 480 form dialog, a narrow pane on a wide screen), the field gap and the form gap as in any `Form`; the grid's frame is the
  container its width is read from. Not measured: a tablet from 720 with a touch pointer, where Basalt draws touch targets at 44 (a segmented control is then 48 and the
  fields beside it 44).
- **A segmented control in a form.** `fullWidth`: equal segments filling the container, the pill still sliding. In a `Field` the label names the group, with "Required" after it as on other fields; `required` says the word in the group's name, because a
  group of pressed buttons takes no `aria-required`; `invalid` sets `aria-invalid`, and the group is described by the line and, while invalid, by the field's error. **No invalid look is decided**, so it draws no danger hairline or colour of its own: the error line is
  what shows. It is one tab stop: Tab lands on the chosen value, or the first that can take focus while none is chosen, and the arrows move focus without choosing. With no value it shows no selection and draws no pill.
- **`TextButton`** keeps focus when it disables itself (`focusableWhenDisabled` is on by default), so a press that disables it does not drop focus to the page. Its underline reaches a `Reserve` child, under the words shown, so a button whose words change holds
  the width of the longest.
- **A `Switch` description.** A line under the switch's row in a field description's style (`text-xs`, secondary), at the column's start edge, not indented past the switch, linked by `aria-describedby`.
- **A field hint whose words change** (a `Reserve` in a `description` or an `error`) lays out as a block that wraps at the field's width, so the line holds its room and never moves the field.
- **`ActionShortcut` in a form dialog's foot under 720.** The foot's two actions stay equal 44px buttons: the button inside the shortcut's wrapper takes the rule.
- **`Field`'s `labelAction`** (DECISIONS 241: a text button on a label's row, such as "Suggest a name"). A node at the end of the label's row, on the label track: the row (`basalt-field-label-row`) holds the `<label>` and the
  action, the action's end on the column's end and its baseline on the label's. The action is not inside the `<label>`, so a press on it never focuses the control, and the label stays as wide as its words and "Required"
  (DECISIONS 233: a press on the empty space between them does nothing). In a `FormGrid` the row is the label track, so it lines up with the fields beside it, 0px; a field with no `labelAction` draws no row. React's
  alone. The implementation hasn't been reviewed.
- **Open.** A status callout on a segmented control is not decided.

### Forms and controls (cimip-gaps-3 t4)

**Status:** decided by the council on the owner's handoff (DECISIONS 385; Fable decided between two drafts and a check, `cimip-gaps-3/t4/decision.md`, with its revisions
after the final positions). The implementation hasn't been reviewed, and tests are paused (DECISIONS 359): every test below is written and none was run. Found by the first
app's forms, toolbars and filters. No new tokens.

- **A hint and an error in one seat** (`Field reserveError`; `Form` and `FormGrid` `reserveErrors` set it for the fields inside, a field's own, `false` included, wins). Off by
  default. The hint, the error and the sizers share one cell under the control (`basalt-field-foot`, `space-1-5` below it, at least one line, 16): the cell is the tallest of the
  hint, one line, the `error` when it is a string, and each listed string, each wrapped at the field's width, so an error moves nothing. **A sizer is text and nothing else:** no
  element, `id`, link or form field is ever mounted unseen (an inert field still submits and a required one still blocks). An `error` that is a node is mounted only while it
  shows and the cell grows if it is taller; a message nobody listed (a server's) may be taller too, and is never clipped. While valid the hint shows and describes the control;
  while the error shows, the hint is unseen and leaves `aria-describedby`, so the error states the fix and repeats any format the hint held. The look is unchanged (12/16 at
  400; the hint secondary, the error danger). The incoming line fades in over `duration-fast` on `ease-out` and the outgoing one goes at once; no height animates. In a
  `FormGrid` the seat sits on the hint track and the error track stays 0. **Not for a hint that must stay:** a hint holding a link, a control or a standing instruction keeps the
  two-line form (development warns). No XCircle on a field's error: a glyph on every error is a system-wide change to ask on its own. The HTML skill: `.field-message` holds `.hint`
  and `.error` in one cell, and `aria-invalid="true"` on the control picks the one seen (the page swaps `aria-describedby`).
- **A file field** (`FileInput`, a control for `Field`). One box drawn as `Input` is (32 at `md`, 36 in a card's form, 44 on touch and under 720 from the first frame; 16px text on touch), inside
  `space-2` apart: Phosphor Bold `Paperclip` at 16 in secondary ink (the field attaches; it does not upload), the file line (one line, cut: "No file chosen" in tertiary, one file's
  name in primary, or "3 files chosen"), then "Choose file" (`text-sm`, 500, primary) while empty, or one file's size (`text-xs`, tertiary, tabular) and Clear (a ghost `xs`
  `IconButton`, the core close, a 44 target on touch that does not grow the box). The box's height never changes. **The native input is the control:** it covers the box (all but
  Clear) unseen, so it is the one tab stop, the label's target, the form's value and the drop target, and its focus is the ring at +2 round the box. **What is drawn is only ever a
  reading of `input.files`**, on `change`, on mount and after the form's reset: `FileInput` never writes `input.files` and handles no drop (`FileDrop` is the one part that
  does); Clear empties the input, sends one bubbling `change` and focuses it, so `onValueChange([])` is called once. A drag that carries files takes the hover wash and, in
  place of the hairline, the quiet dash (one of the two named uses of a dashed field boundary, with the written field above), tertiary ink stepping to secondary; it is drawn by
  an SVG ring at the box's own radius, in over `duration-base` on `ease-out` and out at 0.75 of it on `ease-in`, at once under reduced motion, and primary under more contrast. In
  forced colours the drag is the real `ButtonText` border dashed and 2px, the inline padding a hairline less, so nothing moves. Invalid is `Input`'s danger hairline, and a drag
  draws the dash over it, the hairline fading out;
  disabled is `Input`'s look and refuses a press and a drop. No list, upload or preview of its own: `FileDrop` draws it tall as a drop surface and `FileRows` lists what it
  holds. A wrong type or size is the app's check and the field's error. The HTML skill: `<span class="file-field"><input type="file"></span>` (`forms`), with the same drag edge
  (its script adds the ring).
- **The file drop** (`FileDrop`, with `useFileQueue`; blocks H3, Fable's decision; the implementation hasn't been reviewed). **One queue owns the set:** `useFileQueue` holds
  the files, `FileDrop` is the only part that writes them into its input (`new DataTransfer()`, then read back), and `FileRows` draws them, so the rows a reader sees and the
  files a form submits are one set through every pick, drop, refusal, remove and reset. A pick or a drop is the browser's own: it puts its batch in the input and fires `input`,
  then `change`. `FileDrop` reconciles once, in the capture phase on its root, at whichever comes first (on the browser floor, `input`): the batch is read as an addition,
  checked, and the set plus what passed is written back before any bubbling listener for either event runs; the `change` that follows is its pair and adds nothing, and a
  `change` with no `input` before it is reconciled the same way. **The one exception:** a capture-phase listener for `input` or `change` on an ancestor (React's
  `onInputCapture`, `onChangeCapture`) runs first and sees the browser's batch. An empty input (a canceled chooser) puts the set back. Remove and `clear()` write the smaller
  set, then call `onRemove`, then send one bubbling `change` of Basalt's own (no `input`, as Clear sends none). A form reset that goes through empties the set once and calls
  `onRemove(all, "reset")`; a canceled one changes nothing; a pick in the same task joins an empty set. A write that fails publishes nothing; if putting the set back fails
  too, both are emptied. **The checks**, each file in arrival order, the first that applies: already held (name, size and modified time, the batch included), `accept`
  (checked by Basalt too, because a browser filters its chooser and never a drop), over `maxSize` (inclusive), the app's `check`, then the limit, which the files that passed
  fill in order. **A refused file never joins the set and is never a row:** one sentence in the field's error seat names it ("2 photos not added: lemon-balm.heic isn’t
  JPEG or PNG; borage-label-scan.jpg is over 10 MB"; up to three names a clause, the limit counted), every name isolated (U+2068, U+2069). It clears on the next pick or drop,
  a reset, `clear()` and the form's submit, and **a Remove does not clear it**, on purpose: clearing would move every row up under a pointer pressing Remove down the list.
  So the field can stay invalid, and its input `aria-invalid`, while every file it holds is fine; the sentence is about the files refused, and it blocks no submit. **The
  look** (the owner's pick, 29 Nov, take B): `FileInput`'s box drawn tall, `space-5` block and `space-4` inline of padding, radius 8, around one centred cell holding three
  things, one shown: the core plus at 24 at rest (secondary ink, primary on hover, disabled ink when disabled); under a drag two centred lines, "Drop to add them" (`text-sm`, 500,
  primary) over "They join the list below" (`text-xs`, 400, secondary); when full, "12 files added" over "Remove one to add another". The cell is as tall as its tallest content,
  so the box is one height in every state (74 with today's line heights: 20, the cell's 34, 20), a wrapped translation growing every state alike. **No words at rest, so the
  field's hint carries the instruction:** "Choose or drop files. Up to 10 MB each." (development warns once when the input has no description). The default noun is files;
  an app names its own (`noun`). The edge ladder: the field's hairline at rest; on hover secondary ink at 1px and the plus primary (drawn with no palette, the one field-drawn
  box that lifts, as `SwitchRow` and `OptionChip` do); under a drag that carries files the quiet dash on the drag wash, as the file field above. The face crossfades by opacity
  alone, in over `duration-base` on `ease-out`, out at 0.75 of it on `ease-in`; the box's fill and hairline take the same timings, for its hover and press too; nothing
  moves under reduced motion. Focus stays the ring outside at +2, and the ring and the dash can show at once. Refused is `Input`'s danger hairline, and a new drag draws the
  dash over it. **Full** (`maxFiles` reached): the input stays enabled and in the tab order with `aria-disabled="true"`; a press, Enter, Space and the label open no chooser
  (the click is canceled), a drag gets no drop effect, the full words show in place of the plus, and the same words describe the input ahead of its hint or error; no hover
  step, no press, the `not-allowed` cursor, its ink live. Disabled is `Input`'s look, takes no files, and its rows' actions are off. More contrast: hover and press edges and
  the dash at primary ink. Forced colours: a drag is the real `ButtonText` border dashed and 2px, the padding a hairline less; never `Highlight`. **The page guard** (`guardPage`, default true): while a surface is
  mounted a file dropped elsewhere on the page is refused (`dragover` sets `dropEffect` to `"none"`, `drop` is canceled), only for a drag that carries files, that nobody
  has handled, and that is not over an enabled file input. **Always `multiple`:** a one-file field is `maxFiles: 1`. **What is spoken:** one polite status line a surface,
  the 400ms hold, and every event kept in the line until the region has shown a line that covers it (failures first, so no hold or clock drops one): "Added 3 photos.", "The limit of 12 is reached.", the refusal, "Removed
  scarlet-runner-bean.jpg. 3 photos left.", "Sending scarlet-runner-bean.jpg again.", "scarlet-runner-bean.jpg wasn’t sent: the connection dropped.", "All 4 photos sent."
  A percentage is never spoken, and files that join on mount are not (a refusal on mount is). The app owns transport: `onAdd`, `onRemove`, `update` and `onRetry` are the whole
  surface. An app that sends each file itself leaves `name` off the input; a form that carries the files names it.
- **File rows** (`FileRows`; blocks H3). One band a file, frameless: a 1px divider above each, none under the last, never a panel inside the card. At least 56
  (`size-row`), the hairline inside it: `space-4` inline, `space-2-5` block (`space-1-5` on touch, the top a hairline less, so a row with its 44 targets is still 56). A 20px seat, the text and the actions, `space-3` apart, so
  the kind glyph (Phosphor Bold `Image` or `File` at 16, secondary) and the name start where the surface's glyph and words start. The name is `Text size="sm" lines={1}` in a
  `<bdi>`, read whole on its plate (whose words are a `<bdi>` too) on hover, focus and a touch hold. The meta line (`text-xs`, parts `space-2` apart, wrapping): the size
  first (tertiary, tabular, in a `<bdi>`); then "Waiting"; or "Sending" and the shipped `Progress` laid on the line (the track at least `space-16` and at most
  `size-slider-length`, the value in its reserved width; where the track cannot keep `space-16` beside the word, the track and the value drop together to
  a second line; the bar's name, "Sending" and the file, is its own label, read and not drawn); or the outline `CheckCircle` and "Sent" in secondary
  (no success colour: when a row finishes sending in view, the check circle arrives in the confirmation ink, holds for `duration-confirm` and eases to secondary;
  the word stays secondary, [Confirmation](#confirmation)); or `XCircle` and "Not sent:" as one phrase at 500 in `status-danger`, its colon inside (with no reason there is no colon), then the reason in secondary,
  wrapping under "Not sent:", never cut (the size gives up its place). Remove is a ghost `IconButton` `sm` with the core close and a "Remove" tooltip, hung at the end into the
  row's own padding (`edge="end"`), so its glyph is `space-4` from the row's end at 28 and at 44; Retry is a ghost `IconButton` `sm` with Phosphor Bold `ArrowClockwise` at 16
  and a "Retry" tooltip, `space-1-5` before it, only on a failed row with `onRetry`, its name the word and the file ("Retry scarlet-runner-bean.jpg"); both are 44 on touch and
  under 720. **A failed send stays failed**
  until `update`, Retry or Remove ends it; nothing times it out, and "Sent" never fades. Remove focuses the Remove of the row that takes its place, else the previous row's,
  else the input; Retry focuses its row's Remove, then the entry waits again (so a second press cannot send twice); nothing else moves focus. **One column:** a row is read as
  a line, so the field and its rows sit in one column, a sibling `FormGridItem` under the field in a `FormGrid`, never across a card.
- **Filters over a list on a phone** (`FilterToolbar narrow="fold"`, opt-in). Under 720, in DOM order: the kind on its own row when there is a search; one row of the search (or
  the kind) and a Filters trigger (`minmax(0, 1fr) auto`, `space-2` apart; the trigger alone at the start with neither); the result on its own row, always shown, which never
  moves; then the fold, the filters in two columns and the sort on a full row. The trigger is the secondary `Button` at 44 with the count pill (`activeCount`) and the core
  chevron-down, which turns 180° over `duration-slow`; `aria-expanded` and `aria-controls`, never `aria-pressed`; its name is "Filters", or "Filters, 2 active". The fold opens its
  height over `duration-slow` on `ease-out` and closes at 0.75× on `ease-in` (at once under reduced motion); closed, it is unseen, out of the Tab order and the accessibility tree,
  and open and settled it clips nothing. From 720 there is no trigger and the row is the shipped one, pixel for pixel, with the same control instances. **Focus:** opening leaves it
  on the trigger; closing with focus inside sends it to the trigger; crossing under 720 with focus in a filter opens the fold (`onFoldOpenChange(true)`) and focus stays, and a
  parent that keeps it closed gets focus on the trigger before the fold is made inert. **Clear filters** in the empty state sends focus to the first filter's trigger, or to the
  Filters trigger while the fold is closed (`actionsRef.focusFilters()`).
- **A status dot in a segment** (`Segment status`: `neutral`, `success`, `warning`, `danger`, `pending`). `Badge`'s 6px dot, `space-1-5` before the label and outside it, so the
  label still reserves its 600; neutral is tertiary, pending the hollow 1px ring in the label's ink, disabled `text-disabled`, and in forced colours `Badge`'s disc, following the
  item. The label names the state; the dot is `aria-hidden`; never on an icon-only segment. A segment with no status keeps its natural width (no empty seat). No accent, and no rule
  for a `Badge` as a segment's label (it is the wrong tool). The HTML skill: `data-status` on the button.
- **Tabs and segments wider than their column.** **A horizontal tab row scrolls in its own port, as the HTML skill's does**: the ring at +2 (DECISIONS 358), no scrollbar drawn,
  so overflow starting never changes the row's height; a tab brought into view (on focus, on a change of the chosen tab, on first layout; at once, never smooth, the window never
  moves) keeps `space-6` clear on each side, so the next one's start always shows, and a cut tab is the cue. A cut tab and the divider stop at the column's edge: while content is hidden past a side, the port is clipped there, never in the ring's room on a side with nothing past it. No edge buttons. Each side that hides tabs fades inside its clip line (see Cut content fades): the clip
  stays the bound and the hit-test edge, a tab brought into view keeps the fade and the ring's room clear of the column's edge (24px), and a segmented control
  is a host that keeps the track's fill and radius and a port that scrolls and fades, so the track is never masked. **A segmented control scrolls in its track
  and never wraps, narrows or cuts a label:** the track is held to its column (`max-width: 100%`) and its segments keep their width on one line. While it fits it is not a
  scrollport and the ring is at +2; while it overflows (`data-overflow`, measured before the first paint) it scrolls with no scrollbar drawn, the chosen or focused segment is
  brought whole into view `space-6` clear, and a segment's ring is drawn inside at −2. The pill travels with the content. A `fullWidth` control's segments are equal while every
  label fits its share, and past that it scrolls. Vertical tabs, `LinkTabs` and the theme choice's wrap are unchanged. Before script the control is as it ships.
  Any other segmented track hugs its segments (`width: fit-content`; spacing round 1): in a column it never paints empty track past the last one.
- **A tab panel's top.** A horizontal tab panel holds `space-4` (16) above its content; a vertical one holds none (the track's gap separates them). An app that sets a
  full-bleed panel writes its own `padding-top: 0` (spacing round 1, reversing DECISIONS 69's 0).
- **A count on an option chip** (`OptionChip count`, `OptionChips countSeat` and `countLabel`). After the label at `space-2`, 13/18 at 400 in tabular figures with en-US
  grouping, no pill: tertiary at rest, secondary on hover and when chosen, the disabled ink when unavailable; in forced colours `ButtonText`, `HighlightText` chosen, `GrayText`
  unavailable. Every counted chip holds the group's widest figure (`countSeat`, or the largest given), the figure at the seat's end, so 7 to 512 moves no chip and wraps no row,
  and spare room falls between the word and the figure. Zero is a value and is drawn; it disables nothing, and an unavailable chip still draws its count. The name is the label,
  ", ", then the figure or `countLabel(count)`. The figure is replaced, never animated.
- **The result line** (`FilterResult`). The drawn form (`children`, a string or a node) is hidden from assistive technology; what is said is `spoken`, or the words, through the
  one `StatusLine` after 400ms of stillness, never a second region. `reserve` is the widest drawn form, laid out unseen in the line's one cell, so the line and its toolbar wrap
  the same from the first frame; it is a sizing copy (no form field and no `id`). An empty result keeps one line's height. The words stay the app's: a sentence count ("Showing 12 of
  428 lots") stays first-class. The HTML skill: `data-reserve` (a string) and `data-spoken`.
- **A step flow whose next waits** (`Stepper nextDisabled`, `nextReason`, `onDone`, and its labels). A held Next (Done on the last step) is the disabled look with focus kept
  (`aria-disabled`); a press does nothing. Back on the first step keeps focus too, with no change of pixels. The reason is a line under the row at its start edge (`space-1-5`
  above, 12/16 secondary), in the layout whenever it is given and unseen while Next is live, so it keeps its wrapped height; it fades in over `duration-fast`, describes Next only
  while it is held, and is not live. Done calls `onDone` and hands its promise to `Button`'s wait, so a second press does nothing; **with no `onDone` Done is held** (a visible
  change for a flow that used Done as an end mark). Focus outside the stepper is the app's: an action in a step that advances the flow hands focus to the new step.
- **A form beside what it writes** (`FormPreview`). Two columns where its own width is at least `size-breakpoint-container-lg` (640) and the window at least 720, `FormGrid`'s
  guard: fields at the start, the preview at the end, `space-8` apart, no line, the preview sticky `space-5` from the scroller's top (two 459px columns in the wide form dialog at
  1440). One column anywhere else (the 480 dialog, a phone): the fields, then the preview under a `border-divider`, `space-6` above the line and `space-5` below it. The preview
  is a `section` named by its heading (`previewLabel`, "Preview", an `h3` by default) drawn as the preview kicker; the part draws no rim or fill, and holds nothing the task needs
  (no field, action or focus stop) and is never a live region.

**Reserved room for blocks** (`Reserve block`). The alternatives are blocks (a `Callout`, a panel): a full-width cell as tall as the tallest, each block at its own height from the
top, the unseen ones kept in the layout (`visibility: hidden`, `aria-hidden`, `inert`), so what follows moves 0px at every width. Each block hugs its own words: the spare room
under a shorter one is the page, and nothing is painted inside a box to hold room. The swap is at once. The unseen copies hold nothing live (no form field, no `id`; buttons and
links are fine), and a `Callout` in one takes no `live`: the app says the change through its one `StatusLine`. `Callout` itself is unchanged. `Select toolbar` covers a select's
width in a toolbar; nothing is added for it.

### Defects not copied

The prototype's band kept saying "Page 2 of 9" after a filter narrowed the list to one match; the band's line is now cleared when the filter changes (`filterKey`, or the total
where the app gives none). Its first focus followed the pointer
type, so Enter in touch emulation still focused the title; it now follows the input that opened the dialog. Its compact form needed 340px, overflowing the 292px card; the page size now
moves to a second row under 340.

### Measured

Across a paged list of 214 rows (every size, Next to the end and back at each size, every page number, every value of both filters, the empty state and searches) and a still table
(every size, every page, every sort), and a second, unlike list in a pane that scrolls on its own (`packages/react/test/agnostic.test.mjs`), the band, Previous, Next, the count's seat, the page size, each page slot, the search and both filter triggers and the table's columns moved 0px at 1440, 1024, 720 and 390
(`packages/react/test/lists-modals.test.mjs`). Not checked: a real phone (on iOS the held foot sits under the keyboard while typing, as in any web form), WebKit, Firefox, a screen reader and a
Windows contrast theme.

### A text area's grip

**Status:** the owner asked for it (DECISIONS 460: "one of those little symbols in the bottom right to drag to resize (with limitations for how far it resizes)"); Fable's spec decided the
form (`picks-29nov/decision.md`, section 2, DECISIONS 463), and none of it was prototyped: the owner has not seen it. The implementation hasn't been reviewed, and tests are paused
(DECISIONS 359): every test is written and none was run. No new tokens.

- **The textarea's grip** (`Textarea`). The browser's own vertical resize is the engine; Basalt bounds it and draws its mark, and never drags anything itself. **Bounds:** never under
  `rows` lines (the floor of a drag, as it is `autosize`'s start), never over `maxRows` (16 by default, a field 336px tall; `autosize` keeps 8), then the text scrolls. `maxRows`
  equal to `rows`, or `resizable={false}`: fixed at `rows`, no resize and no grip. `autosize` has none, since its height is its text's, and neither has `Composer`, whose bottom end
  corner is Send's. A form's reset keeps the height: it is the reader's view, not the form's data. Disabled, read-only and `writing` fields still resize, since a reader may need to see
  more of what is there. **The mark:** Phosphor Bold `Notches` at 16 (the system icon slot `resize`; the core set draws no grip), in `text-secondary`, as every icon at rest; it does
  not answer hover, the resize cursor does. Its box is `space-0-5` inside the bottom end corner and touches no hairline at radius 6 or 8. `text-disabled` when disabled; `ButtonText`,
  and `GrayText` disabled, in forced colours; unchanged under more contrast. It is paint only: `aria-hidden`, no pointer events, so a press on it reaches the handle under it. The
  browser's own mark is cleared (`::-webkit-resizer`) and only there is Basalt's drawn: Firefox keeps its own handle, with the same bounds. **No resize at all** on touch (`pointer: coarse`:
  phone browsers offer none, so neither mark is drawn, and the field is `rows` tall and scrolls) or in print. **Not drawn** right to left, where the browser keeps its own handle at the bottom left: under Chromium's
  Aura overlay scrollbars (ChromeOS's) a styled handle on a borderless field cannot be dragged right to left, and CSS can tell neither the engine nor the scrollbar theme (measured 29 Nov
  2026; the Mac's overlay and classic scrollbars, and WebKit, drag it). Under those same scrollbars a styled handle left to right answers a press only within about 4px of the
  corner (14px elsewhere), under a 16px glyph; it is not fixed here. Text can pass under the glyph at the end of a full last line, as under any browser's handle: nothing is
  reserved, since an inset would change where every line wraps. **Keyboard and WCAG:** no key resizes the field and the grip is not a stop. Nothing is behind the drag: at any height
  every line can be read and written, since the field scrolls and keeps the caret in view (2.1.1); a field that should follow its text uses `autosize`. The resize is the user agent's,
  and Basalt changes only its paint and its limits, so 2.5.7 asks for no other way. **Structure:** `Textarea` always renders a box (`basalt-textarea-box`) round the field, so changing
  `autosize`, `resizable` or `maxRows` never remounts it (its text, focus and caret stay); a drag's height is let go when the field stops being resizable, so a fixed field is its rows and an autosized one its text's (an app's own `style` height is kept). When it can resize the box holds the glyph (`data-grip`) and draws and clips nothing, and the field fills it, so beside a taller control the field is as tall as its row, as before, and the glyph is on its own corner,
  and the field keeps its classes, `style`, edge and ring; when it cannot, the box is `display: contents` and the field lays out as the parent's own child. **In a `FormGrid`'s spanning cell** it fills until it is dragged, then only grows ([the form grid](#form-gaps-columns-a-choice-in-a-field-and-a-labels-action)):
  its box asks the tracks for its rows and no more (size containment), the field is at least the box, and the overflow is written to the cell and taken by its last hint track (measured
  0px for every neighbour's label, control and hint in block 8 at 1440 and 1024, dragged to the cap, with no photographs and with three). `InlineTextarea` keeps the browser's
  handle (it has no box to hold a mark). The HTML skill's `textarea.input` keeps the browser's handle and takes the bounds. Swift: none (`BasaltTextEditor` keeps its 100 minimum;
  Apple's platforms have no drag-to-resize for a text view).

## Text entry

**Composition belongs to the input method** (micro-details m3, X1, DECISIONS 405 and 409). A key is composing when `event.isComposing` is true, its `keyCode` is 229 or its `key` is `"Process"`
(React exports the test as `isComposingKey`; the HTML skill's core has it as `Basalt._.composing`). Every Basalt key handler that moves a lit row, picks, runs, submits, clears, closes or matches a
shortcut returns on a composing key first, before any other test, and returns without `preventDefault()` and without stopping the event. Text still filters as it changes: a list narrows while a reader
composes, and it never acts on a key meant for the candidate window (a composing Esc never clears a query, a composing ArrowDown never leaves a search band). A handler that need not guard says why in
a comment (it holds no text, or it only notes the last input). No pixel, ARIA or motion changes. Not verified with a real input method: the probes were synthetic events.

**Never block a paste, a drop or an autofill; never drop or rewrite an entry without saying so** (micro-details m3, F3, DECISIONS 405 and 409). A field keeps what a person
entered. `Input`, `Textarea`, `SearchField`, `Combobox` and `Composer` keep it; `NumberField` and `DateField` keep it as a *draft* (the date field's
words and grammar are in [Dates](#dates-the-calendar-and-the-date-field)):

- **What counts as a number.** The text, with the white space round it ignored (a pasted ` 85 ` is 85, with no error, and blur writes `85`), is a number only when (1) Base UI
  reads it as one (every character in its alphabet for the field's locale and format, and its parser returns a number), (2) it holds at most one decimal separator, and
  (3) every group separator sits before the decimal separator where the field's own formatter puts one for those digits, all of them or none. In `en-US` `1,250` is 1250 and
  `1,5`, `12,50`, `0,123`, `1,` and `1.234,5` are not numbers; in `de-DE` `1,5` is 1.5 and `1.250` is 1250; in `en-IN` `1,00,000` is a number. Rules 2 and 3 are Basalt's, from
  `Intl.NumberFormat` alone, so a typed quantity is never read as a different one (Base UI alone reads an English `1,5` as 15 and `12..3` as 12.3). They count every separator Base UI's parser accepts, not only the language's: a fullwidth `，` or `．`, the Arabic separators, any space where the language groups with one, so `1，5`, `12．.3` and `1,250,` are drafts too.
- **Text that isn't a number stays, exactly as entered, and can be edited.** Nothing typed, pasted or dropped is blocked. While a draft shows, the field's value is the last
  number it accepted: a draft never calls `onValueChange`, no commit is reported, and nothing is clamped, formatted or coerced from it. A grouped number passes through drafts on
  its way, so a caller hears 1 and then 1250 for `1,250`.
- **It blocks at once and is said at blur and at a refused submit.** From the change that makes it, the visible input and the hidden one Base UI submits both carry the words as
  their custom validity, so `checkValidity()` is false and Enter in the field is refused; a Basalt `Form` focuses the field, and a native form shows the browser's message on the
  box. What is seen waits for blur or the refused submit: `aria-invalid`, the group's danger hairline, and inside a `Field` the words, **"Enter a number."**
  (`invalidNumberMessage`), where that field shows an error (the hint's seat with `reserveError`, else the error line under the hint), in place of the app's own `error`. Outside a
  `Field` the words are the input's `validationMessage`. It clears at once when the text is a number again, also the number the field already held.
- **A step replaces a draft** (a stepper, a step key, a wheel scrub, Home or End onto a bound) and steps from the last number the field read. **The app's value wins once focus
  is out**: a new controlled `value` while the field is not focused, a form reset, `disabled` or `readOnly` ends a draft.
- **Limits of the primitive, recorded.** A trailing sign is read as a minus (`12-` is −12). While the field has focus, typed text outranks a value the app sets, and blur
  commits it (Base UI's rule, unchanged). The draft hands Base UI the trimmed text through its change handler's `currentTarget.value`, which leans on what the handler reads, not on
  a documented contract: the tests pin it, and a Base UI upgrade is gated on them.
- **`allowOutOfRange` keeps its default:** a typed 180 with a maximum of 120 becomes 120 at blur. Turn it on where a silent clamp costs (a dose, a price), with the field's
  own words for the range.

The HTML skill's `number` module did the same until the HTML skill audit took it out (29 Nov 2026; React's alone now) for `<span class="number-field"><input class="input num" type="number">`: at init the input becomes `type="text"` with
`role="spinbutton"` (a native number field cannot keep `85 PSI`), reads `min`, `max` and `step` live from the author's attributes with HTML's step base (`min`, else the authored
`value`, else 0), keeps its validity on every input and shows it at blur and on `invalid`, filling an empty `.error` in its `.field`: "Enter a number.", "Enter {min} or more.",
"Enter {max} or less.", "Enter a whole number." (a step of 1 on a whole base), "Enter a multiple of {step}." (a base on the step), else the nearest valid values ("Enter 1 or 6."
for `min="1" step="5"` and 5), written as the page's language writes numbers. The keypad, where the author set none, is `numeric` for a whole step from 0 up, `decimal` for a
fractional one, and with `min` unset or below 0 `text` on Apple's systems (their numeric keypads have no minus key) and `decimal` elsewhere. `valueAsNumber` answers the number,
and the form sends it as a plain decimal: the field's `name` moves to a hidden input beside it that carries the number, so each field sends its own entry in tree order. The language's own digits are read back, and a space of any width groups where the language groups with a space.


**Field purposes and spelling** (micro-details m3, F4 and F5). The standard attributes are the API (`Input` forwards them; nothing is inferred from `type`,
`inputMode` or `autoComplete`). Text that is matched, not read, turns the browser's correction off (`spellcheck="false"`, `autocorrect="off"`,
`autocapitalize="off"`): a command field, a filter band, a combobox, a number, a code, a username, an email address, a URL. Text that is read keeps the
browser's default and Basalt never turns it off: `Input` for prose, `Textarea`, `Composer`, and search over words people wrote (`SearchField`,
`SearchDialog`, whose `inputProps` turn it off for a search over code or ids). Basalt's command fields, filter band and `Combobox` (`autoComplete` "off" by
default; a caller's token, such as an address, and `inputProps` win) carry all four.

<div style="overflow-x: auto" role="region" aria-label="Field purposes" tabindex="0">

| Purpose | `type` | `autocomplete` | `inputmode` | Correction |
|---|---|---|---|---|
| Email | `email` | `email` | | off |
| Username | `text` | `username` | | off |
| Password, current and new | `password` | `current-password`, `new-password` | | |
| One-time code | `text` | `one-time-code` | `numeric` | off |
| Phone | `tel` | `tel` | | off |
| URL | `url` | `url` | | off |
| Street, city, region | `text` | `street-address`, `address-level2`, `address-level1` | | browser's |
| Postal code | `text` | `postal-code` | | spellcheck and autocorrect off, capitals kept |
| A number that is read back (a reference, a card number) | `text` | its token or `off` | `numeric` or `decimal` | off |
| A number that is stepped | `NumberField` | | | |
| A date | `text` (`DateField`) | `off` | none, so every keyboard can type the separators | off |
| Search, filter, command | `search`, or the component | `off` | | by the rule above |
| Prose | `text`, `textarea` | | | browser's |

</div>

Three rules go with it: the two password tokens are kept apart, which is what lets a manager save and not only fill; a code or a reference is text with a
keypad, never `type="number"`, so a leading zero and a paste survive; and a `name` is what the value is submitted under, so a search or filter field takes
no name, or `q`, and never `user`, `email` or `password`. Basalt adds no vendor attribute for password managers.

**Enter in a form** (F1). Enter in a one-line field submits (the browser's), Enter in a textarea is a new line, always, and `Composer` keeps its `sendKey`.
`Textarea` and `InlineTextarea` take `submitOnModEnter` (off by default; no words or pixels): Mod+Enter, with no Shift or Alt and nothing composing,
presses the form's action, as a press does (`click()`: its own handlers, validation, the submitter and the form's wait apply). A disabled, read-only or
written field, or one with no form, is left alone; otherwise the key never types a new line. The action is the form's one submitter (a button outside the
form that names it, and an image button, count), or, with several, the one whose `aria-keyshortcuts` names the chord (an `ActionShortcut
shortcut="Mod+Enter"`); with none the form is submitted (`requestSubmit()`); with several and none named nothing runs and development warns once. A
disabled, `aria-disabled`, busy action, or a waiting form, runs nothing. Never chosen by look. The skill's `data-submit-key="mod-enter"` does the same
(with several submitters, the one carrying the same attribute).

**Submit stays available** (F6). A submit is never disabled to say a form is incomplete: it submits, validation answers beside each field, and the first
invalid field takes focus. `disabled` on a submit is for a form that can't be acted on at all; an action that exists but can't run for a reason the
person can read stays focusable (`focusableWhenDisabled`) with the reason beside it. `Composer`'s empty Send stays disabled (there is nothing to
validate). In the skill (until the HTML skill audit took the `wait` module out, 29 Nov 2026), `Basalt.waitForm(form, handler)` made a form wait for its handler's promise: the submit event is the one guard (a press, Enter
and Mod+Enter); a submit another listener refused runs nothing; the buttons that can be pressed take `aria-disabled`, `aria-busy` and the wait's mark,
never `disabled`, and show the ring after 300ms for at least 400ms (busy is not disabled: they keep their look until the ring); a button already
disabled or `aria-disabled` is passed over and keeps its disabled look; each mark has one owner, and a wait gives back only what it still owns.

**Unsaved work and inserted text** (F10). `useUnsavedChanges(dirty)` holds one `beforeunload` listener while `dirty` is true and none otherwise. The
baseline is the values the server last acknowledged, taken from what was submitted, never from what the fields hold when the answer arrives; the same
boolean goes to the app's router. Text Basalt inserts has no trailing space of its own and takes the one separator its pattern calls for (a mention's
label is trimmed before its space). A query of only spaces is no query (the command list shows every row and its unfiltered count).

**Text typed before the page is ready is kept** (F11). A field holds early text when its `value` differs from its `defaultValue`. `Composer` reads its
textarea during its first render (React writes a textarea's server text back at hydration), `SearchField` tells the app of early words, `CommandList`'s
placeholder field hands its text, focus and selection (with its direction) to the real field, and `NumberField` takes early text as typed. Not covered: a
`Textarea` or `InlineTextarea` server-rendered with text loses an edit made before hydration (React's own write). For an app's own fields: the server and
the first client render read one source, or the field is an uncontrolled input with `defaultValue`; never key a field by its value or by anything that
changes at hydration; a draft restored after mount lands only in a field where `value === defaultValue` and that doesn't have focus. A Basalt text
control keeps its node, and where it must swap one, it hands over the text, the focus and the selection. The skill's combobox keeps text typed before it
ran as its query.

**Focus on load** (L6). A page puts focus in a field on load only when the field is the page's one job, there is nothing to read first, and the device has
a fine pointer and can hover: never on touch, where the keyboard rises unasked. `usePageAutoFocus(ref)` (React) and `data-autofocus` (the skill) do it once,
after mount, with `preventScroll`, when the address has no fragment and nothing has focus yet. A bare `autofocus` is never used on a page. Focus that
answers an action (a dialog's first focus, the command menu's field, a revealed editor) is not this rule.

## Dates: the calendar and the date field

**Status:** decided by the council (blocks H1: two drafts, a check, Fable decided, then revised after the three final positions); the implementation
hasn't been reviewed. The tests are written and not run (DECISIONS 359).

Two React components on one value type. `Calendar` is a month always six weeks tall; `DateField` is one text box with the calendar's button inside its
end. A day is Basalt's own civil date, `CivilDate` (a year, a month and a day; no time, no zone; years 1000 to 9999, proleptic Gregorian), with
`civilDate`, `civilDateFromISO`, `civilDateToISO`, `compareCivilDates`, `formatCivilDate` (long "Thursday, December 3, 2026", medium "Thu, Dec 3,
2026", short "Thu, Dec 3") and `datePattern` ("MM/DD/YYYY"). No `Date` and no third-party type is in a signature; month lengths and weekdays are integer
arithmetic, and `Intl` is asked only for names and digits, at noon UTC with `calendar: "gregory"`. The app supplies its own civil `today`; no day
arithmetic, zone helper or text parser is exported. Out of the first version: two months, times, a Clear button, typed month names, a controlled
`open`. Ranges, the month and year selects, presets and the button trigger came with the look port's M5 (below).

### What the form submits

- **One entry.** A date field contributes exactly one entry under its name: `YYYY-MM-DD`, or `""` when empty. `Form`'s `onFormSubmit` value for that name
  and `new FormData(form).getAll(name)` hold the same single string. The name is the surrounding `Field`'s, else the field's own. The text box is never
  named and never submitted. The named input is a twin, a visually hidden Base UI field control carrying the ISO string, the name, `form`, `required`
  and `disabled`, as Base UI's own Select and NumberField carry theirs; focus that reaches it (a refused submit, the field's label) goes to the box.
- **Outside a `Field`** the date field draws its own bare field root on the element it already draws (no label, no foot, no new element, no pixel), so a
  Basalt `Form` lists and validates it. Its words there are the box's `validationMessage`; a Basalt `Form` shows none of its own, so the box asks the browser
  to show it (`reportValidity()`) when a refused submit focuses it. Other Basalt controls outside a `Field` are neither validated by a Basalt `Form` nor in
  its callback (Base UI registers only through a field root).
- **A draft** (text that is not a date that can be chosen) leaves the entry at the last date accepted (`""` if none), and a validated submit is refused.
  A native form that skips validation (`novalidate`, a `formnovalidate` submitter) sends the last date accepted; a Basalt `Form` validates every submit
  and refuses a draft or an empty required field.
- **Disabled** (the prop, a disabled `Field`, a Basalt `Fieldset`, a native `fieldset`, disabled before or after mount): no entry and no key in the
  callback, and the button is off. Disabled is read from the page (`:disabled`, watched as `FileInput` watches it). **Recorded limit:** a `fieldset` the
  field is moved into after mount is not watched.
- **`form="id"`** sends the entry, the box's validity and its focus to that form; `onFormSubmit` follows the React tree. **Reset** returns an uncontrolled
  field to `defaultValue` and keeps a controlled one's value; a draft ends. A new controlled value replaces the text while the box is not focused; while
  it is focused the typed text stays until blur. A value the app sets that is out of range or unavailable is shown as given, invalid with the words a
  typed one gets.

### The grid

- **Always six weeks,** inline and in a popup, so nothing under the grid moves when the month changes. Neighbouring days are real days in tertiary ink,
  named in full, and can be chosen when available; choosing one shows its month and keeps focus on it.
- **One tab stop** with a roving day: the day last focused, the chosen day, today, the first available day, the 1st, each only in the month shown. A head
  button keeps the day's number, held to the month's length. The tab stops are previous, next, the grid and Today.
- **Keys** (each returns first on a composing key): Left and Right a day (mirrored right to left, from the computed direction), Up and Down a week, Home
  and End the row's ends by `weekStart`, Page Up and Down a month (January 31 to February 28), with Shift a year; Enter and Space choose. A key lands on a
  date whose month can be shown (that month is shown), or on a date in view whose month cannot (the month stays), and otherwise does nothing; it is
  never clamped to `min` or `max`, so every day in view is reachable, a day outside the range unavailable with the range's words ("Earliest day is Dec
  1, 2026"). A month can be shown when one of its days is from `min` to `max`; the head's buttons stop there and keep focus (`aria-disabled`).
- **At the ends of the calendar** the six rows stay: a cell whose date is before January 1, 1000 or after December 31, 9999 is empty (no numeral,
  button, name or focus stop) and never reaches `day` or the value. The year range is fixed.
- **Choosing.** A press or Enter on an available day chooses it; pressing the chosen day keeps it; a calendar never unchooses. An unavailable day is
  `aria-disabled`, never `disabled`: a press chooses nothing, focus stays and the reason shows in the day line.
- **The head:** the caption ("December 2026", 14/20 at 500, tabular, one line) at the start; previous and next at the end, ghost `IconButton`s (28, 44
  on touch) with the core chevrons, `space-1` apart, swapped right to left.
- **The day line**, drawn only when a day can carry words (`day`, `min` or `max`), reads the lit day (the keyboard's, else the pointer's, else the chosen
  day, else today): "Thu, Nov 12 · 3 arrivals, 1 invoice due", or its reason, or the reason then the fact, in `text-xs` secondary, written with
  `DotLine`, wrapping, `aria-hidden` (the day's name says it). Its room is the tallest line among the 42 days in view and today, held by unseen copies,
  and it never sets a popover's width. **Recorded limit:** a month whose longest line wraps more than its neighbour's changes the foot's height at the
  month change, never inside a month.
- **The Today key** is under the day line and always shown: the word alone, a quiet `TextButton`, with no bar beside it (the owner, 29 Nov 2026;
  today's own day keeps its bar under its numeral). It shows today's month and moves focus to today; it chooses nothing; while it has focus or the pointer the day line reads today.
  When today's month cannot be shown and today is not in view it is `aria-disabled` and focusable, its reason in its name ("Today, unavailable,
  Earliest day is Dec 1, 2026") and, on focus, the pointer or a press, in the day line.
- **Today** is the app's `today`, else the device's date read after mount, so a server render draws no today mark.
- **Announced:** a day reached by keys speaks its own name; a month turned by a head button is said once after 400ms ("December 2026"), one from the grid
  is not; choosing says nothing of its own.

### The field

- **One box,** drawn as `Input` (32 at `md`, 44 on touch and under 720, 16px text on touch), with the calendar's button inside its end: a ghost `xs`
  `IconButton` with the core `calendar` glyph, `space-1` in, its target 44 on touch without growing the box. No Clear button: emptying the text is the
  clear. No `inputmode` (Apple's numeric keypad has no separators); correction, capitals and autofill are off. No placeholder.
- **What is read:** the locale's numeric order with the locale's own separator, or any of `/ . -` or a space; and `YYYY-MM-DD` in every locale. One or
  two digits for day and month, four for the year; the locale's digits and ASCII digits; bidi marks and outer white space are ignored. Month names,
  two-digit years and eight run-together digits are not read. Nothing is ever rolled forward.
- **The draft** is `NumberField`'s rule: the text stays exactly as typed, the value stays the last date accepted, `onValueChange` is not called, and both
  inputs carry the words as custom validity at once; what is seen waits for blur or a refused submit. The change that makes the text a date that can be
  chosen sets the value once; blur rewrites it in the locale's two-digit form ("12/03/2026"). Emptying the box (white space counts) sets `null`.
- **The words:** "Enter a date as MM/DD/YYYY."; "Enter the year in full, as MM/DD/YYYY."; "There is no month 13. Enter a date as MM/DD/YYYY.";
  "February 2027 has 28 days."; "Choose a day from Dec 1, 2026 to Jan 30, 2027." (or "Choose Dec 1, 2026 or a later day.", "Choose Jan 30, 2027 or
  an earlier day."); "Sun, Dec 6: Closed Sundays and Mondays. Choose another day." Each is a function in `words`.
- **The hint.** In a `Field` with no `description` of its own the field writes the pattern ("MM/DD/YYYY") while empty and the date in the medium form
  ("Thu, Dec 3, 2026") once set; it shares the error's seat under `reserveError` and is the box's and the button's description.
- **The popup:** the button, or Alt+Down in the box, opens it on the value's month, else today's, else `min`'s, with focus on the roving day. **From 720
  a popover** on any pointer: non-modal, anchored to the box, 6 below it, start edges together, kept on its axis, its opener's level plus one; Esc or a
  press outside changes nothing. **Under 720 the bottom sheet:** modal, level 1, titled with the field's label, `SheetHeader` with its 44px Close, no
  foot; in a window shorter than the month its body scrolls. Choosing writes the text, sets the value and closes; focus returns to the actual opener (the
  box for Alt+Down, the button, the folded calendar's button) on choosing, Esc, Close and the scrim alike. A read-only field opens nothing (the button
  is `aria-disabled` and focusable); a disabled one has both off. The popup's code loads when a popup first opens.

### Under seven targets

A day's target is 36 on a fine pointer from 720 and 44 on touch or under 720, so the grid needs 252 or 308. A column is never narrowed. The calendar reads
its own width before its first paint and takes the first step that fits:

1. **It fits:** columns are one target each; with `fill` they stretch equally up to 56 (`size-control-5xl`; a grid of 392 at most) and the calendar sits on
   the start edge.
2. **It takes back its panel's inset.** The grid runs edge to edge of its panel, as a card's dividers do; the head and the foot stay on the inset. A panel
   publishes its inline inset as a private custom property (the card's content, the date popover, the sheet's body, which publishes its padding less the
   safe area on each side), and the calendar takes it only when it sits flush on that panel's content box.
3. **It folds:** the caption as text and one secondary `Button`, "Show the month" (named by the label, the caption and the words), which opens the whole
   calendar in the popup above, titled with `label`. The folded form holds no Today and no chevrons.

**In the popup:** the fine popover is as wide as the field it opens from (the owner, 29 Nov 2026), its day columns stretching to match up to the 56 cap,
the head and the grid taking its inner width: never narrower than a 252 grid (`space-3` each side and the rim: 278) and never wider than columns of 56
allow (392 of grid: 418); the day line never widens it. The coarse popover from 720 is
`size-popover-max` (320) across, the grid edge to edge inside the rim (45.4 a column). The sheet follows the calendar's own rule by the width it measures,
never the window's: its calendar sits on the body's start edge, on the title's edge (never centred), columns stretching up to 56; with less than seven
targets of body it takes back the body's inset inside the safe areas; with a safe width under 308 it lists the month's days. **The day list:** the head,
then one row per day of the month shown, a button as wide as the body's content, at least 44 tall, radius 8, `space-3` inside: the short date (14/20,
tabular), then its reason and fact in `text-xs` secondary; a mark at the row's end; chosen on the plate with its hairline at 600; today the bar under its
numeral and "Today · Thu, Dec 3"; unavailable struck in the disabled ink. Up and Down move a day, Home and End to the month's ends; focus is a focusable
row's ring at +2. **Recorded limit:** a server render draws the grid, so a folded calendar changes form once at hydration.

**Locale:** default `"en-US"`, never the runtime's. Week start is `weekStart`, else Basalt's own table by the locale's region (CLDR's first-day data: en-US
0, en-GB 1, he-IL 0, ar-EG 6); `getWeekInfo` is not called. Weekday heads are the short names (the narrow ones where a short name passes four
characters), the full name the head's `abbr`. Digits are the locale's own in the grid and the box, and read back.

### The look

- **The cell** is the button and the target: 36 square on a fine pointer from 720, 44 on touch or under 720; rows and columns abut. **The plate** is drawn
  inside it, square and centred: 32 at radius 6, 40 at radius 8 on touch. Numerals are 14/20 at 400 in primary ink, tabular; weekday heads 12/16 at 500
  in tertiary on a 24 row that meets the grid. Head, weekday row, grid, day line and Today key are `space-2` apart.
- **One start edge:** the caption, the day line and the Today key start on the calendar's start edge, which in a panel is its title's.
- **The chosen day** is the inverse fill (the look port, M4; DECISIONS 487 item 3, 492, 497 rule 4, on the owner's direction): `action-primary` under
  `action-primary-text` with the numeral at 600 (17.94 / 17.93), reading the palette's checked hooks as a checked box does, with no hairline (under a
  palette, the checked edge). Its three objections are answered: its focus ring is doubled (rule 2: the `border-focus` ring where it was, round the
  plate, and 2px of the fill's ink inside the plate's edge, so the ring meets that ink, 10.86 / 8.45, not the fill, 1.65 / 2.12; under a palette the inner
  band is the calendar's own level surface, a pair the palette proof gates in both contrast modes, since it does not gate the ring on the checked ink); its mark and today's bar
  are the fill's ink; forced colours stay as shipped (`Highlight`), so the system draws the state.
- **Today** is a bar 2px tall (`size-indicator`), as wide as the numeral at 400 plus `space-0-5` each side, in the last 2px of the numeral's line box, so
  choosing today does not widen it; primary ink, on an unavailable day too, and the day's own ink (`currentColor`, the fill's) on the chosen day. Never a
  ring, never a dot, never 600.
- **The mark** is a 6px disc (`size-dot`) in secondary ink (the fill's ink on the chosen day), `space-0-5` under the numeral's line box; with `marks` every
  cell holds numeral and seat as one stack, so numerals share a line. Today, marked and chosen shows numeral, bar and dot.
- **Neighbouring days** are tertiary; **unavailable days** are the disabled ink with a 1px line through the numeral and `not-allowed`, no hover; an
  unavailable chosen day keeps the fill, its ink and the line. The day list's chosen row (the sheet's list form) keeps the level's plate with its hairline
  at 600: its second line is secondary ink, which the inverse fill would not hold.
- **Hover** (only where a pointer hovers) is the plate in `state-hover` over `duration-fast`, a tertiary numeral stepping to secondary; a press
  takes no step of its own (choosing on release is the response, DECISIONS 496); no scale; a chosen day does not change on hover. **Focus** is the 2px ring round the plate at offset 0, on the cell's edge
  (doubled on the chosen day, above).
- **Surfaces:** an inline calendar draws no box of its own; the popover is `.basalt-popover` with `space-3` padding; the sheet is the shipped bottom
  sheet. Nothing in the calendar moves: a month change replaces the numerals at once.
- **Contrast** (worst case on levels 0 to 3, dark / light): the chosen numeral on the inverse fill 17.94 / 17.93 (the day list's chosen row on its plate 12.68 / 14.70); tertiary heads and neighbouring days 6.11 /
  5.11; the ring and the mark on the surface 9.27 / 8.10, against the plate 7.24 / 6.93; the plate's hairline under more contrast 3.36 / 3.24. Recorded,
  not gated: the plate on a level-1 surface 1.31 / 1.17, and the unavailable ink 3.75 / 2.52 (an inactive control, its reason in words).
- **More contrast:** no new colour; the day list's plate hairline and tertiary ink step with the aliases, and the inverse fill is unchanged. **Forced colours:** the chosen day is `Highlight` with
  `HighlightText`, 600 kept, no outline; every day that can be pressed is `CanvasText`, neighbours included; unavailable days are `GrayText` with the
  line kept, and an unavailable chosen day is `HighlightText` on `Highlight`; the bar and the dot are borders (`CanvasText`, `HighlightText` when chosen).

### Ranges, selects, presets and the button trigger (the look port, M5)

**Status:** decided by the look-port council (DECISIONS 492, 497; the owner's answers 498, his thumbs up 500); the behaviour is the note Astra checks with the build
(`.review/council/shadcn-looks/m5-behaviour.md`). The implementation hasn't been reviewed. Tests are written, not run (DECISIONS 359).

- **A range** (`Calendar mode="range"`, `DatePicker mode="range"`) is a `CivilDateRange`, `{ start, end }`, inclusive, `start` never after `end`. The first day
  picked is the calendar's own until the last is picked: drawn and named as the start, never sent. A day on or after it ends the range (`onValueChange` is called
  once, with the whole range); a day before it takes its place; picking it again is a one-day range; a press on a whole range starts again. Escape while a start
  waits drops it (focus stays; in a popup that Escape is the calendar's and the next closes it); so do a new value from the app and a popup closing. The keys move
  focus as in single mode, and the waiting start lives in the calendar, not the month, so Page Down carries it into the next month. An unavailable day picks
  nothing; days between the ends may be unavailable. A waiting start that can no longer be chosen (the bounds or the day's rules changed) never completes:
  the next pick starts a fresh range and nothing is sent.
- **Its look:** the two ends are the chosen day's inverse fill at 600, their plate's inner corners square; the days between lie on a flush band of the level's
  plate, the plate's height and the cell's whole width, so a week's band runs unbroken and an end's band meets its plate's inner edge. Neighbouring days in the
  range are drawn in it, in secondary ink (tertiary on the plate is 4.37:1 at level 0 in light). In the day list a day between is a row on the plate with no
  hairline. **Forced colours:** one `Highlight` band, the ends and the days
  between in `HighlightText` (an unavailable day between too, its line kept), the ends at 600, the ring round a day between `CanvasText`. More contrast changes
  nothing.
- **Its words:** an end's name adds ", selected, start of range" or ", selected, end of range" (both on a one-day range); a day between ", in range";
  `aria-selected` is on the two ends' cells only. The day line is always drawn in range mode, in the day list too (before its presets): the lit day's line (the
  pointer's day while the pointer moved last, so hovering an end after a start previews the range; a key takes the line back), or while a start waits the range a lit day on or
  after it would end ("Thu, Nov 12 – Wed, Nov 18 · 7 days"), or on an end of the range held the range; with nothing lit the waiting start ("Thu, Nov 12 · Choose
  the last day"), else the range, else today. Ranges are written by the locale's `formatRange`.
- **The month and year selects** (`monthSelect`, opt-in; the caption stays the default) sit in the caption's place on the start edge, `space-1-5` apart, with
  previous and next at the end: real `select`s drawn as `NativeSelect` at `sm` (44 on touch), unnamed. The months are the locale's short names, so both selects
  fit beside the arrows over seven targets (a month that cannot be shown is a disabled option); the years run from `min`'s (else 100 before the year shown) to
  `max`'s (else 100 after). Each is as wide as its widest option, held by unseen copies, so a new month moves nothing. Choosing shows that month and changes nothing
  else: focus stays, the roving day keeps its number, the value and a waiting start stay, nothing is announced. The grid is still named by the month, in an unseen
  caption. The folded form holds no selects.
- **Presets** (`presets`, `{ label, value }`: a day, or a range in range mode) are a wrapping row of ghost `xs` Buttons, `space-1` apart, under the day line, in a
  group named "Presets", the first hung on the start edge. A press chooses at once (a waiting start dropped), shows the month and keeps focus; in a popup it
  closes it, as a day does. A preset whose day, or either end, cannot be chosen is `aria-disabled` and focusable, its reason in its name. None shows as selected: a
  preset is an action. `DateField` takes `presets` and `monthSelect` for its popup too.
- **The button trigger** (`DatePicker`) is one button drawn as `Input` (its fill, `border-field` edge, height, radius, ring, invalid and disabled paints, 44 and
  16px text on touch): the core calendar glyph at 16 in secondary ink, `space-2`, then the value in the medium form ("Thu, Dec 3, 2026"; a range "Nov 12 – 18,
  2026"), or "Pick a date" / "Pick dates" in tertiary. Named by the Field's label and those words; `aria-haspopup="dialog"`. Press, Enter, Space or Alt+Down
  opens the date popup (the popover from 720, as wide as the button; the sheet under 720) on the value's month, else today's, else `min`'s. A single pick, or a
  range's last, closes it; focus returns to the button. A form receives one entry from a hidden twin, as `DateField`'s: `YYYY-MM-DD`, a range as the ISO interval
  `YYYY-MM-DD/YYYY-MM-DD`, or `""`; `required` refuses `""`. It validates as `DateField` does (after a pick, on blur under `onBlur`, and a refused native submit
  shows the Field's error); the button carries `aria-invalid` and says "Required" in its description. Disabled is read from the page as `DateField` reads it:
  it closes an open popup and takes no day or preset after. No Clear: a calendar never unchooses.

### Names

The calendar is a `group` named by `label`; the grid a `table` with `role="grid"` named by the label and the caption, its heads `th scope="col"`. A day
is a `gridcell` holding a `button`, `aria-selected` on the cell, `aria-current="date"` and `aria-disabled` on the button. A day's name is "Today, " when
it is today, the long date, ", selected" when it is chosen, then ", unavailable, {reason}" and ", {fact}": "Thursday, November 12, 2026, selected, 3
arrivals, 1 invoice due". The field's button is named by the field's label and "Choose date", described by the hint, `aria-haspopup="dialog"`.

## Lists and facts

**Status.** Gaps found by building CIMIP on Basalt (cimip-gaps-2, batch B6), decided and built by Opus on the no-council path (DECISIONS 226 and 265); Astra reviews the
code and the lead checks the pixels (both done; the menu rows' wrap is the owner's pick, DECISIONS 275). Every part is general and is shown in the review round (62) in at least two unlike
domains. React's alone (see [What the HTML skill does not draw](#what-the-html-skill-does-not-draw)).

- **A count and the names it counts** (`CountNames`, (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed)). The trigger is one inline button with TextButton's anatomy in the surrounding text's size: the
  count and its noun ("6 analyzers", tabular), the 1px underline at rest and the core `chevron-down` at 16, turning when open; `aria-haspopup="dialog"`, the ring at
  +2, TextButton's 44px hit box on touch; a row keeps one height however many names. Zero is plain text in the surrounding ink (no button); one is still the
  trigger. The popover: below, start-aligned, the opener's level plus one, `size-menu-min` to `size-popover-max`; a title (`text-base`, 600) over a divider; the
  list scrolling inside `size-popup-max-height` with `space-1-5` round it; a plain name `text-sm` primary, wrapping and never cut, its `detail` after it in
  tertiary `text-xs`; a name with `href` a focusable row (32 tall, 44 on touch, the hover wash, the ring at +2, its detail lifting to secondary on the wash).
  From `searchFrom` names (10) the popover's input band filters ("No analyzers match."); the first Esc clears the words, the second closes. When `count` is more
  than the names given, a foot says "Showing 50 of 128" (with `footer` beside it). On open focus goes to the filter on a fine pointer, else to the title, so
  Enter never follows the first link. The root is a `span` and the panel is portalled, so it is valid inside a paragraph, a cell or a description value.
- **A panel of rows** (`PanelList`, `PanelRow`). Rows of one list in one panel: the panel's level (one above what it sits in, 3 at most), its one rim, radius 12 (a card's),
  and a `border-divider` between rows, never above the first or below the last. Each row is a link (with `href`) or a button across the whole band. It is not a form of
  `DirectoryList`: the directory is a site's ruled list on the page, rimless, with no wash, three fixed columns and an arrow; a panel of rows is an app's list of things to
  open, where the band is the target. A row is a title (primary, 500, `text-base`), an optional description (secondary, `text-sm`), a leading seat centred on the title's line
  (a plain `Badge`, an `Avatar`, an icon), a trailing value on the title's line (secondary, `text-sm`, tabular, never cut) and anything the app adds under the description.
  The title and the description are one line each, cut with an ellipsis, so a row's height is known; the whole text is still read. Padding `space-3` by `space-4`; at least
  44 tall on a coarse pointer. **Hover** is the hover wash, full bleed, and lifts no ink; a **press** steps to the selected wash; **focus** is the 2px ring inside at −2, because
  the band is flush with the panel's clipping edge, and the first and last rows take the panel's inner corner (12 less the rim, 11) so the ring follows it. A row that opens a
  new tab draws the new-tab arrow after its title and says so. Name the list (`aria-label`, or `aria-labelledby` on its heading).
  **Words that wrap and a second target** (cimip-gaps-3 T3). `wrap` lets the title and the description wrap whole (`overflow-wrap: break-word`) and the row grows; the
  lead, the trailing fact and (from 480) the actions stay on the title's first line. A row has **three anatomies with one look**: with no `actions` it is one target, the
  band as above (pixel-identical without `wrap`); with `actions` (one or two `Button`s, `IconButton`s or `Link`s) it is **split**, a `div` whose title holds the row's link
  or button (its name the title and the new-tab words, described by the description) with a cover (`::after`, inset 0) across the band, and each action its own control
  above the cover, never nested in it; with `interactive={false}` it is **static**, a `div` with no target, wash, press or pointer, whose actions and links are its targets.
  A row without `href` stays a button with every native prop; the static row is asked for, never inferred. `className` and `style` go on the row; every other native prop
  and the `ref` go to the target. Each action names what and whom in visible words ("Call +1 912-555-0142"), or with an `aria-label` that starts with its visible word
  (WCAG 2.5.3). A control in a split row's `children` (a link inside a line of words; a verb goes in `actions`) sits above the trigger's cover too, so a tap on its words
  follows it as Enter does, while the words and badges beside it press the row; tab order is the DOM's: trigger, `children` controls, actions. The split row washes the band
  while the pointer is on it and not on an action or such a control (over those only that control answers), and steps to the selected wash only while the trigger is
  pressed; no scale. **A split row's trigger shows the band's −2 inset**, drawn on its cover so it follows the panel's inner corners; **each action its own ring at +2**,
  inside the band's padding. The list is a container: from 480 of its width the actions are an end column of the list's grid, present only when a row has them, after the
  trailing fact, `space-2` apart, on the title's line (an `sm` control overhangs the 24px line by half its difference, and not under the touch query, where it is drawn at
  44), and a row without actions runs its trailing fact (or its words) to the row's end, so no row shows an empty seat. Under 480 the actions are a line of their own under
  the words, on the words' start edge, `space-2` above, wrapping `space-2` apart, each 44 tall on touch; the trailing fact stays on the title's line at every width and
  nothing is hidden. **A `DisclosureRow` in a `PanelList`** (the app's `<li><DisclosureRow /></li>`) is a band: a divider between any two items, its trigger padded
  `space-3` by `space-4`, at least 44 on a coarse pointer and under 720, the full-bleed hover wash (its ink still lifts), a press to the selected wash and the flush −2 ring;
  the first item's trigger takes the panel's inner top corners, the last item's the bottom ones only while it is closed. Its type stays its own (`text-sm`, secondary, the
  meta tertiary, the chevron at the end). Its detail is padded `space-1` `space-4` `space-3`, a marked row's indent added at its start, and the panel's clip is the room for
  a ring inside it. One rim: the panel's.
- **A list to choose several from, outside a table** (`SelectableList`, `SelectableItem`, `SelectionBar`). The table's selection (see Selected rows), for a list: a chosen
  row is the selected wash as a band and its checked box carries the state, and rows are divided by `border-divider` as a table's are. The row is its checkbox's label, so a
  press anywhere on it chooses it; focus is the box's own ring at +2, inside the row's padding (`space-2-5` by `space-3`), as a band that holds its own control focuses that
  control. The **bar** holds the all box (checked when every row is chosen, mixed while some are, disabled when none can be; its words are the app's, "Select all" by
  default), the count in words in a polite `role="status"` line ("2 of 8 selected" by default, or the app's own noun) whose room is held for the widest of its wordings for none, one, all but one and all (or the app's `widest`), and the actions
  at the end, which stay mounted and are `aria-disabled` at zero so focus stays. It sticks to its edge of the scroller (`barSide`: above the rows, or under them for a list at
  a sheet's foot), opaque in its surface's colour on a `border-divider` (it is not the smoked surface), and is static in print. The app owns the data: `values` lists what can
  be chosen now, and a row whose value has left it (one dealt with) keeps its place and its box with an empty check seat, so nothing moves under a pointer, and it is no longer
  counted. A row that leaves, or is dealt with, while its box holds focus hands focus to the next row that can still be chosen (else the one before, else the all box),
  so focus is never lost to the page. A chosen row keeps the selected wash under the pointer: hover is for rows that are not chosen. The value is always in the list's order.
- **Entries outside the notification centre** are B7's `NotificationList` (the centre's rows in the page, with no head, a current entry and a name), not a part of this batch.
- **One-line facts in a narrow column** (`DescriptionList narrow="line"`). Under 480 of its own width a list stacks by default, which doubles a narrow column's height. With
  `narrow="line"` each label and value stay on one row there, and the label column narrows to `size-field-label-inline` (80px, the inline field label's width, so no token is
  made); the gap stays `space-4`, a long label wraps inside its column, and several values (`values`, a name then a line then an action) stack in the value column `space-1`
  apart, as from 480. From 480 it is the list as it ships. The default stays `stack`, so no shipped list changes.
- **Missing-value words.** "Not observed" is for a reading that could have been taken and was not (a measurement, a sensor, a coverage figure): it stays the default of
  `DescriptionItem missing` and `TableCell notObserved`. Anything else that has no value says what is absent, in the app's words, as the children of the same prop (or a `DescriptionItem`'s `values`; whatever the caller supplies is what the row says, and "Not observed" is only the default): "None yet",
  "No one", "No email", "No issue linked", in sentence case, naming the thing where the label does not. It is the same tertiary ink with no mark, and never blank, a dash or a
  zero (a zero is a value). The words belong to the product: Basalt has no second default.
- **Code that wraps** (`CodeBlock wrap`). An opt-in for a command that must be read whole in a narrow column (one a reader is asked to approve). Each run of characters
  between spaces is drawn as one word that never breaks inside, and the spaces stand between the words, so a line breaks at a space and nowhere else: never after a hyphen, a
  slash or a dot, where a browser's own wrap would break a flag or a path. A word longer than the line is not broken: the block scrolls sideways for it, as an unwrapped block
  does. With no prompt each source line is a row whose continuation is indented 2ch (an empty line keeps its 20px), so a wrapped line never reads as a new one; beside a
  prompt the gutter already marks where a line starts and the continuation starts at the text's edge. Copy takes the code as given. The default still scrolls.
- **Line numbers** (`CodeBlock lineNumbers`, `startLine`; cimip-gaps-3 t6). The gutter is `CodeLine`'s: Geist Mono 13/20, tertiary, tabular, end-aligned, one column for
  the block, at least 24px and as wide as the widest number, with `space-4` after it, and no vertical rule. Every source line is numbered and only source lines
  (CRLF, blank lines inside, no phantom line after a final newline); a line after a trailing backslash keeps its number. With `wrap` the number sits on the first
  visual line and the continuation starts at the text's edge under an empty gutter. With `prompt` both are drawn: the numbers' column, the prompt's, then the
  text. The numbers are a real span, `aria-hidden` and `user-select: none`, never copied (copy takes `code` as given); more contrast steps their ink, forced colours
  give system text, and print keeps them. Like the prompt's, the gutter scrolls sideways with the text.
- **The sideways line** (cimip-gaps-3 t6). Under the code, inside the well, a foot band says "Scroll sideways to see the long lines" at 12/16 in tertiary,
  `space-1-5` by `space-4`, a `border-divider` above (a real `CanvasText` border in forced colours). It is `aria-hidden` (the `pre` is already a named, focusable
  region), shown only while the `pre` is wider than its box, never changed while it scrolls, and absent in print; it is measured before the first paint, and on a
  server-drawn page it arrives at hydration. This is `TableScrollHint`'s form. Each side that hides code fades (see Cut content fades); the line stays. `Terminal` takes the fade and no line.
  The ring is the block's, at +2 round the whole well, since the `pre` is masked. An untitled block's Copy button hangs over the code's corner: on the whole rows
  its box touches, the end band ends at the button's start edge, and the end padding is the button's inset, its drawn size and the fade (54px, 70 on touch),
  so a line that fits is never under it. In print a long line wraps.
- **Rich text** (`RichText`, cimip-gaps-3 t6; the skill's `.rich-text`). Type and rhythm for the elements an app's renderer emits, set on the elements inside it,
  with no measure; Basalt ships no parser (a subset that reads differently from the forge misleads the person checking what will be posted). The app parses with
  what its other end renders, cleans the result, passes link targets through `safeHref` and hands over elements: `<Prose><RichText>…</RichText></Prose>` in a card,
  or bare in a stream's text column. Body 14/20 in primary at 400; blocks `space-3` apart with no outer margin; lists indented `space-5`, items `space-1` apart,
  markers in the text's ink, a nested list one indent more; `strong` at 600, `em` the browser's italic of Geist; inline `code` is `InlineCode` exactly, each wrapped
  piece closed (`box-decoration-break: clone`); `a` is `Link` exactly (only `Link` draws the new-tab arrow, so map anchors to it); `overflow-wrap: anywhere`, so a
  long identifier or address never widens the column. The floor for the rest: `h1` to `h6` all 14/20 at 600 with `space-4` above and `space-2` below (the element
  keeps its level; the pixels never outrank the page), `blockquote` indented `space-4` in secondary with no bar, `hr` a `border-divider` with `space-4` either side,
  `pre` mono 13/20 scrolling sideways with no well (map it to `CodeBlock`), `img` never wider than the column. Tables, task lists and footnotes are not styled. In
  forced colours links are `LinkText` and inline code (here and `InlineCode`) draws a real 1px `CanvasText` border in place of its inset hairline.
- **A select at its own width** (`Select toolbar`). In a toolbar row a `Select` is as wide as its widest label, not its container's width: every option and the placeholder
  stand unseen in the value's one cell (as `MultiSelect toolbar` does), so a choice moves nothing after it, and two selects and a search share a row. With a `valuePrefix` the label leads and the seat follows it, holding the
  same width. In a column narrower than that it fills the column and cuts the value with an ellipsis; in `FilterToolbar` under 720 it fills its column, as the filters' triggers do. `numeric` stays the form for numbers.
- **What sits between a form dialog's description and its first field.** A spacing rule, not a slot: the body's blocks after the description are one stack at the form gap
  (`space-4`), so a block between the description and the first field (a row of ready answers, a callout, a sentence) sits `space-4` above the field's label, as one field
  sits above the next, and the description keeps its own `space-5` under it (the two margins collapse). The body already takes any children; a slot would only fix their order.
  A group of ready answers is named by the app.
- **Described menu rows longer than 320** wrap (DECISIONS 275: the owner picked option B of three pictured in round 56). A Menu stays at most `size-popover-max` (320)
  wide; a described row's description wraps and the row grows; the title stays one line. Menus only: Select, Combobox and the command menu keep the cut. React and the
  HTML skill's `menu` module both draw it; see [Two-line rows](#two-line-rows).
- **A plain `Badge`'s size** is kept by design (see the status marks under [Lines, states and actions](#lines-states-and-actions)).

## The conversation stream

**Status.** Decided and built by Opus on the no-council path (DECISIONS 226 and 265); the implementation is reviewed by Astra and the pixels by the
lead, and the owner sees the pictures (review round 56) before merge. Found by the first app built on Basalt (the second gaps batch, B2). React's
alone: the HTML skill has no stream module (a follow-up batch).

A stream is one column of entries, oldest first: a support thread, a team chat, a document's comments, an assistant's answer, a build's history
(`Stream`, an ordered list). It is not a live region and does not follow its end: an app that adds entries follows the end only while the reader is
at it, as a `Terminal` does, and says what must be heard through `StatusLine`. Basalt draws; what joins, the words and the data are the app's.

- **A message** (`StreamMessage`): the avatar's 32px gutter, `space-3`, then the text column. The head is the name at `text-base` and 500 in primary
  and the time at `text-xs` in tertiary, tabular, on one baseline; meta (a `Presence`, a badge) follows the time, and controls sit at the head's end. The
  words are `text-base` (14/20) in primary and wrap anywhere; they are in block flow, so a link or a badge stays in its sentence, and blocks inside
  (a paragraph, a list, a quote, a disclosure row) stand `space-2` apart. The avatar is decoration (the name beside it is read). **Consecutive messages join** when
  the app says so (`joined`: the author, the minutes between and an edit are the app's rules, never a number in Basalt): no avatar and no head are
  drawn, and the name and time are said before the words. A new author starts `space-4` below the last entry, a joined message `space-1`.
- **A quiet action and the time as the entry's link** (`quietActions`, `timeHref`, cimip-gaps-3 T5). `actions` are always drawn: **an action the
  reader must not miss belongs there**, never only in `quietActions`. `quietActions` are one or two ghost `xs` (24) icon controls (more go in one menu),
  the same nodes for a headed and a joined message. With a fine pointer from 720 they are at the head's end before `actions`, centred on the 20px line
  (they add no height); at rest they are unseen but in the tab order and take no pointer, and they show while the message is hovered, holds focus or
  holds an open popup (in at once, out over `duration-fast`; the same under reduced motion; always shown in forced colours). A message that draws no
  head carries its time link and quiet actions in **a seat**: a float at the end of its words' first line, the line's height, `space-2` before it,
  so the first line wraps short of it and it adds no height; it follows what is drawn, so a joined message that has arrived uses its head. A first
  child that is a block (a quote, a card, a code block) clears the seat's line and costs 20px above it, so such a message carries these on a head
  instead (a development warning says so). **Everywhere else** (touch, and under 720) the inline controls are not drawn and the message draws one
  **More** control (an ellipsis at 16 in secondary, no plate at rest, `aria-haspopup="dialog"`) that opens them in a popover at 44, its opener's level
  plus one; Esc and a press outside close it and focus returns to More. **Targets, a recorded exception to the 44px rule (DECISIONS 393):** More and
  the time link are at least 44 wide and keep their line; their hit box is the line plus `space-3` above it in a head (32 tall) and the line plus
  `space-1` above it in a joined entry (24 tall), never below the line, never over words or another hit box, never under WCAG 2.5.8's 24 by 24.
  The messenger has its own two layouts on the same rules (see [The messenger](#the-messenger)).
  `timeHref` makes the time a link to the entry, named "Message from {author}, {time}": tertiary at rest, primary with the link's underline on hover and
  focus with a pointer, underlined at rest on touch. A joined entry's hidden "author, time" prefix drops the time while the seat draws it. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **A note** (`StreamNote`, "Lee joined", "Status set to Open") is a quieter row: a sentence at `text-sm` in secondary in the text column, its time
  after it, and an optional icon at 16 centred in the gutter. Two notes stand `space-2` apart. A day is `EventLogRule`.
- **The other side of an exchange** (`StreamQuote`: what a person said to an assistant or a bot, the message a reply answers) is a fill one step from
  its ground, radius 8, `space-2` by `space-3` inside, and **no rim**: the turn it sits in keeps the only frame. In dark the step is the level above
  what it sits in (it is a well, with its own `data-level`); in light it is `surface-sunken-strong`, because light's levels 1 to 3 are one white. No
  bar and no indent rule mark it. The words above it say whose it is ("Dana asked", "Replying to Sam", the app's), tertiary at 12 with the time, so the
  fill never carries that alone; it is a `figure` with a `figcaption` and a `blockquote`.
- **The entry you came to** (`arrived` on a message, a note, an entry or a block). The entry a link, a search result or a notice opened is scrolled to
  (to the middle of what scrolls it; one taller than most of that, a pane's visible height or the window's, to its top) and focused with no ring, as a page's title is after a route change: it is a place,
  not a control (it is `tabindex="-1"` from then on, so the mark's going never drops focus). It is marked by the selected wash on its own ground and by
  a word. A message, a note or a block that is not a panel takes a **plate**: one solid fill per level (the choice card's recipe), radius 8, reaching
  `space-2` past the entry at the sides and `space-1` above and below, behind its content, so nothing in it moves. **A panel is never framed from
  outside** (no outer frame, no outline, no bar): its own fill takes the wash, inside its one rim. The word ("Linked" by default; the app says why:
  "From your notice", "Search result") is secondary at 12 at the end of the head; a panel entry's app puts it in the panel's head
  (`StreamArrivedWord`); a block's message says it in its head, in the block's own words, and a block in a joined message (no head) draws it above
  itself, so the word is always seen while the mark is on. Tertiary words on the wash step up to secondary. A joined message that arrives draws
  its head, and keeps it. **It lasts until the reader acts**: a press anywhere, or a key that does not scroll (the arrows, Page Up and Down, Home, End
  and Space outside a field read around it and leave it); then it goes over 0.75 of `duration-slow` on `ease-in`, and the word's room stays, so
  nothing moves. It comes at once. An entry that has no box yet (in a hidden tab or pane) is not spent: it is scrolled to, focused and armed once it is
  shown. One entry arrives at a time: placing another ends the one before (its `onArrivedEnd` is called). In forced colours the fill drops and the word stays; under reduced motion the fade is
  the same, being colour and opacity. In a `LoadingShape` (and its twin) it does nothing.
- **An accordion** (`Accordion`, `AccordionItem`; the look port, M4, DECISIONS 497): a page's sections, a `border-divider` between items. The trigger is
  the full-width band, 14/20 at 500 in primary with `space-4` above and below its words (at least 40, 44 on touch); the core chevron at its end rests in
  secondary and lifts to primary on hover and press, turning over `duration-slow`; hover also underlines the title as a prose disclosure's title is
  underlined (a hairline at `size-underline-offset`, from transparent over `duration-fast`), with no wash. The body is 14/20 in secondary with `space-4`
  below. In forced colours the chevron is the text's colour.
- **A hover card** (`HoverCard`, `HoverCardTrigger`, `HoverCardContent`; the look port, M4, DECISIONS 497): a preview of what a link leads to, opened by hover
  and by focus on the link (Base UI's preview card), and closed by Esc or by leaving it and the link. It is a popover's surface: its opener's level plus one,
  the neutral rim, radius 12, `shadow-overlay`, `space-4` inside, at most `size-popover-max` across, placed on its axis as a popover is. It holds nothing a
  touch reader needs: a tap follows the link, so what the card says must also be at the link's destination. A control's name is a `Tooltip`; content a
  reader acts on is a `Popover`.
- **A collapsible** is `DisclosureRow` or `Disclosure` (below), unchanged by the look port (M4: accepted, documentation only). A card or sidebar that pins
  its first item and folds the rest composes them: a head with a ghost `IconButton` that toggles, the pinned row, then the fold.
- **A disclosure row** (`DisclosureRow`): one line that opens to its detail (a tool call, a thought, a folded stretch, a step's log). Lighter than
  `Accordion`, which is for a page's sections: no heading, no divider, no wash. A button (`aria-expanded`, `aria-controls`) on Base UI's Collapsible: an
  optional mark in a 16px seat, the line at `text-sm` in secondary, an optional meta in tertiary, and the core chevron at the end, which morphs from right
  to down (a rotation group; under right-to-left it points left while closed). Closed, the line is cut with an ellipsis; open, it wraps, so it is read
  whole in place (`wrap` keeps it wrapped while closed). Hover lifts the ink to primary and the meta to secondary, with no wash, as on a ruled list on
  the page. It is a focusable row: the control ring at +2, radius 6. 28 tall, 44 on touch. The detail opens by height over `duration-slow` on
  `ease-out` and closes at 0.75 on `ease-in`, at once under reduced motion; its clip reaches `space-1-5` past the detail, so a ring inside is whole.
- **A list of disclosure rows** (`DisclosureList`, cimip-gaps-3 T3): a `ul` on its parent's surface with no rim, level or fill; each `DisclosureRow` in it renders its
  root as an `li` (through an app's own wrapper too), with a `border-divider` between items, never above the first or below the last. A row there is at least
  `size-table-row` (40) tall, padded 11 above and below (44 and 13 on touch), with no inline padding, so its words start on the list's line; hover and focus stay the
  row's own, and the list keeps `space-1-5` from any clipping edge. If any row has a mark, every row keeps the mark's seat and every detail its indent. A `wrap` row
  shows its whole title while closed; an open row always wraps. The rimmed form is a `PanelList` (see [Lists and facts](#lists-and-facts)). **Rows that must land
  with no shift** use the default row, one cut line while closed (40, or 44 on touch, in a `DisclosureList`; the band's height in a `PanelList`), which opens to its
  whole title; `wrap` rows in a loading shape take stand-ins of a typical length and may shift once, since a shape cannot know how many lines an unread string takes.
- **A disclosure in prose** (`Disclosure`; the HTML skill's `data-prose` on `button.disclosure` or `details`): a line in running text that opens, not a log row. Base
  UI's Collapsible (the closed detail out of the accessibility tree unless `hiddenUntilFound`). The trigger hugs its words (`inline-flex`, `fit-content`, at most the
  line): the core chevron leads at 16 in a seat `size-icon-sm` wide and one line tall, to the end while closed (mirrored right to left) and down while open, by the
  rotation morph; the title, which always wraps and is never cut, takes the size and line height of where it sits, at 500 in primary, and the chevron is secondary.
  Hover lifts the chevron to primary and underlines the title (the text button's underline); no wash; disabled is `text-disabled`. At least 28 tall on a fine pointer,
  44 on a coarse one and under 720 as real height, so two in a row never share a target; the control ring at +2, radius 6 (8 at 44). The detail is indented to the
  title's edge (24), `space-2` under it, with no size or ink of Basalt's, and opens as the row's does. No rim, fill or divider. A page that is mostly closed
  disclosures is an `Accordion` or a `DisclosureList`, not prose.
- **An activity list** (`ActivityList`, `ActivityStep`): steps that run and report, a sentence each at `text-sm`, wrapping at any width. It is not
  `Stepper` (a known sequence), not `EventLog` (links in mono with a time column and one tab stop) and not `LogLine` (a log's mono fields). Each step has
  the plain badge's status seat (6, and a gap as wide): braille while it runs, the tertiary dot once done, the danger dot when it failed, the hollow ring
  while it waits. A failed or waiting step draws its word ("Failed", "Waiting", or the app's) at 500 in primary before its sentence, as a refused
  command's word is; a running or done step's word is said and not drawn, unless the app gives one ("Skipped"). The running, failed and waiting sentences
  are primary and done ones secondary: ink marks where the work is, and colour is only the danger dot beside its word. A step with detail is a
  disclosure row; when any step has detail, every step keeps the chevron's seat, so the metas line up. It is not a live region. Which to use (the
  event-trace decision, section 8):

  | Use | For |
  | --- | --- |
  | `EventLog` | One-line events that each go somewhere, such as notifications, an audit trail of links or a session log. Mono, the time first, one roving tab stop, unread dots. No payloads, states or nesting. |
  | `TraceList time="clock"` | A stream of events with payloads, states or nesting, such as an incident's timeline, a deploy's events, or a webhook or CI feed. Oldest or newest first. |
  | `Trace` | An agent's turn in a conversation. New agent work uses the trace. |
  | `RunTimeline` | A run's own view, details always drawn, in its own window. |
  | `ActivityList` | The light four-state list, with no times or nesting. |
- **Presence with a duration** (`Presence`): a `Badge`, plain beside a name or in its outline: the success dot while active, the hollow ring while
  away, the tertiary dot while offline, and always the state's word ("Active", "Away", "Offline", or the app's). With `since`, how long it has lasted
  follows the word in its ink ("Away 6 min"): nothing under a minute (the element is there, empty and hidden, so a server's render and the
  client's hydration agree), nothing for an invalid date, then "6 min", "1 hr 5 min", "3 days" (`formatElapsed`, US English; an app writing
  another language passes `format`). **This is a duration, not a relative age:** it says how long something still true has been true, as a countdown
  says the time left, so it stands without a date (a relative age, "11 days ago", is still written only beside its date). It is a `time` with an ISO
  duration, ticks by the minute on the one shared timer, holds under `data-loops="held"`, is no live region and is not stopped by reduced motion.
  `Elapsed` is the length alone, after any state's word ("Running 12 min").
- **Loading.** The stream's parts are drawn by `LoadingShape` like any others: an avatar is a bone in its disc, the name, time and words are bars as
  long as their words, a mark is a bone in its box. Nothing in them is sized by hand for loading.

### The messenger

**Status.** Chat round, PR 1: decided by the council (Neon and Opus drafted, Astra checked, Fable decided, then revised after the final positions;
`.review/council/chat-2/council/decision.md`); the owner approved the prototype `chat-a2` and its picks (DECISIONS 442, 443, 446, 451). Built by Opus;
the implementation has not been reviewed and its tests are written, not run (DECISIONS 359). React's alone: the HTML skill has no chat module and
Swift ships no chat view. The image viewer, the composer's tray and the bubble colors are PRs 2 to 4; a thread is neutral unless an app passes a `tint` ([The message tint](#the-message-tint)).

A `Messenger` is a two-sided thread beside the editorial `Stream`, which stays (an assistant's long answer is the `Stream`): an ordered list (`role="list"`,
named by `label`) of `Message` bubbles, `StreamNote`s and `EventLogRule`s, oldest first. It is not a live region and draws no scroller. `size` is `"md"` or
`"sm"` (a card's compact thread: 13px words, a 24px avatar, `space-2` by `space-3` padding, at most `size-message-measure-sm`, 44ch).

- **The bubble** is an in-flow panel at its parent's level plus one (3 the cap), with Basalt's one rim on both sides at every fill, radius 12 and no
  shadow; nothing transitions on the rim. **Yours** stands on the end side on the plate of the level the thread sits in; **theirs** on the start side on the
  surface of the bubble's own level (white in light). Padding `space-2-5` by `space-3-5`, words at 14/20 in primary; at most `min(75%, size-message-measure)`
  (54ch) of the message's own track in the wide thread, and `min(100% − space-12, measure)` everywhere else, so 48px beside every bubble is the More seat.
  **At touch size** (a coarse pointer or a window under 720) a bubble is at least 44 tall, its words centred, so joined bubbles stand 46 apart.
- **The join** (`join`: `"first"`, `"middle"`, `"last"`; absent for a message alone; the app's rule, as `Stream`'s `joined`): radius 2 on the sender's side
  (the end for yours, the start for theirs), the first's block-end corner, the last's block-start, the middle both, and a 2px seam. A new sender's group
  starts `space-4` below. A message that was not sent never joins.
- **The sender row** (theirs, a message alone or a group's first): the name at 13 and 500 in secondary, then `meta` (a `Presence`) at 12 in tertiary, on the
  words' line, `space-1-5` above the bubble. In `sm` the name and the words are both 13px on purpose. The avatar (32; 28 in a container under 480, by the
  container and never the window; 24 in `sm`) is decoration, on the group's last bubble, bottom-aligned, `space-2-5` from it; an app's own avatar takes
  the same size.
- **The foot** is under a message alone, a group's last and a failed message: `space-1` under the bubble, at least 24 tall, 12 in tertiary, tabular, on the
  words' line: the time, then the app's `status` words after a dot. Yours is reversed, so the time keeps the bubble's end.
- **Two layouts, never mixed in one thread.** *The wide thread* (`md`, a container of 640 or more, a fine pointer, a window of 720 or more; the layout is the pointer's and the widths', and hiding
  at rest is the hover's alone): a
  message alone, a group's last and a failed message carry the app's `actions` in the foot (after the time for theirs, inward for yours); an earlier bubble
  carries them with its time in a **lane** beside it on its open side, `space-1-5` from it, centred on the bubble's last line. The lane is always laid out
  and is a `max-content` track the bubble gives way to, so it never overflows or wraps at any width from 640, with four actions, the longest time or text
  spacing. With a pointer that hovers they show while the message is hovered, holds focus or holds an open popup (in at once, out over `duration-fast`, the same
  under reduced motion), and at rest are unseen, in the tab order and take no pointer; a fine pointer that cannot hover sees them at rest; in forced colours
  they always show. *Everywhere else* one **More** control (the
  stream's) sits beside every bubble, the last included, in the 48px seat on the open side, and the foot holds words only and stays 24 tall: 24 and
  centred on the last line on a fine pointer, shown as the actions are; 44 by 44 and always shown at touch size, its box's bottom on the bubble's, so two
  boxes never meet. Its popover is its opener's level plus one, with the same actions at 44 and an earlier bubble's time. The seat is there whether or not
  a message has actions, and an earlier bubble with no actions still draws More, holding its time. Actions are the app's ghost `xs` IconButtons with 16px glyphs and a `Tooltip` each, `space-0-5` apart, up to four (more in one
  menu); Basalt's example row is Edit, Copy (`useCopyResult` and IconButton's `done`) and Copy link. Reply is not in it.
- **No tab stop on a bubble.** A bubble is a place, as a stream message is: never `tabindex="0"` and no `aria-label`. A hidden prefix says who and when
  ("Maren Solberg, 8:14 AM." or "You, 8:16 AM, Sent."; `youLabel`), and the drawn name and the foot's words are hidden from assistive technology so
  nothing is said twice. It takes `tabindex="-1"`, and only that, as a destination: when it has arrived (`arrived`, the stream's mark: the selected wash
  over its fill inside the rim, as one colour, and the word) and when Jump to latest lands on it. Times, names, sizes and an image's facts are isolated
  (`bdi`, in a note and a quote too). Right to left mirrors by logical properties, and authored prose takes its direction from its own words
  (`unicode-bidi: plaintext`) while the bubble keeps the thread's.
- **What a bubble holds.** Bare on the fill, reading the bubble's own inks: words, a `Mention`, a link (a plain one or Basalt's `Link`, underlined
  with the input boundary; in your bubble a link's underline is secondary ink while the message is marked as arrived, since the input boundary there is
  2.97:1 on dark's plates 2 and 3, the decider's answer on #193; theirs keeps the input boundary), a
  `StreamQuote` (quieter here: the cite at 12 and 500, the words at 13, both secondary, `space-2` by `space-2-5`, no rim in any mode, on the bubble's
  well: the shipped quote's in theirs; the level above in dark and `surface-raised` in light in yours), an image's caption. A panel on its own surface with
  Basalt's inks: a `CodeBlock`, a `MessageFile` (the kind glyph at 16 in a 28 seat, the name cut at 13 and 500 and read whole by the text peek, size and
  kind at 12, a ghost `sm` Download) and a `MessageImage` (a button holding a frame at the image's own ratio, `width` and `height` required, at most
  `size-message-image-width`, 360, on its longer side, radius 8, the rim, `border-hover` on hover, a 24 expand chip with the hairline and no shadow on hover
  and focus; the caption's name and facts at 12, `space-0-5` apart when they wrap; with no `onOpen` it is a still picture, with no button, cue or zoom
  cursor, and with one its target is 44 on its short side at touch size, as hit area; `onOpen` is where an app opens `ImageViewer` on it, passing the
  thumbnail as the viewer's `opener`, and may call `preloadImageViewer` on its first hover, focus or touch). A file's `href` passes `safeHref`; an empty or unsafe one draws no
  link (the app's `onDownload` stands in). Anything else (a disclosure row, an activity list, an agent's trace in theirs, a badge) goes in a
  `MessageBlock`, which draws nothing on the neutral fill; a bubble holding a trace is its full measure from the trace's first frame (see The trace). Basalt never re-declares a public token inside a bubble; what is drawn bare on yours has its own
  selected-text rule, and every panel in a bubble restates the standard pair. On a filled tint a `MessageBlock` in your bubble is a neutral inset (the bubble's level plus one, radius 8, `space-2` by `space-3`, no rim). A you-mention in yours sits on the bubble's well.
- **A message that was not sent** (`failed`: the reason, the app's actions): its own fill, the rim in `status-danger` at 45% over that fill on every side
  (full danger under more contrast, 5.15:1 or better on the plate; `CanvasText` in forced colours), "Not sent" at 500 in `status-danger` in the foot, and
  a ghost `xs` IconButton with XCircle at 16 inside the top end corner, named "Not sent: {reason}". Its room is a seat: a float at the end of the first line,
  the control 6 from the top and the end, and every line the control's box reaches wraps short of it, so no word or link lies under it: one line in `md`
  on a fine pointer, two in `sm` and at touch size (the decider's answer on #193). A failed bubble is as tall as its unfailed twin at every line count. A
  block that begins the words (a quote, an image, a file, code; never an inline link) starts at the bottom edge of the control's box: 30 below the bubble's inner top edge, 40 at
  touch size. At touch size the control is 44 by 44, reaching 4px outside the corner. Hover or focus opens its `Tooltip` ("Not sent · {reason}"); a press opens a `Popover` (above, end-aligned, its opener's level plus one: 3 from a
  bubble in a card) with XCircle and "Not sent" as its title, the reason at 12 in secondary and the app's actions (a primary `sm` Retry, on purpose, and an
  outline `sm` Edit). While it is open its own tooltip is closed and its description cleared (`Tooltip`'s `disabled`); no other tooltip is touched. Esc
  returns focus to the control. The outcome of a retry is the app's. Its tooltip and popover load when a failed message mounts (Base UI inlined in their
  own module), so a plain `Message` carries neither; a press made while they load is kept and replayed.
- **A note** (`StreamNote`) is centred: its mark at 16 in secondary, an inline box on the sentence's first line, the sentence at 13 in secondary and balanced,
  the time at 12 in tertiary, `space-1-5` apart (a note with no time keeps no room after its sentence), at most the message measure, `space-4` above and
  below.
- **New messages** (`useFollowEnd(port)`, or `follow.ref` on a port a child mounts later): the app's port follows the end only while the reader is at it and
  counts the messages that arrive after the last one known (never older ones put above, or one moved); it opens at the end (unless an entry in it has
  arrived, which keeps its place while it is marked), fades its cut edges by the shipped scroll fade, and is a tab stop while it overflows and holds
  nothing focusable. The app says a new message through its `StatusLine`. **`JumpToLatest`** is Back to top's control at the other end (see [Back to
  top](#back-to-top-and-the-lists-foot)): a secondary `sm` Button with the core arrow-down, "Jump to latest" or "{n} new messages" (the count isolated),
  in a zero-height dock at the port's bottom, `space-2` above its edge, shown while the reader is away from the end or while it holds focus; it fades and never slides. A press goes
  to the end at once and focuses the first new message (the last, with none new), giving it `tabindex="-1"` itself.
- **Loading and empty** are `LoadingShape` (from a `Messenger` of the thread's own size) and `EmptyState`, as shipped, in the thread's own port of one height;
  nothing is sized by hand.

## Versions and release notes

The version on display, a package's changelog and a product's release notes (`VersionLink`, `ReleaseNotes` and `ReleaseIndex`; the HTML skill's
`release` module and `.version-link`; the records and outputs of `tools/changelog`). **Status:** decided by the council (DECISIONS 308, 315 and 318
for the owner's answers, 320 revised by 321 for the rest); the implementation hasn't been reviewed. The words are `.agent/skills/release-words/SKILL.md`.

### The version and its place

- **A version is SemVer, shown with its ship date:** "Version 1.4.0 · Nov 23, 2026", no "v", the date a US short date with its year, never moved by
  a reader's time zone. Build metadata (`1.4.0+9f3c1e2`) is never part of it. Markdown writes `## 1.4.0 - 2026-11-23`; a release's address is `#v1.4.0`.
- **One link to the release notes at that version** (`VersionLink`), showing the version this session runs: 12/16 Geist, tabular, in secondary ink
  (primary and an underline on hover), the focus ring at +2, radius 4. Two parts that never break inside, the word with the number and the date;
  when they do not fit one line the date goes under the number and the dot is not drawn. 24 tall on a fine pointer, a 44px hit box on touch that
  moves nothing. On the release notes it is the current page: `aria-current`, primary, the number at 600 with its width reserved. Its name is the
  visible words in order, then where it goes ("Version 1.4.0, Nov 23, 2026, release notes").
- **Its places:** under the account items at the sidebar's foot, `space-2` below them, on the nav glyphs' start edge; in the rail (720 to 1023)
  the number alone, centred, breaking before a pre-release's hyphen, the label and the date in its name and tooltip; under 720 the last row of More's
  sheet, under a divider, 44 tall, at 13/18 (an app with no More draws it on its account or settings page); on a site with no sidebar, after the
  legal line on its row, at 13/18, labelled with the product.
- **Nothing marks a release as new:** no dot, badge, read state or expiry, and no "What's new" item. A release that asks something of people says
  so where they work (a `Callout`, a `NoticeBar` on a site), by the product's choice.

### The page

- **Releases highest first by SemVer precedence**, one column, each at most `size-prose-width` plus `space-6` plus `size-sidebar-width`, `space-10`
  apart with a 1px divider between. A release ends on its last line: `space-10` from that line to the divider, as from the divider to the next
  release's first line, whatever ends it. A fold that ends a release hangs the lower spare half of its button into that padding, open and closed; a
  drawn box (Action needed, Copy build details) is measured from its edge. The versions are a pane beside the list (`ReleaseIndex` in `PaneLayout`'s
  pane) and a closed fold above it where the pane would follow the page. No filter and no search.
- **A package's changelog** ("Changelog") shows Unreleased (merged work) and leads each release with its summary; **a product's release notes**
  ("Release notes") never shows Unreleased and leads with its headline and a paragraph for each audience.
- **The header:** one heading holds the number and the date. With no headline the number is the heading, Geist Mono at `text-2xl`, 600, the meta
  line under it at `space-1`; with a headline the meta line comes first (the number in Geist, as at the foot), then the headline at `text-2xl`, 600,
  balanced. The meta line is 13/18 secondary, joined by dots: the date, the counts computed from the list ("17 changes", "4 need action", which links
  to Action needed and takes the touch box), then "Pre-release" and "Your version", each the neutral outline `Badge` with no status. Copy link is a
  ghost `sm` `CopyButton` at the end of the header's first line (the number, or a headline release's number and date), its centre on that line's
  centre whatever its height, taking no height of its own; only that line makes room for it, and the headline and the counts take the release's
  width. It is named for its release and copies the page's own address, read when it is pressed.
- **The order:** the header; a package's summary (16/24, primary, `space-4` under the header); Action needed; a product's paragraphs (an `h3` at 16/24
  600 over each, none for everyone, `space-4` apart); then the list: Security, Deprecated, Removed, Added, Changed, Fixed, `space-6` apart, each an
  `h3` at 16/24 600 with its count after it in tertiary at `space-1`. Empty sections are left out.
- **Action needed** is a warning `Callout` with its count, never folded, directly under the header (under the summary in a package's release). It
  holds the entries marked `action`, which stand there and nowhere else. A package's opens "Before upgrading from 0.1.0, check these 4 changes.";
  a product's has no opening line.
- **Folds:** a product's list is one fold holding its summary, "All changes", or "Other changes" when action entries stand above it, counted by what
  it opens; inside it the headings are `h4` at 14/20 and nothing folds again. A package's list is open and only Fixed folds, past 3 in a release of
  more than 10. A fold's button is its heading, 44 tall on touch; closed panels stay in the document so the browser's find opens them. Without
  script and in print every fold is open.
- **Build details** is on the release this session runs, and on no other, at its foot, quieter than the fold above it (14/20, 400): the running
  build's own rows (identifiers in mono) and Copy build details. Nothing in it is read from a release's record. When the running version matches no
  release on the page, it stands above the first.

### An entry and its sources

- **The words:** 14/20, primary, the area first at 500. Code is inline code. A migration note is a link on its own line under the sentence.
- **The source line** is a quiet text button in Geist Mono at 13 on the entry's 20px line, secondary, underlined in `border-input`: the pull request,
  then at most two tickets, then "3 more". Its name is its text after a hidden "Sources: ", described by the entry's words. From 640 of the
  release's own width it stands beside the words in a column of its own down the list (`space-6` away), so the words keep one measure down a list;
  under it, it is its own line under the words, wrapping between ids.
- **On touch no 44px box reaches another target's box**, and none crosses a rim, a divider or a clipping edge. A box is hit area and takes no room.
  Between changes the entry keeps them apart: `space-3` above and below, the source line on the 20px line (a one-line entry is 44 tall), and, under
  640, a link with a source line under it `space-6` above it, with `space-3` under the entry. Where nothing follows a change inside its box, the
  change has no padding under it and its box reaches into that box's own padding: to the callout's rim in Action needed (`space-3`, all of it), and
  `space-3` into a release's `space-10`. At the foot of the list it reaches into the page's gap, so what follows a release list stands at least
  `space-3` below it. On a fine pointer the source line's hit is 24 tall and reaches `space-0-5`.
- **A change that has arrived keeps its padding** in every place, for as long as its "Linked" line is held: the plate is a drawn box, equal above its
  first line and under its last.
- **The sources panel** is a `Popover` under the line, end-aligned, at most `size-popover-max`, titled "Sources": Pull request, Ticket or Tickets (the
  tracker's name in words, then the id), Commit, and Author only when the entry has one; then Copy link to this change. No "Built by", "Code review",
  "Edited by" or "Decision" row.

### Arriving

- **An entry's id is permanent** and holds no version; a release is `#v1.4.0`. The fragment is looked up by id, never as a selector. A candidate whose
  stable version has shipped is not drawn, and its address opens the stable release.
- **The target** has every fold that holds it opened, is scrolled to (its middle, or its top when it is taller than most of the window), focused with
  no ring, and takes the stream's arrival: the plate (radius 8, `space-2` past the sides, `space-1` above and below; a release's on its header) and
  "Linked" in secondary at 12 on a line above it, until the reader presses or types. In forced colours the plate goes and the word stays.

### Modes and widths

No sideways scroll at 390, 360 and 320, with every fold open and under WCAG 1.4.12 text spacing; an id longer than its line breaks anywhere. In forced
colours links and the source line keep their underline. Under more contrast tertiary steps to secondary. Print shows every fold, hides the Copy
buttons and prints a source line as text.

## Stages and runs

**Status.** Decided by the council for the owner's handoff (DECISIONS 302, 304, 307, 312 and 316); the implementation hasn't been reviewed.

Work that runs in stages and reports as it goes: a deploy pipeline, a CI job list, an agent's run. Seven parts carry it (`StageMark`,
`StageList` and `StageRail` with their `RunStage` rows, `RunTimeline` with its `RunStep` rows, `RunTimer`, `StageBadge` and `RunAnnouncer`), and
`Terminal` takes stage lines. The trace family (`TraceList`, `TraceStep`, `TraceThought`, `TraceDiff` and the kind glyphs; see [The trace](#the-trace))
draws an agent's turn on the same marks, words and timer, and with `time="clock"` any stream of events (see A stream of events under The trace; which to
use is the table beside `ActivityList`). Nothing new is named `stage` alone: `Stage` is the full-bleed art, and every class here begins `basalt-run-`
(the skill's `run-`, in its `runs` module).

- **The nine states and their mark.** One mark a state at 16px (`size-icon-sm`; 20 and 24 by the status seat's rule), `aria-hidden`, in a seat
  that never changes size; the word carries the state. Idle ("Not started") is Phosphor Bold `CircleDashed` in `text-tertiary` and never
  animates, in any mode: a stage the sequence has not reached, which cannot start until something before it finishes, where queued is work
  that waits and could start at any moment; its dashed shape is what parts it from queued once motion stops and under more contrast
  (cimip-gaps-3 T1). Queued is Phosphor Bold `Circle` in `text-secondary`, breathing (see Motion); running is
  the ring in `text-primary`; passed the outline `CheckCircle` in `text-secondary` (a trace's passed step shows its kind, see [The trace](#the-trace)); failed the outline `XCircle` in `status-danger`; skipped
  `MinusCircle` and canceled `Prohibit` in `text-tertiary`; retrying is the ring, as running; warning (an ending that is not a pass, cimip-gaps-3 T2) the outline
  `Warning` triangle in `status-warning`. No filled disc anywhere. The default words are
  Not started, Queued, Running, Passed, Failed, Skipped, Canceled, Retrying and Warning (US English); the app may change any of them ("Investigating", "Waiting for
  approval", "Retrying, 2 of 3"). A stage held up by a failure above it is skipped with the word "Blocked by Test". A change of state crossfades:
  both marks stand in the one seat, the old fading out as the new fades in, over `duration-fast` on `ease-out`, kept under reduced motion. In
  forced colours a mark is `currentColor` and names no system colour.
- **Where each state's word is drawn.** Every state's word is always in the accessibility tree, after the name, and this table is the rule:

  | Part | Drawn | Said and not drawn | Not a state there |
  |---|---|---|---|
  | `StageList` | Not started, queued, running, failed, skipped, canceled, retrying, warning | Passed | |
  | `StageRail` | Failed, skipped, canceled, retrying, warning, in the node's status seat | Not started, queued, running, passed | |
  | `RunTimeline`, a full step | Not started, queued, failed, skipped, canceled, retrying, warning, and any word the app gives | Running, passed | |
  | `RunTimeline`, a tail row | Failed, skipped, canceled, warning, and the app's word | Passed | Not started, queued, running and retrying: they never roll |
  | `Terminal` stage line | Skipped, canceled, warning, and any word the app gives | Running, done, failed (the mark is a named image) | Not started, queued and retrying |
  | `StageBadge` | Always, all nine | | |
  | `Trace`, the head | Always, all nine | | |
  | `TraceStep` | Not started, queued, failed, skipped, canceled, retrying, warning, and any word the app gives; before the sentence, with a colon | Running, passed | |
  | `TraceStep`, no state (a stream's fact) | No word | No word | |

  Every state's word is always in the accessibility tree: after the name in a stage, before the sentence in a `RunTimeline` step and a trace step.
  A state is said once: where the word is drawn the mark is `aria-hidden`; where it is not, the mark is a named image (the log) or a visually
  hidden word stands with the name. A passed stage is its outline check and its duration. **In a trace a passed step's seat holds its kind glyph instead**
  (the owner, DECISIONS 482; the council, agent-trace): what the step did is what a reader scans for, and a column of checks says nothing. Passed is then
  shown by the ring's leaving, the sentence's past tense and the stopped time, and said by the hidden word "Done" at the start of the row's name (the owner, DECISIONS 494: "Passed: Thought about…" read oddly). Every
  other state in a trace draws its `StageMark` and every other ending draws its word, so a row with a kind glyph and no drawn word has happened: a passed
  step ("Done:", said) or, in a stream, a row with no state (a fact: nothing said). A passed step with no kind keeps the check, and the turn's head always
  does; a fact with no kind keeps its seat empty.
- **Nine states** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed). t1 adds `idle` ("Not started") as the eighth; `warning` is the ninth, default word "Warning", the app giving its own
  ("Expired", "Timed out", "Partial"): `… | "retrying" | "idle" | "warning"`, and every `Record<StageState, …>` has nine keys. **It is an ending:** the time freezes,
  it rolls into a timeline's tail, and a rail's link after it stays empty (only a pass fills); a stage that is late but still going keeps `running` with the app's
  word, so `warning` is finished and `idle` is not. Its mark is Phosphor Bold `Warning` (the outline triangle) in `status-warning` at 16, 20 and 24, in the same
  seat, crossfading like every change; its word is `text-primary` at 500, never `status-warning` ink on text. `StageBadge` shows it as `Badge status="warning"`;
  the seat left out of `states` (every state but `idle`) holds "Warning", which is narrower than "Canceled", so no shipped seat moves. `TerminalStageState` gains
  it (the mark with no name, the word drawn first, the triangle in the gutter); `idle` is still not a state there. `RunTimeline`'s toggle counts it: "Show 5
  earlier steps, 1 failed, 1 warning" (`toggleLabel(earlier, failed, open, warned)`). `RunAnnouncer` is unchanged. Beside `idle`:

  | Part | `idle` (t1) | `warning` |
  |---|---|---|
  | `StageList` | Word drawn, tertiary | Word drawn, primary at 500 |
  | `StageRail` | Word said; the seat empty | Word drawn in the seat |
  | `RunTimeline`, full step | Word drawn, tertiary | Word drawn, primary at 500 |
  | `RunTimeline`, tail row | Cannot occur | Word drawn, in the row's ink (the triangle keeps its colour) |
  | `Terminal` stage line | Not a state there | Word drawn first, the triangle in the gutter |
  | `StageBadge` | The neutral dot | `status="warning"` |

- **A clock in a stage's seat** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed). `StageList` and `StageRail` take `time` (`"duration"`, the default, or `"clock"`), `locale`, `timeZone` and `now` (what
  counts as today). At `clock` a rail's seat shows the stage's `start` through `formatClock` ("7:03 PM"; "19:03" in a 24-hour locale) and a list's end column
  through `formatStatTime` (the date added on another day), in a `time` whose `datetime` is the instant: sans (a clock a person reads is never mono), tabular,
  `text-xs`, tertiary, in the one `Reserve` cell, as wide as the locale's widest clock (and, in a list with a stage on another day, its widest date) and every word
  it can draw, so nothing moves. A failed, skipped, canceled, retrying or warning node still draws its word; a queued or idle stage with no `start` holds an empty
  seat; a start on another day is said in full in a rail node's hidden text. The seat holds one fact. The clock does not tick and does not hide under the hold;
  `timeScale` is ignored beside it (development warns).
- **`StagePlace`** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed): "stage 3 of 5" in a row, by position only. Two to eight stages are pills `size-track` tall, full radius, `space-0-5` apart: before
  the current 10px (`space-2-5`) of solid `text-secondary`, the current 14px (`space-3-5`) of solid `text-primary` (longer, so never ink alone), after it 10px with
  a 1px `border-input` edge. `current: 0` (not started) draws every pill empty and reads "0 of 5"; `done` draws every pill passed and reads "5 of 5"; with no long
  pill its extra `space-1` is held at the mark's end, so the words start at one x in every row. Past eight, one track `space-12` long with a `text-primary` fill to
  `current / total`. Then `space-2`, the `label` (`text-sm`, 400, primary, cut) and the count (`text-xs`, tertiary, tabular, its seat as wide as "5 of 5"). No colour
  and no state: the row's badge says how it went. A plain inline `span`. An advance moves the long pill over `duration-slow` on `ease-out`; at once under reduced
  motion and the hold. Out of range, the count alone (development warns).
- **A stage's own disclosure** (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed). `RunStage` takes `collapsible`, `open`, `defaultOpen` and `onOpenChange`. In a list the stage's line is a `<button
  aria-expanded aria-controls>` with the core chevron at 16 at its end (right to down); hover lifts the inks with no wash; the control ring at +2, radius 6; 44
  tall on touch; the detail opens with the existing clip; when any stage folds every row keeps the chevron's seat. On a rail the node (mark, name and seat, never
  the link) is a `<button>` opening a `Popover` below it, centred, its name as the title, its word and time, then the detail and action; the name carries
  TextButton's underline. A rail drawn as the list opens the detail in place; crossing 480 keeps `open`, swaps the popover and the in-place detail, and leaves focus
  on the trigger, one element in both forms. **Only a detail that opens in place opens by itself:** uncontrolled, a stage that turns failed or warning, or gains an
  action, opens once in a list (and a rail drawn as the list); a popover never opens by itself, and a detail that opened by itself closes when the rail leaves the
  list form. A detail that closes with focus inside sends it to the trigger. `RunStep` is unchanged (a timeline's full step always draws its detail). The skill
  draws the warning state and `.run-place`; the stage disclosure is React's alone.
- **`StageList`.** A known sequence of named stages, an `ol` named by `label`. A row is the mark (16), `space-3`, the name and its word
  (`space-2` apart, one line, never wrapped), the meta and the timer, at `text-sm`, `space-2` above and below: 34px. The name is primary, and
  secondary while not started, queued, skipped or canceled; the word secondary, primary while running or retrying, `status-danger` at 500 when failed, tertiary
  while not started, queued, skipped or canceled; the meta tertiary at `text-xs`, hidden under 480px of the list's own container. The connector is a 1px
  `border-input` line on the marks' centre line from `space-1` under one mark to `space-1` above the next, beside an open detail too, and never a
  state (see Vertical lines). A stage's detail (`detail`, `action`: a failure's reason and Retry, what waits and Approve) opens under it, indented
  to the name, by height and opacity over `duration-slow` on `ease-out`, closing at 0.75 on `ease-in`, `inert` while closed; inside it `code` is
  Geist Mono at 1em. A detail opens under its stage and moves the rows under it. `reserveDetail` holds the room for one detail from the
  start; it is off unless asked for, and is for a list on the open page, never inside a card or panel. Retry and Approve are `Button`s whose `onClick` returns the app's promise. When a detail closes or its action
  leaves while focus is inside it, focus goes to that stage's name, whoever resolved it.
- **`StageRail`.** The same rows on one line: two to four stages at any width, five or six from 480px of its own container (under it, drawn as
  the list). A node is the mark in a `space-6` row, the name (`text-sm`, centred) and one status seat (`text-xs`): its time while running or
  passed, its word when it failed (`status-danger` at 500), was skipped or canceled (tertiary) or is retrying (primary), in one `Reserve` cell.
  A link is a horizontal 1px `border-input` track with a `text-secondary` fill that grows from the inline start over `duration-slower` on
  `ease-out` when its stage passes, empties at once on a retry and stays empty after a failure; it repeats the check before it and is never the
  only sign of anything. No bead and no pulse: the running ring is the rail's only moving thing. `Progress`'s value takes tabular figures and the
  room of "100%".
- **`StageBadge`.** A `Badge` bound to the nine states (the pending ring, braille, the success, warning, danger and neutral dots; not started is the
  neutral dot, never the pending ring, which means work actively waiting), `outline` in a run's
  head and `plain` in a list or table. Its seat is as wide as its widest face among `states`, the states the badge will show (left out, every
  state but not started, so no badge that never shows "Not started", the widest word, makes room for it); a badge that shows a state its set
  leaves out still draws it, its seat widening once and never narrowing, and development warns; each face is a pill as wide as its own words. The seat comes
  from a static measure and is never narrower under width pressure; its figures are tabular, so a changed digit changes no width. A change of face is sequential: the old face
  fades and rises `space-1` over 0.75 of `duration-base` on `ease-in`, then the new one fades in from `space-1` below over `duration-base` on
  `ease-out`. One accessible name at every moment.
- **The deploy log** is a `Terminal` declared `stages`, with lines `{ kind: "stage", state, text, word?, start?, end? }`. The gutter holds braille
  while running, the core check in secondary when done, `XCircle` in danger when failed (the error line), the core minus in tertiary when skipped
  and `Prohibit` in tertiary when canceled. Skipped and canceled lines draw their word first ("Skipped cache restore (no cache)"). A duration
  stands at the line's end in tertiary, one column down the log. The head gains the run's time. A stage transcript is never a `log`: from its
  first frame its window is a named `region` (a `group` while empty) and the run's `RunAnnouncer` speaks. With `keep`, lines older than the
  newest `keep` stages step back once (see Logs, status and forms); a command never does.
- **`RunTimeline` and the counter.** An append-only `ol` of steps, a sentence each: the mark, `space-3`, the sentence, the meta (a result and
  the time), at `text-sm`; the sentence is primary while the step runs, retries or waits, secondary once it has finished or while it has not
  started (its word "Not started" tertiary at 400). From 640px of its own container the meta ends on the row's end edge, the time's seat `space-3` after the result with no dot between
  them; under it the meta goes under the sentence, a middle dot between the result and the time. The comma is said at both. A detail and an action are always drawn under a full step. `keep` (3 when left out; `false` is the whole record) is the counter:
  the newest `keep` steps stay in full and a finished step older than those rolls into the tail (a step running, retrying, waiting or not started never
  rolls, and nothing after it does). A tail row is `text-xs` at 400, 20px, one line cut with an ellipsis, its mark still 16, no connector and
  no detail, its ink its depth's step (see Principles); everything it says stays in the accessibility tree. The window is the list's
  scrolling box, its floor the larger of `keep` and `minRows` rows plus two and a half tail rows, only growing; it draws no scrollbar and is a named tab stop while it
  overflows. Its top edge fades the tail row it cuts over the part that shows (from the second step down, only when the edge crosses the row's words; any
  other row is cut plainly, and every row while a step rolls in), a still mask on that row
  alone, so it moves with the row and never reaches another row or the window's focus ring. A roll moves the rows inside the window by transform over `duration-slow` on `ease-out`, the ink stepping on the same clock and
  the arrival fading over `duration-base`; past 48 counted rows it lands at once, as `Reflow` does. It follows new steps only while the reader
  is at its end (read from its geometry), holds still while a control in it has focus or the pointer, and starts at its end. The toggle above
  it ("Show 5 earlier steps", "Show 5 earlier steps, 1 failed"; open, "Hide earlier steps") holds its line from the first frame and opens the
  whole record in full form. Hover and focus lift the tail to its first step, and so does a reader scrolled away from the window's end, until they
  return to it (DECISIONS 479: on a touch screen, with no hover, the rows scrolled back to stayed at the deepest step). Nothing here speaks.
- **`RunTimer`.** Geist Mono at `text-xs`, tertiary, tabular, a `time` with an ISO duration, never a live region: "12.3 s" under a minute
  (every 100ms; on a rail given the minutes scale, whole seconds, "45 s", by the second, its `datetime` still to the tenth), "12 min 34 s" to an hour, "12 hr 34 min" to a day, then "3 days". One shared interval. Its seat is one `Reserve` cell as wide as its scale's longest form and never empty, the figure end-aligned in a column, centred under a rail's node and
  start-aligned right after a `Terminal` head's state word (under 480px of the `Terminal`'s own width a head with a run's time is two rows:
  the title and the copy button on its end edge, then the state and its time from the title's start edge, `space-2` between the lines and `space-3`
  under the status, 70px at 390 and 320); a list sets one scale for all its timers. A run's head seat also holds today's held form
  ("Started 12:59 PM"); a run that started on another day widens it once when the hold is pressed, as a time that outgrows its scale does. It counts from `start`, is frozen at `end`,
  adds `carried` across a retry, and its held form reads from `since`. A run's time counts while it runs, retries or waits for an approval, and
  is frozen while it has failed, is canceled or has passed. **Under reduced motion a running time counts whole minutes** (cimip-gaps-3 T1):
  "<1 min" (said "less than 1 minute", `PT0M`) until 60 s, then "4 min" (`PT4M`), "1 hr 12 min" and "3 days" as before, the drawn figure, the
  spoken words and `dateTime` from one floored length, written once a minute and never between; at `end` it is exact again ("47 min 30 s"),
  in every mode, and the hold still wins. `carried` is added before the floor. A rail at the minutes scale takes the same grain. An app's
  `format` and `spoken` are given the floored length and the grain (`"minute"`; otherwise the true length and `"exact"`), so a one-argument
  formatter writes the floored figure in its own form and cannot keep ticking; with an app's `format` the seat also holds its minute forms
  while reduced motion is on. The server writes the exact figure; the client reads the setting before paint, so no exact figure is painted
  after hydration and the change lands once. `Countdown`, `Clock` and `DateAge` do not change.
- **`RunAnnouncer`.** One a run: a visually hidden `role="log"`, polite, additions only, each event its own appended element, said once and in
  order; a repeated `id` is quiet and events present at mount are not said. An app sends the run's start, a failure with its reason, a retry
  when it starts, an approval needed or given by someone else, a cancel and who made it, and the run's end with its outcome and time; never a
  timer, a spinner's frame, a log line, a stage that passed, a roll, the hold or the reader's own press. Never `role="alert"`, and no toast for
  the same result.
- **Modes.** Reduced motion: nothing moves, grows or travels; the mark's crossfade stays; the queued mark is still at full; a rail's fill, a
  detail and a roll land at once; an arriving step fades over 100ms; the badge's faces only fade; a running timer counts whole minutes and is
  exact again at its end; an idle mark is still in every mode. The hold: the ring and braille
  stand still, the queued mark is still at full, every change of state lands at once, and a stage's own running time hides (see "A page can
  hold every loop"). A demonstration asks the hold when it would start and does not start under it; a run the reader starts runs whatever the
  hold. More contrast: no tail, every stepped-back line at the first step and a failed one full `status-danger`, and the window's top edge is a plain cut. Forced colours: marks and
  words are `currentColor`, nothing steps back, the queued mark is still and connectors are real borders, and the top edge is a plain cut. Print: as the hold, with the tail
  open.

### The trace

**Status.** Decided by the council (Neon and Opus drafted, Astra checked, Fable decided; `.review/council/agent-trace/decision.md`); the owner tried both
drafts (DECISIONS 482). PR 1 built the rows (`TraceList`, `TraceStep`, `TraceThought`, `TraceDiff`, the kind glyphs; #210, the owner's thumbs up, DECISIONS
501); PR 2 built the turn's head (`Trace`), what opens by itself, the reader's rules, kept-mounted lists, focus, the `Terminal` context and an arriving row's
fade (#220, DECISIONS 505); PR 3 builds a trace in a chat bubble. PR 3's implementation hasn't been reviewed.

An agent's turn, as a list of sentence rows on `DisclosureRow`'s grid and the run family's marks, words, timer and announcer: no second status system. A
small family of its own, not a mode of `RunTimeline` (two scroll models, two detail rules and a nesting rule behind one prop). Classes begin
`basalt-trace-`. `TraceList` is the steps, an `ol` named by `label`: inside the turn it is drawn for you, inside a step it is a sub-task's steps, and on its
own it is a flat record with no head (a run's record on a review page). `TraceStep` is one row in one of four forms: a fold, a link, an overlay opener or
plain. `TraceThought` is reasoning in a step's detail; `TraceDiff` is "+18 −4" with its counts said in words. `ActivityList` and `RunTimeline` stay as they
are; nothing migrates.

- **The row.** `[mark seat 16] space-2 [sentence] [meta: result, then time] space-2 [end seat 16]`, one shared row shell for all four forms, so they cannot
  drift. The mark seat is `size-icon-sm`, one line tall, `aria-hidden`, never changing size. The sentence is `text-sm` at 400, `code` in it Geist Mono at
  the row's size with no box. A fold's sentence is one line cut with an ellipsis while closed and wraps open; a link, overlay or plain row always wraps,
  since it cannot be opened. The meta is the result in tertiary at `text-xs`, tabular, sans, then `RunTimer` in its own `Reserve` seat `space-3` after it,
  no dot; times form one column across the turn and its nested steps; a result too long for its room wraps inside the row and never leaves its surface.
  The end seat is on every row: the core chevron (a fold, right to down by the morph), the core right arrow (a link in the same tab, mirrored right to
  left), the core `external` glyph with the hidden words (`target="_blank"`, DECISIONS 95), Phosphor Bold `ArrowsOutSimple` (an overlay opener: Basalt's
  "opens a viewer" cue), or nothing (plain); the cue takes the row's ink and sits centred in the seat, and only a fold's chevron mirrors right to left on
  its own (the same-tab arrow turns itself; the new-tab and overlay arrows never mirror). 28 tall with a fine pointer, 44 on touch and under 720; rows stand with no gap, divider, wash, rim or fill.
  Hover lifts the sentence to primary and the meta to secondary, on interactive rows only. A visually hidden ", " stands between the sentence, the result
  and the time, so the row is heard with its pauses.
- **The four forms.** A fold is a button with `aria-expanded` and `aria-controls` (`DisclosureRow`). A link is an `a` checked with `safeHref`; one it refuses
  is a plain row (no `a`, no arrow, no tab stop) and development warns; `rel` gains `noopener noreferrer` for a new tab. An overlay opener is a button
  with `aria-haspopup="dialog"`, and `onPress` hands the app the row for its `Sheet`'s or `Dialog`'s `finalFocus`. A plain row is not a tab stop and its
  words select. A step is one form: a link or overlay row with children warns and draws no detail.
- **The detail.** Indented to the sentence (24) at every width. Output or a thought keeps `DisclosureRow`'s padding (`space-1` above, `space-3` below); a
  detail holding a `TraceList` has `space-1-5` above and below, read from the rendered list, so the first and last row's ring is whole. Depth is indent
  only: two levels below the turn at most (the turn, a step, a sub-task's step), any step opening to its output, and no guide line; a third nested list
  warns in development. A thought is secondary at `text-sm`, paragraphs `space-2` apart, at most `size-prose-width`, with no caret while it streams. A
  failure's reason is a secondary paragraph above the output, never danger ink.
- **The nine states.** The word, when drawn, comes before the sentence and ends in a colon ("Failed: Query the error rate", "Retrying, 2 of 3: Querying
  the error rate"); one utterance, `{word}: {sentence}, {result}, {time}`. Not started: `CircleDashed`, the word and sentence tertiary at 400. Queued:
  the breathing circle, the word primary at 500, the sentence primary. Running: the ring, said, the sentence primary. Retrying: the ring, the word drawn.
  Passed: the kind glyph in secondary (the check with no kind), its hidden prefix and spoken name reading "Done" (the trace's own word, DECISIONS 494; `STAGE_WORDS.success` stays "Passed" for the rest of the run family), the sentence secondary. Warning: the triangle in `status-warning`, the word primary at
  500. Failed: `XCircle` in `status-danger`, the word in `status-danger` at 500. Skipped and canceled: their marks, the word and sentence tertiary. An app's
  `word` is always drawn, in its state's ink. The ring fades straight to the kind glyph: the kind is a face in `StageMark`'s own stack, crossfading over
  `duration-fast` on `ease-out`, kept under reduced motion, at once under the hold. `StageMark`'s own props take no passed face.
- **The head.** `Trace` is one agent turn: a head row on the same shell that folds the turn's steps, which start on the head's line (the turn's detail is
  not indented). Its mark is always `StageMark` (a turn that passed shows the outline check once); it is the one place every state's word is drawn, and its
  ink is the step table's. Its lines: Not started, Queued, Working, Retrying, "Worked for 19 s", "Finished with a warning in 19 s", "Failed after 19 s"
  ("Failed" in `status-danger` at 500), Skipped, "Canceled after 19 s"; with no times an ended line is the words alone. The time comes from `formatRunTime`:
  tenths under a second ("0.4 s"), whole seconds cut to a minute (its whole form, which the rail draws), then "12 min 34 s", in a `time` with the ISO
  duration, `carried` added first. A queued, running or retrying head's time is `RunTimer` in the row's end, and a running one reads "Started 2:41 PM" under
  the hold, in a seat that holds that form from the first frame. With the app's `word` the head is the word alone, in its state's ink and weight, then the
  result, then the time in the timer's seat (ticking while unfinished, frozen once ended, and with no `end` an ended turn shows none), said once; with
  the app's `head`, Basalt says the state's word before it, hidden: `word`, else "Done" for a turn that passed (the trace's own word, DECISIONS 494 and
  503), else `STAGE_WORDS[state]`. The turn is its own inline-size container, so the head takes the narrow form under 340 too. A head's count is the
  turn's direct rows (every kind; a step retried is one step), and the announcer's end event uses the same number.
- **Running, with no shimmer.** The ring, the sentence in primary and a ticking `RunTimer`, nothing else: a sweep across words is not a loop the motion
  rules list, cannot promise 4.5:1 on every frame, and would be a second running signal. Text that streams grows at its end with no caret. A row that
  arrives after its list's first frame fades in over `duration-base` on `ease-out`, opacity only, as a `RunTimeline` step does (100ms under reduced
  motion, at once under the hold); it never grows in by height, and a row present when the list mounts does not fade.
- **Streaming.** The turn opens while queued, running or retrying and folds when it ends success (a turn that ends failed, warning or canceled stays open);
  a step whose direct child is a `TraceThought` or a `TraceList` opens while it runs or retries and closes when it ends success; output is closed by
  default, opens once when it fails or warns, stays open through the retry and closes when the retry passes (`autoOpen`: `running`, `failure` or `never`; an
  app that wraps the thought or list in its own component says it, and so does a tool whose output arrives live). A retried failure is one row. The reader
  wins: a part opens or closes by itself only while untouched. A press on its own row, or on any row inside it (a fold, a link, an overlay opener), makes it
  and every part that holds it the reader's for good, and find-in-page opening it counts as a press. When a close would land while focus is inside the
  detail, or any selected range touches the detail (it starts in it, ends in it or runs across it, dragged either way), the part stays open and becomes the
  reader's. While the reader is not at the end of what scrolls the trace (the nearest ancestor that scrolls and has a scroll range, else the window, its
  geometry read at that moment) a close waits; so does an opening, unless the part's row is wholly below what the port shows, and so does a row that
  arrives wanting to be open (a running thought, a failure) above the reader: its row and mark arrive at once, its detail on their return. Both land when
  they return to the end (by a scroll, a jump, or a change of size that ends the range), and the state and the reader's choice are read again then: a
  failure whose retry has since passed does not open. The mark, the
  drawn word, the result and the announcer never wait. Controlled (`open`), Basalt never moves a part and still calls `onOpenChange(next, "run")` when the
  run would, under the same rules (a controlled row that arrives wanting to be open hears it too); `defaultOpen` is the app's starting choice, and the run
  never moves it. A panel holding a `TraceList` (the turn's, a
  sub-task's) stays mounted while closed (`hidden="until-found"`, from the first time a list in it mounts, through the app's own wrapper too), so every
  nested row keeps the reader's choice through a parent's fold and find-in-page reaches a folded turn; one holding output or a thought is unmounted, so a
  closed `CodeBlock` never loads a grammar. Under the hold a part the run moves lands at once, its panel and its chevron (no morph), whether Basalt or a
  controlling app applies it. The trace has no scroller of its own; the thread's port
  follows the end while the reader is there and shows `JumpToLatest` when they leave. Steps are appended at the end; the mark, end and timer seats are
  there from a row's first frame.
- **Focus.** Tab moves row to row; Enter and Space fold; a plain row is not a tab stop; no roving arrows. Focus moves only when a part goes from open to
  closed with focus inside its detail, and then to its own row; with the rules above that is only an app's controlled close. A press on an overlay opener
  touches the turn, so the turn does not fold behind the sheet it opened, and Base UI returns focus to the row on Esc; `onPress` hands the app the row
  for the overlay's `finalFocus`, and an app that closes the turn itself passes the head.
- **One announcer.** One `RunAnnouncer` for the thread's agent, mounted with the thread, never one per trace: the start, a failure with its reason, a retry
  when it starts, an approval needed, a cancel and who made it, and the end with its outcome and time; never a step that passed, a thought, a timer, a fold
  or the answer's text. The trace is never a live region, and a `Terminal` inside a `Trace` or a `TraceList` is never a `log` (a context the trace sets and
  `Terminal` reads; it changes the role only, no pixel).
- **Narrow.** The turn, and a root list with no turn around it, is its own inline-size container. From 340 (`size-breakpoint-container-sm`) a row is one line. Under 340 the result and time go
  under the sentence, start-aligned on its edge, a middle dot between them; the end seat stays on the first line. Heights there are minimums: on touch a
  stacked row is `space-1` above and below, so one sentence line and one facts line are exactly 44; with a fine pointer 46; more lines grow the row. A
  trace in a `StreamMessage` at 390 is about 290 wide, so it is the narrow form. A stream steps at 480 (`size-breakpoint-container`), where the clock leads
  the facts line (see A stream of events).
- **Output** keeps its own component's rule: a `CodeBlock` in a trace is `wrap`; a `Terminal` scrolls a long line inside its own window. Neither is restyled.
- **Modes.** Tokens only; no new token and no new contrast pair. More contrast: tertiary steps to secondary, so not started, skipped and canceled rows share
  ended rows' ink and their marks and words part them. Forced colours: marks are `currentColor`, words keep their weight and take their row's ink, `CanvasText`
  (the danger ink drops; the word and `XCircle` stay) or `LinkText` in a link row (its end arrow too); nothing steps back; the queued mark is still. Reduced motion: the ring fades; the
  seat's crossfade stays; folds land at once; an arrival fades over 100ms. The hold: the ring and queued mark stand still, every change of state and every
  self-open or self-close lands at once, a step's running time hides with its seat kept, and the head reads "Started 2:41 PM". A demonstration does not
  start under the hold; a run the reader starts runs. Print: as the hold; what is open prints open.
- **Where it sits.** A `StreamMessage`, above the answer, `space-2` apart; a page, as a flat `TraceList`; a side column or pane; or a `Message` bubble.
  The HTML skill draws none.
- **In a bubble** (PR 3): theirs only, in a `MessageBlock`, above the answer, the two `space-2` apart as a bubble's blocks are. A trace is an inline-size
  container, whose own width is 0, so a bubble that holds one takes its full measure (its track's `--_max`) from the trace's first frame, before any step,
  and keeps that width as steps, the fold and the answer arrive. At 390 the trace there is about 240 wide in a port that spans the screen (210 in round 119's framed room): the narrow form. Its rows read Basalt's public inks
  on their fill: the `MessageBlock` draws nothing in theirs, on the neutral fill and under every tint, and their fill is a whisper at a fixed lightness, on
  which every ink a trace draws holds its floor across the whole tint sweep (tertiary 4.97:1 at worst, "Failed" in `status-danger` 5.95:1, the warning
  triangle 3.82:1; under the selected wash tertiary is drawn as secondary, danger 5.09:1 and the triangle 3.27:1 at worst; the tokens' tests sweep it).
  Selected text in a trace takes the bubble's own band and ink, never a row's (the rows' ink is a private name of their own). The reader's rules read the
  thread's port as any scroller: `useFollowEnd` keeps a reader who is at the end there as the trace grows and folds, a close above the end waits and lands
  when they return (Jump to latest included), and a step is never counted as a new message. Never in the reader's own bubble: development warns there, and
  for a trace in a bubble outside a `MessageBlock`.
- **A stream of events.** Decided by the council (Opus drafted, Fable decided; `.review/council/event-trace/decision.md`); the owner picked the shape
  (DECISIONS 507); the implementation hasn't been reviewed. A root `TraceList` with no turn is any stream of events (an incident's timeline, a deploy, a
  webhook or CI feed). `time="clock"` puts when each event happened in the time seat, to the minute in the locale's hour ("2:04 PM"; `time="stamp"`, to
  the second and 24-hour), in the list's `locale` and `timeZone`, one reserved column down the stream and its nested rows. A row with no state
  (`state="none"`, the default in a stream) is a fact: its kind glyph in the seat, no word drawn or said, its sentence secondary. So a row with a kind
  glyph and no drawn word has happened: a passed step ("Done:", said) or a fact (nothing said). A stateful event draws its mark, word and colon as a step
  does, and its length is a fact before the clock. A stream is one line from 480 of its own width, where a row with a length beside its clock lets its
  facts take `space-12` more than half the row; under it the facts go under the sentence, across the end seat's column, the clock first, then the result,
  then the length, a middle dot between, on one line that never breaks between facts (a long result wraps inside itself; no dot leads or trails, and under
  the hold a hidden length takes its dot with it). There a clock and a finished length take their own widths and a running length keeps its seat, so a tick
  moves nothing. The newest-first feed loads on demand, the first time a newest-first stream mounts; until it arrives every row is drawn. Days are `EventLogRule`s the app places in the root list. `order="newest"` is
  EventLog's feed: a new row, root or nested, shows at once only while the reader is at the head and not engaged, and otherwise waits behind "3 new
  events"; the reader's rules read the head as the end. A long stream is windowed by the app ("Earlier events", on the older side), and the list holds
  its place when rows are put above the reader. One `RunAnnouncer` a stream. No kind set ships: the kinds are the app's glyphs.

## Loading in the page's own shape

**Status.** Decided by Opus and approved by the owner (DECISIONS 247, 248, 249b and 258: the shape of what it stands for, known words kept and icons hidden,
the ring as the page-level wait, what is known shown at once, a last copy shown on a return visit, a page that fills in by parts, and the reload rule). The
implementation is reviewed by Astra. React's alone: the HTML skill has no loading shape (a follow-up batch, with the walk and the comparison in its script).

**A view's loading state is the view itself** (`LoadingShape`): the same components, drawn with stand-in data, painted as bones measured from the drawing,
never hand-sized. A line of words is one rounded bar per line (`radius-sm`), as long as its words, 0.75 of the text's size and centred on the line; runs
on one line are one bar. A control with a fill or a border is one bone in its own box and radius; one with neither (a ghost button, a tab, a link) is its
words. A painted mark (an avatar's disc, a status dot) is a bone in its box; an icon of 24px or less is hidden and its seat kept. Structure is drawn as it
is (a panel's fill and rim, a divider, a field's frame, a table's header band); a state is not (a chosen tab's underline, the navigation's pill). Known
words stay words (`KEEP`: a table's column heads, the names of tabs, and what an app marks `data-bone="keep"`). Bones use `surface-placeholder` and
breathe together on Skeleton's 2s pulse, one animation for the region.

**What is known shows at once, field by field** (`prefill`). The region is drawn twice, from `fillIn(known, standIns(variant))` with two different fillings
of what is unknown: variant 0 on the page and variant 1 in an unseen twin at the same width. A word, mark or control that comes out the same in both, in
its words, its painted box and its drawing (fill, edge, ink, transform, and a painted pseudo-element), depends only on what is known and keeps its ink; whatever differs is a bone, and an element whose own attributes differ is a bone
with all it holds. A value drawn by CSS (a meter's fill, a status dot) that differs is one bone in its box. A line is never part ink, part bone. `shape` is the form for a region where nothing is known.

**The stand-in contract.** An app's stand-ins (`standIn(seed, length, variant)` for words) take values from a different set in each variant (other words,
another status, the other role, a different hour), so no guess can match in both however the view sorts; they keep the same rows and branches, except
where a branch is itself unknown (it is then a bone as a whole, the safe failure); a list's variant 1 has one more row, so every count differs; and nothing
is assumed about content (who said what, and when, is a bone until it arrives). The unseen variant's words are half again as long and a dozen letters more,
so what sits under text of unknown length is at another place and is a bone. Rows: the count the list had last time (`rememberCount` keeps the count and
nothing else, where the app says: a `CountStore` it passes, scoped to whoever the list belongs to; with none, only for the page's life in a browser and not at all on a server), else what fits the window, never more than
a page. **Known-empty is not unknown:** `fillIn` merges plain records only (an array, a `Date` and every atomic value are taken as given), a field left out or `undefined` is unknown and
stood in, and a field set to `null` is known to be empty and is drawn empty; a known value of another kind than its stand-in keeps the stand-in.

**The six rules** (DECISIONS 249b):

1. **No stand-in words, anywhere.** No app name in place of a page's title, no reference in place of a title, no "Loading…". What isn't known keeps its seat
   empty or is a bone; a known word shows only if its text and its place are final.
2. **A status word for a wait waits too.** "Connecting" waits a second, as a bone waits 300ms.
3. **A reload paints once if its data is quick.** `holdFirstPaint` holds a client-rendered app's first paint (by opacity, so its shapes are measured while held) until nothing is loading, at most 250ms from the
   navigation; after that the page shows with its bones drawn together, never its structure and then bones a moment later.
4. **A move never blanks.** The next page's code is preloaded (how and when is the app's router's choice); if it isn't here yet the page on screen stays until it is (the router's gate, never a lazy
   fallback in its place), the router calls `markPageStart`, and the new page answers at once with what is known and fills in once. `PageWait` (nothing for
   300ms, then the 20px ring where the page's first line goes, its label said once, never a box) is for a reload whose page code is late. **A tab switch is
   a move of its own panel:** the panel left goes at once and the new panel is in its place from the switch's first frame, its known words (a description)
   in that paint and what it doesn't know yet as bones in their seats; a region in the panel counts its 300ms from the switch. A switch is not a new page and
   calls no `markPageStart`. The panel's 8px slide and fade stay: they are motion by transform, and move no layout.
5. **A page keeps one structure, loading and loaded.** A part that has landed stays in its region; CSS that reaches into a region with a child combinator
   reaches its twin too.
6. **What changes after the page has settled is the page living** (presence, a running agent, a last copy refreshed), and is not loading.

**Timing.** Waiting (the structure and what is known, no bones) → shown → content. Bones appear 300ms after the page's start (`showAfter`: the navigation,
or the last `markPageStart`; a region drawn more than a second after its page began, or after a press or key since it began, such as a tab switched to or a sheet the reader opens, counts from itself), and once shown
stay at least 400ms (`minShown`). The content takes the shape's place at once and the last bones fade out over it: an exit, 0.75 of `duration-base` on
`ease-in`, opacity only. Content never goes back to bones. Under reduced motion and `data-loops="held"` the bones stand still at full strength.

**Phases** (`useStaged`). Each region is its own `LoadingShape`, loading until every part it reads has arrived. Until 250ms from the page's start parts land
only all at once, so a fast page fills in once; after it a part waits 120ms for any other arriving with it; once all are here they land at once. A region
never lands above one still loading whose height it can't know (top-down), so landing only fills in and never pushes. At most three phases after the known
paint, in reading order.

**A last copy** (`refreshing`). A return visit shows the last copy at once (how long the app's data layer keeps it, and that it forgets it at sign-out, are the app's
integration choices; Basalt keeps no data); it
stays content and the region carries `data-refreshing`. `useRefreshing` is true only once a refresh has taken more than a second, and `Refreshing` is the mark:
braille and "Updating" in tertiary ink, in a seat kept whether it shows or not; on a phone the ring alone, the word visually hidden as plain text. It is not
a live region. There is no "last updated" stamp.

**Accessibility.** The region is `aria-busy` while its shape is up; the shape is `aria-hidden` and `inert` (nothing in it can be focused or pressed), known
words included, because a stand-in word read aloud would be wrong. "Loading" (the region's `label`) is said once for the page by one polite status line made
on first need, by the first region to show bones; nothing is said per phase, when the page completes, or for a load under 300ms. In forced colours the
unknown drawing is hidden by `visibility` (a transparent fill comes back in `CanvasText`), what is known is drawn as itself, and each bone is Skeleton's 1px
`ButtonBorder` edge in its place; the space is held. A `PageWait` and the shapes of the page it hands over to share the one announcement.

**Engineering.** `useInShape()` is 0 outside a shape, 1 in a drawn shape (a part that writes does nothing there) and 2 in the twin (a part that draws
outside itself, a portal, draws nothing); a shape renders parts, not effects. `data-bone="keep"` draws an element as it is, `"none"` skips it, `"box"` makes it
one bone in its box, painted or not. Bones are cut to the boxes that clip them; a shape measures again on a scroll inside it, and on a scroll of
the page only when it holds a sticky or fixed part. `Bones` is the painting alone, for a place a region can't wrap. Bones are measured in the browser: a server-rendered shape is its structure with no
bones until hydration. A prefilled region is drawn twice while it loads (the twin is laid out, never painted). Stand-ins that break the contract show a guess
as if it were known, which Basalt can't detect.

## What the HTML skill does not draw

`Calendar` and `DateField` (blocks H1) are React's alone until the skill's two modules ship, each tracked and published apart and only once its whole job
works in a page composed offline: `calendar` (the grid) after React merges, then `date-field` (the picker). Until `date-field` ships the skill's `forms`
keeps native date and time pickers; time pickers stay native after it.

The log slots, the status bar, the command block, the event log, the source stamp, the inline-label rows, the filter toolbar, the notice bar, the listbox, the open list, the drawer and `Reflow` are React's alone: the HTML skill has no module for them (DECISIONS 167, Q8). So are `Pagination` and `ListBand` (DECISIONS 222: the skill has no pagination module and none is added). The skill's modules draw the rest (DECISIONS 230, the owner approved the caps): `select` has `data-numeric` (the width of its widest option, measured once fonts are ready; cap 9,000), `filter` has a toolbar trigger that holds its widest value (cap 17,450), and the form dialog is a module of its own, `dialog-form` (`data-form`: the 480 box, the held head and foot, the scrolling body, full screen under 720, the top held as it opens and first focus by the input that opened it; cap 2,200), so the plain and alert dialog keep `dialog`'s 5,150. React's alone: `FormGrid` and the rest of the form gaps (DECISIONS 242: the form grid, a segmented control's `fullWidth`, `required`, `invalid` and its tab stop on the chosen value, a `Switch` description, `TextButton` keeping focus and underlining a `Reserve`), the held top's re-measure on a window resize, and the scrim closing a form only while nothing has been entered (the skill's scrim closes it), a list's `scroller`, and an explainer on a header that does not sort. React's alone too: `LoadingShape` and its parts (DECISIONS 258; the skill's loading shape is a follow-up batch). React's alone too: `Composer`, `Mention` and `MentionPicker` (cimip-gaps-2, B3; see [Writing to someone](#writing-to-someone-the-composer-the-mention-and-the-picker)). So are the conversation stream's parts (`Stream` and its entries, `StreamQuote`, the arrived mark, `DisclosureRow`, `ActivityList` and `Presence`; round 56, a follow-up batch). So is the messenger (chat round, PR 1): `Messenger`, `Message`, `MessageBlock`, `MessageFile`, `MessageImage`, `useFollowEnd` and `JumpToLatest`; the skill has no chat module (`BACKLOG`, its own round). React's alone as well: `NotificationList` (the center's page form), a group's reveal track (the skill's group opens at once), and the search over a server (`SearchField`, `SearchPassages`, `SearchPassage`, `markMatches`); the skill's `notifications` module draws the pending ring and groups (cimip-gaps-2, B7). The app shell's gaps (cimip-gaps-2, B4) are in the skill: `data-capped` on `.app-shell` (the `app-shell` module, cap 4,300 from 3,250, the skip link on the brand's start edge included), `.app-heading` and `.app-facts` under the title, the primary kept under 720, `data-size="sm"` on a `.nav` (the `nav` module, cap 5,350 from 4,800), and the `pane` module (`.pane-layout`, cap 1,700), whose script makes an overflowing pane a tab stop, including when its content arrives or grows after the page. React's alone too: the parts of [Lists and facts](#lists-and-facts) (`PanelList`, `SelectableList`, `DescriptionList narrow`, `CodeBlock wrap` and `Select toolbar`); a later batch may bring them to the skill. The form dialog body's stack is in the skill's `dialog-form` since spacing round 1. The stages and runs (DECISIONS 316) are in the skill as states, not machinery: the `runs` module draws the seven marks (`.run-mark`), a stage list and a rail (`.run-stages`, `.run-rail`, `.run-stage`) and a timeline's full rows (`.run-steps`, `.run-step`), and `terminal` takes `data-stages` (a replay that is never a `log`), stage lines and no scrollbar on a replay's window. React's alone: the counter, a ticking `RunTimer`, `StageBadge`'s swap (the skill's `status` badge is swapped at once), `RunAnnouncer`, the held room and the focus rules. Whether the skill gets the links and the charts is not decided. React's alone too (micro-details m3): `usePageAutoFocus`, `useUnsavedChanges` and the early-text handoffs; the skill has `data-autofocus`, `data-submit-key`, `Basalt.waitForm` and the number field's text form. React's alone too: `pressedShortcut` and `isComposingKey` as exports (the skill's palette and command list run the same matcher inside them, and its core has the composition and platform tests). React's alone too (cimip-gaps-3 t6): the match marks in a command row (the skill's palette has no app matcher) and `SingleKeysMenuItem` (the skill has no single-key shortcuts). The skill does draw the palette's and the command list's foot, count, empty block (a `<template data-empty>`) and a row that cannot run, the loop hold as a menu's checkbox row, `.menu-text`, a code block's `data-line-numbers` and its sideways line, and `rich-text`. From cimip-gaps-3 T2 the skill's `stats` draws a stat that links, a value not observed and a hint, `runs` the warning state and the static `.run-place`, `terminal` the warning stage line, and `sparkline` the side scale, `times` and `marks`; React's alone: the share bar's new forms, `StaleNote`, the stage disclosure, `Heatmap` (an interactive heatmap in the skill is its own batch), the newest-first event log and `CountNames`. React's alone too (DECISIONS 463): a text area's grip, Basalt's glyph over the browser's handle; the skill's `textarea.input` keeps the browser's own handle and takes the bounds (`forms` copies its `rows`, and `data-max-rows`, else 16, is the cap). React's alone too (blocks H3): `useFileQueue`, `FileDrop` and `FileRows`; the skill's `files` module waits in `BACKLOG.md` until a composed page proves a pick, a drop, a refusal, Remove and Retry with focus, a reset and a submit of exactly the listed files. React's alone too (cimip-gaps-3 t4): `FormPreview`, `Reserve block`, the filter toolbar's fold and the stepper's gate; the skill draws the field's one seat (`.field-message`) and the file field in `forms` (cap 10,300 from 3,550; 10,349 since cimip-gaps-3 t8, for the search placeholder's ellipsis), the segment's dot and scrolling track (`segment`, cap 8,500 from 5,500), the chip count (`option-chips`, cap 7,850 from 6,900) and the result line's held width and spoken form (`filter`, cap 18,150 from 17,700), and the tab row's undrawn scrollbar, `space-6` reveal and clip at the column's edge (`tabs`, cap 5,400 from 4,600).

The HTML skill audit (owner, 29 Nov 2026) adds the parts that only make sense in a running app: the notification centre (`NotificationCentre`), toasts, `Basalt.wait` and `waitForm` (a press or form that waits on a promise; a static `aria-busy` stays), the in-page command list (`CommandList`), the shop search dialog (`SearchResults`), table row selection (the checkbox column and select-all), option chips (`OptionChips`), choice cards, the number field with steppers (`NumberField`; a bare `type="number"` input stays), and two site parts never used in a page, `AppTile` and `CaptionedColumns`. The rule: a component gets a skill module only when a static page (a report, explanation, mockup, dashboard or small offline tool) needs it; what needs an app's state, a server, a stream or a session is React's alone. Sentences elsewhere in this document that describe these parts in the skill record what it drew before the audit.

The skill runs no glyph morph (DECISIONS 468; a morph engine for the skill is backlog, for when a static page needs it). Where React morphs, the skill
crossfades over `duration-fast`: copy and terminal copy (the glyph and the check in one seat), the filter chips' plus and check, and the site header's menu
and close (two buttons). The sort arrow's turn and the disclosure chevrons' turns are CSS and the same as React's: `duration-slow` on `ease-out`, at once under
reduced motion; the prose disclosure turns its one chevron. The notifications module has left the skill (the audit above), so it has no group chevron.

cimip-gaps-3 T3 adds to this list: `PanelRow`'s `wrap`, `actions` and static form, `DisclosureList`, the `FilterToolbar` sort and its `sortLabel`, `ListBand`'s one-page
form, `onePage` and the held foot, and the notification centre's loading shape (the skill's centre shows no count and no empty words until the first `setEntries`).
The skill draws the rest of T3: `data-wrap` cells and the call's air (`still-table`, `table`), `tr[data-linked]` (`table`), the prose disclosure (`disclosure`,
`data-prose`), the centre's `direct` mark, counts, `wrap`, reasons and `empty` words (`notifications`), the tab bar's `data-dot-kind="direct"` (`tab-bar`), and cut text
read whole: `data-lines` in core (the clamp, and its lift inside a control without hover) and the new `peek` module in the skill's index (the still table's plate moved
into it; `still-table` needs it; `data-peek="off"` cuts and opens nothing).

m7 (the address and history): the skill's tabs follow a fragment that names a panel or something inside one (on load, scrolled to at once only on a new navigation; at a
same-page link's click, before the browser goes to the target, which it then reaches by its own means; and on Back and Forward, without scrolling), and mirror the chosen
panel into the fragment by replace with `data-tabs-hash`. A reader's change of tab dispatches `tabchange` (`detail: { value, tab, panel }`); `Basalt.selectTab` selects with
no event, focus move, scroll or write; `Basalt.setFilter` puts a filter's values back with no `filterchange`. The skill draws no router, and no module writes a query: a page
that keeps its filters or panels in the address has one writer, its own script, by replace.

## Logs, status and forms

Scrollback blocks, an event log, a log in fixed slots, the status bar, the source stamp, description-list forms, inline-label rows, route focus, single-key
shortcuts and time parts (DECISIONS 162: the council voted, four members, 3 of 4 deciding, on the owner's handoff, from his approved site prototypes; the
implementation hasn't been reviewed by the panel). Candidates D14a, D14b, D15, X10 and X11; X3 is `Reserve`, already built.

- **A log line's fields** (V1, V2; `LogFields`, `LogLine`, `Terminal`'s `fields`). The fields that say what happened are primary ink at 400 and the rest secondary at
  400. Nothing steps back with age, with one exception: in a `Terminal` given `keep`, a stage line older than the
  newest `keep` stage lines, and the output under it (never a command), is `text-tertiary` (a failed one `status-danger` at `opacity-recede-danger`). That is one
  step and it is 4.5:1 on every surface; a transcript never goes below it, because it has no open form to switch to. A refused field stays primary and its own word ("denied") says it: no colour. A refused command's status word is
  primary at 500 beside `exit N`. A line may be a node; copy still takes the plain text.
- **The command block** (`CommandBlock`; R1 to R3): a sticky head, opaque in the page colour, over the output. The core chevron, the command at 500 in primary ink, then
  the status, `exit N` and the time in tertiary; 16 on 24; 20 above and 16 below the head; 28 between the command and its meta; a hairline between blocks and `space-16`
  under each. The prompt is the app's.
- **A log in fixed slots** (`LogSlots`, `LogSummary`): the last three lines in three slots, 13 on 20, `space-1` of padding, no frame, title row or copy button. Each slot stands
  on `Reserve`, holding the room of the widest line the caller lists. The newest line fades in over `duration-base` (opacity only; at once under reduced motion).
- **The event log** (`EventLog`, `EventLine`, `EventLogRule`, `EventTime`, `EventText`, and `ListboxOption`'s `leading`; V3, V4, R5). For one-line events that each go
  somewhere; a stream with payloads, states or nesting is a `TraceList time="clock"` (the which-to-use table beside `ActivityList`), and its newest-first feed is
  this one, shared. Lines are links or buttons with one tab stop,
  or plain lines (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed): an `EventLine` with neither `href` nor `onClick` is a `div` with no tab stop, no hover wash and no pointer, which the arrows, Home and End
  skip (a log of plain lines is a list, with no roving stop); its `object` or `detail` may hold a `Link`, its own tab stop. On touch a line that acts is 44px, a
  plain line its own height. **Newest first** (`order="newest"`, (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed)): the app passes its lines newest first, each with a stable `key`, in DOM order (never a CSS
  reversal). An arrival (a key not in the last render, above the first line that was; a day rule is not a line) shows at once only while the reader is at the head and not engaged: the head
  in view, focus, the pointer and a selection outside the log's root (the element that holds the release dock and the list), no `data-loops="held"`, no scroll.
  It fades in over `duration-base` and the lines under it move down by transform over `duration-slow` on `ease-out` (past 48, at once; reduced motion, at once
  with a 100ms fade). Otherwise it waits out of the DOM: nothing on screen moves or remounts, focus stays where it was, and the hold makes every arrival wait (the
  feed's pause, WCAG 2.2.2). The release control is Back to top's look and dock, the "go to the newest" control its rule names: a secondary `sm` Button with the core
  `arrow-up` and `newLabel`'s words ("3 new events"), in a zero-height sticky dock at the log's head, fading over `duration-fast`, taking no room; a view with it
  leaves `BackToTop` out. A press lands the lines at once, brings the head into view and focuses the first new line (a plain line takes `tabindex="-1"`, no ring).
  A wait ends with its last cause, never mid-scroll. One polite hidden line says the count 400ms after a burst's last arrival and then not for 10 seconds
  (`announce={false}` silences it); the list is never a live region. `unread`, a fold and a "Live" badge are the app's. The
  ring is the control ring at +2 outside each line, the list keeps `space-1-5` from its edge, the hover wash is full bleed, and focus adds no wash. A new line is
  a 6px dot in a seat every line keeps, with primary ink and a hidden "New: ": no weight change, no colour flash. Each time column is as wide as the widest stamp it can show,
  measured in the line's own font and following what the column holds (the session log, to the second and 24-hour: "00:00:00"; the activity list, a day and a clock in the locale's hour:
  "Mmm 00 00:00 PM" in `en-US`).
- **The source stamp** (`SourceStamp`; V5, V6, R8): four 8px shapes as drawn (filled, half-filled, hollow, a cross) and Basalt's braille for "asking", all in one 8 by 10 seat, with a word
  always; the "just landed" flash is dropped. Source first, time to the second and 24-hour, no middle dot ("github 18:52:07"); `Stat` is unchanged. V5 had no majority, so option (a) stands.
  Its `time`'s `datetime` is the instant in UTC ("2026-11-24T21:55:17.000Z"), the drawn clock the zone's; `timeZoneName` writes the zone's name inside the
  `time`, after a no-break space ("github 18:52:07 CST"), so it is in the stamp's accessible name.
  **Waiting and unreachable** (`SourceStateWords`): words only, both sentences in one `Reserve` cell, the failure said once through `StatusLine`, "Ask again" a `TextButton`.
- **The connection bar** (`ConnectionBar`, cimip-gaps-3 T5): a band stuck under the header that says the app's connection is not up; nothing is
  drawn while it is up. In `AppShell` it is `banner`; without a shell it goes directly after the page's bar (`contained` puts its row on the page
  row). It sticks under the bar, writes `--basalt-banner-height` while drawn, and **takes room in the flow**: the page moves by its height once when
  it comes and once when it goes, and nothing animates height (it fades in over `duration-base` and out at 0.75, the same under reduced motion).
  Level 1, a divider under it, no blur, no coloured edge; at least 40 (44 on touch and under 720); a 16px mark, the state's word at 13/18 and 500,
  then `since` and `detail` in secondary, a ghost `sm` action at the end. "Reconnecting" (braille) waits 1000ms after a connection that was up
  (DECISIONS 249b, rule 2), so an outage under a second draws and says nothing; "Offline" (`Warning`) and "Disconnected" (`XCircle`, danger ink,
  said assertively) are drawn at once; back up while drawn, "Back online" (`CheckCircle`) for 5000ms, held while the pointer or focus is on it.
  Any newer status cancels every pending timer. The bar is the one owner of what is said, each drawn state once. Basalt ships no sentence about
  unsent work. In the flow in a short window; not drawn in print. Status: decided by the council decider under DECISIONS 385 (a handoff; cimip-gaps-3 T5); the implementation not yet reviewed.
- **The status bar** (`StatusBar`; V7, R6, R7). A 44px foot from 720, fixed under it (56 plus the safe area). A message the app has also logged goes after 5000ms; any other stays until
  replaced or cleared with Esc. An error carries XCircle in a 16px seat and danger ink and is said through an assertive region that is in the page before the text. The slot reserves its
  line. **A page has one foot**: the status bar and a phone tab bar do not share it; a product that needs both is a later vote.
  **A cut message is read whole on a plate lifted clear of the bar (DECISIONS 168 and 170, from 720).** The bar keeps its one truncated line and its 44px. The plate is level 3 (the rim,
  `shadow-overlay`, radius 8), the slot's width, its foot `space-2` above the bar's top border, in the page above the bar and over none of its controls; an error's XCircle sits before its first
  line, in the danger ink. It opens on hover after the tooltip's wait or at once on focus, closes on Esc (the first Esc closes the plate and the second clears the message), stays while the
  pointer is on it or focus stays, fades and never scales, and is `aria-hidden`. The message is a focus stop only while it is cut (`role="note"`, named by its words, its ring the control ring at
  +2, which gives way to the plate's); the visible words are hidden from assistive technology as before, and once the live regions have said the words they let go of them, so a screen reader meets
  them in one place. Under 720 the message is the band above the bar, wrapped, so nothing is cut and nothing opens.
- **Description-list forms** (V8, V9, R9 to R11): the list as it ships (160px label, 40px rows, dividers between rows only; the page's record keeps its own rule round it). `form="stacked"`
  is a title (18/26 at 600) over its text (16/24 secondary, 2px under), 20px between entries, no divider. `form="three"` is term, thing, detail. `DescriptionColumns` lays whole lists out in
  columns of at least 480px. The facts' column gap is 32 (the prototype's 4ch is about 34).
- **Inline-label rows** (`InlineFields`, `InlineField`; V10, R12): V10 had no majority, so option (a) stands. A label in `size-field-label-inline` (80), then a bare field; each row's bottom line is
  `border-field` (equal to `border-input` outside more contrast, so a field's boundary steps with the others); on focus a real 2px outline at −2 inset round the row; at least 44 tall, a textarea grows its row; 16px on touch.
- **The shortcut hint** (`ActionShortcut`; V11): a worded action (a form's "Save") stays primary with `aria-keyshortcuts="Meta+Enter"`; the two chips stand beside it as a hint, hidden on touch until a hardware key. An icon-only control carries its key in its tooltip instead (Keyboard keys); the composer's Send is one.
- **Single-key shortcuts** (`useShortcuts`, `useSingleKeys`, `SingleKeysSwitch`, `ShortcutList`; V12): an app-level hook that ignores keys with a modifier, keys typed in a field, anything inside
  `[data-own-keys]` and a key pressed inside a dialog, sheet, popover, the command menu, a menu or a listbox (an app's own `role="dialog"` too; a toast is not one; back on the page the keys run), plus a "Single-key shortcuts" Switch in the help dialog (default on, stored lazily as `basalt-keys`; off takes every key, `?` included), or in a menu its row, `SingleKeysMenuItem` (a `MenuCheckboxItem`, "Single-key shortcuts", checked while on, one line, on the same store; never a `Switch` in a menu; cimip-gaps-3 t6). The help dialog also has a visible opener that is not a single key.
- **Route focus** (`useRouteFocus`; X10, m7): the key is the page, not the address. A change of query on one page (a filter, a page number, a sort, a mirrored tab) and a
  record opened over the page in a sheet or a dialog keep the key, so nothing moves for them and focus stays on the control the reader used (WCAG 3.2.2). On a change of key
  the hook calls `pageChanged()` and sets `document.title` however the page was reached (`navigation`: `"push"`, the default, `"replace"` or `"pop"`; a replace with a new key is
  a new page, as a push is). A push or a replace scrolls to the element the address's fragment names when it is there (a malformed escape names none), else to the top, at once
  in every mode (never the page's `scroll-behavior: smooth`), unless `scroll={false}` (a stream that opens at its end). **A pop** (Back or Forward) never scrolls, whatever
  `scroll` says, and takes focus only when nothing has it once any popup has gone: focus the app gave back (the row the reader came from) stays. Focus still on the page
  that left counts as nothing: left on its landing place (an `AppHeader` title outlives the page it named), or on an element no longer in the page's content (removed,
  hidden, inert or `aria-hidden`); the pop lands on the new page's place. Focus the app moves during the change is kept, even onto that title. Basalt never sets
  `history.scrollRestoration`: the browser restores a document on Back, Forward and reload, and a router that takes that over owns all of it. No scroll after a page change is
  animated, in any mode. A push or a replace focuses the page's title with no ring (`AppHeader`'s `h1` takes `tabIndex={-1}` and `titleRef`); a change that came from a control's own value leaves focus on the control
  (WCAG 3.2.2). Route focus wins: a popup that is closing (the command menu a page was chosen in) is waited for, and the focus it hands back does not take the reader off the new page
  (held two frames, only when a popup was open as the page changed, so a page's own focus stands). A title that arrives with the page's data is landed on when it arrives, unless the reader
  has pressed a key or the pointer, or the page has changed again (no deadline), and `document.title` follows the title the page gives once it has it.
  `useScrollRestore` puts back what the browser cannot (a pane the app mounts again on Back, a window whose rows arrive after the browser's own restore): a position belongs to
  a history entry (the router's own entry key, never the page key or the address) and a scroller (`id`), and lives in memory only, 200 at most. Every entry it has shown has
  a position, zero included, written once the scroller is there and kept current by the scroller's scroll; a replace carries the position to the new entry. Only a pop
  restores, at once, on the first commit where `ready` is true and the scroller is there; `null` or an empty ref is a scroller that is not there yet (a `PaneLayout` pane on
  its first commit, or under 920 where it follows the page), which the hook waits for and never swaps for the window. A restore still waiting ends when the entry changes
  again, on unmount, when `enabled` turns false, and at the reader's wheel, touch, press or key.
  `useFocusNet` (opt-in, once in the shell) lands focus on the same place when the focused control is removed and focus falls to nothing with no dialog open. A control that
  lets go of focus just before it goes is still removed: one removed in its blur's task or the next, and one in a popup over the page (a dialog, sheet or menu that
  `isOverlayOpen` counts, never an in-flow listbox or menu) that blurred it with no press of the pointer as it began to close (WebKit's Escape in a dialog),
  until a press on the page. The announcement is `StatusLine`.
- **Time parts** (`formatStamp`, `formatClock`, `formatDay`, `formatCountdown`, `formatAge`, `Clock`, `Countdown`, `DateAge`; V13, V14; DECISIONS 207): a clock a person reads (`Clock`, `formatClock`, a `Stat`'s time, a day and a clock) follows the locale, so
  12-hour in `en-US` ("6:42 PM", "Nov 7, 8:02 AM"), with a numeric hour; a stamp to the second (`formatStamp`, the session log, `SourceStamp`, `CommandBlock`'s time) is a log's and stays 24-hour ("18:42:07"). Every
  formatter and part that writes a time takes `locale`, default `en-US`, so a server's render and the browser's agree on the hour; `dateTime` attributes stay ISO. A countdown is a length of time, not a clock. A relative age is written only beside its absolute date, never alone and never in a
  `Stat`'s source line. A countdown ticks by the second and a clock by the minute on one shared timer; `data-loops="held"` freezes both and releasing writes the current value; no live region; reduced motion does not stop them.
  (cimip-gaps-3 T2, DECISIONS 385; the implementation hasn't been reviewed): `DateAge precision="minute"` writes the time of day first through `formatStatTime` ("7:06 PM · 19 minutes ago", "Nov 24, 7:06 PM · 1 day ago", the year
  only when it differs; `short` "7:06 PM · 19m") and, with no `now`, ticks by the minute and holds under the hold; the day form is as before. `Countdown form="words"`
  is `formatUntil`: "in under 1 min", "in 12 min", "in 2 hr 15 min", "in 1 day", rounded down (the words never promise more time than there is; never "in 0 min"),
  `null` once passed (the part shows `done`, "Now"); its `datetime` is the real time left to the second ("PT12M41S"). The words change within a second of each
  boundary and the part draws again only when they change; `format` writes another language, `widest` holds a column's width. **`StaleNote`** says what a block
  of text predates: one wrapping line on the page (no fill, rim or level), `SourceStamp`'s stale mark (`currentColor`, `aria-hidden`) centred on the first line,
  `space-1-5`, the app's whole sentence at `text-sm` 400 secondary (Basalt ships no template; a moment in it is the app's `DateAge precision="minute"`), and one quiet
  `TextButton` `space-2` after it, on its own line when it does not fit. A `p` (a `div` with the action); not a live region, a `Badge` or a `Callout`; no margin
  of its own (put `space-2` between it and the block it qualifies); shown in print; `CanvasText` in forced colours.
- **Filter toolbar** (`FilterToolbar`): the kind select (phone only), the filter, `FilterResult` and the sort with the word "Sort" beside it (`aria-hidden`, and in the select's `aria-label`).

## Writing to someone: the composer, the mention and the picker

Found by an app's message stream (cimip-gaps-2, batch B3; the no-council path, DECISIONS 226 and 265: decided and built by Opus, the code reviewed by Astra and the pixels checked by
the lead; the owner sees the pictures before merge). Every part serves any app where people write to each other: a support inbox, a build's comments, a team chat, a shared document.

- **The composer is one field in one frame** (take A′, the a2 council's item 5; the owner: "the message text box has a box inside a box"). The frame is the field:
  `surface-raised`, a 1px `border-field` edge through the field hooks (a palette's resting, hover and active edges), radius 8, `space-3` inside, the text and the row
  under it `space-2-5` apart. The text inside is transparent with no edge, no padding and no ring in any state (hover, focus, disabled, forced colours): the frame
  draws the 2px ring at +2 while the text has focus, over its edge, which stays (every focused field is its edge plus the ring), and each action keeps its own
  ring. **Its height is its lines:** `rows` and `maxRows` lines exactly, the frame's padding outside them. **Disabled:** the frame is `surface-sunken` with
  `text-disabled` and Basalt's own boundary, never a palette's edge, as a disabled `Input`. In forced colours the frame is a real `ButtonText` border (`GrayText`
  disabled), its hairline taken from the padding. A press on the frame's own padding puts the caret in the text. The frame is a grid of rows, so a row above
  the text (an app's attachments) sits in the same frame, never in a second box. It says its own room (`--basalt-edge-room`, its `space-3`), so its first ghost
  action hangs into it. Growth, sending, mentions, the status and the action sizes are as below, in a card's form too (it resets the card form).
- **The composer** (`Composer`). The field is Basalt's `Textarea` with an accessible name (`label`) and no visible label; the placeholder says where the message goes too. Under it a row:
  the app's own actions at its start (ghost `sm` buttons: attach, a format toggle) and Send, always the row's last, at its end. **Send is a square primary `IconButton`**
  with the core arrow up at 16, named by `sendLabel` ("Send"; the owner's pick, 29 Nov, Build C; up never mirrors). **The row keeps its sizes:** Send at md (32,
  radius 6) on a pointer and 44 with radius 8 on touch, the app's actions as written (the owner chose md over the row at 44 on every pointer, DECISIONS 465). The status is in that row, after the app's actions: `text-xs` in tertiary ink, one line, cut with an ellipsis (the live region holds
  the whole text), a live region that is always mounted and polite while the field has focus (`statusLive`: `"focus"` by default, `"always"` or `"off"`), so "is typing" reaches the
  person writing and not one reading round it: who is typing (`typingStatus`: "Ana is typing", "Ana and Ben are typing", "Ana, Ben, and Cy are typing", "4 people
  are typing") or anything the app says there. When its words do not fit beside the actions it takes a row of its own under them, and Send stays on the first row. With no status no line
  is held. The first of the app's actions, when ghost, takes `edge="start"`: its glyph is on the text's start line, hung into the frame's padding. The field starts at `rows` lines (default 2, the textarea's own least) and grows with its text a line at a time
  to `maxRows` (default 8), then scrolls; it has no resize handle, since its height is its text's. Where the browser cannot size a field to its content (`field-sizing`), it is measured, within
  the same bounds.
- **Sending.** Enter sends and Shift+Enter is a new line (the soft keyboard's key says Send), or with `sendKey="Mod+Enter"` Enter is a new line and the platform's modifier with Enter sends.
  **The key is in Send's tooltip, in both modes** ("Send" with "Enter", or "Send ⌘↵" and "Send Ctrl Enter"), on hover and on keyboard focus, never chips beside Send; Send carries it as
  `aria-keyshortcuts` at all times. The tooltip loads on demand once a composer has mounted (the rail's tooltip module), so the composer's own import does not carry it. A key never sends, and never picks a name, while an input method is composing (`isComposing`, or the key code 229 some engines send instead). The key presses Send, so a key and a press are one send and the button's own wait
  (`waitForAnswer`) guards both: a second Enter while a message is out sends nothing. On success the field is cleared, unless its text changed while the send was out; a refusal (a
  rejection, or `false`) keeps the words. A press on Send keeps focus, and a phone's keyboard, in the field; after a keyboard press on Send, focus goes back to the field.
- **The tray** (`Composer`'s `queue`, a `useFileQueue`; the chat round's decision, 2.7, and B9 after the final positions): the files a message will carry, drawn
  inside the frame above the text (the frame's `space-2-5` to it), one wrapping list on one floor (bottom-aligned), its items `space-3` apart both ways, so
  Remove's disc and ring (10px past a tile) cross nothing. **An image is a tile:** `size-thumb` (64) square, border-box, radius 8, the rim (an image's frame
  is the object), the image covering. Ready (attached or sent), the tile is a button that opens the app's viewer (`onPreview`, given the image's object URL
  and its own size, read from the image, never a fixed one, and the tile for focus to return to). Waiting or sending, the image is dimmed under a `Spinner`
  at 16. **Failed, the whole tile is the Retry button**, named "Retry {name}: Not sent", the same dim with XCircle and "Retry" (text-xs, 500) on a
  `surface-top` chip, and the 45% danger hairline over the frame's fill: no red wash. **Any other file is a chip:** 32 tall, radius 6, the hairline (a chip
  is not a panel), the kind glyph at 16, the name at `text-xs` 500 cut with an ellipsis, its size and kind in secondary and the state's word, then a ghost
  `xs` Retry when it failed (the clockwise arrow, Basalt's one Retry glyph, with "Retry" in its tooltip) and a ghost `xs` Remove (with "Remove" in its tooltip); failed, the danger hairline and "Not sent" in `status-danger`. Where the facts do not fit beside the name (a narrow tray, a phone's 44px actions), they take a second line under it, so the name is never cut to a letter and the state's word is never cut. The state words are the queue's
  (`FileRows`': "Waiting", "Sending", "Sent", "Not sent"). **Remove on a tile** is a 20px disc (`size-icon-md`) at its top end corner, `space-1-5` outside
  it on both sides, `surface-top` with the hairline, the core close at 16; its ring is the disc's, and its hit box is 24 on a fine pointer. **At touch
  size** (a coarse pointer, or a window under 720) the disc is drawn where it is and its 44 by 44 box lies along the row: 24px past the tile's end edge and
  20 inside it, 6 above its top edge and 38 below it, so each tile keeps a band 44 wide and 64 tall at its start side for Preview or Retry. The column gap
  is then `space-6` (the box ends where the next item begins), the row gap stays `space-3` and a row keeps `space-6` after its last item; the chip is 44
  tall with radius 8 and its Retry and Remove are 44 by 44 inside it. Mirrored right to left. Focus after Remove goes to the next item's Remove, else the
  previous one's, else the composer's first action (its text when it has none); after Retry, to that item's Remove. The composer holds the queue's input
  (hidden; one surface a queue): the app's attach action opens it (`fileInputRef`), and files pasted into the text or dropped on the frame join through the
  queue's own checks, refusals and line. The tray's IconButtons and glyphs are a chunk the composer loads only when it has a queue.
- **Send with a file.** Send is enabled with text, or with at least one file in the queue that has not failed; `onSend` is given the text and those files.
  The queue is the app's, so the app clears it when its send is done.
- **The context** (`ComposerContext`, `Composer`'s `context`; B6): what the text is for while it is not a new message, an edit or a reply, as one band on
  one line across the frame's top with a divider under it, 36 tall (44 on touch), the frame's 12 from it to the text: a glyph at 16 (the core `edit` while
  editing), the title at `text-xs` 500 in secondary ("Editing message"), the time in tertiary in a `bdi`, and Cancel (ghost `xs`) with an Esc chip
  (`data-shortcut`) at the end. No excerpt when editing (the text already holds the words); one cut line of the other person's words for a reply. Not a box:
  no fill, no rim, no plate. Esc in the text cancels as Cancel does (a mention picker's own Esc is taken first, and a dialog round the composer stays
  open), and focus goes back to the text. The band's title and time describe the text. The app keeps the draft and its files when an edit opens, and a
  message's status comes only from its own result.
- **A mention** (`Mention`) is the trigger and the name, "@Ana Ruiz", at 500 in primary ink: a glyph and a weight mark it, never a colour, and it wraps with its text. The trigger is a prop
  ("#billing"). A mention that calls on the reader (`you`) also sits on its level's plate (`--basalt-plate`), radius 4, 2px each side of its own (given back by a margin, the plate ate half the space before it), drawn on
  every line it wraps to; in forced colours it is `Mark` with `MarkText`, and in print the plate is dropped.
- **The mention picker** (`MentionPicker`; `Composer`'s `mentions` renders it for the composer's field, and the app imports it, so a composer without names never carries it) is Combobox's popup and rows, reused: the popup's level (its opener's plus one), rim, `shadow-overlay`, radius 12,
  one-line and two-line rows (40 and 58), group labels ("People", "Teams", "Roles", the app's words), the plate, its glide and the lift. `Listbox` is a list in the page that holds its own
  focus, so it is not the picker. Focus stays in the field, which carries `aria-autocomplete="list"` and `aria-haspopup="listbox"`, and while the picker is open `aria-controls` and
  `aria-activedescendant` to the active row (whose `aria-selected` is true). A trigger at the start of the text, or after a space or an opening bracket, opens it; one inside a word (an address)
  does not. ↑ and ↓ move the plate, passing over a row that cannot be picked; Enter or Tab writes the trigger, the name and a space (the browser's own undo takes it back); a press on a row picks
  it; Esc closes it until another trigger is typed, and a dialog round the field stays open. A name may hold a space while something matches it; once nothing does, the picker closes, so a
  sentence is never held, and a query that matches nothing opens nothing (the app still hears it, `onQueryChange`, to look names up). The default match is each word typed starting a word of
  the label or the description. It sits 6px under the trigger's line, or above it when there is more room there, inside what can be seen, 8px from its edges, at every width: the room is the visual viewport's where there is one, so a phone's keyboard (which shrinks it and not WebKit's `innerHeight`) counts. It never writes into a field that is read-only or disabled (it does not open there, and checks again as it writes), nor into a mention the field no longer holds: a value the app set while it was open closes it, and an Enter or Tab meant for its rows then writes and sends nothing. The field's own `aria-controls`, `aria-activedescendant`, `aria-autocomplete` and `aria-haspopup` are kept and put back when it closes or lets go. Rows are cut and never
  wrap, as every popup row is (whether a described row may wrap is open). It enters and leaves as a popup does.
- **The plate is public.** The lit row's plate as one opaque colour per level is the tokens `plate-0` to `plate-3` (the selected wash composited over the level, or in dark over the next
  level; a test holds each to that recipe), in both themes and in Swift, and `--basalt-plate`, which follows the level a part sits in (`data-level`; the page and a nested theme root start
  at `plate-0`). An app's own list draws its active row with it as Basalt's do (and gives that row a forced-colours form of its own, `Highlight` with `HighlightText`, since a fill is dropped there); Basalt's chosen card and chosen peek read it, painting the pixel the private recipe did; a pressed toggle reads it under the selected wash (take A′, PR 1).
- **No space step above `space-32`.** The 160 an app asked for was a label column, which `size-description-label` names. A space step is a gap; past 64 the scale holds only the section gaps
  (96 and 128, `size-section-gap-md` and `size-section-gap`), and a larger gap than those has no role.
- **The HTML skill** draws none of these: they are React's alone. A page the skill writes is read, not written into, so a composer and a picker have no use there; a quoted mention is words.

## Primitives

Components build on Base UI (the default base in shadcn/ui since July 2026, from the team
behind Radix), with shadcn/ui's variable names mapped onto Basalt's in `dist/css/shadcn.css`.

Forms retain native labels, grouped legends and validation. **A field's label is as wide as its words** (with its "Required" or "Optional"), never the row: a press on the words focuses the control, a press on the empty space beside them does nothing (DECISIONS 233). **A required field says so:** "Required" directly after the label
(not at the far end of its row), in `text-tertiary` at `text-xs` and 400, hidden from assistive technology (the input's own
`required` says it, so it is not said twice). "Optional" shows the same way, only where an author marks a field optional; a field
marked neither shows nothing, so existing fields do not all grow a word. Never an asterisk, a colour or a glyph alone. On the smoked
header the word lifts to secondary, as every tertiary caption does. **Status:** decided by the council (DECISIONS 138) and approved by
the owner (DECISIONS 139); the implementation has not been reviewed. Select is for a short known
list; Combobox searches a single known choice. NumberField enters an exact value in one bordered control sized to its content, steppers inside; Slider
adjusts a scalar or range, with distinct names for range thumbs. Confirmations use
AlertDialog with safe initial focus. Sheets use the dialog contract in a scrolling side, bottom or top panel, including safe-area padding and motion preferences.

TimeChart draws a series over time (see [Charts](#charts)), ChartGroup stacks charts on one gutter, and Prose sets a text column's measure (see [Layout](#layout)).
Stage and PairedArt put full-bleed art under a clear site header (a stage may also close a page), and FramedArt frames a picture in the flow (see [Art](#art)). CaptionedColumns, AppTile and PeriodStepper are in [Parts of DECISIONS 162](#parts-of-decisions-162).

Text and Heading consume the shared type scale; structural heading level is independent
of visual size. A part's level prop changes no size. `EmptyState`'s title is `text-base` at 500 (`titleSize` `md` or `lg` for a page-level one). Breadcrumbs mark the current location (DECISIONS 497: `text-base`, `space-1-5` apart, the separator the core chevron at 16 in tertiary and
`aria-hidden`, a link lifting its ink on hover with no underline; past `maxItems` the middle folds into a ghost `xs` IconButton with the `more` glyph that opens a Menu of
the folded places, loaded on demand), Pagination renders a bounded page
window, and Link retains native navigation, underlined in the input-boundary colour (3:1) that brightens to the text on hover, and draws the new-tab arrow when it opens one. Avatar, Separator and EmptyState provide
neutral composition without replacing meaningful words with imagery.

Forced-colours mode uses real borders and system colour keywords for boundaries, focus
and selection. The web tests inspect these structural cues in addition to the themed
contrast checks. Automated checks cover supported states; they are not a substitute for
assistive-technology review in a consuming product.

The SwiftPM `BasaltUI` product implements a core native layer over `BasaltTokens`, including
native entry controls and reusable button/toggle/progress styles. Desktop keeps the token
size scale; iOS and visionOS controls use a 44-point target floor. macOS appearance renders
are verified; runtime checks on other Apple platforms remain app integration work.

## Browser support

The floor, decided by the owner (DECISIONS 140, "browsers are fine"): **Chrome 123, Safari 17.5 and Firefox 121** for the React package and
the tokens (the stylesheets they ship). The HTML skill's floor is Chrome 123, Safari 17.5 and **Firefox 125**, because its menu,
tooltip, combobox, command palette, theme menu, column explainer, cut-text plates (`peek` and `peek-rows`) and `popover` module call
the Popover API (`showPopover`, `hidePopover`, `:popover-open`) or find their popup by it with no feature test; below those versions they throw instead
of opening. Browsers older than the floor are not supported.

The version that sets each number, as the built CSS uses the feature:

| Number | Feature that sets it |
|---|---|
| Chrome 123 | `light-dark()`, which the stylesheet uses for its theme-dependent colours (a few plates also carry an `@supports not` fallback) |
| Safari 17.5 | `light-dark()` and `text-wrap: balance` |
| Firefox 121 | `:has()` (choice cards, the headroom header and field states) |

Other features the CSS relies on sit below those numbers: `oklch()` and `color-mix()` (Chrome 111, Safari 16.2, Firefox 113), `@layer`
(99, 15.4, 97), container queries (106, 16.0, 110), range media queries, `subgrid`, the `lh` unit and the viewport units `dvh` and `svh`.
`packages/react/test/browser-floor.test.mjs` reads the built CSS and fails when it uses a feature a browser of the floor gained later.

Three uses above the floor are known and listed in that test with their reasons: `scrollbar-gutter` (Safari before 18.2 has overlay
scrollbars, which take no room), `text-wrap: pretty` (a hint; the browser wraps as it always did) and the `round()` function in the plain
badge's dot margin (Chrome 123 and 124 drop that one declaration, so the dot sits in its seat to the half pixel and not on whole pixels).

The same test reads the HTML skill's stylesheet parts (`.agent/skills/basalt-html/parts`) against the skill's floor. It lists the same
`scrollbar-gutter`, `prefers-reduced-transparency` and `text-wrap: pretty` uses and two more that are the skill's alone: `@starting-style`
and `transition-behavior: allow-discrete` (Firefox 129), which the dialog, the sheet, the popover and the select's list use for their
opening and closing motion. Below Firefox 129 those four open and close with no animation, and still open and close.

**Reduced transparency.** "Falls back to opaque `surface-page` under reduced transparency" holds in the browsers that evaluate
`prefers-reduced-transparency`: Chromium from 118. Safari and Firefox do not evaluate it (Firefox only behind a flag), so there the sticky header
stays smoked with the setting on. It is a comfort and not a legibility matter: text on the bar holds 4.5:1 over any backdrop. The audit (A5-16a)
read this from compatibility data and did not check it in Safari with the setting on. Where a browser evaluates `prefers-contrast` and not reduced
transparency, more contrast gives the opaque bar; it claims no more than that.

## How these were decided

Geometry and placement was decided by the council in a heavy round (DECISIONS 511: Grok scouted, Sol measured, Neon and Opus drafted, Astra checked,
Fable decided), revised on Neon's and Astra's final objections (512), and approved by the owner with his three answers, capped, side by side and closed
(513, 514). Its implementation has not been reviewed.

The conversation stream (messages, notes, quotes, the entry you came to, the disclosure row, the activity list and presence) was decided and built by Opus on the
no-council path (DECISIONS 226 and 265), with no council vote; its implementation is reviewed by Astra, and the owner sees round 56's pictures before merge.

The composer's tray and its context (the chat round's PR 2) were decided by the council (Neon and Opus drafted, Astra checked, Fable decided, then revised
after the final positions) and port the prototype the owner approved (DECISIONS 442, 443, 446, 451); B6 and B9 change that look and wait for his eye. Their
implementation has not been reviewed.

Loading in the page's own shape (`LoadingShape` and its parts) was decided by Opus and approved by the owner (DECISIONS 247, 248, 249b and 258), with no
council vote; its implementation is reviewed by Astra.

Two design reviewers proposed the original foundations independently and converged on the
initial rounds. Rounds 5–7 and the syntax palette were built without them and reviewed
afterwards: the panel's changes (a four-hue syntax set replacing copied GitHub Primer values,
neutral operators, square side sheets, a grouped NumberField and others) are applied, and the
owner's review is still to come. Vercel's and Linear's values were measured from their live CSS (Vercel's dashboard
and Geist pages; Linear's public site and login screen), not recalled, and used only as
reference: none of their CSS, icons or assets is in this repository.

Motion and primitives (PR #12, #13) were built without the panel and reviewed afterwards; the
surface rules (levels, the rim, the nesting guard, kbd chips, the pressed
primary colour) and the motion rulings were reviewed by the panel in three rounds. The owner has not
approved either yet.

The sliding pill, the hover glide in popups and the focus rule for a focusable row were decided by the council in a
four-member vote and approved by the owner on 9 Nov 2026. Their implementation has not been reviewed by the panel.

The site header, the narrow menu, the app shell and the phone tab bar were decided by the council in a three-member round (DECISIONS
96, scores 8.5, 8.5 and 8; the sidebar's 256px, the links' 44px hit area, the one shared glide, the 18/26 title and the tab bar's
circle and inset focus were each 2 to 1). Their implementation has not been reviewed by the panel.

The clear bar over art, the stage, paired art, framed art and the art tokens were decided by the council in a three-member vote (decision
104: opus, sol and grok, 2 of 3 deciding, with Muse out until 16 Nov 2026; the fade into smoked was 2 to 1, sol wanting every change at
once, and print 2 to 1, grok wanting a site bar hidden). Their implementation has not been reviewed by the panel.

Navigation (the sidebar and the rail, with their glide) was decided by the council and the owner in decisions 42, 45, 48,
49, 55, 69 and 70 (the drawing is `.review/council/menus-final/`, section 1). Its implementation has not been reviewed by the
panel.

The still table and the multi-select filter were decided by the council in a four-member vote and settled by the owner on
9 Nov 2026 (decisions 71 and 82 to 84): the fixed layout and reserved seat, the whole header cell as the sort control, the
chips and their switch to a checklist at seven values, Clear held in place, and the divider at a scrolled pinned edge.
Their implementation has not been reviewed by the panel.

The flat table, the closing block, the art tones for drawn lines, captioned columns, the app tile and the period stepper were decided by the council in a four-member
vote (DECISIONS 162: opus, muse, sol and grok, 3 of 4 deciding; votes 1 and 3 were each 3 to 1, and the rest 4 to 0). Their implementation has not been
reviewed.

The site icons, the social link, the long form and status dots in forced colours were decided by the council in a three-member vote
(DECISIONS 106 and 107: opus, sol and grok, with Muse out until 16 Nov 2026). The implementation hasn't been reviewed.

The in-page command list, list plus preview and its push, two-line rows, the chips' Clear, the checklist's search band and the
notification centre's glide were decided by the council in a three-member vote (DECISIONS 103: opus, sol and grok, 2 of 3
deciding; Muse out). Their implementation has not been reviewed.
Display states (the new-tab cue on links and Buttons, row headers, "Not observed", the scroll hint, the choice card, the
pressed toggle, the pending ring and two badges) were decided by the council in a three-member round the owner ordered
(DECISIONS 95; two of three deciding). The implementation has not been reviewed.

Display type, the lead, the page row, the section rhythm, the columns and the fallback face were decided by the council in a three-member
vote (DECISIONS 137: opus, sol and grok, 2 of 3 deciding; the scale and the sections' gap were each 2 to 1) and approved by the owner
(DECISIONS 139). Their implementation has not been reviewed by the panel.

The press scale and the smoked header were decided by the owner (7 Nov 2026) after two council rounds
between the design reviewers; the owner's decisions are in this page's Motion and Chrome sections. Their
implementation has not been reviewed by the panel. The owner removed the press scale on 29 Nov 2026 (DECISIONS 456: "feels too much like
a shift"), specified by a light council round (Astra checked, Opus decided); the smoked header stands. The owner removed the dropdown openers' press
on 29 Nov 2026 (DECISIONS 467, 472, 474: "twitchy"), specified by a light council round (Astra checked, Opus decided).

The description list, the meter, the stat's source line, the terminal transcript and CodeBlock's prompt were decided by the
council in a three-member vote the owner ordered (decisions 93 and 94: opus, sol and grok, 2 of 3 deciding) and handed over
for building. Their implementation has not been reviewed by the panel.

Callouts, toasts and the notification centre were decided by the council in a four-member vote (items 82 and 83: a 45%
status rim and no tint, 4 to 0; the marks, running in place, the timeout rule, assertive danger, the stack, the 40px swipe
and the centre) and by the owner, who set the toast's surface at level 1 and asked for the centre as a component. Their
implementation has not been reviewed by the panel.

The menus redesign (the depth floor and modal reset, the plate and lift on every popup row, the 36 and 40 rows, the
bar's removal everywhere, selected table rows, vertical tabs and the segmented pill, the forced-colours fix) was
decided by the council in four rounds (their votes are in `.review/council/menus-r2/`, the drawing in
`.review/council/menus-final/`) and approved by the owner on 9 Nov 2026 as drawn, with a menu from a table row at level 2.
