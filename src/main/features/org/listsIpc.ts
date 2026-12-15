// The IPC handler of «Δυναμολόγιο ανά λόχο» (office levels, L2.4).
//
// Purpose: `registerListsIpc` registers `exportRosterEach(date, ids)`: for each office the Δυναμολόγιο made from its copy,
//   written as new files into the output folder; the folder opens once.
// Does NOT: build the book (`made('lists', …)` of the exports feature, with the settings of the copy), loop (listsEach.ts)
//   or change any data of any office.
// Owner layer: main (architecture), `features/org`. Imports app/*, `shared/db`, `shared/worker` and the exports feature
//   only through its index.
// Why: the bytes must equal what the office itself makes, so the book is made from the copy state with the copy's own
//   header, signatures and file settings.
// Covering test: test/levels-lists.test.ts, test/ipc-contract.test.ts (channel).
import path from 'path';
import { shell } from 'electron';
import type { ISODate } from '../../../shared/dates';
import { DATA } from '../../app/paths';
import { outputDir } from '../../app/dirs';
import { serial } from '../../app/serial';
import { LockedError, writeAll } from '../../files';
import { loadMirror } from '../../shared/db/mirror';
import { off } from '../../shared/worker';
import { handle } from '../../ipc/handle';
import { fail } from '../commands';
import { made } from '../exports';
import { loadOrg } from './orgDisk';
import { rosterEach } from './listsEach';

const WASM = () => path.join(__dirname, 'sql-wasm.wasm');

/** Registers `exportRosterEach(date, ids)`: NEW files «ΔΥΝΑΜΟΛΟΓΙΟ <γραφείο> dd-mm-yyyy.xlsx», one for each office; the output folder opens once. */
export function registerListsIpc() {
  handle('exportRosterEach', async (_e, date: ISODate, ids: string[]) => {
    try {
      const { children } = loadOrg(DATA);
      const r = await rosterEach(children, ids, date, {
        loadState: (id) => off('mirrorState', [DATA, WASM(), id], () => loadMirror(DATA, WASM(), id)),
        make: async (state, d) => {
          const b = await made('lists', d, state, undefined, undefined, undefined);
          return { data: b.data, warnings: b.warnings };
        },
      });
      if (!r.files.length) return { ok: false as const, error: r.warnings.join(' ') || 'Δεν βγήκε κανένα αρχείο.' };
      const dir = outputDir();
      const files = await serial(() => writeAll(r.files.map((f) => ({ dir, name: f.name, data: f.data }))));
      shell.openPath(dir);
      return { ok: true as const, files, warnings: r.warnings };
    } catch (e) {
      return e instanceof LockedError ? { ok: false as const, error: e.message } : fail(e);
    }
  });
}
