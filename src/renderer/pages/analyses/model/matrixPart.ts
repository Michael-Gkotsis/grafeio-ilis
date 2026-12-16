// A month or a week that is only partly inside the range of the question: its numbers must not look «low».
//
// Purpose: pure `partOf(q, dim, key)` = the words «μέρος του μήνα (01/12–15/12)» for a group of a date field cut by month
//   or week when the range starts after its first day or ends before its last day; null for every other group.
// Does NOT: change a number (the engine counted the days of the range) or colour anything (matrix.ts leaves such a
//   cell out of the colour range and the table draws it grey).
// Owner layer: renderer/pages/analyses. Why: Δεκέμβριος with 15 days has fewer duties than Νοέμβριος with 30; the table
//   says so instead of letting the colour say «λίγα» (mockup c1, honesty rule).
// Covering test: test/analyses-matrix.test.ts.
import { addDays, dm, type ISODate } from '../../../../core/lib/dates';
import type { Query } from '../../../../core/analytics/types';
import { fieldOf } from './words';

const MONTH_KEY = /^\d{4}-\d{2}$/;
const DAY_KEY = /^\d{4}-\d{2}-\d{2}$/;
const lastOfMonth = (key: string): ISODate => {
  const y = +key.slice(0, 4);
  const m = +key.slice(5, 7);
  return `${key}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`;
};
/** The words for group `key` of group number `dim` (0 = rows, 1 = columns) of `q`, or null when the group is whole. */
export function partOf(q: Query, dim: 0 | 1, key: string): string | null {
  const d = q.by?.[dim];
  if (!d || fieldOf(q.source, d.field)?.type !== 'date') return null;
  const cut = d.by ?? 'day';
  const month = cut === 'month' && MONTH_KEY.test(key);
  if (!month && !(cut === 'week' && DAY_KEY.test(key))) return null;
  const first: ISODate = month ? `${key}-01` : key;
  const last: ISODate = month ? lastOfMonth(key) : addDays(key, 6);
  if (first >= q.range.from && last <= q.range.to) return null;
  const from = first > q.range.from ? first : q.range.from;
  const to = last < q.range.to ? last : q.range.to;
  return `μέρος ${month ? 'του μήνα' : 'της εβδομάδας'} (${dm(from)}–${dm(to)})`;
}
