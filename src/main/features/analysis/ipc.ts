// The IPC handler of «Αναλύσεις»: one question, run on the worker thread.
//
// Purpose: `registerAnalysisIpc` registers `analysisRun`.
// Does NOT: run the engine here (the worker does: shared/db/analysis.ts), write anything, or keep the answer.
// Owner layer: main (architecture), `features/analysis`. Imports app/*, `shared/db`, `shared/worker`.
// Why: with no worker (it could not start) the same job runs in this process, with the store's state, so the screen
//   works the same and only slower.
// Covering test: test/analysis-ipc.test.ts (the job); the channel by test/ipc-contract.test.ts.
import path from 'path';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { handle } from '../../ipc/handle';
import { runAnalysis, runFindings } from '../../shared/db/analysis';
import { off } from '../../shared/worker';
import { scopeList } from '../../../core/org';
import { loadOrg } from '../org/orgDisk';
import { fail } from '../commands';
import { registerAnalysisExportIpc } from './exportIpc';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');

/** Registers `analysisRun`, `analysisFindings` and `exportAnalysis`. */
export function registerAnalysisIpc() {
  registerAnalysisExportIpc();
  handle('analysisRun', async (_e, scope, query) => {
    try {
      // L5.5: ALL = children and the offices below them; `sub:<id>` = that child and its offices
      const children = scopeList(loadOrg(DATA), scope);
      const own = store.state;
      const local = () => runAnalysis(scope, { dir: DATA, wasm: WASM(), children }, own, query);
      return await off('runQuery', [scope, DATA, WASM(), children, query], local, own);
    } catch (e) {
      return fail('Δεν έγινε η ανάλυση: ' + (e instanceof Error ? e.message : String(e)));
    }
  });
  handle('analysisFindings', async (_e, scope, rule, set, today) => {
    try {
      const children = scopeList(loadOrg(DATA), scope);
      const own = store.state;
      const local = () => runFindings(scope, { dir: DATA, wasm: WASM(), children }, own, rule, set, today);
      return await off('findings', [scope, DATA, WASM(), children, rule, set, today], local, own);
    } catch (e) {
      return fail('Δεν έγινε ο έλεγχος: ' + (e instanceof Error ? e.message : String(e)));
    }
  });
}
