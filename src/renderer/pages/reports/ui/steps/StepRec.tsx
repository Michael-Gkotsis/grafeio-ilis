// Έντυπα › form page, step «Ποια μπαίνουν» of a table of records (a thing of «Αναλύσεις»): the sentence of what goes
// in, the days, the conditions, the order and how many rows.
//
// Purpose: `StepRec`.
// Does NOT: pick anybody (core/reports `recList`), draw the list of the rows (ui/PagePreview.tsx) or write the lines of
//   conditions (features/table-conds, the lines of «Αναλύσεις»).
// Owner layer: renderer/pages/reports.
// Why: a thing is judged on its own columns, so its step is not the step of the soldiers (StepPick.tsx).
// Covering test: test/rec-screens.test.ts.
import { useState } from 'react';
import { recRow } from '../../../../../core/reports/recShape';
import type { RecDef } from '../../../../../core/reports/recTypes';
import { paperChoices, periodKey, periodOfKey } from '../../../../../core/tableview/paperPeriod';
import { THINGS } from '../../../../../core/tableview/things/catalogue';
import { goingSay } from '../../../../../core/tableview/things/words';
import type { ColDef, TableDef } from '../../../../../core/tableview';
import type { Report } from '../../../../../shared/reports';
import {
  BLANK,
  CondLine,
  type Draft,
  draftsOf,
  MAX_CONDS,
  MAX_GROUPS,
  offered,
  sortDirs,
  toConds,
} from '../../../../features/table-conds';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { dayWords } from '../../model/flow';
import { withFirst, withSort, withThen, withWho } from '../../model/recConds';

/** Props of `StepRec`. `n` = the rows of the paper now; `d` = the day of the paper. */
export interface StepRecProps {
  rec: RecDef;
  set: (rec: RecDef) => void;
  n: number;
  d: string;
  day: Report['day'];
}

type Sort = NonNullable<TableDef['sort']>;
type Props = Pick<StepRecProps, 'rec' | 'set'> & { cols: ColDef[] };

// the lines the user writes; only the whole ones go into the definition
function Conds({ rec, set, cols, d }: Props & { d: string }) {
  const { state } = useStore();
  const [groups, setGroups] = useState<Draft[][]>(() => draftsOf(rec.who));
  const row = recRow(rec.of);
  const list = groups.length ? groups : [[]];
  const save = (next: Draft[][]) => {
    setGroups(next);
    set(withWho(rec, toConds(state, next, row)));
  };
  const at = (g: number, i: number, line: Draft | null) =>
    save(
      list
        .map((group, x) =>
          x !== g ? group : line ? group.map((l, y) => (y === i ? line : l)) : group.filter((_, y) => y !== i),
        )
        .filter((group) => group.length),
    );
  const def: TableDef = { v: 1, row, cols: [], period: rec.period };
  return (
    <div className="reprec__conds">
      {list.map((group, g) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: a group has no identity but its place
        <div key={g} className="reprec__group">
          {g > 0 && <p className="tv__or">ή</p>}
          {group.map((line, i) => (
            <CondLine
              // biome-ignore lint/suspicious/noArrayIndexKey: a line has no identity but its place
              key={i}
              line={line}
              cols={cols}
              kind="who"
              day={d}
              gone={cols.some((c) => c.id === line.f) || !line.f ? undefined : 'Στήλη'}
              def={def}
              onChange={(l) => at(g, i, l)}
            />
          ))}
          {group.length < MAX_CONDS && (
            <button
              type="button"
              className="tv__link"
              onClick={() => save(list.map((x, y) => (y === g ? [...x, BLANK] : x)))}
            >
              + Όρος
            </button>
          )}
        </div>
      ))}
      {groups.length > 0 && groups.length < MAX_GROUPS && (
        <button type="button" className="tv__link" onClick={() => save([...list, [BLANK]])}>
          + Ομάδα όρων (ή)
        </button>
      )}
    </div>
  );
}

interface KeyProps {
  label: string;
  none: string;
  sort: Sort | undefined;
  cols: ColDef[];
  onChange: (sort: Sort | undefined) => void;
}

// one order: the column, and which way
function SortKey({ label, none, sort, cols, onChange }: KeyProps) {
  const col = cols.find((c) => c.id === sort?.col);
  return (
    <div className="field">
      <span className="field__label">{label}</span>
      <div className="reprec__sort">
        <Select
          aria-label={label}
          className="ui-select"
          value={col?.id ?? ''}
          onChange={(e) => {
            const next = cols.find((c) => c.id === e.target.value);
            onChange(next ? { col: next.id, dir: sortDirs(next)[0].dir } : undefined);
          }}
        >
          <option value="">{none}</option>
          {cols.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
        </Select>
        {col && sort && (
          <Select
            aria-label={label + ': φορά'}
            className="ui-select"
            value={sort.dir}
            onChange={(e) => onChange({ col: col.id, dir: e.target.value as Sort['dir'] })}
          >
            {sortDirs(col).map((x) => (
              <option key={x.dir} value={x.dir}>
                {x.label}
              </option>
            ))}
          </Select>
        )}
      </div>
    </div>
  );
}

// the order, and «only the first n»
function Order({ rec, set, cols }: Props) {
  return (
    <>
      <SortKey
        label="Σειρά"
        none={THINGS[rec.of as keyof typeof THINGS]?.order ?? 'όπως γράφτηκαν'}
        sort={rec.sort}
        cols={cols}
        onChange={(x) => set(withSort(rec, x))}
      />
      {rec.sort && (
        <SortKey
          label="Μετά κατά"
          none="Κανένα"
          sort={rec.then}
          cols={cols.filter((c) => c.id !== rec.sort?.col)}
          onChange={(x) => set(withThen(rec, x))}
        />
      )}
      <div className="field">
        <span className="field__label">Μόνο οι πρώτες γραμμές (κενό = όλες)</span>
        <input
          type="number"
          min={1}
          className="ui-input reprec__n"
          aria-label="Μόνο οι πρώτες γραμμές"
          value={rec.n ?? ''}
          onChange={(e) => set(withFirst(rec, Number(e.target.value)))}
        />
      </div>
    </>
  );
}

/** The step of a table of records. */
export function StepRec({ rec, set, n, d, day }: StepRecProps) {
  const { state } = useStore();
  const cols = offered(state, recRow(rec.of), false);
  return (
    <div className="stack">
      <p className="reprec__say" role="status">
        {(rec.offices ? 'Οι γραμμές βγαίνουν από τα γραφεία' : goingSay(rec.of, n, !!rec.n && n === rec.n)) +
          ', ' +
          dayWords(day) +
          '.'}
      </p>
      <div className="field">
        <span className="field__label">Για ποιες μέρες στο χαρτί</span>
        <Select
          aria-label="Για ποιες μέρες στο χαρτί"
          className="ui-select"
          value={periodKey(rec.period)}
          onChange={(e) => {
            const period = periodOfKey(e.target.value, rec.period);
            if (period) set({ ...rec, period });
          }}
        >
          {paperChoices(rec.period, !!state.settings.essos?.from).map((x) => (
            <option key={x.value} value={x.value}>
              {x.label}
            </option>
          ))}
        </Select>
      </div>
      <div className="field">
        <span className="field__label">Όροι</span>
        <Conds rec={rec} set={set} cols={cols} d={d} />
      </div>
      <Order rec={rec} set={set} cols={cols} />
    </div>
  );
}
