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
import { useToast, warnN } from '../../../shared/ui';
import { sheetOfTable } from './sheetOf';
import { svgPng } from './svgPng';

/** What `useAnswerSave()` gives. */
export interface AnswerSave {
  busy: boolean;
  save: (title: string, q: Query, t: Table, root: HTMLElement | null) => Promise<void>;
}

/** The save action and its busy flag. */
export function useAnswerSave(): AnswerSave {
  const { today } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save: AnswerSave['save'] = async (title, q, t, root) => {
    setBusy(true);
    try {
      const svg = root?.querySelector<SVGSVGElement>('svg.chart__svg');
      const sheet = sheetOfTable(title, q, t, svg ? await svgPng(svg) : null);
      const r = await window.api.exportAnalysis(title, [sheet], today);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': «' + title + '».' });
    } finally {
      setBusy(false);
    }
  };
  return { busy, save };
}
