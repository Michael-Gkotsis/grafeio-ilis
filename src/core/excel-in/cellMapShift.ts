// Template map: the cells of a draft follow the rows and columns of the form when the form changes.
//
// Purpose: A1 helpers (`refRC`, `rcRef`) and what one change of the form does to a cell (`rowAfter`, `colAfter`,
//   `refAfter`), to the cells of a draft (`shiftSlots`, `goneSlots`), its undo on the draft (`backOp`), the rows that are
//   copies (`copiedRows`), the rows a selection spans (`selRows`, `rowsText`) and the totals of the changes (`opsCount`,
//   `opsCols`).
// Does NOT: change a file (main/shared/forms/cellEdit.ts and cellGrow.ts do) or check a stored change (cellMap.ts does).
// Owner layer: core/excel-in (pure).
// Why: the cells of a map are the places AFTER the changes (steps 2c and 4b), so every change the user makes on the
//   screen must move the draft cells with their rows and columns. cellMapEdit.ts re-exports everything here, so the
//   users of the row helpers did not change.
// Covering test: test/cell-map-rows.test.ts, test/cell-map-grow.test.ts.
import { copyAdds, type HideOp, type MapSlot, type RowOp } from './cellMapTypes';

/** Row and column (both from 1) of an A1 reference; `{ r: 0, c: 0 }` for a text that is not one. */
export function refRC(ref: string): { r: number; c: number } {
  const m = /^([A-Z]+)(\d+)$/.exec(ref);
  if (!m) return { r: 0, c: 0 };
  const c = m[1].split('').reduce((sum, ch) => sum * 26 + ch.charCodeAt(0) - 64, 0);
  return { r: Number(m[2]), c };
}

/** The A1 reference of row `r` and column `c` (both from 1). */
export function rcRef(r: number, c: number): string {
  const letters = (n: number): string =>
    n > 0 ? letters(Math.floor((n - 1) / 26)) + String.fromCharCode(65 + ((n - 1) % 26)) : '';
  return letters(c) + r;
}

/**
 * One change as the cells of a draft see it. `delc` = columns that go: it is only the way back of a new column
 * (`backOp`); it is never stored and no file runs it.
 */
export type Shift = RowOp | { t: 'delc'; c: number; n: number };

/** Row `r` (from 1) after the change; null when the change deletes it. */
export function rowAfter(op: Shift, r: number): number | null {
  if (op.t === 'copy') return r > op.to ? r + copyAdds(op) : r;
  if (op.t === 'row') return r > op.r + op.n - 1 ? r + op.n : r;
  if (op.t !== 'del') return r;
  if (r < op.r) return r;
  return r < op.r + op.n ? null : r - op.n;
}

/** Column `c` (from 1) after the change; null when the change takes it away. */
export function colAfter(op: Shift, c: number): number | null {
  if (op.t === 'col') return c > op.c + op.n - 1 ? c + op.n : c;
  if (op.t !== 'delc' || c < op.c) return c;
  return c < op.c + op.n ? null : c - op.n;
}

/** A cell after the change; null when its row or its column went. */
export function refAfter(op: Shift, ref: string): string | null {
  const at = refRC(ref);
  const r = rowAfter(op, at.r);
  const c = colAfter(op, at.c);
  if (r == null || c == null) return null;
  return r === at.r && c === at.c ? ref : rcRef(r, c);
}

/**
 * The cells after a change: a cell on a deleted row goes, the other cells follow their row and column. Cells of another
 * sheet do not move. The new rows of a copy have no cells: the user says what goes there.
 */
export function shiftSlots(slots: MapSlot[], op: Shift): MapSlot[] {
  return slots.flatMap((slot): MapSlot[] => {
    if (slot.sheet) return [slot];
    const ref = refAfter(op, slot.ref);
    if (ref == null) return [];
    return [ref === slot.ref ? slot : { ...slot, ref }];
  });
}

/** The cells a change removes (kept so that the undo brings them back). */
export function goneSlots(slots: MapSlot[], op: Shift): MapSlot[] {
  return slots.filter((slot) => !slot.sheet && refAfter(op, slot.ref) == null);
}

/** The change that moves the cells back to the places they had before `op`. Only for `shiftSlots`: no file runs it. */
export function backOp(op: RowOp): Shift {
  if (op.t === 'copy') return { t: 'del', r: op.to + 1, n: copyAdds(op) };
  if (op.t === 'row') return { t: 'del', r: op.r + op.n, n: op.n };
  if (op.t === 'col') return { t: 'delc', c: op.c + op.n, n: op.n };
  // a hidden row does not move any cell
  if (op.t === 'hide') return op;
  return { t: 'copy', r: op.r, n: op.n, to: op.r - 1 };
}

