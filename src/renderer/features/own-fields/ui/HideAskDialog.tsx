// The question before «Απόκρυψη» of a field that a service asks for.
//
// Purpose: `HideAskDialog` names the services; they go on asking for the field after it is hidden (core/duty/needRule.ts).
// Does NOT: hide anything itself, or change a service.
// Owner layer: renderer/features/own-fields. Why: only OwnFieldsDialog asks it.
// Covering test: test/own-fields-duty-screen.test.ts.
import type { OwnField } from '../../../../core/model/ownField';
import { Button, Dialog } from '../../../shared/ui';

/** Props of `HideAskDialog`. */
export interface HideAskDialogProps {
  f: OwnField;
  /** The names of the services that ask for the field. */
  services: string[];
  onHide: () => void;
  onClose: () => void;
}

export function HideAskDialog({ f, services, onHide, onClose }: HideAskDialogProps) {
  return (
    <Dialog
      title={'Απόκρυψη: ' + f.name}
      onClose={onClose}
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Άκυρο
          </Button>
          <Button onClick={onHide}>Απόκρυψη</Button>
        </>
      }
    >
      <p>Το ζητούν: {services.join(', ')}. Θα συνεχίσουν να το ζητούν.</p>
    </Dialog>
  );
}
