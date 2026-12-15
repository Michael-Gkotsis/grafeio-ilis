// «Ποιοι γυρίζουν και πότε» of Εξοδούχοι: the people who have not come back yet.
// Purpose: `useBacks` gives the list and its minute `at`, so the count in the title and the lines under it agree (P-133).
// Does NOT: draw the list (widgets/returns-list) or decide who is away (core/outs).
// Owner layer: renderer/pages/outs. Why: the screen asked every return of the day, also the men who had come back by now.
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
 * @param today - ISODate, local app time
 * @returns `backs` = who has not returned at `at` (minutes), like «Σήμερα»
 */
export function useBacks(view: AppState, date: string, today: string) {
  const at = strengthAt(view.rules, date, today, useNowMin());
  const backs = useMemo(() => backsAt(view, returnsOn(view, date), date, at), [view, date, at]);
  // «ΔΝ» people whose return we do not know: the next day is not declared (and has no training)
  const pendDays = useMemo(() => pendingDays(backs, shortName), [backs]);
  return { backs, backAt: at, pendDays };
}
