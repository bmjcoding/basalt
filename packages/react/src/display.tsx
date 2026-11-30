import { useFormContext } from "@base-ui/react/internals/form-context";
import { Tooltip as BaseTooltip } from "@base-ui/react/tooltip";
import { CaretUpDownIcon } from "@phosphor-icons/react/dist/csr/CaretUpDown";
import * as React from "react";

import { ArrowDownGlyph } from "./glyphs/arrow-down";
import { ArrowUpGlyph } from "./glyphs/arrow-up";
import { CheckGlyph } from "./glyphs/check";
import { Icon, IconDrawing } from "./icon";
import { useIcon } from "./icon-set";
import { Kbd } from "./kbd";
import { useCellPeek } from "./cell-peek";
import { inCardLevel, inLevel, useCardFoot, useFloatingLayer, usePanelLevel } from "./layers";
import { EDGE_PADDING, KEEP_AXIS } from "./popup-input";
import { useApplePlatform } from "./keyboard";
import { ariaShortcut, shortcutKeys, spokenShortcut } from "./shortcut";
import { StatusSizeContext } from "./status-size";
import { TableFrameCap, TableGroupApi, TableGroupShare, resolveColumns, sumWidths } from "./table-columns";
import type { TableColumn } from "./table-columns";
import type { StatusSize } from "./status-size";
import type { Side } from "./types";
import { join } from "./utils";
import { useMergedRef } from "./merged-ref";
import { warnRun } from "./run-warn";
import { usePortalScope } from "./palette-scope";

declare const process: { env: { NODE_ENV?: string } };

export { Kbd } from "./kbd";

// ---- Badge ----

/**
 * `accent` paints the dot in the product's accent class (`data-accent` on its root; see foundations), and nothing else: the word stays ink.
 * With no class, or none, it is an ink dot. Use it only for the product's council-approved accent role.
 * `pending` is waiting (or in review, or queued): a hollow ring in the word's own ink, in the dot's seat, with no colour.
 * The app's word says what is pending.
 */
export type BadgeStatus = "neutral" | "success" | "warning" | "danger" | "accent" | "pending";

export type BadgeProps = React.ComponentProps<"span"> & {
  /**
   * A status dot before the label. The label always says the status in words; the dot never carries it alone. With no status the badge is the
   * word alone (a count, a fact). `"neutral"` asked for by name draws the tertiary dot (Idle, Draft). A running badge is a plain badge whose first
   * child is a braille `Spinner`, which takes the dot's seat, so it draws no dot.
   */
  status?: BadgeStatus;
} & (
    | {
        /**
         * `outline` (default): a small hairline label. `plain`: dot and text only, for places a
         * status repeats down a column, such as table cells, where a pill on every row is noise.
         */
        variant?: "outline";
        size?: never;
      }
    | {
        variant: "plain";
        /**
         * The size of the mark's seat, which follows its word's cap height: 16 beside text of 12 to 16px (the default, and what
         * shipped), 20 beside 18 to 24px, 24 beside 30px and up. The seat is the braille cell's width (6, 9 or 12) and the gap
         * after it is as wide, so words start at 12, 18 and 24 whichever mark is in the seat. The 6px dot centres in the seat on
         * whole pixels. A running status is a plain badge whose first child is a braille `Spinner`, which takes this size.
         */
        size?: StatusSize;
      }
  );

/** A small label, e.g. a deployment state. Neutral; colour only in the dot. */
export function Badge({ status, variant = "outline", size, className, children, ...props }: BadgeProps) {
  const plain = variant === "plain";
  const badge = (
    <span {...props} data-status={status} data-variant={variant} data-size={plain ? size ?? 16 : undefined} className={join("basalt-badge", className)}>
      {status === undefined ? null : <span className="basalt-badge-dot" aria-hidden="true" />}
      {children}
    </span>
  );
  return plain ? <StatusSizeContext.Provider value={size ?? 16}>{badge}</StatusSizeContext.Provider> : badge;
}

export interface BadgePairProps extends Omit<React.ComponentProps<"div">, "children"> {
  /** The object's name. It keeps its line; it truncates only when it alone is wider than the row. */
  name: React.ReactNode;
  /** The one status, right after the name. A `Badge` with a `status`. Never two statuses on one object. */
  status?: React.ReactElement<BadgeProps>;
  /** One neutral fact after the status: an environment, a plan, "Demo". A third fact goes in words. */
  fact?: React.ReactElement<BadgeProps>;
}

/**
 * A name with at most two badges: the status first, then one neutral fact, `space-2` apart and `space-2` after the name. When
 * the name and the pair don't fit on one line the pair moves under the name as a unit. A badge never truncates. Spoken in
 * DOM order: the name, the status, the fact.
 */
export function BadgePair({ name, status, fact, className, ...props }: BadgePairProps) {
  return (
    <div {...props} className={join("basalt-badge-pair", className)}>
      <span className="basalt-badge-pair-name">{name}</span>
      {status || fact ? <span className="basalt-badge-pair-badges">{status}{fact}</span> : null}
    </div>
  );
}

// ---- Card ----

/**
 * A distinct object on its level, its header, content and footer each inset `space-5` (20). Inside it a form is one step up: a control in a `Field`
 * or a `Form`, and a button in `CardFooter`, takes `lg` (36, radius 8) where the app names no size, and a field's label is 14/20 (take A′, item 2).
 */
export function Card({ className, children, ...props }: React.ComponentProps<"div">) {
  // A panel is one level above what it sits in (the page is 0), and 3 is the cap.
  const level = usePanelLevel();
  return <div {...props} data-level={level} className={join("basalt-card", className)}>{inCardLevel(level, children)}</div>;
}

export interface CardHeaderProps extends React.ComponentProps<"div"> {
  /**
   * A rule under the head, for a head that is a band of its own (a title over a conversation, a log): the words keep the card's `space-5` on every
   * side, so a description has 20 under its last line before the rule.
   */
  divided?: boolean;
  /**
   * One control at the head's end, `space-3` from the words; the words wrap and the control never shrinks. An `IconButton` (ghost, its default) is the
   * head's quiet action (the owner's change on PR 2): no border or fill at rest, its glyph in secondary ink, and ghost's own hover (the glyph lifts to primary over the hover wash), centred on the title's first line,
   * and hung into the head's padding (`edge="end"`) so its glyph's end edge is the card's inset. An app's own variant or `edge` wins.
   */
  action?: React.ReactNode;
}

