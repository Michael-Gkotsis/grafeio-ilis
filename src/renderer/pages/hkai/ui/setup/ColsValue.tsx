// What a column with no group counts: a value of the app, or the sum of other columns (PC.6b).
// Purpose: `ValuePick` (kind of value + its choice: a post, a role, a room, a duty of the day, a condition on an own field) and `SumPick` (a tick box for each
//   column that counts people; two or more).
// Does NOT: save (the panel does) or count (core/hkai/hkValueCounts.ts).
// Owner layer: renderer/pages/hkai. Why: Michael 15/12 (mockup C13): «Μια τιμή της εφαρμογής» and «Άθροισμα άλλων στηλών».
// Covering test: test/pc6b-cols-screen.test.ts.
import { fieldOptions } from '../../../../../core/people/fieldLists';
import type { HkValSrc } from '../../../../../core/model/lists';
import type { OwnField } from '../../../../../core/model/ownField';
import type { AppState } from '../../../../../core/model/state';
import { fieldsFor } from '../../../../../core/people/ownFields';
import { OWN_KEY } from '../../../../../core/reports/ownCols';
import { OWN_GONE, condField } from '../../../../../core/reports/ownConds';
import { roomNamesFor } from '../../../../../core/model/roomNames';
import { blocksOf } from '../../../../../core/model/settingsAccess';
import { RuleBadge, RuleEditor, newRule } from '../../../../entities/own-field';
import { sideShown } from '../../../../shared/lib/functions';
import { useStore } from '../../../../shared/model';
import { Combo, Select, type ValueEvent } from '../../../../shared/ui';

/** The kinds of value, [kind, label]. */
const KINDS: [HkValSrc['k'], string][] = [
  ['post', 'Άτομα με πόστο'],
  ['role', 'Άτομα με ρόλο'],
  ['room', 'Άτομα θαλάμου'],
  ['outs', 'Εξοδούχοι της μέρας'],
  ['stay', 'Παραμένοντες της μέρας'],
  ['svc', 'Υπηρεσία της μέρας'],
  ['own', 'Δικό μου πεδίο'],
];
const START: Record<HkValSrc['k'], HkValSrc> = {
  post: { k: 'post', v: '' },
  role: { k: 'role', v: '' },
  room: { k: 'room', v: 1 },
  outs: { k: 'outs' },
  stay: { k: 'stay' },
  svc: { k: 'svc', v: '' },
  own: { k: 'own', f: '', rule: { op: 'any' } },
};

/** The visible own fields of the kinds of person whose side is open, each once. */
function ownChoices(s: AppState): OwnField[] {
  const all = (['p', 'c'] as const).flatMap((k) => (sideShown(s.settings, k) ? fieldsFor(s, k) : []));
  return all.filter((f, i) => all.findIndex((x) => x.id === f.id) === i);
}

/** The field and the condition on it. */
function OwnParam({ val, onChange }: { val: Extract<HkValSrc, { k: 'own' }>; onChange: (v: HkValSrc) => void }) {
  const { state } = useStore();
  const fields = ownChoices(state);
  const f = condField(state, OWN_KEY + val.f);
  return (
    <>
      <Select
        className="ui-select"
        aria-label="Δικό μου πεδίο"
        value={val.f}
        onChange={(e: ValueEvent) => {
          const next = fields.find((x) => x.id === e.target.value);
          if (next) onChange({ k: 'own', f: next.id, rule: newRule(next) });
        }}
      >
        {!f && <option value={val.f}>{val.f ? OWN_GONE : 'Διάλεξε πεδίο…'}</option>}
        {fields.map((x) => (
          <option key={x.id} value={x.id}>
            {x.name}
          </option>
        ))}
      </Select>
      {f && (
        <div className="hkcols__rule">
          <RuleBadge f={f} rule={val.rule} />
          <RuleEditor f={f} rule={val.rule} onChange={(rule) => onChange({ ...val, rule })} />
        </div>
      )}
    </>
  );
}

/** The second choice of a value: a typed or listed text, a room, or a duty. */
function Param({ val, onChange }: { val: HkValSrc; onChange: (v: HkValSrc) => void }) {
  const { state } = useStore();
  const st = state.settings;
  if (val.k === 'own') return <OwnParam val={val} onChange={onChange} />;
  if (val.k === 'post' || val.k === 'role')
    return (
      <Combo
        className="ui-input"
        aria-label={val.k === 'post' ? 'Πόστο' : 'Ρόλος'}
        maxLength={40}
        options={fieldOptions(state, val.k === 'post' ? 'posts' : 'roles', st.lists)}
        value={val.v}
        onChange={(e) => onChange({ ...val, v: e.target.value })}
      />
    );
  if (val.k === 'room')
    return (
      <Select
        className="ui-select"
        aria-label="Θάλαμος"
        value={String(val.v)}
        onChange={(e: ValueEvent) => onChange({ k: 'room', v: Number(e.target.value) })}
      >
        {roomNamesFor(st)
          .map((nm, i) => ({ n: i + 1, nm }))
          .map((r) => (
            <option key={r.n} value={r.n}>
              {r.nm || 'Θάλαμος ' + r.n}
            </option>
          ))}
      </Select>
    );
  if (val.k === 'svc')
    return (
      <Select
        className="ui-select"
        aria-label="Υπηρεσία"
        value={val.v}
        onChange={(e: ValueEvent) => onChange({ k: 'svc', v: e.target.value })}
      >
        <option value="">Διάλεξε υπηρεσία…</option>
        {blocksOf(st).map((b) => (
          <option key={b.id} value={b.id}>
            {b.name}
          </option>
        ))}
      </Select>
    );
  return null;
}

/** «Μια τιμή της εφαρμογής». */
export function ValuePick({ val, onChange }: { val: HkValSrc; onChange: (v: HkValSrc) => void }) {
  const { state } = useStore();
  // an office with no own field sees the list as before; a stored column keeps its kind
  const kinds = KINDS.filter(([k]) => k !== 'own' || val.k === 'own' || ownChoices(state).length > 0);
  return (
    <div className="hkcols__sub">
      <Select
        className="ui-select"
        aria-label="Τι τιμή"
        value={val.k}
        onChange={(e: ValueEvent) => onChange(START[e.target.value as HkValSrc['k']])}
      >
        {kinds.map(([k, l]) => (
          <option key={k} value={k}>
            {l}
          </option>
        ))}
      </Select>
      <Param val={val} onChange={onChange} />
    </div>
  );
}

/** «Άθροισμα άλλων στηλών»: the columns to add. */
export function SumPick({
  choices,
  sum,
  onChange,
}: {
  choices: [string, string][];
  sum: string[];
  onChange: (s: string[]) => void;
}) {
  return (
    <div className="hkcols__sub hkcols__sub--sum">
      {choices.map(([k, label]) => (
        <label key={k} className="hkcols__tick">
          <input
            type="checkbox"
            checked={sum.includes(k)}
            onChange={(e) => onChange(e.target.checked ? [...sum, k] : sum.filter((x) => x !== k))}
          />{' '}
          {label}
        </label>
      ))}
    </div>
  );
}
