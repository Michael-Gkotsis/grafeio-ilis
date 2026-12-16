// The place where the page «Υπηρεσίες» opens the wizard «Οδηγός υπηρεσιών» (route parameter `svcwiz`).
//
// Purpose: `SvcWizardSlot` loads the wizard on demand (a lazy chunk: the first file of the app does not grow) and gives it the
//   editor of one service from features/duty-blocks. «×», Esc and the end clear the parameter.
// Does NOT: draw the wizard (features/svc-wizard) or save (the wizard sends ONE command `addServices` at its end).
// Owner layer: renderer/pages/guard. Why: PB.3a. A feature may not import another feature, so the page joins the two.
//   The wizard is never drawn while another office is shown (`useReadOnly`).
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import { lazy, Suspense } from 'react';
import { ServiceEditor } from '../../../features/duty-blocks';
import { useNav, useReadOnly } from '../../../shared/model';

const ServiceWizard = lazy(async () => ({ default: (await import('../../../features/svc-wizard')).ServiceWizard }));

/** The wizard when `svcwiz` is set; nothing otherwise. */
export function SvcWizardSlot() {
  const nav = useNav();
  const readOnly = useReadOnly();
  if (!nav.params.svcwiz || readOnly) return null;
  return (
    <Suspense fallback={null}>
      <ServiceWizard editor={ServiceEditor} onClose={() => nav.set({ svcwiz: undefined })} />
    </Suspense>
  );
}
