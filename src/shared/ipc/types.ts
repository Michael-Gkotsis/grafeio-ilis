// Types of the IPC contract between the UI (renderer) and the main process: every payload that crosses the bridge.
// Purpose: the `Api` interface (what `window.api` offers) and the request/result types it uses. Does NOT: hold
//   channel names or runtime code (contract.ts) or any logic. Owner layer: shared, type-only (zero runtime cost).
// Why: the shape of every call is written down once. Covering test: test/ipc-contract.test.ts (the invoke methods of `Api`).
import type { AppState, AuditEntry } from '../../core/model/state';
import type { Command } from '../commands';
import type { ISODate } from '../../core/lib/dates';
import type { ImportNames } from '../../core/commands/importNames';
import type { EssoStart } from './essoStart';
import type { ExportKind } from '../../core/model/exportKind';
import type { Check } from '../preflight';
import type { RawSheet } from '../roster';
import type { Sig } from '../sigs';
import type { ImerReq } from '../imer';
import type { ImagesApi } from './images';
import type { FormInfo, TplApi } from './tpl';
import type { MapApi } from './cellMap';
import type { BackupInfo, BackupsApi, RestoredFrom, RestorePlan } from './backups';
import type { CmdResult, DirStop, Fail, LostPath, TplStop } from './results';
import type { OrgApi } from './org';
import type { DutyTotalsApi } from './dutyTotals';
import type { ArmoryPrintApi } from './armoryPrint';
import type { RoomPrintApi } from './roomPrint';
import type { CampApi } from './camp';
import type { CampPrintApi } from './campPrint';
import type { RepOfficesApi } from './repOffices';
import type { HdDoc } from '../hd';
import type { Block } from '../layout';
import type { FormPv, FormPvReq, LayoutPv, LayoutReq } from './layout';
import type { BuildOpts, BuiltOut, RepCell, RepKind, Report, RepTpl } from '../reports';
import type {
  FormBinding,
  FormKind,
  ListKind,
  PlanLine,
  SourceBinding,
  StatusKind,
  TableHit,
} from '../sources';
export type { EssoStart, ExportKind, FormInfo, CmdResult, Fail, TplStop, DirStop, LostPath, BackupInfo, RestoredFrom, RestorePlan };
// print: print preview instead of Excel · sigs: signatures for this export only (Settings › Signatures: permanent)
export interface ExportOpts {
  open?: boolean; ack?: boolean;
  print?: boolean; dir?: string; // dir: this time in this folder only; the saved folder stays («Γράψε σε άλλο φάκελο…», P-173)
  sigs?: Sig[];
  headId?: string; // document header for this export only (Ρυθμίσεις › Επικεφαλίδες εγγράφων: the default)
  appTpl?: boolean; // this time with the form of the app, not the unit's file (its template is not ready)
  again?: boolean; // «Ξαναγράψε το»: sigs, header and form of the made file of this day stay
}
// Folder choice in Settings: the general one, the one of a single form, or the one for the new Excel files of a kind
export type DirTarget = 'output' | { form: FormKind } | { kind: ListKind };
export interface Boot {
  state: AppState;
  audit: AuditEntry[];
  dataDir: string;
  outputDir: string;
  templatesDir: string;
  version: string;
  templates: TemplateInfo[];
  lastUsb: string | null; madeDays?: { hkai?: string[]; outs?: string[] }; // madeDays: days the ΗΚΑΙ / Εξοδούχοι paper was made for (PR 2.9)
  restoredFrom?: RestoredFrom; // the data are from a copy (restore): «Σήμερα» says so until «Κλείσε»
  seenUntil: number;
  sessionStart: number;
  dataFallback?: boolean; hasOffices?: true; // hasOffices: main desk with offices below (the first page waits)
} // dataFallback: the data lives in the user profile, not next to the exe
export interface TemplateInfo {
  id: string;
  name: string;
  file: string;
  ok: boolean;
  custom: boolean;
}
export type ExportResult =
  | { ok: true; file: string; warnings: string[]; mapOpen?: TplStop }
  | { ok: false; error: string; checks?: Check[]; needAck?: boolean; locked?: boolean; tplStop?: TplStop; ownForm?: TplStop; dirStop?: DirStop };
