// The button «Προεπισκόπηση αρχείου» of the monthly duty check and its dialog with the real file.
// Purpose: `CheckPvButton`.
// Does NOT: fill the form (main does: `formPreview`) or hold the state of the tab (model/useDutyCheck.ts).
// Owner layer: renderer/pages/guard. Why: moved from screens/guardPreview.ts (port of main #377) with the screen
//   (Phase 6); same markup and text. The preview is the SAME file the export writes (@decision Michael 24/11).
// Covering test: test/real-preview.test.ts, test/screens-main.test.ts.
import { useState } from 'react';
import type { AppState } from '../../../../shared/domain';
import { fileNameOf } from '../../../../shared/fileNames';
import { norm } from '../../../../shared/text';
import { Button, Dialog } from '../../../shared/ui';
import { RealPreview } from '../../../widgets/real-preview';

/** Props of {@link CheckPvButton}: `ym` is the month (`'2026-11'`), `mon` its name. */
export interface CheckPvButtonProps {
  state: AppState;
  ym: string;
  mon: string;
}

/** The button and, while open, the dialog with the pages of the check file. */
export function CheckPvButton({ state, ym, mon }: CheckPvButtonProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button
        size="sm"
        variant="outline"
        onClick={() => setOpen(true)}
        data-tip="Το ίδιο αρχείο που βγαίνει στο Excel, σε σελίδες όπως θα τυπωθεί"
      >
        Προεπισκόπηση αρχείου
      </Button>
      {open && (
        <Dialog
          size="xl"
          title={'Προεπισκόπηση · ' + fileNameOf(state.settings, 'check', { text: norm(mon) })}
          description="Είναι το ίδιο αρχείο που βγαίνει στο Excel (το πλέγμα εδώ πάνω φιλτράρεται, το αρχείο έχει πάντα όλους)."
          onClose={() => setOpen(false)}
          footer={
            <Button variant="outline" onClick={() => setOpen(false)}>
              Κλείσε
            </Button>
          }
        >
          <RealPreview req={{ kind: 'check', date: ym + '-01' }} watch={state} />
        </Dialog>
      )}
    </>
  );
}
