// The switch «Πίνακας | Γράφημα» and the choices of the chart.
//
// Purpose: `useChart(viewId)` = whether the chart shows, and what the user chose in it.
// Does NOT: keep anything after the page: another view opens on the table.
// Owner layer: renderer/pages/tableview. Why: the chart is only a way to look, so it never marks the view as changed.
// Covering test: test/tableview-chart-screen.test.ts.
import { useState } from 'react';
import type { ChartPick } from './chart';

interface Held {
  view: string;
  on: boolean;
  pick: ChartPick;
}

/** The state of the chart of the view `viewId`. */
export function useChart(viewId: string) {
  const [held, setHeld] = useState<Held>({ view: viewId, on: false, pick: {} });
  const now = held.view === viewId ? held : { view: viewId, on: false, pick: {} };
  return {
    on: now.on,
    pick: now.pick,
    show: (on: boolean) => setHeld({ ...now, on }),
    choose: (pick: ChartPick) => setHeld({ ...now, pick: { ...now.pick, ...pick } }),
  };
}

/** What `useChart` returns. */
export type ChartState = ReturnType<typeof useChart>;
