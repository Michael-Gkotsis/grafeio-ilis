// How the pages of «Αναλύσεις» are opened: the start page, the steps, the answer, and the ways in.
//
// Purpose: `useStarts(today, set)` holds `page` and gives `fresh` («Νέα ερώτηση…»), `startKind` (a card of the start page),
//   `startFrom` (a ready question), `open` (a kept analysis), `startQuery` (a part of a ready analysis), `toSteps`
//   («Άλλαξε την ερώτηση») and `toAnswer`; each one puts the question, the chart and the open analysis in place and then
//   chooses the page.
// Does NOT: run the question (useAnalysis.ts) or know the steps (useSteps.ts).
// Owner layer: renderer/pages/analyses. Why: apart from useAnalysis.ts to keep each hook under the size limit.
// Covering test: test/analyses-screen.test.ts.
import { useCallback, useState } from 'react';
import type { RuleId } from '../../../../core/analytics/ruleDefs';
import { questionQuery, type ReadyQuestion } from '../../../../core/analytics/questions';
import type { ISODate } from '../../../../core/lib/dates';
import type { ChartKind, Query, SavedAnalysis } from '../../../../core/analytics/types';
import { kindQuery, type AskKind } from './kinds';
import { defaultPeople, type PeopleDef } from './peopleDef';
import { quickRange } from './words';

/**
 * The screen shows «Τι παρακολουθώ», the start page, the steps of a question, its answer, or a ready analysis. L25.16: 'findings' =
 * the whole list of «Η εικόνα της Ίλης», 'finding' = one finding with its rule.
 */
export type Page = 'home' | 'start' | 'steps' | 'answer' | 'ready' | 'field' | 'people' | 'findings' | 'finding';

/** The setters of the question that a start fills. */
export interface Setters {
  setQ: (q: Query) => void;
  setChart: (c: ChartKind) => void;
  setOpenId: (id: string | null) => void;
  setPeople: (d: PeopleDef) => void;
}
/** What `useStarts()` gives. */
export interface Starts {
  page: Page;
  /** «Νέα ερώτηση…»: the start page «Τι θέλεις να μάθεις;» (the question being edited stays until another is opened). */
  fresh: () => void;
  /** «‹ Τι παρακολουθώ»: back to the followed measures. */
  home: () => void;
  /** A card of the start page: its starting question in the steps. */
  startKind: (k: AskKind) => void;
  /** A ready question: its answer. */
  startFrom: (r: ReadyQuestion) => void;
  /** «Άνοιξε στην επεξεργασία» of a part: its query in the steps, as a new analysis. */
  startQuery: (q: Query, chart: ChartKind) => void;
  /** «Άλλαξε την ερώτηση»: the steps for the question of the answer. */
  toSteps: () => void;
  /** The steps are done: the answer. */
  toAnswer: () => void;
  /** The ready analysis that is open (page 'ready'). */
  readyId: string | null;
  openReady: (id: string) => void;
  /** A kept analysis: its answer. */
  open: (a: SavedAnalysis) => void;
  /** L25.13b: the page «Δικό μου πεδίο» and the own field it edits (null = a new one). */
  fieldId: string | null;
  toField: (id: string | null) => void;
  /** L25.14b: the page «Πίνακας ατόμων»; `null` = the table of the soldiers by room. */
  toPeople: (def: PeopleDef | null) => void;
  /** L25.16: the list of findings (page 'findings'). */
  toFindings: () => void;
  /** L25.16: one rule with the finding it made (page 'finding'; `key` null = the rule alone). */
  toFinding: (rule: RuleId, key: string | null) => void;
  /** The rule and the finding key that page 'finding' shows. */
  finding: { rule: RuleId; key: string | null } | null;
}

/** The page and the ways in. */
export function useStarts(today: ISODate, { setQ, setChart, setOpenId, setPeople }: Setters): Starts {
  const [page, setPage] = useState<Page>('home');
  const [readyId, setReadyId] = useState<string | null>(null);
  const [fieldId, setFieldId] = useState<string | null>(null);
  const [finding, setFinding] = useState<{ rule: RuleId; key: string | null } | null>(null);
  const toField = useCallback((id: string | null) => {
    setFieldId(id);
    setPage('field');
  }, []);
  const toFindings = useCallback(() => setPage('findings'), []);
  const toFinding = useCallback((rule: RuleId, key: string | null) => {
    setFinding({ rule, key });
    setPage('finding');
  }, []);
  const enter = useCallback(
    (q: Query, chart: ChartKind, id: string | null, to: Page) => {
      setQ(q);
      setChart(chart);
      setOpenId(id);
      setPage(to);
    },
    [setQ, setChart, setOpenId],
  );
  const leave = useCallback(
    (to: Page) => {
      setOpenId(null);
      setReadyId(null);
      setPage(to);
    },
    [setOpenId],
  );
  const fresh = useCallback(() => leave('start'), [leave]);
  const home = useCallback(() => leave('home'), [leave]);
  const openReady = useCallback((id: string) => {
    setReadyId(id);
    setPage('ready');
  }, []);
  const toPeople = useCallback(
    (def: PeopleDef | null) => {
      setPeople(def ?? defaultPeople('people', quickRange('month', today)));
      setOpenId(null);
      setPage('people');
    },
    [setPeople, setOpenId, today],
  );
  const startKind = useCallback(
    (k: AskKind) => {
      // «Ποιοι…» is a list of people: the table of people, not a number
      if (k === 'who') return toPeople(null);
      const s = kindQuery(k, today);
      enter(s.q, s.chart, null, 'steps');
    },
    [enter, today, toPeople],
  );
  const startQuery = useCallback((q: Query, chart: ChartKind) => enter(q, chart, null, 'steps'), [enter]);
  const startFrom = useCallback((r: ReadyQuestion) => enter(questionQuery(r, today), r.chart, null, 'answer'), [enter, today]);
  const open = useCallback((a: SavedAnalysis) => enter(a.query, a.chart, a.id, 'answer'), [enter]);
  const toSteps = useCallback(() => setPage('steps'), []);
  const toAnswer = useCallback(() => setPage('answer'), []);
  return { page, fresh, home, startKind, startFrom, startQuery, toSteps, toAnswer, readyId, openReady, open, fieldId, toField, toPeople, toFindings, toFinding, finding };
}
