// Έντυπα › step «Ποιοι μπαίνουν»: the conditions on own fields («Δικά μου πεδία») as the step draws and changes them.
//
// Purpose: `ownCondRows` (the conditions of the table with their field), `freeOwnFields` (what the add list can give),
//   `newRule`, `opsOf`, `choiceList`, `toggleChoice`, `addOwnCond`, `setOwnRule`, `dropOwnCond`.
// Does NOT: judge a person (core/reports/ownConds.ts) or draw anything (ui/steps/PickOwn.tsx).
// Owner layer: renderer/pages/reports. Why: pure, so the rows of the step can be tested without the screen.
// Covering test: test/of-s3a-step.test.ts.
import { ruleOps, type RuleOp, type ValueRule, type ValueType } from '../../../../core/conds/valueRule';
import { upperKey } from '../../../../core/lib/text';
import type { OwnField } from '../../../../core/model/ownField';
import type { RepPick } from '../../../../core/model/reportTypes';
import type { AppState } from '../../../../core/model/state';
import { choiceKey } from '../../../../core/people/ownChoice';
import { fieldsFor, splitMany, typeOf } from '../../../../core/people/ownFields';
import { OWN_KEY } from '../../../../core/reports/ownCols';
import { condField, ownList, ruleType, withOwn } from '../../../../core/reports/ownConds';

/** One condition of the table; `field` is undefined when its field is hidden or deleted. */
export interface OwnCondRow {
  k: string;
  rule: ValueRule;
  field?: OwnField;
}

/** The conditions the table has, in the order they were added. */
export const ownCondRows = (s: Pick<AppState, 'ownFields'>, pk: RepPick): OwnCondRow[] =>
  ownList(pk).map((c) => ({ ...c, field: condField(s, c.k) }));

/** The fields of this kind of person that are not a condition yet. */
export function freeOwnFields(s: Pick<AppState, 'ownFields'>, pk: RepPick, soldiers: boolean): OwnField[] {
  const used = new Set(ownList(pk).map((c) => c.k));
  return fieldsFor(s, soldiers ? 'p' : 'c').filter((f) => !used.has(OWN_KEY + f.id));
}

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

/** The pick with a new condition on this field. */
export const addOwnCond = (pk: RepPick, f: OwnField): RepPick =>
  withOwn(pk, [...ownList(pk), { k: OWN_KEY + f.id, rule: newRule(f) }]);

/** The pick with the condition of `k` changed. */
export const setOwnRule = (pk: RepPick, k: string, rule: ValueRule): RepPick =>
  withOwn(
    pk,
    ownList(pk).map((c) => (c.k === k ? { k, rule } : c)),
  );

/** The pick without the condition of `k`. */
export const dropOwnCond = (pk: RepPick, k: string): RepPick =>
  withOwn(
    pk,
    ownList(pk).filter((c) => c.k !== k),
  );
