// Gives the unit's screens the pools of the offices below (`usePool`).
//
// Purpose: `PoolProvider` reads `orgPool` ONCE after the first paint, and again when a package was taken (`children[*].last.at`)
//   or the day changed, or a service of the unit asks for other own fields. It reads only in the own scope, with offices below on the main desk, or (L4.8) on a desk that is not the
//   main one (main serves the pool file of the main desk, and says `onRemote` when it changes).
// Does NOT: lay the pools over the state (shared/model/PoolStore.tsx) or call the IPC for a company (no children = no call).
// Owner layer: renderer/app. Why: one load for every screen; the same array while nothing changed, so `withBelow` keeps its cache.
// Covering test: test/levels-pool-screens.test.ts.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { hasDesks, isMainDesk, poolsSame, type PoolOffice } from '../../core/org';
import { wantedOwn, wantSig } from '../../core/org/poolOwn';
import { NO_POOLS, PoolCtx, useOrg, useScope, useStore, type PoolValue } from '../shared/model';

/** Waits for the first paint to be done before the IPC call. */
const AFTER_PAINT_MS = 0;

/** Wraps the shell, inside the scope provider. */
export function PoolProvider({ children }: { children: ReactNode }) {
  const { org } = useOrg();
  const { office, all } = useScope();
  const { today, state } = useStore();
  const [got, setGot] = useState<{ pools: readonly PoolOffice[]; at: string }>({ pools: NO_POOLS, at: '' });
  const live = useRef(true);
  const asDesk = !!org && hasDesks(org) && !isMainDesk(org);
  const on = !!org && !office && !all && (asDesk || (org.children.length > 0 && isMainDesk(org)));
  const want = useMemo(() => wantSig(wantedOwn(state)) ?? '', [state.settings, state.ownFields]);
  // a package taken (a newer `last.at`), a new day or another asked field asks again
  const mark = org ? org.children.map((c) => c.last?.at ?? '').join('|') + '@' + today + want : '';
  const reload = useCallback(async () => {
    const r = await window.api?.orgPool?.();
    if (!live.current || !r?.ok) return;
    setGot((prev) => (poolsSame(prev.pools, r.pools) ? { pools: prev.pools, at: r.at } : { pools: r.pools, at: r.at }));
  }, []);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  useEffect(() => {
    if (!on) return;
    const t = setTimeout(reload, AFTER_PAINT_MS);
    return () => clearTimeout(t);
  }, [on, mark, reload]);
  useEffect(() => (on && asDesk ? window.api?.onRemote?.(() => void reload()) : undefined), [on, asDesk, reload]);
  const value = useMemo<PoolValue>(
    () => (on ? { pools: got.pools, at: got.at, reload } : { pools: NO_POOLS, at: '', reload }),
    [on, got, reload],
  );
  return <PoolCtx.Provider value={value}>{children}</PoolCtx.Provider>;
}
