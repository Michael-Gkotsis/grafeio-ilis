// The state of the page «Λήξεις»: the rows (computed once per change of the state), the three filters and the open window.
//
// Purpose: `useEnds` gives the rows of the chosen people, kind and range, the chips with their counts, and the actions of a row
//   (the reminder, the days of warning).
// Does NOT: draw anything or hold the rules (core/ends/ends.ts, model/view.ts).
// Owner layer: renderer/pages/ends. Why: PE.1 (Michael 15/12): ONE scan of the state per change, no hook per row.
// Covering test: test/pe1-ends-screen.test.ts.
import { useMemo, useState } from 'react';
import { endsOf, endsWithin } from '../../../../core/ends/ends';
import { joinedEnds } from '../../../../core/ends/officeEnds';
import type { EndRow } from '../../../../core/ends/types';
import { TAP_LEAVE } from '../../../../core/people/ranks';
import { declareParamsOf } from '../../../features/fix-status';
import { sidesOf } from '../../../shared/lib/functions';
import { openEnds } from '../../../shared/lib/openSide';
import { useNav, useStore } from '../../../shared/model';
import { kindChips, kindRows, rowAction, scopeRows, type EndKindFilter, type EndScope } from './view';

/** The two ranges of the page. */
export type EndRange = 7 | 30;
/** The window that is open: the days of warning, or the reminder of a row. */
export type EndAsk = { t: 'days' } | { t: 'remind'; row: EndRow } | { t: 'return'; pid: number; id: string } | null;

/** Everything the page reads and calls. */
export function useEnds() {
  const { state, today } = useStore();
  const nav = useNav();
  const [scope, setScope] = useState<EndScope>('all');
  const [kind, setKind] = useState<EndKindFilter>('all');
  const [range, setRange] = useState<EndRange>(7);
  const [ask, setAsk] = useState<EndAsk>(null);
  const sides = sidesOf(state.settings);
  // one scan of the records; a change of the state is the only reason to scan again
  const all = useMemo(
    () => openEnds(state, state.joined ? joinedEnds(state, today, 30) : endsOf(state, today, 30)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      state.statuses,
      state.people,
      state.cadreList,
      state.cadreAbs,
      state.cadreDutyOf,
      // the απαλλαγές: what the duties gave and what was taken
      state.cadreDuties,
      state.cadreGrants,
      state.guards,
      state.dutyLog,
      state.settings,
      state.joined,
      today,
    ],
  );
  // with one side closed there is no choice: the rows are already those of the open side
  const scoped = useMemo(() => scopeRows(all, sides === 'all' ? scope : 'all'), [all, scope, sides]);
  const inRange = useMemo(() => endsWithin(scoped, range), [scoped, range]);
  const chips = useMemo(() => kindChips(inRange), [inRange]);
  const rows = useMemo(() => kindRows(inRange, kind), [inRange, kind]);
  const pickScope = (s: EndScope) => {
    setScope(s);
    setKind('all');
  };
  const open = (row: EndRow) => {
    const a = rowAction(row);
    if (a.t === 'person') nav.openPerson(a.id);
    else if (a.t === 'cadre') nav.openCadre(a.id, undefined, a.tab);
    else if (a.t === 'declare') nav.declare({ pids: [a.pid], type: 'LEAVE', kind: TAP_LEAVE.name, cat: 'abs' });
    else if (a.t === 'go') nav.go(a.view, a.params);
    else if (a.t === 'return') setAsk({ t: 'return', pid: a.pid, id: a.id });
    else {
      const st = state.statuses.find((s) => s.id === a.id);
      if (st) nav.declare(declareParamsOf(st, true));
    }
  };
  const card = (row: EndRow) => {
    const w = row.who[0];
    if (!w) return;
    if (w.cadre) nav.openCadre(String(w.id));
    else nav.openPerson(Number(w.id));
  };
  return {
    state,
    today,
    /** Rows of the own office for the office buttons (its own screen only). */
    all,
    sides,
    scope,
    setScope: pickScope,
    kind: chips.some((c) => c.id === kind) ? kind : 'all',
    setKind,
    range,
    setRange,
    ask,
    setAsk,
    chips,
    rows,
    counts: { 7: endsWithin(scoped, 7).length, 30: endsWithin(scoped, 30).length },
    open,
    card,
  };
}
