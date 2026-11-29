// Round 105 (first built as round 102, renumbered when #193 shipped its own 102): the owner's picks, 29 Nov, Build A (Fable's spec, picks-29nov/decision.md, section 1): the file drop becomes the plus (take B), its drag the
// quiet dash (V1: 1px, 4 on 3 off, size-drop-dash and -gap, an SVG ring at the box's radius), FileInput and the skill's file field take the same dash, "Not
// sent:" is one danger phrase, Retry is a ghost icon button (R1: ArrowClockwise, its word in a tooltip, Remove's tooltip beside it). The "before" pictures are
// round 99 built from origin/main (the shipped H3 look). Built by Opus; the implementation has not been reviewed; tests written and not run (DECISIONS 359).
//
// A drag cannot be held for a still picture, so a drag is shown by setting the one attribute the component itself sets while a drag that carries files
// is over it (`data-drag`); the half-way strip pauses the transitions that attribute starts, half-way. Focus, hover and press are held by the harness.

import * as React from "react";

import { examplePhotos as labelPhotos } from "../../blocks/packet-labels/fixture";
import type { Upload } from "../../blocks/packet-labels/fixture";
import packetCss from "../../blocks/packet-labels/packet-labels.css";
import { PacketLabels } from "../../blocks/packet-labels/packet-labels";
import { examplePhotos as incidentPhotos } from "../../blocks/report-incident/fixture";
import reportCss from "../../blocks/report-incident/report-incident.css";
import { ReportIncident } from "../../blocks/report-incident/report-incident";
import { Field, FileDrop, FileInput, FileRows, Text, useFileQueue } from "../../packages/react/src/index";
import type { FileQueue } from "../../packages/react/src/index";
import type { Round } from "./rounds";

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const NOT_REVIEWED = "The implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const PICKS = "The owner picked take B, V1, the colon and R1 from the files-v prototype; Fable's spec (picks-29nov) built them.";

/** A synthetic file: zeros of the given size. */
const file = (name: string, bytes: number, type: string, minutesAgo = 0) => new File([new Uint8Array(bytes)], name, { type, lastModified: Date.UTC(2026, 10, 27, 15, 0) - minutesAgo * 60_000 });

/** Hands files to the file input inside `root` as a pick does: the input is set, then `input` and `change` fire, both bubbling. */
function pick(root: Element | null, files: File[]) {
  const input = root?.querySelector<HTMLInputElement>("input[type=file]");
  if (!input) return;
  const transfer = new DataTransfer();
  for (const f of files) transfer.items.add(f);
  input.files = transfer.files;
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

/** Runs once after mount, with the element that holds the demo. */
function useOnce(run: (root: HTMLElement) => void) {
  const root = React.useRef<HTMLDivElement | null>(null);
  const done = React.useRef(false);
  React.useEffect(() => {
    if (done.current || !root.current) return;
    done.current = true;
    run(root.current);
  });
  return root;
}

/** Holds a part in a state for the shot: `drag` sets the attribute a real drag sets; `force` marks the surface (or its input) for the harness. */
function Hold({ drag, force, inputForce, children }: { drag?: boolean; force?: string; inputForce?: string; children: React.ReactNode }) {
  const root = React.useRef<HTMLDivElement | null>(null);
  React.useEffect(() => {
    const box = root.current?.querySelector(".basalt-file-input");
    if (!box) return;
    if (drag) box.setAttribute("data-drag", "");
    if (force) box.setAttribute("data-wt-force", force);
    if (inputForce) box.querySelector("input[type=file]")?.setAttribute("data-wt-force", inputForce);
  });
  return <div ref={root}>{children}</div>;
}

function Cell({ title, children }: { title: string; children: React.ReactNode }) {
  return <div><p style={label}>{title}</p>{children}</div>;
}

const grid: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-8) var(--basalt-space-6)", gridTemplateColumns: "repeat(auto-fill, minmax(min(100%, 300px), 1fr))", maxWidth: 1180 };

// ---- 1. Block 21 ----

/** The block's own upload, scripted for the picture: one sent, one failed, one at 62%, one with no known end, one still waiting. */
const scripted: Upload = (f, report) => {
  const timer = window.setTimeout(() => {
    if (f.name.startsWith("brandywine")) report.sent();
    else if (f.name.startsWith("scarlet")) report.failed("the connection dropped");
    else if (f.name.startsWith("red-russian")) report.progress(62);
    else if (f.name.startsWith("calendula")) report.progress(null);
  });
  return () => window.clearTimeout(timer);
};

