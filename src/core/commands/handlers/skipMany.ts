// Handler: «Χωρίς υπηρεσία ως…» / «Χωρίς ένοπλη υπηρεσία ως…» for many soldiers (PR 2.4, P-251, P-262, P-261).
//
// Purpose: `handleSkipMany` (the command `skipMany`): gives each man a group exception `Skip` from today to a date, for
//   all duties or only the armed seats, with ONE undo. A man with no duty yet gets `fresh` (he starts from the average
//   the day after, when `rules.newAvg` is on).
// Does NOT: remove a seat he already holds (the banner «σπάνε κανόνα» names it, `ruleBreaks`) or decide the order
//   (core/duty/fairness.ts); the check of a seat is `capBlock` (core/duty/whoDoes.ts).
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: 170 recruits could not be kept off duty until the oath: the exceptions took one man at a time, with no end.
// @decision Michael 8/12: the average only with `rules.newAvg` on; the room action writes on the men in the room now.
// Covering test: test/pr24-no-duty-until.test.ts.
import { dayGuards } from '../../duty/liveGuards';
import { dm, type ISODate } from '../../lib/dates';
import type { Skip } from '../../model/person';
import type { AppState } from '../../model/state';
import { noDutyYet } from '../../duty/noDutyYet';
import { postBy } from '../../duty/posts';
import { skipTxt } from '../../duty/whoDoes';
import type { CommandOf, Ctx, Result } from '../types';

// Seats the men already hold from `from` to `to` that the new exception forbids (armed seats only for `armed`).
function heldSeats(s: AppState, pids: Set<number>, from: ISODate, to: ISODate, armed: boolean): number {
  let n = 0;
  for (const d in s.guards) {
    if (d < from || d > to) continue;
    const g = dayGuards(s, d) || {};
    for (const k in g) if (pids.has(g[k]) && (!armed || postBy(s, k)?.armed)) n++;
  }
  return n;
}

/**
 * Handler of the command `skipMany`: `pids` get an exception from `ctx.today` to `to`; `armed` = only armed seats.
 * @see test/pr24-no-duty-until.test.ts
 */
export function handleSkipMany(s: AppState, c: CommandOf<'skipMany'>, ctx: Ctx): Result {
  if (!c.pids.length) throw new Error('Διάλεξε στρατιώτες');
  if (!c.to) throw new Error('Βάλε ως ποια μέρα');
  if (c.to < ctx.today) throw new Error('Η μέρα είναι πριν από σήμερα');
  const why = c.why?.trim();
  const ids = new Set(c.pids);
  const armed = !!c.armed;
  const make = (pid: number): Skip => ({
    id: ctx.newId(),
    from: ctx.today,
    to: c.to,
    grp: true,
    ...(armed ? { armed: true as const } : {}),
    ...(!armed && noDutyYet(s, pid) ? { fresh: true as const } : {}),
    ...(why ? { why } : {}),
  });
  const known = s.people.filter((p) => ids.has(p.id));
  if (!known.length) throw new Error('Δεν βρέθηκε κανείς από τους στρατιώτες');
  const people = s.people.map((p) => (ids.has(p.id) ? { ...p, skips: [...(p.skips || []), make(p.id)] } : p));
  const held = heldSeats(s, ids, ctx.today, c.to, armed);
  return {
    state: { ...s, people },
    text:
      'Εξαίρεση από υπηρεσίες: ' +
      skipTxt({ id: '', from: ctx.today, to: c.to, grp: true, ...(armed ? { armed: true as const } : {}) }) +
      ', ' +
      known.length +
      (known.length === 1 ? ' στρατιώτης' : ' στρατιώτες') +
      (held ? '. Έχουν ήδη ' + held + (held === 1 ? ' θέση' : ' θέσεις') + ' ως ' + dm(c.to) : ''),
    files: [],
  };
}
