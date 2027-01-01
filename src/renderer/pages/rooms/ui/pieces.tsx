// The inside of a bed and of a φοριαμός on the drawing.
//
// Purpose: `ROOM_LOOK` (how the tool draws each kind) and `roomRender` = the one `renderItem` of the θάλαμοι.
// Does NOT: place a piece (shared/ui/plan) or know about people: the words of a place come from `textOf`.
// Owner layer: renderer/pages/rooms. Why: the card, the room, the drawing and the layouts use one shape.
// Covering test: test/rooms-screen.test.ts.
import type { RoomItem } from '../../../../core/model/roomPlan';
import { isBed, isLock, newSlots, ROOM_PIECES, slotCode } from '../../../../core/rooms/pieces';
import { cx } from '../../../shared/lib/cx';
import type { PlanLook, RenderItem } from '../../../shared/ui/plan';
import { placeWord, stateWord } from '../model/view';

/** Beds and φοριαμοί draw their own inside. */
export const ROOM_LOOK: Readonly<Record<string, PlanLook>> = Object.fromEntries(
  ROOM_PIECES.map((d): [string, PlanLook] => [
    d.k,
    isBed(d.k) || isLock(d.k) ? 'own' : d.k === 'door' || d.k === 'win' ? (d.k as PlanLook) : 'box',
  ]),
);

/** What is written on a level of a bed or a door of a φοριαμός. */
export type TextOf = (item: RoomItem, i: number) => string;

const plainText: TextOf = (item, i) => {
  const st = item.slots?.[i]?.st;
  if (st && isBed(item.k)) return stateWord(st);
  return placeWord(item, i);
};

// About the width of one letter at 12-13px.
const CHAR = 7;
// why 15: the letters «Πολύ μεγάλα» are 2px larger than the 12-13px of the drawing
const fits = (text: string, w: number, h: number) => h >= 15 && text.length * CHAR + 4 <= w;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

// The head strip at the start of the piece (r 0 = left, 90 = top, 180 = right, 270 = bottom) and the rest.
function split(r: number, w: number, h: number, mini: boolean): { head: Box; body: Box } {
  const across = r % 180 === 0;
  const length = across ? w : h;
  const s = mini ? length * 0.12 : Math.max(14, Math.min(30, length * 0.18));
  if (r === 0) return { head: { x: 0, y: 0, w: s, h }, body: { x: s, y: 0, w: w - s, h } };
  if (r === 180) return { head: { x: w - s, y: 0, w: s, h }, body: { x: 0, y: 0, w: w - s, h } };
  if (r === 90) return { head: { x: 0, y: 0, w, h: s }, body: { x: 0, y: s, w, h: h - s } };
  return { head: { x: 0, y: h - s, w, h: s }, body: { x: 0, y: 0, w, h: h - s } };
}

function Head({ item, box }: { item: RoomItem; box: Box }) {
  const levels = item.slots?.length ?? 0;
  const letters = levels > 1 && box.h >= 44;
  return (
    <>
      <text className="rp__no" x={box.x + box.w / 2} y={box.y + box.h / 2} dominantBaseline="central">
        {item.no}
      </text>
      {letters && (
        <>
          <text className="rp__level" x={box.x + box.w / 2} y={box.y + 11}>
            {slotCode(item, 0).slice(-1)}
          </text>
          <text className="rp__level" x={box.x + box.w / 2} y={box.y + box.h - 4}>
            {slotCode(item, levels - 1).slice(-1)}
          </text>
        </>
      )}
    </>
  );
}

// Levels one under the other, the first on top.
function Bed({ item, S, mini, textOf }: { item: RoomItem; S: number; mini: boolean; textOf: TextOf }) {
  const r = item.r ?? 0;
  const { head, body } = split(r, item.w * S, item.h * S, mini);
  const slots = item.slots ?? [];
  const row = body.h / Math.max(1, slots.length);
  const across = r % 180 === 0;
  return (
    <>
      {slots.map((slot, i) => {
        const text = textOf(item, i);
        const y = body.y + i * row;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a level or a door is its place in the piece
          <g key={`${item.id}-${i}`}>
            <rect
              className={cx('rp__bed', slot.st && `rp__bed--${slot.st}`)}
              x={body.x}
              y={y}
              width={body.w}
              height={row}
            />
            {!mini && fits(text, body.w, row) && (
              <text
                className={cx('rp__txt', !across && 'rp__txt--mid')}
                x={across ? body.x + 6 : body.x + body.w / 2}
                y={y + row / 2}
                dominantBaseline="central"
              >
                {text}
              </text>
            )}
          </g>
        );
      })}
      <rect className="rp__head" x={head.x} y={head.y} width={head.w} height={head.h} />
      {!mini && <Head item={item} box={head} />}
    </>
  );
}

// Doors side by side along the piece; the first door is at its start.
function Lock({ item, S, mini, textOf }: { item: RoomItem; S: number; mini: boolean; textOf: TextOf }) {
  const r = item.r ?? 0;
  const across = r % 180 === 0;
  const backwards = r === 180 || r === 270;
  const slots = item.slots ?? [];
  const n = Math.max(1, slots.length);
  const w = (item.w * S) / (across ? n : 1);
  const h = (item.h * S) / (across ? 1 : n);
  return (
    <>
      {slots.map((slot, i) => {
        const at = backwards ? n - 1 - i : i;
        const x = across ? at * w : 0;
        const y = across ? 0 : at * h;
        const code = textOf(item, i);
        // a narrow door keeps the number and leaves out «Φ», the same for every door of that width
        const text = fits('Φ00', w, h) ? code : code.replace(/^Φ/, '');
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: a level or a door is its place in the piece
          <g key={`${item.id}-${i}`}>
            <rect className={cx('rp__lock', slot.st && `rp__lock--${slot.st}`)} x={x} y={y} width={w} height={h} />
            {!mini && fits(text, w, h) && (
              <text className="rp__code" x={x + w / 2} y={y + h / 2} dominantBaseline="central">
                {text}
              </text>
            )}
          </g>
        );
      })}
    </>
  );
}

/**
 * The inside of a piece of a θάλαμος. Keep the result stable (module level or memo): the drawing tool redraws the
 * pieces when it changes.
 * @param o.mini - a small picture with no text
 * @param o.textOf - the words of a place (default: «άνω» / «κάτω», «Φ7», «Χαλασμένο»)
 * @param o.bad - pieces drawn red (a number used twice)
 */
export function roomRender(o: { mini?: boolean; textOf?: TextOf; bad?: readonly string[] } = {}): RenderItem<RoomItem> {
  const textOf = o.textOf ?? plainText;
  return (item, S) => {
    const Inside = isBed(item.k) ? Bed : Lock;
    // a picture in the list of pieces has no id and no places: draw its empty places, with no words
    const shown = item.slots?.length ? item : { ...item, slots: newSlots(item.k) };
    return (
      <>
        <Inside item={shown} S={S} mini={!!o.mini || !item.id} textOf={textOf} />
        {o.bad?.includes(item.id) && <rect className="rp__bad" width={item.w * S} height={item.h * S} />}
      </>
    );
  };
}
