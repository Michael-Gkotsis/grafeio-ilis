// A table whose number column has an inline bar, and an optional status cell («✓ 15/12», «⚠ 05/12»).
// Purpose: `BarTable` for lists where the exact number matters and the bar only helps the eye (last duty per man).
// Does NOT: sort the rows or judge the numbers; the status tone comes from the caller and always comes with ✓ or ⚠.
// Owner layer: renderer/shared/ui/charts. Why: a table is the chart view of a ranking when rows have a second fact.
// Covering test: test/charts-render.test.tsx.
import type { CSSProperties } from 'react';
import { cx } from '../../lib/cx';
import { fmtNum } from './model/scale';
import type { PickInfo } from './useChartTip';

/** The status cell of a row: the text after the mark (a date) and the tone. */
export interface RowStatus {
  tone: 'ok' | 'warn' | 'bad';
  text: string;
}

/** A row of the table. */
export interface BarTableRow {
  key: string;
  name: string;
  value: number;
  status?: RowStatus;
}

/** Props of `BarTable`. */
export interface BarTableProps {
  rows: BarTableRow[];
  /** Headings: name column, number column, status column (shown only when a row has a status). */
  head?: { name: string; value: string; status?: string };
  /** Called with the row when the user presses its name. */
  onPick?: (info: PickInfo) => void;
  className?: string;
}

/** The table. Bars are as long as value / biggest value (through the CSS variable `--w`). */
export function BarTable({
  rows,
  head = { name: 'Όνομα', value: 'Πλήθος', status: 'Τελευταία' },
  onPick,
  className,
}: BarTableProps) {
  const top = Math.max(1, ...rows.map((r) => r.value));
  const withStatus = rows.some((r) => r.status);
  return (
    <table className={cx('btable', className)}>
      <thead>
        <tr>
          <th scope="col">{head.name}</th>
          <th scope="col">{head.value}</th>
          {withStatus && <th scope="col">{head.status}</th>}
        </tr>
      </thead>
      <tbody>
        {rows.map((r, i) => (
          <tr key={r.key}>
            <th scope="row">
              {onPick ? (
                <button
                  type="button"
                  className="btable__pick"
                  onClick={() => onPick({ category: r.name, index: i, seriesKey: r.key, value: r.value })}
                >
                  {r.name}
                </button>
              ) : (
                r.name
              )}
            </th>
            <td>
              <div className="btable__cell">
                <b
                  className="btable__bar chart-c1"
                  style={{ '--w': `${Math.round((r.value / top) * 100)}%` } as CSSProperties}
                />
                <span className="btable__num">{fmtNum(r.value)}</span>
              </div>
            </td>
            {withStatus && (
              <td>
                {r.status && (
                  <span
                    className={cx('btable__status', `btable__status--${r.status.tone}`)}
                  >{`${r.status.tone === 'ok' ? '✓' : '⚠'} ${r.status.text}`}</span>
                )}
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
