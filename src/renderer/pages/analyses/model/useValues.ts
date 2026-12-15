// The values that exist for a list field, for the picker of «+ μόνο…».
//
// Purpose: `useValues(scope, q, field)` asks the worker the question «count by that field» over the same days and gives
//   the values that the rows really have (never a guess of the screen).
// Does NOT: keep an older answer when the field changes, or draw anything.
// Owner layer: renderer/pages/analyses. Why: the groups of a query ARE the values of a field, so the engine is the one
//   source of them (the same order and the same spelling as in the chart).
// Covering test: test/analyses-screen.test.ts.
import { useEffect, useState } from 'react';
import type { Query } from '../../../../core/analytics/types';
import type { AnalysisScope } from '../../../../shared/ipc/analysis';

/** One value of a list field: `value` goes into the filter, `label` is what the user reads. */
export interface FieldValue {
  value: string;
  label: string;
}

/** The values of `field` (null while they load); an empty value («—») is left out. */
export function useValues(
  scope: AnalysisScope,
  q: Query,
  field: string,
): { values: FieldValue[] | null; error: string | null } {
  const [out, setOut] = useState<{ values: FieldValue[] | null; error: string | null }>({ values: null, error: null });
  const { source, range } = q;
  useEffect(() => {
    let live = true;
    setOut({ values: null, error: null });
    const go = async () => {
      const r = await window.api.analysisRun(scope, { source, range, by: [{ field }], measure: { kind: 'count' } });
      if (!live) return;
      setOut(
        r.ok
          ? { values: r.rows.filter((x) => x.key !== '').map((x) => ({ value: x.key, label: x.label })), error: null }
          : { values: null, error: r.error },
      );
    };
    void go();
    return () => {
      live = false;
    };
  }, [scope, source, range, field]);
  return out;
}
