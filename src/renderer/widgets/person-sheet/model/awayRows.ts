// The rows «Απόσπαση» / «Διάθεση» of the soldier card, tab «Διοικητικά»: days so far against the limit.
//
// Purpose: `awayRows`.
// Does NOT: count (core/statuses/awayDays.ts) or draw (ui/AdminTab.tsx).
// Owner layer: renderer/widgets/person-sheet (pure). Why: ΦΕΚ proposal 12 (Michael 23/12).
// Covering test: test/away-limits-ui.test.ts.
import type { ISODate } from '../../../../core/lib/dates';
import type { Person } from '../../../../core/model/person';
import type { AppState } from '../../../../core/model/state';
import {
  AWAY_KINDS,
  AWAY_WORD,
  awayApplies,
  awayCountOf,
  awayLimitOf,
  awayUsed,
} from '../../../../core/statuses/awayDays';

/** One row for each kind that has days: «32 από 45 μέρες» (only the days when the unit emptied the limit). */
export function awayRows(
  s: Pick<AppState, 'statuses' | 'settings'>,
  p: Person,
  today: ISODate,
): { label: string; text: string }[] {
  if (!awayApplies(p, s)) return [];
  return AWAY_KINDS.flatMap((kind) => {
    const c = awayCountOf(s, p, kind);
    const used = awayUsed(c.before, c.records, today);
    if (!used) return [];
    const limit = awayLimitOf(s, kind, c.more);
    const text = limit === null ? used + (used === 1 ? ' μέρα' : ' μέρες') : used + ' από ' + limit + ' μέρες';
    return [{ label: AWAY_WORD[kind], text }];
  });
}
