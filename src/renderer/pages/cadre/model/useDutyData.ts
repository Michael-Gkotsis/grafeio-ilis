// The data of the «Υπηρεσίες στελεχών» view: the month, the mode, the rows of members and the check of the month.
// Purpose: `useDutyData` reads the nav params (`cmonth`, `cdm`, `cdg`) and computes the month index, the sections, the check
//   and the group filters from the state.
// Does NOT: draw anything or write anything (model/useDutyWrite.tsx does).
// Owner layer: renderer/pages/cadre. Why: ported from main (screens/cadreDuty.ts, #344, 17/11).
// Covering test: test/cadre-duty-screens.test.ts.
import { useMemo } from 'react';
import { dutyCfgOf, dutySections, monthCheck } from '../../../../shared/cadreDuty';
import { monthIndex, planFilters } from '../../../../shared/cadrePlan';
import { useNav, useStore } from '../../../shared/model';

/** The state that changes what the duty view shows. */
export function useDutyDeps(): unknown[] {
  const { state } = useStore();
  return [
    state.cadreList,
    state.cadreDuties,
    state.cadreDutyOf,
    state.cadreAbs,
    state.cadreNoDuty,
    state.guards,
    state.dutyLog,
    state.baseline,
    state.settings,
  ];
}

/**
 * @returns `ym` (the shown month), `mode` ('person' or 'svc'), `gf` (the group filter: 'all' or 'g:' + id), `index`, `secs`
 *   (the rows by section), `check`, `filters` (the group chips), `visibleSecs`, `total` (members in all sections), `cfg`
 */
export function useDutyData() {
  const { state, today } = useStore();
  const nav = useNav();
  const cfg = dutyCfgOf(state.settings);
  const ym: string = /^\d{4}-\d{2}$/.test(nav.params.cmonth || '') ? nav.params.cmonth : today.slice(0, 7);
  const mode: 'person' | 'svc' = nav.params.cdm === 'svc' ? 'svc' : 'person';
  const gf: string = nav.params.cdg || 'all';
  const index = useMemo(() => monthIndex(state, ym), [state.cadreAbs, state.cadreNoDuty, state.settings, ym]);
  const dep = useDutyDeps();
  const secs = useMemo(() => dutySections(state, ym), [...dep, ym]);
  const check = useMemo(() => monthCheck(state, ym), [...dep, ym]);
  const filters = useMemo(() => planFilters(state.settings).filter((f) => f.id.startsWith('g:')), [state.settings]);
  const visibleSecs = useMemo(() => secs.filter((x) => gf === 'all' || x.id === gf.slice(2)), [secs, gf]);
  const total = secs.reduce((a, x) => a + x.people.length, 0);
  return { ym, mode, gf, index, secs, check, filters, visibleSecs, total, cfg, dep };
}
