// The «Σήμερα» job «N όπλα δεν γύρισαν από υπηρεσία που έληξε» (sim finding P-112 d, PR 2.22b).
//
// Purpose: `dutyEndedTask` makes the job from the hand weapon moves of a duty that ended; its button opens «Οπλισμός ›
//   Κινήσεις», where the banner has «Γύρισαν».
// Does NOT: write the return (the banner does) or change the count of «Όπλα εκτός».
// Owner layer: renderer/pages/today. Why: the clerk who does not open Οπλισμός must still be told.
// Covering test: test/pr222b-duty-weapons-back.test.ts.
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { endedDutyMoves } from '../../../../core/weapons/dutyEnded';
import { endedJobTitle } from '../../../../core/weapons/dutyEndedText';
import type { Nav } from '../../../shared/model';
import { isShown } from '../../../shared/lib/shown';
import type { TodayTask } from './view';

/**
 * The job for the weapons of ended duties: none when there are none or Οπλισμός › Κινήσεις is hidden.
 * @param nowMin - minutes since midnight, local time
 */
export function dutyEndedTask(state: AppState, today: ISODate, nowMin: number, nav: Nav): TodayTask[] {
  if (!isShown(state.settings, 'weapons', 'moves')) return [];
  const hm = String(Math.floor(nowMin / 60)).padStart(2, '0') + ':' + String(nowMin % 60).padStart(2, '0');
  const list = endedDutyMoves(state, { day: today, hm });
  if (!list.length) return [];
  return [
    {
      key: 'dutyWeapons',
      kind: 'arms',
      title: endedJobTitle(list.length),
      sub: 'Τα όπλα βγήκαν με το χέρι για υπηρεσία που τελείωσε · στον Οπλισμό τα γράφεις «Γύρισαν» με μία κίνηση',
      btn: 'Άνοιξε τον Οπλισμό',
      fn: () => nav.go('weapons', { wtab: 'moves', wmoves: 'open' }),
    },
  ];
}
