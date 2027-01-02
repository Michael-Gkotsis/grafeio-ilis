// The typed contract between the main process and the Excel worker thread.
//
// Purpose: `WorkerFns` (every function the worker runs, with the exact arguments `off(...)` sends and the result it
//   gets back), the request and reply messages (`WorkerRequest`, `WorkerReply`) and the shape an error takes on the
//   wire (`WireError`). Both ends (client.ts and host.ts) are typed from this one file.
// Does NOT: contain runtime code (types only, so importing it adds nothing to a bundle), run anything, or know how an
//   error is rebuilt (errors.ts).
// Owner layer: main (architecture), `shared/worker`. Imports only types of the engines and of the shared domain.
// Why: before Phase 4.9b `off(fn: string, args: unknown[], ...)` and `FNS: Record<string, untyped function>` let a
//   wrong name, a wrong argument or a wrong result type compile. The signatures below are taken from the real
//   functions (`Parameters<>`/`ReturnType<>`), so the compiler now checks every `off(...)` call site against them.
// Wire rules: the app state is NEVER an argument (it travels in `WorkerRequest.state`, only when it changed, and the
//   host puts it back as the second argument of the engines that need it). A `Buffer` crosses the thread boundary as
//   a plain `Uint8Array` (structured clone), so the host side types them as `Uint8Array` (`WireArgs`) and turns them
//   back into Buffers; results come back as Buffers again, one level deep (wire.ts).
// Covering test: test/worker-protocol.test.ts (types and runtime), test/offload.test.ts (the worker end to end).
import type { OwnField } from '../../../core/model/ownField';
import type { AppState } from '../../../shared/domain';
import type { ISODate } from '../../../shared/dates';
import type { forBuild } from '../../../core/reports/builder';
import type { analysisBook, dutyCheck } from '../../excel';
import type { MadeArg, OwnBook, OwnBookKind } from '../../ownBook';
import type { fillFroura, fillHkai, fillOuts, signMade } from '../../exports';
import type { mergeFirstSheets, mergeSheets } from '../../xlsx';
import type { readBook, valuesHash, writeGroup } from '../../sources';
import type { fillReport, placeSheets, previewReport, previewTemplate } from '../../reports';
import type { zipHash } from '../../ziphash';
import type { modelOfFile, tryFill } from '../../tplAdapt';
import type { listModelOf, listTry } from '../../tplLists';
import type { hkModelOf, mapModelOf, mapTry, sideModelOf } from '../../cellMapModel';
import type { mapSource } from '../../cellMapCarry';
import type { BelowOffice, ChangeRow, ChildOffice, OrgFile, ClashOffice, PoolBelow, Seq } from '../../../core/org';
import type { DataPrint } from '../../../core/org';
import type { applyChangesFile } from '../db/applyChanges';
import type { printFile } from '../db/dataPrint';
import type { peekJournal } from '../db/journalPeek';
import type { commonDiffsOf } from '../db/common';
import type { orderTryOn, ordersDoneOf } from '../db/orders';
import type { clashesOf, loadMirror, officeRowsOf } from '../db/mirror';
import type { poolsOf } from '../db/pool';
import type { makeFacts, staleFacts } from '../facts';
import type { runTableJob, runWhoJob } from '../db/tableRun';

/** Drops the app state (the 2nd parameter of an engine): `[tpl, state, ...rest]` becomes `[tpl, ...rest]`. */
type DropState<A extends unknown[]> = A extends [infer First, AppState, ...infer Rest] ? [First, ...Rest] : never;
/** The parameters after the template and the app state: `[tpl, state, ...rest]` gives `rest`. */
type AfterTemplateAndState<A extends unknown[]> = A extends [unknown, AppState, ...infer Rest] ? Rest : never;
type FillReportArgs = Parameters<typeof fillReport>;
type PreviewReportArgs = Parameters<typeof previewReport>;

/**
 * Every function the Excel worker runs, as the caller sees it: the arguments `off(name, args, ...)` takes (Buffers as
 * Buffers, no app state) and the result it resolves to. The host table (`host.ts`) is typed from this, one to one.
 */
