// The IPC contract: the single source of every channel name, argument count and argument coercion of `window.api`.
//
// Purpose: one table per direction. INVOKE (renderer -> main, `ipcRenderer.invoke` / `ipcMain.handle`) and EVENTS
//   (main -> renderer, `webContents.send` / `ipcRenderer.on`). The preload, the main handlers and the contract test
//   all read these tables, so a channel string is written exactly once.
// Does NOT: validate input (a later change), hold the types of the payloads (see types.ts), or import any runtime
//   code except the three coercers of spec.ts. It is bundled into the sandboxed preload: keep it type-only otherwise.
// Owner layer: shared/ipc (architecture).
// Why: every IPC method used to be written by hand in four places with the channel repeated; a typo compiled fine.
//   Now a method of `Api` missing here, or a key here that is not in `Api`, is a compile error, and `n` must equal
//   the real parameter count of the method.
// Covering test: test/ipc-contract.test.ts. Equivalence with the old hand-written preload was checked call by call.
import type { Api } from './types';
import { orEmptyList, orEmptyObject, toBool, type Coercer } from './spec';

/** Methods of `Api` that ask main something (they return a Promise). */
export type InvokeMethod = {
  [K in keyof Api]: Api[K] extends (...args: never[]) => Promise<unknown> ? K : never;
}[keyof Api];
/** Methods of `Api` that subscribe to something main pushes (they take a callback and return an unsubscribe). */
export type EventMethod = { [K in keyof Api]: Api[K] extends (cb: never) => () => void ? K : never }[keyof Api];
/** `true` when every method of `Api` is either an invoke or an event method (or the local `guard`); `never` if a new kind of method appears. */
export type ContractCoversApi = [Exclude<keyof Api, InvokeMethod | EventMethod | 'guard' | 'setZoom'>] extends [never]
  ? true
  : never;

/**
 * Shape of one INVOKE entry for method `K`: `n` is the exact (maximum) parameter count of `Api[K]`, optional
 * parameters included, because the old preload forwarded all of them.
 */
export interface InvokeEntry<K extends InvokeMethod> {
  readonly channel: string;
  readonly n: Required<Parameters<Api[K]>>['length'];
  readonly coerce?: Readonly<Record<number, Coercer>>;
}

/**
 * Renderer -> main. Key = method of `Api`; `channel` = the string on the wire (a running renderer and main always come
 * from the same build, but keep the names stable: logs and `console.error(channel, e)` use them).
 * `coerce` lists the arguments the preload normalised before sending (`!!x`, `x || {}`, `x || []`).
 * Arguments are forwarded by position, the count is fixed, and extra arguments are dropped.
 */
