// Block 18, reserve seed (Alder Seed Library): a packet, a collection day and a time from a longer list; the summary restates all three. The day is a
// DateField (blocks H1) open on Wednesdays and Saturdays, and the summary writes it in words (formatCivilDate), "No day chosen" after a clear. The fixture is example data.
import * as React from "react";

import {
  Button,
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
  ChoiceCard,
  ChoiceCardGroup,
  DateField,
  DescriptionItem,
  DescriptionList,
  Field,
  Form,
  formatCivilDate,
  FormPreview,
  Select,
} from "@srasyndicate/basalt";
import type { CalendarDay, CivilDate } from "@srasyndicate/basalt";

import { FIRST_DAY, LAST_DAY, PACKETS, TIMES, TODAY } from "./fixture";

/** The weekday of a civil date (0 is Sunday): the block's own small sum, so it needs no date library. */
function weekday(date: CivilDate): number {
  const y = date.month < 3 ? date.year - 1 : date.year;
  const t = [0, 3, 2, 5, 0, 3, 5, 1, 4, 6, 2, 4][date.month - 1]!;
  return (y + Math.floor(y / 4) - Math.floor(y / 100) + Math.floor(y / 400) + t + date.day) % 7;
}

const collectionDay = (date: CivilDate): CalendarDay | undefined => (weekday(date) === 3 || weekday(date) === 6 ? undefined : { unavailable: "Seed is handed out on Wednesdays and Saturdays" });

export function ReserveSeed() {
  const [packet, setPacket] = React.useState(PACKETS[0]!.value);
  const [day, setDay] = React.useState<CivilDate | null>({ year: 2026, month: 12, day: 9 });
  const [time, setTime] = React.useState<string | null>("10:30 AM");
  const chosen = PACKETS.find((item) => item.value === packet);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Reserve seed</CardTitle>
        <CardDescription>Pick a packet and when you will collect it from the library desk.</CardDescription>
      </CardHeader>
      <CardContent>
        {/* No reserveErrors: a reserved seat holds a line of open room under every field at rest (the owner's rule: reserved room never shows as an empty band). */}
        <Form onFormSubmit={() => {}}>
          <FormPreview
            previewLabel="Your reservation"
            preview={
              <DescriptionList narrow="line">
                <DescriptionItem term="Packet">{chosen?.title}</DescriptionItem>
                <DescriptionItem term="Day">{day ? formatCivilDate(day) : "No day chosen"}</DescriptionItem>
                <DescriptionItem term="Time">{time ?? "No time chosen"}</DescriptionItem>
              </DescriptionList>
            }
          >
            <ChoiceCardGroup aria-label="Packet">
              {PACKETS.map((item) => (
                <ChoiceCard key={item.value} name="packet" value={item.value} checked={packet === item.value} onCheckedChange={(checked) => { if (checked) setPacket(item.value); }} title={item.title} description={item.description} />
              ))}
            </ChoiceCardGroup>
            <Field name="day" label="Collection day" required>
              <DateField today={TODAY} min={FIRST_DAY} max={LAST_DAY} day={collectionDay} value={day} onValueChange={setDay} />
            </Field>
            <Field name="time" label="Collection time" required>
              <Select options={TIMES} value={time} onValueChange={setTime} placeholder="Choose a time" />
            </Field>
            <div>
              <Button variant="primary" type="submit">Reserve the packet</Button>
            </div>
          </FormPreview>
        </Form>
      </CardContent>
    </Card>
  );
}
