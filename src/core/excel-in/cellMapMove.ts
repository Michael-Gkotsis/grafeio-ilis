// «Το αρχείο άλλαξε» (template map, step 4a; Michael 4/12): the map of a form on the changed file of the unit.
//
// Purpose: the unit changed its form in Excel, so the file has another sha1 and no map. The app keeps a copy of the
//   file as it was when the map was saved (main/shared/forms/cellMapKeep.ts); here the copy is compared with the new file.
//   `priorMaps` = the finished maps of the same form (same file name) for another content of the file, latest first.
//   `sameForm` = the fixed texts, the formulas and the merges are the same in the same cells (only what the app writes
//     changed, for example yesterday's names): the map applies as it is.
//   `movePlan` = where every cell of the old form is on the new one (rows and columns by cellMapAlign.ts) and the row
//     changes of the map (`RowOp`) written again for the rows of the new file; a row change that cannot be written
//     again goes away with all that follow it.
//   `moveMap` = the map for the new file (never `done`: the user sees it and saves it) and what happened to every
//     cell: same place, other place, not found.
// Does NOT: write a file or save a map: the result is a draft for the screen «Χάρτης…».
// Owner layer: core/excel-in (pure).
// Why: what is not found with certainty is not carried; the screen asks again. An ΗΚΑΙ heading is carried only when the
//   new cell has the same text; a cell is never carried onto a formula or into a merge.
//   Ported from main (#596, src/shared/cellMapMove.ts).
// Covering test: test/cell-map-move.test.ts.
import type { Phase } from '../model/duty';
import { upperKey } from '../lib/text';
import { cellMapsOf, type CellMap, type MapHead, type MapSlot, type RowOp } from './cellMap';
import { LETTER, alignSheets, normText, type MoveSheet, type RowCol } from './cellMapAlign';
import { rcRef, refRC } from './cellMapEdit';
import { isLabel } from './cellMapHk';
import { hkDraftOf, hkSlots } from './cellMapHkDraft';

export type { MoveSheet } from './cellMapAlign';

/** The parts of a map the comparison reads. */
type MapCells = Pick<CellMap, 'slots' | 'ops'>;

const sameName = (a: string, b: string): boolean => upperKey(a) === upperKey(b);

/**
 * The finished maps of the same form for another content of the file, latest first.
 * @param name the file name of the form without its extension (compared with no case and no accents)
 * @param hash sha1 of the file as it is now: its own map is not a prior map
 * @param phase the services form (each phase has its own map); not used for the ΗΚΑΙ
 */
export function priorMaps(
  settings: { cellMaps?: unknown } | undefined,
  kind: CellMap['kind'],
  name: string,
  hash: string,
  phase?: Phase,
): CellMap[] {
  return cellMapsOf(settings)
    .filter(
      (m) =>
        m.done &&
        m.kind === kind &&
        m.hash !== hash &&
        sameName(m.name, name) &&
        (kind !== 'services' || m.phase === phase),
    )
    .reverse();
}

// ---- rows with an identity: a positive number = a row of the file, a negative one = a row a row change copied
//      (the same number on the old and on the new side)
const idsTo = (n: number): number[] => Array.from({ length: n }, (_, i) => i + 1);

/** The row list after one row change. `made` = the identities of the copied rows. */
function afterOp(list: number[], op: RowOp, made: number[]): number[] {
  return op.t === 'del'
    ? [...list.slice(0, op.r - 1), ...list.slice(op.r - 1 + op.n)]
    : [...list.slice(0, op.to), ...made, ...list.slice(op.to)];
}

const maxRow = (sheet: MoveSheet): number =>
  [...Object.keys(sheet.texts), ...sheet.fx].reduce((max, ref) => Math.max(max, refRC(ref).r), 0);
const plainSlots = (m: Pick<CellMap, 'slots'>): MapSlot[] => m.slots.filter((slot) => !slot.sheet);

/** How many rows of the old file count: the rows with text, a map cell or a row change, and room for the copies. */
function oldCount(old: MoveSheet, m: MapCells): number {
  const ops = m.ops || [];
  const last = Math.max(
    maxRow(old),
    ...plainSlots(m).map((slot) => refRC(slot.ref).r),
    ...ops.map((op) => op.r + op.n),
    ...ops.map((op) => (op.t === 'copy' ? op.to : 0)),
  );
  return last + ops.reduce((n, op) => n + op.n, 0) + 1;
}

/** The identities a row change makes: one new negative number for every copied row. */
interface OpStep {
  list: number[];
  /** The last negative identity given. */
  next: number;
}
function stepOp(step: OpStep, op: RowOp): OpStep & { made: number[]; ids: number[] } {
  const ids = step.list.slice(op.r - 1, op.r - 1 + op.n);
  const made = op.t === 'copy' ? ids.map((_, i) => step.next - 1 - i) : [];
  return { list: afterOp(step.list, op, made), next: step.next - made.length, made, ids };
}

