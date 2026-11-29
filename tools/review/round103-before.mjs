// Usage: node tools/review/round103-before.mjs <this repo> <chat-a2 built index.html> tools/review/assets/round-103 (run once, by hand; the build does not run it).
// Re-captures the approved prototype (chat-a2's built page) at Fit and at 200%, both themes, 1440 and 390, for round 103's "before".
import path from "node:path";
import { createRequire } from "node:module";
const repo = process.argv[2], built = process.argv[3], out = process.argv[4];
const require = createRequire(path.join(repo, "packages", "react", "package.json"));
const { chromium } = require("playwright");
const { launchOptions } = await import(path.join(repo, "scripts", "chromium-launch.mjs"));
const browser = await chromium.launch(launchOptions());
for (const theme of ["dark", "light"]) for (const [width, height] of [[1440, 960], [390, 844]]) for (const which of ["fit", "zoomed"]) {
  const mobile = width < 720;
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 2, colorScheme: theme, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  await page.goto(`file://${built}?theme=${theme}&layout=both&preset=neutral#bubbles`, { waitUntil: "networkidle" });
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(700);
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.locator('[data-image-id="img-berth-b14"]').first().click();
  await page.waitForTimeout(600);
  if (which === "zoomed") {
    // The prototype zooms by 1.25 a step from Fit, so 200% is reached the way its own Ctrl+wheel reaches any level: one wheel event of the delta that lands on 2.
    // The prototype binds its wheel after its first zoom (its listener's effect runs before the dialog's stage has mounted): one press of its own "+" first.
    await page.locator(".ca-lightbox-zoom-group button").nth(1).click();
    await page.waitForTimeout(300);
    const pct = 100 * (await page.locator(".ca-lightbox-img").evaluate((img) => Number(/scale\(([\d.]+)\)/.exec(img.style.transform)[1])));
    const box = await page.locator(".ca-lightbox-stage").boundingBox();
    const deltaY = -Math.log(200 / pct) / 0.008;
    await page.evaluate(({ x, y, deltaY }) => document.querySelector(".ca-lightbox-stage").dispatchEvent(new WheelEvent("wheel", { clientX: x, clientY: y, deltaY, ctrlKey: true, bubbles: true, cancelable: true })), { x: box.x + box.width / 2, y: box.y + box.height / 2, deltaY });
    await page.waitForTimeout(600);
  }
  const level = await page.locator(".ca-lightbox-zoom-readout").textContent();
  await page.screenshot({ path: path.join(out, `before-${which}-${width}-${theme}.png`) });
  console.log(theme, width, which, level);
  await ctx.close();
}
await browser.close();
