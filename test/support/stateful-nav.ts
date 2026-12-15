// A Nav for screen tests whose route params really change (`nav.set` merges them, an `undefined` value removes the key).
// Purpose: `StatefulNav` wraps a screen with a `NavCtx` that keeps `params` in React state.
// Does NOT: move between screens (`go` only records nothing) or open cards.
// Owner layer: test support. Why: «Αναλύσεις» keeps its period and open measure in route params (`anaSpan`, `anaM`).
// Covering test: test/analyses-home-screen.test.ts.
import { createElement, useState, type ReactNode } from 'react';
import { NavCtx, type Nav } from '../../src/renderer/shared/model';

/** The provider; `start` = the params at the first render. */
export function StatefulNav({ start, children }: { start?: Record<string, unknown>; children?: ReactNode }) {
  const [params, setParams] = useState<Record<string, unknown>>(start ?? {});
  const nav: Nav = {
    view: 'analyses',
    params,
    go: () => undefined,
    set: (p) =>
      setParams((old) => Object.fromEntries(Object.entries({ ...old, ...p }).filter(([, v]) => v !== undefined))),
    declare: () => undefined,
    note: () => undefined,
    openPerson: () => undefined,
    openCadre: () => undefined,
    guard: (go) => go(),
    setDirty: () => undefined,
  };
  return createElement(NavCtx.Provider, { value: nav }, children);
}
