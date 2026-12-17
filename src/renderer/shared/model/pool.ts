// The pools of the offices below, for the unit's «Υπηρεσίες» screens (L4.3).
//
// Purpose: `PoolCtx` and `usePool()` = `{ pools, at, reload }`; `pools` is `[]` for a company, for a unit with no offices
//   below, in a child scope and before the first load.
// Does NOT: load the pools (app/PoolProvider.tsx does) or lay them over the state (PoolStore.tsx does).
// Owner layer: renderer/shared/model. Why: without a provider (tests, a screen on its own) the context says «no pools», so
//   every screen is drawn as before the levels.
// Covering test: test/levels-pool-screens.test.ts.
import { createContext, useContext } from 'react';
import type { PoolOffice } from '../../../core/org';

/** What `usePool()` gives. */
export interface PoolValue {
  /** The pools of the offices below. The SAME array while nothing changed, so `withBelow` keeps its cache. */
  pools: readonly PoolOffice[];
  /** The day the pools were cut for ('' before the load). */
  at: string;
  /** Reads the pools again. */
  reload: () => Promise<void>;
}

/** The empty value: one array for ever, so `usePool().pools` has a stable identity with no provider. */
export const NO_POOLS: readonly PoolOffice[] = [];

export const PoolCtx = createContext<PoolValue>({ pools: NO_POOLS, at: '', reload: async () => {} });

/** The pools of the nearest provider. */
export const usePool = (): PoolValue => useContext(PoolCtx);
