// Whether a number field's text is shaped as a number in its language, by Basalt's two rules over Base UI's reading (micro-details m3, F3). Plain
// functions with nothing run at import: the separators are read from `Intl.NumberFormat` on first use and kept per locale.
//
// Rule 2: at most one decimal separator. Rule 3: every group separator sits before the decimal separator and where the language's own formatter
// puts one for those digits, all of them or none, whichever of the language's equivalent separator characters was typed. So in English `1,250`
// is a number and `1,5`, `12,50`, `0,123`, `1,` and `1.234,5` are not; in German `1,5` and `1.250` are; in Indian English `1,00,000` is. Rule 1
// (every character in Base UI's alphabet, and its parser returns a number) is Base UI's own, learned by watching it.

interface Separators {
  decimal: string;
  group: string[];
  /** The size of the group nearest the decimal separator, and of every group before it. */
  primary: number;
  secondary: number;
}

let kept: Map<string, Separators> | undefined;

// Spaces of every width stand for one another, and so do the two apostrophes: a person types the one on their keyboard.
const SPACES = [" ", " ", " "];
const APOSTROPHES = ["'", "’"];

function separatorsOf(locale: string | readonly string[] | undefined): Separators {
  const key = Array.isArray(locale) ? locale.join(",") : String(locale ?? "");
  kept ??= new Map();
  const cached = kept.get(key);
  if (cached) return cached;
  const format = new Intl.NumberFormat(locale as string | string[] | undefined, { useGrouping: true, maximumFractionDigits: 1 });
  const parts = format.formatToParts(1234567890123.5);
  const decimal = parts.find((part) => part.type === "decimal")?.value ?? ".";
  const groupMark = parts.find((part) => part.type === "group")?.value;
  const sizes = parts.filter((part) => part.type === "integer").map((part) => part.value.length);
  const group = groupMark === undefined ? [] : SPACES.includes(groupMark) ? SPACES : APOSTROPHES.includes(groupMark) ? APOSTROPHES : [groupMark];
  const found: Separators = { decimal, group, primary: sizes.at(-1) ?? 3, secondary: sizes.length > 2 ? sizes.at(-2)! : (sizes.at(-1) ?? 3) };
  kept.set(key, found);
  return found;
}

/** Rules 2 and 3: the text (trimmed, not empty) has at most one decimal separator, and its group separators, if any, are all where they belong. */
export function numberShaped(text: string, locale?: string | readonly string[]): boolean {
  const { decimal, group, primary, secondary } = separatorsOf(locale);
  if (text.split(decimal).length > 2) return false;
  const at = text.indexOf(decimal);
  const whole = at === -1 ? text : text.slice(0, at);
  const fraction = at === -1 ? "" : text.slice(at + decimal.length);
  if (group.some((mark) => fraction.includes(mark))) return false;
  if (!group.some((mark) => whole.includes(mark))) return true;
  // The digits and their separators, without a sign or a symbol before them or after them.
  const core = whole.replace(/^[^\d]+/u, "").replace(/[^\d]+$/u, "");
  const chunks = core.split(new RegExp(group.map((mark) => mark.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|"), "u"));
  if (chunks.length < 2 || chunks.some((chunk) => !/^\d+$/u.test(chunk))) return false;
  const [first, ...rest] = chunks;
  const last = rest.pop()!;
  if (last.length !== primary || rest.some((chunk) => chunk.length !== secondary)) return false;
  return first!.length <= secondary && !first!.startsWith("0");
}
