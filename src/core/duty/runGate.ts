// When «never 3 days in a row» can hold: only when the unit has enough free men for the seats of the day.
//
// Purpose: `runFeasible` (the gate) and `runRuleFor` (runs a fill or «Επόμενος» with the rule on when the gate is open).
// Does NOT: judge a man (runRule.ts) or fill a day (autofill.ts).
// Owner layer: core/duty (no fs, no Electron, no React); imports only from src/core.
// Why: with a rate of duties of 2 days in 5 or more (e.g. 20 free men for 15 seats) a 3rd day in a row is often unavoidable. The rule
//   then would only leave seats empty or swap who is overloaded, so the fill works as before and warns the 3rd days.
//   The gate reads the plan of the month (monthPlan.ts), which counts the days each man can serve.
// Covering test: test/pr13-fill-fair.test.ts.
import type { ISODate } from '../lib/dates';
import type { AppState } from '../model/state';
import { soldierPosts } from './cadreOnly';
import { planFor } from './monthPlan';
import { duringRunRule } from './runRule';

/** The free men needed for each soldier seat of the day: 2.5 = each man serves at most 2 days in 5 (Michael's unit: 6-11 duties a month). */
const FREE_PER_SEAT = 2.5;

/**
 * True when the free men of `date` (those the month plan says can serve that day) are at least 2.5 times the soldier seats.
 * No plan (too few men for the seats of the month) = false.
 */
export function runFeasible(s: AppState, date: ISODate): boolean {
  const plan = planFor(s, date);
  if (!plan) return false;
  let free = 0;
  for (const e of plan.m.values()) if (e.days.includes(date)) free++;
  return free >= FREE_PER_SEAT * soldierPosts(s.settings, date).length;
}

/** Runs `run` with the rule «not 3 days in a row» on when {@link runFeasible}; else as it was before. */
export const runRuleFor = <T>(s: AppState, date: ISODate, run: () => T): T =>
  runFeasible(s, date) ? duringRunRule(run) : run();