/** An IconButton-shaped element (an icon and a label) whose variant is ghost or unset and whose edge is unset: the head hangs it at its end. */
function hungAction(action: React.ReactNode): React.ReactNode {
  if (!React.isValidElement(action)) return action;
  const props = action.props as { icon?: unknown; label?: unknown; variant?: string; edge?: unknown };
  if (props.icon === undefined || props.label === undefined || props.edge !== undefined || (props.variant !== undefined && props.variant !== "ghost")) return action;
  return React.cloneElement(action as React.ReactElement<{ edge?: "end" }>, { edge: "end" });
}

export function CardHeader({ divided = false, action, className, children, ...props }: CardHeaderProps) {
  return (
    <div {...props} data-divided={divided ? "" : undefined} data-action={action ? "" : undefined} className={join("basalt-card-header", className)}>
      {action ? <><div className="basalt-card-header-words">{children}</div><div className="basalt-card-header-action">{hungAction(action)}</div></> : children}
    </div>
  );
}

export interface CardTitleProps extends React.ComponentProps<"h3"> {
  /** The title's heading level in the page outline, 3 by default; its size stays the same at every level (16/24 at 500). */
  level?: 2 | 3 | 4 | 5 | 6;
}

export function CardTitle({ level = 3, className, ...props }: CardTitleProps): React.JSX.Element {
  return React.createElement(`h${level}`, { ...props, className: join("basalt-card-title", className) });
}

export function CardDescription({ className, ...props }: React.ComponentProps<"p">) {
  return <p {...props} className={join("basalt-card-description", className)} />;
}

export function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return <div {...props} className={join("basalt-card-content", className)} />;
}

export interface CardFooterProps extends React.ComponentProps<"div"> {
  /**
   * A rule above the foot, for a foot that is a section of its own (a note, a count), `space-3` above and below. Without it the foot is the card's
   * actions row and draws no rule, as a dialog's actions row has none.
   */
  divided?: boolean;
}

/** The card's actions row, end-aligned. A button in it takes `lg` where the app names no size; any other control keeps its ordinary size. */
export function CardFooter({ divided = false, className, children, ...props }: CardFooterProps) {
  const foot = useCardFoot();
  return <div {...props} data-divided={divided ? "" : undefined} className={join("basalt-card-footer", className)}>{foot(children)}</div>;
}

export interface ChoiceCardProps extends Omit<React.ComponentProps<"input">, "type" | "title" | "children" | "size" | "onChange"> {
  /** Any of many (a checkbox) when set; one of many (a radio) otherwise. Radios sharing a `name` are one group. */
  multiple?: boolean;
  /** The card's name. It sits on the header line, with the box inline-end of it. */
  title: React.ReactNode;
  description?: React.ReactNode;
  /** The rest of the card. */
  children?: React.ReactNode;
  /** Called with the new checked state. For a radio it is called when this card becomes the choice. */
  onCheckedChange?: (checked: boolean, event: React.ChangeEvent<HTMLInputElement>) => void;
  /** Goes on the card (the `label`), not the input. */
  className?: string;
}

/**
 * A card you can choose: a native radio or checkbox wearing a card. The whole card is the label, the input is visually
 * hidden and focusable, and a real choice box sits in a seat on the header line that is reserved on every choice card, so
 * choosing moves no title. Selected is the selected wash as one solid fill at the card's own level, with the rim and level
 * unchanged. Plain `Card` takes no selected prop. Put the cards of one choice in a `ChoiceCardGroup`.
 */
export function ChoiceCard({ multiple = false, title, description, children, onCheckedChange, className, ref, ...props }: ChoiceCardProps) {
  const level = usePanelLevel();
  const id = React.useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const input = React.useRef<HTMLInputElement | null>(null);
  useChoiceRegistration(id, input);
  return (
    <label data-level={level} data-type={multiple ? "checkbox" : "radio"} className={join("basalt-card basalt-choice-card", className)}>
      <input
        {...props}
        ref={useMergedRef(input, ref)}
        type={multiple ? "checkbox" : "radio"}
        aria-labelledby={titleId}
        aria-describedby={description ? descriptionId : undefined}
        className="basalt-choice-card-input"
        onChange={(event) => onCheckedChange?.(event.currentTarget.checked, event)}
      />
      <span className="basalt-choice-card-head">
        <span id={titleId} className="basalt-card-title basalt-choice-card-title">{title}</span>
        <span className="basalt-choice-card-box" aria-hidden="true">
          {multiple ? <Icon icon={CheckGlyph} size={16} className="basalt-choice-card-mark" /> : <span className="basalt-choice-card-dot" />}
        </span>
      </span>
      {description ? <span id={descriptionId} className="basalt-card-description basalt-choice-card-description">{description}</span> : null}
      {children ? <span className="basalt-choice-card-body">{inLevel(level, children)}</span> : null}
    </label>
  );
}

/** Marks a choice card's entry in a form's registry, so a card finds its siblings in a portal (outside the form element). */
const CHOICE_ENTRY = "basaltChoiceCard";

/**
 * Whether `input` takes part in the Base UI form whose element is `formElement`, by Base UI's own rule (`isEligibleInput`): not disabled, and either
 * owned by that form or, portaled out of it, owned by no form and naming none.
 */
function inForm(input: HTMLInputElement, formElement: HTMLFormElement): boolean {
  if (input.matches(":disabled")) return false;
  return input.form === formElement || (input.form === null && !input.hasAttribute("form"));
}

/** An `<input>`, from any realm (a portal into a same-origin frame makes its inputs there). */
function isInput(element: unknown): element is HTMLInputElement {
  return typeof element === "object" && element !== null && (element as Node).nodeType === 1 && (element as Element).localName === "input";
}

/**
 * The controls of `input`'s kind that share its name in the form, in page order: the form's own elements, and the choice cards registered with it from a
 * portal. Disabled ones are kept (a checkbox group's shape counts them); the caller reads only the enabled ones' values.
 */
function sameNamed(input: HTMLInputElement, formElement: HTMLFormElement, fields: Map<unknown, unknown>): HTMLInputElement[] {
  const found = new Set<HTMLInputElement>();
  const take = (element: unknown) => {
    // By tag, not `instanceof`: a card in a portal into a same-origin frame is an input of the frame's realm.
    if (!isInput(element) || element.type !== input.type || element.name !== input.name) return;
    if (element.form === formElement || (element.form === null && !element.hasAttribute("form"))) found.add(element);
  };
  for (const element of Array.from(formElement.elements)) take(element);
  for (const field of fields.values()) {
    const entry = field as { [CHOICE_ENTRY]?: boolean; controlRef?: React.RefObject<HTMLInputElement | null> };
    if (entry[CHOICE_ENTRY]) take(entry.controlRef?.current);
  }
  return [...found].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
}

