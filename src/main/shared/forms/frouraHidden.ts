// The ΦΡΟΥΡΑ without the services that are switched off.
//
// Purpose: `dropHiddenBlocks` (a table or a line of a service switched off in Ρυθμίσεις › Υπηρεσίες does not stay in the
//   form) and `afterDrop` (where a cell went after that, or null when it is gone).
// Does NOT: fill the form (froura.ts) or decide which services are off (the settings do: `BlockDef.hidden`).
// Owner layer: main (architecture), `shared/forms`; uses the Excel engine `shared/excel/xlsx`; no Electron.
// Why: @decision Michael 24/11: «η ανενεργή υπηρεσία δεν μένει στο Excel». An area with its own rectangle in the template
//   (a table whose kind has a switched-off block and no post sat in it, ΤΑΕ, Λ/Υ, Δ/Υ) goes away: if the area is alone in its
//   rows the rows are deleted (with the blank rows after it when there is a blank one above) and what is below moves up;
//   otherwise (a table next to another one) only the area is emptied. It runs when everything is written.
// Covering test: test/froura-hidden-block.test.ts.
import { type Sheet, type Workbook, colName, splitRef } from '../excel/xlsx';
import type { Seat } from './frouraSeats';
import { refOf } from './common';
import type { FrouraMap } from '../../tplmap';
import type { BlockDef } from '../../../core/model/duty';

/** What changed: the rows that were deleted and the areas that were emptied (rows as they were before the deletion). */
export interface DropOut {
  rows: number[];
  boxes: { r1: number; r2: number; c1: number; c2: number }[];
}

interface Box {
  r1: number;
  r2: number;
  c1: number;
  c2: number;
  spacer: boolean;
}
type Rect = { r1: number; r2: number; c1: number; c2: number };

const NONE: DropOut = { rows: [], boxes: [] };
const FORM_KINDS = ['ly', 'th', 'op', 'mg', 'sk', 'tae'];

/** The key of a block in the posts: its kind, or `b:` + id for an own service. */
const keyOf = (b: BlockDef) => (b.custom || !FORM_KINDS.includes(b.kind) ? 'b:' + b.id : b.kind);

/** The areas that leave: tables and single lines of the services that are off, and the Λ/Υ and Δ/Υ lines. */
function hiddenBoxes(
  map: FrouraMap,
  seats: Map<string, Seat>,
  hidden: BlockDef[],
  merges: Rect[],
  down: (r: number) => number,
  has: (r: number, c: number) => boolean,
  lyOff: (k: string) => boolean,
): Box[] {
  const off = new Set(hidden.map(keyOf));
  const used = new Set([...seats.values()].map((x) => x.ref));
  const usedTabs = new Set([...seats.values()].map((x) => x.t).filter(Boolean));
  // a merged cell that sits inside the area widens it (two passes: a merge can touch another one)
  const widen = (b: Box) => {
    for (let i = 0; i < 2; i++)
      for (const m of merges)
        if (m.r1 >= b.r1 && m.r2 <= b.r2 && m.c2 >= b.c1 && m.c1 <= b.c2) {
          b.c1 = Math.min(b.c1, m.c1);
          b.c2 = Math.max(b.c2, m.c2);
        }
    return b;
  };
  const boxes: Box[] = [];
  for (const t of map.tables) {
    if (!off.has(t.kind) || usedTabs.has(t)) continue;
    const L = t.nums[t.nums.length - 1];
    boxes.push(
      widen({
        r1: down(t.hr),
        r2: down(L.r + L.h - 1),
        c1: Math.min(t.aa ?? t.name, t.name),
        c2: Math.max(t.name, t.hours ?? t.name, t.note ?? t.name),
        spacer: true,
      }),
    );
  }
  for (const x of map.single) {
    if (!off.has(x.kind) || used.has(refOf(x.c, x.r))) continue;
    const r = down(x.r);
    let c1 = x.c;
    // the label is on the left of the name
    for (let c = Math.max(1, x.c - 4); c < x.c; c++)
      if (has(r, c)) {
        c1 = c;
        break;
      }
    boxes.push(widen({ r1: r, r2: r, c1, c2: x.c, spacer: false }));
  }
  for (const [on, cell] of [
    [lyOff('ly'), map.ly],
    [lyOff('dy'), map.dy],
  ] as const)
    if (on && cell) boxes.push(widen({ r1: down(cell.r), r2: down(cell.r), c1: cell.c, c2: cell.c, spacer: false }));
  return boxes;
}

