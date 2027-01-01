// Where each place of a bed and of a φοριαμός is inside its piece, in px of the drawing.
//
// Purpose: `bedBoxes` (head strip and one strip per level), `lockBoxes` (one door each) and `placeBox` (a place in the
//   room: for the frame round a man and the lines to his φοριαμοί).
// Does NOT: draw (ui/pieces.tsx, ui/Links.tsx).
// Owner layer: renderer/pages/rooms (pure). Why: the inside of a piece and the frames over it must agree.
// Covering test: test/rooms-people.test.ts.
import type { RoomItem } from '../../../../core/model/roomPlan';
import { isBed } from '../../../../core/rooms/pieces';

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * The head strip at the start of the piece (r 0 = left, 90 = top, 180 = right, 270 = bottom) and the levels one under
 * the other, the first on top.
 */
export function bedBoxes(item: RoomItem, S: number, mini: boolean): { head: Box; levels: Box[] } {
  const r = item.r ?? 0;
  const w = item.w * S;
  const h = item.h * S;
  const length = r % 180 === 0 ? w : h;
  const s = mini ? length * 0.12 : Math.max(14, Math.min(30, length * 0.18));
  const head: Box =
    r === 0
      ? { x: 0, y: 0, w: s, h }
      : r === 180
        ? { x: w - s, y: 0, w: s, h }
        : r === 90
          ? { x: 0, y: 0, w, h: s }
          : { x: 0, y: h - s, w, h: s };
  const body: Box =
    r === 0
      ? { x: s, y: 0, w: w - s, h }
      : r === 180
        ? { x: 0, y: 0, w: w - s, h }
        : r === 90
          ? { x: 0, y: s, w, h: h - s }
          : { x: 0, y: 0, w, h: h - s };
  const n = Math.max(1, item.slots?.length ?? 0);
  const row = body.h / n;
  return { head, levels: Array.from({ length: n }, (_, i) => ({ ...body, y: body.y + i * row, h: row })) };
}

/** The doors side by side along the piece; the first door is at its start. */
export function lockBoxes(item: RoomItem, S: number): Box[] {
  const r = item.r ?? 0;
  const across = r % 180 === 0;
  const backwards = r === 180 || r === 270;
  const n = Math.max(1, item.slots?.length ?? 0);
  const w = (item.w * S) / (across ? n : 1);
  const h = (item.h * S) / (across ? 1 : n);
  return Array.from({ length: n }, (_, i) => {
    const at = backwards ? n - 1 - i : i;
    return { x: across ? at * w : 0, y: across ? 0 : at * h, w, h };
  });
}

/** Place `i` of a piece, from the inner top left corner of the room. */
export function placeBox(item: RoomItem, i: number, S: number): Box {
  const box = isBed(item.k) ? bedBoxes(item, S, false).levels[i] : lockBoxes(item, S)[i];
  return { ...box, x: box.x + item.x * S, y: box.y + item.y * S };
}
