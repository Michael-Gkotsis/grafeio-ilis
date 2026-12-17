// The state of the screen «Αναλύσεις»: the question, the chart the user asked for, and the answer of the worker.
//
// Purpose: `useAnalysis()` holds the question (`q`), the chart (`chart`), the answer (`table` or `error`), the cell the
//   user pressed (`pick`) and runs the question through `window.api.analysisRun` whenever it changes and the steps or the
//   answer are open. The page and the ways in are useStarts.ts.
// Does NOT: keep the list of kept analyses (useKept.ts), draw (ui/) or compute the engine (the worker does).
// Owner layer: renderer/pages/analyses. Why: ONE question runs at a time in effect: a newer request makes the answer
//   of an older one useless (`seq`); the old answer stays on the screen with the note «Υπολογισμός…» (no spinner that
//   moves the layout).
// Covering test: test/analyses-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { ReadyQuestion } from '../../../../core/analytics/questions';
import type { ChartKind, Query, SavedAnalysis, Table } from '../../../../core/analytics/types';
import { subOf } from '../../../../core/org';
import type { AnalysisScope } from '../../../../shared/ipc/analysis';
import { useScope, useStore } from '../../../shared/model';
import { newQuery } from './edit';
import { defaultPeople, type PeopleDef } from './peopleDef';
import { quickRange } from './words';
import type { AskKind } from './kinds';
import { useStarts, type Page, type Starts } from './useStarts';
import type { Cell } from './view';

export type { Page };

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
  /** The page: «Δείκτες» until the user opens «Νέα ερώτηση…», a kept analysis or a ready question. */
  page: Page;
  /** «Νέα ερώτηση…» and «‹ Οι ερωτήσεις μου»: the start page (the question being edited stays until another is opened). */
  fresh: () => void;
  /** «‹ Δείκτες»: the home of the screen. */
  home: () => void;
  /** A card of the start page: its starting question in the steps. */
  startKind: (k: AskKind) => void;
  /** A press on a ready question: its answer. */
  startFrom: (r: ReadyQuestion) => void;
  /** «Άνοιξε στην επεξεργασία» of a part of a ready analysis. */
  startQuery: (q: Query, chart: ChartKind) => void;
  /** «Άλλαξε την ερώτηση» and the end of the steps. */
  toSteps: () => void;
  toAnswer: () => void;
  /** The ready analysis open on page 'ready', and the way to open one. */
  readyId: string | null;
  openReady: (id: string) => void;
  /** L25.13b: the page «Δικό μου πεδίο» (page 'field') and the own field it edits; `toField(null)` = a new one. */
  fieldId: string | null;
  toField: (id: string | null) => void;
  /** L25.14b: the «Πίνακας ατόμων» (page 'people') and its definition; `toPeople(null)` = the soldiers by room. */
  people: PeopleDef;
  setPeople: (next: PeopleDef | ((d: PeopleDef) => PeopleDef)) => void;
  toPeople: (def: PeopleDef | null) => void;
  /** L25.16: the list of findings and one finding with its rule (pages 'findings' and 'finding'). */
  toFindings: () => void;
  toFinding: Starts['toFinding'];
  finding: Starts['finding'];
  /** Opens a kept analysis: its answer. */
  open: (a: SavedAnalysis) => void;
  /** The kept analysis that is open, or null for a new question. */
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
  const { office, all, root } = useScope();
  const scope: AnalysisScope = office ? office.id : all ? (root ? subOf(root) : 'ALL') : 'own';
  const [q, setQ] = useState<Query>(() => newQuery(today));
  const [chart, setChart] = useState<ChartKind>('auto');
  const [openId, setOpenId] = useState<string | null>(null);
  const [people, setPeople] = useState<PeopleDef>(() => defaultPeople('people', quickRange('month', today)));
  const starts = useStarts(today, { setQ, setChart, setOpenId, setPeople });
  // the steps and the answer show the same question: moving between them does not ask again
  const live = starts.page === 'steps' || starts.page === 'answer';
  const [pick, setPick] = useState<Cell | null>(null);
  const [ans, setAns] = useState<Answer>({ table: null, answered: null, error: null });
  const [busy, setBusy] = useState(true);
  const seq = useRef(0);
  const key = JSON.stringify(q);
  useEffect(() => {
    const n = ++seq.current;
    // the home and the ready page ask for their own answers: the question of the steps waits until a steps page opens
    if (!live) return;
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
  }, [scope, key, state, live]);
  useEffect(
    () => () => {
      seq.current += 1;
    },
    [],
  );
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
    people,
    setPeople,
    ...starts,
    openId,
    setOpenId,
  };
}
