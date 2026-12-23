// «Αποθήκευση σε Excel» and «Εκτύπωση» of the table on the screen.
//
// Purpose: `useExcel(title)` = a function that writes one sheet and says where it went; with `print` it opens the print
//   window instead.
// Does NOT: make the sheet (sheet.ts) or write the file (main).
// Owner layer: renderer/pages/tableview. Why: the same words as the old page's «Βγήκε …».
// Covering test: test/tableview-screen.test.ts.
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { fileWhere } from '../../../shared/lib/folderTail';
import { useStore } from '../../../shared/model';
import { useToast, warnN } from '../../../shared/ui';

/** The function of the button. */
export function useExcel(
  title: string,
): (sheet: AnalysisSheet, print?: boolean, extra?: string[]) => Promise<void> {
  const { today } = useStore();
  const toast = useToast();
  return async (sheet, print, extra = []) => {
    const r = await window.api.exportAnalysis(title, [sheet], today, print);
    if (!r.ok) return toast({ tone: 'bad', title: print ? 'Δεν άνοιξε η εκτύπωση.' : 'Δεν βγήκε.', text: r.error });
    if (print) return void (extra.length && toast({ tone: 'warn', title: extra[0] }));
    const warnings = [...extra, ...(r.warnings ?? [])];
    if (warnings.length) return toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(warnings.length), items: warnings });
    toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': «' + title + '».' });
  };
}
