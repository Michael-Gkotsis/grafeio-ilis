// The κάτοψη of a θάλαμος as a stand-alone SVG in print colours, for the picture on paper.
//
// Purpose: `paperSvg(state, plan, names, box)` = the SVG text, `box.w` × `box.h` points; 1 unit of it is 1 pt on paper.
// Does NOT: make the PNG (shared/lib/svgPng.ts), use CSS classes or page colours, or decide the box (core/rooms/paperLayout).
// Owner layer: renderer/pages/rooms (pure). Why: the geometry of a piece is the one of the screen (boxes.ts), so paper
//   and screen show the same room. A state is never shown by grey alone: a word, a dashed line or a cross says it too.
//   Letters are never under 7 pt: a long name shrinks to that and only then is cut (the list beside has it whole).
// Covering test: test/room-print-window.test.ts.
import type { RoomItem, RoomPlan } from '../../../../core/model/roomPlan';
import type { AppState } from '../../../../core/model/state';
import { upper } from '../../../../core/lib/text';
import { isArea, PART_KIND } from '../../../../core/plan/geometry';
import { isBed, isLock, ROOM_PIECES, slotCode } from '../../../../core/rooms/pieces';
import { shortWho } from '../../../../core/rooms/paper';
import { liveWho } from '../../../../core/rooms/valid';
import { bedBoxes, lockBoxes, type Box } from './boxes';
import { cut, facesOf, lettersOf, type Face, type FaceOf } from './faces';

const MIN = 7;
/** The width of an average capital against the letter size. */
const EM = 0.68;
const WALL = 3;
const PAD = WALL + 2;
const INK = '#000';
const LIGHT = '#eeeeee';
const MID = '#cccccc';
const DARK = '#aaaaaa';

const esc = (t: string): string => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const n = (v: number): number => Math.round(v * 100) / 100;

const rect = (b: Box, fill: string, extra = ''): string =>
  `<rect x="${n(b.x)}" y="${n(b.y)}" width="${n(b.w)}" height="${n(b.h)}" fill="${fill}" stroke="${INK}" stroke-width="0.6"${extra}/>`;

const DASH = ' stroke-dasharray="3 2"';
const cross = (b: Box): string =>
  `<path d="M${n(b.x)} ${n(b.y)}l${n(b.w)} ${n(b.h)}M${n(b.x + b.w)} ${n(b.y)}l${n(-b.w)} ${n(b.h)}" stroke="${INK}" stroke-width="0.6" fill="none"/>`;

interface Words {
  text: string;
  /** The box the words sit in; `turn` = they run upwards. */
  box: Box;
  max: number;
  bold?: boolean;
  left?: boolean;
}

