// The search and filters of the «Ημερολόγιο μήνα» as the screen uses them (PE.2, Michael 15/12).
// Purpose: `useCalFind` reads the route params `calq`, `calroom`, `calrank`, `calst`, gives the rows that match (the same
//   row objects, so the grid cache keeps working), the choices and counts for the bar, and the changes of the params.
// Does NOT: write anything to the store or to disk; the filters are only route params (kept while the app is open).
// Owner layer: renderer/pages/people (model). Why: the page file stays small and the rules (calFind.ts) stay pure.
// Covering test: test/pe2-cal-find.test.ts.
import { useDeferredValue, useMemo } from 'react';
import { fieldsFor } from '../../../../core/people/ownFields';
import { ownFilterGroups, ownFilterHas } from '../../../../core/people/ownFilter';
import type { CalModel } from '../../../../core/cadre/monthCal';
import { useEssoSplit } from '../../../features/esso-split';
import { dutyShows } from '../../../shared/lib/dutyShows';
import { useNav, useStore } from '../../../shared/model';
import {
  calFindOf,
  dayFacts,
  filterCalRows,
  rankChoices,
  refDay,
  roomChoices,
  stateCounts,
  stateWords,
  type CalFind,
} from './calFind';

/** Everything the bar and the grid need from the search and the filters. */
export function useCalFind(model: CalModel) {
  const { state, today } = useStore();
  const nav = useNav();
  // PD.2b: «Οργανική / ΕΣΣΟ / Όλοι» cuts the rows DRAWN; menus, swap, ⚠, Excel and print keep `model.rows`
  const E = useEssoSplit();
  const src = useMemo(
    () => (E.split && E.val !== 'all' ? model.rows.filter((r) => E.keep(r.p)) : model.rows),
    [model.rows, E.split, E.val, E.keep],
  );
  const D = dutyShows(state.settings);
  const words = stateWords(D);
  // several offices: a room number means another room in each, so there is no room filter
  const read = calFindOf(nav.params);
  // a total has only the common own fields: a filter on another one is left out there
  const ownAsked = read.own && ownFilterHas(state.ownFields, read.own, 'p') ? read.own : undefined;
  const asked = state.joined ? { ...read, room: '', own: ownAsked } : read;
  // a choice about a closed function is not offered, so it does not filter either
  const find = words.some(([st]) => st === asked.st) ? asked : { ...asked, st: '' as const };
  // why deferred: typing stays quick while 150 rows × 31 days are filtered and drawn after it
  const q = useDeferredValue(find.q);
  const applied = useMemo<CalFind>(() => ({ ...find, q }), [q, find.room, find.rank, find.st, find.own]);
  const fields = useMemo(() => fieldsFor(state, 'p'), [state.ownFields]);
  const ref = refDay(
    model.days.map((x) => x.d),
    today,
  );
  const refDate = model.days[ref]?.d ?? today;
  const hidden = !D.leave || !D.med;
  const facts = useMemo(() => ({ ...dayFacts(state.statuses, refDate), hidden }), [state.statuses, refDate, hidden]);
  const rows = useMemo(() => filterCalRows(src, applied, ref, facts, fields), [src, applied, ref, facts, fields]);
  const counts = useMemo(() => stateCounts(src, applied, ref, facts, fields), [src, applied, ref, facts, fields]);
  const own = useMemo(
    () =>
      ownFilterGroups(
        fields,
        src.map((r) => 'p:' + r.p.id),
      ),
    [fields, src],
  );
  const rooms = useMemo(
    () => (state.joined ? [] : roomChoices(src, state.settings)),
    [src, state.settings, state.joined],
  );
  const ranks = useMemo(() => rankChoices(src), [src]);
  const set = (patch: Partial<CalFind>) =>
    nav.set(Object.fromEntries(Object.entries(patch).map(([k, v]) => ['cal' + k, v || undefined])));
  return { E, D, words, find, rows, counts, rooms, ranks, own, fields, refDate, set, settings: state.settings, clear: () => set({ q: '', room: '', rank: '', st: '', own: '' }) };
}

/** What {@link useCalFind} returns. */
export type CalFinder = ReturnType<typeof useCalFind>;
