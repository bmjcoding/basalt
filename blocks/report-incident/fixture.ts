// Example data for Report an incident (the Switchboard incident desk). Synthetic: no real site, person or incident.

export const DUTY_OFFICERS = [
  { value: "maren", label: "Maren Lindholm", description: "Duty officer, north sites" },
  { value: "tobias", label: "Tobias Achebe", description: "Duty officer, south sites" },
  { value: "ines", label: "Ines Varga", description: "Electrical lead" },
  { value: "kofi", label: "Kofi Brandt", description: "Facilities" },
];

export const SEVERITIES = [
  { value: "low", title: "Low", description: "Follow up during the next shift." },
  { value: "medium", title: "Medium", description: "Needs attention today; the equipment stays in service." },
  { value: "high", title: "High", description: "An active fault: send the duty officer now." },
  { value: "critical", title: "Critical", description: "A risk to people or an outage." },
];

/** A synthetic photograph: zeros of the given size. The form submits it; nothing reads the bytes. */
const photo = (name: string, bytes: number, type: string, minutesAgo: number) =>
  new File([new Uint8Array(bytes)], name, { type, lastModified: Date.UTC(2026, 10, 27, 6, 10) - minutesAgo * 60_000 });

/** Three photographs from the walkdown. */
export const examplePhotos = () => [
  photo("north-stair-ceiling-water.jpg", 2_904_000, "image/jpeg", 1),
  photo("breaker-panel-b.jpg", 1_310_000, "image/jpeg", 2),
  photo("catch-pan-under-manifold-level-2.png", 2_640_000, "image/png", 3),
];