/** The rows of the old form after all row changes of the map (place → identity). */
function oldRows(old: MoveSheet, m: MapCells): number[] {
  return (m.ops || []).reduce((step: OpStep, op) => stepOp(step, op), { list: idsTo(oldCount(old, m)), next: 0 }).list;
}

/**
 * The cells of the map in rows of the FILE (before the row changes): they are no fixed text; what they hold, the app
 * or the user wrote at the last use. A cell in a copied row has no row in the file and is left out.
 */
function dataCells(old: MoveSheet, m: MapCells): RowCol[] {
  const rows = oldRows(old, m);
  return plainSlots(m).flatMap((slot): RowCol[] => {
    const at = refRC(slot.ref);
    const id = rows[at.r - 1];
    return id > 0 ? [{ r: id, c: at.c }] : [];
  });
}

/**
 * The same form: every text with a letter (outside the cells of the map), every formula and every merge is in the same
 * cell. Then the map of the earlier file applies to the new file as it is.
 */
export function sameForm(old: MoveSheet, now: MoveSheet, m: MapCells): boolean {
  const skip = new Set(dataCells(old, m).map((cell) => rcRef(cell.r, cell.c)));
  const key = (sheet: MoveSheet): string => {
    const fx = new Set(sheet.fx);
    const labels = Object.entries(sheet.texts)
      .filter(([ref, text]) => !skip.has(ref) && !fx.has(ref) && LETTER.test(text))
      .map(([ref, text]) => ref + '=' + normText(text))
      .sort();
    return JSON.stringify([labels, [...sheet.fx].sort(), [...(sheet.kids || [])].sort()]);
  };
  return key(old) === key(now);
}

/** Where every cell of the old form goes, and the row changes for the new file. */
export interface MovePlan {
  /** The row changes of the map, written for the rows of the new file. */
  ops: RowOp[];
  /** How many row changes were not written again (their rows were not found). */
  opsLost: number;
  /** A cell of the old form (after its row changes) → the cell of the new form (after its own); null = not found. */
  at: (ref: string) => string | null;
  /** Rows of the new form with text that are new or changed, ascending. */
  rows: number[];
  /** The same for columns (numbers from 1). */
  cols: number[];
}

/**
 * One row change for the rows of the new file; null = its rows were not all found, or are not one below the other any
 * more.
 * @param ids the identities of the rows the change takes on the old side
 * @param image an old identity → its identity on the new side
 */
function opFor(
  op: RowOp,
  ids: number[],
  oldList: number[],
  newList: number[],
  image: (id: number) => number | undefined,
): RowOp | null {
  const want = ids.map(image);
  if (!want.length || want.length !== op.n || want.some((id) => id == null)) return null;
  const first = newList.indexOf(want[0] as number);
  if (first < 0 || want.some((id, i) => newList[first + i] !== id)) return null;
  if (op.t === 'del') return { t: 'del', r: first + 1, n: op.n };
  const below = op.to > 0 ? oldList[op.to - 1] : undefined;
  const belowNew = below == null ? undefined : image(below);
  const to = op.to > 0 ? (belowNew == null ? 0 : newList.indexOf(belowNew) + 1) : 0;
  if (op.to > 0 && !to) return null;
  return to < first + 1 || to >= first + op.n ? { t: 'copy', r: first + 1, n: op.n, to } : null;
}

/** The two row lists while the row changes are written again, one by one. */
interface PlanStep {
  old: OpStep;
  newList: number[];
  ops: RowOp[];
  /** False after the first row change that was not written again: the later ones count rows that do not exist. */
  live: boolean;
}

/**
 * @param old the sheet of the kept copy, as it is in the file (before the row changes of the map)
 * @param now the sheet of the changed file
 * @param keep how many row changes to write again at most (when the new file does not accept them, main asks for the
 *   plan again with 0)
 */
export function movePlan(old: MoveSheet, now: MoveSheet, m: MapCells, keep = Infinity): MovePlan {
  const aligned = alignSheets(old, now, dataCells(old, m));
  const ops = m.ops || [];
  const image = (id: number): number | undefined => (id > 0 ? aligned.rowOf.get(id) : id);
  const start: PlanStep = {
    old: { list: idsTo(oldCount(old, m)), next: 0 },
    newList: idsTo(Math.max(maxRow(now), ...aligned.rowOf.values(), 0) + 1),
    ops: [],
    live: true,
  };
  // every change counts the rows as they are after the changes before it, on both sides
  const end = ops.reduce((step: PlanStep, op, k): PlanStep => {
    const next = stepOp(step.old, op);
    const made = step.live && k < keep ? opFor(op, next.ids, step.old.list, step.newList, image) : null;
    return {
      old: { list: next.list, next: next.next },
      newList: made ? afterOp(step.newList, made, next.made) : step.newList,
      ops: made ? [...step.ops, made] : step.ops,
      live: !!made,
    };
  }, start);
  const where = new Map(end.newList.map((id, i): [number, number] => [id, i + 1]));
  const at = (ref: string): string | null => {
    const cell = refRC(ref);
    const id = end.old.list[cell.r - 1];
    const newId = id == null ? undefined : image(id);
    const r = newId == null ? undefined : where.get(newId);
    const c = aligned.colOf.get(cell.c);
    return r && c ? rcRef(r, c) : null;
  };
  const rows = aligned.newRows.map((r) => where.get(r)).filter((r): r is number => !!r);
  return { ops: end.ops, opsLost: ops.length - end.ops.length, at, rows, cols: aligned.newCols };
}

