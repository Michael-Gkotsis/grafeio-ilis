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
import { answer, early, runQuery } from '../../../core/analytics/query';
import { buildKey, needs } from '../../../core/analytics/formulaRun';
import type { Built } from '../../../core/analytics/srcCommon';
import { stateFindings } from '../../../core/analytics/findingsState';
import type { StateRule } from '../../../core/analytics/findingTypes';
import type { RuleSet } from '../../../core/analytics/ruleDefs';
import type { Query, Result } from '../../../core/analytics/types';
import { isSub } from '../../../core/org/scopeTree';
import type { AppState } from '../../../shared/domain';
import type { AnalysisScope, FindingsResult } from '../../../shared/ipc/analysis';
import { allBuilt, copySig, forgetAll, type AnalysisEnv } from './analysisAll';
import { loadMirror } from './mirror';

export type { AnalysisEnv };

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
  forgetAll();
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
  if (scope === 'ALL' || isSub(scope)) return runAll(env, query);
  const s = await stateOf(scope, env, own);
  if (typeof s === 'string') return { ok: false, error: s };
  try {
    return runQuery(s, query);
  } catch {
    return { ok: false, error: 'Η ερώτηση δεν έχει σωστή μορφή.' };
  }
}

export const NO_PACK = 'Δεν έχει έρθει ακόμα πακέτο από κανένα γραφείο.';
/** «Όλη η Μονάδα»: the rows of every office's own copy, joined (see analysisAll.ts), then the usual table. */
async function runAll(env: AnalysisEnv, q: Query): Promise<Result> {
  if (!env.children.some((c) => copySig(env.dir, c.id))) return { ok: false, error: NO_PACK };
  try {
    const err = early(q);
    if (err) return { ok: false, error: err };
    // a formula or an own field reads more than one source: each is built from the copies once, then the table is made
    const builts = new Map<string, Built>();
    for (const n of needs(q)) {
      const b = await allBuilt(env, n.q);
      if (!b) return { ok: false, error: 'Δεν έγιναν οι συγκεντρωτικές λίστες.' };
      builts.set(buildKey(n.source, n.q), b);
    }
    return answer(q, (source, sq) => builts.get(buildKey(source, sq)) as Built);
  } catch {
    return { ok: false, error: 'Η ερώτηση δεν έχει σωστή μορφή.' };
  }
}

/**
 * The findings of one state rule over `scope` (L25.16). «Όλη η Μονάδα» has no state of its own: no findings (the screen makes
 * its own from the offices). Never throws: a missing copy or a rule that fails gives `{ ok: false, error }`.
 * @see test/analytics-findings.test.ts
 */
export async function runFindings(
  scope: AnalysisScope,
  env: AnalysisEnv,
  own: AppState,
  rule: StateRule,
  set: RuleSet,
  today: string,
): Promise<FindingsResult> {
  if (scope === 'ALL' || isSub(scope)) return { ok: true, findings: [] };
  const s = await stateOf(scope, env, own);
  if (typeof s === 'string') return { ok: false, error: s };
  try {
    return { ok: true, findings: stateFindings(rule, s, today, set) };
  } catch {
    return { ok: false, error: 'Δεν έγινε ο έλεγχος.' };
  }
}