/**
 * The rows of the form (as they are after all the changes) that are copies. Their texts are copied, so the list
 * detection proposes nothing there.
 */
export function copiedRows(ops: RowOp[]): Set<number> {
  const rows = ops.reduce<number[]>((sofar, op) => {
    const moved = sofar.map((r) => rowAfter(op, r)).filter((r): r is number => r != null);
    return op.t === 'copy' ? [...moved, ...Array.from({ length: copyAdds(op) }, (_, i) => op.to + 1 + i)] : moved;
  }, []);
  return new Set(rows);
}

/**
 * A row a `copy` change made: `src` = the row it was copied from and `block` = which copy of the rows it is (0 for the
 * first), both as they are after all the changes (`src` null = that row went); `svc` = the service of the change.
 */
export interface CopyRow {
  src: number | null;
  block: number;
  svc?: string;
  /** The change is a «new service» copy (`times` or `svc`): the texts it copied must be answered (cellMapOld.ts). */
  ask: boolean;
}

/**
 * The rows the copies made (as they are after all the changes), each with its source row, its block and its service.
 * @param ops the row changes of the map, in order
 * @returns row (from 1) → what is known of it; a row that a later change deleted is not in it
 */
export function copyInfo(ops: RowOp[]): Map<number, CopyRow> {
  const rows = ops.reduce<Map<number, CopyRow>>((sofar, op) => {
    const moved = new Map<number, CopyRow>();
    for (const [row, info] of sofar) {
      const at = rowAfter(op, row);
      if (at != null) moved.set(at, { ...info, src: info.src == null ? null : rowAfter(op, info.src) });
    }
    if (op.t === 'hide') {
      // the rows of a service that stops: hidden on its idle days, never asked about (P-200)
      for (let i = 0; i < op.n; i++)
        moved.set(op.r + i, { ...(moved.get(op.r + i) || { src: op.r + i, block: 0, ask: false }), svc: op.svc });
    }
    if (op.t !== 'copy') return moved;
    for (let i = 0; i < copyAdds(op); i++) {
      const block = Math.floor(i / op.n);
      moved.set(op.to + 1 + i, {
        src: rowAfter(op, op.r + (i % op.n)),
        block,
        ask: op.times != null || !!op.svc,
        ...(op.svc ? { svc: op.svc } : {}),
      });
    }
    return moved;
  }, new Map());
  return rows;
}

/**
 * Every row to hide on a day its service has no seats (`hide` changes and copies made for a service), as it is after all
 * the changes; rows next to each other with the same service are one change.
 */
export function hideOps(ops: RowOp[]): HideOp[] {
  const rows = [...copyInfo(ops)]
    .flatMap(([row, info]) => (info.svc ? [{ row, svc: info.svc }] : []))
    .sort((a, b) => a.row - b.row);
  return rows.reduce<HideOp[]>((list, { row, svc }) => {
    const last = list[list.length - 1];
    if (last && last.svc === svc && last.r + last.n === row) last.n += 1;
    else list.push({ t: 'hide', r: row, n: 1, svc });
    return list;
  }, []);
}

/** The rows the selected cells span, from the first to the last; null with no cell. */
export function selRows(refs: string[]): { r: number; n: number } | null {
  const rows = refs.map((ref) => refRC(ref).r).filter((r) => r > 0);
  if (!rows.length) return null;
  const r = Math.min(...rows);
  return { r, n: Math.max(...rows) - r + 1 };
}

/** «τη γραμμή 9» or «τις γραμμές 9–10»; `one` and `many` give another case of the Greek article. */
export function rowsText(rows: { r: number; n: number }, one = 'τη γραμμή ', many = 'τις γραμμές '): string {
  return rows.n === 1 ? one + rows.r : many + rows.r + '–' + (rows.r + rows.n - 1);
}

/** How many rows the changes deleted and how many they added, in total. */
export function opsCount(ops: RowOp[]): { del: number; add: number } {
  return {
    del: ops.reduce((sum, op) => sum + (op.t === 'del' ? op.n : 0), 0),
    add: ops.reduce((sum, op) => sum + (op.t === 'copy' ? copyAdds(op) : op.t === 'row' ? op.n : 0), 0),
  };
}

/** How many columns the changes added (ΗΚΑΙ, «Πρόσθεσε στο έντυπο»). */
export function opsCols(ops: RowOp[]): number {
  return ops.reduce((sum, op) => sum + (op.t === 'col' ? op.n : 0), 0);
}
