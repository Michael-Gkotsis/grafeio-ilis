// The table or the chart of an answer, as the page and the guide draw it.
//
// Purpose: `useGrid` (the grid of the shown answer) and `Drawn` (the skeleton, the chart or the table box).
// Does NOT: ask for the answer (model/useTable.ts) or say why there is none (the caller does).
// Owner layer: renderer/pages/tableview.
// Why: one drawing, so a table being made looks like the table that will open.
// Covering test: test/tableview-screen.test.ts, test/tableview-guide.test.ts.
import { lazy, Suspense, useMemo, type ComponentProps } from 'react';
import { useStore } from '../../../shared/model';
import { gridOf, type Grid } from '../model/grid';
import { firstLevel, openLines } from '../model/officeTree';
import type { ChartState } from '../model/useChart';
import type { Shown, TableState } from '../model/useTable';
import { Skeleton } from './States';
import { useColumns } from './Summary';
import { TableBox } from './TableBox';

// why lazy: the chart kit stays out of the page until «Γράφημα» is pressed
const ChartView = lazy(() => import('./chart/ChartView').then((x) => ({ default: x.ChartView })));

/** The grid of the shown answer with the open lines of a tree of offices, and its columns. */
export function useGrid(shown: Shown | null, open: ReadonlySet<string>) {
  const { today } = useStore();
  const cols = useColumns(shown?.def);
  const full = useMemo(() => (shown ? gridOf(shown.def, shown.answer, cols, today) : null), [shown]);
  const grid = useMemo(() => full && openLines(full, open, !!shown?.def.turned), [full, open, shown]);
  return { grid, cols };
}

type Box = ComponentProps<typeof TableBox>;

/** Props of `Drawn`: what the table box takes besides the grid and its question, and the chart. */
export type DrawnProps = Omit<Box, 'grid' | 'turned' | 'viewKey' | 'question' | 'busy' | 'dim'> & {
  t: TableState;
  grid: Grid | null;
  cols: ReturnType<typeof useColumns>;
  chart: ChartState;
  /** The title above a chart. */
  title: string;
};

/** The table, the chart, or their waiting state. */
export function Drawn({ t, grid, cols, chart, title, ...box }: DrawnProps) {
  const { shown } = t;
  if (!grid || !shown) return t.slow ? <Skeleton /> : <div className="tv__box" />;
  if (chart.on)
    return (
      <Suspense fallback={<div className="tv__box" />}>
        <ChartView
          def={shown.def}
          answer={shown.answer}
          grid={firstLevel(grid)}
          cols={cols}
          state={chart}
          title={title}
          busy={t.busy}
          dim={t.busy && t.slow}
          onOpen={(row, col, rowLabel) => box.onNumber(row, col, rowLabel)}
        />
      </Suspense>
    );
  return (
    <TableBox
      {...box}
      grid={grid}
      turned={!!shown.def.turned}
      viewKey={shown.key}
      question={shown.scope + shown.key + JSON.stringify(shown.def)}
      busy={t.busy}
      dim={t.busy && t.slow}
    />
  );
}
