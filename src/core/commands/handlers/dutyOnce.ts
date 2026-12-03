// Handler: «Μετρά για 1», the answer for a person with 2 duties on one day.
//
// Purpose: `handleSetDutyOnce` (the command `setDutyOnce`).
// Does NOT: count anything (core/duty/dutyOnce.ts and the counters read state.dutyOnce) or ask (renderer).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: ported from main #414 (@decision Michael 26/11). The same answer twice changes nothing (no history line, no undo
//   step); an empty day is removed, so «2» again leaves the state as it was before «1».
// Covering test: test/duty-once-2611.test.ts.
import { dm } from '../../lib/dates';
import { shortName } from '../../model/person';
import type { AppState } from '../../model/state';
import { personMap } from '../../duty/indexes';
import { rankTxt } from '../../people/ranks';
import type { CommandOf, Result } from '../types';

/** Handler of the command `setDutyOnce`. */
export function handleSetDutyOnce(s: AppState, c: CommandOf<'setDutyOnce'>): Result {
  const cur = s.dutyOnce?.[c.date] || [];
  if (c.once === cur.includes(c.who)) return { state: s, text: '', files: [] };
  const list = c.once ? [...cur, c.who] : cur.filter((w) => w !== c.who);
  const dutyOnce = { ...(s.dutyOnce || {}) };
  if (list.length) dutyOnce[c.date] = list;
  else delete dutyOnce[c.date];
  const cd = c.who.startsWith('c:') ? (s.cadreList || []).find((x) => x.id === c.who.slice(2)) : undefined;
  const p = cd ? undefined : personMap(s.people).get(Number(c.who));
  const name = cd ? rankTxt(cd) + ' ' + cd.last : p ? shortName(p) : c.who;
  return {
    state: { ...s, dutyOnce },
    text: name + ', ' + dm(c.date) + ': οι υπηρεσίες της μέρας μετρούν για ' + (c.once ? '1' : '2'),
    files: [],
  };
}
