// Which year pays for the days of a cadre leave that is being written.
//
// Purpose: `leavePaidBy` = the days of the leave per year, and `leavePaidText` = the line of the window and of the plan.
// Does NOT: warn (leaveNotes.ts) or count a balance (balance.ts).
// Owner layer: core/cadre (pure: no fs, no Electron, no React).
// @decision Michael 25/12: last year's days go first (leaveCarry.ts), so the clerk sees which year a leave takes from.
// Covering test: test/cadre-leave-carry.test.ts.
import type { CadreAbs } from '../model/cadreRecord';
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
import { yearCarry } from './leaveCarry';
import { keepOutside } from './leaveDays';

/**
 * `{ year, days }` for each year that pays any day of `cand`, oldest first. Empty for a kind that takes no days from last
 * year (only the Κανονική does).
 */
export function leavePaidBy(s: BalState, cid: string, cand: LeaveCand): { year: number; days: number }[] {
  if (cand.to < cand.from) return [];
  const q = leaveCfgOf(s.settings).quotas.find((x) => usesQuota(x, cand.kind, s.settings.lists));
  if (!q?.kinds.includes('ka')) return [];
  const first = +cand.from.slice(0, 4) - 1;
  const years = Array.from({ length: +cand.to.slice(0, 4) - first + 1 }, (_, i) => first + i);
  const paid = (abs: CadreAbs[]) => {
    const src = carrySourceOf(s, cid, q, abs);
    return years.map((y) => {
      const c = yearCarry(src, y);
      return src.total(y) - c.used + c.next;
    });
  };
  const before = paid(keepOutside(s.settings, absOf(s, cid), cand));
  return paid(withCand(s, cid, cand)).flatMap((n, i) => {
    const days = n - before[i];
    return days > 0 ? [{ year: years[i], days }] : [];
  });
}

/** «Μετρά: 1 μέρα από το 2026, 2 από το 2027.», or null when every day counts in the year it falls in. */
export function leavePaidText(s: BalState, cid: string, cand: LeaveCand): string | null {
  const paid = leavePaidBy(s, cid, cand);
  const oneYear = cand.from.slice(0, 4) === cand.to.slice(0, 4);
  if (!paid.length || (oneYear && paid.length === 1 && paid[0].year === +cand.from.slice(0, 4))) return null;
  const parts = paid.map(
    (p, i) => daysTxt(p.days) + (i ? '' : p.days === 1 ? ' μέρα' : ' μέρες') + ' από το ' + p.year,
  );
  return 'Μετρά: ' + parts.join(', ') + '.';
}
