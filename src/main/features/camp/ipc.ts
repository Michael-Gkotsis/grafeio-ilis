// The IPC handlers of the locked drawing of the camp.
//
// Purpose: `registerCampIpc` registers `campState`, `campCreate`, `campOpen`, `campLock`, `campSave`, `campChangeCode`,
//   `campForget`, `campExport`, `campPick`, `campPeek`, `campImport` and `campDrop` on one service of the data folder,
//   and shows the two file dialogs.
// Does NOT: hold logic (service.ts), write an «Ιστορικό» line or change the database: the drawing has no kv key, no
//   journal row and no undo.
// Owner layer: main (architecture), `features/camp`.
// Why: the code and the drawing pass through here, so nothing here logs an argument.
// Covering test: test/ipc-contract.test.ts (channels), test/camp-file.test.ts, test/camp-file-move.test.ts (the service).
import path from 'path';
import { app, dialog } from 'electron';
import { today } from '../../../shared/dates';
import { DATA } from '../../app/paths';
import { win } from '../../app/state';
import { handle } from '../../ipc/handle';
import { pickFolder } from './copies';
import { createCampService, type CampService } from './service';
import { LOCKED } from './session';

const FILTERS = [{ name: 'Σχέδιο στρατοπέδου', extensions: ['gls'] }];

// The two methods with a file dialog. The chosen path stays here and in the service.
function registerFiles(camp: CampService): void {
  handle('campExport', async () => {
    if (!camp.plansNow()) return { ok: false, error: LOCKED };
    const name = 'stratopedo-' + today().split('-').reverse().join('-') + '.gls';
    const r = await dialog.showSaveDialog(win!, {
      title: 'Αποθήκευση σχεδίου σε αρχείο',
      defaultPath: path.join(app.getPath('documents'), name),
      filters: FILTERS,
    });
    return r.canceled || !r.filePath ? null : camp.exportCamp(r.filePath);
  });
  handle('campPick', async () => {
    const r = await dialog.showOpenDialog(win!, {
      title: 'Διάλεξε αρχείο σχεδίου',
      defaultPath: pickFolder(DATA, app.getPath('documents'), !!camp.plansNow()),
      filters: FILTERS,
      properties: ['openFile'],
    });
    return r.canceled || !r.filePaths[0] ? null : camp.pickCamp(r.filePaths[0]);
  });
}

/**
 * Registers the camp methods.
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
  handle('campPeek', (_e, code, services) => camp.campPeek(code, services));
  handle('campImport', (_e, answers) => camp.campImport(answers));
  handle('campDrop', () => camp.campDrop());
  registerFiles(camp);
  return camp;
}
