// The pair table (cimip-gaps-3 T10, DECISIONS 422, section 4): every assertion of test/contrast.test.mjs and test/accents.test.mjs that is a floor, an
// order or a step, as rows, once. Two runners read it: contrast.test.mjs runs it on Basalt's own colours, and verifyPalette (palettes.mjs) runs it on a
// palette's effective colours, so a palette is proved on every pair a reader paints. An assertion that pins a number or names an alias stays a test.
//
// A stack is a list of layers, top first, each a token name (read in the row's mode), `name@0.72` (that colour at an alpha; `@amount` is
// opacity-amount), `white` or `black`, `pill` (the chosen segment's fill), or `hook:<path>` (a value the palette's definition sets). A pair is
// { on: a name for its background, fg: stack, bg: stack }; the foreground is drawn over the background.
//
// A row: { id, from (the test it comes from), kind, modes, ... }
//   floor  pairs(theme) → pairs; each ratio ≥ floor. `alt` on a pair: either it or its alt passes.
//   step   steps(theme) → [{ on, num: pair, den: pair }]; ratio(num) / ratio(den) ≥ floor. The numerator's ink is the stronger.
//   order  seqs(theme) → [{ on, pairs: [pair, …] }]; each pair's ratio strictly above the one before it.
//   equal  equals(theme) → [{ on, a: stack, b: stack }]; the same colour as painted (8-bit sRGB).
// modes: "rest" and "more" (prefers-contrast: more). when(ctx): the row applies (a palette's hook rows). gate: "palette" rows gate a named palette
// and are only reported on Basalt's own base. advisory: an accent class's rows (a failure only when the caller names the class or verifies Basalt's own).
//
// Nothing here runs at import beyond defining constants and functions.

const THEMES = ["light", "dark"];
const REST = ["rest"];
const BOTH = ["rest", "more"];

// ---- Grounds ----

/** The role surfaces and the wells that follow the level rule in dark. */
export const SURFACES = ["surface-page", "surface-raised", "surface-overlay", "surface-top", "surface-sunken", "surface-sunken-strong", "surface-well-2", "surface-well-3"];
export const LEVELS = ["surface-0", "surface-1", "surface-2", "surface-3"];
const WASHES = ["state-hover", "state-selected"];
const ROW_SURFACES = [...LEVELS, "surface-sunken", "surface-sunken-strong"];
const WELLS = ["surface-sunken", "surface-well-2", "surface-well-3"];
const STATUS = ["status-success", "status-warning", "status-danger"];
const HEAT = ["chart-heat-1", "chart-heat-2", "chart-heat-3", "chart-heat-4"];
const LIT = ["chart-lit-top", "chart-lit-mid", "chart-lit-base"];

/** @param {string[]} names @returns {[string, string[]][]} */
const g = (names) => names.map((n) => [n, [n]]);
const washed = (grounds, washes = WASHES) => grounds.flatMap(([n, s]) => washes.map((w) => [`${w} over ${n}`, [w, ...s]]));
const withWashes = (grounds) => grounds.flatMap(([n, s]) => [[n, s], ...WASHES.map((w) => [`${w} over ${n}`, [w, ...s]])]);
const PLATE_BASE = { 1: "surface-2", 2: "surface-3", 3: "surface-3" };
/** The menus round's plate at levels 1 to 3: the selected wash over the level, or in dark over the next level. */
const plateOf = (theme, level) => ["state-selected", theme === "dark" ? PLATE_BASE[level] : `surface-${level}`];
/** The solid plate at levels 0 to 3 (a pressed toggle, a choice card). */
const solidOf = (theme, level) => ["state-selected", theme === "dark" ? { 0: "surface-1", 1: "surface-2", 2: "surface-3", 3: "surface-3" }[level] : level === 0 ? "surface-page" : `surface-${level}`];
/** @type {[string, string[]][]} */
const chrome = [["the chrome over white", ["surface-chrome", "white"]], ["the chrome over black", ["surface-chrome", "black"]]];
/** @type {[string, string[]][]} */
const plates = g(["plate-0", "plate-1", "plate-2", "plate-3"]);
const raisedPress = (theme) => [theme === "dark" ? "neutral-100@0.09" : "neutral-0@0.07", "surface-raised"];

/** Pairs of `fg` on each ground. */
const on = (fg, grounds) => grounds.map(([n, s]) => ({ on: n, fg: typeof fg === "string" ? [fg] : fg, bg: s }));
const many = (fgs, grounds) => fgs.flatMap((fg) => on(fg, grounds));

let rows;

