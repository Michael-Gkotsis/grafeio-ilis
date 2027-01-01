// «Από τις Αναλύσεις» on «Σήμερα»: the heading, «+ Πρόσθεσε προβολή», and the cards and window loaded on demand.
//
// Purpose: `TodayAnalyses`, the element `ScreenSlot` gives to «Σήμερα» (shared/model/todayArea.ts), `drawTodayView`,
//   one card for a page with a stored layout, and `drawTodayPicker`, the window of the views for the settings.
// Does NOT: ask numbers or load the table code before there is a card to draw or the window opens.
// Owner layer: renderer/app. Why: a page may not import another page, the app layer may.
// Covering test: test/tableview-today-screen.test.ts.
import { lazy, Suspense, useEffect, useState } from 'react';
import { readTodayViews } from '../../core/tableview/todayViews';
import { isShown } from '../shared/lib/shown';
import { useReadOnly, useStore } from '../shared/model';
import { Button } from '../shared/ui';
import { useMedia } from '../shared/ui/useMedia';

const TodayCards = lazy(async () => ({ default: (await import('../pages/tableview')).TodayCards }));
const TodayOneCard = lazy(async () => ({ default: (await import('../pages/tableview')).TodayOneCard }));
const TodayViewsDialog = lazy(async () => ({ default: (await import('../pages/tableview')).TodayViewsDialog }));

/** True after the first paint, so the cards do not slow the first screen. */
function useAfterPaint(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setReady(true), 0);
    return () => clearTimeout(t);
  }, []);
  return ready;
}

/** Nothing of «Αναλύσεις» shows in a read-only office, on the phone or when the screen is hidden. */
function useAllowed(): boolean {
  const { state } = useStore();
  const readOnly = useReadOnly();
  const phone = useMedia('(max-width: 767px)');
  return !readOnly && !phone && isShown(state.settings, 'analyses');
}

/** One view of a page with a stored layout. */
function TodayView({ id }: { id: string }) {
  const allowed = useAllowed();
  const ready = useAfterPaint();
  if (!allowed || !ready) return null;
  return (
    <Suspense fallback={null}>
      <TodayOneCard id={id} />
    </Suspense>
  );
}

/** What the page draws for a view of its layout (shared/model/todayArea.ts). */
export const drawTodayView = (id: string) => <TodayView id={id} />;

/** The window «Προβολές στο Σήμερα», for Ρυθμίσεις › Σήμερα (shared/model/todayArea.ts). */
export const drawTodayPicker = (onClose: () => void) => (
  <Suspense fallback={null}>
    <TodayViewsDialog onClose={onClose} />
  </Suspense>
);

/** The area; nothing in a read-only office, on the phone or when «Αναλύσεις» is hidden. */
export function TodayAnalyses() {
  const { state } = useStore();
  const allowed = useAllowed();
  const ready = useAfterPaint();
  const [adding, setAdding] = useState(false);
  if (!allowed) return null;
  const some = readTodayViews(state.settings.todayViews).length > 0;
  return (
    <section className="tvt">
      <div className="tvt__top">
        <h2 className="tvt__title">Από τις Αναλύσεις</h2>
        <Button variant="outline" onClick={() => setAdding(true)}>
          + Πρόσθεσε προβολή
        </Button>
      </div>
      <Suspense fallback={null}>
        {ready && some && <TodayCards />}
        {adding && <TodayViewsDialog onClose={() => setAdding(false)} />}
      </Suspense>
    </section>
  );
}
