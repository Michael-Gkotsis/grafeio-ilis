// «Το αρχείο άλλαξε» (template map, steps 4a and 4b): where every cell of the old form is on the new one.
//
// Purpose: `movePlan` gives the place of every cell of the old form (after the changes of its map) on the changed file
//   (rows and columns by cellMapAlign.ts) and the changes of the map (`RowOp`) written again for the lines of the new
//   file. `dataCells` = the cells of the map in rows and columns of the FILE, for the comparison.
// Does NOT: move a map (`moveMap` in cellMapMove.ts does), read or write a file.
// Owner layer: core/excel-in (pure).
// Why: a change of the map counts the lines as they are after the changes before it, so the old and the new form are
//   walked together, one change at a time. A change that cannot be written again goes away with all that follow it: the
//   later ones count lines that do not exist. A new row or column of the ΗΚΑΙ (step 4b) is a copy directly next to its
//   own lines; it is written again only when those lines are still next to each other on the new file and every text of
//   it finds its cell. Rows and columns are walked the same way (`Dim`).
//   Ported from main (#596 and step 4b, src/shared/cellMapMove.ts).
// Covering test: test/cell-map-move.test.ts, test/cell-map-grow.test.ts.
import { copyAdds, type CellMap, type CopyOp, type GrowOp, type HideOp, type MapSlot, type RowOp } from './cellMap';
import { alignSheets, type MoveSheet, type RowCol } from './cellMapAlign';
import { rcRef, refRC } from './cellMapShift';

/** The parts of a map the comparison reads. */
export type MapCells = Pick<CellMap, 'slots' | 'ops'>;

/** Rows or columns. */
type Dim = 'r' | 'c';
/** A change as one list of lines sees it: lines go, or copies of lines go in after line `to`. */
type Lines = { t: 'del'; r: number; n: number } | CopyOp | HideOp;
/** An old identity → its identity on the new side. */
type Image = (id: number) => number | undefined;

const dimOf = (op: RowOp): Dim => (op.t === 'col' ? 'c' : 'r');
/** A new row (column) is a copy directly below (right of) its own lines. */
function linesOf(op: RowOp): Lines {
  if (op.t === 'col') return { t: 'copy', r: op.c, n: op.n, to: op.c + op.n - 1 };
  return op.t === 'row' ? { t: 'copy', r: op.r, n: op.n, to: op.r + op.n - 1 } : op;
}
const linesIn = (m: MapCells, dim: Dim): Lines[] => (m.ops || []).filter((op) => dimOf(op) === dim).map(linesOf);

// ---- lines with an identity: a positive number = a line of the file, a negative one = a line a change made
//      (the same number on the old and on the new side)
const idsTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

/** The line list after one change. `made` = the identities of the new lines. */
function afterOp(list: number[], op: Lines, made: number[]): number[] {
  if (op.t === 'hide') return list;
  return op.t === 'del'
    ? [...list.slice(0, op.r - 1), ...list.slice(op.r - 1 + op.n)]
    : [...list.slice(0, op.to), ...made, ...list.slice(op.to)];
}

const maxLine = (sheet: MoveSheet, dim: Dim): number =>
  [...Object.keys(sheet.texts), ...sheet.fx].reduce((max, ref) => Math.max(max, refRC(ref)[dim]), 0);
/** The cells of the map on its own sheet. */
export const plainSlots = (m: Pick<CellMap, 'slots'>): MapSlot[] => m.slots.filter((slot) => !slot.sheet);

/** How many lines of the old file count: the lines with text, a map cell or a change, and room for the new lines. */
function oldCount(old: MoveSheet, m: MapCells, dim: Dim): number {
  const ops = linesIn(m, dim);
  const last = Math.max(
    maxLine(old, dim),
    ...plainSlots(m).map((slot) => refRC(slot.ref)[dim]),
    ...ops.map((op) => op.r + op.n),
    ...ops.map((op) => (op.t === 'copy' ? op.to : 0)),
  );
  return last + ops.reduce((n, op) => n + (op.t === 'copy' ? copyAdds(op) : op.t === 'hide' ? 0 : op.n), 0) + 1;
}

