// Block 8, Report an incident (the Switchboard incident desk): where, who has it, how bad, what happened, and photographs. The form carries the
// photographs: the file input has a `name`, the files join as "attached", and Remove takes one out of what the form submits. Discarding asks first.
// Example data is in fixture.ts.
import * as React from "react";

import {
  AlertDialog, AlertDialogAction, AlertDialogActions, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogTitle, AlertDialogTrigger,
  Button, Card, CardContent, CardDescription, CardHeader, CardTitle, ChoiceCard, ChoiceCardGroup, Combobox, Field, Fieldset, FileDrop, FileRows, Form,
  FormGrid, FormGridItem, Input, Textarea, useFileQueue,
} from "@srasyndicate/basalt";

import { DUTY_OFFICERS, SEVERITIES } from "./fixture";

export function ReportIncident({ onReport }: { onReport?: (report: FormData) => void }) {
  const form = React.useRef<HTMLFormElement | null>(null);
  const photos = useFileQueue({ maxFiles: 6, maxSize: 20_000_000, typesLabel: "a photo", noun: ["photograph", "photographs"] });
  return (
    <Card>
      <CardHeader>
        <CardTitle>Report an incident</CardTitle>
        <CardDescription>The duty officer sees it as soon as you send it.</CardDescription>
      </CardHeader>
      <CardContent>
        <Form
          ref={form}
          onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
            event.preventDefault();
            onReport?.(new FormData(event.currentTarget));
          }}
        >
          <FormGrid>
            <Field column={1} row={1} name="location" label="Location" required>
              <Input name="location" defaultValue="North stairwell, level 2" />
            </Field>
            <Field column={2} row={1} name="assignee" label="Assigned to">
              <Combobox name="assignee" options={DUTY_OFFICERS} defaultValue="maren" placeholder="Search the duty list" />
            </Field>
          </FormGrid>
          <Fieldset legend="Severity">
            <ChoiceCardGroup aria-label="Severity" className="report-incident-severity">
              {SEVERITIES.map((s) => <ChoiceCard key={s.value} name="severity" value={s.value} title={s.title} description={s.description} defaultChecked={s.value === "high"} />)}
            </ChoiceCardGroup>
          </Fieldset>
          <FormGrid>
            <Field column={1} row={1} rows={2} name="what" label="What happened" required>
              <Textarea name="what" rows={4} defaultValue="Water is coming through the ceiling beside breaker panel B. The catch pan is half full." />
            </Field>
            <Field column={2} row={1} label="Photographs" optional description="Choose or drop photographs. Up to 6, 20 MB each." invalid={Boolean(photos.refusal)} error={photos.refusal}>
              <FileDrop queue={photos} name="photos" accept="image/*" />
            </Field>
            {photos.entries.length ? <FormGridItem column={2} row={2}><FileRows queue={photos} label="Photographs" className="report-incident-rows" /></FormGridItem> : null}
          </FormGrid>
          <div className="report-incident-actions">
            <Button type="submit" variant="primary">Send report</Button>
            <AlertDialog>
              <AlertDialogTrigger render={<Button variant="ghost">Discard</Button>} />
              <AlertDialogContent>
                <AlertDialogTitle>Discard this report?</AlertDialogTitle>
                <AlertDialogDescription>What you wrote and the photographs you added are cleared.</AlertDialogDescription>
                <AlertDialogActions>
                  <AlertDialogCancel render={<Button>Keep writing</Button>} />
                  <AlertDialogAction render={<Button variant="danger" onClick={() => form.current?.reset()}>Discard</Button>} />
                </AlertDialogActions>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </Form>
      </CardContent>
    </Card>
  );
}
