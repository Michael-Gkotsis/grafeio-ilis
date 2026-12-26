// «Βοήθεια» › ΗΚΑΙ: the jobs of this area, step by step, in the words of the screens.
// Purpose: `hkaiArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const hkaiArea: HelpArea = {
  id: 'hkai',
  title: 'ΗΚΑΙ',
  groups: [{ title: 'Βγάλε την ΗΚΑΙ', tasks: ['hkai-make-day'] }],
  refs: ['hkai', 'hk-setup'],
};

export const hkaiTasks: HelpTask[] = [
  {
    id: 'hkai-make-day',
    title: 'Βγάλε την ΗΚΑΙ της ημέρας',
    go: { view: 'hkai', label: 'ΗΚΑΙ' },
    needs: 'hkai',
    keys: 'ΗΚΑΙ, ΗΚΑΛ, αναφορά, ημερήσια αναφορά, βγάλω, excel, κατάσταση',
    body: `1. Άνοιξε από το μενού την «ΗΚΑΙ» (σε Λόχο λέγεται ΗΚΑΛ) και διάλεξε τη μέρα πάνω.
2. Αν βγαίνει προειδοποίηση για τους αριθμούς, διόρθωσε αυτό που γράφει.
3. Πάτα «Δες το χαρτί» και έλεγξε τη «Μπροστινή σελίδα» και την «Πίσω σελίδα».
4. Κλείσε το παράθυρο και πάτα στη μπάρα κάτω «Αποθήκευση σε Excel» ή «Εκτύπωση».

Το αρχείο της ημέρας γράφεται στον φάκελο της ΗΚΑΙ.`,
  },
];
