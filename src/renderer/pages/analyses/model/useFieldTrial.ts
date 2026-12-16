// The trial of an own field, asked from the worker: the formula first, then each source it reads, ONE at a time.
//
// Purpose: `useFieldTrial(scope, parsed, name, per)` gives `data` (the answers), `error` (the Greek sentence of the engine) and
//   `busy`. It waits `TRIAL_WAIT_MS` after the last press, then asks through `window.api.analysisRun`; a newer formula makes the
//   older answers useless (`seq`), so the newest wins.
// Does NOT: build the table (fieldTrial.ts) or keep anything after the page closes.
// Owner layer: renderer/pages/analyses. Why: every press changes the formula, and a question is a real query on a PC that is
//   6–10× slower than a development PC: one question at a time, never one per press.
// Covering test: test/analyses-own-field-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { Table, Term } from '../../../../core/analytics/types';
import type { AnalysisScope } from '../../../../shared/ipc/analysis';
import { useStore } from '../../../shared/model';
import type { FieldPer } from './fieldTerms';
import { trialQueries, trialRange, type TrialData } from './fieldTrial';

/** The wait after the last press before the first question. */
export const TRIAL_WAIT_MS = 400;
/** What `useFieldTrial()` gives. */
export interface FieldTrial {
  data: TrialData | null;
  error: string | null;
  busy: boolean;
}

/** The trial of `term` (null = the row is not a whole formula yet: nothing is asked). */
export function useFieldTrial(scope: AnalysisScope, term: Term | null, name: string, per: FieldPer): FieldTrial {
  const { today } = useStore();
  const [out, setOut] = useState<FieldTrial>({ data: null, error: null, busy: false });
  const seq = useRef(0);
  const key = JSON.stringify([term, name, per, scope]);
  useEffect(() => {
    const n = ++seq.current;
    if (!term) {
      setOut({ data: null, error: null, busy: false });
      return;
    }
    setOut((o) => ({ ...o, busy: true }));
    const go = async () => {
      await new Promise<void>((r) => setTimeout(r, TRIAL_WAIT_MS));
      if (n !== seq.current) return;
      const range = trialRange(today);
      const asks = trialQueries(term, per, name, range);
      const main = await window.api.analysisRun(scope, asks.main);
      if (n !== seq.current) return;
      if (!main.ok) return setOut({ data: null, error: main.error, busy: false });
      const leaves: (Table | null)[] = [];
      for (const q of asks.leaves) {
        const r = await window.api.analysisRun(scope, q);
        if (n !== seq.current) return;
        leaves.push(r.ok ? r : null);
      }
      setOut({ data: { main, leaves, range }, error: null, busy: false });
    };
    void go();
    // `term` is read through `key` (its text): a new object with the same words must not ask again
  }, [key, today]);
  useEffect(
    () => () => {
      seq.current += 1;
    },
    [],
  );
  return out;
}
