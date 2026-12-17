// The store with the men of the offices below laid over its state (L4.3).
//
// Purpose: `PoolStore` re-provides `StoreCtx` with `state = withBelow(store.state, pools)` for the unit's «Υπηρεσίες» screens;
//   `OwnStore` gives the plain store back to the parts of that page that set up the unit's own men.
// Does NOT: change `run`, `undo` or the rest of the store (main takes the overlay away again before a command is saved), and
//   is NOT put around Στρατιώτες, Δύναμη, ΗΚΑΙ, Εξοδούχοι, Σήμερα or «Ημερολόγιο μήνα»: company men are not in the unit's strength.
// Owner layer: renderer/shared/model. Why: the seats hold pids of company men; without their records the screen has no names.
// Covering test: test/levels-pool-screens.test.ts.
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { withBelow } from '../../../core/org';
import { usePool } from './pool';
import { StoreCtx, useStore, type StoreValue } from './store';

/** The store of `store` with the pools over its state; the SAME object when there is no pool. */
export function storeWithPools(store: StoreValue, pools: Parameters<typeof withBelow>[1]): StoreValue {
  if (pools.length === 0) return store;
  return { ...store, state: withBelow(store.state, pools) };
}

/** The store under the nearest `PoolStore` (its plain state); null outside one. */
const PlainCtx = createContext<StoreValue | null>(null);

/** Wraps a screen so it reads the overlay state (only while `on`). */
export function PoolStore({ children, on = true }: { children: ReactNode; on?: boolean }) {
  const store = useStore();
  const { pools } = usePool();
  // `on` false = the plain store (a part of the page that never shows the men of the offices below)
  const value = useMemo(() => (on ? storeWithPools(store, pools) : store), [store, pools, on]);
  return (
    <PlainCtx.Provider value={store}>
      <StoreCtx.Provider value={value}>{children}</StoreCtx.Provider>
    </PlainCtx.Provider>
  );
}

/**
 * Inside a `PoolStore`: the parts that set up the unit's OWN men and rules («Ποιος κάνει τι», «Εξαιρέσεις», Σ.Ι., «Ρύθμιση»,
 * the permanent Λ/Υ – Δ/Υ, the hand counts) read the plain state again: a company man's data belong to his company.
 */
export function OwnStore({ children }: { children: ReactNode }) {
  const plain = useContext(PlainCtx);
  return plain ? <StoreCtx.Provider value={plain}>{children}</StoreCtx.Provider> : <>{children}</>;
}
