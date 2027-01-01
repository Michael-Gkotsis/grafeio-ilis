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

/** @param start the key of the θάλαμος the window opens with (`paperRooms`); missing = all */
export function RoomPrintButton({ draw, start }: { draw: DrawPlan; start?: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Εκτύπωση…
      </Button>
      {open && (
        <Suspense fallback={null}>
          <RoomPrintDialog draw={draw} start={start} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