/** A line list and the last negative identity given. */
interface OpStep {
  list: number[];
  next: number;
}
/** One change on a list: one new negative identity for every new line. `ids` = the lines the change takes. */
function stepOp(step: OpStep, op: Lines): OpStep & { made: number[]; ids: number[] } {
  const ids = step.list.slice(op.r - 1, op.r - 1 + op.n);
  // a copy with `times` makes `times` blocks of new lines
  const made = op.t === 'copy' ? Array.from({ length: copyAdds(op) }, (_, i) => step.next - 1 - i) : [];
  return { list: afterOp(step.list, op, made), next: step.next - made.length, made, ids };
}

/** The lines of the old form after all changes of the map (place → identity). */
function oldLines(old: MoveSheet, m: MapCells, dim: Dim): number[] {
  const start: OpStep = { list: idsTo(oldCount(old, m, dim)), next: 0 };
  return linesIn(m, dim).reduce((step: OpStep, op) => stepOp(step, op), start).list;
}

/**
 * The cells of the map in rows and columns of the FILE (before the changes): they are no fixed text; what they hold,
 * the app or the user wrote at the last use. A cell in a line a change made has no line in the file and is left out.
 */
export function dataCells(old: MoveSheet, m: MapCells): RowCol[] {
  const rows = oldLines(old, m, 'r');
  const cols = oldLines(old, m, 'c');
  return plainSlots(m).flatMap((slot): RowCol[] => {
    const at = refRC(slot.ref);
    const r = rows[at.r - 1];
    const c = cols[at.c - 1];
    return r > 0 && c > 0 ? [{ r, c }] : [];
  });
}

/** Where every cell of the old form goes, and the changes of the map for the new file. */
export interface MovePlan {
  /** The changes of the map, written for the lines of the new file. */
  ops: RowOp[];
  /** How many changes were not written again (their lines were not found, or are not next to each other any more). */
  opsLost: number;
  /** A cell of the old form (after its changes) → the cell of the new form (after its own); null = not found. */
  at: (ref: string) => string | null;
  /** Rows of the new form with text that are new or changed, ascending. */
  rows: number[];
  /** The same for columns (numbers from 1). */
  cols: number[];
}

/**
 * One change for the lines of the new file; null = its lines were not all found, or are not one after the other any
 * more.
 * @param ids the identities of the lines the change takes on the old side
 */
function opFor(op: Lines, ids: number[], oldList: number[], newList: number[], image: Image): Lines | null {
  const want = ids.map(image);
  if (!want.length || want.length !== op.n || want.some((id) => id == null)) return null;
  const first = newList.indexOf(want[0] as number);
  if (first < 0 || want.some((id, i) => newList[first + i] !== id)) return null;
  if (op.t === 'del') return { t: 'del', r: first + 1, n: op.n };
  // the rows of a service that stops stay the same rows; the service goes with them
  if (op.t === 'hide') return { ...op, r: first + 1 };
  const below = op.to > 0 ? oldList[op.to - 1] : undefined;
  const belowNew = below == null ? undefined : image(below);
  const to = op.to > 0 ? (belowNew == null ? 0 : newList.indexOf(belowNew) + 1) : 0;
  if (op.to > 0 && !to) return null;
  if (to >= first + 1 && to < first + op.n) return null;
  // `times` and `svc` go with the copy to the new file
  return { ...op, r: first + 1, to };
}

/** The lines of one direction on both sides while the changes are written again. */
interface Side {
  old: OpStep;
  newList: number[];
}
/** Both directions, the changes written so far, and whether the walk still writes. */
interface PlanStep {
  r: Side;
  c: Side;
  ops: RowOp[];
  /** False after the first change that was not written again: the later ones count lines that do not exist. */
  live: boolean;
}
const withSide = (step: PlanStep, dim: Dim, side: Side): PlanStep =>
  dim === 'r' ? { ...step, r: side } : { ...step, c: side };

