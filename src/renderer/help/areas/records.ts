// «Βοήθεια» › Άδειες και καταστάσεις: the jobs of this area, step by step, in the words of the screens.
// Purpose: `recordsArea` (its groups in order and the reference topics under «Τι σημαίνει») and the texts of its jobs.
// Does NOT: decide what shows with a closed function (help/view.ts) or draw anything (pages/guide).
// Owner layer: renderer, next to guideText.ts. The markup is the one of guideText.ts: `1. ` step, `! ` warning.
// Covering test: test/help-tasks.test.ts (every button name in «…» exists in the app).
import type { HelpArea, HelpTask } from '../types';

export const recordsArea: HelpArea = {
  id: 'records',
  title: 'Άδειες και καταστάσεις',
  groups: [{ title: 'Άδειες', tasks: ['declare-leave'] }],
  refs: ['medical', 'declare', 'adik', 'ends'],
};

export const recordsTasks: HelpTask[] = [
  {
    id: 'declare-leave',
    title: 'Βάλε άδεια σε στρατιώτη',
    go: { view: 'records', params: { stTab: 'leave' }, label: 'Άδειες' },
    needs: 'records.leave',
    keys: 'άδεια, κανονική, τιμητική, αναρρωτική, φεύγει, ΚΑ',
    body: `1. Στο μενού «Καταστάσεις» › «Άδειες» πάτα «Νέα άδεια».
2. Διάλεξε το είδος και πάτα «Συνέχεια: Στρατιώτες».
3. Γράψε επώνυμο και πάτα Enter.
4. Πάτα «Συνέχεια: Από πότε έως πότε» και βάλε τις μέρες (και ώρες αν θέλεις).
5. Πάτα «Συνέχεια: Τι θα αλλάξει», διάβασε και πάτα «Αποθήκευση».

Βγαίνει από τις υπηρεσίες και την έξοδο και φαίνεται στη Δύναμη.`,
  },
];
