// Round 92's HTML-skill pages (micro-details m3, PR 2, F3): number fields that keep what was typed, their step words and their keypad. The head's first script
// sets navigator's platform before the skill's scripts read it ("__PLATFORM__": apple, other, or empty for this machine's); the theme is the review page's.
// Each field is entered and left once the page has loaded, so its words show. "Before" is main's native number input with the same entries. Synthetic content:
// a tyre's pressure, a bike shop's seats and a recipe's flour.
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

const STUB = `<script>
(function () {
  var p = "__PLATFORM__";
  if (p) {
    Object.defineProperty(navigator, "userAgentData", { value: { platform: p === "apple" ? "macOS" : "Windows" }, configurable: true });
    Object.defineProperty(navigator, "platform", { value: p === "apple" ? "MacIntel" : "Win32", configurable: true });
  }
})();
</script>`;

const field = (id, label, attrs, hint, wrap = true) => `<div class="field"><label for="${id}">${label}</label>` +
  (wrap ? `<span class="number-field"><input class="input num" type="number" id="${id}" ${attrs}></span>` : `<input class="input num" type="number" id="${id}" ${attrs}>`) +
  `<p class="hint">${hint}</p><p class="error"></p><p class="hint r92-mode" data-for="${id}"></p></div>`;

const ENTRIES = { p: "85 PSI", s: "5", m: "180", f: "1,5" };
const body = (wrap) => `<main style="padding: 16px; display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 32px; max-width: 1040px; align-items: start">
${field("p", "Tyre pressure", 'min="20" max="120" step="5" value="65"', "In PSI, 20 to 120", wrap)}
${field("s", "Seats", 'min="1" step="5" value="1"', "Sold in fives from 1", wrap)}
${field("m", "Wheel size", 'min="12" max="120" value="29"', "In inches", wrap)}
${field("f", "Flour", 'step="0.5" value="2"', "In kilograms; no minimum", wrap)}
</main>
<script>
// Once loaded: the review page's theme, each field entered and left, and the keypad each field asks for, said under it.
addEventListener("load", function () {
  document.documentElement.setAttribute("data-theme", "__THEME__");
  var entries = ${JSON.stringify(ENTRIES)};
  Object.keys(entries).forEach(function (id) {
    var input = document.getElementById(id);
    // As a person types it: the browser's own insertion, so main's native number input filters what it would filter.
    input.focus();
    input.select();
    document.execCommand("insertText", false, entries[id]);
    input.blur();
    var mode = document.querySelector('.r92-mode[data-for="' + id + '"]');
    mode.textContent = "Keypad: " + (input.getAttribute("inputmode") || "the browser's own (" + input.type + ")");
  });
});
</script>`;

export function skillPages92() {
  const page = (b) => compose(`<title>Round 92 number fields</title>${b}`, { fonts: true }).html.replace("<head>", `<head>\n${STUB}`);
  return { "92-skill": page(body(true)), "92-skill-before": page(body(false)) };
}
