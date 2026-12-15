// The state of the page of a ready analysis: the answer of each part, asked one at a time, and «Αποθήκευση σε Excel».
//
// Purpose: `useReady(m)` gives the set that is open, its parts with their answers (`parts`), `save(root)` (the Excel) and `busy`.
//   The parts are asked ONE AT A TIME through `analysisRun` (`runQueue` of gallery.ts, with its pause), so the page paints first;
//   the table of offices («Δύναμη ανά γραφείο», «Στοιχεία κάθε γραφείου») is made from the state, or from `orgRows` in «Όλη η Μονάδα».
// Does NOT: draw (ui/ReadyPage.tsx), run the engine (the worker does) or save anything of the ready analysis itself.
// Owner layer: renderer/pages/analyses. Why: a change of set or scope drops the queue (`dead`), so a late answer is never kept.
//   The PNG of a chart is made from the svg that is on the screen, so the file shows what the user saw.
// Covering test: test/analyses-ready.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  isSpecial,
  partQuery,
  partsOf,
  readySet,
  type ReadyPart,
  type ReadySet,
} from '../../../../core/analytics/ready';
import type { ChartKind, Query, Table } from '../../../../core/analytics/types';
import type { AnalysisSheet } from '../../../../shared/ipc/analysis';
import { useScope, useStore } from '../../../shared/model';
import { useToast, warnN } from '../../../shared/ui';
import { fileWhere } from '../../../shared/lib/folderTail';
import { runQueue } from './gallery';
import { freshnessTable, orgLines, ownLine, strengthTable, type OfficeLine } from './readyView';
import { sheetOfTable, type PlainTable } from './sheetOf';
import { svgPng } from './svgPng';
import type { AnalysisModel } from './useAnalysis';

/** The answer of one part: not yet, a question's table, a table made by the screen, or an error sentence. */
export type PartAnswer =
  | { state: 'wait' }
  | { state: 'query'; q: Query; table: Table }
  | { state: 'plain'; table: PlainTable }
  | { state: 'error'; error: string };
/** A part with its answer. */
export interface ReadyItem {
  part: ReadyPart;
  answer: PartAnswer;
}
/** What `useReady()` gives. */
export interface ReadyModel {
  set: ReadySet | null;
  parts: ReadyItem[];
  busy: boolean;
  /** Every part has its answer: «Αποθήκευση σε Excel» opens. */
  complete: boolean;
  /** Writes the Excel; `root` = the element that holds the parts (their svg are drawn to PNG). */
  save: (root: HTMLElement | null) => Promise<void>;
  /** «Άνοιξε στην επεξεργασία»: the query of a part in the sentence. */
  edit: (q: Query, chart: ChartKind) => void;
}

const WAIT: PartAnswer = { state: 'wait' };
const NO_LINES = 'Δεν διαβάστηκαν τα γραφεία.';

/** The sheets of the Excel: a table for each part, with the PNG of its chart when its svg is on the screen. */
async function sheetsOf(parts: ReadyItem[], root: HTMLElement | null): Promise<AnalysisSheet[]> {
  const sheets: AnalysisSheet[] = [];
  for (const { part, answer } of parts) {
    if (answer.state === 'query') {
      const svg = root?.querySelector<SVGSVGElement>('[data-part="' + part.id + '"] svg.chart__svg');
      sheets.push(sheetOfTable(part.title, answer.q, answer.table, svg ? await svgPng(svg) : null));
    } else if (answer.state === 'plain') sheets.push({ title: part.title, ...answer.table });
    else sheets.push({ title: part.title, heads: ['Μήνυμα'], rows: [[answer.state === 'error' ? answer.error : '']] });
  }
  return sheets;
}

/** The ready analysis that is open in `m`. */
export function useReady(m: AnalysisModel): ReadyModel {
  const { today, state } = useStore();
  const { office } = useScope();
  const toast = useToast();
  const set = (m.readyId ? readySet(m.readyId) : undefined) ?? null;
  const [answers, setAnswers] = useState<Record<string, PartAnswer>>({});
  const [busy, setBusy] = useState(false);
  const lines = useRef<OfficeLine[] | null>(null);
  const shown = useMemo(() => (set ? partsOf(set, m.all) : []), [set, m.all]);
  const open = m.page === 'ready' && !!set;
  const ids = shown.map((p) => p.id).join(',');
  useEffect(() => {
    if (!open) return;
    let dead = false;
    lines.current = null;
    setAnswers({});
    const put = (part: ReadyPart, a: PartAnswer): void => {
      if (!dead) setAnswers((prev) => ({ ...prev, [part.id]: a }));
    };
    // the lines of the offices: «Όλη η Μονάδα» reads `orgRows` (once); otherwise the office on the screen is the one line
    const officeLines = async (): Promise<OfficeLine[] | string> => {
      if (!m.all) return [ownLine(office ? office.name : state.settings.unitName || 'Γραφείο', state, today)];
      if (!lines.current) {
        const r = await window.api.orgRows(today);
        lines.current = r.ok ? orgLines(r.rows) : null;
        if (!r.ok) return r.error;
      }
      return lines.current ?? NO_LINES;
    };
    const make = async (part: ReadyPart) => {
      try {
        if (isSpecial(part)) {
          const l = await officeLines();
          if (typeof l === 'string') return put(part, { state: 'error', error: l });
          return put(part, {
            state: 'plain',
            table: part.kind === 'strength' ? strengthTable(l, today) : freshnessTable(l, today),
          });
        }
        const q = partQuery(part, today, m.all);
        if (!q) return;
        const r = await window.api.analysisRun(m.scope, q);
        put(part, r.ok ? { state: 'query', q, table: r } : { state: 'error', error: r.error });
      } catch (e) {
        put(part, { state: 'error', error: e instanceof Error ? e.message : String(e) });
      }
    };
    // a macrotask before each part gives the screen its turn to paint and to answer a press; no long first wait as in the
    // gallery: the user opened this page for its answers, and it has only a few parts
    const pause = () => new Promise<void>((r) => setTimeout(r, 0));
    void runQueue(shown, { done: () => false, run: make, stopped: () => dead, pause });
    return () => {
      dead = true;
    };
    // `shown` is read through `ids`; the state only matters for the name and numbers of the own office, read when asked
  }, [open, m.scope, m.all, ids, today]);
  const parts = shown.map((part) => ({ part, answer: answers[part.id] ?? WAIT }));
  const complete = parts.length > 0 && parts.every((p) => p.answer.state !== 'wait');
  const save = async (root: HTMLElement | null) => {
    if (!set) return;
    setBusy(true);
    try {
      const sheets = await sheetsOf(parts, root);
      const r = await window.api.exportAnalysis(set.title, sheets, today);
      if (!r.ok) toast({ tone: 'bad', title: 'Δεν βγήκε.', text: r.error });
      else if (r.warnings.length)
        toast({ tone: 'warn', title: 'Βγήκε, με ' + warnN(r.warnings.length), items: r.warnings });
      else toast({ text: 'Βγήκε ' + fileWhere(r.file) + ': η ανάλυση «' + set.title + '».' });
    } finally {
      setBusy(false);
    }
  };
  return { set, parts, busy, complete, save, edit: m.startQuery };
}
