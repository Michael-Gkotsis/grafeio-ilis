// «Never 3 days in a row»: a soldier does not get duty on a third day in a row in an auto-fill or in «Επόμενος».
//
// Purpose: `runBlock` (the reason, or null), `duringRunRule` (the call scope where the rule counts), `withoutRunRule`,
//   `runRuleOn`.
// Does NOT: judge a manual pick, `ruleBreaks` or `guardUnavailable` outside a fill (old months with 3 days in a row stay
//   as they are); skip nothing else: the rest days (`restBlock`) and the small-unit rule (`restBalance`) are as before.
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: PR 1.3 (Michael's live test): with «Ανάπαυση: Καμία» (rest 0) a man back from a leave has the fewest duties, so
//   the fairness order puts him on every day. The scope is call-scoped like `duringAutoFill` (twoPerDay.ts), so no
//   other screen changes its answer.
// Covering test: test/pr13-fill-fair.test.ts.
import { addDays, dm, type ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { stayLink } from './stay';

const scope = { depth: 0 };

/** Runs `run` with the rule «not 3 days in a row» on (the auto-fill and «Επόμενος» call it). */
export function duringRunRule<T>(run: () => T): T {
  scope.depth++;
  try {
    return run();
  } finally {
    scope.depth--;
  }
}

/** Runs `run` with the rule off (the last step of a fill: a seat nobody else can take, with a warning). */
export function withoutRunRule<T>(run: () => T): T {
  const was = scope.depth;
  scope.depth = 0;
  try {
    return run();
  } finally {
    scope.depth = was;
  }
}

/** True inside {@link duringRunRule}. */
export const runRuleOn = (): boolean => scope.depth > 0;

/**
 * Why `pid` cannot take `date`: it would make 3 duty days in a row (the 2 days before, the day before and after, or the
 * 2 days after; `ds` = the days with a duty of `pid`). A day inside one «Ίδια άτομα» period of the same duty does not
 * count (the team stays together, `stayLink`). null = no run of 3, or the rule is off.
 * @param k the seat being judged (its duty decides `stayLink`)
 */
export function runBlock(
  s: AppState,
  date: ISODate,
  pid: number,
  k: string | null | undefined,
  ds: Set<ISODate>,
): string | null {
  if (!runRuleOn()) return null;
  const has = (i: number) => {
    const d = addDays(date, i);
    return ds.has(d) && !stayLink(s, k, date, d, pid);
  };
  for (const [a, b] of [
    [-2, -1],
    [-1, 1],
    [1, 2],
  ])
    if (has(a) && has(b))
      return 'Υπηρεσία ' + dm(addDays(date, a)) + ' και ' + dm(addDays(date, b)) + ' (όχι 3 μέρες στη σειρά)';
  return null;
}
