// The «Αναλύσεις» part of the IPC contract: one question, answered on the worker thread.
//
// Purpose: `AnalysisScope` and `AnalysisApi` (part of `Api`).
// Does NOT: run anything (main/features/analysis does) or hold the engine (core/analytics).
// Owner layer: shared/ipc (architecture).
// Why: the Atom PC is 6-10 times slower than a development PC, so a question never runs in the window thread. The
//   answer is the plain `Result` of `runQuery`: `{ ok: true, ...table } | { ok: false, error }` with a Greek error.
// Covering test: test/analysis-ipc.test.ts, test/ipc-contract.test.ts.
import type { Query, Result } from '../../core/analytics/types';

/** `'own'` = this office, `'ALL'` = «Όλη η Μονάδα» (the joined copies), else the id of an office below. */
export type AnalysisScope = 'own' | 'ALL' | (string & {});

export interface AnalysisApi {
  /**
   * Answers `query` over the data of `scope`. An office below is read from its copy (never written); an office with no
   * copy answers `{ ok: false, error }`. Only reads, so the read-only guard lets it pass.
   */
  analysisRun(scope: AnalysisScope, query: Query): Promise<Result>;
}
