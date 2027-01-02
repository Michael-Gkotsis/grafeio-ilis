// The view rules of the «Ανταλλαγή υπηρεσιών» dialog (main #436, Michael 1/12, 7b).
// Purpose: `seatTxt` (a seat as the dialog shows it), `cellOf` (the cell of a soldier on a day), `planLines` (the
//   check list under the moves), `blockWhy` (why «Κάνε την ανταλλαγή» is grey).
// Does NOT: decide what changes (core/duty/swapDuties.ts `swapPlan`) or write (model/useSwapDuties.tsx).
// Owner layer: renderer/widgets/swap-duties. Why: the texts are main's, unchanged; kept out of the markup so a test reads them.
// Covering test: test/swap-duties-7b.test.ts.
import { calSeats } from '../../../../core/cadre/monthCal';
import type { SwapCell, SwapPlan, SwapSeat } from '../../../../core/duty/swapDuties';
import { NO_WEAPON_TXT } from '../../../../core/duty/weaponWarn';
import { dm, dow, MONTHS, type ISODate } from '../../../../core/lib/dates';
import { postTxt } from '../../../../core/model/blocks';
import type { AppState } from '../../../../core/model/state';
import { joinWords } from '../../../shared/lib/joinWords';

/** A seat as «Τετ 02/12 · Θ1 08:00», or the empty cell. */
export const seatTxt = (x: SwapSeat | null): string =>
  x ? dow(x.date) + ' ' + dm(x.date) + ' · ' + postTxt(x.post) : 'τίποτα (κενό κελί)';

/** The cell of soldier `pid` on `date`: his first seat that day, or an empty cell. */
export function cellOf(s: AppState, pid: number, date: ISODate): SwapCell {
  const k = calSeats(s, pid, date, date)[0]?.k;
  return { pid, date, ...(k ? { k } : {}) };
}

/** One line of the check list: `ok` = ✓ (nothing to watch), else ⚠. */
export interface PlanLine {
  key: string;
  ok: boolean;
  text: string;
}

/** The functions whose words the «nothing stops it» line may name (all open when not given). */
export interface PlanShows {
  leave: boolean;
  med: boolean;
  outs: boolean;
  weapons?: boolean;
}

const ALL_SHOWN: PlanShows = { leave: true, med: true, outs: true };

/** The check list of a plan without `hard`: rules, holidays/weekends, the totals of the month. `who` = a short name. */
export function planLines(plan: SwapPlan, who: (pid: number) => string, shows: PlanShows = ALL_SHOWN): PlanLine[] {
  const stops = joinWords([shows.leave && 'άδεια', shows.med && 'ιατρικό', shows.outs && 'έξοδο', 'κανόνα'], 'ή');
  const rules = plan.soft.length
    ? plan.soft.map((x, i) => ({ key: 's' + i, ok: false, text: x }))
    : [{ key: 's', ok: true, text: 'Κανείς δεν έχει ' + stops + ' που να εμποδίζει' }];
  const changed = plan.hol.filter((h) => h.before !== h.after);
  const hol = changed.length
    ? changed.map((h) => {
        const n = Math.abs(h.after - h.before);
        const sign = h.after > h.before ? '+' : '−';
        const text = who(h.pid) + ' ' + sign + n + ' ' + (n === 1 ? 'αργία' : 'αργίες') + ` (${h.before} → ${h.after})`;
        return { key: 'h' + h.pid, ok: false, text: 'ΣΚ/αργία: ' + text };
      })
    : [{ key: 'h', ok: true, text: 'ΣΚ/αργίες: δεν αλλάζουν' }];
  const stay = plan.stay.map((text, i) => ({ key: 'st' + i, ok: false, text }));
  const month = plan.month.length
    ? plan.month.map((x) => ({
        key: 'm' + x.pid + x.ym,
        ok: false,
        text: `Υπηρεσίες ${MONTHS[+x.ym.slice(5, 7) - 1].toLowerCase()}: ${who(x.pid)} ${x.before} → ${x.after}`,
      }))
    : [{ key: 'm', ok: true, text: 'Τα σύνολα του μήνα μένουν ίδια' }];
  // a closed «Οπλισμός» is not spoken about
  const notes = (plan.notes || []).filter((x) => shows.weapons !== false || !x.endsWith(NO_WEAPON_TXT));
  const wish = [...(plan.warn || []), ...notes].map((text, i) => ({ key: 'w' + i, ok: false, text }));
  return [...rules, ...wish, ...hol, ...stay, ...month];
}

/** Why «Κάνε την ανταλλαγή» is grey (the tip of the button), or undefined when it can run (or `hard` says it). */
export function blockWhy(plan: SwapPlan | null, why: string, unlock: boolean): string | undefined {
  if (!plan) return 'Διάλεξε με ποιον';
  if (plan.hard) return undefined;
  if (plan.soft.length > 0 && !why.trim()) return 'Γράψε τον λόγο';
  if (plan.past.length > 0 && !unlock) return 'Ξεκλείδωσε τη μέρα που πέρασε';
  return undefined;
}
