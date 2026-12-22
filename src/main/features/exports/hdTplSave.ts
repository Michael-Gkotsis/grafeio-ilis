// «Αποθήκευση του έτοιμου…» of the Ημερήσια Διαταγή: the app's own Word template as a new .docx that the user can change.
//
// Purpose: `saveBuiltinHdTpl` asks where, writes the template and opens it in Word.
// Does NOT: link the file as the unit's template (the user picks it with `pickHdTpl`) or fill any value in it.
// Owner layer: main, `features/exports`. Why: Michael 22/12, the user changes the template in Word.
// Covering test: test/pr226-hd-word.test.ts.
import fs from 'fs';
import path from 'path';
import { app, dialog, shell } from 'electron';
import { weekOfficer } from '../../../core/model/unit';
import { headFor } from '../../../shared/docHead';
import { builtinTemplate } from '../../hdDocx';
import { store, win } from '../../app/state';
import { fail } from '../commands';

/**
 * The template always has the free-line word, so the line of the commander is never lost, and `{ΚΕΦΑΛΙΔΑ}` when a
 * header is designed for the paper. `null` when the user closes the dialog.
 */
export async function saveBuiltinHdTpl() {
  const pick = await dialog.showSaveDialog(win!, {
    title: 'Αποθήκευση του έτοιμου προτύπου της Ημερήσιας Διαταγής',
    defaultPath: path.join(app.getPath('documents'), 'Πρότυπο Ημερήσιας Διαταγής.docx'),
    filters: [{ name: 'Word', extensions: ['docx'] }],
  });
  if (pick.canceled || !pick.filePath) return null;
  try {
    const s = store.state;
    const data = await builtinTemplate(!!headFor(s.settings, 'hd'), true, weekOfficer(s.settings));
    await fs.promises.writeFile(pick.filePath, data);
    shell.openPath(pick.filePath);
    return { ok: true as const, file: pick.filePath };
  } catch (e) {
    const code = (e as NodeJS.ErrnoException).code;
    return code === 'EBUSY' || code === 'EPERM'
      ? fail('Το αρχείο είναι ανοιχτό στο Word. Κλείσ’ το και ξαναδοκίμασε.')
      : fail(e);
  }
}
