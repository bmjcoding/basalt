// Round 97's HTML-skill page (take A′, PR 2, cards): a .card and a .panel with its .panel-head over a .panel-pad, then a form in a .card (a .field's label,
// an input, a select, a textarea, a number field, a segment, a sized input kept, the actions) beside the same field on the page, and a .btn in the card
// outside the form. A lending library and a bicycle workshop, synthetic. The theme is the review page's.
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

/** The body, shared with round97-before.mjs, which composes it with the base commit's own skill. */
export const SKILL_BODY_97 = `<main style="padding: 16px; display: grid; gap: 16px; max-width: 1100px; grid-template-columns: repeat(auto-fit, minmax(min(100%, 340px), 1fr)); align-items: start">
<div class="card"><h3 style="margin: 0">Reading room</h3><p class="muted" style="margin: 4px 0 0">Twelve seats, four by the window, held until five.</p></div>
<div class="panel"><div class="panel-head">Service bay 2</div><div class="panel-pad"><p style="margin: 0">A gravel bike in for a wheel true and new brake pads.</p></div></div>
<div class="card">
  <form class="stack" onsubmit="return false">
    <div class="field"><label for="s-name">Borrower</label><input class="input" id="s-name" placeholder="Name on the card"></div>
    <div class="field"><label for="s-branch">Branch</label><select class="input" id="s-branch"><option>Riverside</option><option>Old Town</option></select></div>
    <div class="field"><label for="s-copies">Copies</label><span class="number-field"><input class="input num" type="number" id="s-copies" value="2"></span></div>
    <div class="field"><span class="label">Loan</span><div class="segment" role="group" aria-label="Loan"><button type="button" aria-pressed="true">Week</button><button type="button" aria-pressed="false">Month</button></div></div>
    <div class="field"><label for="s-plan">Floor plan</label><span class="file-field"><input type="file" id="s-plan"></span></div>
    <div class="field"><label for="s-note">Note</label><textarea class="input" id="s-note" rows="2"></textarea></div>
    <div class="field"><label for="s-big">A sized select (data-size="sm")</label><select class="input" id="s-big" data-size="sm"><option>Kept at its own size</option></select></div>
    <div class="cluster" style="justify-content: flex-end"><button class="btn" type="button">Cancel</button><button class="btn" data-variant="primary">Hold the books</button></div>
  </form>
</div>
<div class="stack">
  <div class="field"><label for="s-out">On the page</label><input class="input" id="s-out" value="A field outside a card"></div>
  <div class="card"><p class="small" style="margin: 0 0 8px">A .btn in a card, in no form, and a search form (never a card form)</p><button class="btn">Refresh the queue</button>
    <form role="search" class="cluster" style="margin-top: 12px" onsubmit="return false"><input class="input" type="search" aria-label="Search the shelf" placeholder="Title or author" style="flex: 1 1 auto; width: auto"><button class="btn">Search</button></form></div>
</div>
<script>addEventListener("load", function () { document.documentElement.setAttribute("data-theme", "__THEME__"); });</script>
</main>`;

export function skillPages97() {
  return { "97-skill": compose(`<title>Round 97 cards</title>${SKILL_BODY_97}`, { fonts: true }).html };
}
