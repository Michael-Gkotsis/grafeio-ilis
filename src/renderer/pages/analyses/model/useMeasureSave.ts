// «Αποθήκευση σε Excel» of the page of a measure.
//
// Purpose: `useMeasureSave()` gives `save(def, jobs, get, root)`: a sheet for each answered question of the page (the
//   number, the bars by the split, the table of the change) with the PNG of the line chart under the first one, sent to
//   the same IPC as the ready analyses (`exportAnalysis`, a NEW file).
// Does NOT: draw, ask questions or write anything of the user's.
// Owner layer: renderer/pages/analyses. Why: the Excel shows the same tables the screen shows (`sheetOfTable`).
// Covering test: test/analyses-home-screen.test.ts.
import { useState } from 'react';
import type { MeasureDef } from '../../../../core/analytics/defs';
import type { Table } from '../../../../core/analytics/types';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { fileWhere } from '../../../shared/lib/folderTail';
import { useStore } from '../../../shared/model';
import { useToast, warnN } from '../../../shared/ui';
import type { Job } from './measureAsk';
import { sheetOfTable } from './sheetOf';
import { svgPng } from './svgPng';

const TITLES: Record<string, string> = {
  main: 'Τιμές',
  split: 'Ανά ομάδα',
  why: 'Αλλαγή',
  cmp: 'Πριν',
  months: 'Ανά μήνα',
};
/** What `useMeasureSave()` gives. */
export interface MeasureSave {
  busy: boolean;
  save: (
    def: MeasureDef,
    jobs: Job[],
    get: (key: string) => Table | null | undefined,
    root: HTMLElement | null,
  ) => Promise<void>;
}

/** The save action and its busy flag. */
export function useMeasureSave(): MeasureSave {
  const { today } = useStore();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const save: MeasureSave['save'] = async (def, jobs, get, root) => {
    setBusy(true);
    try {
      const sheets: AnalysisSheet[] = [];
      for (const j of jobs) {
        const t = get(j.key);
        const role = j.key.slice(j.key.lastIndexOf('|') + 1);
        if (!t || !TITLES[role]) continue;
        const svg = sheets.length === 0 ? root?.querySelector<SVGSVGElement>('svg.chart__svg') : null;
        sheets.push(sheetOfTable(TITLES[role], j.query, t, svg ? await svgPng(svg) : null));
      }
      const r = await window.api.exportAnalysis(def.name, sheets, today);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': «' + def.name + '».' });
    } finally {
      setBusy(false);
    }
  };
  return { busy, save };
}
