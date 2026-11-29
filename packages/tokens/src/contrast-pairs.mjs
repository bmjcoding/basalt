// The pair table (cimip-gaps-3 T10, DECISIONS 422, section 4): every assertion of test/contrast.test.mjs and test/accents.test.mjs that is a floor, an
// order or a step, as rows, once. Two runners read it: contrast.test.mjs runs it on Basalt's own colours, and verifyPalette (palettes.mjs) runs it on a
// palette's effective colours, so a palette is proved on every pair a reader paints. An assertion that pins a number or names an alias stays a test.
//
// A stack is a list of layers, top first, each a token name (read in the row's mode), `name@0.72` (that colour at an alpha; `@amount` is
// opacity-amount), `white` or `black`, `pill` (the chosen segment's fill), or `hook:<path>` (a value the palette's definition sets). A pair is
// { on: a name for its background, fg: stack, bg: stack }; the foreground is drawn over the background.
//
// A row: { id, kind, modes, ... }. The assertion each row comes from is in contrast-pairs-from.mjs (ROW_FROM, by id), which the verifier does not load:
// the tests and the build read it, so a shipped bundle does not carry the sentences.
//   floor  pairs(theme) → pairs; each ratio ≥ floor. `alt` on a pair: either it or its alt passes.
//   step   steps(theme) → [{ on, num: pair, den: pair }]; ratio(num) / ratio(den) ≥ floor. The numerator's ink is the stronger.
//   order  seqs(theme) → [{ on, pairs: [pair, …] }]; each pair's ratio strictly above the one before it.
//   equal  equals(theme) → [{ on, a: stack, b: stack }]; the same colour as painted (8-bit sRGB).
// modes: "rest" and "more" (prefers-contrast: more). when(ctx): the row applies (a palette's hook rows; `ctx.basalt` on Basalt's own base alone). gate: "palette" rows gate a named palette
// and are only reported on Basalt's own base. advisory: an accent class's rows (a failure only when the caller names the class or verifies Basalt's own);
// "held" (T10 build answer 7): a row that gates Basalt's own base and is only reported under a palette, never corrected. No row carries it since chat PR 4
// made the bubble's selected text a gate; the tag stays so a later held row has its machinery.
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
/** A code block's three line bands (DECISIONS 488). */
const CODE_LINES = ["code-line-added", "code-line-removed", "code-line-highlight"];

/** @param {string[]} names @returns {[string, string[]][]} */
const g = (names) => names.map((n) => [n, [n]]);
const washed = (grounds, washes = WASHES) => grounds.flatMap(([n, s]) => washes.map((w) => [`${w} over ${n}`, [w, ...s]]));
const withWashes = (grounds) => grounds.flatMap(([n, s]) => [[n, s], ...WASHES.map((w) => [`${w} over ${n}`, [w, ...s]])]);
const PLATE_BASE = { 1: "surface-2", 2: "surface-3", 3: "surface-3" };
/** The menus round's plate at levels 1 to 3: the selected wash over the level, or in dark over the next level. */
const plateOf = (theme, level) => ["state-selected", theme === "dark" ? PLATE_BASE[level] : `surface-${level}`];
/** The solid plate at levels 0 to 3 (a pressed toggle, a choice card). */
const solidOf = (theme, level) => ["state-selected", theme === "dark" ? { 0: "surface-1", 1: "surface-2", 2: "surface-3", 3: "surface-3" }[level] : level === 0 ? "surface-page" : `surface-${level}`];
// A latched toggle's fill (take A′, PR 1, #183): the level's plate under the selected wash, what `--_plate-press` paints. A latched Ghost and a pressed or
// latched Secondary read this one stack, so their rows agree by construction (T10 build answer 5, ghost-step-ruling.md).
const latchedOf = (level) => ["state-selected", `plate-${level}`];
/** @type {[string, string[]][]} */
const chrome = [["the chrome over white", ["surface-chrome", "white"]], ["the chrome over black", ["surface-chrome", "black"]]];
/** @type {[string, string[]][]} */
const plates = g(["plate-0", "plate-1", "plate-2", "plate-3"]);
const raisedPress = (theme) => [theme === "dark" ? "neutral-100@0.09" : "neutral-0@0.07", "surface-raised"];
// The file drop's drag wash (blocks H3): the hover wash over the raised fill as one colour, at the CSS's 6% white in dark and 4% black in light.
const raisedDrag = (theme) => [theme === "dark" ? "neutral-100@0.06" : "neutral-0@0.04", "surface-raised"];

/** Pairs of `fg` on each ground. */
const on = (fg, grounds) => grounds.map(([n, s]) => ({ on: n, fg: typeof fg === "string" ? [fg] : fg, bg: s }));
const many = (fgs, grounds) => fgs.flatMap((fg) => on(fg, grounds));

let rows;

