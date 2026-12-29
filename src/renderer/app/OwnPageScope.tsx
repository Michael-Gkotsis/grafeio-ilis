// The pages of the own office under a chosen office or total: own store, own ambient, guard off.
//
// Purpose: `OwnPageScope` takes the CHOSEN scope (ScopeProvider) and the screen of the route and gives everything below
//   the EFFECTIVE scope (`pageScope`, scopeModel.ts): on a page of the own office `useStore` is the own, writable store and
//   `useScope` says own; «Σήμερα» of all offices is the same plus `total`, the chosen scope for the switch and the table.
//   It also sets the guard of the bridge per page; `ready` is false until the guard fits the page.
// Does NOT: load a copy or change the chosen scope (ScopeProvider.tsx), or draw anything.
// Owner layer: renderer/app. Why: the person goes to «Ανταλλαγή» or «Έντυπα» without leaving the office they look at.
//   The providers are always there, so moving between pages never remounts the shell.
// Guard order: `GuardSwitch` is the first child, so its effect runs before the effects of everything after it, and after
//   the cleanups of the page that goes. Fail closed: with a copy chosen the guard stays on until a page of the own office.
// Covering test: test/higher-office-start.test.ts.
import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { applyAmbient } from '../../core/ambient';
import { ScopeCtx, StoreCtx, useScope, useStore, type ScopeRoute, type ScopeValue } from '../shared/model';
import { pageScope, shownScope } from './scopeModel';
import type { ScreenId } from './screenId';

/** Turns the guard of the bridge on or off for the page, then says so. */
function GuardSwitch({ on, epoch, onSet }: { on: boolean; epoch?: object; onSet: (on: boolean) => void }) {
  useEffect(() => {
    window.api.guard?.(on);
    onSet(on);
  }, [on, epoch]);
  return null;
}

/** What the children are told. */
export interface OwnPage {
  /** False while the guard does not fit the page yet: the screen must not draw. */
  ready: boolean;
  /** «Σήμερα» of all offices: the chosen scope, for the switch and the table. Else null. */
  total: ScopeValue | null;
}

export interface OwnPageScopeProps {
  view: ScreenId;
  /** Opens «Σήμερα»: the switch was asked for the office already chosen. */
  goHome: () => void;
  children: (page: OwnPage) => ReactNode;
}

export function OwnPageScope({ view, goHome, children }: OwnPageScopeProps) {
  const chosen = useScope();
  const shown = useStore();
  // without an own store there is nothing to give: the chosen scope stays
  const page = chosen.own ? pageScope(view, chosen) : 'chosen';
  const copy = !!chosen.office || !!chosen.all;
  const want = copy && page === 'chosen';
  // ScopeProvider leaves the guard on with a copy, so a copy screen needs no wait at the start
  const [guarded, setGuarded] = useState(copy);
  const ready = !copy || guarded === want;
  const store = page === 'chosen' ? shown : chosen.own!;
  // picking the office that is already chosen, from a page of the own office, keeps the copy and goes to its «Σήμερα»
  const pick = useCallback(
    (id: string | null, route?: ScopeRoute) => {
      if (id !== null && id === shownScope(chosen.office, !!chosen.all, chosen.root)) goHome();
      else chosen.setScope(id, route);
    },
    [chosen, goHome],
  );
  const value = useMemo<ScopeValue>(
    () =>
      page === 'chosen'
        ? chosen
        : {
            ...chosen,
            office: null,
            all: null,
            root: undefined,
            below: undefined,
            own: null,
            views: undefined,
            setScope: pick,
          },
    [chosen, page, pick],
  );
  const total = useMemo(() => (page === 'total' ? { ...chosen, setScope: pick } : null), [chosen, page, pick]);
  // orders sent and views saved in the copy are read into the own store once the guard is off
  useEffect(() => {
    if (copy && !want && ready) void chosen.settle?.();
  }, [copy, want, ready]);
  // back on a screen of the copy: the total is read again if the own office changed meanwhile
  useEffect(() => {
    if (want && ready) chosen.back?.();
  }, [want, ready]);
  if (page !== 'chosen') applyAmbient(store.state, ['namesakes', 'unit']);
  return (
    <ScopeCtx.Provider value={value}>
      <StoreCtx.Provider value={store}>
        {copy && <GuardSwitch on={want} epoch={chosen.epoch} onSet={setGuarded} />}
        {children({ ready, total })}
      </StoreCtx.Provider>
    </ScopeCtx.Provider>
  );
}
