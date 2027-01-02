// The drawing of one sketch of the camp on paper.
//
// Purpose: `paperSvg` = a stand-alone SVG for a box in points (1 unit = 1 pt): the drawn part of the sketch, cut to its
//   pieces, in black and greys with capital letters of 7 pt or more, and the names of the places beside their marks.
// Does NOT: write a table of who is where (main does), make the PNG (features/camp-print) or draw the screen (ui/pieces.tsx).
// Owner layer: renderer/widgets/camp (pure).
// Why: paper has its own shapes: it is read with no colour, and the sketch must fill whatever the table leaves.
// Covering test: test/camp-print-window.test.ts.
import { boxNames, type NameAt, type NameRule } from '../../../../core/camp/boxNames';
import { MARK_R, placeLabels, type Box, type LabelAt, type Mark } from '../../../../core/camp/labels';
import type { CampShow } from '../../../../core/camp/paper';
import { CAMP_PIECES, isPlace, spotOf } from '../../../../core/camp/pieces';
import type { CampItem, CampPlan } from '../../../../core/camp/types';
import { upper } from '../../../../core/lib/text';
import { textWidth } from '../../../shared/lib/planSvg/measure';
import { EM, INK, MIN, esc, n, words } from '../../../shared/lib/planSvg/shapes';
import { linePath } from '../../../shared/ui/plan';

/** Letter size of the names of the places and of the buildings. */
const SIZE = 8;
const BOLD = EM * 1.05;
/** Free space round the drawn pieces, in pt. */
const EDGE = 14;
/** Radius of the dot of a place. */
const DOT = 3.5;
// why: `placeLabels` keeps `MARK_R` free round a mark, which in pt is too much for a dot; it works in larger units
const LABEL_SCALE = MARK_R / 5;
const TICK_STEP = 12;
const TICK = 3;

const LAYER = new Map(CAMP_PIECES.map((d) => [d.k, d.layer ?? 0]));

/** Where a piece stands on the paper: pt = unit x `s` - the offset. */
interface View {
  s: number;
  dx: number;
  dy: number;
}

const place = (v: View, item: CampItem): Box => ({
  x: item.x * v.s + v.dx,
  y: item.y * v.s + v.dy,
  w: item.w * v.s,
  h: item.h * v.s,
});

// The view that makes the drawn pieces as large as the box allows.
function viewOf(items: readonly CampItem[], box: { w: number; h: number }): View {
  if (!items.length) return { s: 1, dx: 0, dy: 0 };
  const left = Math.min(...items.map((i) => i.x));
  const top = Math.min(...items.map((i) => i.y));
  const w = Math.max(1, Math.max(...items.map((i) => i.x + i.w)) - left);
  const h = Math.max(1, Math.max(...items.map((i) => i.y + i.h)) - top);
  const s = Math.max(0, Math.min((box.w - 2 * EDGE) / w, (box.h - 2 * EDGE) / h));
  return { s, dx: (box.w - w * s) / 2 - left * s, dy: (box.h - h * s) / 2 - top * s };
}

const path = (item: CampItem, v: View, attrs: string): string =>
  `<path transform="translate(${n(item.x * v.s + v.dx)} ${n(item.y * v.s + v.dy)})" d="${linePath(item, v.s)}" ${attrs}/>`;

// Short crosses on the fence at equal distance, as on the screen.
function ticks(item: CampItem, v: View): string {
  const at = (item.pts ?? []).map(([x, y]) => [(item.x + x) * v.s + v.dx, (item.y + y) * v.s + v.dy] as const);
  const ends = item.closed ? [...at.slice(1), at[0]!] : at.slice(1);
  const d = ends
    .map((to, i) => {
      const from = at[i]!;
      const [dx, dy] = [to[0] - from[0], to[1] - from[1]];
      const len = Math.hypot(dx, dy);
      const count = Math.floor(len / TICK_STEP);
      return Array.from({ length: count }, (_, k) => {
        const part = (k + 0.5) / count;
        const [ox, oy] = [(-dy / len) * TICK, (dx / len) * TICK];
        const [x, y] = [from[0] + dx * part, from[1] + dy * part];
        return `M${n(x - ox)} ${n(y - oy)}L${n(x + ox)} ${n(y + oy)}`;
      }).join('');
    })
    .join('');
  return `<path d="${d}" stroke="${INK}" stroke-width="1" fill="none"/>`;
}

