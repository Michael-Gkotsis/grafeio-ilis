// The worker end: the thread that runs the Excel jobs for client.ts, with the data the window has.
//
// Purpose: `FNS` (every job of the protocol, one to one with `WorkerFns`) and the message handler that applies the
//   ambient state, runs the job and answers with the result or the error.
// Does NOT: decide when a job runs (client.ts), start listening by itself (src/main/worker.ts, the esbuild entry of
//   `dist/main/worker.js`, calls `serve(parentPort)`; a test can call it with its own port), or rebuild errors
//   (errors.ts).
// Owner layer: main (architecture), `shared/worker`. Meant for a `worker_threads` Worker; no Electron.
// Why: heavy file work must not freeze the window. The state of the app arrives with a request only when it changed;
//   `applyAmbient` sets the clock, namesakes and unit kind the rules read implicitly (core/ambient.ts).
// Covering test: test/offload.test.ts, test/worker-protocol.test.ts (`FNS` keys equal `WorkerFns` keys).
import { stateFieldOf } from '../../../core/reports/xCols';
import { WORKER_AMBIENT, applyAmbient } from '../../../core/ambient';
import type { MessagePort } from 'worker_threads';
import path from 'path';
import { fillFroura, fillHkai, fillOuts, signMade } from '../../exports';
import { mergeFirstSheets, mergeSheets } from '../../xlsx';
import { writeGroupMonths } from '../../dutyMonthsWrite';
import { readBook, valuesHash } from '../../sources';
import { zipHash } from '../../ziphash';
import { modelOfFile, tryFill, xlsxBuffer } from '../../tplAdapt';
import { listModelOf, listTry } from '../../tplLists';
import { hkModelOf, mapModelOf, mapTry, sideModelOf } from '../../cellMapModel';
import { mapSource } from '../../cellMapCarry';
import { clashesOf, loadMirror, mergedOf, officeRowsOf } from '../db/mirror';
import { poolsOf } from '../db/pool';
import { applyChangesFile } from '../db/applyChanges';
import { printFile } from '../db/dataPrint';
import { peekJournal } from '../db/journalPeek';
import { commonDiffsOf } from '../db/common';
import { orderTryOn, ordersDoneOf } from '../db/orders';
import { runTableJob, runWhoJob } from '../db/tableRun';
import { makeFacts, staleFacts } from '../facts';
import { buildTemplate, fillReport, placeSheets, previewReport, previewTemplate } from '../../reports';
import type { AppState } from '../../../shared/domain';
import { xlLook } from '../../../shared/xlLook';
import { forBuild, withBuilt } from '../../../shared/reports';
import { ownBook } from '../../ownBook';
import { toWireError } from './errors';
import type { WireArgs, WorkerName, WorkerReply, WorkerRequest, WorkerResult } from './protocol';
import { buf } from './wire';

let state: AppState;
const nodeRequire: NodeRequire = require;
const excel = (): typeof import('../../excel') => nodeRequire(path.join(__dirname, 'excel.js'));

// opening a copy (`Store.load`) sets the clock and unit kind the rules read; the worker's own state gets them back
const keepAmbient = async <T>(job: Promise<T>): Promise<T> => {
  try {
    return await job;
  } finally {
    if (state) applyAmbient(state, WORKER_AMBIENT);
  }
};

