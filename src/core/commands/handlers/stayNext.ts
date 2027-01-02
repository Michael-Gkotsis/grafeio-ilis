// Handler: «Πρότεινε για τις κενές» of «Επόμενη ομάδα» (Michael 3/12, main #526).
//
// Purpose: `handleStayNext`: fills only the empty seats of a «Ίδια άτομα» duty on the 1st day of its next period
//   (fairness order, first whoever is free on all the days, look-ahead of the month), then puts the same person on
//   the empty days of the period where every hard rule lets him. A seat with a person does not change, unless `replace` (R3-2, PR 2.4):
//   then a day that holds another man where the new one is free gets the new one (the screen asked first). `stayClashes`
//   lists those days. One undo.
// Does NOT: change a seat by hand (command `assign` with `toEnd`) or fill other duties.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: new command of main #526; the fill is the same `fillDay` with `only`.
// Covering test: test/stay-change.test.ts.
import { dm, type ISODate } from '../../lib/dates';
import { shortName } from '../../model/person';
import { personMap } from '../../duty/indexes';
import { blocksOf, rootOf } from '../../model/settingsAccess';
import { JOINT_LY, isLyId } from '../../model/splitLy';
import type { AppState } from '../../model/state';
import { fillDay } from '../../duty/autofill';
import { guardUnavailable } from '../../duty/dutyCheck';
import { withoutLimit } from '../../duty/dutyLimit';
import { postsOn } from '../../duty/posts';
import { stayPos } from '../../duty/stay';
import { stayFree } from '../../duty/stayFree';
import { setGuard } from '../guards';
import type { CommandOf, Ctx, Result } from '../types';

/** A day of the period that holds another man and would get the new one with `replace`. */
export interface StayClash {
  date: ISODate;
  /** The name of the man who holds the day now, and the one who would take it. */
  from: string;
  to: string;
}

/**
 * The days of the next period that hold another man where the proposal for the empty seats is free (R3-2).
 * @returns the days, or `[]` when the command would not run
 */
export function stayClashes(s: AppState, date: ISODate, block: string, today: ISODate): StayClash[] {
  try {
    return handle(s, { t: 'stayNext', date, block, replace: true }, { today } as Ctx).clash;
  } catch {
    return [];
  }
}

/** Handler of the command `stayNext`. */
export function handleStayNext(s: AppState, c: CommandOf<'stayNext'>, ctx: Ctx): Result {
  const { result } = handle(s, c, ctx);
  return result;
}

function handle(s: AppState, c: CommandOf<'stayNext'>, ctx: Ctx): { result: Result; clash: StayClash[] } {
  if (c.date < ctx.today) throw new Error('Η περίοδος έχει ήδη αρχίσει');
  // «ly» = both services, as a command of an older version sends it
  const both = (id: string) => c.block === JOINT_LY && isLyId(rootOf(s.settings, id));
  const posts = postsOn(s.settings, c.date).filter((x) => x.stay && (x.block === c.block || both(x.block!)));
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
  const empty: string[] = [];
  const clash: StayClash[] = [];
  const pm = personMap(s.people);
  const nameOf = (id: number) => (pm.get(id) ? shortName(pm.get(id)!) : '?');
  for (const x of posts) {
    const pid = only.has(x.k) ? r.guards[c.date]?.[x.k] : 0;
    if (!pid) {
      if (only.has(x.k)) empty.push(x.label);
      continue;
    }
    put++;
    for (const d of stayFree(next, x, c.date, pid).days.slice(1)) {
      const holder = next.guards[d]?.[x.k];
      if (holder === pid) continue;
      // every hard rule of the seat, on the calendar with the days already given (no rest rule inside the period);
      // only the limit of duties is waived for the team, as the fill does (@decision Michael, P-196 b)
      const why = withoutLimit(() => guardUnavailable(next, d, pid, x.k));
      if (!why && (!holder || c.replace)) {
        // R3-2: a day of another man changes only after the screen asked
        if (holder) clash.push({ date: d, from: nameOf(holder), to: nameOf(pid) });
        else days++;
        next = setGuard(next, d, x.k, pid);
      } else
        // P-196: a day that stays as it was is named with the reason (a name set by hand is not changed here)
        kept.push(dm(d) + ' (' + (why || 'το κρατά ' + nameOf(holder!)) + ')');
    }
  }
  if (!put)
    throw new Error('Κανείς δεν μπαίνει στις κενές θέσεις' + (r.warn.length ? ' (' + r.warn.join('· ') + ')' : ''));
  const found = blocksOf(s.settings).find((b) => b.id === c.block)?.name;
  const name = c.block === JOINT_LY ? 'Λ/Υ και Δ/Υ' : found || c.block;
  const result: Result = {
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
      (clash.length ? '. Άλλαξαν ' + clash.map((x) => dm(x.date) + ' (' + x.from + ')').join(', ') : '') +
      (empty.length ? '. Έμειναν κενές: ' + empty.join(', ') : '') +
      (kept.length ? '. Δεν άλλαξαν ' + kept.join(', ') : '') +
      (r.warn.length ? '. Χωρίς άλλη επιλογή: ' + r.warn.join('· ') : ''),
    files: ['Υπηρεσίες ' + dm(c.date), 'Έλεγχος υπηρεσιών'],
  };
  return { result, clash };
}