/**
 * A choice card's value in a Basalt `Form` (DECISIONS 480, item 2). The card is a native input, which Base UI's form neither validates nor lists (it sets
 * `noValidate` and reads only the controls registered with it), so the card registers itself with the form the way Base UI's controls do: a `required`
 * card left unchecked refuses the submit and takes focus, and a named card's choice reaches `onFormSubmit`. A radio's group gives the chosen value or
 * `null` (as Base UI's RadioGroup); checkboxes that share a name give the list of checked values, and a lone checkbox its value when checked (as native
 * FormData). The card takes part by Base UI's own rule: a disabled card, or one whose `form` names another form, is left out, and a card in a portal
 * inside the form finds its siblings through the form's registry. Outside a `Form` nothing is registered, and the card is the native input it always was.
 * Registered after the commit, once the form's element is known (a form's ref is set after the layout effects of what it holds).
 */
function useChoiceRegistration(id: string, input: React.RefObject<HTMLInputElement | null>) {
  const { formRef, elementRef } = useFormContext();
  React.useEffect(() => {
    // Outside a Basalt Form the context is Base UI's default one, with no form element: nothing is registered there.
    if (!elementRef.current) return undefined;
    const fields = formRef.current.fields as Map<unknown, unknown>;
    const key = `${id}-choice`;
    const unknown = { valid: null, valueMissing: false, customError: false };
    const taking = () => {
      const element = input.current;
      const formElement = elementRef.current;
      return element && formElement && inForm(element, formElement) ? { element, formElement } : null;
    };
    const entry = {
      [CHOICE_ENTRY]: true,
      controlRef: input,
      get name() {
        const now = taking();
        return now && now.element.name ? now.element.name : undefined;
      },
      validityData: { state: unknown as Record<string, boolean | null>, errors: [] as string[], error: "", value: null as unknown, initialValue: null },
      getValue(): unknown {
        const now = taking();
        if (!now) return undefined;
        const { element, formElement } = now;
        const named = element.name ? sameNamed(element, formElement, fields) : [element];
        const enabled = named.filter((control) => !control.matches(":disabled"));
        if (element.type === "radio") return enabled.find((radio) => radio.checked)?.value ?? null;
        // A group's shape is its count, disabled cards included, so a group with one card left enabled still gives a list.
        if (named.length > 1) return enabled.filter((box) => box.checked).map((box) => box.value);
        return element.checked ? element.value : undefined;
      },
      validate() {
        const now = taking();
        // A card that takes no part (disabled, or another form's) is never invalid here; a barred control is not validated, as the browser bars it.
        const element = now?.element;
        let state = element && element.willValidate ? { valid: element.validity.valid, valueMissing: element.validity.valueMissing, customError: element.validity.customError } : unknown;
        // The browser groups radios by form owner, so a group split between the form and a portal is two groups to it, and a required one stays
        // missing while its portaled alternative is chosen. The form's group is the whole name: a chosen radio anywhere in it answers `required`.
        if (element && now && element.type === "radio" && state.valid === false && element.validity.valueMissing && !element.validity.customError) {
          const named = element.name ? sameNamed(element, now.formElement, fields) : [element];
          if (named.some((radio) => radio.checked && !radio.matches(":disabled"))) state = { valid: true, valueMissing: false, customError: false };
        }
        const error = element && state.valid === false ? element.validationMessage : "";
        entry.validityData = { state, errors: error ? [error] : [], error, value: entry.getValue(), initialValue: null };
      },
    };
    fields.set(key, entry);
    return () => { fields.delete(key); };
  }, [formRef, elementRef, id, input]);
}

export interface ChoiceCardGroupProps extends React.ComponentProps<"div"> {
  /** Any of many (`group`) when set; one of many (`radiogroup`) otherwise. Name it with `aria-label` or `aria-labelledby`. */
  multiple?: boolean;
}

/** The cards of one choice, in a grid with `space-4` between them, which keeps each one's focus ring clear of its neighbours. */
export function ChoiceCardGroup({ multiple = false, className, ...props }: ChoiceCardGroupProps) {
  return <div {...props} role={multiple ? "group" : "radiogroup"} className={join("basalt-choice-card-group", className)} />;
}

// ---- Table ----

export type TableDensity = "compact" | "default" | "comfortable";

/**
 * The direction a sorted column runs. A column is sorted one way or the other, or it is not the sorted one; when no column is, the
 * table is in its own order (the order the app loaded it in) and no header is lit.
 */
export type SortDirection = "ascending" | "descending";

export interface TableContainerProps extends React.ComponentProps<"div"> {
  density?: TableDensity;
  /**
   * The name of the table's scroll region ("Runs table"): what a screen reader says when the container takes focus. While
   * the table is wider than its box the container is a keyboard stop (`tabindex="0"`) with `role="region"` and this name,
   * and shows the focus ring, so someone with no pointer can scroll it sideways. An `aria-label` or `aria-labelledby` of
   * your own works the same way. With none of the three the stop is named by the table's `caption`, and with no caption
   * "Scrollable table" (a region with no name is not a landmark, and a stop with no name is a div to a screen reader), so
   * give every table a name of its own. A table that fits is none of this.
   */
  label?: string;
  /**
   * The flat form (DECISIONS 162, D18b): the frame draws no border, radius, fill or shadow, so a panel that holds the table (a `Card`) has one
   * box and not two. It adds no level of its own: the table sits at the card's. The header band keeps its fill. Put it in a `Card`; on the
   * page it would be a table with no frame at all.
   */
  flat?: boolean;
}

/**
 * A data table's frame: rounded, bordered, scrolling sideways when it must. `density` sets
 * the row height: 32px for logs, 40px by default, 44px for touch. While the table is scrolled sideways it marks itself
 * (`data-scrolled`), which is what shows the divider beside a pinned column. While the table overflows, the frame is a
 * named keyboard stop (see `label`).
 */
/**
 * The cap of the frame's own `Table`, when it is a direct child (or in a fragment there) and its columns declare no text column. The child is known by its
 * `columns` prop, not its type, so the frame does not carry the table's code.
 */
