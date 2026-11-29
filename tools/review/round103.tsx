// Round 103: the chat round's PR 3, the image viewer (Fable's decision, final with its revisions after the final positions; sections 2.8, 4.2 and 6.2 B1).
// `ImageViewer` is the diagram viewer's dialog with an image in it, on the shared zoom controller. "Before" is the approved prototype (chat-a2's own built page,
// its final build of 28 Nov), captured again for fix pass 1 at Fit and at 200% in both themes at 1440 and 390, so before and after are at one magnification
// (Astra's review of PR 192, item 10: the first "zoomed" captures were the prototype at 100%). They are in assets/round-103, drawn at the width they were taken at;
// "after" is the build, over a plain page. Built by Opus; the
// implementation has not been reviewed; the tests are written and not run (DECISIONS 359). Synthetic data only: the two images are the prototype's own
// synthetic SVG drawings.

import * as React from "react";

import { Button, ImageViewer } from "../../packages/react/src/index";
import type { ImageViewerImage } from "../../packages/react/src/index";
import beforeFit390Dark from "./assets/round-103/before-fit-390-dark.png";
import beforeFit390Light from "./assets/round-103/before-fit-390-light.png";
import beforeFit1440Dark from "./assets/round-103/before-fit-1440-dark.png";
import beforeFit1440Light from "./assets/round-103/before-fit-1440-light.png";
import beforeZoomed390Dark from "./assets/round-103/before-zoomed-390-dark.png";
import beforeZoomed390Light from "./assets/round-103/before-zoomed-390-light.png";
import beforeZoomed1440Dark from "./assets/round-103/before-zoomed-1440-dark.png";
import beforeZoomed1440Light from "./assets/round-103/before-zoomed-1440-light.png";
import type { Round } from "./rounds";

declare global {
  interface Window { __BASALT_READY__?: Promise<unknown> }
}

const NOT_REVIEWED = "Decided by the council (the chat round: Neon and Opus drafted, Astra checked, Fable decided, then revised after the final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359). What a screen reader says has not been checked by a person.";
const UNSEEN = "Seen by no seat: the hint's words (\"previous, next\"), the stage's key sentence, Download's name with the file's name, the count after the facts, and the stage as a level-2 band (2.8 names its level; how it looks is the builder's reading).";

