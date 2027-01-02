// Handler: «Ξαναγέμισε αυτές» of the seats that break a rule or whose holder left (sim findings P-160, P-167).
//
// Purpose: `handleRefillBroken` (the command `refillBroken`): for each day in order, empties only the listed seats and fills
//   them again with the normal fill (`fillDay` with `only`: same rules, fairness and look-ahead). One undo.
// Does NOT: judge which seats break a rule (`core/duty/ruleBreaks.ts`: the screen sends the ticked ones), touch another seat
//   of the day, or change a day before today.
// Owner layer: core/commands (pure: no fs, no Electron, no React).
// Why: a rule changed after the month was filled; each seat cost 4-5 actions by hand. Like `stayNext` the new state is the
//   result of `fillDay`, so the undo patch is the same shape as every other change of `guards`.
// Covering test: test/refill-broken.test.ts.
import { dm, dow, type ISODate } from '../../lib/dates';
import type { Guards } from '../../model/dutyRules';
import type { AppState } from '../../model/state';
import { fillDay } from '../../duty/autofill';
import { seatMap } from '../../duty/indexes';
import { postsOn } from '../../duty/posts';
import { shortName } from '../../model/person';
import type { CommandOf, Ctx, Result } from '../types';

const NAMED = 3; // the empty seats named in the text; the rest is «…»
const CHANGED = 5; // the changed seats named in the text; the rest is «και N ακόμα»

// The same part as the day fill writes, in the form the screen reads (entities/fill-warn `splitFill`).
const withWarn = (text: string, warn: string[]) =>
  warn.length ? text.replace(/\.$/, '') + '. Χωρίς άλλη επιλογή: ' + warn.join('· ') : text;

/**
 * Handler of the command `refillBroken` (`seats` = `{date, k}` of filled soldier seats, any order).
 * A past day is refused, a seat that is empty now is ignored.
 * @see test/refill-broken.test.ts
 */
export function handleRefillBroken(s: AppState, c: CommandOf<'refillBroken'>, ctx: Ctx): Result {
  if (c.seats.some((x) => x.date < ctx.today)) throw new Error('Μια μέρα έχει περάσει: δεν αλλάζει');
  const byDay = new Map<ISODate, Set<string>>();
  for (const { date, k } of c.seats)
    if (s.guards[date]?.[k] && postsOn(s.settings, date).some((x) => x.k === k))
      byDay.set(date, (byDay.get(date) || new Set<string>()).add(k));
  if (!byDay.size) throw new Error('Οι θέσεις δεν έχουν πια άτομο');
  let w = s;
  let done = 0;
  const left: string[] = [];
  const changed: string[] = [];
  const warn: string[] = [];
  // also a cadre member and a deleted man (their names are not in `people`)
  const pm = seatMap(s);
  const nameOf = (id: number | undefined) => (id && pm.get(id) ? shortName(pm.get(id)!) : '?');
  for (const date of [...byDay.keys()].sort()) {
    const only = byDay.get(date)!;
    const day = Object.fromEntries(Object.entries(w.guards[date] || {}).filter(([k]) => !only.has(k)));
    const r = fillDay({ ...w, guards: { ...w.guards, [date]: day } }, date, null, undefined, only);
    const guards: Guards = r.guards;
    w = { ...w, guards };
    // over several days each warning says its day (the fill names it only for some)
    warn.push(...r.warn.map((x) => (byDay.size > 1 && !/^\d{2}\/\d{2}/.test(x) ? dm(date) + ' ' + x : x)));
    for (const k of only) {
      const label = postsOn(w.settings, date).find((x) => x.k === k)?.label || k;
      const was = s.guards[date]?.[k];
      const now = guards[date]?.[k];
      if (now) done++;
      else left.push(dow(date) + ' ' + dm(date) + ' ' + label);
      // P-218 (c): who changed, so the sergeant need not open each day
      if (now && now !== was) changed.push(label + ' ' + dm(date) + ': ' + nameOf(now) + ' αντί για ' + nameOf(was));
    }
  }
  const dates = [...byDay.keys()].sort();
  const named = left.slice(0, NAMED).join(', ') + (left.length > NAMED ? ', …' : '');
  return {
    state: w,
    text: withWarn(
      (done === 1 ? 'Ξαναγέμισε 1 θέση.' : 'Ξαναγέμισαν ' + done + ' θέσεις.') +
      (changed.length
        ? ' ' +
          changed.slice(0, CHANGED).join(' · ') +
          (changed.length > CHANGED ? ' · και ' + (changed.length - CHANGED) + ' ακόμα' : '') +
          '.'
        : '') +
      (left.length
        ? ' ' +
          (left.length === 1 ? '1 έμεινε κενή' : left.length + ' έμειναν κενές') +
          ' (' +
          named +
          '): κανείς δεν μπορεί.'
        : ''),
      warn,
    ),
    files: dates.map((d) => 'Υπηρεσίες ' + dm(d)).concat('Έλεγχος υπηρεσιών'),
  };
}
