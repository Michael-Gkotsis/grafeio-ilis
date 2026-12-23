// The IPC of the duty check of a period.
//
// Purpose: `DutyTotalsApi` (part of `Api`).
// Does NOT: hold the channel (contract.ts) or the guard (guard.ts).
// Owner layer: shared. Why: types.ts is full.
// Covering test: test/duty-totals-excel.test.ts, test/ipc-contract.test.ts.
import type { ISODate } from '../dates';
import type { Sig } from '../sigs';

/** `R`: the result of an export (`ExportResult` of types.ts, given by `Api`: no import back). */
export interface DutyTotalsApi<R> {
  /**
   * «Έλεγχος υπηρεσιών» of a period: a new Excel (totals, months, weeks, days) for the days `from`..`to`.
   * `print`: a print preview of only the sheets of `split`.
   */
  exportDutyTotals(
    who: 'cadre' | 'soldiers',
    from: ISODate,
    to: ISODate,
    print?: boolean,
    split?: 's' | 'd' | 'w' | 'm',
    sigs?: Sig[],
    headId?: string,
  ): Promise<R>;
}
