// LoadingShape (skeleton-shape: DECISIONS 247, 248, 249b and 258; decided by Opus, approved by the owner). A region that, while its data is on its
// way, draws the region's own parts and paints what isn't known yet as bones. docs/foundations.md, "Loading in the page's own shape", is the rule.
//
// Two forms:
//   shape={() => <Rows items={standIns} />}                  everything a bone but known words (KEEP): nothing about the data is known
//   prefill={(v) => <Order order={fillIn(known, standInOrder(v))} />}
//                                                           what is known shows as itself, and only what is unknown is a bone
//
// How a prefill knows what is known, with no marking by the app: it is drawn twice, with two different fillings of what is unknown (`variant` 0,
// shown, and 1, an unseen twin), and the two drawings are compared (bones-measure.ts). Words, marks and controls that come out the same in both,
// in their words and their place, depend only on what is known and are drawn as they are; whatever differs depends on a stand-in and is a bone.
import { useFieldRootContext, FieldRootContext } from "@base-ui/react/internals/field-root-context";
import { FormContext, useFormContext } from "@base-ui/react/internals/form-context";
import * as React from "react";

import { measureBones } from "./bones-measure";
import { InShapeContext } from "./in-shape";
import type { Bone } from "./bones-measure";
import { FIRST_PAINT, pageStartedAt, startOf } from "./page-start";
import { KEEP } from "./shape-data";
import type { StandInVariant } from "./shape-data";
import { Spinner } from "./spinner";
import { join } from "./utils";

export interface LoadingShapeProps {
  /** True while the region's own data hasn't arrived. Fetching again what is already on screen is not loading: say `refreshing`. */
  loading: boolean;
  /** The region's parts with stand-in data; everything but known words (`keep`) is a bone. Use it when nothing about the data is known. */
  shape?: () => React.ReactNode;
  /**
   * The region's parts with what is known filled in and the rest stood in (`fillIn`), for each `variant`. What both variants draw the same, in the
   * same place, is shown as itself; what differs is a bone. Takes the place of `shape`. Stand-ins take values from a different set in each variant
   * (`standIn(seed, length, variant)`), with the same rows and branches.
   */
  prefill?: (variant: StandInVariant) => React.ReactNode;
  /** The content, drawn once loading is done. A function is called only then. */
  children: React.ReactNode | (() => React.ReactNode);
  /** The content on screen is a last copy being fetched again: it stays content, and the region carries `data-refreshing`. Pair it with `useRefreshing` and `Refreshing`. */
  refreshing?: boolean;
  /** Said once, politely, for the whole page, if bones are drawn. Default "Loading". */
  label?: string;
  /** Bones are drawn after this wait, counted from the page's start; the structure and what is known show from the start. Default 300 (ms). */
  showAfter?: number;
  /** Once drawn, bones stay at least this long, so a load that ends just after they appear never flashes. Default 400 (ms). */
  minShown?: number;
  /** Words always drawn as they are (a table's column heads, the names of tabs): a selector. Default `KEEP`; `""` for none. */
  keep?: string;
  className?: string;
  style?: React.CSSProperties;
}

/** Waiting (structure and what is known, no bones) → shown (bones) → content. */
export type ShapePhase = "waiting" | "shown" | "content";

export { useInShape } from "./in-shape";
export type { InShape } from "./in-shape";

// True after hydration, false on the server and while hydrating: a phase worked out from the clock would differ between the two, so a server-rendered
// shape starts waiting and draws its bones after hydration.
const noSubscribe = () => () => {};
const useClient = (): boolean => React.useSyncExternalStore(noSubscribe, () => true, () => false);

export function LoadingShape({ loading, shape, prefill, children, refreshing = false, label = "Loading", showAfter = 300, minShown = 400, keep = KEEP, className, style }: LoadingShapeProps) {
  const phase = useShapePhase(loading, showAfter, minShown);
  useAnnounce(phase === "shown", label);
  // The bones last drawn, kept for the moment the content arrives: they fade out over it, so words appear where their bones were.
  const last = React.useRef<Bone[]>([]);
  const report = React.useCallback((bones: Bone[]) => { last.current = bones; }, []);
  if (phase === "content") {
    return (
      <div className={join("basalt-loading-shape", className)} style={style} data-phase="content" data-refreshing={refreshing || undefined}>
        {typeof children === "function" ? children() : children}
        <Leaving bones={last.current} />
      </div>
    );
  }
  return (
    <div className={join("basalt-loading-shape", className)} style={style} data-phase={phase} aria-busy="true">
      <BonesFrame shown={phase === "shown"} keep={keep} twin={prefill ? prefill(1) : undefined} onBones={phase === "shown" ? report : undefined}>
        {prefill ? prefill(0) : shape?.()}
      </BonesFrame>
    </div>
  );
}

