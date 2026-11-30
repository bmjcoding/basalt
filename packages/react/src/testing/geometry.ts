// The geometry check (geometry council decision, DECISIONS 513 and 514; C1–C10): a shared test helper for Basalt's React tests, the HTML
// skill's tests, the review hub and product browser suites. It checks declared relations (pairs, tracks, wrap-table clearance and 2x raster
// ink clearance, first-line alignment, typed table columns and column hide/restore, WCAG 1.4.12 fit, table groups, content edges, compact
// density invariance and the 44px floor in all three cases, and review-page first-screen membership and keyboard reachability), never every
// gap on the page.
//
// Development tooling only: exported from `@srasyndicate/basalt/testing`, beside `checkHeadroom`, never from the root package and imported
// by no component. Structural Playwright types only so no third-party type enters the public API.

export type GeometryTheme = "dark" | "light";
export type GeometryPointer = "fine" | "coarse";
export type GeometryCheckId = "C1" | "C2" | "C3" | "C4" | "C5" | "C6" | "C7" | "C8" | "C9" | "C10" | "200%" | "forced-colors";

/** The part of a Playwright `Page` the check uses. */
export interface GeometryPage {
  evaluate(pageFunction: (argument: any) => unknown, argument?: unknown): Promise<any>;
  screenshot?(options: { clip: { x: number; y: number; width: number; height: number }; fullPage: boolean; scale: "device"; type: "png"; animations: "disabled" }): Promise<Uint8Array>;
  keyboard?: { press(key: string): Promise<void> };
  waitForTimeout?(milliseconds: number): Promise<void>;
}

/** The part of a Playwright `BrowserContext` the check uses. */
export interface GeometryContext {
  newPage(): Promise<GeometryPage>;
  close(): Promise<void>;
}

/** The part of a Playwright `Browser` the check uses. */
export interface GeometryBrowser {
  newContext(options: {
    viewport: { width: number; height: number };
    deviceScaleFactor?: number;
    colorScheme?: GeometryTheme;
    hasTouch?: boolean;
    isMobile?: boolean;
    forcedColors?: "active" | "none";
    reducedMotion?: "reduce" | "no-preference";
  }): Promise<GeometryContext>;
}

export interface GeometryRun {
  theme: GeometryTheme;
  width: number;
  height: number;
  pointer: GeometryPointer;
  scale: number;
  textScale: number;
  forcedColors: boolean;
  /** Which mode produced this run, e.g. `"default"`, `"compact-floor"`, `"text-200"`, `"forced-colors"`. */
  mode: string;
}

export interface GeometryFailure {
  check: GeometryCheckId;
  message: string;
  actual?: number | string | null;
  expected?: number | string | null;
  target?: string;
  run?: GeometryRun;
}

export interface GeometryClosedHeight {
  width: number;
  height: number;
  reference: number;
  theme: GeometryTheme;
}

export interface GeometryInkReading {
  table: string;
  density: "compact" | "default" | "comfortable";
  rowHeight: number;
  dpr: number;
  topInk: number;
  bottomInk: number;
  minExpected: number;
}

export interface GeometryReport {
  closedHeight: GeometryClosedHeight[];
  inkClearance: GeometryInkReading[];
}

export interface GeometryTrackConfig {
  /** Selector matching each track container (`dl`, `.g-asks`, etc.). */
  selector: string;
  /** Row selector inside the track. Default `:scope > div, :scope > li`. */
  row?: string;
  /** Label selector inside a row. Default `dt, a`. */
  label?: string;
  /** Value selector inside a row. Default `dd:first-of-type, .status, .basalt-badge`. */
  value?: string;
  /** Optional group name: tracks sharing a group must align their value start edge within 0.5px. */
  group?: string;
  /** Optional expected value edge from the track's start when side by side (e.g. 176 or 96). */
  expectedValueEdge?: number;
}

export interface GeometryGroupConfig {
  /** Selector matching each table group container. */
  selector: string;
  /** Explicit 0-based slot indices shared across tables with unlike schemas. */
  sharedSlots?: number[];
}

export interface GeometryContainerConfig {
  /** Selector matching each rimmed container. */
  selector: string;
  /** Expected inset from the inner rim in CSS px (default: `--basalt-content-inset`, else 20 for cards, 16 for panels). */
  inset?: number;
  /** Optional head, field, seat or flat-table selectors inside the container. */
  head?: string;
  field?: string;
  seat?: string;
  flatTable?: string;
}

export interface GeometryColumnToggleConfig {
  /** Selector for the typed table whose text column can be hidden and restored. */
  table: string;
  /** Hide the text column (e.g. through the Columns menu). */
  hideText: (page: GeometryPage) => Promise<void>;
  /** Restore the text column. */
  restoreText: (page: GeometryPage) => Promise<void>;
}

export interface GeometryDensityConfig {
  /** Enable compact density on the page's density regions. Default sets `data-density="compact"` / `data-row-density="compact"` on declared roots. */
  setCompact?: (page: GeometryPage) => Promise<void>;
  /** Restore default density. */
  setDefault?: (page: GeometryPage) => Promise<void>;
  /** Selectors of regions toggled to compact when `setCompact` is omitted. */
  regions?: string[];
  /** Additional group stacks whose child-to-child gap must not change under compact. */
  stacks?: string[];
  /** Additional elements whose start edge must not change under compact. */
  startEdges?: string[];
  /** Elements whose body/table/label font size must not change under compact. */
  stableText?: string[];
}

export interface GeometryReviewConfig {
  title?: string;
  lead?: string;
  indexItems?: string;
  indexStates?: string;
  figures?: string;
  /** All question asks on the page: when 2 or 3 questions exist, every ask and its choices must be on the 1440×900 first screen (owner answer 2(a)). */
  questionAsks?: string;
  /** All question choices on the page (checked as a whole on 2–3 question pages at 1440×900). */
  questionChoices?: string;
  firstQuestionAsk?: string;
  firstQuestionChoices?: string;
  /** Closed supporting `<details>` sections (must start closed under 3(a)). */
  supportingDetails?: string;
  /** Answer-text `<details>` section (must start closed). */
  answerTextDetails?: string;
  /** Note trigger buttons ("Add note") and/or open note fields. */
  noteTriggers?: string;
  /** Note textareas (revealed once their trigger is activated). */
  noteFields?: string;
  /** Both Copy answers buttons (summary head and after last question). */
  copyButtons?: string;
}

export interface MeasureGeometryOptions {
  /** Which checks to run. Default: all applicable checks (`C1`–`C8`, plus `C10` when `review` is given). */
  checks?: GeometryCheckId[];
  /** Extra selectors for declared pairs (C1), added to Basalt's standard pair selectors. */
  pairs?: string[];
  /** Extra declared tracks (C2), added to Basalt's standard description lists. */
  tracks?: Array<string | GeometryTrackConfig>;
  /** Extra selectors for table groups (C7), added to `.basalt-table-group` / `.table-group`. */
  groups?: Array<string | GeometryGroupConfig>;
  /** Extra rimmed containers (C8), added to cards and panels. */
  containers?: GeometryContainerConfig[];
  /** Frame-edge container selector and child selectors that must stand on the page row's content start. */
  frameEdge?: { row: string; items: string[] };
  /** Designated prose cell selector(s) for C3's controlled 2x raster ink check (default `[data-geometry-prose]`, else first multi-line wrap cell per density). */
  proseCell?: string;
  /** Skip C3's 2x raster screenshot check (e.g. when the caller only inspects layout boxes). */
  skipRaster?: boolean;
  /** Skip the 1(a) no-text width cap check (used when a table that declared a text column has temporarily hidden it). */
  skipCapCheck?: boolean;
  /** Selectors for status marks checked in forced colours. */
  statusMarks?: string[];
  /** Review-page selectors for C10. */
  review?: GeometryReviewConfig;
  /** Whether the page is currently at enlarged text (200%): budgets yield and clipping is checked. */
  enlargedText?: boolean;
  /** Whether the page is currently in forced colours. */
  forcedColors?: boolean;
  /** Current theme (recorded in reports). */
  theme?: GeometryTheme;
}

export interface MeasureGeometryResult {
  ok: boolean;
  failures: GeometryFailure[];
  report: GeometryReport;
}

export interface GeometryOptions extends MeasureGeometryOptions {
  /** Load the page for `run` and resolve once fonts and layout have settled. */
  load: (page: GeometryPage, run: GeometryRun) => Promise<void>;
  /** Default `["dark", "light"]`. */
  themes?: GeometryTheme[];
  /** Sets the page's theme after `load`. Default sets `document.documentElement.dataset.theme = theme`. */
  setTheme?: (page: GeometryPage, theme: GeometryTheme) => Promise<void>;
  /** Optional column hide/restore verification for C5 (runs at desktop fine in the first theme). */
  columnToggle?: GeometryColumnToggleConfig;
  /** Optional compact-density config for C9 (invariance + three 44px floor cases). */
  density?: GeometryDensityConfig;
  /** Run 200% enlarged-text check (nothing clipped; budgets yield). Default `true`. */
  check200?: boolean;
  /** Run forced-colours check (every status mark has a visible edge). Default `true`. */
  checkForcedColors?: boolean;
  /** Run C9 compact invariance + three 44px floor cases. Default `true` when `density` is set or `"C9"` is in `checks`. */
  checkDensity?: boolean;
}

export interface GeometryResult {
  ok: boolean;
  runs: number;
  failures: GeometryFailure[];
  report: GeometryReport;
}

/** Contract constants and tolerances from geometry decision §1 (DECISIONS 513 and 514). */
export const GEOMETRY_TOLERANCES = {
  pairGap: 8,
  pairTolerance: 0.5,
  trackValueEdge: 176,
  trackNarrowLineValueEdge: 96,
  trackGapMin: 16,
  trackStackedGap: 2,
  trackTolerance: 0.5,
  lineHeightSm: 18,
  clearanceTolerance: 0.5,
  nonWrapFloor: 8,
  inkClearance: { compact: 8, default: 10, comfortable: 12 },
  firstLineSpread: 1,
  columnNumberWidth: 112,
  columnFixedWidth: 128,
  nameCapWidth: 320,
  textMinWidth: 160,
  actionSeatWidth: 56,
  groupTolerance: 0.5,
  cardInset: 20,
  panelInset: 16,
  insetTolerance: 0.5,
  densityDeltaTolerance: 0.5,
  touchFloor: 44,
  touchFloorTolerance: 0.5,
  closedHeightRef: { desktop: 2700, phone: 4220 },
} as const;

const DEFAULT_PAIRS = [
  ".basalt-badge-pair",
  ".basalt-badge-pair-badges",
  ".basalt-cluster",
  ".basalt-pair",
  ".pair",
  ".cluster",
  "[data-geometry-pair]",
];

const DEFAULT_TRACKS: GeometryTrackConfig[] = [
  { selector: '.basalt-description-list:not([data-form="stacked"])', row: ":scope > .basalt-description-item, :scope > div", label: ":scope > dt", value: ":scope > dd:first-of-type" },
  { selector: '.dlist:not([data-form="stacked"])', row: ":scope > div", label: ":scope > dt", value: ":scope > dd:first-of-type" },
  { selector: "[data-geometry-track]" },
];

const DEFAULT_GROUPS = [
  ".basalt-table-group",
  ".table-group",
  "[data-geometry-group]",
];

const DEFAULT_CONTAINERS: GeometryContainerConfig[] = [
  { selector: ".basalt-card, .card", inset: 20, head: ".basalt-card-title, :scope > h2, :scope > h3, :scope > div > h2, :scope > div > h3, [data-geometry-edge='head']", field: ".basalt-field, .field", seat: "[data-geometry-seat]", flatTable: ".basalt-table-container[data-flat], .table-wrap[data-flat]" },
  { selector: ".basalt-table-container:not([data-flat]), .table-wrap.panel:not([data-flat]), .basalt-panel-list, .basalt-callout, .callout, .basalt-code-block, .code-block, .panel:not(.table-wrap):not(.basalt-card):not(.card)", inset: 16, head: ".panel-head, [data-geometry-edge='head']", field: ".basalt-field, .field", seat: "[data-geometry-seat], .basalt-panel-row-lead" },
];

const DEFAULT_STATUS_MARKS = [
  ".basalt-badge[data-status]",
  ".badge[data-status]",
  ".status[data-status]",
  "[data-geometry-status]",
];

const DEFAULT_STACKS = [
  ".basalt-stack",
  ".stack",
  "form.basalt-form",
  "form.stack",
  "[data-geometry-stack]",
];

const DEFAULT_DENSITY_REGIONS = [
  "[data-geometry-density]",
  ".basalt-table-container",
  ".table-wrap",
];

function settleFrames(page: GeometryPage): Promise<void> {
  return page.evaluate(async () => {
    await document.fonts?.ready;
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  });
}

function normalizeTracks(tracks?: Array<string | GeometryTrackConfig>): GeometryTrackConfig[] {
  const extra = (tracks ?? []).map((t) => (typeof t === "string" ? { selector: t } : t));
  return [...DEFAULT_TRACKS, ...extra];
}

function normalizeGroups(groups?: Array<string | GeometryGroupConfig>): GeometryGroupConfig[] {
  const base = DEFAULT_GROUPS.map((selector) => ({ selector }));
  const extra = (groups ?? []).map((g) => (typeof g === "string" ? { selector: g } : g));
  return [...base, ...extra];
}

