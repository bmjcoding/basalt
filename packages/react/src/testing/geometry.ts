// The geometry check (geometry council decision §1 & §7, DECISIONS 511–514; C1–C10): a shared test helper for Basalt's React tests, the
// HTML skill's tests, the review hub and product browser suites. It checks declared relations — pairs (C1), tracks (C2), wrap-table
// line-box clearance and controlled 2x raster ink clearance (C3), first-line alignment and floor centre (C4), typed table columns and
// hide/restore remainder fallback (C5), WCAG 1.4.12 fit inside cell insets and sort seats (C6), table groups and shared 1(a) caps (C7),
// container content edges and scrollable flat-table bleed (C8), compact density invariance and the 44px floor across all three
// width/pointer cases (C9), and review-page per-question first-screen membership and keyboard reachability (C10) — across both themes,
// 200% enlarged text, and forced colours.
//
// Development tooling only: exported from `@srasyndicate/basalt/testing`, beside `checkHeadroom`, never from the root package and imported
// by no component. Structural Playwright types only so no third-party type enters the public API.

export type GeometryTheme = "dark" | "light";
export type GeometryPointer = "fine" | "coarse";
export type GeometryCheckId = "C1" | "C2" | "C3" | "C4" | "C5" | "C6" | "C7" | "C8" | "C9" | "C10" | "200%" | "forced-colors";

