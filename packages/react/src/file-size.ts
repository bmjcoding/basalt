/**
 * One file's size, as FileInput and the file rows write it: decimal units (a kB is 1000 bytes, as the browser's own file sizes are written), en-US, the short
 * unit, one decimal at most ("14.3 kB", "2.5 MB"). Not exported from the package. Built on use: loading this module does nothing.
 */
export function formatFileSize(bytes: number): string {
  const units = ["byte", "kilobyte", "megabyte", "gigabyte", "terabyte"] as const;
  let at = 0;
  let value = bytes;
  while (value >= 1000 && at < units.length - 1) {
    value /= 1000;
    at += 1;
  }
  return new Intl.NumberFormat("en-US", { style: "unit", unit: units[at], unitDisplay: "short", maximumFractionDigits: 1 }).format(value);
}
