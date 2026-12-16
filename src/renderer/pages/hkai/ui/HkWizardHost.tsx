// Opens the «Οδηγός ΗΚΑΙ» from the route param `hkwiz` of the ΗΚΑΙ screen, loading the window on demand.
//
// Purpose: `HkWizardHost` shows `HkWizardDialog` while `params.hkwiz` is set (its value is the step to start on, 1-5;
//   anything else = step 1) and clears the param when the window closes, so the menu, Ρυθμίσεις › Αρχή and Ctrl+K open it by
//   plain navigation. A read-only office never shows it.
// Does NOT: draw the wizard (ui/wizard/) or hold its state.
// Owner layer: renderer/pages/hkai. Why: PB.2a; the window is rare, so it loads on demand and the ΗΚΑΙ chunk barely grows.
// Covering test: test/pb2-hk-wizard-ui.test.ts.
import { lazy, Suspense } from 'react';
import { useNav, useReadOnly } from '../../../shared/model';

const HkWizardDialog = lazy(async () => ({ default: (await import('./wizard/HkWizardDialog')).HkWizardDialog }));

/** The step the param asks for: «3» = the third step (0-based 2); anything else = the first. */
export const hkwizStart = (v: unknown): number => {
  const n = Number(v);
  return Number.isInteger(n) && n >= 1 && n <= 5 ? n - 1 : 0;
};

/** Mount once in the ΗΚΑΙ screen. */
export function HkWizardHost() {
  const nav = useNav();
  const ro = useReadOnly();
  if (!nav.params.hkwiz || ro) return null;
  return (
    <Suspense fallback={null}>
      <HkWizardDialog first={hkwizStart(nav.params.hkwiz)} onClose={() => nav.set({ hkwiz: undefined })} />
    </Suspense>
  );
}
