// The second audit's accessibility findings, engineering batch c10, HTML-skill half (A3-08; DECISIONS 133): a finished terminal's `pre` keeps its role. A3-17
// (the select column), A3-25 (the search usage, the option chips) left with their modules (the HTML skill audit, 29 Nov 2026). Each test fails on the commit
// before the fix. The React half is packages/react/test/audit-fix-c10.test.mjs. Synthetic data only.
import assert from "node:assert/strict";
import { after, before, describe, test } from "node:test";

import { compose } from "../../../.agent/skills/basalt-html/compose.mjs";
import { launch, openHtml } from "./support.mjs";

let browser;
before(async () => { browser = await launch(); });
after(async () => { await browser?.close(); });

const page = (body, options) => compose(body, { fonts: false, ...options }).html;
const SCHEMES = ["light", "dark"];

// ---- A3-08: a finished terminal's pre keeps role="region" and its name
const TERMINAL = (replay) => `<main><figure class="code terminal" data-prompt="$" ${replay ? 'data-replay data-interval="20"' : ""} id="t">
  <figcaption>Deploy preview</figcaption>
  <pre class="code-body" tabindex="0"><code>
<span data-kind="command">npm run build</span>
<span data-kind="output">vite building for production</span>
<span data-kind="done">Built in 4.2 s</span></code></pre>
</figure></main>`;

for (const scheme of SCHEMES) {
  describe(`A3-08: the terminal's pre (${scheme})`, () => {
    test("a static terminal and a replay that has finished are a named region", async () => {
      const { page: p, context } = await openHtml(browser, page(TERMINAL(false)), { scheme });
      assert.deepEqual(await p.locator("#t pre").evaluate((el) => ({ role: el.getAttribute("role"), name: el.getAttribute("aria-label") })), { role: "region", name: "Deploy preview, transcript" });
      await context.close();
      const replay = await openHtml(browser, page(TERMINAL(true)), { scheme });
      const roles = [];
      await replay.page.locator("#t .terminal-control").click();
      await replay.page.waitForFunction(() => document.querySelector("#t .terminal-state").getAttribute("data-state") === "done", null, { timeout: 5000 });
      assert.deepEqual(await replay.page.locator("#t pre").evaluate((el) => ({ role: el.getAttribute("role"), name: el.getAttribute("aria-label") })), { role: "region", name: "Deploy preview, transcript" }, `finished: ${roles}`);
      await replay.context.close();
    });
  });
}
