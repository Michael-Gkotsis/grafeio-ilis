// Το νήμα των Excel (offload.ts): ό,τι βαρύ γίνεται με τα αρχεία, με τα ίδια δεδομένα που έχει το παράθυρο.
import { clockOf } from '../shared/dates';
import { parentPort } from 'worker_threads';
import path from 'path';
import { fillFroura, fillHkai, fillOuts, signMade, TemplateError } from './exports';
import { LockedError, ChangedError } from './files';
import { mergeFirstSheets, mergeSheets } from './xlsx';
import { OldFormatError, readBook, valuesHash, writeGroup } from './sources';
import { zipHash } from './ziphash';
import { buildTemplate, fillReport, placeSheets, previewReport, previewTemplate } from './reports';
import type { AppState } from '../shared/domain';
import { xlLook } from '../shared/xlLook';
import { forBuild, withBuilt } from '../shared/reports';
import { modelOfFile, tryFill } from './tplAdapt';
import { listModelOf, listTry } from './tplLists';
import { hkModelOf, mapModelOf, mapSource, mapTry, sideModelOf } from './cellMapModel';
import { xlsxBuffer } from './tplAdapt';

const nodeRequire: NodeRequire = require;
let state: AppState;
const buf = (v: any) => (v instanceof Uint8Array && !Buffer.isBuffer(v) ? Buffer.from(v.buffer, v.byteOffset, v.byteLength) : v);
const FNS: Record<string, (...a: any[]) => Promise<unknown>> = {
  fillFroura: (tpl, d, phase, sheet, sigs, headId, cellMap) => fillFroura(buf(tpl), state, d, phase, sheet, sigs, headId, cellMap),
  fillHkai: (tpl, d, opts) => fillHkai(buf(tpl), state, d, opts),
  fillOuts: (tpl, d, sheets, sigs, headId, cellMap) => fillOuts(buf(tpl), state, d, sheets, sigs, headId, cellMap),
  signMade: (data, form, marks, sigs, headId, date) => signMade(buf(data), state, form, marks, sigs, headId, date),
  mergeFirstSheets: (bufs: Uint8Array[], names, pick) => mergeFirstSheets(bufs.map(buf), names, pick),
  mergeSheets: (bufs: Uint8Array[], picks, names) => mergeSheets(bufs.map(buf), picks, names),
  fillReport: (tpl, r, ids, d, o) => fillReport(buf(tpl), state, r, ids, d, o),
  placeSheets: (target, out, pairs, mine) => placeSheets(buf(target), buf(out), pairs, mine),
  previewReport: (tpl, r, ids, d, pages, sample, saved) => previewReport(buf(tpl), state, r, ids, d, pages, sample, saved),
  previewTemplate: (tpl, sheet) => previewTemplate(buf(tpl), sheet),
  previewBuilt: async (o0, r, ids, d, pages, sample, saved) => { const o = forBuild(o0, r); const b = await buildTemplate(o, r.kind, xlLook(state.settings)); return previewReport(b.data, state, withBuilt(r, b, o), ids, d, pages, sample, saved); },
  zipHash: b => zipHash(buf(b)),
  valuesHash: b => valuesHash(buf(b)),
  readBook: (file, rows, cols) => readBook(file, rows, cols),
  // «Αντιστοίχιση…»: το αρχείο έρχεται ήδη .xlsx (η μετατροπή του .xls γίνεται στο main, μία φορά)
  tplModel: async (file, d, sheet) => (await modelOfFile(file, state, d, sheet)).model,
  tplTry: async (file, d, req) => { const m = await modelOfFile(file, state, d, req?.sheet); return tryFill(m.sheets, m.buf, state, d, req); },
  // λίστες άλλης μονάδας (Αντιστοίχιση): όπως το tplModel/tplTry, ώστε ένα μεγάλο αρχείο να μην παγώνει το παράθυρο (έλεγχος 25/11)
  listModel: async (file, form, sheet) => (await listModelOf(file, state, form, sheet)).model,
  listTry: async (file, form, d, req) => { const m = await listModelOf(file, state, form, req?.sheet); return listTry(m.sheets, m.buf, state, d, form, m.model.sheet, req); },
  // «Χάρτης…» (Υπηρεσίες): το αρχείο και οι προτάσεις, και η δοκιμή του πρόχειρου με μια μέρα
  mapModel: (file, phase, sheet, ops, keepDir, moveTo, kind) => mapModelOf(file, state, phase, sheet, ops, keepDir, moveTo, kind),
  hkModel: (file, sheet, keepDir, moveTo, ops) => hkModelOf(file, state, sheet, keepDir, moveTo, ops),
  sideModel: (file, phase, sheet, kind) => sideModelOf(file, state, phase, sheet, kind),
  mapSource: (dir, name, tpl, kind, phase) => mapSource(dir, name, buf(tpl), state, kind, phase),
  mapTry: async (file, req) => mapTry(await xlsxBuffer(file), state, req),
  writeGroup: (jobs, today, opts) => writeGroup(jobs, state, today, opts),
  // ExcelJS (βαρύ): φορτώνεται μόνο αν χρειαστεί, όπως στο main
  dutyCheck: ym => (nodeRequire(path.join(__dirname, 'excel.js')) as typeof import('./excel')).dutyCheck(state, ym)
};
parentPort!.on('message', async (m: { id: number; fn: string; args: unknown[]; state?: AppState }) => {
  if (m.state) { state = m.state; clockOf(state.settings); }
  try { parentPort!.postMessage({ id: m.id, ok: true, r: await FNS[m.fn](...m.args) }); }
  catch (e: any) {
    // τα ονόματα των κλάσεων χάνονται στο minify: το είδος του λάθους με instanceof
    const name = e instanceof LockedError ? 'LockedError' : e instanceof ChangedError ? 'ChangedError' : e instanceof TemplateError ? 'TemplateError' : e instanceof OldFormatError ? 'OldFormatError' : 'Error';
    parentPort!.postMessage({ id: m.id, ok: false, err: { name, message: e?.message || String(e), file: e?.file } });
  }
});
