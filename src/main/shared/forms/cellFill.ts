// The fill of a form of another unit from its template map («Χάρτης προτύπου»).
//
// Purpose: `fillByMap` writes the values of the day into the cells of the saved map of this file, and nothing else;
//   `fillWithMap` does the same with a given map (the trial of the screen «Χάρτης…» uses it with the draft); `tplHash` is the
//   key that ties a map to its file. Three kinds of map: a services form, the ΗΚΑΙ, and the Εξοδούχοι file of the unit
//   (kind `outs`: lists and texts). Lists that take new rows (`grow`) get them after the row changes (cellListGrow.ts);
//   the cells of the back page of the ΗΚΑΙ get their values from cellBack.ts and are written with the other cells. The
//   texts of another day that the map does not write (names, dates, numbers: cellMapOld.ts) are one warning of the export.
// Does NOT: read the words of the form, find tables, or write a cell the map does not name. Rows change only when the map
//   holds row changes of the user (cellEdit.ts does them first, on the copy). With no map for the file it returns null
//   and the caller goes on as before.
// Owner layer: main (architecture), `shared/forms`.
// Why: the old paths guessed the cells on every export and a wrong guess damaged the unit's form. Every write goes
//   through `safeWrite`: a cell with a formula, or inside a merged cell, stays as it is and the export says so.
// Covering test: test/cell-map.test.ts (13 layouts the app has never seen), test/cell-map-screen.test.ts (the trial),
//   test/cell-map-rows.test.ts (a map with row changes), test/cell-map-hk.test.ts (an ΗΚΑΙ map: the people no cell counts),
//   test/cell-map-lists.test.ts, test/cell-map-outs.test.ts, test/cell-map-back.test.ts (step 5).
import crypto from 'crypto';
import type { AppState } from '../../../core/model/state';
import type { Phase } from '../../../core/model/duty';
import type { ISODate } from '../../../core/lib/dates';
import { mapCheck, mapServices } from '../../../core/excel-in/cellMapEdit';
import { hkCover, hkUnshown } from '../../../core/excel-in/cellMapHk';
import {
  cellMapFor,
  cellMapsOf,
  listsOver,
  mapValues,
  type CellMap,
  type SlotValue,
} from '../../../core/excel-in/cellMap';
import { listRows } from '../../../core/excel-in/cellMapLists';
import { isBedSource } from '../../../core/excel-in/cellMapBeds';
import { skippedOnDay, skipWarning, unplacedWarning } from '../../../core/excel-in/cellMapSkip';
import { Workbook, colNum } from '../excel/xlsx';
import { safeWrite, type PlannedWrite } from '../../safeWrite';
import { backWrites } from './cellBack';
import { applyRowOps, RowOpError } from './cellEdit';
import { growLists } from './cellListGrow';
import { hideIdleRows } from './cellCopyHide';
import { oldCellsOf } from './cellOldRead';
import { oldWarning } from '../../../core/excel-in/cellMapOld';
import { dnWarnings } from '../../../core/excel-in/cellMapDn';
import { goneWarnings } from '../../../core/excel-in/cellMapGone';
import { seenWarnings } from '../../../core/excel-in/cellMapSeen';
import { goneFieldWarnings } from '../../../core/excel-in/cellMapOwn';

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

/** A file filled with one map: the bytes, the warnings of the day, and what the safe writer did with the map cells. */
export interface MapFilled {
  data: Buffer;
  warnings: string[];
  sheet: string;
  /** How many cells were written. */
  written: number;
  /** The map cells the safe writer refused, with the reason as the user reads it. */
  refused: { ref: string; why: string }[];
}

/** The names of the day that have no cell in the map: ONE warning with the names, so the preview can offer the map (P-199). */
function seatWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  const text = unplacedWarning(s, d, map);
  return text ? [text] : [];
}

/** The seats the user said are not on this form that have a person on the day: at most one warning (P-151). */
function skipWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  const text = skipWarning(skippedOnDay(s, d, map));
  return text ? [text] : [];
}

/** Up to 5 names, then «και N ακόμα»: the warning says WHO is missing, not only how many (P-128). */
const namesText = (names: string[]): string =>
  names.length <= 5 ? names.join(', ') : names.slice(0, 5).join(', ') + ' και ' + (names.length - 5) + ' ακόμα';

/** The state lists with more people than cells, as warnings. */
function listWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  return listsOver(s, d, map).map(
    (list) =>
      'Η λίστα «' +
      list.label +
      '» έχει ' +
      list.people +
      (isBedSource(list.state) ? ' κρεβάτια και ' : ' άτομα και ') +
      list.cells +
      ' κελιά στο πρότυπο: ' +
      (list.people - list.cells) +
      ' δεν γράφτηκαν: ' +
      namesText(list.left),
  );
}

const people = (n: number) => (n === 1 ? '1 άτομο' : n + ' άτομα');

