// The wizard «Οδηγός υπηρεσιών» with the editor of one service, joined in ONE module that the page loads on demand.
//
// Purpose: `SvcWizardBody` = `ServiceWizard` (features/svc-wizard) with `ServiceEditor` (features/duty-blocks) as its editor.
// Does NOT: decide when it shows (SvcWizardSlot does) or save anything by itself.
// Owner layer: renderer/pages/guard. Why: PB.3a. Only a lazy import of this file reaches the editor, so the editor goes to the
//   lazy chunk of the wizard and the first file of the app does not grow.
// Covering test: test/pb3-svc-wizard-ui.test.ts.
import { ServiceEditor } from '../../../features/duty-blocks';
import { ServiceWizard } from '../../../features/svc-wizard';

/** The wizard; `onClose` = «×», Esc and the end. */
export function SvcWizardBody({ onClose }: { onClose: () => void }) {
  return <ServiceWizard editor={ServiceEditor} onClose={onClose} />;
}
