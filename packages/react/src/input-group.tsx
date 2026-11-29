import * as React from "react";

import { TextareaControl } from "./feedback";
import type { TextareaProps } from "./feedback";
import { Input } from "./field";
import type { InputProps } from "./field";
import { join, withClass } from "./utils";
import { useJoinedRef } from "./wait";

export interface InputGroupProps extends Omit<React.ComponentPropsWithRef<"div">, "children"> {
  /** What sits before the text: a glyph at 16, a fixed prefix ("https://", "$"), a ghost `xs` button. Words given as a string are set as words. */
  start?: React.ReactNode;
  /** What sits after the text: a unit ("per hour"), an `InputGroupCount`, a key, a spinner, a ghost `xs` button. */
  end?: React.ReactNode;
  /** A row under a text area: its actions and its count, `space-1` inside the frame. */
  foot?: React.ReactNode;
  /** The field: an `InputGroupInput` or an `InputGroupTextarea`. */
  children: React.ReactNode;
}

/** The elements a press can land on that keep it: an addon's own control. A press anywhere else in the frame focuses the field. */
const OWN_PRESS = "button, a[href], input, select, textarea, label, summary, [tabindex], [contenteditable]:not([contenteditable=\"false\"])";

/**
 * One field frame that holds what sits at a field's edges (DECISIONS 492, 497): the field's fill, edge and radius, `--_basalt-control-md` tall (44 with
 * 16px text on touch), with `start` and `end` slots and a `foot` under a text area. The frame takes the field's +2 ring; the text inside has no edge and
 * no ring. A press on a passive addon (a glyph, a prefix, a unit, a count) or on the frame focuses the field; an addon's button keeps its own action,
 * focus and ring. Inside a `Field` the field takes the label, the description and the error, as an `Input` does.
 */
export function InputGroup({ start, end, foot, className, children, onPointerDown, ...props }: InputGroupProps) {
  const words = (slot: React.ReactNode) => (typeof slot === "string" || typeof slot === "number" ? "" : undefined);
  return (
    <div
      {...props}
      data-foot={foot ? "" : undefined}
      className={join("basalt-input-group", className)}
      onPointerDown={(event) => {
        onPointerDown?.(event);
        if (event.defaultPrevented || event.button !== 0) return;
        const frame = event.currentTarget;
        const target = event.target as Element;
        const field = frame.querySelector<HTMLInputElement | HTMLTextAreaElement>(":scope > .basalt-input-group-control");
        if (!field || field.disabled || target === field) return;
        const own = target.closest(OWN_PRESS);
        if (own && frame.contains(own)) return;
        // A passive addon or the frame: the field takes focus, and the press does not take it away again.
        event.preventDefault();
        field.focus();
      }}
    >
      {start !== undefined && start !== null && start !== false ? <span className="basalt-input-group-addon" data-slot="start" data-words={words(start)}>{start}</span> : null}
      {children}
      {end !== undefined && end !== null && end !== false ? <span className="basalt-input-group-addon" data-slot="end" data-words={words(end)}>{end}</span> : null}
      {foot ? <div className="basalt-input-group-foot">{foot}</div> : null}
    </div>
  );
}

/** A count in an addon or a foot ("12 results", "37/280"): tertiary and tabular, beside secondary words. */
export function InputGroupCount({ className, ...props }: React.ComponentProps<"span">) {
  return <span {...props} className={join("basalt-input-group-count", className)} />;
}

export type InputGroupInputProps = Omit<InputProps, "controlSize" | "writing" | "writingEmpty">;

/**
 * The text field of an `InputGroup`: an `Input` with no edge of its own. At rest and unfocused, text that runs past its end (a value or a placeholder
 * alike, with no ellipsis) fades out before the end addon over `size-scroll-fade`, never wider than what is hidden or a quarter of the field; a text that
 * fits has no mask. Focused, it scrolls as an `Input` does, with no mask. No fade under more contrast, forced colours, reduced transparency, in print or
 * under `data-fades="off"`.
 */
export function InputGroupInput({ className, ref, value, placeholder, ...props }: InputGroupInputProps) {
  const own = React.useRef<HTMLInputElement | null>(null);
  const cut = React.useRef<(() => void) | null>(null);
  React.useLayoutEffect(() => {
    const field = own.current;
    if (!field) return undefined;
    const watch = watchCut(field);
    cut.current = watch.refresh;
    return () => {
      cut.current = null;
      watch.stop();
    };
  }, []);
  // A value or a placeholder from the app is neither an input event nor a resize: measured again here.
  React.useLayoutEffect(() => { cut.current?.(); }, [value, placeholder]);
  return <Input {...props} value={value} placeholder={placeholder} ref={useJoinedRef(ref, own)} className={withClass("basalt-input-group-control", className)} />;
}

