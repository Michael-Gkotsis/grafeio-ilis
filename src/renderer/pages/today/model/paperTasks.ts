// «Σήμερα»: the tasks «Το χαρτί της ΦΡΟΥΡΑΣ που τύπωσες 07:35 άλλαξε» for the papers that changed after the print.
// Purpose: `paperTasks` (one task per printed paper that is old) and `donePaper` (the made duty paper of tomorrow, for
//   the done line «Υπηρεσίες αύριο · Έγινε»).
// Does NOT: decide the state (core/forms/paperState.ts) or print (the button calls `printFile`).
// Owner layer: renderer/pages/today. Why: P-076 P-097 P-147: no screen said that the printed paper was old, and the done
//   line came from the month paper.
// Covering test: test/pr28-paper-today.test.ts.
import { changedLine, paperNow, paperOf, paperState, type PaperRec } from '../../../../core/forms/paperState';
import type { ISODate } from '../../../../shared/dates';
import { HK } from '../../../../shared/unit';
import type { Settings } from '../../../../core/model/settings';
import { isShown } from '../../../shared/lib/shown';

/** A made file the screen can print again. */
type MadeFile = PaperRec & { file: string };

/**
 * The tasks for printed papers that changed: ΦΡΟΥΡΑ of tomorrow, ΗΚΑΙ of today and Εξοδούχοι of today.
 * @param forms - the made files from the status of main
 * @param print - opens the print window of a file («Τύπωσε ξανά»)
 */
export function paperTasks(
  forms: MadeFile[],
  today: ISODate,
  tomorrow: ISODate,
  print: (file: string) => void,
  settings: Settings = {} as Settings,
) {
  const papers = [
    { name: 'ΦΡΟΥΡΑΣ', screen: 'guard', rec: paperOf(forms, 'froura', tomorrow) },
    { name: HK(), screen: 'hkai', rec: paperOf(forms, 'hkai', today) },
    { name: 'ΕΞΟΔΟΥΧΩΝ', screen: 'outs', rec: paperOf(forms, 'outs', today) },
  ].filter((p) => isShown(settings, p.screen));
  return papers.flatMap(({ name, rec }) =>
    rec && paperState(rec, today).mark === 'changed'
      ? [
          {
            key: 'paperOld:' + (rec as MadeFile).file,
            kind: 'papers' as const,
            title: changedLine(name, rec, today),
            sub: 'Αυτό που έχεις στο γραφείο είναι παλιό · τύπωσέ το ξανά',
            urgent: true,
            btn: 'Τύπωσε ξανά',
            fn: () => print((rec as MadeFile).file),
          },
        ]
      : [],
  );
}

/**
 * The duty paper of tomorrow, when it is made and not old: only then the done line says «Έγινε». A month paper or the
 * paper of another day never counts (P-147).
 */
export function donePaper(forms: PaperRec[], tomorrow: ISODate, others: PaperRec[] = []): PaperRec | undefined {
  const rec = paperNow(forms, others, 'froura', tomorrow);
  return rec && paperState(rec, tomorrow).mark !== 'changed' ? rec : undefined;
}
