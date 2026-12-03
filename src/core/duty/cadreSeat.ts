// A cadre member in a soldiers' post: what the cadre schedule says about the day, as a warning.
//
// Purpose: `rosterSameDay` (he has a duty of the cadre schedule that day) and `seatBlock` (what the cadre schedule would
//   refuse for the day: rest, «Δεν θέλει υπηρεσία», light duty, weekday). Both are ⚠ warnings, never a block.
// Does NOT: refuse anything (the callers decide), or build the cadre schedule (core/cadre/dutyEligible.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: here and not in core/cadre, because core/cadre depends on core/duty.
// Covering test: test/audit-1811-phase2.test.ts.
import { addDays, dm, dmy, weekday, type ISODate } from '../lib/dates';
import type { Cadre } from '../model/cadreRecord';
import type { AppState } from '../model/state';
import { cadreOf } from './indexes';

const DOW_LOW = ['κυριακή', 'δευτέρα', 'τρίτη', 'τετάρτη', 'πέμπτη', 'παρασκευή', 'σάββατο'];

/**
 * ⚠ for a cadre member who has a duty of the cadre schedule the same day: a warning without a reason (it does not block,
 * like a 2nd duty). Null for a soldier or without such a duty.
 */
export function rosterSameDay(s: AppState, date: ISODate, pid: number): string | null {
  const cd = pid < 0 ? cadreOf(s, pid) : undefined;
  if (!cd) return null;
  const same = (s.cadreDuties || []).filter((x) => x.cid === cd.id && x.date === date && !x.via); // via = the same post, already counted in the posts
  if (!same.length) return null;
  const svcs = (s.settings.cadreDuty?.groups || []).flatMap((g) => g.services || []);
  return (
    'Έχει ήδη υπηρεσία ' +
    same.map((y) => svcs.find((v) => v.id === y.svc)?.name || y.svc).join(', ') +
    ' αυτή τη μέρα (πρόγραμμα στελεχών)'
  );
}

/**
 * What the cadre schedule (core/cadre/dutyEligible.ts) would refuse on `date`, as a ⚠ and not as a block: a post is
 * not a duty of the schedule, so «μόνο» and «όχι 24ωρες» always apply. Rest: the same rule as the schedule (days before
 * and after).
 * @decision Michael 17/11: cadre duties and soldiers' posts count together.
 */
export function seatBlock(s: AppState, c: Cadre, date: ISODate): string | null {
  const p = s.cadreDutyOf?.[c.id] || {};
  const until = (u?: { until?: ISODate }) => (u?.until ? ' ως ' + dmy(u.until) : '');
  const ok = (u?: { until?: ISODate }) => !!u && (!u.until || date <= u.until);
  const nd = (s.cadreNoDuty || []).find((x) => x.cid === c.id && x.from <= date && date <= x.to);
  if (nd) return 'Δεν θέλει υπηρεσία' + (nd.note ? ' (' + nd.note + ')' : '');
  if (p.noDow?.includes(weekday(date))) return 'Δεν θέλει ' + DOW_LOW[weekday(date)];
  if (p.none && ok(p.none)) return 'Ελαφράς: καμία υπηρεσία' + until(p.none);
  const svcs = (s.settings.cadreDuty?.groups || []).flatMap((g) => g.services || []);
  if (p.only && ok(p.only))
    return (
      'Ελαφράς: μόνο ' +
      p.only.services.map((id) => svcs.find((v) => v.id === id)?.short || id).join(', ') +
      until(p.only)
    );
  if (p.no24 && ok(p.no24)) return 'Όχι 24ωρες' + (p.no24.why ? ' (' + p.no24.why + ')' : '') + until(p.no24);
  const mine = (s.cadreDuties || []).filter((x) => x.cid === c.id);
  if (!mine.length) return null;
  const rest = s.settings.cadreDuty?.rest;
  const n = typeof rest === 'number' && Number.isFinite(rest) && rest >= 0 ? Math.floor(rest) : 1;
  for (let k = 1; k <= n; k++)
    for (const d of [addDays(date, -k), addDays(date, k)])
      if (mine.some((x) => x.date === d)) return 'Ανάπαυση: έχει υπηρεσία ' + dm(d) + ' (πρόγραμμα στελεχών)';
  return null;
}
