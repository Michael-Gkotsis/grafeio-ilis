// «Βοήθεια» › Αναλύσεις: the job about «Δικά μου πεδία» (the second half of a long area).
// Purpose: `analysesOwnTasks`; the group that shows it is in analyses.ts.
// Does NOT: list the area or its groups.
// Owner layer: renderer, next to analyses.ts.
// Covering test: test/help-tasks.test.ts.
import type { HelpTask } from '../types';

export const analysesOwnTasks: HelpTask[] = [
  {
    id: 'analyses-own-fields',
    title: 'Βάλε τα δικά σου πεδία στον πίνακα',
    go: { view: 'analyses', label: 'Αναλύσεις' },
    needs: 'analyses',
    keys: 'δικά μου πεδία, άθροισμα, μέσος όρος, γραμμές ανά πεδίο',
    body: `1. Στις «Αναλύσεις» πάτα «Γραμμές» και στα «Δικά μου πεδία» διάλεξε ένα πεδίο, για μία γραμμή σε κάθε τιμή του.
2. Πάτα «Στήλες» και άνοιξε «Δικά μου πεδία».
3. Τσέκαρε το πεδίο, ή για πεδίο με αριθμό άνοιξε «Άθροισμα και μέσος όρος».

Οι γραμμές και οι στήλες αλλάζουν αμέσως.
! Γραμμές κάνουν μόνο τα πεδία «Κείμενο», «Ναι / Όχι» και «Μία από λίστα».`,
  },
];
