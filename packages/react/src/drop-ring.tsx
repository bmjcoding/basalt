/**
 * A file target's dashed edge under a drag that carries files (the owner's pick, 29 Nov: V1, the quiet dash). A CSS dashed border cannot set its dash
 * lengths, so the edge is one rect in an SVG laid over the box: no fill, inset half a hairline, its stroke, dash (`size-drop-dash`, `-gap`) and corner set
 * in CSS from the box's own radius, so a palette's corner is followed. The attributes are the default box's, a fallback for an engine that does not read
 * those properties from CSS. Shown only under a drag, and never in forced colours (the box's real border is dashed there). Paint only: hidden from assistive
 * technology, no pointer events. Not exported from the package; loading it does nothing.
 */
export function DropRing() {
  return (
    <svg className="basalt-drop-ring" aria-hidden="true" focusable="false">
      <rect className="basalt-drop-ring-edge" x="0.5" y="0.5" rx="7.5" ry="7.5" strokeDasharray="4 3" />
    </svg>
  );
}
