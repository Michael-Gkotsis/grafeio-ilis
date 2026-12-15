// The dialog «Πρότυπο μονάδας: ΗΚΑΙ / ΗΚΑΛ»: the mapping of the unit's own template.
//
// Purpose: `TplMapDialog` opens the model of the file, shows the screen (`TplMapBody`) and saves the mapping (the profile
//   of the unit) or tries a fill with today's data.
// Does NOT: hold the state (useTplMap does), read the file (main does) or change the original file.
// Owner layer: renderer/features/tpl-map.
// Why: ported from main (#349–#351). What stays unknown is never written, and the app says so at every export.
// Covering test: test/tpl-map-screen.test.ts.
import { HK } from '../../../../core/model/unit';
import type { FormKind } from '../../../../shared/sources';
import { Alert, Button, Dialog } from '../../../shared/ui';
import { useTplMap } from '../model/useTplMap';
import { TplMapBody } from './TplMapBody';

/** Props of `TplMapDialog`; `file` empty = the bound template. */
export interface TplMapDialogProps {
  form: FormKind;
  file?: string;
  sheet?: string;
  onClose: () => void;
  onSaved?: () => void;
}

/** The dialog. */
export function TplMapDialog({ form, file, sheet, onClose, onSaved }: TplMapDialogProps) {
  const m = useTplMap({ form, file, sheet }, onSaved, onClose);
  const { model, body } = m;
  const name = file ? file.split(/[\\/]/).pop() : '';
  return (
    <Dialog
      size="xl"
      title={'Πού γράφει η εφαρμογή σε αυτό το Excel: ' + HK()}
      description={model ? (name || model.file.split(/[\\/]/).pop()) + ' · φύλλο «' + model.sheet + '»' : ''}
      onClose={onClose}
      dirty={m.dirty}
      footer={
        <>
          <span className="tm__foot">
            Ό,τι μένει άγνωστο δεν γράφεται στο αρχείο, και η εφαρμογή σου το λέει κάθε φορά που βγάζεις {HK()}.
          </span>
          <Button
            variant="outline"
            disabled={!model || model.noFront}
            why="Δεν υπάρχει πίνακας στο αρχείο"
            onClick={() => m.goStep('try')}
          >
            Δοκιμαστικό γέμισμα με τα σημερινά
          </Button>
          <Button disabled={!!m.blocked} why={m.blocked} onClick={m.save}>
            Αποθήκευση προφίλ μονάδας
          </Button>
        </>
      }
    >
      {m.err ? (
        <Alert tone="bad">
          <span>{m.err}</span>
        </Alert>
      ) : !body ? (
        <p className="note">
          Διαβάζεται το αρχείο… (ένα παλιό .xls μετατρέπεται πρώτα με το Excel, μπορεί να πάρει λίγο)
        </p>
      ) : (
        <TplMapBody {...body} />
      )}
    </Dialog>
  );
}
