// «Αποθήκευση σε Excel» of the table on the screen.
//
// Purpose: `useExcel(title)` = a function that writes one sheet and says where it went.
// Does NOT: make the sheet (sheet.ts) or write the file (main).
// Owner layer: renderer/pages/tableview. Why: the same words as the old page's «Βγήκε …».
// Covering test: test/tableview-screen.test.ts.
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { fileWhere } from '../../../shared/lib/folderTail';
import { useStore } from '../../../shared/model';
import { useToast, warnN } from '../../../shared/ui';

/** The function of the button. */
export function useExcel(title: string): (sheet: AnalysisSheet) => Promise<void> {
  const { today } = useStore();
  const toast = useToast();
  return async (sheet) => {
    const r = await window.api.exportAnalysis(title, [sheet], today);
    if (!r.ok) return toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
    if (r.warnings.length)
      return toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
    toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': «' + title + '».' });
  };
}
