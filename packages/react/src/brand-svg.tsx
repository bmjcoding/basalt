import * as React from "react";

import { join } from "./utils";

// Inline an app's brand SVG (the wording audit's W1). Browsers can show an SVG's `<title>` as a tooltip inside a link, and assistive technology can announce it.
// Pass the file's text as `source`. BrandSvg drops the title, hides the SVG from assistive technology and disables focus and pointer events.
// The enclosing element carries the name through `SiteBrand`'s `label` or an `aria-label`.

export { readBrandSvg, lockupDrawing } from "./brand-svg-read";
export type { BrandDrawing } from "./brand-svg-read";
import { readBrandSvg } from "./brand-svg-read";

export interface BrandSvgProps extends Omit<React.ComponentProps<"svg">, "children" | "dangerouslySetInnerHTML" | "viewBox" | "aria-hidden" | "focusable"> {
  /** The text of a trusted brand SVG. Its title is removed. */
  source: string;
  /**
   * `ink` (the default) draws the mark in the text colour. `brand` draws it in the palette's brand-mark colour (`--basalt-brand-mark`), and in the text
   * colour under no palette and in forced colours. Opt in only for a mark: a wordmark, an image or a fixed-colour file is never tinted.
   */
  tone?: "ink" | "brand";
}

/**
 * A brand file drawn inline: `aria-hidden`, `focusable="false"`, no pointer (`pointer-events: none`) and no title element, so it has no tooltip and no name of its own. Put it inside a link
 * or a heading that carries the name: `SiteBrand`'s children, `AppShell`'s `brand`, or your own `<a aria-label="Product home">`. Supply a trusted SVG from the app's repository. This component
 * draws the source as markup.
 */
export function BrandSvg({ source, tone = "ink", className, ...props }: BrandSvgProps) {
  const drawing = React.useMemo(() => readBrandSvg(source), [source]);
  return (
    <svg
      {...props}
      aria-hidden="true"
      focusable="false"
      viewBox={drawing.viewBox}
      width={props.width ?? drawing.width}
      height={props.height ?? drawing.height}
      className={join("basalt-brand-svg", className)}
      data-tone={tone === "brand" ? "brand" : undefined}
      // sink: `source`, a brand file from the app's own repository (never user input, as the prop says); its title and script are dropped by readBrandSvg; test/words-fix-c12.test.mjs
      // oxlint-disable-next-line react/no-danger -- the brand file's inner markup, from the app's own repository (the sink: comment above)
      dangerouslySetInnerHTML={{ __html: drawing.inner }}
    />
  );
}
