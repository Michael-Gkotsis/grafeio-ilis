// The dialog «Κατάσταση υπηρεσιών της μονάδας σου» / «Εξοδούχοι και αδειούχοι της μονάδας σου»: the mapping of the lists of another unit.
//
// Purpose: `ListMapDialog` shows the sheet (several sheets: a picker), the body with the steps, and saves the mapping or tries a
//   fill with today's data.
// Does NOT: hold the state (useListMap does) or read the file (main reads it).
// Owner layer: renderer/features/list-map.
// Why: ported from main (#371). What stays unknown is never written into the file of the unit.
// Covering test: test/unit-lists.test.ts (the model); the dialog is driven by hand.
import type { FormKind } from '../../../../shared/sources';
import { Alert, Button, Dialog, Select, type ValueEvent } from '../../../shared/ui';
import { useListMap } from '../model/useListMap';
import { ListMapBody } from './ListMapBody';

/** Props of `ListMapDialog`; `file` empty = the bound template. */
export interface ListMapDialogProps {
  form: FormKind;
  file?: string;
  sheet?: string;
  onClose: () => void;
  onSaved?: () => void;
}

/** The dialog. */
export function ListMapDialog({ form, file, sheet, onClose, onSaved }: ListMapDialogProps) {
  const m = useListMap(form, file, sheet, onSaved, onClose);
  const { model } = m;
  return (
    <Dialog
      size="xl"
      title={
        'Πού γράφει η εφαρμογή σε αυτό το Excel: ' +
        (form === 'outs' ? 'Εξοδούχοι και αδειούχοι' : 'Κατάσταση υπηρεσιών')
      }
      description={model ? (model.file.split(/[\\/]/).pop() || '') + ' · φύλλο «' + model.sheet + '»' : ''}
      onClose={onClose}
      dirty={m.dirty}
      footer={
        <>
          <span className="tm__foot">
            Ό,τι μένει άγνωστο δεν γράφεται στο αρχείο σου. Τα κείμενα και οι τύποι σου δεν αλλάζουν ποτέ.
          </span>
          <Button
            variant="outline"
            disabled={!model?.found}
            why="Δεν βρέθηκε λίστα στο φύλλο"
            onClick={() => m.goStep('try')}
          >
            Δοκιμή με τα σημερινά
          </Button>
          <Button disabled={!model?.found} why="Δεν βρέθηκε λίστα στο φύλλο" onClick={m.save}>
            Αποθήκευση
          </Button>
        </>
      }
    >
      {model && model.sheets.length > 1 && (
        <div className="field" style={{ maxWidth: '280px' }}>
          <label className="field__label" htmlFor="lm-sh">
            Φύλλο
          </label>
          <Select
            id="lm-sh"
            className="ui-input"
            value={model.sheet}
            onChange={(ev: ValueEvent) => m.pickSheet(ev.target.value)}
          >
            {model.sheets.map((n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </Select>
        </div>
      )}
      {m.err ? (
        <Alert tone="bad">
          <span>{m.err}</span>
        </Alert>
      ) : !model ? (
        <p className="note">Διαβάζεται το αρχείο… (ένα παλιό .xls μετατρέπεται πρώτα με το Excel, μπορεί να πάρει λίγο)</p>
      ) : (
        <ListMapBody
          model={model}
          step={m.step}
          e={m.e}
          trial={m.trial}
          onStep={m.goStep}
          setPost={m.setPost}
          setCreate={m.setCreate}
          setShow={m.setShow}
          addSvc={m.addSvc}
          dropAdd={m.dropAdd}
          skipSvc={m.skipSvc}
          setCol={m.setCol}
          setName={m.setName}
          setFit={m.setFit}
          setRoom={m.setRoom}
        />
      )}
    </Dialog>
  );
}
