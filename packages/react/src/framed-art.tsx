import * as React from "react";

import { fitArt } from "./art-fit";
import type { ArtAnchor, ArtFit } from "./art-fit";
import { join } from "./utils";

// Framed art: a figure in the flow (decision 104). A distinct object, so a panel's geometry: a real 1px rim outside the art, radius 12 on
// the page (the nested-radius rule inside a panel), no shadow. The aspect ratio is always set, so the frame reserves its box before the
// art loads. A photograph with one version goes here, shown as it is. Any ratio (`ratio`) and any child (`children`: a map, a video, an embed) take the same frame
// (look port O3, DECISIONS 492, 497, 498, 500).

export type FramedArtAspect = "square" | "photo" | "screen" | "wide";

/** How soon the browser fetches a picture, against the page's other requests: the `fetchpriority` attribute (micro-details m8, X8). */
export type ImageFetchPriority = "high" | "low" | "auto";

/** Any ratio for the frame: a positive number (width over height, `2.33`) or two written as CSS writes them (`"21 / 9"`). */
export type FramedArtRatio = number | `${number} / ${number}` | `${number}/${number}`;

interface FramedArtBase extends Omit<React.ComponentProps<"figure">, "children"> {
  /** The ratio of the frame, from the four tokens: `square` 1, `photo` 3:2, `screen` 16:10, `wide` 16:9. Default `photo`. */
  aspect?: FramedArtAspect;
  /**
   * Any other ratio (`"21 / 9"`, `4 / 5`, `2.33`), in place of `aspect`, which it overrides. The frame still reserves its box before the art loads. A ratio that is
   * not positive and finite is ignored (the frame keeps `aspect`) and reported once in development.
   */
  ratio?: FramedArtRatio;
  /** The caption: what the art shows, under it, in secondary ink. */
  caption?: React.ReactNode;
  /** The credit: a line of its own under the caption, in tertiary ink. */
  credit?: React.ReactNode;
  /** `lazy` by default. */
}

/** A picture: a file the frame loads. */
interface FramedPicture {
  src: string;
  /**
   * The art's words. Meaningful art has them, and shows them in the frame if the file fails. Pass `""` for decorative art, which shows
   * nothing when it fails.
   */
  alt: string;
  art?: never;
  children?: never;
  fit?: never;
  anchor?: never;
  /** `lazy` by default. */
  loading?: "lazy" | "eager";
  /**
   * The picture's `fetchpriority`, on the `<img>`; none is written by default. For the one picture on a first screen, pass `loading="eager"` and
   * `fetchPriority="high"`.
   */
  fetchPriority?: ImageFetchPriority;
  srcSet?: string;
  sizes?: string;
}

/** Drawn art: an inline `svg` or `canvas` in the same frame, with the same rim, radius and reserved box. */
interface FramedDrawing {
  src?: never;
  /** The drawing: an inline `svg` or `canvas`, drawn with the art tokens so it swaps with the theme. Its lines do not scale (`vector-effect: non-scaling-stroke`). */
  art: React.ReactNode;
  children?: never;
  /** The drawing's words. Leave it out, or pass `""`, for decorative art, which is hidden from assistive technology. */
  alt?: string;
  /** `slice` (the default) keeps the proportions and fills the box, cropped like `object-fit: cover`; `meet` shows all of it on `art-field`. */
  fit?: ArtFit;
  /** Where the crop holds, like `object-position`: `end floor` keeps the end and the floor in every box. Default `center center`. */
  anchor?: ArtAnchor;
  loading?: never;
  fetchPriority?: never;
  srcSet?: never;
  sizes?: never;
}

/**
 * Any child in the frame: a map, a `video`, an `iframe`, an element of the app's own. It fills the frame (a `video`, `img` or `picture` by `fit` and `anchor`, as a
 * canvas does) and speaks for itself: the frame never hides it or names it as one image, so its own controls and words stay reachable. Give a `video` its controls and
 * an `iframe` its `title`; hide a decorative child yourself (`aria-hidden`).
 */
interface FramedChild {
  src?: never;
  art?: never;
  alt?: never;
  /** The child: anything, laid over the whole frame. */
  children: React.ReactNode;
  /** For a `video`, `img` or `picture` child: `slice` (the default) fills the box, cropped like `object-fit: cover`; `meet` shows all of it on `art-field`. */
  fit?: ArtFit;
  /** For a `video`, `img` or `picture` child: where the crop holds, like `object-position`. Default `center center`. */
  anchor?: ArtAnchor;
  loading?: never;
  fetchPriority?: never;
  srcSet?: never;
  sizes?: never;
}

