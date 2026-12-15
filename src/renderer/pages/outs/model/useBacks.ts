// «Ποιοι γυρίζουν και πότε» of Εξοδούχοι: who is away on the day and who has not come back yet.
// Purpose: `useBacks` = every return of the day and the «ΔΝ» days to declare (no clock: the screen does not re-render each
//   minute); `useBacksNow` = the same list without the men who came back by now, for the box (P-133: the count in its title
//   and the lines under it agree).
// Does NOT: draw the list (widgets/returns-list) or decide who is away (core/outs).
// Owner layer: renderer/pages/outs. Why: the box counted every return of the day, also the men who had come back by now.
// Covering test: test/pr31-returns-core.test.ts.
import { useMemo } from 'react';
import type { AppState } from '../../../../shared/domain';
import { backsAt, returnsOn } from '../../../../shared/returns';
import { strengthAt } from '../../../../shared/rules';
import { shortName } from '../../../../shared/domain';
import { pendingDays } from './view';
import { useNowMin } from '../../../shared/lib/clock';

/**
 * @param view - the state with the automatic exit holders
 * @param date - ISODate of the screen
 * @returns `backs` = every return of the day; `pendDays` = «ΔΝ» people whose next day is not declared
 */
export function useBacks(view: AppState, date: string) {
  const backs = useMemo(() => returnsOn(view, date), [view, date]);
  const pendDays = useMemo(() => pendingDays(backs, shortName), [backs]);
  return { backs, pendDays };
}

/**
 * The returns of {@link useBacks} without the men back by now; only the box calls it, so only the box follows the clock.
 * @param today - ISODate, local app time
 * @returns `left` = who has not returned at `at` (minutes), like «Σήμερα»
 */
export function useBacksNow(view: AppState, backs: ReturnType<typeof returnsOn>, date: string, today: string) {
  const at = strengthAt(view.rules, date, today, useNowMin());
  const left = useMemo(() => backsAt(view, backs, date, at), [view, backs, date, at]);
  return { left, at };
}