export type InputGroupTextareaProps = Omit<TextareaProps, "resizable">;

/** The text area of an `InputGroup`, with a `foot` under it: a `Textarea` with no edge, no grip and no ring of its own. */
export function InputGroupTextarea({ className, ...props }: InputGroupTextareaProps) {
  return <TextareaControl {...props} resizable={false} className={join("basalt-input-group-control", className)} />;
}

/** A length a computed style gives in pixels. */
const px = (value: string) => parseFloat(value) || 0;

/**
 * Writes the cut's fade on an input: `data-fade="inline"`, the band (`--_fade-l`/`--_fade-r`, round(min(size-scroll-fade, a quarter of the field, what
 * is hidden))) on each physical side that hides more than 1px, and the side's padding as its clip inset (`--_in-*`), so the ramp ends at the content edge.
 * A value's hidden length is read from its scroll; a placeholder (which does not scroll) is measured with the field's own font. The stylesheet's
 * cut-content fade turns these into the mask, drops it while the field has focus, and turns it off in every mode it is off in. Measured on mount, resize,
 * input, focus, blur (and the frame after it) and once the fonts are ready. Nothing runs when the module loads.
 */
function watchCut(field: HTMLInputElement) {
  const view = field.ownerDocument.defaultView ?? window;
  let frame = 0;
  let last = "";
  let live = true;
  let pen: CanvasRenderingContext2D | null | undefined;
  const props = ["--_fade-l", "--_fade-r", "--_in-l", "--_in-r"];
  const write = () => {
    if (!live) return;
    const style = view.getComputedStyle(field);
    const rtl = style.direction === "rtl";
    const left = px(style.paddingLeft);
    const right = px(style.paddingRight);
    const room = field.clientWidth - left - right;
    // The distance hidden past the start and the end, in reading order.
    let start = 0;
    let end = 0;
    if (field.value !== "") {
      const max = field.scrollWidth - field.clientWidth;
      if (max > 1) {
        start = rtl ? Math.min(max, Math.abs(Math.min(0, field.scrollLeft))) : Math.min(max, Math.max(0, field.scrollLeft));
        end = max - start;
      }
    } else if (field.placeholder) {
      if (pen === undefined) pen = field.ownerDocument.createElement("canvas").getContext("2d");
      if (pen) {
        pen.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
        if ("letterSpacing" in pen) pen.letterSpacing = style.letterSpacing === "normal" ? "0px" : style.letterSpacing;
        end = Math.max(0, pen.measureText(field.placeholder).width - room);
      }
    }
    const token = px(style.getPropertyValue("--basalt-size-scroll-fade"));
    const band = (hidden: number) => (hidden > 1 ? Math.round(Math.min(token, field.clientWidth / 4, hidden)) : 0);
    const onLeft = band(rtl ? end : start);
    const onRight = band(rtl ? start : end);
    const key = onLeft || onRight ? `${onLeft},${onRight},${left},${right}` : "";
    if (key === last) return;
    last = key;
    if (!key) {
      field.removeAttribute("data-fade");
      for (const name of props) field.style.removeProperty(name);
      return;
    }
    field.style.setProperty("--_fade-l", `${onLeft}px`);
    field.style.setProperty("--_fade-r", `${onRight}px`);
    field.style.setProperty("--_in-l", `${onLeft ? left : 0}px`);
    field.style.setProperty("--_in-r", `${onRight ? right : 0}px`);
    field.setAttribute("data-fade", "inline");
  };
  const schedule = () => {
    if (!frame && live) frame = view.requestAnimationFrame(() => { frame = 0; write(); });
  };
  const onBlur = () => {
    write();
    // The engine may scroll the text back to its start after blur.
    schedule();
  };
  const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(schedule);
  sizes?.observe(field);
  field.addEventListener("input", write);
  field.addEventListener("focus", write);
  field.addEventListener("blur", onBlur);
  field.addEventListener("scroll", schedule, { passive: true });
  field.ownerDocument.fonts?.ready.then(write);
  write();
  return {
    refresh: write,
    stop() {
      live = false;
      if (frame) view.cancelAnimationFrame(frame);
      sizes?.disconnect();
      field.removeEventListener("input", write);
      field.removeEventListener("focus", write);
      field.removeEventListener("blur", onBlur);
      field.removeEventListener("scroll", schedule);
      field.removeAttribute("data-fade");
      for (const name of props) field.style.removeProperty(name);
    },
  };
}
