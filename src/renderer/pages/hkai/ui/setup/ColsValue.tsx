// What a column with no group counts: a value of the app, or the sum of other columns (PC.6b).
// Purpose: `ValuePick` (kind of value + its choice: a post, a role, a room, a duty of the day) and `SumPick` (a tick box for each
//   column that counts people; two or more).
// Does NOT: save (the panel does) or count (core/hkai/hkValueCounts.ts).
// Owner layer: renderer/pages/hkai. Why: Michael 15/12 (mockup C13): «Μια τιμή της εφαρμογής» and «Άθροισμα άλλων στηλών».
// Covering test: test/pc6b-cols-screen.test.ts.
import { fieldOptions } from '../../../../../core/people/fieldLists';
import type { HkValSrc } from '../../../../../core/model/lists';
import { roomNamesFor } from '../../../../../core/model/roomNames';
import { blocksOf } from '../../../../../core/model/settingsAccess';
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
];
const START: Record<HkValSrc['k'], HkValSrc> = {
  post: { k: 'post', v: '' },
  role: { k: 'role', v: '' },
  room: { k: 'room', v: 1 },
  outs: { k: 'outs' },
  stay: { k: 'stay' },
  svc: { k: 'svc', v: '' },
};

/** The second choice of a value: a typed or listed text, a room, or a duty. */
function Param({ val, onChange }: { val: HkValSrc; onChange: (v: HkValSrc) => void }) {
  const { state } = useStore();
  const st = state.settings;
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
  return (
    <div className="hkcols__sub">
      <Select
        className="ui-select"
        aria-label="Τι τιμή"
        value={val.k}
        onChange={(e: ValueEvent) => onChange(START[e.target.value as HkValSrc['k']])}
      >
        {KINDS.map(([k, l]) => (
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
