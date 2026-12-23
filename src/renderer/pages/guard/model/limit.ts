// The limit of duties in the «Υπηρεσίες» screen: the sort value and the header tip of the «Όριο» column.
// Purpose: `limitInfo` (the count of a person against the limit), `limVal` (sort value) and `LIM_TIP` (header tip).
// Does NOT: count or judge (core/duty/dutyLimit.ts does) or draw (ui/LimitParts.tsx).
// Owner layer: renderer/pages/guard. Why: moved from screens/guardLimit.ts (port of main #378) with the screen (Phase 6).
// Covering test: test/duty-limit*.test.ts, test/guard-page-view.test.ts.
import { dutyLimitInfo, type LimitInfo } from '../../../../core/duty/dutyLimit';

export { dutyLimitInfo as limitInfo, type LimitInfo };

/** The tip of the column header. */
export const LIM_TIP =
  'Υπηρεσίες από το όριο (στρατιώτες: όριο υπηρεσιών στους Κανόνες ή δικό του· στελέχη: όριο του μήνα). Πάνω από το όριο με κίτρινο';

/** The tip with the cadre closed: only the soldiers' limit. */
export const LIM_TIP_SOLDIERS =
  'Υπηρεσίες από το όριο (όριο υπηρεσιών στους Κανόνες ή δικό του). Πάνω από το όριο με κίτρινο';

/** The sort value of the column: how far under (negative) or over (positive) the limit; no limit goes last. */
export const limVal = (lim: LimitInfo | null): number => (lim ? lim.n - Number(lim.limit.split('+')[0]) : -1e9);

/**
 * The day the limit column counts from: a day of the month on the screen, so a monthly limit counts THAT month.
 * @param today the first day of the month on screen is used when it is another month; «Όλοι οι μήνες» keeps today
 * @decision PR 2.20 (P-145): «Σύν. 6» and «4 από 8» must be the same month.
 */
export const limitDay = (today: string, ym: string, allMonths: boolean): string =>
  allMonths || ym === today.slice(0, 7) ? today : ym + '-01';
