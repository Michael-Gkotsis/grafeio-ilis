// «⋯» of the page: how the open view opens, and whether it shows on «Σήμερα».
//
// Purpose: `useOpenAs(m, shown)` = the two choices and what they are now.
// Does NOT: draw the menu (ui/OpenAs.tsx).
// Owner layer: renderer/pages/tableview.
// Why: an own view keeps its choice with one `saveView` of the stored view (the changed table is not written).
// Covering test: test/tableview-open-as.test.ts.
import type { ChartLook, ViewLook } from '../../../../core/tableview/chartLook';
import { readTodayViews, TODAY_MAX } from '../../../../core/tableview/todayViews';
import { useReadOnly, useStore } from '../../../shared/model';
import { colOf } from './edit';
import { chartOf } from './chart';
import { gridOf } from './grid';
import { drawnLook, openLookOf } from './openLook';
import { todayCmd, withoutView } from './todayViews';
import type { TableviewModel } from './useTableview';
import type { Shown } from './useTable';

/** The choices of «⋯». */
export function useOpenAs(m: TableviewModel, shown: Shown | null) {
  const { state, today, run } = useStore();
  const readOnly = useReadOnly();
  const { view, views } = m;
  const opens = openLookOf(view, views.tvLook);
  const chosen = readTodayViews(state.settings.todayViews);
  // why: an id with no view (a deleted one) draws no card, so it takes no place
  const live = chosen.filter((c) => views.every.some((v) => v.id === c.id));
  const onToday = chosen.some((v) => v.id === view.id);

  /** The chart of the answer on the screen, as it is drawn or would be. */
  const chartNow = (): ChartLook => {
    if (!shown) return m.chart.look;
    const cols = shown.def.cols.flatMap((id) => colOf(state, shown.def, id) ?? []);
    const grid = gridOf(shown.def, shown.answer, cols, today);
    return drawnLook(chartOf(shown.def, shown.answer, grid, cols, m.chart.look), m.chart.look);
  };

  const openAs = (chart: boolean) => {
    const look: ViewLook | undefined = chart ? { open: 'chart', chart: chartNow() } : undefined;
    m.chart.show(chart);
    if (view.canChange) {
      const { look: _old, ...rest } = view.saved;
      void views.send({ t: 'saveView', view: { ...rest, ...(look && { look }) } });
      return;
    }
    const { [view.id]: _gone, ...others } = views.tvLook ?? {};
    views.setLook(look ? { ...others, [view.id]: look } : others);
  };

  const flipToday = () => {
    const next = onToday
      ? withoutView(chosen, view.id)
      : [...live, { id: view.id, show: m.chart.on ? ('chart' as const) : ('table' as const) }];
    void run(todayCmd(next, (onToday ? 'Βγήκε από το' : 'Μπήκε στο') + ' Σήμερα η προβολή «' + view.name + '»'));
  };

  return {
    opensChart: !!opens,
    openAs,
    /** A view of the office looked at, and a read-only office, have no «Σήμερα» of their own. */
    offersToday: !readOnly && view.section !== 'copy',
    onToday,
    full: !onToday && live.length >= TODAY_MAX,
    flipToday,
  };
}