function childCap(children: React.ReactNode): string | undefined {
  let cap: string | undefined;
  const visit = (node: React.ReactNode) => React.Children.forEach(node, (child) => {
    if (cap !== undefined || !React.isValidElement(child)) return;
    const props = child.props as { children?: React.ReactNode; columns?: unknown };
    if (child.type === React.Fragment) visit(props.children);
    else if (Array.isArray(props.columns)) cap = resolveColumns(props.columns as TableColumn[]).cap;
  });
  visit(children);
  return cap;
}

export function TableContainer({ density = "default", label, flat = false, className, children, ref, ...props }: TableContainerProps) {
  // Its own attribute: `data-density` would also reset the size of every control in the table.
  const level = usePanelLevel();
  const node = React.useRef<HTMLDivElement | null>(null);
  const [overflows, setOverflows] = React.useState(false);
  const [caption, setCaption] = React.useState("");
  React.useEffect(() => {
    const frame = node.current;
    if (!frame) return undefined;
    // Set from the DOM, not React state: a scroll must not re-render the table.
    const mark = () => frame.toggleAttribute("data-scrolled", Math.abs(frame.scrollLeft) > 0);
    mark();
    frame.addEventListener("scroll", mark, { passive: true });
    return () => frame.removeEventListener("scroll", mark);
  }, []);
  React.useLayoutEffect(() => {
    // A box that scrolls sideways must be reachable from the keyboard (WCAG 2.1.1): Safari adds no stop of its own, and
    // Chromium's has no name and its own ring. Measured from the box and its table, so a resize or a new column counts.
    const frame = node.current;
    if (!frame) return undefined;
    const measure = () => { setOverflows(frame.scrollWidth > frame.clientWidth); setCaption(frame.querySelector("caption")?.textContent?.trim() ?? ""); };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    const table = frame.querySelector("table");
    if (table) observer.observe(table);
    return () => observer.disconnect();
  }, []);
  const setRef = React.useCallback(
    (element: HTMLDivElement | null) => {
      node.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) (ref as React.MutableRefObject<HTMLDivElement | null>).current = element;
    },
    [ref],
  );
  // A table with no text column is capped (DECISIONS 513): the frame reads the cap from its own Table child's columns as it renders, so a server render
  // is already capped; the table confirms it, or sends its group's one cap, from its effect.
  const [sent, setCap] = React.useState<{ cap: string | undefined } | null>(null);
  const cap = sent ? sent.cap : childCap(children);
  const CapContext = TableFrameCap();
  const named = Boolean(label || props["aria-label"] || props["aria-labelledby"]);
  // The stop always has a role and a name: the app's own, else the table's caption, else a default (WCAG 4.1.2).
  const region = overflows ? { tabIndex: 0, role: "region", "aria-label": label || (named ? undefined : caption || "Scrollable table") } : {};
  // The flat form is no box, so it is no level and no cap: what it holds keeps the card's, the card's fill reaches the pinned cells, and its bands reach the card's rim.
  if (flat) return <div {...region} {...props} ref={setRef} data-row-density={density} data-flat="" className={join("basalt-table-container", className)}>{children}</div>;
  const style = cap === undefined ? props.style : ({ ...props.style, "--_cap": cap } as React.CSSProperties);
  return (
    <div {...region} {...props} style={style} ref={setRef} data-row-density={density} data-level={level} data-capped={cap === undefined ? undefined : ""} className={join("basalt-table-container", className)}>
      <CapContext.Provider value={setCap}>{inLevel(level, children)}</CapContext.Provider>
    </div>
  );
}

export type { TableColumn, TableColumnType } from "./table-columns";

export interface TableProps extends React.ComponentProps<"table"> {
  /**
   * Makes the table still: `table-layout: fixed`, with a `colgroup` written from these columns. Every column has a width
   * except one, which takes the rest, so no sort, filter, page or load can move a column. Without it the table lays out
   * from its content, as before. Give each column a `type` (geometry and placement, DECISIONS 511 to 514): the type sets its
   * default width, the remainder is the text column while it shows and else the name, and a table with no text column is capped
   * at its fixed columns plus 320 for the name, on the start edge. A cell still says it is a number (`numeric`) or wraps (`wrap`).
   */
  columns?: TableColumn[];
  /**
   * The width below which the container scrolls sideways instead of squeezing the columns. Larger than the columns' widths together. A typed table that
   * declares a text column defaults to its fixed columns plus `size-select-min` (160), the text column's floor; a capped table has no default.
   */
  minWidth?: number | string;
  /**
   * How many leading columns stay put while the table scrolls sideways: 1 to 3. Needs `columns`, and those columns need
   * widths in pixels or a length `calc()` can add. The name column; the select column and the name when there is one.
   */
  pinned?: 1 | 2 | 3;
}

const length = (value: number | string) => (typeof value === "number" ? `${value}px` : value);

/** Development checks on a typed table's columns, each said once. */
function checkColumns(columns: readonly TableColumn[], widths: readonly (string | undefined)[]) {
  const shown = columns.filter((column) => !column.hidden);
  if (widths.filter((width) => width === undefined).length !== 1) warnRun("Table", "a still table has exactly one visible column without a width: the text column while it shows, else the name.");
  if (shown.filter((column) => column.type === "text").length > 1) warnRun("Table", "a table has one text column: two prose fields of one row are fact rows in it (foundations, Multi-line rows).");
  if (columns.some((column) => column.type === "text" && column.width !== undefined)) warnRun("Table", "a text column is the remainder and never a fixed width: its width was left out.");
  if (shown.some((column, i) => column.type === "action" && i !== shown.length - 1)) warnRun("Table", "the action column is the table's last.");
}

