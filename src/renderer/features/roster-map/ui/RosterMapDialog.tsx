// The dialog «Δυναμολόγιο της μονάδας σου: αντιστοίχιση»: the mapping of the roster of another unit.
//
// Purpose: `RosterMapDialog` shows the body with the four steps and saves the profile and the binding of the file, or
//   tries a read with today's data.
// Does NOT: hold the state (useRosterMap does) or read the file (main read it: `book`).
// Owner layer: renderer/features/roster-map.
// Why: ported from main (#372). Ό,τι μένει άγνωστο δεν διαβάζεται και δεν γράφεται στο αρχείο.
// Covering test: test/roster-unit.test.ts (the body); the dialog is driven by hand.
import type { SourceBinding } from '../../../../core/model/bindings';
import { Button, Dialog } from '../../../shared/ui';
import type { BookIn } from '../model/rosterNow';
import { useRosterMap } from '../model/useRosterMap';
import { RosterMapBody } from './RosterMapBody';

/** Props of `RosterMapDialog`. */
export interface RosterMapDialogProps {
  book: BookIn;
  b: Partial<SourceBinding>;
  onClose: () => void;
  onSaved?: (b: SourceBinding) => void;
}

/** The dialog. */
export function RosterMapDialog({ book, b, onClose, onSaved }: RosterMapDialogProps) {
  const m = useRosterMap(book, b, onSaved, onClose);
  const { model, edits: e } = m;
  return (
    <Dialog
      size="xl"
      title="Πού γράφει η εφαρμογή σε αυτό το Excel: Δυναμολόγιο"
      description={book.name + ' · κατάλογος «' + model.master + '»'}
      onClose={onClose}
      dirty={e.dirty}
      footer={
        <>
          <span className="tm__foot">Ό,τι μένει άγνωστο δεν διαβάζεται και δεν γράφεται στο αρχείο σου.</span>
          <Button
            variant="outline"
            disabled={!model.found}
            why="Δεν βρέθηκε κατάλογος με ονόματα"
            onClick={() => m.goStep('try')}
          >
            Δοκιμή
          </Button>
          <Button disabled={!model.found} why="Δεν βρέθηκε κατάλογος με ονόματα" onClick={m.save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      <RosterMapBody
        model={model}
        ros={e.ros}
        step={m.step}
        trial={m.trial}
        onStep={m.goStep}
        setRole={e.setRole}
        setRefill={e.setRefill}
        setPick={e.setPick}
        setOrder={e.setOrder}
        setStatus={e.setStatus}
        setSub={e.setSub}
        createStatus={e.createStatus}
        createSub={e.createSub}
        setAsk={e.setAsk}
      />
    </Dialog>
  );
}
