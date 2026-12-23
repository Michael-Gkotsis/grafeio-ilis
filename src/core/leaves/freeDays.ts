// The days of a leave that use none of his days: holidays at its two ends.
//
// Purpose: `edgeDays` (the non-working days at the start and at the end), `chargedDays`, `keptFree` (when a leave gets
//   shorter or longer by a command).
// Does NOT: count travel days (the clerk types them) or judge a leave (check.ts).
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: ΚΥΑ 2016, άρθρο 44 παρ. 3 and άρθρο 40 παρ. 9: these days are not charged.
// @decision Michael 23/12 (ΦΕΚ proposal 8).
// Covering test: test/leave-free-days.test.ts.
import { isHol } from '../duty/holidays';
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import type { Settings } from '../model/settings';
import type { Status } from '../model/status';

/** Travel days the clerk may add on top of the holidays before the window warns. */
export const TRAVEL_DAYS = 2;

/** The days of `from`–`to` in order; empty when the range is wrong. */
const daysOf = (from: ISODate, to: ISODate): ISODate[] => {
  const n = from && to && to >= from ? daysBetween(from, to) : 0;
  return Array.from({ length: n }, (_, i) => addDays(from, i));
};

/**
 * The non-working days (Σάββατο, Κυριακή, holiday) at the start and at the end of a leave, not inside it. Every day when
 * all of it is non-working.
 */
export function edgeDays(s: Settings, from: ISODate, to: ISODate): ISODate[] {
  const days = daysOf(from, to);
  const first = days.findIndex((d) => !isHol(s, d));
  if (first < 0) return days;
  const last = days.length - 1 - [...days].reverse().findIndex((d) => !isHol(s, d));
  return [...days.slice(0, first), ...days.slice(last + 1)];
}

/** Calendar days minus the free ones, never below 0. */
export const chargedDays = (from: ISODate, to: ISODate, free = 0): number =>
  Math.max(0, daysBetween(from, to) - Math.max(0, free));

/**
 * `free` of a leave whose days changed: the holidays of the new range when the old number was exactly those of the old
 * range, else the old number; never more than the new days. 0 = none.
 */
export function freeAfter(
  s: Settings,
  old: Pick<Status, 'from' | 'to' | 'free'>,
  next: Pick<Status, 'from' | 'to'>,
): number {
  if (!old.free) return 0;
  const days = daysOf(next.from, next.to).length;
  const wasEdge = old.free === edgeDays(s, old.from, old.to).length;
  return Math.min(days, wasEdge ? edgeDays(s, next.from, next.to).length : old.free);
}

/** `next` (a cut or changed copy of `old`) with its `free` counted again. */
export function keptFree(s: Settings, old: Status, next: Status, most = Number.POSITIVE_INFINITY): Status {
  if (!old.free) return next;
  const free = Math.min(most, freeAfter(s, old, next));
  const out: Status = { ...next, free };
  if (free <= 0) delete out.free;
  return out;
}
