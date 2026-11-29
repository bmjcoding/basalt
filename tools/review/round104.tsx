// Round 104: the chat round, PR 2, the composer's tray (Fable's decision, final with its revisions after the final positions; Neon and Opus drafted,
// Astra checked). `Composer`'s `queue` (the tray: image tiles and file chips, Remove, Retry and Preview), `ComposerContext` (the edit band, B6) and Send
// with a file, drawn on a berth dispatch desk (synthetic people and data). Built by Opus; the implementation has not been reviewed; the tests are written
// and not run (DECISIONS 359).
//
// "Before" is the approved prototype (`chat-a2`) as its own built page draws it, captured by round104-before.mjs into assets/round-104 (the edit band and
// the focused and sending fields are pressed in place, said on each picture). "After" is this build, live.
import { PaperclipIcon } from "@phosphor-icons/react";
import * as React from "react";

import { Card, CardContent, CardHeader, CardTitle, Composer, ComposerContext, EditGlyph, IconButton, typingStatus, useFileQueue } from "../../packages/react/src/index";
import type { FileEntry, FileState } from "../../packages/react/src/index";
import { PICTURES } from "./assets/round-104/index";
import { SEND_BEFORE } from "./assets/round-104-send/index";
import type { Round } from "./rounds";

const NOT_REVIEWED = "Decided by the council (chat round: Neon and Opus drafted, Astra checked, Fable decided, then revised after the final positions); the owner approved the prototype and its picks (DECISIONS 442, 443, 446, 451). The implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const grid: React.CSSProperties = { display: "grid", gap: "var(--basalt-space-6)", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 340px), 1fr))", alignItems: "start", maxWidth: 1180, minWidth: 0 };

// ---- Synthetic files: grey shapes drawn here, no photograph ----

const svgFile = (name: string, w: number, h: number, words: string) =>
  new File([`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#3a3a3a"/><g fill="none" stroke="#6a6a6a" stroke-width="${Math.max(2, w / 120)}"><rect x="${w * 0.12}" y="${h * 0.18}" width="${w * 0.76}" height="${h * 0.46}" rx="${w * 0.03}"/><path d="M${w * 0.12} ${h * 0.78}H${w * 0.88}"/></g><text x="${w / 2}" y="${h * 0.46}" fill="#c0c0c0" font-family="sans-serif" font-size="${Math.round(w / 9)}" text-anchor="middle">${words}</text></svg>`], name, { type: "image/svg+xml", lastModified: 1764400000000 });
const textFile = (name: string, bytes: number, type: string) => new File(["x".repeat(bytes)], name, { type, lastModified: 1764400000000 });

interface Planned { file: File; state: FileState; error?: string }

/** A queue filled once on mount through the composer's own input (as a pick is), each file then moved to the state the picture shows. */
function useFilled(planned: () => Planned[]) {
  const [items] = React.useState(planned);
  const input = React.useRef<HTMLInputElement | null>(null);
  const queue = useFileQueue({
    initialState: "attached",
    noun: ["file", "files"],
    onAdd: (added: readonly FileEntry[]) => {
      for (const entry of added) {
        const want = items.find((item) => item.file === entry.file);
        if (want && want.state !== "attached") queue.update(entry.id, { state: want.state, error: want.error, progress: null });
      }
    },
  });
  React.useEffect(() => {
    const element = input.current;
    if (!element || !items.length) return;
    const transfer = new DataTransfer();
    for (const item of items) transfer.items.add(item.file);
    element.files = transfer.files;
    element.dispatchEvent(new Event("change", { bubbles: true }));
  }, [items]);
  return { queue, input };
}

const attach = (input: React.RefObject<HTMLInputElement | null>) => <IconButton icon={PaperclipIcon} label="Attach files" edge="start" onClick={() => input.current?.click()} />;
const noInput = { current: null } as React.RefObject<HTMLInputElement | null>;
const FOCUSED = { "data-wt-force": "focus" } as unknown as React.ComponentProps<typeof Composer>["textareaProps"];
const never = () => new Promise<void>(() => {});