function Block21() {
  const root = useOnce((el) => pick(el, labelPhotos()));
  return <div ref={root} style={{ maxWidth: 560 }}><style>{packetCss}</style><PacketLabels upload={scripted} /></div>;
}

// ---- 2. Block 8 ----

function Block8() {
  const root = useOnce((el) => pick(el, incidentPhotos()));
  return <div ref={root} style={{ maxWidth: 880 }}><style>{reportCss}</style><ReportIncident /></div>;
}

// ---- 3. The surface in every state ----

function Surface({ title, queue, drag, force, inputForce, disabled, accept }: { title: string; queue: FileQueue; drag?: boolean; force?: string; inputForce?: string; disabled?: boolean; accept?: string }) {
  return (
    <Cell title={title}>
      <Hold drag={drag} force={force} inputForce={inputForce}>
        <Field label="Label photos" description="Choose or drop label photos. JPEG or PNG, up to 10 MB each." disabled={disabled} invalid={Boolean(queue.refusal)} error={queue.refusal}>
          <FileDrop queue={queue} accept={accept ?? "image/jpeg,image/png"} />
        </Field>
      </Hold>
    </Cell>
  );
}

const nouns = { noun: ["photo", "photos"] as const, typesLabel: "JPEG or PNG", maxSize: 10_000_000 };

function SurfaceStates() {
  const q = [useFileQueue(nouns), useFileQueue(nouns), useFileQueue(nouns), useFileQueue(nouns), useFileQueue(nouns), useFileQueue(nouns), useFileQueue(nouns)];
  const refused = useFileQueue(nouns);
  const full = useFileQueue({ ...nouns, maxFiles: 2 });
  const off = useFileQueue(nouns);
  const plain = useFileQueue({ maxFiles: 2 });
  const root = useOnce((el) => {
    pick(el.querySelector("[data-cell=default-noun]"), [file("seed-swap-terms-2027.pdf", 184_000, "application/pdf", 3), file("lending-ledger-november.csv", 42_000, "text/csv", 2)]);
    pick(el.querySelector("[data-cell=refused]"), [file("lemon-balm.heic", 1_200_000, "image/heic", 5)]);
    pick(el.querySelector("[data-cell=full]"), [file("brandywine-tomato.jpg", 2_412_000, "image/jpeg", 1), file("calendula-resina.png", 640_000, "image/png", 4)]);
    pick(el.querySelector("[data-cell=refused-drag]"), [file("borage-label-scan.jpg", 14_200_000, "image/jpeg", 6)]);
  });
  return (
    <div ref={root} style={grid}>
      <Surface title="At rest" queue={q[0]!} />
      <Surface title="Hover (a pointer that hovers): the edge at secondary ink, the plus primary" queue={q[1]!} force="hover" />
      <Surface title="Pressed: the selected wash, the edge at secondary ink" queue={q[2]!} force="hover" inputForce="active" />
      <Surface title="A drag that carries files: the quiet dash on the wash, the words in place of the plus" queue={q[3]!} drag />
      <Surface title="Focus from the keyboard: the ring at +2" queue={q[4]!} inputForce="focus" />
      <Surface title="Focus and a drag together: the ring outside, the dash inside" queue={q[5]!} drag inputForce="focus" />
      <div data-cell="refused"><Surface title="Refused: the danger hairline and the sentence in the error seat" queue={refused} /></div>
      <div data-cell="full">
        <Surface title="Full (2 at most here): the full words in place of the plus; no hover, no press, the not-allowed cursor" queue={full} force="hover" />
        <div style={{ marginTop: "var(--basalt-space-4)" }}><FileRows queue={full} label="Label photos" /></div>
      </div>
      <Surface title="Disabled: Input's disabled look" queue={off} disabled />
      <div data-cell="default-noun"><Cell title="The default noun (files): a PDF and a CSV, the File kind glyph"><Field label="Attachments" description="Choose or drop files. Up to 10 MB each, 2 at most."><FileDrop queue={plain} /></Field><div style={{ marginTop: "var(--basalt-space-4)" }}><FileRows queue={plain} label="Attachments" /></div></Cell></div>
      <div data-cell="refused-drag"><Surface title="A drag over a refused surface: the dash drawn over the danger hairline, which fades out" queue={q[6]!} drag /></div>
    </div>
  );
}