export function Table({ columns, minWidth, pinned, className, style, children, ref, ...props }: TableProps) {
  const fixed = columns !== undefined;
  const resolved = fixed ? resolveColumns(columns) : undefined;
  const group = React.useContext(TableGroupApi());
  const share = React.useContext(TableGroupShare());
  const setCap = React.useContext(TableFrameCap());
  const id = React.useId();
  // In a group, the widths are the group's (a shared slot takes the widest), and the cap is the group's one cap. Before the group has heard from it (the
  // first render, a server render) a table keeps its own: tables of one schema at their defaults already share every width and the cap.
  const grouped = Boolean(resolved && share?.widths.has(id));
  const widths = (grouped ? share?.widths.get(id) : undefined) ?? resolved?.widths;
  const cap = grouped ? share?.cap : resolved?.cap;
  if (process.env.NODE_ENV !== "production" && resolved?.typed && columns) checkColumns(columns, resolved.widths);
  if (process.env.NODE_ENV !== "production" && share?.misaligned.length) warnRun("TableGroup", `the slot "${share.misaligned[0]}" shares its width but not its edges: the columns after it differ between the tables, so name those too or match them.`);
  // A typed table never squeezes the remainder under 160 (the declared fixed columns plus size-select-min, whatever the reader hid): it scrolls instead.
  // In a group, a shared slot that grew a column grows the minimum with it.
  const min = minWidth ?? (resolved?.min && grouped && widths ? `max(${resolved.min}, calc(${sumWidths(widths)} + var(--basalt-size-select-min)))` : resolved?.min);
  const entryKey = resolved ? JSON.stringify([resolved.shown.map((column) => column.type ?? ""), resolved.shown.map((column) => column.slot ?? ""), resolved.widths, resolved.cap ?? ""]) : "";
  React.useLayoutEffect(() => {
    if (!group || !resolved) return undefined;
    group.register(id, { types: resolved.shown.map((column) => column.type), slots: resolved.shown.map((column) => column.slot), widths: resolved.widths, cap: resolved.cap });
    return () => group.unregister(id);
    // The entry is what the key says; the group's own updates never re-register a table.
  }, [group, id, entryKey]);
  React.useLayoutEffect(() => {
    // The frame drew this table's own cap from its columns, on the server too; a group's cap, or a table that is not the frame's direct child, arrives here.
    if (!setCap || !resolved) return undefined;
    setCap({ cap });
    return () => setCap(null);
  }, [setCap, cap, resolved === undefined]);
  const vars: Record<string, string> = {};
  if (fixed && widths && pinned) {
    // Where each pinned column sticks, and how far the pinned columns reach: a focused cell scrolls clear of them. The
    // column without a width takes the rest, and a pinned table is only ever scrolled at its minimum width, so its width
    // there is the minimum less the others'.
    const others = widths.filter((width): width is string => width !== undefined);
    const rest = min === undefined ? "0px" : `calc(${length(min)} - (${others.join(" + ") || "0px"}))`;
    const pins = widths.slice(0, pinned).map((width) => width ?? rest);
    for (let i = 1; i <= pinned; i += 1) {
      const reach = pins.slice(0, i).join(" + ");
      vars[i === pinned ? "--_pin-end" : `--_pin-${i}`] = `calc(${reach})`;
    }
  }
  const reach = vars["--_pin-end"];
  const node = React.useRef<HTMLTableElement | null>(null);
  React.useLayoutEffect(() => {
    // A header or action focused from the keyboard scrolls clear of the pinned columns, not under them. The scroll container's scroll-padding
    // does it for a cell that is out of view (the table cannot reach its ancestor from CSS, so it is written there). A
    // cell that is only half under the pinned columns counts as in view to the browser, so the focus handler finishes the
    // job: it measures the real edge of the last pinned cell and scrolls the container by what is covered.
    const table = node.current;
    const frame = table?.closest<HTMLElement>(".basalt-table-container");
    if (!table || !frame || !pinned) return undefined;
    if (reach) frame.style.scrollPaddingInlineStart = reach;
    const reveal = (event: FocusEvent) => {
      // Keyboard focus only (DECISIONS 261). A tap focuses before it clicks, so a scroll on that focus could carry what was under the
      // finger away and the click would land on something else; the rule exists for someone moving by keys.
      if (!(event.target as Element | null)?.matches?.(":focus-visible")) return;
      const cell = (event.target as Element | null)?.closest("td, th");
      const row = cell?.parentElement;
      if (!cell || !row || row.hasAttribute("data-empty") || [...row.children].indexOf(cell) < pinned) return;
      const edge = row.children[pinned - 1]?.getBoundingClientRect();
      const box = cell.getBoundingClientRect();
      if (!edge) return;
      // In the container's inline direction: what the pinned columns cover at the start, and what hangs past the end. The
      // browser leaves a cell alone while any of it is in view, so both are finished here; the start wins when the cell is
      // wider than what is left.
      const dir = getComputedStyle(frame).direction === "rtl" ? -1 : 1;
      const port = frame.getBoundingClientRect();
      const covered = dir === 1 ? edge.right - box.left : box.right - edge.left;
      const past = dir === 1 ? box.right - (port.left + frame.clientLeft + frame.clientWidth) : port.left + frame.clientLeft - box.left;
      if (covered > 0) frame.scrollLeft -= dir * covered;
      else if (past > 0) frame.scrollLeft += dir * Math.min(past, -covered);
    };
    frame.addEventListener("focusin", reveal);
    return () => {
      frame.removeEventListener("focusin", reveal);
      frame.style.removeProperty("scroll-padding-inline-start");
    };
  }, [reach, pinned]);
  const setRef = React.useCallback(
    (element: HTMLTableElement | null) => {
      node.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) (ref as React.MutableRefObject<HTMLTableElement | null>).current = element;
    },
    [ref],
  );
  React.useEffect(() => {
    // Development: a number column's cells say so (`numeric`), so they end on one edge in tabular figures. Read from the first body row.
    if (process.env.NODE_ENV === "production" || !resolved?.typed) return;
    const row = node.current?.querySelector(":scope > tbody > tr:not([data-empty])");
    const cells = row ? [...row.children] : [];
    if (cells.length !== resolved.shown.length) return;
    if (resolved.shown.some((column, i) => column.type === "number" && !cells[i]?.hasAttribute("data-numeric"))) warnRun("Table", "a number column's cells are `numeric` (TableCell numeric, TableHead numeric).");
  });
  // A cut cell is a stop and opens its whole value in place (see cell-peek.ts). Its plate floats above a modal the table sits in.
  useCellPeek(node, fixed, useFloatingLayer()?.zIndex);
  const merged = { ...(min === undefined ? null : { minWidth: length(min) }), ...vars, ...style } as React.CSSProperties;
  return (
    <table {...props} ref={setRef} data-fixed={fixed ? "" : undefined} data-pinned={fixed ? pinned : undefined} data-action={resolved?.action} style={merged} className={join("basalt-table", className)}>
      {resolved && widths ? (
        <colgroup>
          {resolved.shown.map((column, i) => (
            <col key={i} data-type={column.type} style={widths[i] === undefined ? undefined : { width: widths[i] }} />
          ))}
        </colgroup>
      ) : null}
      {children}
    </table>
  );
}

export function TableHeader(props: React.ComponentProps<"thead">) {
  return <thead {...props} />;
}

export function TableBody(props: React.ComponentProps<"tbody">) {
  return <tbody {...props} />;
}

