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
