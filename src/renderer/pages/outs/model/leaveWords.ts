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

/**
 * The «Αποθήκευση» of the leave question. With warnings it must not save: the warnings are shown in the confirm
 * dialog first, as on the normal path, so the user stays on the screen.
 * @param warnCount - how many warnings the changes have
 * @param save - the normal save of the screen
 * @param openConfirm - opens the confirm dialog that lists the warnings
 * @returns `false` when the user stays (nothing saved yet), else the result of `save`
 */
export function leaveSave<T>(
  warnCount: number,
  save: () => Promise<T>,
  openConfirm: () => void,
): () => Promise<T | false> {
  return async () => {
    if (warnCount > 0) {
      openConfirm();
      return false;
    }
    return save();
  };
}