export interface WorkerFns {
  fillFroura: (...a: DropState<Parameters<typeof fillFroura>>) => ReturnType<typeof fillFroura>;
  fillHkai: (...a: DropState<Parameters<typeof fillHkai>>) => ReturnType<typeof fillHkai>;
  fillOuts: (...a: DropState<Parameters<typeof fillOuts>>) => ReturnType<typeof fillOuts>;
  signMade: (...a: DropState<Parameters<typeof signMade>>) => ReturnType<typeof signMade>;
  mergeFirstSheets: (...a: Parameters<typeof mergeFirstSheets>) => ReturnType<typeof mergeFirstSheets>;
  mergeSheets: (...a: Parameters<typeof mergeSheets>) => ReturnType<typeof mergeSheets>;
  /** The worker passes the first five parameters only: `pv` (the preview options) is not part of the wire. */
  fillReport: (
    tpl: FillReportArgs[0],
    r: FillReportArgs[2],
    ids: FillReportArgs[3],
    d: FillReportArgs[4],
    o?: FillReportArgs[5],
  ) => ReturnType<typeof fillReport>;
  placeSheets: (...a: Parameters<typeof placeSheets>) => ReturnType<typeof placeSheets>;
  previewReport: (...a: DropState<PreviewReportArgs>) => ReturnType<typeof previewReport>;
  /** The worker passes `tpl` and `sheet` only: the default `pages` (1) applies. */
  previewTemplate: (
    tpl: Parameters<typeof previewTemplate>[0],
    sheet: Parameters<typeof previewTemplate>[1],
  ) => ReturnType<typeof previewTemplate>;
  /** Builds the template from the wizard's choices (`BuildOpts`), then previews it like `previewReport`. */
  previewBuilt: (
    build: Parameters<typeof forBuild>[0],
    ...a: AfterTemplateAndState<PreviewReportArgs>
  ) => ReturnType<typeof previewReport>;
  zipHash: (...a: Parameters<typeof zipHash>) => ReturnType<typeof zipHash>;
  valuesHash: (...a: Parameters<typeof valuesHash>) => ReturnType<typeof valuesHash>;
  // the converters of the 4th argument of `readBook` are functions: they never cross the wire
  readBook: (...a: [file: string, maxRows?: number, maxCols?: number]) => ReturnType<typeof readBook>;
  writeGroup: (...a: DropState<Parameters<typeof writeGroup>>) => ReturnType<typeof writeGroup>;
  /** The mapping screen's model of an .xlsx file (an .xls is converted in the main process first): `[file, d, sheet?]`. */
  tplModel: (file: string, d: ISODate, sheet?: string) => Promise<Awaited<ReturnType<typeof modelOfFile>>['model']>;
  /** The trial fill of the mapping screen on an .xlsx file: `[file, d, req]`. */
  tplTry: (file: string, d: ISODate, req: Parameters<typeof tryFill>[4]) => ReturnType<typeof tryFill>;
  /** The model of the list mapping of another unit (the file path as it is: `listModelOf` converts an .xls): `[file, form, sheet?]`. */
  listModel: (
    file: string,
    form: 'froura' | 'outs',
    sheet?: string,
  ) => Promise<Awaited<ReturnType<typeof listModelOf>>['model']>;
  /** The trial fill of the list mapping: `[file, form, d, req]`. */
  listTry: (
    file: string,
    form: 'froura' | 'outs',
    d: ISODate,
    req: Parameters<typeof listTry>[6],
  ) => ReturnType<typeof listTry>;
  /**
   * The model of the screen «Χάρτης…» with the bytes of the file (`mapModelOf` converts an .xls):
   * `[file, phase, sheet?, ops?, keepDir?, moveTo?, kind?]`. `keepDir` = the folder «Πρότυπα εντύπων» (the kept copies
   * of «Το αρχείο άλλαξε»); `moveTo` = carry the earlier map onto `sheet`; `kind` = `outs` for the Εξοδούχοι file.
   */
  mapModel: (
    file: string,
    phase: Parameters<typeof mapModelOf>[2],
    sheet?: string,
    ops?: Parameters<typeof mapModelOf>[4],
    keepDir?: string,
    moveTo?: boolean,
    kind?: Parameters<typeof mapModelOf>[7],
  ) => ReturnType<typeof mapModelOf>;
  /** Another sheet of the same file for the screen «Χάρτης…», as it is: `[file, phase, sheet, kind?]`. */
  sideModel: (
    file: string,
    phase: Parameters<typeof sideModelOf>[2],
    sheet: string,
    kind?: Parameters<typeof sideModelOf>[4],
  ) => ReturnType<typeof sideModelOf>;
  /** The model of the screen «Χάρτης…» for an ΗΚΑΙ form, with the bytes of the file: `[file, sheet?, keepDir?, moveTo?]`. */
  hkModel: (
    file: string,
    sheet?: string,
    keepDir?: string,
    moveTo?: boolean,
    ops?: Parameters<typeof hkModelOf>[5],
  ) => ReturnType<typeof hkModelOf>;
  /** With which file and which map the export fills the unit's form: `[dir, name, tpl, kind, phase?]`. */
  mapSource: (
    dir: string,
    name: string,
    tpl: Buffer,
    kind: Parameters<typeof mapSource>[4],
    phase?: Parameters<typeof mapSource>[5],
  ) => ReturnType<typeof mapSource>;
  /** The trial of the draft of a map on the file: `[file, req]`. */
  mapTry: (file: string, req: Parameters<typeof mapTry>[2]) => ReturnType<typeof mapTry>;
  /** `ym` is `YYYY-MM`. Runs `excel.dutyCheck(state, ym)`; ExcelJS is loaded in the worker on first use only. */
  dutyCheck: (ym: Parameters<typeof dutyCheck>[1]) => ReturnType<typeof dutyCheck>;
  /** One of the app's own Excel books, before the signatures (ownBook.ts): `[what, date, arg?]`. */
  ownBook: (what: OwnBookKind, date: ISODate, arg?: MadeArg) => Promise<OwnBook>;
  /** The Excel of the page «Αναλύσεις»: `[title, parts, date]`. */
  analysisBook: (
    title: string,
    parts: Parameters<typeof analysisBook>[1],
    date: ISODate,
  ) => ReturnType<typeof analysisBook>;
  /** The state of the copy of office `id` in `<dir>/orgs`; never written (db/mirror.ts): `[dir, wasm, id]`. */
  mirrorState: (dir: string, wasm: string, id: string) => ReturnType<typeof loadMirror>;
  /** The journal head and rows of a database file for a package: `[wasm, file, ack?]` (L2.6). */
  journalPeek: (wasm: string, file: string, ack?: Seq, withMark?: boolean) => ReturnType<typeof peekJournal>;
  /** The fingerprint of the travelling data of a database file, with the head of its journal. */
  dataPrint: (wasm: string, file: string, up?: boolean) => ReturnType<typeof printFile>;
  /** Puts the rows of a package of changes into the copy file: `[wasm, file, rows]`; null = done, else the reason (L2.6). */
  applyChanges: (
    wasm: string,
    live: string,
    rows: ChangeRow[],
    mark?: DataPrint,
  ) => ReturnType<typeof applyChangesFile>;
  /** L3.5a: the dry run of an order on the copy of office `id`: `[dir, wasm, id, cmd, today]`. */
  orderTry: (
    dir: string,
    wasm: string,
    id: string,
    cmd: Parameters<typeof orderTryOn>[3],
    today: ISODate,
  ) => ReturnType<typeof orderTryOn>;
  /** L3.5a: the ids of the orders a copy file says it did (its kv «ordersIn»): `[wasm, file]`. */
  ordersDone: (wasm: string, file: string) => ReturnType<typeof ordersDoneOf>;
  /** One line per child office for a day: `[dir, wasm, children, date, remindDays, below?]` (L5.4: `below` = the offices two or more steps down). */
  officeRows: (
    dir: string,
    wasm: string,
    children: ChildOffice[],
    date: ISODate,
    remindDays: number,
    below?: BelowOffice[],
  ) => ReturnType<typeof officeRowsOf>;
  /** The common settings that differ in the copies: `[dir, wasm, children, ours]`. */
  orgCommon: (
    dir: string,
    wasm: string,
    children: ChildOffice[],
    ours: Parameters<typeof commonDiffsOf>[3],
  ) => ReturnType<typeof commonDiffsOf>;
  /** L3.6: the ΑΣΜ in the strength of two offices below: `[dir, wasm, children, today, below?]`. */
  orgClashes: (
    dir: string,
    wasm: string,
    children: ChildOffice[],
    today: ISODate,
    below?: BelowOffice[],
    own?: ClashOffice,
  ) => ReturnType<typeof clashesOf>;
  /** L4.2: the pools of the offices below (cache files): `[dir, wasm, children, today, selfId]`. */
  orgPool: (
    dir: string,
    wasm: string,
    children: ChildOffice[],
    today: ISODate,
    selfId: string,
    below?: PoolBelow[],
    own?: OwnField[],
  ) => ReturnType<typeof poolsOf>;
  /** Makes the facts copy (day numbers) of office `id` for the window of `today`: `[dir, wasm, id, today]`. */
  makeFacts: (dir: string, wasm: string, id: string, today: ISODate) => ReturnType<typeof makeFacts>;
  /** The ids of the children whose facts copy is missing or old: `[dir, children, today]`. */
  staleFacts: (dir: string, children: ChildOffice[], today: ISODate) => Promise<ReturnType<typeof staleFacts>>;
  /** The merged state of the copies of `children`, with the settings of the worker's own state (and that state itself when `counted`): `[dir, wasm, children, org, counted]`. */
  mergedState: (
    dir: string,
    wasm: string,
    children: ChildOffice[],
    org: OrgFile,
    counted: boolean,
  ) => Promise<AppState>;
  /** One table of the page «Αναλύσεις»: `[scope, dir, wasm, children, def, when]`. */
  tableRun: (
    scope: Parameters<typeof runTableJob>[0],
    dir: string,
    wasm: string,
    children: ChildOffice[],
    def: Parameters<typeof runTableJob>[3],
    when: Parameters<typeof runTableJob>[4],
  ) => ReturnType<typeof runTableJob>;
  /** The list behind one number of that table: `[scope, dir, wasm, children, def, row, col, when]`. */
  tableWho: (
    scope: Parameters<typeof runWhoJob>[0],
    dir: string,
    wasm: string,
    children: ChildOffice[],
    def: Parameters<typeof runWhoJob>[3],
    row: string,
    col: string,
    when: Parameters<typeof runWhoJob>[6],
  ) => ReturnType<typeof runWhoJob>;
}

