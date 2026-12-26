// «Βοήθεια» › Εξοδούχοι: the jobs of this area, step by step, in the words of the screens.
// Purpose: `outsArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const outsArea: HelpArea = {
  id: 'outs',
  title: 'Εξοδούχοι',
  groups: [{ title: 'Βγάλε εξοδούχους', tasks: ['outs-day'] }],
  refs: ['outs'],
};

export const outsTasks: HelpTask[] = [
  {
    id: 'outs-day',
    title: 'Βγάλε τους εξοδούχους της μέρας',
    go: { view: 'outs', label: 'Εξοδούχοι' },
    needs: 'outs',
    keys: 'έξοδος, εξοδούχοι, διανυκτέρευση, ΔΝ, παραμένοντες',
    body: `1. Άνοιξε «Εξοδούχοι» και διάλεξε μέρα.
2. Πάτα «Βγάλε όλους όσοι μπορούν».
3. Σε όποιον αλλάζει διάλεξε «Μένει», «Έξοδος» ή «Διανυκτέρευση».
4. Πάτα «Αποθήκευση (N)» και διάβασε το «Τι θα αλλάξει».
5. Πάτα «Αποθήκευση» (ή «Αποθήκευση παρά τους κανόνες»).
6. Πάτα «Εκτύπωση» ή «Αποθήκευση σε Excel».

Οι εξοδούχοι γράφονται και φαίνονται στη Δύναμη και στο Σήμερα.
! Χωρίς αποθήκευση το Excel δεν βγαίνει.`,
  },
];
