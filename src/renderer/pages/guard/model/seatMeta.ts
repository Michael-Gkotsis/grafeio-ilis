// The small line under a name on a seat and in the picker: Σ.Ι. and the duties of the month (PR 2.19, P-033, P-201 b).
// Purpose: `seatMeta` = «Σ.Ι. Ι3 · 3 υπηρεσίες τον μήνα»; the SAME function for the seat line and the picker, so the
//   count is the same number in both (it comes from `monthCountOf`).
// Does NOT: judge a rule or draw (ui/PostRow.tsx and ui/SeatPickRows.tsx do).
// Owner layer: renderer/pages/guard. Why: the sergeant checks at a glance that no Ι4 has a duty, and saw three different
//   counts for one man in one window.
// Covering test: test/pr219-seat-count.test.ts.
import type { ISODate } from '../../../../shared/dates';
import type { AppState, Person } from '../../../../shared/domain';
import type { dutyIndexOf } from '../../../../core/duty/dutyIndex';
import { monthCountOf, monthCountText } from '../../../../core/duty/seatCount';

/** «Σ.Ι. Ι3 · 3 υπηρεσίες τον μήνα» for `p` on `date`; `idx` = `dutyIndexOf(s)` when the caller makes many lines. */
export function seatMeta(s: AppState, date: ISODate, p: Person, idx?: ReturnType<typeof dutyIndexOf>): string {
  const si = p.cid ? '' : p.si ? 'Σ.Ι. ' + p.si : '';
  return [si, monthCountText(monthCountOf(s, date, p.id, idx))].filter(Boolean).join(' · ');
}