export interface RepHistEntry {
  at: string;
  date: ISODate;
  ids: (number | string)[];
  n: number;
  file: string;
  sheets?: string[];
  exists: boolean;
}
export type RepRunResult =
  | { ok: true; file: string; warnings: string[]; sheets?: string[]; n?: number } // n: rows of a table of many offices
  | { ok: false; error: string; locked?: boolean; confirm?: string[]; exists?: string };
export type UsbResult = { ok: true; file: string; day: string; warning?: string; dir?: string; kept?: number } | { ok: false; error: string } | null;
// Auto-update (main/update.ts): main keeps the state and sends the whole UpdInfo on every change
export interface UpdAvail {
  version: string;
  date: string;
  size: number;
  notes: string[];
  /** Notes of every version in the manifest, newest first (optional: an old manifest has none). */
  log?: { v: string; notes: string[] }[];
  setup: boolean;
} // setup: a different Electron, needs Setup.exe
export interface UpdInfo {
  version: string;
  canApply: boolean;
  auto: boolean;
  lastCheck: number;
  lastOk: boolean;
  lastError: string;
  checking: boolean;
  avail: UpdAvail | null;
  offer: boolean;
  phase: 'idle' | 'working' | 'ready';
  step: number;
  got: number;
  total: number;
  backup: string;
  error: string;
  target: string;
  readyVersion: string;
  prev: string | null;
  releases: string;
}
export interface Diag {
  startupMs: number;
  procs: { type: string; kb: number; cpu: number }[];
  gpuDisabled: boolean;
  versions: Record<string, string>;
  dbKb: number;
  people: number;
  statuses: number;
  guardDays: number;
  dataDir: string;
  backups: number;
  writes: WriteTime[];
  worker: boolean;
}
export interface WriteTime {
  at: string;
  what: string;
  ms: number;
  error?: string;
} // one write to Excel and how long it took
export interface ExcelBusy {
  on: boolean;
  at?: string;
  error?: string;
} // the indicator «Γράφεται στο Excel…» / «Γράφτηκε 10:42»
export interface ImportPreview extends ImportNames {
  ok: true;
  token: string;
  file: string;
  total: number;
  active: number;
  added: number;
  updated: number;
  missing: number;
  warnings: string[];
  essos: string;
  skipped: string[];
  declared: number | null;
  found: number;
  suspicious: string[];
  changes: { who: string; what: string }[];
  same: number;
  /** Not empty = the file does not look like a roster: the window says it in red and asks a second press (P-002). */
  notRoster: string; outNew?: number; noRoom?: string[]; noAsm?: string[]; cols?: string[]; fixedNames?: number; // PR 2.28: people whose name had Latin look-alike letters, now Greek. PR 2.3: out men not in the app (box «Μόνο όσοι είναι σε δύναμη»), men with no room / no ΑΣΜ, the columns read
  men?: { k: number; name: string; room: number | null }[]; // PB.4b: only from `essoRoster`: the new men of the file (k = row index)
}

// Excel files: one workbook as the mapping sees it (cell values and the tables that were recognised)
export interface SourceBook {
  ok: true;
  file: string;
  name: string;
  mtime: number;
  size: number;
  sheets: RawSheet[];
  hits: TableHit[];
  binding?: SourceBinding;
} // binding: the mapping as it is now in the file
// State of each kind: file found, changed outside the app, write pending (e.g. it was open)
export interface SourceStatus {
  kind: ListKind;
  file: string;
  exists: boolean;
  changed: boolean;
  synced: boolean;
  at: string;
  error?: string;
  locked?: boolean;
  pending?: boolean;
  hold?: string; // does not write by itself until a new read or «Ενημέρωση Excel» (and why)
  month?: string; monthSheet?: boolean; // duty check: the month of the sheet; monthSheet: the file has a sheet of the current month already (PR 2.9)
  remap?: string; // neither reads nor writes by itself: the columns are not found with certainty (and why)
  rosterNeeds?: number; // personnel: the file has cadre, ranks or ΙΛΗ that the app's own roster reader does not know («Αντιστοίχιση…»)
  dutyNeeds?: number; noRow?: string[]; // dutyNeeds: duty check of another unit, codes the app does not know yet («Αντιστοίχιση…»); noRow: soldiers with no row at the last write (PR 2.3)
}
export interface WritePreview {
  ok: true;
  file: string;
  create: boolean;
  lines: PlanLine[];
  total: number;
  foreign: number;
  notFound: string[];
  ambiguous?: PlanLine[];
  warn?: string[];
  tidy?: string[];
  failed?: string; // the last write of this file did not work (Greek sentence): the dialog offers to write again
} // tidy: formatting that is missing (title, choice lists)
export interface FormOut extends Pick<import('../../core/forms/paperState').PaperRec, 'madeDay' | 'printedAt' | 'printedDay' | 'changed' | 'seatsChanged'> {
  form: FormKind;
  date: string;
  file: string;
  at: string;
  error?: string;
  pending?: boolean;
  manual?: boolean;
  kind?: ExportKind; stale?: string; // kind: for «Ξαναγράψε το»; stale: words of a paper kept after a settings change (P-200)
}