function road(item: CampItem, v: View): string {
  const width = n(Math.max(5, 55 * v.s));
  const attrs = (color: string, w: number) =>
    `fill="none" stroke="${color}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"`;
  return path(item, v, attrs('#999', width + 1.2)) + path(item, v, attrs('#e4e4e4', width));
}

const CROWNS = [
  [0.3, 0.34, 0.3],
  [0.62, 0.55, 0.36],
  [0.8, 0.26, 0.2],
  [0.24, 0.72, 0.22],
] as const;

const trees = (b: Box): string =>
  CROWNS.map(
    ([x, y, size]) =>
      `<circle cx="${n(b.x + x * b.w)}" cy="${n(b.y + y * b.h)}" r="${n(size * Math.min(b.w, b.h))}" fill="#eee" stroke="#bbb" stroke-width="0.5"/>`,
  ).join('');

function gate(b: Box): string {
  const mid = n(b.y + b.h / 2);
  const [l, r] = [n(b.x), n(b.x + b.w)];
  return (
    `<rect x="${l}" y="${mid - 3}" width="${n(b.w)}" height="6" fill="#fff"/>` +
    `<path d="M${l} ${mid - 5}v10M${l} ${mid}h4M${r} ${mid - 5}v10M${r} ${mid}h-4" stroke="${INK}" stroke-width="1.6" fill="none"/>`
  );
}

const north = (b: Box): string =>
  `<path d="M${n(b.x + b.w / 2)} ${n(b.y)}L${n(b.x + b.w * 0.82)} ${n(b.y + b.h)}L${n(b.x + b.w / 2)} ${n(b.y + b.h * 0.72)}L${n(b.x + b.w * 0.18)} ${n(b.y + b.h)}Z" fill="#555"/>`;

const boxed = (b: Box, fill: string, stroke: string): string =>
  `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" fill="${fill}" stroke="${stroke}" stroke-width="0.7"/>`;

// One piece without its name (the names are drawn over all pieces).
function shape(item: CampItem, v: View): string {
  const b = place(v, item);
  switch (item.k) {
    case 'fence':
      return path(item, v, `fill="none" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round"`) + ticks(item, v);
    case 'road':
      return road(item, v);
    case 'route':
      return path(
        item,
        v,
        'fill="none" stroke="#555" stroke-width="1.1" stroke-dasharray="1 2.4" stroke-linecap="round"',
      );
    case 'building':
      return boxed(b, '#ddd', '#555');
    case 'yard':
      return boxed(b, '#f4f4f4', '#bbb');
    case 'trees':
      return trees(b);
    case 'gate':
      return gate(b);
    case 'north':
      return north(b);
    default:
      return '';
  }
}

/** A word of the sketch inside its box; '' when not even 7 pt fits. */
const wordOf = (item: CampItem, v: View): string =>
  item.k === 'text' ? words({ text: upper(item.label ?? ''), box: place(v, item), max: SIZE, bold: true }) : '';

const NAME_RULE: NameRule = {
  sizes: [SIZE, 7.5, MIN],
  width: (text, size) => textWidth(text, size * EM),
  line: (size) => size * 1.1,
  pad: 4,
  padTurned: 4,
};

// The names of the buildings and spaces: whole, inside the box or beside it.
function areaNames(items: readonly CampItem[], v: View, box: { w: number; h: number }): NameAt[] {
  const boxes = items
    .filter((i) => i.k === 'building' || i.k === 'yard')
    .map((i) => ({ id: i.id, text: upper(i.label ?? ''), box: place(v, i) }));
  const dots = items.filter(isPlace).map((i) => {
    const spot = spotOf(i);
    return { x: spot.x * v.s + v.dx - DOT, y: spot.y * v.s + v.dy - DOT, w: 2 * DOT, h: 2 * DOT };
  });
  return Object.values(boxNames(boxes, dots, box, NAME_RULE));
}

function nameText(at: NameAt): string {
  const step = (at.turned ? at.w : at.h) / at.lines.length;
  const turn = at.turned ? ` transform="rotate(-90 ${n(at.x)} ${n(at.y)})"` : '';
  // why: `dy` and not dominant-baseline, which the canvas of an SVG picture does not honour everywhere
  return at.lines
    .map(
      (line, i) =>
        `<text x="${n(at.x)}" y="${n(at.y + (i - (at.lines.length - 1) / 2) * step)}" dy="0.36em" font-size="${at.size}" text-anchor="middle"${turn}>${esc(line)}</text>`,
    )
    .join('');
}

