// Block 17, book a repair (the Spoke & Frame bike co-op): what is wrong, which bike, the day and a drop-off time. The day is a DateField (blocks H1) with
// the next open day as `min`, sixty days out as `max`, and the closed days, holidays and a full day as unavailable days with their reasons. Changing the day
// clears a time the new day does not offer and keeps every other field; a time taken while choosing says so in place. The times are equal-width
// chips (`equalWidth`): one width, so they line up in columns, and a taken time's reason is said on the line under them. The fixture is example data.
import * as React from "react";

import {
  Button,
  Callout,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  Checkbox,
  ChoiceCard,
  ChoiceCardGroup,
  civilDateToISO,
  DateField,
  Field,
  Form,
  FormGrid,
  formatCivilDate,
  OptionChips,
  Select,
  Textarea,
} from "@srasyndicate/basalt";
import type { CalendarDay, CivilDate } from "@srasyndicate/basalt";

import { BIKES, CLOSED, FIRST_DAY, FULL, LAST_DAY, SATURDAY_SLOTS, TAKEN, TAKEN_WHILE_CHOOSING, TODAY, WEEKDAY_SLOTS } from "./fixture";

/** The weekday of a civil date (0 is Sunday), from its ISO form: the block's own small sum, so it needs no date library. */
function weekday(date: CivilDate): number {
  const y = date.month < 3 ? date.year - 1 : date.year;
  const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4][date.month - 1]!;
  return (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + t + date.day) % 7;
}

/** Why a day can't be booked, or nothing. */
function closedOn(date: CivilDate): string | undefined {
  const iso = civilDateToISO(date);
  const shut = weekday(date) === 0 || weekday(date) === 1 ? "Closed Sundays and Mondays" : undefined;
  return CLOSED[iso] ?? shut ?? FULL[iso];
}

const repairDay = (date: CivilDate): CalendarDay | undefined => {
  const reason = closedOn(date);
  return reason ? { unavailable: reason } : undefined;
};

/** The times a day offers: eight on a weekday, four on a Saturday. */
const offeredOn = (date: CivilDate | null) => (date && weekday(date) === 6 ? SATURDAY_SLOTS : WEEKDAY_SLOTS);

export function BookARepair() {
  const [day, setDay] = React.useState<CivilDate | null>(null);
  const [slot, setSlot] = React.useState<string | null>(null);
  const [lost, setLost] = React.useState<{ day: string; slot: string } | null>(null);
  const [booked, setBooked] = React.useState<string | null>(null);
  const [missing, setMissing] = React.useState(false);
  // One account of what a day has taken (the booked times, and a time lost while choosing), read alike to draw the chips, to keep a time across a change of
  // day and to accept a booking.
  const takenOn = (date: CivilDate | null) => {
    const at = date ? civilDateToISO(date) : null;
    return [...(at ? TAKEN[at] ?? [] : []), ...(lost && lost.day === at ? [lost.slot] : [])];
  };
  const iso = day ? civilDateToISO(day) : null;
  const offered = offeredOn(day);
  const taken = takenOn(day);
  const options = offered.map((time) => ({ value: time, label: time, unavailable: taken.includes(time) ? (lost?.slot === time && lost.day === iso ? "Taken while you were choosing" : "Taken") : undefined }));
  return (
    <Card>
      <CardHeader>
        <CardTitle>Book a repair</CardTitle>
        <CardDescription>Drop your bike off at the time you choose. Times are Pacific Time.</CardDescription>
      </CardHeader>
      <CardContent>
        {/* No reserveErrors: a reserved seat holds a line of open room under every field at rest (the owner's rule: reserved room never shows as an empty band). */}
        <Form
          onFormSubmit={() => {
            // A time is required: the chips sit outside a Field, so the block says so in place and books nothing.
            if (!day || !slot) {
              setMissing(!slot);
              return;
            }
            if (iso === TAKEN_WHILE_CHOOSING.day && slot === TAKEN_WHILE_CHOOSING.slot && !lost) {
              // Someone else booked this time while the form was open: the chip says so, the time is cleared, every other field is kept.
              setLost({ day: iso, slot });
              setSlot(null);
              return;
            }
            // A time the day has taken (however it came to be chosen) is never booked.
            if (taken.includes(slot) || !offered.includes(slot)) {
              setSlot(null);
              setMissing(true);
              return;
            }
            setBooked(`${formatCivilDate(day, { form: "medium" })} at ${slot}`);
          }}
        >
          <FormGrid>
            <Field name="bike" label="Bike" required column={1} row={1}>
              <Select options={BIKES} placeholder="Choose a bike" />
            </Field>
            <Field name="day" label="Drop-off day" required column={2} row={1}>
              <DateField
                today={TODAY}
                min={FIRST_DAY}
                max={LAST_DAY}
                day={repairDay}
                value={day}
                onValueChange={(next) => {
                  setDay(next);
                  setBooked(null);
                  // A time the new day does not offer, or has taken (a time lost while choosing included), is cleared; every other field keeps what it holds.
                  if (slot && (!offeredOn(next).includes(slot) || takenOn(next).includes(slot))) setSlot(null);
                }}
              />
            </Field>
          </FormGrid>
          <ChoiceCardGroup aria-label="Kind of work">
            <ChoiceCard name="work" value="repair" defaultChecked title="Repair" description="Something is broken or worn out." />
            <ChoiceCard name="work" value="tune-up" title="Tune-up" description="Brakes, gears and a safety check." />
          </ChoiceCardGroup>
          <Field name="problem" label="What needs fixing">
            <Textarea rows={3} />
          </Field>
          <OptionChips legend="Drop-off time" name="time" required equalWidth options={options} value={slot} onValueChange={(next) => { setSlot(next); setBooked(null); setMissing(false); }} />
          {missing && slot === null && !(lost && lost.day === iso) ? <Callout status="warning" title="Choose a drop-off time.">Every other field you entered is kept.</Callout> : null}
          {lost && lost.day === iso && slot === null ? (
            <Callout status="warning" title={`${lost.slot} was taken while you were choosing.`}>Choose another time. Everything else you entered is kept.</Callout>
          ) : null}
          <Checkbox name="text-me" value="yes">Text me when the bike is ready</Checkbox>
          <div>
            <Button variant="primary" type="submit">Book the repair</Button>
          </div>
          {booked ? <Callout status="success" title={`Booked for ${booked}.`}>We will see you then.</Callout> : null}
        </Form>
      </CardContent>
    </Card>
  );
}
