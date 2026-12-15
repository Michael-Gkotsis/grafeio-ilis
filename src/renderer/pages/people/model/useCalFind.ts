// The search and filters of the «Ημερολόγιο μήνα» as the screen uses them (PE.2, Michael 15/12).
// Purpose: `useCalFind` reads the route params `calq`, `calroom`, `calrank`, `calst`, gives the rows that match (the same
//   row objects, so the grid cache keeps working), the choices and counts for the bar, and the changes of the params.
// Does NOT: write anything to the store or to disk; the filters are only route params (kept while the app is open).
// Owner layer: renderer/pages/people (model). Why: the page file stays small and the rules (calFind.ts) stay pure.
// Covering test: test/pe2-cal-find.test.ts.
import { useDeferredValue, useMemo } from 'react';
import type { CalModel } from '../../../../core/cadre/monthCal';
import { useNav, useStore } from '../../../shared/model';
import {
  calFindOf,
  dayFacts,
  filterCalRows,
  rankChoices,
  refDay,
  roomChoices,
  stateCounts,
  type CalFind,
} from './calFind';

/** Everything the bar and the grid need from the search and the filters. */
export function useCalFind(model: CalModel) {
  const { state, today } = useStore();
  const nav = useNav();
  const find = calFindOf(nav.params);
  // why deferred: typing stays quick while 150 rows × 31 days are filtered and drawn after it
  const q = useDeferredValue(find.q);
  const applied = useMemo<CalFind>(() => ({ ...find, q }), [q, find.room, find.rank, find.st]);
  const ref = refDay(
    model.days.map((x) => x.d),
    today,
  );
  const refDate = model.days[ref]?.d ?? today;
  const facts = useMemo(() => dayFacts(state.statuses, refDate), [state.statuses, refDate]);
  const rows = useMemo(() => filterCalRows(model.rows, applied, ref, facts), [model.rows, applied, ref, facts]);
  const counts = useMemo(() => stateCounts(model.rows, applied, ref, facts), [model.rows, applied, ref, facts]);
  const rooms = useMemo(() => roomChoices(model.rows, state.settings), [model.rows, state.settings]);
  const ranks = useMemo(() => rankChoices(model.rows), [model.rows]);
  const set = (patch: Partial<CalFind>) =>
    nav.set(Object.fromEntries(Object.entries(patch).map(([k, v]) => ['cal' + k, v || undefined])));
  return { find, rows, counts, rooms, ranks, refDate, set, settings: state.settings, clear: () => set({ q: '', room: '', rank: '', st: '' }) };
}

/** What {@link useCalFind} returns. */
export type CalFinder = ReturnType<typeof useCalFind>;