/**
 * Measure C3's controlled 2x raster ink clearance on designated prose cell(s) by clipping a PNG at device scale and decoding it on an
 * in-page canvas (no image dependency, same pattern as `measureHeadroom`).
 */
async function measureInkClearance(
  page: GeometryPage,
  proseSelector: string | undefined,
): Promise<{ readings: GeometryInkReading[]; failures: GeometryFailure[] }> {
  if (!page.screenshot) return { readings: [], failures: [] };

  const candidates = (await page.evaluate((selector: string | null) => {
    const vis = (el: Element | null) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return el.getClientRects().length > 0 && r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
    };
    const rowFloor = (table: Element): { row: number; density: "compact" | "default" | "comfortable" } => {
      const touch = matchMedia("(pointer: coarse)").matches || window.innerWidth < 720;
      if (touch) return { row: 44, density: "comfortable" };
      const host = table.closest("[data-row-density], [data-density]");
      const d = host?.getAttribute("data-row-density") ?? host?.getAttribute("data-density") ?? "";
      if (d === "compact") return { row: 32, density: "compact" };
      if (d === "comfortable") return { row: 44, density: "comfortable" };
      return { row: 40, density: "default" };
    };
    const isWrapTable = (table: HTMLTableElement): boolean => {
      if (!table.querySelector("colgroup > col")) return true;
      return table.hasAttribute("data-wraps") || table.hasAttribute("data-wrap") || Boolean(table.querySelector('col[data-type="text"], tbody td[data-wrap], tbody th[data-wrap]'));
    };
    const textLines = (el: Element): DOMRect[] => {
      const rects: DOMRect[] = [];
      const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      let node: Node | null;
      while ((node = walker.nextNode())) {
        if (!node.textContent?.trim()) continue;
        const parent = node.parentElement;
        if (!parent || parent.closest(".visually-hidden, .basalt-visually-hidden")) continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
      }
      return rects;
    };

    const picked: Array<{ cell: Element; table: HTMLTableElement }> = [];
    if (selector) {
      for (const el of document.querySelectorAll(selector)) {
        const table = el.closest("table");
        if (vis(el) && table && isWrapTable(table)) picked.push({ cell: el, table });
      }
    }
    if (!picked.length) {
      const seenDensity = new Set<string>();
      for (const table of document.querySelectorAll("table")) {
        if (!vis(table) || !isWrapTable(table)) continue;
        const { density } = rowFloor(table);
        if (seenDensity.has(density)) continue;
        const body = table.tBodies[0];
        if (!body) continue;
        let fallback: Element | null = null;
        for (const tr of body.rows) {
          if (!vis(tr) || tr.hasAttribute("data-empty")) continue;
          for (const cell of tr.cells) {
            if (!vis(cell)) continue;
            if (cell.querySelector(':scope > button, :scope > input, :scope > select, :scope > .basalt-checkbox, :scope > .basalt-row-actions')) continue;
            const ls = textLines(cell);
            if (!ls.length) continue;
            const distinctLines = new Set(ls.map((r) => Math.round(r.top / 4))).size;
            if (distinctLines >= 2 && (cell.hasAttribute("data-wrap") || !table.querySelector("colgroup > col"))) {
              picked.push({ cell, table });
              seenDensity.add(density);
              fallback = null;
              break;
            }
            if (!fallback && cell.hasAttribute("data-wrap")) fallback = cell;
          }
          if (seenDensity.has(density)) break;
        }
        if (!seenDensity.has(density) && fallback) {
          picked.push({ cell: fallback, table });
          seenDensity.add(density);
        }
      }
    }

    const pageW = document.documentElement.scrollWidth;
    const pageH = document.documentElement.scrollHeight;
    return picked.map(({ cell, table }) => {
      const rect = cell.getBoundingClientRect();
      const cs = getComputedStyle(cell);
      const padL = parseFloat(cs.paddingLeft) || 0;
      const padR = parseFloat(cs.paddingRight) || 0;
      const x = Math.max(0, Math.ceil(rect.left + window.scrollX + padL));
      const y = Math.max(0, Math.floor(rect.top + window.scrollY));
      const right = Math.min(pageW, Math.floor(rect.right + window.scrollX - padR));
      const bottom = Math.min(pageH, Math.ceil(rect.bottom + window.scrollY));
      const { row, density } = rowFloor(table);
      const label = table.getAttribute("aria-label") || table.closest("[aria-label]")?.getAttribute("aria-label") || "table";
      return {
        table: label,
        density,
        rowHeight: row,
        dpr: window.devicePixelRatio || 1,
        x,
        y,
        width: Math.max(0, right - x),
        height: Math.max(0, bottom - y),
      };
    });
  }, proseSelector ?? null)) as Array<{
    table: string;
    density: "compact" | "default" | "comfortable";
    rowHeight: number;
    dpr: number;
    x: number;
    y: number;
    width: number;
    height: number;
  }>;

  const readings: GeometryInkReading[] = [];
  const failures: GeometryFailure[] = [];

  for (const box of candidates) {
    if (box.width < 4 || box.height < 4) continue;
    const png = await page.screenshot({
      clip: { x: box.x, y: box.y, width: box.width, height: box.height },
      fullPage: true,
      scale: "device",
      type: "png",
      animations: "disabled",
    });
    let binary = "";
    for (let i = 0; i < png.length; i += 0x8000) binary += String.fromCharCode(...png.subarray(i, i + 0x8000));
    const measured = (await page.evaluate(async (input: { png: string; dpr: number }) => {
      const bytes = Uint8Array.from(atob(input.png), (c) => c.charCodeAt(0));
      const bitmap = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d", { willReadFrequently: true });
      if (!ctx) throw new Error("geometry check: no 2d canvas");
      ctx.drawImage(bitmap, 0, 0);
      const { data, width, height } = ctx.getImageData(0, 0, bitmap.width, bitmap.height);

      // Find the background colour as the most common RGB triple in the cell clip.
      const counts = new Map<number, number>();
      let bgKey = 0;
      let bgBest = -1;
      for (let i = 0; i < data.length; i += 4) {
        const key = (data[i]! << 16) | (data[i + 1]! << 8) | data[i + 2]!;
        const n = (counts.get(key) ?? 0) + 1;
        counts.set(key, n);
        if (n > bgBest) { bgBest = n; bgKey = key; }
      }
      const bgR = (bgKey >> 16) & 255;
      const bgG = (bgKey >> 8) & 255;
      const bgB = bgKey & 255;

      // A 1px hairline border/divider at the top or bottom edge is uniform across the entire row width.
      const edgeBand = Math.ceil(1.5 * input.dpr);
      const isUniformDividerRow = (y: number): boolean => {
        if (y >= edgeBand && y < height - edgeBand) return false;
        const rowOff = y * width * 4;
        const r0 = data[rowOff]!;
        const g0 = data[rowOff + 1]!;
        const b0 = data[rowOff + 2]!;
        for (let x = 1; x < width; x++) {
          const o = rowOff + x * 4;
          if (Math.abs(data[o]! - r0) > 4 || Math.abs(data[o + 1]! - g0) > 4 || Math.abs(data[o + 2]! - b0) > 4) return false;
        }
        return true;
      };

      let firstInk = -1;
      let lastInk = -1;
      for (let y = 0; y < height; y++) {
        if (isUniformDividerRow(y)) continue;
        let hasInk = false;
        const rowOff = y * width * 4;
        for (let x = 0; x < width; x++) {
          const o = rowOff + x * 4;
          const diff = Math.max(Math.abs(data[o]! - bgR), Math.abs(data[o + 1]! - bgG), Math.abs(data[o + 2]! - bgB));
          if (diff > 12) { hasInk = true; break; }
        }
        if (hasInk) {
          if (firstInk === -1) firstInk = y;
          lastInk = y;
        }
      }
      if (firstInk === -1) return null;
      return {
        topInk: +(firstInk / input.dpr).toFixed(2),
        bottomInk: +((height - 1 - lastInk) / input.dpr).toFixed(2),
      };
    }, { png: btoa(binary), dpr: box.dpr })) as { topInk: number; bottomInk: number } | null;

    if (!measured) continue;
    const minExpected = box.rowHeight <= 32
      ? GEOMETRY_TOLERANCES.inkClearance.compact
      : box.rowHeight >= 44
        ? GEOMETRY_TOLERANCES.inkClearance.comfortable
        : GEOMETRY_TOLERANCES.inkClearance.default;
    const reading: GeometryInkReading = {
      table: box.table,
      density: box.density,
      rowHeight: box.rowHeight,
      dpr: box.dpr,
      topInk: measured.topInk,
      bottomInk: measured.bottomInk,
      minExpected,
    };
    readings.push(reading);
    if (measured.topInk < minExpected) {
      failures.push({
        check: "C3",
        target: `${box.table} (${box.density})`,
        message: `2x raster top ink clearance ${measured.topInk}px is below ${minExpected}px`,
        actual: measured.topInk,
        expected: `>= ${minExpected}`,
      });
    }
    if (measured.bottomInk < minExpected) {
      failures.push({
        check: "C3",
        target: `${box.table} (${box.density})`,
        message: `2x raster bottom ink clearance ${measured.bottomInk}px is below ${minExpected}px`,
        actual: measured.bottomInk,
        expected: `>= ${minExpected}`,
      });
    }
  }

  return { readings, failures };
}

/**
 * Measure C1–C8, C10, 200% text clipping and forced-colours status marks on an already-open page.
 * `checkGeometry` calls this across every required viewport, theme and mode; call it directly on a page you set up yourself.
 */
