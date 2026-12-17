// The exact discharge day of a soldier (G2).
//
// Purpose: `dischargeDay` = enlistment + months of service − 1 day + the days that do not count as service, ± the hand change.
// Does NOT: show the day, make a «Λήξεις» row or move the ΕΣΣΟ discharge (the old month `personDischarge` stays as it is).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: the app showed only the month of the ΕΣΣΟ; the day depends on the days that do not count (λιποταξία, αδικαιολόγητη
//   απουσία, άγνοια, Αναρρωτική over its rule).
// Covering test: test/leave-rules.test.ts.
import { addDays, dmy, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { addMonths } from './months';
import { enlistOf, notServiceParts, serveMonths } from './service';

/** The day and the lines that explain it («16/01/2027 + 8 μήνες», «+ 3 μέρες που δεν μετρούν ως θητεία»). */
export interface Discharge {
  on: ISODate;
  why: string[];
}

/**
 * The discharge day. `dischargeFix.on` (typed by hand) always wins. Else it is `enlist` + service months − 1 day (month rule of
 * `addMonths`), moved later by the days that do not count as service up to the moved day (found again until the day is steady),
 * + `dischargeFix.days` (may be negative). null when his enlistment day is not known.
 */
export function dischargeDay(s: Pick<AppState, 'statuses' | 'people' | 'settings'>, p: Person): Discharge | null {
  const fix = p.dischargeFix;
  if (fix?.on) return { on: fix.on, why: ['Μέρα που γράφτηκε με το χέρι' + (fix.why ? ' (' + fix.why + ')' : '')] };
  const enlist = enlistOf(p, s);
  if (!enlist) return null;
  const months = serveMonths(p);
  const base = addDays(addMonths(enlist, months), -1);
  let parts = notServiceParts(s, p.id, '0001-01-01', base);
  for (let i = 0; i < 6; i++) {
    const next = notServiceParts(s, p.id, '0001-01-01', addDays(base, parts.typed + parts.excess));
    if (next.typed === parts.typed && next.excess === parts.excess) break;
    parts = next;
  }
  const hand = fix?.days || 0;
  const why = [dmy(enlist) + ' + ' + months + ' μήνες'];
  if (parts.typed) why.push('+ ' + parts.typed + ' μέρες απουσίας που δεν μετρούν ως θητεία');
  if (parts.excess) why.push('+ ' + parts.excess + ' μέρες αναρρωτικής πάνω από τον κανόνα');
  if (hand)
    why.push((hand > 0 ? '+ ' : '− ') + Math.abs(hand) + ' μέρες με το χέρι' + (fix?.why ? ' (' + fix.why + ')' : ''));
  return { on: addDays(base, parts.typed + parts.excess + hand), why };
}
