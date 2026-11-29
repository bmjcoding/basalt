// Written by tools/review/round102-before.mjs: the prototype's own pictures for round 102's "before" states, each with the CSS width it was taken at
// and whether it is a whole window (`full`) or a part of one.
import p_thread_1440_dark from "./thread-1440-dark.jpg";
import p_thread_1440_light from "./thread-1440-light.jpg";
import p_thread_390_dark from "./thread-390-dark.jpg";
import p_thread_390_light from "./thread-390-light.jpg";
import p_thread_top_1440_dark from "./thread-top-1440-dark.jpg";
import p_thread_top_1440_light from "./thread-top-1440-light.jpg";
import p_thread_top_390_dark from "./thread-top-390-dark.jpg";
import p_thread_top_390_light from "./thread-top-390-light.jpg";
import p_rtl_1440_dark from "./rtl-1440-dark.jpg";
import p_rtl_1440_light from "./rtl-1440-light.jpg";
import p_touch_actions_390_dark from "./touch-actions-390-dark.jpg";
import p_touch_actions_390_light from "./touch-actions-390-light.jpg";
import p_short_joined_390_dark from "./short-joined-390-dark.jpg";
import p_short_joined_390_light from "./short-joined-390-light.jpg";
import p_short_joined_sm_390_dark from "./short-joined-sm-390-dark.jpg";
import p_short_joined_sm_390_light from "./short-joined-sm-390-light.jpg";
import p_tall_middle_1440_dark from "./tall-middle-1440-dark.jpg";
import p_tall_middle_1440_light from "./tall-middle-1440-light.jpg";
import p_pane_360_1440_dark from "./pane-360-1440-dark.jpg";
import p_pane_360_1440_light from "./pane-360-1440-light.jpg";
import p_portrait_390_dark from "./portrait-390-dark.jpg";
import p_portrait_390_light from "./portrait-390-light.jpg";
import p_note_1440_dark from "./note-1440-dark.jpg";
import p_note_1440_light from "./note-1440-light.jpg";
import p_note_390_dark from "./note-390-dark.jpg";
import p_note_390_light from "./note-390-light.jpg";
import p_failed_1440_dark from "./failed-1440-dark.jpg";
import p_failed_1440_light from "./failed-1440-light.jpg";
import p_failed_390_dark from "./failed-390-dark.jpg";
import p_failed_390_light from "./failed-390-light.jpg";
import p_failed_tooltip_1440_dark from "./failed-tooltip-1440-dark.jpg";
import p_failed_tooltip_1440_light from "./failed-tooltip-1440-light.jpg";
import p_failed_tooltip_390_dark from "./failed-tooltip-390-dark.jpg";
import p_failed_tooltip_390_light from "./failed-tooltip-390-light.jpg";
import p_failed_popover_1440_dark from "./failed-popover-1440-dark.jpg";
import p_failed_popover_1440_light from "./failed-popover-1440-light.jpg";
import p_failed_popover_390_dark from "./failed-popover-390-dark.jpg";
import p_failed_popover_390_light from "./failed-popover-390-light.jpg";
import p_jump_1440_dark from "./jump-1440-dark.jpg";
import p_jump_1440_light from "./jump-1440-light.jpg";
import p_jump_390_dark from "./jump-390-dark.jpg";
import p_jump_390_light from "./jump-390-light.jpg";
import p_card_sm_1440_dark from "./card-sm-1440-dark.jpg";
import p_card_sm_1440_light from "./card-sm-1440-light.jpg";
import p_card_sm_390_dark from "./card-sm-390-dark.jpg";
import p_card_sm_390_light from "./card-sm-390-light.jpg";

