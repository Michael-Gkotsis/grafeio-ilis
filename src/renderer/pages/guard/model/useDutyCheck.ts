// State of the «Έλεγχος υπηρεσιών» tab: search, list or grid, the sort, the columns and the rows.
// Purpose: `useDutyCheck`, the hooks of `DutyCheck` in the order the tab always called them.
// Does NOT: draw anything (ui/DutyCheck.tsx) or hold the pure rules (model/checkView.ts).
// Owner layer: renderer/pages/guard. Why: moved verbatim from screens/guard.ts (Phase 6); hook order is unchanged:
//   store, search, deferred search, holiday switch, view, columns, grid, sort, rows. The column options (main #426)
//   are no hook: they live in the settings.
// Covering test: test/screens-main.test.ts, test/guard-page-view.test.ts.
import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { dutyStats, seatPeople } from '../../../../shared/rules';
import { searchPeople } from '../../../entities/person';
import { goneWithDuty } from '../../../../core/people/personDelete';
import { checkSheet } from '../../../shared/lib/sheets/check';
import { useNav, useStore } from '../../../shared/model';
import { checkColsOf } from '../../../../core/duty/checkCols';
import { cadreTotals, checkKinds, checkRows, colsPatch, idleDays, type CheckSort } from './checkView';
import { limitDay, limitInfo } from './limit';
import type { DutyMonth } from './useDutyMonth';

/**
 * Everything the tab reads and calls.
 * @param m the month state of the screen (shared with the bar of the posts)
 * @returns the month (`ym`, `setYm`, `allM`, `setAllM`), the search (`q`, `setQ`, `dq`), the switches (`hol`, `view`
 *   and setters), the sort (`sk`, `setSk`), `kinds` (columns), `grid` (sheet model, only in grid view) and `rows`
 */
export function useDutyCheck(m: DutyMonth) {
  const { state, today } = useStore();
  const [q, setQ] = useState('');
  const dq = useDeferredValue(q);
  const [hol, setHol] = useState(false);
  const [view, setView] = useState('list');
  // Ctrl+K and the links open a view once (route parameter `gview`)
  const nav = useNav();
  useEffect(() => {
    if (!nav.params.gview) return;
    setView(String(nav.params.gview));
    nav.set({ gview: undefined });
  }, [nav.params.gview]); // eslint-disable-line react-hooks/exhaustive-deps
  // Days without duty: from his last duty of any month (not only the month on screen).
  const allSt = dutyStats(state);
  const { ym, setYm, allM, setAllM, st } = m;
  const kinds = useMemo(() => checkKinds(state, st), [state.settings, st]);
  // The grid reads duties, people, statuses (reason of absence, main #426) and settings: it is not rebuilt for other
  // changes (e.g. outs).
  const grid = useMemo(
    () =>
      view === 'grid'
        ? checkSheet(state, ym, dq.trim() ? new Set(searchPeople(state.people, dq, state.settings, state.ownFields).map((p) => p.id)) : undefined)
        : null,
    // also the cadre schedule and «Μετρά για 1» (main #414: the grid shows both)
    [view, state.guards, state.dutyLog, state.people, state.statuses, state.cadreList, state.cadreDuties, state.dutyOnce, state.gone,
      state.settings, state.ownFields, ym, dq],
  );
  // Click on a column header sorts by it (click again: reversed).
  const [sk, setSk] = useState<CheckSort | null>(null);
  const rows = useMemo(
    () =>
      checkRows(
        searchPeople([...seatPeople(state), ...goneWithDuty(state, (pid) => !!st.get(pid)?.total)], dq, state.settings, state.ownFields),
        st,
        (pid) => idleDays(allSt, pid, today),
        hol,
        sk,
        (p) => limitInfo(state, limitDay(today, ym, allM), p),
        cadreTotals(state, ym, allM),
      ),
    [
      dq,
      st,
      hol,
      state.people,
      state.gone,
      state.cadreList,
      state.ownFields,
      state.rules,
      state.cadreDuties,
      state.cadreDutyOf,
      state.dutyOnce,
      state.settings,
      sk,
      allSt,
      today,
      ym,
      allM,
    ],
  );
  const colOpts = useCheckCols();
  return { state, q, setQ, dq, hol, setHol, view, setView, ym, setYm, allM, setAllM, kinds, grid, sk, setSk, rows, ...colOpts };
}

/** The duty columns (list, grid, Excel): kept in the settings (checkCols, main #426); what is not chosen stays. */
function useCheckCols() {
  const { state, run } = useStore();
  const cols = checkColsOf(state.settings);
  const setCols = (v: { onlyUsed?: boolean; forms?: string }) =>
    run({ t: 'setSettings', settings: { checkCols: colsPatch(cols, v) }, text: 'στήλες υπηρεσιών στον έλεγχο' }, false);
  return { cols, setCols };
}

/** What {@link useDutyCheck} returns. */
export type DutyCheckModel = ReturnType<typeof useDutyCheck>;
