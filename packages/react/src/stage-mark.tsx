import type { StageState } from "./run-format";
import { StageFaces } from "./stage-faces";

// ---- Stages and runs (DECISIONS 316; idle, cimip-gaps-3 T1): the nine states and their mark (warning, cimip-gaps-3 T2) ----
// One mark a state at 16, 20 or 24, aria-hidden, in a seat that never changes size; the state's word carries the state (where it is drawn and where it
// is only said is foundations' table in "Stages and runs"). Queued is Phosphor Bold Circle in secondary ink, breathing by opacity from opacity-queued
// to 1 on duration-loop-fade (the one loop a state that is not running has; still under reduced motion, the hold, forced colours and print). Idle (not
// started) is Phosphor Bold CircleDashed in tertiary and never animates, in any mode: its dashed shape is what parts it from queued once motion stops. Running
// and retrying are the ring. Passed is the outline CheckCircle in secondary, failed the outline XCircle in danger, skipped MinusCircle and canceled
// Prohibit in tertiary. No filled disc anywhere. A change of state crossfades in the one seat: the old mark fades out as the new fades in, over
// duration-fast on ease-out, kept under reduced motion (opacity only) and landing at once under the hold. The faces are drawn by `StageFaces`, a part
// inside the package: a stage always passes to the outline check, and the one exception is a trace's passed step, whose seat holds its kind glyph instead
// (foundations, "The trace"; the agent-trace council). `StageMarkProps` takes no passed face, so no stage can swap its check.

export interface StageMarkProps {
  state: StageState;
  /** The seat, by the status seat's rule: 16 beside 12 to 16px text (the default), 20 beside 18 to 24px, 24 beside 30px and up. */
  size?: 16 | 20 | 24;
  className?: string;
}

/**
 * A stage's status mark (DECISIONS 316, 1.2). Always `aria-hidden`: the stage's word says the state, drawn or visually hidden by where it sits.
 * In forced colours it is `currentColor` and names no system colour, so it follows the row it is in.
 */
export function StageMark({ state, size = 16, className }: StageMarkProps) {
  return <StageFaces state={state} size={size} className={className} />;
}
