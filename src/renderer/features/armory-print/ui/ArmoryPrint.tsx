// The way into «Εκτύπωση οπλαποθήκης».
//
// Purpose: `ArmoryPrint` draws the window while `open` (a lazy chunk, so the page does not get heavier).
// Does NOT: draw the buttons that open it (the page does) or decide whether a read-only office shows them.
// Owner layer: renderer/features/armory-print.
// Covering test: test/armory-print-window.test.ts.
import { lazy, Suspense } from 'react';
import type { DrawRoom, PrintStart } from '../model/types';

const ArmoryPrintDialog = lazy(() => import('./ArmoryPrintDialog'));

export function ArmoryPrint(p: { open: boolean; draw: DrawRoom; start?: PrintStart; onClose(): void }) {
  if (!p.open) return null;
  return (
    <Suspense fallback={null}>
      <ArmoryPrintDialog draw={p.draw} start={p.start} onClose={p.onClose} />
    </Suspense>
  );
}
