# forms

`.field` (label, `.input`, `.hint`, `.error`), `.input` on `<input>`, `<textarea>` and `<select>` (a select is its own module: select), `aria-invalid="true"`.

In a `.card` a `.field` or `form` is one step up: label 14/20, each control without `data-size` (a file field too) 36 with radius 8 (44 on touch); never a `form[role="search"]` or what is in a `.float`, popover or dialog.

`type=file` and `type=search` are styled bare. Date and time pickers stay native: Basalt has no design for them.

Required: end the label with `<span class="necessity" aria-hidden="true">Required</span>` and put `required` on the input. "Optional" likewise; neither shows nothing. Never an asterisk.

Hint and error in one seat: wrap them in `<div class="field-message">`; `aria-invalid="true"` on the control shows the error in the hint's place. Swap `aria-describedby` with it. Neither holds a form field.

A file field: `<span class="file-field"><input type="file"></span>`; the script draws the box, the file line and Clear.

Text that is matched, not read (a code, a username, an email address, a URL) takes `spellcheck="false" autocorrect="off" autocapitalize="off"`; prose keeps the browser's. Keep `current-password` and `new-password` apart. A code or a reference is `type="text" inputmode="numeric"`, never `type="number"`. A search or filter field takes no `name`, or `q`.

A `<textarea class="input">` resizes from its `rows` to `data-max-rows` (else 16) lines.

`data-submit-key="mod-enter"` on a `<textarea class="input">`: Mod+Enter presses the form's action (with several submit buttons, the one carrying the same attribute). Show the key with `data-kbd="Mod Enter"` beside the button.


`data-autofocus` on a page's one field focuses it on load with a mouse, never on touch; never use `autofocus`.

Unsaved work: add a `beforeunload` listener that calls `preventDefault()` while something is unsaved, and remove it once saved.