/** The part of a Playwright `Page` the check and a consumer's `load` callback use. */
export interface GeometryPage {
  evaluate(pageFunction: (argument: any) => unknown, argument?: unknown): Promise<any>;
  goto?(url: string, options?: { waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit"; timeout?: number }): Promise<unknown>;
  setContent?(html: string, options?: { waitUntil?: "load" | "domcontentloaded" | "networkidle" | "commit"; timeout?: number }): Promise<void>;
  addScriptTag?(options: { url?: string; path?: string; content?: string; type?: string }): Promise<unknown>;
  route?(url: string | RegExp, handler: (route: any) => unknown): Promise<void>;
  screenshot?(options: { clip: { x: number; y: number; width: number; height: number }; fullPage: boolean; scale: "device"; type: "png"; animations: "disabled" }): Promise<Uint8Array>;
  keyboard?: { press(key: string): Promise<void> };
  waitForTimeout?(milliseconds: number): Promise<void>;
}

/** The part of a Playwright `BrowserContext` the check uses. */
export interface GeometryContext<TPage extends GeometryPage = GeometryPage> {
  newPage(): Promise<TPage>;
  close(): Promise<void>;
}

/** The part of a Playwright `Browser` the check uses. */
export interface GeometryBrowser<TPage extends GeometryPage = GeometryPage> {
  newContext(options: {
    viewport: { width: number; height: number };
    deviceScaleFactor?: number;
    colorScheme?: GeometryTheme;
    hasTouch?: boolean;
    isMobile?: boolean;
    forcedColors?: "active" | "none";
    reducedMotion?: "reduce" | "no-preference";
  }): Promise<GeometryContext<TPage>>;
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
  /** Selector matching each track container (`dl`, `.hub-asks`, etc.). */
  selector: string;
  /** Row selector inside the track. Default `:scope > div, :scope > li`. */
  row?: string;
  /** Label selector inside a row. Default `:scope > dt, :scope > a`. */
  label?: string;
  /** Value selector inside a row. Default `:scope > dd:first-of-type, :scope > .status, :scope > .basalt-badge`. */
  value?: string;
  /** Optional group name: tracks sharing a group must align their value start edge within 0.5px. */
  group?: string;
  /** Expected value edge from the track's start when side by side (e.g. 176 or 96). */
  expectedValueEdge?: number;
  /** Whether to check the grid `column-gap` (16 ± 0.5). Default `true` for `<dl>` tracks. */
  checkGridGap?: boolean;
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
  /** Independent contract inset from the inner rim in CSS px (20 for cards, 16 for panels/tables/callouts/code). */
  inset: number;
  /** Whether `--basalt-content-inset` must be published on this container and match `inset`. */
  requireProperty?: boolean;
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
  /** Restore default density (used alongside automatic attribute snapshotting). */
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
  /** Selector for each question section (checked individually — never pooled across questions). */
  questionSections?: string;
  /** Expected number of questions on the page (fails if the rendered count differs). */
  expectedQuestions?: number;
  /** Ask prompt selector inside each question section. */
  questionAsk?: string;
  /** Choice selector inside each question section. */
  questionChoices?: string;
  /** Selector for the one open decision table (must be visible and not inside a closed disclosure). */
  decisionTable?: string;
  /** Closed supporting `<details>` sections (must exist and start closed under 3(a)). */
  supportingDetails?: string;
  /** Expected minimum number of supporting `<details>` sections (default 1 when `supportingDetails` is given). */
  minSupportingDetails?: number;
  /** Answer-text `<details>` section (must exist and start closed). */
  answerTextDetails?: string;
  /** Note trigger buttons ("Add note", e.g. `[data-note-open]`). */
  noteTriggers?: string;
  /** Note textarea selector inside the revealed note field (e.g. `textarea[data-note]`). */
  noteFields?: string;
  /** Both Copy answers buttons (summary head and after last question). */
  copyButtons?: string;
}

export interface MeasureGeometryOptions {
  /** Which checks to run. Default: all applicable checks (`C1`–`C8`, plus `C10` when `review` is given). */
  checks?: GeometryCheckId[];
  /** Extra selectors for declared pairs (C1), added to Basalt's standard pair selectors. */
  pairs?: string[];
  /** Extra declared tracks (C2), merged with Basalt's standard description lists (caller options override defaults). */
  tracks?: Array<string | GeometryTrackConfig>;
  /** Extra selectors for table groups (C7), added to `.basalt-table-group` / `.table-group`. */
  groups?: Array<string | GeometryGroupConfig>;
  /** Extra rimmed containers (C8), merged with cards and panels (caller options override defaults). */
  containers?: GeometryContainerConfig[];
  /** Frame-edge container selector and child selectors that must stand on the page row's content start. */
  frameEdge?: { row: string; items: string[] };
  /** Designated prose cell selector(s) for C3's controlled 2x raster ink check (default `[data-geometry-prose]`, else first multi-line wrap cell per density). */
  proseCell?: string;
  /** Skip C3's 2x raster screenshot check (only when the caller explicitly disables raster checks). */
  skipRaster?: boolean;
  /** Skip the 1(a) no-text width cap check (internal: used when a table that declared a text column has temporarily hidden it). */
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

export interface GeometryOptions<TPage extends GeometryPage = GeometryPage> extends MeasureGeometryOptions {
  /** Load the page for `run` and resolve once fonts and layout have settled. */
  load: (page: TPage, run: GeometryRun) => Promise<void>;
  /** Default `["dark", "light"]`. */
  themes?: GeometryTheme[];
  /** Sets the page's theme after `load`. Default sets `document.documentElement.dataset.theme = theme`. */
  setTheme?: (page: TPage, theme: GeometryTheme) => Promise<void>;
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

/** Contract constants and tolerances from geometry decision §1 & foundations (DECISIONS 511–514). */
export const GEOMETRY_TOLERANCES = {
  pairGap: 8,
  pairTolerance: 0.5,
  trackValueEdge: 176,
  trackNarrowLineValueEdge: 96,
  trackNarrowBreakpoint: 480,
  trackGapMin: 16,
  trackGridGap: 16,
  trackStackedGap: 2,
  trackTolerance: 0.5,
  rowDefault: 40,
  rowCompact: 32,
  rowComfortable: 44,
  lineHeightSm: 18,
  clearanceTolerance: 0.5,
  nonWrapFloor: 8,
  inkClearance: { compact: 8, default: 10, comfortable: 12 },
  firstLineSpread: 1,
  floorCentreTolerance: 1,
  sortSeatWidth: 16,
  sortSeatGapMin: 4,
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
  touchFloorEpsilon: 0.05,
  touchBreakpoint: 720,
  closedHeightRef: { desktop: 2700, phone: 4220 },
  validColumnTypes: ["select", "name", "number", "status", "date", "time", "fixed", "text", "action"],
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
  { selector: '.basalt-description-list:not([data-form="stacked"])', row: ":scope > .basalt-description-item, :scope > div", label: ":scope > dt", value: ":scope > dd:first-of-type", checkGridGap: true },
  { selector: '.dlist:not([data-form="stacked"])', row: ":scope > div", label: ":scope > dt", value: ":scope > dd:first-of-type", checkGridGap: true },
  { selector: "[data-geometry-track]" },
];

const DEFAULT_GROUPS = [
  ".basalt-table-group",
  ".table-group",
  "[data-geometry-group]",
];

const DEFAULT_CONTAINERS: GeometryContainerConfig[] = [
  {
    selector: ".basalt-card, .card",
    inset: GEOMETRY_TOLERANCES.cardInset,
    head: ".basalt-card-title, :scope > h2, :scope > h3, :scope > div > h2, :scope > div > h3, [data-geometry-edge='head']",
    field: ".basalt-field, .field",
    seat: "[data-geometry-seat]",
    flatTable: ".basalt-table-container[data-flat], .table-wrap[data-flat]",
  },
  {
    selector: ".basalt-table-container:not([data-flat]), .table-wrap.panel:not([data-flat]), .basalt-panel-list, .basalt-callout, .callout, .basalt-code-block, .code-block, .panel:not(.table-wrap):not(.basalt-card):not(.card)",
    inset: GEOMETRY_TOLERANCES.panelInset,
    head: ".panel-head, [data-geometry-edge='head']",
    field: ".basalt-field, .field",
    seat: "[data-geometry-seat], .basalt-panel-row-lead",
  },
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
 * Measure C3's controlled 2x raster ink clearance on designated prose cell(s) by scrolling each cell into view, clipping a 2x PNG
 * constrained to its table scrollport, and decoding it on an in-page canvas. Fails explicitly if screenshot/DPR 2/cell/ink is unavailable.
 */
async function measureInkClearance(
  page: GeometryPage,
  proseSelector: string | undefined,
): Promise<{ readings: GeometryInkReading[]; failures: GeometryFailure[] }> {
  const failures: GeometryFailure[] = [];
  if (!page.screenshot) {
    failures.push({
      check: "C3",
      target: proseSelector ?? "proseCell",
      message: "C3 2x raster ink clearance requires page.screenshot (pass skipRaster: true only when raster is intentionally disabled)",
      actual: "unavailable",
      expected: "2x PNG screenshot",
    });
    return { readings: [], failures };
  }

  const probe = (await page.evaluate(
    (input: { selector: string | null; tol: typeof GEOMETRY_TOLERANCES }) => {
      const { tol } = input;
      const vis = (el: Element | null): el is Element => {
        if (!el || el.closest(".visually-hidden, .basalt-visually-hidden")) return false;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        const r = el.getBoundingClientRect();
        return el.getClientRects().length > 0 && r.width > 0 && r.height > 0;
      };
      const visibleCols = (table: HTMLTableElement): HTMLTableColElement[] =>
        [...table.querySelectorAll<HTMLTableColElement>(":scope > colgroup > col")].filter((c) => !c.hidden && getComputedStyle(c).display !== "none");
      const isWrapTable = (table: HTMLTableElement): boolean => {
        const cols = visibleCols(table);
        if (cols.length === 0) return true;
        if (cols.some((c) => c.dataset.type === "text")) return true;
        if (table.hasAttribute("data-wraps") || table.hasAttribute("data-wrap")) return true;
        return [...table.querySelectorAll("tbody td[data-wrap], tbody th[data-wrap]")].some(vis);
      };
      const rowFloor = (table: Element): { row: number; density: "compact" | "default" | "comfortable" } => {
        const touch = matchMedia("(pointer: coarse)").matches || window.innerWidth < tol.touchBreakpoint;
        if (touch) return { row: tol.rowComfortable, density: "comfortable" };
        const host = table.closest("[data-row-density], [data-density]");
        const d = host?.getAttribute("data-row-density") ?? host?.getAttribute("data-density") ?? "";
        if (d === "compact") return { row: tol.rowCompact, density: "compact" };
        if (d === "comfortable") return { row: tol.rowComfortable, density: "comfortable" };
        return { row: tol.rowDefault, density: "default" };
      };
      const textRects = (el: Element): DOMRect[] => {
        const rects: DOMRect[] = [];
        const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode())) {
          if (!node.textContent?.trim()) continue;
          const parent = node.parentElement;
          if (!parent || parent.closest(".visually-hidden, .basalt-visually-hidden, button, input, select, textarea, .basalt-checkbox, .basalt-switch")) continue;
          const range = document.createRange();
          range.selectNodeContents(node);
          for (const r of range.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
        }
        return rects;
      };

      const wrapTables = [...document.querySelectorAll("table")].filter((t) => vis(t) && isWrapTable(t));
      const dpr = window.devicePixelRatio || 1;
      const picked: Array<{ cell: Element; table: HTMLTableElement }> = [];
      if (input.selector) {
        for (const el of document.querySelectorAll(input.selector)) {
          const table = el.closest("table");
          if (vis(el) && table && isWrapTable(table)) picked.push({ cell: el, table });
        }
      } else {
        const seenDensity = new Set<string>();
        for (const table of wrapTables) {
          const { density } = rowFloor(table);
          if (seenDensity.has(density)) continue;
          const body = table.tBodies[0];
          if (!body) continue;
          let fallback: Element | null = null;
          for (const tr of body.rows) {
            if (!vis(tr) || tr.hasAttribute("data-empty")) continue;
            for (const cell of tr.cells) {
              if (!vis(cell)) continue;
              const ls = textRects(cell);
              if (!ls.length) continue;
              const distinctLines = new Set(ls.map((r) => Math.round(r.top / 4))).size;
              if (distinctLines >= 2 && (cell.hasAttribute("data-wrap") || !visibleCols(table).length)) {
                picked.push({ cell, table });
                seenDensity.add(density);
                fallback = null;
                break;
              }
              if (!fallback && (cell.hasAttribute("data-wrap") || !visibleCols(table).length)) fallback = cell;
            }
            if (seenDensity.has(density)) break;
          }
          if (!seenDensity.has(density) && fallback) {
            picked.push({ cell: fallback, table });
            seenDensity.add(density);
          }
        }
      }

      const boxes = picked.map(({ cell, table }) => {
        // Scroll the cell into its table scrollport and the viewport so the clip captures real painted ink.
        cell.scrollIntoView({ block: "center", inline: "center" });
        const rect = cell.getBoundingClientRect();
        const wrap = cell.closest(".basalt-table-container, .table-wrap");
        const wRect = wrap ? wrap.getBoundingClientRect() : null;
        const cs = getComputedStyle(cell);
        const padL = parseFloat(cs.paddingLeft) || 0;
        const padR = parseFloat(cs.paddingRight) || 0;
        const pageW = document.documentElement.scrollWidth;
        const pageH = document.documentElement.scrollHeight;
        const rawLeft = rect.left + padL;
        const rawRight = rect.right - padR;
        const visLeft = wRect ? Math.max(rawLeft, wRect.left + 1) : rawLeft;
        const visRight = wRect ? Math.min(rawRight, wRect.right - 1) : rawRight;
        const x = Math.max(0, Math.ceil(visLeft + window.scrollX));
        const y = Math.max(0, Math.floor(rect.top + window.scrollY));
        const right = Math.min(pageW, Math.floor(visRight + window.scrollX));
        const bottom = Math.min(pageH, Math.ceil(rect.bottom + window.scrollY));
        const { row, density } = rowFloor(table);
        const label = table.getAttribute("aria-label") || table.closest("[aria-label]")?.getAttribute("aria-label") || "table";
        return {
          table: label,
          density,
          rowHeight: row,
          dpr,
          x,
          y,
          width: Math.max(0, right - x),
          height: Math.max(0, bottom - y),
        };
      });

      return { dpr, wrapTableCount: wrapTables.length, boxes };
    },
    { selector: proseSelector ?? null, tol: GEOMETRY_TOLERANCES },
  )) as {
    dpr: number;
    wrapTableCount: number;
    boxes: Array<{
      table: string;
      density: "compact" | "default" | "comfortable";
      rowHeight: number;
      dpr: number;
      x: number;
      y: number;
      width: number;
      height: number;
    }>;
  };

  if (proseSelector && probe.boxes.length === 0) {
    failures.push({
      check: "C3",
      target: proseSelector,
      message: `designated prose cell "${proseSelector}" was not found or is not visible in a wrap table`,
      actual: 0,
      expected: ">= 1",
    });
    return { readings: [], failures };
  }
  if (!proseSelector && probe.wrapTableCount > 0 && probe.boxes.length === 0) {
    failures.push({
      check: "C3",
      target: "wrap table",
      message: "wrap table present, but no prose cell could be selected for C3 2x raster ink clearance",
      actual: 0,
      expected: ">= 1",
    });
    return { readings: [], failures };
  }
  if (probe.boxes.length > 0 && probe.dpr < 2) {
    failures.push({
      check: "C3",
      target: "devicePixelRatio",
      message: `C3 controlled raster ink check requires DPR 2 (got ${probe.dpr})`,
      actual: probe.dpr,
      expected: 2,
    });
    return { readings: [], failures };
  }

  const readings: GeometryInkReading[] = [];
  for (const box of probe.boxes) {
    if (box.width < 4 || box.height < 4) {
      failures.push({
        check: "C3",
        target: `${box.table} (${box.density})`,
        message: `C3 raster clip is empty (${box.width}×${box.height})`,
        actual: `${box.width}x${box.height}`,
        expected: ">= 4x4",
      });
      continue;
    }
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

      // Background colour as the mode RGB triple across the cell clip.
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

      // Ignore 1px hairline border/divider rows at top/bottom that are flat across the entire width.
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

    if (!measured) {
      failures.push({
        check: "C3",
        target: `${box.table} (${box.density})`,
        message: "C3 2x raster image contained no visible text ink pixels",
        actual: "blank",
        expected: "visible text ink",
      });
      continue;
    }

    const minExpected = box.rowHeight <= GEOMETRY_TOLERANCES.rowCompact
      ? GEOMETRY_TOLERANCES.inkClearance.compact
      : box.rowHeight >= GEOMETRY_TOLERANCES.rowComfortable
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
      tol: typeof GEOMETRY_TOLERANCES;
    }) => {
      const { tol } = input;
      const active = new Set(input.enabled);
      const failures: GeometryFailure[] = [];
      const closedHeight: GeometryClosedHeight[] = [];

      const rectOf = (el: Element) => el.getBoundingClientRect();
      const isHiddenClass = (el: Element) => Boolean(el.closest(".visually-hidden, .basalt-visually-hidden"));
      const isVisible = (el: Element | null): el is Element => {
        if (!el || isHiddenClass(el)) return false;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden" || parseFloat(cs.opacity) === 0) return false;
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
      const isTransparentColor = (color: string): boolean => {
        if (!color || color === "transparent") return true;
        const m = /^rgba?\(([^)]+)\)$/.exec(color.replace(/\s+/g, " ").trim());
        if (!m) return false;
        const parts = m[1]!.split(/[,\s/]+/).filter(Boolean);
        return parts.length >= 4 && parseFloat(parts[3]!) === 0;
      };

      const CONTROL_SUBTREE = 'button, input, select, textarea, a.btn, a.basalt-button, .basalt-checkbox, .basalt-switch, .basalt-row-actions, .row-actions';
      const INTERACTIVE_CONTROL = 'button, a.btn, a.basalt-button, .basalt-checkbox, input:not([type="hidden"]), select, .basalt-switch';

      // Cache measured `normal` line-height per font key so CSS line-box top/bottom reflect actual `line-height`.
      const normalLhCache = new Map<string, number>();
      const resolvedLineHeight = (el: Element, fallbackHeight: number): number => {
        const cs = getComputedStyle(el);
        const parsed = parseFloat(cs.lineHeight);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
        const key = `${cs.fontFamily}|${cs.fontSize}|${cs.fontWeight}`;
        const cached = normalLhCache.get(key);
        if (cached !== undefined) return cached;
        const probe = document.createElement("span");
        probe.textContent = "Ag";
        probe.style.cssText = `position:fixed;visibility:hidden;pointer-events:none;white-space:nowrap;font:${cs.font};line-height:normal`;
        document.body.appendChild(probe);
        const h = probe.getBoundingClientRect().height || fallbackHeight;
        probe.remove();
        normalLhCache.set(key, h);
        return h;
      };

      interface LineBox {
        top: number;
        bottom: number;
        left: number;
        right: number;
        height: number;
        width: number;
        fontTop: number;
        fontBottom: number;
      }

      /** Actual CSS line boxes (incorporating half-leading from computed `line-height`) for visible text under `root`. */
      const lineBoxes = (root: Element, { skipControls = false } = {}): LineBox[] => {
        const out: LineBox[] = [];
        const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
        let node: Node | null;
        while ((node = walker.nextNode())) {
          if (!node.textContent?.trim()) continue;
          const parent = node.parentElement;
          if (!parent || isHiddenClass(parent)) continue;
          if (skipControls && parent.closest(CONTROL_SUBTREE)) continue;
          const trimmed = node.textContent;
          const start = trimmed.search(/\S/);
          let end = trimmed.length;
          while (end > start && /\s/.test(trimmed[end - 1]!)) end--;
          const range = document.createRange();
          range.setStart(node, Math.max(0, start));
          range.setEnd(node, end);
          const lh = resolvedLineHeight(parent, 0);
          for (const r of range.getClientRects()) {
            if (r.width <= 0 || r.height <= 0) continue;
            const effectiveLh = lh > 0 ? lh : r.height;
            const halfLeading = (effectiveLh - r.height) / 2;
            const top = r.top - halfLeading;
            const bottom = r.bottom + halfLeading;
            out.push({ top, bottom, left: r.left, right: r.right, height: bottom - top, width: r.width, fontTop: r.top, fontBottom: r.bottom });
          }
        }
        return out.sort((a, b) => a.top - b.top || a.left - b.left);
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
        return lineBoxes(el).length > 0;
      };

      const resolveCssLength = (el: Element, prop: string): number | null => {
        const raw = getComputedStyle(el).getPropertyValue(prop).trim();
        if (!raw) return null;
        const probe = document.createElement("div");
        probe.style.cssText = `position:absolute;visibility:hidden;pointer-events:none;height:0;width:var(${prop})`;
        el.appendChild(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        return Number.isFinite(w) && w > 0 ? +w.toFixed(2) : null;
      };

      const rowFloor = (table: Element): number => {
        if (matchMedia("(pointer: coarse)").matches || window.innerWidth < tol.touchBreakpoint) return tol.rowComfortable;
        const host = table.closest("[data-row-density], [data-density]");
        const d = host?.getAttribute("data-row-density") ?? host?.getAttribute("data-density") ?? "";
        if (d === "compact") return tol.rowCompact;
        if (d === "comfortable") return tol.rowComfortable;
        return tol.rowDefault;
      };

      interface ColSlot {
        col: HTMLTableColElement;
        type: string;
        slotIndex: number;
        declaredWidthPx: number | null; // null => auto (remainder)
        slotName: string | null;
      }

      /** Expand visible `<col>` elements by `col.span` into physical slots, reading pre-layout width via CSS Typed OM when available. */
      const expandVisibleCols = (table: HTMLTableElement): ColSlot[] => {
        const cols = [...table.querySelectorAll<HTMLTableColElement>(":scope > colgroup > col")].filter(
          (col) => !col.hidden && getComputedStyle(col).display !== "none",
        );
        const slots: ColSlot[] = [];
        let slotIndex = 0;
        for (const col of cols) {
          const span = Math.max(1, col.span || 1);
          const declaredWidthPx = readPreLayoutColWidth(col);
          for (let s = 0; s < span; s++) {
            slots.push({
              col,
              type: col.dataset.type ?? "",
              slotIndex: slotIndex++,
              declaredWidthPx,
              slotName: col.dataset.slot ?? null,
            });
          }
        }
        return slots;
      };

      const readPreLayoutColWidth = (col: HTMLTableColElement): number | null => {
        const inlineW = col.style.width.trim();
        if (inlineW && inlineW !== "auto") {
          const parsed = parseFloat(getComputedStyle(col).width);
          return Number.isFinite(parsed) && parsed > 0 ? parsed : parseFloat(inlineW) || null;
        }
        const map = (col as unknown as { computedStyleMap?: () => { get(prop: string): unknown } }).computedStyleMap?.();
        const typed = map?.get("width") as { value?: unknown; unit?: string } | undefined;
        if (typed) {
          if (typed.value === "auto") return null;
          if (typeof typed.value === "number" && typed.unit === "px" && typed.value > 0) return typed.value;
        }
        const computedW = getComputedStyle(col).width;
        if (computedW === "auto" || computedW === "") return null;
        const parsed = parseFloat(computedW);
        return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
      };

      /** Probe which physical column slot(s) actually absorb extra width when the table grows by +48px, then restore immediately. */
      const probeRemainderSlots = (table: HTMLTableElement, slotCount: number): number[] | null => {
        const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
        const refRow = headRow && headRow.cells.length === slotCount ? headRow : table.tBodies[0]?.rows[0];
        if (!refRow || refRow.cells.length !== slotCount) return null;
        const beforeW = rectOf(table).width;
        if (beforeW <= 0) return null;
        const w1 = [...refRow.cells].map((c) => rectOf(c).width);
        const prevW = table.style.getPropertyValue("width");
        const prevWPrio = table.style.getPropertyPriority("width");
        const prevMax = table.style.getPropertyValue("max-width");
        const prevMaxPrio = table.style.getPropertyPriority("max-width");
        const prevMin = table.style.getPropertyValue("min-width");
        const prevMinPrio = table.style.getPropertyPriority("min-width");
        try {
          table.style.setProperty("width", `${beforeW + 48}px`, "important");
          table.style.setProperty("max-width", "none", "important");
          table.style.setProperty("min-width", `${beforeW + 48}px`, "important");
          const w2 = [...refRow.cells].map((c) => rectOf(c).width);
          const grew: number[] = [];
          for (let i = 0; i < w1.length; i++) {
            if (w2[i]! - w1[i]! >= 8) grew.push(i);
          }
          return grew;
        } finally {
          if (prevW) table.style.setProperty("width", prevW, prevWPrio);
          else table.style.removeProperty("width");
          if (prevMax) table.style.setProperty("max-width", prevMax, prevMaxPrio);
          else table.style.removeProperty("max-width");
          if (prevMin) table.style.setProperty("min-width", prevMin, prevMinPrio);
          else table.style.removeProperty("min-width");
        }
      };

      /** Map each row's cells to their physical column slot indices, accounting for `colSpan`. */
      const mapRowCellsToSlots = (row: HTMLTableRowElement): Array<{ cell: HTMLTableCellElement; startSlot: number; span: number }> => {
        const out: Array<{ cell: HTMLTableCellElement; startSlot: number; span: number }> = [];
        let slot = 0;
        for (const cell of row.cells) {
          if (!isVisible(cell)) continue;
          const span = Math.max(1, cell.colSpan || 1);
          out.push({ cell, startSlot: slot, span });
          slot += span;
        }
        return out;
      };

      const isWrapTable = (table: HTMLTableElement): boolean => {
        const slots = expandVisibleCols(table);
        if (slots.length === 0) return true;
        if (slots.some((s) => s.type === "text")) return true;
        if (table.hasAttribute("data-wraps") || table.hasAttribute("data-wrap")) return true;
        return [...table.querySelectorAll("tbody td[data-wrap], tbody th[data-wrap]")].some(visCell => isVisible(visCell));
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

      /** Effective hit-box rectangle for a control, accounting for expanded `::before`/`::after` touch hit areas. */
      const effectiveHitBox = (el: Element): { left: number; right: number; top: number; bottom: number; width: number; height: number } => {
        const r = rectOf(el);
        let w = r.width;
        let h = r.height;
        for (const pseudo of ["::before", "::after"] as const) {
          const ps = getComputedStyle(el, pseudo);
          if (!ps.content || ps.content === "none" || ps.pointerEvents === "none") continue;
          const pw = parseFloat(ps.width);
          const ph = parseFloat(ps.height);
          if (Number.isFinite(pw) && pw > w) w = pw;
          if (Number.isFinite(ph) && ph > h) h = ph;
        }
        const cx = r.left + r.width / 2;
        const cy = r.top + r.height / 2;
        return { left: cx - w / 2, right: cx + w / 2, top: cy - h / 2, bottom: cy + h / 2, width: w, height: h };
      };

      const isSingleIconSeat = (cell: Element, colType: string): boolean => {
        const cs = getComputedStyle(cell);
        const padL = parseFloat(cs.paddingLeft) || 0;
        const padR = parseFloat(cs.paddingRight) || 0;
        const btns = [...cell.querySelectorAll(INTERACTIVE_CONTROL)].filter(isVisible);
        if (btns.length !== 1) return false;
        const btn = btns[0]!;
        const iconOnly = btn.hasAttribute("data-icon-only") || (btn.textContent?.trim() === "" && Boolean(btn.querySelector("svg, [data-glyph], .basalt-icon")));
        const isActionSeatClass = cell.matches(".basalt-row-actions, .row-actions, .g-seat") || colType === "action";
        return iconOnly && isActionSeatClass && padL <= 0.5 && padR <= 0.5 && rectOf(cell).width <= tol.actionSeatWidth + 1;
      };

      // ---- C1: Pair (parent-owned 8 ± 0.5 gap, no child margin, facing border boxes, bare text last-glyph advance, no inline whitespace node) ----
      if (active.has("C1")) {
        const seen = new Set<Element>();
        for (const selector of input.pairSelectors) {
          for (const pair of document.querySelectorAll(selector)) {
            if (seen.has(pair) || !isVisible(pair)) continue;
            seen.add(pair);
            const rtl = isRtl(pair);
            const pStyle = getComputedStyle(pair);
            const isFlexOrGrid = pStyle.display.includes("flex") || pStyle.display.includes("grid");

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

            type Member = {
              label: string;
              el: Element | null;
              box: DOMRect;
              bareText: boolean;
              lastGlyphEdge: number;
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
                const last = rects[rects.length - 1]!;
                members.push({
                  label: `#text("${text.trim().slice(0, 20)}")`,
                  el: null,
                  box: last,
                  bareText: true,
                  lastGlyphEdge: rtl ? last.left : last.right,
                });
              } else if (node.nodeType === Node.ELEMENT_NODE && isVisible(node as Element)) {
                const el = node as Element;
                const box = rectOf(el);
                const bare = isBareTextElement(el);
                const ls = bare ? lineBoxes(el) : [];
                const last = ls[ls.length - 1];
                members.push({
                  label: describeEl(el),
                  el,
                  box,
                  bareText: bare && Boolean(last),
                  lastGlyphEdge: bare && last ? (rtl ? last.left : last.right) : (rtl ? box.left : box.right),
                });
              }
            }

            let checkedSameLine = false;
            for (let i = 0; i < members.length - 1; i++) {
              const a = members[i]!;
              const b = members[i + 1]!;
              const overlapY = Math.min(a.box.bottom, b.box.bottom) - Math.max(a.box.top, b.box.top);
              if (overlapY <= 0) continue;
              checkedSameLine = true;
              const aEdge = a.bareText ? a.lastGlyphEdge : (rtl ? a.box.left : a.box.right);
              const bEdge = rtl ? b.box.right : b.box.left;
              const gap = +(rtl ? aEdge - bEdge : bEdge - aEdge).toFixed(2);
              if (Math.abs(gap - tol.pairGap) > tol.pairTolerance) {
                failures.push({
                  check: "C1",
                  target: `${describeEl(pair)} (${a.label} -> ${b.label})`,
                  message: `pair gap is ${gap}px (expected ${tol.pairGap} ± ${tol.pairTolerance})`,
                  actual: gap,
                  expected: `${tol.pairGap} ± ${tol.pairTolerance}`,
                });
              }
              // Verify no child uses an inline margin between pair members to manufacture the gap.
              const aTrailMargin = a.el ? (parseFloat(rtl ? getComputedStyle(a.el).marginLeft : getComputedStyle(a.el).marginRight) || 0) : 0;
              const bLeadMargin = b.el ? (parseFloat(rtl ? getComputedStyle(b.el).marginRight : getComputedStyle(b.el).marginLeft) || 0) : 0;
              if (aTrailMargin > 0.5 || bLeadMargin > 0.5) {
                failures.push({
                  check: "C1",
                  target: `${describeEl(pair)} (${a.label} -> ${b.label})`,
                  message: `pair uses child inline margin (${aTrailMargin}px / ${bLeadMargin}px) instead of parent gap`,
                  actual: Math.max(aTrailMargin, bLeadMargin),
                  expected: 0,
                });
              }
            }

            // Parent owns the 8px pair gap via flex/grid column-gap.
            if (checkedSameLine) {
              const colGap = parseFloat(pStyle.columnGap);
              if (!isFlexOrGrid || !Number.isFinite(colGap) || Math.abs(colGap - tol.pairGap) > tol.pairTolerance) {
                failures.push({
                  check: "C1",
                  target: describeEl(pair),
                  message: `declared pair parent must own ${tol.pairGap}px gap via flex/grid (display="${pStyle.display}", column-gap="${pStyle.columnGap}")`,
                  actual: Number.isFinite(colGap) ? +colGap.toFixed(2) : pStyle.columnGap,
                  expected: `${tol.pairGap} ± ${tol.pairTolerance}`,
                });
              }
            }
          }
        }
      }

      // ---- C2: Track (merged per element so caller expectations always apply; recognized arrangement required; text advance >= 16; grid gap 16 ± 0.5; stacked 2 ± 0.5) ----
      if (active.has("C2")) {
        // Merge every matching track config per element (later caller configs override default properties).
        const trackMap = new Map<Element, GeometryTrackConfig>();
        for (const cfg of input.tracks) {
          for (const el of document.querySelectorAll(cfg.selector)) {
            if (!isVisible(el)) continue;
            const prev = trackMap.get(el);
            trackMap.set(el, prev ? { ...prev, ...cfg, selector: cfg.selector } : { ...cfg });
          }
        }

        const groupEdges = new Map<string, Array<{ target: string; edge: number }>>();
        for (const [track, cfg] of trackMap) {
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
            const sideBySide = rtl ? lBox.left >= vBox.right - 0.5 : vBox.left >= lBox.right - 0.5;
            const stacked = vBox.top >= lBox.bottom - 0.5 && !sideBySide;

            if (!sideBySide && !stacked) {
              failures.push({
                check: "C2",
                target: describeEl(track),
                message: `track row label and value overlap (label [${lBox.left.toFixed(1)},${lBox.right.toFixed(1)}], value [${vBox.left.toFixed(1)},${vBox.right.toFixed(1)}])`,
                actual: "overlap",
                expected: "side-by-side or stacked",
              });
              continue;
            }

            if (sideBySide) {
              const start = +(rtl ? tRect.right - vBox.right : vBox.left - tRect.left).toFixed(2);
              sideValueStarts.push(start);

              // Grid column-gap check (16 ± 0.5) independently of label text width.
              const shouldCheckGridGap = cfg.checkGridGap ?? track.tagName === "DL";
              if (shouldCheckGridGap) {
                const rStyle = getComputedStyle(row);
                if (rStyle.display.includes("grid")) {
                  const colGap = parseFloat(rStyle.columnGap);
                  if (!Number.isFinite(colGap) || Math.abs(colGap - tol.trackGridGap) > tol.trackTolerance) {
                    failures.push({
                      check: "C2",
                      target: describeEl(track),
                      message: `track grid column-gap is ${rStyle.columnGap} (expected ${tol.trackGridGap} ± ${tol.trackTolerance})`,
                      actual: Number.isFinite(colGap) ? +colGap.toFixed(2) : rStyle.columnGap,
                      expected: `${tol.trackGridGap} ± ${tol.trackTolerance}`,
                    });
                  }
                }
              }

              // Label-to-value minimum measured from last text advance (and also box edge).
              const ls = lineBoxes(label);
              const textEnd = ls.length
                ? (rtl ? Math.min(...ls.map((r) => r.left)) : Math.max(...ls.map((r) => r.right)))
                : (rtl ? lBox.left : lBox.right);
              const textGap = +(rtl ? textEnd - vBox.right : vBox.left - textEnd).toFixed(2);
              if (textGap < tol.trackGapMin - 0.01) {
                failures.push({
                  check: "C2",
                  target: describeEl(track),
                  message: `track label text advance to value start is ${textGap}px (expected >= ${tol.trackGapMin})`,
                  actual: textGap,
                  expected: `>= ${tol.trackGapMin}`,
                });
              }

              // Status label mark actual first-line position (both React `.basalt-badge-dot` and skill `.status::before`).
              const distinctLines = new Set(ls.map((r) => Math.round(r.top / 4))).size;
              if (distinctLines >= 2 && ls[0]) {
                const firstLine = ls[0];
                const dot = label.querySelector(".basalt-badge-dot");
                if (dot && isVisible(dot)) {
                  const dBox = rectOf(dot);
                  const mid = dBox.top + dBox.height / 2;
                  if (mid < firstLine.top - 1 || mid > firstLine.bottom + 1) {
                    failures.push({
                      check: "C2",
                      target: describeEl(label),
                      message: `wrapping status label dot centre (${mid.toFixed(1)}) is off line 1 [${firstLine.top.toFixed(1)}, ${firstLine.bottom.toFixed(1)}]`,
                      actual: +mid.toFixed(1),
                      expected: `[${firstLine.top.toFixed(1)}, ${firstLine.bottom.toFixed(1)}]`,
                    });
                  }
                } else {
                  const statusEl = label.querySelector(".status[data-status]");
                  if (statusEl && isVisible(statusEl)) {
                    const sStyle = getComputedStyle(statusEl);
                    const bStyle = getComputedStyle(statusEl, "::before");
                    const sRect = rectOf(statusEl);
                    const bh = parseFloat(bStyle.height) || 6;
                    const bmTop = parseFloat(bStyle.marginTop) || 0;
                    const align = sStyle.alignItems;
                    const estimatedMid =
                      align === "flex-start" || align === "start"
                        ? sRect.top + (parseFloat(sStyle.paddingTop) || 0) + (parseFloat(sStyle.borderTopWidth) || 0) + bmTop + bh / 2
                        : sRect.top + sRect.height / 2;
                    if (estimatedMid < firstLine.top - 1 || estimatedMid > firstLine.bottom + 1) {
                      failures.push({
                        check: "C2",
                        target: describeEl(label),
                        message: `wrapping .status::before mark centre (${estimatedMid.toFixed(1)}, align-items="${align}") is off line 1 [${firstLine.top.toFixed(1)}, ${firstLine.bottom.toFixed(1)}]`,
                        actual: +estimatedMid.toFixed(1),
                        expected: `[${firstLine.top.toFixed(1)}, ${firstLine.bottom.toFixed(1)}]`,
                      });
                    }
                  }
                }
              }
            } else if (stacked) {
              const stackedGap = +(vBox.top - lBox.bottom).toFixed(2);
              if (Math.abs(stackedGap - tol.trackStackedGap) > tol.trackTolerance) {
                failures.push({
                  check: "C2",
                  target: describeEl(track),
                  message: `stacked track gap is ${stackedGap}px (expected ${tol.trackStackedGap} ± ${tol.trackTolerance})`,
                  actual: stackedGap,
                  expected: `${tol.trackStackedGap} ± ${tol.trackTolerance}`,
                });
              }
            }
          }

          if (sideValueStarts.length >= 2) {
            const drift = +(Math.max(...sideValueStarts) - Math.min(...sideValueStarts)).toFixed(2);
            if (drift > tol.trackTolerance) {
              failures.push({
                check: "C2",
                target: describeEl(track),
                message: `track value starts drift by ${drift}px across rows (expected equal ± ${tol.trackTolerance})`,
                actual: drift,
                expected: `<= ${tol.trackTolerance}`,
              });
            }
          }

          if (sideValueStarts.length >= 1) {
            const edge = sideValueStarts[0]!;
            // Apply expected value edge based on container width (caller override, else 176 for wide dl, 96 for narrow="line").
            const isNarrowLine = track.getAttribute("data-narrow") === "line" && tRect.width < tol.trackNarrowBreakpoint;
            const expectedEdge = cfg.expectedValueEdge ?? (track.tagName === "DL" ? (isNarrowLine ? tol.trackNarrowLineValueEdge : tol.trackValueEdge) : undefined);
            if (expectedEdge !== undefined && Math.abs(edge - expectedEdge) > tol.trackTolerance) {
              failures.push({
                check: "C2",
                target: describeEl(track),
                message: `track value edge is ${edge}px (expected ${expectedEdge} ± ${tol.trackTolerance})`,
                actual: edge,
                expected: `${expectedEdge} ± ${tol.trackTolerance}`,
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

        for (const [groupName, list] of groupEdges) {
          if (list.length < 2) continue;
          const edges = list.map((x) => x.edge);
          const drift = +(Math.max(...edges) - Math.min(...edges)).toFixed(2);
          if (drift > tol.trackTolerance) {
            failures.push({
              check: "C2",
              target: `track-group:${groupName}`,
              message: `adjacent tracks in group "${groupName}" drift by ${drift}px (${list.map((x) => `${x.target}=${x.edge}`).join(", ")})`,
              actual: drift,
              expected: `<= ${tol.trackTolerance}`,
            });
          }
        }
      }

      // ---- C3: Text clearance (CSS line boxes, excluding control subtrees only; shipped 8px floor preserved for flat/TableCall non-wrap) ----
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
              // Exclude only control subtrees; prose beside a control inside the same cell is still measured.
              const ls = lineBoxes(cell, { skipControls: true });
              if (!ls.length) continue;
              const cRect = rectOf(cell);
              const topClear = +(ls[0]!.top - cRect.top).toFixed(2);
              const bottomClear = +(cRect.bottom - Math.max(...ls.map((r) => r.bottom))).toFixed(2);
              const hasCall = Boolean(cell.querySelector(".basalt-table-call, .table-call"));
              const minClear = wraps
                ? (row - tol.lineHeightSm) / 2 - tol.clearanceTolerance
                : (hasCall || flat ? tol.nonWrapFloor : Math.min(tol.nonWrapFloor, (row - tol.lineHeightSm) / 2)) - tol.clearanceTolerance;
              if (topClear < minClear) {
                failures.push({
                  check: "C3",
                  target: `${label} r${ri + 1}c${ci + 1}`,
                  message: `top CSS line-box clearance is ${topClear}px (expected >= ${minClear} for row ${row})`,
                  actual: topClear,
                  expected: `>= ${minClear}`,
                });
              }
              if (bottomClear < minClear) {
                failures.push({
                  check: "C3",
                  target: `${label} r${ri + 1}c${ci + 1}`,
                  message: `bottom CSS line-box clearance is ${bottomClear}px (expected >= ${minClear} for row ${row})`,
                  actual: bottomClear,
                  expected: `>= ${minClear}`,
                });
              }
            }
          }
        }
      }

      // ---- C4: First line in wrap tables (all controls + boxed badges + first CSS line box: spread <= 1 AND floor centre row/2 ± 1) ----
      if (active.has("C4") && !input.enlargedText) {
        const BOX_SELECTOR = `${INTERACTIVE_CONTROL}, .basalt-badge[data-variant="outline"], .badge`;
        for (const table of document.querySelectorAll("table")) {
          if (!isVisible(table) || !isWrapTable(table)) continue;
          const row = rowFloor(table);
          const floorCentre = row / 2;
          const label = describeEl(table.closest("[aria-label]") ?? table);
          const body = table.tBodies[0];
          if (!body) continue;

          for (let ri = 0; ri < body.rows.length; ri++) {
            const tr = body.rows[ri]!;
            if (!isVisible(tr) || tr.hasAttribute("data-empty")) continue;
            const trTop = rectOf(tr).top;
            const centres: Array<{ cell: number; centre: number }> = [];

            for (let ci = 0; ci < tr.cells.length; ci++) {
              const cell = tr.cells[ci]!;
              if (!isVisible(cell)) continue;
              // Measure every outermost visible control/badge inside the cell (including wrapped/nested controls).
              const rawBoxes = [...cell.querySelectorAll(BOX_SELECTOR)].filter(isVisible);
              const topBoxes = rawBoxes.filter((el) => !rawBoxes.some((other) => other !== el && other.contains(el)));
              for (const boxEl of topBoxes) {
                const hb = effectiveHitBox(boxEl);
                centres.push({ cell: ci + 1, centre: +(hb.top + hb.height / 2 - trTop).toFixed(2) });
              }
              const ls = lineBoxes(cell, { skipControls: true }).filter((l) => {
                // Skip text belonging solely to a measured boxed badge so it is not double-counted against its box.
                return topBoxes.every((b) => l.top < rectOf(b).top - 1 || l.bottom > rectOf(b).bottom + 1 || l.left < rectOf(b).left - 1 || l.right > rectOf(b).right + 1);
              });
              if (ls.length) {
                centres.push({ cell: ci + 1, centre: +(ls[0]!.top + ls[0]!.height / 2 - trTop).toFixed(2) });
              }
            }

            if (centres.length >= 2) {
              const vals = centres.map((c) => c.centre);
              const spread = +(Math.max(...vals) - Math.min(...vals)).toFixed(2);
              if (spread > tol.firstLineSpread) {
                failures.push({
                  check: "C4",
                  target: `${label} r${ri + 1}`,
                  message: `first-line centre spread across row is ${spread}px (expected <= ${tol.firstLineSpread})`,
                  actual: spread,
                  expected: `<= ${tol.firstLineSpread}`,
                });
              }
            }
            for (const c of centres) {
              if (Math.abs(c.centre - floorCentre) > tol.floorCentreTolerance) {
                failures.push({
                  check: "C4",
                  target: `${label} r${ri + 1}c${c.cell}`,
                  message: `first-line / control centre is ${c.centre}px from row top (expected floor centre ${floorCentre} ± ${tol.floorCentreTolerance} for row ${row})`,
                  actual: c.centre,
                  expected: `${floorCentre} ± ${tol.floorCentreTolerance}`,
                });
              }
            }
          }
        }
      }

      // ---- C5: Columns in typed tables (Typed OM + behavioral resize remainder check, expanded col spans, validated types, 1(a) cap) ----
      if (active.has("C5")) {
        const validTypes = new Set<string>(tol.validColumnTypes);
        for (const table of document.querySelectorAll("table")) {
          if (!isVisible(table)) continue;
          const slots = expandVisibleCols(table);
          if (!slots.length) continue; // untyped plain table is out of scope for C5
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

          const leaves = leafHeaderCount(table);
          if (leaves <= 0) {
            failures.push({
              check: "C5",
              target: label,
              message: "typed table has no visible leaf headers in thead",
              actual: 0,
              expected: slots.length,
            });
          } else if (slots.length !== leaves) {
            failures.push({
              check: "C5",
              target: label,
              message: `col span total (${slots.length}) does not equal leaf headers (${leaves})`,
              actual: slots.length,
              expected: leaves,
            });
          }

          // Validate column types when any col declares `data-type`.
          const hasTypedCols = slots.some((s) => Boolean(s.type));
          if (hasTypedCols) {
            for (const s of slots) {
              if (!s.type || !validTypes.has(s.type)) {
                failures.push({
                  check: "C5",
                  target: `${label} slot ${s.slotIndex + 1}`,
                  message: `column slot ${s.slotIndex + 1} has missing or invalid data-type "${s.type}"`,
                  actual: s.type || "(empty)",
                  expected: tol.validColumnTypes.join("|"),
                });
              }
            }
          }

          // Identify remainder via CSS Typed OM pre-layout width AND cross-check with behavioral table width growth.
          const declaredRemainders = slots.filter((s) => s.declaredWidthPx === null);
          const probed = probeRemainderSlots(table, slots.length);
          const remainders = declaredRemainders.length === 1
            ? declaredRemainders
            : probed && probed.length === 1
              ? [slots[probed[0]!]!]
              : declaredRemainders;

          if (declaredRemainders.length !== 1) {
            failures.push({
              check: "C5",
              target: label,
              message: `typed table has ${declaredRemainders.length} pre-layout widthless column(s) (expected 1)`,
              actual: declaredRemainders.length,
              expected: 1,
            });
          } else if (probed && (probed.length !== 1 || probed[0] !== declaredRemainders[0]!.slotIndex)) {
            failures.push({
              check: "C5",
              target: label,
              message: `behavioral width probe grew slot(s) [${probed.map((i) => i + 1).join(",")}] instead of declared remainder slot ${declaredRemainders[0]!.slotIndex + 1}`,
              actual: probed.map((i) => i + 1).join(",") || "none",
              expected: String(declaredRemainders[0]!.slotIndex + 1),
            });
          }

          if (remainders.length === 1) {
            const remType = remainders[0]!.type;
            const hasVisibleText = slots.some((s) => s.type === "text");
            const hasVisibleName = slots.some((s) => s.type === "name");
            if (hasTypedCols && !remType) {
              failures.push({ check: "C5", target: label, message: "remainder column has no data-type", actual: "(empty)", expected: hasVisibleText ? "text" : "name" });
            } else if (hasVisibleText && remType && remType !== "text") {
              failures.push({ check: "C5", target: label, message: `remainder column is "${remType}" while a visible "text" column exists`, actual: remType, expected: "text" });
            } else if (!hasVisibleText && hasVisibleName && remType && remType !== "name") {
              failures.push({ check: "C5", target: label, message: `remainder column is "${remType}" with no visible "text" column (expected "name")`, actual: remType, expected: "name" });
            }
          }

          // At most one wrapping column (mapped to physical slot indices).
          const wrapSlots = new Set<number>();
          for (const s of slots) if (s.type === "text") wrapSlots.add(s.slotIndex);
          const body = table.tBodies[0];
          if (body) {
            for (const tr of body.rows) {
              if (!isVisible(tr) || tr.hasAttribute("data-empty")) continue;
              for (const { cell, startSlot } of mapRowCellsToSlots(tr)) {
                if (cell.hasAttribute("data-wrap") || cell.querySelector(".basalt-table-call, .table-call")) {
                  wrapSlots.add(startSlot);
                } else {
                  const ws = getComputedStyle(cell).whiteSpace;
                  if (ws === "normal" || ws === "pre-wrap" || ws === "break-spaces") {
                    const ls = lineBoxes(cell, { skipControls: true });
                    const distinct = new Set(ls.map((r) => Math.round(r.top / 4))).size;
                    if (distinct > 1) wrapSlots.add(startSlot);
                  }
                }
              }
            }
          }
          if (wrapSlots.size > 1) {
            failures.push({
              check: "C5",
              target: label,
              message: `typed table has ${wrapSlots.size} wrapping columns (expected at most 1)`,
              actual: wrapSlots.size,
              expected: "<= 1",
            });
          }

          // Numeric columns end-aligned and tabular (by physical slot index).
          const numericSlots = new Set<number>();
          for (const s of slots) if (s.type === "number") numericSlots.add(s.slotIndex);
          const headRow = table.tHead?.rows[table.tHead.rows.length - 1];
          if (headRow) {
            for (const { cell, startSlot } of mapRowCellsToSlots(headRow)) {
              if (cell.hasAttribute("data-numeric")) numericSlots.add(startSlot);
            }
          }
          const endAligns = rtl ? new Set(["left", "end"]) : new Set(["right", "end"]);
          for (const row of table.rows) {
            if (!isVisible(row) || row.hasAttribute("data-empty")) continue;
            const inBody = row.parentElement?.tagName === "TBODY";
            for (const { cell, startSlot } of mapRowCellsToSlots(row)) {
              if (!numericSlots.has(startSlot) && !cell.hasAttribute("data-numeric")) continue;
              const cs = getComputedStyle(cell);
              if (!endAligns.has(cs.textAlign)) {
                failures.push({
                  check: "C5",
                  target: `${label} slot ${startSlot + 1}`,
                  message: `numeric cell text-align is "${cs.textAlign}" (expected end-aligned)`,
                  actual: cs.textAlign,
                  expected: rtl ? "left/end" : "right/end",
                });
              }
              if (inBody && !cs.fontVariantNumeric.includes("tabular-nums")) {
                failures.push({
                  check: "C5",
                  target: `${label} slot ${startSlot + 1}`,
                  message: `numeric body cell font-variant-numeric is "${cs.fontVariantNumeric}" (expected tabular-nums)`,
                  actual: cs.fontVariantNumeric,
                  expected: "tabular-nums",
                });
              }
            }
          }

          // Owner answer 1(a): standalone table declaring no text column is capped at fixed columns + 320 for the name.
          const inGroup = Boolean(table.closest(".basalt-table-group, .table-group, [data-geometry-group]"));
          const declaresNoText = table.hasAttribute("data-no-text") || Boolean(table.closest("[data-no-text]")) || (hasTypedCols && !slots.some((s) => s.type === "text") && !table.hasAttribute("data-declares-text"));
          if (!input.skipCapCheck && declaresNoText && !inGroup && !table.closest("[data-flat]")) {
            let fixedSum = 0;
            let allFixedReadable = true;
            for (const s of slots) {
              if (s.declaredWidthPx === null) continue;
              if (s.declaredWidthPx > 0) fixedSum += s.declaredWidthPx;
              else allFixedReadable = false;
            }
            if (allFixedReadable && fixedSum > 0) {
              const tW = +rectOf(table).width.toFixed(1);
              const cap = fixedSum + tol.nameCapWidth;
              if (tW > cap + 1) {
                failures.push({
                  check: "C5",
                  target: label,
                  message: `table with no text column is ${tW}px wide (exceeds 1(a) cap ${cap}px = fixed ${fixedSum} + ${tol.nameCapWidth})`,
                  actual: tW,
                  expected: `<= ${cap}`,
                });
              }
            }
          }
        }
      }

      // ---- C6: Fit under WCAG 1.4.12 spacing (text ranges inside cell content insets, nested clipping, sort seat + gap, nested controls, 56px seat exception) ----
      if (active.has("C6") && !input.enlargedText) {
        const wcag = document.createElement("style");
        wcag.setAttribute("data-basalt-geometry-wcag", "");
        wcag.textContent = "* { letter-spacing: 0.12em !important; word-spacing: 0.16em !important; line-height: 1.5 !important; } p { margin-bottom: 2em !important; }";
        document.head.append(wcag);
        try {
          await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
          for (const table of document.querySelectorAll("table")) {
            if (!isVisible(table)) continue;
            const slots = expandVisibleCols(table);
            if (!slots.length) continue;
            const label = describeEl(table.closest("[aria-label]") ?? table);
            const rtl = isRtl(table);

            const checkInnerClipAndInsets = (cell: Element, target: string, checkRanges: boolean) => {
              const cr = rectOf(cell);
              const cs = getComputedStyle(cell);
              const inL = cr.left + (parseFloat(cs.paddingLeft) || 0);
              const inR = cr.right - (parseFloat(cs.paddingRight) || 0);
              if (cell.scrollWidth > cell.clientWidth + 1) {
                failures.push({
                  check: "C6",
                  target,
                  message: `cell "${cell.textContent?.trim().slice(0, 30)}" overflows under WCAG 1.4.12 (${cell.scrollWidth} > ${cell.clientWidth})`,
                  actual: cell.scrollWidth,
                  expected: `<= ${cell.clientWidth}`,
                });
              }
              if (checkRanges) {
                for (const lr of lineBoxes(cell)) {
                  if (lr.left < inL - 0.5 || lr.right > inR + 0.5) {
                    failures.push({
                      check: "C6",
                      target,
                      message: `text extends into cell inset under WCAG 1.4.12 (text [${lr.left.toFixed(1)}, ${lr.right.toFixed(1)}] outside insets [${inL.toFixed(1)}, ${inR.toFixed(1)}])`,
                      actual: +(lr.right - lr.left).toFixed(1),
                      expected: `within [${inL.toFixed(1)}, ${inR.toFixed(1)}]`,
                    });
                    break;
                  }
                }
                for (const desc of cell.querySelectorAll("*")) {
                  if (!isVisible(desc) || isHiddenClass(desc)) continue;
                  const dcs = getComputedStyle(desc);
                  if ((dcs.overflowX === "hidden" || dcs.overflowX === "clip") && desc.scrollWidth > desc.clientWidth + 1) {
                    failures.push({
                      check: "C6",
                      target,
                      message: `nested element ${describeEl(desc)} clips/ellipsizes fixed text under WCAG 1.4.12 (${desc.scrollWidth} > ${desc.clientWidth})`,
                      actual: desc.scrollWidth,
                      expected: `<= ${desc.clientWidth}`,
                    });
                    break;
                  }
                }
              }
            };

            // Headers: fit inside insets + sortable headers keep 16px sort seat with gap.
            if (table.tHead) {
              for (const tr of table.tHead.rows) {
                if (!isVisible(tr)) continue;
                for (const { cell: th, startSlot } of mapRowCellsToSlots(tr)) {
                  checkInnerClipAndInsets(th, `${label} header slot ${startSlot + 1}`, true);
                  const isSortable = th.hasAttribute("data-sortable") || th.hasAttribute("aria-sort") || Boolean(th.querySelector(".basalt-sort"));
                  if (isSortable) {
                    const sortBtn = th.querySelector(".basalt-sort");
                    const host = sortBtn && isVisible(sortBtn) ? sortBtn : th;
                    const seat = th.querySelector(".basalt-sort-seat");
                    const sortLabel = th.querySelector(".basalt-sort-label");
                    if (sortBtn && isVisible(sortBtn)) checkInnerClipAndInsets(sortBtn, `${label} sort header slot ${startSlot + 1}`, true);
                    if (!seat || !isVisible(seat)) {
                      failures.push({ check: "C6", target: `${label} sort header slot ${startSlot + 1}`, message: "sortable header is missing a visible 16px sort seat", actual: "missing", expected: `${tol.sortSeatWidth}px` });
                    } else {
                      const sr = rectOf(seat);
                      const hRect = rectOf(host);
                      const hcs = getComputedStyle(host);
                      const inL = hRect.left + (parseFloat(hcs.paddingLeft) || 0);
                      const inR = hRect.right - (parseFloat(hcs.paddingRight) || 0);
                      if (sr.width < tol.sortSeatWidth - 0.5) {
                        failures.push({ check: "C6", target: `${label} sort header slot ${startSlot + 1}`, message: `sort seat width is ${sr.width.toFixed(1)}px (expected ${tol.sortSeatWidth}px)`, actual: +sr.width.toFixed(1), expected: tol.sortSeatWidth });
                      }
                      if (sr.left < inL - 0.5 || sr.right > inR + 0.5) {
                        failures.push({ check: "C6", target: `${label} sort header slot ${startSlot + 1}`, message: `sort seat extends outside header insets`, actual: +sr.right.toFixed(1), expected: `<= ${inR.toFixed(1)}` });
                      }
                      if (sortLabel && isVisible(sortLabel)) {
                        const ls = lineBoxes(sortLabel);
                        if (ls.length) {
                          const labelEdge = rtl ? Math.min(...ls.map((l) => l.left)) : Math.max(...ls.map((l) => l.right));
                          const seatEdge = rtl ? sr.right : sr.left;
                          const seatGap = +(rtl ? labelEdge - seatEdge : seatEdge - labelEdge).toFixed(2);
                          if (seatGap < tol.sortSeatGapMin - 0.5) {
                            failures.push({
                              check: "C6",
                              target: `${label} sort header slot ${startSlot + 1}`,
                              message: `sort label to sort seat gap is ${seatGap}px under WCAG 1.4.12 (expected >= ${tol.sortSeatGapMin})`,
                              actual: seatGap,
                              expected: `>= ${tol.sortSeatGapMin}`,
                            });
                          }
                        }
                      }
                    }
                  }
                }
              }
            }

            // Body cells: fixed-form cells checked for full text inside insets; ALL nested controls checked for hit-box containment.
            const body = table.tBodies[0];
            if (body) {
              for (let ri = 0; ri < body.rows.length; ri++) {
                const tr = body.rows[ri]!;
                if (!isVisible(tr) || tr.hasAttribute("data-empty")) continue;
                for (const { cell, startSlot } of mapRowCellsToSlots(tr)) {
                  const slot = slots[startSlot];
                  const colType = slot?.type ?? "";
                  const fixedForm = Boolean(slot && slot.declaredWidthPx !== null && colType !== "name" && colType !== "text" && !cell.hasAttribute("data-wrap"));
                  const controls = [...cell.querySelectorAll(INTERACTIVE_CONTROL)].filter(isVisible);
                  const topControls = controls.filter((el) => !controls.some((other) => other !== el && other.contains(el)));

                  if (fixedForm && !topControls.length) {
                    checkInnerClipAndInsets(cell, `${label} r${ri + 1}s${startSlot + 1} (${colType || "fixed"})`, true);
                  }

                  if (topControls.length) {
                    const cr = rectOf(cell);
                    const cs = getComputedStyle(cell);
                    const padL = parseFloat(cs.paddingLeft) || 0;
                    const padR = parseFloat(cs.paddingRight) || 0;
                    const iconSeat = isSingleIconSeat(cell, colType);
                    const inL = iconSeat ? cr.left : cr.left + padL;
                    const inR = iconSeat ? cr.right : cr.right - padR;

                    for (const ctrl of topControls) {
                      const hb = effectiveHitBox(ctrl);
                      if (hb.left < inL - 0.5 || hb.right > inR + 0.5) {
                        failures.push({
                          check: "C6",
                          target: `${label} r${ri + 1}s${startSlot + 1}`,
                          message: `control hit box [${hb.left.toFixed(1)}, ${hb.right.toFixed(1)}] overflows cell insets [${inL.toFixed(1)}, ${inR.toFixed(1)}] under WCAG 1.4.12`,
                          actual: +hb.width.toFixed(1),
                          expected: `<= ${(inR - inL).toFixed(1)}`,
                        });
                      }
                      if (hb.top < cr.top - 0.5 || hb.bottom > cr.bottom + 0.5) {
                        failures.push({
                          check: "C6",
                          target: `${label} r${ri + 1}s${startSlot + 1}`,
                          message: `control hit box [${hb.top.toFixed(1)}, ${hb.bottom.toFixed(1)}] overflows cell block bounds [${cr.top.toFixed(1)}, ${cr.bottom.toFixed(1)}]`,
                          actual: +hb.height.toFixed(1),
                          expected: `<= ${cr.height.toFixed(1)}`,
                        });
                      }
                      const ccs = getComputedStyle(ctrl);
                      const cInL = rectOf(ctrl).left + (parseFloat(ccs.paddingLeft) || 0) + (parseFloat(ccs.borderLeftWidth) || 0);
                      const cInR = rectOf(ctrl).right - (parseFloat(ccs.paddingRight) || 0) - (parseFloat(ccs.borderRightWidth) || 0);
                      const ctrlLines = lineBoxes(ctrl);
                      if (ctrl.scrollWidth > ctrl.clientWidth + 1 || ctrlLines.some((l) => l.left < cInL - 0.5 || l.right > cInR + 0.5)) {
                        failures.push({
                          check: "C6",
                          target: `${label} r${ri + 1}s${startSlot + 1}`,
                          message: `control label overflows its button insets under WCAG 1.4.12`,
                          actual: ctrl.scrollWidth,
                          expected: `<= ${ctrl.clientWidth}`,
                        });
                      }
                    }
                  }
                }
              }
            }
          }
        } finally {
          wcag.remove();
        }
      }

      // ---- C7: TableGroup (shared 1(a) cap on outer boxes, matching schema subsets, actual name column after select, required shared slots) ----
      if (active.has("C7")) {
        const groupMap = new Map<Element, GeometryGroupConfig>();
        for (const cfg of input.groups) {
          for (const el of document.querySelectorAll(cfg.selector)) {
            if (!isVisible(el)) continue;
            const prev = groupMap.get(el);
            groupMap.set(el, prev ? { ...prev, ...cfg } : { ...cfg });
          }
        }

        for (const [group, cfg] of groupMap) {
          const tables = [...group.querySelectorAll("table")].filter(isVisible) as HTMLTableElement[];
          if (tables.length < 2) continue;
          const gLabel = describeEl(group);

          // Compare outer box widths (for equal group width and shared 1(a) cap) and inner table widths.
          const outerOf = (t: HTMLTableElement) => t.closest(".basalt-table-container, .table-wrap") ?? t;
          const outerWidths = tables.map((t) => +rectOf(outerOf(t)).width.toFixed(2));
          const outerDrift = +(Math.max(...outerWidths) - Math.min(...outerWidths)).toFixed(2);
          if (outerDrift > tol.groupTolerance) {
            failures.push({
              check: "C7",
              target: gLabel,
              message: `grouped table outer widths drift by ${outerDrift}px (${outerWidths.join(", ")})`,
              actual: outerDrift,
              expected: `<= ${tol.groupTolerance}`,
            });
          }

          // Enforce owner answer 1(a) shared group cap (largest fixedSum + 320 among member tables, clamped to group width).
          const tableMeta = tables.map((t) => {
            const slots = expandVisibleCols(t);
            const hasText = slots.some((s) => s.type === "text");
            const fixedSum = slots.reduce((sum, s) => sum + (s.declaredWidthPx ?? 0), 0);
            const nameSlot = slots.find((s) => s.type === "name")?.slotIndex ?? 0;
            const schemaKey = slots.map((s) => s.type || "?").join("|");
            return { table: t, slots, hasText, fixedSum, nameSlot, schemaKey };
          });

          const allNoText = tableMeta.every((m) => !m.hasText && m.slots.length > 0 && m.fixedSum > 0);
          if (allNoText) {
            const maxFixed = Math.max(...tableMeta.map((m) => m.fixedSum));
            const groupW = rectOf(group).width;
            const sharedCap = Math.min(groupW, maxFixed + tol.nameCapWidth + 2);
            for (let i = 0; i < tables.length; i++) {
              const ow = outerWidths[i]!;
              if (ow > sharedCap + 1) {
                failures.push({
                  check: "C7",
                  target: `${gLabel} table ${i + 1}`,
                  message: `grouped no-text table width is ${ow}px (exceeds shared 1(a) cap ${sharedCap.toFixed(1)}px = max fixed ${maxFixed} + ${tol.nameCapWidth})`,
                  actual: ow,
                  expected: `<= ${sharedCap.toFixed(1)}`,
                });
              }
            }
          }

          const slotEdges = (table: HTMLTableElement, slotIdx: number): { start: number; end: number } | null => {
            const row = table.tHead?.rows[table.tHead.rows.length - 1] ?? table.tBodies[0]?.rows[0];
            if (!row) return null;
            const entry = mapRowCellsToSlots(row).find((m) => m.startSlot === slotIdx);
            if (!entry) return null;
            const tr = rectOf(table);
            const cr = rectOf(entry.cell);
            const rtl = isRtl(table);
            return {
              start: +(rtl ? tr.right - cr.right : cr.left - tr.left).toFixed(2),
              end: +(rtl ? tr.right - cr.left : cr.right - tr.left).toFixed(2),
            };
          };

          // Partition by schema so any matching subset of >= 2 tables still checks every slot, even if an unlike 3rd table exists.
          const bySchema = new Map<string, typeof tableMeta>();
          for (const m of tableMeta) {
            const list = bySchema.get(m.schemaKey) ?? [];
            list.push(m);
            bySchema.set(m.schemaKey, list);
          }

          for (const [, subset] of bySchema) {
            if (subset.length < 2) continue;
            const innerWidths = subset.map((m) => +rectOf(m.table).width.toFixed(2));
            const innerDrift = +(Math.max(...innerWidths) - Math.min(...innerWidths)).toFixed(2);
            if (innerDrift > tol.groupTolerance) {
              failures.push({
                check: "C7",
                target: gLabel,
                message: `same-schema table inner widths drift by ${innerDrift}px (${innerWidths.join(", ")})`,
                actual: innerDrift,
                expected: `<= ${tol.groupTolerance}`,
              });
            }
            const count = subset[0]!.slots.length;
            for (let s = 0; s < count; s++) {
              const edges = subset.map((m) => slotEdges(m.table, s)).filter((x): x is { start: number; end: number } => Boolean(x));
              if (edges.length < 2) continue;
              const sDrift = +(Math.max(...edges.map((e) => e.start)) - Math.min(...edges.map((e) => e.start))).toFixed(2);
              const eDrift = +(Math.max(...edges.map((e) => e.end)) - Math.min(...edges.map((e) => e.end))).toFixed(2);
              if (sDrift > tol.groupTolerance || eDrift > tol.groupTolerance) {
                failures.push({
                  check: "C7",
                  target: `${gLabel} slot ${s + 1}`,
                  message: `shared slot ${s + 1} drifts by start=${sDrift}px, end=${eDrift}px (expected <= ${tol.groupTolerance})`,
                  actual: Math.max(sDrift, eDrift),
                  expected: `<= ${tol.groupTolerance}`,
                });
              }
            }
          }

          // Unlike schemas: compare actual `name` column's start edge (even after a leading `select` column) + required explicitly named slots.
          if (bySchema.size > 1) {
            const nameStarts = tableMeta.map((m) => slotEdges(m.table, m.nameSlot)?.start).filter((x): x is number => x !== undefined);
            if (nameStarts.length >= 2) {
              const drift = +(Math.max(...nameStarts) - Math.min(...nameStarts)).toFixed(2);
              if (drift > tol.groupTolerance) {
                failures.push({
                  check: "C7",
                  target: `${gLabel} name start`,
                  message: `unlike-schema group name column start drifts by ${drift}px (expected <= ${tol.groupTolerance})`,
                  actual: drift,
                  expected: `<= ${tol.groupTolerance}`,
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
              if (edges.length < tables.length) {
                failures.push({
                  check: "C7",
                  target: `${gLabel} shared slot ${s + 1}`,
                  message: `configured shared slot ${s + 1} resolved in only ${edges.length} of ${tables.length} tables`,
                  actual: edges.length,
                  expected: tables.length,
                });
                continue;
              }
              const sDrift = +(Math.max(...edges.map((e) => e.start)) - Math.min(...edges.map((e) => e.start))).toFixed(2);
              const eDrift = +(Math.max(...edges.map((e) => e.end)) - Math.min(...edges.map((e) => e.end))).toFixed(2);
              if (sDrift > tol.groupTolerance || eDrift > tol.groupTolerance) {
                failures.push({
                  check: "C7",
                  target: `${gLabel} shared slot ${s + 1}`,
                  message: `named shared slot ${s + 1} drifts by start=${sDrift}px, end=${eDrift}px (expected <= ${tol.groupTolerance})`,
                  actual: Math.max(sDrift, eDrift),
                  expected: `<= ${tol.groupTolerance}`,
                });
              }
            }

            const bySlotName = new Map<string, Array<{ start: number; end: number }>>();
            for (const m of tableMeta) {
              for (const s of m.slots) {
                if (!s.slotName) continue;
                const edge = slotEdges(m.table, s.slotIndex);
                if (!edge) continue;
                const list = bySlotName.get(s.slotName) ?? [];
                list.push(edge);
                bySlotName.set(s.slotName, list);
              }
            }
            for (const [name, edges] of bySlotName) {
              if (edges.length < 2) {
                failures.push({
                  check: "C7",
                  target: `${gLabel} slot "${name}"`,
                  message: `named slot "${name}" resolved in fewer than 2 tables (${edges.length})`,
                  actual: edges.length,
                  expected: ">= 2",
                });
                continue;
              }
              const sDrift = +(Math.max(...edges.map((e) => e.start)) - Math.min(...edges.map((e) => e.start))).toFixed(2);
              const eDrift = +(Math.max(...edges.map((e) => e.end)) - Math.min(...edges.map((e) => e.end))).toFixed(2);
              if (sDrift > tol.groupTolerance || eDrift > tol.groupTolerance) {
                failures.push({
                  check: "C7",
                  target: `${gLabel} slot "${name}"`,
                  message: `named slot "${name}" drifts by start=${sDrift}px, end=${eDrift}px (expected <= ${tol.groupTolerance})`,
                  actual: Math.max(sDrift, eDrift),
                  expected: `<= ${tol.groupTolerance}`,
                });
              }
            }
          }
        }
      }

      // ---- C8: Content edge (independent role inset 20/16 checked against BOTH --basalt-content-inset and contents; scrollable flat table band; zero-inset trailing icon seat) ----
      if (active.has("C8")) {
        const containerMap = new Map<Element, GeometryContainerConfig>();
        for (const cfg of input.containers) {
          for (const el of document.querySelectorAll(cfg.selector)) {
            if (!isVisible(el)) continue;
            const prev = containerMap.get(el);
            containerMap.set(el, prev ? { ...prev, ...cfg } : { ...cfg });
          }
        }

        for (const [box, cfg] of containerMap) {
          const rtl = isRtl(box);
          const bRect = rectOf(box);
          const bStyle = getComputedStyle(box);
          const borderStart = parseFloat(rtl ? bStyle.borderRightWidth : bStyle.borderLeftWidth) || 0;
          const borderEnd = parseFloat(rtl ? bStyle.borderLeftWidth : bStyle.borderRightWidth) || 0;
          const rimStart = rtl ? bRect.right - borderStart : bRect.left + borderStart;
          const rimEnd = rtl ? bRect.left + borderEnd : bRect.right - borderEnd;
          const inset = cfg.inset;
          const cLabel = describeEl(box);

          // Compare the container's published `--basalt-content-inset` against the independent contract inset.
          const propInset = resolveCssLength(box, "--basalt-content-inset");
          if (propInset !== null && Math.abs(propInset - inset) > tol.insetTolerance) {
            failures.push({
              check: "C8",
              target: `${cLabel} (--basalt-content-inset)`,
              message: `--basalt-content-inset is ${propInset}px (expected ${inset} ± ${tol.insetTolerance})`,
              actual: propInset,
              expected: `${inset} ± ${tol.insetTolerance}`,
            });
          } else if (cfg.requireProperty && propInset === null) {
            failures.push({
              check: "C8",
              target: `${cLabel} (--basalt-content-inset)`,
              message: `container does not publish --basalt-content-inset (expected ${inset}px)`,
              actual: "unset",
              expected: inset,
            });
          }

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
                const ls = lineBoxes(el);
                if (ls.length) startEdge = rtl ? ls[0]!.right : ls[0]!.left;
                else {
                  const r = rectOf(el);
                  startEdge = rtl ? r.right : r.left;
                }
              }
            }
            if (startEdge === null) return;
            const offset = +(rtl ? rimStart - startEdge : startEdge - rimStart).toFixed(2);
            if (Math.abs(offset - inset) > tol.insetTolerance) {
              failures.push({
                check: "C8",
                target: `${cLabel} (${role})`,
                message: `content edge offset is ${offset}px from container inner rim (expected ${inset} ± ${tol.insetTolerance})`,
                actual: offset,
                expected: `${inset} ± ${tol.insetTolerance}`,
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
              const wRect = rectOf(wrap);
              const wrapStartDiff = +(Math.abs((rtl ? wRect.right : wRect.left) - rimStart)).toFixed(2);
              const wrapEndDiff = +(Math.abs((rtl ? wRect.left : wRect.right) - rimEnd)).toFixed(2);
              if (wrapStartDiff > tol.insetTolerance || wrapEndDiff > tol.insetTolerance) {
                failures.push({
                  check: "C8",
                  target: `${cLabel} (flat table scrollport)`,
                  message: `flat table wrapper misses container inner rim by start=${wrapStartDiff}px, end=${wrapEndDiff}px (expected 0 ± ${tol.insetTolerance})`,
                  actual: Math.max(wrapStartDiff, wrapEndDiff),
                  expected: `0 ± ${tol.insetTolerance}`,
                });
              }

              const thead = table.tHead;
              if (thead && isVisible(thead)) {
                const prevScroll = wrap.scrollLeft;
                try {
                  wrap.scrollLeft = 0;
                  const trStart = rectOf(thead);
                  const bandStartDiff = +(Math.abs((rtl ? trStart.right : trStart.left) - rimStart)).toFixed(2);
                  if (bandStartDiff > tol.insetTolerance) {
                    failures.push({
                      check: "C8",
                      target: `${cLabel} (flat table band start)`,
                      message: `flat table header band start misses container inner rim by ${bandStartDiff}px (expected 0 ± ${tol.insetTolerance})`,
                      actual: bandStartDiff,
                      expected: `0 ± ${tol.insetTolerance}`,
                    });
                  }
                  const scrolls = wrap.scrollWidth > wrap.clientWidth + 1;
                  if (scrolls) {
                    wrap.scrollLeft = rtl ? -(wrap.scrollWidth - wrap.clientWidth) : wrap.scrollWidth - wrap.clientWidth;
                  }
                  const trEnd = rectOf(thead);
                  const bandEndDiff = +(Math.abs((rtl ? trEnd.left : trEnd.right) - rimEnd)).toFixed(2);
                  if (bandEndDiff > tol.insetTolerance) {
                    failures.push({
                      check: "C8",
                      target: `${cLabel} (flat table band end)`,
                      message: `flat table header band end (at scroll end) misses container inner rim by ${bandEndDiff}px (expected 0 ± ${tol.insetTolerance})`,
                      actual: bandEndDiff,
                      expected: `0 ± ${tol.insetTolerance}`,
                    });
                  }
                } finally {
                  wrap.scrollLeft = prevScroll;
                }
                const firstHeadCell = thead.rows[0]?.cells[0];
                if (firstHeadCell && isVisible(firstHeadCell)) checkStartOffset(firstHeadCell, "flat table head");
              }

              const firstRow = table.tBodies[0]?.rows[0];
              const firstBodyCell = firstRow?.cells[0];
              if (firstBodyCell && isVisible(firstBodyCell)) checkStartOffset(firstBodyCell, "flat table first cell");

              const lastBodyCell = firstRow?.cells[firstRow.cells.length - 1];
              if (lastBodyCell && isVisible(lastBodyCell)) {
                const slots = expandVisibleCols(table);
                const lastColType = slots[slots.length - 1]?.type ?? "";
                const lcs = getComputedStyle(lastBodyCell);
                const padEnd = +(parseFloat(rtl ? lcs.paddingLeft : lcs.paddingRight) || 0).toFixed(2);
                const expectedEndPad = isSingleIconSeat(lastBodyCell, lastColType) ? 0 : inset;
                if (Math.abs(padEnd - expectedEndPad) > tol.insetTolerance) {
                  failures.push({
                    check: "C8",
                    target: `${cLabel} (flat table last cell)`,
                    message: `flat table last cell inline-end padding is ${padEnd}px (expected ${expectedEndPad} ± ${tol.insetTolerance})`,
                    actual: padEnd,
                    expected: `${expectedEndPad} ± ${tol.insetTolerance}`,
                  });
                }
              }
            }
          }
        }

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
                if (drift > tol.insetTolerance) {
                  failures.push({
                    check: "C8",
                    target: describeEl(item),
                    message: `frame edge drifts by ${drift}px from page row start (expected 0 ± ${tol.insetTolerance})`,
                    actual: drift,
                    expected: `0 ± ${tol.insetTolerance}`,
                  });
                }
              }
            }
          }
        }
      }

      // ---- C10: Review page (per-question membership without pooling, open decision table, closed supporting & answer disclosures, no sideways scroll, closed height reported) ----
      if (active.has("C10") && input.review) {
        const rv = input.review;
        if (document.documentElement.scrollWidth > window.innerWidth + 0.5) {
          failures.push({
            check: "C10",
            target: "document",
            message: `sideways page scroll: scrollWidth ${document.documentElement.scrollWidth} > innerWidth ${window.innerWidth}`,
            actual: document.documentElement.scrollWidth,
            expected: `<= ${window.innerWidth}`,
          });
        }

        const ref = window.innerWidth >= 1024 ? tol.closedHeightRef.desktop : tol.closedHeightRef.phone;
        closedHeight.push({ width: window.innerWidth, height: document.documentElement.scrollHeight, reference: ref, theme: input.theme });

        // Enumerate ALL question sections (never filter hidden before counting).
        const qSel = rv.questionSections ?? 'section[data-kind="question"], .hub-q, .g-q';
        const allQuestions = [...document.querySelectorAll(qSel)];
        if (allQuestions.length === 0) {
          failures.push({ check: "C10", target: "questions", message: `no question sections matched "${qSel}"`, actual: 0, expected: rv.expectedQuestions ?? ">= 1" });
        } else if (rv.expectedQuestions !== undefined && allQuestions.length !== rv.expectedQuestions) {
          failures.push({ check: "C10", target: "questions", message: `found ${allQuestions.length} question section(s) (expected ${rv.expectedQuestions})`, actual: allQuestions.length, expected: rv.expectedQuestions });
        }

        const checkInViewport = (el: Element | null, name: string) => {
          if (!el || !isVisible(el)) {
            failures.push({ check: "C10", target: name, message: `first-screen element "${name}" is missing or hidden`, actual: "hidden", expected: "visible on first screen" });
            return;
          }
          const r = rectOf(el);
          if (r.top < -0.5 || r.bottom + window.scrollY > window.innerHeight + 0.5) {
            failures.push({
              check: "C10",
              target: `${name} (${describeEl(el)})`,
              message: `"${name}" falls outside first screen [${r.top.toFixed(1)}, ${(r.bottom + window.scrollY).toFixed(1)}] at viewport height ${window.innerHeight}`,
              actual: +(r.bottom + window.scrollY).toFixed(1),
              expected: `<= ${window.innerHeight}`,
            });
          }
        };

        // First-screen membership applies at default text and yields at 200% text.
        if (!input.enlargedText) {
          checkInViewport(document.querySelector(rv.title ?? "h1"), "title");
          checkInViewport(document.querySelector(rv.lead ?? ".lead, .basalt-lead"), "lead");

          if (rv.indexItems) {
            const items = [...document.querySelectorAll(rv.indexItems)];
            const expectedCount = rv.expectedQuestions ?? allQuestions.length;
            if (items.length < expectedCount) {
              failures.push({ check: "C10", target: "question index", message: `index has ${items.length} item(s) for ${expectedCount} question(s)`, actual: items.length, expected: expectedCount });
            }
            items.forEach((item, idx) => checkInViewport(item, `question index #${idx + 1}`));
          }
          if (rv.indexStates) {
            const states = [...document.querySelectorAll(rv.indexStates)];
            const expectedCount = rv.expectedQuestions ?? allQuestions.length;
            if (states.length < expectedCount) {
              failures.push({ check: "C10", target: "question index states", message: `index has ${states.length} state(s) for ${expectedCount} question(s)`, actual: states.length, expected: expectedCount });
            }
            states.forEach((st, idx) => checkInViewport(st, `question index state #${idx + 1}`));
          }

          if (window.innerWidth >= 1024) {
            if (rv.figures) {
              const figs = [...document.querySelectorAll(rv.figures)];
              if (figs.length === 0 || figs.length > 4) {
                failures.push({ check: "C10", target: "headline figures", message: `headline figures count is ${figs.length} (expected 1..4)`, actual: figs.length, expected: "1..4" });
              }
              figs.forEach((fig, idx) => checkInViewport(fig, `headline figure #${idx + 1}`));
            }
            // Per-question check: on 2–3 question pages check EVERY question's ask & choices individually; else question 1.
            const firstScreenQuestions = allQuestions.length >= 2 && allQuestions.length <= 3 ? allQuestions : allQuestions.slice(0, 1);
            const askSel = rv.questionAsk ?? ".hub-q, .g-ask, p";
            const choiceSel = rv.questionChoices ?? ".choice";
            firstScreenQuestions.forEach((q, qi) => {
              if (!isVisible(q)) {
                failures.push({ check: "C10", target: `question #${qi + 1}`, message: `question #${qi + 1} is hidden`, actual: "hidden", expected: "visible" });
                return;
              }
              checkInViewport(q.querySelector(askSel), `question #${qi + 1} ask`);
              const choices = [...q.querySelectorAll(choiceSel)];
              if (choices.length < 2) {
                failures.push({ check: "C10", target: `question #${qi + 1} choices`, message: `question #${qi + 1} has ${choices.length} choice(s) (expected >= 2)`, actual: choices.length, expected: ">= 2" });
              }
              choices.forEach((choice, ci) => checkInViewport(choice, `question #${qi + 1} choice #${ci + 1}`));
            });
          }
        }

        // Decision table must exist, be visible, and NOT be collapsed inside a closed <details>.
        if (rv.decisionTable) {
          const dt = document.querySelector(rv.decisionTable);
          if (!dt || !isVisible(dt) || Boolean(dt.closest("details:not([open])"))) {
            failures.push({ check: "C10", target: "decisionTable", message: `decision table ("${rv.decisionTable}") is missing, hidden, or collapsed`, actual: dt ? "hidden/collapsed" : "missing", expected: "open and visible" });
          }
        }

        // Supporting sections must exist and start closed under owner answer 3(a).
        if (rv.supportingDetails) {
          const sups = [...document.querySelectorAll(rv.supportingDetails)];
          const minSup = rv.minSupportingDetails ?? 1;
          if (sups.length < minSup) {
            failures.push({ check: "C10", target: "supportingDetails", message: `found ${sups.length} supporting disclosure(s) (expected >= ${minSup})`, actual: sups.length, expected: `>= ${minSup}` });
          }
          for (const d of sups) {
            if (d instanceof HTMLDetailsElement && d.open) {
              failures.push({ check: "C10", target: describeEl(d), message: "supporting section starts open (expected closed under 3(a))", actual: "open", expected: "closed" });
            }
          }
        }

        // Answer-text disclosure must exist and start closed.
        if (rv.answerTextDetails) {
          const ans = [...document.querySelectorAll(rv.answerTextDetails)];
          if (ans.length === 0) {
            failures.push({ check: "C10", target: "answerTextDetails", message: `answer-text disclosure ("${rv.answerTextDetails}") not found`, actual: 0, expected: ">= 1" });
          }
          for (const d of ans) {
            if (d instanceof HTMLDetailsElement && d.open) {
              failures.push({ check: "C10", target: describeEl(d), message: "copied answer-text disclosure starts open (expected closed)", actual: "open", expected: "closed" });
            }
          }
        }

        // Copy controls: at least 2 visible, enabled, non-inert controls.
        if (rv.copyButtons) {
          const copies = [...document.querySelectorAll(rv.copyButtons)].filter(isVisible) as HTMLElement[];
          if (copies.length < 2) {
            failures.push({ check: "C10", target: "copyButtons", message: `found ${copies.length} visible Copy answers control(s) (expected >= 2)`, actual: copies.length, expected: ">= 2" });
          }
          for (const btn of copies) {
            if (btn.tabIndex < 0 || (btn as HTMLButtonElement).disabled || Boolean(btn.closest("[inert], [aria-hidden='true']"))) {
              failures.push({ check: "C10", target: describeEl(btn), message: "Copy answers control is disabled, inert, or non-focusable", actual: btn.tabIndex, expected: ">= 0 and enabled" });
            }
          }
        }

        // Note triggers: require one per question (or an already-open usable textarea).
        if (rv.noteTriggers) {
          const triggers = [...document.querySelectorAll(rv.noteTriggers)] as HTMLElement[];
          const expectedNotes = rv.expectedQuestions ?? allQuestions.length;
          if (triggers.length < expectedNotes) {
            failures.push({ check: "C10", target: "noteTriggers", message: `found ${triggers.length} note trigger(s) for ${expectedNotes} question(s)`, actual: triggers.length, expected: expectedNotes });
          }
          const fieldSel = rv.noteFields ?? "textarea[data-note], textarea";
          for (const trigger of triggers) {
            const controlsId = trigger.getAttribute("aria-controls");
            const controlled = controlsId ? document.getElementById(controlsId) : trigger.closest("section");
            const textarea = controlled?.querySelector<HTMLTextAreaElement>(fieldSel) ?? null;
            if (isVisible(trigger)) {
              if (trigger.tabIndex < 0 || (trigger as HTMLButtonElement).disabled || Boolean(trigger.closest("[inert], [aria-hidden='true']"))) {
                failures.push({ check: "C10", target: describeEl(trigger), message: "Add note trigger is disabled, inert, or not keyboard-focusable", actual: trigger.tabIndex, expected: ">= 0" });
              }
            } else if (textarea && isVisible(textarea)) {
              if (textarea.tabIndex < 0 || textarea.disabled || textarea.readOnly || Boolean(textarea.closest("[inert], [aria-hidden='true']"))) {
                failures.push({ check: "C10", target: describeEl(textarea), message: "open note textarea is not keyboard-usable", actual: "unusable", expected: "focusable and editable" });
              }
            } else {
              failures.push({ check: "C10", target: describeEl(trigger), message: "question note has neither a visible trigger nor a visible textarea", actual: "unreachable", expected: "reachable" });
            }
          }
        }
      }

      // ---- 200% enlarged text: no sideways scroll, no self OR ancestor clipping (excluding supported cut-cell peeks) ----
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
        const isCutCellWithReveal = (el: Element): boolean => {
          const cell = el.closest("td, th");
          if (!cell) return false;
          if (cell.hasAttribute("data-cut") || Boolean(cell.querySelector("[data-cut]"))) return true;
          const table = cell.closest("table");
          if (!table) return false;
          const slots = expandVisibleCols(table);
          const row = cell.closest("tr");
          if (!row) return false;
          const slot = mapRowCellsToSlots(row).find((m) => m.cell === cell)?.startSlot;
          return slot !== undefined && slots[slot]?.type === "name" && getComputedStyle(cell).textOverflow === "ellipsis";
        };
        const checkSel = "h1, h2, h3, h4, p, dt, dd, label, button, a, summary, .basalt-badge, .badge, .status, td, th";
        for (const el of document.querySelectorAll(checkSel)) {
          if (!isVisible(el)) continue;
          const cs = getComputedStyle(el);
          const cutAllowed = isCutCellWithReveal(el);
          if ((cs.overflowY === "hidden" || cs.overflowY === "clip") && el.scrollHeight > el.clientHeight + 2) {
            failures.push({
              check: "200%",
              target: describeEl(el),
              message: `vertical text clipping at 200% text (${el.scrollHeight} > ${el.clientHeight})`,
              actual: el.scrollHeight,
              expected: `<= ${el.clientHeight}`,
            });
          }
          if ((cs.overflowX === "hidden" || cs.overflowX === "clip") && !cutAllowed && el.scrollWidth > el.clientWidth + 2) {
            failures.push({
              check: "200%",
              target: describeEl(el),
              message: `horizontal text clipping at 200% text (${el.scrollWidth} > ${el.clientWidth})`,
              actual: el.scrollWidth,
              expected: `<= ${el.clientWidth}`,
            });
          }
          // Check clipping ancestors (overflow hidden/clip) around this element's text ranges.
          const ls = lineBoxes(el, { skipControls: false });
          if (ls.length && !cutAllowed) {
            const tTop = Math.min(...ls.map((l) => l.fontTop));
            const tBottom = Math.max(...ls.map((l) => l.fontBottom));
            const tLeft = Math.min(...ls.map((l) => l.left));
            const tRight = Math.max(...ls.map((l) => l.right));
            let anc = el.parentElement;
            while (anc && anc !== document.documentElement) {
              const acs = getComputedStyle(anc);
              const clipY = acs.overflowY === "hidden" || acs.overflowY === "clip";
              const clipX = acs.overflowX === "hidden" || acs.overflowX === "clip";
              if (clipY || clipX) {
                const ar = rectOf(anc);
                const padL = parseFloat(acs.borderLeftWidth) || 0;
                const padR = parseFloat(acs.borderRightWidth) || 0;
                const padT = parseFloat(acs.borderTopWidth) || 0;
                const padB = parseFloat(acs.borderBottomWidth) || 0;
                if (clipY && (tTop < ar.top + padT - 1 || tBottom > ar.bottom - padB + 1)) {
                  failures.push({
                    check: "200%",
                    target: `${describeEl(el)} inside ${describeEl(anc)}`,
                    message: `text clipped vertically by ancestor ${describeEl(anc)} at 200% text`,
                    actual: +(tBottom - tTop).toFixed(1),
                    expected: `within [${(ar.top + padT).toFixed(1)}, ${(ar.bottom - padB).toFixed(1)}]`,
                  });
                  break;
                }
                if (clipX && (tLeft < ar.left + padL - 1 || tRight > ar.right - padR + 1)) {
                  failures.push({
                    check: "200%",
                    target: `${describeEl(el)} inside ${describeEl(anc)}`,
                    message: `text clipped horizontally by ancestor ${describeEl(anc)} at 200% text`,
                    actual: +(tRight - tLeft).toFixed(1),
                    expected: `within [${(ar.left + padL).toFixed(1)}, ${(ar.right - padR).toFixed(1)}]`,
                  });
                  break;
                }
              }
              anc = anc.parentElement;
            }
          }
        }
      }

      // ---- Forced colours: every status mark must exist and have visible non-transparent border paint (only braille spinner exempts dot) ----
      if (input.forcedColors) {
        const seenMark = new Set<Element>();
        const hasVisibleBorder = (style: CSSStyleDeclaration): boolean => {
          const bw = parseFloat(style.borderTopWidth) || 0;
          const op = parseFloat(style.opacity);
          return bw > 0 && style.borderTopStyle !== "none" && style.visibility !== "hidden" && (Number.isNaN(op) || op > 0) && !isTransparentColor(style.borderTopColor);
        };
        for (const sel of input.statusMarks) {
          for (const el of document.querySelectorAll(sel)) {
            if (seenMark.has(el) || !isVisible(el)) continue;
            seenMark.add(el);
            // Running status replaces the dot ONLY with a direct braille spinner (never an unrelated SVG).
            const braille = el.querySelector(':scope > braille-spinner, :scope > .basalt-spinner[data-variant="braille"]');
            if (braille && isVisible(braille)) continue;

            const dot = el.querySelector(":scope > .basalt-badge-dot");
            const before = getComputedStyle(el, "::before");
            const hasBefore = Boolean(before.content && before.content !== "none" && (parseFloat(before.width) > 0 || parseFloat(before.borderTopWidth) > 0));

            if (dot && isVisible(dot)) {
              const ds = getComputedStyle(dot);
              if (!hasVisibleBorder(ds)) {
                failures.push({
                  check: "forced-colors",
                  target: describeEl(el),
                  message: `status dot has no visible border in forced colours (width=${ds.borderTopWidth}, style=${ds.borderTopStyle}, color=${ds.borderTopColor}, opacity=${ds.opacity})`,
                  actual: `${ds.borderTopWidth} ${ds.borderTopStyle} ${ds.borderTopColor}`,
                  expected: "visible non-transparent border",
                });
              }
            } else if (hasBefore) {
              if (!hasVisibleBorder(before)) {
                failures.push({
                  check: "forced-colors",
                  target: describeEl(el),
                  message: `status ::before mark has no visible border in forced colours (width=${before.borderTopWidth}, style=${before.borderTopStyle}, color=${before.borderTopColor}, opacity=${before.opacity})`,
                  actual: `${before.borderTopWidth} ${before.borderTopStyle} ${before.borderTopColor}`,
                  expected: "visible non-transparent border",
                });
              }
            } else {
              failures.push({
                check: "forced-colors",
                target: describeEl(el),
                message: "status element has no rendered status mark (.basalt-badge-dot, ::before, or braille spinner)",
                actual: "absent",
                expected: "visible status mark",
              });
            }

            if (el.matches('.badge, .basalt-badge[data-variant="outline"]')) {
              const bs = getComputedStyle(el);
              if (!hasVisibleBorder(bs)) {
                failures.push({
                  check: "forced-colors",
                  target: describeEl(el),
                  message: `outline badge has no visible border in forced colours (${bs.borderTopWidth} ${bs.borderTopStyle} ${bs.borderTopColor})`,
                  actual: `${bs.borderTopWidth} ${bs.borderTopStyle} ${bs.borderTopColor}`,
                  expected: "visible non-transparent border",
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
      tol: GEOMETRY_TOLERANCES,
    },
  )) as { failures: GeometryFailure[]; closedHeight: GeometryClosedHeight[] };

  const failures: GeometryFailure[] = [...domResult.failures];
  const report: GeometryReport = { closedHeight: domResult.closedHeight, inkClearance: [] };

  // Sequential keyboard navigation check for C10: reach both Copy buttons and every question's note via real Tab + Enter.
  if (enabled.has("C10") && options.review && (options.review.copyButtons || options.review.noteTriggers)) {
    if (!page.keyboard) {
      failures.push({ check: "C10", target: "keyboard", message: "C10 keyboard reachability check requires page.keyboard" });
    } else {
      const copySel = options.review.copyButtons ?? "";
      const noteSel = options.review.noteTriggers ?? "";
      const fieldSel = options.review.noteFields ?? "textarea[data-note], textarea";
      const targets = (await page.evaluate(
        (input: { copySel: string; noteSel: string; fieldSel: string }) => {
          const vis = (el: Element | null) => {
            if (!el) return false;
            const cs = getComputedStyle(el);
            const r = el.getBoundingClientRect();
            return cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
          };
          const tagged: Array<{ key: string; kind: "copy" | "note-trigger" | "note-open"; controls: string | null }> = [];
          let id = 0;
          if (input.copySel) {
            for (const el of document.querySelectorAll(input.copySel)) {
              if (!vis(el)) continue;
              const key = `copy-${id++}`;
              el.setAttribute("data-geometry-kb", key);
              tagged.push({ key, kind: "copy", controls: null });
            }
          }
          if (input.noteSel) {
            for (const el of document.querySelectorAll(input.noteSel)) {
              const controls = el.getAttribute("aria-controls");
              if (vis(el)) {
                const key = `note-trigger-${id++}`;
                el.setAttribute("data-geometry-kb", key);
                tagged.push({ key, kind: "note-trigger", controls });
              } else {
                const panel = controls ? document.getElementById(controls) : el.closest("section");
                const ta = panel?.querySelector(input.fieldSel) ?? null;
                if (ta && vis(ta)) {
                  const key = `note-open-${id++}`;
                  ta.setAttribute("data-geometry-kb", key);
                  tagged.push({ key, kind: "note-open", controls });
                }
              }
            }
          }
          // Start keyboard traversal from the top of the document.
          if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
          document.body.setAttribute("tabindex", "-1");
          document.body.focus();
          const focusables = document.querySelectorAll('a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), summary, [tabindex]:not([tabindex="-1"])').length;
          return { tagged, maxTabs: Math.max(40, focusables + 20) };
        },
        { copySel, noteSel, fieldSel },
      )) as { tagged: Array<{ key: string; kind: "copy" | "note-trigger" | "note-open"; controls: string | null }>; maxTabs: number };

      const reached = new Set<string>();
      const remaining = new Map(targets.tagged.map((t) => [t.key, t]));

      for (let step = 0; step < targets.maxTabs && remaining.size > 0; step++) {
        await page.keyboard.press("Tab");
        const focusedKey = (await page.evaluate(() => document.activeElement?.getAttribute("data-geometry-kb") ?? null)) as string | null;
        if (!focusedKey || !remaining.has(focusedKey)) continue;
        const item = remaining.get(focusedKey)!;
        reached.add(focusedKey);
        remaining.delete(focusedKey);

        if (item.kind === "note-trigger") {
          await page.keyboard.press("Enter");
          await settleFrames(page);
          const opened = (await page.evaluate(
            (input: { key: string; controls: string | null; fieldSel: string }) => {
              const trigger = document.querySelector(`[data-geometry-kb="${input.key}"]`);
              const panel = input.controls ? document.getElementById(input.controls) : trigger?.closest("section") ?? null;
              const ta = panel?.querySelector<HTMLTextAreaElement>(input.fieldSel) ?? null;
              if (!panel || !ta) return { visible: false, focused: false, usable: false };
              const cs = getComputedStyle(ta);
              const r = ta.getBoundingClientRect();
              const visible = !panel.hidden && cs.display !== "none" && cs.visibility !== "hidden" && r.width > 0 && r.height > 0;
              const usable = visible && !ta.disabled && !ta.readOnly && !ta.closest("[inert]");
              const focused = document.activeElement === ta;
              return { visible, focused, usable };
            },
            { key: focusedKey, controls: item.controls, fieldSel },
          )) as { visible: boolean; focused: boolean; usable: boolean };
          if (!opened.visible || !opened.usable) {
            failures.push({ check: "C10", target: focusedKey, message: "pressing Enter on Add note did not reveal an enabled, editable textarea" });
          }
          if (!opened.focused) {
            failures.push({ check: "C10", target: focusedKey, message: "pressing Enter on Add note did not move keyboard focus to its textarea" });
          }
        }
      }

      for (const [key, item] of remaining) {
        failures.push({
          check: "C10",
          target: key,
          message: `${item.kind} was not reached by sequential Tab navigation`,
          actual: "unreached",
          expected: "reachable by Tab",
        });
      }

      await page.evaluate(() => {
        for (const el of document.querySelectorAll("[data-geometry-kb]")) el.removeAttribute("data-geometry-kb");
        document.body.removeAttribute("tabindex");
      });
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
 * C5 column hide/restore check: requires all three snapshots (`before`, `hidden`, `restored`), exact column identity transitions,
 * `text -> name -> text` as the successive remainders (including when the hidden text column stays in the DOM), unchanged fixed widths
 * (± 0.5px), and unchanged table width (cap follows declared columns).
 */
export async function measureColumnToggle(page: GeometryPage, config: GeometryColumnToggleConfig): Promise<MeasureGeometryResult> {
  const snapshot = async () =>
    (await page.evaluate((selector: string) => {
      const table = document.querySelector<HTMLTableElement>(selector);
      if (!table) return null;
      const csTable = getComputedStyle(table);
      if (csTable.display === "none" || csTable.visibility === "hidden" || table.getBoundingClientRect().width <= 0) return null;
      const cols = [...table.querySelectorAll<HTMLTableColElement>(":scope > colgroup > col")].filter(
        (c) => !c.hidden && getComputedStyle(c).display !== "none",
      );
      const headers = [...(table.tHead?.rows[table.tHead.rows.length - 1]?.cells ?? [])].filter(
        (c) => getComputedStyle(c).display !== "none" && c.getBoundingClientRect().width > 0,
      );
      if (!cols.length || cols.length !== headers.length) return { tableWidth: +table.getBoundingClientRect().width.toFixed(2), colInfo: [] };
      const tableWidth = +table.getBoundingClientRect().width.toFixed(2);
      const colInfo = cols.map((col, i) => {
        const th = headers[i]!;
        const inlineW = col.style.width.trim();
        const map = (col as unknown as { computedStyleMap?: () => { get(prop: string): unknown } }).computedStyleMap?.();
        const typed = map?.get("width") as { value?: unknown } | undefined;
        const isRemainder = (!inlineW || inlineW === "auto") && (typed ? typed.value === "auto" : getComputedStyle(col).width === "auto");
        return {
          key: col.dataset.id ?? th.textContent?.trim() ?? `col-${i}`,
          type: col.dataset.type ?? "",
          isRemainder,
          width: +th.getBoundingClientRect().width.toFixed(2),
        };
      });
      return { tableWidth, colInfo };
    }, config.table)) as { tableWidth: number; colInfo: Array<{ key: string; type: string; isRemainder: boolean; width: number }> } | null;

  const failures: GeometryFailure[] = [];
  const beforeC5 = await measureGeometry(page, { checks: ["C5"], skipRaster: true });
  failures.push(...beforeC5.failures);
  const before = await snapshot();
  if (!before || !before.colInfo.length) {
    failures.push({ check: "C5", target: config.table, message: `table "${config.table}" missing or has no visible columns before hiding text` });
    return { ok: false, failures, report: { closedHeight: [], inkClearance: [] } };
  }
  const beforeRemainders = before.colInfo.filter((c) => c.isRemainder);
  if (beforeRemainders.length !== 1 || beforeRemainders[0]!.type !== "text") {
    failures.push({
      check: "C5",
      target: config.table,
      message: `initial remainder before hide is ${beforeRemainders.map((r) => `${r.key}(${r.type})`).join(",") || "none"} (expected text)`,
      actual: beforeRemainders.map((r) => r.type || r.key).join(","),
      expected: "text",
    });
  }
  const textColKey = beforeRemainders[0]?.key ?? before.colInfo.find((c) => c.type === "text")?.key;

  await config.hideText(page);
  await settleFrames(page);
  const hiddenC5 = await measureGeometry(page, { checks: ["C5"], skipRaster: true, skipCapCheck: true });
  failures.push(...hiddenC5.failures);
  const hidden = await snapshot();
  if (!hidden || !hidden.colInfo.length) {
    failures.push({ check: "C5", target: config.table, message: `table "${config.table}" disappeared or lost its columns when text column was hidden` });
  } else {
    const expectedHiddenKeys = before.colInfo.map((c) => c.key).filter((k) => k !== textColKey);
    const actualHiddenKeys = hidden.colInfo.map((c) => c.key);
    if (actualHiddenKeys.join("|") !== expectedHiddenKeys.join("|")) {
      failures.push({
        check: "C5",
        target: config.table,
        message: `visible columns after hiding text are [${actualHiddenKeys.join(", ")}] (expected [${expectedHiddenKeys.join(", ")}])`,
        actual: actualHiddenKeys.join(","),
        expected: expectedHiddenKeys.join(","),
      });
    }
    const remainders = hidden.colInfo.filter((c) => c.isRemainder);
    if (remainders.length !== 1 || remainders[0]!.type !== "name") {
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
      if (!orig || Math.abs(col.width - orig.width) > 0.5) {
        failures.push({
          check: "C5",
          target: `${config.table} (${col.key})`,
          message: `fixed column "${col.key}" moved from ${orig?.width ?? "missing"}px to ${col.width}px when text column was hidden`,
          actual: col.width,
          expected: orig ? `${orig.width} ± 0.5` : "unchanged",
        });
      }
    }
  }

  await config.restoreText(page);
  await settleFrames(page);
  const restoredC5 = await measureGeometry(page, { checks: ["C5"], skipRaster: true });
  failures.push(...restoredC5.failures);
  const restored = await snapshot();
  if (!restored || !restored.colInfo.length) {
    failures.push({ check: "C5", target: config.table, message: `table "${config.table}" disappeared or lost its columns after restoring text column` });
  } else {
    const beforeKeys = before.colInfo.map((c) => c.key);
    const restoredKeys = restored.colInfo.map((c) => c.key);
    if (restoredKeys.join("|") !== beforeKeys.join("|")) {
      failures.push({
        check: "C5",
        target: config.table,
        message: `visible columns after restore are [${restoredKeys.join(", ")}] (expected [${beforeKeys.join(", ")}])`,
        actual: restoredKeys.join(","),
        expected: beforeKeys.join(","),
      });
    }
    const remainders = restored.colInfo.filter((c) => c.isRemainder);
    if (remainders.length !== 1 || remainders[0]!.type !== "text") {
      failures.push({
        check: "C5",
        target: config.table,
        message: `after restoring text column, remainder is ${remainders.map((r) => `${r.key}(${r.type})`).join(", ") || "none"} (expected text)`,
        actual: remainders.map((r) => r.type || r.key).join(","),
        expected: "text",
      });
    }
    if (Math.abs(restored.tableWidth - before.tableWidth) > 1) {
      failures.push({
        check: "C5",
        target: config.table,
        message: `restored table width is ${restored.tableWidth}px (expected ${before.tableWidth}px)`,
        actual: restored.tableWidth,
        expected: before.tableWidth,
      });
    }
    for (const col of restored.colInfo) {
      if (col.isRemainder) continue;
      const orig = before.colInfo.find((c) => c.key === col.key);
      if (!orig || Math.abs(col.width - orig.width) > 0.5) {
        failures.push({
          check: "C5",
          target: `${config.table} (${col.key})`,
          message: `fixed column "${col.key}" moved from ${orig?.width ?? "missing"}px to ${col.width}px after restoring text column`,
          actual: col.width,
          expected: orig ? `${orig.width} ± 0.5` : "unchanged",
        });
      }
    }
  }

  return { ok: failures.length === 0, failures, report: { closedHeight: [], inkClearance: [] } };
}

/** Snapshot and restore pre-existing `data-density` and `data-row-density` attributes so single-page helpers leave the page untouched. */
async function saveDensityAttrs(page: GeometryPage, regions: string[]) {
  return (await page.evaluate((sels: string[]) => {
    const saved: Array<{ index: number; density: string | null; rowDensity: string | null }> = [];
    const seen = new Set<Element>();
    const all: Element[] = [document.documentElement];
    seen.add(document.documentElement);
    for (const sel of sels) {
      for (const el of document.querySelectorAll(sel)) {
        if (seen.has(el)) continue;
        seen.add(el);
        all.push(el);
      }
    }
    all.forEach((el, index) => {
      el.setAttribute("data-geometry-density-slot", String(index));
      saved.push({ index, density: el.getAttribute("data-density"), rowDensity: el.getAttribute("data-row-density") });
    });
    return saved;
  }, regions)) as Array<{ index: number; density: string | null; rowDensity: string | null }>;
}

async function restoreDensityAttrs(page: GeometryPage, saved: Array<{ index: number; density: string | null; rowDensity: string | null }>) {
  await page.evaluate((entries: Array<{ index: number; density: string | null; rowDensity: string | null }>) => {
    for (const entry of entries) {
      const el = document.querySelector(`[data-geometry-density-slot="${entry.index}"]`);
      if (!el) continue;
      if (entry.density === null) el.removeAttribute("data-density");
      else el.setAttribute("data-density", entry.density);
      if (entry.rowDensity === null) el.removeAttribute("data-row-density");
      else el.setAttribute("data-row-density", entry.rowDensity);
      el.removeAttribute("data-geometry-density-slot");
    }
  }, saved);
}

/**
 * C9 Part A: density invariance, compact against default. Reuses C1/C2 logical measurements (bare text, RTL, stacked track gaps), fails if
 * any measured relation disappears under compact, and restores original density attributes in `finally`.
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
        const isRtl = (el: Element) => getComputedStyle(el).direction === "rtl";
        const isTransparent = (color: string) => {
          if (!color || color === "transparent") return true;
          const m = /^rgba?\(([^)]+)\)$/.exec(color.replace(/\s+/g, " ").trim());
          if (!m) return false;
          const p = m[1]!.split(/[,\s/]+/).filter(Boolean);
          return p.length >= 4 && parseFloat(p[3]!) === 0;
        };
        const textRects = (root: Element): DOMRect[] => {
          const rects: DOMRect[] = [];
          const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
          let n: Node | null;
          while ((n = w.nextNode())) {
            if (!n.textContent?.trim() || n.parentElement?.closest(".visually-hidden, .basalt-visually-hidden")) continue;
            const t = n.textContent;
            const s = t.search(/\S/);
            let e = t.length;
            while (e > s && /\s/.test(t[e - 1]!)) e--;
            const rg = document.createRange();
            rg.setStart(n, Math.max(0, s));
            rg.setEnd(n, e);
            for (const r of rg.getClientRects()) if (r.width > 0 && r.height > 0) rects.push(r);
          }
          return rects.sort((a, b) => a.top - b.top || a.left - b.left);
        };
        const isBareText = (el: Element): boolean => {
          const cs = getComputedStyle(el);
          if ((parseFloat(cs.paddingLeft) || 0) > 0 || (parseFloat(cs.paddingRight) || 0) > 0 || (parseFloat(cs.borderLeftWidth) || 0) > 0 || (parseFloat(cs.borderRightWidth) || 0) > 0) return false;
          if (!isTransparent(cs.backgroundColor) || cs.backgroundImage !== "none") return false;
          if (el.matches("button, input, select, textarea, svg, img, .badge, .basalt-badge, .status")) return false;
          return textRects(el).length > 0;
        };
        const rootRect = document.documentElement.getBoundingClientRect();
        const label = (el: Element, idx: number) => el.id || el.getAttribute("aria-label") || `${el.tagName.toLowerCase()}#${idx}`;

        const startEdges: Record<string, number> = {};
        const seenStart = new Set<Element>();
        let si = 0;
        for (const sel of input.startEdgeSelectors) {
          for (const el of document.querySelectorAll(sel)) {
            if (seenStart.has(el) || !vis(el)) continue;
            seenStart.add(el);
            const r = el.getBoundingClientRect();
            const rtl = isRtl(el);
            startEdges[label(el, si++)] = +(rtl ? rootRect.right - r.right : r.left - rootRect.left).toFixed(2);
          }
        }

        const insets: Record<string, number> = {};
        const seenCont = new Set<Element>();
        let ci = 0;
        for (const cfg of input.containers) {
          for (const box of document.querySelectorAll(cfg.selector)) {
            if (seenCont.has(box) || !vis(box)) continue;
            seenCont.add(box);
            const rtl = isRtl(box);
            const r = box.getBoundingClientRect();
            const bcs = getComputedStyle(box);
            const rim = rtl ? r.right - (parseFloat(bcs.borderRightWidth) || 0) : r.left + (parseFloat(bcs.borderLeftWidth) || 0);
            const first = cfg.head ? box.querySelector(cfg.head) : box.firstElementChild;
            if (first && vis(first)) {
              const fr = first.getBoundingClientRect();
              insets[label(box, ci++)] = +(rtl ? rim - fr.right : fr.left - rim).toFixed(2);
            }
          }
        }

        const columnEdges: Record<string, number> = {};
        let ti = 0;
        for (const table of document.querySelectorAll("table")) {
          if (!vis(table) || !table.querySelector("colgroup > col")) continue;
          const rtl = isRtl(table);
          const tRect = table.getBoundingClientRect();
          const tName = label(table.closest("[aria-label]") ?? table, ti++);
          const cells = table.tHead?.rows[table.tHead.rows.length - 1]?.cells ?? [];
          [...cells].forEach((th, idx) => {
            if (!vis(th)) return;
            const r = th.getBoundingClientRect();
            columnEdges[`${tName}.col${idx}.start`] = +(rtl ? tRect.right - r.right : r.left - tRect.left).toFixed(2);
            columnEdges[`${tName}.col${idx}.end`] = +(rtl ? tRect.right - r.left : r.right - tRect.left).toFixed(2);
          });
        }

        // Tracks: side-by-side value edges + gaps (RTL-aware) AND stacked vertical gaps.
        const valueEdges: Record<string, number> = {};
        const trackGaps: Record<string, number> = {};
        const trackMap = new Map<Element, GeometryTrackConfig>();
        for (const cfg of input.tracks) {
          for (const track of document.querySelectorAll(cfg.selector)) {
            if (!vis(track)) continue;
            const prev = trackMap.get(track);
            trackMap.set(track, prev ? { ...prev, ...cfg } : { ...cfg });
          }
        }
        let trkIdx = 0;
        for (const [track, cfg] of trackMap) {
          const rtl = isRtl(track);
          const tRect = track.getBoundingClientRect();
          const tName = label(track, trkIdx++);
          const rows = [...track.querySelectorAll(cfg.row ?? ":scope > div, :scope > li")].filter(vis);
          rows.forEach((row, ri) => {
            const lbl = row.querySelector(cfg.label ?? ":scope > dt, :scope > a");
            const val = row.querySelector(cfg.value ?? ":scope > dd:first-of-type, :scope > .status");
            if (!vis(lbl) || !vis(val)) return;
            const lBox = lbl.getBoundingClientRect();
            const vBox = val.getBoundingClientRect();
            const sideBySide = rtl ? lBox.left >= vBox.right - 0.5 : vBox.left >= lBox.right - 0.5;
            if (sideBySide) {
              valueEdges[`${tName}.r${ri}`] = +(rtl ? tRect.right - vBox.right : vBox.left - tRect.left).toFixed(2);
              const ls = textRects(lbl);
              const textEnd = ls.length ? (rtl ? Math.min(...ls.map((r) => r.left)) : Math.max(...ls.map((r) => r.right))) : (rtl ? lBox.left : lBox.right);
              trackGaps[`${tName}.r${ri}.inline`] = +(rtl ? textEnd - vBox.right : vBox.left - textEnd).toFixed(2);
            } else if (vBox.top >= lBox.bottom - 0.5) {
              trackGaps[`${tName}.r${ri}.stacked`] = +(vBox.top - lBox.bottom).toFixed(2);
            }
          });
        }

        // Pairs: bare text + facing border boxes (RTL-aware), NEVER absolute x of siblings after a shrunk control.
        const pairGaps: Record<string, number> = {};
        const seenPair = new Set<Element>();
        let pi = 0;
        for (const sel of input.pairSelectors) {
          for (const pair of document.querySelectorAll(sel)) {
            if (seenPair.has(pair) || !vis(pair)) continue;
            seenPair.add(pair);
            const rtl = isRtl(pair);
            const pName = label(pair, pi++);
            const members: Array<{ box: DOMRect; edge: number }> = [];
            for (const node of pair.childNodes) {
              if (node.nodeType === Node.TEXT_NODE && node.textContent?.trim()) {
                const t = node.textContent;
                const s = t.search(/\S/);
                let e = t.length;
                while (e > s && /\s/.test(t[e - 1]!)) e--;
                const rg = document.createRange();
                rg.setStart(node, Math.max(0, s));
                rg.setEnd(node, e);
                const rs = [...rg.getClientRects()].filter((r) => r.width > 0 && r.height > 0);
                if (rs.length) {
                  const last = rs[rs.length - 1]!;
                  members.push({ box: last, edge: rtl ? last.left : last.right });
                }
              } else if (node.nodeType === Node.ELEMENT_NODE && vis(node as Element)) {
                const el = node as Element;
                const b = el.getBoundingClientRect();
                const bare = isBareText(el);
                const ls = bare ? textRects(el) : [];
                const last = ls[ls.length - 1];
                members.push({ box: b, edge: bare && last ? (rtl ? last.left : last.right) : (rtl ? b.left : b.right) });
              }
            }
            for (let i = 0; i < members.length - 1; i++) {
              const a = members[i]!;
              const b = members[i + 1]!;
              if (Math.min(a.box.bottom, b.box.bottom) <= Math.max(a.box.top, b.box.top)) continue;
              const bStart = rtl ? b.box.right : b.box.left;
              pairGaps[`${pName}.${i}`] = +(rtl ? a.edge - bStart : bStart - a.edge).toFixed(2);
            }
          }
        }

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

  const saved = await saveDensityAttrs(page, regions);
  const failures: GeometryFailure[] = [];
  try {
    await setDefault(page);
    await settleFrames(page);
    const before = await capture();

    await setCompact(page);
    await settleFrames(page);
    const after = await capture();

    const compare = (kind: string, a: Record<string, number>, b: Record<string, number>) => {
      const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const key of keys) {
        if (!(key in b)) {
          failures.push({
            check: "C9",
            target: `${kind}: ${key}`,
            message: `${kind} relation "${key}" disappeared under compact density`,
            actual: "missing",
            expected: a[key],
          });
          continue;
        }
        if (!(key in a)) {
          failures.push({
            check: "C9",
            target: `${kind}: ${key}`,
            message: `${kind} relation "${key}" appeared unexpectedly under compact density`,
            actual: b[key],
            expected: "absent",
          });
          continue;
        }
        const delta = +(b[key]! - a[key]!).toFixed(2);
        if (Math.abs(delta) > GEOMETRY_TOLERANCES.densityDeltaTolerance) {
          failures.push({
            check: "C9",
            target: `${kind}: ${key}`,
            message: `compact changed ${kind} by ${delta}px (${a[key]} -> ${b[key]}, expected Δ 0 ± ${GEOMETRY_TOLERANCES.densityDeltaTolerance})`,
            actual: delta,
            expected: `0 ± ${GEOMETRY_TOLERANCES.densityDeltaTolerance}`,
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
    if (options.density?.setDefault) await options.density.setDefault(page);
    await restoreDensityAttrs(page, saved);
    await settleFrames(page);
  }

  return { ok: failures.length === 0, failures, report: { closedHeight: [], inkClearance: [] } };
}

/**
 * C9 Part B: under compact density, every table body row and interactive target stays at least 44px in both dimensions of its effective
 * hit area (including expanded `::before`/`::after` targets) across all three cases (390 coarse, 390 fine, 1440 coarse), restoring
 * pre-existing density attributes in `finally`.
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

  const saved = await saveDensityAttrs(page, regions);
  try {
    await setCompact(page);
    await settleFrames(page);

    const failures = (await page.evaluate((tol: typeof GEOMETRY_TOLERANCES) => {
      const out: GeometryFailure[] = [];
      const vis = (el: Element | null): el is Element => {
        if (!el || el.closest(".visually-hidden, .basalt-visually-hidden")) return false;
        const cs = getComputedStyle(el);
        if (cs.display === "none" || cs.visibility === "hidden") return false;
        const r = el.getBoundingClientRect();
        return el.getClientRects().length > 0 && r.width > 0 && r.height > 0;
      };
      const hitSize = (el: Element): { w: number; h: number } => {
        const r = el.getBoundingClientRect();
        let w = r.width;
        let h = r.height;
        for (const pseudo of ["::before", "::after"] as const) {
          const ps = getComputedStyle(el, pseudo);
          if (!ps.content || ps.content === "none" || ps.pointerEvents === "none") continue;
          const pw = parseFloat(ps.width);
          const ph = parseFloat(ps.height);
          if (Number.isFinite(pw) && pw > w) w = pw;
          if (Number.isFinite(ph) && ph > h) h = ph;
        }
        return { w: +w.toFixed(2), h: +h.toFixed(2) };
      };
      // Exact 44px minimum (tiny IEEE-754 float epsilon only — 43.5px fails!).
      const floor = tol.touchFloor - tol.touchFloorEpsilon;

      for (const tr of document.querySelectorAll("table tbody tr")) {
        if (!vis(tr) || tr.hasAttribute("data-empty")) continue;
        const h = +tr.getBoundingClientRect().height.toFixed(2);
        if (h < floor) {
          const tLabel = tr.closest("[aria-label]")?.getAttribute("aria-label") ?? "table";
          out.push({
            check: "C9",
            target: `${tLabel} row`,
            message: `compact table row is ${h}px tall under touch/narrow floor (expected >= ${tol.touchFloor})`,
            actual: h,
            expected: `>= ${tol.touchFloor}`,
          });
        }
      }

      const targets = document.querySelectorAll(
        'button, a[href], input:not([type="hidden"]), select, summary, [role="button"], [role="tab"], [role="checkbox"], [role="radio"], [role="switch"], [data-geometry-target]',
      );
      const seen = new Set<Element>();
      for (const el of targets) {
        // Documented exception: inline links inside prose sentences keep inline height unless marked standalone.
        if (el.tagName === "A" && el.closest("p") && !el.matches(".tap, .basalt-link-standalone, [data-geometry-target]")) continue;
        if (el.matches(".skip-link, .basalt-skip-link") && document.activeElement !== el) continue;
        // Choice inputs wrapped in `<label>` share the label's hit box.
        let hit: Element = el;
        if (el.tagName === "INPUT" && (el.getAttribute("type") === "checkbox" || el.getAttribute("type") === "radio")) {
          const lbl = el.closest("label");
          if (lbl) hit = lbl;
        }
        if (seen.has(hit) || !vis(hit)) continue;
        seen.add(hit);
        const { w, h } = hitSize(hit);
        const label = hit.getAttribute("aria-label") || hit.textContent?.trim().slice(0, 28) || hit.tagName.toLowerCase();
        if (h < floor) {
          out.push({
            check: "C9",
            target: `${hit.tagName.toLowerCase()}("${label}")`,
            message: `interactive target hit height is ${h}px under compact touch/narrow floor (expected >= ${tol.touchFloor})`,
            actual: h,
            expected: `>= ${tol.touchFloor}`,
          });
        }
        if (w < floor) {
          out.push({
            check: "C9",
            target: `${hit.tagName.toLowerCase()}("${label}")`,
            message: `interactive target hit width is ${w}px under compact touch/narrow floor (expected >= ${tol.touchFloor})`,
            actual: w,
            expected: `>= ${tol.touchFloor}`,
          });
        }
      }
      return out;
    }, GEOMETRY_TOLERANCES)) as GeometryFailure[];

    return { ok: failures.length === 0, failures, report: { closedHeight: [], inkClearance: [] } };
  } finally {
    if (options.density?.setDefault) await options.density.setDefault(page);
    await restoreDensityAttrs(page, saved);
    await settleFrames(page);
  }
}

/**
 * Enlarge text to exactly 200% ONCE: captures every element's original computed metrics BEFORE scaling the root `font-size`, then applies
 * `200%` on `html` (for rem lengths) and the single 2× rule on elements so `rem` labels never quadruple to 400%.
 */
async function apply200PercentText(page: GeometryPage): Promise<GeometryFailure[]> {
  const failures = (await page.evaluate(() => {
    // Capture original computed metrics BEFORE mutating root font-size.
    const els = [...document.querySelectorAll("body *")];
    const captured = els.map((el, i) => {
      const s = getComputedStyle(el);
      const fs = parseFloat(s.fontSize);
      const lh = s.lineHeight === "normal" ? null : parseFloat(s.lineHeight);
      const ls = s.letterSpacing === "normal" ? null : parseFloat(s.letterSpacing);
      return { el, i, fs, lh, ls };
    });
    document.documentElement.style.fontSize = "200%";
    const rules: string[] = [];
    for (const c of captured) {
      c.el.setAttribute("data-basalt-z", String(c.i));
      const letter = c.ls === null ? "normal" : `${c.ls * 2}px`;
      const lh = c.lh === null ? "normal" : `${c.lh * 2}px`;
      rules.push(`[data-basalt-z="${c.i}"] { font-size: ${c.fs * 2}px !important; line-height: ${lh} !important; letter-spacing: ${letter} !important; }`);
    }
    const style = document.createElement("style");
    style.setAttribute("data-basalt-geometry-200", "");
    style.textContent = rules.join("\n");
    document.head.append(style);

    // Sanity-verify representative text doubled once (2×, never 4×).
    const out: GeometryFailure[] = [];
    for (const c of captured) {
      if (c.fs <= 0 || !c.el.matches("h1, p, dt, td, button, label")) continue;
      const now = parseFloat(getComputedStyle(c.el).fontSize);
      if (Math.abs(now - c.fs * 2) > 0.5) {
        out.push({
          check: "200%",
          target: c.el.tagName.toLowerCase(),
          message: `200% text scaling produced ${now}px from ${c.fs}px (expected ${(c.fs * 2).toFixed(1)}px)`,
          actual: now,
          expected: +(c.fs * 2).toFixed(1),
        });
        break;
      }
    }
    return out;
  })) as GeometryFailure[];
  await settleFrames(page);
  return failures;
}

/**
 * Run the full Basalt geometry contract across BOTH themes, 1440 fine and 390 coarse (at DPR 2 for controlled 2x raster C3), C9's compact
 * invariance and three 44px floor cases (390 coarse, 390 fine, 1440 coarse) in both themes, 200% enlarged text in both themes, and forced
 * colours in both themes.
 */
export async function checkGeometry<TPage extends GeometryPage = GeometryPage>(
  browser: GeometryBrowser<TPage>,
  options: GeometryOptions<TPage>,
): Promise<GeometryResult> {
  const themes: GeometryTheme[] = options.themes ?? ["dark", "light"];
  const check200 = options.check200 ?? true;
  const checkForcedColors = options.checkForcedColors ?? true;
  const runDensity = options.checkDensity ?? Boolean(options.density || options.checks?.includes("C9"));

  const failures: GeometryFailure[] = [];
  const report: GeometryReport = { closedHeight: [], inkClearance: [] };
  let runs = 0;

  const setTheme = async (page: TPage, theme: GeometryTheme) => {
    if (options.setTheme) await options.setTheme(page, theme);
    else await page.evaluate((t: string) => { document.documentElement.dataset.theme = t; }, theme);
  };

  const withRun = async (
    run: GeometryRun,
    work: (page: TPage) => Promise<MeasureGeometryResult>,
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

  // 1. Primary matrix: both themes × (1440 fine, 390 coarse) at DPR 2.
  for (const theme of themes) {
    for (const vp of [
      { width: 1440, height: 900, pointer: "fine" as const },
      { width: 390, height: 844, pointer: "coarse" as const },
    ]) {
      const run: GeometryRun = { theme, width: vp.width, height: vp.height, pointer: vp.pointer, scale: 2, textScale: 1, forcedColors: false, mode: "default" };
      await withRun(run, async (page) => {
        const res = await measureGeometry(page, { ...options, theme });
        if (options.columnToggle && vp.width === 1440 && theme === themes[0]) {
          const toggle = await measureColumnToggle(page, options.columnToggle);
          res.failures.push(...toggle.failures);
          res.ok = res.failures.length === 0;
        }
        // C9 Part A: compact vs default invariance at 1440 fine in BOTH themes.
        if (runDensity && vp.width === 1440 && vp.pointer === "fine") {
          const inv = await measureDensityInvariance(page, { pairs: options.pairs, tracks: options.tracks, containers: options.containers, density: options.density });
          res.failures.push(...inv.failures);
          res.ok = res.failures.length === 0;
        }
        return res;
      });
    }
  }

  // 2. C9 Part B: compact 44px floor in all three cases (390 coarse, 390 fine, 1440 coarse) across BOTH themes.
  if (runDensity) {
    for (const theme of themes) {
      for (const floorCase of [
        { width: 390, height: 844, pointer: "coarse" as const },
        { width: 390, height: 844, pointer: "fine" as const },
        { width: 1440, height: 900, pointer: "coarse" as const },
      ]) {
        const run: GeometryRun = { theme, width: floorCase.width, height: floorCase.height, pointer: floorCase.pointer, scale: 2, textScale: 1, forcedColors: false, mode: "compact-floor" };
        await withRun(run, (page) => measureTouchFloor(page, { density: options.density }));
      }
    }
  }

  // 3. 200% enlarged text: nothing clipped, budgets yield, across BOTH themes × (1440 fine, 390 coarse).
  if (check200) {
    for (const theme of themes) {
      for (const vp of [
        { width: 1440, height: 900, pointer: "fine" as const },
        { width: 390, height: 844, pointer: "coarse" as const },
      ]) {
        const run: GeometryRun = { theme, width: vp.width, height: vp.height, pointer: vp.pointer, scale: 1, textScale: 2, forcedColors: false, mode: "text-200" };
        await withRun(run, async (page) => {
          const scaleFailures = await apply200PercentText(page);
          const res = await measureGeometry(page, { ...options, checks: ["200%"], enlargedText: true, skipRaster: true, theme });
          res.failures.unshift(...scaleFailures);
          res.ok = res.failures.length === 0;
          return res;
        });
      }
    }
  }

  // 4. Forced colours: every status mark has a visible edge, across BOTH themes.
  if (checkForcedColors) {
    for (const theme of themes) {
      const run: GeometryRun = { theme, width: 1440, height: 900, pointer: "fine", scale: 1, textScale: 1, forcedColors: true, mode: "forced-colors" };
      await withRun(run, (page) => measureGeometry(page, { ...options, checks: ["forced-colors"], forcedColors: true, skipRaster: true, theme }));
    }
  }

  return { ok: failures.length === 0, runs, failures, report };
}
