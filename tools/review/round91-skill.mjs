// Round 91's HTML-skill page (micro-details m3, PR 1, X2): key chips, bound and in text, and a command list's rows and foot, in the platform the shot stands for.
// The first script sets navigator's platform before the core reads it ("__PLATFORM__": apple, other, or empty for this machine's), and the theme from the
// review page's. "__BEFORE__" draws every chip by main's rule (data-doc, as written) and leaves the live list out. Synthetic content: a recipe editor's and an
// observatory's commands.
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

const WRITTEN = ["Mod K", "⌃ K", "Ctrl K", "⌥ J", "Alt J", "⇧ ⌘ P", "Mod Shift P", "Mod Enter", "Ctrl Return", "⌥ ⌫", "Shift Tab", "↵", "⌫", "Esc", "g i"];
const ITEMS = { groups: [
  { label: "Recipe", items: [
    { id: "save", label: "Save recipe", description: "Keeps this version", keys: ["⌘", "S"], href: "#save" },
    { id: "scale", label: "Scale servings", keys: ["⌥", "⇧", "S"], href: "#scale" },
    { id: "print", label: "Print the card", keys: ["Mod", "Shift", "P"], href: "#print" },
  ] },
  { label: "Log", items: [
    { id: "log", label: "Log a sighting", keys: ["Mod", "Enter"], href: "#log" },
    { id: "dome", label: "Close the dome", keys: ["⌃", "⌫"], href: "#dome" },
  ] },
] };

const cell = "padding: 8px 12px; border-bottom: 1px solid var(--basalt-border-divider); text-align: start; vertical-align: middle";
const row = (written) => `<tr><th scope="row" style="${cell}; font-family: var(--basalt-font-mono); font-weight: 400">${written}</th>` +
  `<td style="${cell}" class="r91-bound"><span data-kbd="${written}"></span></td><td style="${cell}"><span data-kbd="${written}" data-doc></span></td></tr>`;

const BODY = `<script>
(function () {
  var p = "__PLATFORM__";
  document.documentElement.setAttribute("data-theme", "__THEME__");
  if (p) {
    Object.defineProperty(navigator, "userAgentData", { value: { platform: p === "apple" ? "macOS" : "Windows" }, configurable: true });
    Object.defineProperty(navigator, "platform", { value: p === "apple" ? "MacIntel" : "Win32", configurable: true });
  }
})();
</script>
<main style="padding: 16px; display: grid; gap: 24px; max-width: 1040px">
<div style="overflow-x: auto"><table style="border-collapse: collapse; font-size: 14px">
<thead><tr><th scope="col" style="${cell}">Written</th><th scope="col" style="${cell}">Bound (data-kbd)</th><th scope="col" style="${cell}">In running text (data-doc)</th></tr></thead>
<tbody>${WRITTEN.map(row).join("")}</tbody></table></div>
<div id="r91-list" style="max-width: 480px"><div class="command-list" data-label="Recipe and log commands" data-noun="command"><script type="application/json" data-commands>${JSON.stringify(ITEMS)}</script></div></div>
</main>
<script>
// Main's rule for every chip, before the core draws them: as written, only Mod adapting. The bound column takes data-doc, and the live list (which reads ⌘ as Mod) is left out.
if ("__BEFORE__" === "yes") {
  document.querySelectorAll(".r91-bound [data-kbd]").forEach(function (el) { el.setAttribute("data-doc", ""); });
  var list = document.getElementById("r91-list"); if (list) list.remove();
}
</script>`;

export function skillPages91() {
  return { "91-skill": compose(`<title>Round 91 key chips</title>${BODY}`, { fonts: true }).html };
}
