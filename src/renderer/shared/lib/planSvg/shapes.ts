// The shapes a floor plan on paper is made of, in print colours: a stand-alone SVG, 1 unit = 1 pt.
//
// Purpose: `esc`, `n`, `rect`, `cross`, `words`, `opening`, `isInner` and the shared constants.
// Does NOT: know what a piece of a θάλαμος or of a weapons room is (the pages do), or make the PNG (../svgPng.ts).
// Owner layer: renderer/shared/lib (pure). Why: both papers draw walls, doors and words the same way.
// Covering test: test/room-print-window.test.ts, test/armory-print-window.test.ts.
import type { Plan, PlanItem } from '../../../../core/plan/types';
import { PART_KIND } from '../../../../core/plan/geometry';
import { cut, lettersOf } from './measure';

/** Letters on paper are never under this, in pt. */
export const MIN = 7;
/** The width of an average capital against the letter size. */
export const EM = 0.68;
export const INK = '#000';
export const LIGHT = '#eeeeee';
export const MID = '#cccccc';
export const DARK = '#aaaaaa';
export const DASH = ' stroke-dasharray="3 2"';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
export const n = (v: number): number => Math.round(v * 100) / 100;

export const rect = (b: Box, fill: string, extra = ''): string =>
  `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" fill="${fill}" stroke="${INK}" stroke-width="0.6"${extra}/>`;

export const cross = (b: Box): string =>
  `<path d="M${n(b.x)} ${n(b.y)}l${n(b.w)} ${n(b.h)}M${n(b.x + b.w)} ${n(b.y)}l${n(-b.w)} ${n(b.h)}" stroke="${INK}" stroke-width="0.6" fill="none"/>`;

export interface Words {
  text: string;
  /** The box the words sit in; `turn` = they run upwards. */
  box: Box;
  max: number;
  bold?: boolean;
  left?: boolean;
}

/** Words in a box: as large as fit (up to `max`), never under 7 pt, then cut; nothing when not even 7 pt is high enough. */
export function words({ text, box, max, bold, left }: Words): string {
  const turned = box.h > box.w * 1.3;
  const [length, height] = turned ? [box.h, box.w] : [box.w, box.h];
  if (height < MIN + 1 || !text) return '';
  const room = length - 4;
  const size = Math.max(MIN, Math.min(max, height - 1, Math.floor((room / (lettersOf(text) * EM)) * 2) / 2));
  const shown = cut(text, room, size * EM);
  if (!shown) return '';
  const cx = box.x + box.w / 2;
  const cy = box.y + box.h / 2;
  const x = left && !turned ? box.x + 3 : cx;
  const anchor = left && !turned ? 'start' : 'middle';
  const turn = turned ? ` transform="rotate(-90 ${n(cx)} ${n(cy)})"` : '';
  // why: `dy` and not dominant-baseline, which the canvas of an SVG picture does not honour everywhere
  return `<text x="${n(x)}" y="${n(cy)}" dy="0.36em" font-size="${size}" text-anchor="${anchor}"${bold ? ' font-weight="bold"' : ''}${turn}>${esc(shown)}</text>`;
}

/**
 * A door or a window: the same shapes as the tool (shared/ui/plan/shapes.tsx), drawn for the bottom wall and turned.
 * @param wall the thickness of the outer wall in pt
 * @param glass the colour of a window
 */
export function opening(item: PlanItem, S: number, win: boolean, inner: boolean, wall: number, glass = DARK): string {
  const side = item.r ?? 0;
  const across = side % 180 === 0;
  const len = (across ? item.w : item.h) * S;
  const depth = (across ? item.h : item.w) * S;
  const w = item.w * S;
  const h = item.h * S;
  const face = inner ? 0 : depth;
  const turn = `translate(${n(w / 2)} ${n(h / 2)}) rotate(${side - 180}) translate(${n(-len / 2)} ${n(-depth / 2)})`;
  // in the turned frame the wall lies from `face` to `face + wall`
  const gap = `<rect x="0" y="${n(face)}" width="${n(len)}" height="${wall}" fill="${win ? glass : '#fff'}"/>`;
  const leaf = win
    ? ''
    : `<path d="M0 ${n(face)}v${n(-len)}A${n(len)} ${n(len)} 0 0 1 ${n(len)} ${n(face)}" fill="none" stroke="${INK}" stroke-width="0.6"/>`;
  return `<g transform="${turn}">${gap}${leaf}</g>`;
}

/** True when the door or window lies inside an inner wall. */
export const isInner = (plan: Plan, item: PlanItem): boolean =>
  plan.items.some(
    (p) =>
      p.k === PART_KIND &&
      item.x >= p.x - 1 &&
      item.y >= p.y - 1 &&
      item.x + item.w <= p.x + p.w + 1 &&
      item.y + item.h <= p.y + p.h + 1,
  );
