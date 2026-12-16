// The chart of one answer: columns, stacks, lines, ranked bars, month map, one number, or the table.
//
// Purpose: `Chart` picks the component of the kit (`shared/ui/charts`) for the kind the screen shows, gives it the series
//   that `model/view.ts` made from the table, and turns a press on a mark into a cell of the table (`onCell`).
// Does NOT: decide the kind (view.ts `shownKind`), hold the pressed cell or ask for the people.
// Owner layer: renderer/pages/analyses. Why: one place knows the sizes: a chart with many days gets a wide plot and the
//   frame scales it down to the column (`max-width: 100%`).
// Covering test: test/analyses-screen.test.ts.
import type { Query, Table } from '../../../../core/analytics/types';
import type { Dist } from '../model/dist';
import { BarList, ColumnChart, LineChart, MonthMap, StatTile, fmtNum, type PickInfo } from '../../../shared/ui/charts';
import {
  ALL_KEY,
  barRows,
  type BarOrder,
  cellOfPick,
  monthValues,
  shape,
  titleOf,
  unitOf,
  type Cell,
  type Drawn,
} from '../model/view';
import { rangeText } from '../model/words';
import { useMatrixLook, type MatrixState } from '../model/useMatrixLook';
import { MoreChart, type MoreKind } from './MoreCharts';
import type { EditQuery } from './MatrixBar';
import { ResultTable } from './ResultTable';

interface Props {
  q: Query;
  t: Table;
  kind: Drawn;
  onCell: (c: Cell) => void;
  /** The order of the bars (a date group keeps the order of time). */
  order?: BarOrder;
  /** The table kind: changes the question (the cell choices) and keeps its look in the page. */
  edit?: EditQuery;
  matrix?: MatrixState;
  /** The distribution of the people, for the kind 'dist' (null while it is made). */
  dist?: Dist | null;
}
const MORE: Drawn[] = ['stacked100', 'dist', 'dots', 'pie'];

const wide = (n: number, min: number): number => Math.min(900, Math.max(min, 60 + n * 40));
const HELP = 'πάτησε ένα σημάδι για να δεις τα άτομα · ';

/** The chart for `kind`. */
export function Chart({ q, t, kind, onCell, order, edit, matrix, dist }: Props) {
  const own = useMatrixLook();
  const look = matrix ?? own;
  const title = titleOf(q);
  const sub = HELP + rangeText(q.range);
  const unit = unitOf(q);
  const { categories, series, keys } = shape(t);
  const bars = kind === 'bars' ? barRows(q, t, order) : { rows: [], at: [] };
  const pick = (info: PickInfo) => {
    const c = cellOfPick(q, t, kind, info, bars.at);
    if (c) onCell(c);
  };
  if (MORE.includes(kind))
    return (
      <MoreChart
        q={q}
        t={t}
        kind={kind as MoreKind}
        title={title}
        sub={sub}
        unit={unit}
        onCell={onCell}
        dist={dist}
        near={look.near}
        onNear={look.setNear}
      />
    );
  if (kind === 'tiles')
    return <StatTile label={title} value={fmtNum(t.total) + (unit === '%' ? '%' : '')} note={rangeText(q.range)} />;
  if (kind === 'table') return <ResultTable q={q} t={t} onCell={onCell} edit={edit} matrix={matrix} />;
  if (kind === 'line')
    return (
      <LineChart
        labels={categories}
        series={series}
        keys={keys}
        title={title}
        sub={sub}
        unit={unit === '%' ? '%' : ''}
        onPick={pick}
        endDay={series.length === 1 && series[0].key === ALL_KEY}
        width={wide(categories.length, 560)}
      />
    );
  if (kind === 'map') {
    const mm = monthValues(q, t);
    return <MonthMap {...mm} title={title} sub={sub} unit={unit} onPick={pick} />;
  }
  if (kind === 'bars') {
    const values = bars.rows.map((r) => r.value);
    const average = values.length > 2 ? values.reduce((a, b) => a + b, 0) / values.length : undefined;
    return <BarList rows={bars.rows} title={title} sub={sub} unit={unit} average={average} onPick={pick} />;
  }
  return (
    <ColumnChart
      categories={categories}
      series={series}
      keys={keys}
      stacked={kind === 'stacked'}
      title={title}
      sub={sub}
      unit={unit}
      onPick={pick}
      width={wide(categories.length * (kind === 'stacked' ? 1 : Math.max(1, series.length)), 360)}
      height={240}
    />
  );
}
