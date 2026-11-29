# palettes

A palette is a named set of colours for links, the chosen mark, checked controls, the primary button and a field's edge, chosen beside the theme. Compose writes it:
`compose.mjs page.body.html --palettes basalt,./own.mjs` (the first is the default; `basalt` is Basalt's own look, and Basalt ships no other: each path is a
module whose default export is your palette definition). Compose proves every pair and fails with the ones under their floor; `--palette-url off` stops `?palette=` opening one. Status
colours, danger, the focus ring and type are never a palette's.

The choice, for a footer or a settings row, for two to four palettes: the theme choice's markup with your own words. For any count, use the menu group.

```html
<div class="palette-choice"><span class="palette-choice-label" id="pal-l">Palette</span>
  <div class="segment" role="radiogroup" aria-labelledby="pal-l" aria-describedby="pal-n">
    <button type="button" role="radio" data-value="basalt"><span data-label="Basalt">Basalt</span></button>
    <button type="button" role="radio" data-value="own"><span data-label="Own">Own</span></button>
  </div>
  <p class="palette-choice-note" id="pal-n" data-palette-note hidden>From the link you opened. Choose one to save it.</p></div>
```

In a menu, one group of radio rows that keeps the menu open: `<div role="group" data-palette-group aria-labelledby="pg-l" aria-describedby="pg-n">`, its label, the same note
as a `.menu-text` with `data-palette-note hidden`, then `<button class="menu-item" role="menuitemradio" data-palette-value="own">`. No colour dots: the word
and the change say it. `Basalt.paletteChoice()` and `Basalt.setPalette('own')` read and write it. Another product's content in view takes
any element with `class="palette-scope"` and `data-palette="<id>"` (compose refuses a palette named without the class): a scope in a palette but
`basalt` paints the ground of the level it sits in, in its own palette; a popup the script builds from inside it keeps it. A `basalt` scope only unsets
the palette; on a page composed with a palette that tints the ground (a `neutral` group) compose refuses it: scope a palette defined with an id alone
instead, which stands on Basalt's ground. Neither control is printed.

To tint a page instead of writing a palette: `--derive-palette id=haze,hue=245,strength=50` (a ground hue, a strength from 0 to 100, and optionally
`accent=255` and `correct=false`), repeatable and beside `--palettes`. Compose derives it, corrects what it derived by lightness alone, prints each move,
and fails with the pairs under their floor; the browser's bar takes the palette's ground.
