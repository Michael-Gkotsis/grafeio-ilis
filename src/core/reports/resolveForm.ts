// A form made ready for one paper: every table whose cells are counted on the day of the paper is filled.
//
// Purpose: `resolveForm` = analyses (anaResolve.ts), the «ΗΚΑΙ» table (hkResolve.ts), records and `x:` columns
//   (recResolve.ts), with the row numbers of the first table and all the warnings.
// Does NOT: write an Excel (main/reports.ts `fillReport` does).
// Owner layer: core/reports (pure). Why: one order for the paper, the preview and the print window.
// Covering tests: test/rec-forms.test.ts, test/analytics-paper.test.ts.
import type { ISODate } from '../lib/dates';
import type { Report } from '../model/reportTypes';
import type { AppState } from '../model/state';
import { withRanksOn } from '../people/rankNext';
import type { When } from '../tableview/types';
import { resolveAna } from './anaResolve';
import { resolveHk } from './hkResolve';
import type { OfficeSource } from './officeTypes';
import { resolveRec } from './recResolve';

export function resolveForm(state: AppState, r: Report, d: ISODate, clock: When, src?: OfficeSource) {
  const s = withRanksOn(state, d); // a rank that has started by the day of the paper
  const a = resolveAna(s, r, d, clock, src);
  const h = resolveHk(s, a.r, d);
  const x = resolveRec(s, h.r, d, clock, src);
  return {
    s,
    r: x.r,
    ids: x.ids ?? h.ids ?? a.ids ?? undefined,
    warnings: [...a.warnings, ...h.warnings, ...x.warnings],
    offices: x.offices,
  };
}
