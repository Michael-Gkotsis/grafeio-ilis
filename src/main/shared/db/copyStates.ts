// The loaded states a table of «Αναλύσεις» reads: the own state, one copy, or the copies of every office below.
//
// Purpose: `stateOf` (the state of one scope), `cachedBy` (the small cache: a loaded copy is kept while the file is
//   the same), `keptState` (the same for the offices of «Όλη η Μονάδα»), `copySig`, `AnalysisEnv`, `KEEP_ALL`, `NO_PACK`.
// Does NOT: compute a table (tableRun.ts), write a copy (it is opened through `loadMirror`: temp folder, never written).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: opening a copy is a database read and a migration, so the loaded state stays in memory while the size and time
//   of the copy file stay the same. The target PC has 2 GB RAM and a loaded copy is ~10 MB of heap: only the last few
//   states stay. Up to `KEEP_ALL` offices the states of «Όλη η Μονάδα» stay in their own small map (they never share
//   the 3 places of the other states, so the LRU cannot throw them out while it is in use).
// Covering test: test/analysis-ipc.test.ts, test/tableview-ipc.test.ts.
import fs from 'fs';
import path from 'path';
import type { ChildOffice } from '../../../core/org';
import type { AppState } from '../../../shared/domain';
import type { AnalysisScope } from '../../../shared/ipc/analysis';
import { loadMirror } from './mirror';

/** Where the copies are and which offices have one. */
export interface AnalysisEnv {
  dir: string;
  wasm: string;
  children: ChildOffice[];
  /** «Όλη η Μονάδα»: how a copy is read for this question (tableFields.ts). */
  view?: (id: string, state: AppState) => AppState;
}
/** Up to this many offices with a copy the loaded states stay in memory. */
export const KEEP_ALL = 6;
/** The answer of «Όλη η Μονάδα» while no office has sent anything. */
export const NO_PACK = 'Δεν έχει έρθει ακόμα πακέτο από κανένα γραφείο.';
const states = new Map<string, { sig: string; state: AppState }>();

/** Size and time of the copy of office `id` ('' when there is none). */
export function copySig(dir: string, id: string): string {
  try {
    const st = fs.statSync(path.join(dir, 'orgs', id, 'ilh.db'));
    return st.size + ':' + st.mtimeMs;
  } catch {
    return '';
  }
}

/** The state of a copy kept in the small map: loaded again only when its file changed. */
export async function keptState(env: AnalysisEnv, id: string, sig: string): Promise<AppState | null> {
  const old = states.get(id);
  if (old && old.sig === sig) return old.state;
  states.delete(id);
  const state = await loadMirror(env.dir, env.wasm, id);
  if (state) states.set(id, { sig, state });
  return state;
}

/** The most states kept at once. */
const KEEP = 3;
const kept = new Map<string, { sig: string; token: unknown; state: AppState }>();

/**
 * The state for `key`, loaded by `load` only when `sig` (what the files looked like) or `token` (an object the state
 * was made with, compared by identity) is not the one it was loaded with.
 */
export async function cachedBy(
  key: string,
  sig: string,
  token: unknown,
  load: () => Promise<AppState | null>,
): Promise<AppState | null> {
  const old = kept.get(key);
  if (old && old.sig === sig && old.token === token) {
    kept.delete(key);
    kept.set(key, old);
    return old.state;
  }
  kept.delete(key);
  const state = await load();
  if (!state) return null;
  kept.set(key, { sig, token, state });
  // the oldest goes first: `Map` keeps the order of insertion
  while (kept.size > KEEP) kept.delete(kept.keys().next().value as string);
  return state;
}
/** Forgets every kept state (a test, or a new package). */
export const forgetStates = (): void => {
  kept.clear();
  states.clear();
};

const NO_COPY = 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.';
const ID = /^[\w-]{1,64}$/;

/** The state of `scope`, or the Greek reason there is none. */
export async function stateOf(scope: AnalysisScope, env: AnalysisEnv, own: AppState): Promise<AppState | string> {
  if (scope === 'own') return own;
  if (typeof scope !== 'string' || !ID.test(scope)) return NO_COPY;
  const sig = copySig(env.dir, scope);
  if (!sig) return NO_COPY;
  return (await cachedBy('office:' + scope, sig, null, () => loadMirror(env.dir, env.wasm, scope))) ?? NO_COPY;
}
