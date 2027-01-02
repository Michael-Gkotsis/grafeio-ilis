// State of the cadre views of «Δύναμη» (PA.3): the cadre of the day, the filtered members and the two things made AFTER
// the first paint (the 30-day numbers and the check against the full ΗΚΑΙ count).
// Purpose: `useCadreStrength` for `CadreView` and `AllView`; `whoOf` reads the route param `svWho`.
// Does NOT: count (model/cadreStrength.ts does), write anything or run in the default «Στρατιώτες» view (the screen only
//   mounts the views that call it).
// Owner layer: renderer/pages/strength. Why: `hkaiCounts` is a full ΗΚΑΙ count (bench: about 20 ms with 180 men) and the 30
//   days are 30 cadre counts; on an Atom neither may delay the first paint (same reason as shared/model/useHkaiGap.ts).
// Covering test: test/pa3-cadre-strength.test.ts, test/screens-strength-who.test.ts.
import { useEffect, useMemo, useState } from 'react';
import { hkaiCounts } from '../../../../core/duty/hkaiCount';
import { withRanksOn } from '../../../../core/people/rankNext';
import type { ISODate } from '../../../../shared/dates';
import type { AppState } from '../../../../shared/domain';
import {
  cadreDay,
  cadreSeries,
  filterMembers,
  sameAsHkai,
  type CadreDay,
  type CadreFind,
  type CadreMember,
  type CadreSeries,
} from './cadreStrength';
import { plainCadre } from './plain';

/** The three views of the page: the value of the route param `svWho` (missing = soldiers, as the page always was). */
export type StrengthWho = 'soldiers' | 'cadre' | 'all';

/** The view named by the route param; anything unknown is the soldiers. */
export const whoOf = (param: string | undefined): StrengthWho =>
  param === 'cadre' || param === 'all' ? param : 'soldiers';

/** What the full ΗΚΑΙ count of the day says: its total and whether the cadre numbers of the screen are the same. */
export interface HkaiVerdict {
  total: number;
  same: boolean;
}

/** Runs `make` one moment after the screen is drawn, again when `deps` change; null until then. */
function useAfterPaint<T>(make: () => T, deps: unknown[]): T | null {
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    const t = setTimeout(() => setValue(make()), 0);
    return () => clearTimeout(t);
  }, deps);
  return value;
}

/** What `useCadreStrength` gives the views. */
export interface CadreStrength {
  day: CadreDay;
  /** The members that pass the filters (the whole list when none is set). */
  shown: CadreMember[];
  series: CadreSeries | null;
  hkai: HkaiVerdict | null;
}

/**
 * @param withSeries false for «Όλοι», which has no chart (the 30 days are not made)
 * @returns the day, the filtered members, the 30-day series and the ΗΚΑΙ verdict (the last two are null at first)
 */
export function useCadreStrength(state: AppState, date: ISODate, find: CadreFind, withSeries: boolean): CadreStrength {
  // a planned rank that has started by the day, as on the ΗΚΑΙ of that day
  const view = useMemo(() => withRanksOn(state, date), [state, date]);
  const day = useMemo(() => plainCadre(view, cadreDay(view, date)), [view, date]);
  const shown = useMemo(
    () => filterMembers(day.members, find, state.ownFields),
    [day, find.q, find.cat, find.sex, state.ownFields],
  );
  const series = useAfterPaint(() => (withSeries ? cadreSeries(state, date) : null), [state, date, withSeries]);
  const hkai = useAfterPaint(() => {
    const h = hkaiCounts(view, date);
    return { total: h.total, same: sameAsHkai(day, h, view.settings.lists) };
  }, [view, date, day]);
  return { day, shown, series, hkai };
}
