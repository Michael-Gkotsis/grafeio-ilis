// The frame of a chart: title, sub line, «Πίνακας» switch, actions, and the chart or its table.
// Purpose: `ChartFrame` (the card of every chart), `Legend` (the series list) and `DataTable` (the plain table view).
// Does NOT: draw marks, hold colour values (ChartFrame.css reads the --chart-* tokens) or fetch data.
// Owner layer: renderer/shared/ui/charts. Why: every chart has the same head and the same table view, so a number is
//   never only a picture.
// Covering test: test/charts-render.test.tsx.
import { useState, type ReactNode } from 'react';
import { cx } from '../../lib/cx';
import { slotClass, type Slot } from './model/series';
import type { TableData } from './model/tables';

/** Props of `ChartFrame`. */
export interface ChartFrameProps {
  title?: string;
  /** Second line under the title: the period, the unit of the numbers. */
  sub?: string;
  /** Buttons at the right of the title (a filter, «Εκτύπωση»). */
  actions?: ReactNode;
  /** The same numbers as plain rows; without it there is no «Πίνακας» switch. */
  table?: TableData;
  /** Starts on the table view (print, tests). */
  initialTable?: boolean;
  /** The chart. */
  children?: ReactNode;
  className?: string;
  /** The chart alone, without the card, its head and the «Πίνακας» switch (the page has its own). */
  bare?: boolean;
}

/** A plain `<table>` of text cells; the first column is the row heading. */
export function DataTable({ data }: { data: TableData }) {
  return (
    <table className="chart__table">
      <thead>
        <tr>
          {data.head.map((h, i) => (
            <th key={h} scope="col" className={cx(i > 0 && 'chart__num')}>
              {h}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {data.rows.map((r) => (
          <tr key={r[0]}>
            {r.map((c, i) =>
              i === 0 ? (
                <th key={c} scope="row">
                  {c}
                </th>
              ) : (
                <td key={data.head[i]} className="chart__num">
                  {c}
                </td>
              ),
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** The series list: one swatch and name each; a chart with two or more series shows it. */
export function Legend({ items }: { items: { key: string; name: string; slot: Slot }[] }) {
  if (items.length < 2) return null;
  return (
    <ul className="chart__legend">
      {items.map((s) => (
        <li key={s.key}>
          <i className={cx('chart__swatch', slotClass(s.slot))} />
          {s.name}
        </li>
      ))}
    </ul>
  );
}

/** The card: head (title, sub, actions, «Πίνακας» switch) and the body (chart, or table when switched). */
export function ChartFrame(props: ChartFrameProps) {
  const { title, sub, actions, table, initialTable = false, children, className, bare } = props;
  const [asTable, setAsTable] = useState(initialTable);
  if (bare) return <div className="chart__bare">{children}</div>;
  const head = title || sub || actions || table;
  return (
    <section className={cx('chart', className)}>
      {head && (
        <header className="chart__head">
          <div className="chart__titles">
            {title && <h3 className="chart__title">{title}</h3>}
            {sub && <p className="chart__sub">{sub}</p>}
          </div>
          <div className="chart__tools">
            {actions}
            {table && (
              <button
                type="button"
                className="chart__switch"
                aria-pressed={asTable}
                onClick={() => setAsTable((v) => !v)}
              >
                {asTable ? 'Γράφημα' : 'Πίνακας'}
              </button>
            )}
          </div>
        </header>
      )}
      {table && asTable ? <DataTable data={table} /> : children}
    </section>
  );
}