export async function measureGeometry(page: GeometryPage, options: MeasureGeometryOptions = {}): Promise<MeasureGeometryResult> {
  const enabled = new Set<GeometryCheckId>(
    options.checks ?? (options.review ? ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8", "C10"] : ["C1", "C2", "C3", "C4", "C5", "C6", "C7", "C8"]),
  );
  const pairSelectors = [...DEFAULT_PAIRS, ...(options.pairs ?? [])];
  const tracks = normalizeTracks(options.tracks);
  const groups = normalizeGroups(options.groups);
  const containers = [...DEFAULT_CONTAINERS, ...(options.containers ?? [])];
  const statusMarks = [...DEFAULT_STATUS_MARKS, ...(options.statusMarks ?? [])];
  const enlargedText = Boolean(options.enlargedText);
  const forcedColors = Boolean(options.forcedColors);
  const skipCapCheck = Boolean(options.skipCapCheck);
  const theme: GeometryTheme = options.theme ?? "dark";

  await settleFrames(page);

  const domResult = (await page.evaluate(
    async (input: {
      enabled: GeometryCheckId[];
      pairSelectors: string[];
      tracks: GeometryTrackConfig[];
      groups: GeometryGroupConfig[];
      containers: GeometryContainerConfig[];
      frameEdge: { row: string; items: string[] } | null;
      review: GeometryReviewConfig | null;
      statusMarks: string[];
      enlargedText: boolean;
      forcedColors: boolean;
      skipCapCheck: boolean;
      theme: GeometryTheme;
    }) => {
      const active = new Set(input.enabled);
      const failures: GeometryFailure[] = [];
      const closedHeight: GeometryClosedHeight[] = [];

      const rectOf = (el: Element) => el.getBoundingClientRect();
      const isHiddenClass = (el: Element) => Boolean(el.closest(".visually-hidden, .basalt-visually-hidden"));
      const isVisible = (el: Element | null): el is Element => {
        if (!el || isHiddenClass(el)) return false;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        const r = rectOf(el);
        return el.getClientRects().length > 0 && r.width > 0 && r.height > 0;
      };
      const isRtl = (el: Element) => getComputedStyle(el).direction === "rtl";
      const describeEl = (el: Element): string => {
        const id = el.id ? `#${el.id}` : "";
        const label = el.getAttribute("aria-label");
        const tag = el.tagName.toLowerCase();
        const cls = typeof el.className === "string" && el.className.trim() ? `.${el.className.trim().split(/\s+/).slice(0, 2).join(".")}` : "";
        return label ? `${tag}${id}[aria-label="${label}"]` : `${tag}${id}${cls}`;
      };
      const textRects = (root: Element, { skipControls = false } = {}): DOMRect[] => {
        const rects: DOMRect[] = [];
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode())) {
          if (!node.textContent?.trim()) continue;
          const parent = node.parentElement;
          if (!parent || isHiddenClass(parent)) continue;
          if (skipControls && parent.closest('button, input, select, textarea, a.btn, a.basalt-button, .basalt-checkbox, .basalt-switch')) continue;
          const trimmed = node.textContent;
          const start = trimmed.search(/\S/);
          let end = trimmed.length;
          while (end > start && /\s/.test(trimmed[end - 1]!)) end--;
          const range = document.createRange();
          range.setStart(node, Math.max(0, start));
          range.setEnd(node, end);
          for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
        }
        return rects.sort((a, b) => a.top - b.top || a.left - b.left);
      };
      const isTransparentColor = (color: string): boolean => {
        if (!color || color === "transparent") return true;
        const m = /^rgba?\(([^)]+)\)$/.exec(color.replace(/\s+/g, " ").trim());
        if (!m) return false;
        const parts = m[1]!.split(/[,\s/]+/).filter(Boolean);
        return parts.length >= 4 && parseFloat(parts[3]!) === 0;
      };
      const isBareTextElement = (el: Element): boolean => {
        const cs = getComputedStyle(el);
        const padL = parseFloat(cs.paddingLeft) || 0;
        const padR = parseFloat(cs.paddingRight) || 0;
        const bL = parseFloat(cs.borderLeftWidth) || 0;
        const bR = parseFloat(cs.borderRightWidth) || 0;
        if (padL > 0 || padR > 0 || bL > 0 || bR > 0) return false;
        if (!isTransparentColor(cs.backgroundColor) || cs.backgroundImage !== "none") return false;
        if (el.matches("button, input, select, textarea, svg, img, .badge, .basalt-badge, .status")) return false;
        if (el.querySelector("button, input, select, textarea, svg, img, .badge, .basalt-badge, .status")) return false;
        return textRects(el).length > 0;
      };
      const resolveCssLength = (el: Element, prop: string): number | null => {
        const raw = getComputedStyle(el).getPropertyValue(prop).trim();
        if (!raw) return null;
        const probe = document.createElement("div");
        probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;height:0;width:var(${prop})`;
        el.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        return Number.isFinite(w) && w > 0 ? w : null;
      };
      const rowFloor = (table: Element): number => {
        if (matchMedia("(pointer: coarse)").matches || window.innerWidth < 720) return 44;
        const host = table.closest("[data-row-density], [data-density]");
        const d = host?.getAttribute("data-row-density") ?? host?.getAttribute("data-density") ?? "";
        if (d === "compact") return 32;
        if (d === "comfortable") return 44;
        return 40;
      };
      const visibleCols = (table: HTMLTableElement): HTMLTableColElement[] =>
        [...table.querySelectorAll<HTMLTableColElement>(":scope > colgroup > col")].filter((col) => !col.hidden && getComputedStyle(col).display !== "none");
      const isWrapTable = (table: HTMLTableElement): boolean => {
        const cols = visibleCols(table);
        if (cols.length === 0) return true;
        return table.hasAttribute("data-wraps") || table.hasAttribute("data-wrap") || Boolean(table.querySelector('col[data-type="text"], tbody td[data-wrap], tbody th[data-wrap]'));
      };
      const leafHeaderCount = (table: HTMLTableElement): number => {
        const head = table.tHead;
        if (!head || !head.rows.length) return 0;
        const grid: boolean[][] = [];
        let maxCol = 0;
        for (let r = 0; r < head.rows.length; r++) {
          grid[r] ??= [];
          let c = 0;
          for (const cell of head.rows[r]!.cells) {
            if (!isVisible(cell)) continue;
            while (grid[r]![c]) c++;
            const rs = Math.max(1, cell.rowSpan || 1);
            const cs = Math.max(1, cell.colSpan || 1);
            for (let dr = 0; dr < rs; dr++) {
              grid[r + dr] ??= [];
              for (let dc = 0; dc < cs; dc++) grid[r + dr]![c + dc] = true;
            }
            c += cs;
            if (c > maxCol) maxCol = c;
          }
        }
        return maxCol;
      };
      const isRemainderCol = (col: HTMLTableColElement): boolean => {
        const inlineW = col.style.width.trim();
        if (inlineW && inlineW !== "auto") return false;
        const computedW = getComputedStyle(col).width;
        return computedW === "auto" || computedW === "";
      };

      // ---- C1: Pair (facing border boxes 8 ± 0.5; bare text from last glyph advance; no whitespace text node between inline boxes) ----
      if (active.has("C1")) {
        const seen = new Set<Element>();
        for (const selector of input.pairSelectors) {
          for (const pair of document.querySelectorAll(selector)) {
            if (seen.has(pair) || !isVisible(pair)) continue;
            seen.add(pair);
            const rtl = isRtl(pair);
            const display = getComputedStyle(pair).display;
            const isFlexOrGrid = display.includes("flex") || display.includes("grid");

            // Whitespace-only text node check between two visible sibling elements.
            const nodes = [...pair.childNodes];
            for (let i = 0; i < nodes.length; i++) {
              const node = nodes[i]!;
              if (node.nodeType !== Node.TEXT_NODE || !node.textContent || node.textContent.trim() !== "") continue;
              let prevEl: Element | null = null;
              for (let p = i - 1; p >= 0; p--) {
                const candidate = nodes[p]!;
                if (candidate.nodeType === Node.ELEMENT_NODE && isVisible(candidate as Element)) { prevEl = candidate as Element; break; }
                if (candidate.nodeType === Node.TEXT_NODE && candidate.textContent?.trim()) break;
              }
              let nextEl: Element | null = null;
              for (let n = i + 1; n < nodes.length; n++) {
                const candidate = nodes[n]!;
                if (candidate.nodeType === Node.ELEMENT_NODE && isVisible(candidate as Element)) { nextEl = candidate as Element; break; }
                if (candidate.nodeType === Node.TEXT_NODE && candidate.textContent?.trim()) break;
              }
              if (prevEl && nextEl) {
                const range = document.createRange();
                range.selectNodeContents(node);
                const rects = [...range.getClientRects()].filter((r) => r.width > 0.1);
                if (!isFlexOrGrid || rects.length > 0) {
                  failures.push({
                    check: "C1",
                    target: describeEl(pair),
                    message: "whitespace-only text node renders between two inline boxes in a declared pair",
                    actual: rects[0] ? +rects[0].width.toFixed(2) : "whitespace node",
                    expected: "none",
                  });
                }
              }
            }

            // Collect visible direct members (elements and non-empty text nodes).
            type Member = {
              label: string;
              box: DOMRect;
              bareText: boolean;
              lastGlyphEdge: number;
              firstGlyphEdge: number;
            };
            const members: Member[] = [];
            for (const node of nodes) {
              if (node.nodeType === Node.TEXT_NODE) {
                const text = node.textContent ?? "";
                if (!text.trim()) continue;
                const start = text.search(/\S/);
                let end = text.length;
                while (end > start && /\s/.test(text[end - 1]!)) end--;
                const range = document.createRange();
                range.setStart(node, Math.max(0, start));
                range.setEnd(node, end);
                const rects = [...range.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
                if (!rects.length) continue;
                const first = rects[0]!;
                const last = rects[rects.length - 1]!;
                members.push({
                  label: `#text("${text.trim().slice(0, 20)}")`,
                  box: last,
                  bareText: true,
                  lastGlyphEdge: rtl ? last.left : last.right,
                  firstGlyphEdge: rtl ? first.right : first.left,
                });
              } else if (node.nodeType === Node.ELEMENT_NODE && isVisible(node as Element)) {
                const el = node as Element;
                const box = rectOf(el);
                const bare = isBareTextElement(el);
                const ls = bare ? textRects(el) : [];
                const last = ls[ls.length - 1];
                const first = ls[0];
                members.push({
                  label: describeEl(el),
                  box,
                  bareText: bare && Boolean(last),
                  lastGlyphEdge: bare && last ? (rtl ? last.left : last.right) : (rtl ? box.left : box.right),
                  firstGlyphEdge: bare && first ? (rtl ? first.right : first.left) : (rtl ? box.right : box.left),
                });
              }
            }

            for (let i = 0; i < members.length - 1; i++) {
              const a = members[i]!;
              const b = members[i + 1]!;
              // Only compare pairs on the same visual line.
              const overlapY = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
              if (overlapY <= 0) continue;
              const aEdge = a.bareText ? a.lastGlyphEdge : (rtl ? a.box.left : a.box.right);
              const bEdge = rtl ? b.box.right : b.box.left;
              const gap = +(rtl ? aEdge - bEdge : bEdge - aEdge).toFixed(2);
              if (Math.abs(gap - 8) > 0.5) {
                failures.push({
                  check: "C1",
                  target: `${describeEl(pair)} (${a.label} -> ${b.label})`,
                  message: `pair gap is ${gap}px (expected 8 ± 0.5)`,
                  actual: gap,
                  expected: "8 ± 0.5",
                });
              }
            }
          }
        }
      }

      // ---- C2: Track (value starts equal ± 0.5; label end to value start >= 16; stacked gap 2 ± 0.5) ----
      if (active.has("C2")) {
        const seenTrack = new Set<Element>();
        const groupEdges = new Map<string, Array<{ target: string; edge: number }>>();

        for (const cfg of input.tracks) {
          for (const track of document.querySelectorAll(cfg.selector)) {
            if (seenTrack.has(track) || !isVisible(track)) continue;
            seenTrack.add(track);
            const rtl = isRtl(track);
            const tRect = rectOf(track);
            const rowSel = cfg.row ?? ":scope > div, :scope > li";
            const labelSel = cfg.label ?? ":scope > dt, :scope > a";
            const valueSel = cfg.value ?? ":scope > dd:first-of-type, :scope > .status, :scope > .basalt-badge";
            const rows = [...track.querySelectorAll(rowSel)].filter(isVisible);
            const sideValueStarts: number[] = [];

            for (const row of rows) {
              const label = row.querySelector(labelSel);
              const value = row.querySelector(valueSel);
              if (!isVisible(label) || !isVisible(value)) continue;
              const lBox = rectOf(label);
              const vBox = rectOf(value);
              const sideBySide = rtl ? lBox.left >= vBox.right - 1 : vBox.left >= lBox.right - 1;
              const stacked = vBox.top >= lBox.bottom - 1 && !sideBySide;

              if (sideBySide) {
                const start = +(rtl ? tRect.right - vBox.right : vBox.left - tRect.left).toFixed(2);
                sideValueStarts.push(start);
                // On a description-list grid row (`dl > div`), check the grid's column-gap (16 ± 0.5) as well as label-end to value-start (>= 16).
                if (track.tagName === "DL") {
                  const rStyle = getComputedStyle(row);
                  if (rStyle.display.includes("grid")) {
                    const colGap = parseFloat(rStyle.columnGap);
                    if (Number.isFinite(colGap) && Math.abs(colGap - 16) > 0.5) {
                      failures.push({
                        check: "C2",
                        target: describeEl(track),
                        message: `description-list grid column-gap is ${colGap}px (expected 16 ± 0.5)`,
                        actual: +colGap.toFixed(2),
                        expected: "16 ± 0.5",
                      });
                    }
                  }
                }
                const ls = textRects(label);
                const labelEnd = rtl
                  ? Math.min(lBox.left, ...ls.map((r) => r.left))
                  : Math.max(lBox.right, ...ls.map((r) => r.right));
                const gap = +(rtl ? labelEnd - vBox.right : vBox.left - labelEnd).toFixed(2);
                if (gap < 16 - 0.01) {
                  failures.push({
                    check: "C2",
                    target: describeEl(track),
                    message: `track label-to-value gap is ${gap}px (expected at least 16)`,
                    actual: gap,
                    expected: ">= 16",
                  });
                }
                // Status label mark stays on the first line when the label wraps.
                const distinctLines = new Set(ls.map((r) => Math.round(r.top / 4))).size;
                if (distinctLines >= 2) {
                  const dot = label.querySelector(".basalt-badge-dot");
                  const firstLine = ls[0];
                  if (dot && isVisible(dot) && firstLine) {
                    const dBox = rectOf(dot);
                    const mid = dBox.top + dBox.height / 2;
                    if (mid < firstLine.top - 1 || mid > firstLine.bottom + 1) {
                      failures.push({
                        check: "C2",
                        target: describeEl(label),
                        message: `wrapping status label mark centre (${mid.toFixed(1)}) is off the first line [${firstLine.top.toFixed(1)}, ${firstLine.bottom.toFixed(1)}]`,
                        actual: +mid.toFixed(1),
                        expected: `[${firstLine.top.toFixed(1)}, ${firstLine.bottom.toFixed(1)}]`,
                      });
                    }
                  } else {
                    const statusEl = label.querySelector(".status[data-status]");
                    if (statusEl && isVisible(statusEl)) {
                      const align = getComputedStyle(statusEl).alignItems;
                      if (align !== "flex-start" && align !== "start") {
                        failures.push({
                          check: "C2",
                          target: describeEl(label),
                          message: `wrapping .status label uses align-items "${align}" (expected flex-start so the mark stays on line 1)`,
                          actual: align,
                          expected: "flex-start",
                        });
                      }
                    }
                  }
                }
              } else if (stacked) {
                const stackedGap = +(vBox.top - lBox.bottom).toFixed(2);
                if (Math.abs(stackedGap - 2) > 0.5) {
                  failures.push({
                    check: "C2",
                    target: describeEl(track),
                    message: `stacked track gap is ${stackedGap}px (expected 2 ± 0.5)`,
                    actual: stackedGap,
                    expected: "2 ± 0.5",
                  });
                }
              }
            }

            if (sideValueStarts.length >= 2) {
              const drift = +(Math.max(...sideValueStarts) - Math.min(...sideValueStarts)).toFixed(2);
              if (drift > 0.5) {
                failures.push({
                  check: "C2",
                  target: describeEl(track),
                  message: `track value starts drift by ${drift}px across rows (expected equal ± 0.5)`,
                  actual: drift,
                  expected: "<= 0.5",
                });
              }
            }

            if (sideValueStarts.length >= 1) {
              const edge = sideValueStarts[0]!;
              if (cfg.expectedValueEdge !== undefined && Math.abs(edge - cfg.expectedValueEdge) > 0.5) {
                failures.push({
                  check: "C2",
                  target: describeEl(track),
                  message: `track value edge is ${edge}px (expected ${cfg.expectedValueEdge} ± 0.5)`,
                  actual: edge,
                  expected: `${cfg.expectedValueEdge} ± 0.5`,
                });
              }
              const groupName = cfg.group ?? track.getAttribute("data-geometry-track-group");
              if (groupName) {
                const list = groupEdges.get(groupName) ?? [];
                list.push({ target: describeEl(track), edge });
                groupEdges.set(groupName, list);
              }
            }
          }
        }

        for (const [groupName, list] of groupEdges) {
          if (list.length < 2) continue;
          const edges = list.map((x) => x.edge);
          const drift = +(Math.max(...edges) - Math.min(...edges)).toFixed(2);
          if (drift > 0.5) {
            failures.push({
              check: "C2",
              target: `track-group:${groupName}`,
              message: `adjacent tracks in group "${groupName}" drift by ${drift}px (${list.map((x) => `${x.target}=${x.edge}`).join(", ")})`,
              actual: drift,
              expected: "<= 0.5",
            });
          }
        }
      }

      // ---- C3: Text clearance (wrap tables: (row - 18) / 2 - 0.5; typed non-wrap: shipped floor; controls excluded) ----
      if (active.has("C3") && !input.enlargedText) {
        for (const table of document.querySelectorAll("table")) {
          if (!isVisible(table)) continue;
          const wraps = isWrapTable(table);
          const row = rowFloor(table);
          const flat = Boolean(table.closest("[data-flat]"));
          const label = describeEl(table.closest("[aria-label]") ?? table);
          const body = table.tBodies[0];
          if (!body) continue;

          for (let ri = 0; ri < body.rows.length; ri++) {
            const tr = body.rows[ri]!;
            if (!isVisible(tr) || tr.hasAttribute("data-empty")) continue;
            for (let ci = 0; ci < tr.cells.length; ci++) {
              const cell = tr.cells[ci]!;
              if (!isVisible(cell)) continue;
              // Controls are not measured in C3 (checked in C4 and C6).
              if (cell.querySelector(':scope > button, :scope > input, :scope > select, :scope > textarea, :scope > a.btn, :scope > a.basalt-button, :scope > .basalt-checkbox, :scope > .basalt-switch, :scope > .basalt-row-actions')) continue;
              const ls = textRects(cell, { skipControls: true });
              if (!ls.length) continue;
              const cRect = rectOf(cell);
              const topClear = +(ls[0]!.top - cRect.top).toFixed(2);
              const bottomClear = +(cRect.bottom - Math.max(...ls.map((r) => r.bottom))).toFixed(2);
              const hasCall = Boolean(cell.querySelector(".basalt-table-call, .table-call"));
              const minClear = wraps
                ? (row - 18) / 2 - 0.5
                : (hasCall || flat ? (row <= 32 && !hasCall ? (row - 18) / 2 : 8) : Math.min(8, (row - 18) / 2)) - 0.5;
              if (topClear < minClear) {
                failures.push({
                  check: "C3",
                  target: `${label} r${ri + 1}c${ci + 1}`,
                  message: `top text clearance is ${topClear}px (expected >= ${minClear} for row ${row})`,
                  actual: topClear,
                  expected: `>= ${minClear}`,
                });
              }
              if (bottomClear < minClear) {
                failures.push({
                  check: "C3",
                  target: `${label} r${ri + 1}c${ci + 1}`,
                  message: `bottom text clearance is ${bottomClear}px (expected >= ${minClear} for row ${row})`,
                  actual: bottomClear,
                  expected: `>= ${minClear}`,
                });
              }
            }
          }
        }
      }

      // ---- C4: First line, in wrap tables (centre of each cell's first text line or control/badge box within 1px) ----
      if (active.has("C4") && !input.enlargedText) {
        const BOX_SELECTOR = ':scope > button, :scope > a.btn, :scope > a.basalt-button, :scope > .basalt-checkbox, :scope > input:not([type="hidden"]), :scope > select, :scope > .basalt-switch, :scope > .basalt-row-actions > button, :scope > .basalt-badge[data-variant="outline"], :scope > .badge';
        for (const table of document.querySelectorAll("table")) {
          if (!isVisible(table) || !isWrapTable(table)) continue;
          const label = describeEl(table.closest("[aria-label]") ?? table);
          const body = table.tBodies[0];
          if (!body) continue;

          for (let ri = 0; ri < body.rows.length; ri++) {
            const tr = body.rows[ri]!;
            if (!isVisible(tr) || tr.hasAttribute("data-empty")) continue;
            const trTop = rectOf(tr).top;
            const centres: number[] = [];
            for (const cell of tr.cells) {
              if (!isVisible(cell)) continue;
              // Read control / badge box BEFORE checking text lines so icon-only button cells are never skipped.
              const boxEl = cell.querySelector(BOX_SELECTOR);
              if (boxEl && isVisible(boxEl)) {
                const b = rectOf(boxEl);
                centres.push(b.top + b.height / 2 - trTop);
                continue;
              }
              const ls = textRects(cell);
              if (ls.length) centres.push(ls[0]!.top + ls[0]!.height / 2 - trTop);
            }
            if (centres.length >= 2) {
              const spread = +(Math.max(...centres) - Math.min(...centres)).toFixed(2);
              if (spread > 1) {
                failures.push({
                  check: "C4",
                  target: `${label} r${ri + 1}`,
                  message: `first-line centre spread across row is ${spread}px (expected <= 1)`,
                  actual: spread,
                  expected: "<= 1",
                });
              }
            }
          }
        }
      }

      // ---- C5: Columns, in typed tables ----
      if (active.has("C5")) {
        for (const table of document.querySelectorAll("table")) {
          if (!isVisible(table)) continue;
          const cols = visibleCols(table);
          if (!cols.length) continue; // untyped plain table is out of scope for C5
          const label = describeEl(table.closest("[aria-label]") ?? table);
          const rtl = isRtl(table);

          if (getComputedStyle(table).tableLayout !== "fixed") {
            failures.push({
              check: "C5",
              target: label,
              message: `typed table has table-layout "${getComputedStyle(table).tableLayout}" (expected "fixed")`,
              actual: getComputedStyle(table).tableLayout,
              expected: "fixed",
            });
          }

          const colSpans = cols.reduce((sum, c) => sum + Math.max(1, c.span || 1), 0);
          const leaves = leafHeaderCount(table);
          if (leaves > 0 && colSpans !== leaves) {
            failures.push({
              check: "C5",
              target: label,
              message: `col span total (${colSpans}) does not equal leaf headers (${leaves})`,
              actual: colSpans,
              expected: leaves,
            });
          }

          const remainders = cols.map((col, idx) => ({ col, idx })).filter(({ col }) => isRemainderCol(col));
          if (remainders.length !== 1) {
            failures.push({
              check: "C5",
              target: label,
              message: `typed table has ${remainders.length} visible column(s) with no width (expected 1)`,
              actual: remainders.length,
              expected: 1,
            });
          } else {
            const remType = remainders[0]!.col.dataset.type;
            const hasVisibleText = cols.some((c) => c.dataset.type === "text");
            const hasVisibleName = cols.some((c) => c.dataset.type === "name");
            if (hasVisibleText && remType && remType !== "text") {
              failures.push({
                check: "C5",
                target: label,
                message: `remainder column is "${remType}" while a visible "text" column exists`,
                actual: remType,
                expected: "text",
              });
            } else if (!hasVisibleText && hasVisibleName && remType && remType !== "name") {
              failures.push({
                check: "C5",
                target: label,
                message: `remainder column is "${remType}" with no visible "text" column (expected "name")`,
                actual: remType,
                expected: "name",
              });
            }
          }

          // At most one wrapping column.
          const wrapCols = new Set<number>();
          cols.forEach((col, i) => { if (col.dataset.type === "text") wrapCols.add(i); });
          const body = table.tBodies[0];
          if (body) {
            for (const tr of body.rows) {
              if (!isVisible(tr) || tr.hasAttribute("data-empty")) continue;
              [...tr.cells].forEach((cell, i) => {
                if (!isVisible(cell)) return;
                if (cell.hasAttribute("data-wrap") || cell.querySelector(".basalt-table-call, .table-call")) {
                  wrapCols.add(i);
                } else {
                  const ws = getComputedStyle(cell).whiteSpace;
                  if (ws === "normal" || ws === "pre-wrap" || ws === "break-spaces") {
                    const ls = textRects(cell, { skipControls: true });
                    const distinct = new Set(ls.map((r) => Math.round(r.top / 4))).size;
                    if (distinct > 1) wrapCols.add(i);
                  }
                }
              });
            }
          }
          if (wrapCols.size > 1) {
            failures.push({
              check: "C5",
              target: label,
              message: `typed table has ${wrapCols.size} wrapping columns (expected at most 1)`,
              actual: wrapCols.size,
              expected: "<= 1",
            });
          }

          // Numeric cells end-aligned and tabular.
          const numericCols = new Set<number>();
          cols.forEach((col, i) => { if (col.dataset.type === "number") numericCols.add(i); });
          if (table.tHead?.rows[0]) {
            [...table.tHead.rows[0].cells].forEach((th, i) => {
              if (th.hasAttribute("data-numeric")) numericCols.add(i);
            });
          }
          const endAligns = rtl ? new Set(["left", "end"]) : new Set(["right", "end"]);
          for (const row of table.rows) {
            if (!isVisible(row) || row.hasAttribute("data-empty")) continue;
            const inBody = row.parentElement?.tagName === "TBODY";
            [...row.cells].forEach((cell, i) => {
              if (!isVisible(cell)) return;
              if (!numericCols.has(i) && !cell.hasAttribute("data-numeric")) return;
              const cs = getComputedStyle(cell);
              if (!endAligns.has(cs.textAlign)) {
                failures.push({
                  check: "C5",
                  target: `${label} col ${i + 1}`,
                  message: `numeric cell text-align is "${cs.textAlign}" (expected end-aligned)`,
                  actual: cs.textAlign,
                  expected: rtl ? "left/end" : "right/end",
                });
              }
              if (inBody && !cs.fontVariantNumeric.includes("tabular-nums")) {
                failures.push({
                  check: "C5",
                  target: `${label} col ${i + 1}`,
                  message: `numeric body cell font-variant-numeric is "${cs.fontVariantNumeric}" (expected tabular-nums)`,
                  actual: cs.fontVariantNumeric,
                  expected: "tabular-nums",
                });
              }
            });
          }

          // Owner answer 1(a): standalone table declaring no text column is capped at fixed columns + 320 for the name.
          const inGroup = Boolean(table.closest(".basalt-table-group, .table-group, [data-geometry-group]"));
          const hasTypedCols = cols.some((c) => Boolean(c.dataset.type));
          const declaresNoText = table.hasAttribute("data-no-text") || Boolean(table.closest("[data-no-text]")) || (hasTypedCols && !cols.some((c) => c.dataset.type === "text") && !table.hasAttribute("data-declares-text"));
          if (!input.skipCapCheck && declaresNoText && !inGroup && !table.closest("[data-flat]")) {
            let fixedSum = 0;
            let allFixedReadable = true;
            for (const col of cols) {
              if (isRemainderCol(col)) continue;
              const w = parseFloat(getComputedStyle(col).width);
              if (Number.isFinite(w) && w > 0) fixedSum += w;
              else allFixedReadable = false;
            }
            if (allFixedReadable && fixedSum > 0) {
              const tW = +rectOf(table).width.toFixed(1);
              const cap = fixedSum + 320;
              if (tW > cap + 1) {
                failures.push({
                  check: "C5",
                  target: label,
                  message: `table with no text column is ${tW}px wide (exceeds 1(a) cap ${cap}px = fixed ${fixedSum} + 320)`,
                  actual: tW,
                  expected: `<= ${cap}`,
                });
              }
            }
          }
        }
      }

      // ---- C6: Fit under WCAG 1.4.12 text spacing ----
      if (active.has("C6") && !input.enlargedText) {
        const wcag = document.createElement("style");
        wcag.setAttribute("data-basalt-geometry-wcag", "");
        wcag.textContent = "* { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.5 !important; } p { margin-bottom: 2em !important; }";
        document.head.append(wcag);
        try {
          await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
          for (const table of document.querySelectorAll("table")) {
            if (!isVisible(table)) continue;
            const cols = visibleCols(table);
            if (!cols.length) continue;
            const label = describeEl(table.closest("[aria-label]") ?? table);

            // Header labels fit inside their insets (leaving room for the 16px sort seat when sortable).
            if (table.tHead) {
              for (const tr of table.tHead.rows) {
                if (!isVisible(tr)) continue;
                [...tr.cells].forEach((th, i) => {
                  if (!isVisible(th)) return;
                  if (th.scrollWidth > th.clientWidth + 1) {
                    failures.push({
                      check: "C6",
                      target: `${label} header col ${i + 1}`,
                      message: `header "${th.textContent?.trim().slice(0, 30)}" overflows under WCAG 1.4.12 (${th.scrollWidth} > ${th.clientWidth})`,
                      actual: th.scrollWidth,
                      expected: `<= ${th.clientWidth}`,
                    });
                  }
                  const sortLabel = th.querySelector(".basalt-sort-label");
                  if (sortLabel && isVisible(sortLabel) && sortLabel.scrollWidth > sortLabel.clientWidth + 1) {
                    failures.push({
                      check: "C6",
                      target: `${label} sort header col ${i + 1}`,
                      message: `sortable header label overflows under WCAG 1.4.12 (${sortLabel.scrollWidth} > ${sortLabel.clientWidth})`,
                      actual: sortLabel.scrollWidth,
                      expected: `<= ${sortLabel.clientWidth}`,
                    });
                  }
                });
              }
            }

            // Fixed-form body cells fit inside insets; controls fit inside their cell's border box and inline insets.
            const body = table.tBodies[0];
            if (body) {
              for (let ri = 0; ri < body.rows.length; ri++) {
                const tr = body.rows[ri]!;
                if (!isVisible(tr) || tr.hasAttribute("data-empty")) continue;
                [...tr.cells].forEach((cell, i) => {
                  if (!isVisible(cell)) return;
                  const col = cols[i];
                  const colType = col?.dataset.type ?? "";
                  const fixedForm = Boolean(col && !isRemainderCol(col) && colType !== "name" && colType !== "text" && !cell.hasAttribute("data-wrap"));
                  if (fixedForm && cell.scrollWidth > cell.clientWidth + 1) {
                    failures.push({
                      check: "C6",
                      target: `${label} r${ri + 1}c${i + 1} (${colType || "fixed"})`,
                      message: `fixed-form cell "${cell.textContent?.trim().slice(0, 30)}" overflows under WCAG 1.4.12 (${cell.scrollWidth} > ${cell.clientWidth})`,
                      actual: cell.scrollWidth,
                      expected: `<= ${cell.clientWidth}`,
                    });
                  }

                  const controls = cell.querySelectorAll(':scope > button, :scope > a.btn, :scope > a.basalt-button, :scope > input:not([type="hidden"]), :scope > select, :scope > .basalt-checkbox, :scope > .basalt-switch, :scope > .basalt-row-actions > button');
                  if (controls.length) {
                    const cr = rectOf(cell);
                    const cs = getComputedStyle(cell);
                    const inL = cr.left + (parseFloat(cs.paddingLeft) || 0);
                    const inR = cr.right - (parseFloat(cs.paddingRight) || 0);
                    for (const ctrl of controls) {
                      if (!isVisible(ctrl)) continue;
                      const br = rectOf(ctrl);
                      if (br.left < inL - 0.5 || br.right > inR + 0.5) {
                        failures.push({
                          check: "C6",
                          target: `${label} r${ri + 1}c${i + 1}`,
                          message: `control hit box [${br.left.toFixed(1)}, ${br.right.toFixed(1)}] overflows cell insets [${inL.toFixed(1)}, ${inR.toFixed(1)}] under WCAG 1.4.12`,
                          actual: +br.width.toFixed(1),
                          expected: `<= ${(inR - inL).toFixed(1)}`,
                        });
                      }
                      if (br.top < cr.top - 0.5 || br.bottom > cr.bottom + 0.5) {
                        failures.push({
                          check: "C6",
                          target: `${label} r${ri + 1}c${i + 1}`,
                          message: `control hit box overflows cell block bounds [${cr.top.toFixed(1)}, ${cr.bottom.toFixed(1)}]`,
                          actual: +br.height.toFixed(1),
                          expected: `<= ${cr.height.toFixed(1)}`,
                        });
                      }
                      if (ctrl.scrollWidth > ctrl.clientWidth + 1) {
                        failures.push({
                          check: "C6",
                          target: `${label} r${ri + 1}c${i + 1}`,
                          message: `control label overflows its button under WCAG 1.4.12 (${ctrl.scrollWidth} > ${ctrl.clientWidth})`,
                          actual: ctrl.scrollWidth,
                          expected: `<= ${ctrl.clientWidth}`,
                        });
                      }
                    }
                  }
                });
              }
            }
          }
        } finally {
          wcag.remove();
        }
      }

      // ---- C7: TableGroup (equal widths; shared slots equal start and end from own table's start ± 0.5) ----
      if (active.has("C7")) {
        const seenGroup = new Set<Element>();
        for (const cfg of input.groups) {
          for (const group of document.querySelectorAll(cfg.selector)) {
            if (seenGroup.has(group) || !isVisible(group)) continue;
            seenGroup.add(group);
            const tables = [...group.querySelectorAll("table")].filter(isVisible) as HTMLTableElement[];
            if (tables.length < 2) continue;
            const gLabel = describeEl(group);
            const widths = tables.map((t) => +rectOf(t).width.toFixed(2));
            const widthDrift = +(Math.max(...widths) - Math.min(...widths)).toFixed(2);
            if (widthDrift > 0.5) {
              failures.push({
                check: "C7",
                target: gLabel,
                message: `grouped table widths drift by ${widthDrift}px (${widths.join(", ")})`,
                actual: widthDrift,
                expected: "<= 0.5",
              });
            }

            // Schema after name column.
            const schemas = tables.map((t) => visibleCols(t).slice(1).map((c) => c.dataset.type ?? ""));
            const sameSchema = schemas.every((s) => s.length === schemas[0]!.length && s.every((v, i) => v === schemas[0]![i]));

            // Measure slot start and end relative to each table's own start.
            const slotEdges = (table: HTMLTableElement, idx: number): { start: number; end: number } | null => {
              const row = table.tHead?.rows[table.tHead.rows.length - 1] ?? table.tBodies[0]?.rows[0];
              const cell = row?.cells[idx];
              if (!cell || !isVisible(cell)) return null;
              const tr = rectOf(table);
              const cr = rectOf(cell);
              const rtl = isRtl(table);
              return {
                start: +(rtl ? tr.right - cr.right : cr.left - tr.left).toFixed(2),
                end: +(rtl ? tr.right - cr.left : cr.right - tr.left).toFixed(2),
              };
            };

            if (sameSchema) {
              const count = visibleCols(tables[0]!).length || (tables[0]!.tHead?.rows[0]?.cells.length ?? 0);
              for (let s = 0; s < count; s++) {
                const edges = tables.map((t) => slotEdges(t, s)).filter((x): x is { start: number; end: number } => Boolean(x));
                if (edges.length < 2) continue;
                const sDrift = +(Math.max(...edges.map((e) => e.start)) - Math.min(...edges.map((e) => e.start))).toFixed(2);
                const eDrift = +(Math.max(...edges.map((e) => e.end)) - Math.min(...edges.map((e) => e.end))).toFixed(2);
                if (sDrift > 0.5 || eDrift > 0.5) {
                  failures.push({
                    check: "C7",
                    target: `${gLabel} slot ${s + 1}`,
                    message: `shared slot ${s + 1} drifts by start=${sDrift}px, end=${eDrift}px (expected <= 0.5)`,
                    actual: Math.max(sDrift, eDrift),
                    expected: "<= 0.5",
                  });
                }
              }
            } else {
              // Unlike schemas always share the name's start (slot 0 start), plus any explicitly named slots.
              const nameStarts = tables.map((t) => slotEdges(t, 0)?.start).filter((x): x is number => x !== undefined);
              if (nameStarts.length >= 2) {
                const drift = +(Math.max(...nameStarts) - Math.min(...nameStarts)).toFixed(2);
                if (drift > 0.5) {
                  failures.push({
                    check: "C7",
                    target: `${gLabel} name start`,
                    message: `unlike-schema group name start drifts by ${drift}px (expected <= 0.5)`,
                    actual: drift,
                    expected: "<= 0.5",
                  });
                }
              }

              const declaredIndices = cfg.sharedSlots ??
                (group.getAttribute("data-shared-slots")
                  ?.split(",")
                  .map((s) => Number(s.trim()))
                  .filter((n) => Number.isInteger(n) && n >= 0) ?? []);
              for (const s of declaredIndices) {
                const edges = tables.map((t) => slotEdges(t, s)).filter((x): x is { start: number; end: number } => Boolean(x));
                if (edges.length < 2) continue;
                const sDrift = +(Math.max(...edges.map((e) => e.start)) - Math.min(...edges.map((e) => e.start))).toFixed(2);
                const eDrift = +(Math.max(...edges.map((e) => e.end)) - Math.min(...edges.map((e) => e.end))).toFixed(2);
                if (sDrift > 0.5 || eDrift > 0.5) {
                  failures.push({
                    check: "C7",
                    target: `${gLabel} shared slot ${s + 1}`,
                    message: `named shared slot ${s + 1} drifts by start=${sDrift}px, end=${eDrift}px (expected <= 0.5)`,
                    actual: Math.max(sDrift, eDrift),
                    expected: "<= 0.5",
                  });
                }
              }

              // Also check slots explicitly named via `col[data-slot="..."]` across tables.
              const bySlotName = new Map<string, Array<{ start: number; end: number }>>();
              for (const t of tables) {
                visibleCols(t).forEach((col, idx) => {
                  const name = col.dataset.slot;
                  if (!name) return;
                  const edge = slotEdges(t, idx);
                  if (!edge) return;
                  const list = bySlotName.get(name) ?? [];
                  list.push(edge);
                  bySlotName.set(name, list);
                });
              }
              for (const [name, edges] of bySlotName) {
                if (edges.length < 2) continue;
                const sDrift = +(Math.max(...edges.map((e) => e.start)) - Math.min(...edges.map((e) => e.start))).toFixed(2);
                const eDrift = +(Math.max(...edges.map((e) => e.end)) - Math.min(...edges.map((e) => e.end))).toFixed(2);
                if (sDrift > 0.5 || eDrift > 0.5) {
                  failures.push({
                    check: "C7",
                    target: `${gLabel} slot "${name}"`,
                    message: `named slot "${name}" drifts by start=${sDrift}px, end=${eDrift}px (expected <= 0.5)`,
                    actual: Math.max(sDrift, eDrift),
                    expected: "<= 0.5",
                  });
                }
              }
            }
          }
        }
      }

      // ---- C8: Content edge (head, field, leading seat and flat table's first cell from container's inner rim: inset ± 0.5) ----
      if (active.has("C8")) {
        const seenContainer = new Set<Element>();
        for (const cfg of input.containers) {
          for (const box of document.querySelectorAll(cfg.selector)) {
            if (seenContainer.has(box) || !isVisible(box)) continue;
            seenContainer.add(box);
            const rtl = isRtl(box);
            const bRect = rectOf(box);
            const bStyle = getComputedStyle(box);
            const borderStart = parseFloat(rtl ? bStyle.borderRightWidth : bStyle.borderLeftWidth) || 0;
            const borderEnd = parseFloat(rtl ? bStyle.borderLeftWidth : bStyle.borderRightWidth) || 0;
            const rimStart = rtl ? bRect.right - borderStart : bRect.left + borderStart;
            const rimEnd = rtl ? bRect.left + borderEnd : bRect.right - borderEnd;
            const inset = resolveCssLength(box, "--basalt-content-inset") ?? cfg.inset ?? 16;
            const cLabel = describeEl(box);

            const checkStartOffset = (el: Element, role: string, preferSeat = false) => {
              let startEdge: number | null = null;
              if (preferSeat) {
                const r = rectOf(el);
                startEdge = rtl ? r.right : r.left;
              } else {
                const seat = el.querySelector("[data-geometry-seat]");
                if (seat && isVisible(seat)) {
                  const r = rectOf(seat);
                  startEdge = rtl ? r.right : r.left;
                } else {
                  const ls = textRects(el);
                  if (ls.length) startEdge = rtl ? ls[0]!.right : ls[0]!.left;
                  else {
                    const r = rectOf(el);
                    startEdge = rtl ? r.right : r.left;
                  }
                }
              }
              if (startEdge === null) return;
              const offset = +(rtl ? rimStart - startEdge : startEdge - rimStart).toFixed(2);
              if (Math.abs(offset - inset) > 0.5) {
                failures.push({
                  check: "C8",
                  target: `${cLabel} (${role})`,
                  message: `content edge offset is ${offset}px from container inner rim (expected ${inset} ± 0.5)`,
                  actual: offset,
                  expected: `${inset} ± 0.5`,
                });
              }
            };

            if (cfg.head) {
              const head = box.querySelector(cfg.head);
              if (head && isVisible(head) && head.closest(cfg.selector) === box) checkStartOffset(head, "head");
            }
            if (cfg.field) {
              for (const field of box.querySelectorAll(cfg.field)) {
                if (!isVisible(field) || field.closest(cfg.selector) !== box) continue;
                const lbl = field.querySelector("label, .basalt-label, .label");
                if (lbl && isVisible(lbl)) checkStartOffset(lbl, "field label");
              }
            }
            if (cfg.seat) {
              for (const seat of box.querySelectorAll(cfg.seat)) {
                if (!isVisible(seat) || seat.closest(cfg.selector) !== box) continue;
                checkStartOffset(seat, "leading seat", true);
              }
            }
            if (cfg.flatTable) {
              for (const wrap of box.querySelectorAll(cfg.flatTable)) {
                if (!isVisible(wrap) || wrap.closest(cfg.selector) !== box) continue;
                const table = wrap.querySelector("table");
                if (!table || !isVisible(table)) continue;
                const thead = table.tHead;
                if (thead && isVisible(thead)) {
                  const tr = rectOf(thead);
                  const bandStartDiff = +(Math.abs((rtl ? tr.right : tr.left) - rimStart)).toFixed(2);
                  const bandEndDiff = +(Math.abs((rtl ? tr.left : tr.right) - rimEnd)).toFixed(2);
                  if (bandStartDiff > 0.5 || bandEndDiff > 0.5) {
                    failures.push({
                      check: "C8",
                      target: `${cLabel} (flat table band)`,
                      message: `flat table header band misses container inner rim by start=${bandStartDiff}px, end=${bandEndDiff}px (expected 0 ± 0.5)`,
                      actual: Math.max(bandStartDiff, bandEndDiff),
                      expected: "0 ± 0.5",
                    });
                  }
                  const firstHeadCell = thead.rows[0]?.cells[0];
                  if (firstHeadCell && isVisible(firstHeadCell)) checkStartOffset(firstHeadCell, "flat table head");
                }
                const firstBodyCell = table.tBodies[0]?.rows[0]?.cells[0];
                if (firstBodyCell && isVisible(firstBodyCell)) checkStartOffset(firstBodyCell, "flat table first cell");
                const lastBodyCell = table.tBodies[0]?.rows[0]?.cells[table.tBodies[0]!.rows[0]!.cells.length - 1];
                if (lastBodyCell && isVisible(lastBodyCell)) {
                  const lcs = getComputedStyle(lastBodyCell);
                  const padEnd = +(parseFloat(rtl ? lcs.paddingLeft : lcs.paddingRight) || 0).toFixed(2);
                  if (Math.abs(padEnd - inset) > 0.5) {
                    failures.push({
                      check: "C8",
                      target: `${cLabel} (flat table last cell)`,
                      message: `flat table last cell inline-end padding is ${padEnd}px (expected ${inset} ± 0.5)`,
                      actual: padEnd,
                      expected: `${inset} ± 0.5`,
                    });
                  }
                }
              }
            }
          }
        }

        // Frame edge: unboxed elements on the page row's content start.
        if (input.frameEdge) {
          const row = document.querySelector(input.frameEdge.row);
          if (row && isVisible(row)) {
            const rtl = isRtl(row);
            const rRect = rectOf(row);
            const rStyle = getComputedStyle(row);
            const frameStart = rtl ? rRect.right - (parseFloat(rStyle.paddingRight) || 0) : rRect.left + (parseFloat(rStyle.paddingLeft) || 0);
            for (const sel of input.frameEdge.items) {
              for (const item of row.querySelectorAll(sel)) {
                if (!isVisible(item)) continue;
                const r = rectOf(item);
                const drift = +(Math.abs((rtl ? r.right : r.left) - frameStart)).toFixed(2);
                if (drift > 0.5) {
                  failures.push({
                    check: "C8",
                    target: describeEl(item),
                    message: `frame edge drifts by ${drift}px from page row start (expected 0 ± 0.5)`,
                    actual: drift,
                    expected: "0 ± 0.5",
                  });
                }
              }
            }
          }
        }
      }

      // ---- C10: Review page (first-screen membership, keyboard reachability of notes & Copy, no sideways scroll, report closed height) ----
      if (active.has("C10") && input.review) {
        const rv = input.review;
        const overflowX = document.documentElement.scrollWidth > window.innerWidth + 0.5;
        if (overflowX) {
          failures.push({
            check: "C10",
            target: "document",
            message: `sideways page scroll: scrollWidth ${document.documentElement.scrollWidth} > innerWidth ${window.innerWidth}`,
            actual: document.documentElement.scrollWidth,
            expected: `<= ${window.innerWidth}`,
          });
        }

        // Closed height is reported, never failed (decision §1).
        const ref = window.innerWidth >= 1024 ? 2700 : 4220;
        closedHeight.push({ width: window.innerWidth, height: document.documentElement.scrollHeight, reference: ref, theme: input.theme });

        // First-screen membership applies at default text and yields under 200% text.
        if (!input.enlargedText) {
          const onFirstScreen = (sel: string | undefined, name: string, { all = false, maxCount }: { all?: boolean; maxCount?: number } = {}) => {
            if (!sel) return;
            const els = [...document.querySelectorAll(sel)].filter(isVisible);
            if (!els.length) {
              failures.push({ check: "C10", target: name, message: `first-screen element "${name}" (${sel}) is missing or hidden`, actual: 0, expected: ">= 1" });
              return;
            }
            if (maxCount !== undefined && els.length > maxCount) {
              failures.push({ check: "C10", target: name, message: `${name} has ${els.length} items (expected at most ${maxCount})`, actual: els.length, expected: `<= ${maxCount}` });
            }
            const targets = all ? els : [els[0]!];
            for (const el of targets) {
              const r = rectOf(el);
              if (r.top < -0.5 || r.bottom + window.scrollY > window.innerHeight + 0.5) {
                failures.push({
                  check: "C10",
                  target: `${name} (${describeEl(el)})`,
                  message: `"${name}" falls outside the first screen [${r.top.toFixed(1)}, ${(r.bottom + window.scrollY).toFixed(1)}] at viewport height ${window.innerHeight}`,
                  actual: +(r.bottom + window.scrollY).toFixed(1),
                  expected: `<= ${window.innerHeight}`,
                });
              }
            }
          };

          onFirstScreen(rv.title ?? "h1", "title");
          onFirstScreen(rv.lead ?? ".lead, .basalt-lead", "lead");
          onFirstScreen(rv.indexItems, "question index", { all: true });
          onFirstScreen(rv.indexStates, "question index states", { all: true });
          if (window.innerWidth >= 1024) {
            onFirstScreen(rv.figures, "headline figures", { all: true, maxCount: 4 });
            const allAsks = rv.questionAsks ? [...document.querySelectorAll(rv.questionAsks)].filter(isVisible) : [];
            if (allAsks.length >= 2 && allAsks.length <= 3) {
              // Owner answer 2(a): on a page of 2 or 3 questions, every ask and its choices sit side by side on the 1440×900 first screen.
              onFirstScreen(rv.questionAsks, "all question asks (2–3 question page)", { all: true });
              onFirstScreen(rv.questionChoices ?? rv.firstQuestionChoices, "all question choices (2–3 question page)", { all: true });
            } else {
              onFirstScreen(rv.firstQuestionAsk ?? rv.questionAsks, "first question ask");
              onFirstScreen(rv.firstQuestionChoices ?? rv.questionChoices, "first question choices", { all: true });
            }
          }
        }

        // Supporting sections and copied answer text start closed (owner answer 3(a)).
        if (rv.supportingDetails) {
          for (const d of document.querySelectorAll(rv.supportingDetails)) {
            if (d instanceof HTMLDetailsElement && d.open) {
              failures.push({ check: "C10", target: describeEl(d), message: "supporting section starts open (expected closed under 3(a))", actual: "open", expected: "closed" });
            }
          }
        }
        if (rv.answerTextDetails) {
          for (const d of document.querySelectorAll(rv.answerTextDetails)) {
            if (d instanceof HTMLDetailsElement && d.open) {
              failures.push({ check: "C10", target: describeEl(d), message: "copied answer-text disclosure starts open (expected closed)", actual: "open", expected: "closed" });
            }
          }
        }

        // Keyboard reachability: Copy buttons.
        if (rv.copyButtons) {
          const copies = [...document.querySelectorAll(rv.copyButtons)].filter(isVisible) as HTMLElement[];
          if (copies.length < 2) {
            failures.push({ check: "C10", target: "copyButtons", message: `found ${copies.length} visible Copy answers button(s) (expected 2: summary head and after last question)`, actual: copies.length, expected: 2 });
          }
          for (const btn of copies) {
            if (btn.tabIndex < 0 || (btn as HTMLButtonElement).disabled || btn.getAttribute("aria-hidden") === "true") {
              failures.push({ check: "C10", target: describeEl(btn), message: "Copy answers button is not keyboard-reachable", actual: btn.tabIndex, expected: ">= 0" });
            }
          }
        }

        // Keyboard reachability: every question's note trigger or open note field.
        if (rv.noteTriggers) {
          for (const trigger of document.querySelectorAll(rv.noteTriggers) as NodeListOf<HTMLElement>) {
            const controlsId = trigger.getAttribute("aria-controls");
            const controlled = controlsId ? document.getElementById(controlsId) : null;
            const textarea = controlled?.querySelector("textarea") ?? null;
            if (isVisible(trigger)) {
              if (trigger.tabIndex < 0 || (trigger as HTMLButtonElement).disabled) {
                failures.push({ check: "C10", target: describeEl(trigger), message: "Add note trigger is not keyboard-focusable", actual: trigger.tabIndex, expected: ">= 0" });
              }
            } else if (textarea && isVisible(textarea)) {
              if (textarea.tabIndex < 0 || textarea.disabled) {
                failures.push({ check: "C10", target: describeEl(textarea), message: "open note textarea is not keyboard-focusable", actual: textarea.tabIndex, expected: ">= 0" });
              }
            } else {
              failures.push({ check: "C10", target: describeEl(trigger), message: "question note has neither a visible trigger nor a visible textarea", actual: "unreachable", expected: "reachable" });
            }
          }
        }
      }

      // ---- 200% enlarged text: nothing clipped, no sideways page scroll ----
      if (input.enlargedText) {
        if (document.documentElement.scrollWidth > window.innerWidth + 0.5) {
          failures.push({
            check: "200%",
            target: "document",
            message: `page scrolls sideways at 200% text (${document.documentElement.scrollWidth} > ${window.innerWidth})`,
            actual: document.documentElement.scrollWidth,
            expected: `<= ${window.innerWidth}`,
          });
        }
        const checkClipSel = "h1, h2, h3, h4, p, dt, dd, label, button, a, summary, .basalt-badge, .badge, .status, td[data-wrap], th[data-wrap]";
        for (const el of document.querySelectorAll(checkClipSel)) {
          if (!isVisible(el)) continue;
          const cs = getComputedStyle(el);
          if ((cs.overflowY === "hidden" || cs.overflowY === "clip") && el.scrollHeight > el.clientHeight + 2) {
            failures.push({
              check: "200%",
              target: describeEl(el),
              message: `vertical text clipping at 200% text (${el.scrollHeight} > ${el.clientHeight})`,
              actual: el.scrollHeight,
              expected: `<= ${el.clientHeight}`,
            });
          }
          if ((cs.overflowX === "hidden" || cs.overflowX === "clip") && cs.textOverflow !== "ellipsis" && el.scrollWidth > el.clientWidth + 2) {
            failures.push({
              check: "200%",
              target: describeEl(el),
              message: `horizontal text clipping at 200% text (${el.scrollWidth} > ${el.clientWidth})`,
              actual: el.scrollWidth,
              expected: `<= ${el.clientWidth}`,
            });
          }
        }
      }

      // ---- Forced colours: every status mark has a visible edge ----
      if (input.forcedColors) {
        const seenMark = new Set<Element>();
        for (const sel of input.statusMarks) {
          for (const el of document.querySelectorAll(sel)) {
            if (seenMark.has(el) || !isVisible(el)) continue;
            seenMark.add(el);
            // Running status replaces the dot with a braille spinner (text in currentColor).
            if (el.querySelector('braille-spinner, .basalt-spinner[data-variant="braille"], svg')) continue;
            const dot = el.querySelector(".basalt-badge-dot");
            if (dot && isVisible(dot)) {
              const ds = getComputedStyle(dot);
              const bw = parseFloat(ds.borderTopWidth) || 0;
              if (bw <= 0 || ds.borderTopStyle === "none") {
                failures.push({
                  check: "forced-colors",
                  target: describeEl(el),
                  message: "status dot has no border in forced colours (a fill-only dot vanishes)",
                  actual: `${ds.borderTopWidth} ${ds.borderTopStyle}`,
                  expected: "border-width > 0",
                });
              }
            } else {
              const before = getComputedStyle(el, "::before");
              if (before.content && before.content !== "none") {
                const bw = parseFloat(before.borderTopWidth) || 0;
                if (bw <= 0 || before.borderTopStyle === "none") {
                  failures.push({
                    check: "forced-colors",
                    target: describeEl(el),
                    message: "status ::before mark has no border in forced colours (a fill-only dot vanishes)",
                    actual: `${before.borderTopWidth} ${before.borderTopStyle}`,
                    expected: "border-width > 0",
                  });
                }
              }
            }
            if (el.matches('.badge, .basalt-badge[data-variant="outline"]')) {
              const bs = getComputedStyle(el);
              const bw = parseFloat(bs.borderTopWidth) || 0;
              if (bw <= 0 || bs.borderTopStyle === "none") {
                failures.push({
                  check: "forced-colors",
                  target: describeEl(el),
                  message: "outline badge has no visible border in forced colours",
                  actual: `${bs.borderTopWidth} ${bs.borderTopStyle}`,
                  expected: "border-width > 0",
                });
              }
            }
          }
        }
      }

      return { failures, closedHeight };
    },
    {
      enabled: [...enabled],
      pairSelectors,
      tracks,
      groups,
      containers,
      frameEdge: options.frameEdge ?? null,
      review: options.review ?? null,
      statusMarks,
      enlargedText,
      forcedColors,
      skipCapCheck,
      theme,
    },
  )) as { failures: GeometryFailure[]; closedHeight: GeometryClosedHeight[] };

  const failures: GeometryFailure[] = [...domResult.failures];
  const report: GeometryReport = { closedHeight: domResult.closedHeight, inkClearance: [] };

  // Keyboard activation check for C10 note triggers (real Enter press verifies opening and focusing the textarea).
  if (enabled.has("C10") && options.review?.noteTriggers && page.keyboard) {
    const triggerCount = (await page.evaluate((sel: string) => document.querySelectorAll(sel).length, options.review.noteTriggers)) as number;
    for (let i = 0; i < triggerCount; i++) {
      const state = (await page.evaluate((input: { sel: string; index: number }) => {
        const trigger = document.querySelectorAll(input.sel)[input.index] as HTMLElement | undefined;
        if (!trigger) return { skip: true };
        const cs = getComputedStyle(trigger);
        if (cs.display === "none" || cs.visibility === "hidden" || trigger.hidden) return { skip: true };
        trigger.focus();
        return { skip: false, focused: document.activeElement === trigger, controls: trigger.getAttribute("aria-controls") };
      }, { sel: options.review.noteTriggers, index: i })) as { skip: boolean; focused?: boolean; controls?: string | null };
      if (state.skip) continue;
      if (!state.focused) {
        failures.push({ check: "C10", target: `${options.review.noteTriggers}[${i}]`, message: "Add note trigger did not accept keyboard focus" });
        continue;
      }
      await page.keyboard.press("Enter");
      await settleFrames(page);
      const afterOpen = (await page.evaluate((controls: string | null) => {
        const panel = controls ? document.getElementById(controls) : null;
        const ta = panel?.querySelector("textarea") ?? null;
        if (!panel || !ta) return { opened: false, focused: false };
        const vis = !panel.hidden && getComputedStyle(panel).display !== "none" && ta.getBoundingClientRect().height > 0;
        return { opened: vis, focused: document.activeElement === ta };
      }, state.controls ?? null)) as { opened: boolean; focused: boolean };
      if (!afterOpen.opened) {
        failures.push({ check: "C10", target: `${options.review.noteTriggers}[${i}]`, message: "pressing Enter on Add note did not reveal its textarea" });
      }
    }
  }

  // Controlled 2x raster ink clearance for C3.
  if (enabled.has("C3") && !options.skipRaster && !enlargedText && !forcedColors) {
    const ink = await measureInkClearance(page, options.proseCell);
    report.inkClearance.push(...ink.readings);
    failures.push(...ink.failures);
  }

  return { ok: failures.length === 0, failures, report };
}

