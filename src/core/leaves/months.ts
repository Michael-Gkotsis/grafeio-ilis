// Month arithmetic for leave rights and the discharge day (G1, G2).
//
// Purpose: `addMonths` and `fullMonths` on ISO days, with ONE rule for the short months.
// Does NOT: know leaves, people or settings.
// Owner layer: core/leaves (pure: no fs, no Electron, no React).
// Why: «16/01 + 8 months» and «31/01 + 1 month» must give the same answer on every screen and paper.
// Covering test: test/leave-rules.test.ts.
import { addDays, type ISODate } from '../lib/dates';

const pad = (n: number) => String(n).padStart(2, '0');
const lastDay = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();

/**
 * `n` calendar months after `day` (n may be negative). The day of the month stays; when the new month is shorter it is the
 * LAST day of that month: 31/01 + 1 month = 28/02 (29/02 in a leap year), 31/03 + 1 month = 30/04.
 */
export function addMonths(day: ISODate, n: number): ISODate {
  const t = +day.slice(0, 4) * 12 + (+day.slice(5, 7) - 1) + n;
  const y = Math.floor(t / 12);
  const m = (t % 12) + 1;
  return y + '-' + pad(m) + '-' + pad(Math.min(+day.slice(8, 10), lastDay(y, m)));
}

/**
 * Full months from `from` to `to`: the biggest k with `addMonths(from, k) <= to + 1 day`, so a service that starts on 16/01 has
 * 1 full month on 15/02 (the last day of the month counts). 0 when `to` is before `from`.
 */
export function fullMonths(from: ISODate, to: ISODate): number {
  if (to < from) return 0;
  const end = addDays(to, 1);
  let k = (+end.slice(0, 4) - +from.slice(0, 4)) * 12 + (+end.slice(5, 7) - +from.slice(5, 7));
  while (k > 0 && addMonths(from, k) > end) k--;
  while (addMonths(from, k + 1) <= end) k++;
  return Math.max(0, k);
}
