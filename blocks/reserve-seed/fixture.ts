// Example data for reserving seed (block 18): Alder Seed Library, an invented library. Synthetic: no person or organisation here is real.
import type { CivilDate } from "@srasyndicate/basalt";

/** The library's today: an app passes its own civil today. */
export const TODAY: CivilDate = { year: 2026, month: 12, day: 3 };
/** Seed can be collected from tomorrow to six weeks out. */
export const FIRST_DAY: CivilDate = { year: 2026, month: 12, day: 4 };
export const LAST_DAY: CivilDate = { year: 2027, month: 1, day: 14 };

export const PACKETS = [
  { value: "runner-bean", title: "Scarlet runner bean", description: "20 seeds. Climbs; sow after the last frost." },
  { value: "lemon-cucumber", title: "Lemon cucumber", description: "15 seeds. Round, pale yellow fruit." },
  { value: "chioggia-beet", title: "Chioggia beet", description: "50 seeds. Striped red and white roots." },
];

/** Collection times, every fifteen minutes through the desk's opening. */
export const TIMES = ["10:00 AM", "10:15 AM", "10:30 AM", "10:45 AM", "11:00 AM", "11:15 AM", "11:30 AM", "11:45 AM", "12:00 PM", "12:15 PM", "12:30 PM", "12:45 PM"].map((time) => ({ value: time, label: time }));
