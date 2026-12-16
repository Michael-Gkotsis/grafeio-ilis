// The answers of a «Πίνακας ατόμων», asked from the worker ONE at a time, and the table made from them.
//
// Purpose: `usePeopleTable(scope, def, state)` gives `view` (the table from the answers that are there), `error` (the Greek
//   sentence of the engine) and `busy`. After the last press it waits `PEOPLE_WAIT_MS`, then asks each question of
//   `peopleAsks` that has no answer yet through `window.api.analysisRun`; a column that is added asks only its own question.
//   A newer definition makes the older run useless (`seq`), so the newest wins. A change of the data or of the office drops
//   the kept answers.
// Does NOT: build the table (peopleTable.ts), keep anything after the page closes or draw.
// Owner layer: renderer/pages/analyses. Why: every question is a real query on a PC that is 6–10× slower than a development
//   PC: one at a time, never one per press, and the rows already there stay on the screen while the next number comes.
// Covering test: test/analyses-people-screen.test.ts.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { Table } from '../../../../core/analytics/types';
import type { AppState } from '../../../../shared/domain';
import type { AnalysisScope } from '../../../../shared/ipc/analysis';
import { askKey, peopleAsks } from './peopleAsk';
import type { PeopleDef } from './peopleDef';
import { buildPeople, type PeopleView } from './peopleTable';

/** The wait after the last press before the first question. */
export const PEOPLE_WAIT_MS = 250;
/** What `usePeopleTable()` gives. */
export interface PeopleTableState {
  view: PeopleView;
  error: string | null;
  busy: boolean;
}

/** The table of `def`. */
export function usePeopleTable(scope: AnalysisScope, def: PeopleDef, state: AppState): PeopleTableState {
  const kept = useRef(new Map<string, Table>());
  const seen = useRef<{ scope: string; state: AppState } | null>(null);
  const seq = useRef(0);
  const [tick, setTick] = useState(0);
  const [out, setOut] = useState<{ error: string | null; busy: boolean }>({ error: null, busy: true });
  const key = JSON.stringify([scope, peopleAsks(def)]);
  useEffect(() => {
    const n = ++seq.current;
    if (!seen.current || seen.current.scope !== scope || seen.current.state !== state) kept.current.clear();
    seen.current = { scope, state };
    setOut({ error: null, busy: true });
    const go = async () => {
      await new Promise<void>((r) => setTimeout(r, PEOPLE_WAIT_MS));
      for (const q of peopleAsks(def)) {
        if (n !== seq.current) return;
        if (kept.current.has(askKey(q))) continue;
        const r = await window.api.analysisRun(scope, q);
        if (n !== seq.current) return;
        if (!r.ok) return setOut({ error: r.error, busy: false });
        kept.current.set(askKey(q), r);
        setTick((t) => t + 1);
      }
      setOut({ error: null, busy: false });
    };
    void go();
    // `def` is read through `key` (the text of its questions): a new object with the same questions must not ask again
  }, [key, scope, state]);
  useEffect(
    () => () => {
      seq.current += 1;
    },
    [],
  );
  const view = useMemo(
    () => buildPeople(def, (q) => kept.current.get(askKey(q)) ?? null, state),
    // `tick` = a new answer came in; `def` = the order, the bar or the groups changed: the table is made again from the kept ones
    [def, tick, state],
  );
  return { view, ...out };
}
