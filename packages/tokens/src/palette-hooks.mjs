// The palette's token hooks (cimip-gaps-3 T10, DECISIONS 422): which tokens a palette can set, and which follow them. One list, read by the tokens
// build (which wraps each token's declaration in its hook), the verifier, the derivation and the Swift generator, so none of them can fall behind.
// No dependencies and nothing run at import beyond defining constants.

/** The neutral hooks: [path in the definition, token]. Each group (surface, text, action, chart, art) is whole or absent in a definition. */
export const NEUTRAL_HOOKS = [
  ["neutral.surface.0", "surface-0"],
  ["neutral.surface.1", "surface-1"],
  ["neutral.surface.2", "surface-2"],
  ["neutral.surface.3", "surface-3"],
  ["neutral.surface.sunken", "surface-sunken"],
  ["neutral.surface.sunkenStrong", "surface-sunken-strong"],
  ["neutral.text.primary", "text-primary"],
  ["neutral.text.secondary", "text-secondary"],
  ["neutral.text.tertiary", "text-tertiary"],
  ["neutral.text.disabled", "text-disabled"],
  ["neutral.action.primary", "action-primary"],
  ["neutral.action.primaryHover", "action-primary-hover"],
  ["neutral.action.primaryPress", "action-primary-press"],
  ["neutral.action.primaryText", "action-primary-text"],
  ["neutral.chart.heat1", "chart-heat-1"],
  ["neutral.chart.heat2", "chart-heat-2"],
  ["neutral.chart.heat3", "chart-heat-3"],
  ["neutral.chart.heat4", "chart-heat-4"],
  ["neutral.chart.litTop", "chart-lit-top"],
  ["neutral.chart.litMid", "chart-lit-mid"],
  ["neutral.chart.litBase", "chart-lit-base"],
  ["neutral.art.tone1", "art-tone-1"],
  ["neutral.art.tone2", "art-tone-2"],
  ["neutral.art.tone3", "art-tone-3"],
  ["neutral.art.tone4", "art-tone-4"],
];

/** The neutral groups and their members, in the definition's order. */
export const NEUTRAL_GROUPS = {
  surface: ["0", "1", "2", "3", "sunken", "sunkenStrong"],
  text: ["primary", "secondary", "tertiary", "disabled"],
  action: ["primary", "primaryHover", "primaryPress", "primaryText"],
  chart: ["heat1", "heat2", "heat3", "heat4", "litTop", "litMid", "litBase"],
  art: ["tone1", "tone2", "tone3", "tone4"],
};

/** The status hooks: [path in the definition (a number of 0.005 lightness steps per theme), token]. */
export const STATUS_HOOKS = [
  ["status.danger", "status-danger"],
  ["status.warning", "status-warning"],
  ["status.success", "status-success"],
];

/** Every hooked token, in the order a palette block writes it. */
export const HOOKED_TOKENS = [...NEUTRAL_HOOKS, ...STATUS_HOOKS].map(([, token]) => token);

/**
 * Tokens that hold a hooked token's value by a primitive, so they would not follow it: each reads the hook of the token it equals, with its own
 * declaration as the fallback. The build throws if one stops resolving to that token's value. Per theme, because in dark several are aliases already.
 */
export const FOLLOWERS = {
  light: {
    "border-focus": "text-secondary",
    "ink-contrast": "text-secondary",
    "field-contrast": "text-secondary",
    "text-inverse": "action-primary-text",
    "art-field": "surface-0",
    "surface-placeholder": "surface-sunken-strong",
  },
  dark: {
    "text-inverse": "action-primary-text",
    "art-field": "surface-0",
    "surface-placeholder": "surface-3",
  },
};

/** The shadow whose second ring is the page colour as a literal: it reads surface-0's hook. */
export const HAIRLINE = { token: "shadow-hairline", layer: 1, follows: "surface-0" };

/** The two recipes that hold a literal (the plates and the chrome): a derived property, computed by paletteCss from the palette's surfaces. */
export const DERIVED_TOKENS = ["plate-0", "plate-1", "plate-2", "plate-3", "surface-chrome"];

/** The custom property a token's hook is. */
export const hookName = (token) => `--basalt-palette-${token}`;

/** The selected-text band a palette's primary fills take (computed, never set by an author): `initial` while both themes keep the inverse band. */
export const SELECTION_FILL = "--basalt-palette-primary-selection-fill";
/** The private ink of what a primary Button holds beside its label: every palette's block declares it, Basalt's `initial`. */
export const ON_INK = "--_basalt-palette-on-ink";
/** The private edge of a Secondary's count pill on its hover fill (T10 build answer 4): secondary ink in a palette that sets its own surfaces, `initial`
 * in every other block, Basalt's included. */
export const COUNT_EDGE_HOVER = "--_basalt-palette-count-edge-hover";

/**
 * A token sheet with every palette hook taken off: `var(--basalt-palette-<token>, X)` becomes `X`. With no palette the token sheet is the sheet
 * before T10, character for character once the wrappers are off: the tokens build asserts it, and the HTML skill's build runs it on every plain part.
 */
export function stripPaletteHooks(css) {
  const open = "var(--basalt-palette-";
  let out = css;
  for (let at = out.indexOf(open); at >= 0; at = out.indexOf(open, at)) {
    const comma = out.indexOf(", ", at);
    const close = out.indexOf(")", at);
    // A hook read with no fallback (a reader's own `var(--basalt-palette-x)`) is not a wrapper: leave it.
    if (comma < 0 || close < comma) {
      at += open.length;
      continue;
    }
    let depth = 1;
    let i = comma + 2;
    for (; i < out.length && depth > 0; i++) depth += out[i] === "(" ? 1 : out[i] === ")" ? -1 : 0;
    out = out.slice(0, at) + out.slice(comma + 2, i - 1) + out.slice(i);
  }
  return out;
}
