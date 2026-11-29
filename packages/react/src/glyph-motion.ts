// How core glyphs change into each other. The council allowed only these morphs (DECISIONS items 38, 54):
//   - rest <-> selected of one glyph, where the opening closes into the fill;
//   - a rotation group (the four arrows, the four chevrons, plus and close), which turns;
//   - the drawn pairs menu <-> close, play <-> pause, copy <-> check, chevron-down <-> download, plus <-> check and
//     chevron-right <-> check, both ways (the last two: DECISIONS 468).
// Every other change swaps at once: there are no neighbour morphs.
//
// A morph in flight keeps its identity: the two settled drawings it runs between, its kind, and how far along it is.
// What is on screen is always `between(from, to, e)`, so an interruption is judged against the flight, not against the
// in-between drawing, and the allow-list cannot be got round:
//   - a request for the target it is heading to does nothing;
//   - a request for the drawing it left runs back along the same path (a turn turns back; it never deforms);
//   - a request for another member of the rotation group it is turning in turns on from the angle on screen;
//   - anything else swaps at once.
// Reduced motion swaps at once (a toggle's seat crossfades instead: `Morphing`).
//
// A pair runs only between two unfilled drawings: a pair's frames carry no loops, so a filled end (held pause) would drop to its outline.
// A pair with a filled end is no morph, and swaps (DECISIONS 361).

import { settle, turn } from "./glyph";
import type { Drawing, GlyphData, GlyphSlot } from "./glyph";

/** A drawing together with which glyph it is a drawing of. */
export interface Endpoint extends Drawing {
  readonly name: string;
  readonly group: string | null;
}

// An app's glyph (`defineGlyph`) is named and grouped apart from the core set's, so it never takes a core drawn pair and turns only with its own group.
const own = (data: GlyphData, name: string) => (data.defined ? `defined:${name}` : name);

export function endpointOf(data: GlyphData, selected: boolean): Endpoint {
  return { ...settle(data, selected), name: own(data, data.name), group: data.group ? own(data, data.group) : null };
}

/** The identity of a settled state: the glyph and whether it is selected. */
export const keyOf = (data: GlyphData, selected: boolean) => `${own(data, data.name)}${selected ? ":selected" : ""}`;

export type MorphKind = "same" | "group" | "pair";

interface Pair {
  /** For each slot of the first glyph, the slot of the second it travels to. Absent: slot to the same slot. */
  readonly map?: readonly number[];
  /**
   * The slots of the first glyph whose partner is reversed by force, whatever the nearer-ends test says (DECISIONS 468, R4): a stroke that must
   * keep a joint joined when the nearer ends would split it. The same slots in either direction, since a reversal is its own inverse.
   */
  readonly flip?: readonly number[];
}

/** The drawn pairs, written first glyph > second. Built when asked, so loading this module does nothing. */
function pairs(): Readonly<Record<string, Pair>> {
  return {
    "menu>close": { map: [0, 2, 1, 3, 4, 5, 6, 7] },
    // play's upright to the left bar, the upper diagonal to the right bar; the lower diagonal departs to its middle (DECISIONS 361)
    "play>pause": { map: [0, 4, 1, 2, 3, 5, 6, 7] },
    "copy>check": {},
    "chevron-down>download": {},
    // The bar's end and the upright's foot both travel to the check's corner: the crossing slides from the centre to the corner (DECISIONS 468).
    "plus>check": {},
    // The upper arm becomes the long arm and the lower arm the short leg. The lower arm is reversed by force, so the chevron's point (15, 12) lands on the
    // check's corner (10, 18) on both strokes and the glyph turns a quarter clockwise as one joined shape (DECISIONS 468, R4).
    "chevron-right>check": { map: [1, 0, 2, 3, 4, 5, 6, 7], flip: [1] },
  };
}

