// The pool file of the desk exchange `<officeId> pool.gdp` and the desk cache of it (L4.8, Phase 4).
//
// Purpose: `poolFileName`, `writeDeskPoolFile` (main desk: write only on change, remove with no pools), `readDeskPoolFile`
//   (a desk: the file of its office), `cacheDeskPool` / `readCachedDeskPool` (`data/cache/facts/desk-pool.json.gz`).
// Does NOT: decide who writes or reads (deskRound.ts, deskSync.ts), cut the pools (shared/db/pool.ts) or hold a journal row.
// Owner layer: main (architecture), `features/org`. Plain `fs` on a folder, so a test uses a temp one.
// Why: the shape and the hash are pure (core/org/deskPool.ts). The last written hash is kept in memory per folder, so a round
//   with the same pools writes nothing; a missing file is written again. The cache is only a cache: a failure is only logged.
// Covering test: test/levels-desk-pool.test.ts.
import fs from 'fs';
import path from 'path';
import { gunzipSync, gzipSync } from 'zlib';
import {
  DESK_POOL_EXT,
  deskPoolJson,
  deskPoolSig,
  poolWindow,
  readDeskPool,
  type DeskPool,
  type PoolOffice,
} from '../../../core/org';
import { writeDurable } from '../../files';
import { fileSafe } from './names';

/** `<officeId> pool.gdp`. */
export const poolFileName = (office: string): string => fileSafe(`${office} pool${DESK_POOL_EXT}`);

const written = new Map<string, string>();

/**
 * The main desk's side: writes the pools into `dir` when they changed since the last write (or the file is gone), removes the
 * file when there are no pools. Never throws.
 * @returns what was done: 'wrote', 'same' or 'removed'.
 */
export function writeDeskPoolFile(
  dir: string,
  office: string,
  pools: readonly PoolOffice[],
  day: string,
): 'wrote' | 'same' | 'removed' {
  const file = path.join(dir, poolFileName(office));
  try {
    if (!day) return 'same'; // not loaded yet: the file of the last run stays
    if (!pools.length) {
      written.delete(file);
      if (!fs.existsSync(file)) return 'same';
      fs.rmSync(file, { force: true });
      return 'removed';
    }
    const sig = deskPoolSig(pools);
    if (written.get(file) === sig && fs.existsSync(file)) return 'same';
    const { from, to } = poolWindow(day);
    fs.mkdirSync(dir, { recursive: true });
    writeDurable(file, gzipSync(JSON.stringify(deskPoolJson(office, pools, { at: day, from, to }))));
    written.set(file, sig);
    return 'wrote';
  } catch (e) {
    console.error('org: αρχείο ομάδων', e);
    return 'same';
  }
}

/** The pool file of `office` in `dir`, or null (none, junk, another office). Never throws. */
export function readDeskPoolFile(dir: string, office: string): DeskPool | null {
  try {
    return readDeskPool(
      JSON.parse(gunzipSync(fs.readFileSync(path.join(dir, poolFileName(office)))).toString('utf8')),
      office,
    );
  } catch {
    return null;
  }
}

const cachePath = (dataDir: string): string => path.join(dataDir, 'cache', 'facts', 'desk-pool.json.gz');

/** Keeps `p` (or removes the cache for null) in `data/cache/facts`. A failure is only logged. */
export function cacheDeskPool(dataDir: string, p: DeskPool | null): void {
  const file = cachePath(dataDir);
  try {
    if (!p) {
      fs.rmSync(file, { force: true });
      return;
    }
    fs.mkdirSync(path.dirname(file), { recursive: true });
    writeDurable(file, gzipSync(JSON.stringify(p)));
  } catch (e) {
    console.error('org: αντίγραφο ομάδων γραφείου', e);
  }
}

/** The cached pool file of this desk for `office`, or null. Never throws. */
export function readCachedDeskPool(dataDir: string, office: string): DeskPool | null {
  try {
    return readDeskPool(JSON.parse(gunzipSync(fs.readFileSync(cachePath(dataDir))).toString('utf8')), office);
  } catch {
    return null;
  }
}
