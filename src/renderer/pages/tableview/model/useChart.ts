// The switch «Πίνακας | Γράφημα» and the choices of the chart.
//
// Purpose: `useChart(viewId)` = whether the chart shows, and what the user chose in it (`ChartLook`).
// Does NOT: keep anything after the page: another view opens on the table.
// Owner layer: renderer/pages/tableview. Why: the chart is only a way to look, so it never marks the view as changed.
// Covering test: test/tableview-chart-screen.test.ts.
import { useState } from 'react';
import type { ChartLook } from '../../../../core/tableview/chartLook';

interface Held {
  view: string;
  on: boolean;
  look: ChartLook;
}

/** The state of the chart of the view `viewId`. */
export function useChart(viewId: string) {
  const [held, setHeld] = useState<Held>({ view: viewId, on: false, look: {} });
  const now = held.view === viewId ? held : { view: viewId, on: false, look: {} };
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