/** The job table: for each name, the function the worker runs with the wire arguments (Buffers arrive as bytes). */
export const FNS: { [K in WorkerName]: (...args: WireArgs<K>) => Promise<WorkerResult<K>> } = {
  fillFroura: (tpl, d, phase, sheet, sigs, headId, cellMap) =>
    fillFroura(buf(tpl), state, d, phase, sheet, sigs, headId, cellMap),
  fillHkai: (tpl, d, opts) => fillHkai(buf(tpl), state, d, opts),
  fillOuts: (tpl, d, sheets, sigs, headId, cellMap) => fillOuts(buf(tpl), state, d, sheets, sigs, headId, cellMap),
  signMade: (data, form, marks, sigs, headId, date) => signMade(buf(data), state, form, marks, sigs, headId, date),
  mergeFirstSheets: (bufs, names, pick) => mergeFirstSheets(bufs.map(buf), names, pick),
  mergeSheets: (bufs, picks, names) => mergeSheets(bufs.map(buf), picks, names),
  fillReport: (tpl, r, ids, d, o) => fillReport(buf(tpl), state, r, ids, d, o),
  placeSheets: (target, out, pairs, mine) => placeSheets(buf(target), buf(out), pairs, mine),
  previewReport: (tpl, r, ids, d, pages, sample, saved, o) =>
    previewReport(buf(tpl), state, r, ids, d, pages, sample, saved, o),
  previewTemplate: (tpl, sheet) => previewTemplate(buf(tpl), sheet),
  previewBuilt: async (o0, r, ids, d, pages, sample, saved, many) => {
    const o = forBuild(o0, r);
    const b = await buildTemplate(o, r.kind, xlLook(state.settings), stateFieldOf(state));
    return previewReport(b.data, state, withBuilt(r, b, o), ids, d, pages, sample, saved, many);
  },
  zipHash: (b) => zipHash(buf(b)),
  valuesHash: (b) => valuesHash(buf(b)),
  readBook: (file, rows, cols) => readBook(file, rows, cols),
  // «Αντιστοίχιση…»: the file arrives as .xlsx (the main process converts an .xls once)
  tplModel: async (file, d, sheet) => (await modelOfFile(file, state, d, sheet)).model,
  tplTry: async (file, d, req) => {
    const m = await modelOfFile(file, state, d, req?.sheet);
    return tryFill(m.sheets, m.buf, state, d, req);
  },
  // lists of another unit (mapping): like tplModel / tplTry, so a big file does not freeze the window (check 25/11)
  listModel: async (file, form, sheet) => (await listModelOf(file, state, form, sheet)).model,
  listTry: async (file, form, d, req) => {
    const m = await listModelOf(file, state, form, req?.sheet);
    return listTry(m.sheets, m.buf, state, d, form, m.model.sheet, req);
  },
  // «Χάρτης…» (services form of another unit): the file with the proposals, and the trial of the draft for a day
  mapModel: (file, phase, sheet, ops, keepDir, moveTo, kind) =>
    mapModelOf(file, state, phase, sheet, ops, keepDir, moveTo, kind),
  hkModel: (file, sheet, keepDir, moveTo, ops) => hkModelOf(file, state, sheet, keepDir, moveTo, ops),
  // another sheet of the same file, as it is (step 5)
  sideModel: (file, phase, sheet, kind) => sideModelOf(file, state, phase, sheet, kind),
  // «Το αρχείο άλλαξε»: with which file and which map the export fills the unit's form
  mapSource: (dir, name, tpl, kind, phase) => mapSource(dir, name, buf(tpl), state, kind, phase),
  mapTry: async (file, req) => mapTry(await xlsxBuffer(file), state, req),
  writeGroup: (jobs, today, opts) => writeGroupMonths(jobs, state, today, opts),
  // ExcelJS (heavy): loaded only when needed, as in the main process
  dutyCheck: (ym) => excel().dutyCheck(state, ym),
  ownBook: (what, date, arg) => ownBook(excel(), state, what, date, arg),
  analysisBook: (title, parts, date) => excel().analysisBook(title, parts, date, state),
  // office levels: copies of the offices below are read, never written
  mirrorState: (dir, wasm, id) => keepAmbient(loadMirror(dir, wasm, id)),
  journalPeek: (wasm, file, ack, withMark) => peekJournal(wasm, file, ack, withMark),
  dataPrint: (wasm, file, up) => printFile(wasm, file, up),
  applyChanges: (wasm, live, rows, mark) => applyChangesFile(wasm, live, rows, mark),
  orderTry: (dir, wasm, id, cmd, today) => keepAmbient(orderTryOn(dir, wasm, id, cmd, today)),
  ordersDone: (wasm, file) => ordersDoneOf(wasm, file),
  orgCommon: (dir, wasm, children, ours) => keepAmbient(commonDiffsOf(dir, wasm, children, ours)),
  officeRows: (dir, wasm, children, date, remindDays, below) =>
    keepAmbient(officeRowsOf(dir, wasm, children, date, remindDays, below)),
  orgClashes: (dir, wasm, children, today, below, own) =>
    keepAmbient(clashesOf(dir, wasm, children, today, below, own)),
  orgPool: (dir, wasm, children, today, selfId, below, own) =>
    keepAmbient(poolsOf(dir, wasm, children, today, selfId, below, own)),
  makeFacts: (dir, wasm, id, today) => keepAmbient(makeFacts(dir, wasm, id, today)),
  staleFacts: async (dir, children, today) => staleFacts(dir, children, today),
  mergedState: (dir, wasm, children, org, counted) =>
    keepAmbient(
      mergedOf(dir, wasm, children, state.settings, {
        org,
        rules: state.rules,
        ownFields: state.ownFields,
        ...(counted && { state }),
      }),
    ),
  // «Αναλύσεις»: a table is computed here, never in the window thread; a loaded copy stays in memory (db/copyStates.ts)
  tableRun: (scope, dir, wasm, children, def, when) =>
    keepAmbient(runTableJob(scope, { dir, wasm, children }, state, def, when)),
  tableWho: (scope, dir, wasm, children, def, row, col, when) =>
    keepAmbient(runWhoJob(scope, { dir, wasm, children }, state, def, row, col, when)),
};

/**
 * Answers the requests that arrive on `port` (in the worker thread: its `parentPort`). One reply per request, with the
 * result or, when the job throws (or the result cannot be cloned), the error in its wire form.
 */
export function serve(port: MessagePort): void {
  const run = async <K extends WorkerName>(m: WorkerRequest<K>) => {
    try {
      const reply: WorkerReply = { id: m.id, ok: true, r: await FNS[m.fn](...m.args) };
      port.postMessage(reply);
    } catch (e) {
      // class names are lost in minify: the kind of the error is found with instanceof (errors.ts)
      const reply: WorkerReply = { id: m.id, ok: false, err: toWireError(e) };
      port.postMessage(reply);
    }
  };
  port.on('message', async (m: WorkerRequest) => {
    if (m.state) {
      state = m.state;
      applyAmbient(state, WORKER_AMBIENT);
    }
    await run(m);
  });
}
