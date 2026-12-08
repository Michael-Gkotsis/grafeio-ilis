// Handler: «Πρότεινε για τις κενές» of «Επόμενη ομάδα» (Michael 3/12, main #526).
//
// Purpose: `handleStayNext`: fills only the empty seats of a «Ίδια άτομα» duty on the 1st day of its next period
//   (fairness order, first whoever is free on all the days, look-ahead of the month), then puts the same person on
//   the empty days of the period where he is free. A seat with a person does not change. One undo.
// Does NOT: change a seat by hand (command `assign` with `toEnd`) or fill other duties.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: new command of main #526; the fill is the same `fillDay` with `only`.
// Covering test: test/stay-change.test.ts.
import { dm } from '../../lib/dates';
import { shortName } from '../../model/person';
import { personMap } from '../../duty/indexes';
import { blocksOf } from '../../model/settingsAccess';
import type { AppState } from '../../model/state';
import { fillDay } from '../../duty/autofill';
import { postsOn } from '../../duty/posts';
import { stayPos } from '../../duty/stay';
import { stayFree } from '../../duty/stayFree';
import { setGuard } from '../guards';
import type { CommandOf, Ctx, Result } from '../types';

/** Handler of the command `stayNext`. */
export function handleStayNext(s: AppState, c: CommandOf<'stayNext'>, ctx: Ctx): Result {
  if (c.date < ctx.today) throw new Error('Η περίοδος έχει ήδη αρχίσει');
  const posts = postsOn(s.settings, c.date).filter((x) => x.block === c.block && x.stay);
  const ps = posts.length ? stayPos(posts[0].stay, c.date) : null;
  if (ps?.n !== 1) throw new Error('Η μέρα δεν είναι η πρώτη μιας περιόδου «ίδια άτομα»');
  const g0 = s.guards[c.date] || {};
  const only = new Set(posts.filter((x) => !g0[x.k]).map((x) => x.k));
  if (!only.size) throw new Error('Δεν υπάρχουν κενές θέσεις στην επόμενη ομάδα');
  const r = fillDay(s, c.date, null, undefined, only); // with the look-ahead of the month, as every fill
  let next: AppState = { ...s, guards: r.guards };
  let put = 0;
  let days = 0;
  const kept: string[] = [];
  const pm = personMap(s.people);
  for (const x of posts) {
    const pid = only.has(x.k) ? r.guards[c.date]?.[x.k] : 0;
    if (!pid) continue;
    put++;
    const f = stayFree(next, x, c.date, pid);
    for (let i = 1; i < f.days.length; i++) {
      const holder = next.guards[f.days[i]]?.[x.k];
      if (f.free[i] && !holder) {
        next = setGuard(next, f.days[i], x.k, pid);
        days++;
      } else if (holder !== pid)
        // P-196: a day that stays as it was is named with the reason (a name set by hand is not changed here)
        kept.push(dm(f.days[i]) + ' (' + (f.why[i] || 'το κρατά ' + shortName(pm.get(holder!)!)) + ')');
    }
  }
  if (!put)
    throw new Error('Κανείς δεν μπαίνει στις κενές θέσεις' + (r.warn.length ? ' (' + r.warn.join('· ') + ')' : ''));
  const name = blocksOf(s.settings).find((b) => b.id === c.block)?.name || c.block;
  return {
    state: next,
    text:
      'Υπηρεσίες ' +
      dm(c.date) +
      ': επόμενη ομάδα, ' +
      name +
      ', ' +
      put +
      (put === 1 ? ' θέση' : ' θέσεις') +
      (days ? ' και ' + days + (days === 1 ? ' μέρα' : ' μέρες') + ' της περιόδου' : '') +
      (kept.length ? '. Δεν άλλαξαν ' + kept.join(', ') : '') +
      (r.warn.length ? '. Χωρίς άλλη επιλογή: ' + r.warn.join('· ') : ''),
    files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'],
  };
}