/** The glyph names that morph into each other, in either direction: the drawn pairs, as [a, b]. */
export function drawnPairs(): ReadonlyArray<readonly [string, string]> {
  return Object.keys(pairs()).map((key) => key.split(">") as unknown as [string, string]);
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const lerpSlot = (a: GlyphSlot, b: GlyphSlot, t: number) => a.map((v, i) => lerp(v, b[i] as number, t)) as unknown as GlyphSlot;
const middle = (s: GlyphSlot): GlyphSlot => {
  const x = (s[0] + s[6]) / 2;
  const y = (s[1] + s[7]) / 2;
  return [x, y, x, y, x, y, x, y, 0];
};
const reversed = (s: GlyphSlot): GlyphSlot => [s[6], s[7], s[4], s[5], s[2], s[3], s[0], s[1], s[8]];

/** The slots of two different drawings, paired and eased to `e`: through the pair's map, nearer ends first (unless the pair flips the slot), arrivals and departures from their middles. */
function pairUp(from: readonly GlyphSlot[], to: readonly GlyphSlot[], pair: Pair | null, e: number) {
  const map = pair?.map;
  return from.map((p, i) => {
    let q = (map ? to[map[i] as number] : to[i]) as GlyphSlot;
    if (p[8] > 0 && q[8] > 0) {
      const d1 = Math.hypot(p[0] - q[0], p[1] - q[1]) + Math.hypot(p[6] - q[6], p[7] - q[7]);
      const d2 = Math.hypot(p[0] - q[6], p[1] - q[7]) + Math.hypot(p[6] - q[0], p[7] - q[1]);
      if (pair?.flip?.includes(i) || d2 < d1 - 1e-6) q = reversed(q);
    } else if (p[8] > 0) q = middle(p);
    else if (q[8] > 0) p = middle(q);
    return lerpSlot(p, q, e);
  });
}

/** The drawing between two endpoints at eased progress `e` (0 to 1). */
export function between(a: Endpoint, b: Endpoint, e: number, pair: Pair | null): Drawing {
  const f = lerp(a.f, b.f, e);
  const { loops, knock, cut, evenodd } = b;
  if (a.name === b.name) return { slots: a.slots.map((s, i) => lerpSlot(s, b.slots[i] as GlyphSlot, e)), angle: b.angle, f, loops, knock, cut, evenodd };
  // the shortest way round
  if (a.group && a.group === b.group) return { slots: b.slots, angle: a.angle + (((b.angle - a.angle + 540) % 360) - 180) * e, f, loops, knock, cut, evenodd };
  return { slots: pairUp(a.slots.map((s) => turn(s, a.angle)), b.slots.map((s) => turn(s, b.angle)), pair, e), angle: 0, f, loops: [], knock: [] };
}

/** Set up a morph: how it runs from `from` to `target`. A pair drawn one way runs the other way by permuting the source. */
export function prepare(from: Endpoint, target: Endpoint): { kind: MorphKind | null; from: Endpoint; pair: Pair | null } {
  if (from.name === target.name) return { kind: "same", from, pair: null };
  if (from.group && from.group === target.group) return { kind: "group", from, pair: null };
  // a pair's frames carry no fill (`between`), so a filled end is no pair
  if (from.f > 0 || target.f > 0) return { kind: null, from, pair: null };
  const table = pairs();
  const forward = table[`${from.name}>${target.name}`];
  const back = table[`${target.name}>${from.name}`];
  if (forward) return { kind: "pair", from, pair: forward };
  if (!back) return { kind: null, from, pair: null };
  const turned = from.slots.map((s) => turn(s, from.angle));
  const permuted = back.map ? back.map.map((j) => turned[j] as GlyphSlot) : turned;
  // The source is permuted into the target's slot order, so a back run needs no map; a forced reversal holds the same slots both ways (R4).
  return { kind: "pair", from: { slots: permuted, angle: 0, f: from.f, loops: [], knock: [], group: null, name: from.name }, pair: back.flip ? { flip: back.flip } : null };
}

export interface MorphClock {
  now(): number;
  raf(fn: (now: number) => void): number;
  caf(id: number): void;
}

interface Flight {
  readonly kind: MorphKind;
  readonly from: Endpoint;
  readonly to: Endpoint;
  readonly pair: Pair | null;
  /** Keys of the two settled states the flight runs between. `fromKey` is null for a turn begun mid-flight. */
  readonly fromKey: string | null;
  readonly toKey: string;
  readonly fromSettled: Endpoint | null;
  /** Eased progress, 0 (at `from`) to 1 (at `to`). */
  e: number;
  /** Where it is heading now: 1 for `to`, 0 for `from`. */
  heading: 0 | 1;
}

export interface MorphStatus {
  readonly key: string;
  readonly moving: boolean;
  readonly kind: MorphKind | null;
  readonly e: number | null;
}

export interface MorphController {
  /** Show a glyph, selected or not, morphing from what is on screen if the council allowed that morph. */
  go(data: GlyphData, selected: boolean, options: { duration: number; ease(t: number): number; reduced: boolean }): void;
  status(): MorphStatus;
  /** Stop any frame. */
  stop(): void;
}

/**
 * A morph's state machine. `draw` is called with each drawing to show; `clock` is the page's, or a virtual one in tests.
 * `start` is what is on screen first.
 */
export function createMorph(start: Endpoint, startKey: string, draw: (drawing: Drawing) => void, clock: MorphClock): MorphController {
  let current = start;
  let key = startKey;
  let flight: Flight | null = null;
  let frame = 0;

  const stop = () => {
    if (frame) clock.caf(frame);
    frame = 0;
  };
  const arrive = (endpoint: Endpoint, k: string) => {
    flight = null;
    current = endpoint;
    key = k;
    draw(endpoint);
  };

  /** Run a flight from its progress to `end` (1 forward, 0 back), over the share of the duration left. */
  const run = (f: Flight, end: 0 | 1, duration: number, ease: (t: number) => number) => {
    flight = f;
    f.heading = end;
    const e0 = f.e;
    const span = Math.abs(end - e0);
    const total = duration * span;
    const began = clock.now();
    const done = () => (end === 1 ? arrive(f.to, f.toKey) : arrive(f.fromSettled as Endpoint, f.fromKey as string));
    if (span < 1e-6) return done();
    const step = (now: number) => {
      const t = Math.min(1, (now - began) / total);
      f.e = e0 + (end - e0) * ease(t);
      if (t < 1) {
        draw(between(f.from, f.to, f.e, f.pair));
        frame = clock.raf(step);
      } else {
        frame = 0;
        done();
      }
    };
    frame = clock.raf(step);
  };

  return {
    go(data, selected, { duration, ease, reduced }) {
      const target = endpointOf(data, selected);
      const targetKey = keyOf(data, selected);
      const fl = flight;
      // A request for where it is already heading changes nothing: the ease-out is not restarted.
      if (fl && !reduced && duration > 0 && targetKey === (fl.heading === 1 ? fl.toKey : fl.fromKey)) return;
      stop();
      if (reduced || !duration) return arrive(target, targetKey);
      if (fl) {
        if (targetKey === fl.toKey) return run(fl, 1, duration, ease);
        if (targetKey === fl.fromKey) return run(fl, 0, duration, ease);
        if (fl.kind === "group" && target.group && target.group === fl.to.group) {
          const d = between(fl.from, fl.to, fl.e, fl.pair);
          const here: Endpoint = { ...d, slots: fl.to.slots, group: fl.to.group, name: `~${fl.to.name}` };
          return run({ kind: "group", from: here, to: target, pair: null, fromKey: null, toKey: targetKey, fromSettled: null, e: 0, heading: 1 }, 1, duration, ease);
        }
        return arrive(target, targetKey);
      }
      if (targetKey === key) return arrive(target, targetKey);
      const prep = prepare(current, target);
      if (!prep.kind) return arrive(target, targetKey);
      run({ kind: prep.kind, from: prep.from, to: target, pair: prep.pair, fromKey: key, toKey: targetKey, fromSettled: current, e: 0, heading: 1 }, 1, duration, ease);
    },
    status: () => ({ key, moving: !!flight, kind: flight ? flight.kind : null, e: flight ? flight.e : null }),
    stop,
  };
}

