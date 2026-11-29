import { CheckCircleIcon } from "@phosphor-icons/react/dist/csr/CheckCircle";
import { CircleIcon } from "@phosphor-icons/react/dist/csr/Circle";
import { CircleDashedIcon } from "@phosphor-icons/react/dist/csr/CircleDashed";
import { MinusCircleIcon } from "@phosphor-icons/react/dist/csr/MinusCircle";
import { ProhibitIcon } from "@phosphor-icons/react/dist/csr/Prohibit";
import { WarningIcon } from "@phosphor-icons/react/dist/csr/Warning";
import { XCircleIcon } from "@phosphor-icons/react/dist/csr/XCircle";
import * as React from "react";

import { Icon } from "./icon";
import { useLoops } from "./loops";
import { Spinner, useSharedClock } from "./spinner";
import type { StageState } from "./run-format";
import type { IconComponent } from "./types";
import { join } from "./utils";

// ---- The mark's faces (moved out of stage-mark.tsx for the agent trace, engineering: no pixel of StageMark changes) ----
// One seat, every face stacked in it, a change of state crossfading the old face out as the new one fades in (see stage-mark.tsx). `StageMark` draws
// it with the outline check for passed, always. A trace's step seat draws it with `passed`, the step's kind glyph, so the ring fades straight to the
// kind and no check is ever drawn between them (the agent-trace decision, section 5). Not exported from the package: a public passed face would let any
// stage swap its check, which the foundations amendment does not allow.

/** Running and retrying are one mark (the ring): a change between them is not a change of mark. */
const markOf = (state: StageState) => (state === "retrying" ? "running" : state);

/** The queued breath, on the shared clock: every queued mark on a page breathes in step with every other loop on duration-loop-fade. */
function Breath({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLSpanElement>(null);
  useSharedClock(ref);
  return <span ref={ref} className="basalt-run-mark-breath">{children}</span>;
}

function Glyph({ state, size, passed }: { state: StageState; size: 16 | 20 | 24; passed?: IconComponent }) {
  switch (state) {
    case "idle": return <Icon icon={CircleDashedIcon} slot="status-idle" size={size} />;
    case "queued": return <Breath><Icon icon={CircleIcon} slot="status-pending" size={size} /></Breath>;
    case "running":
    case "retrying": return <Spinner size={size} />;
    // A trace's passed step draws its kind (the glyph looks itself up, as `TraceKindRead` does through the file slot); everything else the check.
    case "success": return passed ? <Icon icon={passed} size={size} /> : <Icon icon={CheckCircleIcon} slot="status-success" size={size} />;
    case "failed": return <Icon icon={XCircleIcon} slot="status-danger" size={size} />;
    case "skipped": return <Icon icon={MinusCircleIcon} slot="status-skipped" size={size} />;
    case "canceled": return <Icon icon={ProhibitIcon} slot="status-canceled" size={size} />;
    // An ending with a warning (cimip-gaps-3 T2): the outline triangle in status-warning.
    case "warning": return <Icon icon={WarningIcon} slot="status-warning" size={size} />;
  }
}

/** A face in the seat. `settled` once its entry has run (or it arrived under the hold), so a release never plays an entry again. */
interface Face { key: number; state: StageState; leaving?: boolean; settled?: boolean }

export interface StageFacesProps {
  state: StageState;
  size?: 16 | 20 | 24;
  /** Inside the package only: the face passed shows instead of the outline check (a trace's kind glyph). */
  passed?: IconComponent;
  className?: string;
}

/** The status mark's seat and its crossfading faces. `StageMark` is this with no `passed`. */
export function StageFaces({ state, size = 16, passed, className }: StageFacesProps) {
  const { held } = useLoops();
  const [faces, setFaces] = React.useState<Face[]>(() => [{ key: 0, state }]);
  const current = faces[faces.length - 1]!;
  // The hold lands every change at once: a face still leaving when it arrives goes now.
  if (held && (faces.length > 1 || (current.key > 0 && !current.settled))) setFaces([{ ...current, settled: true }]);
  else if (current.state !== state) {
    // Drawn from the previous render's faces, before paint: the old mark stays in the seat and fades as the new one arrives.
    if (markOf(current.state) === markOf(state)) setFaces([...faces.slice(0, -1), { ...current, state }]);
    else if (held) setFaces([{ key: current.key + 1, state, settled: true }]);
    else setFaces([{ ...current, leaving: true }, { key: current.key + 1, state }]);
  }
  const settle = (key: number) => setFaces((all) => all.map((f) => (f.key === key && !f.leaving ? { ...f, settled: true } : f)));
  const drop = (key: number) => setFaces((all) => (all.some((f) => f.key === key && f.leaving) ? all.filter((f) => f.key !== key) : all));
  return (
    <span className={join("basalt-run-mark", className)} data-state={state} data-size={size} aria-hidden="true">
      {faces.map((face) => (
        <span
          key={face.key}
          className="basalt-run-mark-face"
          data-state={face.state}
          data-kind={face.state === "success" && passed ? "" : undefined}
          data-leaving={face.leaving ? "" : undefined}
          data-entering={face.key > 0 && !face.leaving && !face.settled ? "" : undefined}
          // It leaves when its fade ends. The hold arriving part-way takes it at once (above).
          onAnimationEnd={(event) => { if (event.target !== event.currentTarget) return; if (face.leaving) drop(face.key); else settle(face.key); }}
        >
          <Glyph state={face.state} size={size} passed={passed} />
        </span>
      ))}
    </span>
  );
}