/**
 * The people of the day an ΗΚΑΙ map does not count, as warnings: a row with no cell, a state with no cell in their row.
 * @decision said always, also for a row or state the user answered «not on this form»: the sums of the form are wrong
 *   on that day and the user must know it.
 */
function hkWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  const lost = hkUnshown(s, d, map);
  return [
    ...lost.rows.map(
      (x) =>
        'Το πρότυπο δεν έχει κελί για τη γραμμή «' +
        x.label +
        '»: ' +
        people(x.n) +
        (x.n === 1 ? ' δεν μετρήθηκε' : ' δεν μετρήθηκαν'),
    ),
    ...lost.states.map(
      (x) =>
        'Το πρότυπο δεν έχει κελί για «' +
        x.label +
        '» στη γραμμή τους: ' +
        people(x.n) +
        (x.n === 1 ? ' δεν φαίνεται' : ' δεν φαίνονται') +
        ' σε αυτή την κατάσταση',
    ),
  ];
}

/** An Εξοδούχοι map with no list of Εξοδούχοι: how many people of the day were not written. */
function outsWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  if (map.kind !== 'outs' || map.slots.some((slot) => slot.t === 'list' && slot.state === 'out:OUT')) return [];
  const n = listRows(s, d, 'out:OUT').length;
  if (!n) return [];
  return [
    'Ο χάρτης δεν έχει λίστα εξοδούχων: ' + (n === 1 ? '1 εξοδούχος δεν γράφτηκε' : n + ' εξοδούχοι δεν γράφτηκαν'),
  ];
}

/** The lines of the day about people the map does not show: seats (services), counts (ΗΚΑΙ), nothing for Εξοδούχοι. */
function kindWarnings(s: AppState, d: ISODate, map: CellMap): string[] {
  if (map.kind === 'services') return [...seatWarnings(s, d, map), ...skipWarnings(s, d, map)];
  return map.kind === 'hkai' ? hkWarnings(s, d, map) : [];
}

/**
 * Bold letters for the written cells of a combination with `bold` (PG.2): only the font changes, every other property of the
 * cell (size, name, colour, border, fill, alignment) stays as the unit's form has it. A cell the safe writer refused stays as it is.
 */
async function boldCells(wb: Workbook, values: SlotValue[], written: { sheet: string; ref: string }[]): Promise<void> {
  const done = new Set(written.map((w) => w.sheet + '!' + w.ref));
  for (const cell of values) {
    if (!cell.bold || !done.has(cell.sheet + '!' + cell.ref)) continue;
    const ws = await wb.sheet(cell.sheet);
    ws.setStyle(cell.ref, await wb.like(ws.style(cell.ref), { b: true }));
  }
}

/**
 * Fills `tpl` for day `d` with the map `map`: the export and the trial of the screen «Χάρτης…» write with this one code.
 * @param s the state the form shows (for services: already the state of the day, `stateOn`)
 * @returns the filled bytes with the warnings; a refused cell is a warning and is listed in `refused`
 * @throws RowOpError when a row change of the map cannot be done; nothing is written then
 */
export async function fillWithMap(tpl: Buffer, s: AppState, d: ISODate, saved: CellMap): Promise<MapFilled> {
  const wb = await Workbook.open(tpl);
  // the unit's exit form keeps the letter size of its form: a long name wraps and the row grows, it never shrinks (P-085 a)
  wb.keepSize = saved.kind === 'outs';
  // the rows change first: the cells of the map are the places after the changes
  await applyRowOps(wb, saved.sheet, saved.ops);
  // the rows made for a service that does not run on the day are hidden, not deleted: the map cells keep their places
  await hideIdleRows(wb, s, saved);
  // then the lists that take new rows: `map` has the cells of the new rows too
  const grown = await growLists(wb, s, d, saved);
  const map = grown.map;
  // the texts of another day the map does not write: read before the map cells are written
  const old = await oldCellsOf(wb, s, map);
  const back = await backWrites(wb, s, d, map);
  const slotValues = mapValues(s, d, map);
  const values: PlannedWrite[] = slotValues.map((cell) => {
    const [, col, row] = /^([A-Z]+)(\d+)$/.exec(cell.ref)!;
    return { sheet: cell.sheet, r: Number(row) - 1, c: colNum(col) - 1, value: cell.value };
  });
  const plan = [...values, ...back.plan];
  // every map cell is a data cell: the name of yesterday is replaced; formulas and merged cells are still refused
  const boxes = plan.map((w) => ({ sheet: w.sheet, r1: w.r, c1: w.c, r2: w.r, c2: w.c }));
  const report = await safeWrite(wb, plan, { dataBoxes: boxes });
  await back.finish(report.written);
  await boldCells(wb, slotValues, report.written);
  const refused = report.refused.map((x) => ({ ref: x.ref, why: WHY[x.reason] || x.detail }));
  const refusedText = report.refused.map(
    (x) =>
      'Το κελί ' +
      x.ref +
      (x.sheet !== map.sheet ? ' («' + x.sheet + '»)' : '') +
      ' δεν γράφτηκε: ' +
      (WHY[x.reason] || x.detail),
  );
  const warnings = [
    ...refusedText,
    ...kindWarnings(s, d, map),
    ...(old.length ? [oldWarning(old)] : []),
    ...goneWarnings(s, map),
    ...goneFieldWarnings(s, map),
    ...outsWarnings(s, d, map),
    ...back.warnings,
    ...grown.warnings,
    ...listWarnings(s, d, map),
    ...dnWarnings(s, d, map),
    ...seenWarnings(map, s.settings),
  ];
  return {
    data: await wb.save({ lowerOrd: true }),
    warnings,
    sheet: map.sheet,
    written: report.written.length,
    refused,
  };
}

