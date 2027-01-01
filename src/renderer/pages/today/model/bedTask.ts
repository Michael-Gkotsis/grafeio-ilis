// The «Σήμερα» job «Χωρίς κρεβάτι: N».
//
// Purpose: `bedTask` makes ONE job when people who can have a bed of a drawn θάλαμος have none; its button opens the
//   list of «Θάλαμοι».
// Does NOT: give a bed, or say anything with no stored κάτοψη (`noBedList`).
// Owner layer: renderer/pages/today. Covering test: test/room-cards.test.ts.
import { noBedList } from '../../../../core/rooms/coverage';
import type { AppState } from '../../../../shared/domain';
import { fnShown } from '../../../shared/lib/functions';
import { bedsOpen } from '../../../shared/lib/todayWidgets';
import type { Nav } from '../../../shared/model';
import type { TodayTask } from './view';

/** The job, or none: the screen is closed, or nobody waits. A closed side of the unit is not counted. */
export function bedTask(state: AppState, nav: Nav): TodayTask[] {
  if (!state.roomPlans?.length || !bedsOpen(state.settings)) return [];
  const n = noBedList(state).filter((ref) => fnShown(state.settings, 'rooms', ref.startsWith('c:') ? 'c' : 'p')).length;
  if (!n) return [];
  return [
    {
      key: 'noBed',
      kind: 'beds',
      title: 'Χωρίς κρεβάτι: ' + n,
      sub: '',
      rest: true,
      btn: 'Δες τους',
      fn: () => nav.go('rooms', { rmTab: 'nobed' }),
    },
  ];
}
