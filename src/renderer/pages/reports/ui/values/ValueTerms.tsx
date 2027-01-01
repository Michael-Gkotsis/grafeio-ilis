// Έντυπα › «Πίνακας με αριθμούς»: the counts of one calculation. A line is [±] a count of the catalogue, «Μόνο
// κάποιοι…» (one platoon, room, rank…) and [✕]; «+ Πρόσθεσε» and «− Αφαίρεσε» give one more line. A «−» line takes
// out the people the «+» lines count (every person once).
// Purpose: `Terms` (with its own `MetricSelect` and `FilterEditor`).
// Does NOT: count anything (core/reports/values.ts holds the catalogue and the rules).
// Owner layer: renderer/pages/reports. Why: moved from screens/valueEditor.ts; Έντυπα redesign step E gave it the
//   words of the new page («όροι» there are the conditions of who goes in, so a line here is a «μέτρηση»).
// Covering test: test/reports-val-step.test.ts, test/values.test.ts.
import { useMemo, useState } from 'react';
import { plainMetric, storedMetric } from '../../../../../core/reports/ownMark';
import { roomLong, roomsOn, type AppState } from '../../../../../shared/domain';
import {
  filterChoices,
  filterText,
  hasFilter,
  metricGroups,
  metricOf,
  type VFilter,
  type VTerm,
} from '../../../../../shared/values';
import { fnShown, sidesOf, sideShown } from '../../../../shared/lib/functions';
import { cx } from '../../../../shared/lib/cx';
import { countOffered, firstMetric, groupTitle, metricLabel, tipShown } from '../../model/repShown';
import { Button, Icon, Select, type ValueEvent } from '../../../../shared/ui';
import { OwnFilter } from './ValueOwn';

interface MetricSelectProps {
  s: AppState;
  value: string;
  onChange: (e: ValueEvent) => void;
  label: string;
}

// The catalogue of counts as a list with search, grouped like the registry. A count that no longer exists says so.
function MetricSelect({ s, value, onChange, label }: MetricSelectProps) {
  // the catalogue depends only on the settings (own statuses, services) and the own fields, not on the people
  const groups = useMemo(() => metricGroups(s), [s.settings, s.ownFields]);
  const m = metricOf(s, value);
  return (
    <Select
      className={cx('ui-select repvals__metric', !m && 'is-off')}
      search={true}
      aria-label={label}
      data-tip={m?.tip && tipShown(s.settings, m.tip)}
      value={m?.id ?? value}
      onChange={onChange}
    >
      {!m && <option value={value}>(δεν υπάρχει πια)</option>}
      {groups.map((g) => {
        const items = g.items.filter((x) => x.id === m?.id || countOffered(s.settings, x));
        return items.length ? (
          <optgroup key={g.group} label={groupTitle(s.settings, g.group)}>
            {items.map((x) => (
              <option key={x.id} value={x.id}>
                {metricLabel(s.settings, x.id, x.label)}
              </option>
            ))}
          </optgroup>
        ) : null;
      })}
    </Select>
  );
}

