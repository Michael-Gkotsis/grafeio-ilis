// Έντυπα › form page: the tables of records (a thing of «Αναλύσεις») as the steps see them.
//
// Purpose: `useThingCounts` (the number next to each thing on «Ποιους αφορά»), `useRecNames` (the rows of the open
//   table of records, on the day of the paper), `recOf` (what the table `i` holds).
// Does NOT: change the form (pageTables.ts) or count by itself (core/reports `recList` asks the engine of the paper).
// Owner layer: renderer/pages/reports.
// Why: the numbers of the screen are the rows of the paper.
// Covering test: test/rec-screens.test.ts.
import { useMemo } from 'react';
import { recList } from '../../../../core/reports/recResolve';
import type { RecOf } from '../../../../core/reports/recTypes';
import { newRec } from '../../../../core/reports/recTable';
import type { Report } from '../../../../core/model/reportTypes';
import type { AppState } from '../../../../core/model/state';
import type { ThingKey } from '../../../../core/tableview/types';
import { offeredThings } from '../../../shared/lib/thingsOffered';

const nowClock = (today: string) => {
  const now = new Date();
  return { today, now: now.getHours() * 60 + now.getMinutes() };
};

/** What the table `i` (0 = the first) holds, when it is a table of records. */
export const recOf = (r: Report, i: number): RecOf | undefined => (i === 0 ? r.rec : r.more?.[i - 1]?.rec)?.of;

/** The count of each thing that shows, on the paper day `d`; made on the first call only. */
export function useThingCounts(state: AppState, today: string, d: string) {
  return useMemo(() => {
    let made: Partial<Record<ThingKey, number>> | undefined;
    return () => {
      made ??= Object.fromEntries(
        offeredThings(state).map((of) => [
          of,
          recList(state, { rec: newRec(of), pick: { from: 'all', mode: 'all' } }, d, nowClock(today)).length,
        ]),
      );
      return made;
    };
  }, [state, today, d]);
}

/** The names of the rows of the open table of records; null for a list of people. */
export function useRecNames(state: AppState, r: Report, i: number, today: string, d: string): string[] | null {
  const t = i === 0 ? r : r.more?.[i - 1];
  const rec = t?.rec;
  // a table of many offices has no list here: the window has no copies of them
  return useMemo(
    () => (t && rec && !rec.offices ? recList(state, t, d, nowClock(today)) : null),
    [state, rec, t?.tday, today, d],
  );
}
