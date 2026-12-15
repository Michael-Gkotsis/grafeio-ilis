// The state of the screen «Αναλύσεις»: the question, the chart the user asked for, and the answer of the worker.
//
// Purpose: `useAnalysis()` holds the question (`q`), the chart (`chart`), the answer (`table` or `error`), the cell the
//   user pressed (`pick`) and runs the question through `window.api.analysisRun` whenever it changes.
// Does NOT: keep the list of kept analyses (useKept.ts), draw (ui/) or compute the engine (the worker does).
// Owner layer: renderer/pages/analyses. Why: ONE question runs at a time in effect: a newer request makes the answer
//   of an older one useless (`seq`); the old answer stays on the screen with the note «Υπολογισμός…» (no spinner that
//   moves the layout).
// Covering test: test/analyses-screen.test.ts.
import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChartKind, Query, SavedAnalysis, Table } from '../../../../core/analytics/types';
import type { AnalysisScope } from '../../../../shared/ipc/analysis';
import { useScope, useStore } from '../../../shared/model';
import { newQuery } from './edit';
import type { Cell } from './view';

/** What `useAnalysis()` gives. */
export interface AnalysisModel {
  scope: AnalysisScope;
  /** «Όλη η Μονάδα»: the field «Γραφείο» is offered. */
  all: boolean;
  q: Query;
  setQ: (next: Query | ((q: Query) => Query)) => void;
  chart: ChartKind;
  setChart: (c: ChartKind) => void;
  /** The answer, with the question that made it (the chart is drawn from this one, not from the question being edited). */
  table: Table | null;
  answered: Query | null;
  error: string | null;
  busy: boolean;
  /** The cell pressed on the chart, for «Ποιοι είναι». */
  pick: Cell | null;
  setPick: (c: Cell | null) => void;
  /** Starts again with «Νέα ανάλυση». */
  fresh: () => void;
  /** Opens a kept analysis in the sentence. */
  open: (a: SavedAnalysis) => void;
  /** The kept analysis in the sentence, or null for a new one. */
  openId: string | null;
  setOpenId: (id: string | null) => void;
}

interface Answer {
  table: Table | null;
  answered: Query | null;
  error: string | null;
}

/** The screen's state; the scope comes from the office switch. */
export function useAnalysis(): AnalysisModel {
  const { today, state } = useStore();
  const { office, all } = useScope();
  const scope: AnalysisScope = office ? office.id : all ? 'ALL' : 'own';
  const [q, setQ] = useState<Query>(() => newQuery(today));
  const [chart, setChart] = useState<ChartKind>('auto');
  const [openId, setOpenId] = useState<string | null>(null);
  const [pick, setPick] = useState<Cell | null>(null);
  const [ans, setAns] = useState<Answer>({ table: null, answered: null, error: null });
  const [busy, setBusy] = useState(true);
  const seq = useRef(0);
  const key = JSON.stringify(q);
  useEffect(() => {
    const n = ++seq.current;
    setBusy(true);
    const go = async () => {
      const r = await window.api.analysisRun(scope, q);
      if (n !== seq.current) return;
      setBusy(false);
      setPick(null);
      setAns(r.ok ? { table: r, answered: q, error: null } : { table: null, answered: null, error: r.error });
    };
    void go();
    // `q` is read through `key` (its text): a new object with the same words must not ask again
  }, [scope, key, state]);
  useEffect(
    () => () => {
      seq.current += 1;
    },
    [],
  );
  const fresh = useCallback(() => {
    setQ(newQuery(today));
    setChart('auto');
    setOpenId(null);
  }, [today]);
  const open = useCallback((a: SavedAnalysis) => {
    setQ(a.query);
    setChart(a.chart);
    setOpenId(a.id);
  }, []);
  return {
    scope,
    all: all !== null,
    q,
    setQ,
    chart,
    setChart,
    table: ans.table,
    answered: ans.answered,
    error: ans.error,
    busy,
    pick,
    setPick,
    fresh,
    open,
    openId,
    setOpenId,
  };
}
