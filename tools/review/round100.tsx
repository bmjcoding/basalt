// Round 100: blocks H1, the calendar and the date field, with blocks 16, 17 and 18 built on them (the council's decision, final with its revisions after
// final positions: Fable decided, two drafts, Astra checked). Built by Opus; the implementation has not been reviewed; the tests are written and not run
// (DECISIONS 359). Every picture of the decision's section 7: the owner's (the three blocks at 1440, 390 and 320; the popover; the sheet; the folded
// calendar; typed entry; the chosen look beside the inverse fill that was turned down) and the pixel review's (768 and 1023, a card about 600 wide, the
// sheet at 600 and 700 and on a phone on its side, the day list at a 280 window, hover beside chosen, the Today key, forced colours, more contrast,
// right to left, a Monday start, WCAG 1.4.12 spacing and a coarse pointer at 1024). Synthetic data only.

import * as React from "react";

import { BerthCalendar } from "../../blocks/berth-calendar/berth-calendar";
import { TODAY as BERTH_TODAY } from "../../blocks/berth-calendar/fixture";
import { BookARepair } from "../../blocks/book-a-repair/book-a-repair";
import { ReserveSeed } from "../../blocks/reserve-seed/reserve-seed";
import { Calendar, Card, CardContent, Columns, ColumnsItem, DateField, Field } from "../../packages/react/src/index";
import type { CalendarDay, CivilDate } from "../../packages/react/src/index";
import type { Round } from "./rounds";

const label: React.CSSProperties = { margin: "0 0 var(--basalt-space-2)", fontSize: "var(--basalt-text-xs-size)", lineHeight: "var(--basalt-text-xs-line-height)", color: "var(--basalt-text-secondary)" };
const NOT_REVIEWED = "Decided by the council (blocks H1: two drafts, Astra checked, Fable decided, then revised after the three final positions); the implementation has not been reviewed. The tests are written and not run (DECISIONS 359).";
const DECIDER_ONLY = "Drawn by neither draft and seen by no seat before these pictures (the decision's \"What I added that no seat has seen\").";

/** A page as a phone or a desktop has it: the gutter, then the content (the shots are taken edge to edge). */
function Page({ children, width }: { children: React.ReactNode; width?: number }) {
  return <div style={{ padding: "var(--basalt-space-4)", maxWidth: width, boxSizing: "content-box" }}>{children}</div>;
}

/** Runs once after mount, when the popup's lazy module has had a moment to load. */
function useAfterMount(run: (() => void) | null, delay = 120) {
  React.useEffect(() => {
    if (!run) return undefined;
    const timer = window.setTimeout(run, delay);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once
  }, []);
}

const press = (selector: string) => document.querySelector<HTMLElement>(selector)?.click();
/** Moves focus as the keys do: a key on the focused day, which the grid answers (the day line then reads the keyboard's day). */
function key(name: string, times = 1) {
  for (let at = 0; at < times; at++) {
    const focused = document.activeElement;
    focused?.dispatchEvent(new KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true }));
  }
}
/** Types into a box as a person does: the text, then the box is left. */
function typeInto(input: HTMLInputElement | null, text: string, leave = true) {
  if (!input) return;
  Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(input, text);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  if (leave) input.dispatchEvent(new FocusEvent("focusout", { bubbles: true }));
}

// ---- The blocks ----

function Blocks() {
  return (
    <Page>
      <Columns>
        <ColumnsItem span={4}><BerthCalendar /></ColumnsItem>
        <ColumnsItem span={4}><BookARepair /></ColumnsItem>
        <ColumnsItem span={4}><ReserveSeed /></ColumnsItem>
      </Columns>
    </Page>
  );
}

/** The gallery with a day typed into block 17's field: Friday 4 December 2026, which has two times taken (fix pass 6, the equal-width chips). */
function BlocksOnADay() {
  useAfterMount(() => typeInto(document.querySelector<HTMLInputElement>("[data-wt-repair] input.basalt-date-field-input"), "12/04/2026"));
  return (
    <Page>
      <Columns>
        <ColumnsItem span={4}><BerthCalendar /></ColumnsItem>
        <ColumnsItem span={4}><div data-wt-repair=""><BookARepair /></div></ColumnsItem>
        <ColumnsItem span={4}><ReserveSeed /></ColumnsItem>
      </Columns>
    </Page>
  );
}

