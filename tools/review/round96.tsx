// Round 96: deriving and swapping tokens (cimip-gaps-3 T10, DECISIONS 422; Neon drafted, Astra checked, Fable decided and revised after the final
// positions). The default beside itself (the proof: Basalt with no palette, with an explicit basalt root, and a basalt scope inside a tint), then palettes
// derivePalette made (blue haze, the strong blue, haze with an accent) in two unlike domains, a tide gauge's console and a bakery's orders, with synthetic
// data, and the refused case (a pale underline pinned with correction off) as the verifier reports it. Basalt ships no palette and no builder: every
// palette here is a test example, derived when the round draws, proved by the same verifier an app calls. Every palette is a scope (PaletteScope), so the
// walkthrough page itself stays Basalt. Built by Opus; the implementation has not been reviewed; the tests are written and not run (DECISIONS 359).

import * as React from "react";

import {
  Button, Callout, Card, Checkbox, Field, Heatmap, Input, Kbd, Link, PaletteScope, Segment, SegmentedControl, Table, TableBody, TableCell, TableContainer, TableHead,
  TableHeader, TableRow, TimeChart,
} from "../../packages/react/src/index";
import { derivePalette, describePair, paletteCss } from "../../packages/tokens/dist/js/palettes.js";
import { haze, hazeAccent, refused, strong } from "../../packages/tokens/test/palettes/derived.mjs";
import type { Round } from "./rounds";

const NOT_REVIEWED = "Decided by Fable's round (DECISIONS 422, revised after the final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const row: React.CSSProperties = { display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-3)", alignItems: "center" };
const grid: React.CSSProperties = { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 420px), 1fr))", gap: "var(--basalt-space-6)" };

// The derived examples and their CSS, proved by the verifier (paletteCss throws on a failing pair). Made once, when the round first draws.
let made: { css: string; results: Record<string, ReturnType<typeof derivePalette>> } | undefined;
function examples() {
  if (made) return made;
  const results = Object.fromEntries([haze, strong, hazeAccent].map((input) => [input.id, derivePalette(input)]));
  // Only a palette that passes is written (paletteCss throws on one that fails); one that fails is shown as its report.
  made = { css: paletteCss(Object.values(results).filter((r) => r.ok).map((r) => r.palette)), results };
  return made;
}
const PaletteCss = () => <style>{examples().css}</style>;

const heatDays = Array.from({ length: 56 }, (_, i) => ({ date: new Date(Date.UTC(2025, 10, 3) + i * 86_400_000).toISOString().slice(0, 10), value: i % 9 === 0 ? 3 : i % 5 === 0 ? 1 : i % 7 === 0 ? 2 : i % 4 === 0 ? 4 : 0 }));
const days = Array.from({ length: 10 }, (_, i) => new Date(Date.UTC(2025, 10, 18) + i * 86_400_000).toISOString().slice(0, 10));

/** A tide gauge's console: readings, a chart, the day's alerts, a field and the primary action. */
function Gauge() {
  return (
    <div style={{ display: "grid", gap: "var(--basalt-space-4)" }}>
      <h3 style={{ margin: 0, fontSize: "var(--basalt-text-lg-size)" }}>River mouth gauge</h3>
      <p style={{ margin: 0, color: "var(--basalt-text-secondary)" }}>Readings every ten minutes. <Link href="#gauge-log">Open the log</Link></p>
      <SegmentedControl defaultValue="week" aria-label="Range"><Segment value="day">Day</Segment><Segment value="week">Week</Segment><Segment value="month">Month</Segment></SegmentedControl>
      <TimeChart title="Height at high water" kind="bar" lit days={days} series={[{ id: "h", name: "Height", values: [1.2, 1.4, 1.1, 1.6, 1.8, 1.3, 1.5, 1.7, 1.2, 1.9] }]} summary="Height at high water over ten days, ending at 1.9 m." format={(v) => `${v} m`} fromZero />
      <Callout status="warning" title="The north float is due for a check">It last reported 40 minutes ago.</Callout>
      <div style={row}>
        <Button variant="primary" count={3}>Alerts</Button>
        <Button variant="secondary">Export</Button>
        <span style={{ color: "var(--basalt-text-tertiary)" }}>Find <Kbd>⌘</Kbd><Kbd>K</Kbd></span>
      </div>
    </div>
  );
}