export type TableRowProps = React.ComponentProps<"tr"> & {
  selected?: boolean;
  /**
   * A press on the row follows its link: the one marked `data-row-opener`, else the first link or button in its row head, else its first link. The link
   * stays the one keyboard and screen-reader control; the row gets no role and no `tabindex`. Only a plain primary press is handed over: a modified or
   * middle click, a drag, a text selection, a press on another control or on a cut cell stay what they are, and the row never opens a window itself.
   */
  linked?: boolean;
};

/** The element a linked row's press goes to, in the order `TableRow linked` names. */
function rowOpener(row: HTMLTableRowElement): HTMLElement | null {
  return (
    row.querySelector<HTMLElement>("[data-row-opener]") ??
    row.querySelector<HTMLElement>(':scope > th[scope="row"] :is(a[href], button:not(:disabled))') ??
    row.querySelector<HTMLElement>("a[href]")
  );
}

/** What a press on keeps for itself: a control, a field, an editable region, or a cut cell (which reads, and does not open). */
const OWN_PRESS = 'a[href], button, input, select, textarea, label, summary, [contenteditable]:not([contenteditable="false"]), [role="button"], [role="checkbox"], [role="switch"], [role="menuitem"], [data-cut]';

/** How far the pointer may travel between press and release for the press to still open the row (a drag past it selects or scrolls). */
const ROW_SLOP = 6;

/**
 * A body or header row. It is memoised, so an app that keeps a row's props and children the same between renders re-renders only
 * the row that changed (one tick in a table of a thousand rows renders one row, not a thousand). Props that are new objects every
 * render (an inline `style`, a new `children` element) defeat it, as for any memoised component.
 */
export const TableRow: React.NamedExoticComponent<TableRowProps> = /* @__PURE__ */ React.memo(function TableRow({ selected, linked, onPointerDown, onClick, ref, ...props }: TableRowProps) {
  const from = React.useRef<{ x: number; y: number } | null>(null);
  const warned = React.useRef(false);
  const node = React.useRef<HTMLTableRowElement | null>(null);
  // The caller's ref keeps React 19's cleanup: a callback ref that returns a function has it called on detach.
  const setRef = useMergedRef(node, ref);
  React.useLayoutEffect(() => {
    // The opener is marked, so the style sheet can lift its underline while the row is hovered (it is found by order, which a selector cannot say).
    const row = node.current;
    if (!linked || !row) return undefined;
    const opener = rowOpener(row);
    opener?.setAttribute("data-row-opens", "");
    return () => opener?.removeAttribute("data-row-opens");
  });
  if (!linked) return <tr {...props} ref={setRef} onPointerDown={onPointerDown} onClick={onClick} aria-selected={selected} data-selected={selected ? "" : undefined} />;
  const down = (event: React.PointerEvent<HTMLTableRowElement>) => {
    onPointerDown?.(event);
    from.current = { x: event.clientX, y: event.clientY };
  };
  const click = (event: React.MouseEvent<HTMLTableRowElement>) => {
    onClick?.(event);
    const start = from.current;
    from.current = null;
    if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const target = event.target as Element;
    const row = event.currentTarget;
    const opener = rowOpener(row);
    if (!opener) {
      if (process.env.NODE_ENV !== "production" && !warned.current) { warned.current = true; warnRun("TableRow", "`linked` found no link to follow: mark one `data-row-opener`, or put a link in the row's head."); }
      return;
    }
    if (opener.contains(target)) return;
    const owner = target.closest(OWN_PRESS);
    if (owner && row.contains(owner)) return;
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) >= ROW_SLOP) return;
    const selection = row.ownerDocument.getSelection();
    if (selection && !selection.isCollapsed) return;
    opener.click();
  };
  return <tr {...props} ref={setRef} onPointerDown={down} onClick={click} aria-selected={selected} data-selected={selected ? "" : undefined} data-linked="" />;
});

export interface TableHeadProps extends Omit<React.ComponentProps<"th">, "onClick"> {
  numeric?: boolean;
  /** Which way this column is sorted, when it is the sorted one. Leave it unset on every other column, and on every column while the table is in its own order. */
  sort?: SortDirection;
  /**
   * Makes the header sortable: the whole cell is the button. Called with what a press asks for, in three states (DECISIONS 261): the
   * column's first direction, then the reverse, then `undefined`, which is the table's own order with no column lit. Text starts
   * ascending; a numeric column, or a `firstSort="descending"` column, descending. Sort from the table's own order every time, never from
   * the order on screen, so ties keep it and the third press gives the loaded order back row for row: `sortRows` does exactly that.
   */
  onSortChange?: (next: SortDirection | undefined) => void;
  /** The direction a first press asks for. Text starts ascending, a `numeric` column descending; set it to descending for a time. */
  firstSort?: SortDirection;
  /**
   * A `TableHeadExplainer` for a column a reader could misread without one (a term of art, a coined name, a measurement whose method
   * changes the reading). A sortable header opens it from its sort button; a header that does not sort becomes a focus stop of its own
   * (`tabindex="0"`, the −2 inset ring of the still table's other stops) described by the explainer's words. A table without explainers
   * loads none of its code.
   */
  explainer?: React.ReactNode;
}

/**
 * The direction arrow of a sortable header (DECISIONS 468): one arrow, the up drawing, that the stylesheet turns half a turn for descending, so a change
 * of direction is the arrow turning, never a swap. Under an icon set that replaces either arrow the two are drawn as given and swap, as before.
 */
function SortArrows() {
  const up = useIcon(ArrowUpGlyph);
  const down = useIcon(ArrowDownGlyph);
  if (up === ArrowUpGlyph && down === ArrowDownGlyph) return <IconDrawing icon={ArrowUpGlyph} className="basalt-sort-arrow" />;
  return (
    <>
      <IconDrawing icon={up} className="basalt-sort-up" />
      <IconDrawing icon={down} className="basalt-sort-down" />
    </>
  );
}

/**
 * The header of one column. Sortable when `onSortChange` is set: it then reserves the indicator's seat after the label, so a sort
 * moves no column. In a numeric (end-aligned) column the label rests on the numbers' edge and moves aside, by a transform, while the
 * indicator shows.
 */