function BerthAlone({ width }: { width?: number }) {
  return <Page width={width}><BerthCalendar /></Page>;
}

// ---- The date popover, the sheet and the day list ----

const OPEN_DAY: CivilDate = { year: 2026, month: 12, day: 10 };
const FIRST: CivilDate = { year: 2026, month: 12, day: 4 };
const LAST: CivilDate = { year: 2027, month: 2, day: 1 };
const closed = (date: CivilDate): CalendarDay | undefined => {
  const weekday = dayOfWeek(date);
  if (weekday === 0 || weekday === 1) return { unavailable: "Closed Sundays and Mondays" };
  if (date.month === 12 && date.day === 25) return { unavailable: "Closed for Christmas Day" };
  if (date.month === 12 && date.day === 12) return { unavailable: "Fully booked" };
  return undefined;
};
function dayOfWeek(date: CivilDate): number {
  const y = date.month < 3 ? date.year - 1 : date.year;
  const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4][date.month - 1]!;
  return (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + t + date.day) % 7;
}

function DateDemo({ state, chosen = OPEN_DAY }: { state: string; chosen?: CivilDate | null }) {
  useAfterMount(state === "default" ? null : () => {
    press(".basalt-date-field-open");
    if (state === "unavailable") {
      // Two keys from the chosen day (Thursday the 10th) to Saturday the 12th, a full day: unavailable, its reason in the day line.
      window.setTimeout(() => key("ArrowRight"), 400);
      window.setTimeout(() => key("ArrowRight"), 500);
    }
  });
  return (
    <Page>
      <div style={{ maxWidth: 320 }}>
        <Field label="Drop-off day" required>
          <DateField today={BERTH_TODAY} min={FIRST} max={LAST} day={closed} defaultValue={chosen} />
        </Field>
      </div>
    </Page>
  );
}

// ---- Calendars in every combination ----

const marked = (date: CivilDate): CalendarDay | undefined => {
  if (date.month !== 12) return undefined;
  if (date.day === 3) return { mark: true, fact: "1 arrival, 1 departure, 1 invoice due" };
  if (date.day === 9) return { mark: true, fact: "1 arrival", unavailable: "Closed for the harbor's annual survey" };
  if (date.day === 15) return { mark: true, fact: "1 invoice due" };
  if (date.day === 18 || date.day === 19) return { unavailable: "Berths closed for dredging" };
  return undefined;
};

