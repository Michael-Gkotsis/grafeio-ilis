// The words of the question «Έχεις N αλλαγές που δεν αποθηκεύτηκαν» when the user leaves Εξοδούχοι.
// Purpose: `leaveWords` gives the title, the text and the three buttons (PR 2.7, P-258, Michael 9/12).
// Does NOT: ask or save (PendingBar does, with the `save` and `discard` of the screen).
// Owner layer: renderer/pages/outs/model. Why: pure words, so a test can read them.
// Covering test: test/pr27-leave-guard.test.ts.
import { dm, type ISODate } from '../../../../shared/dates';
import type { PendingWords } from '../../../shared/lib/pending';

/**
 * @param n - how many changes wait (more than 0)
 * @param date - the day of the list
 * @decision Michael 9/12: «Αποθήκευση / Χωρίς αποθήκευση / Μένω».
 */
export function leaveWords(n: number, date: ISODate): PendingWords {
  return {
    title: 'Έχεις ' + n + (n === 1 ? ' αλλαγή' : ' αλλαγές') + ' που δεν αποθηκεύτηκαν',
    text:
      'Εξοδούχοι ' +
      dm(date) +
      ': ' +
      n +
      (n === 1 ? ' αλλαγή' : ' αλλαγές') +
      '. Αν φύγεις χωρίς αποθήκευση, χάνονται.',
    save: 'Αποθήκευση',
    discard: 'Χωρίς αποθήκευση',
    stay: 'Μένω εδώ',
  };
}
