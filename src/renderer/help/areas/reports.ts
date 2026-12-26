// «Βοήθεια» › Έντυπα και εκτύπωση: the jobs of this area, step by step, in the words of the screens.
// Purpose: `reportsArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const reportsArea: HelpArea = {
  id: 'reports',
  title: 'Έντυπα και εκτύπωση',
  groups: [{ title: 'Τα χαρτιά της μέρας', tasks: ['hd-make'] }],
  refs: ['reports', 'hd', 'print', 'set-heads', 'set-forms'],
};

export const reportsTasks: HelpTask[] = [
  {
    id: 'hd-make',
    title: 'Βγάλε την Ημερήσια Διαταγή',
    go: { view: 'hd', label: 'Ημερήσια Διαταγή' },
    needs: 'hd',
    keys: 'διαταγή, ΗΔ, ημερήσια, word, ΑΥΔΜ',
    body: `1. Άνοιξε από το μενού «ΧΑΡΤΙΑ ΚΑΙ ΥΛΙΚΟ» την «Ημερήσια Διαταγή» και διάλεξε τη μέρα.
2. Γράψε «ΑΥΔΜ», «Δ/Ν» και τον επικεφαλής της εβδομάδας. Το «Πήγαινε στο πρώτο» δείχνει τι λείπει.
3. Έλεγξε τις μεταβολές, σβήσε γραμμή με × ή πρόσθεσε με «+ γραμμή».
4. Πάτα «Αποθήκευση σε Word» ή «Εκτύπωση».

Η διαταγή κρατιέται όπως βγήκε και η ΗΚΑΙ δεν αλλάζει.`,
  },
];