/** A cell of the old form → its cell on the new form, at one point of the walk. */
function spotter(step: PlanStep, image: Record<Dim, Image>): (ref: string) => string | null {
  const where = (dim: Dim) => new Map(step[dim].newList.map((id, i): [number, number] => [id, i + 1]));
  const places = { r: where('r'), c: where('c') };
  const place = (dim: Dim, line: number): number => {
    const id = step[dim].old.list[line - 1];
    const newId = id == null ? undefined : image[dim](id);
    return (newId == null ? undefined : places[dim].get(newId)) || 0;
  };
  return (ref) => {
    const cell = refRC(ref);
    const r = place('r', cell.r);
    const c = place('c', cell.c);
    return r && c ? rcRef(r, c) : null;
  };
}

/** A new row or column on the new file; null = it is not directly next to its lines, or a text has no cell. */
function grownOp(op: GrowOp, made: Lines, spot: (ref: string) => string | null): GrowOp | null {
  if (made.t !== 'copy' || made.to !== made.r + made.n - 1) return null;
  const put = (op.put || []).map(([ref, text]): [string, string] | null => {
    const to = spot(ref);
    return to ? [to, text] : null;
  });
  if (put.some((one) => !one)) return null;
  const texts = put.length ? { put: put as [string, string][] } : {};
  return op.t === 'row' ? { t: 'row', r: made.r, n: made.n, ...texts } : { t: 'col', c: made.r, n: made.n, ...texts };
}

/** One change of the map on both sides. `on` = false when this change is not to be written again (`keep`). */
function planStep(step: PlanStep, op: RowOp, on: boolean, image: Record<Dim, Image>): PlanStep {
  const dim = dimOf(op);
  const side = step[dim];
  const lines = linesOf(op);
  const next = stepOp(side.old, lines);
  const made = step.live && on ? opFor(lines, next.ids, side.old.list, side.newList, image[dim]) : null;
  const old: OpStep = { list: next.list, next: next.next };
  const lost: PlanStep = { ...withSide(step, dim, { old, newList: side.newList }), live: false };
  if (!made) return lost;
  const done = withSide(step, dim, { old, newList: afterOp(side.newList, made, next.made) });
  if (op.t === 'del' || op.t === 'copy' || op.t === 'hide') return { ...done, ops: [...step.ops, made] };
  const grown = grownOp(op, made, spotter(done, image));
  return grown ? { ...done, ops: [...step.ops, grown] } : lost;
}

/**
 * @param old the sheet of the kept copy, as it is in the file (before the changes of the map)
 * @param now the sheet of the changed file
 * @param keep how many changes to write again at most (when the new file does not accept them, main asks for the plan
 *   again with 0)
 */
export function movePlan(old: MoveSheet, now: MoveSheet, m: MapCells, keep = Infinity): MovePlan {
  const aligned = alignSheets(old, now, dataCells(old, m));
  const ops = m.ops || [];
  const image: Record<Dim, Image> = {
    r: (id) => (id > 0 ? aligned.rowOf.get(id) : id),
    c: (id) => (id > 0 ? aligned.colOf.get(id) : id),
  };
  const sideOf = (dim: Dim, images: Map<number, number>): Side => ({
    old: { list: idsTo(oldCount(old, m, dim)), next: 0 },
    newList: idsTo(Math.max(maxLine(now, dim), ...images.values(), 0) + 1),
  });
  const start: PlanStep = { r: sideOf('r', aligned.rowOf), c: sideOf('c', aligned.colOf), ops: [], live: true };
  // every change counts the lines as they are after the changes before it, on both sides
  const end = ops.reduce((step: PlanStep, op, k) => planStep(step, op, k < keep, image), start);
  const place = (dim: Dim) => new Map(end[dim].newList.map((id, i): [number, number] => [id, i + 1]));
  const rowAt = place('r');
  const colAt = place('c');
  return {
    ops: end.ops,
    opsLost: ops.length - end.ops.length,
    at: spotter(end, image),
    rows: aligned.newRows.map((r) => rowAt.get(r)).filter((r): r is number => !!r),
    cols: aligned.newCols.map((c) => colAt.get(c)).filter((c): c is number => !!c),
  };
}