export function TableHead({ numeric, sort, onSortChange, firstSort, explainer, className, children, ...props }: TableHeadProps) {
  if (!onSortChange) return <th scope="col" {...props} aria-sort={sort} data-numeric={numeric ? "" : undefined} className={className}>{children}{explainer}</th>;
  const first: SortDirection = firstSort ?? (numeric ? "descending" : "ascending");
  const next: SortDirection | undefined = sort === undefined ? first : sort === first ? (first === "ascending" ? "descending" : "ascending") : undefined;
  return (
    // The first direction is written on the cell (DECISIONS 468), so the stylesheet can turn a hidden arrow to the way its first sort will go.
    <th scope="col" {...props} aria-sort={sort} data-sortable="" data-first-sort={first} data-numeric={numeric ? "" : undefined} className={className}>
      <button type="button" className="basalt-sort" onClick={() => onSortChange(next)}>
        <span className="basalt-sort-label">{children}</span>
        {/* The seat is 16px on every sortable header, whatever it shows, so the indicator arriving moves no column. */}
        <span className="basalt-sort-seat" aria-hidden="true">
          <Icon icon={CaretUpDownIcon} slot="sort-caret" className="basalt-sort-caret" />
          <SortArrows />
        </span>
      </button>
      {explainer}
    </th>
  );
}

/**
 * The header of one row: a `th scope="row"` in the body, in the row's own type (13/18 at 500, primary, start-aligned) on the
 * row's own fill, so the washes run through it. It has no band and never sorts. When the table pins a column, the row
 * header is the pinned name column.
 */
export interface TableRowHeadProps extends React.ComponentProps<"th"> {
  /** The name wraps whole instead of one cut line: see `TableCell wrap`. */
  wrap?: boolean;
}

export const TableRowHead: React.NamedExoticComponent<TableRowHeadProps> = /* @__PURE__ */ React.memo(function TableRowHead({ wrap, className, ...props }: TableRowHeadProps) {
  return <th scope="row" {...props} data-wrap={wrap ? "" : undefined} className={className} />;
});

export interface TableCellProps extends React.ComponentProps<"td"> {
  numeric?: boolean;
  mono?: boolean;
  /**
   * The cell wraps whole instead of one cut line, and the row grows: the row's height is a floor (40, 32 compact, 44 comfortable and on touch), and a
   * wrapped cell has the padding a one-line row has round its line, so one line is exactly the row. It is never cut, so it is no focus stop and opens no
   * plate. For a column of sentences, rules or paths, on every cell of that column or none, given the remainder or at least `size-select-min`; a
   * fixed-form column (a number, a date, a time, a status) never wraps. `numeric` wins: a numeric cell stays one line.
   */
  wrap?: boolean;
  /**
   * No reading was taken: the cell says "Not observed" in tertiary ink, with no mark, ending on the numbers' edge in a numeric
   * column. It is not zero (`0` is a digit in primary) and not empty (an empty string stays blank). Children replace the words:
   * for translation, and for a value that is absent rather than unmeasured, in the app's words ("No ticket", "None yet"), in the same ink. A not-observed value sorts after every observed value in both directions: see foundations.
   */
  notObserved?: boolean;
}

/** A cell. It is memoised like `TableRow`: a cell whose props and children are the same as last time does not render again. */
export const TableCell: React.NamedExoticComponent<TableCellProps> = /* @__PURE__ */ React.memo(function TableCell({ numeric, mono, wrap, notObserved, className, children, ...props }: TableCellProps) {
  if (process.env.NODE_ENV !== "production" && numeric && wrap) warnRun("TableCell", "`numeric` and `wrap` were both given: a number is one line, so the cell does not wrap.");
  return (
    // A mono value is an identifier, a path or code: a page translator leaves it as written (m2 I3); the not-observed words still translate. A caller's `translate` wins.
    <td translate={mono && !notObserved ? "no" : undefined} {...props} data-numeric={numeric ? "" : undefined} data-mono={mono ? "" : undefined} data-wrap={wrap && !numeric ? "" : undefined} data-not-observed={notObserved ? "" : undefined} className={className}>
      {notObserved && children === undefined ? "Not observed" : children}
    </td>
  );
});

export interface TableCallProps extends Omit<React.ComponentProps<"span">, "children"> {
  /** The call: what the row says, in primary at 500. */
  call: React.ReactNode;
  /** What changes, or its reason: under the call, in secondary at 400. */
  detail: React.ReactNode;
}

/**
 * A two-line cell's content (DECISIONS 162, D18b): a call in primary at 500 over what it changes in secondary, `space-0-5` apart. Put it
 * in a `TableCell`; it wraps within its column, so the row grows to hold both lines and no column moves.
 */
export function TableCall({ call, detail, className, ...props }: TableCallProps) {
  return <span {...props} className={join("basalt-table-call", className)}><span className="basalt-table-call-main">{call}</span><span className="basalt-table-call-detail">{detail}</span></span>;
}

export interface TableScrollHintProps extends Omit<React.ComponentProps<"p">, "children"> {
  /** The line, from the table's column count. Default "Scroll sideways to see all 6 columns". */
  label?: (columns: number) => string;
}

const defaultHint = (columns: number) => `Scroll sideways to see all ${columns} columns`;

/**
 * One line under a `TableContainer` that is wider than its box: "Scroll sideways to see all 6 columns". Put it directly after
 * the container. It shows only while the table overflows, is `aria-hidden` (a screen reader reaches every cell), and never
 * changes while the table scrolls, so nothing in the table moves. The count is the table's.
 */
