// Έντυπα › step «Ποιοι μπαίνουν»: one row for each condition on an own field («Δικά μου πεδία»): the field, what is asked
// (small choice buttons), the value and «Βγάλε».
//
// Purpose: `ownLines`.
// Does NOT: keep or judge the conditions (model/ownPick.ts, core/reports/ownConds.ts).
// Owner layer: renderer/pages/reports. Why: a condition on a value needs more than the two answers of the other rows.
// Covering test: test/of-s3a-step.test.ts.
import type { ValueRule } from '../../../../../core/conds/valueRule';
import type { OwnField } from '../../../../../core/model/ownField';
import { OWN_GONE } from '../../../../../core/reports/ownConds';
import { RuleBadge, RuleEditor } from '../../../../entities/own-field';
import { dropOwnCond, ownCondRows, setOwnRule } from '../../model/ownPick';
import type { StepPickModel } from '../../model/stepPick';

// one condition: the name and «Βγάλε», then what is asked and the value
function OwnRow({
  f,
  rule,
  onChange,
  onDrop,
}: {
  f: OwnField;
  rule: ValueRule;
  onChange: (rule: ValueRule) => void;
  onDrop: () => void;
}) {
  return (
    <div className="repick__own">
      <div className="repick__ownhead">
        <span className="repick__name">{f.name}</span>
        <RuleBadge f={f} rule={rule} />
        <button type="button" className="repick__out" aria-label={'Βγάλε τον όρο: ' + f.name} onClick={onDrop}>
          Βγάλε
        </button>
      </div>
      <RuleEditor f={f} rule={rule} onChange={onChange} />
    </div>
  );
}

/** The rows of the conditions on own fields. They hold for every group and every kind of table. */
export function ownLines({ state, pk, set }: Pick<StepPickModel, 'state' | 'pk' | 'set'>) {
  return ownCondRows(state, pk).map(({ k, rule, field }) =>
    field ? (
      <OwnRow
        key={k}
        f={field}
        rule={rule}
        onChange={(next) => set(setOwnRule(pk, k, next))}
        onDrop={() => set(dropOwnCond(pk, k))}
      />
    ) : (
      <div key={k} className="repick__row">
        <span className="repick__name">{OWN_GONE}</span>
        <button
          type="button"
          className="repick__out"
          aria-label={'Βγάλε τον όρο: ' + OWN_GONE}
          onClick={() => set(dropOwnCond(pk, k))}
        >
          Βγάλε
        </button>
      </div>
    ),
  );
}
