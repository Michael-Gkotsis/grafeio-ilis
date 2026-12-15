// The search and filters of the cadre calendars as the screens use them (PE.2, Michael 15/12).
// Purpose: `useCadreFind` reads the route params `cq`, `crank`, `cgrp`, `csex`, keeps the search text deferred for the
//   rows (typing stays quick), and gives `set`, `clear` and the filter that rows are cut with.
// Does NOT: filter by itself (model/cadreFind.ts) or save anything: the filters are only route params.
// Owner layer: renderer/pages/cadre (model). Why: «Πρόγραμμα αδειών» and «Υπηρεσίες › Μήνας» share it.
// Covering test: test/pe2-cal-find.test.ts.
import { useDeferredValue, useMemo } from 'react';
import { useNav } from '../../../shared/model';
import { cadreFindOf, type CadreFind } from './cadreFind';

const PARAM = { q: 'cq', rank: 'crank', grp: 'cgrp', sex: 'csex' } as const;

/**
 * @returns `find` (as typed), `applied` (the search text deferred: cut the rows with this), `set`, `clear`
 */
export function useCadreFind() {
  const nav = useNav();
  const find = cadreFindOf(nav.params);
  const q = useDeferredValue(find.q);
  const applied = useMemo<CadreFind>(() => ({ ...find, q }), [q, find.rank, find.grp, find.sex]);
  const set = (patch: Partial<CadreFind>) =>
    nav.set(Object.fromEntries(Object.entries(patch).map(([k, v]) => [PARAM[k as keyof CadreFind], v || undefined])));
  return { find, applied, set, clear: () => set({ q: '', rank: '', grp: '', sex: '' }) };
}

/** What {@link useCadreFind} returns. */
export type CadreFinder = ReturnType<typeof useCadreFind>;
