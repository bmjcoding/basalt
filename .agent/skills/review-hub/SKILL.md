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
4. Read `answers.txt` (the text he would paste) or `answers.json` (`sections[].asks[]`, `note`, `answered`) whenever he says he's done. The page also sends them on load, and "Copy answers" stays for pasting.

Rebuild after editing the manifest; the server picks up the new files. `examples/owner-hub/review.json` uses every block.

## The manifest

```
{ "title", "lead"?, "repo"?: "owner/name", "footer"?, "key"?, "figures"?: [{ "label", "value", "note"? }], "figuresHeading"?, "fyiHeading"?, "sections": [section] }
section: { "id"?, "title", "kind"?: "question"|"fyi", "status"?: { "text", "tone" }, "question"?, "facts"?, "blocks"?: [], "ask"?: [], "note"?: false, "open"?: true, "count"?, "headline"? }
ask:     { "type": "radio"|"checkbox", "label"?, "options": ["words" | { "value", "label"?, "recommended": true }] } | { "type": "thumbs", "up"?, "down"? }
```

The page is in a fixed order: the title and a one-line lead; the summary (the questions as an index with their states, Copy answers, and at most four `figures`); the questions (on a page of two or three, neighbours with only words and choices sit side by side from 1024; a question holding a picture, app, page or table keeps its own full row); the one FYI section marked `"open": true` (only one), the table the decision rests on; then every other FYI section as a closed band under `fyiHeading`, its head saying what it holds: a count (from its tables, pictures, pages and links, else `count` is required) and a headline (`headline`, else its status; one or the other is required); last, the answers as text, closed. Copy and the answers' text are there whenever the page collects anything. A section with `ask` is a question; one without is FYI. Every section gets a note behind "Add note" unless `"note": false`. Text takes `[words](href)` (`pr:N` links to the repo's pull request) and `` `code` ``, nothing else.

Blocks (`type`):
- **image** `{ src, alt, caption?, phone?, variants? }` and **images** `{ items: [image], variants? }`, a row that stacks at 390.
- **compare** `{ before, after, alt, caption?, mode?: "slider"|"side", labels?: ["Before","After"], variants? }`: give both pictures the same size.
- `variants: { "theme": ["dark","light"], "width": ["1440","390"] }` fills `{theme}` and `{width}` in a path; each list gets a switch. A theme switch follows the page's theme, and a phone starts on the narrowest width.
- **app** `{ dir, entry?: "index.html", title, height?: "auto"|"tall"|px, links?: [{ label, query: "?take=b" }] }`: a built app's folder, copied and framed on the same origin (it takes the page's `data-theme`). Build it with a relative base (`./`); the build warns at `/…` paths.
- **page** `{ file, title, height? }`: one HTML file (an HTML-skill page), framed tall.
- **links** `{ items: [{ label, href } | { pr: 12 }] }`. **text** `{ text, muted? }`.
- **status-board** `{ label, columns: [{ head, type, plus? }], rows: [[cell]] }`. Type every column: the first is `name` (or `text` when the name is a sentence that wraps), then `number`, `status`, `date`, `time`, and at most one `text` (it wraps and takes the rest). With no `text` column the table is capped beside its names. `plus` widens a column in 16px steps until its header and longest value fit. A cell is text, `{ text, status?, detail?, seat? }` (`detail` goes under the value in the one column that wraps: the `text` column, or the name when there is none; a fixed column's value stays one line; `seat` is a rank or step, in the name) or, in the `text` column, `{ facts: [["Strength", "…"], ["Weakness", "…"]] }` for two prose fields. Tables of one schema in a row of blocks share one width. Untyped columns still build, with a warning.

## Rules

- Words are the site-words rules: plain, short, US spelling, what each choice changes. Name things by what he sees, never an internal code; keep PR numbers as links.
- Mark the option you recommend with `recommended`, and say why in its label. A status in front of a value is its own column, never a word before it.
- Look at the page at 1440 and 390 in both themes before you hand it over (when browser runs are allowed).
- Only data you may show him: in examples and anything committed, synthetic data only.