// ---- 4. The rows in every state ----

const ROW_FILES = () => [
  file("brandywine-tomato.jpg", 2_412_000, "image/jpeg", 1),
  file("scarlet-runner-bean.jpg", 1_804_000, "image/jpeg", 2),
  file("calendula-resina.png", 640_000, "image/png", 4),
  file("red-russian-kale-front-and-back-of-the-2026-harvest-packet-label-scan-from-the-north-shelf.jpg", 3_120_000, "image/jpeg", 3),
  file("cosmos-sensation-mix.jpg", 2_050_000, "image/jpeg", 7),
  file("sowing-rota-2027.pdf", 184_000, "application/pdf", 8),
];

function RowStates({ dir }: { dir?: "rtl" }) {
  const queue = useFileQueue({ noun: ["file", "files"], initialState: "waiting" });
  const set = React.useRef(false);
  const root = useOnce((el) => pick(el, dir ? [...ROW_FILES().slice(0, 3), file("תווית-עגבנייה-2026.jpg", 1_480_000, "image/jpeg", 9)] : ROW_FILES()));
  React.useEffect(() => {
    if (set.current || queue.entries.length < 4) return;
    set.current = true;
    const [, b, c, d, e, f] = queue.entries;
    if (b) queue.update(b.id, { state: "sending", progress: 62 });
    if (c) queue.update(c.id, { state: "sending", progress: null });
    if (d) queue.update(d.id, { state: dir ? "failed" : "sent", error: dir ? "the connection dropped" : undefined });
    if (e) queue.update(e.id, { state: "failed", error: "the connection dropped before the last part of the file arrived" });
    if (f) queue.update(f.id, { state: "attached" });
    // The cut name is the one a pointer rests on in the "hover" state: its whole name opens on the plate.
    root.current?.querySelector("[data-file-id] + [data-file-id] + [data-file-id] + [data-file-id] .basalt-file-row-name")?.setAttribute("data-wt-hover", "");
  });
  return (
    <div ref={root} dir={dir} style={{ maxWidth: 520 }}>
      <Field label="Label photos" description="Choose or drop files. Waiting, sending with a known and an unknown end, sent (cut), not sent, attached."><FileDrop queue={queue} /></Field>
      <div style={{ marginTop: "var(--basalt-space-4)" }}><FileRows queue={queue} label="Label photos" onRetry={() => {}} /></div>
    </div>
  );
}

// ---- 5. FileInput under a drag, before and after ----

function FileInputs({ state }: { state: string }) {
  const before = state.startsWith("before");
  const root = useOnce((node) => pick(node.querySelector("[data-cell=chosen]"), [file("north-stair-ceiling-water.jpg", 2_904_000, "image/jpeg")]));
  return (
    <div ref={root} style={{ ...grid, maxWidth: 900 }}>
      <p style={{ ...label, gridColumn: "1 / -1", fontWeight: 600, color: "var(--basalt-text-primary)" }}>{before ? "Before" : "After: this branch (the before is round 99 on main)"}</p>
      <Cell title="At rest"><Field label="Photo" description="Choose or drop a photo."><FileInput /></Field></Cell>
      <Cell title="Under a drag"><Hold drag><Field label="Photo" description="Choose or drop a photo."><FileInput /></Field></Hold></Cell>
      <div data-cell="chosen"><Cell title="Chosen, under a drag"><Hold drag><Field label="Photo" description="Choose or drop a photo."><FileInput /></Field></Hold></Cell></div>
      <Cell title="Under a drag, large"><Hold drag><Field label="Photo" description="Choose or drop a photo."><FileInput controlSize="lg" /></Field></Hold></Cell>
      <Cell title="Invalid, at rest"><Field label="Photo" description="Choose or drop a photo." invalid error="Choose a JPEG or PNG."><FileInput /></Field></Cell>
      <Cell title="Invalid, under a drag: the dash over the danger hairline, which fades out"><Hold drag><Field label="Photo" description="Choose or drop a photo." invalid error="Choose a JPEG or PNG."><FileInput /></Field></Hold></Cell>
    </div>
  );
}

// ---- The drag half-way: the transitions a drag starts, paused at half their length ----

