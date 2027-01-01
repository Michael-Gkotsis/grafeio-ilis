// The pools of the offices below, kept in memory for the duty commands and papers of a unit (L4.2, Phase 4).
//
// Purpose: `poolsNow` (the last loaded array, the SAME identity until a reload, so `withBelow` can cache), `reloadPools`
//   (asks the worker, one run at a time), `poolDay` (the day of the last load), `needsMoved` (the unit asks its services for
//   other own fields: load again, so the pools carry their values).
// Does NOT: throw, block a screen, write a copy, or answer on a PC that is not the main desk or has no offices below.
// Owner layer: main (architecture), `features/org`. Imports `shared/db/pool` through the worker, `core/org`.
// Why: `runCmd` is synchronous, so it reads an array that is already there; the load comes after the first paint, after a
//   package taken and when the day changes. A company (no children) never loads anything: `poolsNow()` is always `[]`.
//   L4.8: a desk that is not the main one has no copies; it serves the pool file the main desk wrote (`setDeskPools`).
// Covering test: test/levels-pool-main.test.ts.
import path from 'path';
import { today } from '../../../shared/dates';
import { wantedOwn, wantSig } from '../../../core/org/poolOwn';
import { belowTargets, desksOf, hasDesks, isMainDesk, selfDesk, withSlots, type DeskPool, type OrgFile, type PoolOffice } from '../../../core/org';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { poolsOf } from '../../shared/db/pool';
import { off } from '../../shared/worker';
import { push } from './deskApply';
import { cacheDeskPool, readCachedDeskPool } from './deskPoolFile';
import { loadOrg } from './orgDisk';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');
const NONE: readonly PoolOffice[] = [];
let current: readonly PoolOffice[] = NONE;
let loadedDay = '';
let running: Promise<void> | null = null;
let again = false;
/** `wantSig` the last load from the copies used; null when the pools did not come from copies. */
let loadedWant: string | null | undefined = null;

/** The pools loaded last; `[]` before the first load and with no offices below. A desk that is not the main one serves the main desk's pool file. */
export function poolsNow(): readonly PoolOffice[] {
  return current;
}

/** The day (`yyyy-mm-dd`) of the last load; '' when none. */
export const poolDay = (): string => loadedDay;

/** What a desk that is not the main one serves (L4.8): the pools of the main desk's file `pool.gdp`, kept in `deskHeld`. */
let deskHeld: DeskPool | null = null;
let deskRead = false;
const afterLoad: Array<() => void> = [];

/** `cb` runs after every load of the pools (the main desk writes the pool file then). */
export function onPoolsLoaded(cb: () => void): void {
  afterLoad.push(cb);
}

/**
 * A desk takes the pool file of the main desk (L4.8; null = none now). The array keeps its identity while the hash is the same
 * (`withBelow` caches by identity). The newest file wins; it is kept in `data/cache/facts/desk-pool.json.gz`.
 */
export function setDeskPools(p: DeskPool | null): void {
  deskRead = true;
  if (p && deskHeld && deskHeld.sig === p.sig) return;
  if (!p && !deskHeld) return; // still none: no cache write, no screen refresh each round
  deskHeld = p;
  current = p ? p.pools : NONE;
  loadedDay = p ? p.at : '';
  cacheDeskPool(DATA, p);
  push(); // the screens read `orgPool` again
}

function deskRound(org: ReturnType<typeof loadOrg>): void {
  if (!desksOf(org).some((d) => d.id === selfDesk(org))) {
    deskHeld = null;
    current = NONE;
    loadedDay = '';
    return;
  }
  if (!deskRead) {
    deskRead = true;
    deskHeld = readCachedDeskPool(DATA, org.self.id);
    current = deskHeld ? deskHeld.pools : NONE;
    loadedDay = deskHeld ? deskHeld.at : '';
  }
}

async function round(): Promise<void> {
  const org = loadOrg(DATA);
  loadedWant = null;
  if (hasDesks(org) && !isMainDesk(org)) return deskRound(org);
  if (!org.children.length || !isMainDesk(org)) {
    current = NONE;
    loadedDay = '';
    return;
  }
  const day = today();
  const below = belowTargets(withSlots(org)); // L5.6: the offices further below, each with its stable slot
  const want = store.state ? wantedOwn(store.state) : [];
  loadedWant = wantSig(want);
  const pools = await off('orgPool', [DATA, WASM(), org.children, day, org.self.id, below, want], () =>
    poolsOf(DATA, WASM(), org.children, day, org.self.id, below, want),
  );
  current = pools.length ? pools : NONE;
  loadedDay = day;
}

/** Loads the pools again when the services of the unit ask for other own fields than at the last load from the copies. */
export function needsMoved(): void {
  if (loadedWant !== null && wantSig(wantedOwn(store.state)) !== loadedWant) void reloadPools();
}

/** L5.6: did a take change the offices further below (a new tree or a new copy)? Then the pools are loaded again, even when no package of a child was new. */
export const belowChanged = (before: OrgFile, after: OrgFile): boolean => JSON.stringify(before.below) !== JSON.stringify(after.below);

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
    for (const cb of afterLoad) {
      try {
        cb();
      } catch (e) {
        console.error('org: ομάδες γραφείων', e);
      }
    }
  })();
  return running;
}

/** The pools, loading them first when none was loaded yet. */
export async function poolsLoaded(): Promise<{ pools: readonly PoolOffice[]; at: string }> {
  if (running) await running;
  else if (!loadedDay) await reloadPools();
  return { pools: current, at: loadedDay };
}
