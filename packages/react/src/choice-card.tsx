// ChoiceCard and ChoiceCardGroup, in a module of their own (the tests-resume run of 29 Nov, engineering, no change to what they draw): a choice card registers
// with a Basalt Form through Base UI's form context (DECISIONS 480, item 2), and in display.tsx that import put Base UI's form context in the display chunk
// every Badge, Card and Table loads, where an app's bundler, which assigns shared chunks before it shakes, then shared it with the lazy notification shape's
// own (it needs the same context object to keep its stand-ins out of the form) and loaded it with each of them.
import { useFormContext } from "@base-ui/react/internals/form-context";
import * as React from "react";

import { CheckGlyph } from "./glyphs/check";
import { Icon } from "./icon";
import { inLevel, usePanelLevel } from "./layers";
import { useMergedRef } from "./merged-ref";
import { join } from "./utils";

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
