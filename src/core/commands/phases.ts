// Helpers of the own duty forms (phases): name check and delete check.
//
// Purpose: `phaseNameOk` (the name of an own form: capitals, unique, no «ΦΡΟΥΡΑ») and `phaseDelWhy` (why a form
//   cannot be deleted; '' = it can).
// Does NOT: change the settings.
// Owner layer: core/commands (pure: no fs, no Electron, no React); imports core/model, core/duty and the other core
//   folders.
// Why: The name goes into the Excel file name; the form in force cannot go.
// Covering tests: test/own-phases.test.ts.
import { norm, upper } from '../lib/text';
import type { Phase } from '../model/duty';
import { phaseList } from '../model/settingsAccess';
import type { AppState } from '../model/state';
import type { Settings } from '../model/settings';

/** Name of your own duty form: capitals (it goes into the Excel name), not the same as another, not «ΦΡΟΥΡΑ …». */
export function phaseNameOk(st: Settings, raw: string, self?: Phase): string {
  const name = upper(raw)
    .replace(/\s+/g, ' ')
    .replace(/^ΦΡΟΥΡΑ\s+/, '')
    .trim();
  if (!name) throw new Error('Γράψε όνομα για το έντυπο υπηρεσιών');
  if (/[\\/:*?"<>|]/.test(name))
    throw new Error('Το όνομα μπαίνει στο όνομα του αρχείου Excel: χωρίς \\ / : * ? " < > |');
  if (phaseList(st).some((x) => x.id !== self && norm(x.name) === norm(name)))
    throw new Error('Υπάρχει ήδη έντυπο υπηρεσιών ' + name);
  return name;
}
/**
 * Why your own duty form cannot be deleted ('' = it can): only the form in force. With history it is deleted too
 * (Michael, 1/12): it stays hidden in the data, so that past duties keep their codes (`delPhase`).
 */
export function phaseDelWhy(s: AppState, id: Phase): string {
  if ((s.settings.phase || 'sven') === id) return 'Ισχύει τώρα: διάλεξε πρώτα άλλο έντυπο στις Θέσεις';
  return '';
}
