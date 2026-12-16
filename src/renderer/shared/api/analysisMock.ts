// «Αναλύσεις» for the browser mode (no Electron): the same engine, run on the fake state of the page.
//
// Purpose: `mockAnalysis(state, scope, query)` is the `analysisRun` of `mockApi`; the own office is the page state, an office below
//   or «Όλη η Μονάδα» is the fake copy / joined fake copies of `orgMock.ts`.
// Does NOT: use a worker or keep a cache (the page is the only user).
// Owner layer: renderer/shared/api.
// Why: `npm run ds:local` shows the screen with real numbers; the engine is the one the app runs.
// Covering test: test/analyses-screen.test.ts.
import { stateFindings } from '../../../core/analytics/findingsState';
import { runQuery } from '../../../core/analytics/query';
import type { Api } from '../../../shared/api';
import type { AppState } from '../../../shared/domain';
import { mockMerged, mockMirror } from './orgMock';

/** Answers `query` over the data of `scope` of the page (`state` is read when asked: it changes with every command). */
export async function mockAnalysis(
  state: AppState,
  scope: Parameters<Api['analysisRun']>[0],
  query: Parameters<Api['analysisRun']>[1],
): ReturnType<Api['analysisRun']> {
  const r =
    scope === 'own' ? { ok: true as const, state } : scope === 'ALL' ? mockMerged(state) : mockMirror(state, scope);
  return r.ok ? runQuery(r.state, query) : { ok: false, error: r.error };
}

/** The findings of one rule over the page state (the `analysisFindings` of `mockApi`); «Όλη η Μονάδα» has none of its own. */
export async function mockFindings(
  state: AppState,
  scope: Parameters<Api['analysisFindings']>[0],
  rule: Parameters<Api['analysisFindings']>[1],
  set: Parameters<Api['analysisFindings']>[2],
  today: Parameters<Api['analysisFindings']>[3],
): ReturnType<Api['analysisFindings']> {
  if (scope === 'ALL') return { ok: true, findings: [] };
  const r = scope === 'own' ? { ok: true as const, state } : mockMirror(state, scope);
  return r.ok ? { ok: true, findings: stateFindings(rule, r.state, today, set) } : { ok: false, error: r.error };
}
