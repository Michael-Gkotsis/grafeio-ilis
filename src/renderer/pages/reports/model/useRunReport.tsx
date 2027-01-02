// Έντυπα: «Βγάλε». One call makes the file (or the sheet, or the print) of a form and says what happened in a toast.
// Purpose: `useRunReport` (the function every «Βγάλε» button of the screen calls), `RunReport`.
// Does NOT: pick the people (the caller passes their ids: a random draw is made on the screen, so the file has exactly
//   the people the user saw) or write any Excel (main does, IPC `repRun`).
// Owner layer: renderer/pages/reports. Why: moved from screens/reports.ts with the same logic and texts.
// Covering test: test/reports-flow.test.ts, test/rep-page.test.ts.
import { useCallback, useRef } from 'react';
import { dayWord, dm } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import { rowsSay, type Report } from '../../../../shared/reports';
import { hasOffices } from '../../../../core/reports/recResolve';
import { hasVals, noPeople } from '../../../../shared/values';
import { usePrintFile } from '../../../shared/model';
import { useToast, warnN, type Toast } from '../../../shared/ui';
import { folderTail } from '../../../shared/lib/folderTail';
import { fileName, tplsOf } from './text';
import { goingSay } from '../../../../core/tableview/things/words';

type Ids = (number | string)[];

/** « στο <folders>» after the file name, or nothing when the path has no folders. */
const inFolder = (file: string): string => (folderTail(file) ? ' στο ' + folderTail(file) : '');
type RunRes = Awaited<ReturnType<typeof window.api.repRun>>;
type RunOk = Extract<RunRes, { ok: true }>;

/**
 * Makes the form `r` for the day `d` with the people `ids`. `print` = print it, `force` = write over a sheet the form
 * did not make, `again` = the same people as the last time, `headId` = the header picked for this time only.
 * Resolves true when the form came out.
 */
export type RunReport = (
  s: AppState,
  r: Report,
  ids: Ids,
  d: string,
  print: boolean,
  force?: boolean,
  again?: boolean,
  headId?: string,
  dup?: 'replace' | 'new',
) => Promise<boolean>;

// why the form cannot start: its template is gone, or nobody passes its filters
const stopText = (s: AppState, r: Report, ids: Ids, d: string): string => {
  if (!tplsOf(s).some((t) => t.id === r.tpl))
    return 'Το πρότυπό του δεν υπάρχει πια. Άνοιξέ το με «Άλλαξε» και διάλεξε άλλο.';
  if (ids.length || hasVals(r) || hasOffices(r)) return '';
  const none = r.rec ? goingSay(r.rec.of, 0) : 'Κανείς δεν περνά τους όρους του';
  return `${none} για ${dayWord(d)} ${dm(d)}.`;
};

// the toast of a form that came out: what was written and where, with «Άνοιξέ το» / «Εκτύπωση» / «Φάκελος»
function doneToast(
  toast: Toast,
  printFile: ReturnType<typeof usePrintFile>,
  r: Report,
  res: RunOk,
  ids: Ids,
  print: boolean,
  dup?: 'replace' | 'new',
) {
  const file = res.file;
  const n = noPeople(r) ? 'πίνακες με αριθμούς' : rowsSay(r, res.n ?? ids.length);
  const wn = res.warnings.length
    ? { tone: 'warn' as const, title: 'Βγήκε, με ' + warnN(res.warnings.length), items: res.warnings }
    : {};
  if (r.out === 'sheet' && !print) {
    const sh = res.sheets || [];
    toast({
      ...wn,
      text: (
        <span>
          {'Γράφτηκε '}
          {sh.length > 1 ? sh.length + ' φύλλα' : 'το φύλλο «' + (sh[0] || '') + '»'}
          {' στο '}
          <b>{fileName(file)}</b>
          {' ('}
          {n})
        </span>
      ),
      actions: [
        {
          label: 'Άνοιξέ το',
          fn: () => {
            window.api.openPath(file);
          },
        },
        {
          label: 'Εκτύπωση',
          fn: () => {
            printFile(file, sh);
          },
        },
      ],
    });
    return;
  }
  // «Μόνο εκτύπωση»: the file is a temp one that goes when the window closes, so no «Φάκελος» (P-161)
  if (print && r.out === 'print') {
    toast({ ...wn, text: <span>{'Στην εκτύπωση: '}<b>{fileName(file)}</b>{' ('}{n})</span> });
    return;
  }
  toast({
    ...wn,
    text: (
      <span>
        {'Βγήκε: '}
        <b>{fileName(file)}</b>
        {inFolder(file)}
        {' ('}
        {n})
        {dup === 'replace' && ' Το παλιό αρχείο έμεινε στον φάκελο «_προηγούμενα».'}
      </span>
    ),
    actions: [
      ...(print
        ? []
        : [
            {
              label: 'Εκτύπωση',
              fn: () => {
                printFile(file);
              },
            },
          ]),
      { label: 'Φάκελος', fn: () => window.api.openFolder('output') },
    ],
  });
}

