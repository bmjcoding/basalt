// The colour arithmetic (cimip-gaps-3 T9 and T10; moved here unchanged for the chat round's PR 4, the decision's section 4.3): sRGB floats [r, g, b, a],
// OKLab and OKLCH, with no dependencies. `palettes.js` re-exports every function it exported before, so its output is the same; the message tint
// (message-tint.js) imports this module alone, so a page that tints a thread never loads the palette verifier or its emitters. Nothing runs at import.

/** `#rrggbb` as sRGB floats. */
export const fromHex = (hex) => [parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255, 1];
const byte = (v) => Math.round(Math.min(1, Math.max(0, v)) * 255);
/** sRGB floats as `#rrggbb`, each channel rounded to 8 bits. */
export const toHex = (c) => `#${c.slice(0, 3).map((v) => byte(v).toString(16).padStart(2, "0")).join("")}`;
/** `top` drawn over `under` (opaque), in sRGB, as a browser composites it. */
export const over = (top, under) => {
  const a = top[3] ?? 1;
  return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
};
export const withAlpha = (c, a) => [c[0], c[1], c[2], a];
const linear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
export const gamma = (v) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);
const luminance = (c) => 0.2126 * linear(c[0]) + 0.7152 * linear(c[1]) + 0.0722 * linear(c[2]);
/** The WCAG ratio, raw: never rounded, so 4.499 never passes as 4.5. */
export const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const oklab = (c) => {
  const [r, g, b] = c.slice(0, 3).map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s];
};
/** The Euclidean distance in OKLab (ΔEok), as the accent classes are measured. */
export const deltaEok = (a, b) => {
  const [x, y] = [oklab(a), oklab(b)];
  return Math.hypot(x[0] - y[0], x[1] - y[1], x[2] - y[2]);
};
/** An sRGB colour's OKLCH [L, C, h]. */
export const toOklch = (c) => {
  const [L, A, B] = oklab(c);
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
};
function oklchToLinear([L, C, h]) {
  const rad = (h * Math.PI) / 180;
  const a = C * Math.cos(rad);
  const b = C * Math.sin(rad);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const inGamut = (lch) => oklchToLinear(lch).every((v) => v >= -1e-7 && v <= 1 + 1e-7);
/** Into sRGB with lightness and hue held: chroma bisected in 28 fixed steps. */
export function fitChroma([L, C, h]) {
  const l = Math.min(1, Math.max(0, L));
  const hue = ((h % 360) + 360) % 360;
  if (inGamut([l, Math.max(0, C), hue])) return [l, Math.max(0, C), hue];
  let lo = 0;
  let hi = Math.max(0, C);
  for (let i = 0; i < 28; i++) {
    const mid = (lo + hi) / 2;
    if (inGamut([l, mid, hue])) lo = mid;
    else hi = mid;
  }
  return [l, lo, hue];
}
/** An OKLCH colour as `#rrggbb`, fitted into sRGB first. */
export function oklchToHex(lch) {
  return toHex([...oklchToLinear(fitChroma(lch)).map((v) => gamma(Math.min(1, Math.max(0, v)))), 1]);
}
