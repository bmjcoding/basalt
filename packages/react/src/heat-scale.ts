// A heatmap's scale (cimip-gaps-3 T2, item 8): its levels' bounds, a value's level and the key's words, in a module of their own (the tests-resume run of 29
// Nov, engineering): heatmap.tsx draws, so it is a client module, and these are plain code a Server Component can call (README). Nothing runs at import.
import type { HeatmapDay } from "./heatmap";

declare const process: { env: { NODE_ENV?: string } };

// The words of a day not observed, as DescriptionList's (description-list.tsx, a client module, whose constant a Server Component would read as a reference).
const NOT_OBSERVED = "Not observed";

/** The lower bounds of levels 2, 3 and 4 when none are given: whole data takes floor(peak × k / 4) + 1; other data a quarter, a half and three quarters. */
export function heatBounds(values: ReadonlyArray<number>, thresholds?: readonly [number, number, number]): { bounds: [number, number, number]; whole: boolean; peak: number } {
  const peak = values.reduce((max, v) => Math.max(max, v), 0);
  const whole = values.every((v) => Number.isInteger(v));
  if (thresholds) return { bounds: [...thresholds] as [number, number, number], whole, peak };
  const bounds = [1, 2, 3].map((k) => (whole ? Math.floor((peak * k) / 4) + 1 : (peak * k) / 4)) as [number, number, number];
  return { bounds, whole, peak };
}

/** A value's level: 0 for zero (or less), else the highest level whose bound it reaches (1 under the first bound). */
export function heatLevel(value: number, bounds: readonly [number, number, number]): 0 | 1 | 2 | 3 | 4 {
  if (!(value > 0)) return 0;
  if (value >= bounds[2]) return 4;
  if (value >= bounds[1]) return 3;
  if (value >= bounds[0]) return 2;
  return 1;
}

/** The fewest decimal places, three at most, at which every bound (and 0) is written differently. */
function boundDecimals(bounds: readonly number[], locale: string | undefined) {
  for (let d = 0; d <= 3; d += 1) {
    const f = new Intl.NumberFormat(locale, { minimumFractionDigits: 0, maximumFractionDigits: d });
    const written = [0, ...bounds].map((b) => f.format(b));
    if (new Set(written).size === written.length) return d;
  }
  return 3;
}

export interface HeatKeyItem { level: 0 | 1 | 2 | 3 | 4 | "missing"; words: string }

/**
 * The key's items (exported for the tests): the ranges in words, never ends alone. A level no value can be in is left out, a range of one value is that
 * number, and no words repeat. A peak of 0 is the "0" item alone; a figure with every day missing is "Not observed" alone.
 */
export function heatKey(days: ReadonlyArray<HeatmapDay>, { thresholds, formatShort, locale }: { thresholds?: readonly [number, number, number]; formatShort?: (value: number) => string; locale?: string } = {}): HeatKeyItem[] {
  const observed = days.filter((d) => d.value !== null).map((d) => d.value as number);
  const missing = days.some((d) => d.value === null);
  const items: HeatKeyItem[] = [];
  if (observed.length) {
    const { bounds, whole, peak } = heatBounds(observed, thresholds);
    const short = formatShort ?? (whole ? (v: number) => new Intl.NumberFormat(locale).format(v) : ((d) => (v: number) => new Intl.NumberFormat(locale, { maximumFractionDigits: d }).format(v))(boundDecimals(bounds, locale)));
    if (process.env.NODE_ENV !== "production" && formatShort) {
      const written = bounds.map(short);
      if (new Set(written).size < written.length) console.warn("Basalt Heatmap: `formatShort` writes two neighbouring bounds alike; the key would repeat its words.");
    }
    items.push({ level: 0, words: short(0) });
    if (peak > 0) {
      const [b1, b2, b3] = bounds;
      if (whole) {
        const range = (from: number, to: number) => (to < from ? null : from === to ? short(from) : `${short(from)} to ${short(to)}`);
        const ranges: [1 | 2 | 3 | 4, string | null][] = [[1, range(1, b1 - 1)], [2, range(b1, b2 - 1)], [3, range(b2, b3 - 1)], [4, `${short(b3)} and over`]];
        for (const [level, words] of ranges) if (words !== null) items.push({ level, words });
      } else {
        const ranges: [1 | 2 | 3 | 4, string | null][] = [
          [1, b1 > 0 ? `Under ${short(b1)}` : null],
          [2, b2 > b1 ? `${short(b1)} to under ${short(b2)}` : null],
          [3, b3 > b2 ? `${short(b2)} to under ${short(b3)}` : null],
          [4, `${short(b3)} and over`],
        ];
        for (const [level, words] of ranges) if (words !== null) items.push({ level, words });
      }
    }
  }
  if (missing) items.push({ level: "missing", words: NOT_OBSERVED });
  // Never the same words twice.
  return items.filter((item, i) => items.findIndex((other) => other.words === item.words) === i);
}
