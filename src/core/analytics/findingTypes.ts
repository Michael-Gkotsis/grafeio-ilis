// The shape of a finding of «Η εικόνα της Ίλης» and the small helpers every rule shares.
//
// Purpose: `Finding` (a sentence with its tone, a small chart or list, its action and its rule in words), `FindingAct`,
//   `StateRule` (the three rules that read the state of one office), `sortFindings`, `plural`, `dayWords`.
// Does NOT: compute a finding (findingsState.ts, findingsMore.ts), store anything (ruleDefs.ts) or draw (renderer).
// Owner layer: core/analytics (pure: no fs, no Electron, no React).
// Why: one shape for the strip, the list page and the rule panel, so a rule can be tested without a screen. A finding is
//   plain data: it is sent between the worker and the window, so it holds no function.
// Covering test: test/analytics-findings.test.ts.
import { dm, dow, type ISODate } from '../lib/dates';
import { hideKey, ruleSet, type RuleDef, type RuleId, type RuleTone } from './ruleDefs';

/** The rules that read the state of ONE office (the worker runs them); the other two are made from numbers the screen has. */
export type StateRule = 'emptyTomorrow' | 'roomMean' | 'noDuty';

/** What a press on the finding does: open «Θέσεις» on a day, the people list, the page of a measure, or «Ανταλλαγή». */
export type FindingAct = { t: 'guard'; day: ISODate } | { t: 'who' } | { t: 'measure'; id: string } | { t: 'exchange' };

/** One bar of the small chart. Bars start at 0. `mark` = the bar the sentence is about. */
export interface FindingBar {
  label: string;
  value: number;
  mark?: boolean;
}

/** A finding. `tone` 'ok' is kept for a finding that says something is fine; no built-in rule makes one now. */
export interface Finding {
  rule: RuleId;
  /** Which finding it is, e.g. 'roomMean:7'; the same thing found again on another day has the same key. */
  key: string;
  /** The numbers behind it: a hidden finding comes back when its `sig` changes. */
  sig: string;
  tone: RuleTone | 'ok';
  sentence: string;
  bars?: FindingBar[];
  /** The mean line of the bars. */
  mean?: number;
  /** Words after the numbers of the bars («υπηρεσίες»). */
  unit?: string;
  /** A short list under the sentence. */
  lines?: string[];
  /** People keys ('p:<id>' / 'c:<id>') behind the finding: «Ποιοι είναι ›». */
  who?: string[];
  act: FindingAct;
  /** The button of the action («Συμπλήρωσε τώρα ›»). */
  actLabel: string;
  /** «Γιατί;»: the rule in words and the numbers it used. */
  why: { rule: string; lines: string[] };
}

const ORDER: Record<Finding['tone'], number> = { bad: 0, warn: 1, ok: 2 };
/** Findings in the order the strip shows them: bad first, then warn, then ok; inside a tone the order they came in. */
export const sortFindings = (list: readonly Finding[]): Finding[] =>
  list
    .map((f, i) => ({ f, i }))
    .sort((a, b) => ORDER[a.f.tone] - ORDER[b.f.tone] || a.i - b.i)
    .map((x) => x.f);

/** «1 κενή θέση» / «3 κενές θέσεις»: the number with the word that fits it. */
export const plural = (n: number, one: string, many: string): string => n + ' ' + (n === 1 ? one : many);
/** «Τετ 16/12». */
export const dayWords = (d: ISODate): string => dow(d) + ' ' + dm(d);

/**
 * Splits findings into the ones shown and the ones the user hid. A finding is hidden only while its numbers are the ones he
 * hid it with (`hideKey` has the `sig`): when they change it is shown again.
 */
export function splitHidden(
  list: readonly Finding[],
  defs: readonly RuleDef[],
): { shown: Finding[]; hidden: Finding[] } {
  const shown: Finding[] = [];
  const hidden: Finding[] = [];
  for (const f of list) (ruleSet(defs, f.rule).hide.includes(hideKey(f)) ? hidden : shown).push(f);
  return { shown, hidden };
}