function HalfWay() {
  const queue = useFileQueue(nouns);
  const root = useOnce((el) => {
    const box = el.querySelector(".basalt-file-input");
    // After the rest look has been painted (two frames), the drag starts its transitions; a frame later they are paused half-way.
    const frame = (run: () => void) => window.requestAnimationFrame(run);
    frame(() => frame(() => {
      box?.setAttribute("data-drag", "");
      // Reading every part's style starts its transitions now, in this task, so each one is caught at its start and set to its half.
      for (const node of [box, ...(box?.querySelectorAll("*") ?? [])]) if (node) void getComputedStyle(node).opacity;
      for (const a of document.getAnimations()) {
        const target = (a.effect as KeyframeEffect | null)?.target;
        if (!(target instanceof Element) || !el.contains(target)) continue;
        const total = Number(a.effect?.getComputedTiming().duration ?? 0);
        a.pause();
        a.currentTime = total / 2;
      }
    }));
  });
  return (
    <div ref={root} style={{ maxWidth: 520 }}>
      <Field label="Label photos" description="Choose or drop label photos. JPEG or PNG, up to 10 MB each."><FileDrop queue={queue} accept="image/jpeg,image/png" /></Field>
    </div>
  );
}

// ---- A failed row, with Retry's tooltip open ----

function RetryRow() {
  const queue = useFileQueue({ initialState: "waiting", noun: ["photo", "photos"] });
  const set = React.useRef(false);
  const root = useOnce((el) => pick(el, [file("scarlet-runner-bean.jpg", 1_804_000, "image/jpeg", 2), file("brandywine-tomato.jpg", 2_412_000, "image/jpeg", 1)]));
  React.useEffect(() => {
    if (set.current || queue.entries.length < 2) return;
    set.current = true;
    const [a, b] = queue.entries;
    if (a) queue.update(a.id, { state: "failed", error: "the connection dropped" });
    if (b) queue.update(b.id, { state: "failed" });
    // The pointer rests on the first Retry in the "hover" state: its tooltip opens.
    window.requestAnimationFrame(() => root.current?.querySelector(".basalt-file-row-retry")?.setAttribute("data-wt-hover", ""));
  });
  return (
    <div ref={root} style={{ maxWidth: 520 }}>
      <Field label="Label photos" description="Choose or drop label photos. A failed send with a reason, and one without (no colon)."><FileDrop queue={queue} /></Field>
      <div style={{ marginTop: "var(--basalt-space-4)" }}><FileRows queue={queue} label="Label photos" onRetry={() => {}} /></div>
    </div>
  );
}

// ---- 6. The sheets ----

function Sheet({ dir }: { dir?: "rtl" }) {
  const q = [useFileQueue(nouns), useFileQueue(nouns)];
  const refused = useFileQueue(nouns);
  const full = useFileQueue({ ...nouns, maxFiles: 1 });
  const off = useFileQueue(nouns);
  const root = useOnce((node) => {
    pick(node.querySelector("[data-cell=refused]"), [file("lemon-balm.heic", 1_200_000, "image/heic", 5), file("borage-label-scan.jpg", 14_200_000, "image/jpeg", 6)]);
    pick(node.querySelector("[data-cell=full]"), [file("brandywine-tomato.jpg", 2_412_000, "image/jpeg", 1)]);
  });
  return (
    <div dir={dir} style={{ display: "grid", gap: "var(--basalt-space-8)", maxWidth: 1180 }}>
      <div ref={root} style={grid}>
        <Surface title="At rest" queue={q[0]!} />
        <Surface title="A drag, with focus" queue={q[1]!} drag inputForce="focus" />
        <div data-cell="refused"><Surface title="Refused" queue={refused} /></div>
        <div data-cell="full"><Surface title="Full (one at most)" queue={full} /></div>
        <Surface title="Disabled" queue={off} disabled />
        <Cell title="FileInput under a drag"><Hold drag><Field label="Photo" description="Choose or drop a photo."><FileInput /></Field></Hold></Cell>
      </div>
      <RowStates dir={dir} />
    </div>
  );
}

