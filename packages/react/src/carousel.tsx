import * as React from "react";

import { ButtonGroup } from "./button-group";
import { IconButton } from "./button";
import { useScrollFade } from "./fade-port";
import { StatusLine } from "./filter-result";
import { ChevronLeftGlyph } from "./glyphs/chevron-left";
import { ChevronRightGlyph } from "./glyphs/chevron-right";
import { Reserve } from "./reserve";
import { useScrollStop } from "./scroll-stop";
import { join } from "./utils";

// A row of slides that scrolls sideways (the look port, batch O4; DECISIONS 492, 497, 498, 500): a native scroll-snap track with no scrollbar, three slides
// across from 1024, two from 720 and `size-carousel-peek` of the track under it, `space-4` apart. The head holds the title, the count ("1–3 of 6", tabular,
// secondary, said politely) and the joined secondary `sm` pair (ButtonGroup, batch O2), each arrow off at its end and still focusable. An arrow scrolls by one
// slide, smoothly, at once under reduced motion. The track fades the edge that hides more ("Cut content fades"). No autoplay and no dots. Nothing runs when
// this module loads.

/** A slide counts as seen when it is inside the track to within this many pixels (a rounding at a snap point). */
const TOLERANCE = 2;

export interface CarouselProps extends Omit<React.ComponentProps<"section">, "title" | "children"> {
  /** The carousel's title, drawn in its head; it names the carousel. */
  title: React.ReactNode;
  /** The title's heading level. Default 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** The arrows' names. Default "Previous" and "Next": say what they move ("Previous workshops"). */
  previousLabel?: string;
  nextLabel?: string;
  /** The pair's name. Default "Scroll the carousel". */
  controlsLabel?: string;
  /** The slides, one child each. Each is wrapped in a slide labelled "N of M". */
  children: React.ReactNode;
}

const eights = (n: number) => String(Math.max(0, n)).replace(/\d/g, "8");

/**
 * Slides in a row that scrolls sideways, with a count and a joined pair of arrows in its head. Each child is one slide (a `Card`, an image, a tile), as
 * tall as the tallest. The track snaps to a slide's start, scrolls by touch, wheel and the keyboard, and fades the edge that hides more.
 */
export function Carousel({ title, headingLevel = 3, previousLabel = "Previous", nextLabel = "Next", controlsLabel = "Scroll the carousel", className, children, ...props }: CarouselProps) {
  const slides = React.Children.toArray(children);
  const total = slides.length;
  const titleId = `${React.useId()}-title`;
  const port = React.useRef<HTMLDivElement | null>(null);
  const [seen, setSeen] = React.useState<{ first: number; last: number; start: boolean; end: boolean }>({ first: total ? 1 : 0, last: total ? 1 : 0, start: true, end: true });
  const stop = useScrollStop<HTMLDivElement>({ labelledBy: titleId }, React.useCallback((node: HTMLDivElement | null) => { port.current = node; }, []));
  useScrollFade(port, { axis: "inline", ring: 4 });

  React.useLayoutEffect(() => {
    const track = port.current;
    if (!track) return undefined;
    let frame = 0;
    const read = () => {
      frame = 0;
      const box = track.getBoundingClientRect();
      const left = box.left + track.clientLeft + Number.parseFloat(getComputedStyle(track).paddingLeft) - TOLERANCE;
      const right = box.left + track.clientLeft + track.clientWidth - Number.parseFloat(getComputedStyle(track).paddingRight) + TOLERANCE;
      const shown: number[] = [];
      [...track.children].forEach((slide, i) => {
        const at = slide.getBoundingClientRect();
        if (at.left >= left && at.right <= right) shown.push(i + 1);
      });
      const reach = track.scrollWidth - track.clientWidth;
      const offset = Math.abs(track.scrollLeft);
      const next = {
        first: shown[0] ?? 0,
        last: shown[shown.length - 1] ?? 0,
        start: offset <= 1,
        end: offset >= reach - 1,
      };
      setSeen((was) => (was.first === next.first && was.last === next.last && was.start === next.start && was.end === next.end ? was : next));
    };
    const soon = () => { if (!frame) frame = requestAnimationFrame(read); };
    read();
    track.addEventListener("scroll", soon, { passive: true });
    const resize = new ResizeObserver(soon);
    resize.observe(track);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      track.removeEventListener("scroll", soon);
      resize.disconnect();
    };
  }, [total]);

  const move = (direction: 1 | -1) => {
    const track = port.current;
    const slide = track?.firstElementChild as HTMLElement | null;
    if (!track || !slide) return;
    const gap = Number.parseFloat(getComputedStyle(track).columnGap) || 0;
    const rtl = getComputedStyle(track).direction === "rtl" ? -1 : 1;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    track.scrollBy({ left: direction * rtl * (slide.getBoundingClientRect().width + gap), behavior: still ? "auto" : "smooth" });
  };

  const words = !total ? "" : seen.first === seen.last ? `${seen.first} of ${total}` : `${seen.first}–${seen.last} of ${total}`;
  const widest = eights(total);
  const Title = `h${headingLevel}` as "h3";
  return (
    // A named group, not a region (DECISIONS 522): the scrolling track's stop is the one region the title names, so no two landmarks share a name.
    <section {...props} role="group" aria-roledescription="carousel" aria-labelledby={titleId} className={join("basalt-carousel", className)}>
      <div className="basalt-carousel-head">
        <Title id={titleId} className="basalt-carousel-title">{title}</Title>
        <span className="basalt-carousel-count" aria-hidden="true">
          <Reserve show={seen.first ? "now" : "none"} alternatives={{ now: words, none: "", seat: `${widest}–${widest} of ${widest}` }} />
        </span>
        <StatusLine>{words}</StatusLine>
        <ButtonGroup aria-label={controlsLabel} className="basalt-carousel-arrows">
          <IconButton variant="secondary" size="sm" icon={ChevronLeftGlyph} label={previousLabel} disabled={seen.start} focusableWhenDisabled onClick={() => { if (!seen.start) move(-1); }} />
          <IconButton variant="secondary" size="sm" icon={ChevronRightGlyph} label={nextLabel} disabled={seen.end} focusableWhenDisabled onClick={() => { if (!seen.end) move(1); }} />
        </ButtonGroup>
      </div>
      <div className="basalt-carousel-frame">
        <div {...stop.attributes} ref={stop.ref} className="basalt-carousel-track">
          {slides.map((slide, i) => (
            <div key={React.isValidElement(slide) && slide.key != null ? slide.key : i} role="group" aria-roledescription="slide" aria-label={`${i + 1} of ${total}`} className="basalt-carousel-slide">
              {slide}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
