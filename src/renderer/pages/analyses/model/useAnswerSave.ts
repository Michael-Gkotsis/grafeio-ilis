// «Αποθήκευση σε Excel» of the answer page: one sheet with the table of the answer and the picture of the chart.
//
// Purpose: `useAnswerSave()` gives `save(title, q, t, root)`: the sheet of `sheetOfTable` (the same numbers as the screen) with the
//   PNG of the chart under it, sent to the IPC `exportAnalysis` (a NEW file).
// Does NOT: draw, ask questions or write anything of the user's.
// Owner layer: renderer/pages/analyses. Why: same writer as the ready analyses and the measure page.
// Covering test: test/analyses-screen.test.ts.
import { useState } from 'react';
import type { Query, Table } from '../../../../core/analytics/types';
import { fileWhere } from '../../../shared/lib/folderTail';
import { useStore } from '../../../shared/model';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { useToast, warnN } from '../../../shared/ui';
import { sheetOfDist, sheetOfTable } from './sheetOf';
import { svgPng } from './svgPng';

/** What `useAnswerSave()` gives. */
export interface AnswerSave {
  busy: boolean;
  /** `dist` = the table of buckets when the chart is a distribution: the sheet then holds the buckets, not the single number. */
  save: (title: string, q: Query, t: Table, root: HTMLElement | null, dist?: Table | null) => Promise<void>;
  /** A sheet that the caller made (the «Πίνακας ατόμων»): the same file and the same words. */
  saveSheet: (title: string, sheet: AnalysisSheet) => Promise<void>;
}

/** The save action and its busy flag. */
export function useAnswerSave(): AnswerSave {
  const { today } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const send = async (title: string, make: () => Promise<AnalysisSheet>) => {
    setBusy(true);
    try {
      const r = await window.api.exportAnalysis(title, [await make()], today);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': «' + title + '».' });
    } finally {
      setBusy(false);
    }
  };
  const save: AnswerSave['save'] = (title, q, t, root, dist) =>
    send(title, async () => {
      const svg = root?.querySelector<SVGSVGElement>('svg.chart__svg');
      const png = svg ? await svgPng(svg) : null;
      return dist ? sheetOfDist(title, q, dist, png) : sheetOfTable(title, q, t, png);
    });
  const saveSheet: AnswerSave['saveSheet'] = (title, sheet) => send(title, async () => sheet);
  return { busy, save, saveSheet };
}
