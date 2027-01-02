// When «Βάλ' το σε έντυπο…» of the table is closed, and the words that say why.
//
// Purpose: `formClosed(m, shown)` = '' when the table can go into a form, else the reason.
// Does NOT: open the dialog or make the form.
// Owner layer: renderer/pages/tableview (pure).
// Why: a form counts the own office or «Όλη η …», never one office below alone; a turned table of days, soldiers or things would get another
//   number of columns every day.
// Covering test: test/tableview-form-screen.test.ts.
import type { AnaScope } from '../../../../core/analytics/anaShape';
import type { Shown } from './useTable';
import type { TableviewModel } from './useTableview';

/** The offices a table of many offices counts on paper: all, or one with those under it; undefined = the own office. */
export function formScope(m: Pick<TableviewModel, 'scope' | 'view'>): AnaScope | undefined {
  if (m.scope === 'own') return m.view.every ? 'ALL' : undefined;
  return m.scope === 'ALL' || m.scope.startsWith('sub:') ? (m.scope as AnaScope) : undefined;
}

/** The reason the button is closed, or ''. `all` = «Όλη η …» of an office that may take offices below onto paper. */
export function formClosed(
  m: Pick<TableviewModel, 'scope' | 'view'>,
  shown: Pick<Shown, 'def'> | null,
  all?: string,
): string {
  const others = m.scope !== 'own' || !!m.view.every;
  if (others && !all) return 'Σε έντυπο μπαίνει μόνο ο πίνακας του γραφείου σου';
  // one office below: its numbers alone are not a paper of this office
  if (others && !formScope(m)) return 'Άνοιξε «' + all + '» ή το δικό σου γραφείο';
  if (!shown) return 'Δεν υπάρχει ακόμα πίνακας';
  const by = shown.def.row.by;
  // the columns of a comparison are the things the user named: they stay the same
  if (shown.def.turned && !shown.def.cmp && by !== 'group' && by !== 'office')
    return 'Γυρισμένος, ο πίνακας θα άλλαζε στήλες κάθε μέρα. Πάτα «Γραμμές ⇄ Στήλες» στη γωνία του πίνακα';
  return '';
}
