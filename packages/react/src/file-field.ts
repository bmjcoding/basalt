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
 * Not exported from the package. A file input's value in a Basalt `Form`: Base UI's `Input` hands the field the input's `value`, which for a file input
 * is one path string ("C:\fakepath\a.pdf", the first file only). Around the input, the field is handed the files instead, `File[]` (`[]` when none):
 * its registration reads them (`onFormSubmit`, a submit's validation), and its validation's `change` and `commit` are given them in place of the path
 * that Base UI's control passes on change, blur and Enter, so a Field's `validate` gets the files in every validation mode, and on the revalidation
 * that follows a refused submit. Native FormData, which sends the files, is unchanged. Outside a `Field` there is no registration, and nothing changes.
 * - The registration function is stable across the field's own renders: Base UI unregisters a control when it changes, which cancels a pending
 *   (debounced or async) validation.
 * - Dirty stays main's: the control compares the input's own string with the field's initial value, so the control is shown the string the input held
 *   when it was registered, not the `[]` Base UI takes from the files, and a pick then Clear is not dirty.
 */
export function FileFormValue({ input, children }: { input: React.RefObject<HTMLInputElement | null>; children: React.ReactNode }): React.ReactElement {
  const root = useFieldRootContext();
  const register = root.registerFieldControl;
  const validation = root.validation;
  const initialText = React.useRef<string | null>(null);
  const registerFiles = React.useCallback((source: symbol, registration: FieldRegistration) => {
    if (registration && initialText.current === null) initialText.current = input.current?.value ?? "";
    register(source, registration && { ...registration, getValue: () => Array.from(input.current?.files ?? []) });
  }, [register, input]);
  const filesValidation = React.useMemo(() => {
    const files = () => Array.from(input.current?.files ?? []);
    return {
      ...validation,
      // A canceled change (a control replaced) keeps Base UI's own call, value and all.
      change: (given: unknown, cancelPending?: boolean) => (cancelPending ? validation.change(given, cancelPending) : validation.change(files())),
      commit: () => validation.commit(files()),
    };
  }, [validation, input]);
  const value = React.useMemo(() => ({
    ...root,
    registerFieldControl: registerFiles,
    validation: filesValidation,
    validityData: { ...root.validityData, initialValue: initialText.current ?? root.validityData.initialValue },
  }), [root, registerFiles, filesValidation]);
  return React.createElement(FieldRootContext.Provider, { value }, children);
}
