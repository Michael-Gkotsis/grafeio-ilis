// The answer of a distribution («Πόσοι έκαναν 0, 1, 2…»), asked from the worker when that chart is on.
//
// Purpose: `useDist(scope, q, on)` asks the two questions of `distAsks` ONE at a time through `window.api.analysisRun` and gives
//   the buckets (`distOf`), or null while they are made. A newer question or a change of the data makes an older answer useless.
// Does NOT: draw, keep anything after the page closes, or ask when the chart is not on.
// Owner layer: renderer/pages/analyses. Why: the screen's one question (`useAnalysis`) is the number for everybody; a distribution
//   needs the same number for each person, so it is a second real question on a slow PC: only while the chart is on.
// Covering test: test/analyses-chart-kinds-screen.test.ts.
import { useEffect, useRef, useState } from 'react';
import type { Query, Table } from '../../../../core/analytics/types';
import type { AnalysisScope } from '../../../../shared/ipc/analysis';
import { useStore } from '../../../shared/model';
import { distAsks, distOf, type Dist } from './dist';

/** What `useDist()` gives. */
export interface DistState {
  dist: Dist | null;
  error: string | null;
}

/** The distribution of `q`; `on` false = nothing is asked. */
export function useDist(scope: AnalysisScope, q: Query | null, on: boolean): DistState {
  const { state } = useStore();
  const [out, setOut] = useState<DistState>({ dist: null, error: null });
  const seq = useRef(0);
  const key = JSON.stringify(q);
  useEffect(() => {
    const n = ++seq.current;
    if (!on || !q) return;
    const go = async () => {
      const asks = distAsks(q);
      const person = await window.api.analysisRun(scope, asks.person);
      if (n !== seq.current) return;
      if (!person.ok) return setOut({ dist: null, error: person.error });
      let people: Table | null = null;
      if (asks.people) {
        const r = await window.api.analysisRun(scope, asks.people);
        if (n !== seq.current) return;
        people = r.ok ? r : null;
      }
      setOut({ dist: distOf(person, people), error: null });
    };
    void go();
    // `q` is read through `key` (its text): a new object with the same words must not ask again
  }, [scope, key, state, on]);
  useEffect(
    () => () => {
      seq.current += 1;
    },
    [],
  );
  return out;
}
