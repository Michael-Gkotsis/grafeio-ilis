// When «Βάλ' το σε έντυπο…» of the table is closed, and the words that say why.
//
// Purpose: `formClosed(m, shown)` = '' when the table can go into a form, else the reason.
// Does NOT: open the dialog or make the form.
// Owner layer: renderer/pages/tableview (pure).
// Why: the paper of a day is made from the own office only; a turned table of days, soldiers or things would get another
//   number of columns every day.
// Covering test: test/tableview-form-screen.test.ts.
import type { Shown } from './useTable';
import type { TableviewModel } from './useTableview';

/** The reason the button is closed, or ''. */
export function formClosed(m: Pick<TableviewModel, 'scope' | 'view'>, shown: Pick<Shown, 'def'> | null): string {
  if (m.scope !== 'own' || m.view.every) return 'Σε έντυπο μπαίνει μόνο ο πίνακας του γραφείου σου';
  if (!shown) return 'Δεν υπάρχει ακόμα πίνακας';
  const by = shown.def.row.by;
  // the columns of a comparison are the things the user named: they stay the same
  if (shown.def.turned && !shown.def.cmp && by !== 'group' && by !== 'office')
    return 'Γυρισμένος, ο πίνακας θα άλλαζε στήλες κάθε μέρα. Πάτα «Γραμμές ⇄ Στήλες» στη γωνία του πίνακα';
  return '';
}