/** A bakery's orders: a heatmap of batches, a small table, a field and a checkbox. */
function Bakery() {
  return (
    <div style={{ display: "grid", gap: "var(--basalt-space-4)" }}>
      <h3 style={{ margin: 0, fontSize: "var(--basalt-text-lg-size)" }}>Saturday orders</h3>
      <Heatmap title="Batches a day" summary="Batches baked each day over eight weeks." format={(v) => `${v} ${v === 1 ? "batch" : "batches"}`} days={heatDays} />
      <TableContainer label="Orders">
        <Table columns={[{}, { width: 96 }, { width: 96 }]} minWidth={320}>
          <TableHeader><TableRow><TableHead>Order</TableHead><TableHead>Loaves</TableHead><TableHead>Ready</TableHead></TableRow></TableHeader>
          <TableBody>
            <TableRow><TableCell>Rye for the café</TableCell><TableCell>12</TableCell><TableCell>07:00</TableCell></TableRow>
            <TableRow selected><TableCell>Wedding cake</TableCell><TableCell>1</TableCell><TableCell>11:30</TableCell></TableRow>
            <TableRow><TableCell>Croissants</TableCell><TableCell>48</TableCell><TableCell>06:15</TableCell></TableRow>
          </TableBody>
        </Table>
      </TableContainer>
      <Field label="Note for the driver"><Input defaultValue="Side door after eight" /></Field>
      <Checkbox defaultChecked>Text me when it leaves</Checkbox>
      <div style={row}><Button variant="primary" note="Ships in two days">Confirm</Button><Button variant="ghost">Later</Button></div>
    </div>
  );
}

/** Both domains in one palette, light and dark side by side; a palette that fails, as its report. */
function Specimen({ palette }: { palette: string }) {
  const result = examples().results[palette];
  if (result && !result.ok) {
    return (
      <Callout status="warning" title={`${palette} fails ${result.failures.length} pairs and is not written`}>
        {result.failures.slice(0, 2).map((f) => describePair(f)).join("; ")}. An open question for the decider: the merge of #183 asks the Secondary count pill's edge to hold 3:1 on its hover fill, and on this ground only Basalt's alpha line and the derived plates are parties.
      </Callout>
    );
  }
  return (
    <div style={grid}>
      {(["light", "dark"] as const).map((theme) => (
        <PaletteScope key={theme} palette={palette} theme={theme} style={{ padding: "var(--basalt-space-5)", borderRadius: "var(--basalt-radius-lg)", display: "grid", gap: "var(--basalt-space-6)", minWidth: 0 }}>
          <p style={{ ...label, margin: 0 }}>{palette}, {theme}</p>
          <Gauge />
          <Card style={{ padding: "var(--basalt-space-4)" }}><Bakery /></Card>
        </PaletteScope>
      ))}
    </div>
  );
}

/** What the correction moved, in words a reviewer reads. */
function Moves({ id }: { id: string }) {
  const r = examples().results[id]!;
  return (
    <ul style={{ margin: 0, paddingInlineStart: "var(--basalt-space-5)", color: "var(--basalt-text-secondary)" }}>
      {r.moves.map((m) => <li key={`${m.theme}${m.path}`}>{m.theme}: {m.path} {m.from} to {m.to} ({m.steps > 0 ? "+" : ""}{m.steps} step{Math.abs(m.steps) === 1 ? "" : "s"}), clearing {m.cleared[0]?.reader} at {m.cleared[0]?.before.toFixed(3)} to {m.cleared[0]?.after?.toFixed(3)}</li>)}
    </ul>
  );
}