export type FramedArtProps = FramedArtBase & (FramedPicture | FramedDrawing | FramedChild);

declare const process: { env: { NODE_ENV?: string } };
let warnedRatio = false;

/** The ratio as CSS writes it, or undefined for one that is not positive and finite (reported once in development). */
function ratioValue(ratio: FramedArtRatio | undefined): string | undefined {
  if (ratio === undefined) return undefined;
  const parts = typeof ratio === "number" ? [ratio, 1] : String(ratio).split("/").map((part) => Number(part.trim()));
  if (parts.length === 2 && parts.every((part) => Number.isFinite(part) && part > 0)) return `${parts[0]} / ${parts[1]}`;
  if (process.env.NODE_ENV !== "production" && !warnedRatio) {
    warnedRatio = true;
    console.warn(`Basalt FramedArt: ratio ${JSON.stringify(ratio)} is not a positive, finite ratio (a number, or two as "21 / 9"); the frame keeps its aspect`);
  }
  return undefined;
}

type Phase = "idle" | "loading" | "loaded" | "failed";

/**
 * The frame shows `surface-placeholder` while the art loads and if it fails (no shimmer, spinner or blurred preview); once decoded the
 * art fades in over `duration-base` on `ease-out` (100ms, opacity only, under reduced motion). Without script the art simply shows.
 * The caption and the credit are a `figcaption` under the frame, never over the art.
 */
export function FramedArt({ src, alt = "", art, children, fit, anchor, aspect = "photo", ratio, caption, credit, loading = "lazy", fetchPriority, srcSet, sizes, className, style, ...props }: FramedArtProps) {
  const [phase, setPhase] = React.useState<Phase>("idle");
  const image = React.useRef<HTMLImageElement>(null);
  // Which source a decode belongs to. A decode that finishes after the source changed (or after unmount) must not set the phase.
  const generation = React.useRef(0);
  // What the document already knows: an image that finished before this ran shows at once and does not fade in.
  React.useLayoutEffect(() => {
    const element = image.current;
    if (!element) return undefined;
    setPhase(element.complete ? (element.naturalWidth > 0 ? "loaded" : "failed") : "loading");
    return () => { generation.current += 1; };
  }, [src, srcSet]);
  const decorative = alt === "";
  const loaded = () => {
    const element = image.current;
    const mine = generation.current;
    const done = () => { if (generation.current === mine) setPhase("loaded"); };
    // Decoded, then shown, so a fade never starts on a half-painted picture.
    if (element && typeof element.decode === "function") element.decode().then(done, done); else done();
  };
  const drawn = art !== undefined ? fitArt(art, fit, anchor, fit !== undefined || anchor !== undefined) : null;
  const child = children !== undefined && children !== null && children !== false ? fitArt(children, fit, anchor, false) : null;
  const own = ratioValue(ratio);
  return (
    <figure {...props} data-aspect={own ? undefined : aspect} data-ratio={own ? "" : undefined} style={own ? ({ ...style, "--_aspect": own } as React.CSSProperties) : style} className={join("basalt-framed", className)}>
      {child ? (
        <div className="basalt-framed-frame" data-phase="loaded" data-child="">
          <div className="basalt-framed-art" style={child.style} data-fit={fit ?? "slice"}>{child.node}</div>
        </div>
      ) : drawn ? (
        <div className="basalt-framed-frame" data-phase="loaded" data-drawn="">
          <div className="basalt-framed-art" style={drawn.style} data-fit={fit ?? "slice"} aria-hidden={decorative ? true : undefined} role={decorative ? undefined : "img"} aria-label={decorative ? undefined : alt}>{drawn.node}</div>
        </div>
      ) : (
      <div className="basalt-framed-frame" data-phase={phase}>
        <img ref={image} className="basalt-framed-img" src={src} srcSet={srcSet} sizes={sizes} alt={alt} loading={loading} fetchPriority={fetchPriority} decoding="async" onLoad={loaded} onError={() => setPhase("failed")} />
        {phase === "failed" && !decorative ? <span className="basalt-framed-alt">{alt}</span> : null}
      </div>
      )}
      {caption || credit ? (
        <figcaption className="basalt-framed-caption">
          {caption ? <span className="basalt-framed-text">{caption}</span> : null}
          {credit ? <span className="basalt-framed-credit">{credit}</span> : null}
        </figcaption>
      ) : null}
    </figure>
  );
}
