// The write of the duty check of ANOTHER unit into its Excel file, and the helpers of the binding that go with it.
//
// Purpose: `putUnitSets` writes the planned cells through the safe writer, only inside the day cells of the people;
//   `movedBinding` finds the table again after rows or columns moved (the grid of another unit follows its shape);
//   `resultOf` is the count part of a write result.
// Does NOT: plan what is written (core/excel-in/dutyCheckBack.ts) or open the file (main/sources.ts).
// Owner layer: main (Node: needs the Workbook). Why: ported from main (#370); `applyKind` and `src/main/sources.ts`
//   are over the size limit and may not grow, so the new code lives here.
// Covering test: test/duty-unit-grid.test.ts.
import type { SourceBinding, ListKind } from '../core/model/bindings';
import { dutyDays } from '../core/excel-in/columns';
import { relocateUnit } from '../core/excel-in/dutyGrid';
import type { RawSheet } from '../core/excel-in/roster';
import { tableRows } from '../core/excel-in/tableRows';
import type { SourcePlan } from '../core/excel-in/writeCells';
import { safeWrite } from './safeWrite';
import type { Workbook } from './xlsx';

/** The binding with the header row at `h`; for a grid of another unit it also follows the grid when it moved. */
export function movedBinding(kind: ListKind, sheet: RawSheet, b: SourceBinding, h: number): SourceBinding {
  const at = h === b.header ? b : { ...b, header: h };
  return kind === 'duties' ? relocateUnit(sheet, at) : at;
}

/** The counts of a write result (what the screens show), from the plan. */
export const resultOf = (plan: SourcePlan) => ({
  added: plan.added,
  changed: plan.changed,
  cleared: plan.cleared,
  foreign: plan.foreign,
  notFound: plan.notFound,
  warn: plan.warn,
});

/**
 * Writes the planned cells of a file of another unit through `safeWrite`, only inside the day cells of the people:
 * formulas, merges and anything outside are not touched. The code is written as the file has it (`exact`, e.g. Θ1α),
 * not in capitals.
 * @returns the warnings of the plan, plus one for each kind of cell that was refused
 */
export async function putUnitSets(
  wb: Workbook,
  b: SourceBinding,
  sheet: RawSheet,
  plan: SourcePlan,
): Promise<string[] | undefined> {
  const dc = dutyDays(sheet, b);
  const rr = tableRows(sheet, b.header, b.cols).records.map((x) => x.r);
  const box = { sheet: b.sheet, r1: Math.min(...rr), c1: dc[0], r2: Math.max(...rr), c2: dc[dc.length - 1] };
  const writes = plan.sets.map((x) => ({
    sheet: b.sheet,
    r: x.r,
    c: x.c,
    value: typeof x.v === 'string' || x.v == null ? x.v : String(x.v),
    exact: true,
  }));
  const rep = await safeWrite(wb, writes, { dataBoxes: [box] });
  if (!rep.refused.length) return plan.warn;
  const n = rep.refused.length;
  const why = [...new Set(rep.refused.map((x) => x.detail))].join(', ');
  return [...(plan.warn || []), (n === 1 ? '1 κελί δεν γράφτηκε' : n + ' κελιά δεν γράφτηκαν') + ': ' + why + '.'];
}
