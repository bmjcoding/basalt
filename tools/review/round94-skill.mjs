// Round 94's HTML-skill pages (spacing round 1, DECISIONS 435; spacing-1/decision.md). One synthetic body (a bakery and a tide gauge) composed twice:
// "94-skill-after" is the build, and "94-skill-before" the same page with main's values put back for what the round changes (an unlayered style, so it
// wins over @layer basalt): the badge's 8px sides, the tab panel's 0 top, the popover title's inherited line and no body gaps, the stretched segment
// track, the dialog's first block on its head, the form dialog's blocks after the description with no gap, and the code head's 1px border with Copy
// setting the band. "94-tabs-before" is round 90's tabs page as main wrote it, and "94-tabs-after" the page this round groups. Dialogs and popovers are
// drawn in place (static specimens, `.r94-static`) so before and after sit side by side. Each page sets its theme from the review page's.
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

import { TABS } from "./round90-pages.mjs";

const static_ = `<style>.r94-static { position: static !important; inset: auto !important; height: auto !important; transform: none !important; opacity: 1 !important; margin: 0 !important; } .r94-label { margin: 0 0 var(--basalt-space-2); font-size: var(--basalt-text-xs-size); line-height: var(--basalt-text-xs-line-height); color: var(--basalt-text-secondary); }</style>`;

const BODY = `<main class="page" style="padding-block: 16px">
<div class="stack" style="--gap: var(--basalt-space-8)">
  <section class="stack" style="--gap: var(--basalt-space-0)"><p class="r94-label">Badges: a bakery and a tide gauge</p>
    <div class="cluster" style="--gap: var(--basalt-space-2)"><span class="badge" data-status="success">88 loaves</span><span class="badge" data-status="warning">14 of 19 proofed</span><span class="badge" data-status="pending">Queued</span><span class="badge">12 trays</span><span class="status" data-status="neutral">Gauge 11, plain</span></div>
  </section>
  <section><p class="r94-label">Tabs (the panel's own top, no inline padding)</p>
    <div data-tabs><div class="tabs-scroll"><div class="tabs" role="tablist" aria-label="Readings">
      <button class="tab" role="tab" id="r94-t1" aria-controls="r94-p1" aria-selected="true">Today</button><button class="tab" role="tab" id="r94-t2" aria-controls="r94-p2" aria-selected="false">This week</button><button class="tab" role="tab" id="r94-t3" aria-controls="r94-p3" aria-selected="false">This year</button>
    </div></div><div class="tabpanel" id="r94-p1" role="tabpanel" aria-labelledby="r94-t1"><p>Twelve readings, the last at 6:42 AM.</p></div><div class="tabpanel" id="r94-p2" role="tabpanel" aria-labelledby="r94-t2" hidden><p>Seven days.</p></div><div class="tabpanel" id="r94-p3" role="tabpanel" aria-labelledby="r94-t3" hidden><p>Twelve months.</p></div></div>
  </section>
  <section class="stack" style="--gap: var(--basalt-space-0)"><p class="r94-label">A segmented control in a column</p>
    <div class="segment" role="group" aria-label="Range"><button type="button" aria-pressed="true">Day</button><button type="button" aria-pressed="false">Week</button><button type="button" aria-pressed="false">Month</button></div>
  </section>
  <section><p class="r94-label">A popover: title over a body, and description over Close</p>
    <div class="cluster" style="align-items: flex-start; --gap: var(--basalt-space-6)">
      <div class="panel float popover r94-static" style="--available-width: 320px"><h2 class="popover-title">Germination</h2><p>Tested Nov 20: 46 of 50 sprouted in eight days.</p></div>
      <div class="panel float popover r94-static" style="--available-width: 320px"><h2 class="popover-title">North gauge</h2><p class="popover-description">Read every six minutes and kept for a year.</p><button class="btn" data-size="sm">Close</button></div>
    </div>
  </section>
  <section><p class="r94-label">A dialog: title over a field, and title and description over a field</p>
    <div class="cluster" style="align-items: flex-start; --gap: var(--basalt-space-6)">
      <div class="panel float dialog r94-static" role="dialog" aria-labelledby="r94-d1" open><h2 class="dialog-title" id="r94-d1">Rename the lot</h2><div class="field"><label class="label" for="r94-f1">Name</label><input class="input" id="r94-f1" value="North field rye"></div><div class="dialog-actions"><button class="btn">Cancel</button><button class="btn" data-variant="primary">Rename</button></div></div>
      <div class="panel float dialog r94-static" role="dialog" aria-labelledby="r94-d2" open><h2 class="dialog-title" id="r94-d2">Move the gauge</h2><p class="dialog-description">The readings stay with the gauge.</p><div class="field"><label class="label" for="r94-f2">Breakwater</label><input class="input" id="r94-f2" value="North"></div><div class="dialog-actions"><button class="btn">Cancel</button><button class="btn" data-variant="primary">Move</button></div></div>
    </div>
  </section>
  <section><p class="r94-label">The form dialog's body: the description, a row of answers, a field</p>
    <div class="panel float dialog r94-static" data-form role="dialog" aria-labelledby="r94-d3" open><form class="sheet-form" method="dialog" style="display: contents">
      <div class="sheet-head"><h2 class="dialog-title" id="r94-d3">Log a tray</h2></div>
      <div class="sheet-body"><p class="dialog-description">Each tray is weighed dry.</p><div class="cluster"><button type="button" class="btn" data-size="sm">12 g</button><button type="button" class="btn" data-size="sm">18 g</button></div><div class="field"><label class="label" for="r94-g">Grams</label><input class="input" id="r94-g"></div></div>
      <div class="sheet-foot"><div class="dialog-actions"><button type="button" class="btn">Cancel</button><button type="button" class="btn" data-variant="primary">Save</button></div></div>
    </form></div>
  </section>
  <section><p class="r94-label">A code block's head with Copy</p>
    <div class="code"><div class="code-head"><span>loaves.json</span><span class="spacer"></span><button class="btn" data-variant="ghost" data-size="sm" data-edge="end" data-copy="#r94-json"><span data-glyph="copy"></span><span>Copy</span></button></div><pre class="code-body" tabindex="0"><code id="r94-json">{ "loaves": 88, "proofed": 14 }</code></pre></div>
  </section>
</div>
</main>`;