/** Words in a box: as large as fit (up to `max`), never under 7 pt, then cut; nothing when not even 7 pt is high enough. */
function words({ text, box, max, bold, left }: Words): string {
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

const STATE: Record<string, string> = { free: 'ΕΛΕΥΘΕΡΟ', off: 'ΧΑΛΑΣΜΕΝΟ', hold: 'ΚΡΑΤΗΜΕΝΟ' };

interface Ctx {
  s: AppState;
  plan: RoomPlan;
  names: boolean;
  S: number;
  face: FaceOf;
  live: ReturnType<typeof liveWho>;
}

function level(c: Ctx, item: RoomItem, i: number, face: Face, box: Box): string {
  if (face.state === 'off') return rect(box, '#fff') + cross(box) + words({ text: STATE.off, box, max: 8 });
  if (face.state === 'hold') return rect(box, LIGHT) + words({ text: STATE.hold, box, max: 8 });
  if (!c.names) return rect(box, '#fff');
  if (face.state === 'free') return rect(box, '#fff', DASH) + words({ text: STATE.free, box, max: 8 });
  const who = c.live(c.plan, item, i)[0];
  return rect(box, '#fff') + words({ text: who ? shortWho(c.s, who) : '', box, max: 10, bold: true, left: true });
}

function bed(c: Ctx, item: RoomItem): string {
  const { head, levels } = bedBoxes(item, c.S, false);
  const body = levels.map((box, i) => level(c, item, i, c.face(item, i)!, box)).join('');
  const letters = levels.length > 1 && head.h >= 30 && head.w >= 9;
  const at = (y: number, h: number): Box => ({ x: head.x, y, w: head.w, h });
  const third = head.h / 3;
  const number = upper(item.no ?? '');
  const inHead = letters
    ? words({ text: slotCode(item, 0).slice(-1), box: at(head.y, third), max: 7 }) +
      words({ text: number, box: at(head.y + third, third), max: 10, bold: true }) +
      words({ text: slotCode(item, levels.length - 1).slice(-1), box: at(head.y + 2 * third, third), max: 7 })
    : words({ text: number, box: head, max: 10, bold: true });
  return body + rect(head, MID) + inHead;
}

function door(face: Face, names: boolean, box: Box): string {
  const two = (sub: string): string =>
    box.h >= 20
      ? words({ text: face.text, box: { ...box, h: box.h / 2 }, max: 9, bold: true }) +
        words({ text: sub, box: { ...box, y: box.y + box.h / 2, h: box.h / 2 }, max: 8 })
      : words({ text: face.text, box, max: 9, bold: true });
  if (face.state === 'off') return rect(box, '#fff') + cross(box) + two('ΧΑΛΑΣΜ.');
  if (face.state === 'hold') return rect(box, LIGHT) + two('ΚΡΑΤΗΜ.');
  const code = words({ text: face.text, box, max: 9, bold: true });
  if (!names) return rect(box, '#fff') + code;
  if (face.state === 'free') return rect(box, '#fff', DASH) + code;
  if (face.state === 'share') return rect(box, DARK) + two(face.sub!.replace(/ άτομα$/, ' ΑΤ.'));
  if (face.state === 'cadre') return rect(box, MID) + two('ΣΤΕΛ.');
  return rect(box, LIGHT) + code;
}

const lock = (c: Ctx, item: RoomItem): string =>
  lockBoxes(item, c.S)
    .map((box, i) => door(c.face(item, i)!, c.names, box))
    .join('');

// A door or a window: the same shapes as the tool (shared/ui/plan/shapes.tsx), drawn for the bottom wall and turned.
function opening(item: RoomItem, S: number, win: boolean, inner: boolean): string {
  const wall = item.r ?? 0;
  const across = wall % 180 === 0;
  const len = (across ? item.w : item.h) * S;
  const depth = (across ? item.h : item.w) * S;
  const w = item.w * S;
  const h = item.h * S;
  const face = inner ? 0 : depth;
  const turn = `translate(${n(w / 2)} ${n(h / 2)}) rotate(${wall - 180}) translate(${n(-len / 2)} ${n(-depth / 2)})`;
  // in the turned frame the wall lies from `face` to `face + WALL`
  const gap = `<rect x="0" y="${n(face)}" width="${n(len)}" height="${WALL}" fill="${win ? DARK : '#fff'}"/>`;
  const leaf = win
    ? ''
    : `<path d="M0 ${n(face)}v${n(-len)}A${n(len)} ${n(len)} 0 0 1 ${n(len)} ${n(face)}" fill="none" stroke="${INK}" stroke-width="0.6"/>`;
  return `<g transform="${turn}">${gap}${leaf}</g>`;
}

const isInner = (plan: RoomPlan, item: RoomItem): boolean =>
  plan.items.some(
    (p) =>
      p.k === PART_KIND &&
      item.x >= p.x - 1 &&
      item.y >= p.y - 1 &&
      item.x + item.w <= p.x + p.w + 1 &&
      item.y + item.h <= p.y + p.h + 1,
  );

function piece(c: Ctx, item: RoomItem): string {
  const box = { x: 0, y: 0, w: item.w * c.S, h: item.h * c.S };
  if (isBed(item.k)) return bed(c, item);
  if (isLock(item.k)) return lock(c, item);
  if (item.k === 'door' || item.k === 'win') return opening(item, c.S, item.k === 'win', isInner(c.plan, item));
  if (item.k === PART_KIND) return `<rect width="${n(box.w)}" height="${n(box.h)}" fill="${INK}"/>`;
  const label = upper(item.label ?? (item.k === 'table' ? 'Τραπέζι' : item.k === 'rack' ? 'Οπλοβαστός' : ''));
  if (isArea(ROOM_PIECES, item.k))
    return (
      rect(box, 'none', DASH) + words({ text: label, box: { ...box, h: Math.min(box.h, 12) }, max: 8, left: true })
    );
  return rect(box, LIGHT) + words({ text: label, box, max: 8 });
}

/** The areas first (they lie under what is in them), then the walls, then the rest. */
const order = (plan: RoomPlan): RoomItem[] => {
  const rank = (i: RoomItem) => (isArea(ROOM_PIECES, i.k) ? 0 : i.k === PART_KIND ? 1 : 2);
  return [...plan.items].sort((a, b) => rank(a) - rank(b));
};

/**
 * The SVG of `plan` for a box of `box.w` × `box.h` pt: the room as large as it goes, at the top left.
 * @param names false = the blank paper: no names and no colours of people, only the places
 */
export function paperSvg(s: AppState, plan: RoomPlan, names: boolean, box: { w: number; h: number }): string {
  const S = Math.min((box.w - 2 * PAD) / plan.w, (box.h - 2 * PAD) / plan.h);
  const c: Ctx = { s, plan, names, S, face: facesOf(s, plan), live: liveWho(s) };
  const pieces = order(plan)
    .map((item) => `<g transform="translate(${n(item.x * S)} ${n(item.y * S)})">${piece(c, item)}</g>`)
    .join('');
  const floor = `<rect x="${-WALL / 2}" y="${-WALL / 2}" width="${n(plan.w * S + WALL)}" height="${n(plan.h * S + WALL)}" fill="none" stroke="${INK}" stroke-width="${WALL}"/>`;
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${box.w}" height="${box.h}" viewBox="0 0 ${box.w} ${box.h}" font-family="Arial, sans-serif" fill="${INK}">` +
    `<g transform="translate(${PAD} ${PAD})">${floor}${pieces}</g></svg>`
  );
}