/** The function «Βγάλε»: one run at a time (a second call while one is open resolves false). */
export function useRunReport(): RunReport {
  const toast = useToast();
  const printFile = usePrintFile();
  const busy = useRef(false);
  const go: RunReport = useCallback(
    async (s, r, ids, d, print, force = false, again = false, headId, dup) => {
      const tpl = tplsOf(s).find((t) => t.id === r.tpl);
      const stop = stopText(s, r, ids, d);
      if (!tpl || stop) {
        toast({ tone: 'bad', title: `Δεν βγήκε «${r.name}».`, text: stop });
        return false;
      }
      if (busy.current) return false;
      busy.current = true;
      let res: RunRes;
      try {
        res = await window.api.repRun(r, tpl.file, ids, d, print, force, { again, ...(headId ? { headId } : {}), ...(dup ? { dup } : {}) });
      } catch (e) {
        res = { ok: false, error: String(e) };
      } finally {
        busy.current = false;
      }
      if (res.ok) {
        doneToast(toast, printFile, r, res, ids, print, dup);
        return true;
      }
      // a sheet with the same name that the form did not make: it is written over only when the user says so
      if (res.confirm) {
        toast({
          tone: 'warn',
          title: `Δεν γράφτηκε «${r.name}».`,
          text: `${res.error} Να γραφτεί από πάνω; Ό,τι έχει χάνεται (μένει αντίγραφο στον φάκελο «_προηγούμενα»).`,
          actions: [
            {
              label: 'Γράψε από πάνω',
              fn: () => {
                go(s, r, ids, d, print, true, again, headId);
              },
            },
          ],
        });
        return false;
      }
      // the file of this form and day is already there (P-140): replace it (the old one is kept) or make a second one
      if (res.exists) {
        toast({
          tone: 'warn',
          title: `Το «${r.name}» βγήκε ήδη σήμερα.`,
          text: `${res.error} «Αντικατάσταση»: το παλιό αρχείο μένει στον φάκελο «_προηγούμενα». «Νέο αρχείο (2)»: μένουν και τα δύο.`,
          actions: [
            { label: 'Αντικατάσταση', fn: () => void go(s, r, ids, d, print, force, again, headId, 'replace') },
            { label: 'Νέο αρχείο (2)', fn: () => void go(s, r, ids, d, print, force, again, headId, 'new') },
          ],
        });
        return false;
      }
      toast({
        tone: 'bad',
        title: `Δεν βγήκε «${r.name}».`,
        text: res.error,
        actions: res.locked
          ? [
              {
                label: 'Ξανά',
                fn: () => {
                  go(s, r, ids, d, print, force, again, headId);
                },
              },
            ]
          : undefined,
      });
      return false;
    },
    [toast, printFile],
  );
  return go;
}
