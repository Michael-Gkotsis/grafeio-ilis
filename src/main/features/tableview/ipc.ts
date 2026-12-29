// The IPC handlers of the page «Αναλύσεις»: check the question, run it on the worker thread.
//
// Purpose: `registerTableviewIpc` registers `tableRun` and `tableWho`.
// Does NOT: compute (shared/db/tableRun.ts does), write anything or keep the answer.
// Owner layer: main (architecture), `features/tableview`.
// Why: the definition comes as unknown data, so it is checked here; with no worker the same job runs in this process.
// Covering test: test/tableview-ipc.test.ts (the job); the channels by test/ipc-contract.test.ts.
import path from 'path';
import { DATA } from '../../app/paths';
import { store } from '../../app/state';
import { handle } from '../../ipc/handle';
import { runTableJob, runWhoJob } from '../../shared/db/tableRun';
import { off } from '../../shared/worker';
import { scopeList } from '../../../core/org';
import { selfOffice } from '../../../core/org/ownLine';
import { readDef } from '../../../core/tableview';
import { loadOrg } from '../org/orgDisk';
import { fail } from '../commands';
import { readWhen } from './when';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');
/** The offices a question reads; in the total («ALL») the own office is one more, first, when it has people. */
function env(scope: string) {
  const org = loadOrg(DATA);
  const mine = scope === 'ALL' ? selfOffice(org, store.state) : null;
  const below = scopeList(org, scope);
  return { dir: DATA, wasm: WASM(), children: mine ? [mine, ...below] : below };
}

/** Registers `tableRun` and `tableWho`. */
export function registerTableviewIpc() {
  handle('tableRun', async (_e, scope, def, when) => {
    try {
      const read = readDef(def);
      if (!read.ok) return read;
      const at = readWhen(when);
      const e = env(scope);
      const own = store.state;
      const local = () => runTableJob(scope, e, own, read.def, at);
      return await off('tableRun', [scope, e.dir, e.wasm, e.children, read.def, at], local, own);
    } catch (err) {
      return fail('Δεν έγινε ο πίνακας: ' + (err instanceof Error ? err.message : String(err)));
    }
  });
  handle('tableWho', async (_e, scope, def, row, col, when) => {
    try {
      const read = readDef(def);
      if (!read.ok) return read;
      const at = readWhen(when);
      const e = env(scope);
      const own = store.state;
      const local = () => runWhoJob(scope, e, own, read.def, String(row), String(col), at);
      return await off(
        'tableWho',
        [scope, e.dir, e.wasm, e.children, read.def, String(row), String(col), at],
        local,
        own,
      );
    } catch (err) {
      return fail('Δεν βγήκε η λίστα: ' + (err instanceof Error ? err.message : String(err)));
    }
  });
}