/** The name of a worker function. */
export type WorkerName = keyof WorkerFns;
/** The arguments `off(name, args, ...)` takes for `K`. */
export type WorkerArgs<K extends WorkerName> = Parameters<WorkerFns[K]>;
/** What `off(name, ...)` resolves to for `K`. */
export type WorkerResult<K extends WorkerName> = Awaited<ReturnType<WorkerFns[K]>>;

/** A `Buffer` becomes a `Uint8Array` on the wire; arrays and tuples are mapped element by element. */
type Wire<T> = T extends Buffer ? Uint8Array : T extends readonly unknown[] ? { [I in keyof T]: Wire<T[I]> } : T;
/** The arguments of `K` as the host receives them (Buffers are plain `Uint8Array`s). */
export type WireArgs<K extends WorkerName> = Wire<WorkerArgs<K>>;

/**
 * One call to the worker. `id` pairs the reply; `state` is present only when it differs from the one the worker has
 * (the client remembers what it sent last).
 */
export interface WorkerRequest<K extends WorkerName = WorkerName> {
  id: number;
  fn: K;
  args: WireArgs<K>;
  state?: AppState;
}

/** An error as it crosses the thread boundary: `name` is one of the `ERROR_KINDS` names or `'Error'`. */
export interface WireError {
  name: string;
  message: string;
  /** Only `LockedError` and `ChangedError` carry it (the path of the file). */
  file?: string;
}

/** The answer to one `WorkerRequest`: the result (`ok: true`) or the error (`ok: false`). */
export type WorkerReply = { id: number; ok: true; r: unknown } | { id: number; ok: false; err: WireError };
