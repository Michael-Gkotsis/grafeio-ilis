// The exact discharge day of a soldier (G2).
//
// Purpose: `dischargeDay` = enlistment + months of service + the days that do not count as service, ± the hand change.
// Does NOT: show the day, make a «Λήξεις» row or move the ΕΣΣΟ discharge (the old month `personDischarge` stays as it is).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: the app showed only the month of the ΕΣΣΟ; the day depends on the days that do not count (λιποταξία, αδικαιολόγητη
//   απουσία, άγνοια, Αναρρωτική over its rule, φυλάκιση over 20 days).
// Law: ν. 5265/2026, άρθρο 203 παρ. 2: the day of enlistment counts as service, the day of discharge does not.
// @decision Michael 23/12: enlisted 10/02/2026 for 12 months = the απολυτήριο says 10/02/2027 (before: 09/02).
// Covering test: test/leave-rules.test.ts.
import { addDays, dmy, type ISODate } from '../lib/dates';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { addMonths } from './months';
import { leaveSetOf } from './sets';
import { enlistOf, JAIL_FREE, notServiceParts, serveMonths } from './service';

/** The day and the lines that explain it («16/01/2027 + 8 μήνες», «+ 3 μέρες που δεν μετρούν ως θητεία»). */
export interface Discharge {
  on: ISODate;
  why: string[];
}

/**
 * The discharge day. `dischargeFix.on` (typed by hand) always wins. Else it is `enlist` + service months (month rule of
 * `addMonths`), moved later by the days that do not count as service up to the moved day (found again until the day is steady),
 * + `dischargeFix.days` (may be negative). null when his enlistment day is not known, and for an
 * ΕΠΟΠ or ΟΒΑ (he has no θητεία to finish) with no day typed by hand.
 */
export function dischargeDay(s: Pick<AppState, 'statuses' | 'people' | 'settings'>, p: Person): Discharge | null {
  const fix = p.dischargeFix;
  if (fix?.on) return { on: fix.on, why: ['Μέρα που γράφτηκε με το χέρι' + (fix.why ? ' (' + fix.why + ')' : '')] };
  const enlist = enlistOf(p, s);
  if (!enlist || leaveSetOf(p, s.settings.lists) !== 'con') return null;
  const months = serveMonths(p);
  const base = addMonths(enlist, months);
  // the last day of service is the day before the discharge
  const lostUntil = (on: ISODate) => notServiceParts(s, p.id, '0001-01-01', addDays(on, -1));
  const sum = (x: ReturnType<typeof lostUntil>) => x.typed + x.excess + x.jail;
  let parts = lostUntil(base);
  for (let i = 0; i < 6; i++) {
    const next = lostUntil(addDays(base, sum(parts)));
    if (sum(next) === sum(parts)) break;
    parts = next;
  }
  const hand = fix?.days || 0;
  const why = [dmy(enlist) + ' + ' + months + ' μήνες'];
  if (parts.typed) why.push('+ ' + parts.typed + ' μέρες απουσίας που δεν μετρούν ως θητεία');
  if (parts.excess) why.push('+ ' + parts.excess + ' μέρες αναρρωτικής πάνω από τον κανόνα');
  if (parts.jail)
    why.push(
      '+ ' +
        parts.jail +
        (parts.jail === 1 ? ' μέρα' : ' μέρες') +
        ' φυλάκισης πάνω από τις ' +
        (s.settings.jailFree ?? JAIL_FREE),
    );
  if (hand)
    why.push((hand > 0 ? '+ ' : '− ') + Math.abs(hand) + ' μέρες με το χέρι' + (fix?.why ? ' (' + fix.why + ')' : ''));
  return { on: addDays(base, sum(parts) + hand), why };
}
