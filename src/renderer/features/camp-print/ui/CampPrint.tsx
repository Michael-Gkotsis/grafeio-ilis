// The way into «Εκτύπωση στρατοπέδου».
//
// Purpose: `CampPrint` draws the window while `open` (a lazy chunk, so the tab does not get heavier).
// Does NOT: draw the button that opens it (the tab does).
// Owner layer: renderer/features/camp-print.
// Covering test: test/camp-print-window.test.ts.
import { lazy, Suspense } from 'react';
import type { CampPrintProps } from './CampPrintDialog';

const CampPrintDialog = lazy(() => import('./CampPrintDialog'));

export function CampPrint({ open, ...p }: CampPrintProps & { open: boolean }) {
  if (!open) return null;
  return (
    <Suspense fallback={null}>
      <CampPrintDialog {...p} />
    </Suspense>
  );
}
