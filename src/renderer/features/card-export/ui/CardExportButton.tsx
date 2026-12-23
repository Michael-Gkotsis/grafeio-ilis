// «Εξαγωγή καρτέλας…» on the card of a soldier or a cadre member.
//
// Purpose: `CardExportButton` opens the window (a lazy chunk, so the card does not get heavier).
// Does NOT: decide whether a read-only office shows it (the card wraps it in `<Writable>`).
// Owner layer: renderer/features/card-export.
// Covering test: test/card-export-ui.test.ts.
import { lazy, Suspense, useState } from 'react';
import type { CardWho } from '../../../../core/card';
import { Button } from '../../../shared/ui';

const CardExportDialog = lazy(() => import('./CardExportDialog'));

/** @param name the person as the window title says it: rank, last name, first name */
export function CardExportButton({ who, name }: { who: CardWho; name: string }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        Εξαγωγή καρτέλας…
      </Button>
      {open && (
        <Suspense fallback={null}>
          <CardExportDialog who={who} name={name} onClose={() => setOpen(false)} />
        </Suspense>
      )}
    </>
  );
}
