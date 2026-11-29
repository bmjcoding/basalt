// Example data for booking a repair (block 17): the Spoke & Frame bike co-op, an invented workshop. Synthetic: no person or business here is real.
import type { CivilDate } from "@srasyndicate/basalt";

/** The co-op's today: an app passes its own civil today, read in the workshop's time zone. */
export const TODAY: CivilDate = { year: 2026, month: 12, day: 3 };
/** The next open day, and the last day a booking can be made (sixty days out). */
export const FIRST_DAY: CivilDate = { year: 2026, month: 12, day: 4 };
export const LAST_DAY: CivilDate = { year: 2027, month: 2, day: 1 };

export const BIKES = [
  { value: "commuter", label: "Grey commuter, 54 cm" },
  { value: "cargo", label: "Green cargo bike" },
  { value: "kids", label: "Child's bike, 20 inch" },
];

/** Days the workshop is shut, beyond Sundays and Mondays. */
export const CLOSED: Record<string, string> = {
  "2026-12-24": "Closed for Christmas Eve",
  "2026-12-25": "Closed for Christmas Day",
  "2027-01-01": "Closed for New Year's Day",
};
/** Days with no drop-off time left. */
export const FULL: Record<string, string> = { "2026-12-12": "Fully booked" };

/** Drop-off times: eight on a weekday, four on a Saturday. */
export const WEEKDAY_SLOTS = ["8:00 AM", "9:00 AM", "10:00 AM", "11:00 AM", "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM"];
export const SATURDAY_SLOTS = ["9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM"];

/** Times already booked, by ISO day. */
export const TAKEN: Record<string, string[]> = {
  "2026-12-04": ["8:00 AM", "1:00 PM"],
  "2026-12-05": ["9:00 AM"],
  "2026-12-08": ["8:00 AM", "9:00 AM", "10:00 AM"],
};

/** A time someone else books while this person is choosing it: the block's own example of a slot taken in the meantime. */
export const TAKEN_WHILE_CHOOSING = { day: "2026-12-04", slot: "10:00 AM" };
