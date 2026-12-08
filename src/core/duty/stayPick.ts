// «Επόμενη ομάδα» picker (Michael 3/12, main #526): who enters a «Ίδια άτομα» seat on the 1st day of a period.
//
// Purpose: `stayPick` (the people in the order the auto-fill would put them, first whoever is free on all the days,
//   and apart the ones who do not enter, with the reason).
// Does NOT: fill or change a seat (command `assign` with `toEnd`, command `stayNext`); only for the picker dialog.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: the same order as the auto-fill and «Επόμενος» (nextFor.ts), with the look-ahead of the month.
// Covering test: test/stay-change.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { guardUnavailable } from './dutyCheck';
import { dutyIndexOf } from './dutyIndex';
import { fairMap } from './fairness';
import { dutyPool } from './indexes';
import { planFor } from './monthPlan';
import { fixedIds, postBy, postsOn } from './posts';
import { candidates } from './rotation';
import { type StayFree, stayFree } from './stayFree';

/** The picker of seat `k` on `date` (the 1st day of a period): `ord` in fill order, `out` with the reason. */
export function stayPick(
  s: AppState,
  date: ISODate,
  k: string,
): { ord: { pid: number; f: StayFree }[]; out: { pid: number; why: string }[] } {
  const x = postsOn(s.settings, date).find((p) => p.k === k) || postBy(s, k);
  if (!x?.stay) return { ord: [], out: [] };
  const g = { ...(s.guards[date] || {}) };
  delete g[k];
  const work: AppState = { ...s, guards: { ...s.guards, [date]: g } };
  const people = dutyPool(s);
  const fair = fairMap(s, people, date, planFor(s, date)); // the same order as the auto-fill (look-ahead)
  const idx = new Map(dutyIndexOf(work));
  const memo = new Map<string, number[]>();
  const list = candidates(work, date, x, people, fair, idx, fixedIds(s), memo);
  const ord = list.map((p) => ({ pid: p.id, f: stayFree(work, x, date, p.id, memo) }));
  const inList = new Set(list.map((p) => p.id));
  const out = people
    .filter((p) => !inList.has(p.id))
    .map((p) => ({ pid: p.id, why: guardUnavailable(work, date, p.id, k, idx) || 'Δεν μπαίνει εδώ' }));
  return { ord, out };
}
