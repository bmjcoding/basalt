// Round 99: blocks H3, the file drop and file rows (Fable's decision, final with its revisions after final positions; Neon and Muse drafted, Astra
// checked). `useFileQueue`, `FileDrop` and `FileRows`; FileInput's drag edge (2px of primary ink) shown before (main's own stylesheet, built by
// round99-before.mjs) and after; blocks 21 (Packet labels) and 8 (Report an incident) built on the new parts. Built by Opus; the implementation has not
// been reviewed; the tests are written and not run (DECISIONS 359). Synthetic data only.
//
// A drag cannot be held for a still picture, so a drag is shown by setting the one attribute the component itself sets while a drag that carries files
// is over it (`data-drag`): the look is the stylesheet's, read from that attribute alone. Focus, hover and press are held by the harness (`data-wt-force`).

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
const NOT_REVIEWED = "Decided by the council (blocks H3: Neon and Muse drafted, Astra checked, Fable decided, then revised after the final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const CURSOR = "The full surface's not-allowed cursor was the decider's alone, after the final positions: no seat has seen it (a cursor does not show in a still picture).";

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
        <Field label="Label photos" description="JPEG or PNG, up to 10 MB each." disabled={disabled} invalid={Boolean(queue.refusal)} error={queue.refusal}>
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
  const root = useOnce((el) => {
    pick(el.querySelector("[data-cell=refused]"), [file("lemon-balm.heic", 1_200_000, "image/heic", 5)]);
    pick(el.querySelector("[data-cell=full]"), [file("brandywine-tomato.jpg", 2_412_000, "image/jpeg", 1), file("calendula-resina.png", 640_000, "image/png", 4)]);
    pick(el.querySelector("[data-cell=refused-drag]"), [file("borage-label-scan.jpg", 14_200_000, "image/jpeg", 6)]);
  });
  return (
    <div ref={root} style={grid}>
      <Surface title="At rest" queue={q[0]!} />
      <Surface title="Hover (a pointer that hovers): the edge at secondary ink, the glyph primary" queue={q[1]!} force="hover" />
      <Surface title="Pressed: the selected wash, the edge at secondary ink" queue={q[2]!} force="hover" inputForce="active" />
      <Surface title="A drag that carries files: 2px of primary ink inside, the wash, new words" queue={q[3]!} drag />
      <Surface title="Focus from the keyboard: the ring at +2" queue={q[4]!} inputForce="focus" />
      <Surface title="Focus and a drag together: the ring outside, the 2px edge inside" queue={q[5]!} drag inputForce="focus" />
      <div data-cell="refused"><Surface title="Refused: the danger hairline and the sentence in the error seat" queue={refused} /></div>
      <div data-cell="full">
        <Surface title="Full (2 at most here): the words change; no hover, no press, the not-allowed cursor" queue={full} force="hover" />
        <div style={{ marginTop: "var(--basalt-space-4)" }}><FileRows queue={full} label="Label photos" /></div>
      </div>
      <Surface title="Disabled: Input's disabled look" queue={off} disabled />
      <div data-cell="refused-drag"><Surface title="A drag over a refused surface: the drag edge draws over the danger hairline" queue={q[6]!} drag /></div>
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
      <Field label="Label photos" description="Waiting, sending with a known and an unknown end, sent (cut), not sent, attached."><FileDrop queue={queue} /></Field>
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
      <p style={{ ...label, gridColumn: "1 / -1", fontWeight: 600, color: "var(--basalt-text-primary)" }}>{before ? "Before: main (3ee1d58a), its own stylesheet" : "After: this branch"}</p>
      <Cell title="At rest"><Field label="Photo"><FileInput /></Field></Cell>
      <Cell title="Under a drag"><Hold drag><Field label="Photo"><FileInput /></Field></Hold></Cell>
      <div data-cell="chosen"><Cell title="Chosen, under a drag"><Hold drag><Field label="Photo"><FileInput /></Field></Hold></Cell></div>
      <Cell title="Under a drag, large"><Hold drag><Field label="Photo"><FileInput controlSize="lg" /></Field></Hold></Cell>
      <Cell title="Invalid, at rest"><Field label="Photo" invalid error="Choose a JPEG or PNG."><FileInput /></Field></Cell>
      <Cell title="Invalid, under a drag: the drag edge over the danger hairline"><Hold drag><Field label="Photo" invalid error="Choose a JPEG or PNG."><FileInput /></Field></Hold></Cell>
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
        <Cell title="FileInput under a drag"><Hold drag><Field label="Photo"><FileInput /></Field></Hold></Cell>
      </div>
      <RowStates dir={dir} />
    </div>
  );
}

