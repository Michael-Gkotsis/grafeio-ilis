// Έντυπα › value tables: the terms of one calculation. A term is [±] a count of the catalogue [a filter] [✕];
// «+ Όρος» adds one. A «−» term takes out the people the «+» terms count (every person once).
// Purpose: `Terms` (with its own `MetricSelect` and `FilterEditor`).
// Does NOT: count anything (core/reports/values.ts holds the catalogue and the rules).
// Owner layer: renderer/pages/reports. Why: moved from screens/valueEditor.ts; htm became TSX with the same markup.
// Covering test: test/values.test.ts, test/rep-page.test.ts.
import { useMemo, useState } from 'react';
import type { AppState } from '../../../../../shared/domain';
import {
  filterChoices,
  filterText,
  hasFilter,
  metricGroups,
  metricOf,
  type VFilter,
  type VTerm,
} from '../../../../../shared/values';
import { cx } from '../../../../shared/lib/cx';
import { Button, Icon, Select, type ValueEvent } from '../../../../shared/ui';

interface MetricSelectProps {
  s: AppState;
  value: string;
  onChange: (e: ValueEvent) => void;
  label: string;
}

// The catalogue of counts as a list with search, grouped like the registry. A count that no longer exists says so.
function MetricSelect({ s, value, onChange, label }: MetricSelectProps) {
  // the catalogue depends only on the settings (own statuses, services), not on the people
  const groups = useMemo(() => metricGroups(s), [s.settings]);
  const m = metricOf(s, value);
  return (
    <Select
      className={cx('ui-select vt-metric', !m && 'is-off')}
      search={true}
      aria-label={label}
      data-tip={m?.tip}
      value={value}
      onChange={onChange}
    >
      {!m && <option value={value}>(δεν υπάρχει πια)</option>}
      {groups.map((g) => (
        <optgroup key={g.group} label={g.group}>
          {g.items.map((x) => (
            <option key={x.id} value={x.id}>
              {x.label}
            </option>
          ))}
        </optgroup>
      ))}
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
    const kept = Object.entries({ ...f, ...x }).filter(([, v]) => v !== '' && v != null);
    set(kept.length ? (Object.fromEntries(kept) as VFilter) : undefined);
  };
  return (
    <span className="vt-filter">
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
      <Select
        className="ui-select"
        aria-label="Θάλαμος"
        value={f?.room != null ? String(f.room) : ''}
        onChange={(e) => put({ room: e.target.value === '' ? undefined : +e.target.value })}
      >
        <option value="">Όλοι οι θάλαμοι</option>
        {ch.rooms.map((n) => (
          <option key={n} value={String(n)}>
            {'Θάλαμος '}
            {n}
          </option>
        ))}
      </Select>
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
        aria-label="Οπλισμός"
        value={f?.arm ?? ''}
        onChange={(e) => put({ arm: e.target.value as VFilter['arm'] })}
      >
        {ARM.map(([v, l]) => (
          <option key={v} value={v}>
            {l}
          </option>
        ))}
      </Select>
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
    </span>
  );
}

/** Props of `Terms`: the terms, the way to change them, the id of «+ Όρος» and how many terms must stay. */
export interface TermsProps {
  s: AppState;
  terms: VTerm[];
  set: (terms: VTerm[]) => void;
  id?: string;
  min: number;
}

/** The terms of one calculation, each with its sign, count, filter and remove button, and «+ Όρος» (up to 8). */
export function Terms({ s, terms, set, id, min }: TermsProps) {
  const put = (i: number, x: Partial<VTerm>) => set(terms.map((t, j) => (j === i ? { ...t, ...x } : t)));
  const [open, setOpen] = useState<number[]>(() =>
    terms.map((t, i) => (hasFilter(t.filter) ? i : -1)).filter((i) => i >= 0),
  );
  const toggle = (i: number) => setOpen((o) => (o.includes(i) ? o.filter((x) => x !== i) : [...o, i]));
  return (
    <div className="vt-terms">
      {terms.map((t, i) => {
        const num = metricOf(s, t.metric)?.kind === 'num';
        const shown = open.includes(i) && !num;
        return (
          // biome-ignore lint/suspicious/noArrayIndexKey: frozen DOM, the same markup and keys as before the move
          <div key={i} className="vt-term">
            <button
              type="button"
              className={cx('vt-sign', t.sign === '-' && 'is-minus')}
              aria-label={'Πρόσημο του όρου ' + (i + 1) + ': ' + (t.sign === '-' ? 'μείον' : 'συν')}
              data-tip={
                t.sign === '-'
                  ? 'Αφαιρεί όσους μετρά αυτός ο όρος. Πάτα για +'
                  : 'Προσθέτει (κάθε άτομο μία φορά). Πάτα για −'
              }
              onClick={() => put(i, { sign: t.sign === '-' ? '+' : '-' })}
            >
              {t.sign === '-' ? '−' : '+'}
            </button>
            <MetricSelect
              s={s}
              value={t.metric}
              label={'Μέτρηση του όρου ' + (i + 1)}
              onChange={(e) => put(i, { metric: e.target.value })}
            />
            <Button
              size="sm"
              variant="ghost"
              aria-pressed={shown}
              disabled={num}
              why="Αριθμός (όχι άτομα): δεν φιλτράρεται"
              data-tip="Μόνο ουλαμός, θάλαμος, βαθμός, ένοπλοι ή στελέχη από αυτή τη μέτρηση"
              onClick={() => toggle(i)}
            >
              Φίλτρο{!num && hasFilter(t.filter) ? ': ' + filterText(t.filter) : ''}
            </Button>
            <Button
              size="icon"
              variant="ghost"
              aria-label={'Βγάλε τον όρο ' + (i + 1)}
              disabled={terms.length <= min}
              why="Χρειάζεται τουλάχιστον ένας όρος"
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
                      return filter ? { ...rest, filter } : rest;
                    }),
                  )
                }
              />
            )}
          </div>
        );
      })}
      <Button
        size="sm"
        variant="outline"
        disabled={terms.length >= 8}
        why="Ως 8 όροι"
        id={id}
        onClick={() => set([...terms, { sign: '+', metric: 'str.total' }])}
      >
        + Όρος
      </Button>
    </div>
  );
}