/**
 * C5 column hide/restore check: hiding the text column leaves one remainder (the name) and keeps every fixed column's width unchanged;
 * restoring the text column restores it as the remainder and returns every fixed column (including name) to its width.
 */
export async function measureColumnToggle(page: GeometryPage, config: GeometryColumnToggleConfig): Promise<MeasureGeometryResult> {
  const snapshot = async () =>
    (await page.evaluate((selector: string) => {
      const table = document.querySelector(selector) as HTMLTableElement | null;
      if (!table) return null;
      const cols = [...table.querySelectorAll<HTMLTableColElement>(":scope > colgroup > col")].filter((c) => !c.hidden && getComputedStyle(c).display !== "none");
      const headers = [...(table.tHead?.rows[0]?.cells ?? [])].filter((c) => getComputedStyle(c).display !== "none");
      const tableWidth = +table.getBoundingClientRect().width.toFixed(2);
      const colInfo = cols.map((col, i) => {
        const th = headers[i];
        const inlineW = col.style.width.trim();
        const computedW = getComputedStyle(col).width;
        const isRemainder = (!inlineW || inlineW === "auto") && (computedW === "auto" || computedW === "");
        return {
          key: col.dataset.id ?? th?.textContent?.trim() ?? `col-${i}`,
          type: col.dataset.type ?? "",
          isRemainder,
          width: th ? +th.getBoundingClientRect().width.toFixed(2) : 0,
        };
      });
      return { tableWidth, colInfo };
    }, config.table)) as { tableWidth: number; colInfo: Array<{ key: string; type: string; isRemainder: boolean; width: number }> } | null;

  const failures: GeometryFailure[] = [];
  const beforeC5 = await measureGeometry(page, { checks: ["C5"], skipRaster: true });
  failures.push(...beforeC5.failures);
  const before = await snapshot();
  if (!before) {
    failures.push({ check: "C5", target: config.table, message: `table "${config.table}" not found for column toggle check` });
    return { ok: false, failures, report: { closedHeight: [], inkClearance: [] } };
  }

  await config.hideText(page);
  await settleFrames(page);
  const hiddenC5 = await measureGeometry(page, { checks: ["C5"], skipRaster: true, skipCapCheck: true });
  failures.push(...hiddenC5.failures);
  const hidden = await snapshot();
  if (hidden) {
    const remainders = hidden.colInfo.filter((c) => c.isRemainder);
    if (remainders.length !== 1 || (remainders[0]!.type && remainders[0]!.type !== "name")) {
      failures.push({
        check: "C5",
        target: config.table,
        message: `after hiding text column, remainder is ${remainders.map((r) => `${r.key}(${r.type})`).join(", ") || "none"} (expected name)`,
        actual: remainders.map((r) => r.type || r.key).join(","),
        expected: "name",
      });
    }
    if (Math.abs(hidden.tableWidth - before.tableWidth) > 1) {
      failures.push({
        check: "C5",
        target: config.table,
        message: `hiding text column changed table width from ${before.tableWidth}px to ${hidden.tableWidth}px (cap follows declared columns)`,
        actual: hidden.tableWidth,
        expected: before.tableWidth,
      });
    }
    for (const col of hidden.colInfo) {
      if (col.isRemainder) continue;
      const orig = before.colInfo.find((c) => c.key === col.key);
      if (orig && Math.abs(col.width - orig.width) > 0.5) {
        failures.push({
          check: "C5",
          target: `${config.table} (${col.key})`,
          message: `fixed column "${col.key}" moved from ${orig.width}px to ${col.width}px when text column was hidden`,
          actual: col.width,
          expected: `${orig.width} ± 0.5`,
        });
      }
    }
  }

  await config.restoreText(page);
  await settleFrames(page);
  const restoredC5 = await measureGeometry(page, { checks: ["C5"], skipRaster: true });
  failures.push(...restoredC5.failures);
  const restored = await snapshot();
  if (restored) {
    const remainders = restored.colInfo.filter((c) => c.isRemainder);
    if (remainders.length !== 1 || (remainders[0]!.type && remainders[0]!.type !== "text")) {
      failures.push({
        check: "C5",
        target: config.table,
        message: `after restoring text column, remainder is ${remainders.map((r) => `${r.key}(${r.type})`).join(", ") || "none"} (expected text)`,
        actual: remainders.map((r) => r.type || r.key).join(","),
        expected: "text",
      });
    }
    for (const col of restored.colInfo) {
      if (col.isRemainder) continue;
      const orig = before.colInfo.find((c) => c.key === col.key);
      if (orig && Math.abs(col.width - orig.width) > 0.5) {
        failures.push({
          check: "C5",
          target: `${config.table} (${col.key})`,
          message: `fixed column "${col.key}" moved from ${orig.width}px to ${col.width}px after restoring text column`,
          actual: col.width,
          expected: `${orig.width} ± 0.5`,
        });
      }
    }
  }

  return { ok: failures.length === 0, failures, report: { closedHeight: [], inkClearance: [] } };
}

