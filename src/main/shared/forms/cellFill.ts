// The fill of a form of another unit from its template map («Χάρτης προτύπου»).
//
// Purpose: `fillByMap` writes the values of the day into the cells of the saved map of this file, and nothing else;
//   `tplHash` is the key that ties a map to its file.
// Does NOT: read the words of the form, find tables, add or remove rows, or write a cell the map does not name. With no
//   map for the file it returns null and the caller goes on as before.
// Owner layer: main (architecture), `shared/forms`.
// Why: the old paths guessed the cells on every export and a wrong guess damaged the unit's form. Every write goes
//   through `safeWrite`: a cell with a formula, or inside a merged cell, stays as it is and the export says so.
// Covering test: test/cell-map.test.ts (13 layouts the app has never seen).
import crypto from 'crypto';
import type { AppState } from '../../../core/model/state';
import type { Phase } from '../../../core/model/duty';
import type { ISODate } from '../../../core/lib/dates';
import { postsOf } from '../../../core/duty/posts';
import {
  cellMapFor,
  cellMapsOf,
  listsOver,
  mapValues,
  seatsWithoutCell,
  type CellMap,
} from '../../../core/excel-in/cellMap';
import { Workbook, colNum } from '../excel/xlsx';
import { safeWrite, type PlannedWrite } from '../../safeWrite';

/** The key of a template file in a map: sha1 of its bytes, hex. A changed file has another key. */
export const tplHash = (tpl: Buffer): string => crypto.createHash('sha1').update(tpl).digest('hex');

/** Why the safe writer refused a cell, as the user reads it. */
const WHY: Record<string, string> = {
  formula: 'έχει τύπο',
  label: 'έχει κείμενο του εντύπου',
  'merge-child': 'είναι μέσα σε ενωμένο κελί',
  outside: 'είναι έξω από το φύλλο',
  'no-sheet': 'λείπει το φύλλο',
  'bad-value': 'δεν είναι έγκυρη τιμή',
  conflict: 'το ζητούν δύο εγγραφές',
};

/** The filled file, a stop with its Greek message (nothing was written), or null when the file has no map. */
export type MapFill = { data: Buffer; warnings: string[]; sheet: string } | { stop: string } | null;

/** The seats of the day that have a person but no cell in the map, as warnings. */
function seatWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  const posts = postsOf(s.settings);
  return seatsWithoutCell(
    s,
    d,
    map,
    posts.map((post) => post.k),
  ).map((k) => {
    const label = posts.find((post) => post.k === k)?.label || k;
    return 'Η θέση «' + label + '» δεν έχει κελί στο πρότυπο: το άτομό της δεν γράφτηκε';
  });
}

/**
 * Fills `tpl` for day `d` from the map saved for this file.
 * @param s the state the form shows (for services: already the state of the day, `stateOn`)
 * @param phase only for `services`: a map belongs to one phase
 * @returns null when no map is saved for this file; `{ stop }` when its map is not complete
 */
export async function fillByMap(
  tpl: Buffer,
  s: AppState,
  d: ISODate,
  kind: CellMap['kind'],
  phase?: Phase,
): Promise<MapFill> {
  // no map at all (every user today): the file is not hashed
  if (!cellMapsOf(s.settings).length) return null;
  const map = cellMapFor(s.settings, kind, tplHash(tpl), phase);
  if (!map) return null;
  if (!map.done)
    return {
      stop:
        'Το πρότυπο «' +
        (map.name || map.sheet) +
        '» δεν είναι έτοιμο: μένουν κελιά χωρίς απάντηση. Η εφαρμογή δεν έγραψε τίποτα. Τελείωσέ το στις Ρυθμίσεις › Αρχεία Excel.',
    };
  const wb = await Workbook.open(tpl);
  const plan: PlannedWrite[] = mapValues(s, d, map).map((cell) => {
    const [, col, row] = /^([A-Z]+)(\d+)$/.exec(cell.ref)!;
    return { sheet: cell.sheet, r: Number(row) - 1, c: colNum(col) - 1, value: cell.value };
  });
  // every map cell is a data cell: the name of yesterday is replaced; formulas and merged cells are still refused
  const boxes = plan.map((w) => ({ sheet: w.sheet, r1: w.r, c1: w.c, r2: w.r, c2: w.c }));
  const report = await safeWrite(wb, plan, { dataBoxes: boxes });
  const refused = report.refused.map(
    (x) =>
      'Το κελί ' +
      x.ref +
      (x.sheet !== map.sheet ? ' («' + x.sheet + '»)' : '') +
      ' δεν γράφτηκε: ' +
      (WHY[x.reason] || x.detail),
  );
  const over = listsOver(s, d, map).map(
    (list) =>
      'Η λίστα «' +
      list.label +
      '» έχει ' +
      list.people +
      ' άτομα και ' +
      list.cells +
      ' κελιά στο πρότυπο: ' +
      (list.people - list.cells) +
      ' δεν γράφτηκαν',
  );
  const warnings = [...refused, ...(kind === 'services' ? seatWarnings(s, d, map) : []), ...over];
  return { data: await wb.save({ lowerOrd: true }), warnings, sheet: map.sheet };
}
