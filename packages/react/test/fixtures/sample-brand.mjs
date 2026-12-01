// SVGs with build notes and different viewBoxes for the mark and header lockups.
const drawings = {
  "lockup-header-1x.svg": svg(40, 32, "header lockup, 1x fit", "M4 4h12v24H4z M20 12h16v8H20z"),
  "lockup-header-2x.svg": svg(42, 32, "header lockup, 2x fit", "M4 4h12v24H4z M22 12h16v8H22z"),
  "mark.svg": svg(32, 32, "drawing, display size", "M4 4h24v24H4z M10 10v12h12V10z"),
  "mark-16.svg": svg(16, 16, "drawing, 16px fit", "M2 2h12v12H2z"),
  "lockup.svg": svg(80, 64, "drawing, display lockup", "M8 8h24v48H8z M40 24h32v16H40z"),
};

function svg(width, height, note, path) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><title>Sample build note: ${note}</title><path fill="currentColor" d="${path}"/></svg>`;
}

export function sampleBrandSvg(file) {
  return drawings[file];
}
