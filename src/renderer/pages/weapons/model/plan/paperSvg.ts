// The κάτοψη of a weapons room as a stand-alone SVG in print colours, for the picture on «ΣΧΕΔΙΟ ΟΠΛΑΠΟΘΗΚΗΣ».
//
// Purpose: `paperSvg(plan, box)` = the SVG text, `box.w` × `box.h` points; 1 unit of it is 1 pt on paper.
// Does NOT: show weapons or holders (the paper says where each place is; the table beside it has the numbers), make the
//   PNG (shared/lib/svgPng.ts) or decide the box (core/armory/paperLayout).
// Owner layer: renderer/pages/weapons (pure). Why: the geometry is the one of the screen (ui/plan/rackPic.tsx), so paper
//   and screen show the same room. A cage is not told by grey alone: a dashed line and its name say it.
// @decision Michael 1/1/2027: «Build it as drawn».
// Covering test: test/armory-print-window.test.ts.
import { isRack, placeCount, placeNumbers, WEAPON_PIECES } from '../../../../../core/armory/pieces';
import { upper } from '../../../../../core/lib/text';
import type { RackItem, WeaponPlan } from '../../../../../core/model/weaponPlan';
import { PART_KIND } from '../../../../../core/plan/geometry';
import { esc, INK, isInner, MID, n, opening, rect, words } from '../../../../shared/lib/planSvg/shapes';
import { labelAbove } from './labelSide';

const WALL = 5;
const PAD = WALL + 2;
const BACK = '#e6e6e6';
const CAGE = '#f5f5f5';
const LETTER = 13;
const RANGE = 8.5;

// The white boxes of the places, along the longer side; a double rack has a row at each long edge.
function places(item: RackItem, S: number): string {
  const w = item.w * S;
  const h = item.h * S;
  const upright = item.h > item.w;
  const sides = placeNumbers(item);
  const across = upright ? w : h;
  const size = across * (sides.length > 1 ? 0.27 : 0.62);
  const edge = across * (sides.length > 1 ? 0.05 : 0.19);
  return sides
    .flatMap((side, s) => {
      const step = (upright ? h : w) / side.length;
      const gap = Math.min(1, step * 0.15);
      const at = s ? across - edge - size : edge;
      return side.map((_, i) => {
        const along = i * step + gap;
        const len = step - 2 * gap;
        const box = upright ? { x: at, y: along, w: size, h: len } : { x: along, y: at, w: len, h: size };
        return rect(box, '#fff', ' rx="1"');
      });
    })
    .join('');
}

const name = (x: number, y: number, anchor: string, letter: string, range: string): string =>
  `<text x="${n(x)}" y="${n(y)}" font-size="${LETTER}" font-weight="bold" text-anchor="${anchor}">${esc(letter)}<tspan font-size="${RANGE}" dx="4">${range}</tspan></text>`;

// The letter and «1–30»: under a lying rack (above it when something is there, in the middle of a wide double one), beside a
// standing one.
function label(item: RackItem, plan: WeaponPlan, S: number): string {
  if (!item.rack) return '';
  const w = item.w * S;
  const h = item.h * S;
  const from = item.from ?? 1;
  const last = from + placeCount(item) - 1;
  const range = last > from ? `${from}–${last}` : String(from);
  const letter = upper(item.rack);
  if (item.h > item.w) {
    const left = (item.x + item.w) * S + 70 > plan.w * S;
    return name(left ? -5 : w + 5, h / 2 + 4, left ? 'end' : 'start', letter, range);
  }
  if (placeNumbers(item).length > 1 && h >= 32) return name(w / 2, h / 2 + 4, 'middle', letter, range);
  const above = labelAbove(plan, item, 18 / S);
  return name(3, above ? -4 : h + 13, 'start', letter, range);
}

function piece(plan: WeaponPlan, item: RackItem, S: number): string {
  const box = { x: 0, y: 0, w: item.w * S, h: item.h * S };
  if (item.k === 'door' || item.k === 'win') return opening(item, S, item.k === 'win', isInner(plan, item), WALL, MID);
  if (item.k === PART_KIND) return `<rect width="${n(box.w)}" height="${n(box.h)}" fill="${INK}"/>`;
  if (isRack(item.k)) return rect(box, BACK) + places(item, S) + label(item, plan, S);
  const text = upper(item.label || (WEAPON_PIECES.find((d) => d.k === item.k)?.name.replace(/…$/, '') ?? ''));
  if (item.k === 'cage')
    return (
      `<rect width="${n(box.w)}" height="${n(box.h)}" fill="${CAGE}" stroke="${INK}" stroke-width="2" stroke-dasharray="6 3"/>` +
      words({ text, box: { x: 2, y: 2, w: box.w - 4, h: 14 }, max: 9, bold: true, left: true })
    );
  return rect(box, '#fff') + words({ text, box, max: 9 });
}

/** The cage first (it lies under what is in it), then the walls, then the rest. */
const order = (plan: WeaponPlan): RackItem[] => {
  const rank = (i: RackItem) => (i.k === 'cage' ? 0 : i.k === PART_KIND ? 1 : 2);
  return [...plan.items].sort((a, b) => rank(a) - rank(b));
};

/** The SVG of `plan` for a box of `box.w` × `box.h` pt: the room as large as it goes, at the top left. */
export function paperSvg(plan: WeaponPlan, box: { w: number; h: number }): string {
  const S = Math.min((box.w - 2 * PAD) / plan.w, (box.h - 2 * PAD) / plan.h);
  const pieces = order(plan)
    .map((item) => `<g transform="translate(${n(item.x * S)} ${n(item.y * S)})">${piece(plan, item, S)}</g>`)
    .join('');
  const floor = `<rect x="${-WALL / 2}" y="${-WALL / 2}" width="${n(plan.w * S + WALL)}" height="${n(plan.h * S + WALL)}" fill="none" stroke="${INK}" stroke-width="${WALL}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box.w}" height="${box.h}" viewBox="0 0 ${box.w} ${box.h}" font-family="Arial, sans-serif" fill="${INK}">` +
    `<g transform="translate(${PAD} ${PAD})">${floor}${pieces}</g></svg>`
  );
}
