// The reason words of the soldiers in a day set («Ποιοι είναι»).
//
// Purpose: `statusReason` (the statuses of the moment that a test picks), `seatReason` (his seats of the day).
// Does NOT: pick the soldiers.
// Owner layer: core/tableview (pure).
// Why: many columns explain a name with the same words.
// Covering test: test/tableview-catalogue-who.test.ts.
import type { Person } from '../model/person';
import type { Status } from '../model/status';
import { statusesAt } from '../duty/presence';
import type { DayCtx } from './ctx';
import { seatsOf, texts } from './whoCommon';

/** The words of the statuses of the moment that `test` picks. */
export const statusReason =
  (test: (x: Status) => boolean) =>
  (day: DayCtx, p: Person): string =>
    texts(day.c, statusesAt(day.vc.s, p.id, day.d, day.vc.at).filter(test));

/** The seats of the soldier on the day. */
export const seatReason = (day: DayCtx, p: Person): string => seatsOf(day.c, day.d, p.id).join(', ');