export const INVOKE = {
  boot: { channel: 'boot', n: 0 },
  run: { channel: 'cmd', n: 1 },
  undo: { channel: 'undo', n: 1 },
  sync: { channel: 'sync', n: 0 },
  dayCheck: { channel: 'day:check', n: 0 },
  exportFile: { channel: 'export', n: 3, coerce: { 2: orEmptyObject } },
  exportLists: { channel: 'export:lists', n: 3 },
  exportHd: { channel: 'export:hd', n: 1 },
  pickHdTpl: { channel: 'hd:tpl', n: 0 },
  saveHdTpl: { channel: 'hd:tplSave', n: 0 },
  exportImer: { channel: 'export:imer', n: 4 },
  exportRoster: { channel: 'export:roster', n: 4 },
  exportWeapons: { channel: 'export:weapons', n: 4 },
  exportCadre: { channel: 'export:cadre', n: 3 },
  exportCadreLeave: { channel: 'export:cadreLeave', n: 4 },
  exportCadrePlan: { channel: 'export:cadrePlan', n: 5 },
  exportCadreDuty: { channel: 'export:cadreDuty', n: 4 },
  exportDutyTotals: { channel: 'export:dutyTotals', n: 7 },
  exportMonthCal: { channel: 'export:monthCal', n: 4 },
  exportUnitSum: { channel: 'export:unitSum', n: 4 },
  exportRosterEach: { channel: 'export:rosterEach', n: 2 },
  exportAssets: { channel: 'export:assets', n: 4 },
  exportVehicles: { channel: 'export:vehicles', n: 3 },
  pickImage: { channel: 'eikona:add', n: 0 },
  readImage: { channel: 'eikona:read', n: 1 },
  pickRoster: { channel: 'roster:pick', n: 0 },
  applyRoster: { channel: 'roster:apply', n: 4 },
  backup: { channel: 'backup', n: 0 },
  openFolder: { channel: 'open', n: 1 },
  chooseOutputDir: { channel: 'outputDir:choose', n: 0 },
  dirChoose: { channel: 'dir:choose', n: 1 },
  dirReset: { channel: 'dir:reset', n: 1 },
  dirOpen: { channel: 'dir:open', n: 1 },
  dirPick: { channel: 'dir:pick', n: 1 },
  listBackups: { channel: 'backups:list', n: 0 },
  restoreBackup: { channel: 'backups:restore', n: 1 },
  restorePlan: { channel: 'backups:plan', n: 1 },
  restoreSeen: { channel: 'backups:seen', n: 0 },
  diag: { channel: 'diag', n: 0 },
  updInfo: { channel: 'upd:info', n: 0 },
  updCheck: { channel: 'upd:check', n: 0 },
  updAuto: { channel: 'upd:auto', n: 1, coerce: { 0: toBool } },
  updStart: { channel: 'upd:start', n: 0 },
  updCancel: { channel: 'upd:cancel', n: 0 },
  updSeen: { channel: 'upd:seen', n: 1, coerce: { 0: toBool } },
  updSkip: { channel: 'upd:skip', n: 0 },
  updRestart: { channel: 'upd:restart', n: 0 },
  updFile: { channel: 'upd:file', n: 0 },
  updRollback: { channel: 'upd:rollback', n: 0 },
  updOpenReleases: { channel: 'upd:releases', n: 0 },
  setGpu: { channel: 'flags:gpu', n: 1 },
  usbCopy: { channel: 'usb:copy', n: 0 },
  importBackup: { channel: 'backups:import', n: 0 },
  orgRead: { channel: 'org:read', n: 0 },
  orgSet: { channel: 'org:set', n: 1 },
  orgPickFolder: { channel: 'org:pickFolder', n: 0 },
  orgInvite: { channel: 'org:invite', n: 3 },
  orgOpenInvite: { channel: 'org:openInvite', n: 0 },
  orgSend: { channel: 'org:send', n: 2, coerce: { 1: toBool } },
  orgTake: { channel: 'org:take', n: 1 },
  orgAnswer: { channel: 'org:answer', n: 2 },
  orgNext: { channel: 'org:next', n: 0 },
  orgOrder: { channel: 'org:order', n: 4 },
  orgCommon: { channel: 'org:common', n: 0 },
  orgCommonLeave: { channel: 'org:commonLeave', n: 2 },
  orgAddNoApp: { channel: 'org:addNoApp', n: 1 },
  orgFormMake: { channel: 'org:formMake', n: 4 },
  orgDeskInvite: { channel: 'org:deskInvite', n: 2 },
  orgDeskOpen: { channel: 'org:deskOpen', n: 1 },
  orgDeskSet: { channel: 'org:deskSet', n: 1 },
  orgDeskSync: { channel: 'org:deskSync', n: 1 },
  orgDeskState: { channel: 'org:deskState', n: 0 },
  orgDeskFullOpen: { channel: 'org:deskFullOpen', n: 0 },
  orgRoundState: { channel: 'org:roundState', n: 0 },
  orgMirror: { channel: 'org:mirror', n: 1 },
  orgRows: { channel: 'org:rows', n: 2 },
  orgClashes: { channel: 'org:clashes', n: 1 },
  orgMerged: { channel: 'org:merged', n: 1 },
  orgPool: { channel: 'org:pool', n: 0 },
  exportAnalysis: { channel: 'export:analysis', n: 4 },
  tableRun: { channel: 'table:run', n: 3 },
  tableWho: { channel: 'table:who', n: 5 },
  viewCmd: { channel: 'view:cmd', n: 1 },
  srcPick: { channel: 'src:pick', n: 1 },
  srcRead: { channel: 'src:read', n: 1 },
  wpnPick: { channel: 'wpn:pick', n: 0 },
  srcSave: { channel: 'src:save', n: 2 },
  srcImport: { channel: 'src:import', n: 5, coerce: { 3: toBool, 4: orEmptyList } },
  srcKeys: { channel: 'src:keys', n: 1 },
  srcApply: { channel: 'src:apply', n: 4, coerce: { 3: orEmptyList } },
  srcPeople: { channel: 'src:people', n: 1 },
  srcPlan: { channel: 'src:plan', n: 1 },
  srcWrite: { channel: 'src:write', n: 1 },
  srcNewFile: { channel: 'src:new', n: 2 },
  srcStatus: { channel: 'src:status', n: 0 },
  formPick: { channel: 'form:pick', n: 1 },
  formInfo: { channel: 'form:info', n: 1 },
  formSave: { channel: 'form:save', n: 2 },
  tplModel: { channel: 'tpl:model', n: 3 },
  tplTry: { channel: 'tpl:try', n: 2 },
  tplSave: { channel: 'tpl:save', n: 2 },
  tplRestore: { channel: 'tpl:restore', n: 2 },
  listModel: { channel: 'list:model', n: 3 },
  listTry: { channel: 'list:try', n: 2 },
  mapModel: { channel: 'map:model', n: 2 },
  mapTry: { channel: 'map:try', n: 2 },
  mapSave: { channel: 'map:save', n: 2 },
  mapCopy: { channel: 'map:copy', n: 2 },
  formDir: { channel: 'form:dir', n: 1 },
  openPath: { channel: 'open:path', n: 1 },
  printFile: { channel: 'print:file', n: 2 },
  essoInfo: { channel: 'esso:info', n: 0 },
  essoDir: { channel: 'esso:dir', n: 1 },
  essoRoster: { channel: 'esso:roster', n: 0 },
  essoStart: { channel: 'esso:start', n: 1 },
  essoPick: { channel: 'esso:pick', n: 0 },
  essoRestore: { channel: 'esso:restore', n: 1 },
  essoOpen: { channel: 'esso:open', n: 1 },
  essoEndArchive: { channel: 'esso:endArchive', n: 2 },
  repUpload: { channel: 'rep:upload', n: 1 },
  repInspect: { channel: 'rep:inspect', n: 5 },
  repBuild: { channel: 'rep:build', n: 3 },
  repPreview: { channel: 'rep:preview', n: 6, coerce: { 4: toBool } },
  layoutPreview: { channel: 'layout:preview', n: 1 },
  repOffices: { channel: 'rep:offices', n: 3 },
  formPreview: { channel: 'form:preview', n: 1 },
  cardPreview: { channel: 'card:preview', n: 2 },
  cardExport: { channel: 'card:export', n: 3 },
  roomPreview: { channel: 'room:preview', n: 1 },
  roomExport: { channel: 'room:export', n: 2 },
  armoryPreview: { channel: 'armory:preview', n: 1 },
  armoryExport: { channel: 'armory:export', n: 2 },
  campState: { channel: 'camp:state', n: 0 },
  campCreate: { channel: 'camp:create', n: 1 },
  campOpen: { channel: 'camp:open', n: 1 },
  campLock: { channel: 'camp:lock', n: 0 },
  campSave: { channel: 'camp:save', n: 1 },
  campChangeCode: { channel: 'camp:changeCode', n: 2 },
  campForget: { channel: 'camp:forget', n: 0 },
  campExport: { channel: 'camp:export', n: 0 },
  campPick: { channel: 'camp:pick', n: 0 },
  campPeek: { channel: 'camp:peek', n: 2 },
  campImport: { channel: 'camp:import', n: 1 },
  campDrop: { channel: 'camp:drop', n: 0 },
  campPreview: { channel: 'camp:preview', n: 1 },
  campPrint: { channel: 'camp:print', n: 1 },
  repRun: { channel: 'rep:run', n: 7, coerce: { 4: toBool, 5: toBool, 6: orEmptyObject } },
  repHist: { channel: 'rep:hist', n: 1 },
  repTimes: { channel: 'rep:times', n: 1 },
  repPickFile: { channel: 'rep:pickFile', n: 0 },
  repOpenTpl: { channel: 'rep:openTpl', n: 1 },
  repFiles: { channel: 'rep:files', n: 1 },
  repLast: { channel: 'rep:last', n: 0 },
} as const satisfies { readonly [K in InvokeMethod]: InvokeEntry<K> };

