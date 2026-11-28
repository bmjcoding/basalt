// Round 89's HTML-skill page (micro-details m4, DECISIONS 405 and 409): a menu opened by a key, the arrow resting on a cut row, whose plate opens after 600ms
// with no further key. The page sets its own theme from the review page's and drives the keys itself once it has loaded. Synthetic content only (a seed library).
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

const SEED = "Brandywine, a pink beefsteak tomato saved from the 1987 allotment harvest and grown out every second year";

const BODY = `<main style="padding: 16px; min-height: 380px">
<button class="btn" popovertarget="seeds" id="opener">Seed library</button>
<div class="panel float menu" popover id="seeds">
  <button class="menu-item" role="menuitem"><span class="menu-item-label">Borrow a packet</span></button>
  <button class="menu-item" role="menuitem"><span class="menu-item-label">${SEED}</span></button>
  <button class="menu-item" role="menuitem"><span class="menu-item-label">Return seeds</span><span class="menu-item-description">Labelled with the year and the plot it grew in, for the next borrower</span></button>
  <div class="menu-group-label">Swap days at the community garden, the first Saturday of each month</div>
  <button class="menu-item" role="menuitem"><span class="menu-item-label">Next swap</span></button>
</div>
</main>
<script>
addEventListener("load", function () {
  document.documentElement.setAttribute("data-theme", "__THEME__");
  var opener = document.getElementById("opener"), menu = document.getElementById("seeds");
  setTimeout(function () {
    opener.focus();
    opener.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true }));
    setTimeout(function () { menu.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true, cancelable: true })); }, 150);
  }, 100);
});
</script>`;

export function skillPages89() {
  return { "89-rows": compose(`<title>Round 89 rows</title>${BODY}`, { fonts: true }).html };
}
