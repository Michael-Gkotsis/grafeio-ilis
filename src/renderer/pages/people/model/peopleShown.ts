// The words and choices of the Στρατιώτες pages that depend on the open functions.
//
// Purpose: which quick filters and columns a closed function takes away, and the texts that name them.
// Does NOT: filter or sort the people (view.ts), or change the Excel (it keeps all its sheets).
// Owner layer: renderer/pages/people/model. Why: a closed function is not named (@decision Michael 23/12).
// Covering test: test/closed-inside.test.ts.
import { HK } from '../../../../shared/unit';
import type { DutyShows } from '../../../shared/lib/dutyShows';

/** True when the quick filter `key` belongs to an open function (any other key is open). */
export const filterOpen = (key: string, D: DutyShows): boolean =>
  key === 'leave' ? D.leave : key === 'pun' ? D.pun : key === 'dnright' ? D.outs : true;

/** The keys of the columns that a closed function takes out of the table. */
export const hiddenCols = (D: DutyShows): string[] => (D.outs ? [] : ['dn']);

/** The label of the day select of the list, or null when neither leaves nor punishments are open. */
export const dayLabel = (D: DutyShows): { label: string; tip: string } | null => {
  const what = D.leave && D.pun ? 'Άδειες και ποινές' : D.leave ? 'Άδειες' : D.pun ? 'Ποινές' : '';
  if (!what) return null;
  const these = D.leave && D.pun ? 'Οι άδειες και οι ποινές' : D.leave ? 'Οι άδειες' : 'Οι ποινές';
  return { label: what + ' στην ημερομηνία', tip: these + ' αυτής της μέρας, και στο Excel' };
};

/** The tip of «Δήλωσε κατάσταση»: the kinds of the open functions. */
export const declareTip = (D: DutyShows): string =>
  [D.med && 'ιατρικά', D.leave && 'άδεια', D.outs && 'έξοδος, ΔΝ', D.pun && 'ποινή']
    .filter(Boolean)
    .join(', ')
    .replace(/^./, (c) => c.toUpperCase()) + '… (Ctrl+N)';

/** The tip of «Αποθήκευση σε Excel»: the sheets, without the names of closed functions. */
export const excelTip = (D: DutyShows): string =>
  'Ένα Excel με ένα φύλλο για κάθε φίλτρο: ' +
  ['Δυναμολόγιο', D.leave && 'Άδειες', D.pun && 'Τιμωρημένοι', 'Πόστα', 'Εκτός δύναμης', D.outs && 'Δικαίωμα ΔΝ']
    .filter(Boolean)
    .join(', ');

/** The tip of «Εκτύπωση»: the header is named only while the ΗΚΑΙ is open. */
export const printTip = (D: DutyShows): string =>
  'Συνολικό Δυναμολόγιο (όλοι σε δύναμη)' + (D.hkai ? ' με την κεφαλίδα της ' + HK() : '') + '· βγαίνει και Excel';
