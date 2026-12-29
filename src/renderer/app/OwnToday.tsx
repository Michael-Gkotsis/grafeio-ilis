// Puts the own jobs on «Σήμερα» of all offices in the scope and the navigation of the own office.
//
// Purpose: `OwnToday` draws `OwnJobs` as own (writable, not «all offices»). A job that leads to a screen other than the
//   pages of the own office goes back to the own office and opens it there.
//   It also gives the jobs the line of what ends today in ALL offices (from the joined state of the total, not from the
//   own store).
// Does NOT: give the store or set the guard (app/OwnPageScope.tsx does, for the whole page).
// Owner layer: renderer/app. Why: a page may not import a page, and only the app layer knows the scope pages.
// Covering test: test/higher-office-today.test.ts.
import { useMemo } from 'react';
import { joinedEnds } from '../../core/ends/officeEnds';
import { OwnJobs, totalEndsTask } from '../pages/today';
import { openEnds } from '../shared/lib/openSide';
import { NavCtx, ScopeCtx, useNav, useScope, useStore, type Nav, type ScopeValue } from '../shared/model';
import { OWN_PAGES } from './scopeModel';
import { scopedState } from './scopeStore';

/** The job «Λήγουν σήμερα» of the total, as «Λήξεις» of the total counts it. */
function useTotalEnds() {
  const { allState } = useScope();
  const { state, today } = useStore();
  const nav = useNav();
  const rows = useMemo(() => {
    if (!allState?.joined) return [];
    const total = scopedState(allState, state.settings);
    return openEnds(total, joinedEnds(total, today, 0));
  }, [allState, state.settings, today]);
  return useMemo(() => totalEndsTask(rows, state.settings, () => nav.go('ends')), [rows, state.settings, nav]);
}

export function OwnToday() {
  const scope = useScope();
  const nav = useNav();
  const own = useMemo<ScopeValue>(() => ({ ...scope, all: null, root: undefined }), [scope]);
  const ownNav = useMemo<Nav>(
    () => ({
      ...nav,
      go: (view, params) => {
        if (view === 'home' || OWN_PAGES.includes(view)) nav.go(view, params);
        else scope.setScope(null, { view, params });
      },
    }),
    [nav, scope],
  );
  const extra = useTotalEnds();
  return (
    <ScopeCtx.Provider value={own}>
      <NavCtx.Provider value={ownNav}>
        <OwnJobs extra={extra} />
      </NavCtx.Provider>
    </ScopeCtx.Provider>
  );
}