export const PICTURES: Record<string, { src: string; width: number; full: boolean }> = {
  "thread-1440-dark": { src: p_thread_1440_dark, width: 1440, full: true },
  "thread-1440-light": { src: p_thread_1440_light, width: 1440, full: true },
  "thread-390-dark": { src: p_thread_390_dark, width: 390, full: true },
  "thread-390-light": { src: p_thread_390_light, width: 390, full: true },
  "thread-top-1440-dark": { src: p_thread_top_1440_dark, width: 1440, full: true },
  "thread-top-1440-light": { src: p_thread_top_1440_light, width: 1440, full: true },
  "thread-top-390-dark": { src: p_thread_top_390_dark, width: 390, full: true },
  "thread-top-390-light": { src: p_thread_top_390_light, width: 390, full: true },
  "rtl-1440-dark": { src: p_rtl_1440_dark, width: 1440, full: true },
  "rtl-1440-light": { src: p_rtl_1440_light, width: 1440, full: true },
  "touch-actions-390-dark": { src: p_touch_actions_390_dark, width: 390, full: true },
  "touch-actions-390-light": { src: p_touch_actions_390_light, width: 390, full: true },
  "short-joined-390-dark": { src: p_short_joined_390_dark, width: 388, full: false },
  "short-joined-390-light": { src: p_short_joined_390_light, width: 388, full: false },
  "short-joined-sm-390-dark": { src: p_short_joined_sm_390_dark, width: 390, full: false },
  "short-joined-sm-390-light": { src: p_short_joined_sm_390_light, width: 390, full: false },
  "tall-middle-1440-dark": { src: p_tall_middle_1440_dark, width: 750, full: false },
  "tall-middle-1440-light": { src: p_tall_middle_1440_light, width: 750, full: false },
  "pane-360-1440-dark": { src: p_pane_360_1440_dark, width: 390, full: false },
  "pane-360-1440-light": { src: p_pane_360_1440_light, width: 390, full: false },
  "portrait-390-dark": { src: p_portrait_390_dark, width: 388, full: false },
  "portrait-390-light": { src: p_portrait_390_light, width: 388, full: false },
  "note-1440-dark": { src: p_note_1440_dark, width: 710, full: false },
  "note-1440-light": { src: p_note_1440_light, width: 710, full: false },
  "note-390-dark": { src: p_note_390_dark, width: 356, full: false },
  "note-390-light": { src: p_note_390_light, width: 356, full: false },
  "failed-1440-dark": { src: p_failed_1440_dark, width: 710, full: false },
  "failed-1440-light": { src: p_failed_1440_light, width: 710, full: false },
  "failed-390-dark": { src: p_failed_390_dark, width: 356, full: false },
  "failed-390-light": { src: p_failed_390_light, width: 356, full: false },
  "failed-tooltip-1440-dark": { src: p_failed_tooltip_1440_dark, width: 710, full: false },
  "failed-tooltip-1440-light": { src: p_failed_tooltip_1440_light, width: 710, full: false },
  "failed-tooltip-390-dark": { src: p_failed_tooltip_390_dark, width: 356, full: false },
  "failed-tooltip-390-light": { src: p_failed_tooltip_390_light, width: 356, full: false },
  "failed-popover-1440-dark": { src: p_failed_popover_1440_dark, width: 710, full: false },
  "failed-popover-1440-light": { src: p_failed_popover_1440_light, width: 710, full: false },
  "failed-popover-390-dark": { src: p_failed_popover_390_dark, width: 356, full: false },
  "failed-popover-390-light": { src: p_failed_popover_390_light, width: 356, full: false },
  "jump-1440-dark": { src: p_jump_1440_dark, width: 750, full: false },
  "jump-1440-light": { src: p_jump_1440_light, width: 750, full: false },
  "jump-390-dark": { src: p_jump_390_dark, width: 388, full: false },
  "jump-390-light": { src: p_jump_390_light, width: 388, full: false },
  "card-sm-1440-dark": { src: p_card_sm_1440_dark, width: 392, full: false },
  "card-sm-1440-light": { src: p_card_sm_1440_light, width: 392, full: false },
  "card-sm-390-dark": { src: p_card_sm_390_dark, width: 390, full: false },
  "card-sm-390-light": { src: p_card_sm_390_light, width: 390, full: false },
};
