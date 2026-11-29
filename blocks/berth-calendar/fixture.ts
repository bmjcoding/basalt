// Example data for the berth calendar (block 16): North Quay Harbor, an invented harbor. Synthetic: no vessel, person or company here is real.
import type { CivilDate } from "@srasyndicate/basalt";

/** The harbor's today: an app passes its own civil today, read in the harbor's time zone. */
export const TODAY: CivilDate = { year: 2026, month: 12, day: 3 };

export interface BerthEvent {
  /** The time, in the harbor's own words ("7:30 AM"). */
  time: string;
  what: string;
  /** What it is: an invoice falling due is marked in the agenda with a warning badge and its word. */
  kind: "arrival" | "departure" | "service" | "invoice";
}

/** What is scheduled, by ISO day. */
export const SCHEDULE: Record<string, BerthEvent[]> = {
  "2026-12-01": [{ time: "9:00 AM", what: "Marram arrives at berth 4", kind: "arrival" }],
  "2026-12-03": [
    { time: "7:30 AM", what: "Sedge Hawk arrives at berth 2", kind: "arrival" },
    { time: "11:00 AM", what: "Marram leaves berth 4", kind: "departure" },
    { time: "5:00 PM", what: "Mooring invoice, Sedge Hawk", kind: "invoice" },
  ],
  "2026-12-04": [{ time: "2:15 PM", what: "Kestrel Bay arrives at berth 7", kind: "arrival" }],
  "2026-12-08": [{ time: "8:45 AM", what: "Pilot boat inspection, berth 1", kind: "service" }],
  "2026-12-10": [
    { time: "6:00 AM", what: "Lantern Rock arrives at berth 3", kind: "arrival" },
    { time: "5:00 PM", what: "Mooring invoice, Kestrel Bay", kind: "invoice" },
  ],
  "2026-12-15": [{ time: "5:00 PM", what: "Mooring invoice, Lantern Rock", kind: "invoice" }],
  "2026-12-17": [{ time: "10:30 AM", what: "Sedge Hawk leaves berth 2", kind: "departure" }],
  "2026-12-22": [{ time: "1:00 PM", what: "Tide gauge service, north wall", kind: "service" }],
  "2026-12-29": [
    { time: "7:00 AM", what: "Marram arrives at berth 4", kind: "arrival" },
    { time: "3:30 PM", what: "Kestrel Bay leaves berth 7", kind: "departure" },
  ],
  "2027-01-05": [{ time: "5:00 PM", what: "Mooring invoice, Marram", kind: "invoice" }],
};
