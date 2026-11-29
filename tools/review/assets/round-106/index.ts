// Written by tools/review/round106-before.mjs: the prototype's own pictures for round 106's "before" states, each with the CSS width it was taken at
// and whether it is a whole window (`full`) or a part of one.
import p_setting_1440_dark from "./setting-1440-dark.jpg";
import p_setting_1440_light from "./setting-1440-light.jpg";
import p_setting_390_dark from "./setting-390-dark.jpg";
import p_setting_390_light from "./setting-390-light.jpg";
import p_corrected_1440_dark from "./corrected-1440-dark.jpg";
import p_corrected_1440_light from "./corrected-1440-light.jpg";
import p_corrected_390_dark from "./corrected-390-dark.jpg";
import p_corrected_390_light from "./corrected-390-light.jpg";
import p_hue_from_neutral_1440_dark from "./hue-from-neutral-1440-dark.jpg";
import p_hue_from_neutral_1440_light from "./hue-from-neutral-1440-light.jpg";
import p_thread_pine_1440_dark from "./thread-pine-1440-dark.jpg";
import p_thread_pine_1440_light from "./thread-pine-1440-light.jpg";
import p_thread_cobalt_1440_dark from "./thread-cobalt-1440-dark.jpg";
import p_thread_cobalt_1440_light from "./thread-cobalt-1440-light.jpg";
import p_thread_stone_1440_dark from "./thread-stone-1440-dark.jpg";
import p_thread_stone_1440_light from "./thread-stone-1440-light.jpg";

export const PICTURES: Record<string, { src: string; width: number; full: boolean }> = {
  "setting-1440-dark": { src: p_setting_1440_dark, width: 392, full: false },
  "setting-1440-light": { src: p_setting_1440_light, width: 392, full: false },
  "setting-390-dark": { src: p_setting_390_dark, width: 390, full: false },
  "setting-390-light": { src: p_setting_390_light, width: 390, full: false },
  "corrected-1440-dark": { src: p_corrected_1440_dark, width: 392, full: false },
  "corrected-1440-light": { src: p_corrected_1440_light, width: 392, full: false },
  "corrected-390-dark": { src: p_corrected_390_dark, width: 390, full: false },
  "corrected-390-light": { src: p_corrected_390_light, width: 390, full: false },
  "hue-from-neutral-1440-dark": { src: p_hue_from_neutral_1440_dark, width: 392, full: false },
  "hue-from-neutral-1440-light": { src: p_hue_from_neutral_1440_light, width: 392, full: false },
  "thread-pine-1440-dark": { src: p_thread_pine_1440_dark, width: 750, full: false },
  "thread-pine-1440-light": { src: p_thread_pine_1440_light, width: 750, full: false },
  "thread-cobalt-1440-dark": { src: p_thread_cobalt_1440_dark, width: 750, full: false },
  "thread-cobalt-1440-light": { src: p_thread_cobalt_1440_light, width: 750, full: false },
  "thread-stone-1440-dark": { src: p_thread_stone_1440_dark, width: 750, full: false },
  "thread-stone-1440-light": { src: p_thread_stone_1440_light, width: 750, full: false },
};
