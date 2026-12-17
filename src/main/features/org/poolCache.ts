// The pools of the offices below, kept in memory for the duty commands and papers of a unit (L4.2, Phase 4).
//
// Purpose: `poolsNow` (the last loaded array, the SAME identity until a reload, so `withBelow` can cache), `reloadPools`
//   (asks the worker, one run at a time), `poolDay` (the day of the last load).
// Does NOT: throw, block a screen, write a copy, or answer on a PC that is not the main desk or has no offices below.
// Owner layer: main (architecture), `features/org`. Imports `shared/db/pool` through the worker, `core/org`.
// Why: `runCmd` is synchronous, so it reads an array that is already there; the load comes after the first paint, after a
//   package taken and when the day changes. A company (no children) never loads anything: `poolsNow()` is always `[]`.
// Covering test: test/levels-pool-main.test.ts.
import path from 'path';
import { today } from '../../../shared/dates';
import { isMainDesk, type PoolOffice } from '../../../core/org';
import { DATA } from '../../app/paths';
import { poolsOf } from '../../shared/db/pool';
import { off } from '../../shared/worker';
import { loadOrg } from './orgDisk';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');
const NONE: readonly PoolOffice[] = [];
let current: readonly PoolOffice[] = NONE;
let loadedDay = '';
let running: Promise<void> | null = null;
let again = false;

/** The pools loaded last; `[]` before the first load, with no offices below and on a desk that is not the main one. */
export function poolsNow(): readonly PoolOffice[] {
  return current;
}

/** The day (`yyyy-mm-dd`) of the last load; '' when none. */
export const poolDay = (): string => loadedDay;

async function round(): Promise<void> {
  const org = loadOrg(DATA);
  if (!org.children.length || !isMainDesk(org)) {
    current = NONE;
    loadedDay = '';
    return;
  }
  const day = today();
  const pools = await off('orgPool', [DATA, WASM(), org.children, day, org.self.id], () =>
    poolsOf(DATA, WASM(), org.children, day, org.self.id),
  );
  current = pools.length ? pools : NONE;
  loadedDay = day;
}

/** Loads the pools again. One run at a time (a call during a run asks for one more). Never throws. */
export function reloadPools(): Promise<void> {
  if (running) {
    again = true;
    return running;
  }
  running = (async () => {
    try {
      do {
        again = false;
        await round();
      } while (again);
    } catch (e) {
      console.error('org: ομάδες γραφείων', e);
    } finally {
      running = null;
    }
  })();
  return running;
}

/** The pools, loading them first when none was loaded yet. */
export async function poolsLoaded(): Promise<{ pools: readonly PoolOffice[]; at: string }> {
  if (!loadedDay) await reloadPools();
  return { pools: current, at: loadedDay };
}
