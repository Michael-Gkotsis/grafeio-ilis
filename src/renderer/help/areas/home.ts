// «Βοήθεια» › Σήμερα και σημειώσεις: the jobs of this area, step by step, in the words of the screens.
// Purpose: `homeArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const homeArea: HelpArea = {
  id: 'home',
  title: 'Σήμερα και σημειώσεις',
  groups: [{ title: 'Οι δουλειές της μέρας', tasks: ['day-papers', 'back-from-leave'] }],
  refs: ['today', 'notes'],
};

export const homeTasks: HelpTask[] = [
  {
    id: 'day-papers',
    title: 'Βγάλε τα χαρτιά της μέρας όλα μαζί',
    go: { view: 'home', label: 'Σήμερα' },
    needs: 'guard,hkai,outs',
    keys: 'φρουρά, ηκαι, εξοδούχοι, εκτύπωση όλων, έντυπα ημέρας',
    body: `1. Στο «Σήμερα» πάτα το πλακίδιο «Τα χαρτιά της μέρας».
2. Διάβασε το «Πρέπει να δεις πριν βγει». Με «Πήγαινε εκεί» πας στο πρόβλημα.
3. Βγάλε το τσεκ από όποιο χαρτί δεν θες.
4. Πάτα «Τύπωσε όλα» ή «Αποθήκευση όλων σε Excel».
5. Πάτα «Κλείσιμο».

Βγαίνουν τα χαρτιά και οι προειδοποιήσεις γράφονται στο Ιστορικό.`,
  },
  {
    id: 'back-from-leave',
    title: 'Γράψε ότι κάποιος γύρισε από άδεια',
    go: { view: 'home', label: 'Σήμερα' },
    needs: 'records.leave',
    keys: 'γύρισε, τέλος άδειας, επέστρεψε, άδεια, λήξη',
    body: `1. Στο «Σήμερα» βρες την κάρτα «Τέλος άδειας σήμερα».
2. Πάτα «Γύρισε» στη γραμμή του.
3. Αν γύρισαν όλοι, πάτα «Γύρισαν όλοι».

Η άδεια κλείνει και μετρά πάλι στους παρόντες.`,
  },
];
