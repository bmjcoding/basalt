// Round 102: the chat round, PR 1, the messenger (Fable's decision, final with its revisions after the final positions; Neon and Opus drafted, Astra
// checked). `Messenger`, `Message`, `MessageBlock`, `MessageFile`, `MessageImage`, `useFollowEnd` and `JumpToLatest`, drawn on a berth dispatch thread
// (synthetic people and data). Built by Opus; the implementation has not been reviewed; the tests are written and not run (DECISIONS 359).
//
// "Before" is the approved prototype (`chat-a2`) as its own built page draws it, captured by round102-before.mjs into assets/round-102 (a few states are
// the prototype's page with its own text shortened or a bubble cloned in place, said on each picture). "After" is this build, live.
import { LinkIcon } from "@phosphor-icons/react";
import * as React from "react";

import {
  ActivityList,
  ActivityStep,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CodeBlock,
  CopyGlyph,
  DisclosureRow,
  EditGlyph,
  EmptyState,
  EventLogRule,
  Icon,
  IconButton,
  ImageViewer,
  JumpToLatest,
  LoadingShape,
  Mention,
  Message,
  MessageBlock,
  MessageFile,
  MessageImage,
  Messenger,
  preloadImageViewer,
  Presence,
  SettingsGlyph,
  StatusLine,
  StreamNote,
  StreamQuote,
  Tooltip,
  useCopyResult,
  useFollowEnd,
} from "../../packages/react/src/index";
import type { ImageViewerImage, MessageJoin, MessengerSize } from "../../packages/react/src/index";
import { PICTURES } from "./assets/round-102/index";
import type { Round } from "./rounds";

const NOT_REVIEWED = "Decided by the council (chat round: Neon and Opus drafted, Astra checked, Fable decided, then revised after the final positions); the owner approved the prototype and its picks (DECISIONS 442, 443, 446, 451). The implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };

// ---- Synthetic pictures: grey shapes drawn here, no photograph ----

const svg = (w: number, h: number, words: string) =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="#3a3a3a"/><g fill="none" stroke="#5c5c5c" stroke-width="${Math.max(2, w / 200)}"><rect x="${w * 0.1}" y="${h * 0.15}" width="${w * 0.8}" height="${h * 0.5}" rx="${w * 0.02}"/><path d="M${w * 0.1} ${h * 0.8}H${w * 0.9}M${w * 0.1} ${h * 0.88}H${w * 0.6}"/></g><text x="${w / 2}" y="${h * 0.42}" fill="#b0b0b0" font-family="sans-serif" font-size="${Math.round(w / 18)}" text-anchor="middle">${words}</text></svg>`)}`;
const APPROACH = svg(1600, 850, "Slip B-14 approach");
const PORTRAIT = svg(850, 1600, "Bow line");

// ---- The actions: Basalt's example row, Edit, Copy and Copy link, each with a name that says whose message it is ----

type CopyResult = ReturnType<typeof useCopyResult>;

/** The row itself. The copy results belong to the message (`MessageLine`, `ActedMessage`), so More closing on a press loses neither, and one line says the result. */
function Actions({ who, own, four, copy, link, text, id }: { who: string; own?: boolean; four?: boolean; copy: CopyResult; link: CopyResult; text: string; id?: string }) {
  const whose = own ? "your message" : `the message from ${who}`;
  return (
    <>
      {own ? <Tooltip content="Edit"><IconButton icon={EditGlyph} label={`Edit ${whose}`} size="xs" /></Tooltip> : null}
      <Tooltip content="Copy"><IconButton icon={CopyGlyph} label={`Copy ${whose}`} size="xs" done={copy.done} doneIcon={copy.doneIcon} onClick={() => void copy.copy(text)} /></Tooltip>
      <Tooltip content="Copy link"><IconButton icon={LinkIcon} label={`Copy a link to ${whose}`} size="xs" done={link.done} doneIcon={link.doneIcon} onClick={() => void link.copy(`${location.href.split("#")[0]}#${id ?? "thread"}`)} /></Tooltip>
      {four ? <Tooltip content="Edit"><IconButton icon={EditGlyph} label={`Edit ${whose}`} size="xs" /></Tooltip> : null}
      {four && !own ? <Tooltip content="Report"><IconButton icon={EditGlyph} label={`Report ${whose}`} size="xs" /></Tooltip> : null}
    </>
  );
}

/** One line for the whole thread that says a copy's result once, outside every action and every popover. */
const SaidContext = React.createContext<(words: string) => void>(() => {});

/** A message's copy results, said through the thread's line. */
function useCopies() {
  const copy = useCopyResult();
  const link = useCopyResult();
  const say = React.useContext(SaidContext);
  // Every write is said, the same words twice included: the result's state is a new object each time.
  React.useEffect(() => { if (copy.state.shown) say(copy.status); }, [copy.state, copy.status, say]);
  React.useEffect(() => { if (link.state.shown) say(link.status); }, [link.state, link.status, say]);
  return { copy, link };
}

/** A message written straight into a demo, with the example row: the copy results live here, on the message, so More closing on a press loses neither, and
 * Copy link names the message's own id. */
function ActedMessage({ text, four, id, ...props }: React.ComponentProps<typeof Message> & { text: string; four?: boolean }) {
  const own = React.useId().replace(/[^a-z0-9]/gi, "");
  const anchor = id ?? `message-${own}`;
  const { copy, link } = useCopies();
  return <Message {...props} id={anchor} actions={<Actions who={props.author} text={text} own={props.own} four={four} id={anchor} copy={copy} link={link} />} />;
}

/** The thread's one status line, outside the list (a polite live region the app owns). */
function Said({ children }: { children: React.ReactNode }) {
  const [said, setSaid] = React.useState({ words: "", id: 0 });
  const say = React.useCallback((words: string) => setSaid((now) => ({ words, id: now.id + 1 })), []);
  return <SaidContext.Provider value={say}>{children}<StatusLine className="basalt-visually-hidden" sendId={said.id}>{said.words}</StatusLine></SaidContext.Provider>;
}

