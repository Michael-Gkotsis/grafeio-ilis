// Έντυπα › step «Ποιοι μπαίνουν»: the conditions on own fields («Δικά μου πεδία») as the step draws and changes them.
//
// Purpose: `ownCondRows` (the conditions of the table with their field), `freeOwnFields` (what the add list can give),
//   `addOwnCond`, `setOwnRule`, `dropOwnCond`.
// Does NOT: judge a person (core/reports/ownConds.ts) or draw anything (ui/steps/PickOwn.tsx); one rule is entities/own-field.
// Owner layer: renderer/pages/reports. Why: pure, so the rows of the step can be tested without the screen.
// Covering test: test/of-s3a-step.test.ts.
import type { ValueRule } from '../../../../core/conds/valueRule';
import type { OwnField } from '../../../../core/model/ownField';
import type { RepPick } from '../../../../core/model/reportTypes';
import type { AppState } from '../../../../core/model/state';
import { fieldsFor } from '../../../../core/people/ownFields';
import { OWN_KEY } from '../../../../core/reports/ownCols';
import { condField, ownList, withOwn } from '../../../../core/reports/ownConds';
import { newRule } from '../../../entities/own-field';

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
