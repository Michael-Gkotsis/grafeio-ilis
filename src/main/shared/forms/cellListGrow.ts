// Name lists that take new rows at the export (step 5 of the template map, `CellMap.grow`).
//
// Purpose: `growLists` = for every list of `grow` that does not fit on the day, the missing rows go into the workbook
//   in memory, directly below the row of its last person and like it: look, height, merges and its formulas written
//   one row lower (cellGrow.ts `growLines` with `down`). The formulas of the sheet that count up to the last row count
//   the new ones too, and a print area that ended there grows. What is lower on the sheet (signatures, another list)
//   moves down, and the cells of the map follow it. The new rows get the same list cells as the last row (the same
//   columns), for the next people.
// Does NOT: change the unit's file on the disk (never), write a name (cellFill.ts writes the cells after this), or grow
//   a list that is not in `grow`: that one stays as it is and the export says how many people did not fit
//   (`listsOver`).
// Owner layer: main (architecture), `shared/forms`.
// Why: «what happens when the people are more than the rows» is the user's choice for each list. Lists that end on the
//   same row of the same sheet (side by side) share the new rows.
// Covering test: test/cell-map-lists.test.ts, test/cell-map-outs.test.ts.
import type { AppState } from '../../../core/model/state';
import type { ISODate } from '../../../core/lib/dates';
import { listCells, type CellMap, type MapSlot } from '../../../core/excel-in/cellMap';
import { rcRef, refRC } from '../../../core/excel-in/cellMapShift';
import { listKey, listLabel, listRows } from '../../../core/excel-in/cellMapLists';
import type { Workbook } from '../excel/xlsx';
import { RowOpError } from './cellEdit';
import { growLines } from './cellGrow';

/** The most new rows one list takes; the people past them are not written and the export says so. */
export const MAX_LIST_GROW = 300;

type ListSlot = MapSlot & { t: 'list' };

/** One list that needs rows: where its last person is, how many rows it needs, and the cells of that last row. */
interface Job {
  id: string;
  sheet: string;
  row: number;
  extra: number;
  last: ListSlot[];
  maxI: number;
}

const quoted = (jobs: Job[]): string => jobs.map((job) => '«' + listLabel(job.id) + '»').join(', ');

/** The job of one list, a warning when its last person is not on one row, or null when it needs no rows. */
function jobOf(map: CellMap, id: string, rows: number, need: number): Job | string | null {
  const extra = need - rows;
  if (extra <= 0) return null;
  const mine = map.slots.filter((slot): slot is ListSlot => slot.t === 'list' && listKey(slot) === id);
  const maxI = Math.max(...mine.map((slot) => slot.i));
  const last = mine.filter((slot) => slot.i === maxI);
  const sheets = new Set(last.map((slot) => slot.sheet || map.sheet));
  const lines = new Set(last.map((slot) => refRC(slot.ref).r));
  if (sheets.size !== 1 || lines.size !== 1)
    return (
      'Η λίστα «' +
      listLabel(id) +
      '» δεν παίρνει νέες γραμμές: τα κελιά του τελευταίου ατόμου της δεν είναι σε μία γραμμή του φύλλου'
    );
  return { id, sheet: [...sheets][0], row: [...lines][0], extra: Math.min(extra, MAX_LIST_GROW), last, maxI };
}

/** What the user must know after a group of lists took `n` rows and `notes` formulas stayed as they were. */
function notesText(group: Job[], n: number, notes: number): string {
  return (
    (group.length === 1 ? 'Η λίστα ' + quoted(group) + ' πήρε' : 'Οι λίστες ' + quoted(group) + ' πήραν') +
    ' ' +
    (n === 1 ? '1 νέα γραμμή' : n + ' νέες γραμμές') +
    '. ' +
    (notes === 1 ? '1 τύπος του φύλλου διαβάζει' : notes + ' τύποι του φύλλου διαβάζουν') +
    ' την τελευταία γραμμή και έμειν' +
    (notes === 1 ? 'ε' : 'αν') +
    ' όπως ήταν: δες το αποτέλεσμα στο Excel'
  );
}

