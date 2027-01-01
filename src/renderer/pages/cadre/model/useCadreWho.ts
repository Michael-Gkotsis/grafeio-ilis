// The state of Στελέχη › Υπηρεσίες στελεχών › «Ποιος κάνει τι» (PA.5): the table, the filters (route params) and the commands.
//
// Purpose: `useCadreWho` gives the table for today (computed once per change), the filters (`cwq`, `cwg`, `cwm`), the group
//   choices, and the actions: flip a «Ναι / Όχι» cell, switch «Καμία», toggle a weekday, open a measure.
// Does NOT: hold a rule (core/cadre/whoCadre.ts, model/cadreWho.ts) or draw anything.
// Owner layer: renderer/pages/cadre. Why: one scan of the cadre per change, no hook per row.
// Covering test: test/pa5-who-screen.test.ts.
import { useDeferredValue, useMemo } from 'react';
import { dutyCfgOf } from '../../../../core/cadre/dutyCfg';
import type { ServiceCell } from '../../../../core/cadre/whoCadre';
import { useNav, useStore } from '../../../shared/model';
import type { FindOption } from '../../../shared/ui';
import { daysAfter, flipTo, whoFindOf, whoTable, type WhoFind, type WhoMember } from './cadreWho';

/** Everything the part reads and calls. */
export function useCadreWho() {
  const { state, today, run } = useStore();
  const nav = useNav();
  const find = whoFindOf(nav.params);
  const q = useDeferredValue(find.q);
  const applied = useMemo<WhoFind>(() => ({ ...find, q }), [q, find.grp, find.only]);
  const table = useMemo(
    () => whoTable(state, today, applied),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.cadreList,
      state.cadreDutyOf,
      state.cadreAbs,
      state.cadreNoDuty,
      state.cadreDuties,
      state.settings,
      state.ownFields,
      today,
      applied,
    ],
  );
  const groups: FindOption[] = dutyCfgOf(state.settings).groups.map((g) => ({ value: g.id, label: g.name }));
  const setFind = (patch: Partial<WhoFind>) =>
    nav.set({
      ...('q' in patch ? { cwq: patch.q || undefined } : {}),
      ...('grp' in patch ? { cwg: patch.grp || undefined } : {}),
      ...('only' in patch ? { cwm: patch.only ? '1' : undefined } : {}),
    });
  const flip = (m: WhoMember, svc: string, cell: ServiceCell) => {
    const on = flipTo(cell);
    return on === null ? undefined : run({ t: 'setCadreSkip', cid: m.c.id, svc, on });
  };
  const setNone = (m: WhoMember, on: boolean) => run({ t: 'setMemberMeasure', cid: m.c.id, mid: 'b:none', on });
  const toggleDay = (m: WhoMember, day: number) => {
    const days = daysAfter(m.days, day);
    return run(
      days.length
        ? { t: 'setMemberMeasure', cid: m.c.id, mid: 'b:noDow', on: true, days }
        : { t: 'setMemberMeasure', cid: m.c.id, mid: 'b:noDow', on: false },
    );
  };
  const openMeasure = (mid: string) => nav.set({ cview: 'measures', mid, cpart: undefined });
  return {
    find,
    table,
    groups,
    setFind,
    clear: () => setFind({ q: '', grp: '', only: false }),
    flip,
    setNone,
    toggleDay,
    openMeasure,
  };
}