const NOT_PRESSED = 'δεν έχεις πατήσει «Αποθήκευση και χρήση» στον χάρτη του';
const firstFour = (labels: string[]) => ' (' + labels.slice(0, 4).join(', ') + (labels.length > 4 ? '…' : '') + ')';

/** Why an ΗΚΑΙ map is not ready: the rows and states with no cell, else the user did not press «Αποθήκευση και χρήση». */
function hkNotDone(s: AppState, map: CellMap): string {
  const cover = hkCover(s.settings, map.slots, map.skip || []);
  const left = [...cover.rows, ...cover.cols].map((x) => x.label);
  if (!left.length) return NOT_PRESSED;
  const count =
    left.length === 1
      ? 'μένει 1 γραμμή ή κατάσταση χωρίς κελί'
      : 'μένουν ' + left.length + ' γραμμές ή καταστάσεις χωρίς κελί';
  return count + firstFour(left);
}

/**
 * Why a map is not ready, for the message of the export: the services with seats that have no cell (ΗΚΑΙ: the rows and
 * states with no cell), else the user did not press «Αποθήκευση και χρήση».
 */
function notDone(s: AppState, map: CellMap): string {
  if (map.kind === 'hkai') return hkNotDone(s, map);
  if (map.kind !== 'services') return NOT_PRESSED;
  const left = mapCheck(mapServices(s, map.phase || s.settings.phase), map.slots, map.skip || []).noCell;
  const seats = left.reduce((sum, svc) => sum + svc.seats.length, 0);
  if (!seats) return NOT_PRESSED;
  const names = left.slice(0, 4).map((svc) => svc.label);
  return (
    (seats === 1 ? 'μένει 1 θέση χωρίς κελί' : 'μένουν ' + seats + ' θέσεις χωρίς κελί') +
    ' (' +
    names.join(', ') +
    (left.length > 4 ? '…' : '') +
    ')'
  );
}

/**
 * Fills `tpl` for day `d` from the map saved for this file.
 * @param s the state the form shows (for services: already the state of the day, `stateOn`)
 * @param phase only for `services`: a map belongs to one phase
 * @param use the map the main process chose for this file when the settings have none for it: the same form saved
 *   again («Το αρχείο άλλαξε», src/main/cellMapCarry.ts `mapSource`). It applies only when its kind and hash are the
 *   ones of `tpl`.
 * @returns null when no map is saved for this file; `{ stop }` when its map is not complete or a row change of it
 *   cannot be done
 */
export async function fillByMap(
  tpl: Buffer,
  s: AppState,
  d: ISODate,
  kind: CellMap['kind'],
  phase?: Phase,
  use?: CellMap | null,
): Promise<MapFill> {
  // no map at all (every user today): the file is not hashed
  if (!use && !cellMapsOf(s.settings).length) return null;
  const hash = tplHash(tpl);
  const given = use && use.kind === kind && use.hash === hash ? use : null;
  const map = cellMapFor(s.settings, kind, hash, phase) || given;
  if (!map) return null;
  if (!map.done)
    return {
      stop:
        'Το πρότυπο «' +
        (map.name || map.sheet) +
        '» δεν είναι έτοιμο: ' +
        notDone(s, map) +
        '. Η εφαρμογή δεν έγραψε τίποτα. Τελείωσέ το στις Ρυθμίσεις › Αρχεία Excel.',
    };
  try {
    const filled = await fillWithMap(tpl, s, d, map);
    return { data: filled.data, warnings: filled.warnings, sheet: filled.sheet };
  } catch (e) {
    if (!(e instanceof RowOpError)) throw e;
    const name = map.name || map.sheet;
    return {
      stop:
        'Το πρότυπο «' +
        name +
        '» δεν βγήκε: ' +
        e.message +
        ' Η εφαρμογή δεν έγραψε τίποτα. Άνοιξε τον χάρτη στις Ρυθμίσεις › Αρχεία Excel.',
    };
  }
}
