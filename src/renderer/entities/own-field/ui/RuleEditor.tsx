// The editor of ONE condition on ONE own field: what is asked (small choice buttons) and the value.
//
// Purpose: `RuleEditor`, `RuleBadge`.
// Does NOT: keep a list of conditions (pages/reports) or judge a person (core/conds, core/reports/ownConds.ts).
// Owner layer: renderer/entities/own-field. Why: Έντυπα and the ΗΚΑΙ columns ask the same question of a field.
// Covering test: test/of-s3a-step.test.ts.
import { opWord, ruleReady, type ValueRule } from '../../../../core/conds/valueRule';
import type { OwnField } from '../../../../core/model/ownField';
import { ruleType } from '../../../../core/reports/ownConds';
import { Badge, DateField, Segmented, TimeField } from '../../../shared/ui';
import { choiceList, isAsked, opsOf, toggleChoice } from '../model/rule';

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
      className={type === 'num' ? 'ui-input ruleed__num' : 'ui-input ruleed__text'}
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
    <span className="ruleed__days">
      <input
        className="ui-input ruleed__num"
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
    <span className="ruleed__between">
      <Bound f={f} rule={rule} end="a" label="από" onChange={onChange} />
      <span>ως</span>
      <Bound f={f} rule={rule} end="b" label="ως" onChange={onChange} />
    </span>
  );
}

/** Props of `RuleEditor`: the field, the rule on it and the way to change it. */
export interface RuleEditorProps {
  f: OwnField;
  rule: ValueRule;
  onChange: (rule: ValueRule) => void;
}

/** What is asked and the value boxes; two or more elements that the parent lays out. */
export function RuleEditor({ f, rule, onChange }: RuleEditorProps) {
  return (
    <>
      <Segmented
        small={true}
        label={f.name}
        value={rule.op}
        onChange={(op) => onChange({ ...rule, op })}
        items={opsOf(f).map((op) => ({ value: op, label: opWord(op) }))}
      />
      <ValueBoxes f={f} rule={rule} onChange={onChange} />
    </>
  );
}

/** «Θέλει απάντηση» while the rule is not ready; nothing otherwise. */
export function RuleBadge({ f, rule }: Pick<RuleEditorProps, 'f' | 'rule'>) {
  return ruleReady(ruleType(f), rule) ? null : <Badge tone="warn">Θέλει απάντηση</Badge>;
}