// ΕΣΣΟ (Settings › ΕΣΣΟ): what goes into the current one's archive, where, and the archives of old ΕΣΣΟ
export interface EssoArchiveInfo {
  dir: string;
  name: string;
  at: string;
  people: number;
  files: number;
}
export interface EssoInfo {
  people: number; // in strength now
  files: { label: string; file: string; exists: boolean }[]; // the Excel files that go into the archive
  outDirs: string[]; // where the forms that were produced stay
  archiveRoot: string;
  newRoot: string; // defaults: where the archive is written, inside which folder the folder of the new one is created
  archives: EssoArchiveInfo[];
}
// «Νέο αρχείο…»: sheet: the sheet created; inRoster: it went into the Δυναμολόγιο as a sheet; found: Δυναμολόγιο had such a table; sheets: the sheets that went together into the new Δυναμολόγιο
export type NewFile = { ok: true; file: string; sheet: string; inRoster?: boolean; found?: boolean; sheets?: string[] };
export type EssoResult = { ok: true; archive: string; dir: string; files: string[]; warnings: string[] } | Fail;

// Forms: a template as the app found it (sheets, header row, columns, {TAGS})
export interface TplInspect {
  sheets: string[];
  sheet: string;
  head: number;
  data: number;
  headers: { c: number; text: string; f: string | null }[];
  tags: RepCell[];
  unknown?: { ref: string; tag: string }[];
  sigNames?: { text: string; key: string }[]; prepared: number;
  guessed: boolean;
}
// counts: per table, how many rows are shown out of how many (only when a sample was requested)
export interface RepPreview {
  html: string;
  css: string;
  pages: number;
  counts?: { shown: number; total: number }[];
}
export type { Block, FormPv, FormPvReq, LayoutPv, LayoutReq };
export interface TplFile {
  exists: boolean;
  mtime: number;
}
// Draft of a form for the preview: from a template file, or from the options of «Φτιάξ' το εδώ» (no file yet)
export type RepSource = { file: string } | { build: BuildOpts };
export interface Api extends ImagesApi, TplApi, MapApi, BackupsApi, OrgApi, RoomPrintApi, ArmoryPrintApi, CampApi, CampPrintApi, DutyTotalsApi<ExportResult>, RepOfficesApi {
  boot(): Promise<Boot>;
  run(cmd: Command): Promise<CmdResult>;
  undo(id?: number): Promise<CmdResult>; // id: undoes only if that is still the last action
  sync(): Promise<CmdResult>;
  // the day changed with the app open: expiries, the day's backup, and whatever main changed without a UI command
  dayCheck(): Promise<CmdResult>;
  exportFile(kind: ExportKind, date: ISODate, opts?: ExportOpts): Promise<ExportResult>;
  // sigs, headId: signatures and document header for this one time only (otherwise Settings)
  exportLists(date: ISODate, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Δυναμολόγιο: a sheet per filter (rosterLists.ts)
  // Ημερήσια Διαταγή: Word (your own template or the built-in one) or print without Word
  exportHd(req: { date: ISODate; doc: HdDoc; print?: boolean; sigs?: Sig[]; headId?: string }): Promise<ExportResult>;
  // your own Word template with {…} tags
  pickHdTpl(): Promise<{ ok: true; file: string; name: string; known: string[]; unknown: string[] } | { ok: false; error: string } | null>;
  // the built-in template as a new .docx where the user says, to change in Word and pick as his own
  saveHdTpl(): Promise<{ ok: true; file: string } | { ok: false; error: string } | null>;
  exportImer(req: ImerReq, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Ημερολόγιο κωλυομένων
  exportRoster(date: ISODate, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>; // total Δυναμολόγιο, ΗΚΑΙ header
  exportWeapons(date: ISODate, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Οπλισμός (weapons.ts)
  exportCadre(date: ISODate, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Στελέχη: cadre, statuses, out of strength
  exportCadreLeave(year: number, cid?: string, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Άδειες και απαλλαγές στελεχών: a new Excel (balances of all, and the sheet of the member), opens when written
  exportMonthCal(ym: string, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>; // «Ημερολόγιο μήνα» of the soldiers: a new Excel for the month ym (YYYY-MM), one sheet per platoon and a legend; print: print preview
  exportCadreDuty(ym: string, print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Υπηρεσίες στελεχών: a new Excel for the month ym (YYYY-MM), sheets per person and per day; print: print preview
  exportAssets(
    print?: boolean,
    view?: { cat?: string; filter?: string; q?: string; kind?: 'weapon' | 'material'; keys?: string[] },
    sigs?: Sig[],
    headId?: string,
  ): Promise<ExportResult>; // Μητρώο οπλισμού και υλικού: a new Excel («ΜΗΤΡΩΟ ΟΠΛΙΣΜΟΥ») with what the screen shows; print: print preview
  exportVehicles(print?: boolean, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Οχήματα: a new Excel («ΚΑΤΑΣΤΑΣΗ ΟΧΗΜΑΤΩΝ»), a sheet per category, ΚΑΥΣΙΜΑ and ΣΥΝΤΗΡΗΣΕΙΣ; print: print preview
  exportCadrePlan(ym: string, print?: boolean, filter?: string, sigs?: Sig[], headId?: string): Promise<ExportResult>; // Πρόγραμμα αδειών στελεχών: a new Excel for the month ym (YYYY-MM); print: print preview instead of Excel
  pickRoster(): Promise<ImportPreview | { ok: false; error: string } | null>;
  /** `guest` (PD.2a, «Φέρε κι άλλους…»): the series of a guest ΕΣΣΟ of the settings; then only NEW men go in with that ΕΣΣΟ, nobody changes or goes out, the file is not linked. */
  applyRoster(token: string, deactivateMissing: boolean, onlyInStrength?: boolean, guest?: { s: string; y: number }): Promise<CmdResult>;
  backup(): Promise<{ ok: boolean; file?: string; error?: string }>;
  openFolder(which: 'output' | 'templates' | 'data' | 'backups'): Promise<void>;
  chooseOutputDir(): Promise<string | null>;
  dirChoose(t: DirTarget): Promise<CmdResult | null>;
  dirReset(t: DirTarget): Promise<CmdResult>;
  dirOpen(t: DirTarget): Promise<string>;
  listBackups(): Promise<BackupInfo[]>;
  restoreBackup(name: string): Promise<{ ok: boolean; error?: string }>;
  diag(): Promise<Diag>;
  updInfo(): Promise<UpdInfo>;
  updCheck(): Promise<UpdInfo>;
  updAuto(on: boolean): Promise<UpdInfo>;
  updStart(): Promise<void>;
  updCancel(): Promise<void>;
  updSeen(later: boolean): Promise<void>; // the «Νέα έκδοση» window opens by itself once a day
  updSkip(): Promise<void>; // «Να μη με ξαναρωτήσει για αυτή την έκδοση» (do not ask again for this version)
  updRestart(): Promise<void>;
  updFile(): Promise<{ ok: boolean; error?: string } | null>;
  updRollback(): Promise<{ ok: boolean; error?: string }>;
  updOpenReleases(): Promise<void>;
  onUpdate(cb: (i: UpdInfo) => void): () => void;
  setGpu(disable: boolean): Promise<void>;
  usbCopy(): Promise<UsbResult>;
  importBackup(): Promise<{ ok: boolean; error?: string; name?: string } | null>;
  srcPick(kind: ListKind | null): Promise<SourceBook | Fail | null>;
  srcRead(kind: ListKind): Promise<SourceBook | Fail>;
  // the weapons file of another unit (an .xls through the converter), with the formulas of each sheet: read only
  wpnPick(): Promise<SourceBook | Fail | null>;
  srcSave(kind: ListKind, b: SourceBinding | null): Promise<CmdResult>;
  // keepApp: records changed on both sides where the app's value is kept (written to Excel afterwards)
  srcImport(
    kind: StatusKind,
    b: SourceBinding,
    choices: Record<number, number | null>,
    keepRemoved?: boolean,
    keepApp?: string[],
  ): Promise<CmdResult>;
  srcKeys(kind: ListKind): Promise<{ keys: string[]; base: Record<string, string> }>;
  // posts, out of strength, abilities, duty check (keys: cells the app has seen)
  srcApply(kind: ListKind, b: SourceBinding, cmd: Command, keys?: string[]): Promise<CmdResult>;
  srcPeople(b: SourceBinding): Promise<ImportPreview | Fail>;
  srcPlan(kind: ListKind): Promise<WritePreview | Fail>;
  srcWrite(kind: ListKind): Promise<{ ok: true; text: string; file: string } | Fail>;
  // name: own file name (optional, else the default)
  srcNewFile(kind: ListKind, name?: string): Promise<NewFile | Fail | null>;
  srcStatus(): Promise<{ sources: SourceStatus[]; forms: FormOut[]; lost?: LostPath[]; madeDays?: { hkai?: string[]; outs?: string[] } }>;
  onSources(cb: (st: { sources: SourceStatus[]; forms: FormOut[]; lost?: LostPath[]; madeDays?: { hkai?: string[]; outs?: string[] } }) => void): () => void;
  onBusy(cb: (b: ExcelBusy) => void): () => void;
  /** L3.3a: rows of another desk went into the live database; the renderer calls `sync`. */
  onRemote(cb: () => void): () => void;
  formPick(form: FormKind): Promise<FormInfo | Fail | null>;
  formInfo(form: FormKind): Promise<FormInfo | Fail>;
  formSave(form: FormKind, b: FormBinding | null): Promise<CmdResult>;
  formDir(form: FormKind): Promise<string | null>;
  openPath(file: string): Promise<void>;
  printFile(file: string, sheet?: string | string[]): Promise<{ ok: true } | Fail>; // preview, no Excel (sheet: ticked)
  essoInfo(): Promise<EssoInfo>;
  essoDir(def?: string): Promise<string | null>; // folder dialog (archive or folder of the new ΕΣΣΟ)
  essoRoster(): Promise<ImportPreview | Fail | null>; // the Δυναμολόγιο of the new ΕΣΣΟ (preview, no import)
  essoStart(o: EssoStart): Promise<EssoResult>;
  essoPick(): Promise<EssoArchiveInfo | Fail | null>; // pick an ΕΣΣΟ archive folder to restore
  essoRestore(dir: string): Promise<{ ok: true } | Fail>; // restore and restart
  essoOpen(dir: string): Promise<void>;
  essoEndArchive(root: string, name: string): Promise<{ ok: true; dir: string } | Fail>; // PF.1: archive before «Τέλος ΕΣΣΟ…»
  // Forms (file: file name inside the folder «Πρότυπα εντύπων»)
  repUpload(kind: RepKind): Promise<{ ok: true; tpl: RepTpl; insp: TplInspect } | Fail | null>;
  repInspect(file: string, kind: RepKind, sheet?: string, head?: number, of?: import('../../core/reports/recTypes').RecOf): Promise<TplInspect | Fail>;
  repBuild(o: BuildOpts, kind: RepKind, file?: string): Promise<({ ok: true; file: string; mtime: number } & BuiltOut) | Fail>;
  repPreview(
    src: RepSource,
    r: Report,
    ids: (number | string)[],
    date: ISODate,
    raw?: boolean,
    opts?: { sample?: number },
  ): Promise<RepPreview | Fail>;
  layoutPreview(q: LayoutReq): Promise<LayoutPv | Fail>;
  formPreview(q: FormPvReq): Promise<FormPv | Fail>; // the same file as the export, as pages (the preview on the screen)
  // out 'sheet': writes a sheet into the Δυναμολόγιο/another Excel; confirm: same-name sheets the form did not make; exists: file of the day is there (opts.dup)
  repRun(
    r: Report,
    file: string,
    ids: (number | string)[],
    date: ISODate,
    print?: boolean,
    force?: boolean,
    opts?: { quiet?: boolean; again?: boolean; headId?: string; dup?: 'replace' | 'new' },
  ): Promise<RepRunResult>;
  repHist(id: string): Promise<RepHistEntry[]>; // history of versions: the last 10, newest first
  repTimes(id: string): Promise<Record<string, number>>; // random picks: times each came out in this ΕΣΣΟ
  repPickFile(): Promise<string | null>;
  repOpenTpl(file: string): Promise<void>;
  repFiles(files: string[]): Promise<Record<string, TplFile>>;
  repLast(): Promise<Record<string, string>>; // when each form last came out (id → «2026-10-19 09:12»)
}
declare global {
  interface Window {
    api: Api;
  }
}