const ARM: [string, string][] = [
  ['', 'Όλοι'],
  ['armed', 'Ένοπλοι'],
  ['unarmed', 'Άοπλοι'],
];
const WHO: [string, string][] = [
  ['', 'Στρατιώτες και στελέχη'],
  ['soldiers', 'Μόνο στρατιώτες'],
  ['cadre', 'Μόνο στελέχη'],
];
interface FilterEditorProps {
  s: AppState;
  f?: VFilter;
  /** Gets the new filter, or nothing when every choice is back to «all». */
  set: (f?: VFilter) => void;
}
function FilterEditor({ s, f, set }: FilterEditorProps) {
  const ch = useMemo(() => filterChoices(s), [s.people, s.cadreList, s.settings]);
  const put = (x: Partial<VFilter>) => {
    const kept = Object.entries({ ...f, ...x }).filter(
      ([, v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length),
    );
    set(kept.length ? (Object.fromEntries(kept) as VFilter) : undefined);
  };
  // a condition of a closed side is not offered; one in use stays
  const soldiers = sideShown(s.settings, 'p');
  return (
    <span className="repvals__only">
      {(soldiers || !!f?.unit) && (
        <Select
          className="ui-select"
          aria-label="Ουλαμός"
          value={f?.unit ?? ''}
          onChange={(e) => put({ unit: e.target.value })}
        >
          <option value="">Όλοι οι ουλαμοί</option>
          {ch.units.map((u) => (
            <option key={u} value={u}>
              {u}
            </option>
          ))}
        </Select>
      )}
      {roomsOn(s.settings) && (soldiers || f?.room != null) && (
        <Select
          className="ui-select"
          aria-label="Θάλαμος"
          value={f?.room != null ? String(f.room) : ''}
          onChange={(e) => put({ room: e.target.value === '' ? undefined : +e.target.value })}
        >
          <option value="">Όλοι οι θάλαμοι</option>
          {ch.rooms.map((n) => (
            <option key={n} value={String(n)}>
              {roomLong(s.settings, n)}
            </option>
          ))}
        </Select>
      )}
      <Select
        className="ui-select"
        aria-label="Βαθμός"
        value={f?.rank ?? ''}
        onChange={(e) => put({ rank: e.target.value })}
      >
        <option value="">Όλοι οι βαθμοί</option>
        {ch.ranks.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </Select>
      <Select
        className="ui-select"
        aria-label={fnShown(s.settings, 'weapons') ? 'Οπλισμός' : 'Ένοπλοι ή άοπλοι'}
        value={f?.arm ?? ''}
        onChange={(e) => put({ arm: e.target.value as VFilter['arm'] })}
      >
        {ARM.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
      {(sidesOf(s.settings) === 'all' || !!f?.who) && (
        <Select
          className="ui-select"
          aria-label="Στρατιώτες ή στελέχη"
          value={f?.who ?? ''}
          onChange={(e) => put({ who: e.target.value as VFilter['who'] })}
        >
          {WHO.map(([v, l]) => (
            <option key={v} value={v}>
              {l}
            </option>
          ))}
        </Select>
      )}
      <OwnFilter s={s} list={f?.own} set={(own) => put({ own })} />
    </span>
  );
}

// the help of «Μόνο κάποιοι…» names only the sides that show
const onlyTip = (st: AppState['settings'], own: boolean) => {
  const sides = sidesOf(st);
  const some = sides === 'c' ? 'βαθμός ή ένοπλοι' : 'ουλαμός, θάλαμος, βαθμός, ένοπλοι';
  const more = (sides === 'all' ? ' ή στελέχη' : '') + (own ? ' ή όσοι περνούν όρο σε δικό σου πεδίο' : '');
  return 'Μόνο ' + some + more + ' από αυτή τη μέτρηση';
};

/** Props of `Terms`: the lines, the way to change them, the id of «+ Πρόσθεσε» and how many lines must stay. */
export interface TermsProps {
  s: AppState;
  terms: VTerm[];
  set: (terms: VTerm[]) => void;
  id?: string;
  min: number;
}

/** The lines of one calculation, each with its sign, count, «Μόνο κάποιοι…» and remove button (up to 8). */
export function Terms({ s, terms, set, id, min }: TermsProps) {
  const put = (i: number, x: Partial<VTerm>) => set(terms.map((t, j) => (j === i ? { ...t, ...x } : t)));
  const [open, setOpen] = useState<number[]>(() =>
    terms.map((t, i) => (hasFilter(t.filter) ? i : -1)).filter((i) => i >= 0),
  );
  const toggle = (i: number) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));
  return (
    <div className="repvals__terms">
      {terms.map((t, i) => {
        const m = metricOf(s, t.metric);
        const num = m?.kind === 'num' && !m.of;
        const shown = open.includes(i) && !num;
        const only = !num && hasFilter(t.filter) ? filterText(t.filter, undefined, s) : '';
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
          <div key={i} className="repvals__term">
            <button
              type="button"
              className={cx('repvals__sign', t.sign === '-' && 'is-minus')}
              aria-label={'Πρόσημο της μέτρησης ' + (i + 1) + ': ' + (t.sign === '-' ? 'μείον' : 'συν')}
              data-tip={
                t.sign === '-'
                  ? 'Αφαιρεί όσους μετρά αυτή η γραμμή. Πάτα για +'
                  : 'Προσθέτει (κάθε άτομο μία φορά). Πάτα για −'
              }
              onClick={() => put(i, { sign: t.sign === '-' ? '+' : '-' })}
            >
              {t.sign === '-' ? '−' : '+'}
            </button>
            <MetricSelect
              s={s}
              value={t.metric}
              label={'Μέτρηση ' + (i + 1)}
              onChange={(e) => put(i, { metric: storedMetric(e.target.value, t.filter) })}
            />
            <Button
              size="sm"
              variant="ghost"
              className="repvals__onlybtn"
              aria-pressed={shown}
              disabled={num}
              why="Είναι αριθμός, όχι άτομα: δεν χωρίζεται"
              data-tip={onlyTip(s.settings, !!s.ownFields?.some((x) => !x.hidden))}
              onClick={() => toggle(i)}
            >
              {only ? 'Μόνο: ' + only : 'Μόνο κάποιοι…'}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              className="repvals__x"
              aria-label={'Βγάλε τη μέτρηση ' + (i + 1)}
              disabled={terms.length <= min}
              why="Χρειάζεται τουλάχιστον μία μέτρηση"
              onClick={() => {
                set(terms.filter((_, j) => j !== i));
                setOpen((o) => o.filter((x) => x !== i).map((x) => (x > i ? x - 1 : x)));
              }}
            >
              {Icon.x}
            </Button>
            {shown && (
              <FilterEditor
                s={s}
                f={t.filter}
                set={(filter?: VFilter) =>
                  set(
                    terms.map((x, j) => {
                      if (j !== i) return x;
                      const { filter: _, ...rest } = x;
                      const metric = storedMetric(plainMetric(x.metric), filter);
                      return filter ? { ...rest, metric, filter } : { ...rest, metric };
                    }),
                  )
                }
              />
            )}
          </div>
        );
      })}
      <span className="repvals__termadd">
        <Button
          size="sm"
          variant="outline"
          disabled={terms.length >= 8}
          why="Ως 8 μετρήσεις"
          id={id}
          data-tip="Μετρά και όσους έχει άλλη μία μέτρηση (κάθε άτομο μία φορά)"
          onClick={() => set([...terms, { sign: '+', metric: firstMetric(s.settings) }])}
        >
          + Πρόσθεσε
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={terms.length >= 8}
          why="Ως 8 μετρήσεις"
          data-tip="Βγάζει από τον αριθμό όσους έχει άλλη μία μέτρηση"
          onClick={() => set([...terms, { sign: '-', metric: firstMetric(s.settings) }])}
        >
          − Αφαίρεσε
        </Button>
      </span>
    </div>
  );
}
