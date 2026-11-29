// Block 21, Packet labels (Alder Seed Library): drop label photographs, watch each land, remove or retry one. The app sends each file as it joins, so the
// input has no `name` and no form submits the files again. Example data and the stand-in upload are in fixture.ts.
import * as React from "react";

import { Card, CardContent, CardDescription, CardHeader, CardTitle, Field, FileDrop, FileRows, useFileQueue } from "@srasyndicate/basalt";
import type { FileEntry } from "@srasyndicate/basalt";

import { uploadLabel } from "./fixture";
import type { Upload } from "./fixture";

export function PacketLabels({ upload = uploadLabel }: { upload?: Upload }) {
  const stops = React.useRef(new Map<string, () => void>());
  const queue = useFileQueue({
    maxFiles: 12,
    maxSize: 10_000_000,
    initialState: "waiting",
    typesLabel: "JPEG or PNG",
    noun: ["photo", "photos"],
    onAdd: (added) => added.forEach(send),
    onRemove: (removed) => removed.forEach((entry) => { stops.current.get(entry.id)?.(); stops.current.delete(entry.id); }),
  });

  function send(entry: FileEntry) {
    stops.current.set(entry.id, upload(entry.file, {
      progress: (value) => queue.update(entry.id, { state: "sending", progress: value }),
      sent: () => queue.update(entry.id, { state: "sent", progress: 100 }),
      failed: (reason) => queue.update(entry.id, { state: "failed", error: reason }),
    }));
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>Packet labels</CardTitle>
        <CardDescription>Photograph each packet’s label so the catalog shows it.</CardDescription>
      </CardHeader>
      <CardContent className="packet-labels">
        <Field label="Label photos" description="JPEG or PNG, up to 10 MB each, 12 at most." invalid={Boolean(queue.refusal)} error={queue.refusal}>
          <FileDrop queue={queue} accept="image/jpeg,image/png" />
        </Field>
        <FileRows queue={queue} label="Label photos" onRetry={send} />
      </CardContent>
    </Card>
  );
}
