// Handler: «Υπηρεσία…» of the «Ημερολόγιο μήνα» for many days (main #438, Michael 1/12).
//
// Purpose: `handleAssignDays` (the command `assignDays`): the same soldier in the same seat on many days, one undo.
// Does NOT: check anything itself: each day runs the command `assign` (with its checks, «Ίδια άτομα», the reason).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: one day after the other, so each day is checked on the days before it; all together one undo step.
// Covering test: test/monthcal-assign.test.ts.
import { dm } from '../../lib/dates';
import { postTxt } from '../../model/blocks';
import { shortName } from '../../model/person';
import type { AppState } from '../../model/state';
import { postBy } from '../../duty/posts';
import { run } from '../run';
import { range } from '../statusText';
import type { CommandOf, Ctx, Result, SeatMap } from '../types';

/**
 * Handler of the command `assignDays` (`dates` = 'YYYY-MM-DD', any order, repeats ignored; `force` = the reason).
 * @see test/monthcal-assign.test.ts
 */
export function handleAssignDays(s: AppState, c: CommandOf<'assignDays'>, ctx: Ctx, pm: SeatMap): Result {
  const dates = [...new Set(c.dates)].sort();
  if (!dates.length) throw new Error('Διάλεξε μέρες');
  const post = postBy(s, c.k);
  if (!post) throw new Error('Άγνωστη θέση');
  const why = c.force?.trim();
  const st = dates.reduce(
    (w, d) => run(w, { t: 'assign', date: d, k: c.k, pid: c.pid, ...(why ? { force: why } : {}) }, ctx).state,
    s,
  );
  const n = dates.length + (dates.length === 1 ? ' μέρα' : ' μέρες');
  return {
    state: st,
    text:
      'Υπηρεσίες ' +
      range(dates[0], dates[dates.length - 1]) +
      ': ' +
      shortName(pm.get(c.pid)!) +
      ' σε ' +
      postTxt(post) +
      ' (' +
      n +
      ')' +
      (why ? ' (Αιτία: ' + why + ')' : ''),
    files: ['Υπηρεσίες ' + dm(dates[0]), 'Έλεγχος υπηρεσιών'],
  };
}