/**
 * C9 Part A: density invariance, compact against default. Compares start edges, insets, table column edges, value edges, and pair, track
 * and group gaps (explicitly NOT the x of what follows a control that shrank, per Neon #1 / Astra #5 / §7 item 1).
 */
export async function measureDensityInvariance(
  page: GeometryPage,
  options: Pick<MeasureGeometryOptions, "pairs" | "tracks" | "containers"> & { density?: GeometryDensityConfig } = {},
): Promise<MeasureGeometryResult> {
  const pairSelectors = [...DEFAULT_PAIRS, ...(options.pairs ?? [])];
  const tracks = normalizeTracks(options.tracks);
  const containers = [...DEFAULT_CONTAINERS, ...(options.containers ?? [])];
  const stacks = [...DEFAULT_STACKS, ...(options.density?.stacks ?? [])];
  const regions = options.density?.regions ?? DEFAULT_DENSITY_REGIONS;
  const startEdgeSelectors = options.density?.startEdges ?? ["h1, h2, h3", ".basalt-table-container, .table-wrap", ".basalt-description-list, .dlist", ".basalt-card, .card"];
  const stableTextSelectors = options.density?.stableText ?? ["p, .basalt-description-term, .dlist dt, table td, table tbody th"];

  const capture = async () =>
    (await page.evaluate(
      (input: {
        pairSelectors: string[];
        tracks: GeometryTrackConfig[];
        containers: GeometryContainerConfig[];
        stacks: string[];
        startEdgeSelectors: string[];
        stableTextSelectors: string[];
      }) => {
        const vis = (el: Element | null): el is Element => {
          if (!el || el.closest(".visually-hidden, .basalt-visually-hidden")) return false;
          const cs = getComputedStyle(el);
          if (cs.display === "none" || cs.visibility === "hidden") return false;
          const r = el.getBoundingClientRect();
          return el.getClientRects().length > 0 && r.width > 0 && r.height > 0;
        };
        const rootLeft = document.documentElement.getBoundingClientRect().left;
        const label = (el: Element, idx: number) => el.id || el.getAttribute("aria-label") || `${el.tagName.toLowerCase()}#${idx}`;

        // Start edges of declared containers/headings/lists/tables.
        const startEdges: Record<string, number> = {};
        const seenStart = new Set<Element>();
        let si = 0;
        for (const sel of input.startEdgeSelectors) {
          for (const el of document.querySelectorAll(sel)) {
            if (seenStart.has(el) || !vis(el)) continue;
            seenStart.add(el);
            startEdges[label(el, si++)] = +(el.getBoundingClientRect().left - rootLeft).toFixed(2);
          }
        }

        // Insets of rimmed containers.
        const insets: Record<string, number> = {};
        const seenCont = new Set<Element>();
        let ci = 0;
        for (const cfg of input.containers) {
          for (const box of document.querySelectorAll(cfg.selector)) {
            if (seenCont.has(box) || !vis(box)) continue;
            seenCont.add(box);
            const r = box.getBoundingClientRect();
            const rim = r.left + (parseFloat(getComputedStyle(box).borderLeftWidth) || 0);
            const first = cfg.head ? box.querySelector(cfg.head) : box.firstElementChild;
            if (first && vis(first)) insets[label(box, ci++)] = +(first.getBoundingClientRect().left - rim).toFixed(2);
          }
        }

        // Table column edges (relative to each table's start).
        const columnEdges: Record<string, number> = {};
        let ti = 0;
        for (const table of document.querySelectorAll("table")) {
          if (!vis(table) || !table.querySelector("colgroup > col")) continue;
          const tLeft = table.getBoundingClientRect().left;
          const tName = label(table.closest("[aria-label]") ?? table, ti++);
          const cells = table.tHead?.rows[table.tHead.rows.length - 1]?.cells ?? [];
          [...cells].forEach((th, idx) => {
            if (!vis(th)) return;
            const r = th.getBoundingClientRect();
            columnEdges[`${tName}.col${idx}.start`] = +(r.left - tLeft).toFixed(2);
            columnEdges[`${tName}.col${idx}.end`] = +(r.right - tLeft).toFixed(2);
          });
        }

        // Track value edges and label-to-value gaps.
        const valueEdges: Record<string, number> = {};
        const trackGaps: Record<string, number> = {};
        const seenTrack = new Set<Element>();
        let trkIdx = 0;
        for (const cfg of input.tracks) {
          for (const track of document.querySelectorAll(cfg.selector)) {
            if (seenTrack.has(track) || !vis(track)) continue;
            seenTrack.add(track);
            const tLeft = track.getBoundingClientRect().left;
            const tName = label(track, trkIdx++);
            const rows = [...track.querySelectorAll(cfg.row ?? ":scope > div, :scope > li")].filter(vis);
            rows.forEach((row, ri) => {
              const lbl = row.querySelector(cfg.label ?? ":scope > dt, :scope > a");
              const val = row.querySelector(cfg.value ?? ":scope > dd:first-of-type, :scope > .status");
              if (!vis(lbl) || !vis(val)) return;
              const lBox = lbl.getBoundingClientRect();
              const vBox = val.getBoundingClientRect();
              if (vBox.left >= lBox.right - 1) {
                valueEdges[`${tName}.r${ri}`] = +(vBox.left - tLeft).toFixed(2);
                trackGaps[`${tName}.r${ri}`] = +(vBox.left - lBox.right).toFixed(2);
              }
            });
          }
        }

        // Pair gaps (facing border boxes ONLY, never absolute x of siblings after a shrunk control).
        const pairGaps: Record<string, number> = {};
        const seenPair = new Set<Element>();
        let pi = 0;
        for (const sel of input.pairSelectors) {
          for (const pair of document.querySelectorAll(sel)) {
            if (seenPair.has(pair) || !vis(pair)) continue;
            seenPair.add(pair);
            const kids = [...pair.children].filter(vis);
            const pName = label(pair, pi++);
            for (let i = 0; i < kids.length - 1; i++) {
              const a = kids[i]!.getBoundingClientRect();
              const b = kids[i + 1]!.getBoundingClientRect();
              if (Math.min(a.bottom, b.bottom) <= Math.max(a.top, b.top)) continue;
              pairGaps[`${pName}.${i}`] = +(b.left - a.right).toFixed(2);
            }
          }
        }

        // Group stack vertical gaps.
        const groupGaps: Record<string, number> = {};
        const seenStack = new Set<Element>();
        let gi = 0;
        for (const sel of input.stacks) {
          for (const stack of document.querySelectorAll(sel)) {
            if (seenStack.has(stack) || !vis(stack)) continue;
            seenStack.add(stack);
            const kids = [...stack.children].filter(vis);
            const sName = label(stack, gi++);
            for (let i = 0; i < kids.length - 1; i++) {
              const a = kids[i]!.getBoundingClientRect();
              const b = kids[i + 1]!.getBoundingClientRect();
              groupGaps[`${sName}.${i}`] = +(b.top - a.bottom).toFixed(2);
            }
          }
        }

        // Body, table and label font sizes (control font sizes are allowed to step to 13px in compact).
        const textSizes: Record<string, number> = {};
        const seenText = new Set<Element>();
        let txi = 0;
        for (const sel of input.stableTextSelectors) {
          for (const el of document.querySelectorAll(sel)) {
            if (seenText.has(el) || !vis(el)) continue;
            if (el.closest("button, input, select, textarea, .basalt-button, .btn")) continue;
            seenText.add(el);
            textSizes[label(el, txi++)] = +parseFloat(getComputedStyle(el).fontSize).toFixed(2);
          }
        }

        return { startEdges, insets, columnEdges, valueEdges, trackGaps, pairGaps, groupGaps, textSizes };
      },
      { pairSelectors, tracks, containers, stacks, startEdgeSelectors, stableTextSelectors },
    )) as Record<string, Record<string, number>>;

  const setCompact = options.density?.setCompact ?? (async (p: GeometryPage) => {
    await p.evaluate((sels: string[]) => {
      document.documentElement.setAttribute("data-density", "compact");
      for (const sel of sels) {
        for (const el of document.querySelectorAll(sel)) {
          el.setAttribute("data-density", "compact");
          el.setAttribute("data-row-density", "compact");
        }
      }
    }, regions);
  });

  const setDefault = options.density?.setDefault ?? (async (p: GeometryPage) => {
    await p.evaluate((sels: string[]) => {
      document.documentElement.removeAttribute("data-density");
      for (const sel of sels) {
        for (const el of document.querySelectorAll(sel)) {
          el.removeAttribute("data-density");
          el.removeAttribute("data-row-density");
        }
      }
    }, regions);
  });

  await setDefault(page);
  await settleFrames(page);
  const before = await capture();

  const failures: GeometryFailure[] = [];
  try {
    await setCompact(page);
    await settleFrames(page);
    const after = await capture();

    const compare = (kind: string, a: Record<string, number>, b: Record<string, number>) => {
      for (const key of Object.keys(a)) {
        if (!(key in b)) continue;
        const delta = +(b[key]! - a[key]!).toFixed(2);
        if (Math.abs(delta) > GEOMETRY_TOLERANCES.densityDeltaTolerance) {
          failures.push({
            check: "C9",
            target: `${kind}: ${key}`,
            message: `compact changed ${kind} by ${delta}px (${a[key]} -> ${b[key]}, expected Δ 0 ± 0.5)`,
            actual: delta,
            expected: "0 ± 0.5",
          });
        }
      }
    };

    compare("start edge", before.startEdges!, after.startEdges!);
    compare("inset", before.insets!, after.insets!);
    compare("table column edge", before.columnEdges!, after.columnEdges!);
    compare("value edge", before.valueEdges!, after.valueEdges!);
    compare("track gap", before.trackGaps!, after.trackGaps!);
    compare("pair gap", before.pairGaps!, after.pairGaps!);
    compare("group gap", before.groupGaps!, after.groupGaps!);
    compare("body/table/label font size", before.textSizes!, after.textSizes!);
  } finally {
    await setDefault(page);
    await settleFrames(page);
  }

  return { ok: failures.length === 0, failures, report: { closedHeight: [], inkClearance: [] } };
}