/** The rows, made at the first call. */
export function contrastRows() {
  if (rows) return rows;
  const floor = (id, value, modes, pairs, extra = {}) => ({ id, kind: "floor", floor: value, modes, pairs, ...extra });
  rows = [
    // ---- contrast.test.mjs, the first block ----
    floor("text-every-surface", 4.5, REST, () => many(["text-primary", "text-secondary", "text-tertiary", "status-danger"], g(SURFACES))),
    floor("necessity-word", 4.5, REST, () => [...on("text-tertiary", g(LEVELS)), ...on("text-primary", g(["surface-3"]))]),
    floor("syntax", 4.5, REST, () => many(["syntax-keyword", "syntax-string", "syntax-constant", "syntax-function", "syntax-comment"], g(SURFACES))),
    floor("boundaries-focus", 3, REST, () => many(["border-input", "border-focus"], g(SURFACES))),
    floor("connection-bar-text", 4.5, REST, () => [...many(["status-danger", "text-secondary"], g(["surface-raised"])), ...on("text-tertiary", g(LEVELS))]),
    floor("connection-bar-marks", 3, REST, () => [...many(STATUS, g(["surface-raised"])), ...on("border-input", g(LEVELS))]),
    floor("status-dots", 3, REST, () => many(STATUS, g(SURFACES))),
    floor("warning-washes", 3, REST, () => on("status-warning", [...g(SURFACES), ...washed(g(SURFACES))])),
    floor("warning-audit", 3, REST, () => on("status-warning", washed(g(["surface-sunken", "surface-sunken-strong"]), ["state-selected"]))),
    floor("text-washes", 4.5, REST, () => many(["text-primary", "text-secondary"], washed(g(SURFACES)))),
    floor("danger-washes", 4.5, REST, () => on("status-danger", washed(g(SURFACES)))),
    floor("action-text", 4.5, REST, () => on("action-primary-text", g(["action-primary", "action-primary-hover", "action-primary-press"]))),
    floor("chosen-label", 4.5, REST, () => [
      ...on("text-primary", [["the pill", ["pill"]]]),
      ...on("text-secondary", [["the track", ["surface-sunken-strong"]]]),
      ...many(["text-primary", "text-secondary"], g(LEVELS)),
      ...on("text-primary", [["the current page's plate", ["surface-raised"]]]),
    ]),
    floor("amount", 4.5, REST, () => [
      ...on("action-primary-text@amount", g(["action-primary", "action-primary-hover", "action-primary-press"])),
      ...on("text-primary@amount", withWashes(g(SURFACES))),
    ]),
    floor("ghost-danger-full", 4.5, REST, () => on("text-secondary", g(SURFACES))),
    floor("switch-edge", 3, REST, () => many(["border-input", "text-secondary"], g(SURFACES))),
    floor("option-seat", 3, REST, () => [
      ...on("action-primary-text", g(["action-primary"])),
      ...on("action-primary", washed(g(LEVELS), ["state-selected"])),
    ]),
    {
      id: "page-darkest", kind: "order", modes: REST,
      seqs: () => ["surface-raised", "surface-overlay", "surface-top"].map((s) => ({ on: s, pairs: [{ fg: ["surface-page"], bg: ["black"] }, { fg: [s], bg: ["black"] }], orEqual: true })),
    },

    // ---- Surface levels, the rim, kbd chips ----
    floor("kbd-rows", 4.5, REST, () => g(ROW_SURFACES).flatMap(([n, s]) => [
      { on: `the kbd chip on ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] },
      ...WASHES.map((w) => ({ on: `the kbd chip over ${w} on ${n}`, fg: ["text-primary"], bg: ["surface-kbd", w, ...s] })),
    ])),
    floor("tertiary-promoted", 4.5, REST, () => on("text-secondary", washed(g([...ROW_SURFACES, "surface-well-2", "surface-well-3"])))),
    {
      id: "promotion-lift", kind: "step", floor: 1, strict: true, modes: REST,
      steps: () => washed(g([...ROW_SURFACES, "surface-well-2", "surface-well-3"])).map(([n, s]) => ({ on: n, num: { fg: ["text-secondary"], bg: s }, den: { fg: ["text-tertiary"], bg: s } })),
    },
    {
      id: "press-step", kind: "floor", floor: 1.5, modes: REST,
      pairs: () => [{ on: "action-primary-hover", fg: ["action-primary-press"], bg: ["action-primary-hover"] }],
    },

    // ---- The menus round: the plate, the lift ----
    floor("plate-inks", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...many(["text-primary", "text-secondary", "status-danger"], [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]),
    ])),
    {
      id: "menu-lift", kind: "step", floor: 1.29, modes: REST,
      steps: (theme) => [1, 2, 3].map((level) => ({ on: `level ${level}`, num: { fg: ["text-primary"], bg: plateOf(theme, level) }, den: { fg: ["text-secondary"], bg: [`surface-${level}`] } })),
    },
    floor("group-hint", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...on("text-tertiary", [[`level ${level}`, [`surface-${level}`]]]),
      ...on("text-secondary", [[`the plate at level ${level}`, plateOf(theme, level)]]),
    ])),
    {
      id: "hint-lift", kind: "step", floor: 1, strict: true, modes: REST,
      steps: (theme) => [1, 2, 3].map((level) => ({ on: `the plate at level ${level}`, num: { fg: ["text-secondary"], bg: plateOf(theme, level) }, den: { fg: ["text-tertiary"], bg: plateOf(theme, level) } })),
    },
    floor("kbd-plate", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      { on: `the kbd chip on the plate at level ${level}`, fg: ["text-primary"], bg: ["surface-kbd", ...plateOf(theme, level)] },
      { on: `the kbd chip on level ${level}`, fg: ["text-secondary"], bg: ["surface-kbd", `surface-${level}`] },
    ])),
    {
      id: "rim-outranks", kind: "order", modes: REST,
      seqs: () => [{ on: "level 1", pairs: [{ fg: ["surface-1"], bg: ["surface-page"] }, { fg: ["border-rim", "surface-1"], bg: ["surface-page"] }] }],
    },
    {
      id: "dark-plate-lift", kind: "order", modes: REST, themes: ["dark"],
      seqs: (theme) => [1, 2, 3].map((level) => ({ on: `level ${level}`, pairs: [{ fg: [PLATE_BASE[level]], bg: ["black"] }, { fg: plateOf(theme, level), bg: ["black"] }] })),
    },
    floor("focus-band", 3, REST, (theme) => on("border-focus", theme === "dark"
      ? [["band fill surface-2", ["surface-2"]], ["band fill surface-3", ["surface-3"]], ["border-rim-top over surface-1", ["border-rim-top", "surface-1"]], ["border-rim-top over surface-2", ["border-rim-top", "surface-2"]], ["border-rim over surface-1", ["border-rim", "surface-1"]]]
      : [["band fill (white)", ["surface-1"]], ["border-rim over white", ["border-rim", "surface-1"]], ["page (surface-0)", ["surface-0"]]])),
    {
      id: "depth-dark", kind: "order", modes: REST, themes: ["dark"],
      seqs: () => [{ on: "levels 0 to 3", pairs: LEVELS.map((n) => ({ fg: [n], bg: ["black"] })) }],
    },
    {
      id: "depth-light", kind: "equal", modes: REST, themes: ["light"],
      equals: () => [{ on: "levels 1 and 2", a: ["surface-1"], b: ["surface-2"] }, { on: "levels 1 and 3", a: ["surface-1"], b: ["surface-3"] }],
    },
    {
      id: "depth-light-page", kind: "order", modes: REST, themes: ["light"],
      seqs: () => [{ on: "the page and level 1", pairs: [{ fg: ["surface-0"], bg: ["black"] }, { fg: ["surface-1"], bg: ["black"] }] }],
    },

    // ---- The smoked header ----
    floor("chrome-text", 4.5, REST, () => many(["text-primary", "text-secondary"], chrome)),
    floor("chrome-controls", 4.5, REST, () => chrome.flatMap(([n, s]) => [
      { on: `the hover wash over ${n}`, fg: ["text-primary"], bg: ["state-hover", ...s] },
      { on: `the selected wash over ${n}`, fg: ["text-primary"], bg: ["state-selected", ...s] },
      { on: `the kbd chip over ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] },
      { on: n, fg: ["status-danger"], bg: s },
    ])),
    floor("chrome-midpoint", 4.5, REST, () => [
      ...many(["text-primary", "text-secondary"], [...chrome, ...washed(chrome, ["state-selected"])]),
      ...on("text-tertiary", chrome),
    ]),
    {
      id: "chrome-promotion", kind: "step", floor: 1, strict: true, modes: REST,
      steps: () => washed(chrome, ["state-selected"]).map(([n, s]) => ({ on: n, num: { fg: ["text-secondary"], bg: s }, den: { fg: ["text-tertiary"], bg: s } })),
    },
    floor("chrome-focus", 3, REST, () => on("border-focus", chrome)),

    // ---- Callouts, toasts, the notification centre ----
    floor("callout-marks", 3, REST, () => many([...STATUS, "text-secondary"], g(["surface-1", "surface-2", "surface-3"]))),
    floor("callout-text", 4.5, REST, () => many(["status-danger", "text-primary", "text-secondary"], g(["surface-1", "surface-2", "surface-3"]))),
    floor("centre-marks", 3, REST, (theme) => [1, 2, 3].flatMap((level) => many(["text-primary", ...STATUS], [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]))),
    floor("centre-text", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...many(["text-primary", "text-secondary"], [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]),
      ...on("text-tertiary", [[`level ${level}`, [`surface-${level}`]]]),
    ])),
    {
      id: "unread-step", kind: "step", floor: 1.5, modes: REST,
      steps: () => [1, 2, 3].map((level) => ({ on: `level ${level}`, num: { fg: ["text-primary"], bg: [`surface-${level}`] }, den: { fg: ["text-secondary"], bg: [`surface-${level}`] } })),
    },
    floor("toast-marks", 3, REST, () => many([...STATUS, "text-tertiary"], g(["surface-1"]))),
    floor("toast-text", 4.5, REST, () => many(["status-danger", "text-primary", "text-secondary"], g(["surface-1"]))),
    floor("skip-link-text", 4.5, REST, () => on("text-primary", g(["surface-3"]))),
    floor("skip-link-ring", 3, REST, () => on("border-focus", g(["surface-3", ...SURFACES]))),

    // ---- Figures and transcripts ----
    floor("meter-marks", 3, REST, () => [...many(["border-input", "text-primary", "text-secondary"], g(SURFACES)), ...on("text-secondary", g(LEVELS))]),
    floor("meter-words", 4.5, REST, () => on("text-secondary", g(SURFACES))),
    floor("source-line", 4.5, REST, () => on("text-tertiary", g(SURFACES))),
    floor("transcript-marks", 3, REST, () => many(["status-success", "status-warning"], g(WELLS))),
    floor("transcript-text", 4.5, REST, () => many(["status-danger", "text-primary", "text-secondary"], g(WELLS))),

    // ---- A code block's marked lines (DECISIONS 488, section 10): three opaque bands, one value a theme, the same on every well. On a band tertiary ink steps
    // to secondary (comments and the line number), so primary, secondary and the four syntax hues are its text; each band's sign is its mark. Both modes:
    // more contrast moves no band, and a palette never sets one (they are not hooks), so a palette's effective statuses and inks are proved on them here. ----
    floor("code-line-text", 4.5, BOTH, () => many(["text-primary", "text-secondary", "syntax-keyword", "syntax-string", "syntax-constant", "syntax-function"], g(CODE_LINES))),
    floor("code-line-signs", 3, BOTH, () => [...on("status-success", g(["code-line-added"])), ...on("status-danger", g(["code-line-removed"])), ...on("text-secondary", g(["code-line-highlight"]))]),

    // ---- Charts ----
    floor("chart-roles", 3, REST, () => LEVELS.flatMap((level) => {
      const grounds = [["the level", [level]], ["the band", ["chart-band", level]], ["the plate", ["state-selected", level]]];
      return [...many(["chart-observed", "chart-plan", "chart-missing"], grounds.map(([n, s]) => [`${n} at ${level}`, s])), ...many(["chart-baseline", "border-focus"], [grounds[0], grounds[2]].map(([n, s]) => [`${n} at ${level}`, s]))];
    })),
    floor("chart-lit", 3, REST, () => LEVELS.flatMap((level) => many(LIT, [[level, [level]], [`the picked day's plate at ${level}`, ["state-selected", level]]]))),
    {
      id: "chart-lit-order", kind: "order", modes: REST,
      seqs: () => [{ on: "surface-1", pairs: [...LIT].reverse().map((n) => ({ fg: [n], bg: ["surface-1"] })) }],
    },
    floor("chart-text", 4.5, REST, () => many(["chart-axis", "text-secondary", "text-primary"], g(LEVELS))),
    {
      id: "observed-plan", kind: "step", floor: 1.5, modes: REST,
      steps: () => [{ on: "surface-1", num: { fg: ["chart-observed"], bg: ["surface-1"] }, den: { fg: ["chart-plan"], bg: ["surface-1"] } }],
    },
    floor("heat-marks", 3, REST, () => many([...HEAT, ...STATUS], g(LEVELS))),
    floor("heat-disc", 3, REST, () => LEVELS.flatMap((level) => [
      { on: level, fg: ["chart-observed"], bg: [level] },
      ...HEAT.map((heat) => ({ on: `${heat} over ${level}`, fg: [level], bg: [heat, level] })),
    ])),
    {
      id: "heat-order", kind: "order", modes: REST,
      seqs: () => [{ on: "surface-1", pairs: HEAT.map((n) => ({ fg: [n], bg: ["surface-1"] })) }],
    },

    // ---- Two-line rows, the command list, the search band ----
    floor("description", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...on("text-tertiary", [[`level ${level}`, [`surface-${level}`]]]),
      ...on("text-secondary", [[`the plate at level ${level}`, plateOf(theme, level)], [`level ${level}`, [`surface-${level}`]]]),
    ])),
    floor("chevron", 3, REST, (theme) => [1, 2, 3].flatMap((level) => on("text-secondary", [[`level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, plateOf(theme, level)]]))),
    floor("search-band-text", 4.5, REST, () => [1, 2, 3].flatMap((level) => many(["text-tertiary", "text-primary"], [[`the band over level ${level}`, [`surface-${Math.min(level + 1, 3)}`]]]))),
    floor("search-band-ring", 3, REST, () => [1, 2, 3].flatMap((level) => on("border-focus", [[`the band over level ${level}`, [`surface-${Math.min(level + 1, 3)}`]]]))),

    // ---- Display states ----
    floor("page-plate", 4.5, REST, (theme) => many(["text-primary", "text-secondary"], [["the page plate", solidOf(theme, 0)]])),
    floor("page-plate-step", 1.1, REST, (theme) => [{ on: "the page", fg: solidOf(theme, 0), bg: ["surface-page"] }]),
    floor("not-observed", 4.5, REST, () => [...on("text-tertiary", g(LEVELS)), ...on("text-secondary", washed(g(LEVELS)))]),
    floor("toggle-inks", 4.5, REST, () => [0, 1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary"], [[`the latched fill at level ${level}`, latchedOf(level)]]))),
    // The ink step (T10 build answer 5): the latched label's primary ink against the resting label's ink, written on the level so the ground cancels.
    // It was 1.29 on the plate (DECISIONS 166), a fill no toggle has painted since #183; no fill one rung above the plate can hold that in dark. The
    // resting ink is the one a resting Ghost paints (fix pass 2): a palette's `button.ghost.ink` where it sets one, else secondary ink.
    {
      id: "toggle-step", kind: "step", floor: 1.5, modes: REST,
      steps: () => [0, 1, 2, 3].map((level) => ({ on: `level ${level}`, num: { fg: ["text-primary"], bg: [`surface-${level}`] }, den: { fg: ["ghost-ink"], bg: [`surface-${level}`] } })),
    },
    floor("toggle-plate-step", 1.1, REST, () => [0, 1, 2, 3].flatMap((level) => [
      { on: `level ${level}`, fg: latchedOf(level), bg: [`surface-${level}`] },
      { on: `plate-${level}`, fg: latchedOf(level), bg: [`plate-${level}`] },
    ])),
    floor("choice-card-text", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => [
      ...many(["text-primary", "text-secondary"], [[`the card at level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, solidOf(theme, level)]]),
      ...on("action-primary-text", [["action-primary", ["action-primary"]]]),
    ])),
    floor("choice-card-box", 3, REST, (theme) => [1, 2, 3].flatMap((level) => [[`the card at level ${level}`, [`surface-${level}`]], [`the plate at level ${level}`, solidOf(theme, level)]].flatMap(([n, s]) => [
      { on: `the raised box on ${n}`, fg: ["border-input", "surface-raised"], bg: ["surface-raised"], alt: { fg: ["border-input", "surface-raised"], bg: s } },
      { on: n, fg: ["action-primary"], bg: s },
    ]))),
    floor("pending-ring", 3, REST, () => on("text-secondary", g(LEVELS))),

    // ---- Art ----
    {
      id: "art-order", kind: "order", modes: REST,
      seqs: () => [{ on: "art-field", pairs: ["art-tone-1", "art-tone-2", "art-tone-3", "art-tone-4", "art-mark"].map((n) => ({ fg: [n], bg: ["art-field"] })) }],
    },
    floor("quiet-limit-text", 4.5, REST, () => [...many(["text-primary", "text-secondary"], g(["art-quiet-limit"])), ...on("text-primary", washed(g(["art-quiet-limit"]), ["state-selected", "state-hover"]))]),
    floor("quiet-limit-ring", 3, REST, () => on("border-focus", g(["art-quiet-limit"]))),
    floor("ambient-mark", 3, REST, () => on("art-tone-4", g(["art-field", "art-tone-1", "art-tone-2"]))),
    floor("ambient-floor", 1.02, REST, () => on("art-tone-4@0.2", g(["art-field", "art-tone-1", "art-tone-2"])), { strict: true }),

    // ---- More contrast ----
    floor("more-text", 4.5, ["more"], () => many(["text-primary", "text-secondary", "text-tertiary", "status-danger", "syntax-comment"], g([...SURFACES, ...LEVELS]))),
    floor("more-washes", 4.5, ["more"], () => [
      ...many(["text-primary", "text-secondary", "status-danger", "text-tertiary"], washed(g([...ROW_SURFACES, "surface-well-2", "surface-well-3"]))),
      { on: "the pill", fg: ["text-primary"], bg: ["pill"] },
      { on: "the track", fg: ["text-secondary"], bg: ["surface-sunken-strong"] },
    ]),
    floor("more-lines", 3, ["more"], () => [
      ...many(["border-hairline", "border-rim", "border-rim-top", "border-divider", "border-field", "border-hover"], [...g([...SURFACES, ...LEVELS]), ...washed(g(["surface-page"]))]),
      { on: "the pill's track", fg: ["border-hairline"], bg: ["surface-sunken-strong"] },
    ]),
    {
      id: "more-field-strongest", kind: "order", modes: ["more"],
      seqs: () => SURFACES.flatMap((s) => ["border-hairline", "border-rim", "border-divider"].map((line) => ({ on: `${line} on ${s}`, pairs: [{ fg: [line], bg: [s] }, { fg: ["border-field"], bg: [s] }] }))),
    },
    {
      id: "more-hover-edge", kind: "order", modes: ["more"],
      seqs: () => [...SURFACES, ...LEVELS].map((s) => ({ on: s, pairs: [{ fg: ["border-hairline"], bg: [s] }, { fg: ["border-hover"], bg: [s] }], orEqual: true })),
    },
    floor("more-hover-floor", 3, ["more"], () => on("border-hover", g([...SURFACES, ...LEVELS]))),
    {
      id: "more-ink-equal", kind: "equal", modes: ["more"],
      equals: () => [{ on: "tertiary and secondary ink", a: ["text-tertiary"], b: ["text-secondary"] }],
    },

    // ---- Overlays and search; logs, status and forms ----
    floor("overlays-text", 4.5, REST, () => [...on("text-tertiary", g(LEVELS)), ...many(["text-secondary", "text-primary"], washed(g(LEVELS)))]),
    floor("overlays-lines", 3, REST, () => many(["border-input", "border-focus"], g(LEVELS))),
    floor("search-detail", 4.5, REST, () => many(["text-tertiary", "text-secondary"], washed(g(["surface-1"]), ["state-hover"]))),
    floor("logs-text", 4.5, REST, () => [
      ...on("text-tertiary", g(LEVELS)),
      ...many(["text-secondary", "text-primary"], washed(g(LEVELS), ["state-hover"])),
      ...on("status-danger", g(["surface-page"])),
      ...on("text-primary", g(["surface-raised"])),
    ]),
    floor("logs-marks", 3, REST, () => many(["text-tertiary", "text-secondary", "text-primary", "border-input", "border-focus"], g(LEVELS))),

    // ---- Diagrams ----
    floor("diagram-lines", 3, BOTH, () => many(["diagram-edge-main", "diagram-edge", "diagram-edge-dim", "diagram-structure"], g(LEVELS))),
    floor("diagram-label", 4.5, REST, () => on("diagram-edge", g(LEVELS))),
    floor("focal-ink", 4.5, REST, () => many(["diagram-focal-ink", "diagram-focal-ink@amount"], g(["diagram-focal"]))),
    floor("focal-fill", 3, REST, () => on("diagram-focal", g(LEVELS))),
    floor("focal-rule", 3, ["more"], () => on(["diagram-focal-rule", "diagram-focal"], g(["diagram-focal"]))),
    floor("node-text", 4.5, REST, () => many(["text-primary", "text-secondary", "text-tertiary"], g(LEVELS.slice(1)))),
    floor("traced", 3, REST, () => on("diagram-edge-dim", g(LEVELS))),
    floor("arrival-rim", 3, REST, () => on("diagram-hit", g(LEVELS))),
    floor("arrival-rim-more", 3, ["more"], () => LEVELS.map((level) => ({ on: `the resting rim over ${level}`, fg: ["diagram-hit", level], bg: ["border-rim", level] }))),
    floor("focal-step", 4.5, REST, () => many(["diagram-focal-ink", "diagram-focal-ink@amount"], g(["diagram-focal-hit"]))),

    // ---- The public plate ----
    floor("plates-inks", 4.5, REST, () => many(["text-primary", "text-secondary", "status-danger"], plates)),
    floor("plates-step", 1.1, REST, () => [0, 1, 2, 3].map((level) => ({ on: `surface-${level}`, fg: [`plate-${level}`], bg: [`surface-${level}`] })), { strict: true }),

    // ---- Batch B's seats ----
    floor("batch-b-lines", 3, BOTH, () => [
      ...many(["diagram-edge-main", "diagram-edge", "diagram-edge-dim", "diagram-structure"], g(LEVELS)),
      ...on("diagram-structure", g(["surface-1", "surface-0"])),
    ]),
    floor("text-art", 4.5, BOTH, () => many(["text-tertiary", "text-secondary", "text-primary"], g(["surface-sunken"]))),
    floor("linked-card", 4.5, ["more"], () => [
      ...many(["text-primary", "text-secondary"], washed(g(LEVELS), ["state-hover"])),
      ...washed(g(LEVELS), ["state-hover"]).map(([n, s]) => ({ on: n, fg: ["text-tertiary"], bg: s, alt: { fg: ["text-secondary"], bg: s } })),
    ]),

    // ---- Versions, runs, T1, t6, t4 ----
    floor("release", 4.5, REST, () => [...on("text-secondary", g(["plate-0", "plate-1", "surface-page", "surface-1"])), ...on("text-tertiary", g(["surface-page"]))]),
    floor("tail-first", 4.5, BOTH, () => many(["text-tertiary", "status-danger@0.88", "status-danger"], g([...SURFACES, ...LEVELS]))),
    floor("queued", 3, BOTH, () => on("text-secondary@0.65", g([...SURFACES, ...LEVELS]))),
    floor("connector", 3, REST, () => on("border-input", g([...SURFACES, ...LEVELS]))),
    floor("t1-marks", 3, REST, () => many(["text-tertiary", "text-secondary", "text-primary"], g([...SURFACES, ...LEVELS]))),
    floor("t1-idle-more", 3, ["more"], () => on("text-tertiary", g([...SURFACES, ...LEVELS]))),
    floor("t1-bar-line", 3, ["more"], () => on("border-hairline", g(["surface-page"]))),
    floor("t1-bar-ink", 4.5, ["more"], () => many(["text-primary", "text-secondary"], g(["surface-page"]))),
    floor("t6", 4.5, BOTH, (theme) => [
      ...on("text-tertiary", g([...WELLS, "surface-1", "surface-2", "surface-3"])),
      ...[1, 2, 3].flatMap((level) => many(["text-secondary", "text-primary"], [[`the lit plate at level ${level}`, plateOf(theme, level)]])),
    ]),
    floor("t4-dots", 3, BOTH, () => [
      ...many([...STATUS, "text-tertiary"], [["the track", ["surface-sunken-strong"]], ["the pill", ["pill"]]]),
      { on: "the track", fg: ["text-secondary"], bg: ["surface-sunken-strong"] },
      { on: "the pill", fg: ["text-primary"], bg: ["pill"] },
    ]),
    floor("t4-count", 4.5, BOTH, () => [...on("text-tertiary", g(LEVELS)), ...on("text-secondary", washed(g(LEVELS)))]),
    floor("t4-file", 4.5, BOTH, () => [...on("text-tertiary", g(["surface-raised"])), ...on("text-secondary", washed(g(["surface-raised"]), ["state-hover"]))]),

    // ---- Selected text ----
    floor("selection-ink", 4.5, BOTH, () => selectionGrounds().flatMap(([n, s]) => many(["selection-ink", "text-primary"], [[`the selection band over ${n}`, ["selection-fill", ...s]]]))),
    floor("selection-band", 1.5, BOTH, () => selectionGrounds().map(([n, s]) => ({ on: n, fg: ["selection-fill", ...s], bg: s }))),
    floor("selection-inverse-ink", 4.5, BOTH, () => [
      ...["action-primary", "action-primary-hover", "action-primary-press"].map((fill) => ({ on: `the inverse band over ${fill}`, fg: ["action-primary-text"], bg: ["selection-fill-inverse", fill] })),
      ...["diagram-focal", "diagram-focal-hit"].map((fill) => ({ on: `the inverse band over ${fill}`, fg: ["diagram-focal-ink"], bg: ["selection-fill-inverse", fill] })),
    ]),
    floor("selection-inverse-band", 1.5, BOTH, () => ["action-primary", "action-primary-hover", "action-primary-press", "diagram-focal", "diagram-focal-hit"].map((fill) => ({ on: fill, fg: ["selection-fill-inverse", fill], bg: [fill] }))),

    // ---- The press pairs ----
    floor("press-checked-edge", 3, BOTH, () => on("action-primary-press", g([...SURFACES, ...LEVELS]))),
    floor("press-checked-mark", 4.5, BOTH, () => on("action-primary-text", g(["action-primary-press"]))),
    floor("press-unchecked-edge", 3, BOTH, (theme) => on("text-secondary", [...g([...SURFACES, ...LEVELS]), ...washed(g([...SURFACES, ...LEVELS]), ["state-selected"]), ["the raised press fill", raisedPress(theme)]])),
    floor("press-washes", 4.5, BOTH, () => many(["text-primary", "text-secondary"], washed(g([...SURFACES, ...LEVELS]), ["state-selected"]))),
    floor("press-option-plate", 4.5, BOTH, (theme) => [1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary", "status-danger"], [[`the level ${level} plate`, plateOf(theme, level)]]))),
    floor("press-raised", 4.5, BOTH, (theme) => many(["text-primary", "text-secondary"], [["the raised press fill", raisedPress(theme)]])),

    // ---- Take A′, PR 1 (#183): a Secondary on its level's plate, at rest, hovered and pressed (the latched fill is the press fill) ----
    floor("secondary-inks", 4.5, BOTH, () => [0, 1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary", "text-primary@amount"], secondaryOn(level)))),
    floor("secondary-pill", 3, BOTH, () => [0, 1, 2, 3].flatMap((level) => [...on("border-input", secondaryOn(level).slice(0, 1)), ...on("text-secondary", secondaryOn(level).slice(2))])),
    // The hover fill (T10 build answer 4): the input boundary where the palette sets no surfaces (Basalt's own base included), secondary ink where it does.
    floor("secondary-pill-hover", 3, BOTH, () => [0, 1, 2, 3].flatMap((level) => on("border-input", secondaryOn(level).slice(1, 2))), { when: (ctx) => !ctx.has("neutral.surface") }),
    floor("secondary-pill-hover-ink", 3, BOTH, () => [0, 1, 2, 3].flatMap((level) => on("text-secondary", secondaryOn(level).slice(1, 2))), { when: (ctx) => ctx.has("neutral.surface") }),
    floor("secondary-edge-more", 3, ["more"], () => [0, 1, 2, 3].flatMap((level) => secondaryOn(level).flatMap(([n, fill], i) => {
      const edge = i === 0 ? "border-hairline" : "border-hover";
      return [{ on: n, fg: [edge, ...fill], bg: fill }, { on: `surface-${level} beside ${n}`, fg: [edge, ...fill], bg: [`surface-${level}`] }];
    }))),

    // ---- Blocks H3 (#186): the file drop on its raised box, and the file rows on levels 0 to 3 ----
    floor("file-drop-words", 4.5, BOTH, (theme) => many(["text-primary", "text-secondary"], [["surface-raised", ["surface-raised"]], ["the drag wash", raisedDrag(theme)], ["the raised press fill", raisedPress(theme)]])),
    floor("file-row-words", 4.5, BOTH, () => [...many(["text-primary", "text-secondary", "text-tertiary", "status-danger"], g(LEVELS)), ...on("status-danger", g(["surface-raised"]))]),
    floor("file-drop-rest-edge", 3, BOTH, () => on(["border-field", "surface-raised"], g(["surface-raised", ...LEVELS]))),
    floor("file-drop-edges", 3, BOTH, (theme) => [
      ...many(["text-secondary", "text-primary", "status-danger"], g(["surface-raised", ...LEVELS])),
      ...on("text-primary", [["the drag wash", raisedDrag(theme)]]),
      ...on("border-focus", g(LEVELS)),
    ]),
    // Under more contrast the hover edge and the press edge are primary ink.
    floor("file-drop-edges-more", 3, ["more"], (theme) => on("text-primary", [["surface-raised", ["surface-raised"]], ["the raised press fill", raisedPress(theme)]])),
    floor("file-row-marks", 3, BOTH, (theme) => [
      ...LEVELS.flatMap((level) => [
        { on: level, fg: ["border-input", level], bg: [level] },
        { on: `the track over ${level}`, fg: ["action-primary"], bg: ["border-input", level] },
      ]),
      ...many(["text-secondary", "status-danger"], g(LEVELS)),
      ...on("text-secondary", [["surface-raised", ["surface-raised"]], ["the drag wash", raisedDrag(theme)]]),
    ]),

    // ---- The messenger (#193; its contrast tests, merged into T10): yours on the level's plate, theirs on its surface, each also under the selected wash ----
    floor("messenger-yours-inks", 4.5, REST, () => [0, 1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary"], [[`plate-${level}`, [`plate-${level}`]], [`state-selected over plate-${level}`, latchedOf(level)]]))),
    floor("messenger-theirs-inks", 4.5, REST, () => [1, 2, 3].flatMap((level) => many(["text-primary", "text-secondary"], [[`surface-${level}`, [`surface-${level}`]], [`state-selected over surface-${level}`, ["state-selected", `surface-${level}`]]]))),
    floor("messenger-failed-rim", 1.5, REST, () => [0, 1, 2, 3].flatMap((level) => on("status-danger@0.45", [[`plate-${level}`, [`plate-${level}`]]])), { strict: true }),
    floor("messenger-danger", 3, REST, () => [
      ...[0, 1, 2, 3].flatMap((level) => on("status-danger", [[`plate-${level}`, [`plate-${level}`]], [`state-selected over plate-${level}`, latchedOf(level)]])),
      ...on("status-danger", g(LEVELS)),
    ]),
    floor("messenger-not-sent", 4.5, REST, () => on("status-danger", g(LEVELS))),
    floor("messenger-links", 3, REST, () => [
      ...[0, 1, 2, 3].flatMap((level) => [
        ...on("border-input", [[`plate-${level}`, [`plate-${level}`]]]),
        ...on("text-secondary", [[`state-selected over plate-${level}`, latchedOf(level)]]),
        ...on("border-focus", [[`plate-${level}`, [`plate-${level}`]], [`state-selected over plate-${level}`, latchedOf(level)]]),
      ]),
      ...[1, 2, 3].flatMap((level) => many(["border-input", "border-focus"], [[`surface-${level}`, [`surface-${level}`]], [`state-selected over surface-${level}`, ["state-selected", `surface-${level}`]]])),
    ]),
    // Selected text in a bubble (T10 build answer 7, closed by the chat round's PR 4): primary ink on the bubble's own band over the fill, the arrived fill and
    // the well, yours and theirs, at every level, and the band 1.5:1 from each of those grounds. A gate under every palette. The band is the bubble's (the
    // stylesheet's `--_selection`): black at 24% in light, white at 18% in dark, weaker than the page's 24% in dark, so the arrived plate's 8.06:1 primary ink
    // keeps 4.5:1 on it on every swept ground (4.90:1 at worst) and the band stays 1.63:1 or more from its ground; nothing moves in the derivation.
    floor("messenger-selection", 4.5, REST, (theme) => bubbleSelection(theme).map(({ name, stack }) => ({ on: `the selection band over ${name}`, fg: ["text-primary"], bg: [bubbleBand(theme), ...stack] }))),
    floor("messenger-selection-band", 1.5, REST, (theme) => bubbleSelection(theme).map(({ name, stack }) => ({ on: name, fg: [bubbleBand(theme), ...stack], bg: stack }))),
    floor("messenger-quote", 4.5, REST, (theme) => [1, 2, 3].flatMap((level) => on("text-secondary", [
      ["your well", theme === "light" ? ["surface-raised"] : [`surface-${Math.min(3, level + 1)}`]],
      ["their well", theme === "light" ? ["surface-sunken-strong"] : [`surface-${Math.min(3, level + 1)}`]],
    ]))),

    // ---- The quiet dash (#197; the owner's picks, 29 Nov, Build A): under a drag the file targets' edge is a 1px dash in the resting edge's ink over the box's
    // own fill, on the drag wash over surface-raised (FileDrop, FileInput) and over surface-1 (the skill's file field); primary ink under more contrast ----
    // T10 build answer 8: the dash is the field's edge ink (an alpha colour) stroked inside the box, over the drag wash, so it is measured on that stack
    // (border-field over the wash over the ground), not over the resting fill. It gates Basalt and every palette.
    floor("file-drop-dash", 3, REST, (theme) => ["surface-raised", "surface-1"].map((ground) => {
      const wash = [theme === "dark" ? "neutral-100@0.06" : "neutral-0@0.04", ground];
      return { on: `the drag wash over ${ground}`, fg: ["border-field", ...wash], bg: wash };
    })),
    floor("file-drop-dash-more", 3, ["more"], (theme) => on("text-primary", ["surface-raised", "surface-1"].map((ground) => [`the drag wash over ${ground}`, [theme === "dark" ? "neutral-100@0.06" : "neutral-0@0.04", ground]]))),

    // ---- Blocks H1, the calendar (#188; its contrast tests, merged into T10): the grid on levels 0 to 3, the chosen day on the level's plate ----
    floor("calendar-texts", 4.5, BOTH, () => [0, 1, 2, 3].flatMap((level) => [
      ...on("text-primary", [[`plate-${level}`, [`plate-${level}`]]]),
      ...many(["text-tertiary", "text-secondary"], [[`surface-${level}`, [`surface-${level}`]]]),
      ...on("text-secondary", [[`state-hover over surface-${level}`, ["state-hover", `surface-${level}`]]]),
    ])),
    floor("calendar-marks", 3, BOTH, () => [0, 1, 2, 3].flatMap((level) => many(["border-focus", "text-secondary", "text-primary"], [[`surface-${level}`, [`surface-${level}`]], [`plate-${level}`, [`plate-${level}`]]]))),
    floor("calendar-plate-hairline", 3, ["more"], () => [0, 1, 2, 3].flatMap((level) => on("border-hairline", [[`plate-${level}`, [`plate-${level}`]]]))),

    // ---- Guards (T10): the ink order on every level ----
    {
      id: "ink-order", kind: "order", modes: REST,
      seqs: () => [...LEVELS, "surface-sunken", "surface-sunken-strong"].map((s) => ({ on: s, pairs: ["text-disabled", "text-tertiary", "text-secondary", "text-primary"].map((n) => ({ fg: [n], bg: [s] })) })),
    },
    {
      id: "ink-order-more", kind: "order", modes: ["more"],
      seqs: () => [...LEVELS, "surface-sunken", "surface-sunken-strong"].map((s) => ({ on: s, pairs: ["text-secondary", "text-primary"].map((n) => ({ fg: [n], bg: [s] })) })),
    },

    // ---- T10, named by the check: kbd text on every well, plate and the chrome; the count and note; a palette's primary fills under their band ----
    floor("kbd-everywhere", 4.5, REST, () => [
      ...g(["surface-well-2", "surface-well-3"]).flatMap(([n, s]) => [{ on: `the kbd chip on ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] }, ...WASHES.map((w) => ({ on: `the kbd chip over ${w} on ${n}`, fg: ["text-primary"], bg: ["surface-kbd", w, ...s] }))]),
      ...plates.map(([n, s]) => ({ on: `the kbd chip on ${n}`, fg: ["text-primary"], bg: ["surface-kbd", ...s] })),
      ...chrome.map(([n, s]) => ({ on: `the kbd chip over ${n}`, fg: ["text-secondary"], bg: ["surface-kbd", ...s] })),
    ]),
    floor("primary-count", 4.5, BOTH, () => primaryFills().flatMap((fill) => [
      { on: fill, fg: ["on-ink"], bg: [fill] },
      { on: fill, fg: ["on-ink-quiet"], bg: [fill] },
    ]), { gate: "palette" }),
    floor("primary-selection", 4.5, BOTH, () => ["hook:button.primary.fill", "hook:button.primary.fillHover", "hook:button.primary.fillPress"].map((fill) => ({ on: `the chosen band over ${fill.slice(5)}`, fg: ["hook:button.primary.ink"], bg: ["primary-band", fill] })), { when: (ctx) => ctx.has("button.primary.fill") }),
    floor("primary-selection-band", 1.5, BOTH, () => ["hook:button.primary.fill", "hook:button.primary.fillHover", "hook:button.primary.fillPress"].map((fill) => ({ on: fill.slice(5), fg: ["primary-band", fill], bg: [fill] })), { when: (ctx) => ctx.has("button.primary.fill") }),

    // ---- The confirmation ink (DECISIONS 468): a glyph at 3:1 on every level and well, each under the two washes, and every Secondary plate at rest,
    // hovered and pressed (ghost and outline press to the washes over a level, already in the list) ----
    // Basalt's own base only: under a palette the check is the palette's mark (its hook row) or its own ink (currentColor), never Basalt's blue.
    floor("confirm-glyph", 3, REST, () => on("confirm-glyph", withWashes(g([...SURFACES, ...LEVELS, "plate-0", "plate-1", "plate-2", "plate-3"]))), { when: (ctx) => Boolean(ctx.basalt) }),

    // ---- accents.test.mjs: each accent class Basalt ships, on every surface and wash ----
    floor("accent-class", 4.5, REST, (theme, ctx) => (ctx?.accentClasses ?? []).flatMap((name) => on(`accent-${name}`, withWashes(g([...LEVELS, ...SURFACES])))), { advisory: "accent" }),

    ...hookRows(),
  ];
  return rows;
}

/** Selected text in a message bubble (chat PR 4): the bubble's band, black at 24% in light (the page's) and white at 18% in dark. */
const bubbleBand = (theme) => (theme === "light" ? "selection-fill" : "neutral-100@0.18");

/** The grounds of a bubble's bare words: yours on the plate, the arrived plate and the well at levels 0 to 3; theirs on the surface and the arrived surface at 1 to 3. */
function bubbleSelection(theme) {
  const well = (level) => (theme === "light" ? ["surface-raised"] : [`surface-${Math.min(3, level + 1)}`]);
  return [0, 1, 2, 3].flatMap((level) => {
    /** @type {{ name: string, stack: string[] }[]} */
    const grounds = [{ name: `plate-${level}`, stack: [`plate-${level}`] }, { name: `plate-${level} arrived`, stack: latchedOf(level) }, { name: `the well over plate-${level}`, stack: well(level + 1) }];
    if (level > 0) grounds.push({ name: `surface-${level}`, stack: [`surface-${level}`] }, { name: `surface-${level} arrived`, stack: ["state-selected", `surface-${level}`] });
    return grounds;
  });
}

/** The grounds selected text sits on: levels 0 to 3, sunken and sunken-strong, each also under the two washes, and the plates. */
function selectionGrounds() {
  return [...withWashes(g(ROW_SURFACES)), ...plates];
}

/** A Secondary's three fills at a level (#183): its plate, and the plate under the hover and the selected wash. */
/** @param {number} level @returns {[string, string[]][]} */
function secondaryOn(level) {
  return [[`plate-${level}`, [`plate-${level}`]], [`state-hover over plate-${level}`, ["state-hover", `plate-${level}`]], [`state-selected over plate-${level}`, latchedOf(level)]];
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
  const row = (id, floor, when, pairs) => ({ id: `hook:${id}`, kind: "floor", floor, modes: REST, when, pairs, hook: true });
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
    // (secondary-hover and secondary-press resolve either); the input boundary on rest (and on hover where the palette sets no surfaces), secondary ink
    // (the count pill's edge) on the press fill (and on hover where it does: T10 build answer 4).
    // With no fill its ink is proved on the plates and their hover and press fills.
    row("button.secondary.ink on its fills", 4.5, has("button.secondary.fill"), () => many([hook("button.secondary.ink"), `${hook("button.secondary.ink")}@amount`, "text-primary", "text-secondary"], secondaryFills)),
    row("border-input on the secondary fills", 3, has("button.secondary.fill"), () => on("border-input", secondaryFills.slice(0, 1))),
    row("the input boundary on the Secondary's hover fill", 3, both((c) => c.has("button.secondary.fill") && !c.has("neutral.surface")), () => on("border-input", secondaryFills.slice(1, 2))),
    { ...row("the count pill's edge on the hover fill (text-secondary)", 3, both((c) => c.has("button.secondary.fill") && c.has("neutral.surface")), () => on("text-secondary", secondaryFills.slice(1, 2))), subject: "the count pill's edge on the hover fill (text-secondary)" },
    { ...row("the count pill's edge on the press fill (text-secondary)", 3, has("button.secondary.fill"), () => on("text-secondary", secondaryFills.slice(2))), subject: "the count pill's edge on the press fill (text-secondary)" },
    row("button.secondary.ink", 4.5, both((c) => !c.has("button.secondary.fill") && c.has("button.secondary.ink")), () => many([hook("button.secondary.ink"), `${hook("button.secondary.ink")}@amount`], secondaryPlates)),
    // Outline's two edges are decorative, as the hairline is (#183): no 3:1 floor; they step under more contrast (MORE_CONTRAST_RESET).
    row("button.outline.ink", 4.5, has("button.outline.ink"), () => many([hook("button.outline.ink"), `${hook("button.outline.ink")}@amount`], S.all)),
    row("button.ghost.ink", 4.5, has("button.ghost.ink"), () => on(hook("button.ghost.ink"), S.all)),
    row("button.ghost.inkHover", 4.5, has("button.ghost.inkHover"), () => on(hook("button.ghost.inkHover"), S.all)),
    row("field.edge", 3, has("field.edge"), () => on(hook("field.edge"), S.all)),
    // T10 build answer 8: where a palette sets field.edge the file drop's dash under a drag is that colour, over the drag wash (surface-raised, surface-1).
    row("field.edge on the drag wash", 3, has("field.edge"), (theme) => ["surface-raised", "surface-1"].map((ground) => {
      const wash = [theme === "dark" ? "neutral-100@0.06" : "neutral-0@0.04", ground];
      return { on: `the drag wash over ${ground}`, fg: [hook("field.edge"), ...wash], bg: wash };
    })),
    row("field.edgeHover", 3, has("field.edgeHover"), () => on(hook("field.edgeHover"), S.all)),
    row("field.edgeActive", 3, has("field.edgeActive"), () => on(hook("field.edgeActive"), S.all)),
    // The confirmation mark (DECISIONS 468, question 8): a glyph at 3:1 (never text) on every level, well and wash, and on the Secondary's three fills at rest,
    // hovered and pressed: the palette's own where it sets a fill, else each plate and it under the two washes. Ghost and outline are transparent, so their
    // hover and press are the washes over a level, already in S.all.
    row("confirm.mark", 3, both((c) => c.has("confirm.mark") && !c.has("button.secondary.fill")), () => on(hook("confirm.mark"), [...S.all, ...secondaryPlates])),
    row("confirm.mark on the secondary fills", 3, both((c) => c.has("confirm.mark") && c.has("button.secondary.fill")), () => on(hook("confirm.mark"), [...S.all, ...secondaryFills])),
  ];
}

export { THEMES as PAIR_THEMES };
