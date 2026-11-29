// Block 16, the berth calendar (North Quay Harbor): a month with what is scheduled and due on its days; pick a day to read its agenda under the month,
// or beside it from 640 of the card's own width. Built on Calendar (blocks H1). The fixture beside it is example data.
import * as React from "react";

import { Badge, Calendar, Card, CardContent, CardDescription, CardHeader, CardTitle, civilDateToISO, DescriptionItem, DescriptionList, formatCivilDate, Separator } from "@srasyndicate/basalt";
import type { CalendarDay, CivilDate } from "@srasyndicate/basalt";

import { SCHEDULE, TODAY } from "./fixture";
import type { BerthEvent } from "./fixture";

const WORDS = { arrival: ["arrival", "arrivals"], departure: ["departure", "departures"], service: ["service", "services"], invoice: ["invoice due", "invoices due"] } as const;

/** A day's one fact, in words: "1 arrival, 1 departure, 1 invoice due". */
function factOf(events: BerthEvent[]): string {
  return (Object.keys(WORDS) as (keyof typeof WORDS)[])
    .map((kind) => {
      const count = events.filter((event) => event.kind === kind).length;
      return count ? `${count} ${WORDS[kind][count === 1 ? 0 : 1]}` : null;
    })
    .filter(Boolean)
    .join(", ");
}

export function BerthCalendar({ today = TODAY, schedule = SCHEDULE }: { today?: CivilDate; schedule?: Record<string, BerthEvent[]> }) {
  const [chosen, setChosen] = React.useState<CivilDate>(today);
  const events = schedule[civilDateToISO(chosen)] ?? [];
  const day = (date: CivilDate): CalendarDay | undefined => {
    const on = schedule[civilDateToISO(date)];
    return on?.length ? { mark: true, fact: factOf(on) } : undefined;
  };
  const headingId = React.useId();
  return (
    <div className="berth-calendar">
      <Card>
        <CardHeader>
          <CardTitle>Berth calendar</CardTitle>
          <CardDescription>A dot marks a day with an arrival, a departure, a service or an invoice due. Times are Pacific Time.</CardDescription>
        </CardHeader>
        <CardContent className="berth-calendar-body">
          <Calendar label="Berth calendar" value={chosen} onValueChange={setChosen} today={today} day={day} marks fill />
          <Separator className="berth-calendar-divider" />
          <section className="berth-calendar-agenda" aria-labelledby={headingId}>
            <h3 id={headingId} className="berth-calendar-heading">{formatCivilDate(chosen)}</h3>
            {events.length ? (
              <DescriptionList narrow="line">
                {events.map((event) => (
                  <DescriptionItem key={`${event.time}-${event.what}`} term={event.time}>
                    <span className="berth-calendar-event">
                      {event.what}
                      {event.kind === "invoice" ? <Badge status="warning">Due</Badge> : null}
                    </span>
                  </DescriptionItem>
                ))}
              </DescriptionList>
            ) : (
              <p className="berth-calendar-empty">Nothing is scheduled for this day.</p>
            )}
          </section>
        </CardContent>
      </Card>
    </div>
  );
}