const RETRY = (
  <>
    <Button size="sm" variant="primary">Retry</Button>
    <Button size="sm" variant="outline">Edit</Button>
  </>
);

// ---- The thread ----

interface Line {
  id: string;
  own?: boolean;
  author: string;
  time: string;
  join?: MessageJoin;
  status?: string;
  meta?: React.ReactNode;
  failed?: string;
  arrived?: boolean;
  text: string;
  body?: React.ReactNode;
}

const YOU = "Theo Vance";
const onWatch = <Presence status="active" label="On watch" />;

function lines(): (Line | { note: string; time: string; mark?: boolean } | { rule: string })[] {
  return [
    { rule: "Yesterday, Nov 27" },
    { id: "m1", author: "Maren Solberg", time: "4:42 PM", meta: onWatch, text: "Osprey cleared slip B-14 early ahead of the front. We can move Kestrel in at slack water tomorrow morning if the 50 A pedestal passes load check." },
    { note: "Slip B-14 reassigned from Osprey to Kestrel for Nov 28.", time: "4:45 PM", mark: true },
    { rule: "Today, Nov 28" },
    { id: "m2", author: "Maren Solberg", time: "8:14 AM", join: "first", meta: onWatch, text: "Morning watch is logged in. @Kenji Sato and @Theo Vance, Kestrel is ten minutes past the outer breakwater on VHF channel 16. Updated berth order is in the North Pier berth log.", body: <>Morning watch is logged in. <Mention>Kenji Sato</Mention> and <Mention you>Theo Vance</Mention>, Kestrel is ten minutes past the outer breakwater on VHF channel 16. Updated berth order is in the <a href="#berth-log">North Pier berth log</a>.</> },
    { id: "m3", author: "Maren Solberg", time: "8:15 AM", join: "last", status: "Edited", text: "Hoist slot 09:00 is confirmed on the 35 ton travel lift. Attached the depth survey and morning tide sheet for Dock B.", body: <><p>Hoist slot 09:00 is confirmed on the 35 ton travel lift. Attached the depth survey and morning tide sheet for Dock B.</p><MessageFile name="berth-b14-survey.pdf" size="420 KB" kind="PDF" onDownload={() => {}} /><MessageFile name="north-pier-tide-nov28.csv" size="18 KB" kind="CSV" onDownload={() => {}} /></> },
    { id: "o1", own: true, author: YOU, time: "8:16 AM", join: "first", status: "Sent", text: "Copy, @Maren Solberg. Cleats 4 and 6 are clear on B-14 and I marked the shore power checklist ready for inspection.", body: <><StreamQuote cite="Maren Solberg" time="8:14 AM">Kestrel is ten minutes past the outer breakwater on VHF channel 16.</StreamQuote><p>Copy, <Mention>Maren Solberg</Mention>. Cleats 4 and 6 are clear on B-14 and I marked the <a href="#shore-power">shore power checklist</a> ready for inspection.</p></> },
    { id: "o2", own: true, author: YOU, time: "8:17 AM", join: "last", status: "Sent", text: "Staged the spring line layout below so Kestrel can come straight in on port tie.", body: <><p>Staged the spring line layout below so Kestrel can come straight in on port tie.</p><Picture src={APPROACH} alt="A grey placeholder for the slip B-14 approach diagram." width={1600} height={850} name="slip-b14-approach.svg" facts="4.2 KB · 1600 × 850" /></> },
    { id: "m4", author: "Kenji Sato", time: "8:19 AM", join: "first", meta: onWatch, text: "Pedestal NP-B14 tripped once on moisture during the overnight squall, then held steady at 240 V after drying the seal. Current breaker readout:", body: <><p>Pedestal NP-B14 tripped once on moisture during the overnight squall, then held steady at 240 V after drying the seal. Current breaker readout:</p><CodeBlock title="slip-b14-pedestal.json" language="json" code={`{\n  "pedestalId": "NP-B14-240V",\n  "circuitRatingAmps": 50,\n  "groundFaultTripMilliamps": 28.4\n}`} /></> },
    { id: "m5", author: "Kenji Sato", time: "8:20 AM", join: "last", text: "Phase load is balanced and ground-fault leakage is back below 30 mA. Safe to plug Kestrel in as soon as lines are fast." },
    { note: "Travel lift hydraulic lock verified for 09:00 haul-out.", time: "8:26 AM", mark: true },
    { id: "m6", author: "Nadia Osei", time: "8:28 AM", meta: onWatch, text: "Slings are spaced for Kestrel’s 11.2 m beam. Ran the pre-haul check on the north apron:", body: <><p>Slings are spaced for Kestrel’s 11.2 m beam. Ran the pre-haul check on the north apron:</p><MessageBlock><DisclosureRow title="Travel lift pre-haul check" meta="3 steps · 1.4 s"><ActivityList><ActivityStep status="done" meta="0.4 s">Verified sling rating at 35 ton and checked strap wear</ActivityStep><ActivityStep status="done" meta="0.6 s">Confirmed north apron drainage and wheel chocks</ActivityStep><ActivityStep status="done" meta="0.4 s">Logged tide height +1.4 ft above mean lower low water</ActivityStep></ActivityList></DisclosureRow></MessageBlock></> },
    { id: "o3", own: true, author: YOU, time: "8:29 AM", failed: "The dock relay timed out.", text: "Holding the north gate open for Kestrel’s crew until 09:30 and setting secondary spring lines on B-14." },
  ];
}

function Entry({ line }: { line: ReturnType<typeof lines>[number] }) {
  if ("rule" in line) return <EventLogRule>{line.rule}</EventLogRule>;
  if ("note" in line) return <StreamNote time={line.time} mark={line.mark ? <Icon icon={SettingsGlyph} size={16} /> : undefined}>{line.note}</StreamNote>;
  return <MessageLine line={line} />;
}

