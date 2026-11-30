import { launch } from "./support.mjs";
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
await page.goto("file:///tmp/integ-probe/page.html");
await page.evaluate(() => { window.__ev = []; const s = document.querySelector("select.input"); s.addEventListener("transitionend", (e) => window.__ev.push([e.propertyName, e.pseudoElement, Math.round(performance.now())])); s.addEventListener("transitionrun", (e) => window.__ev.push(["run:" + e.propertyName, e.pseudoElement])); window.__anims = () => document.getAnimations().map((a) => (a.transitionProperty ?? a.animationName) + "@" + (a.effect?.pseudoElement ?? "")); });
await page.click("select.input");
const seen = [];
for (let i = 0; i < 20; i++) { seen.push(await page.evaluate(() => getComputedStyle(document.querySelector("select.input"), "::picker(select)").transform + " " + document.querySelector("option").getBoundingClientRect().height)); await page.waitForTimeout(15); }
console.log(seen.join("\n"));
console.log(JSON.stringify(await page.evaluate(() => window.__ev)));
process.exit(0);