/**
 * C9 Part B: under compact density, every table body row and interactive target stays at least 44px tall (in 390 coarse, 390 fine, and
 * 1440 coarse — testing both halves of `@media (pointer: coarse), (width < 720px)`).
 */
export async function measureTouchFloor(
  page: GeometryPage,
  options: { density?: GeometryDensityConfig } = {},
): Promise<MeasureGeometryResult> {
  const regions = options.density?.regions ?? DEFAULT_DENSITY_REGIONS;
  const setCompact = options.density?.setCompact ?? (async (p: GeometryPage) => {
    await p.evaluate((sels: string[]) => {
      document.documentElement.setAttribute("data-density", "compact");
      for (const sel of sels) {
        for (const el of document.querySelectorAll(sel)) {
          el.setAttribute("data-density", "compact");
          el.setAttribute("data-row-density", "compact");
        }
      }
    }, regions);
  });

  await setCompact(page);
  await settleFrames(page);

  const failures = (await page.evaluate(() => {
    const out: GeometryFailure[] = [];
    const vis = (el: Element | null): el is Element => {
      if (!el || el.closest(".visually-hidden, .basalt-visually-hidden")) return false;
      const cs = getComputedStyle(el);
      if (cs.display === "none" || cs.visibility === "hidden") return false;
      const r = el.getBoundingClientRect();
      return el.getClientRects().length > 0 && r.width > 0 && r.height > 0;
    };
    const floor = 44 - 0.5;

    for (const tr of document.querySelectorAll("table tbody tr")) {
      if (!vis(tr) || tr.hasAttribute("data-empty")) continue;
      const h = +tr.getBoundingClientRect().height.toFixed(2);
      if (h < floor) {
        const tLabel = tr.closest("[aria-label]")?.getAttribute("aria-label") ?? "table";
        out.push({
          check: "C9",
          target: `${tLabel} row`,
          message: `compact table row is ${h}px tall under touch/narrow floor (expected >= 44)`,
          actual: h,
          expected: ">= 44",
        });
      }
    }

    const targets = document.querySelectorAll(
      'button, a[href], input:not([type="hidden"]), select, summary, [role="button"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [data-geometry-target]',
    );
    const seen = new Set<Element>();
    for (const el of targets) {
      // Skip inline links inside prose sentences unless explicitly marked as a standalone target.
      if (el.tagName === "A" && el.closest("p") && !el.matches(".tap, .basalt-link-standalone, [data-geometry-target]")) continue;
      // Skip skip-link when not focused.
      if (el.matches(".skip-link, .basalt-skip-link") && document.activeElement !== el) continue;
      // Inputs wrapped in a choice label share the label's hit box.
      let hit: Element = el;
      if (el.tagName === "INPUT" && (el.getAttribute("type") === "checkbox" || el.getAttribute("type") === "radio")) {
        const lbl = el.closest("label");
        if (lbl) hit = lbl;
      }
      if (seen.has(hit) || !vis(hit)) continue;
      seen.add(hit);
      const r = hit.getBoundingClientRect();
      const h = +r.height.toFixed(2);
      const w = +r.width.toFixed(2);
      const label = hit.getAttribute("aria-label") || hit.textContent?.trim().slice(0, 28) || hit.tagName.toLowerCase();
      if (h < floor) {
        out.push({
          check: "C9",
          target: `${hit.tagName.toLowerCase()}("${label}")`,
          message: `interactive target height is ${h}px under compact touch/narrow floor (expected >= 44)`,
          actual: h,
          expected: ">= 44",
        });
      }
      if (hit.hasAttribute("data-icon-only") && w < floor) {
        out.push({
          check: "C9",
          target: `${hit.tagName.toLowerCase()}("${label}")`,
          message: `icon-only target width is ${w}px under compact touch/narrow floor (expected >= 44)`,
          actual: w,
          expected: ">= 44",
        });
      }
    }
    return out;
  })) as GeometryFailure[];

  return { ok: failures.length === 0, failures, report: { closedHeight: [], inkClearance: [] } };
}

