// The ΤΑΠ reminder as «Λήξεις» candidates (G1 part 4).
//
// Purpose: `tapEnds` = one candidate for each soldier who still has ΤΑΠ days to be given, on the day the next block of
//   2 full months is due (`tapReminders`): «4 μέρες ως 16/04».
// Does NOT: count the days (core/leaves), apply the days of warning, group rows or sort (ends.ts).
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: Michael 17/12 (plan «Άδειες και απόλυση»): after each 2 full months with ΤΑΠ not given, a row in «Λήξεις» and a job in «Σήμερα».
// Rules: nothing without `settings.border` or with `settings.tapRemind === false`; the row is the LAST completed block
//   (`tapNext`: its days hold every block not given); a block whose day passed with days still owed stays as a LATE row
//   («8 μέρες, έπρεπε ως 09/12») until the days are given or the next block is due; a future day shows inside [today, last].
// Covering test: test/leave-tap-ends.test.ts.
import { dm, type ISODate } from '../lib/dates';
import { tapNext } from '../leaves/tap';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { soldierWho, type EndCand } from './endsSources';

/** True while the unit asks for the ΤΑΠ reminder (border area and the switch not turned off). */
export const tapRemindOn = (s: Pick<AppState['settings'], 'border' | 'tapRemind'>): boolean =>
  !!s.border && s.tapRemind !== false;

/** «4 μέρες ως 16/04»; a day that passed: «4 μέρες, έπρεπε ως 16/04». */
export const tapWhat = (owed: number, due: ISODate, late = false): string =>
  owed + (owed === 1 ? ' μέρα' : ' μέρες') + (late ? ', έπρεπε ως ' : ' ως ') + dm(due);

/**
 * The ΤΑΠ ends up to `last`.
 * @param state - the app state
 * @param pm - people by id
 * @param today - ISODate, local app time
 * @param last - the last day to look at
 */
export function tapEnds(state: AppState, pm: ReadonlyMap<number, Person>, today: ISODate, last: ISODate): EndCand[] {
  if (!tapRemindOn(state.settings)) return [];
  return [...pm.values()].flatMap((p): EndCand[] => {
    if (!p.active) return [];
    const next = tapNext(state, p, today);
    if (!next || next.due > last) return [];
    const late = next.due < today;
    return [
      {
        day: next.due,
        kind: 'tap',
        item: 'ΤΑΠ',
        what: tapWhat(next.owed, next.due, late),
        who: soldierWho(p),
        ref: { t: 'tap', pid: p.id },
        ...(late ? { late: true } : {}),
      },
    ];
  });
}
