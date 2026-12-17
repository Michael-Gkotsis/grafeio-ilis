// The IPC handler `orgPool` (L4.2): the pools of the offices below, for the unit's screens.
//
// Purpose: `registerPoolIpc` answers `orgPool` from `poolsLoaded` (the cache of `poolCache.ts`).
// Does NOT: write anything or open a copy itself (the worker does, with the cache files).
// Owner layer: main (architecture), `features/org`.
// Why: its own file so `ipc.ts` stays under the function-size limit.
// Covering test: test/levels-pool-main.test.ts (the pools), test/ipc-contract.test.ts (the channel).
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { poolsLoaded } from './poolCache';

/** Registers `orgPool`. */
export function registerPoolIpc(): void {
  handle('orgPool', async () => {
    try {
      const { pools, at } = await poolsLoaded();
      return { ok: true, pools: [...pools], at };
    } catch (e) {
      return fail('Δεν διαβάστηκαν οι ομάδες των γραφείων: ' + (e instanceof Error ? e.message : String(e)));
    }
  });
}
