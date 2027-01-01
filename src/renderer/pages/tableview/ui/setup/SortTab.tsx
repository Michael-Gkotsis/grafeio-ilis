// The tab «Ταξινόμηση»: by which column first, and by which after it.
//
// Purpose: `SortTab`. The engine sorts only by a column that is shown; with none the rows keep their own order.
// Does NOT: sort (core/tableview does).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import type { ColDef, TableDef } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { colOf, setSort, setThen } from '../../model/edit';
import { orderWord } from '../../model/barWords';
import { useOfficeWords } from '../../model/officeWords';
import { isRunning } from '../../model/ownEdit';
import { sortDirs } from '../../../../features/table-conds';
import type { TableviewModel } from '../../model/useTableview';

type Sort = NonNullable<TableDef['sort']>;

interface KeyProps {
  label: string;
  /** The first choice: no sort by a column. */
  none: string;
  sort: Sort | undefined;
  cols: ColDef[];
  disabled?: boolean;
  onChange: (sort: Sort | undefined) => void;
}

function SortKeyFields({ label, none, sort, cols, disabled, onChange }: KeyProps) {
  const col = cols.find((c) => c.id === sort?.col);
  return (
    <>
      <h3 className="tv__lbl">{label}</h3>
      <Select
        aria-label={label}
        value={col?.id ?? ''}
        disabled={disabled}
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
          value={sort.dir}
          onChange={(e) => onChange({ col: col.id, dir: e.target.value as Sort['dir'] })}
        >
          {sortDirs(col).map((d) => (
            <option key={d.dir} value={d.dir}>
              {d.label}
            </option>
          ))}
        </Select>
      )}
    </>
  );
}

/** The tab. */
export function SortTab({ m }: { m: TableviewModel }) {
  const office = useOfficeWords();
  const { state } = useStore();
  // why the filter: a running total has no order of its own, the engine does not sort by it
  const cols = m.def.cols.flatMap((id) => colOf(state, m.def, id) ?? []).filter((c) => !isRunning(m.def, c.id));
  const { sort, then } = m.def;
  return (
    <div className="tv__sort">
      <SortKeyFields
        label="Πρώτα κατά"
        none={orderWord(m.def, office, state)}
        sort={sort}
        cols={cols}
        onChange={(x) => m.setup.change((d) => setSort(d, x))}
      />
      <SortKeyFields
        label="Μετά κατά"
        none="Κανένα"
        sort={sort ? then : undefined}
        cols={cols.filter((c) => c.id !== sort?.col)}
        disabled={!sort}
        onChange={(x) => m.setup.change((d) => setThen(d, x))}
      />
    </div>
  );
}
