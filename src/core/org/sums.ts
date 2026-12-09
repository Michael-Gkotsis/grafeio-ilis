// The numbers of one office for a day, and their total.
//
// Purpose: `OfficeRow`, `officeRow`, `sumRows`.
// Does NOT: compute counts itself (it reads `hkaiCounts`, so the numbers equal the ΗΚΑΙ of that office).
// Owner layer: core/org (no fs, no Electron, no React).
// Why: the higher office shows one row per office below it, plus a total.
// Covering test: test/levels-core.test.ts.
import type { ISODate } from '../lib/dates';
import { hkaiCounts } from '../duty/hkaiCount';
import type { AppState } from '../model/state';

/** total = strength, apo = absent, kol = prevented, avail = available, guardsN = guards of the day. */
export interface OfficeRow {
  total: number;
  apo: number;
  kol: number;
  avail: number;
  guardsN: number;
}

/** The row of one office state on a day. */
export function officeRow(state: AppState, date: ISODate): OfficeRow {
  const { total, apo, kol, avail, guardsN } = hkaiCounts(state, date);
  return { total, apo, kol, avail, guardsN };
}

/** The sum of rows (all zero for no rows). */
export const sumRows = (rows: OfficeRow[]): OfficeRow =>
  rows.reduce(
    (a, r) => ({
      total: a.total + r.total,
      apo: a.apo + r.apo,
      kol: a.kol + r.kol,
      avail: a.avail + r.avail,
      guardsN: a.guardsN + r.guardsN,
    }),
    { total: 0, apo: 0, kol: 0, avail: 0, guardsN: 0 },
  );