// ---- The prototype's two synthetic drawings, as it drew them (data.ts of chat-a2) ----
const BERTH = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340" width="1600" height="850"><rect width="640" height="340" fill="#0d1117"/><g stroke="#1e2631" stroke-width="1"><line x1="0" y1="68" x2="640" y2="68"/><line x1="0" y1="136" x2="640" y2="136"/><line x1="0" y1="204" x2="640" y2="204"/><line x1="0" y1="272" x2="640" y2="272"/><line x1="128" y1="0" x2="128" y2="340"/><line x1="256" y1="0" x2="256" y2="340"/><line x1="384" y1="0" x2="384" y2="340"/><line x1="512" y1="0" x2="512" y2="340"/></g><rect x="36" y="34" width="568" height="34" rx="4" fill="#1c2128" stroke="#3c444f" stroke-width="1.5"/><rect x="112" y="68" width="26" height="202" rx="3" fill="#1c2128" stroke="#3c444f" stroke-width="1.5"/><rect x="404" y="68" width="26" height="202" rx="3" fill="#1c2128" stroke="#3c444f" stroke-width="1.5"/><g fill="#9aa4b2"><rect x="134" y="108" width="7" height="16" rx="2"/><rect x="134" y="196" width="7" height="16" rx="2"/><rect x="399" y="108" width="7" height="16" rx="2"/><rect x="399" y="196" width="7" height="16" rx="2"/></g><rect x="150" y="76" width="28" height="22" rx="4" fill="#2751b8" stroke="#8cb4ff" stroke-width="1.2"/><circle cx="164" cy="87" r="4" fill="#ffffff"/><path d="M 271 96 C 318 96, 356 122, 356 160 L 356 266 C 356 276, 348 282, 338 282 L 204 282 C 194 282, 186 276, 186 266 L 186 160 C 186 122, 224 96, 271 96 Z" fill="#161b22" stroke="#e6edf3" stroke-width="2"/><rect x="218" y="146" width="106" height="94" rx="10" fill="none" stroke="#8b949e" stroke-width="1.2"/><line x1="218" y1="176" x2="324" y2="176" stroke="#8b949e" stroke-width="1.2"/><g stroke="#8cb4ff" stroke-width="1.5" stroke-dasharray="5 4"><line x1="141" y1="116" x2="196" y2="156"/><line x1="141" y1="204" x2="186" y2="236"/><line x1="399" y1="116" x2="346" y2="156"/><line x1="399" y1="204" x2="356" y2="236"/></g><g font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" fill="#e6edf3"><text x="52" y="55" font-weight="600">NORTH PIER · DOCK B</text><text x="456" y="55" fill="#9aa4b2">MLLW +1.4 FT</text><text x="271" y="212" text-anchor="middle" font-weight="600">M/V KESTREL</text><text x="271" y="229" text-anchor="middle" fill="#9aa4b2">BEAM 11.2 M</text><text x="186" y="91" fill="#c9d9ff">NP-B14 · 240V 50A</text><text x="454" y="142" fill="#9aa4b2">DEPTH 14.2 FT</text><text x="454" y="164" fill="#9aa4b2">SPRING LINES SET</text><text x="454" y="186" fill="#9aa4b2">CLEARANCE 1.8 M</text></g></svg>`;
const HOIST = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 340" width="1600" height="850"><rect width="640" height="340" fill="#101318"/><g stroke="#202630" stroke-width="1"><line x1="0" y1="85" x2="640" y2="85"/><line x1="0" y1="170" x2="640" y2="170"/><line x1="0" y1="255" x2="640" y2="255"/><line x1="160" y1="0" x2="160" y2="340"/><line x1="320" y1="0" x2="320" y2="340"/><line x1="480" y1="0" x2="480" y2="340"/></g><rect x="44" y="48" width="94" height="244" rx="4" fill="#1c2128" stroke="#3c444f" stroke-width="1.5"/><rect x="442" y="48" width="154" height="244" rx="4" fill="#1c2128" stroke="#3c444f" stroke-width="1.5"/><rect x="92" y="102" width="396" height="16" rx="3" fill="#2a313c" stroke="#8b949e" stroke-width="1.2"/><rect x="92" y="218" width="396" height="16" rx="3" fill="#2a313c" stroke="#8b949e" stroke-width="1.2"/><line x1="186" y1="118" x2="186" y2="218" stroke="#3fb950" stroke-width="3" stroke-dasharray="6 3"/><line x1="394" y1="118" x2="394" y2="218" stroke="#3fb950" stroke-width="3" stroke-dasharray="6 3"/><rect x="196" y="76" width="188" height="184" rx="28" fill="#161b22" stroke="#e6edf3" stroke-width="2"/><line x1="290" y1="90" x2="290" y2="246" stroke="#3c444f" stroke-width="1" stroke-dasharray="4 4"/><g font-family="ui-monospace, SFMono-Regular, Menlo, monospace" font-size="12" fill="#e6edf3"><text x="58" y="76" fill="#9aa4b2">WEST</text><text x="58" y="92" fill="#9aa4b2">APRON</text><text x="290" y="164" text-anchor="middle" font-weight="600">HAUL-OUT WELL</text><text x="290" y="182" text-anchor="middle" fill="#9aa4b2">35 TON LIFT · BAY 2</text><text x="462" y="90" font-weight="600">NORTH APRON</text><text x="462" y="138" fill="#9aa4b2">SLING SPAN 11.2 M</text><text x="462" y="160" fill="#9aa4b2">CHOCKS VERIFIED</text><text x="462" y="182" fill="#9aa4b2">LOCK STATUS OK</text><text x="462" y="246" fill="#3fb950">09:00 SLOT READY</text></g></svg>`;
const uri = (svg: string) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

const IMAGES: ImageViewerImage[] = [
  { src: uri(BERTH), width: 1600, height: 850, name: "slip-b14-approach.svg", facts: ["1600 × 850", "4.2 KB", "You", "8:17 AM"], alt: "Diagram of North Pier Slip B-14 showing M/V Kestrel at 11.2 m beam, 14.2 ft depth, shore power pedestal NP-B14, and four spring lines." },
  { src: uri(HOIST), width: 1600, height: 850, name: "north-apron-hoist-bay.svg", facts: ["1600 × 850", "3.9 KB", "Kenji Sato", "8:31 AM"], alt: "Diagram of travel lift bay 2 on the north apron showing the 35 ton lift's cross beams, an 11.2 m sling span and verified wheel chocks." },
];
const RTL_IMAGES: ImageViewerImage[] = [
  { ...IMAGES[0]!, name: "גישה-למעגן-b14.svg", facts: ["1600 × 850", "4.2 KB", "את/ה", "8:17"] },
  IMAGES[1]!,
];

const shooting = () => typeof location !== "undefined" && new URLSearchParams(location.search).has("shot");
const theme = () => (typeof location !== "undefined" && new URLSearchParams(location.search).get("theme") === "light" ? "light" : "dark");
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));