function MessageLine({ line }: { line: Line }) {
  const { copy, link } = useCopies();
  return (
    <Message id={line.id} own={line.own} author={line.author} time={line.time} join={line.join} status={line.status} meta={line.meta} arrived={line.arrived}
      failed={line.failed ? { reason: line.failed, actions: RETRY } : undefined}
      actions={<Actions who={line.author} text={line.text} own={line.own} id={line.id} copy={copy} link={link} />}>
      {line.body ?? line.text}
    </Message>
  );
}

interface ThreadProps {
  size?: MessengerSize;
  dir?: "ltr" | "rtl";
  /** The port's height. */
  height?: number | string;
  /** Where the port opens: at the end (the default, as `useFollowEnd` opens it), scrolled to the top, or with a message's top at the port's top. */
  at?: "end" | "top" | `#${string}`;
  children?: React.ReactNode;
  /** Which message has arrived by a link. */
  arrived?: string;
  /** Messages that arrive once the port is open and the reader is away from the end: real arrivals, which Jump to latest counts. */
  arrivals?: Line[];
}

/** Two messages that arrive while the reader is scrolled up. */
const LATER: Line[] = [
  { id: "n1", author: "Maren Solberg", time: "8:31 AM", join: "first", text: "Kestrel just rounded the north dolphin. Bow line is ready on the port side." },
  { id: "n2", author: "Maren Solberg", time: "8:33 AM", join: "last", text: "Apron is clear. Signaling Kestrel into the haul-out well now." },
];

/** The app's port round a `Messenger`: it scrolls, keeps `space-1-5` at its sides (the decision's rule for a port that holds a thread), and holds Jump to latest. */
function Port({ size = "md", dir, height = 560, at = "end", children, arrived, arrivals }: ThreadProps) {
  const port = React.useRef<HTMLDivElement>(null);
  const follow = useFollowEnd(port);
  const [later, setLater] = React.useState<Line[]>([]);
  React.useEffect(() => {
    const box = port.current;
    if (!box) return undefined;
    if (at === "top") box.scrollTop = 0;
    else if (at.startsWith("#")) box.scrollTop = (box.querySelector<HTMLElement>(at)?.offsetTop ?? 0) - box.offsetTop;
    if (!arrivals) return undefined;
    // Once the reader is away from the end, the messages arrive, as a socket would deliver them.
    const timer = window.setTimeout(() => setLater(arrivals), 120);
    return () => window.clearTimeout(timer);
  }, [at, arrivals]);
  return (
    <Said><Opener>
      <div ref={port} dir={dir} aria-label="Berth & Hoist Dispatch messages" style={{ height, overflowY: "auto", paddingInline: "var(--basalt-space-1-5)", paddingBlock: "var(--basalt-space-2)" }}>
        <Messenger label="Berth & Hoist Dispatch" size={size}>
          {children ?? [...lines(), ...later].map((line, i) => <Entry key={"id" in line ? line.id : i} line={"id" in line && line.id === arrived ? { ...line, arrived: true } : line} />)}
        </Messenger>
        <JumpToLatest follow={follow} />
      </div>
    </Opener></Said>
  );
}

/** An image in a message, opened by the example's viewer; the viewer's dialog starts loading on the thumbnail's first hover, focus or touch. */
function Picture({ name, facts, ...props }: Omit<React.ComponentProps<typeof MessageImage>, "onOpen">) {
  return <MessageImage {...props} name={name} facts={facts} data-name={name} data-facts={facts} onOpen={React.useContext(OpenContext)} onPointerEnter={preloadImageViewer} onFocus={preloadImageViewer} onTouchStart={preloadImageViewer} />;
}
const OpenContext = React.createContext<(opener: HTMLButtonElement) => void>(() => {});

/**
 * The examples' viewer: Basalt's `ImageViewer` (chat PR 3). Its gallery is the thread's images in order, read from the thumbnails when one is pressed, and
 * focus goes back to the thumbnail that opened it. The images are the page's own `data:` drawings, which Download will not draw as a link, so Download
 * says what it was asked through the thread's status line, as round 103 does.
 */
function Opener({ children }: { children: React.ReactNode }) {
  const root = React.useRef<HTMLDivElement>(null);
  const opener = React.useRef<HTMLElement | null>(null);
  const say = React.useContext(SaidContext);
  const [images, setImages] = React.useState<ImageViewerImage[]>([]);
  const [index, setIndex] = React.useState<number | null>(null);
  const open = React.useCallback((button: HTMLButtonElement) => {
    const buttons = [...(root.current?.querySelectorAll<HTMLButtonElement>("button.basalt-message-image-open") ?? [])];
    setImages(buttons.map((b) => {
      const img = b.querySelector("img");
      const figure = b.closest("figure");
      const facts = figure?.dataset.facts;
      return { src: img?.getAttribute("src") ?? "", alt: img?.alt ?? "", width: Number(img?.getAttribute("width")) || 1, height: Number(img?.getAttribute("height")) || 1, name: figure?.dataset.name ?? "Image", facts: facts ? facts.split(" · ") : undefined };
    }));
    opener.current = button;
    setIndex(Math.max(0, buttons.indexOf(button)));
  }, []);
  return (
    <div ref={root} style={{ display: "contents" }}>
      <OpenContext.Provider value={open}>{children}</OpenContext.Provider>
      <ImageViewer images={images} index={index} onIndexChange={setIndex} onClose={() => setIndex(null)} opener={opener} onDownload={(image) => say(`Download asked for ${image.name}`)} />
    </div>
  );
}

