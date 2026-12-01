# diagram-export

Added for you when a diagram sets `"export": true` or gives an `export` options object.

- The figure's foot gets "Download SVG" and "Download PNG", and so does its viewer's (the drawn layout at 100%, whatever the zoom). Each writes the drawing and its visible header and key at rest; native SVG with its words as text and the faces embedded; the PNG at 2x.
- The PNG is drawn through an image: under a content policy, `img-src` must allow `blob:` or `data:`. Where it allows neither, "Download PNG" makes no file, says so under the buttons and is switched off; the console names the `img-src` it needs; "Download SVG" needs neither.
- Options `background` (`surface` or `transparent`) and `theme` (`page`, `dark` or `light`) are independent.