/** The map for the new file and what happened to every cell of the old map. */
export interface MoveRes {
  /** Always `done: false`. */
  map: CellMap;
  /** Cells in the same place. */
  same: number;
  /** Cells found in another place (the new place). */
  moved: string[];
  /** Cells not found (the old place). */
  lost: { ref: string; slot: MapSlot }[];
  /** ΗΚΑΙ: the texts of the headings not found. */
  heads: string[];
}

const ruleOf = (slot: MapSlot): string => JSON.stringify({ ...slot, ref: '', sheet: '' });
const sameRule = (a: MapSlot, b: MapSlot): boolean =>
  a.t === 'count' && b.t === 'count'
    ? JSON.stringify([a.row, a.col]) === JSON.stringify([b.row, b.col])
    : ruleOf(a) === ruleOf(b);

/** The cells and headings of a moved map, before the count of what happened. */
interface Carried {
  slots: MapSlot[];
  heads: MapHead[];
  headsLost: string[];
}

/** ΗΚΑΙ: a heading goes only onto the same text; the count cells come again from the headings that were found. */
function carryHk(
  m: CellMap,
  plan: MovePlan,
  old: MoveSheet,
  now: MoveSheet,
  go: (ref: string) => string | null,
): Carried {
  const draft = hkDraftOf(m, old);
  const tried = draft.heads.map((head) => {
    const to = plan.at(head.ref);
    const was = normText(old.texts[head.ref]);
    return to && was && normText(now.texts[to]) === was
      ? { head: { ...head, ref: to } }
      : { lost: old.texts[head.ref] || head.ref };
  });
  const heads = tried.flatMap((x) => (x.head ? [x.head] : []));
  const own = draft.own.flatMap((slot): MapSlot[] => {
    const to = go(slot.ref);
    // a count cell said one by one is not carried onto a label
    return to && !(slot.t === 'count' && isLabel(now.texts[to])) ? [{ ...slot, ref: to }] : [];
  });
  const off = draft.off.flatMap((ref) => plan.at(ref) || []);
  return {
    slots: hkSlots({ heads, own, off, skip: draft.skip, zero: draft.zero }, now),
    heads,
    headsLost: tried.flatMap((x) => (x.lost ? [x.lost] : [])),
  };
}

/**
 * The map on the new file.
 * @param old the old sheet as it is in the kept copy (before the row changes)
 * @param now the new sheet AFTER the row changes of the plan (`plan.ops`)
 * @param hash sha1 of the new file
 */
export function moveMap(m: CellMap, plan: MovePlan, old: MoveSheet, now: MoveSheet, hash: string): MoveRes {
  // a cell with a formula or inside a merge is never written
  const closed = new Set([...now.fx, ...(now.kids || [])]);
  const go = (ref: string): string | null => {
    const to = plan.at(ref);
    return to && !closed.has(to) ? to : null;
  };
  const other = m.slots.filter((slot) => slot.sheet);
  const carried: Carried =
    m.kind === 'hkai'
      ? carryHk(m, plan, old, now, go)
      : {
          slots: plainSlots(m).flatMap((slot): MapSlot[] => {
            const to = go(slot.ref);
            return to ? [{ ...slot, ref: to }] : [];
          }),
          heads: m.heads || [],
          headsLost: [],
        };
  const byRef = new Map(carried.slots.map((slot): [string, MapSlot] => [slot.ref, slot]));
  const fate = plainSlots(m).map((slot) => {
    const to = plan.at(slot.ref);
    const landed = to ? byRef.get(to) : undefined;
    return { slot, to: to && landed && sameRule(slot, landed) ? to : null };
  });
  const map: CellMap = {
    id: m.id,
    kind: m.kind,
    ...(m.phase ? { phase: m.phase } : {}),
    name: m.name,
    sheet: m.sheet,
    hash,
    done: false,
    slots: [...carried.slots, ...other],
    ...(m.skip?.length ? { skip: m.skip } : {}),
    ...(plan.ops.length ? { ops: plan.ops } : {}),
    ...(carried.heads.length ? { heads: carried.heads } : {}),
  };
  return {
    map,
    same: fate.filter((x) => x.to === x.slot.ref).length + other.length,
    moved: fate.flatMap((x) => (x.to && x.to !== x.slot.ref ? [x.to] : [])),
    lost: fate.flatMap((x) => (x.to ? [] : [{ ref: x.slot.ref, slot: x.slot }])),
    heads: carried.headsLost,
  };
}