/** The proof's three forms of the default side by side: no palette, an explicit basalt scope, and a basalt scope inside the tint. */
function Proof() {
  const inner = <div style={{ display: "grid", gap: "var(--basalt-space-4)" }}><Gauge /><Card style={{ padding: "var(--basalt-space-4)" }}><Bakery /></Card></div>;
  return (
    <div style={grid}>
      <div><p style={label}>No palette</p>{inner}</div>
      <div><p style={label}>basalt</p><PaletteScope palette="basalt">{inner}</PaletteScope></div>
      <div><p style={label}>basalt inside haze with an accent</p><PaletteScope palette="haze-accent" style={{ padding: "var(--basalt-space-4)" }}><PaletteScope palette="basalt">{inner}</PaletteScope></PaletteScope></div>
    </div>
  );
}

/** The refused case: a pale underline pinned with correction off, as the verifier reports it. Nothing is emitted for it. */
function Refused() {
  const r = derivePalette(refused);
  // The underline on each theme's page, then a count of the rest by reader.
  const shown = (["light", "dark"] as const).map((theme) => r.failures.find((f) => f.reader === "hook:link.underline" && f.theme === theme && f.on === "surface-page")).filter((f) => f !== undefined);
  const other = r.failures.filter((f) => !shown.includes(f));
  return (
    <div style={{ display: "grid", gap: "var(--basalt-space-4)", maxWidth: 760 }}>
      <Callout status="danger" title={`refused: ok is false, ${r.failures.length} pairs under their floor, nothing written`}>
        The pinned underline {String(refused.pin?.link?.underline?.light)} / {String(refused.pin?.link?.underline?.dark)} is the author's and is never moved; correction is off, so nothing else moves either.
      </Callout>
      <ul style={{ margin: 0, paddingInlineStart: "var(--basalt-space-5)", color: "var(--basalt-text-secondary)", overflowWrap: "anywhere" }}>
        {shown.map((f) => <li key={`${f.theme}${f.on}`}>{describePair(f)}{f.suggestion ? `; nearest passing ${f.suggestion.hex}` : ""}</li>)}
        <li>{other.length} more pairs under their floor, from {new Set(other.map((f) => f.reader)).size} readers: the underline on every other ground, and {[...new Set(other.map((f) => f.reader).filter((x) => x !== "hook:link.underline"))].join(", ")}</li>
      </ul>
    </div>
  );
}

