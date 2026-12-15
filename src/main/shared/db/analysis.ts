// The data a question of «Αναλύσεις» reads, and the run of the question: the own state, a copy, or the joined copies.
//
// Purpose: `runAnalysis(scope, env, own, query)` (the job `runQuery` of the worker, and its local twin in main),
//   `cachedBy` (the small cache: a loaded copy is kept while the file is the same).
// Does NOT: write a copy (it is opened through `loadMirror`: temp folder, never written), draw anything, or decide
//   what a question means (core/analytics `runQuery`).
// Owner layer: main (architecture), `shared/db`. No Electron.
// Why: opening a copy is a database read and a migration; the user changes the sentence many times in a minute, so
//   the loaded state stays in memory while the size and time of the copy file (and of the other copies for «Όλη η
//   Μονάδα») stay the same. Only the last few states stay (2 GB RAM).
// Covering test: test/analysis-ipc.test.ts.
import fs from 'fs';
import path from 'path';
import { runQuery } from '../../../core/analytics/query';
import type { Query, Result } from '../../../core/analytics/types';
import type { ChildOffice } from '../../../core/org';
import type { AppState } from '../../../shared/domain';
import type { AnalysisScope } from '../../../shared/ipc/analysis';
import { loadMirror, mergedOf } from './mirror';

/** Where the copies are and which offices have one. */
export interface AnalysisEnv {
  dir: string;
  wasm: string;
  children: ChildOffice[];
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
export const forgetStates = (): void => kept.clear();

/** Size and time of the copy of office `id` ('' when there is none). */
function copySig(dir: string, id: string): string {
  try {
    const st = fs.statSync(path.join(dir, 'orgs', id, 'ilh.db'));
    return st.size + ':' + st.mtimeMs;
  } catch {
    return '';
  }
}
const NO_COPY = 'Δεν υπάρχει αντίγραφο αυτού του γραφείου.';
const ID = /^[\w-]{1,64}$/;

/** The state of `scope`, or the Greek reason there is none. */
async function stateOf(scope: AnalysisScope, env: AnalysisEnv, own: AppState): Promise<AppState | string> {
  if (scope === 'own') return own;
  if (scope === 'ALL') {
    const withCopy = env.children.filter((c) => copySig(env.dir, c.id));
    if (!withCopy.length) return 'Δεν έχει έρθει ακόμα πακέτο από κανένα γραφείο.';
    const sig = withCopy.map((c) => c.id + '=' + copySig(env.dir, c.id)).join(';');
    // the settings are part of the joined state, so a change of the own settings makes it again
    const s = await cachedBy('ALL', sig, own.settings, () => mergedOf(env.dir, env.wasm, env.children, own.settings));
    return s ?? 'Δεν έγιναν οι συγκεντρωτικές λίστες.';
  }
  if (typeof scope !== 'string' || !ID.test(scope)) return NO_COPY;
  const sig = copySig(env.dir, scope);
  if (!sig) return NO_COPY;
  return (await cachedBy('office:' + scope, sig, null, () => loadMirror(env.dir, env.wasm, scope))) ?? NO_COPY;
}

/**
 * Answers `query` over `scope`. `own` is the state of this office (the worker's state, or the store's in main).
 * Never throws for a bad question or a missing copy: `{ ok: false, error }` with a Greek sentence.
 * @see test/analysis-ipc.test.ts
 */
export async function runAnalysis(
  scope: AnalysisScope,
  env: AnalysisEnv,
  own: AppState,
  query: Query,
): Promise<Result> {
  const s = await stateOf(scope, env, own);
  if (typeof s === 'string') return { ok: false, error: s };
  try {
    return runQuery(s, query);
  } catch {
    return { ok: false, error: 'Η ερώτηση δεν έχει σωστή μορφή.' };
  }
}