/** Enlarge every element's computed text metrics to 200% (matching Basalt's px-based type scale as well as rem lengths). */
async function apply200PercentText(page: GeometryPage): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.style.fontSize = "200%";
    const rules: string[] = [];
    document.querySelectorAll("body *").forEach((el, i) => {
      const s = getComputedStyle(el);
      el.setAttribute("data-basalt-z", String(i));
      const letter = s.letterSpacing === "normal" ? "normal" : `${parseFloat(s.letterSpacing) * 2}px`;
      const lh = s.lineHeight === "normal" ? "normal" : `${parseFloat(s.lineHeight) * 2}px`;
      rules.push(`[data-basalt-z="${i}"] { font-size: ${parseFloat(s.fontSize) * 2}px !important; line-height: ${lh} !important; letter-spacing: ${letter} !important; }`);
    });
    const style = document.createElement("style");
    style.setAttribute("data-basalt-geometry-200", "");
    style.textContent = rules.join("\n");
    document.head.append(style);
  });
  await settleFrames(page);
}

/**
 * Run the full Basalt geometry contract across both themes, 1440 fine and 390 coarse, C9's compact invariance and three 44px floor cases
 * (390 coarse, 390 fine, 1440 coarse), 200% enlarged text, and forced colours.
 */
export async function checkGeometry(browser: GeometryBrowser, options: GeometryOptions): Promise<GeometryResult> {
  const themes: GeometryTheme[] = options.themes ?? ["dark", "light"];
  const check200 = options.check200 ?? true;
  const checkForcedColors = options.checkForcedColors ?? true;
  const runDensity = options.checkDensity ?? Boolean(options.density || options.checks?.includes("C9"));

  const failures: GeometryFailure[] = [];
  const report: GeometryReport = { closedHeight: [], inkClearance: [] };
  let runs = 0;

  const setTheme = async (page: GeometryPage, theme: GeometryTheme) => {
    if (options.setTheme) await options.setTheme(page, theme);
    else await page.evaluate((t: string) => { document.documentElement.dataset.theme = t; }, theme);
  };

  const withRun = async (
    run: GeometryRun,
    work: (page: GeometryPage) => Promise<MeasureGeometryResult>,
  ) => {
    const context = await browser.newContext({
      viewport: { width: run.width, height: run.height },
      deviceScaleFactor: run.scale,
      colorScheme: run.theme,
      hasTouch: run.pointer === "coarse",
      isMobile: run.pointer === "coarse",
      forcedColors: run.forcedColors ? "active" : "none",
      reducedMotion: "reduce",
    });
    try {
      const page = await context.newPage();
      await options.load(page, run);
      await setTheme(page, run.theme);
      await settleFrames(page);
      const res = await work(page);
      for (const f of res.failures) failures.push({ ...f, run });
      report.closedHeight.push(...res.report.closedHeight);
      report.inkClearance.push(...res.report.inkClearance);
      runs += 1;
    } finally {
      await context.close();
    }
  };

  // 1. Primary matrix: both themes × (1440 fine, 390 coarse), at 2x so C3's controlled 2x raster runs cleanly.
  for (const theme of themes) {
    for (const vp of [
      { width: 1440, height: 900, pointer: "fine" as const },
      { width: 390, height: 844, pointer: "coarse" as const },
    ]) {
      const run: GeometryRun = { theme, width: vp.width, height: vp.height, pointer: vp.pointer, scale: 2, textScale: 1, forcedColors: false, mode: "default" };
      await withRun(run, async (page) => {
        const res = await measureGeometry(page, { ...options, theme });
        // C5 column hide/restore runs once on desktop fine in the first theme.
        if (options.columnToggle && theme === themes[0] && vp.width === 1440) {
          const toggle = await measureColumnToggle(page, options.columnToggle);
          res.failures.push(...toggle.failures);
          res.ok = res.failures.length === 0;
        }
        // C9 Part A: compact vs default invariance at 1440 fine.
        if (runDensity && vp.width === 1440 && vp.pointer === "fine" && theme === themes[0]) {
          const inv = await measureDensityInvariance(page, { pairs: options.pairs, tracks: options.tracks, containers: options.containers, density: options.density });
          res.failures.push(...inv.failures);
          res.ok = res.failures.length === 0;
        }
        return res;
      });
    }
  }

  // 2. C9 Part B: compact 44px floor in all three cases (390 coarse, 390 fine, 1440 coarse).
  if (runDensity) {
    const theme = themes[0] ?? "dark";
    for (const floorCase of [
      { width: 390, height: 844, pointer: "coarse" as const },
      { width: 390, height: 844, pointer: "fine" as const },
      { width: 1440, height: 900, pointer: "coarse" as const },
    ]) {
      const run: GeometryRun = { theme, width: floorCase.width, height: floorCase.height, pointer: floorCase.pointer, scale: 2, textScale: 1, forcedColors: false, mode: "compact-floor" };
      await withRun(run, (page) => measureTouchFloor(page, { density: options.density }));
    }
  }

  // 3. 200% enlarged text: nothing clipped, budgets yield (1440 fine and 390 coarse).
  if (check200) {
    const theme = themes[0] ?? "dark";
    for (const vp of [
      { width: 1440, height: 900, pointer: "fine" as const },
      { width: 390, height: 844, pointer: "coarse" as const },
    ]) {
      const run: GeometryRun = { theme, width: vp.width, height: vp.height, pointer: vp.pointer, scale: 1, textScale: 2, forcedColors: false, mode: "text-200" };
      await withRun(run, async (page) => {
        await apply200PercentText(page);
        return measureGeometry(page, { ...options, checks: ["200%"], enlargedText: true, skipRaster: true, theme });
      });
    }
  }

  // 4. Forced colours: every status mark has a visible edge.
  if (checkForcedColors) {
    for (const theme of themes) {
      const run: GeometryRun = { theme, width: 1440, height: 900, pointer: "fine", scale: 1, textScale: 1, forcedColors: true, mode: "forced-colors" };
      await withRun(run, (page) => measureGeometry(page, { ...options, checks: ["forced-colors"], forcedColors: true, skipRaster: true, theme }));
    }
  }

  return { ok: failures.length === 0, runs, failures, report };
}
