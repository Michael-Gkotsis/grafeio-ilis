// Which year pays for the days of a cadre leave that is being written.
//
// Purpose: `leavePaidBy` = the days of the leave per year, and `leavePaidText` = the line of the window and of the plan
//   (also the other leaves whose paying year changes).
// Does NOT: warn (leaveNotes.ts) or count a balance (balance.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// @decision Michael 25/12: last year's days go first (leaveCarry.ts), so the clerk sees which year a leave takes from.
// Covering test: test/cadre-leave-carry.test.ts, test/cadre-leave-paid-line.test.ts.
import { dm } from '../lib/dates';
import type { CadreAbs, LeaveQuota } from '../model/cadreRecord';
import {
  absOf,
  carrySourceOf,
  daysTxt,
  leaveCfgOf,
  usesQuota,
  withCand,
  type BalState,
  type LeaveCand,
} from './balance';
import { carryLimit, yearCarry } from './leaveCarry';
import { daysCharged } from './leaveDays';

/** One leave in one calendar year: its charged days there, and how many of them last year pays. */
interface Share {
  days: number;
  prev: number;
}

/** The leaves of `abs` that use the quota, in `year`: last year's used days go to them in the order of their dates. */
function sharesOf(s: BalState, cid: string, q: LeaveQuota, abs: CadreAbs[], year: number): Map<CadreAbs, Share> {
  let left = yearCarry(carrySourceOf(s, cid, q, abs), year).used;
  const limit = carryLimit(s.settings, q, year);
  const working = leaveCfgOf(s.settings).count === 'working';
  const uses = abs.filter((a) => usesQuota(q, a.kind, s.settings.lists));
  return new Map(
    uses
      .sort((a, b) => a.from.localeCompare(b.from))
      .map((a) => {
        const early = limit ? daysCharged(a, year + '-01-01', limit, working, s.settings) : 0;
        const prev = Math.min(left, early);
        left -= prev;
        return [a, { days: daysCharged(a, year + '-01-01', year + '-12-31', working, s.settings), prev }];
      }),
  );
}

// the Κανονική quota that `kind` uses: only it takes days from last year
const carryQuota = (s: BalState, kind: string): LeaveQuota | undefined => {
  const q = leaveCfgOf(s.settings).quotas.find((x) => usesQuota(x, kind, s.settings.lists));
  return q?.kinds.includes('ka') ? q : undefined;
};

/**
 * `{ year, days }` for each year that pays any day of `cand`, oldest first; the days add up to the days of `cand`. Empty
 * for a kind that takes no days from last year (only the Κανονική does).
 */
export function leavePaidBy(s: BalState, cid: string, cand: LeaveCand): { year: number; days: number }[] {
  const q = carryQuota(s, cand.kind);
  if (!q || cand.to < cand.from) return [];
  const after = withCand(s, cid, cand);
  const mine = after[after.length - 1];
  const paid = new Map<number, number>();
  const add = (year: number, days: number) => days > 0 && paid.set(year, (paid.get(year) || 0) + days);
  for (let y = +cand.from.slice(0, 4); y <= +cand.to.slice(0, 4); y++) {
    const share = sharesOf(s, cid, q, after, y).get(mine)!;
    add(y - 1, share.prev);
    add(y, share.days - share.prev);
  }
  return [...paid].map(([year, days]) => ({ year, days }));
}

const daysWord = (n: number): string => daysTxt(n) + (n === 1 ? ' μέρα' : ' μέρες');

/**
 * One sentence for each OTHER leave that changes the year that pays it once `cand` is written: a December leave takes
 * days of the old year that a January one had used.
 */
function movedLines(s: BalState, cid: string, cand: LeaveCand): string[] {
  const q = carryQuota(s, cand.kind);
  if (!q || cand.to < cand.from) return [];
  const after = withCand(s, cid, cand);
  const now = absOf(s, cid);
  const last = Math.max(+cand.to.slice(0, 4), ...after.map((a) => +a.to.slice(0, 4)));
  return Array.from({ length: last - +cand.from.slice(0, 4) + 1 }, (_, i) => +cand.from.slice(0, 4) + i).flatMap(
    (year) => {
      const was = sharesOf(s, cid, q, now, year);
      return [...sharesOf(s, cid, q, after, year)].flatMap(([a, is]) => {
        // a leave that `cand` cuts or replaces is not here: it is a new object
        const before = was.get(a);
        if (!before || before.prev === is.prev) return [];
        const less = is.prev < before.prev;
        const count = less ? is.days - is.prev : is.prev;
        return [
          'Η άδεια από ' + dm(a.from) + ' μετρά πια ' + daysWord(count) + ' από το ' + (less ? year : year - 1) + '.',
        ];
      });
    },
  );
}

/**
 * «Μετρά: 1 μέρα από το 2026, 2 από το 2027.» (not when every day counts in the year it falls in), then the other leaves
 * whose year changes; null when there is nothing to say.
 */
export function leavePaidText(s: BalState, cid: string, cand: LeaveCand): string | null {
  const paid = leavePaidBy(s, cid, cand);
  const oneYear = cand.from.slice(0, 4) === cand.to.slice(0, 4);
  const own = paid.length && !(oneYear && paid.length === 1 && paid[0].year === +cand.from.slice(0, 4));
  const parts = paid.map((p, i) => (i ? daysTxt(p.days) : daysWord(p.days)) + ' από το ' + p.year);
  const lines = [...(own ? ['Μετρά: ' + parts.join(', ') + '.'] : []), ...movedLines(s, cid, cand)];
  return lines.length ? lines.join(' ') : null;
}
