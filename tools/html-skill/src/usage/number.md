# number

A number with steppers is `<span class="number-field"><input class="input num" type="number" min max step></span>`. A bare number input has no steppers.

- The script makes it a text field that keeps what was typed (`85 PSI` stays, and says "Enter a number." at blur); `min`, `max` and `step` stay yours and are read live.
- An empty `.error` in its `.field` takes the words; your own words there are kept.
- Its `name` moves to a hidden input beside it, which sends the number as a plain decimal. Reach the field by its `id` (`valueAsNumber` reads and writes it); `form.elements[name]` is the hidden input, which hands `.focus()` and a `.value` write to the field.
