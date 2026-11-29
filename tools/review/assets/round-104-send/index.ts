// Round 104's Send "before" (Build C): this PR's own composer at 88869230, before Send became an icon (the word, md 32, chips beside it under Mod+Enter),
// taken from that head's round-104 "states" shot at 2x. Each with the CSS width it was drawn at.
import p_1440_dark from "./send-before-1440-dark.jpg";
import p_1440_light from "./send-before-1440-light.jpg";
import p_390_dark from "./send-before-390-dark.jpg";
import p_390_light from "./send-before-390-light.jpg";

export const SEND_BEFORE: Record<string, { src: string; width: number }> = {
  "1440-dark": { src: p_1440_dark, width: 1440 },
  "1440-light": { src: p_1440_light, width: 1440 },
  "390-dark": { src: p_390_dark, width: 390 },
  "390-light": { src: p_390_light, width: 390 },
};
