// «Ζητά από τα δικά μου πεδία» of a service: the conditions, «Αυστηρά | Χαλαρά» and how many have them today.
//
// Purpose: `NeedEditor`, used by the form of a duty and by the form of a service of στελέχη, and `needWhy`.
// Does NOT: save (the forms run their own commands) or decide who enters (core/duty/needRule.ts does).
// Owner layer: renderer/entities/own-field. Why: Michael 1/1/2027: «I choose for each service»; two features draw the
//   same part, so it lives below both.
// Covering test: test/own-fields-duty-screen.test.ts.
import { useMemo } from 'react';
import { needMiss, needProblem } from '../../../../core/duty/needRule';
import type { OwnField } from '../../../../core/model/ownField';
import type { OwnCond } from '../../../../core/model/reportTypes';
import { fieldsFor } from '../../../../core/people/ownFields';
import { OWN_KEY } from '../../../../core/reports/ownCols';
import { tipProps } from '../../../shared/lib/fieldTips';
import { useStore } from '../../../shared/model';
import { Badge, Button, Segmented, Select, type ValueEvent } from '../../../shared/ui';
import { newRule } from '../model/rule';
import { RuleBadge, RuleEditor } from './RuleEditor';
import './needEditor.css';

/** The people a service is for: `p` soldiers, `c` στελέχη. */
export type NeedWho = 'p' | 'c';

const fieldOf = (fields: readonly OwnField[] | undefined, c: OwnCond): OwnField | undefined =>
  fields?.find((f) => OWN_KEY + f.id === c.k);

/** Why the conditions cannot be saved (`''` = they can): a value is missing, or the field is not for these people. */
export function needWhy(fields: readonly OwnField[] | undefined, list: readonly OwnCond[], who: NeedWho): string {
  if (!list.length) return '';
  const why = needProblem(fields, list);
  if (why) return why;
  const other = list.map((c) => fieldOf(fields, c)).find((f) => f && f.who !== 'pc' && f.who !== who);
  if (!other) return '';
  return 'Το «' + other.name + '» δεν είναι για ' + (who === 'c' ? 'στελέχη' : 'στρατιώτες') + ': βγάλε τον όρο';
}

const HELP = {
  strict: 'Όποιος δεν το έχει δεν μπαίνει μόνος του: η θέση μπορεί να μείνει κενή.',
  loose: 'Όποιος δεν το έχει μπαίνει τελευταίος, με προειδοποίηση.',
};

/** «Τώρα: N άτομα το έχουν», judged today; nothing while a condition is not ready. */
function HaveNow({ list, who }: { list: OwnCond[]; who: NeedWho }) {
  const { state, today } = useStore();
  const n = useMemo(() => {
    if (needProblem(state.ownFields, list)) return null;
    const need = { list };
    const refs =
      who === 'p'
        ? state.people.filter((p) => p.active).map((p) => 'p:' + p.id)
        : (state.cadreList || []).filter((c) => c.active).map((c) => 'c:' + c.id);
    return refs.filter((ref) => needMiss(state, need, ref, today) === null).length;
  }, [state, today, list, who]);
  if (n === null) return null;
  return <span className="need__now">{'Τώρα: ' + n + (n === 1 ? ' άτομο το έχει' : ' άτομα το έχουν')}</span>;
}

/** One condition: the field, what is asked, «Βγάλε». */
function CondRow({
  f,
  c,
  onChange,
  onDrop,
}: {
  f?: OwnField;
  c: OwnCond;
  onChange: (c: OwnCond) => void;
  onDrop: () => void;
}) {
  return (
    <div className="need__row">
      <b className="need__name">{f ? f.name : 'Το πεδίο δεν υπάρχει πια'}</b>
      {f?.hidden && <Badge tone="outline">κρυμμένο</Badge>}
      {f && <RuleEditor f={f} rule={c.rule} onChange={(rule) => onChange({ ...c, rule })} />}
      {f && <RuleBadge f={f} rule={c.rule} />}
      <Button size="sm" variant="ghost" onClick={onDrop}>
        Βγάλε
      </Button>
    </div>
  );
}

/** Props of `NeedEditor`. */
export interface NeedEditorProps {
  /** Prefix of the field ids. */
  id: string;
  who: NeedWho;
  list: OwnCond[];
  loose: boolean;
  onChange: (next: { list: OwnCond[]; loose: boolean }) => void;
}

/** Draws nothing when the office has no visible field for these people and the service has no condition. */
export function NeedEditor({ id, who, list, loose, onChange }: NeedEditorProps) {
  const { state } = useStore();
  const fields = fieldsFor(state, who);
  if (!fields.length && !list.length) return null;
  const free = fields.filter((f) => !list.some((c) => c.k === OWN_KEY + f.id));
  const add = (fid: string) => {
    const f = free.find((x) => x.id === fid);
    if (f) onChange({ list: [...list, { k: OWN_KEY + f.id, rule: newRule(f) }], loose });
  };
  return (
    <div className="field need">
      <span className="field__label" {...tipProps('block.need')}>
        Ζητά από τα δικά μου πεδία
      </span>
      {list.map((c, i) => (
        <CondRow
          key={c.k}
          f={fieldOf(state.ownFields, c)}
          c={c}
          onChange={(next) => onChange({ list: list.map((x, j) => (j === i ? next : x)), loose })}
          onDrop={() => onChange({ list: list.filter((_, j) => j !== i), loose })}
        />
      ))}
      {free.length > 0 && (
        <Select
          id={id + '-need'}
          className="ui-input need__add"
          aria-label="+ Πρόσθεσε όρο"
          value=""
          onChange={(e: ValueEvent) => add(e.target.value)}
        >
          <option value="">+ Πρόσθεσε όρο</option>
          {free.map((f) => (
            <option key={f.id} value={f.id}>
              {f.name}
            </option>
          ))}
        </Select>
      )}
      {list.length > 0 && (
        <div className="need__kind">
          <Segmented<'strict' | 'loose'>
            small
            label="Αυστηρά ή χαλαρά"
            value={loose ? 'loose' : 'strict'}
            onChange={(v) => onChange({ list, loose: v === 'loose' })}
            items={[
              { value: 'strict', label: 'Αυστηρά' },
              { value: 'loose', label: 'Χαλαρά' },
            ]}
          />
          <span className="field__help">{HELP[loose ? 'loose' : 'strict']}</span>
          <HaveNow list={list} who={who} />
        </div>
      )}
    </div>
  );
}
