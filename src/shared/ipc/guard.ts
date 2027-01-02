// The guard table of the IPC contract: which `window.api` methods work while a child office is shown read only.
//
// Purpose: `GUARD` (one decision per method of `Api`), `READ_ONLY` (the Greek sentence), `guardAnswer` (what a blocked call
//   answers) and `guardApi` (wraps the methods of the preload api with the check).
// Does NOT: know about Electron or the renderer; the preload owns the flag (`guard(on)`), the renderer only turns it on/off.
// Owner layer: shared/ipc (architecture). Why here: the object `contextBridge` exposes is frozen, so the renderer cannot
//   patch it; the check must run in the preload, and the mock api (browser mode) uses the same table.
// `sync` and `dayCheck` pass: they are the housekeeping of the OWN office, not an action on the copy. Main reads and changes only
//   the own database (`dayCheck` runs the day's jobs; `daily` never opens a copy), and the answer is merged into the own store
//   (useStoreValue.tsx), which the store of a copy (app/scopeStore.ts, whose `sync` does nothing) never takes its state from.
//   Blocked, an app left open overnight on a total would skip the jobs of the day. `boot` stays blocked.
// Allow-list (pass): `exportUnitSum` and `exportRosterEach` (L2.3, L2.4: writes only a new file from the copies of the offices below, as `orgRows`
//   reads them; no data of any office is changed, and «Όλη η Μονάδα» needs it; the other exports stay blocked: they write
//   the own office), `orgRead` (the org file), `orgMirror`, `orgRows` and `orgMerged` (copies of the offices below, never the
//   own data: «Όλη η Μονάδα» (PR 1.5) reloads the joined copies while the guard is on; the join runs in the worker and only the
//   own settings are passed along, nothing is written), `onBusy` (Excel busy flag), `upd*` and `onUpdate` (program update, no
//   office data), `tableRun` and `tableWho` (the page «Αναλύσεις»: only read), `viewCmd` (the OWN saved views of that page while another office is shown: main takes only the four view commands), `orgOrder` (L3.5a: the order is tried on the copy and kept in the OWN database, never written into the copy), `exportAnalysis` (L25.5: writes only a NEW file from the tables the screen sends; no data of any office changes), `guard` itself. Everything else is blocked. `orgNext` (L2.8) is NOT allowed: it reads the own journal (a `fail`, no card); «Ανταλλαγή» and the «Σήμερα» cards are not shown in a child scope.
// Covering test: test/levels-scope.test.ts, test/ipc-contract.test.ts.
import type { Api } from './types';

/** The one sentence a blocked change or paper answers with (Phase 1: a child office is only looked at). */
export const READ_ONLY = 'Εδώ βλέπεις μόνο. Αλλαγές γίνονται μόνο στο ίδιο το γραφείο.';

/**
 * What the guard does with one `window.api` method while a child office is shown.
 * `pass` = reaches main (cannot read or write the own office's data); the others answer in the shape the method returns:
 * `fail` `{ ok: false, error }`, `void`, `null` (a closed dialog), `list` `[]`, `record` `{}`, `text` `''`,
 * `keys` `{ keys: [], base: {} }`, `sources` `{ sources: [], forms: [] }`, `unsub` (an event method: nothing is sent).
 */
export type GuardKind = 'pass' | 'fail' | 'void' | 'null' | 'list' | 'record' | 'text' | 'keys' | 'sources' | 'unsub';

const kinds = (kind: GuardKind, names: string): [string, GuardKind][] =>
  names.split(' ').map((n): [string, GuardKind] => [n, kind]);

