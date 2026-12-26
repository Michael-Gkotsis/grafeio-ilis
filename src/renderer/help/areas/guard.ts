// «Βοήθεια» › Υπηρεσίες: the jobs of this area, step by step, in the words of the screens.
// Purpose: `guardArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const guardArea: HelpArea = {
  id: 'guard',
  title: 'Υπηρεσίες',
  groups: [{ title: 'Γέμισε τις θέσεις', tasks: ['fill-day'] }],
  refs: ['guard', 'rules', 'svc-wizard', 'set-duty'],
};

export const guardTasks: HelpTask[] = [
  {
    id: 'fill-day',
    title: 'Γέμισε τις υπηρεσίες μιας μέρας',
    go: { view: 'guard', label: 'Υπηρεσίες' },
    needs: 'guard',
    keys: 'φρουρά, υπηρεσίες, συμπλήρωσε, σκοπιά, αυτόματα, νούμερα',
    body: `1. Άνοιξε «Υπηρεσίες» › «Θέσεις» και διάλεξε μέρα πάνω.
2. Πάτα «Συμπλήρωσε αυτόματα».
3. Κοίτα τα ονόματα και το «Γιατί» δίπλα τους.
4. Άλλαξε όποιον θέλεις με «Άλλαξε».
5. Πάτα «Εκτύπωση» ή «Αποθήκευση σε Excel».

Γεμίζουν μόνο οι κενές θέσεις, όσους έβαλες με το χέρι δεν τους πειράζει.`,
  },
];
