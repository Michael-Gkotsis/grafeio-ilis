// Which IPC methods write the state, and what a desk must own for each (L3.2).
//
// Purpose: `IPC_DESK` (one decision for every method `GUARD` blocks in a child scope = every method that changes the own data
//   or writes a file), `deskAreasOf` (the areas `handle` checks before the handler runs).
// Does NOT: judge a command (the guard in `runCmd` does it, with the exact areas the command changed) or check the desks
//   itself (`app/deskGuard.ts`).
// Owner layer: main (architecture), `ipc/`.
// Why: with desks one area has one owner. A method that writes the state must say which. The values:
//   - an array = the areas the method writes for sure; `handle` refuses before anything runs when this desk does not own them;
//   - `'all'` = replaces the whole state (a new ΕΣΣΟ): only a desk that owns every area;
//   - `'cmd'` = writes the state only through `runCmd`, which refuses with the exact areas;
//   - `'none'` = writes no state (files, dialogs, the org file: L3.1a gates the org file by the main desk);
//   - `'free'` = replaces the database from a copy: allowed on every desk (L3.3 makes the next exchange full).
//   A new `GUARD` `'fail'` method with no entry here fails `test/levels-desk-map.test.ts`.
// Covering test: test/levels-desk-map.test.ts.
import type { DeskArea } from '../../core/org';

/** What a method needs from the desk (see the header). */
export type IpcDesk = readonly DeskArea[] | 'all' | 'cmd' | 'none' | 'free';

const list = (kind: IpcDesk, names: string): [string, IpcDesk][] => names.split(' ').map((n) => [n, kind]);

/** One entry for each method the guard of the child scope blocks. */
export const IPC_DESK: Record<string, IpcDesk> = Object.fromEntries([
  ...list(
    'cmd',
    'run undo exportFile exportLists exportHd pickHdTpl exportImer exportRoster exportWeapons exportCadre',
  ),
  ...list(
    'cmd',
    'exportCadreLeave exportCadrePlan exportCadreDuty exportDutyTotals exportMonthCal exportAssets exportVehicles',
  ),
  ...list(
    'cmd',
    'dirChoose dirReset srcSave srcImport srcApply srcNewFile formSave tplSave tplRestore mapSave mapCopy',
  ),
  ...list('cmd', 'repUpload repBuild repRun'),
  ...list('none', 'boot pickImage pickRoster backup restorePlan diag usbCopy orgSet orgPickFolder orgInvite'),
  ...list(
    'none',
    'orgDeskInvite orgDeskOpen orgDeskSet orgDeskSync orgDeskState orgDeskFullOpen orgRoundState orgAddNoApp orgFormMake orgOpenInvite orgSend orgAnswer orgNext orgCommon orgCommonLeave orgTake srcPick srcRead',
  ),
  ...list(
    'none',
    'wpnPick srcPeople srcPlan srcWrite formPick formInfo tplModel tplTry listModel listTry mapModel mapTry',
  ),
  ...list(
    'none',
    'saveHdTpl printFile essoInfo essoRoster essoPick repInspect repPreview layoutPreview formPreview repOffices',
  ),
  ...list('none', 'cardPreview cardExport armoryPreview armoryExport'),
  // the drawing of the camp is a file of this PC: no database area
  ...list(
    'none',
    'campState campCreate campOpen campLock campSave campChangeCode campForget campExport campPick campPeek campImport campDrop campPreview campPrint',
  ),
  ...list('free', 'restoreBackup importBackup'),
  ...list('all', 'essoStart essoRestore essoEndArchive'),
  ['applyRoster', ['people']],
]);

/** The areas `handle` must see owned before the method runs, or null (nothing to check up front). */
export function deskAreasOf(method: string): readonly DeskArea[] | 'all' | null {
  const d = IPC_DESK[method];
  return Array.isArray(d) || d === 'all' ? (d as readonly DeskArea[] | 'all') : null;
}
