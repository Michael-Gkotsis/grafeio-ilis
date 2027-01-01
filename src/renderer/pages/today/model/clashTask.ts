// The «Σήμερα» job «Συγκρούσεις: N άτομα σε δύο γραφεία» (L3.6).
// Purpose: `clashTask` (the job, with the button to «Ανταλλαγή»), `clashTitle` (the words).
// Does NOT: ask the copies (shared/model/useClashes.ts) or fix a clash (the dialog in «Ανταλλαγή»).
// Owner layer: renderer/pages/today. Why: view.ts is at its size limit.
// Covering test: test/levels-clashes-ui.test.ts.
import type { AsmClash } from '../../../../core/org';
import type { Nav } from '../../../shared/model';
import type { TodayTask } from './view';

/** «Συγκρούσεις: 1 άτομο σε δύο γραφεία» / «Συγκρούσεις: 3 άτομα σε δύο γραφεία». */
export const clashTitle = (n: number): string =>
  'Συγκρούσεις: ' + n + (n === 1 ? ' άτομο' : ' άτομα') + ' σε δύο γραφεία';

/** The job: none with no clash. One clash = one soldier (one ΑΣΜ). */
export function clashTask(clashes: readonly AsmClash[], nav: Nav): TodayTask[] {
  if (!clashes.length) return [];
  return [
    {
      key: 'clashes',
      kind: 'offices',
      title: clashTitle(clashes.length),
      sub: 'Ο ίδιος ΑΣΜ είναι σε δύναμη σε δύο γραφεία κάτω από εσένα · διάλεξε ποιο τον κρατά',
      urgent: true,
      btn: 'Άνοιξε την Ανταλλαγή',
      fn: () => nav.go('exchange'),
    },
  ];
}