/**
 * Main -> renderer events. Key = subscription method of `Api`; `channel` = the string main sends with
 * `webContents.send`. The payload type is the parameter of the callback in `Api`.
 */
export const EVENTS = {
  onUpdate: { channel: 'update' },
  onBusy: { channel: 'excel:busy' },
  onSources: { channel: 'sources' },
  onRemote: { channel: 'remote:changed' },
} as const satisfies { readonly [K in EventMethod]: { readonly channel: string } };

/** Indexes (as tuple keys, e.g. `'4'`) that the preload coerces for method `M`, from INVOKE's `coerce`. */
type CoercedIndex<M extends InvokeMethod> = (typeof INVOKE)[M] extends { readonly coerce: infer C }
  ? `${keyof C & number}`
  : never;
/** Mapped over the type parameter `R` (a fixed-length tuple), so TypeScript keeps the result a tuple. */
type Wire<R extends unknown[], O extends unknown[], C extends string> = {
  [I in keyof R]: I extends C ? R[I] : I extends keyof O ? O[I] : never;
};
/**
 * The arguments main really receives for `M`: exactly `n` of them (missing ones are `undefined`), and a coerced
 * argument is never `undefined` (the preload turned it into `false`, `{}` or `[]`).
 */
export type WireArgs<M extends InvokeMethod> = Wire<Required<Parameters<Api[M]>>, Parameters<Api[M]>, CoercedIndex<M>>;