export const ROUND_96: Round = {
  id: "96",
  title: "Deriving and swapping tokens: tinted palettes from a hue and a strength",
  reviewed: false,
  summary:
    "The council's T10 decision (DECISIONS 422, revised after the final positions), built in the tokens, React, the HTML skill and SwiftUI. A palette now has 25 neutral hooks (six surfaces, four inks, the action set, seven chart marks, four art tones) and a lightness-only status correction; each token reads its hook with today's declaration as the fallback, so with no palette the token sheet is today's. derivePalette turns a ground hue and strength and an optional accent hue into a frozen definition, corrects only what it derived, and reports every move; one pair table, shared with the contrast tests, is what every emitter verifies. No UI and no shipped palette.",
  steps: [
    {
      id: "default",
      name: "The default, unchanged (the proof)",
      intro: "Basalt with no palette, inside an explicit basalt scope, and inside a basalt scope within a tinted, accented palette: the same pixels. The proof shot an extended fixture (every hooked reader: heatmap and lit bars with a picked day, a primary Button's count, note and selected text, a focal diagram node, the smoked bar over light and dark content, wells and plates at every level, a scrolled pinned table, callouts and kbd chips in an open menu) from af3ade02 and from this branch.",
      decisions: [
        "The build's half: the token sheet with every hook taken off is af3ade02's byte for byte; tokens.json is unchanged; every plain skill page (the nine fixtures and examples, art and the command menu's script among them) composes byte for byte as before.",
        "The render's half: see the PR for both SHAs, the image count and the differing pixels.",
        NOT_REVIEWED,
      ],
      tryIt: ["Hover and focus the controls in each column: Basalt's own states in all three."],
      widths: [1440, 390],
      height: 1500,
      heights: { "default@390": 4200 },
      demo: () => <><PaletteCss /><Proof /></>,
    },
    {
      id: "haze",
      name: "Blue haze (245° at 50)",
      intro: "derivePalette({ id: \"haze\", ground: { hue: 245, strength: 50 } }): the surfaces, inks, action set, chart marks and art tones carried through the ground's curve at 245°. Lines stay Basalt's alpha lines over the tinted ground.",
      decisions: [
        "The correction moved three values, each the smallest step that clears its pairs: the light lit base, the light warning (2.978 to 3.028 on the selected wash over the strong well, the check's number) and dark primary ink one step lighter for the lift beside a plate (1.283 to 1.298).",
        "The browser's bar takes the palette's ground (#eff7fe / #030b13) from the verified JSON, never copied by hand.",
        NOT_REVIEWED,
      ],
      tryIt: ["Focus a field: the ring is the palette's secondary ink."],
      widths: [1440, 390],
      height: 1700,
      heights: { "default@390": 4400 },
      demo: () => <><PaletteCss /><Specimen palette="haze" /><Moves id="haze" /></>,
    },
    {
      id: "strong",
      name: "The strong blue (245° at 100)",
      intro: "The same hue at full strength. Fixed chart steps would fail here (the first heat fill 2.837:1 on the weakest dark level); carried through the ground's curve and corrected, every pair holds.",
      decisions: [
        "After the merge of #183 this ground fails one new pair (the Secondary count pill's edge on its hover fill, 2.836:1 at worst): an open question for the decider, so it is shown as its report. Before the merge:",
        "Six moves: the light quiet limit, light danger and warning, the dark first heat fill, dark danger seven steps lighter (on the hover and selected washes) and dark primary ink two steps lighter.",
        "A status moves only by whole lightness steps from Basalt's own, at most 12, hue and chroma held.",
        NOT_REVIEWED,
      ],
      tryIt: ["Pick a day on the chart: the lit bars and the picked day's plate."],
      widths: [1440, 390],
      height: 1700,
      heights: { "default@390": 4400 },
      demo: () => <><PaletteCss /><Specimen palette="strong-blue" /><Moves id="strong-blue" /></>,
    },
    {
      id: "accent",
      name: "Haze with a 255° accent",
      intro: "The haze ground with an accent: links and underlines, the chosen line and ink, the mark, the checked pair, the primary Button's four and a field's hover and active edge. No chosen fill and no secondary, outline or ghost hook.",
      decisions: [
        "The light primary fill moved two steps darker so the button's ink reads on the selected-text band (4.387 to 4.524); the band stays the inverse one, chosen on the seeds.",
        "The count and note are the button's ink; cobalt stays an advisory unless a product names it.",
        NOT_REVIEWED,
      ],
      tryIt: ["Select the words on the Confirm button: the inverse band and the button's ink."],
      widths: [1440, 390],
      height: 1700,
      heights: { "default@390": 4400 },
      demo: () => <><PaletteCss /><Specimen palette="haze-accent" /><Moves id="haze-accent" /></>,
    },
    {
      id: "refused",
      name: "A refused case",
      intro: "Haze with a 205° accent and a pale underline pinned (#dbeafe / #1e3a5f), correction off. A pinned value is never repaired: it fails, naming the nearest lightness that would pass, and no emitter writes the palette.",
      decisions: ["The underline is 1.127:1 on the light page and 1.720:1 on the dark one against a floor of 3 (the check's numbers).", NOT_REVIEWED],
      tryIt: ["Read the report: each failure names the theme, the reader, both sides and the floor."],
      widths: [1440, 390],
      height: 420,
      heights: { "default@390": 1100 },
      demo: () => <Refused />,
    },
  ],
};
