// How a view opens: as a table or as a chart.
//
// Purpose: `openLookOf` (the stored choice of a view) and `drawnLook` (the choices the chart shows now).
// Does NOT: save (model/useOpenAs.ts) or draw.
// Owner layer: renderer/pages/tableview (pure).
// Why: a view that can be changed keeps the choice itself, so it travels with it; the others keep it on this PC.
// Covering test: test/tableview-open-as.test.ts.
import { readViewLook, type ChartLook, type ViewLook } from '../../../../core/tableview/chartLook';
import type { Chart } from './chart';
import type { PageView } from './savedViews';

/** The opening choice of `view`; undefined = as a table. */
export const openLookOf = (view: PageView, byPc: Record<string, unknown> | undefined): ViewLook | undefined =>
  view.canChange ? view.saved?.look : readViewLook(byPc?.[view.id]);

/** The choices of the chart as it is drawn: its type and columns, and the rows the user left out. */
export function drawnLook(chart: Chart, chosen: ChartLook): ChartLook {
  const cols = chart.head?.chosen.map((c) => ({ id: c.id, slot: c.slot as number }));
  return {
    ...chosen,
    ...(chart.kind !== 'none' && { type: chart.kind }),
    ...(cols?.length && { cols }),
  };
}