/** One decision per method of `Api`; the allow-list is in the header. */
export const GUARD = Object.fromEntries([
  // reads the org file or the copies of the offices below (never the own data), the program update (no office data)
  ...kinds(
    'pass',
    'guard orgRead orgMirror orgRows orgClashes orgPool orgMerged exportUnitSum exportRosterEach tableRun tableWho viewCmd exportAnalysis onBusy onUpdate updInfo updCheck updAuto updStart updCancel updSeen',
  ),
  // the own office's housekeeping (header): the day's jobs and the changes main already made
  ...kinds('pass', 'sync dayCheck'),
  // L3.5a: the unit makes an order WHILE it shows the child scope; it only reads the copy and writes the unit's own database
  ...kinds('pass', 'orgOrder'),
  // the papers of the θάλαμοι read a copy and write only a new file; main takes the scope the window shows
  ...kinds('pass', 'roomPreview roomExport'),
  ...kinds('pass', 'updSkip updRestart updFile updRollback updOpenReleases'),
  ...kinds('void', 'openFolder openPath essoOpen repOpenTpl restoreSeen setGpu'),
  ...kinds('null', 'chooseOutputDir dirPick formDir essoDir repPickFile readImage'),
  ...kinds('list', 'listBackups repHist'),
  ...kinds('record', 'repTimes repFiles repLast'),
  ...kinds('text', 'dirOpen'),
  ...kinds('keys', 'srcKeys'),
  ...kinds('sources', 'srcStatus'),
  ...kinds('unsub', 'onSources onRemote'),
  ...kinds('fail', 'boot run undo exportFile exportLists exportHd pickHdTpl saveHdTpl exportImer exportRoster'),
  ...kinds(
    'fail',
    'exportWeapons exportCadre exportCadreLeave exportCadrePlan exportCadreDuty exportMonthCal exportDutyTotals',
  ),
  ...kinds('fail', 'exportAssets exportVehicles pickImage pickRoster applyRoster backup dirChoose dirReset'),
  ...kinds('fail', 'restoreBackup restorePlan diag usbCopy importBackup orgSet orgPickFolder orgInvite'),
  // L3.1a: the desks change the own org file, the own database or write a file of the own data: never in a child scope
  ...kinds('fail', 'orgDeskInvite orgDeskOpen orgDeskSet orgDeskSync orgDeskState orgDeskFullOpen orgRoundState'),
  ...kinds('fail', 'orgAddNoApp orgFormMake'), // L6.3: change the own org file / write a new file of the own data
  ...kinds(
    'fail',
    'orgOpenInvite orgSend orgAnswer orgNext orgCommon orgCommonLeave orgTake srcPick srcRead wpnPick srcSave srcImport srcApply',
  ),
  ...kinds('fail', 'srcPeople srcPlan srcWrite srcNewFile formPick formInfo formSave tplModel tplTry tplSave'),
  ...kinds('fail', 'tplRestore listModel listTry mapModel mapTry mapSave mapCopy printFile essoInfo essoRoster'),
  ...kinds('fail', 'essoStart essoPick essoRestore repUpload repInspect repBuild repPreview layoutPreview repOffices'),
  ...kinds('fail', 'formPreview repRun essoEndArchive cardPreview cardExport armoryPreview armoryExport'),
  // the locked drawing of the camp is a file of the own office
  ...kinds(
    'fail',
    'campState campCreate campOpen campLock campSave campChangeCode campForget campExport campPick campPeek campImport campDrop campPreview campPrint',
  ),
]) as Record<keyof Api, GuardKind>;

/** What a blocked call resolves to (`unsub` is handled by the guard: an event method returns a function). */
export function guardAnswer(kind: GuardKind, sentence: string = READ_ONLY): unknown {
  if (kind === 'fail') return { ok: false, error: sentence };
  if (kind === 'list') return [];
  if (kind === 'record') return {};
  if (kind === 'text') return '';
  if (kind === 'keys') return { keys: [], base: {} };
  if (kind === 'sources') return { sources: [], forms: [] };
  return kind === 'null' ? null : undefined;
}

/**
 * Wraps the methods of the preload api: while `isOn()` is true a blocked method never reaches `ipcRenderer`.
 * @param api - the real methods (invoke and event methods by name)
 * @param isOn - reads the private flag of the preload
 */
export function guardApi<T extends Record<string, (...a: never[]) => unknown>>(api: T, isOn: () => boolean): T {
  const wrap = ([name, fn]: [string, (...a: never[]) => unknown]): [string, unknown] => {
    const kind = (GUARD as Record<string, GuardKind | undefined>)[name] ?? 'fail';
    if (kind === 'pass') return [name, fn];
    return [
      name,
      (...args: never[]) => (isOn() ? (kind === 'unsub' ? () => {} : Promise.resolve(guardAnswer(kind))) : fn(...args)),
    ];
  };
  return Object.fromEntries(Object.entries(api).map(wrap)) as T;
}
