// Round 95's HTML-skill page (take A′, PR 1): the default .btn on its plate at the page, a panel and a nested panel, held hovered and pressed by the shot's
// forced pseudo-classes (data-wt-force), disabled and busy; outline beside a primary; a latched default and a latched ghost (the toggle module). A camera
// shop and a parcel desk, synthetic. The theme is the review page's.
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

const SET = (words) => `<div style="display: flex; flex-wrap: wrap; gap: 12px; align-items: center">
  <button class="btn">${words}</button>
  <button class="btn" data-wt-force="hover">${words}</button>
  <button class="btn" data-wt-force="hover active">${words}</button>
  <button class="btn" disabled>${words}</button>
  <button class="btn" aria-busy="true" aria-disabled="true"><span>${words}</span></button>
  <button class="btn" data-variant="primary">Check out</button>
  <button class="btn" data-variant="outline">Back to cart</button>
  <button class="btn" data-variant="outline" data-wt-force="hover">Back to cart</button>
  <button class="btn" aria-pressed="true"><span class="btn-check" aria-hidden="true"></span><span>Hold parcels</span></button>
  <button class="btn" data-variant="ghost" aria-pressed="true"><span class="btn-check" aria-hidden="true"></span><span>Hold parcels</span></button>
</div>`;

const BODY = `<main style="padding: 16px; display: grid; gap: 16px; max-width: 1100px">
<p class="small">The page</p>
${SET("Export album")}
<div class="panel panel-pad"><p class="small">A panel</p>${SET("Print label")}
  <div class="panel panel-pad" style="margin-top: 16px"><p class="small">A panel in a panel</p>${SET("Print label")}</div>
</div>
<script>addEventListener("load", function () { document.documentElement.setAttribute("data-theme", "__THEME__"); });</script>
</main>`;

export function skillPages95() {
  return { "95-skill": compose(`<title>Round 95 buttons</title>${BODY}`, { fonts: true }).html };
}