const FULL = (): Planned[] => [
  { file: svgFile("slip-b14-approach.jpg", 1600, 850, "Slip B-14"), state: "attached" },
  { file: svgFile("bow-line.jpg", 850, 1600, "Bow line"), state: "sending" },
  { file: svgFile("pedestal-meter.jpg", 400, 400, "Meter"), state: "failed", error: "the connection dropped" },
  { file: textFile("tide-table-nov.csv", 3900, "text/csv"), state: "attached" },
  { file: textFile("haul-out-checklist.pdf", 182000, "application/pdf"), state: "failed", error: "the connection dropped" },
];
const ROWS = (): Planned[] => [
  { file: svgFile("slip-b14-approach.jpg", 1600, 850, "Slip B-14"), state: "attached" },
  { file: svgFile("bow-line.jpg", 850, 1600, "Bow line"), state: "attached" },
  { file: svgFile("stern-line.jpg", 850, 1600, "Stern line"), state: "sending" },
  { file: svgFile("pedestal-meter.jpg", 400, 400, "Meter"), state: "failed", error: "the connection dropped" },
  { file: svgFile("travel-lift.jpg", 1200, 900, "Lift"), state: "attached" },
];

// ---- Before: the prototype's own pictures ----

function useTheme() {
  const read = () => (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

/** The prototype's capture named `name`, at the window's width (1440, or 390 under 720) and in the page's theme, drawn at the CSS width it was taken at. */
function Before({ name, note }: { name: string; note?: string }) {
  const theme = useTheme();
  const width = window.innerWidth < 720 ? 390 : 1440;
  const picture = PICTURES[`${name}-${width}-${theme}`] ?? PICTURES[`${name}-${width === 390 ? 1440 : 390}-${theme}`];
  if (!picture) return <p style={label}>No prototype picture named {name}.</p>;
  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={label}>Before: the prototype (chat-a2), its own page{note ? `; ${note}` : ""}.</figcaption>
      <img src={picture.src} alt={`The prototype, ${name}`} style={{ display: "block", width: picture.width, maxWidth: "100%", height: "auto" }} />
    </figure>
  );
}

const After = ({ children, note }: { children: React.ReactNode; note?: string }) => <div style={{ minWidth: 0 }}><p style={label}>After: this build{note ? `; ${note}` : ""}.</p>{children}</div>;

/** After the page has drawn, put the harness's marks on what a state holds: a focus held by the inspector, a press. */
function Marks({ force, press, focus, children }: { force?: [string, string][]; press?: string; focus?: string; children: React.ReactNode }) {
  // The tray mounts once its chunk and the queue's files are in: the marks wait (up to 3s) until what they mark is on the page.
  React.useEffect(() => {
    let tries = 0;
    const timer = window.setInterval(() => {
      tries += 1;
      const ready = (force ?? []).every(([selector]) => document.querySelector(selector)) && (!press || document.querySelector(press)) && (!focus || document.querySelector(focus));
      if (!ready && tries < 30) return;
      window.clearInterval(timer);
      for (const [selector, kind] of force ?? []) { const el = document.querySelector(selector); el?.setAttribute("data-wt-force", kind); }
      if (press) (document.querySelector(press) as HTMLElement | null)?.click();
      if (focus) window.setTimeout(() => (document.querySelector(focus) as HTMLElement | null)?.focus(), 600);
    }, 100);
    return () => window.clearInterval(timer);
  }, []);
  return <>{children}</>;
}

// ---- The demos ----

function Full({ id = "full", planned = FULL, text = "Photos from the approach and the meter reading. The checklist is attached.", status = true, retry = true }: { id?: string; planned?: () => Planned[]; text?: string; status?: boolean; retry?: boolean }) {
  const { queue, input } = useFilled(planned);
  return (
    <Composer
      id={id}
      label="Message the dispatch desk"
      placeholder="Message the dispatch desk"
      defaultValue={text}
      queue={queue}
      fileInputRef={input}
      accept="image/*,.csv,.pdf"
      onPreview={() => {}}
      onRetry={retry ? (entry) => queue.update(entry.id, { state: "sending" }) : undefined}
      actions={attach(input)}
      status={status ? typingStatus(["Maren Solberg", "Kenji Sato"]) : undefined}
      onSend={() => {}}
    />
  );
}

function States() {
  return (
    <div style={grid}>
      <div><p style={label}>Empty: Send disabled</p><Composer label="Message the dispatch desk" placeholder="Message the dispatch desk" actions={attach(noInput)} onSend={() => {}} /></div>
      <div><p style={label}>Focused: the frame&apos;s ring at +2, its edge kept</p><Composer label="Message the dispatch desk" placeholder="Message the dispatch desk" actions={attach(noInput)} textareaProps={FOCUSED} onSend={() => {}} /></div>
      <div><p style={label}>With text</p><Composer label="Message the dispatch desk" defaultValue="Holding travel lift bay 2 for Kestrel until 09:15." actions={attach(noInput)} onSend={() => {}} /></div>
      <div><p style={label}>Sending: Send busy, the text kept until it is answered</p><Composer id="sending" label="Message the dispatch desk" defaultValue="Lines fast on B-14. Kestrel is in." actions={attach(noInput)} onSend={never} /></div>
      <div style={{ gridColumn: "1 / -1" }}><p style={label}>Full: a ready, a sending and a failed tile, a chip and a failed chip, with the typing line</p><Full /></div>
    </div>
  );
}

function StatesStep({ state }: { state: string }) {
  if (state === "before") return <Before name="states" note="the typing field focused and the sending demo switched on in place" />;
  return <After><Marks press="#sending .basalt-composer-send"><States /></Marks></After>;
}

function FullStep({ state }: { state: string }) {
  if (state === "before") return <Before name="full" />;
  if (state === "remove-focus") {
    return (
      <After note="the first tile's Remove focused: the ring is the disc's and crosses no neighbour">
        <Marks force={[["#full .basalt-composer-tile .basalt-composer-tile-remove", "focus"]]}><div style={{ maxWidth: 720 }}><Full /></div></Marks>
      </After>
    );
  }
  return <After><div style={{ maxWidth: 720 }}><Full /></div></After>;
}

function RowsStep({ state }: { state: string }) {
  const rtl = state.endsWith("rtl");
  if (state.startsWith("before")) return <Before name={rtl ? "full-rtl" : "full"} note={rtl ? "right to left" : undefined} />;
  return (
    <After note={rtl ? "right to left: Remove's box mirrored, 24 past each tile's end edge (its left)" : "two wrapped rows at touch size: Remove's 44px box along the row, a 24px column gap"}>
      <div dir={rtl ? "rtl" : "ltr"}><Full id="rows" planned={ROWS} text="" status={false} /></div>
    </After>
  );
}

function Editing({ dir = "ltr" }: { dir?: "ltr" | "rtl" }) {
  const [editing, setEditing] = React.useState(true);
  return (
    <div dir={dir} style={{ maxWidth: 720 }}>
      <Composer
        label={editing ? "Edit message" : "Message the dispatch desk"}
        placeholder="Message the dispatch desk"
        defaultValue="Holding the north gate open until 09:40."
        sendLabel={editing ? "Save" : "Send"}
        context={editing ? <ComposerContext icon={EditGlyph} title="Editing message" time={"8:16\u00a0AM"} dateTime="2026-11-29T08:16" onCancel={() => setEditing(false)} /> : undefined}
        actions={<IconButton icon={PaperclipIcon} label="Attach files" edge="start" aria-disabled={editing || undefined} />}
        onSend={() => setEditing(false)}
      />
    </div>
  );
}

function EditingStep({ state }: { state: string }) {
  if (state === "before") return <Before name="editing" note="Edit pressed on a message in place" />;
  return <After note="one band across the frame's top, a divider under it; Cancel with its Esc chip; no excerpt (the text holds the words)"><Editing /></After>;
}

function RtlStep({ state }: { state: string }) {
  if (state === "before") return <Before name="rtl" />;
  return <After note="right to left"><Marks press="#sending .basalt-composer-send"><div dir="rtl" style={{ display: "grid", gap: "var(--basalt-space-6)" }}><States /><Editing dir="rtl" /></div></Marks></After>;
}

function ModesStep() {
  return (
    <After>
      <div style={{ display: "grid", gap: "var(--basalt-space-6)", maxWidth: 720 }}>
        <Full />
        <Editing />
      </div>
    </After>
  );
}

// ---- Build C: Send ----


function SendBefore() {
  const theme = useTheme();
  const width = window.innerWidth < 720 ? 390 : 1440;
  const picture = SEND_BEFORE[`${width}-${theme}`];
  return (
    <figure style={{ margin: 0 }}>
      <figcaption style={label}>Before: this PR at 88869230, Send as the word at md (32), its key as chips beside it under Mod+Enter.</figcaption>
      {picture ? <img src={picture.src} alt="The composer before Send became an icon" style={{ display: "block", width: picture.width, maxWidth: "100%", height: "auto" }} /> : null}
    </figure>
  );
}

function SendSet({ mode, prefix }: { mode: "Enter" | "Mod+Enter"; prefix: string }) {
  return (
    <div style={grid}>
      <div><p style={label}>Empty</p><Composer label="Message the dispatch desk" placeholder="Message the dispatch desk" sendKey={mode} actions={attach(noInput)} onSend={() => {}} /></div>
      <div><p style={label}>Typed</p><Composer id={`${prefix}-typed`} label="Message the dispatch desk" defaultValue="Holding travel lift bay 2 for Kestrel until 09:15." sendKey={mode} actions={attach(noInput)} onSend={() => {}} /></div>
      <div><p style={label}>Busy</p><Composer id={`${prefix}-busy`} label="Message the dispatch desk" defaultValue="Lines fast on B-14." sendKey={mode} actions={attach(noInput)} onSend={never} /></div>
    </div>
  );
}

function SendStep({ state }: { state: string }) {
  if (state === "before") return <SendBefore />;
  const mode = state === "mod" ? "Mod+Enter" : "Enter";
  return (
    <After note={`Send is a square primary icon button, the core arrow up, named "Send"; ${mode === "Enter" ? "Enter sends" : "Mod+Enter sends"}; its key in its tooltip (open on the typed one)`}>
      <Marks press="#built-busy .basalt-composer-send" focus="#built-typed .basalt-composer-send">
        <div><p style={{ ...label, color: "var(--basalt-text-primary)" }}>As built: the row at its own sizes, Send at md (32, radius 6) on a pointer and 44 (radius 8) on touch (DECISIONS 465)</p><SendSet mode={mode} prefix="built" /></div>
      </Marks>
    </After>
  );
}

// A failed image with no Retry handler (Astra's red team of #196): "Not sent" takes its own line under XCircle, and wraps again under wider spacing.
const PASSIVE = (): Planned[] => [
  { file: svgFile("pedestal-meter.jpg", 400, 400, "Meter"), state: "failed", error: "the connection dropped" },
  { file: svgFile("slip-b14-approach.jpg", 1600, 850, "Slip B-14"), state: "failed", error: "the connection dropped" },
  { file: svgFile("bow-line.jpg", 850, 1600, "Bow line"), state: "attached" },
];
const SPACING = `.wt-spacing * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; }`;

function PassiveStep() {
  return (
    <After note="failed images with no Retry handler: “Not sent” whole on its own line under XCircle; below, the same under WCAG 1.4.12 text spacing">
      <style>{SPACING}</style>
      <div style={{ display: "grid", gap: "var(--basalt-space-6)", maxWidth: 720 }}>
        <Full id="passive" planned={PASSIVE} text="" status={false} retry={false} />
        <div className="wt-spacing"><Full id="passive-spaced" planned={PASSIVE} text="" status={false} retry={false} /></div>
      </div>
    </After>
  );
}

function CardStep() {
  return (
    <After note="in a card: the composer resets the card form, so the tray and Send keep their sizes">
      <Card style={{ maxWidth: 560 }}>
        <CardHeader><CardTitle>Berth &amp; Hoist Dispatch</CardTitle></CardHeader>
        <CardContent><Full id="in-card" status={false} /></CardContent>
      </Card>
    </After>
  );
}

export const ROUND_104: Round = {
  id: "104",
  title: "Chat, PR 2: the composer's tray",
  reviewed: false,
  summary:
    "The second of four PRs bringing the approved messenger prototype (chat-a2) into Basalt. The composer now carries files: `queue` (a useFileQueue) draws a tray above the text inside the one frame. An image is a 64px tile with the rim; any other file a 32px chip with the hairline. They wrap on one floor, 12 apart both ways. A ready tile opens the app's viewer. A waiting or sending one is dimmed under a spinner. A failed tile is one Retry button with no red wash. Remove on a tile is a 20px disc whose 44px box, at touch size, lies along the row (a 24px column gap). The state words are the queue's. Send is enabled with text, or with a file that has not failed. A pasted image keeps its own size. `ComposerContext` is the edit band: one line across the frame's top with a divider under it and Cancel with its Esc chip. Every before is the prototype's own page. Then Build C (the owner's pick, 29 Nov): Send is a square primary icon button with the arrow up, at md on a pointer (DECISIONS 465), and the key is in Send's tooltip; its before is this PR's own earlier composer.",
  steps: [
    {
      id: "states",
      name: "Before and after: empty, focused, with text, sending and full, at 1440 and 390",
      intro: "The composer's five states. The full one carries a ready, a sending and a failed tile, a chip and a failed chip, with the typing line in the row.",
      decisions: [
        "Send is md (take A′'s decision), not the prototype's 28; the tray's words are the queue's: Waiting, Sending, Sent, Not sent (A7).",
        "The tray: items 12 apart both ways on one floor (bottom-aligned); hairlines on the chip and the disc, the rim on a tile (an image's frame is the object) (B9).",
        "A failed tile is one neutral Retry button, named “Retry {name}: Not sent”, with the 45% danger hairline over the frame's fill and no red wash (A2).",
        NOT_REVIEWED,
      ],
      tryIt: ["Type, then clear the text: Send stays enabled while a file that has not failed is in the tray.", "Press Remove on a tile: focus goes to the next item's Remove."],
      states: ["before"],
      widths: [1440, 390],
      height: 900,
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <StatesStep state={state} />,
    },
    {
      id: "full",
      name: "Before and after: the full tray, and Remove focused",
      intro: "The tray on its own, at 1440 and 390. A tile's Remove draws its ring on the disc, 10px past the tile, inside the 12px gap.",
      decisions: [
        "Remove is a 20px disc (size-icon-md) 6px outside the tile's top end corner, surface-top with the hairline, the core close at 16; its box is 24 on a fine pointer.",
        "A chip: 32 tall, radius 6, the kind glyph at 16, the name at text-xs 500 cut, its size and kind in secondary, a ghost xs Retry when it failed and a ghost xs Remove.",
        NOT_REVIEWED,
      ],
      tryIt: ["Tab through the tray: Preview, Retry and Remove, each with its own ring."],
      states: ["before", "remove-focus"],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <FullStep state={state} />,
    },
    {
      id: "rows",
      name: "B9: two wrapped rows at 390 on touch, left to right and right to left",
      intro: "Beyond the approved look: at touch size Remove's disc stays where it is and its 44px box lies along the row, 24px past the tile's end edge and 20 inside it, 6 above and 38 below, so each tile keeps a band 44 wide and 64 tall for Preview or Retry.",
      decisions: [
        "The column gap is space-6 at touch size (the box ends where the next item begins); the row gap stays space-3, since the box reaches only 6px up; a row keeps space-6 after its last item.",
        "Fallback if he says no: a separate 44px Remove seat beside each tile (Astra's form).",
        NOT_REVIEWED,
      ],
      tryIt: ["On a phone, press near a tile's top end corner: Remove; anywhere else on the tile: Preview or Retry."],
      states: ["before", "rtl", "before-rtl"],
      widths: [390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <RowsStep state={state} />,
    },
    {
      id: "editing",
      name: "B6: editing, before and after",
      intro: "Beyond the approved look: the composer's context is a band, on one line, across the frame's top with a divider under it, 36 tall (44 on touch): the core edit glyph, “Editing message”, the time, and Cancel with an Esc chip. No excerpt when editing.",
      decisions: [
        "The prototype's rounded plate inside the frame was the box in a box; its excerpt repeated the sentence already in the field; “Press Esc to cancel edit” in the status line was wrong on a phone.",
        "Esc in the text cancels, as Cancel does, and focus goes back to the text; the band's words describe the text for assistive technology.",
        "Attach is aria-disabled while a text-only edit is open (the app's rule, here the example's).",
        NOT_REVIEWED,
      ],
      tryIt: ["Press Esc in the text: the band goes and Save is Send again."],
      states: ["before"],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <EditingStep state={state} />,
    },
    {
      id: "rtl",
      name: "Right to left, before and after",
      intro: "The five states and the edit band mirrored by logical properties: the tray starts at the right, Remove's disc sits at each tile's top left corner, Send is the row's last at the left.",
      decisions: ["Names, sizes and the time are each a bdi.", NOT_REVIEWED],
      tryIt: [],
      states: ["before"],
      widths: [1440],
      height: 900,
      pages: true,
      demo: ({ state }) => <RtlStep state={state} />,
    },
    {
      id: "modes",
      name: "Forced colours and more contrast",
      intro: "In forced colours the tile, the disc, the chip and the failed tile's chip draw a real CanvasText edge, a focused disc or tile a Highlight ring; under more contrast the hairline and the rim step by the mode's aliases.",
      decisions: [NOT_REVIEWED],
      tryIt: [],
      states: ["forced-colours", "more-contrast"],
      widths: [1440],
      height: 640,
      pages: true,
      demo: () => <ModesStep />,
    },
    {
      id: "send",
      name: "Build C: Send as an icon, the key in the tooltip (before and after)",
      intro: "The owner's pick (29 Nov): Send is a square primary IconButton with the core arrow up, named “Send”, at md on a pointer and 44 on touch (he chose md, DECISIONS 465). The key is in Send's tooltip in both modes, never chips beside it.",
      decisions: [
        "Section 3 of the picks decision (Fable) offered the row at 44 on every pointer beside md; the owner chose md (DECISIONS 465), so the row keeps its shipped sizes.",
        "The tooltip reads “Send” and the key (Enter, or ⌘↵ and Ctrl Enter under Mod+Enter); aria-keyshortcuts is on Send at all times. A tooltip no longer writes over a control's own aria-keyshortcuts.",
        "Not seen by him: the key named in the tooltip in Enter mode too; the rule that an icon-only control's shortcut lives in its tooltip; the tray's Retry is the clockwise arrow with a Retry tooltip.",
        NOT_REVIEWED,
      ],
      tryIt: ["Hover Send or Tab to it: the tooltip names it and its key.", "Press Enter in the typed one: one send."],
      states: ["before", "mod"],
      widths: [1440, 390],
      height: 900,
      pages: true,
      touch: true,
      fit: true,
      demo: ({ state }) => <SendStep state={state} />,
    },
    {
      id: "passive",
      name: "A failed image with no Retry: “Not sent” is never cut",
      intro: "Astra's red team of #196: with no onRetry a failed tile is no button, and its chip says “Not sent”. The words take a line of their own under XCircle, centred, and wrap again under wider spacing; the chip grows up from its floor.",
      decisions: ["Engineering inside the decided look: the chip, its fill, hairline and type are as decided; only its words may now wrap.", NOT_REVIEWED],
      tryIt: [],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: () => <PassiveStep />,
    },
    {
      id: "card",
      name: "In a card",
      intro: "A composer in a card resets the card's form, so its tray, its actions and Send are the sizes they are on the page.",
      decisions: [NOT_REVIEWED],
      tryIt: [],
      widths: [1440, 390],
      pages: true,
      touch: true,
      fit: true,
      demo: () => <CardStep />,
    },
  ],
};
