// The last step of a fill: a seat nobody else could take goes to a man who makes a 3rd day in a row.
//
// Purpose: `lastResortRun` (PR 1.3, «not 3 days in a row», runRule.ts).
// Does NOT: judge the rule (runRule.ts), decide when it is on (runGate.ts) or write the warning (autofill.ts `emptyAndWarn`).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: autofill.ts keeps the order of the steps in one place and stays under the file limit.
// Covering test: test/pr13-fill-fair.test.ts.
import type { ISODate } from '../lib/dates';
import type { Post } from '../model/duty';
import type { Person } from '../model/person';
import type { AppState } from '../model/state';
import { fillAfterHoliday } from './autofillRepair';
import type { dutyIndexOf } from './dutyIndex';
import type { Fair } from './fairness';
import { isHol } from './holidays';
import { candidates } from './rotation';
import { runFeasible } from './runGate';
import { withoutRunRule } from './runRule';
import { strictPick } from './strictUnarmed';

/**
 * PR 1.3: «not 3 days in a row» is off for the seats that stay empty after every other step: a man who would make a 3rd
 * day takes the seat with the warning «3η μέρα στη σειρά (δεν υπήρχε άλλος)» (an empty seat is worse for the office, as
 * with the holiday and the limit of duties). A holiday seat that needs both exceptions gets both warnings.
 * @param acts `put` writes a seat and counts it; `mark` only marks the man (the holiday step writes the seat itself)
 * Only when the rule is on for the day (`runFeasible`); a short unit keeps its seats as before.
 * @returns how many seats the holiday step filled here (the warning of a 3rd day is in `emptyAndWarn`)
 */
export function lastResortRun(
  s: AppState,
  date: ISODate,
  g: Record<string, number>,
  mine: Set<string>,
  order: Post[],
  people: Person[],
  fair: Map<number, Fair & { pid: number }>,
  idx: ReturnType<typeof dutyIndexOf>,
  fixed: Set<number>,
  strict: boolean,
  acts: { put: (k: string, id: number) => void; mark: (id: number) => void },
): number {
  const empty = order.filter((x) => !g[x.k]);
  if (!empty.length || !runFeasible(s, date)) return 0;
  const memo = new Map<string, number[]>();
  for (const x of empty) {
    const work: AppState = { ...s, guards: { ...s.guards, [date]: { ...g } } };
    const list = withoutRunRule(() => candidates(work, date, x, people, fair, idx, fixed, memo));
    const cand = strict ? withoutRunRule(() => strictPick(work, date, x, list, people, idx, fixed, memo)) : list[0];
    if (!cand) continue;
    acts.put(x.k, cand.id);
    mine.add(x.k);
  }
  const hol =
    s.rules.noConsecHol && isHol(s.settings, date) && order.some((x) => !g[x.k])
      ? withoutRunRule(() => fillAfterHoliday(s, date, g, mine, order, people, fair, idx, fixed, strict, acts.mark))
      : 0;
  return hol;
}