const markOf = (item: CampItem, v: View): Mark => {
  const spot = spotOf(item);
  return {
    id: item.id,
    x: (spot.x * v.s + v.dx) * LABEL_SCALE,
    y: (spot.y * v.s + v.dy) * LABEL_SCALE,
    w: (textWidth(upper(item.label ?? ''), SIZE * BOLD) + 6) * LABEL_SCALE,
    h: (SIZE + 5) * LABEL_SCALE,
  };
};

// The dot of a place and, when it has one, its name in a white box with a line to the dot.
function spotWithName(item: CampItem, mark: Mark, at: LabelAt | undefined): string {
  const k = (x: number) => n(x / LABEL_SCALE);
  const dot = `<circle cx="${k(mark.x)}" cy="${k(mark.y)}" r="${DOT}" fill="${INK}" stroke="#fff" stroke-width="0.8"/>`;
  if (!at || !item.label) return dot;
  const line = at.line
    ? `<path d="M${k(at.line[0])} ${k(at.line[1])}L${k(at.line[2])} ${k(at.line[3])}" stroke="#555" stroke-width="0.6"/>`
    : '';
  const size = Math.max(MIN, SIZE);
  return (
    line +
    `<rect x="${k(at.x)}" y="${k(at.y)}" width="${k(mark.w)}" height="${k(mark.h)}" rx="2" fill="#fff" stroke="#999" stroke-width="0.6"/>` +
    dot +
    `<text x="${k(at.x + mark.w / 2)}" y="${k(at.y + mark.h / 2)}" dy="0.36em" font-size="${size}" font-weight="bold" text-anchor="middle">${esc(upper(item.label))}</text>`
  );
}

// The marks of the places and routes with their names, clear of each other and of the names of the boxes.
function places(items: readonly CampItem[], v: View, box: { w: number; h: number }, names: readonly NameAt[]): string {
  const spots = items.filter(isPlace);
  const marks = spots.map((i) => markOf(i, v));
  const large = (x: number, y: number, w: number, h: number): Box => ({
    x: x * LABEL_SCALE,
    y: y * LABEL_SCALE,
    w: w * LABEL_SCALE,
    h: h * LABEL_SCALE,
  });
  const taken = (outside: boolean) =>
    names.filter((a) => a.outside === outside).map((a) => large(a.x - a.w / 2, a.y - a.h / 2, a.w, a.h));
  const wordBoxes = items
    .filter((i) => wordOf(i, v))
    .map((i) => {
      const b = place(v, i);
      return large(b.x, b.y, b.w, b.h);
    });
  const named = marks.filter((_, i) => spots[i]!.label);
  const at = placeLabels({
    marks: named,
    keep: [...taken(false), ...wordBoxes],
    block: taken(true),
    width: box.w * LABEL_SCALE,
    height: box.h * LABEL_SCALE,
  });
  return spots.map((item, i) => spotWithName(item, marks[i]!, at[item.id])).join('');
}

/**
 * The drawing of `plan` for a box in points. «plain» = no duty place and no patrol route.
 * @see test/camp-print-window.test.ts
 */
export function paperSvg(plan: CampPlan, box: { w: number; h: number }, show: CampShow): string {
  const items = plan.items
    .filter((i) => show !== 'plain' || !isPlace(i))
    .sort((a, b) => (LAYER.get(a.k) ?? 0) - (LAYER.get(b.k) ?? 0));
  const v = viewOf(items, box);
  const land = items.filter((i) => i.k === 'fence' && i.closed).map((i) => path(i, v, 'fill="#fafafa" stroke="none"'));
  const names = areaNames(items, v, box);
  const body = [
    ...land,
    ...items.map((i) => shape(i, v)),
    ...items.map((i) => wordOf(i, v)),
    ...names.map(nameText),
    places(items, v, box, names),
  ].join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(box.w)}" height="${n(box.h)}" viewBox="0 0 ${n(box.w)} ${n(box.h)}" font-family="Arial, sans-serif" fill="${INK}">${body}</svg>`;
}
