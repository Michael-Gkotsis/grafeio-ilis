// The picture of the chart for the Excel and the print: a light SVG, 640 wide, with its own colours and heading.
//
// Purpose: `paperSvg(chart)` draws `Drawing` off the screen and returns the SVG text, its heading above the plot.
// Does NOT: depend on the theme of the screen, or turn it into a PNG (svgPng.ts).
// Owner layer: renderer/pages/tableview.
// Why: rule 2: every word in the file is in CAPITALS; a file is always read on white paper, so the colours are written
//   here (the light values of the chart tokens).
// Covering test: test/tableview-chart-screen.test.ts.
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { upper } from '../../../../../core/lib/text';
import { Drawing, type Drawn } from './Drawing';

/** The width of the picture before the 2× of the PNG (the width of the picture in the sheet). */
export const PAPER_W = 640;
const PLOT_H = 300;
const HEAD_H = 28;
const LEGEND_H = 22;
const FONT = 'Arial, sans-serif';
/** Letter width of the capitals of the paper, in px. */
const LETTER = 8.4;

// why literal colours: the light values of the palette tokens; the SVG is drawn alone, with no stylesheet of the app
const INK = '#1a1c15';
const SOFT = '#4d5242';
const CARD = '#ffffff';
const SERIES = ['#677423', '#467fc6', '#c9690a', '#925cd4'];
/** The fifth piece of a pie (--chart-quiet). */
const QUIET = '#c8cdbc';
const STYLE =
  `text{font-family:${FONT}}` +
  `.chart__grid{stroke:#e6e9e1;stroke-width:1}.chart__axis,.chart__cross{stroke:#c8cdbc;stroke-width:1}` +
  `.chart__ref{stroke:${SOFT};stroke-width:1.5;stroke-dasharray:6 4}` +
  `.chart__tick{font-size:11px;fill:${SOFT}}.chart__lab{font-size:12px;fill:${INK};paint-order:stroke;stroke:${CARD};stroke-width:5px}` +
  `.chart__val{font-size:12px;font-weight:600;fill:${INK};paint-order:stroke;stroke:${CARD};stroke-width:5px}` +
  `.chart__strong{font-weight:700}.chart__fill{fill:var(--m)}.chart__hit{fill:none}` +
  `.chart__line{fill:none;stroke:var(--m);stroke-width:2}.chart__line--later{opacity:0.45}` +
  `.chart__dot{fill:var(--m);stroke:${CARD};stroke-width:2}.chart__slice{stroke:${CARD};stroke-width:2}`;
/** The same rules with the colour of each series put in: an SVG drawn as a picture may not resolve `var()`. */
const colourRules = (cls: string, c: string): string =>
  `.${cls}.chart__fill,.${cls} .chart__fill,.${cls}.chart__dot,.${cls} .chart__dot,.${cls}.chart__slice{fill:${c}}` +
  `.${cls}.chart__line{stroke:${c}}`;
const styleOf = (): string =>
  SERIES.reduce((css, c, i) => css + colourRules('chart-c' + (i + 1), c), STYLE.replace(/var\(--m\)/g, SERIES[0])) +
  colourRules('chart-cx', QUIET);

const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const textEl = (x: number, y: number, size: number, bold: boolean, words: string): string =>
  `<text x="${x}" y="${y}" style="font-size:${size}px;font-weight:${bold ? 700 : 400};fill:${INK}">${esc(upper(words))}</text>`;

/** The series of the chart, when there are two or more. */
const seriesIn = (chart: Drawn) => ('series' in chart && chart.series.length > 1 ? chart.series : []);

/** The swatches and names of the series, on as many lines as they need. */
function legendOf(chart: Drawn, y: number): { out: string; lines: number } {
  const series = seriesIn(chart);
  if (!series.length) return { out: '', lines: 0 };
  const made = series.reduce<{ x: number; line: number; out: string }>(
    (at, p) => {
      const wide = 30 + upper(p.name).length * LETTER;
      const next = at.x > 0 && at.x + wide > PAPER_W;
      const x = next ? 0 : at.x;
      const line = next ? at.line + 1 : at.line;
      const top = y + line * LEGEND_H;
      const colour = p.slot === 'other' ? QUIET : SERIES[p.slot - 1];
      return {
        x: x + wide,
        line,
        out:
          at.out +
          `<rect x="${x}" y="${top - 9}" width="10" height="10" fill="${colour}"/>` +
          textEl(x + 15, top, 11, false, p.name),
      };
    },
    { x: 0, line: 0, out: '' },
  );
  return { out: made.out, lines: made.line + 1 };
}

/** Puts every word of the plot in capitals. */
function capitals(el: Element): void {
  const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  for (let n = walk.nextNode(); n; n = walk.nextNode()) n.textContent = upper(n.textContent ?? '');
}

/** The plot alone, drawn off the screen. */
function plotOf(chart: Drawn): SVGSVGElement | null {
  const host = document.createElement('div');
  const root = createRoot(host);
  flushSync(() =>
    root.render(<Drawing chart={chart} width={PAPER_W} height={PLOT_H} letter={LETTER} label={chart.name} />),
  );
  const svg = host.querySelector('svg.chart__svg');
  const copy = svg ? (svg.cloneNode(true) as SVGSVGElement) : null;
  root.unmount();
  return copy;
}

/** The picture and its size, or null when nothing was drawn. */
export function paperSvg(chart: Drawn): { svg: string; w: number; h: number } | null {
  const plot = plotOf(chart);
  if (!plot) return null;
  capitals(plot);
  const w = Number(plot.getAttribute('width'));
  const plotH = Number(plot.getAttribute('viewBox')?.split(' ')[3]);
  const head = chart.name ? HEAD_H : 0;
  const legend = legendOf(chart, head + 12);
  const more = chart.kind === 'bars' && chart.more > 0 ? LEGEND_H : 0;
  const top = head + legend.lines * LEGEND_H;
  const h = top + plotH + more;
  plot.setAttribute('y', String(top));
  plot.setAttribute('height', String(plotH));
  plot.removeAttribute('class');
  plot.setAttribute('overflow', 'visible');
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">` +
    `<style>${styleOf()}</style><rect width="${w}" height="${h}" fill="${CARD}"/>` +
    (head ? textEl(0, 18, 14, true, chart.name) : '') +
    legend.out +
    new XMLSerializer().serializeToString(plot) +
    (more && chart.kind === 'bars' ? textEl(0, h - 6, 11, false, 'και ' + chart.more + ' ακόμα') : '') +
    '</svg>';
  return { svg, w, h };
}
