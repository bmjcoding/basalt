---
name: review-hub
description: Put UI comparisons and the owner's open decisions on one interactive localhost page (pictures with theme and width switches, before/after sliders, live builds, embedded pages, a status board) and read his answers back from a file. Use when he has several things to look at or decide at once.
---

# Review hub

One page for the owner to compare UI and answer many questions, on one localhost port. You write a manifest; one command builds the page with the HTML skill and copies every file in; one command serves it. His choices save to `answers.txt` as he makes them.

**Use it** for UI comparisons (before and after, versions side by side, both themes, 390 and 1440) and for owner decisions across several items. **Skip it** for one question (ask in the chat) or a single picture (`send_to_user`). **Never ship UI with it**: it is a review tool, and the apps in it are copies.

## Use it

1. Write `review.json` (or `review.mjs` exporting the same object) in an ignored folder, such as `.review/<round>/`. Paths in it are relative to it, or absolute (another worktree is fine: they are copied).
2. `node .agent/skills/review-hub/hub.mjs build .review/<round>/review.json` writes `index.html` beside the manifest (`--out <dir>` elsewhere) and copies every picture, app and page into `hub-assets/`, so nothing points at another worktree or port.
3. `node .agent/skills/review-hub/hub.mjs serve .review/<round> --port 4410 --detach` returns once it answers; `--stop` ends it. Give him the URL.
4. Read `answers.txt` (the text he would paste) or `answers.json` (`sections[].asks[]`, `note`, `answered`) whenever he says he's done. The page also sends them on load, and "Copy my answers" stays for pasting.

Rebuild after editing the manifest; the server picks up the new files. `examples/owner-hub/review.json` uses every block.

## The manifest

```
{ "title", "lead"?, "repo"?: "owner/name", "footer"?, "key"?, "sections": [section] }
section: { "id"?, "title", "kind"?: "question"|"fyi", "status"?: { "text", "tone" }, "question"?, "facts"?, "blocks"?: [], "ask"?: [], "note"?: false }
ask:     { "type": "radio"|"checkbox", "label"?, "options": ["words" | { "value", "label"?, "recommended": true }] } | { "type": "thumbs", "up"?, "down"? }
```

A section with `ask` needs an answer and is counted at the top; one without is an FYI card. Every section gets an optional note unless `"note": false`. Text takes `[words](href)` (`pr:N` links to the repo's pull request) and `` `code` ``, nothing else.

Blocks (`type`):
- **image** `{ src, alt, caption?, phone?, variants? }` and **images** `{ items: [image], variants? }`, a row that stacks at 390.
- **compare** `{ before, after, alt, caption?, mode?: "slider"|"side", labels?: ["Before","After"], variants? }`: give both pictures the same size.
- `variants: { "theme": ["dark","light"], "width": ["1440","390"] }` fills `{theme}` and `{width}` in a path; each list gets a switch. A theme switch follows the page's theme, and a phone starts on the narrowest width.
- **app** `{ dir, entry?: "index.html", title, height?: "auto"|"tall"|px, links?: [{ label, query: "?take=b" }] }`: a built app's folder, copied and framed on the same origin (it takes the page's `data-theme`). Build it with a relative base (`./`); the build warns at `/…` paths.
- **page** `{ file, title, height? }`: one HTML file (an HTML-skill page), framed tall.
- **links** `{ items: [{ label, href } | { pr: 12 }] }`. **text** `{ text, muted? }`.
- **status-board** `{ label, columns?, rows: [[cell]] }`: a cell is text or `{ text, status: "success"|"warning"|"danger"|"neutral"|"pending", after? }`.

## Rules

- Words are the site-words rules: plain, short, US spelling, what each choice changes. Name things by what he sees, never an internal code; keep PR numbers as links.
- Mark the option you recommend with `recommended`, and say why in its label. Questions first, then the FYI cards, then the status board.
- Look at the page at 1440 and 390 in both themes before you hand it over (when browser runs are allowed).
- Only data you may show him: in examples and anything committed, synthetic data only.