export function TableScrollHint({ label = defaultHint, className, ref, ...props }: TableScrollHintProps) {
  const node = React.useRef<HTMLParagraphElement | null>(null);
  const setRef = React.useCallback(
    (element: HTMLParagraphElement | null) => {
      node.current = element;
      if (typeof ref === "function") ref(element);
      else if (ref) (ref as React.MutableRefObject<HTMLParagraphElement | null>).current = element;
    },
    [ref],
  );
  const [columns, setColumns] = React.useState(0);
  React.useLayoutEffect(() => {
    const frame = node.current?.previousElementSibling;
    if (!(frame instanceof HTMLElement) || !frame.classList.contains("basalt-table-container")) return undefined;
    const measure = () => {
      const table = frame.querySelector("table");
      const count = table ? (table.querySelectorAll("colgroup > col").length || table.querySelector("tr")?.children.length || 0) : 0;
      setColumns(frame.scrollWidth > frame.clientWidth ? count : 0);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(frame);
    const table = frame.querySelector("table");
    if (table) observer.observe(table);
    return () => observer.disconnect();
  }, []);
  return <p {...props} ref={setRef} aria-hidden="true" hidden={columns === 0} className={join("basalt-table-hint", className)}>{columns ? label(columns) : null}</p>;
}

export interface TableEmptyProps extends Omit<React.ComponentProps<"td">, "colSpan"> {
  /** The number of columns, so the row spans them all and moves nothing. */
  colSpan: number;
  /**
   * The way out, named for what hid the rows (DECISIONS 207). A search alone: the sentence names the term (`No runs match “zzq”.`) and the action is "Clear search".
   * A chosen filter: "Clear filters"; in the mixed case "Clear filters" clears the search too.
   */
  action?: React.ReactNode;
}

/** The row a table shows when no row matches: one cell across every column, under the unchanged header, with a sentence and an action. */
export function TableEmpty({ colSpan, action, className, children, ...props }: TableEmptyProps) {
  return (
    <tr data-empty="">
      <td {...props} colSpan={colSpan} className={className}>
        <div className="basalt-table-empty">
          <span>{children}</span>
          {action}
        </div>
      </td>
    </tr>
  );
}

// ---- Tooltip ----

export interface TooltipProps {
  /** The tooltip text. A tooltip supplements a control's name; it never replaces a label. */
  content: React.ReactNode;
  /** The element the tooltip describes, rendered as the trigger. */
  children: React.ReactElement;
  side?: Side;
  /** Open on first render, e.g. in documentation. Normally tooltips open on hover and focus. */
  defaultOpen?: boolean;
  /**
   * A real shortcut for the control, shown as plain keys at the end of the tooltip, e.g. "⌘K", and written on the control as `aria-keyshortcuts`, beside any it
   * already carries. An icon-only control's shortcut lives here, never in chips beside it.
   */
  shortcut?: string;
  /** Passed through to the control, merged with its own and `shortcut`'s (an `ActionShortcut` round a tooltip hands its keys here). */
  "aria-keyshortcuts"?: string;
  /**
   * Closed and not opened, with the trigger's description cleared: for a control whose own popup is open over where the tooltip would be (a failed
   * message's corner control while its popover is open). No other tooltip is touched.
   */
  disabled?: boolean;
}

/** Keyshortcut lists joined, space-separated, each once; undefined when there are none. */
function mergeShortcuts(...lists: (string | undefined)[]): string | undefined {
  const all: string[] = [];
  for (const list of lists) for (const one of list?.split(/\s+/) ?? []) if (one && !all.includes(one)) all.push(one);
  return all.length ? all.join(" ") : undefined;
}

export interface TooltipProviderProps {
  /** Milliseconds a tooltip waits before opening on hover. */
  delay?: number;
  closeDelay?: number;
  /** After one tooltip closes, how long the next opens at once. */
  timeout?: number;
  children?: React.ReactNode;
}

type TooltipPrimitive = typeof BaseTooltip;

// The Base UI tooltip that backs the nearest `TooltipProvider`, on one context for every copy of this module (a lazy tooltip is built with Base UI and this
// file inlined: the rail's version, the composer's Send, FileRows' Retry and Remove). A copy under a provider draws with the provider's own primitive, so it
// takes the provider's delay and joins its group (the instant hand-over between adjacent tooltips); with no provider it draws with its own. Kept on a global
// symbol and made at the first read, never at import (Astra's red team of #196).
function tooltipHostContext(): React.Context<TooltipPrimitive | null> {
  const store = globalThis as unknown as Record<symbol, React.Context<TooltipPrimitive | null> | undefined>;
  return (store[Symbol.for("basalt.tooltip-host")] ??= React.createContext<TooltipPrimitive | null>(null));
}

/** Wrap the app once in `TooltipProvider` so tooltips share their open delay. Every Basalt tooltip under it reads it, those that load on demand too. */
export function TooltipProvider(props: TooltipProviderProps) {
  const Host = tooltipHostContext();
  return <Host.Provider value={BaseTooltip}><BaseTooltip.Provider {...props} /></Host.Provider>;
}

export function Tooltip({ content, children, side = "top", defaultOpen, shortcut, disabled = false, "aria-keyshortcuts": given }: TooltipProps) {
  const portalScope = usePortalScope();
  // The provider's primitive where there is one (the same Base UI instance, so its delay and group apply), else this copy's own.
  const Base = React.useContext(tooltipHostContext()) ?? BaseTooltip;
  const [opened, setOpen] = React.useState(defaultOpen ?? false);
  const open = opened && !disabled;
  // Disabling closes it for good: it opens again only from a new hover or focus once enabled, never because it was open when it was disabled.
  React.useEffect(() => { if (disabled) setOpen(false); }, [disabled]);
  const id = React.useId();
  const trigger = children as React.ReactElement<{ "aria-describedby"?: string; "aria-keyshortcuts"?: string }>;
  // The pinned primitive supplies neither a tooltip role nor its trigger description.
  const description = [trigger.props["aria-describedby"], open ? id : undefined].filter(Boolean).join(" ") || undefined;
  const apple = useApplePlatform();
  const keys = shortcut ? shortcutKeys(shortcut, apple, true) : [];
  return (
    <Base.Root open={open} onOpenChange={(next) => setOpen(next && !disabled)} disabled={disabled}>
      {/* The trigger's own aria-keyshortcuts is kept: with no shortcut and none given, the prop is not passed at all (Neon's finding: it was written as
          undefined over the child's). */}
      <Base.Trigger render={React.cloneElement(trigger, { "aria-describedby": description, ...(keys.length || given ? { "aria-keyshortcuts": mergeShortcuts(trigger.props["aria-keyshortcuts"], given, keys.length ? ariaShortcut(keys) : undefined) } : {}) } as object)} />
      <Base.Portal {...portalScope}>
        {/* 8px from every edge of what is seen, and on its own axis: with no room above it goes below, never beside (micro-details m4, M3). */}
        <Base.Positioner side={side} sideOffset={6} collisionPadding={EDGE_PADDING} collisionAvoidance={KEEP_AXIS} className="basalt-positioner basalt-tooltip-positioner">
          {/* The inverse fill with no level (DECISIONS 497, rule 3): it floats over whatever opened it and reads none of the level surfaces. */}
          <Base.Popup id={id} role="tooltip" className="basalt-tooltip">
            {content}
            {shortcut ? (
              <>
                {/* Plain keys (rule 1): the keys without the fill, in the tooltip's ink at opacity-amount. */}
                <Kbd shortcut plain aria-hidden="true" className="basalt-tooltip-shortcut">{shortcut}</Kbd>
                <span className="basalt-visually-hidden"> ({spokenShortcut(keys, apple)})</span>
              </>
            ) : null}
          </Base.Popup>
        </Base.Positioner>
      </Base.Portal>
    </Base.Root>
  );
}
