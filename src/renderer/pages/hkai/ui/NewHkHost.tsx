// Opens the wizard «Νέα ΗΚΑΙ» from the route param `hknew` of the ΗΚΑΙ screen, loading the window on demand.
//
// Purpose: `NewHkHost` shows `NewHkDialog` while `params.hknew` is set and clears the param when the window closes, so the
//   menu opens it by plain navigation. A read-only office never shows it.
// Does NOT: draw the wizard (ui/newhk/) or hold its state.
// Owner layer: renderer/pages/hkai. Why: PC.6d2; the window is rare, so it loads on demand and the ΗΚΑΙ chunk barely grows.
// Covering test: test/pc6d2-new-hk-ui.test.ts.
import { lazy, Suspense } from 'react';
import { useNav, useReadOnly } from '../../../shared/model';

const NewHkDialog = lazy(async () => ({ default: (await import('./newhk/NewHkDialog')).NewHkDialog }));

/** Mount once in the ΗΚΑΙ screen. */
export function NewHkHost() {
  const nav = useNav();
  const ro = useReadOnly();
  if (!nav.params.hknew || ro) return null;
  return (
    <Suspense fallback={null}>
      <NewHkDialog onClose={() => nav.set({ hknew: undefined })} />
    </Suspense>
  );
}
