// The days a cadre leave charges, and what happens to the free days when it is cut.
//
// Purpose: `daysInYear`, `daysCharged` (with `CadreAbs.free`), `proposedCadreFree` (the edge days of a new leave),
//   `keptAbsFree` / `cutParts` (every place that cuts or changes an absence counts `free` again), `keepOutside`.
// Does NOT: compute a balance (balance.ts) or judge a leave (leaveNotes.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React). Why: split from balance.ts (file size limit).
// @decision Michael 23/12 (ΦΕΚ proposal 8 for στελέχη).
// Covering test: test/cadre-leave-free.test.ts.
import { addDays, daysBetween, type ISODate } from '../lib/dates';
import { isHol } from '../duty/holidays';
import { edgeDays, freeAfter } from '../leaves/freeDays';
import type { CadreAbs, CadreLeaveCfg } from '../model/cadreRecord';
import type { Settings } from '../model/settings';
import { cadreFreeAllowed } from './leaveRules';

type Range = Pick<CadreAbs, 'from' | 'to' | 'free'>;

// calendar days of from–to, 0 when empty
const span = (from: ISODate, to: ISODate): number => (to >= from ? daysBetween(from, to) : 0);

// how many of the record's free days fall in lo–hi. Free are first the non-working days at the start, then the ones at the
// end, and what is left (travel) follows the start: a leave 31/12–02/01 with 2 free days charges 31/12, not 02/01
function freeIn(a: Range, lo: ISODate, hi: ISODate, settings: Settings): number {
  if (!a.free) return 0;
  const len = span(a.from, a.to);
  if (lo <= a.from && hi >= a.to) return Math.min(a.free, len);
  const edge = edgeDays(settings, a.from, a.to);
  const lead = edge.filter((d, i) => d === addDays(a.from, i)).length;
  const tail = Math.min(Math.max(0, a.free - lead), edge.length - lead);
  const head = a.free - tail;
  const upTo = (n: number) => Math.min(n, head) + Math.max(0, n - Math.max(head, len - tail));
  return upTo(span(a.from, hi)) - upTo(span(a.from, addDays(lo, -1)));
}

/**
 * The days of `a` between `lo` and `hi` that count: calendar days less the free ones, or, with `working`, the days that
 * are no Σάββατο, Κυριακή or holiday (free days are then never counted anyway). Never below 0.
 */
export function daysCharged(a: Range, lo: ISODate, hi: ISODate, working: boolean, settings: Settings): number {
  const from = a.from > lo ? a.from : lo;
  const to = a.to < hi ? a.to : hi;
  if (to < from) return 0;
  if (!working) return Math.max(0, span(from, to) - freeIn(a, from, to, settings));
  let n = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) if (!isHol(settings, d)) n++;
  return n;
}

/** The days a status uses in one year, as the unit counts them ('calendar' or 'working'). */
export function daysInYear(a: Range, year: number, count: CadreLeaveCfg['count'], settings: Settings): number {
  return daysCharged(a, year + '-01-01', year + '-12-31', count === 'working', settings);
}

/** The free days a new leave of `kind` gets by itself: the non-working days at its two ends, or 0. */
export function proposedCadreFree(settings: Settings, kind: string, from: ISODate, to: ISODate): number {
  return cadreFreeAllowed(settings, kind) && to >= from ? edgeDays(settings, from, to).length : 0;
}

/** `next` (a cut or changed copy of `old`) with its `free` counted again, never more than `most`. */
export function keptAbsFree(
  settings: Settings,
  old: CadreAbs,
  next: CadreAbs,
  most = Number.POSITIVE_INFINITY,
): CadreAbs {
  if (!old.free) return next;
  const free = Math.min(most, freeAfter(settings, old, next));
  const out: CadreAbs = { ...next, free };
  if (free <= 0) delete out.free;
  return out;
}

/** The parts left of one record: together they never have more free days than the whole had. */
export function cutParts(settings: Settings, old: CadreAbs, parts: CadreAbs[]): CadreAbs[] {
  let most = old.free || 0;
  return parts.map((part) => {
    const n = keptAbsFree(settings, old, part, most);
    most -= n.free || 0;
    return n;
  });
}

/**
 * The old absences once the candidate is written, as the command `addCadreAbs` with «replace» does: an old one loses ONLY
 * the days that fall on the new one and keeps what is left on both sides (sweep 17/11). The candidate's own id goes.
 */
export function keepOutside(
  settings: Settings,
  old: CadreAbs[],
  cand: { id?: string; from: ISODate; to: ISODate },
): CadreAbs[] {
  return old.flatMap((a) => {
    if (a.id === cand.id && cand.id) return [];
    if (!(a.from <= cand.to && cand.from <= a.to)) return [a];
    const parts: CadreAbs[] = [];
    if (a.from < cand.from) parts.push({ ...a, to: addDays(cand.from, -1) });
    if (a.to > cand.to) parts.push({ ...a, from: addDays(cand.to, 1) });
    return cutParts(settings, a, parts);
  });
}
