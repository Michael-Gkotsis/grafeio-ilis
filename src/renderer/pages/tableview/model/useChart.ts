// The switch «Πίνακας | Γράφημα» and the choices of the chart.
//
// Purpose: `useChart(viewId)` = whether the chart shows, and what the user chose in it (`ChartLook`).
// Does NOT: keep anything after the page: a view opens as it is stored (model/openLook.ts).
// Owner layer: renderer/pages/tableview. Why: the chart is only a way to look, so it never marks the view as changed.
// Covering test: test/tableview-chart-screen.test.ts.
import { useState } from 'react';
import type { ChartLook, ViewLook } from '../../../../core/tableview/chartLook';

interface Held {
  view: string;
  on: boolean;
  look: ChartLook;
}

/**
 * The state of the chart of the view `viewId`.
 * @param opens - how the view opens; it is applied when the view is opened, switching by hand stays free
 */
export function useChart(viewId: string, opens?: ViewLook) {
  const fresh = (): Held => ({ view: viewId, on: !!opens, look: opens?.chart ?? {} });
  const [held, setHeld] = useState<Held>(fresh);
  const now = held.view === viewId ? held : fresh();
  // why during the draw: coming back to a view must open it again as it is stored
  if (held.view !== viewId) setHeld(now);
  return {
    on: now.on,
    look: now.look,
    show: (on: boolean) => setHeld({ ...now, on }),
    /** Changes some choices and keeps the others. */
    choose: (patch: ChartLook) => setHeld({ ...now, look: { ...now.look, ...patch } }),
  };
}

/** What `useChart` returns. */
export type ChartState = ReturnType<typeof useChart>;