export const ROUND_99: Round = {
  id: "99",
  title: "Blocks H3: the file drop and file rows",
  reviewed: false,
  summary:
    "Three exports: useFileQueue owns one set of files, FileDrop (FileInput's box drawn tall) is the one part that writes it into input.files, and FileRows draws one band a file. A pick or a drop is read as an addition at the input's own input event, checked (duplicate, type, size, the app's check, the limit) and written back before any bubbling handler runs, so the rows, input.files and the form's data are one set. A refused file is named in the field's error seat and never joins. The app sends: a failed send stays failed until Retry, Remove or update. The surface's edge is the field's hairline at rest, secondary ink on hover and 2px of primary ink under a drag; FileInput and the skill's file field take the same drag edge. Blocks 21 and 8 are built on the parts.",
  steps: [
    {
      id: "block-21",
      name: "Block 21, Packet labels",
      intro: "Alder Seed Library photographs each packet's label. Each photo sends as it joins; the input has no name, so no form sends them again. Seven photos were picked: five joined, and the error seat names the two refused.",
      decisions: ["A refusal is the field's error, never a row; a Remove does not clear it, so the rows do not move under a pointer pressing Remove down the list.", "Not sent is XCircle and the words in the danger ink, then the reason in secondary ink, wrapping under it and never cut.", "Sent is the outline CheckCircle and the word in secondary ink: no success colour.", NOT_REVIEWED],
      tryIt: ["Remove a row: focus moves to the Remove of the row that takes its place.", "Press Retry: focus moves to that row's Remove and the photo waits again."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <Block21 />,
    },
    {
      id: "block-8",
      name: "Block 8, Report an incident",
      intro: "The Switchboard incident desk's form: where, who has it, how bad, what happened, photographs. The form carries the photographs (the input has a name), so the rows are attached and Remove takes one out of what is sent. At 1440 the file field and its rows share one FormGrid column beside What happened.",
      decisions: ["The field and its rows are one column: a row is read as a line, never a card wide.", "Discard asks first (AlertDialog) and resets the form, which empties the set once.", NOT_REVIEWED],
      tryIt: ["Remove a photograph, then send: the form's data holds the rows' files."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <Block8 />,
    },
    {
      id: "surface",
      name: "The surface in every state",
      intro: "FileInput's box drawn tall, start-aligned: Paperclip at 20 and two lines. Each line holds its rest, release and full words in one cell, so the box is one height in every state.",
      decisions: ["The edge ladder: the field's hairline at rest (3.51:1 dark, 3.35:1 light), secondary ink at 1px on hover, 2px of primary ink inside under a drag. Nothing dashed.", "The 2px edge is the box's own boundary, not an outline: it moves nothing, and the focus ring stays outside at +2.", "Full keeps its place in the tab order (aria-disabled), opens no chooser and takes no drop; its words describe the input ahead of the hint.", CURSOR, NOT_REVIEWED],
      tryIt: ["Drag a file over a surface: the edge thickens and the words change."],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <SurfaceStates />,
    },
    {
      id: "rows",
      name: "The rows in every state",
      intro: "One band a file, divided by hairlines: the kind glyph, the name cut to one line, the meta line (size, then the state in words), Retry on a failed row and Remove. The close glyph's end edge is space-4 from the row's end, the inset of the kind glyph at the start, at 28 and at 44.",
      decisions: ["Sending is the shipped Progress laid on the meta line: the word, the track, the value in its reserved width. No percentage is spoken.", "The cut name is a focus stop while cut; its whole name opens on the plate on hover, focus and a touch hold.", NOT_REVIEWED],
      tryIt: ["Rest the pointer on the cut name: the whole name opens in place."],
      states: ["hover"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: () => <RowStates />,
    },
    {
      id: "fileinput-drag",
      name: "FileInput under a drag, before and after",
      intro: "FileInput takes the file drop's drag edge: 2px of primary ink inside the box, over the same wash. The shipped edge (border-hover at 1px) measured 2.19:1 in dark and 1.45:1 in light against the wash, fainter than the resting edge.",
      decisions: ["Only the drag state's edge changes; every other FileInput pixel is unchanged.", "In forced colours a drag is a real 2px ButtonText border with the inline padding a hairline less, so nothing moves (the skill's .file-field the same).", NOT_REVIEWED],
      tryIt: ["Drag a file over the box."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      demo: ({ state }) => <FileInputs state={state} />,
    },
    {
      id: "modes",
      name: "Forced colours and more contrast",
      intro: "Forced colours: the box keeps its 1px ButtonText border and a drag makes it 2px, the padding a hairline less. More contrast: the resting edge is secondary ink, hover steps to primary, the press edge is primary.",
      decisions: ["A refused surface has no danger edge in forced colours, as every field today: the sentence and aria-invalid carry it (a question for Input, in BACKLOG.md).", NOT_REVIEWED],
      tryIt: ["Turn on Increase Contrast and hover a surface."],
      states: ["forced-colours", "more-contrast"],
      widths: [1440],
      pages: true,
      demo: () => <Sheet />,
    },
    {
      id: "rtl",
      name: "Right to left",
      intro: "Logical properties throughout: the glyph and words start at the start edge, the bar fills from it, and a name and a size are each isolated, so a name of the other direction reads the same in its line.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Read the Hebrew name beside its size."],
      widths: [1440],
      pages: true,
      demo: () => <Sheet dir="rtl" />,
    },
  ],
};
