import { Input as BaseInput } from "@base-ui/react/input";
import * as React from "react";

import { useInRequiredField } from "./field-group";
import { join } from "./utils";
import { useJoinedRef } from "./wait";

export interface OtpFieldProps extends Omit<React.ComponentPropsWithRef<"input">, "className" | "value" | "defaultValue" | "onChange" | "maxLength" | "type" | "children"> {
  className?: string;
  /** How many digits the code has. Default 6. */
  length?: number;
  /** The sizes of the groups the slots are set in, `space-2` further apart between groups. Default two halves (3 + 3 for six). */
  groups?: readonly number[];
  /** The digits, controlled. */
  value?: string;
  /** The digits it starts with. */
  defaultValue?: string;
  /** Called with the digits on every change: a key, a paste or an autofill. */
  onValueChange?: (value: string) => void;
  /** Called once the last digit is in, with the whole code. */
  onComplete?: (value: string) => void;
}

const digitsOf = (text: string, length: number) => text.replace(/\D/g, "").slice(0, length);

/**
 * A one-time code (DECISIONS 492, 497): one real input (`autocomplete="one-time-code"`, a numeric keypad, `maxLength`) under a slot per digit, so a
 * paste or an autofill fills every slot and a screen reader hears one field. Each slot is 40 by 44 at radius 8, its digit Geist Mono 500 at `text-lg`,
 * tabular; slots are `space-2` apart, with `space-2` more between groups. The slot the next digit goes into takes the +2 ring, only while the input has
 * focus. Invalid (from its `Field`), every slot's edge is the danger colour, beside the field's error sentence. There is no drawn caret. Put it in a
 * `Field`, which gives it its label, description and error.
 */
export function OtpField({ length = 6, groups, value, defaultValue, onValueChange, onComplete, className, required, ref, onSelect, onFocus, onBlur, onPaste, ...props }: OtpFieldProps) {
  const inRequiredField = useInRequiredField();
  const [own, setOwn] = React.useState(() => digitsOf(defaultValue ?? "", length));
  const digits = value !== undefined ? digitsOf(value, length) : own;
  const [focused, setFocused] = React.useState(false);
  const input = React.useRef<HTMLInputElement | null>(null);
  const sizes = groups && groups.length ? groups : [Math.ceil(length / 2), Math.floor(length / 2)].filter(Boolean);
  const starts = new Set<number>();
  sizes.reduce((at, size) => { if (at > 0 && at < length) starts.add(at); return at + size; }, 0);
  const next = Math.min(digits.length, length - 1);
  // A caret is always after the last digit, so a key adds to the end and Backspace takes the last. A selection of more than nothing (select-all) is
  // left as it is, so a paste, Backspace, Delete or a copy acts on what was selected.
  const toEnd = (field: HTMLInputElement) => {
    const end = field.value.length;
    if (field.selectionStart === field.selectionEnd && field.selectionEnd !== end) field.setSelectionRange(end, end);
  };
  // Chromium fires `selectionchange` at the input itself, which React's onSelect does not hear, so a caret a script or an assistive technology puts in
  // the middle would stay there: the input's own event takes it back to the end too.
  React.useEffect(() => {
    const field = input.current;
    if (!field) return undefined;
    const back = () => toEnd(field);
    field.addEventListener("selectionchange", back);
    return () => field.removeEventListener("selectionchange", back);
  }, []);
  // A pasted whole code replaces what is there, whatever was selected: it is written as the input's own value and announced as an input, so the field,
  // its form and the app hear one change, as they do for a key.
  const pasteCode = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const code = digitsOf(event.clipboardData.getData("text"), length);
    if (code.length !== length) return;
    event.preventDefault();
    const field = event.currentTarget;
    const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
    setValue?.call(field, code);
    field.dispatchEvent(new Event("input", { bubbles: true }));
    field.setSelectionRange(code.length, code.length);
  };
  return (
    <div
      className={join("basalt-otp", className)}
      data-full={digits.length === length ? "" : undefined}
      onPointerDown={(event) => {
        if (event.button !== 0 || !input.current || input.current.disabled || event.target === input.current) return;
        event.preventDefault();
        input.current.focus();
      }}
    >
      <BaseInput
        {...props}
        ref={useJoinedRef(ref, input)}
        className="basalt-otp-input"
        type="text"
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern={props.pattern ?? `\\d{${length}}`}
        maxLength={length}
        required={required ?? (inRequiredField || undefined)}
        value={digits}
        onValueChange={(text) => {
          const clean = digitsOf(text, length);
          if (value === undefined) setOwn(clean);
          onValueChange?.(clean);
          if (clean.length === length && clean !== digits) onComplete?.(clean);
        }}
        onPaste={(event) => { onPaste?.(event); if (!event.defaultPrevented) pasteCode(event); }}
        onSelect={(event) => { onSelect?.(event); toEnd(event.currentTarget); }}
        onFocus={(event) => { onFocus?.(event); setFocused(true); toEnd(event.currentTarget); }}
        onBlur={(event) => { onBlur?.(event); setFocused(false); }}
      />
      {Array.from({ length }, (_, index) => (
        <span
          key={index}
          className="basalt-otp-slot"
          aria-hidden="true"
          data-group-start={starts.has(index) ? "" : undefined}
          data-next={focused && index === next ? "" : undefined}
        >
          {digits[index] ?? ""}
        </span>
      ))}
    </div>
  );
}
