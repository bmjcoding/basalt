// Example data for Packet labels (Alder Seed Library). Synthetic: no real library, packet or person. The upload is a stand-in for the app's own transport,
// timed so a reader can watch a send land; it never touches a network.

/** What an upload tells the block as it goes. */
export interface UploadReport {
  progress(value: number | null): void;
  sent(): void;
  failed(reason: string): void;
}

/** Starts one file's upload and returns what stops it. The app owns this: Basalt never sends. */
export type Upload = (file: File, report: UploadReport) => () => void;

/**
 * A stand-in upload, made once a block: about two seconds of progress, then sent. A file named in `fails` drops partway, once, in this block only (two
 * examples on one page each have their own).
 */
export function makeUpload(fails: readonly string[] = ["scarlet-runner-bean.jpg"]): Upload {
  const failing = new Set(fails);
  return (file, report) => {
    let at = 0;
    let timer = 0;
    const fails = failing.delete(file.name);
    const tick = () => {
      at += 9 + (file.size % 7);
      if (fails && at > 45) { report.failed("the connection dropped"); return; }
      if (at >= 100) { report.sent(); return; }
      report.progress(at);
      timer = window.setTimeout(tick, 200);
    };
    timer = window.setTimeout(tick, 300);
    return () => window.clearTimeout(timer);
  };
}

/** A synthetic photograph: zeros of the given size. The block never reads the bytes. */
const photo = (name: string, bytes: number, type: string, minutesAgo: number) =>
  new File([new Uint8Array(bytes)], name, { type, lastModified: Date.UTC(2026, 10, 27, 15, 0) - minutesAgo * 60_000 });

/** One afternoon's label photographs, two of which the field refuses (a HEIC and a scan over 10 MB). */
export const examplePhotos = () => [
  photo("brandywine-tomato.jpg", 2_412_000, "image/jpeg", 1),
  photo("scarlet-runner-bean.jpg", 1_804_000, "image/jpeg", 2),
  photo("red-russian-kale-front-and-back-2026-harvest.jpg", 3_120_000, "image/jpeg", 3),
  photo("calendula-resina.png", 640_000, "image/png", 4),
  photo("lemon-balm.heic", 1_200_000, "image/heic", 5),
  photo("borage-label-scan.jpg", 14_200_000, "image/jpeg", 6),
  photo("cosmos-sensation-mix.jpg", 2_050_000, "image/jpeg", 7),
];
