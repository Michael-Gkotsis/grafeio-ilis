// The search and filters of the cadre calendars as the screens use them (PE.2, Michael 15/12).
// Purpose: `useCadreFind` reads the route params `cq`, `crank`, `cgrp`, `csex`, keeps the search text deferred for the
//   rows (typing stays quick), and gives `set`, `clear` and the filter that rows are cut with.
// Does NOT: filter by itself (model/cadreFind.ts) or save anything: the filters are only route params.
// Owner layer: renderer/pages/cadre (model). Why: «Πρόγραμμα αδειών» and «Υπηρεσίες › Μήνας» share it.
// Covering test: test/pe2-cal-find.test.ts.
import { useDeferredValue, useMemo } from 'react';
import { fieldsFor } from '../../../../core/people/ownFields';
import { ownFilterGroups, ownFilterHas } from '../../../../core/people/ownFilter';
import { useNav, useStore } from '../../../shared/model';
import { cadreFindOf, type CadreFind } from './cadreFind';

const PARAM = { q: 'cq', rank: 'crank', grp: 'cgrp', sex: 'csex', own: 'cown' } as const;

/**
 * @returns `find` (as typed), `applied` (the search text deferred: cut the rows with this), `set`, `clear`
 */
export function useCadreFind() {
  const nav = useNav();
  const { state } = useStore();
  const read = cadreFindOf(nav.params);
  // a total has only the common own fields: a filter on another one is left out there
  const lost = !!state.joined && !!read.own && !ownFilterHas(state.ownFields, read.own, 'c');
  const find = lost ? { ...read, own: undefined } : read;
  const fields = useMemo(() => fieldsFor(state, 'c'), [state.ownFields]);
  const ownGroups = useMemo(
    () =>
      ownFilterGroups(
        fields,
        state.cadreList.flatMap((c) => (c.active ? ['c:' + c.id] : [])),
      ),
    [fields, state.cadreList],
  );
  const q = useDeferredValue(find.q);
  const applied = useMemo<CadreFind>(() => ({ ...find, q }), [q, find.rank, find.grp, find.sex, find.own]);
  const set = (patch: Partial<CadreFind>) =>
    nav.set(Object.fromEntries(Object.entries(patch).map(([k, v]) => [PARAM[k as keyof CadreFind], v || undefined])));
  return { find, applied, fields, ownGroups, set, clear: () => set({ q: '', rank: '', grp: '', sex: '', own: '' }) };
}

/** What {@link useCadreFind} returns. */
export type CadreFinder = ReturnType<typeof useCadreFind>;