/** The areas that are alone in their rows: nothing in those rows outside the areas that leave, no merge that goes out. */
function aloneBoxes(boxes: Box[], merges: Rect[], has: (r: number, c: number) => boolean): Box[] {
  let alone = boxes.slice();
  let again = true;
  while (again) {
    again = false;
    for (const b of alone.slice()) {
      const inAny = (r: number, c: number) => alone.some((x) => r >= x.r1 && r <= x.r2 && c >= x.c1 && c <= x.c2);
      let ok = true;
      for (let r = b.r1; r <= b.r2 && ok; r++)
        for (let c = 1; c <= 40 && ok; c++) if (has(r, c) && !inAny(r, c)) ok = false;
      for (const m of merges)
        if (
          ok &&
          m.r2 >= b.r1 &&
          m.r1 <= b.r2 &&
          !alone.some((x) => m.r1 >= x.r1 && m.r2 <= x.r2 && m.c1 >= x.c1 && m.c2 <= x.c2)
        )
          ok = false;
      if (!ok) {
        alone = alone.filter((x) => x !== b);
        again = true;
      }
    }
  }
  return alone;
}

/**
 * Takes the switched-off services out of the filled form. `down(r)` = where a row of the template went (rows inserted
 * before); `trim` = rows (as they are now) of spare empty numbers that go too (main #432). Returns what changed, for
 * `afterDrop`.
 */
export async function dropHiddenBlocks(
  wb: Workbook,
  ws: Sheet,
  name: string,
  map: FrouraMap,
  seats: Map<string, Seat>,
  blocks: BlockDef[],
  down: (r: number) => number,
  trim: number[] = [],
): Promise<DropOut> {
  // keep: an inactive duty that stays on the form, unwritten (a deleted one, gone, has no keep)
  const hidden = blocks.filter((b) => b.hidden && !b.keep);
  // Λ/Υ and Δ/Υ inactive or deleted each on its own (a hidden post inside the Λ/Υ-Δ/Υ block), Michael 1/12
  const lyOff = (k: string) =>
    hidden.some((b) => b.posts.some((p) => p.k === k)) ||
    blocks.some((b) => b.kind === 'ly' && b.posts.some((p) => p.k === k && p.hidden));
  if (!hidden.length && !lyOff('ly') && !lyOff('dy') && !trim.length) return NONE;
  const merges = ws.merges();
  const vals = await wb.values(name, 600, 40);
  const has = (r: number, c: number) => String(vals[r - 1]?.[c - 1] ?? '').trim() !== '';
  const boxes = hiddenBoxes(map, seats, hidden, merges, down, has, lyOff);
  if (!boxes.length && !trim.length) return NONE;
  const alone = aloneBoxes(boxes, merges, has);
  const gone = new Set<number>();
  const blank = (r: number) =>
    r >= 1 &&
    !merges.some((m) => r >= m.r1 && r <= m.r2) &&
    Array.from({ length: 40 }, (_, i) => has(r, i + 1)).every((v) => !v);
  for (const b of alone) {
    for (let r = b.r1; r <= b.r2; r++) gone.add(r);
    // a table with a blank row above takes the blank rows below it too
    if (b.spacer && b.r1 > 1 && blank(b.r1 - 1))
      for (let r = b.r2 + 1; blank(r) && !alone.some((x) => x !== b && r >= x.r1 && r <= x.r2); r++) gone.add(r);
  }
  for (const r of trim) gone.add(r); // rows of spare empty numbers (frouraFollow.ts), as they are now
  const rows = [...gone].sort((a, b) => b - a);
  // the first delete fails before it changes anything (a sheet with an Excel table or a drawing): then the areas are emptied
  const done = rows.length > 0 && ws.deleteRow(rows[0], wb);
  if (done) for (const r of rows.slice(1)) ws.deleteRow(r, wb);
  const rest = done ? boxes.filter((b) => !alone.includes(b)) : boxes;
  // the areas that stay are above rows that were deleted: their rows move
  const up = (r: number) => r - (done ? rows.filter((x) => x < r).length : 0);
  for (const b of rest) ws.clearBox(b.c1, b.c2, up(b.r1), up(b.r2));
  return { rows: done ? rows : [], boxes: rest };
}

/** A cell `ref` from before the deletion → its ref after it, or null when the cell went away or was emptied. */
export const afterDrop = (ref: string, d: DropOut): string | null => {
  const { c, r } = splitRef(ref);
  if (d.rows.includes(r) || d.boxes.some((b) => r >= b.r1 && r <= b.r2 && c >= b.c1 && c <= b.c2)) return null;
  return colName(c) + (r - d.rows.filter((x) => x < r).length);
};
