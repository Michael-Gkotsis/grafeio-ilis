// The page «Αναλύσεις» for the browser mode (no Electron): the same engine, run on the fake state of the page.
//
// Purpose: `mockTableRun` and `mockTableWho` are the `tableRun` / `tableWho` of `mockApi`; the own office is the page
//   state, an office below is its fake copy, «Όλη η Μονάδα» is the joined fake copies (one table, not one per office).
// Does NOT: use a worker or keep a cache (the page is the only user).
// Owner layer: renderer/shared/api.
// Why: `npm run ds:local` shows the page with real numbers; the engine is the one the app runs.
// Covering test: test/tableview-ipc.test.ts.
import { readDef, runTable, whoList } from '../../../core/tableview';
import type { Api } from '../../../shared/api';
import type { AppState } from '../../../shared/domain';
import { mockMerged, mockMirror } from './orgMock';

type Scope = Parameters<Api['tableRun']>[0];

const stateOf = (state: AppState, scope: Scope) =>
  scope === 'own' ? { ok: true as const, state } : scope === 'ALL' ? mockMerged(state) : mockMirror(state, scope);

/** Answers `def` over the data of `scope` of the page (`state` is read when asked: it changes with every command). */
export async function mockTableRun(
  state: AppState,
  scope: Scope,
  def: Parameters<Api['tableRun']>[1],
  when: Parameters<Api['tableRun']>[2],
): ReturnType<Api['tableRun']> {
  const read = readDef(def);
  if (!read.ok) return read;
  const r = stateOf(state, scope);
  return r.ok ? runTable(r.state, read.def, when) : { ok: false, error: r.error };
}

/** The list behind one number (the `tableWho` of `mockApi`). */
export async function mockTableWho(
  state: AppState,
  scope: Scope,
  def: Parameters<Api['tableWho']>[1],
  row: string,
  col: string,
  when: Parameters<Api['tableWho']>[4],
): ReturnType<Api['tableWho']> {
  const read = readDef(def);
  if (!read.ok) return read;
  const r = stateOf(state, scope);
  return r.ok ? whoList(r.state, read.def, row, col, when) : { ok: false, error: r.error };
}
