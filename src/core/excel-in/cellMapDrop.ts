// Template map: the rows of a service that is deleted leave the maps of its set (PC.4b, mockup C9).
//
// Purpose: `svcRefOf` (a service as the maps see it: its `blk:` values and its seat keys), `dropServiceRows` (one stored
//   map without the rows the APP added for the service, and with the rows of the unit's file that hold its seat cells
//   hidden) and `dropPapers` (what happens on each map, for the question of the delete).
// Does NOT: ask the user, run a command, write a file, or touch the rows of any other service. The unit's file never changes.
// Owner layer: core/excel-in (pure).
// Why: Michael 15/12: «Διαγραφή της υπηρεσίας…» must say what happens on each paper. A `copy` change with `svc` (P-152, PC.4a)
//   is the app's own rows: when the service goes, the change goes and the cells below move up. The rows of the unit's file
//   are never deleted: they get a `hide` change (P-200), so an older version refuses the map (its reader does not know `hide`).
//   A copy that a later change depends on (a change on its rows) stays: its rows are hidden anyway on a day with no seats.
// Covering test: test/pc4b-delete.test.ts.
import type { StoredCellMap } from '../model/cellMapStore';
import type { BlockDef, Phase } from '../model/duty';
import { cellMapsOf } from './cellMap';
import { storedMap } from './cellMapCombo';
import { storedMulti } from './cellMapMulti';
import { copyInfo, refAfter, shiftSlots } from './cellMapShift';
import { copyAdds, MAX_OPS, MAX_OP_ROWS, type CopyOp, type MapSlot, type RowOp } from './cellMapTypes';

/** A service as the maps see it: `values` = its `SvcOpt.value` (the first one is the service itself), `keys` = its seats. */
export interface SvcRef {
  values: string[];
  keys: string[];
}

/** What the delete does to one map: rows the app added that leave, rows kept (hidden), rows of the file that get hidden. */
export interface DropResult {
  map: StoredCellMap;
  /** Rows of copies that left the map. */
  copied: number;
  /** Rows of copies that stay in the map (a later change needs them); the export hides them. */
  kept: number;
  /** Rows of the unit's file that now get a `hide` change, in runs. */
  hidden: { r: number; n: number }[];
}

/**
 * The service `id` as the maps see it.
 * @returns null when there is no such service, or it is a new version of another (the service goes on)
 */
export function svcRefOf(list: BlockDef[], id: string): SvcRef | null {
  const b = list.find((x) => x.id === id);
  if (!b || b.of) return null;
  const mine = list.filter((x) => x.id === id || x.of === id);
  return {
    values: mine.map((x) => 'blk:' + x.id),
    keys: mine.flatMap((x) => x.posts.map((p) => p.k)),
  };
}

const range = (op: { r: number; n: number }) => ({ from: op.r, to: op.r + op.n - 1 });
const meets = (a: { from: number; to: number }, b: { from: number; to: number }) => a.from <= b.to && b.from <= a.to;

/** The later changes after the rows `a`…`a+adds-1` of a copy went; null = one of them needs those rows. */
function remap(later: RowOp[], a: number, adds: number, values: Set<string>): RowOp[] | null {
  const gone = { from: a, to: a + adds - 1 };
  const at = (r: number): number => (r >= a + adds ? r - adds : r);
  const out: RowOp[] = [];
  for (const op of later) {
    if (op.t === 'col') {
      if (op.put?.length) return null;
      out.push(op);
    } else if (op.t === 'row') {
      if (op.put?.length || op.r + op.n - 1 >= a) return null;
      out.push(op);
    } else if (op.t === 'hide' && meets(range(op), gone) && values.has(op.svc)) {
      if (range(op).from < gone.from || range(op).to > gone.to) return null;
    } else if (meets(range(op), gone)) return null;
    else if (op.t === 'copy' && op.to >= a && op.to < a + adds - 1) return null;
    else if (op.t === 'copy')
      out.push({ ...op, r: at(op.r), to: op.to >= a + adds ? op.to - adds : op.to < a ? op.to : a - 1 });
    else out.push({ ...op, r: at(op.r) });
  }
  return out;
}

/** The refs of `keep` (`ref` or `sheet!ref`) after rows left; a cell of the gone rows leaves. */
const keepAfter = (keep: string[], gone: { t: 'del'; r: number; n: number }): string[] =>
  keep.flatMap((x) => (x.includes('!') ? [x] : refAfter(gone, x) ? [refAfter(gone, x) as string] : []));

