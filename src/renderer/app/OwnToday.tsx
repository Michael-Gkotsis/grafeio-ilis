// Puts the own jobs on «Σήμερα» of all offices in the scope and the navigation of the own office.
//
// Purpose: `OwnToday` draws `OwnJobs` as own (writable, not «all offices»). A job that leads to a screen other than the
//   pages of the own office goes back to the own office and opens it there.
// Does NOT: give the store or set the guard (app/OwnPageScope.tsx does, for the whole page).
// Owner layer: renderer/app. Why: a page may not import a page, and only the app layer knows the scope pages.
// Covering test: test/higher-office-today.test.ts.
import { useMemo } from 'react';
import { OwnJobs } from '../pages/today';
import { NavCtx, ScopeCtx, useNav, useScope, type Nav, type ScopeValue } from '../shared/model';
import { OWN_PAGES } from './scopeModel';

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
  return (
    <ScopeCtx.Provider value={own}>
      <NavCtx.Provider value={ownNav}>
        <OwnJobs />
      </NavCtx.Provider>
    </ScopeCtx.Provider>
  );
}
