import { useGlyphSlot } from "./control-icon";
import { glyphOf } from "./control-seat";
import { CheckGlyph } from "./glyphs/check";
import { PlusGlyph } from "./glyphs/plus";
import { IconDrawing } from "./icon";
import { useIcon } from "./icon-set";

export interface CheckSeatProps {
  /** Whether the chip or row is on: the check shows, else the plus. */
  on: boolean;
  /** The class of the plus and of the check, which the seat's stylesheet stacks and crossfades. */
  plusClass: string;
  checkClass: string;
}

/**
 * The glyphs of a chip's or a switch row's 16px seat (DECISIONS 468): the plus while off, the check while on, both always mounted and stacked, so turning one
 * on moves nothing and the stylesheet's 100ms crossfade is there whenever the morph is not (reduced motion, a glyph an icon set replaced, or before the engine
 * has loaded). Where the engine runs, plus and check are a drawn pair: the change morphs over `duration-slow` on `ease-out`, its frame drawn over the two
 * glyphs while they are out of sight, as the `done` seat's is. The engine is asked for at mount, since a chip's drawing is one that changes.
 */
export function CheckSeat({ on, plusClass, checkClass }: CheckSeatProps) {
  // Each glyph is looked up once in the icon set; the drawings below take them as they are.
  const plus = useIcon(PlusGlyph);
  const check = useIcon(CheckGlyph);
  const [Morph, from] = useGlyphSlot({ icon: on ? check : plus, selected: false }, Boolean(glyphOf(plus) && glyphOf(check)));
  return (
    <>
      <IconDrawing icon={plus} className={plusClass} />
      <IconDrawing icon={check} className={checkClass} />
      {Morph ? <Morph overlay icon={on ? check : plus} size={16} from={from} /> : null}
    </>
  );
}