/** The rows of the file with a seat cell of the service, as runs of at most `MAX_OP_ROWS` rows. */
function fileRuns(slots: MapSlot[], ref: SvcRef, already: Set<number>): { r: number; n: number }[] {
  const mine = new Set(ref.keys);
  const rowOf = (slot: MapSlot) => Number((/\d+$/.exec(slot.ref) || ['0'])[0]);
  const seats = slots.filter((slot) => !slot.sheet && slot.t === 'seat');
  const shared = new Set(seats.filter((slot) => slot.t === 'seat' && !mine.has(slot.k)).map(rowOf));
  const rows = [...new Set(seats.filter((slot) => slot.t === 'seat' && mine.has(slot.k)).map(rowOf))]
    .filter((row) => row > 0 && !shared.has(row) && !already.has(row))
    .sort((a, b) => a - b);
  return rows.reduce<{ r: number; n: number }[]>((runs, row) => {
    const last = runs[runs.length - 1];
    if (last && last.r + last.n === row && last.n < MAX_OP_ROWS) last.n += 1;
    else runs.push({ r: row, n: 1 });
    return runs;
  }, []);
}

/**
 * The stored map of a services form without the rows of a deleted service. The `copy` changes made for it (`svc`) are taken
 * out, with their cells; the other cells, the kept old texts and the headings follow their rows up. Rows of the unit's own
 * file that hold its seat cells (and no seat of another service) get a `hide` change. Cells of the file stay as they are.
 * @param map the stored map; one that this version cannot read is returned as it is
 * @returns the same `map` object when nothing changes
 */
export function dropServiceRows(map: StoredCellMap, ref: SvcRef): DropResult {
  const same: DropResult = { map, copied: 0, kept: 0, hidden: [] };
  const read = cellMapsOf({ cellMaps: [map] })[0];
  if (!read || read.kind !== 'services') return same;
  const values = new Set(ref.values);
  const own = (op: RowOp): op is CopyOp => op.t === 'copy' && !!op.svc && values.has(op.svc);
  let ops = read.ops || [];
  let slots = read.slots;
  let keep = read.keep;
  let heads = read.heads;
  let copied = 0;
  let kept = 0;
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = ops[i];
    if (!own(op)) continue;
    const adds = copyAdds(op);
    const later = remap(ops.slice(i + 1), op.to + 1, adds, values);
    if (!later) {
      kept += adds;
      continue;
    }
    const gone = { t: 'del' as const, r: op.to + 1, n: adds };
    ops = [...ops.slice(0, i), ...later];
    slots = shiftSlots(slots, gone);
    keep = keep && keepAfter(keep, gone);
    heads = heads?.flatMap((head) => {
      const at = refAfter(gone, head.ref);
      return at ? [{ ...head, ref: at }] : [];
    });
    copied += adds;
  }
  const already = new Set(
    [...copyInfo(ops)].filter(([, info]) => info.svc && values.has(info.svc)).map(([row]) => row),
  );
  const room = Math.max(0, MAX_OPS - ops.length);
  const hidden = fileRuns(slots, ref, already).slice(0, room);
  if (!copied && !hidden.length) return { ...same, kept };
  const next = {
    ...read,
    slots,
    ops: [...ops, ...hidden.map((run) => ({ t: 'hide' as const, r: run.r, n: run.n, svc: ref.values[0] }))],
    ...(keep ? { keep } : {}),
    ...(heads ? { heads } : {}),
  };
  if (!next.ops.length) delete (next as { ops?: RowOp[] }).ops;
  return { map: storedMulti(storedMap(next)) as unknown as StoredCellMap, copied, kept, hidden };
}

/** One papers line of the question: a stored DONE services map of the set and what the delete does to it. */
export interface DropPaper extends DropResult {
  id: string;
  name: string;
}

/**
 * The done services maps of `phase` that the delete of the service changes (or must say something about).
 * @param maps `settings.cellMaps`
 */
export function dropPapers(maps: StoredCellMap[] | undefined, phase: Phase, ref: SvcRef): DropPaper[] {
  return (Array.isArray(maps) ? maps : []).flatMap((map): DropPaper[] => {
    if (!map || map.kind !== 'services' || !map.done || map.phase !== phase) return [];
    const r = dropServiceRows(map, ref);
    return r.copied || r.kept || r.hidden.length ? [{ ...r, id: map.id, name: map.name }] : [];
  });
}
