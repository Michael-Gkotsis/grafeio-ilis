// The tiles of step «Δουλειά»: the ready set-ups in the words of the wizard.
//
// Purpose: `JOBS`, one tile for each set-up of `shared/lib/functions.ts` `SETUPS`, in the order of the mockup.
// Does NOT: say what a set-up opens (functions.ts does).
// Owner layer: renderer/features/first-start. Why: @decision Michael 23/12, «κλειστές λειτουργίες».
// Covering test: test/closed-first-start.test.ts.
import type { Setup } from '../../../shared/lib/functions';

/** A tile: the set-up, its title and one line of help. */
export const JOBS: { id: Setup['id']; title: string; help: string }[] = [
  { id: 'all', title: 'Όλη τη δουλειά του γραφείου', help: 'Όλες οι λειτουργίες' },
  {
    id: 'cadre',
    title: 'Στελέχη',
    help: 'Στελέχη, Δύναμη, Ιατρικά, Ποινές, Άδειες, Κινήσεις, Λήξεις, Έντυπα, Αναλύσεις',
  },
  { id: 'people', title: 'Στρατιώτες', help: 'Όλα εκτός από τα στελέχη' },
  { id: 'guard', title: 'Υπηρεσίες', help: 'Υπηρεσίες, λίστα στρατιωτών, Ιατρικά, Άδειες' },
  { id: 'weapons', title: 'Οπλισμό', help: 'Οπλισμός, λίστα στρατιωτών' },
];
