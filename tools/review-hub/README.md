# The review hub: sources

`.agent/skills/review-hub/` is what an agent uses to put UI comparisons and the owner's open decisions on one localhost page. It is
**built** from this folder: `node tools/review-hub/build.mjs` (run by `npm run build`) copies the files below into it, and a test fails if
they drift. `SKILL.md` is written by hand in the skill folder, the way the HTML skill's is.

```
src/
  hub.mjs        the command an agent runs: `build <review.json>` and `serve <dir>`
  page.mjs       a manifest in, the page's body out (for the HTML skill's compose.mjs), with the list of files to copy
  server.mjs     the static server and POST /answers (answers.txt and answers.json); no dependencies
  client.js      the page's script: picture switches, the before-and-after slider, frames that follow the theme, the answers
  hub.css        the page's own layout on Basalt's classes, tokens only (the lint covers it)
  examples/      owner-hub/review.json, every block on made-up data, with its pictures, two stand-in apps and a page
build.mjs        writes the skill folder (`--check` lists what drifted)
test/            the manifest to page, the build's copies, the answers endpoint, the drift check
```

The page is composed by the HTML skill, so it has Basalt's look, both themes and the footer's theme control without carrying any of
its own. It is a review tool: nothing here is a Basalt component, and nothing in it ships.