/** Opens the viewer for the shot, then steps it to `level` with its own buttons ("Zoom in", or "Actual size" for 100), and says when it rests. */
function useShot(open: () => void, level: number | "fit") {
  React.useEffect(() => {
    if (!shooting()) return;
    open();
    window.__BASALT_READY__ = (async () => {
      for (let i = 0; i < 600; i++) {
        await frame();
        const d = document.querySelector<HTMLDialogElement>("dialog.basalt-image-viewer[open]");
        const now = d?.querySelector(".basalt-image-viewer-level > span")?.textContent;
        if (!d || !now) continue;
        const img = d.querySelector<HTMLImageElement>("img");
        if (img && !img.complete) continue;
        if (level === "fit" || now === `${level}%`) { await frame(); await frame(); return true; }
        const buttons = [...d.querySelectorAll<HTMLButtonElement>("button")];
        const press = level === 100 ? buttons.find((b) => b.textContent === "Actual size") : buttons.find((b) => b.getAttribute("aria-label") === "Zoom in");
        press?.click();
      }
      return false;
    })();
  }, []);
}

/** The page under the viewer: a thread's two thumbnails, each a button that opens the viewer on its image. */
function Thread({ images, level = "fit", start = 0, dir }: { images: ImageViewerImage[]; level?: number | "fit"; start?: number; dir?: "rtl" }) {
  const [index, setIndex] = React.useState<number | null>(null);
  const [said, setSaid] = React.useState("");
  const openers = [React.useRef<HTMLButtonElement>(null), React.useRef<HTMLButtonElement>(null)];
  const [from, setFrom] = React.useState(start);
  useShot(() => { setFrom(start); setIndex(start); }, level);
  return (
    <div dir={dir} style={{ padding: "var(--basalt-space-6)", display: "grid", gap: "var(--basalt-space-4)", maxWidth: 720 }}>
      <p style={{ margin: 0, color: "var(--basalt-text-secondary)", fontSize: "var(--basalt-text-sm-size)" }}>Berth and hoist dispatch: two drawings in the thread. Press one to open it.</p>
      <div style={{ display: "flex", gap: "var(--basalt-space-3)", flexWrap: "wrap" }}>
        {images.map((image, i) => (
          <Button key={image.name} ref={openers[i]} variant="secondary" onClick={() => { setFrom(i); setIndex(i); }}>{image.name}</Button>
        ))}
      </div>
      <p role="status" style={{ margin: 0, color: "var(--basalt-text-tertiary)", fontSize: "var(--basalt-text-xs-size)" }}>{said}</p>
      <ImageViewer images={images} index={index} onIndexChange={setIndex} onClose={() => setIndex(null)} opener={openers[from]} onDownload={(image) => setSaid(`Download asked for ${image.name}`)} />
    </div>
  );
}

const BEFORE = {
  fit: { 1440: { dark: beforeFit1440Dark, light: beforeFit1440Light }, 390: { dark: beforeFit390Dark, light: beforeFit390Light } },
  zoomed: { 1440: { dark: beforeZoomed1440Dark, light: beforeZoomed1440Light }, 390: { dark: beforeZoomed390Dark, light: beforeZoomed390Light } },
} as const;

/** The prototype's capture, at the CSS width it was taken at, so a 2x shot of it is the capture's own pixels. */
function Before({ which }: { which: "fit" | "zoomed" }) {
  const wide = typeof innerWidth === "number" && innerWidth >= 720;
  const src = BEFORE[which][wide ? 1440 : 390][theme()];
  return <img src={src} alt="The prototype's viewer, as captured" style={{ display: "block", width: wide ? 1440 : 390, height: "auto" }} />;
}

// The captures' own heights, in CSS pixels: 1920 and 1688 device pixels at 2x.
const HEIGHTS = { "default@1440": 960, "before@1440": 960, "default@390": 844, "before@390": 844 };

