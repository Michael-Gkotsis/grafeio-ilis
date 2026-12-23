// What the closed functions («Ρυθμίσεις › Λειτουργίες») take from the records of «Λήγουν» on «Σήμερα».
//
// Purpose: `openScan` (only the records of open functions and sides).
// Does NOT: decide the rule (shared/lib/functions.ts does), filter ends or notes (shared/lib/openSide.ts) or change data.
// Owner layer: renderer/pages/today. Why: `RecordScan` belongs to this page. Covering test: test/closed-today.test.ts.
import type { AppState, Status } from '../../../../shared/domain';
import { fnShown } from '../../../shared/lib/functions';
import { statusShown } from '../../../shared/lib/openSide';
import type { RecordScan } from './endRecords';

/** The records of «Λήγουν»: of soldiers, each by its status page; none with «Λήξεις» closed. */
export function openScan({ settings }: AppState, scan: RecordScan): RecordScan {
  const keep = (l: Status[]) =>
    fnShown(settings, 'ends', 'p') ? l.filter((s) => statusShown(settings, s)) : ([] as Status[]);
  return {
    nRec: scan.nRec,
    ending: keep(scan.ending),
    endTom: keep(scan.endTom),
    expired: keep(scan.expired),
    ...(scan.back ? { back: keep(scan.back) } : {}),
  };
}
