// The dialog «Έλεγχος υπηρεσιών: οι κωδικοί της μονάδας σου»: the mapping of the duty check of another unit.
//
// Purpose: `DutyMapDialog` shows the sheet (several sheets: a picker), the body with the three steps, and saves the
//   profile and the binding of the file or tries a read and a write with today's data.
// Does NOT: hold the state (useDutyMap does) or read the file (main read it: `book`).
// Owner layer: renderer/features/duty-map.
// Why: ported from main (#370). Ό,τι μένει άγνωστο δεν διαβάζεται και δεν γράφεται στο αρχείο.
// Covering test: test/duty-unit-grid.test.ts (the body); the dialog is driven by hand.
import type { SourceBinding } from '../../../../core/model/bindings';
import { Button, Dialog, Select, type ValueEvent } from '../../../shared/ui';
import { useDutyMap, type DutyBook } from '../model/useDutyMap';
import { DutyMapBody } from './DutyMapBody';

/** Props of `DutyMapDialog`. */
export interface DutyMapDialogProps {
  book: DutyBook;
  b: SourceBinding;
  onClose: () => void;
  onSaved?: (b: SourceBinding) => void;
}

/** The dialog. */
export function DutyMapDialog({ book, b, onClose, onSaved }: DutyMapDialogProps) {
  const m = useDutyMap(book, b, onSaved, onClose);
  const { model, choices: c } = m;
  return (
    <Dialog
      size="xl"
      title="Πού γράφει η εφαρμογή σε αυτό το Excel: Έλεγχος υπηρεσιών"
      description={book.name + ' · φύλλο «' + m.sheetName + '»'}
      onClose={onClose}
      dirty={c.dirty}
      footer={
        <>
          <span className="tm__foot">Ό,τι μένει άγνωστο δεν διαβάζεται και δεν γράφεται στο αρχείο σου.</span>
          <Button
            variant="outline"
            disabled={!model.found}
            why="Δεν βρέθηκε πλέγμα ημερών στο φύλλο"
            onClick={() => m.goStep('try')}
          >
            Δοκιμή με τα σημερινά
          </Button>
          <Button disabled={!model.found} why="Δεν βρέθηκε πλέγμα ημερών στο φύλλο" onClick={m.save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      {m.sheets.length > 1 && (
        <div className="field" style={{ maxWidth: '280px' }}>
          <label className="field__label" htmlFor="dm-sh">
            Φύλλο
          </label>
          <Select
            id="dm-sh"
            className="ui-input"
            value={m.sheetName}
            onChange={(e: ValueEvent) => m.pickSheet(e.target.value)}
          >
            {m.sheets.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
      )}
      <DutyMapBody
        model={model}
        step={m.step}
        picks={c.picks}
        choices={c.choices}
        creates={c.creates}
        trial={m.trial}
        now={c.now}
        onStep={m.goStep}
        setPick={c.setPick}
        setChoice={c.setChoice}
        setCreate={c.setCreate}
      />
    </Dialog>
  );
}
