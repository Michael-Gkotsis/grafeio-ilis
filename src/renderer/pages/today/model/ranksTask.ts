// The «Σήμερα» job «Νέοι βαθμοί 2027: N στελέχη» (ranks of 2027, PR 2).
//
// Purpose: `ranksTask` makes ONE job while somebody with a rank from before 2027 has no answer; its button opens the
//   window on Στελέχη.
// Does NOT: change a rank, or show a job when nobody waits or the user closed the question («Δεν το χρειάζομαι»).
// Owner layer: renderer/pages/today. Covering test: test/ranks-next-screen.test.ts.
import { openRankPeople } from '../../../../core/people/rankNext';
import type { AppState } from '../../../../shared/domain';
import { sideShown } from '../../../shared/lib/functions';
import { ranksOpen } from '../../../shared/lib/todayWidgets';
import type { Nav } from '../../../shared/model';
import type { TodayTask } from './view';

/** The job, or none when nobody waits for an answer or the screen Στελέχη is hidden. */
export function ranksTask(state: AppState, nav: Nav): TodayTask[] {
  if (!ranksOpen(state.settings)) return [];
  const n = openRankPeople(state).filter((p) => sideShown(state.settings, p.who)).length;
  if (!n) return [];
  return [
    {
      key: 'newRanks',
      kind: 'ranks',
      title: 'Νέοι βαθμοί 2027: ' + n + (n === 1 ? ' στέλεχος' : ' στελέχη'),
      sub: 'Πες τον νέο βαθμό του καθενός, ισχύει από 01/01/2027',
      btn: 'Άνοιξε',
      fn: () => nav.go('cadre', { ranks: '1' }),
    },
  ];
}
