// One condition on one own field as the editor changes it (ui/RuleEditor.tsx).
//
// Purpose: `newRule`, `opsOf`, `choiceList`, `isAsked`, `toggleChoice`.
// Does NOT: judge a person (core/conds, core/reports/ownConds.ts) or keep a list of conditions.
// Owner layer: renderer/entities/own-field. Why: pure, so the editor can be tested without the screen.
// Covering test: test/of-s3a-step.test.ts.
import { ruleOps, type RuleOp, type ValueRule, type ValueType } from '../../../../core/conds/valueRule';
import { upperKey } from '../../../../core/lib/text';
import type { OwnField } from '../../../../core/model/ownField';
import { choiceKey } from '../../../../core/people/ownChoice';
import { splitMany, typeOf } from '../../../../core/people/ownFields';
import { ruleType } from '../../../../core/reports/ownConds';

const FIRST: Record<ValueType, RuleOp> = {
  text: 'has',
  num: 'min',
  time: 'min',
  date: 'before',
  yes: 'yes',
  choice: 'any',
};

/** The condition a field starts with. */
export const newRule = (f: OwnField): ValueRule => ({ op: FIRST[ruleType(f)] });

/** The questions of the row: «Όλα» only where a person can have many. */
export const opsOf = (f: OwnField): RuleOp[] =>
  ruleOps(ruleType(f)).filter((op) => op !== 'all' || typeOf(f) === 'many');

const keyOf = (f: OwnField, name: string): string => choiceKey(f, upperKey(name));

/** The choices of the row: the list in its order, then the names that are no longer in it but somebody still holds. */
export function choiceList(f: OwnField): string[] {
  const held = Object.values(f.vals).flatMap((v) => (typeOf(f) === 'many' ? splitMany(v) : [v]));
  const all = [...(f.items || []), ...held];
  return all.filter((n, i) => all.findIndex((m) => keyOf(f, m) === keyOf(f, n)) === i);
}

/** True when the choice is one of the asked. */
export const isAsked = (f: OwnField, rule: ValueRule, name: string): boolean =>
  !!rule.v?.some((n) => keyOf(f, n) === keyOf(f, name));

/** The rule with the choice put in, or taken out. */
export const toggleChoice = (f: OwnField, rule: ValueRule, name: string): ValueRule => ({
  ...rule,
  v: isAsked(f, rule, name) ? (rule.v || []).filter((n) => keyOf(f, n) !== keyOf(f, name)) : [...(rule.v || []), name],
});
