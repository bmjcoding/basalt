import { Field as BaseField } from "@base-ui/react/field";
import * as React from "react";

import type { ControlSize } from "./button";
import { useInRequiredField } from "./field-group";
import { ChevronDownGlyph } from "./glyphs/chevron-down";
import { Icon } from "./icon";
import { useControlSize, usePopupLevel } from "./layers";
import { join } from "./utils";
import { useJoinedRef } from "./wait";

export interface NativeSelectProps extends Omit<React.ComponentPropsWithRef<"select">, "className" | "size" | "multiple"> {
  className?: string;
  /** Control height: 24 to 40px; md (32px) is the app default, as an `Input`'s. */
  controlSize?: ControlSize;
  /** Called with the chosen option's value. */
  onValueChange?: (value: string) => void;
  /** `option` and `optgroup` elements. */
  children: React.ReactNode;
}

/**
 * A real `select` dressed as a field (DECISIONS 492, 497, 498): an `Input`'s fill, edge, radius, height and states, the core chevron at 16 in secondary
 * ink at the end. Its keys, typeahead, form value and touch behaviour are the browser's. Form B: where the browser draws a styled list
 * (`appearance: base-select`, Chromium 135 and later) and the pointer is fine, the open list is Basalt's popup (opener plus one, the rim, `radius-lg`,
 * `shadow-overlay`; rows `size-menu-row` tall in secondary ink, the lit row on the level's plate at radius 8 and in primary ink; the core check in a
 * 16 seat at each row's start; a group's label tertiary at `text-xs` 500, set where the options' words start). Elsewhere the system's own list opens,
 * and on a phone its picker. For a list Basalt draws everywhere (search, a description per option), use `Select`.
 */
export function NativeSelect({ controlSize: ownSize, className, id, name, value, defaultValue, disabled, required, onChange, onValueChange, onKeyDown, onPointerDown, ref, children, ...props }: NativeSelectProps) {
  const controlSize = useControlSize(ownSize);
  const level = usePopupLevel();
  const inRequiredField = useInRequiredField();
  const own = React.useRef<HTMLSelectElement | null>(null);
  // Which of the pointer and the keys moved last: the lit row is that one's, so one row is lit at a time (the styled list only).
  const moved = (by: "key" | "pointer") => {
    if (own.current && own.current.getAttribute("data-input") !== by) own.current.setAttribute("data-input", by);
  };
  React.useEffect(() => {
    const select = own.current;
    if (!select) return undefined;
    const pointer = () => moved("pointer");
    // The open list is in the select's own tree: a pointer moving over it reaches the select.
    select.addEventListener("pointermove", pointer, { passive: true });
    return () => select.removeEventListener("pointermove", pointer);
  }, []);
  return (
    <span className={join("basalt-native-select-box", className)}>
      <BaseField.Control
        id={id}
        name={name}
        value={value as string | undefined}
        defaultValue={defaultValue as string | undefined}
        disabled={disabled}
        required={required ?? (inRequiredField || undefined)}
        className="basalt-input basalt-native-select"
        render={
          <select
            {...props}
            ref={useJoinedRef(ref, own)}
            data-size={controlSize}
            data-picker-level={level}
            onChange={(event) => {
              onChange?.(event);
              onValueChange?.(event.currentTarget.value);
            }}
            onKeyDown={(event) => {
              onKeyDown?.(event);
              moved("key");
            }}
            onPointerDown={(event) => {
              onPointerDown?.(event);
              moved("pointer");
            }}
          >
            {children}
          </select>
        }
      />
      <Icon icon={ChevronDownGlyph} size={16} className="basalt-native-select-glyph" />
    </span>
  );
}
