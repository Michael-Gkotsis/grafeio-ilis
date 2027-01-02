// The IPC handlers of the locked drawing of the camp.
//
// Purpose: `registerCampIpc` registers `campState`, `campCreate`, `campOpen`, `campLock`, `campSave`, `campChangeCode` and
//   `campForget` on one service of the data folder.
// Does NOT: hold logic (service.ts), write an «Ιστορικό» line or change the database: the drawing has no kv key, no
//   journal row and no undo.
// Owner layer: main (architecture), `features/camp`.
// Why: the code and the drawing pass through here, so nothing here logs an argument.
// Covering test: test/ipc-contract.test.ts (channels), test/camp-file.test.ts (the service).
import { DATA } from '../../app/paths';
import { handle } from '../../ipc/handle';
import { createCampService } from './service';

/**
 * Registers the seven camp methods.
 * @returns the one service of this run, so the print reads the same open drawing
 */
export function registerCampIpc() {
  const camp = createCampService(DATA);
  handle('campState', () => camp.campState());
  handle('campCreate', (_e, code) => camp.campCreate(code));
  handle('campOpen', (_e, code) => camp.campOpen(code));
  handle('campLock', () => camp.campLock());
  handle('campSave', (_e, plans) => camp.campSave(plans));
  handle('campChangeCode', (_e, old, next) => camp.campChangeCode(old, next));
  handle('campForget', () => camp.campForget());
  return camp;
}
