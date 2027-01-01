// «Εκτύπωση…» of the θάλαμοι.
//
// Purpose: `RoomPrintButton` opens the window (a lazy chunk, so the page does not get heavier).
// Does NOT: decide whether a read-only office shows it (the page does).
// Owner layer: renderer/features/room-print.
// Covering test: test/room-print-window.test.ts.
import { lazy, Suspense, useState } from 'react';
import { Button } from '../../../shared/ui';
import type { DrawPlan } from '../model/types';

const RoomPrintDialog = lazy(() => import('./RoomPrintDialog'));

/** @param start the key of the θάλαμος the window opens with (`paperRooms`); missing = all
 * @param only only the θάλαμοι of the soldiers or of the στελέχη; missing = both */
export function RoomPrintButton({ draw, start, only }: { draw: DrawPlan; start?: string; only?: 's' | 'c' }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Εκτύπωση…
      </Button>
      {open && (
        <Suspense fallback={null}>
          <RoomPrintDialog draw={draw} start={start} only={only} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