export const ROUND_105: Round = {
  id: "105",
  title: "The owner's picks, Build A: the plus, the quiet dash, Not sent:, Retry as an icon",
  reviewed: false,
  summary:
    "The owner's picks (29 Nov), Build A: the file drop is the plus (take B) with the hint carrying the instruction; under a drag the quiet dash (V1) on the wash, on FileDrop, FileInput and the skill's file field; \"Not sent:\" is one danger phrase; Retry is a ghost icon button with a tooltip (R1). The before pictures are round 99 built from main.",
  steps: [
    {
      id: "block-21",
      name: "Block 21, Packet labels",
      intro: "The plus at rest, the hint carrying the instruction, and a failed row's Retry as an icon.",
      decisions: [PICKS, NOT_REVIEWED],
      tryIt: ["Hover Retry: its tooltip says Retry."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <Block21 />,
    },
    {
      id: "block-8",
      name: "Block 8, Report an incident",
      intro: "The photographs field: the plus, with the hint \"Choose or drop photographs. Up to 6, 20 MB each.\"",
      decisions: [PICKS, NOT_REVIEWED],
      tryIt: ["Drag a photo over the field."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <Block8 />,
    },
    {
      id: "surface",
      name: "The surface in every state",
      intro: "FileInput's box drawn tall around one centred cell: the plus at 24 at rest, two centred lines under a drag and when full. 74 tall in every state (20, the cell's 34, 20).",
      decisions: ["Not seen in the prototype: the box is 74 tall (66 before); the default noun's words are files.", "Under a drag: the quiet dash (1px, 4 on 3 off) in the resting edge's ink, on the wash; the hairline fades out.", PICKS, NOT_REVIEWED],
      tryIt: ["Drag a file over a surface: the plus fades to the words and the edge turns to the dash."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <SurfaceStates />,
    },
    {
      id: "drag-half",
      name: "The drag, half-way",
      intro: "The fill, the hairline fading out, the dash fading in and the face crossfading, held half-way through duration-base in time (an ease-out entry is near its end by then, an ease-in exit about a third of the way). Nothing moves under reduced motion.",
      decisions: [PICKS, NOT_REVIEWED],
      tryIt: ["Drag a file in and out slowly."],
      states: ["drag-halfway"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => (state === "drag-halfway" ? <HalfWay /> : <p style={label}>The half-way strip is the drag-halfway picture.</p>),
    },
    {
      id: "rows",
      name: "The rows in every state",
      intro: "Not sent: is one danger phrase, its colon inside; Retry is a ghost icon button with its word in a tooltip; Remove has a tooltip too.",
      decisions: ["Not seen in the prototype: Remove's tooltip.", PICKS, NOT_REVIEWED],
      tryIt: ["Hover Retry and Remove."],
      states: ["hover"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <RowStates />,
    },
    {
      id: "retry",
      name: "A failed row, Retry's tooltip open",
      intro: "A failed send with a reason (\"Not sent: the connection dropped\") and one without (\"Not sent\", no colon). The pointer rests on Retry.",
      decisions: [PICKS, NOT_REVIEWED],
      tryIt: ["Press Retry: focus moves to the row's Remove."],
      states: ["hover"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <RetryRow />,
    },
    {
      id: "fileinput-drag",
      name: "FileInput under a drag",
      intro: "FileInput takes the same quiet dash; its before (2px solid primary) is round 99 on main.",
      decisions: ["Not seen in the prototype: FileInput and the skill's file field take the dash.", PICKS, NOT_REVIEWED],
      tryIt: ["Drag a file over the box."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <FileInputs state={state} />,
    },
    {
      id: "modes",
      name: "Forced colours, more contrast and reduced motion",
      intro: "Forced colours: no ring; the real ButtonText border turns dashed and 2px under a drag, the padding a hairline less. More contrast: the dash is primary. Reduced motion: the drag lands at once.",
      decisions: ["Not seen in the prototype: the 2px dashed border in forced colours (the prototype's was 1px).", NOT_REVIEWED],
      tryIt: ["Turn on Increase Contrast and drag a file over a surface."],
      states: ["forced-colours", "more-contrast", "reduced-motion"],
      widths: [1440],
      pages: true,
      demo: () => <Sheet />,
    },
    {
      id: "rtl",
      name: "Right to left",
      intro: "The plus is centred; the rows mirror; Retry sits before Remove at the end.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Read the Hebrew name beside its size."],
      widths: [1440],
      pages: true,
      demo: () => <Sheet dir="rtl" />,
    },
  ],
};
