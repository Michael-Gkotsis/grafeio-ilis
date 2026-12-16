// The charts of L25.15: 100% stacks, the distribution, the dots (πριν και τώρα) and the pie.
//
// Purpose: `MoreChart` gives the numbers of the answer to the kit component of the kind, and turns a press on a mark into a cell of
//   the table (`onCell`). The distribution is drawn from its own table (`dist.table`: one row for each bucket), so a press on a
//   bar opens the people of that bucket.
// Does NOT: decide the kind (view.ts `shownKind`), ask the distribution (useDist.ts) or hold the switch «Κοντινές τιμές» (the page).
// Owner layer: renderer/pages/analyses. Why: each of them draws ONE `svg.chart__svg` through the frame of the kit, so the Excel
//   gets its picture like for every other chart.
// Covering test: test/analyses-chart-kinds-render.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import { ColumnChart, DotPlot, PieChart, type PickInfo } from '../../../shared/ui/charts';
import type { Dist } from '../model/dist';
import { ALL_KEY, cellOfPick, shape, type Cell, type Drawn } from '../model/view';
import { cx } from '../../../shared/lib/cx';

/** The kinds this file draws. */
export type MoreKind = Extract<Drawn, 'stacked100' | 'dist' | 'dots' | 'pie'>;
interface Props {
  q: Query;
  t: Table;
  kind: MoreKind;
  title: string;
  sub: string;
  unit: string;
  onCell: (c: Cell) => void;
  /** The distribution of the people (null while it is made). */
  dist?: Dist | null;
  near: boolean;
  onNear: (on: boolean) => void;
}

const wide = (n: number, min: number): number => Math.min(900, Math.max(min, 60 + n * 40));

function Dots({
  t,
  near,
  onNear,
  title,
  sub,
  unit,
  onPick,
}: Pick<Props, 't' | 'near' | 'onNear' | 'title' | 'sub' | 'unit'> & { onPick: (i: PickInfo) => void }) {
  // why: the fit rule gives exactly 2 columns; an empty table (a test, a late answer) must still draw, not throw
  const none = { key: '', label: '' };
  const before = t.cols[0] ?? none;
  const now = t.cols[1] ?? none;
  return (
    <>
      <div className="an__dots-bar">
        <button
          type="button"
          className={cx('an__seg-btn', near && 'is-on')}
          aria-pressed={near}
          onClick={() => onNear(!near)}
        >
          Κοντινές τιμές
        </button>
        <span className="an__note">
          {near ? 'Ο άξονας ξεκινά κοντά στη μικρότερη τιμή.' : 'Ο άξονας ξεκινά από το 0.'}
        </span>
      </div>
      <DotPlot
        rows={t.rows.map((r, i) => ({
          key: r.key || ALL_KEY,
          label: r.label,
          before: t.cells[i][0] ?? null,
          now: t.cells[i][1] ?? null,
        }))}
        beforeName={before.label}
        nowName={now.label}
        beforeKey={before.key || ALL_KEY}
        nowKey={now.key || ALL_KEY}
        near={near}
        unit={unit === '%' ? '%' : ''}
        title={title}
        sub={sub}
        onPick={onPick}
      />
    </>
  );
}

/** The chart. */
export function MoreChart({ q, t, kind, title, sub, unit, onCell, dist, near, onNear }: Props) {
  const give = (c: Cell | null) => c && onCell(c);
  if (kind === 'dist') {
    if (!dist) return <p className="an__note">Υπολογισμός…</p>;
    const { categories, series, keys } = shape(dist.table);
    return (
      <>
        <ColumnChart
          categories={categories}
          series={series}
          keys={keys}
          title={title}
          sub={sub}
          unit="άτομα"
          onPick={(info) => give(cellOfPick(q, dist.table, 'dist', info))}
          width={wide(categories.length, 360)}
          height={240}
        />
        {/* the axis under the columns is «how many each one did»: say it, or 3 → 78 reads as «3 people» */}
        <p className="an__note">Κάθε στήλη = πόσα άτομα έκαναν τόσες (0, 1, 2…). Σύνολο {dist.people} άτομα.</p>
        {dist.note && <p className="an__note">{dist.note}</p>}
      </>
    );
  }
  if (kind === 'pie')
    return (
      <PieChart
        parts={t.rows.map((r, i) => ({ key: r.key || ALL_KEY, label: r.label, value: t.rowTotals[i] }))}
        title={title}
        sub={sub}
        unit={unit}
        onPick={(info) => give({ i: t.rows.findIndex((r) => (r.key || ALL_KEY) === info.seriesKey), j: 0 })}
      />
    );
  if (kind === 'dots')
    return (
      <Dots
        t={t}
        near={near}
        onNear={onNear}
        title={title}
        sub={sub}
        unit={unit}
        onPick={(info) => give(cellOfPick(q, t, 'dots', info))}
      />
    );
  const { categories, series, keys } = shape(t);
  return (
    <ColumnChart
      categories={categories}
      series={series}
      keys={keys}
      percent
      title={title}
      sub={sub}
      unit={unit === '%' ? '' : unit}
      onPick={(info) => give(cellOfPick(q, t, 'stacked100', info))}
      width={wide(categories.length, 360)}
      height={240}
    />
  );
}