/** Puts the rows of one group (lists that end on the same row) into the sheet and gives the cells after it. */
async function growGroup(
  wb: Workbook,
  map: CellMap,
  slots: MapSlot[],
  group: Job[],
): Promise<{ slots: MapSlot[]; keep: string[] | undefined; warning: string | null }> {
  const { sheet, row } = group[0];
  const n = Math.max(...group.map((job) => job.extra));
  let notes = 0;
  try {
    const ws = await wb.sheet(sheet);
    // ordered: every new row goes below the one before it, so each is a copy of the row above
    for (const k of Array.from({ length: n }, (_, i) => i))
      notes += growLines(ws, wb, { t: 'row', r: row + k, n: 1 }, true).length;
  } catch (e) {
    throw new RowOpError(
      (group.length === 1 ? 'Η λίστα ' + quoted(group) + ' δεν πήρε' : 'Οι λίστες ' + quoted(group) + ' δεν πήραν') +
        ' νέες γραμμές κάτω από τη γραμμή ' +
        row +
        ': ' +
        (e instanceof Error ? e.message : String(e)),
    );
  }
  const moved = slots.map((slot) => {
    if ((slot.sheet || map.sheet) !== sheet) return slot;
    const at = refRC(slot.ref);
    return at.r > row ? { ...slot, ref: rcRef(at.r + n, at.c) } : slot;
  });
  // the cells the user said stay as they are follow the rows too, or the export would ask about them every day
  const keep = map.keep?.map((key) => {
    const bang = key.lastIndexOf('!');
    const keySheet = bang < 0 ? map.sheet : key.slice(0, bang);
    const ref = bang < 0 ? key : key.slice(bang + 1);
    const at = refRC(ref);
    if (keySheet !== sheet || at.r <= row) return key;
    return (bang < 0 ? '' : key.slice(0, bang + 1)) + rcRef(at.r + n, at.c);
  });
  const fresh = group.flatMap((job) =>
    Array.from({ length: job.extra }, (_, k) =>
      job.last.map((slot): MapSlot => ({ ...slot, ref: rcRef(row + k + 1, refRC(slot.ref).c), i: job.maxI + k + 1 })),
    ).flat(),
  );
  return { slots: [...moved, ...fresh], keep, warning: notes ? notesText(group, n, notes) : null };
}

/**
 * Gives the lists of `map.grow` the rows they lack on day `d`, in the workbook in memory.
 * @param need how many rows each list needs on the day (without it: as many as its people)
 * @returns the map with the cells of the new rows (and the cells that moved down), and what the user must know
 * @throws RowOpError when a list does not get its rows (the export stops and writes nothing)
 */
export async function growLists(
  wb: Workbook,
  s: AppState,
  d: ISODate,
  map: CellMap,
  need: (id: string) => number = (id) => listRows(s, d, id).length,
): Promise<{ map: CellMap; warnings: string[] }> {
  if (!map.grow?.length) return { map, warnings: [] };
  const rows = listCells(map.slots);
  const found = map.grow.flatMap((id) => {
    const have = rows.get(id);
    const job = have ? jobOf(map, id, have.size, need(id)) : null;
    return job ? [job] : [];
  });
  const jobs = found.filter((one): one is Job => typeof one !== 'string');
  const warnings = found.filter((one): one is string => typeof one === 'string');
  const groups = jobs.reduce(
    (byRow, job) => byRow.set(job.sheet + '\n' + job.row, [...(byRow.get(job.sheet + '\n' + job.row) || []), job]),
    new Map<string, Job[]>(),
  );
  let slots = map.slots;
  let keep = map.keep;
  // ordered: from the bottom up, so the rows that go in do not move the lists that wait
  for (const group of [...groups.values()].sort((a, b) => b[0].row - a[0].row)) {
    const done = await growGroup(wb, { ...map, keep }, slots, group);
    slots = done.slots;
    keep = done.keep;
    if (done.warning) warnings.push(done.warning);
  }
  return { map: keep ? { ...map, slots, keep } : { ...map, slots }, warnings };
}
