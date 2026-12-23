// «Από τις Αναλύσεις» on «Σήμερα»: the heading, «+ Πρόσθεσε προβολή», and the cards and window loaded on demand.
//
// Purpose: `TodayAnalyses`, the element `ScreenSlot` gives to «Σήμερα» (shared/model/todayArea.ts).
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

/** The area; nothing in a read-only office, on the phone or when «Αναλύσεις» is hidden. */
export function TodayAnalyses() {
  const { state } = useStore();
  const readOnly = useReadOnly();
  const phone = useMedia('(max-width: 767px)');
  const ready = useAfterPaint();
  const [adding, setAdding] = useState(false);
  if (readOnly || phone || !isShown(state.settings, 'analyses')) return null;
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
