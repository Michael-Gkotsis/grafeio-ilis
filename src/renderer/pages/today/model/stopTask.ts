// The «Σήμερα» job «Η ανταλλαγή σταμάτησε στις 10:45».
//
// Purpose: `stopTask`: one job after `STOP_AFTER` failed rounds in a row, needed now; it goes by itself after a good round.
// Does NOT: read the state (shared/model/useRoundState.ts) or decide the words (core/org/roundState.ts).
// Owner layer: renderer/pages/today. Covering test: test/exchange-stop-ui.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import { STOP_AFTER, stopSub, stopTitle, stoppedOf, type RoundState } from '../../../../core/org';
import type { TodayTask } from './view';

/** None with no shared folder, or before the third failed round. */
export function stopTask(state: RoundState, folder: string | undefined, today: ISODate, open: () => void): TodayTask[] {
  const s = stoppedOf(state, folder);
  if (!s || !folder || s.fails < STOP_AFTER) return [];
  return [
    {
      key: 'orgStop',
      kind: 'offices', // can never be hidden
      title: stopTitle(s, today),
      sub: stopSub(s, folder),
      urgent: true,
      btn: 'Άνοιξε',
      fn: open,
    },
  ];
}