function Dispatch(props: ThreadProps & { title?: string }) {
  return (
    <Card style={{ maxWidth: 720 }}>
      <CardHeader><CardTitle>{props.title ?? "Berth & Hoist Dispatch"}</CardTitle></CardHeader>
      <CardContent><Port {...props} /></CardContent>
    </Card>
  );
}

// ---- Before: the prototype's own pictures ----

function useTheme() {
  const read = () => (document.documentElement.getAttribute("data-theme") === "light" ? "light" : "dark");
  return React.useSyncExternalStore((change) => { const watch = new MutationObserver(change); watch.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme"] }); return () => watch.disconnect(); }, read, () => "dark");
}

/** The prototype's capture named `name`, at the window's width (1440, or 390 under 720) and in the page's theme, drawn at the CSS width it was taken at. A
 * whole window is drawn edge to edge (the shot's padding taken back), so it is the width the shot is named for. */
function Before({ name, note }: { name: string; note?: string }) {
  const theme = useTheme();
  const width = window.innerWidth < 720 ? 390 : 1440;
  const picture = PICTURES[`${name}-${width}-${theme}`] ?? PICTURES[`${name}-${width === 390 ? 1440 : 390}-${theme}`];
  if (!picture) return <p style={label}>No prototype picture named {name}.</p>;
  const caption = <figcaption style={{ ...label, margin: picture.full ? "var(--basalt-space-2) var(--basalt-space-4) 0" : label.margin }}>Before: the prototype (chat-a2), its own page{note ? `; ${note}` : ""}.</figcaption>;
  return (
    <figure style={{ margin: picture.full ? "calc(-1 * var(--basalt-space-8))" : 0 }}>
      {picture.full ? null : caption}
      <img src={picture.src} alt={`The prototype, ${name}`} style={{ display: "block", width: picture.width, maxWidth: "100%", height: "auto" }} />
      {picture.full ? caption : null}
    </figure>
  );
}

/** Every after has a status line for its copies (a `Port` holds its own). */
const After = ({ children, note }: { children: React.ReactNode; note?: string }) => <div><p style={label}>After: this build{note ? `; ${note}` : ""}.</p><Said>{children}</Said></div>;

/** After the page has drawn, put the harness's marks on what a state holds: a hover held by the inspector, a real pointer, a press. */
function useMarks(marks: { force?: [string, string][]; hover?: string; press?: string }) {
  React.useEffect(() => {
    const timer = window.setTimeout(() => {
      for (const [selector, kind] of marks.force ?? []) for (const el of Array.from(document.querySelectorAll(selector))) el.setAttribute("data-wt-force", kind);
      if (marks.hover) document.querySelector(marks.hover)?.setAttribute("data-wt-hover", "");
      if (marks.press) (document.querySelector(marks.press) as HTMLElement | null)?.click();
    }, 150);
    return () => window.clearTimeout(timer);
  }, []);
}

const Marks = ({ force, hover, press, children }: { force?: [string, string][]; hover?: string; press?: string; children: React.ReactNode }) => { useMarks({ force, hover, press }); return <>{children}</>; };

// ---- The steps' demos ----

function ThreadStep({ state }: { state: string }) {
  if (state === "before") return <Before name="thread" />;
  if (state === "before-top") return <Before name="thread-top" note="scrolled to the top" />;
  return <After><Dispatch height={state === "top" ? 640 : 640} at={state === "top" ? "top" : "end"} /></After>;
}

function Rtl({ state }: { state: string }) {
  if (state === "before") return <Before name="rtl" />;
  return <After><Dispatch dir="rtl" height={640} at="top" /></After>;
}

const GROUP = (
  <>
    <ActedMessage author="Maren Solberg" time="8:14 AM" join="first" meta={onWatch} text="Kestrel is past the outer breakwater.">Kestrel is past the outer breakwater.</ActedMessage>
    <ActedMessage id="middle" author="Maren Solberg" time="8:15 AM" join="middle" text="Slack water at 09:10 by the tide table, so the haul-out can start on time.">Slack water at 09:10 by the tide table, so the haul-out can start on time.</ActedMessage>
    <ActedMessage id="last" author="Maren Solberg" time="8:15 AM" join="last" text="Bow line ready on port side.">Bow line ready on port side.</ActedMessage>
  </>
);

function GroupHover({ state }: { state: string }) {
  const which = state === "hover-middle" ? "#middle" : "#last";
  return (
    <Marks force={[[which, "hover"]]}>
      <After note={state === "hover-middle" ? "the middle bubble hovered: its lane" : "the last bubble hovered: its foot"}><div style={{ maxWidth: 720 }}><Messenger label="Dispatch">{GROUP}</Messenger></div></After>
    </Marks>
  );
}

function PhoneActions({ state }: { state: string }) {
  if (state === "before") return <Before name="touch-actions" note="the row of 44px icons under each group" />;
  return <After note="one More beside every bubble, a foot of words; the same messages as the before"><Port height={720} at="#m3" /></After>;
}

const SHORT = (
  <>
    <ActedMessage author="Maren Solberg" time="8:14 AM" join="first" text="Clear.">Clear.</ActedMessage>
    <ActedMessage author="Maren Solberg" time="8:14 AM" join="middle" text="Lines fast.">Lines fast.</ActedMessage>
    <ActedMessage author="Maren Solberg" time="8:15 AM" join="last" text="OK?">OK?</ActedMessage>
    <ActedMessage own author={YOU} time="8:15 AM" join="first" status="Sent" text="Yes.">Yes.</ActedMessage>
    <ActedMessage own author={YOU} time="8:16 AM" join="middle" status="Sent" text="Go.">Go.</ActedMessage>
    <ActedMessage own author={YOU} time="8:16 AM" join="last" status="Sent" text="Thanks.">Thanks.</ActedMessage>
  </>
);

function ShortJoined({ state }: { state: string }) {
  if (state === "before") return <Before name="short-joined" note="its text shortened in place and a bubble cloned to make three" />;
  if (state === "before-sm") return <Before name="short-joined-sm" note="the compact card, its text shortened in place" />;
  return <After note={state === "sm" ? "sm" : "md"}><div style={{ maxWidth: 560 }}><Messenger label="Dispatch" size={state === "sm" ? "sm" : "md"}>{SHORT}</Messenger></div></After>;
}

function TallMiddle({ state }: { state: string }) {
  if (state === "before") return <Before name="tall-middle" note="a middle bubble's text lengthened in place, hovered" />;
  return (
    <Marks force={[["#tall", "hover"]]}>
      <After note="the middle bubble hovered: the lane on its last line">
        <div style={{ maxWidth: 900 }}>
          <Messenger label="Dispatch">
            <ActedMessage author="Kenji Sato" time="8:19 AM" join="first" text="Pedestal NP-B14 tripped once on moisture.">Pedestal NP-B14 tripped once on moisture.</ActedMessage>
            <ActedMessage id="tall" author="Kenji Sato" time="8:20 AM" join="middle" text="Phase load is balanced and ground-fault leakage is back below 30 mA after drying the seal. The breaker held through the morning test at 240 V, the relay answered every poll, and the meter's log shows no trip since 05:40. Safe to plug Kestrel in as soon as lines are fast.">Phase load is balanced and ground-fault leakage is back below 30 mA after drying the seal. The breaker held through the morning test at 240 V, the relay answered every poll, and the meter's log shows no trip since 05:40. Safe to plug Kestrel in as soon as lines are fast.</ActedMessage>
            <ActedMessage author="Kenji Sato" time="8:21 AM" join="last" text="Logging it now.">Logging it now.</ActedMessage>
          </Messenger>
        </div>
      </After>
    </Marks>
  );
}

function Lane640() {
  return (
    <Marks force={[["#lane", "hover"]]}>
      <After note="a container of exactly 640, four actions and 12:59 PM, hovered">
        <div style={{ width: 640, outline: "1px dashed var(--basalt-border-hairline)" }}>
          <Messenger label="Dispatch">
            <ActedMessage id="lane" author="Maren Solberg" time="12:59 PM" join="first" text="Kestrel is past the outer breakwater and Osprey has cleared B-14, so the north crane can start the lift as soon as the slings are spaced for the beam." four>Kestrel is past the outer breakwater and Osprey has cleared B-14, so the north crane can start the lift as soon as the slings are spaced for the beam.</ActedMessage>
            <ActedMessage author="Maren Solberg" time="12:59 PM" join="last" text="Go when ready." four>Go when ready.</ActedMessage>
          </Messenger>
        </div>
      </After>
    </Marks>
  );
}

function FailedQuote({ state }: { state: string }) {
  if (state === "sm") {
    return (
      <After note="sm (the decider's answer on #193): every line the control's box reaches wraps short of it, two lines in sm; a one-line failed bubble is as tall as an unfailed one; a leading quote starts at the control's bottom edge">
        <div style={{ maxWidth: 360 }}>
          <Messenger label="Dispatch" size="sm">
            <ActedMessage own author={YOU} time="8:27 AM" status="Sent" text="Holding the gate.">Holding the gate.</ActedMessage>
            <ActedMessage own author={YOU} time="8:28 AM" failed={{ reason: "The dock relay timed out.", actions: RETRY }} text="Holding the gate.">Holding the gate.</ActedMessage>
            <ActedMessage own author={YOU} time="8:29 AM" failed={{ reason: "The dock relay timed out.", actions: RETRY }} text="Holding the north gate.">
              <StreamQuote cite="Maren Solberg" time="8:14 AM">Kestrel is ten minutes out.</StreamQuote>
              <p>Holding the north gate.</p>
            </ActedMessage>
            <ActedMessage own author={YOU} time="8:30 AM" failed={{ reason: "The dock relay timed out.", actions: RETRY }} text="Holding the north gate open for the crew until half past nine, per the gate log, and the stern swings clear of the fuel dock at the turn.">Holding the north gate open for the crew until half past nine, per the <a href="#gate-log">gate log</a>, and the stern swings clear of the fuel dock at the turn.</ActedMessage>
          </Messenger>
        </div>
      </After>
    );
  }
  return (
    <After note="a failed message that begins with a quote: the quote starts under the control's line">
      <div style={{ maxWidth: 720 }}>
        <Messenger label="Dispatch">
          <ActedMessage own author={YOU} time="8:29 AM" failed={{ reason: "The dock relay timed out.", actions: RETRY }} text="Holding the north gate open for Kestrel’s crew until 09:30.">
            <StreamQuote cite="Maren Solberg" time="8:14 AM">Kestrel is ten minutes past the outer breakwater on VHF channel 16.</StreamQuote>
            <p>Holding the north gate open for Kestrel’s crew until 09:30.</p>
          </ActedMessage>
        </Messenger>
      </div>
    </After>
  );
}

function Pane360({ state }: { state: string }) {
  if (state === "before") return <Before name="pane-360" note="the compact card beside the thread at 1440: the prototype's avatar follows the window" />;
  return (
    <After note="the thread in a 360px pane at 1440: the avatar is 28, by the container">
      <div style={{ display: "flex", gap: 24, alignItems: "flex-start" }}>
        <div style={{ width: 360, flex: "none", boxShadow: "0 0 0 1px var(--basalt-border-hairline)" }}><Port height={560} at="top" /></div>
      </div>
    </After>
  );
}

function Portrait({ state }: { state: string }) {
  if (state === "before") return <Before name="portrait" note="an image's size set to 850 by 1600 in place" />;
  if (state === "open") return <Marks press=".basalt-message-image-open"><PortraitThread note="pressed: Basalt's ImageViewer opens on it at Fit" /></Marks>;
  return <PortraitThread note="850 by 1600, capped at 360 on its longer side" />;
}

function PortraitThread({ note }: { note: string }) {
  return (
    <After note={note}><Opener>
      <Messenger label="Dispatch">
        <ActedMessage author="Nadia Osei" time="8:31 AM" text="Bow line on the port cleat.">
          <p>Bow line on the port cleat.</p>
          <Picture src={PORTRAIT} alt="A grey placeholder for a portrait photo of the bow line." width={850} height={1600} name="bow-line.jpg" facts="3.9 KB · 850 × 1600" />
        </ActedMessage>
      </Messenger>
    </Opener></After>
  );
}

function NoteMark({ state }: { state: string }) {
  if (state === "before") return <Before name="note" note="the note's mark in tertiary" />;
  return (
    <After note="the mark in secondary, in the sentence's first line">
      <div style={{ maxWidth: 560 }}>
        <Messenger label="Dispatch">
          <StreamNote time="4:45 PM" mark={<Icon icon={SettingsGlyph} size={16} />}>Slip B-14 reassigned from Osprey to Kestrel for Nov 28.</StreamNote>
          <StreamNote time="8:26 AM" mark={<Icon icon={SettingsGlyph} size={16} />}>Travel lift hydraulic lock verified for 09:00 haul-out on the north apron.</StreamNote>
        </Messenger>
      </div>
    </After>
  );
}

const FAILED_ONE = <ActedMessage own author={YOU} time="8:29 AM" failed={{ reason: "The dock relay timed out.", actions: RETRY }} text="Holding the gate.">Holding the gate.</ActedMessage>;
const FAILED_THREE = <ActedMessage id="three" own author={YOU} time="8:30 AM" failed={{ reason: "The dock relay timed out.", actions: RETRY }} text="Holding the north gate open for Kestrel’s crew until 09:30 and setting secondary spring lines on B-14 so the stern can swing clear of the fuel dock when the tide turns.">Holding the north gate open for Kestrel’s crew until 09:30 and setting secondary spring lines on B-14 so the stern can swing clear of the fuel dock when the tide turns.</ActedMessage>;

function Failed({ state }: { state: string }) {
  if (state === "before-tooltip") return <Before name="failed-tooltip" />;
  if (state === "before-popover") return <Before name="failed-popover" />;
  if (state === "before") return <Before name="failed" />;
  const body = <div style={{ maxWidth: 720, paddingBlockStart: state === "popover" ? 220 : state === "hover" ? 48 : 0 }}><Messenger label="Dispatch">{FAILED_ONE}{FAILED_THREE}</Messenger></div>;
  if (state === "hover") return <Marks hover="#three .basalt-message-failed-control"><After note="the tooltip, a real pointer on the control">{body}</After></Marks>;
  if (state === "popover") return <Marks press="#three .basalt-message-failed-control"><After note="the popover, its opener's level plus one">{body}</After></Marks>;
  if (state === "rtl") return <After note="right to left: the control at the top end corner, the words keeping their own direction"><div dir="rtl">{body}</div></After>;
  return <After note="a one-line and a three-line message">{body}</After>;
}

function Linked({ state }: { state: string }) {
  if (state === "own") return <After note="your message a link opened, with its link: the underline steps to secondary on the wash"><Dispatch height={560} arrived="o1" /></After>;
  if (state === "rtl") return <After note="right to left"><Dispatch dir="rtl" height={560} arrived="m5" /></After>;
  return <After note="the message a link opened: the wash inside its rim and the word"><Dispatch height={560} arrived="m5" /></After>;
}

function Jump({ state }: { state: string }) {
  if (state === "before") return <Before name="jump" note="2 new messages" />;
  return <After note="scrolled up; two messages then arrived below (real arrivals: press the control to go to the first)"><Dispatch height={560} at="top" arrivals={LATER} /></After>;
}

/** Loading, empty and the thread are one example in one port of one height (section 9.4): only what the port holds changes. */
function LoadingEmpty({ state }: { state: string }) {
  const held = { height: 480, overflowY: "auto", paddingInline: "var(--basalt-space-1-5)", paddingBlock: "var(--basalt-space-2)" } as const;
  const inner = state === "empty" ? (
    <div style={{ ...held, display: "grid", alignContent: "center" }}>
      <EmptyState title="No messages yet" description="Ask about slip assignments, VHF channel 16 or hoist times." actions={<><Button size="sm">Shore power on B-14</Button><Button size="sm">Log Kestrel’s arrival</Button><Button size="sm">Book the 09:00 lift</Button></>} />
    </div>
  ) : state === "content" ? (
    <Port height={480} />
  ) : (
    <div style={held}>
      <LoadingShape loading showAfter={0} shape={() => (
        <Messenger label="Loading">
          <Message author="Maren Solberg" time="8:14 AM" join="first">Checking slip assignments and shore power readiness for the morning arrivals on Dock B.</Message>
          <Message author="Maren Solberg" time="8:15 AM" join="last">Tide survey and travel lift slots are posted for the 09:00 watch.</Message>
          <Message own author={YOU} time="8:16 AM" status="Sent">Copy, cleats 4 and 6 are clear on B-14 and ready for Kestrel.</Message>
          <StreamNote time="8:17 AM">Slip B-14 reassigned for morning arrival.</StreamNote>
          <Message author="Kenji Sato" time="8:20 AM">Pedestal load test completed at 240 V with zero ground fault alarms.</Message>
        </Messenger>
      )}>{null}</LoadingShape>
    </div>
  );
  return (
    <After note={state === "empty" ? "empty, in the thread's own port" : state === "content" ? "the thread, in the same port" : "loading, the shape taken from a Messenger of the thread's own size, in the same port"}>
      <Card style={{ maxWidth: 720 }}>
        <CardHeader><CardTitle>Berth & Hoist Dispatch</CardTitle></CardHeader>
        <CardContent>{inner}</CardContent>
      </Card>
    </After>
  );
}

function CardSm({ state }: { state: string }) {
  if (state === "before") return <Before name="card-sm" note="the Harbormaster desk card" />;
  return (
    <After note="the sm thread in a card">
      <Card style={{ maxWidth: 360 }}>
        <CardHeader><CardTitle>Harbormaster desk</CardTitle></CardHeader>
        <CardContent>
          <Port size="sm" height={300}>
            <ActedMessage author="Maren Solberg" time="8:10 AM" text="Slip B-14 is open after 08:30. Fuel dock closes at 19:00.">Slip B-14 is open after 08:30. Fuel dock closes at 19:00.</ActedMessage>
            <ActedMessage own author={YOU} time="8:12 AM" join="first" status="Sent" text="Logged Kestrel for B-14 and requested the 09:00 lift.">Logged Kestrel for B-14 and requested the 09:00 lift.</ActedMessage>
            <ActedMessage own author={YOU} time="8:12 AM" join="last" status="Sent" text="Standing by on VHF 16.">Standing by on VHF 16.</ActedMessage>
          </Port>
        </CardContent>
      </Card>
    </After>
  );
}

function LightTheirs({ state }: { state: string }) {
  if (state === "before") return <Before name="thread-top" note="theirs on #fafafa in light" />;
  return <After note="theirs on white in light (levels 1 to 3 are one white; the rim shows the bubble)"><Dispatch height={640} at="top" /></After>;
}

export const ROUND_102: Round = {
  id: "102",
  title: "Chat, PR 1: the messenger",
  reviewed: false,
  summary:
    "A two-sided thread of message bubbles beside the editorial Stream: yours on the plate at the end side, theirs on the level's surface at the start side, radius 12 with a 2px joined corner and a 2px seam, Basalt's one rim. A bubble is a place, never a tab stop. A message that was not sent keeps its fill, takes the danger hairline, \"Not sent\" and XCircle in its corner. In the wide thread the actions are in a group's last foot and an earlier bubble's lane; everywhere else one More sits beside every bubble. Jump to latest is Back to top's control at the other end. Neutral only: the bubble colours are PR 4.",
  steps: [
    {
      id: "thread",
      name: "The thread, before and after",
      intro: "The berth dispatch thread in a card, at 1440 and at 390. It opens at the end; the before is the prototype's own page.",
      decisions: ["Theirs on the surface of the bubble's own level (white in light, #111111 in a card in dark); yours on the plate of the level the thread sits in.", "Every length is a token; a bubble is at most 75% or 54ch of its track in the wide thread, and leaves 48px for More everywhere else.", NOT_REVIEWED],
      tryIt: ["Scroll up: Jump to latest appears at the bottom; press it.", "Hover a message at 1440: its actions show."],
      states: ["before", "top", "before-top"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 900,
      demo: ({ state }) => <ThreadStep state={state} />,
    },
    {
      id: "rtl",
      name: "Right to left",
      intro: "Sides, corners, the avatar and the rows mirror by logical properties; times, names, sizes and an image's facts are isolated.",
      decisions: ["The prototype's right-to-left captures read \"AM 8:26\" and \"KB 3.9\"; each is a bdi now.", NOT_REVIEWED],
      tryIt: ["Read a time and a file's size."],
      states: ["before"],
      widths: [1440],
      pages: true,
      height: 900,
      demo: ({ state }) => <Rtl state={state} />,
    },
    {
      id: "group",
      name: "A group of three, its actions",
      intro: "In the wide thread a group's last bubble carries its actions in the foot, and an earlier one in a lane beside it, centred on its last line.",
      decisions: ["The lane is always laid out, so nothing moves when it shows; it shows on hover, focus or an open popup, in at once and out over duration-fast.", NOT_REVIEWED],
      tryIt: ["Hover each bubble; Tab through the actions."],
      states: ["hover-last", "hover-middle"],
      widths: [1440],
      pages: true,
      demo: ({ state }) => <GroupHover state={state} />,
    },
    {
      id: "phone",
      name: "At 390: More beside every bubble (B7)",
      intro: "Beyond the approved look: on a phone every bubble, the last included, has one More in its 48px seat, and the foot holds words only. The prototype drew a row of 44px icons under each group.",
      decisions: ["One route for every bubble; nothing changes when a message joins; about 20px back a group. Fallback if he says no: the prototype's row under the last bubble at touch size, capped at three and a menu.", NOT_REVIEWED],
      tryIt: ["Press More: the popover holds the actions at 44."],
      states: ["before"],
      widths: [390],
      touch: true,
      fit: true,
      pages: true,
      height: 844,
      demo: ({ state }) => <PhoneActions state={state} />,
    },
    {
      id: "short",
      name: "Three short joined messages at 390 (B8)",
      intro: "Beyond the approved look: at touch size a bubble is at least 44 tall, its words centred, the 2px seam kept, so two More boxes never meet (8px taller in sm, 2px in md).",
      decisions: ["No fallback keeps both the seam and the targets.", NOT_REVIEWED],
      tryIt: ["Press each More."],
      states: ["before", "sm", "before-sm"],
      widths: [390],
      touch: true,
      fit: true,
      pages: true,
      height: 640,
      demo: ({ state }) => <ShortJoined state={state} />,
    },
    {
      id: "tall",
      name: "A tall middle bubble hovered (B10)",
      intro: "Beyond the approved look: the lane sits on the bubble's last line, where the row under a group's last bubble is, not half a bubble away.",
      decisions: ["Fallback: centred, as the prototype.", NOT_REVIEWED],
      tryIt: ["Hover the tall bubble."],
      states: ["before"],
      widths: [1440],
      pages: true,
      demo: ({ state }) => <TallMiddle state={state} />,
    },
    {
      id: "lane-640",
      name: "The lane at a container of exactly 640",
      intro: "Four actions and the longest time (\"12:59 PM\") beside a full-width bubble: the bubble gives way to the lane, a max-content track, so nothing overflows or wraps.",
      decisions: ["A new state he has not seen, with no before.", NOT_REVIEWED],
      tryIt: ["Turn on text spacing (WCAG 1.4.12): the lane still fits."],
      widths: [1440],
      pages: true,
      demo: () => <Lane640 />,
    },
    {
      id: "failed-quote",
      name: "A failed message that begins with a quote (B11)",
      intro: "Beyond the approved look: a block that begins a failed message starts at the bottom edge of the control's box (30 below the bubble's inner top edge, 40 at touch size, in md and sm) at its full width, instead of standing 32px narrow beside the control for its whole height.",
      decisions: ["The shipped stream's own rule and cost.", NOT_REVIEWED],
      tryIt: ["Hover the corner control."],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      states: ["sm"],
      demo: ({ state }) => <FailedQuote state={state} />,
    },
    {
      id: "pane-360",
      name: "The thread in a 360px pane at 1440 (B12)",
      intro: "The avatar is 28 in a container under 480, by the thread's container and never the window; and in a pane under 640 the thread uses More, not the lane.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Hover a bubble: More shows at 24."],
      states: ["before"],
      widths: [1440],
      pages: true,
      demo: ({ state }) => <Pane360 state={state} />,
    },
    {
      id: "portrait",
      name: "A portrait image at 390 (B12)",
      intro: "An image is at most 360 on its longer side: the prototype's 850 by 1600 stood 678 tall; it is 191 by 360 now. A press opens it in Basalt's ImageViewer, now that it ships.",
      decisions: ["The caption's two parts stand space-0-5 apart when they wrap.", NOT_REVIEWED],
      tryIt: ["Hover the image: the expand cue shows (no shadow) and the cursor is zoom-in.", "Press it: Basalt's ImageViewer (chat PR 3) opens on it at Fit, full screen under 720; Close or Esc gives focus back to the thumbnail."],
      states: ["before", "open"],
      widths: [390],
      touch: true,
      fit: true,
      pages: true,
      height: 844,
      demo: ({ state }) => <Portrait state={state} />,
    },
    {
      id: "light",
      name: "Theirs in light: #fafafa to white",
      intro: "In light theirs is white: levels 1 to 3 are one white and the rim shows the bubble. The prototype's #fafafa was 1.04:1 from white.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Compare the light pictures."],
      states: ["before"],
      widths: [1440],
      pages: true,
      height: 900,
      demo: ({ state }) => <LightTheirs state={state} />,
    },
    {
      id: "note",
      name: "The note's mark (B12)",
      intro: "The centred note's mark is secondary, as every icon outside navigation is at rest, and it is an inline box on the sentence's first line, so a wrapped note never leaves the mark or the time alone.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Narrow the window: the sentence balances."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      demo: ({ state }) => <NoteMark state={state} />,
    },
    {
      id: "failed",
      name: "A message that was not sent",
      intro: "Its own fill, the danger hairline at 45% over it, \"Not sent\" in the foot and XCircle inside its top end corner, in a seat on the first line. Every line the control's box reaches wraps short of it: one in md on a fine pointer, two in sm and at touch size (the decider's answer on #193). Hover or focus opens the tooltip; a press opens the popover.",
      decisions: ["The seat replaces the prototype's 40px gutter on every line (A1).", "Retry is primary in the popover on purpose: one surface, one thing to do.", "While the popover is open only its own tooltip is closed.", NOT_REVIEWED],
      tryIt: ["Hover, then press the corner control; press Esc."],
      states: ["hover", "popover", "rtl", "before", "before-tooltip", "before-popover"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 560,
      demo: ({ state }) => <Failed state={state} />,
    },
    {
      id: "linked",
      name: "Linked",
      intro: "The message a link opened: scrolled to, focused with no ring, the selected wash over its fill inside its rim, and the word.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Press anywhere: the mark goes."],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 700,
      states: ["own", "rtl"],
      demo: ({ state }) => <Linked state={state} />,
    },
    {
      id: "jump",
      name: "New messages (B2)",
      intro: "Beyond the approved look: the control is Back to top's, a secondary sm Button with the core arrow-down and the words, the hairline and shadow-overlay, level 1, in a zero-height dock at the port's bottom. It fades and never slides.",
      decisions: ["The prototype's was a second look (level 3, taller, sliding).", NOT_REVIEWED],
      tryIt: ["Scroll up in the thread; press the control: the first new message takes focus."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      height: 700,
      demo: ({ state }) => <Jump state={state} />,
    },
    {
      id: "states",
      name: "Loading and empty",
      intro: "LoadingShape draws the bubbles' own outlines from a Messenger of the thread's size; EmptyState is as shipped, with the app's suggestions.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Compare the two at 390."],
      states: ["empty", "content"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      demo: ({ state }) => <LoadingEmpty state={state} />,
    },
    {
      id: "card-sm",
      name: "The sm thread in a card",
      intro: "The compact thread: 13px words, a 24px avatar, tighter padding, and More beside every bubble at every width.",
      decisions: ["In sm the name and the words are both 13px on purpose: weight and ink tell them apart.", NOT_REVIEWED],
      tryIt: ["Hover a bubble: More shows."],
      states: ["before"],
      widths: [1440, 390],
      touch: true,
      fit: true,
      pages: true,
      demo: ({ state }) => <CardSm state={state} />,
    },
    {
      id: "modes",
      name: "More contrast and forced colours",
      intro: "More contrast: every bubble's rim steps by the alias to the input boundary; the failed rim is full danger. Forced colours: bubbles are Canvas with CanvasText ink and border, and the actions always show.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Turn on Increase Contrast."],
      states: ["more-contrast", "forced-colours"],
      widths: [1440, 390],
      touch: true,
      pages: true,
      height: 900,
      demo: () => <Dispatch height={760} />,
    },
  ],
};
