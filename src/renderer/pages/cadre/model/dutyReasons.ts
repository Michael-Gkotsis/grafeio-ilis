// The ⚠ reasons of a duty over a range of days.
// Purpose: `rangeReasons` joins the reasons of every day of a range (without doubles), `reasonTip` writes them as a tip.
// Does NOT: block anything (a reason is a warning that asks for a cause).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { eligibility, type Reason } from '../../../../shared/cadreDuty';
import type { ISODate } from '../../../../shared/dates';
import type { AppState, Cadre, CadreService } from '../../../../shared/domain';

/** The reasons for all the days of a range, each text once. */
export function rangeReasons(s: AppState, c: Cadre, svc: CadreService | undefined, days: ISODate[]): Reason[] {
  const seen = new Map<string, Reason>();
  for (const d of days) for (const r of eligibility(s, c, d, svc)) if (!seen.has(r.text)) seen.set(r.text, r);
  return [...seen.values()];
}
/** The reasons as lines of a tip. */
export const reasonTip = (r: Reason[]): string => r.map((x) => '⚠ ' + x.text).join('\n');
/** «dd/mm/yyyy» for one day, «dd/mm–dd/mm · N μέρες» for a range. */
export const daysLabel = (
  days: ISODate[],
  fmt: { one: (d: ISODate) => string; short: (d: ISODate) => string },
): string =>
  days.length === 1
    ? fmt.one(days[0])
    : fmt.short(days[0]) + '–' + fmt.short(days[days.length - 1]) + ' · ' + days.length + ' μέρες';
