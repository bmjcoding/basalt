// The derivation's examples (cimip-gaps-3 T10, DECISIONS 422, section 11): test and review fixtures only, never exported, like Beryl and Ochre. Each is
// an input to derivePalette; the tokens build derives each and throws if one fails, the proof and the review round draw them. `refused` is the check's
// refused case: a pale underline pinned with correction off, which must fail and must not be moved.
export const haze = { id: "haze", ground: { hue: 245, strength: 50 } };
export const strong = { id: "strong-blue", ground: { hue: 245, strength: 100 } };
export const hazeAccent = { id: "haze-accent", ground: { hue: 245, strength: 50 }, accent: 255 };
export const warm = { id: "warm", ground: { hue: 60, strength: 60 } };
export const refused = { id: "refused", ground: { hue: 245, strength: 50 }, accent: 205, pin: { link: { underline: { light: "#dbeafe", dark: "#1e3a5f" } } }, correct: false };
/** The examples that must pass. */
export default [haze, strong, hazeAccent, warm];
