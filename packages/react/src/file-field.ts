import { FieldRootContext, useFieldRootContext } from "@base-ui/react/internals/field-root-context";
import * as React from "react";

/**
 * What FileInput and FileDrop share (blocks H3: the builder lifts the box's disabled watching here). Not exported from the package; loading it does nothing.
 */

/**
 * Whether the input is disabled now, whatever made it so: its own prop, a disabled `Field` or `Fieldset`, a native fieldset. The box's look and the parts
 * that follow it (FileInput's Clear, the file rows' actions) read it.
 */
export function useInputOff(input: React.RefObject<HTMLInputElement | null>): boolean {
  const [off, setOff] = React.useState(false);
  React.useLayoutEffect(() => {
    const element = input.current;
    if (!element) return undefined;
    const read = () => setOff(element.matches(":disabled"));
    read();
    const watch = new MutationObserver(read);
    watch.observe(element, { attributes: true, attributeFilter: ["disabled", "data-disabled"] });
    for (let set = element.closest("fieldset"); set; set = set.parentElement?.closest("fieldset") ?? null) watch.observe(set, { attributes: true, attributeFilter: ["disabled"] });
    return () => watch.disconnect();
  }, [input]);
  return off;
}

/** A drag that carries files (a text or link drag carries none). */
export const carriesFiles = (event: { dataTransfer: DataTransfer | null }) => Array.from(event.dataTransfer?.types ?? []).includes("Files");

type FieldRoot = ReturnType<typeof useFieldRootContext>;
type FieldRegistration = Parameters<FieldRoot["registerFieldControl"]>[1];

/**
 * Not exported from the package. A file input's value in a Basalt `Form`: Base UI's `Input` registers its control with the field by the input's `value`,
 * which for a file input is one path string ("C:\fakepath\a.pdf", the first file only). Around the input, the field's registration takes a reader of
 * the files instead, the way Base UI's own controls hand the field their value, so `onFormSubmit` and a Field's `validate` get `File[]` (`[]` when none),
 * the files native FormData sends. Outside a `Field` there is no registration, and nothing changes.
 */
export function FileFormValue({ input, children }: { input: React.RefObject<HTMLInputElement | null>; children: React.ReactNode }) {
  const root = useFieldRootContext();
  const register = root.registerFieldControl;
  const registerFiles = React.useCallback(
    (source: symbol, registration: FieldRegistration) => register(source, registration && { ...registration, getValue: () => Array.from(input.current?.files ?? []) }),
    [register, input],
  );
  const value = React.useMemo(() => ({ ...root, registerFieldControl: registerFiles }), [root, registerFiles]);
  return React.createElement(FieldRootContext.Provider, { value }, children);
}