/** The rows, made at the first call. */
export function contrastRows() {
  if (rows) return rows;
  const floor = (id, from, value, modes, pairs, extra = {}) => ({ id, from, kind: "floor", floor: value, modes, pairs, ...extra });
  rows = [
    // ---- contrast.test.mjs, the first block ----
    floor("text-every-surface", "text meets 4.5:1 on every surface (1.4.3)", 4.5, REST, () => many(["text-primary", "text-secondary", "text-tertiary", "status-danger"], g(SURFACES))),
    floor("necessity-word", "the necessity word (tertiary) holds 4.5:1 on levels 0 to 3, and the cell plate and skip link's primary ink holds on level 3", 4.5, REST, () => [...on("text-tertiary", g(LEVELS)), ...on("text-primary", g(["surface-3"]))]),
    floor("syntax", "every syntax colour, including comments, meets 4.5:1 on every surface", 4.5, REST, () => many(["syntax-keyword", "syntax-string", "syntax-constant", "syntax-function", "syntax-comment"], g(SURFACES))),
    floor("boundaries-focus", "control boundaries and focus meet 3:1 on every surface (1.4.11, 2.4.7)", 3, REST, () => many(["border-input", "border-focus"], g(SURFACES))),
    floor("connection-bar-text", "the connection bar's and the time link's pairs (cimip-gaps-3 T5)", 4.5, REST, () => [...many(["status-danger", "text-secondary"], g(["surface-raised"])), ...on("text-tertiary", g(LEVELS))]),
    floor("connection-bar-marks", "the connection bar's and the time link's pairs (cimip-gaps-3 T5)", 3, REST, () => [...many(STATUS, g(["surface-raised"])), ...on("border-input", g(LEVELS))]),
    floor("status-dots", "status dots meet 3:1 as non-text marks (1.4.11)", 3, REST, () => many(STATUS, g(SURFACES))),
    floor("warning-washes", "the warning mark meets 3:1 on every surface and on the hover and selected washes over every surface", 3, REST, () => on("status-warning", [...g(SURFACES), ...washed(g(SURFACES))])),
    floor("warning-audit", "the two pairs the second audit measured (the warning mark on a selected row over sunken and over sunken-strong) are asserted by name", 3, REST, () => on("status-warning", washed(g(["surface-sunken", "surface-sunken-strong"]), ["state-selected"]))),
    floor("text-washes", "on hover and selected washes, secondary and primary text still meet 4.5:1", 4.5, REST, () => many(["text-primary", "text-secondary"], washed(g(SURFACES)))),
    floor("danger-washes", "danger text meets 4.5:1 on hover and selected washes over every surface", 4.5, REST, () => on("status-danger", washed(g(SURFACES)))),
    floor("action-text", "primary action text meets 4.5:1 on the primary action, at rest, hovered and pressed", 4.5, REST, () => on("action-primary-text", g(["action-primary", "action-primary-hover", "action-primary-press"]))),
    floor("chosen-label", "a chosen item's label meets 4.5:1 on its own fill, and a resting one on its, at every level", 4.5, REST, () => [
      ...on("text-primary", [["the pill", ["pill"]]]),
      ...on("text-secondary", [["the track", ["surface-sunken-strong"]]]),
      ...many(["text-primary", "text-secondary"], g(LEVELS)),
      ...on("text-primary", [["the current page's plate", ["surface-raised"]]]),
    ]),
    floor("amount", "a button's amount at opacity-amount meets 4.5:1 on primary (rest, hover, press), and as primary ink on every surface and wash (secondary, outline)", 4.5, REST, () => [
      ...on("action-primary-text@amount", g(["action-primary", "action-primary-hover", "action-primary-press"])),
      ...on("text-primary@amount", withWashes(g(SURFACES))),
    ]),
    floor("ghost-danger-full", "ghost and danger keep full ink on the amount: full secondary ink holds 4.5:1 on every surface", 4.5, REST, () => on("text-secondary", g(SURFACES))),
    floor("switch-edge", "the switch row's and option chip's edge holds 3:1 at rest and on hover (text-secondary)", 3, REST, () => many(["border-input", "text-secondary"], g(SURFACES))),
    floor("option-seat", "an option chip's filled seat (action-primary with the check in action-primary-text) meets 3:1 as a mark, on the selected wash over every level", 3, REST, () => [
      ...on("action-primary-text", g(["action-primary"])),
      ...on("action-primary", washed(g(LEVELS), ["state-selected"])),
    ]),
    {
      id: "page-darkest", from: "the page is the darkest layer in both themes (no flashbang)", kind: "order", modes: REST,
      seqs: () => ["surface-raised", "surface-overlay", "surface-top"].map((s) => ({ on: s, pairs: [{ fg: ["surface-page"], bg: ["black"] }, { fg: [s], bg: ["black"] }], orEqual: true })),
    },

    // ---- Surface levels, the rim, kbd chips ----
    floor("kbd-rows", "kbd text meets 4.5:1 on its chip over every level, sunken and sunken-strong, with no wash, hover and selected", 4.5, REST, () => g(ROW_SURFACES).flatMap(([n, s]) => [
      { on: `the kbd chip on ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] },
      ...WASHES.map((w) => ({ on: `the kbd chip over ${w} on ${n}`, fg: ["text-primary"], bg: ["surface-kbd", w, ...s] })),
    ])),
    floor("tertiary-promoted", "tertiary text is promoted to secondary on a wash, and secondary holds 4.5:1 there at every level", 4.5, REST, () => on("text-secondary", washed(g([...ROW_SURFACES, "surface-well-2", "surface-well-3"])))),
    {
      id: "promotion-lift", from: "tertiary text is promoted to secondary on a wash, and secondary holds 4.5:1 there at every level", kind: "step", floor: 1, strict: true, modes: REST,
      steps: () => washed(g([...ROW_SURFACES, "surface-well-2", "surface-well-3"])).map(([n, s]) => ({ on: n, num: { fg: ["text-secondary"], bg: s }, den: { fg: ["text-tertiary"], bg: s } })),
    },
    {
      id: "press-step", from: "a primary press is a visible step from the hover fill", kind: "floor", floor: 1.5, modes: REST,
      pairs: () => [{ on: "action-primary-hover", fg: ["action-primary-press"], bg: ["action-primary-hover"] }],
    },

    // ---- The menus round: the plate, the lift ----
    floor("plate-inks", "the plate is a step from its panel, ink holds 4.5:1 on panel and plate, and danger holds on both", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...many(["text-primary", "text-secondary", "status-danger"], [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]),
    ])),
    {
      id: "menu-lift", from: "the plate is a step from its panel ... the lift is under 1.29x", kind: "step", floor: 1.29, modes: REST,
      steps: (theme) => [1, 2, 3].map((level) => ({ on: `level ${level}`, num: { fg: ["text-primary"], bg: plateOf(theme, level) }, den: { fg: ["text-secondary"], bg: [`surface-${level}`] } })),
    },
    floor("group-hint", "a group label is tertiary on the panel, and a hint lifts to secondary on the plate", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...on("text-tertiary", [[`level ${level}`, [`surface-${level}`]]]),
      ...on("text-secondary", [[`the plate at level ${level}`, plateOf(theme, level)]]),
    ])),
    {
      id: "hint-lift", from: "a group label is tertiary on the panel, and a hint lifts to secondary on the plate", kind: "step", floor: 1, strict: true, modes: REST,
      steps: (theme) => [1, 2, 3].map((level) => ({ on: `the plate at level ${level}`, num: { fg: ["text-secondary"], bg: plateOf(theme, level) }, den: { fg: ["text-tertiary"], bg: plateOf(theme, level) } })),
    },
    floor("kbd-plate", "a kbd chip on the plate holds 4.5:1 for its primary text, and on the panel for its secondary text", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      { on: `the kbd chip on the plate at level ${level}`, fg: ["text-primary"], bg: ["surface-kbd", ...plateOf(theme, level)] },
      { on: `the kbd chip on level ${level}`, fg: ["text-secondary"], bg: ["surface-kbd", `surface-${level}`] },
    ])),
    {
      id: "rim-outranks", from: "the rim holds against the page at the level-1 floor, and a level-1 popup keeps its edge", kind: "order", modes: REST,
      seqs: () => [{ on: "level 1", pairs: [{ fg: ["surface-1"], bg: ["surface-page"] }, { fg: ["border-rim", "surface-1"], bg: ["surface-page"] }] }],
    },
    {
      id: "dark-plate-lift", from: "the dark plate is the next level plus state-selected, and it is lighter than the next level at every level", kind: "order", modes: REST, themes: ["dark"],
      seqs: (theme) => [1, 2, 3].map((level) => ({ on: `level ${level}`, pairs: [{ fg: [PLATE_BASE[level]], bg: ["black"] }, { fg: plateOf(theme, level), bg: ["black"] }] })),
    },
    floor("focus-band", "border-focus holds 3:1 against the input band fills and the rim composites it touches", 3, REST, (theme) => on("border-focus", theme === "dark"
      ? [["band fill surface-2", ["surface-2"]], ["band fill surface-3", ["surface-3"]], ["border-rim-top over surface-1", ["border-rim-top", "surface-1"]], ["border-rim-top over surface-2", ["border-rim-top", "surface-2"]], ["border-rim over surface-1", ["border-rim", "surface-1"]]]
      : [["band fill (white)", ["surface-1"]], ["border-rim over white", ["border-rim", "surface-1"]], ["page (surface-0)", ["surface-0"]]])),
    {
      id: "depth-dark", from: "depth: dark levels strictly increase", kind: "order", modes: REST, themes: ["dark"],
      seqs: () => [{ on: "levels 0 to 3", pairs: LEVELS.map((n) => ({ fg: [n], bg: ["black"] })) }],
    },
    {
      id: "depth-light", from: "depth: light levels 1 to 3 are one white (nesting shows by rim, not by value)", kind: "equal", modes: REST, themes: ["light"],
      equals: () => [{ on: "levels 1 and 2", a: ["surface-1"], b: ["surface-2"] }, { on: "levels 1 and 3", a: ["surface-1"], b: ["surface-3"] }],
    },
    {
      id: "depth-light-page", from: "depth: the light page is below the panels", kind: "order", modes: REST, themes: ["light"],
      seqs: () => [{ on: "the page and level 1", pairs: [{ fg: ["surface-0"], bg: ["black"] }, { fg: ["surface-1"], bg: ["black"] }] }],
    },

    // ---- The smoked header ----
    floor("chrome-text", "primary and secondary text meet 4.5:1 on the header fill over a pure white and a pure black plate", 4.5, REST, () => many(["text-primary", "text-secondary"], chrome)),
    floor("chrome-controls", "the pairs a control in the bar draws meet 4.5:1 over a pure white and a pure black plate", 4.5, REST, () => chrome.flatMap(([n, s]) => [
      { on: `the hover wash over ${n}`, fg: ["text-primary"], bg: ["state-hover", ...s] },
      { on: `the selected wash over ${n}`, fg: ["text-primary"], bg: ["state-selected", ...s] },
      { on: `the kbd chip over ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] },
      { on: n, fg: ["status-danger"], bg: s },
    ])),
    floor("chrome-midpoint", "at the midpoint primary and secondary hold 4.5:1 on the bare fill and on the selected wash, and tertiary is kept off the bar", 4.5, REST, () => [
      ...many(["text-primary", "text-secondary"], [...chrome, ...washed(chrome, ["state-selected"])]),
      ...on("text-tertiary", chrome),
    ]),
    {
      id: "chrome-promotion", from: "promoting tertiary to secondary on the wash over the bar is a step", kind: "step", floor: 1, strict: true, modes: REST,
      steps: () => washed(chrome, ["state-selected"]).map(([n, s]) => ({ on: n, num: { fg: ["text-secondary"], bg: s }, den: { fg: ["text-tertiary"], bg: s } })),
    },
    floor("chrome-focus", "a focus ring in the header keeps 3:1 over both plates", 3, REST, () => on("border-focus", chrome)),

    // ---- Callouts, toasts, the notification centre ----
    floor("callout-marks", "a callout's icon holds 3:1 ... on levels 1 to 3", 3, REST, () => many([...STATUS, "text-secondary"], g(["surface-1", "surface-2", "surface-3"]))),
    floor("callout-text", "danger's title 4.5:1, the body and the other titles 4.5:1, with no tint under them", 4.5, REST, () => many(["status-danger", "text-primary", "text-secondary"], g(["surface-1", "surface-2", "surface-3"]))),
    floor("centre-marks", "the notification centre's entries hold their pairs at rest and on the hover plate (marks)", 3, REST, (theme) => [1, 2, 3].flatMap((level) => many(["text-primary", ...STATUS], [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]))),
    floor("centre-text", "the notification centre's entries hold their pairs at rest and on the hover plate (text)", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...many(["text-primary", "text-secondary"], [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]),
      ...on("text-tertiary", [[`level ${level}`, [`surface-${level}`]]]),
    ])),
    {
      id: "unread-step", from: "unread and read titles differ by 1.5x", kind: "step", floor: 1.5, modes: REST,
      steps: () => [1, 2, 3].map((level) => ({ on: `level ${level}`, num: { fg: ["text-primary"], bg: [`surface-${level}`] }, den: { fg: ["text-secondary"], bg: [`surface-${level}`] } })),
    },
    floor("toast-marks", "a toast is level 1: the marks hold 3:1, and the drain line", 3, REST, () => many([...STATUS, "text-tertiary"], g(["surface-1"]))),
    floor("toast-text", "a toast is level 1: danger's title 4.5:1, and the description, count and close icon hold on it", 4.5, REST, () => many(["status-danger", "text-primary", "text-secondary"], g(["surface-1"]))),
    floor("skip-link-text", "the skip link's words hold 4.5:1 on its surface-3 fill", 4.5, REST, () => on("text-primary", g(["surface-3"]))),
    floor("skip-link-ring", "the skip link's ring 3:1 on that fill and on every surface it can lie over", 3, REST, () => on("border-focus", g(["surface-3", ...SURFACES]))),

    // ---- Figures and transcripts ----
    floor("meter-marks", "the meter's slot edge and fill, and its tick against the cut, hold on every level and well", 3, REST, () => [...many(["border-input", "text-primary", "text-secondary"], g(SURFACES)), ...on("text-secondary", g(LEVELS))]),
    floor("meter-words", "the meter's secondary words on every level and well", 4.5, REST, () => on("text-secondary", g(SURFACES))),
    floor("source-line", "the stat's source line (tertiary) and a terminal's prompt hold 4.5:1 on the page, on every level and on every well", 4.5, REST, () => on("text-tertiary", g(SURFACES))),
    floor("transcript-marks", "a transcript's marks hold 3:1 on every well", 3, REST, () => many(["status-success", "status-warning"], g(WELLS))),
    floor("transcript-text", "an error's text 4.5:1 on every well, commands and output", 4.5, REST, () => many(["status-danger", "text-primary", "text-secondary"], g(WELLS))),

    // ---- Charts ----
    floor("chart-roles", "observed, plan and the hatch hold 3:1 on every level, on the band and on the plate; the baseline on the level and the plate", 3, REST, () => LEVELS.flatMap((level) => {
      const grounds = [["the level", [level]], ["the band", ["chart-band", level]], ["the plate", ["state-selected", level]]];
      return [...many(["chart-observed", "chart-plan", "chart-missing"], grounds.map(([n, s]) => [`${n} at ${level}`, s])), ...many(["chart-baseline", "border-focus"], [grounds[0], grounds[2]].map(([n, s]) => [`${n} at ${level}`, s]))];
    })),
    floor("chart-lit", "the lit gradient's three stops each hold 3:1 on every level and on the picked day's plate", 3, REST, () => LEVELS.flatMap((level) => many(LIT, [[level, [level]], [`the picked day's plate at ${level}`, ["state-selected", level]]]))),
    {
      id: "chart-lit-order", from: "the lit gradient runs from the top stop to the base in ink steps, the top the strongest", kind: "order", modes: REST,
      seqs: () => [{ on: "surface-1", pairs: [...LIT].reverse().map((n) => ({ fg: [n], bg: ["surface-1"] })) }],
    },
    floor("chart-text", "axis labels (tertiary) hold 4.5:1 on every level, and the legend's names (secondary) and values (primary) hold 4.5:1", 4.5, REST, () => many(["chart-axis", "text-secondary", "text-primary"], g(LEVELS))),
    {
      id: "observed-plan", from: "the plan's secondary ink also reads as a step from the observed primary", kind: "step", floor: 1.5, modes: REST,
      steps: () => [{ on: "surface-1", num: { fg: ["chart-observed"], bg: ["surface-1"] }, den: { fg: ["chart-plan"], bg: ["surface-1"] } }],
    },
    floor("heat-marks", "each heat level, each status as a share segment and the warning stage mark hold 3:1 on every level", 3, REST, () => many([...HEAT, ...STATUS], g(LEVELS))),
    floor("heat-disc", "the heatmap's picked disc holds 3:1 on its level, and its ring (the level's colour) 3:1 on each heat fill", 3, REST, () => LEVELS.flatMap((level) => [
      { on: level, fg: ["chart-observed"], bg: [level] },
      ...HEAT.map((heat) => ({ on: `${heat} over ${level}`, fg: [level], bg: [heat, level] })),
    ])),
    {
      id: "heat-order", from: "neighbouring heat levels: each level is further from the page than the one before it", kind: "order", modes: REST,
      seqs: () => [{ on: "surface-1", pairs: HEAT.map((n) => ({ fg: [n], bg: ["surface-1"] })) }],
    },

    // ---- Two-line rows, the command list, the search band ----
    floor("description", "a description holds 4.5:1 (tertiary at rest, secondary lit), and the foot's text", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...on("text-tertiary", [[`level ${level}`, [`surface-${level}`]]]),
      ...on("text-secondary", [[`the plate at level ${level}`, plateOf(theme, level)], [`level ${level}`, [`surface-${level}`]]]),
    ])),
    floor("chevron", "the push's chevron on the panel and the plate", 3, REST, (theme) => [1, 2, 3].flatMap((level) => on("text-secondary", [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]))),
    floor("search-band-text", "the search band's placeholder, glyph and text hold on the next level's fill", 4.5, REST, () => [1, 2, 3].flatMap((level) => many(["text-tertiary", "text-primary"], [[`the band over level ${level}`, [`surface-${Math.min(level + 1, 3)}`]]]))),
    floor("search-band-ring", "the search band's −2 inset ring on the next level's fill", 3, REST, () => [1, 2, 3].flatMap((level) => on("border-focus", [[`the band over level ${level}`, [`surface-${Math.min(level + 1, 3)}`]]]))),

    // ---- Display states ----
    floor("page-plate", "the page's own plate: primary and secondary on it", 4.5, REST, (theme) => many(["text-primary", "text-secondary"], [["the page plate", solidOf(theme, 0)]])),
    floor("page-plate-step", "the page plate is a step from the page", 1.1, REST, (theme) => [{ on: "the page", fg: solidOf(theme, 0), bg: ["surface-page"] }]),
    floor("not-observed", "\"Not observed\" is tertiary on every level, and secondary on the hover and selected washes over every level; the scroll hint", 4.5, REST, () => [...on("text-tertiary", g(LEVELS)), ...on("text-secondary", washed(g(LEVELS)))]),
    floor("toggle-inks", "a pressed toggle's primary ink and check hold 4.5:1 on its solid plate over every level", 4.5, REST, (theme) => [0, 1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary"], [[`the plate over level ${level}`, solidOf(theme, level)]]))),
    {
      id: "toggle-step", from: "a pressed toggle's ink step at each level", kind: "step", floor: 1.29, modes: REST,
      steps: (theme) => [0, 1, 2, 3].map((level) => ({ on: `level ${level}`, num: { fg: ["text-primary"], bg: solidOf(theme, level) }, den: { fg: ["text-secondary"], bg: [`surface-${level}`] } })),
    },
    floor("toggle-plate-step", "the plate is a visible step from the level", 1.1, REST, (theme) => [0, 1, 2, 3].map((level) => ({ on: `level ${level}`, fg: solidOf(theme, level), bg: [`surface-${level}`] }))),
    floor("choice-card-text", "a selected choice card holds its ink on the plate", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...many(["text-primary", "text-secondary"], [[`the card at level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, solidOf(theme, level)]]),
      ...on("action-primary-text", [["action-primary", ["action-primary"]]]),
    ])),
    floor("choice-card-box", "a selected choice card's box holds 3:1 empty and checked", 3, REST, (theme) => [1, 2, 3].flatMap((level) => [[`the card at level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, solidOf(theme, level)]].flatMap(([n, s]) => [
      { on: `the raised box on ${n}`, fg: ["border-input", "surface-raised"], bg: ["surface-raised"], alt: { fg: ["border-input", "surface-raised"], bg: s } },
      { on: n, fg: ["action-primary"], bg: s },
    ]))),
    floor("pending-ring", "the pending ring, in the badge word's secondary ink, holds 3:1 as a non-text mark on every level and the page", 3, REST, () => on("text-secondary", g(LEVELS))),

    // ---- Art ----
    {
      id: "art-order", from: "the tones step away from the field, never past the mark, and the quiet limit is the second of them", kind: "order", modes: REST,
      seqs: () => [{ on: "art-field", pairs: ["art-tone-1", "art-tone-2", "art-tone-3", "art-tone-4", "art-mark"].map((n) => ({ fg: [n], bg: ["art-field"] })) }],
    },
    floor("quiet-limit-text", "primary and secondary text hold 4.5:1 on the quiet limit; primary on the washes over it", 4.5, REST, () => [...many(["text-primary", "text-secondary"], g(["art-quiet-limit"])), ...on("text-primary", washed(g(["art-quiet-limit"]), ["state-selected", "state-hover"]))]),
    floor("quiet-limit-ring", "the focus ring 3:1 on the quiet limit", 3, REST, () => on("border-focus", g(["art-quiet-limit"]))),
    floor("ambient-mark", "an ambient mark (art-tone-4) is a step from every tone behind it, at full opacity", 3, REST, () => on("art-tone-4", g(["art-field", "art-tone-1", "art-tone-2"]))),
    floor("ambient-floor", "an ambient mark at its 0.2 floor stays drawn", 1.02, REST, () => on("art-tone-4@0.2", g(["art-field", "art-tone-1", "art-tone-2"])), { strict: true }),

    // ---- More contrast ----
    floor("more-text", "under more contrast every text pair still holds 4.5:1 on every surface and every level", 4.5, ["more"], () => many(["text-primary", "text-secondary", "text-tertiary", "status-danger", "syntax-comment"], g([...SURFACES, ...LEVELS]))),
    floor("more-washes", "under more contrast text still holds 4.5:1 on the hover and selected washes, and on the pill and its track", 4.5, ["more"], () => [
      ...many(["text-primary", "text-secondary", "status-danger", "text-tertiary"], washed(g([...ROW_SURFACES, "surface-well-2", "surface-well-3"]))),
      { on: "the pill", fg: ["text-primary"], bg: ["pill"] },
      { on: "the track", fg: ["text-secondary"], bg: ["surface-sunken-strong"] },
    ]),
    floor("more-lines", "under more contrast every line and every field boundary holds 3:1 on every surface and every level (1.4.11)", 3, ["more"], () => [
      ...many(["border-hairline", "border-rim", "border-rim-top", "border-divider", "border-field", "border-hover"], [...g([...SURFACES, ...LEVELS]), ...washed(g(["surface-page"]))]),
      { on: "the pill's track", fg: ["border-hairline"], bg: ["surface-sunken-strong"] },
    ]),
    {
      id: "more-field-strongest", from: "a field keeps the strongest line under more contrast: its boundary is stronger than a rim, a divider or a hairline", kind: "order", modes: ["more"],
      seqs: () => SURFACES.flatMap((s) => ["border-hairline", "border-rim", "border-divider"].map((line) => ({ on: `${line} on ${s}`, pairs: [{ fg: [line], bg: [s] }, { fg: ["border-field"], bg: [s] }] }))),
    },
    {
      id: "more-hover-edge", from: "under more contrast a hovered edge is never fainter than the edge at rest, on every surface and level (decision 145)", kind: "order", modes: ["more"],
      seqs: () => [...SURFACES, ...LEVELS].map((s) => ({ on: s, pairs: [{ fg: ["border-hairline"], bg: [s] }, { fg: ["border-hover"], bg: [s] }], orEqual: true })),
    },
    floor("more-hover-floor", "the hover edge holds 3:1 under more contrast", 3, ["more"], () => on("border-hover", g([...SURFACES, ...LEVELS]))),
    {
      id: "more-ink-equal", from: "the ink order under more contrast: tertiary ink is secondary ink by alias", kind: "equal", modes: ["more"],
      equals: () => [{ on: "tertiary and secondary ink", a: ["text-tertiary"], b: ["text-secondary"] }],
    },

    // ---- Overlays and search; logs, status and forms ----
    floor("overlays-text", "overlays and search: tertiary at rest, secondary on a wash, primary on both", 4.5, REST, () => [...on("text-tertiary", g(LEVELS)), ...many(["text-secondary", "text-primary"], washed(g(LEVELS)))]),
    floor("overlays-lines", "overlays and search: the trigger's boundary and the ring", 3, REST, () => many(["border-input", "border-focus"], g(LEVELS))),
    floor("search-detail", "a search result's detail (tertiary) holds 4.5:1 on the hover wash over the dialog's level", 4.5, REST, () => many(["text-tertiary", "text-secondary"], washed(g(["surface-1"]), ["state-hover"]))),
    floor("logs-text", "logs, status and forms: tertiary at rest, secondary and primary on the hover wash, danger on the page, primary on the open sources button", 4.5, REST, () => [
      ...on("text-tertiary", g(LEVELS)),
      ...many(["text-secondary", "text-primary"], washed(g(LEVELS), ["state-hover"])),
      ...on("status-danger", g(["surface-page"])),
      ...on("text-primary", g(["surface-raised"])),
    ]),
    floor("logs-marks", "logs, status and forms: the 8px marks and the unread dot at 3:1, the rows' line and the ring", 3, REST, () => many(["text-tertiary", "text-secondary", "text-primary", "border-input", "border-focus"], g(LEVELS))),

    // ---- Diagrams ----
    floor("diagram-lines", "every diagram line and structure holds 3:1 on levels 0 to 3, and under more contrast (1.4.11)", 3, BOTH, () => many(["diagram-edge-main", "diagram-edge", "diagram-edge-dim", "diagram-structure"], g(LEVELS))),
    floor("diagram-label", "the edge label's ink is the plain line's: text, 4.5:1", 4.5, REST, () => on("diagram-edge", g(LEVELS))),
    floor("focal-ink", "the focal node's words hold 4.5:1 on its fill, full and at opacity-amount", 4.5, REST, () => many(["diagram-focal-ink", "diagram-focal-ink@amount"], g(["diagram-focal"]))),
    floor("focal-fill", "the focal fill stands 3:1 off every level", 3, REST, () => on("diagram-focal", g(LEVELS))),
    floor("focal-rule", "the focal table's rule under more contrast", 3, ["more"], () => on(["diagram-focal-rule", "diagram-focal"], g(["diagram-focal"]))),
    floor("node-text", "a node's text holds 4.5:1 on the level it is drawn at", 4.5, REST, () => many(["text-primary", "text-secondary", "text-tertiary"], g(LEVELS.slice(1)))),
    floor("traced", "a traced line stays 3:1 while the rest dim", 3, REST, () => on("diagram-edge-dim", g(LEVELS))),
    floor("arrival-rim", "a diagram's arrival step: the rim is 3:1 at rest", 3, REST, () => on("diagram-hit", g(LEVELS))),
    floor("arrival-rim-more", "under more contrast the arrival rim against the resting rim on every level", 3, ["more"], () => LEVELS.map((level) => ({ on: `the resting rim over ${level}`, fg: ["diagram-hit", level], bg: ["border-rim", level] }))),
    floor("focal-step", "focal ink holds on the focal step, full and at opacity-amount", 4.5, REST, () => many(["diagram-focal-ink", "diagram-focal-ink@amount"], g(["diagram-focal-hit"]))),

    // ---- The public plate ----
    floor("plates-inks", "plate-0 to plate-3: primary, secondary and danger ink hold 4.5:1 on each", 4.5, REST, () => many(["text-primary", "text-secondary", "status-danger"], plates)),
    floor("plates-step", "a plate is a step from its level", 1.1, REST, () => [0, 1, 2, 3].map((level) => ({ on: `surface-${level}`, fg: [`plate-${level}`], bg: [`surface-${level}`] })), { strict: true }),

    // ---- Batch B's seats ----
    floor("batch-b-lines", "batch B's seats: marks, a bar's edge, frames and nested groups, a quiet run, at 3:1 on levels 0 to 3 and under more contrast", 3, BOTH, () => [
      ...many(["diagram-edge-main", "diagram-edge", "diagram-edge-dim", "diagram-structure"], g(LEVELS)),
      ...on("diagram-structure", g(["surface-1", "surface-0"])),
    ]),
    floor("text-art", "the text art's inks on surface-sunken (tertiary, secondary, primary) hold 4.5:1, and under more contrast", 4.5, BOTH, () => many(["text-tertiary", "text-secondary", "text-primary"], g(["surface-sunken"]))),
    floor("linked-card", "a linked card's words hold 4.5:1 on its press step (state-hover) over levels 0 to 3", 4.5, ["more"], () => [
      ...many(["text-primary", "text-secondary"], washed(g(LEVELS), ["state-hover"])),
      ...washed(g(LEVELS), ["state-hover"]).map(([n, s]) => ({ on: n, fg: ["text-tertiary"], bg: s, alt: { fg: ["text-secondary"], bg: s } })),
    ]),

    // ---- Versions, runs, T1, t6, t4 ----
    floor("release", "the release page's pairs: secondary on plate-0 and plate-1, on the page and on a callout; a count in tertiary on the page", 4.5, REST, () => [...on("text-secondary", g(["plate-0", "plate-1", "surface-page", "surface-1"])), ...on("text-tertiary", g(["surface-page"]))]),
    floor("tail-first", "a tail's first step (text-tertiary, whole) and a failed row's (status-danger at opacity-recede-danger) hold 4.5:1 on every surface, well and level, and under more contrast", 4.5, BOTH, () => many(["text-tertiary", "status-danger@0.88", "status-danger"], g([...SURFACES, ...LEVELS]))),
    floor("queued", "the queued breath, text-secondary at opacity-queued, is 3:1 or better on every surface, well and level at its lowest, and under more contrast", 3, BOTH, () => on("text-secondary@0.65", g([...SURFACES, ...LEVELS]))),
    floor("connector", "the connector and the rail's track (border-input, a hairline) hold 3:1 on every surface and level", 3, REST, () => on("border-input", g([...SURFACES, ...LEVELS]))),
    floor("t1-marks", "T1's pairs: the idle mark and the still ring at 3:1 everywhere", 3, REST, () => many(["text-tertiary", "text-secondary", "text-primary"], g([...SURFACES, ...LEVELS]))),
    floor("t1-idle-more", "the idle mark under more contrast", 3, ["more"], () => on("text-tertiary", g([...SURFACES, ...LEVELS]))),
    floor("t1-bar-line", "the opaque bar's line under more contrast", 3, ["more"], () => on("border-hairline", g(["surface-page"]))),
    floor("t1-bar-ink", "primary and secondary ink on the opaque bar under more contrast", 4.5, ["more"], () => many(["text-primary", "text-secondary"], g(["surface-page"]))),
    floor("t6", "t6's pairs hold 4.5:1: code numbers and the sideways line on every well, MenuText on every popup level, a reason at rest and lit", 4.5, BOTH, (theme) => [
      ...on("text-tertiary", g([...WELLS, "surface-1", "surface-2", "surface-3"])),
      ...[1, 2, 3].flatMap((level) => many(["text-secondary", "text-primary"], [[`the lit plate at level ${level}`, plateOf(theme, level)]])),
    ]),
    floor("t4-dots", "a segment's status dot and the pending ring hold 3:1 on the track and on the pill at every level, and under more contrast", 3, BOTH, () => [
      ...many([...STATUS, "text-tertiary"], [["the track", ["surface-sunken-strong"]], ["the pill", ["pill"]]]),
      { on: "the track", fg: ["text-secondary"], bg: ["surface-sunken-strong"] },
      { on: "the pill", fg: ["text-primary"], bg: ["pill"] },
    ]),
    floor("t4-count", "a chip's count holds 4.5:1, tertiary on the chip at rest and secondary on its hover and selected washes, at every level, and under more contrast", 4.5, BOTH, () => [...on("text-tertiary", g(LEVELS)), ...on("text-secondary", washed(g(LEVELS)))]),
    floor("t4-file", "the file field's empty line and size (tertiary) hold 4.5:1 on surface-raised, and secondary on the drag's hover wash over it, and under more contrast", 4.5, BOTH, () => [...on("text-tertiary", g(["surface-raised"])), ...on("text-secondary", washed(g(["surface-raised"]), ["state-hover"]))]),

    // ---- Selected text ----
    floor("selection-ink", "selected text's ink and the ticker's digits hold 4.5:1 on the band over every ground, and under more contrast", 4.5, BOTH, () => selectionGrounds().flatMap(([n, s]) => many(["selection-ink", "text-primary"], [[`the selection band over ${n}`, ["selection-fill", ...s]]]))),
    floor("selection-band", "the band shows 1.5:1 against every ground, and under more contrast", 1.5, BOTH, () => selectionGrounds().map(([n, s]) => ({ on: n, fg: ["selection-fill", ...s], bg: s }))),
    floor("selection-inverse-ink", "on an inverse fill, the surface's own ink holds 4.5:1 on selection-fill-inverse, and under more contrast", 4.5, BOTH, () => [
      ...["action-primary", "action-primary-hover", "action-primary-press"].map((fill) => ({ on: `the inverse band over ${fill}`, fg: ["action-primary-text"], bg: ["selection-fill-inverse", fill] })),
      ...["diagram-focal", "diagram-focal-hit"].map((fill) => ({ on: `the inverse band over ${fill}`, fg: ["diagram-focal-ink"], bg: ["selection-fill-inverse", fill] })),
    ]),
    floor("selection-inverse-band", "on an inverse fill the band shows 1.5:1, and under more contrast", 1.5, BOTH, () => ["action-primary", "action-primary-hover", "action-primary-press", "diagram-focal", "diagram-focal-hit"].map((fill) => ({ on: fill, fg: ["selection-fill-inverse", fill], bg: [fill] }))),

    // ---- The press pairs ----
    floor("press-checked-edge", "a pressed checked box's own edge (action-primary-press) holds 3:1 against every surface", 3, BOTH, () => on("action-primary-press", g([...SURFACES, ...LEVELS]))),
    floor("press-checked-mark", "a pressed checked box's mark 4.5:1 on it", 4.5, BOTH, () => on("action-primary-text", g(["action-primary-press"]))),
    floor("press-unchecked-edge", "an unchecked box's pressed edge (text-secondary) holds 3:1 against every surface and against the selected wash it sits on", 3, BOTH, (theme) => on("text-secondary", [...g([...SURFACES, ...LEVELS]), ...washed(g([...SURFACES, ...LEVELS]), ["state-selected"]), ["the raised press fill", raisedPress(theme)]])),
    floor("press-washes", "a pressed page link, in-flow listbox option, choice card and notification entry keep 4.5:1 for primary and secondary ink on the selected wash over every surface and level", 4.5, BOTH, () => many(["text-primary", "text-secondary"], washed(g([...SURFACES, ...LEVELS]), ["state-selected"]))),
    floor("press-option-plate", "a pressed option row's plate holds 4.5:1 for primary ink, its description at secondary and danger, at levels 1 to 3", 4.5, BOTH, (theme) => [1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary", "status-danger"], [[`the level ${level} plate`, plateOf(theme, level)]]))),
    floor("press-raised", "a pressed select trigger and file input (the selected wash over the raised fill, one colour) hold 4.5:1 for primary and secondary ink", 4.5, BOTH, (theme) => many(["text-primary", "text-secondary"], [["the raised press fill", raisedPress(theme)]])),

    // ---- Take A′, PR 1 (#183): a Secondary on its level's plate, at rest, hovered and pressed (the latched fill is the press fill) ----
    floor("secondary-inks", "a Secondary's label, note, zero count and amount hold 4.5:1 on its rest, hover and press fills (the latched fill too), at levels 0 to 3", 4.5, BOTH, () => [0, 1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary", "text-primary@amount"], secondaryOn(level)))),
    floor("secondary-pill", "a Secondary's count pill: the input boundary holds 3:1 on the rest and hover fills, and secondary ink holds 3:1 on the press and latched fill", 3, BOTH, () => [0, 1, 2, 3].flatMap((level) => [...on("border-input", secondaryOn(level).slice(0, 2)), ...on("text-secondary", secondaryOn(level).slice(2))])),
    floor("secondary-edge-more", "under more contrast a Secondary's inset edge in every state holds 3:1 against its fill and against the ground", 3, ["more"], () => [0, 1, 2, 3].flatMap((level) => secondaryOn(level).flatMap(([n, fill], i) => {
      const edge = i === 0 ? "border-hairline" : "border-hover";
      return [{ on: n, fg: [edge, ...fill], bg: fill }, { on: `surface-${level} beside ${n}`, fg: [edge, ...fill], bg: [`surface-${level}`] }];
    }))),

    // ---- Guards (T10): the ink order on every level ----
    {
      id: "ink-order", from: "T10 guard: inks keep their order on every level (strict at rest)", kind: "order", modes: REST,
      seqs: () => [...LEVELS, "surface-sunken", "surface-sunken-strong"].map((s) => ({ on: s, pairs: ["text-disabled", "text-tertiary", "text-secondary", "text-primary"].map((n) => ({ fg: [n], bg: [s] })) })),
    },
    {
      id: "ink-order-more", from: "T10 guard: under more contrast primary stays above secondary on every level", kind: "order", modes: ["more"],
      seqs: () => [...LEVELS, "surface-sunken", "surface-sunken-strong"].map((s) => ({ on: s, pairs: ["text-secondary", "text-primary"].map((n) => ({ fg: [n], bg: [s] })) })),
    },

    // ---- T10, named by the check: kbd text on every well, plate and the chrome; the count and note; a palette's primary fills under their band ----
    floor("kbd-everywhere", "T10: kbd text on the chip over every level, well, wash, plate and the chrome", 4.5, REST, () => [
      ...g(["surface-well-2", "surface-well-3"]).flatMap(([n, s]) => [{ on: `the kbd chip on ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] }, ...WASHES.map((w) => ({ on: `the kbd chip over ${w} on ${n}`, fg: ["text-primary"], bg: ["surface-kbd", w, ...s] }))]),
      ...plates.map(([n, s]) => ({ on: `the kbd chip on ${n}`, fg: ["text-primary"], bg: ["surface-kbd", ...s] })),
      ...chrome.map(([n, s]) => ({ on: `the kbd chip over ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] })),
    ]),
    floor("primary-count", "T10: a primary Button's count (the button's ink) and note (at opacity-amount) on its fills", 4.5, BOTH, () => primaryFills().flatMap((fill) => [
      { on: fill, fg: ["on-ink"], bg: [fill] },
      { on: fill, fg: ["on-ink-quiet"], bg: [fill] },
    ]), { gate: "palette" }),
    floor("primary-selection", "T10: selected text on a palette's primary fills, over the band chosen for them", 4.5, BOTH, () => ["hook:button.primary.fill", "hook:button.primary.fillHover", "hook:button.primary.fillPress"].map((fill) => ({ on: `the chosen band over ${fill.slice(5)}`, fg: ["hook:button.primary.ink"], bg: ["primary-band", fill] })), { when: (ctx) => ctx.has("button.primary.fill") }),
    floor("primary-selection-band", "T10: the band chosen for a palette's primary fills shows 1.5:1 from each", 1.5, BOTH, () => ["hook:button.primary.fill", "hook:button.primary.fillHover", "hook:button.primary.fillPress"].map((fill) => ({ on: fill.slice(5), fg: ["primary-band", fill], bg: [fill] })), { when: (ctx) => ctx.has("button.primary.fill") }),

    // ---- accents.test.mjs: each accent class Basalt ships, on every surface and wash ----
    floor("accent-class", "an accent class: 4.5:1 on every surface level and on the hover and selected washes over each", 4.5, REST, (theme, ctx) => (ctx?.accentClasses ?? []).flatMap((name) => on(`accent-${name}`, withWashes(g([...LEVELS, ...SURFACES])))), { advisory: "accent" }),

    ...hookRows(),
  ];
  return rows;
}

/** The grounds selected text sits on: levels 0 to 3, sunken and sunken-strong, each also under the two washes, and the plates. */
function selectionGrounds() {
  return [...withWashes(g(ROW_SURFACES)), ...plates];
}

/** A Secondary's three fills at a level (#183): its plate, and the plate under the hover and the selected wash. */
/** @param {number} level @returns {[string, string[]][]} */
function secondaryOn(level) {
  return [[`plate-${level}`, [`plate-${level}`]], [`state-hover over plate-${level}`, ["state-hover", `plate-${level}`]], [`state-selected over plate-${level}`, ["state-selected", `plate-${level}`]]];
}

/** The fills a primary Button's count and note sit on: the palette's own where it sets them, else the action set. */
function primaryFills() {
  return ["primary-fill", "primary-fill-hover", "primary-fill-press"];
}

// ---- T9's hook rows (cimip-gaps-3 T9, section 7), each with the condition under which it applies ----

function hookRows() {
  const S = {
    levels: g(SURFACES),
    all: [...withWashes(g(SURFACES)), ...plates, ["the pill", ["pill"]]],
    chrome,
    pill: [["the pill", ["pill"]], ["the page plate", ["surface-raised"]]],
    selectedOverLevels: washed(g(SURFACES), ["state-selected"]),
    raised: g(["surface-raised"]),
  };
  const hook = (path) => `hook:${path}`;
  const has = (path) => (ctx) => ctx.has(path);
  const both = (fn) => (ctx) => fn(ctx);
  const row = (id, floor, when, pairs) => ({ id: `hook:${id}`, from: `T9's matrix: ${id}`, kind: "floor", floor, modes: REST, when, pairs, hook: true });
  const primaryFill = ["fill", "fillHover", "fillPress"].map((k) => [`button.primary.${k}`, [hook(`button.primary.${k}`)]]);
  const secondaryFills = [["button.secondary.fill", [hook("button.secondary.fill")]], ["the Secondary's hover fill", ["secondary-hover"]], ["the Secondary's press fill", ["secondary-press"]]];
  const secondaryPlates = plates.flatMap(([n, s]) => [[n, s], ...WASHES.map((w) => [`${w} over ${n}`, [w, ...s]])]);
  return [
    row("link.ink", 4.5, has("link.ink"), () => on(hook("link.ink"), [...S.all, ...S.chrome])),
    row("link.underline", 3, has("link.underline"), () => on(hook("link.underline"), S.all)),
    row("chosen.line", 3, has("chosen.line"), () => on(hook("chosen.line"), S.levels)),
    row("chosen.ink on its fill", 4.5, both((c) => c.has("chosen.fill") && c.has("chosen.ink")), () => on(hook("chosen.ink"), [["chosen.fill", [hook("chosen.fill")]]])),
    row("marks on the chosen fill", 3, has("chosen.fill"), () => many(["border-focus", "status-danger", "status-warning", "status-success", "text-tertiary"], [["chosen.fill", [hook("chosen.fill")]]])),
    row("chosen.ink", 4.5, both((c) => !c.has("chosen.fill") && c.has("chosen.ink")), () => on(hook("chosen.ink"), [...S.pill, ...S.all])),
    row("checked.ink", 4.5, has("checked.fill"), () => on(hook("checked.ink"), [["checked.fill", [hook("checked.fill")]]])),
    row("checked.edge", 3, both((c) => c.has("checked.fill") && c.has("checked.edge")), () => on(hook("checked.edge"), S.all)),
    row("checked.fill", 3, both((c) => c.has("checked.fill") && !c.has("checked.edge")), () => on(hook("checked.fill"), S.all)),
    row("mark", 3, has("mark"), () => on(hook("mark"), [...S.all, ...S.chrome])),
    row("button.primary.ink", 4.5, has("button.primary.fill"), () => many([hook("button.primary.ink"), `${hook("button.primary.ink")}@amount`], primaryFill)),
    row("button.primary.edge", 3, has("button.primary.edge"), () => on(hook("button.primary.edge"), S.all)),
    row("button.primary fills", 3, both((c) => c.has("button.primary.fill") && !c.has("button.primary.edge")), () => primaryFill.flatMap(([, fill]) => on(fill, S.all))),
    // Take A′, PR 1 (#183): a palette's Secondary fill is proved on its three fills, rest, hover and press, each the palette's or the fill under Basalt's wash
    // (secondary-hover and secondary-press resolve either); the input boundary on rest and hover, secondary ink (the count pill's edge) on the press fill.
    // With no fill its ink is proved on the plates and their hover and press fills.
    row("button.secondary.ink on its fills", 4.5, has("button.secondary.fill"), () => many([hook("button.secondary.ink"), `${hook("button.secondary.ink")}@amount`, "text-primary", "text-secondary"], secondaryFills)),
    row("border-input on the secondary fills", 3, has("button.secondary.fill"), () => on("border-input", secondaryFills.slice(0, 2))),
    { ...row("the count pill's edge on the press fill (text-secondary)", 3, has("button.secondary.fill"), () => on("text-secondary", secondaryFills.slice(2))), subject: "the count pill's edge on the press fill (text-secondary)" },
    row("button.secondary.ink", 4.5, both((c) => !c.has("button.secondary.fill") && c.has("button.secondary.ink")), () => many([hook("button.secondary.ink"), `${hook("button.secondary.ink")}@amount`], secondaryPlates)),
    // Outline's two edges are decorative, as the hairline is (#183): no 3:1 floor; they step under more contrast (MORE_CONTRAST_RESET).
    row("button.outline.ink", 4.5, has("button.outline.ink"), () => many([hook("button.outline.ink"), `${hook("button.outline.ink")}@amount`], S.all)),
    row("button.ghost.ink", 4.5, has("button.ghost.ink"), () => on(hook("button.ghost.ink"), S.all)),
    row("button.ghost.inkHover", 4.5, has("button.ghost.inkHover"), () => on(hook("button.ghost.inkHover"), S.all)),
    row("field.edge", 3, has("field.edge"), () => on(hook("field.edge"), S.all)),
    row("field.edgeHover", 3, has("field.edgeHover"), () => on(hook("field.edgeHover"), S.all)),
    row("field.edgeActive", 3, has("field.edgeActive"), () => on(hook("field.edgeActive"), S.all)),
  ];
}

export { THEMES as PAIR_THEMES };
