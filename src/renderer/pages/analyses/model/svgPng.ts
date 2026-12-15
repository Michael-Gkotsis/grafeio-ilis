// A chart as a PNG picture, for the Excel of a ready analysis.
//
// Purpose: `svgPng(svg, scale)` makes a base64 PNG (no prefix) from an `<svg>` of the chart kit: it clones the svg, copies the
//   COMPUTED style of every element onto the clone (`inlineStyles`), serializes it, draws it on a canvas and reads the PNG.
//   Any failure gives null, and the sheet then has the table only.
// Does NOT: draw anything on the screen or keep the picture; the canvas part is not unit-tested (jsdom has no canvas).
// Owner layer: renderer/pages/analyses. Why: the marks take their colour from CSS classes and CSS variables (`--chart-*`), which
//   do not survive serializing, so each property that matters is written on the element first.
// Covering test: test/analyses-ready.test.ts (the style walk).
const SVG_NS = 'http://www.w3.org/2000/svg';
/** The style properties copied onto each element of the clone. */
export const STYLE_PROPS = [
  'fill',
  'stroke',
  'stroke-width',
  'stroke-dasharray',
  'opacity',
  'fill-opacity',
  'font-family',
  'font-size',
  'font-weight',
  'text-anchor',
] as const;

/** Writes the computed `STYLE_PROPS` of each element of `src` onto the matching element of `clone` (same tree shape). */
export function inlineStyles(src: Element, clone: Element, computed: (e: Element) => CSSStyleDeclaration): void {
  const from = [src, ...Array.from(src.querySelectorAll('*'))];
  const to = [clone, ...Array.from(clone.querySelectorAll('*'))];
  for (const [i, e] of from.entries()) {
    const target = to[i];
    if (!target) continue;
    const cs = computed(e);
    const css = STYLE_PROPS.map((p) => p + ':' + cs.getPropertyValue(p)).join(';');
    target.setAttribute('style', css);
  }
}

const loadImage = (url: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('svg'));
    img.src = url;
  });

/**
 * The PNG of `svg` as base64 without the `data:` prefix, or null when anything fails.
 * @param scale the size of the picture against the size of the svg on the screen (2 = sharp on paper)
 */
export async function svgPng(svg: SVGSVGElement, scale = 2): Promise<string | null> {
  try {
    const box = svg.getBoundingClientRect();
    const w = Math.round(box.width || svg.viewBox.baseVal.width);
    const h = Math.round(box.height || svg.viewBox.baseVal.height);
    if (!w || !h) return null;
    const clone = svg.cloneNode(true) as SVGSVGElement;
    inlineStyles(svg, clone, (e) => getComputedStyle(e));
    clone.setAttribute('xmlns', SVG_NS);
    clone.setAttribute('width', String(w));
    clone.setAttribute('height', String(h));
    const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(new XMLSerializer().serializeToString(clone));
    const img = await loadImage(url);
    const canvas = document.createElement('canvas');
    canvas.width = w * scale;
    canvas.height = h * scale;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    // a white page: a transparent picture turns black in some viewers
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const png = canvas.toDataURL('image/png');
    return png.startsWith('data:image/png;base64,') ? png.slice('data:image/png;base64,'.length) : null;
  } catch {
    return null;
  }
}