function Combos({ state }: { state: string }) {
  const rtl = state === "rtl";
  const locale = rtl ? "he-IL" : state === "monday" ? "en-GB" : "en-US";
  return (
    <Page>
      {state === "spacing" ? <style>{".r100-spacing, .r100-spacing * { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important; } .r100-spacing p { margin-bottom: 2em !important; }"}</style> : null}
      <div dir={rtl ? "rtl" : undefined} lang={rtl ? "he" : undefined} className={state === "spacing" ? "r100-spacing" : undefined} style={{ display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-8)", alignItems: "flex-start" }}>
        <div>
          <p style={label}>On the page (level 0): today (Dec 3) marked and chosen; Dec 9 marked, unavailable and with a fact; hover beside the chosen day</p>
          <Calendar label="Berths" locale={locale} today={BERTH_TODAY} defaultValue={BERTH_TODAY} defaultMonth={{ year: 2026, month: 12 }} day={marked} marks data-wt-cal="" />
        </div>
        <Card>
          <CardContent>
            <p style={label}>In a card (level 1): an unavailable day chosen by the app (Dec 18), struck, on the plate</p>
            <Calendar label="Berths" locale={locale} today={BERTH_TODAY} defaultValue={{ year: 2026, month: 12, day: 18 }} day={marked} marks />
          </CardContent>
        </Card>
        <Card>
          <CardContent>
            <p style={label}>Today before the earliest day: the Today key cannot go, its reason in its name and, pressed, in the day line</p>
            <Calendar label="Collection" locale={locale} today={{ year: 2026, month: 10, day: 20 }} min={{ year: 2026, month: 12, day: 1 }} max={{ year: 2027, month: 1, day: 30 }} defaultMonth={{ year: 2026, month: 12 }} data-wt-today-off="" />
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

function CombosState({ state }: { state: string }) {
  useAfterMount(state === "hover" ? () => {
    // The day after the chosen one carries the pointer (build.mjs rests a real pointer on [data-wt-hover]).
    document.querySelector('[data-wt-cal] [data-date="2026-12-04"]')?.setAttribute("data-wt-hover", "");
  } : state === "today-pressed" ? () => {
    press("[data-wt-today-off] .basalt-calendar-today .basalt-text-button");
  } : null, 0);
  return <Combos state={state} />;
}

// ---- Typed entry ----

function Typed({ state }: { state: string }) {
  useAfterMount(() => {
    typeInto(document.querySelector<HTMLInputElement>("[data-wt-feb] input.basalt-date-field-input"), "02/30/2027");
    if (state === "focus") document.querySelector<HTMLInputElement>("[data-wt-empty] input.basalt-date-field-input")?.focus();
  }, 60);
  return (
    <Page>
      <div style={{ display: "grid", gap: "var(--basalt-space-6)", maxWidth: 320 }}>
        <div data-wt-empty="">
          <Field label="Collection day" reserveError>
            <DateField today={BERTH_TODAY} />
          </Field>
        </div>
        <div>
          <Field label="Collection day" reserveError>
            <DateField today={BERTH_TODAY} defaultValue={{ year: 2026, month: 12, day: 3 }} />
          </Field>
        </div>
        <div data-wt-feb="">
          <Field label="Collection day" reserveError>
            <DateField today={BERTH_TODAY} />
          </Field>
        </div>
      </div>
    </Page>
  );
}

// ---- The chosen look and the inverse fill that was turned down ----

const INVERSE = `@layer review-options {
  .r100-inverse .basalt-calendar-day[data-chosen]::before { background-color: var(--basalt-action-primary); box-shadow: none; }
  .r100-inverse .basalt-calendar-day[data-chosen] { color: var(--basalt-action-primary-text); }
  .r100-inverse .basalt-calendar-day[data-chosen] .basalt-calendar-bar-seat::after { border-top-color: var(--basalt-action-primary-text); }
  .r100-inverse .basalt-calendar-day[data-chosen] .basalt-calendar-digits { font-weight: var(--basalt-font-weight-regular); }
}`;

function Looks() {
  return (
    <Page>
      <style>{INVERSE}</style>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "var(--basalt-space-6)" }}>
        <Card>
          <CardContent>
            <p style={{ ...label, color: "var(--basalt-text-primary)", fontWeight: 600 }}>Decided: the level's plate, its hairline, 600</p>
            <Calendar label="Decided" today={BERTH_TODAY} defaultValue={{ year: 2026, month: 12, day: 10 }} />
          </CardContent>
        </Card>
        <Card>
          <CardContent className="r100-inverse">
            <p style={{ ...label, color: "var(--basalt-text-primary)", fontWeight: 600 }}>Turned down, not shipped: the inverse fill</p>
            <Calendar label="Turned down" today={BERTH_TODAY} defaultValue={{ year: 2026, month: 12, day: 10 }} />
          </CardContent>
        </Card>
      </div>
    </Page>
  );
}

const OWNER = [1440, 390, 320];

export const ROUND_100: Round = {
  id: "100",
  title: "Blocks H1: the calendar and the date field, with the berth calendar, a repair booking and a seed reservation",
  reviewed: false,
  summary:
    "Two React components on one value type. Calendar is a month always six weeks tall; DateField is one text box with the calendar's button inside its end. A form receives one YYYY-MM-DD or an empty string. The chosen day is the level's plate with its hairline and the numeral at 600; today is a 2px bar under its numeral, and the Today key, the word alone, sits under the grid. From 720 the field's calendar opens in a popover as wide as the field, under 720 in a bottom sheet. With less room than seven targets the calendar first takes back its panel's inset, then folds to a button that opens the month; a sheet with less safe width than seven targets lists the month's days. No new token, no new dependency.",
  steps: [
    {
      id: "blocks",
      name: "The three blocks: the berth calendar (16), book a repair (17), reserve seed (18)",
      intro: "The gallery's three stacks from 1024, one column under it. Block 16 fits at 390 and folds at 320.",
      decisions: ["Block 16's agenda is under the month after a divider under 640 of the card's width, beside it with space-6 and no divider from 640.", "Block 17 clears a drop-off time the new day does not offer and keeps every other field; block 18's summary writes the day in words.", NOT_REVIEWED],
      tryIt: ["Choose a day in the berth calendar: its agenda follows.", "Open a drop-off day's calendar and press a Sunday: its reason is in the day line."],
      widths: OWNER,
      bleed: true,
      touch: true,
      pages: true,
      demo: () => <Blocks />,
    },
    {
      id: "repair-times",
      name: "Block 17's drop-off times on a day with two taken: equal-width chips",
      intro: "Fix pass 6 (the owner's picks, 29 Nov, section 4). Every chip is as wide as the widest time, the time centred in tabular figures, so the chips line up in columns at every width and still wrap. The legend has no count. A taken time keeps its place, its width and the disabled look; its reason is said under the chips, one line a reason, and the chip's name still ends with it.",
      decisions: ["OptionChips equalWidth, decided by Fable on the owner's picks (picks-29nov/decision.md, section 4); the implementation has not been reviewed.", NOT_REVIEWED],
      tryIt: ["Choose 10:00 AM, fill the rest and press Book the repair: 10:00 AM is taken while you were choosing, and its reason joins the line under the chips. No chip moves."],
      widths: [1440, 768, 390],
      bleed: true,
      touch: true,
      pages: true,
      demo: () => <BlocksOnADay />,
    },
    {
      id: "blocks-wide",
      name: "Pixel review: the blocks at 768 and 1023, and a coarse pointer at 1024",
      intro: "One column from 720 to 1023: block 16's card is wide enough for its agenda beside the month. At 1024 on a coarse pointer the three stacks are about 304 each, so block 16 folds.",
      decisions: ["The gallery's layout meeting the rule at 1024 (the decision's section 5).", NOT_REVIEWED],
      tryIt: [],
      states: ["touch@1024"],
      heights: { "touch@1024": 1100 },
      widths: [768, 1023],
      bleed: true,
      pages: true,
      demo: () => <Blocks />,
    },
    {
      id: "berth-600",
      name: "Pixel review: block 16 in a card about 600 wide",
      intro: "Under 640 of the card's width the month fills to 392 and the room is at its end.",
      decisions: [NOT_REVIEWED],
      tryIt: [],
      widths: [1440],
      bleed: true,
      pages: true,
      demo: () => <BerthAlone width={600} />,
    },
    {
      id: "popover",
      name: "The date popover at 1440: open on a chosen day; a keyboard-focused unavailable day with its reason",
      intro: "A popover from 720 on any pointer, anchored to the box, 6 below it, start edges together. The fine popover is as wide as the field, its day columns stretching to match (at least a 252 grid, at most columns of 56).",
      decisions: ["The popover matches the field's width, and the Today key is the word alone (the owner, 29 Nov).", "The day line never sets the popover's width: it takes the grid's.", DECIDER_ONLY, NOT_REVIEWED],
      tryIt: ["Press the calendar button; move with the arrows; press Esc."],
      states: ["open", "unavailable"],
      widths: [1440],
      height: 640,
      bleed: true,
      demo: ({ state }) => <DateDemo state={state} />,
    },
    {
      id: "sheet",
      name: "The sheet under 720: at 390 and 320 with its Close, and at 600, 700 and a phone on its side",
      intro: "A bottom sheet titled with the field's label, its 44px Close, no foot. The calendar sits on the body's start edge, its columns stretching up to 56; at 320 the grid takes back the body's inset.",
      decisions: ["The sheet follows the calendar's own rule by the width it measures, never the window's.", "On its side (667 by 375) the month is taller than the sheet and its body scrolls.", NOT_REVIEWED],
      tryIt: ["Choose a day: the sheet closes and focus returns to the button."],
      states: ["open"],
      widths: [390, 320, 600, 700],
      heights: { "open@390": 844, "open@320": 640, "open@600": 900, "open@700": 900 },
      touch: true,
      bleed: true,
      demo: ({ state }) => <DateDemo state={state} />,
    },
    {
      id: "sheet-side",
      name: "Pixel review: the sheet on a phone on its side, 667 by 375",
      intro: "The sheet is at most 90% of the window's height, so the body scrolls.",
      decisions: [DECIDER_ONLY, NOT_REVIEWED],
      tryIt: [],
      states: ["open"],
      widths: [667],
      heights: { "open@667": 375 },
      touch: true,
      bleed: true,
      demo: ({ state }) => <DateDemo state={state} />,
    },
    {
      id: "day-list",
      name: "Pixel review: the day list in a 280 window (a chosen day, today and unavailable days in view)",
      intro: "Under 308 of safe width the sheet lists the month's own days, one row of at least 44 each: the date, then its reason and its fact.",
      decisions: [DECIDER_ONLY, NOT_REVIEWED],
      tryIt: [],
      states: ["open"],
      widths: [280],
      heights: { "open@280": 640 },
      touch: true,
      bleed: true,
      demo: ({ state }) => <DateDemo state={state} chosen={{ year: 2026, month: 12, day: 4 }} />,
    },
    {
      id: "fold",
      name: "The folded calendar at 320, closed and open",
      intro: "With less room than seven targets once its inset is taken back, block 16's month folds to its caption and one secondary Button, which opens the whole calendar in the sheet.",
      decisions: ["The folded form holds no Today and no chevrons.", DECIDER_ONLY, NOT_REVIEWED],
      tryIt: ["Press Show the month."],
      states: ["open"],
      widths: [320],
      heights: { "open@320": 700 },
      touch: true,
      bleed: true,
      demo: ({ state }) => <FoldDemo state={state} />,
    },
    {
      id: "typed",
      name: "Typed entry: the pattern hint, a date in words, February 30 refused",
      intro: "The hint is the pattern while empty and the date in the medium form once set. 02/30/2027 is refused in words and never rolled forward.",
      decisions: ["No placeholder; the words in the field's error seat after blur.", NOT_REVIEWED],
      tryIt: ["Type 13/01/2026 and leave the box."],
      widths: [1440, 390],
      bleed: true,
      touch: true,
      pages: true,
      demo: ({ state }) => <Typed state={state} />,
    },
    {
      id: "looks",
      name: "The chosen look beside the inverse fill that was turned down",
      intro: "The decided look (left) and the inverse fill (right, drawn here only to compare; not shipped).",
      decisions: ["The inverse fill is the primary action's and a checked box's, and the focus ring fails on it (1.65:1 in dark, 2.12:1 in light).", NOT_REVIEWED],
      tryIt: [],
      widths: [1440, 390],
      bleed: true,
      touch: true,
      pages: true,
      demo: () => <Looks />,
    },
    {
      id: "states",
      name: "Pixel review: every combination, hover beside chosen, the Today key that cannot go, forced colours, more contrast, right to left, a Monday start, 1.4.12 spacing",
      intro: "Today, marked and chosen together; an unavailable day chosen by the app; the Today key when today's month cannot be shown.",
      decisions: [NOT_REVIEWED],
      tryIt: ["Hover a day beside the chosen one.", "Press the Today key under the third calendar."],
      states: ["hover", "today-pressed", "forced-colours", "more-contrast", "rtl", "monday", "spacing"],
      widths: [1440, 390],
      bleed: true,
      touch: true,
      pages: true,
      demo: ({ state }) => <CombosState state={state} />,
    },
  ],
};

function FoldDemo({ state }: { state: string }) {
  useAfterMount(state === "open" ? () => press(".basalt-calendar-fold .basalt-button") : null, 200);
  return <BerthAlone />;
}