const boneStyle = (bone: Bone): React.CSSProperties => ({ left: bone.x, top: bone.y, width: bone.w, height: bone.h, borderRadius: bone.r });

/** The last bones, fading out once over the content that took their place (an exit: 0.75 of `duration-base`, ease-in, opacity only), then gone. */
function Leaving({ bones }: { bones: Bone[] }) {
  const [gone, setGone] = React.useState(bones.length === 0);
  if (gone) return null;
  return (
    <div className="basalt-bones-leaving" aria-hidden="true" onAnimationEnd={(event) => { if (event.target === event.currentTarget) setGone(true); }}>
      {bones.map((bone, index) => <span key={index} className="basalt-skeleton" style={boneStyle(bone)} />)}
    </div>
  );
}

export interface BonesProps {
  /** Whether the bones are drawn. The drawing's structure and known words show either way. Default true. */
  shown?: boolean;
  /** Words always drawn as they are: a selector. Default `KEEP`. */
  keep?: string;
  /** The same parts drawn from the other stand-in: with it, only what differs between the two is a bone. */
  twin?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

/**
 * The painting alone, for a place a region can't wrap (a portal's part of a shape). It paints what it holds as bones (all of it but known words, or
 * with a `twin` only what differs) and hides it from assistive technology. It says nothing and has no timing: `LoadingShape` does both.
 */
export function Bones(props: BonesProps) {
  return <BonesFrame {...props} />;
}

// A form owner that names no form. A control's `form` attribute that matches no `<form>` leaves it with no form owner: it is not submitted, not
// validated and not in `form.elements`, and it changes no pixel (a disabled fieldset would restyle `:disabled`). Never an id the page can hold: the shape
// moves every id it draws to `data-shape-id`.
const NO_FORM = "basalt-shape-no-form";
const FORM_CONTROLS = "input, select, textarea, button, fieldset, output, object";

// What the shape's own parts see of Base UI's form and field registration: the outer values for reading (so nothing draws differently), and a registry
// of their own and no-ops for writing, so a stand-in `Field` never registers with the real `Form` and a stand-in control is never the real field's control.
// Built in a hook, on first need, never at import.
function useIsolatedForm(): { form: React.ContextType<typeof FormContext>; field: React.ContextType<typeof FieldRootContext> } {
  const outerForm = useFormContext();
  const outerField = useFieldRootContext();
  return React.useMemo(() => {
    const none = (): void => {};
    return {
      form: { ...outerForm, clearErrors: none, formRef: { current: { fields: new Map() } }, submitCountRef: { current: 0 } },
      field: {
        ...outerField,
        setValidityData: none,
        setTouched: none,
        setDirty: none,
        setFilled: none,
        setFocused: none,
        focusOwnerRef: { current: undefined },
        registerFieldControl: none,
        validation: { ...outerField.validation, inputRef: { current: null }, registeredInputs: new Map(), registerInput: none, commit: async () => {}, change: none },
      },
    };
  }, [outerForm, outerField]);
}

function BonesFrame({ shown = true, keep = KEEP, twin, onBones, children, className }: BonesProps & { onBones?: ((bones: Bone[]) => void) | undefined }) {
  const root = React.useRef<HTMLDivElement>(null);
  const [bones, setBones] = React.useState<Bone[]>([]);
  const report = React.useRef(onBones);
  report.current = onBones;
  React.useLayoutEffect(() => {
    const node = root.current;
    if (!node) return undefined;
    let frame = 0;
    // The shape draws the app's own parts (twice with a prefill: the drawing and its twin), so it would hold the app's ids: duplicate ids are invalid, and
    // the app's `getElementById` during loading found the inert copy. Each id inside the shape moves to `data-shape-id`, now and whenever one is set again.
    const unId = (): void => {
      for (const el of node.querySelectorAll("[id]")) {
        el.setAttribute("data-shape-id", el.id);
        el.removeAttribute("id");
      }
    };
    // The shape's controls (the drawing's and the twin's) belong to no form: a stand-in `name="quantity" defaultValue="99"` would otherwise be submitted
    // with the real form, and a required one would fail its validation. Set now, and again whenever a control is added or its `form` is set again.
    const unForm = (): void => {
      for (const el of node.querySelectorAll(FORM_CONTROLS)) if (el.getAttribute("form") !== NO_FORM) el.setAttribute("form", NO_FORM);
    };
    unId();
    unForm();
    // Whether the shape holds a part that stays put while the page scrolls (sticky or fixed): only then does a scroll outside the shape move its bones.
    let moving = false;
    const measure = (): void => {
      frame = 0;
      const next = measureBones(node, keep);
      moving = next.moving;
      setBones(next.bones);
      report.current?.(next.bones);
    };
    measure();
    const again = (): void => {
      if (!frame) frame = requestAnimationFrame(measure);
    };
    const resized = new ResizeObserver(again);
    resized.observe(node);
    // A part that settles its own layout after it is drawn moves what is inside without changing the region's size, and a prefill whose known part
    // grows changes its words: measure again when the drawing changes, but not for the marks the measure sets.
    const changed = new MutationObserver((records) => {
      if (records.some((record) => record.type === "childList" || record.attributeName === "id")) unId();
      if (records.some((record) => record.type === "childList" || record.attributeName === "form")) unForm();
      if (records.some((record) => record.attributeName !== "inert" && record.attributeName !== "id" && record.attributeName !== "form" && record.attributeName !== "data-shape-id" && !record.attributeName?.startsWith("data-bone") && !(record.target as Element).closest?.(".basalt-bones-layer"))) again();
    });
    changed.observe(node, { subtree: true, childList: true, attributes: true, characterData: true });
    window.addEventListener("resize", again);
    window.addEventListener(FIRST_PAINT, again);
    // A scroll inside the shape (a table scrolled sideways) moves its bones; a scroll of what holds the shape moves them only against a sticky or fixed part
    // of it (a band, a strip of facts), whose bones follow it. Any other scroll (an unrelated pane, or the page with nothing sticky in the shape) does no work.
    const scrolled = (event: Event): void => {
      const target = event.target;
      if (target instanceof Node && node.contains(target)) return again();
      if (moving && (target === document || (target instanceof Element && target.contains(node)))) again();
    };
    window.addEventListener("scroll", scrolled, { passive: true, capture: true });
    // The text face arriving changes every line's length.
    void document.fonts?.ready.then(again);
    return () => {
      resized.disconnect();
      changed.disconnect();
      window.removeEventListener("resize", again);
      window.removeEventListener(FIRST_PAINT, again);
      window.removeEventListener("scroll", scrolled, { capture: true });
      if (frame) cancelAnimationFrame(frame);
      frame = -1;
    };
  }, [keep]);
  // The bones being drawn are what fades out when the content arrives.
  React.useEffect(() => { if (shown) report.current?.(bones); }, [shown, bones]);
  const isolated = useIsolatedForm();
  return (
    <InShapeContext.Provider value={1}>
      <FormContext.Provider value={isolated.form}>
        <FieldRootContext.Provider value={isolated.field}>
          <div ref={root} className={join("basalt-bones", className)} data-shown={shown || undefined} data-prefill={twin !== undefined || undefined} aria-hidden="true" inert>
            {children}
            {twin !== undefined && (
              <InShapeContext.Provider value={2}>
                <div className="basalt-bones-twin" inert>
                  {twin}
                </div>
              </InShapeContext.Provider>
            )}
            <div className="basalt-bones-layer">
              {bones.map((bone, index) => <span key={index} className="basalt-skeleton" style={boneStyle(bone)} />)}
            </div>
          </div>
        </FieldRootContext.Provider>
      </FormContext.Provider>
    </InShapeContext.Provider>
  );
}

// ---- Timing ----

/**
 * Waiting (structure and what is known) → shown (bones) → content. A load under `showAfter` (300ms, counted from the page's start) never shows a
 * bone; once shown, bones stay at least `minShown` (400ms). Content stays content: what is on screen never goes back to bones.
 */
export function useShapePhase(loading: boolean, showAfter = 300, minShown = 400): ShapePhase {
  const client = useClient();
  const mountedAt = React.useRef(0);
  if (mountedAt.current === 0 && client) mountedAt.current = performance.now();
  // When the bones were first painted (0 until then): the minimum counts from what the reader saw, not from when the show-after's timer fired. A busy
  // page can take frames to render and paint the shown phase, and a hold counted from the timer then showed the bones for less than `minShown`.
  const shownAt = React.useRef(0);
  const [phase, setPhase] = React.useState<ShapePhase>(() => {
    if (!loading) return "content";
    // Already past the show-after (the page began a while ago): the bones are drawn with the first paint. Never on the server or while hydrating.
    if (client && performance.now() - startOf(mountedAt.current) >= showAfter) return "shown";
    return "waiting";
  });
  // The shown phase is committed before the next frame's callbacks run, and painted in that frame: its callback is when the bones reach the screen. A hidden
  // page paints no frame, and nothing it draws is seen, so its bones count from the commit.
  React.useLayoutEffect(() => {
    if (phase !== "shown" || shownAt.current) return undefined;
    if (document.visibilityState === "hidden") {
      shownAt.current = performance.now();
      return undefined;
    }
    const frame = requestAnimationFrame(() => { shownAt.current = performance.now(); });
    return () => cancelAnimationFrame(frame);
  }, [phase]);
  React.useEffect(() => {
    if (mountedAt.current === 0) mountedAt.current = performance.now();
    if (phase === "waiting") {
      if (!loading) return setPhase("content");
      const timer = window.setTimeout(() => setPhase("shown"), Math.max(0, startOf(mountedAt.current) + showAfter - performance.now()));
      return () => window.clearTimeout(timer);
    }
    if (phase === "shown" && !loading) {
      let timer = 0;
      let frame = 0;
      // A load that ends before the bones' first frame waits for it (a frame asked for here runs after the one that stamps the paint).
      const hold = (): void => {
        if (!shownAt.current) {
          frame = requestAnimationFrame(hold);
          return;
        }
        const left = shownAt.current + minShown - performance.now();
        if (left <= 0) setPhase("content");
        else timer = window.setTimeout(() => setPhase("content"), left);
      };
      hold();
      return () => {
        cancelAnimationFrame(frame);
        window.clearTimeout(timer);
      };
    }
    return undefined;
  }, [phase, loading, showAfter, minShown]);
  return phase;
}

// ---- In phases ----

/**
 * Parts that arrive one by one, released to the page in phases. Until `together` (250ms from the page's start, before the show-after's 300, so what
 * arrives in time never meets a bone) parts land only all at once: a fast page fills in once. After it, a part that is ready waits `gap` (120ms) for
 * any other arriving with it, and they land together. Once every part is here, they land at once. Parts ready from the start land at the first paint.
 * Group a page's parts in reading order, into no more than three phases after the known paint, and let a region wait for every part it reads, so
 * nothing lands above a part still loading whose height it can't know.
 */
export function useStaged<K extends string>(ready: Record<K, boolean>, gap = 120, together = 250): Record<K, boolean> {
  const [released, setReleased] = React.useState<Record<K, boolean>>(ready);
  const start = React.useRef(-1);
  if (start.current < 0 && typeof performance !== "undefined") start.current = startOf(performance.now());
  const keys = Object.keys(ready) as K[];
  const waiting = keys.some((key) => ready[key] && !released[key]);
  const all = keys.every((key) => ready[key]);
  const signature = keys.map((key) => (ready[key] ? 1 : 0)).join("");
  const latest = React.useRef(ready);
  latest.current = ready;
  React.useEffect(() => {
    if (!waiting) return undefined;
    const early = performance.now() - start.current < together;
    const wait = all ? 0 : early ? start.current + together - performance.now() : gap;
    const timer = window.setTimeout(() => setReleased((current) => {
      const next = { ...current };
      for (const key of Object.keys(latest.current) as K[]) if (latest.current[key]) next[key] = true;
      return next;
    }), Math.max(0, wait));
    return () => window.clearTimeout(timer);
    // Restarted only when a part becomes ready (the signature), not on every draw.
  }, [waiting, all, signature, gap, together]);
  return released;
}

// ---- A last copy, refreshing ----

/** True once a refresh of what is on screen has taken longer than `after` (1s): most land before it, and say nothing. */
export function useRefreshing(refreshing: boolean, after = 1000): boolean {
  const [late, setLate] = React.useState(false);
  React.useEffect(() => {
    if (!refreshing) {
      setLate(false);
      return undefined;
    }
    const timer = window.setTimeout(() => setLate(true), after);
    return () => window.clearTimeout(timer);
  }, [refreshing, after]);
  return late;
}

export interface RefreshingProps {
  /** Shown: a refresh has taken more than a second (`useRefreshing`). Its seat is kept either way. */
  on: boolean;
  /** The word. Default "Updating". */
  label?: string;
  /** A phone's bar, with no room for the word: the ring alone, the word kept for assistive technology as plain text. */
  compact?: boolean;
}

/**
 * The quiet mark for a refresh that is taking a while: braille and its word, in tertiary ink, in a seat kept for it whether it shows or not, so nothing
 * moves when it comes and goes. Not a live region: the reader is reading what is on screen, and it is still true.
 */
export function Refreshing({ on, label = "Updating", compact = false }: RefreshingProps) {
  return (
    <span className="basalt-refreshing" data-on={on || undefined} aria-hidden={on ? undefined : true}>
      {compact ? (
        // The word for assistive technology as plain text: the Spinner's own label would be its live status, and this is never announced.
        <>
          <Spinner size={16} />
          <span className="basalt-visually-hidden">{label}</span>
        </>
      ) : (
        <>
          <Spinner variant="braille" />
          <span>{label}</span>
        </>
      )}
    </span>
  );
}

// ---- A page whose shape isn't known yet ----

export interface PageWaitProps {
  /** Said once with the ring. Default "Loading". */
  label?: string;
  /** Nothing is drawn for this long. Default 300 (ms). */
  showAfter?: number;
}

/**
 * The fallback while a page's own code loads, before any shape is known (the shape is the page's code): nothing for `showAfter`, then the ring where
 * the page's first line goes, its label said once. Never a box. It is for a reload, and for a cold first move: preload the pages' code when the app is
 * idle, and on a move keep the page on screen until the next page's code is here (the router's gate, never a lazy fallback in its place), so it is
 * rarely seen. A held first paint (`holdFirstPaint`) waits while one is drawn.
 */
export function PageWait({ label = "Loading", showAfter = 300 }: PageWaitProps) {
  const [shown, setShown] = React.useState(false);
  React.useEffect(() => {
    const timer = window.setTimeout(() => setShown(true), showAfter);
    return () => window.clearTimeout(timer);
  }, [showAfter]);
  // Its label is the page's one "Loading", shared with the shapes of the page it waits for: the ring itself is unnamed, so the page saying it again as its
  // code arrives and its first region shows bones is never a second announcement.
  useAnnounce(shown, label);
  return (
    <div className="basalt-page-wait" aria-busy="true">
      {shown && <Spinner size={20} />}
    </div>
  );
}

// ---- Saying it ----

// One polite "Loading" for the page, however many regions are waiting and however many phases they land in: the first region to draw bones (or the
// page's `PageWait`) says its label, and the rest are quiet until every one is done. Nothing is said as phases land or when they finish. A hand-over
// within the same page (the page's code arriving after its `PageWait` was shown, and its first region showing bones) continues the same wait and says
// nothing new; a wait that starts a second after the last ended, or on another page, is said again. Made on first need, never at import.
const HANDOVER = 1000;
let busy = 0;
let region: HTMLElement | null = null;
let said: { page: number; endedAt: number } | null = null;
function liveRegion(): HTMLElement {
  if (region?.isConnected) return region;
  region = document.createElement("div");
  region.className = "basalt-visually-hidden";
  region.setAttribute("role", "status");
  region.setAttribute("aria-live", "polite");
  region.setAttribute("data-basalt-loading-status", "");
  document.body.append(region);
  return region;
}
function useAnnounce(on: boolean, label: string): void {
  React.useEffect(() => {
    if (!on) return undefined;
    busy += 1;
    if (busy === 1) {
      const page = pageStartedAt();
      const continues = said !== null && said.page === page && performance.now() - said.endedAt < HANDOVER;
      if (!continues) liveRegion().textContent = label;
      said = { page, endedAt: Number.POSITIVE_INFINITY };
    }
    return () => {
      busy -= 1;
      if (busy > 0) return;
      if (said) said.endedAt = performance.now();
      if (region) region.textContent = "";
    };
  }, [on, label]);
}
