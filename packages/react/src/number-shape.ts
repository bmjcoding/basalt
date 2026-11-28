// Whether a number field's text is shaped as a number in its language, by Basalt's two rules over Base UI's reading (micro-details m3, F3). Plain
// functions with nothing run at import: the separators are read from `Intl.NumberFormat` on first use and kept per locale.
//
// Rule 2: at most one decimal separator. Rule 3: every group separator sits before the decimal separator and where the language's own formatter
// puts one for those digits, all of them or none, whichever of the language's equivalent separator characters was typed. So in English `1,250`
// is a number and `1,5`, `12,50`, `0,123`, `1,`, `1,250,` and `1.234,5` are not; in German `1,5` and `1.250` are; in Indian English `1,00,000` is.
// Rule 1 (every character in Base UI's alphabet, and its parser returns a number) is Base UI's own, learned by watching it.
//
// The rules count every separator Base UI's parser accepts, not only the language's own: its parser reads a fullwidth full stop (．) and the Arabic
// decimal separator (٫) as a decimal point in every language, a fullwidth comma (，) and the Arabic thousands separator (٬) as a group, and, where the
// language groups with a space, any space at all; a full stop that is neither the language's decimal point nor its group separator is a decimal point
// too, and a comma that is neither is never read past. Left uncounted, `1，5` would be read as 15, `12．.3` as 12.3, and a French `1,5.3` as 15.3.

interface Separators {
  decimals: string[];
  /** Characters Base UI's alphabet lets by that its parser would read as neither (a comma where the language uses neither for numbers). */
  stray: string[];
  groups: string[];
  /** The size of the group nearest the decimal separator, and of every group before it. */
  primary: number;
  secondary: number;
}

let kept: Map<string, Separators> | undefined;

const SPACE = /\p{Zs}/u;
const APOSTROPHES = ["'", "’"];
// Base UI's parser takes these in every language: decimal points, then group separators.
const ANY_DECIMAL = ["．", "٫"];
const ANY_GROUP = ["，", "٬"];

function separatorsOf(locale: string | readonly string[] | undefined): Separators {
  const key = Array.isArray(locale) ? locale.join(",") : String(locale ?? "");
  kept ??= new Map();
  const cached = kept.get(key);
  if (cached) return cached;
  const format = new Intl.NumberFormat(locale as string | string[] | undefined, { useGrouping: true, maximumFractionDigits: 1 });
  const parts = format.formatToParts(1234567890123.5);
  const decimal = parts.find((part) => part.type === "decimal")?.value ?? ".";
  const group = parts.find((part) => part.type === "group")?.value;
  const sizes = parts.filter((part) => part.type === "integer").map((part) => part.value.length);
  const groups = [...ANY_GROUP, ...(group === undefined ? [] : APOSTROPHES.includes(group) ? APOSTROPHES : [group])];
  // Base UI's parser reads a full stop left over after the language's own separators as the decimal point, and stops at a comma it did not remove.
  const dot = decimal !== "." && group !== "." ? ["."] : [];
  const found: Separators = {
    decimals: [decimal, ...ANY_DECIMAL, ...dot],
    stray: decimal !== "," && group !== "," ? [","] : [],
    // A space group stands for every space (`SPACE` is tested below); the others are listed.
    groups: group !== undefined && SPACE.test(group) ? [...groups, " "] : groups,
    primary: sizes.at(-1) ?? 3,
    secondary: sizes.length > 2 ? sizes.at(-2)! : (sizes.at(-1) ?? 3),
  };
  kept.set(key, found);
  return found;
}

/** Rules 2 and 3: the text (trimmed, not empty) has at most one decimal separator, and its group separators, if any, are all where they belong. */
export function numberShaped(text: string, locale?: string | readonly string[]): boolean {
  const { decimals, stray, groups, primary, secondary } = separatorsOf(locale);
  if (stray.some((char) => text.includes(char))) return false;
  const spaced = groups.includes(" ");
  // One character a separator: a decimal point is "d", a group separator "g", any other character itself.
  const marks = Array.from(text, (char) => (decimals.includes(char) ? "d" : groups.includes(char) || (spaced && SPACE.test(char)) ? "g" : /\p{Nd}/u.test(char) ? "0" : "x"));
  if (marks.filter((mark) => mark === "d").length > 1) return false;
  const at = marks.indexOf("d");
  const whole = at === -1 ? marks : marks.slice(0, at);
  const fraction = at === -1 ? [] : marks.slice(at + 1);
  if (fraction.includes("g")) return false;
  if (!whole.includes("g")) return true;
  // The digits and their separators, without a sign or a symbol before them or after them; a separator at either end is a group left empty.
  let start = 0;
  let end = whole.length;
  while (start < end && whole[start] === "x") start++;
  while (end > start && whole[end - 1] === "x") end--;
  const chunks = whole.slice(start, end).join("").split("g");
  if (chunks.length < 2 || chunks.some((chunk) => !/^0+$/u.test(chunk))) return false;
  const [first, ...rest] = chunks;
  const last = rest.pop()!;
  if (last.length !== primary || rest.some((chunk) => chunk.length !== secondary)) return false;
  // A leading zero is never grouped: `0,123` is not a number in English.
  const leading = Array.from(text)[start];
  return first!.length <= secondary && !/^[0٠۰０]$/u.test(leading ?? "");
}
