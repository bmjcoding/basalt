// Round 93's HTML-skill page (micro-details m3, PR 3, F6): a support desk's reply form with Basalt.waitForm. "__MODE__" is rest, marked (the marks
// waitForm sets in its first 300ms, written directly so the shot holds them) or ring (the form is submitted on load and never answered, so the ring
// shows after 300ms and stays). The secondary was aria-disabled before the wait and keeps its disabled look. The theme is the review page's.
import { compose } from "../../.agent/skills/basalt-html/compose.mjs";

const BODY = `<main style="padding: 16px; max-width: 560px">
<form id="reply" style="display: grid; gap: 16px">
  <div class="field"><label for="msg">Reply</label><textarea class="input" id="msg" rows="3" data-submit-key="mod-enter">Thanks, the refund is on its way.</textarea></div>
  <div style="display: flex; gap: 12px; flex-wrap: wrap; align-items: center">
    <button class="btn" data-variant="primary" id="send" data-submit-key="mod-enter">Send reply</button>
    <button class="btn" id="later" aria-disabled="true">Send later</button>
    <span class="hint">Send later needs a schedule first.</span>
  </div>
</form>
<script>
addEventListener("load", function () { document.documentElement.setAttribute("data-theme", "__THEME__"); });
Basalt.waitForm(document.getElementById("reply"), function () { return new Promise(function () {}); });
if ("__MODE__" === "ring") addEventListener("load", function () { document.getElementById("reply").requestSubmit(document.getElementById("send")); });
if ("__MODE__" === "marked") addEventListener("load", function () { var b = document.getElementById("send"); b.setAttribute("aria-disabled", "true"); b.setAttribute("aria-busy", "true"); b.setAttribute("data-busy", ""); });
</script>
</main>`;

export function skillPages93() {
  return { "93-skill": compose(`<title>Round 93 waiting form</title>${BODY}`, { fonts: true }).html };
}
