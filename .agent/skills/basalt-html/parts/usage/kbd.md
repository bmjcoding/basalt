# kbd

`<span data-kbd="Mod K"></span>` (one chip per key), `.kbd`, `.kbd-group`, `[data-kbd-hint]` for words that only make sense with chips.

- A chip is only for a real shortcut the page binds, one per row, and never on the primary fill. In a menu, palette or tooltip the keys are plain, with no fill.
- For keys named in running text, add `data-doc` so they stay on touch: `<kbd class="kbd" data-doc>Esc</kbd>`.
- A palette item's `keys` is an array, not this string (see the palette's usage).
- `Mod` is the platform's key, and a bound chip names this machine's keys: `Mod Shift P` is ⇧⌘P on Apple, Ctrl Shift P elsewhere; `⌥` is Alt off Apple. An explicit `⌘`, and `data-doc` keys, are drawn as written.
