// The numbers of one office for every day of a range.
//
// Purpose: `daySums` = `officeRow` for each day from..to.
// Does NOT: read files, load a copy, or put numbers in a package (no day sums travel: the higher office counts from the copy).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: Michael 15/12: the unit counts from the copy of the company, so a copy must give the company's own numbers.
// Covering test: test/levels-daysums.test.ts.
import { addDays, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { officeRow, type OfficeRow } from './sums';

/**
 * The row of `state` for every day from `from` to `to`, both included (ISO dates).
 * Empty when `to` is before `from`. Hand cells of the ΗΚΑΙ (`hkaiManual`) are counted, as in `hkaiCounts`.
 * @see test/levels-daysums.test.ts
 */
export function daySums(state: AppState, from: ISODate, to: ISODate): { date: ISODate; row: OfficeRow }[] {
  const out: { date: ISODate; row: OfficeRow }[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push({ date: d, row: officeRow(state, d) });
  return out;
}
