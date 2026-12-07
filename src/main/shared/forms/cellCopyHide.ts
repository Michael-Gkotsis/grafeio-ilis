// The rows of a service that does not run on the day (template map, P-152).
//
// Purpose: `hideIdleRows` hides, in the output copy, the rows a `copy` change made for a service (`CopyOp.svc`) on a day when
//   the service has no seats. The rows stay in the sheet (not deleted), so the map cells and the formulas keep their places.
// Does NOT: hide a row the form had before, a copied row of a change with no service, or touch the unit's file on the disk.
// Owner layer: main (architecture), `shared/forms`.
// Why: the new rows of «Μαγειρεία» printed 5 empty rows with old texts on the days the service did not run (a duty with
//   «Πότε ισχύει», main #433). A row that is hidden is not printed and not shown by the preview (print/sheetGeo.ts).
// Covering test: test/cell-map-copy-rows.test.ts.
import type { AppState } from '../../../core/model/state';
import type { CellMap } from '../../../core/excel-in/cellMap';
import { mapServices } from '../../../core/excel-in/cellMapEdit';
import { copyInfo } from '../../../core/excel-in/cellMapShift';
import type { Workbook } from '../excel/xlsx';

/**
 * Hides the rows of the services that have no seat on the day.
 * @param s the state of the day (`stateOn`: a duty out of its days has no seats in it)
 * @param map the map as it will be written; `ops` give the rows
 * @returns the rows hidden (from 1), ascending
 */
export async function hideIdleRows(wb: Workbook, s: AppState, map: CellMap): Promise<number[]> {
  if (map.kind !== 'services') return [];
  const forService = [...copyInfo(map.ops || [])].filter(([, info]) => info.svc);
  if (!forService.length) return [];
  const running = new Set(mapServices(s, map.phase || s.settings.phase).map((svc) => svc.value));
  const rows = forService.filter(([, info]) => !running.has(info.svc as string)).map(([row]) => row);
  const ws = await wb.sheet(map.sheet).catch(() => null);
  if (!ws) return [];
  for (const row of rows) ws.setRowHidden(row);
  return rows.sort((a, b) => a - b);
}
