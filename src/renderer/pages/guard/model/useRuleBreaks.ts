// The seats that break a rule on the «Υπηρεσίες» screen: the day, the week strip and the list of the month.
// Purpose: `useRuleBreaks` runs `ruleBreaks` (core/duty/ruleBreaks.ts) for the days the screen shows and keeps the open flag of
//   the list dialog.
// Does NOT: draw (ui/GuardNote.tsx, ui/BreaksDialog.tsx...) or change a seat (command `refillBroken`).
// Owner layer: renderer/pages/guard. Why: the screen said «πλήρης ✓» for a seat that held a soldier the rules forbid.
//   The week (strip + shown day) is judged at every change of the state, the month only when the week has a break:
//   the list is reachable only from the banner.
// Covering test: test/rule-breaks-ui.test.ts.
import { useMemo, useState } from 'react';
import { addDays, type ISODate } from '../../../../shared/dates';
import { ruleBreaks, type RuleBreak } from '../../../../core/duty/ruleBreaks';
import { leftExtras } from '../../../../core/duty/leftExtras';
import { hasDesks, ownsArea } from '../../../../core/org';
import { useOrg } from '../../../shared/model';
import type { GuardBase } from './useGuardBase';
import { monthDays } from './breaksView';
import { pskOf } from './guardView';
import { refillToast } from './refillToast';

/** The days of the strip (7 from today), the shown day and the days of its weekend strip, never before today. */
export const stripDays = (today: ISODate, date: ISODate): ISODate[] => {
  const week = [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(today, i));
  const more = [date, ...(pskOf(date) || [])].filter((d) => d >= today && !week.includes(d));
  return [...new Set([...week, ...more])];
};

/**
 * @param b the base hooks of the screen
 * @returns `extras` (lines under the list), `dayBreaks` (the seats of the shown day), `breakCount(d)` (for the strip), `month` (the list, from today or the
 *   shown day to the last filled day), the dialog flag `breaksOpen` / `setBreaksOpen`, `refillBroken(rows)` and `otherDuty`
 *   (L3.6: true on a desk that does not own the duties; the command would be masked there, so the screens give no refill button)
 */
export function useRuleBreaks(b: GuardBase) {
  const { state, today, date, run, toast, undoMark, lastText } = b;
  const { org } = useOrg();
  const otherDuty = !!org && !ownsArea(org, 'duty');
  const [breaksOpen, setBreaksOpen] = useState(false);
  const week = useMemo(() => ruleBreaks(state, stripDays(today, date)), [state, today, date]);
  const dayBreaks = useMemo(() => (date < today ? [] : week.filter((x) => x.date === date)), [week, date, today]);
  const month = useMemo<RuleBreak[]>(
    () => (week.length ? ruleBreaks(state, monthDays(today, date, Object.keys(state.guards))) : []),
    [week, state, today, date],
  );
  // what else still names a man who left (permanent post, cadre duties): only with desks, only for the open list
  const desks = !!org && hasDesks(org);
  const extras = useMemo(
    () => (breaksOpen && desks ? leftExtras(state, today) : []),
    [breaksOpen, desks, state, today],
  );
  // «Ξαναγέμισε αυτές»: one command, one undo; the toast says how many were filled and which stayed empty
  const refillBroken = async (rows: readonly { date: ISODate; key: string }[]) => {
    const ns = await run({ t: 'refillBroken', seats: rows.map((x) => ({ date: x.date, k: x.key })) }, false);
    if (!ns) return;
    const filled = rows.filter((x) => ns.guards[x.date]?.[x.key]).length;
    toast({ ...refillToast(state, lastText?.() || '', filled), actions: [undoMark()] });
  };
  const breakCount = (d: ISODate): number => week.filter((x) => x.date === d).length;
  return { dayBreaks, breakCount, month, breaksOpen, setBreaksOpen, refillBroken, otherDuty, extras };
}