const BEFORE_STYLE = `<style>
.badge { padding: 0 calc(var(--basalt-space-2) - var(--basalt-size-hairline)); }
.tabpanel { padding-top: 0; }
.popover-title { line-height: inherit; }
:is(.popover, .popover-scroll) > .popover-title + :not(.popover-description), :is(.popover, .popover-scroll) > .popover-description + * { margin-top: 0; }
.segment { width: auto; }
.dialog > :is(.dialog-title, .dialog-description) + :not(.dialog-description, .dialog-actions) { margin-top: 0; }
.dialog[data-form] .sheet-body > * + * { margin-top: 0; }
.code-head { box-shadow: none; border-bottom: var(--basalt-size-hairline) solid var(--basalt-border-divider); }
.code-head > [data-copy] { margin-block: 0; }
</style>`;

const READY = `<script>addEventListener("load", function () { document.documentElement.setAttribute("data-theme", "__THEME__"); });</script>`;

// Round 90's tabs page as main wrote it: each panel's padding written inline, and "Seed library" straight after Reading 12.
const filler = (word, n) => Array.from({ length: n }, (_, i) => `<p>${word} ${i + 1}: the reading held steady through the hour.</p>`).join("");
const TABS_BEFORE = `<main class="page" style="padding-block: 16px">
  <h1>Harbour gauge</h1>
  <p>Jump to <a id="to-notes" href="#surge-notes">the surge notes</a>, in This year.</p>
  <div data-tabs>
    <div class="tabs-scroll"><div class="tabs" role="tablist" aria-label="Readings">
      <button class="tab" role="tab" id="t-today" aria-controls="p-today" aria-selected="true">Today</button>
      <button class="tab" role="tab" id="t-week" aria-controls="p-week" aria-selected="false">This week</button>
      <button class="tab" role="tab" id="t-year" aria-controls="p-year" aria-selected="false">This year</button>
    </div></div>
    <div class="tabpanel" style="padding-top: var(--basalt-space-4)" id="p-today" role="tabpanel" aria-labelledby="t-today">${filler("Reading", 12)}</div>
    <div class="tabpanel" style="padding-top: var(--basalt-space-4)" id="p-week" role="tabpanel" aria-labelledby="t-week" hidden>${filler("Day", 7)}</div>
    <div class="tabpanel" style="padding-top: var(--basalt-space-4)" id="p-year" role="tabpanel" aria-labelledby="t-year" hidden>${filler("Month", 12)}<h2 id="surge-notes">Surge notes</h2><p>Two surges in March, one in October; the north breakwater read low after each.</p></div>
  </div>
  <h2>Seed library</h2>
  <div data-tabs>
    <div class="tabs-scroll"><div class="tabs" role="tablist" aria-label="Seeds">
      <button class="tab" role="tab" id="t-beans" aria-controls="p-beans" aria-selected="true">Beans</button>
      <button class="tab" role="tab" id="t-squash" aria-controls="p-squash" aria-selected="false">Squash</button>
    </div></div>
    <div class="tabpanel" style="padding-top: var(--basalt-space-4)" id="p-beans" role="tabpanel" aria-labelledby="t-beans"><p>Runner, borlotti, and a climbing French bean.</p></div>
    <div class="tabpanel" style="padding-top: var(--basalt-space-4)" id="p-squash" role="tabpanel" aria-labelledby="t-squash" hidden><p>Butternut and crown prince.</p></div>
  </div>
  ${filler("Note", 24)}
</main>
<script>addEventListener("load", function () { document.documentElement.setAttribute("data-theme", "__THEME__"); });</script>`;

const CODE = `<main style="padding: 2px 2px 8px"><div class="code"><div class="code-head"><span>loaves.json</span><span class="spacer"></span><button class="btn" data-variant="ghost" data-size="sm" data-edge="end" data-copy="#r94-c"><span data-glyph="copy"></span><span>Copy</span></button></div><pre class="code-body" tabindex="0"><code id="r94-c">{ "loaves": 88, "proofed": 14 }</code></pre></div></main>`;
const CODE_BEFORE = `<style>.code-head { box-shadow: none; border-bottom: var(--basalt-size-hairline) solid var(--basalt-border-divider); } .code-head > [data-copy] { margin-block: 0; }</style>`;

export function skillPages94() {
  const after = TABS.replace(/<script>[\s\S]*$/, "") + READY;
  return {
    "94-skill-after": compose(`<title>Round 94, after</title>${static_}${BODY}${READY}`, { fonts: true }).html,
    "94-skill-before": compose(`<title>Round 94, before</title>${static_}${BODY}${BEFORE_STYLE}${READY}`, { fonts: true }).html,
    "94-code-before": compose(`<title>Round 94 code, before</title>${CODE}${CODE_BEFORE}${READY}`, { fonts: true }).html,
    "94-code-after": compose(`<title>Round 94 code, after</title>${CODE}${READY}`, { fonts: true }).html,
    "94-tabs-before": compose(`<title>Round 94 tabs, before</title>${TABS_BEFORE}`, { fonts: true }).html,
    "94-tabs-after": compose(`<title>Round 94 tabs, after</title>${after}`, { fonts: true }).html,
  };
}
