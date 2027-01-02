// Where Υπηρεσίες shows «Στρατόπεδο»: the tab and the drawing mode, loaded only when one of them opens.
//
// Purpose: `campTab` (the part under the tab, joined to the day and the seat window of the page), `CampDrawing` and
//   `useCampDrawing` (true while the route asks for the drawing mode).
// Does NOT: draw the sketch (widgets/camp).
// Owner layer: renderer/pages/guard. Why: its own chunk, so the first file of the app does not grow.
// Covering test: test/camp-screen.test.ts.
import { lazy, Suspense } from 'react';
import { useNav } from '../../../shared/model';
import type { Guard } from '../model/useGuard';

const CampTab = lazy(async () => ({ default: (await import('../../../widgets/camp')).CampTab }));
const CampDraw = lazy(async () => ({ default: (await import('../../../widgets/camp')).CampDraw }));

/** True while the drawing mode is asked for (route `campDraw`). */
export const useCampDrawing = (): boolean => !!useNav().params.campDraw;

export const CampDrawing = () => (
  <Suspense fallback={null}>
    <CampDraw />
  </Suspense>
);

/** The part under the tab «Στρατόπεδο»: a seat opens in the seat window or in «Θέσεις» of the day shown there. */
export const campTab = (G: Guard) => (
  <Suspense fallback={null}>
    <CampTab
      // why the same rule as «Θέσεις»: a past day changes only after it is unlocked there
      canPick={(day) => !(day < G.today && !G.unlocked[day])}
      onPick={(day, seat) => {
        G.setDate(day);
        G.setPickK(seat);
      }}
      onSeats={(day) => {
        G.setDate(day);
        G.setTab('posts');
      }}
    />
  </Suspense>
);
