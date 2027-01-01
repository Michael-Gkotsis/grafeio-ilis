// Έντυπα › step «Ποιοι μπαίνουν»: one row for each condition on an own field («Δικά μου πεδία»): the field, what is asked
// (small choice buttons), the value and «Βγάλε».
//
// Purpose: `ownLines`.
// Does NOT: keep or judge the conditions (model/ownPick.ts, core/reports/ownConds.ts).
// Owner layer: renderer/pages/reports. Why: a condition on a value needs more than the two answers of the other rows.
// Covering test: test/of-s3a-step.test.ts.
import { opWord, ruleReady, type ValueRule } from '../../../../../core/conds/valueRule';
import type { OwnField } from '../../../../../core/model/ownField';
import { OWN_GONE, ruleType } from '../../../../../core/reports/ownConds';
import { Badge, DateField, Segmented, TimeField } from '../../../../shared/ui';
import { choiceList, dropOwnCond, isAsked, opsOf, ownCondRows, setOwnRule, toggleChoice } from '../../model/ownPick';
import type { StepPickModel } from '../../model/stepPick';

type Change = (rule: ValueRule) => void;

// the chips of a list of choices
function Choices({ f, rule, onChange }: { f: OwnField; rule: ValueRule; onChange: Change }) {
  return (
    <div className="rep-chips">
      {choiceList(f).map((n) => (
        <button
          key={n}
          type="button"
          className="ui-chip ui-chip--sm"
          aria-pressed={isAsked(f, rule, n)}
          onClick={() => onChange(toggleChoice(f, rule, n))}
        >
          {n}
        </button>
      ))}
    </div>
  );
}

// one box for a text, a number, a day or an hour (`end` = «ως» of «Από – ως»)
function Bound(p: { f: OwnField; rule: ValueRule; end: 'a' | 'b'; label: string; onChange: Change }) {
  const type = ruleType(p.f);
  const value = p.rule[p.end] ?? '';
  const put = (v: string) => p.onChange({ ...p.rule, [p.end]: v });
  const name = p.f.name + ': ' + p.label;
  if (type === 'date')
    return <DateField aria-label={name} clearable value={value} onChange={(e) => put(e.target.value)} />;
  if (type === 'time') return <TimeField label={p.label} value={value} onChange={put} />;
  return (
    <input
      className={type === 'num' ? 'ui-input repick__num' : 'ui-input repick__text'}
      aria-label={name}
      inputMode={type === 'num' ? 'decimal' : undefined}
      value={value}
      onChange={(e) => put(e.target.value)}
    />
  );
}

// «στις επόμενες [30] μέρες»
function Days({ f, rule, onChange }: { f: OwnField; rule: ValueRule; onChange: Change }) {
  return (
    <span className="repick__days">
      <input
        className="ui-input repick__num"
        aria-label={f.name + ': μέρες'}
        inputMode="numeric"
        value={rule.n ?? ''}
        onChange={(e) => {
          const t = e.target.value.replace(/\D/g, '').slice(0, 4);
          onChange({ op: rule.op, ...(t ? { n: Number(t) } : {}) });
        }}
      />
      μέρες
    </span>
  );
}

function ValueBoxes({ f, rule, onChange }: { f: OwnField; rule: ValueRule; onChange: Change }) {
  const type = ruleType(f);
  if (rule.op === 'set' || rule.op === 'empty' || rule.op === 'past' || type === 'yes') return null;
  if (type === 'choice') return <Choices f={f} rule={rule} onChange={onChange} />;
  if (rule.op === 'next') return <Days f={f} rule={rule} onChange={onChange} />;
  if (rule.op !== 'between') return <Bound f={f} rule={rule} end="a" label={opWord(rule.op)} onChange={onChange} />;
  return (
    <span className="repick__between">
      <Bound f={f} rule={rule} end="a" label="από" onChange={onChange} />
      <span>ως</span>
      <Bound f={f} rule={rule} end="b" label="ως" onChange={onChange} />
    </span>
  );
}

// one condition: the name and «Βγάλε», then what is asked and the value
function OwnRow({ f, rule, onChange, onDrop }: { f: OwnField; rule: ValueRule; onChange: Change; onDrop: () => void }) {
  const type = ruleType(f);
  return (
    <div className="repick__own">
      <div className="repick__ownhead">
        <span className="repick__name">{f.name}</span>
        {!ruleReady(type, rule) && <Badge tone="warn">Θέλει απάντηση</Badge>}
        <button type="button" className="repick__out" aria-label={'Βγάλε τον όρο: ' + f.name} onClick={onDrop}>
          Βγάλε
        </button>
      </div>
      <Segmented
        small={true}
        label={f.name}
        value={rule.op}
        onChange={(op) => onChange({ ...rule, op })}
        items={opsOf(f).map((op) => ({ value: op, label: opWord(op) }))}
      />
      <ValueBoxes f={f} rule={rule} onChange={onChange} />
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
