// Check of the hours of a status.
//
// Purpose: `checkTimes`: hours only for the kinds that have hours (leave, hospital, ΣΤΕΠ), as ΩΩ:ΛΛ; on the same day
//   the return is after the departure; no return hour without an end date.
// Does NOT: save the status.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: Used by `declare`, `setTimes` and `endLeave`. `checkPre` checks the early departure («προαναχώρηση») of a
//   soldier's leave (Michael, 28/11).
// Covering tests: test/leave-hours.test.ts, test/open-declare.test.ts, test/proanaxorisi.test.ts.
import { daysBetween, dm, type ISODate } from '../lib/dates';
import type { TypeKey } from '../model/status';
import { hasTimes, mins, timeNames } from '../statuses/hours';
import { normTime } from '../lib/time';

/**
 * Hours: only for the kinds with hours (leaves, hospital, ΣΤΕΠ, hours.ts), as ΩΩ:ΛΛ; on the same day the return is
 * after the departure. Without an end there is no return hour.
 */
export function checkTimes(c: {
  type: TypeKey;
  from: ISODate;
  to: ISODate;
  fromTime?: string;
  toTime?: string;
  open?: boolean;
}): { fromTime?: string; toTime?: string } {
  if (!hasTimes(c.type)) return {};
  const f = normTime(c.fromTime),
    t = c.open ? '' : normTime(c.toTime),
    n = timeNames(c.type);
  if (f == null) throw new Error('Η ώρα ' + n.fromG + ' «' + c.fromTime + '» δεν διαβάζεται. Γράψε π.χ. 14:00.');
  if (t == null) throw new Error('Η ώρα ' + n.toG + ' «' + c.toTime + '» δεν διαβάζεται. Γράψε π.χ. 22:00.');
  if (f && t && c.from === c.to && mins(t) <= mins(f))
    throw new Error('Την ίδια μέρα η ' + n.to + ' (' + t + ') πρέπει να είναι μετά την ' + n.from + ' (' + f + ')');
  return { ...(f ? { fromTime: f } : {}), ...(t ? { toTime: t } : {}) };
}

/**
 * Early departure: only for a soldier's leave and honorary leave. `c.from` = the day he leaves, `c.leaveFrom` = the
 * official first day. It exists only when the official day is after the departure (the same day = no early
 * departure), and at most 3 days before it (guards against a typing error).
 * @decision Michael 28/11
 */
export function checkPre(c: { type: TypeKey; from: ISODate; to: ISODate; leaveFrom?: ISODate }): {
  leaveFrom?: ISODate;
} {
  if (!c.leaveFrom || (c.type !== 'LEAVE' && c.type !== 'HON')) return {};
  if (!/^\d{4}-\d{2}-\d{2}$/.test(c.leaveFrom)) throw new Error('Διάλεξε ημερομηνία για την πρώτη μέρα της άδειας');
  if (c.leaveFrom === c.from) return {};
  if (c.leaveFrom < c.from)
    throw new Error(
      'Η ημερομηνία προαναχώρησης (' +
        dm(c.from) +
        ') πρέπει να είναι πριν από την πρώτη μέρα της άδειας (' +
        dm(c.leaveFrom) +
        ')',
    );
  if (c.leaveFrom > c.to) throw new Error('Η πρώτη μέρα της άδειας είναι μετά το «έως»');
  if (daysBetween(c.from, c.leaveFrom) - 1 > 3)
    throw new Error('Η προαναχώρηση μπορεί να είναι ως 3 μέρες πριν από την πρώτη μέρα της άδειας');
  return { leaveFrom: c.leaveFrom };
}
