// The exact discharge day of each soldier as «Λήξεις» candidates (G2 part 5).
//
// Purpose: `dischargeEnds` = one candidate for each active soldier (unit mode) whose `dischargeDay` is inside [today, last].
// Does NOT: apply the days of warning, group rows or sort (ends.ts), or move anyone out of the strength.
// Owner layer: core/ends (no fs, no Electron, no React).
// Why: Michael 17/12: the clerk sees who is discharged on which day before the dialog «Απόλυση ΕΣΣΟ» is used.
// Rules: a man who has a planned move out (the dialog «Απόλυση ΕΣΣΟ» or «Εκτός δύναμης…») is NOT listed here: his row is the
//   planned move of `plannedEnds`, so he never shows twice.
// Covering test: test/leave-discharge-ui.test.ts.
import { dayOrd, dow, dm, type ISODate } from '../lib/dates';
import { dischargeDay } from '../leaves/discharge';
import { enlistOf, serveMonths } from '../leaves/service';
import { addMonths } from '../leaves/months';
import { isUnit } from '../model/mode';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { soldierWho, type EndCand } from './endsSources';

/** The word of the kind. */
export const DISCHARGE_ITEM = 'Απόλυση';

/**
 * The discharge ends up to `last`.
 * @param state - the app state
 * @param pm - people by id
 * @param today - ISODate, local app time
 * @param last - the last day to look at
 */
export function dischargeEnds(
  state: AppState,
  pm: ReadonlyMap<number, Person>,
  today: ISODate,
  last: ISODate,
): EndCand[] {
  if (!isUnit(state.settings)) return [];
  const limit = dayOrd(last);
  return [...pm.values()].flatMap((p): EndCand[] => {
    if (!p.active || (p.moves || []).some((m) => !m.done && m.dir === 'out')) return [];
    // days that do not count only move the day LATER: a base day far past `last` can never come inside (a hand day is read as it is)
    const enlist = enlistOf(p, state);
    if (!p.dischargeFix?.on && !p.dischargeFix?.days && enlist && dayOrd(addMonths(enlist, serveMonths(p))) > limit + 1)
      return [];
    const d = dischargeDay(state, p);
    if (!d || d.on < today || d.on > last) return [];
    return [
      {
        day: d.on,
        kind: 'discharge',
        item: DISCHARGE_ITEM,
        what: dow(d.on) + ' ' + dm(d.on),
        who: soldierWho(p),
        ref: { t: 'discharge', pid: p.id },
      },
    ];
  });
}
