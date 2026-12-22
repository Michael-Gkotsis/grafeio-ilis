// The tab «Ταξινόμηση»: by which column first, and by which after it.
//
// Purpose: `SortTab`. The engine sorts only by a column that is shown; with none the rows keep their own order.
// Does NOT: sort (core/tableview does).
// Owner layer: renderer/pages/tableview.
// Covering test: test/tableview-setup.test.ts.
import { colById, type ColDef, type TableDef } from '../../../../../core/tableview';
import { useStore } from '../../../../shared/model';
import { Select } from '../../../../shared/ui';
import { setSort, setThen } from '../../model/edit';
import { rowHead } from '../../model/grid';
import type { TableviewModel } from '../../model/useTableview';

type Sort = NonNullable<TableDef['sort']>;

const words = (col: ColDef): boolean => col.val === 'text' && !col.date;

/** The two directions in words that fit the column. */
function directions(col: ColDef): { dir: Sort['dir']; label: string }[] {
  if (col.date)
    return [
      { dir: 'up', label: 'Από την πιο παλιά μέρα' },
      { dir: 'down', label: 'Από την πιο νέα μέρα' },
    ];
  if (words(col))
    return [
      { dir: 'up', label: 'Α → Ω' },
      { dir: 'down', label: 'Ω → Α' },
    ];
  return [
    { dir: 'down', label: 'Από τις περισσότερες' },
    { dir: 'up', label: 'Από τις λιγότερες' },
  ];
}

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
          onChange(next ? { col: next.id, dir: directions(next)[0].dir } : undefined);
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
          {directions(col).map((d) => (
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
  const { state } = useStore();
  const cols = m.def.cols.flatMap((id) => colById(state, id) ?? []);
  const { sort, then } = m.def;
  return (
    <div className="tv__sort">
      <SortKeyFields
        label="Πρώτα κατά"
        none={rowHead(m.def)}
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
