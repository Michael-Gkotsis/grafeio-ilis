// The old cells of a unit's form as the export sees it («Παλιά κείμενα στο έντυπο»).
//
// Purpose: `oldCellsOf` reads the sheets a map touches from the workbook in memory (after the row changes and the new
//   rows of the map, before the map cells are written) and gives the old cells of core/excel-in/cellMapOld.ts: texts a
//   map does not write that hold a name, a date, an hour or a number of another day.
// Does NOT: write a cell, change the workbook, or decide what to do with the cells (cellFill.ts only warns).
// Owner layer: main (architecture), `shared/forms`.
// Why: a map saved before the old cells existed, or a sheet the user never opened, can leave the names of yesterday on the
//   paper. The export says so; the unit's file never changes.
// Covering test: test/cell-map-old.test.ts.
import type { AppState } from '../../../core/model/state';
import { oldCells, oldIndex, type OldCell } from '../../../core/excel-in/cellMapOld';
import type { CellMap } from '../../../core/excel-in/cellMap';
import type { SheetModel } from '../../../core/excel-in/sheetModel';
import type { CellValue } from '../../../core/model/cells';
import { sheetText } from '../../cellMapSheet';
import type { Workbook } from '../excel/xlsx';

/** The rows and columns read of a sheet: the same limits as the screens (src/main/bookModel.ts). */
const MAX_ROWS = 6000;
const MAX_COLS = 200;

/** One sheet of the workbook as the detection reads it: texts, formula cells and cells inside merges. */
async function sheetOf(wb: Workbook, name: string): Promise<SheetModel> {
  const fx = new Set<string>();
  const rows = (await wb.values(name, MAX_ROWS, MAX_COLS, fx)) as CellValue[][];
  const ws = await wb.sheet(name);
  const merges = ws.merges().map((m) => ({ r1: m.r1 - 1, c1: m.c1 - 1, r2: m.r2 - 1, c2: m.c2 - 1 }));
  return { name, state: 'visible', rows, fx, formulas: new Map(), merges, validations: [] };
}

/**
 * The old cells of the sheet of the map and of the other sheets it has cells on.
 * @param wb the workbook with the row changes of the map done and no map cell written yet
 * @param map the map as it will be written (`slots` = the places after the row changes)
 */
export async function oldCellsOf(wb: Workbook, s: AppState, map: CellMap): Promise<OldCell[]> {
  const names = [
    map.sheet,
    ...new Set(map.slots.flatMap((slot) => (slot.sheet && slot.sheet !== map.sheet ? [slot.sheet] : []))),
  ];
  const sheets = await Promise.all(
    names.filter((name) => wb.hasSheet(name)).map(async (name) => ({ name, ...sheetText(await sheetOf(wb, name)) })),
  );
  return oldCells(
    sheets,
    { main: map.sheet, slots: map.slots, keep: map.keep, kind: map.kind, ops: map.ops },
    oldIndex(s),
  );
}
