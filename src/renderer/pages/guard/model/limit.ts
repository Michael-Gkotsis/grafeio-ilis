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

/** The sort value of the column: how far under (negative) or over (positive) the limit; no limit goes last. */
export const limVal = (lim: LimitInfo | null): number => (lim ? lim.n - Number(lim.limit.split('+')[0]) : -1e9);
