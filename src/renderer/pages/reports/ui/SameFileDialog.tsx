// Έντυπα › form page: the question when the file the user brought has the name of an Excel that is already saved.
// Purpose: `SameFileDialog`.
// Does NOT: carry the columns or change the list of files (model/pageTpl.ts `answerSame`, model/pageSave.ts).
// Owner layer: renderer/pages/reports. Why: P-188, the sergeant brought a corrected file and the list got a second row with the
//   same name; the form had to be made again.
// Covering test: test/pr225-carry.test.ts.
import type { RepTpl } from '../../../../shared/reports';
import { Button, Dialog } from '../../../shared/ui';

/** Props of `SameFileDialog`. `hasForm` = the page holds a form with columns, so «Αντικατάσταση» can carry them. */
export interface SameFileDialogProps {
  old: RepTpl;
  hasForm: boolean;
  onAnswer: (replace: boolean) => void;
}

/** «Υπάρχει ήδη το Excel …»: «Αντικατάσταση» (the new file takes the place of the old one) or «Ξεχωριστό αρχείο». */
export function SameFileDialog({ old, hasForm, onAnswer }: SameFileDialogProps) {
  return (
    <Dialog
      title={'Υπάρχει ήδη το Excel «' + old.name + '»'}
      description={
        hasForm
          ? 'Είναι νέα έκδοση του ίδιου αρχείου; Με την «Αντικατάσταση» το έντυπο περνά στο νέο αρχείο και κρατά τις στήλες του όπου βρίσκει τις ίδιες επικεφαλίδες. Το Excel σου στον υπολογιστή δεν αλλάζει.'
          : 'Αν πατήσεις «Ξεχωριστό αρχείο», η λίστα έχει δύο Excel με το ίδιο όνομα.'
      }
      onClose={() => onAnswer(false)}
      footer={
        <>
          <Button variant="outline" onClick={() => onAnswer(false)}>
            Ξεχωριστό αρχείο
          </Button>
          {hasForm && (
            <Button data-autofocus="" onClick={() => onAnswer(true)}>
              Αντικατάσταση
            </Button>
          )}
        </>
      }
    />
  );
}
