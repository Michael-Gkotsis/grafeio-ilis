// The words about last year's leave days on the card of a στέλεχος.
//
// Purpose: `prevTxt` / `prevEnded` = the parts of a leave tile, `countedPrev` = what the app counts next to a number that
//   was written by hand.
// Does NOT: count anything (core/cadre/leaveCarry.ts).
// Owner layer: renderer/widgets/cadre-sheet.
// @decision Michael 25/12: last year's days go first, up to a last day.
// Covering test: test/cadre-leave-carry-ui.test.ts.
import { daysTxt, type QuotaBal } from '../../../../shared/cadreBalance';
import { dm } from '../../../../shared/dates';

const holds = (b: QuotaBal, today: string) => !b.prev?.until || today <= b.prev.until;

/** «+ 10 από το 2026 ως 31/01 (μένουν 7)»; after the last day only the days he took. '' = none. */
export function prevTxt(b: QuotaBal, year: number, today: string): string {
  if (!b.carry) return '';
  if (!b.prev) return '+ ' + daysTxt(b.carry) + ' από πέρσι';
  const text = '+ ' + daysTxt(b.carry) + ' από το ' + (year - 1);
  if (!holds(b, today)) return text;
  const left = b.prev.used ? ' (μένουν ' + daysTxt(b.prev.days - b.prev.used) + ')' : '';
  return text + (b.prev.until ? ' ως ' + dm(b.prev.until) : '') + left;
}

/** «7 μέρες του 2026 έληξαν στις 31/01», or ''. */
export function prevEnded(b: QuotaBal, year: number, today: string): string {
  const lost = b.prev && !holds(b, today) ? b.prev.days - b.prev.used : 0;
  if (!lost || !b.prev?.until) return '';
  const what =
    lost === 1 ? '1 μέρα του ' + (year - 1) + ' έληξε' : daysTxt(lost) + ' μέρες του ' + (year - 1) + ' έληξαν';
  return what + ' στις ' + dm(b.prev.until);
}

/** The balance whose days of last year were written by hand and differ from what the app counts, or undefined. */
export const countedPrev = (bals: QuotaBal[], quota: string): QuotaBal['prev'] => {
  const prev = bals.find((b) => b.quota.id === quota)?.prev;
  return prev?.typed && prev.counted !== prev.days ? prev : undefined;
};
