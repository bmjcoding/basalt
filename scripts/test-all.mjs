// `npm test`: every suite, one after another, none skipped because an earlier one failed. See scripts/run-steps.mjs for the summary.
import { isMain } from "./is-main.mjs";
import { runSteps } from "./run-steps.mjs";

export const SUITES = [
  { label: "tokens", command: "npm test -w packages/tokens" },
  { label: "react", command: "npm test -w packages/react" },
  { label: "html skill", command: "npm run test:html-skill" },
  { label: "brand", command: "npm run test:brand" },
  { label: "sites", command: "npm run test:sites" },
  { label: "changelog tool", command: "npm run test:changelog" },
  { label: "review hub", command: "npm run test:review-hub" },
];

if (isMain(import.meta.url)) await runSteps(SUITES, { title: "npm test" });