export const ROUND_103: Round = {
  id: "103",
  title: "Chat, PR 3: the image viewer",
  reviewed: false,
  summary:
    "ImageViewer: the diagram viewer's dialog with an image in it (decision 2.8 and B1). The window less space-4 from 720 and the whole window under it; the head holds the file's name, its facts and \"1 of 2\", and Close; the foot holds Zoom out, the level, Zoom in, Fit and Actual size at the start, the key hint, then Previous, Next and Download at the end. It opens at Fit, which never enlarges an image past 100%, with focus on the image; the range is Fit or 100%, whichever is less, to 400%, on the diagram viewer's ladder; a pan is a scroll. The dialog loads on demand and shares the diagram viewer's zoom controller, whose output for a diagram is unchanged.",
  steps: [
    {
      id: "fit",
      name: "At Fit, before and after",
      intro: "The viewer as it opens: the whole image in the stage, at most 100%. Before: the prototype's head of three rows of controls at 390, and a level, a pressed Fit and \"100%\" saying one thing more than once; the prototype opens at 52% at every width (it measures its stage before the stage exists), so at 390 its Fit does not fit. After: the diagram viewer's head and foot.",
      decisions: ["B1: Basalt has one viewer. Its head holds the name, the facts, the count and Close; its foot the zoom controls at the start, the key hint, and Previous, Next and Download at the end. At 390 the controls are under the thumb.", "A4: Fit and Actual size are actions, never drawn pressed; the level is the only number. Each is disabled where it would do nothing (Fit at Fit, Actual size at 100%), and stays focusable.", "The image is bare in the stage: no radius and no edge, which the stage would cut square once zoomed. The stage is level 2 inside the level-1 dialog.", UNSEEN, NOT_REVIEWED],
      tryIt: ["Press a drawing's name, then +, − and 0 with focus on the image.", "At Fit, press the left and right arrows: the other drawing.", "Double-click the image: Actual size about the pointer; again: Fit."],
      states: ["before"],
      widths: [1440, 390],
      heights: HEIGHTS,
      touch: true,
      pages: true,
      bleed: true,
      demo: ({ state }) => (state === "before" ? <Before which="fit" /> : <Thread images={IMAGES} />),
    },
    {
      id: "zoomed",
      name: "Zoomed to 200%, before and after",
      intro: "Zoom in, pressed until 200% on the shared ladder (… 100, 125, 150, 200), with focus kept on the image: its ring is drawn above the image, so the zoomed image never covers it. Before: the prototype at 200% (its own Ctrl and wheel zoom). The stage scrolls both ways: the wheel, the keys, a scrollbar and a drag all pan.",
      decisions: ["The zoom is one transform on the image at its own pixels, in a sizer as large as the zoomed image: a pan is a scroll, with no momentum and no rubber band.", "+, − and 0 work only while focus is in the stage, and never with Ctrl or ⌘ (the browser's own zoom).", NOT_REVIEWED],
      tryIt: ["Scroll the stage, or drag it: the image pans.", "Ctrl or ⌘ with the wheel zooms about the pointer."],
      states: ["before"],
      widths: [1440, 390],
      heights: HEIGHTS,
      touch: true,
      pages: true,
      bleed: true,
      demo: ({ state }) => (state === "before" ? <Before which="zoomed" /> : <Thread images={IMAGES} level={200} />),
    },
    {
      id: "phone",
      name: "The phone's controls",
      intro: "At 390 on touch: every control 44 by 44 (Fit and Actual size 44 tall), the zoom controls on the foot's first row and Previous, Next and Download on a row of their own, starting on the start edge. The key hint is not drawn on touch until a hardware key is pressed. Shown at Actual size on the second drawing: Fit is live, and Actual size is disabled there, as it is wherever it would do nothing.",
      decisions: ["Download is named with the file (\"Download north-apron-hoist-bay.svg\") at every width; its words stay.", "Each row of actions takes 52px from the stage, as the diagram viewer's does.", NOT_REVIEWED],
      tryIt: ["Pinch the image, or double-tap it."],
      widths: [390],
      height: 844,
      touch: true,
      pages: true,
      bleed: true,
      demo: () => <Thread images={IMAGES} level={100} start={1} />,
    },
    {
      id: "narrow",
      name: "A narrow window with a fine pointer",
      intro: "At 390 with a mouse the controls are 44 as on touch (the phone's layout is the touch layout, whatever the pointer), and Previous's glyph still sits on Zoom out's line. The key hint shows, since the pointer is fine.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Narrow the window under 720."],
      widths: [390],
      height: 844,
      pages: true,
      bleed: true,
      demo: () => <Thread images={IMAGES} />,
    },
    {
      id: "rtl",
      name: "Right to left",
      intro: "The viewer takes its direction from the thumbnail that opened it: the head, the foot and the stage mirror by logical properties, the image is laid from the start edge, Previous points right and Next left, and the name and each fact are isolated.",
      decisions: ["At Fit the left arrow goes to the next image and the right arrow to the previous one.", NOT_REVIEWED],
      tryIt: ["Press the left arrow at Fit: the next drawing."],
      widths: [1440, 390],
      heights: { "default@1440": 960, "default@390": 844 },
      touch: true,
      pages: true,
      bleed: true,
      demo: () => <Thread images={RTL_IMAGES} dir="rtl" />,
    },
    {
      id: "modes",
      name: "Forced colours and more contrast",
      intro: "Forced colours: the stage is Canvas, the level CanvasText, a disabled control GrayText. More contrast: the dialog's rim steps by the alias; nothing else of the viewer's is a line.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Turn on Increase Contrast."],
      states: ["forced-colours", "more-contrast"],
      widths: [1440],
      height: 960,
      pages: true,
      bleed: true,
      demo: () => <Thread images={IMAGES} />,
    },
  ],
};
