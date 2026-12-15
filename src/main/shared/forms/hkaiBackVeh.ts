// The vehicle table and the NCO line of the ΗΚΑΙ back page.
//
// Purpose: `growVehicleRows` makes room for one line per vehicle kind (the form has one line); `vehicleRef` is the cell of
//   a line; `emptyAt` tells that a cell is free for a text.
// Does NOT: count the vehicles (core/assets/vehicleLines.ts) or find the cells of the form (tplmap.ts `mapHkBack`).
// Owner layer: main (architecture), `shared/forms`: the engine that FILLS the Excel forms from the state of the app.
// Why: @decision Michael 11/12 (PR 2.23, P-064): all kinds in one row were cut by the paper. The new rows are copies of the
//   line of the form (look, merges); what is below moves down, and the left table of the guards gets no border there.
// Covering test: test/pr223-hkai-form.test.ts.
import { splitRef } from '../excel/xlsx/refs';
import { colName, type Sheet, type Workbook } from '../excel/xlsx';
import type { HkVehicle } from '../../../core/model/hkaiSettings';

/** The same cell `i` rows lower (`G5` + 1 = `G6`). */
export const vehicleRef = (ref: string | undefined, i: number): string | undefined => {
  if (!ref) return undefined;
  const { r, c } = splitRef(ref);
  return colName(c) + (r + i);
};

/**
 * Puts `n - 1` copies of the vehicle line (the row of `vType`) right under it. The left cells A…E of the new rows (the table
 * of the guards) lose their look: the guards have no line there. `n` lines in all; nothing happens for `n <= 1`.
 */
export function growVehicleRows(wb: Workbook, bk: Sheet, vType: string | undefined, n: number): boolean {
  if (!vType || n <= 1) return false;
  const { r } = splitRef(vType);
  bk.insertRows(r, n - 1, r, wb);
  for (let i = 1; i < n; i++)
    for (let c = 1; c <= 5; c++) if (bk.style(colName(c) + (r + i)) != null) bk.setStyle(colName(c) + (r + i), 0);
  return true;
}

/** The cells of the vehicle table of one line: where each number of a line goes (`i` = 0 for the first line). */
export interface VehCells {
  type?: string;
  prov?: string;
  kin?: string;
  maint?: string;
  dmg?: string;
}

/**
 * Writes the vehicle lines, one for each kind, from the line of the form downwards. `put` is the writer of the back page
 * (it refuses the decision column and says so).
 */
export function putVehicleLines(
  lines: HkVehicle[],
  at: VehCells,
  put: (ref: string | undefined, v: string | number | null, what: string) => void,
): void {
  for (const [i, v] of lines.entries()) {
    if (v.type) put(vehicleRef(at.type, i), v.type, 'Είδη οχημάτων');
    for (const [ref, x, w] of [
      [at.prov, v.prov, 'Προβλέπονται'],
      [at.kin, v.kin, 'Σε κίνηση'],
      [at.maint, v.maint, 'Για συντήρηση'],
      [at.dmg, v.dmg, 'Λόγω βλάβης'],
    ] as const)
      put(vehicleRef(ref, i), x ?? null, w + ' (οχήματα)');
  }
}
