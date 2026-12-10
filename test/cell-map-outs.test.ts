// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// Χάρτης προτύπου, βήμα 5β: το αρχείο Εξοδούχων ΑΛΛΗΣ μονάδας με χάρτη (kind 'outs'). Προτάσεις από την ανίχνευση του εντύπου της εφαρμογής (cellMapOuts.ts),
// εξαγωγή μόνο στα κελιά του χάρτη (fillOuts → fillByMap), αρχείο που η εφαρμογή δεν διαβάζει σταματά και δεν γράφει τίποτα, και η οθόνη «Χάρτης…» για form 'outs'.
// Μόνο φτιαχτά έντυπα και ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fakeState } from './fixtures';
import { draftMap, mapModelOf, mapTry, sideModelOf } from '../src/main/cellMapModel';
import { mapSource } from '../src/main/cellMapCarry';
import { keepCopy } from '../src/main/shared/forms/cellMapKeep';
import { proposeOuts } from '../src/main/cellMapOuts';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { fillOuts, outsAndStay, outsNote, TemplateError } from '../src/main/exports';
import { UnknownFormError } from '../src/main/shared/forms/unknownForm';
import { previewOf } from '../src/main/features/print/formPreview';
import { cellMapFor, cellMapsOf, type CellMap, type MapSlot } from '../src/core/excel-in/cellMap';
import { listGroups } from '../src/core/excel-in/cellMapLists';
import type { MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import { fullName } from '../src/core/model/person';
import type { AppState } from '../src/core/model/state';
import type { Status } from '../src/core/model/status';
import { rankTxt } from '../src/core/people/ranks';
import { CellMapBody, CellMapDialog, whyNotReady, type BodyProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-16'; const T = fs.readFileSync(path.join(__dirname, '..', 'templates', 'exodouxoi.xlsx'));
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmouts-'));
const dirOf = (name: string) => { const d = path.join(tmp, name); fs.mkdirSync(d, { recursive: true }); return d; };
const put = (dir: string, name: string, buf: Buffer) => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
const thin = { style: 'thin' as const }; const box = (ws: ExcelJS.Worksheet, r: number, c: number) => { ws.getCell(r, c).border = { top: thin, left: thin, right: thin, bottom: thin }; };
const up = (t: string) => t.toUpperCase();
const st = (pid: number, type: Status['type'], from = D, to = D): Status => ({ id: 's' + pid + type, pid, type, from, to } as Status);
// μέρα με 5 εξοδούχους και έναν σε άδεια
const day = (): AppState => { const s = fakeState(40); return { ...s, statuses: [st(4, 'OUT'), st(9, 'OUT'), st(12, 'DN'), st(15, 'OUT'), st(17, 'OUT'), st(20, 'LEAVE', '2026-11-10', '2026-11-25')] }; };
const HEAD = ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΟΝΟΜΑ', 'ΘΑΛΑΜΟΣ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'];
function listSheet(wb: ExcelJS.Workbook, name: string, title: string, rows: number, top = 1): ExcelJS.Worksheet {
  const ws = wb.getWorksheet(name) || wb.addWorksheet(name); ws.getCell(top, 1).value = title;
  HEAD.forEach((t, j) => { ws.getCell(top + 2, 1 + j).value = t; });
  for (let r = top + 3; r < top + 3 + rows; r++) for (let c = 1; c <= 6; c++) box(ws, r, c);
  return ws;
}
// Α: έντυπο άλλης μονάδας που η ανίχνευση διαβάζει: φύλλο «ΕΞΟΔΟΥΧΟΙ» (3 γραμμές 4–6, σύνολο με τύπο στη γραμμή 7, τόπος και υπογραφή) και φύλλο «ΠΑΡΑΜΕΝΟΝΤΕΣ» (4 γραμμές)
async function formA(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = listSheet(wb, 'ΕΞΟΔΟΥΧΟΙ', 'ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ ΤΗΣ 01/01/2026', 3);
  ws.getCell('B7').value = 'ΣΥΝΟΛΟ'; ws.getCell('C7').value = { formula: 'COUNTA(C4:C6)' }; ws.getCell('E9').value = 'Ο ΔΙΟΙΚΗΤΗΣ'; ws.pageSetup.printArea = 'A1:F9';
  listSheet(wb, 'ΠΑΡΑΜΕΝΟΝΤΕΣ', 'ΠΑΡΑΜΕΝΟΝΤΕΣ ΤΗΣ 01/01/2026', 4);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
// Β: ένα φύλλο με τις δύο λίστες, τη μία κάτω από την άλλη
async function formB(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); listSheet(wb, 'ΦΥΛΛΟ', 'ΕΞΟΔΟΥΧΟΙ 01/01/2026', 2); listSheet(wb, 'ΦΥΛΛΟ', 'ΠΑΡΑΜΕΝΟΝΤΕΣ 01/01/2026', 2, 9);
  return Buffer.from(await wb.xlsx.writeBuffer());
}
// Γ: διάταξη που η ανίχνευση δεν διαβάζει (δικές της λέξεις στις επικεφαλίδες)
async function formC(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΑΔΕΙΕΣ ΕΞΟΔΟΥ'); ws.getCell('A1').value = 'ΟΠΛΙΤΕΣ ΕΚΤΟΣ ΣΤΡΑΤΟΠΕΔΟΥ'; ws.getCell('B3').value = 'ΟΠΛΙΤΗΣ'; ws.getCell('D3').value = 'ΣΧΟΛΙΑ';
  for (let r = 4; r <= 6; r++) { box(ws, r, 2); box(ws, r, 4); } ws.getCell('B8').value = 'Ο ΕΠΟΠΤΗΣ';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
type Got = Map<string, { v: unknown; f?: string }>;
async function read(buf: Buffer): Promise<Got> {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as unknown as ArrayBuffer); const got: Got = new Map();
  wb.eachSheet(ws => ws.eachRow({ includeEmpty: false }, row => row.eachCell({ includeEmpty: false }, c => { const f = (c.value as { formula?: string })?.formula; const v = f ? undefined : c.value; if (v != null || f) got.set(ws.name + '|' + c.address, { v, ...(f ? { f } : {}) }); })));
  return got;
}
const list = (slots: MapSlot[], state: string) => slots.filter((x): x is MapSlot & { t: 'list' } => x.t === 'list' && x.state === state);
const outsModel = (f: string, s: AppState, keep?: string) => mapModelOf(f, s, 'sven', undefined, undefined, keep, undefined, 'outs');
const withMap = (s: AppState, m: CellMap): AppState => ({ ...s, settings: { ...s.settings, cellMaps: [m] } });

describe('Εξοδούχοι με χάρτη: προτάσεις', () => {
  it('έντυπο που η ανίχνευση διαβάζει: οι γραμμές της λίστας γίνονται προτάσεις με τη στήλη τους, ο τίτλος κείμενο με τη μέρα· το φύλλο «ΠΑΡΑΜΕΝΟΝΤΕΣ» δίνει τους παραμένοντες', async () => {
    const buf = await formA(); const f = put(dirOf('a'), 'exod.xlsx', buf); const s = day();
    const { model } = await outsModel(f, s);
    expect(model).toMatchObject({ ok: true, kind: 'outs', sheet: 'ΕΞΟΔΟΥΧΟΙ', sheets: ['ΕΞΟΔΟΥΧΟΙ', 'ΠΑΡΑΜΕΝΟΝΤΕΣ'], hash: tplHash(buf), saved: null });
    const l = list(model.props, 'out:OUT'); expect(l).toHaveLength(18);
    expect(l.filter(x => x.i === 1).map(x => x.ref + ':' + x.part).sort()).toEqual(['A5:aa', 'B5:rank', 'C5:last', 'D5:first', 'E5:room', 'F5:note']);
    expect(model.props.filter(x => x.t === 'text')).toEqual([{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ ΤΗΣ {date}' }]);
    expect(model.props.some(x => /7$/.test(x.ref))).toBe(false);   // η γραμμή του συνόλου δεν είναι γραμμή της λίστας
    const side = (await sideModelOf(f, s, 'sven', 'ΠΑΡΑΜΕΝΟΝΤΕΣ', 'outs')).model;
    expect(side).toMatchObject({ kind: 'outs', side: true, sheet: 'ΠΑΡΑΜΕΝΟΝΤΕΣ' }); expect(list(side.props, 'out:STAY')).toHaveLength(24); expect(list(side.props, 'out:OUT')).toHaveLength(0);
    expect(side.props.filter(x => x.t === 'text')).toEqual([{ ref: 'A1', t: 'text', text: 'ΠΑΡΑΜΕΝΟΝΤΕΣ ΤΗΣ {date}' }]);
  });
  it('ένα φύλλο με τις δύο λίστες: χωρίζονται στον τίτλο της δεύτερης', async () => {
    const buf = await formB(); const props = await proposeOuts(buf, 'ΦΥΛΛΟ', 'ΑΘΗΝΑ', 'out:OUT');
    expect(list(props, 'out:OUT').map(x => x.ref).filter(a => /^C/.test(a))).toEqual(['C4', 'C5']); expect(list(props, 'out:STAY').map(x => x.ref).filter(a => /^C/.test(a))).toEqual(['C12', 'C13']);
    expect(props.filter(x => x.t === 'text').map(x => x.ref).sort()).toEqual(['A1', 'A9']);
  });
  it('άλλο φύλλο χωρίς λέξη που λέει ποια λίστα είναι: καμία πρόταση· «ΘΑΛΑΜΟΣ 3»: η λίστα του θαλάμου· διάταξη που δεν διαβάζεται: καμία πρόταση', async () => {
    const wb = new ExcelJS.Workbook(); listSheet(wb, 'ΛΙΣΤΑ', 'ΟΝΟΜΑΣΤΙΚΗ ΚΑΤΑΣΤΑΣΗ', 2); listSheet(wb, 'ΘΑΛΑΜΟΣ 3', 'ΟΝΟΜΑΣΤΙΚΗ ΚΑΤΑΣΤΑΣΗ', 2); const buf = Buffer.from(await wb.xlsx.writeBuffer());
    expect(await proposeOuts(buf, 'ΛΙΣΤΑ', 'ΑΘΗΝΑ')).toEqual([]); expect(list(await proposeOuts(buf, 'ΛΙΣΤΑ', 'ΑΘΗΝΑ', 'out:OUT'), 'out:OUT')).toHaveLength(12);
    expect(list(await proposeOuts(buf, 'ΘΑΛΑΜΟΣ 3', 'ΑΘΗΝΑ'), 'room:3')).toHaveLength(12);
    expect(await proposeOuts(await formC(), 'ΑΔΕΙΕΣ ΕΞΟΔΟΥ', 'ΑΘΗΝΑ', 'out:OUT')).toEqual([]);
    const c = await outsModel(put(dirOf('c0'), 'adeies.xlsx', await formC()), day()); expect(c.model.props).toEqual([]); expect(c.model.texts.B3).toBe('ΟΠΛΙΤΗΣ');
  });
});

describe('Εξοδούχοι με χάρτη: εξαγωγή', () => {
  async function ready(name: string, more: Partial<CellMap> = {}) {
    const buf = await formA(); const dir = dirOf(name); const f = put(dir, 'exod.xlsx', buf); const s0 = day();
    const main = (await outsModel(f, s0)).model; const side = (await sideModelOf(f, s0, 'sven', 'ΠΑΡΑΜΕΝΟΝΤΕΣ', 'outs')).model;
    const slots = [...main.props, ...side.props.map(x => ({ ...x, sheet: 'ΠΑΡΑΜΕΝΟΝΤΕΣ' }))];
    const m = draftMap({ kind: 'outs', sheet: main.sheet, phase: 'sven', slots, skip: [], grow: ['out:OUT'], done: true }, main.hash, { id: 'o1', name: 'exod', done: true });
    return { buf, dir, f, s0, m: { ...m, ...more } as CellMap };
  }
  it('ο χάρτης δεν έχει φάση και διαβάζεται από τις ρυθμίσεις· το έντυπο γεμίζει μόνο στα κελιά του: ίδια άτομα, σειρά και παρατηρήσεις με το έντυπο της εφαρμογής', async () => {
    const { buf, s0, m } = await ready('fill'); expect(m.kind).toBe('outs'); expect(m.phase).toBeUndefined(); expect(m.grow).toEqual(['out:OUT']);
    const s = withMap(s0, m); expect(cellMapsOf(s.settings)).toEqual([m]); expect(cellMapFor(s.settings, 'outs', tplHash(buf))).toEqual(m); expect(cellMapFor(s.settings, 'services', tplHash(buf), 'sven')).toBeNull();
    const r = await fillOuts(buf, s, D); const got = await read(r.data); const { outs, stay } = outsAndStay(s, D); expect(outs).toHaveLength(5); expect(r.sheet).toBe('ΕΞΟΔΟΥΧΟΙ');
    outs.forEach((x, i) => {
      const g = (c: string) => got.get('ΕΞΟΔΟΥΧΟΙ|' + c + (4 + i))?.v;
      expect(g('A')).toBe(i + 1); expect(g('B')).toBe(up(rankTxt(x.p))); expect(g('C')).toBe(up(x.p.last)); expect(g('D')).toBe(up(x.p.first)); expect(g('E')).toBe(x.p.room); expect(g('F') ?? '').toBe(up(outsNote(s, D, x.p.id, x.st)));
    });
    // 5 εξοδούχοι σε 3 γραμμές με «νέες γραμμές»: το σύνολο μετρά και τις νέες, ό,τι ήταν από κάτω κατέβηκε
    expect(got.get('ΕΞΟΔΟΥΧΟΙ|C9')?.f).toBe('COUNTA(C4:C8)'); expect(got.get('ΕΞΟΔΟΥΧΟΙ|B9')?.v).toBe('ΣΥΝΟΛΟ'); expect(got.get('ΕΞΟΔΟΥΧΟΙ|E11')?.v).toBe('Ο ΔΙΟΙΚΗΤΗΣ');
    expect(got.get('ΕΞΟΔΟΥΧΟΙ|A1')?.v).toBe('ΚΑΤΑΣΤΑΣΗ ΕΞΟΔΟΥΧΩΝ ΤΗΣ 16/11/2026'); expect(got.get('ΠΑΡΑΜΕΝΟΝΤΕΣ|A1')?.v).toBe('ΠΑΡΑΜΕΝΟΝΤΕΣ ΤΗΣ 16/11/2026');
    // οι παραμένοντες δεν παίρνουν νέες γραμμές: γράφονται οι 4 πρώτοι και η εξαγωγή λέει πόσοι δεν χώρεσαν
    stay.slice(0, 4).forEach((x, i) => expect(got.get('ΠΑΡΑΜΕΝΟΝΤΕΣ|C' + (4 + i))?.v).toBe(up(x.p.last))); expect(got.get('ΠΑΡΑΜΕΝΟΝΤΕΣ|C8')).toBeUndefined();
    expect(r.warnings.filter(w => /Παραμένοντες/.test(w))).toEqual(['Η λίστα «Παραμένοντες» έχει ' + stay.length + ' άτομα και 4 κελιά στο πρότυπο: ' + (stay.length - 4) + ' δεν γράφτηκαν: ' + stay.slice(4, 9).map(x => up(x.p.last + ' ' + x.p.first.slice(0, 1) + '.')).join(', ') + (stay.length > 9 ? ' και ' + (stay.length - 9) + ' ακόμα' : '')]);
    expect(Buffer.compare(buf, await formA().then(() => buf))).toBe(0);
  });
  it('χάρτης που δεν είναι έτοιμος: η εξαγωγή σταματά με το όνομά του και δεν γράφει τίποτα', async () => {
    const { buf, s0, m } = await ready('draft', { done: false });
    const e = await fillOuts(buf, withMap(s0, m), D).catch(x => x); expect(e).toBeInstanceOf(TemplateError); expect(e.message).toMatch(/^Το πρότυπο «exod» δεν είναι έτοιμο: δεν έχεις πατήσει «Αποθήκευση και χρήση»/);
  });
  it('χάρτης χωρίς λίστα εξοδούχων σε μέρα με εξοδούχους: η εξαγωγή το λέει', async () => {
    const { buf, s0, m } = await ready('nolist'); const only = { ...m, slots: m.slots.filter(x => x.sheet || x.t === 'text'), grow: undefined };
    const r = await fillOuts(buf, withMap(s0, only), D); expect(r.warnings).toContain('Ο χάρτης δεν έχει λίστα εξοδούχων: 5 εξοδούχοι δεν γράφτηκαν');
  });
  it('αρχείο που η εφαρμογή δεν διαβάζει και δεν έχει χάρτη: η εξαγωγή σταματά και δεν γράφει τίποτα· με χάρτη γεμίζει στα κελιά που είπε ο χρήστης', async () => {
    const buf = await formC(); const s0 = day();
    const e = await fillOuts(buf, s0, D).catch(x => x); expect(e).toBeInstanceOf(UnknownFormError); expect(e.message).toMatch(/^Το αρχείο δεν είναι το έντυπο Εξοδούχων της εφαρμογής/); expect(e.message).toContain('«Χάρτης…»');
    const slots: MapSlot[] = [4, 5, 6].flatMap((r, i): MapSlot[] => [{ ref: 'B' + r, t: 'list', state: 'out:OUT', i, part: 'who' }, { ref: 'D' + r, t: 'list', state: 'out:OUT', i, part: 'note' }]);
    const m = draftMap({ kind: 'outs', sheet: 'ΑΔΕΙΕΣ ΕΞΟΔΟΥ', phase: 'sven', slots, skip: [], done: true }, tplHash(buf), { id: 'o2', name: 'adeies', done: true });
    const s = withMap(s0, m); const r = await fillOuts(buf, s, D); const got = await read(r.data); const { outs } = outsAndStay(s, D);
    outs.slice(0, 3).forEach((x, i) => expect(got.get('ΑΔΕΙΕΣ ΕΞΟΔΟΥ|B' + (4 + i))?.v).toBe(up((rankTxt(x.p) + ' ' + fullName(x.p)).trim())));
    expect(got.get('ΑΔΕΙΕΣ ΕΞΟΔΟΥ|A1')?.v).toBe('ΟΠΛΙΤΕΣ ΕΚΤΟΣ ΣΤΡΑΤΟΠΕΔΟΥ'); expect(got.get('ΑΔΕΙΕΣ ΕΞΟΔΟΥ|B8')?.v).toBe('Ο ΕΠΟΠΤΗΣ'); expect(got.get('ΑΔΕΙΕΣ ΕΞΟΔΟΥ|B7')).toBeUndefined();
    expect(r.warnings).toEqual(['Η λίστα «Εξοδούχοι» έχει 5 άτομα και 3 κελιά στο πρότυπο: 2 δεν γράφτηκαν: ' + outs.slice(3).map(x => up(x.p.last + ' ' + x.p.first.slice(0, 1) + '.')).join(', ')]);
  });
  it('το έντυπο της εφαρμογής γεμίζει όπως πάντα, και με χάρτη άλλου αρχείου στις ρυθμίσεις', async () => {
    const { s0, m } = await ready('own'); const a = await fillOuts(T, s0, D), b = await fillOuts(T, withMap(s0, m), D);
    expect(a.warnings).toEqual([]); expect(Buffer.compare(a.data, b.data)).toBe(0);
  });
  it('η δοκιμή της οθόνης γράφει με τον ίδιο κώδικα· «Το αρχείο άλλαξε»: το ίδιο έντυπο αποθηκευμένο ξανά γεμίζει με τον χάρτη που είχε, αλλαγμένο βγαίνει από το αντίγραφο', async () => {
    const { buf, dir, s0, m } = await ready('moved'); const keep = path.join(dir, 'keep'); const s = withMap(s0, m);
    const out = await mapTry(buf, s0, { kind: 'outs', sheet: m.sheet, phase: 'sven', slots: m.slots, skip: [], grow: ['out:OUT'], date: D }); expect(out.written).toBeGreaterThan(40); expect(out.refused).toEqual([]);
    await keepCopy(keep, m.hash, buf);
    const change = async (f: (wb: ExcelJS.Workbook) => void) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf as unknown as ArrayBuffer); f(wb); return Buffer.from(await wb.xlsx.writeBuffer()); };
    const again = await change(wb => { wb.getWorksheet('ΕΞΟΔΟΥΧΟΙ')!.getCell('C4').value = 'ΧΘΕΣΙΝΟΣ'; });
    expect(await mapSource(keep, 'exod', again, s, 'outs')).toEqual({ map: { ...m, hash: tplHash(again) } });
    const r = await fillOuts(again, s, D, {}, null, null, { ...m, hash: tplHash(again) }); expect((await read(r.data)).get('ΕΞΟΔΟΥΧΟΙ|C4')?.v).toBe(up(outsAndStay(s, D).outs[0].p.last));
    const other = await change(wb => { wb.getWorksheet('ΕΞΟΔΟΥΧΟΙ')!.getCell('G3').value = 'ΥΠΟΓΡΑΦΗ'; });
    const src = await mapSource(keep, 'exod', other, s, 'outs'); expect(src.copy?.equals(buf)).toBe(true); expect(src.warn).toMatch(/^Το αρχείο «exod» άλλαξε\./);
    const mv = await outsModel(put(dir, 'exod.xlsx', other), s, keep); expect(mv.model.moved).toMatchObject({ lost: [], moved: [] }); expect(mv.model.saved).toMatchObject({ kind: 'outs', done: false, grow: ['out:OUT'] });
  });
});

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('Εξοδούχοι με χάρτη: η οθόνη «Χάρτης…»', () => {
  async function screens(s: AppState) {
    const buf = await formA(); const f = put(dirOf('scr'), 'exod.xlsx', buf);
    const pic = async (x: { model: any; buf: Buffer }): Promise<MapScreen> => ({ ...x.model, phases: [], pv: await previewOf({ name: 'exod.xlsx', data: x.buf }, undefined, x.model.sheet) });
    return { m: await pic(await outsModel(f, s)), side: await pic(await sideModelOf(f, s, 'sven', 'ΠΑΡΑΜΕΝΟΝΤΕΣ', 'outs')) };
  }
  it('χωρίς «Άτομο υπηρεσίας» και χωρίς θέσεις· λέει ποια λίστα λείπει· η αποθήκευση θέλει μια λίστα ονομάτων', async () => {
    const s = day(); const { m } = await screens(s);
    const base: BodyProps = { model: m, svcs: [], d: { slots: [], props: m.props, skip: [] }, tab: 'map', sel: [], show: 'seats', zoom: 'fit', date: D, values: {}, trial: null, trialErr: '', busy: false, lists: listGroups(s.settings), setGrow() {},
      onTab() {}, onSel() {}, onShow() {}, onZoom() {}, onDate() {}, apply() {}, accept() {}, reject() {}, acceptAll() {}, setSkip() {}, pickSvc() {} };
    const store: any = { state: s, today: D }; const wrap = (p: BodyProps) => renderToString(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapBody as any, p))).replace(/<!-- -->/g, '');
    const a = wrap(base); expect(a).toContain('19 προτάσεις'); expect(a).toContain('τη σωστή λίστα και στήλη'); expect(a).toContain('Η εφαρμογή προτείνει λίστα εξοδούχων'); expect(a).toContain('Ο χάρτης δεν έχει λίστα παραμενόντων'); expect(a).not.toContain('δεν έχει λίστα εξοδούχων'); expect(a).toContain('«Άλλο φύλλο του αρχείου»');   // P-085b: the message agrees with the 19 proposals
    expect(a).not.toContain('Κάθε θέση της εφαρμογής'); expect(a).not.toContain('Η εφαρμογή έχει, το έντυπο όχι');
    const b = wrap({ ...base, sel: ['C4'] }); expect(b).toContain('Άτομο λίστας'); expect(b).not.toContain('Άτομο υπηρεσίας'); expect(b).toContain('Πρόταση: Εξοδούχοι · 1ος · Επώνυμο');
    const c = wrap({ ...base, d: { slots: m.props, props: [], skip: [] } }); expect(c).toContain('Ο χάρτης δεν έχει λίστα παραμενόντων'); expect(c).not.toContain('εξοδούχων ούτε');
    for (const h of [a, b, c]) expect(h).not.toMatch(/undefined|\[object|NaN/);
    expect(whyNotReady([], { slots: [], props: [], skip: [] }, null, true)).toBe('Ο χάρτης δεν έχει κανένα κελί');
    expect(whyNotReady([], { slots: [{ ref: 'A1', t: 'text', text: 'Χ' }], props: [], skip: [] }, null, true)).toBe('Ο χάρτης δεν έχει καμία λίστα ονομάτων');
    expect(whyNotReady([], { slots: m.props, props: [], skip: [] }, null, true)).toBe('');
  });
  it('αποθηκευμένος χάρτης με κελιά μόνο στο άλλο φύλλο: οι προτάσεις του φύλλου του χάρτη μένουν, και όσες έχουν το ίδιο όνομα κελιού (A5)', async () => {
    const s = day(); const { m, side } = await screens(s); const sideSlots = side.props.map(x => ({ ...x, sheet: 'ΠΑΡΑΜΕΝΟΝΤΕΣ' }));
    expect(m.props.some(x => sideSlots.some(y => y.ref === x.ref))).toBe(true);
    const saved = { id: 'm1', kind: 'outs' as const, name: m.name, sheet: m.sheet, hash: m.hash, done: false, slots: sideSlots };
    (window as any).api = { mapModel: async () => ({ ...m, saved }), mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async () => ({ ok: true, text: '' }) };
    const store: any = { state: s, today: D, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'outs', onClose: () => {} })))); });
    await act(async () => { await Promise.resolve(); }); await act(async () => { await Promise.resolve(); });
    expect(document.body.textContent).toContain(sideSlots.length + ' κελιά στον χάρτη'); expect(document.body.textContent).toContain(m.props.length + ' προτάσεις για έλεγχο');
  });
  it('το παράθυρο: «Δέξου τις», το άλλο φύλλο δίνει τις δικές του προτάσεις, «Δέξου τις», «Αποθήκευση και χρήση»: φεύγει ένας χάρτης με τις δύο λίστες', async () => {
    const s = day(); const { m, side } = await screens(s); const saved: MapSaveReq[] = []; const asked: any[] = [];
    (window as any).api = { mapModel: async (_f: string, o: any) => { asked.push([_f, o]); return o?.side ? side : m; }, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); let closed = 0;
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'outs', onClose: () => { closed++; } })))); });
    const tick = async () => { await act(async () => { await Promise.resolve(); }); await act(async () => { await Promise.resolve(); }); }; await tick();
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const sr = () => (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
    const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };
    const choose = async (sel: string, text: string) => {
      await act(async () => { (document.querySelector(sel) as HTMLElement).click(); });
      const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find(o => (o.textContent || '').startsWith(text)); if (!opt) throw new Error('δεν υπάρχει η επιλογή «' + text + '»');
      await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); }); await tick();
    };
    expect(asked[0][0]).toBe('outs'); expect(document.body.textContent).toContain('Χάρτης προτύπου: Εξοδούχοι'); expect(document.getElementById('cm-ph')).toBeNull();
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true); expect(sr().getElementById('tint')!.textContent).toContain('rgba(240,180,0');
    await act(async () => { btn(/^Δέξου τις 19/)!.click(); });
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(false); expect(document.body.textContent).toContain('Ο χάρτης δεν έχει λίστα παραμενόντων');
    await choose('#cm-side', 'ΠΑΡΑΜΕΝΟΝΤΕΣ');
    expect(asked[asked.length - 1][1]).toMatchObject({ sheet: 'ΠΑΡΑΜΕΝΟΝΤΕΣ', side: true }); expect(sr().getElementById('tint')!.textContent).toContain('rgba(240,180,0'); expect(document.body.textContent).toContain('25 προτάσεις');
    await act(async () => { btn(/^Δέξου τις 25/)!.click(); });
    expect(document.body.textContent).not.toContain('Ο χάρτης δεν έχει λίστα'); expect(document.body.textContent).toContain('Παραμένοντες: 4 γραμμές');
    // πίσω και ξανά στο άλλο φύλλο: οι προτάσεις του δεν ξαναμπαίνουν
    await choose('#cm-side', 'Κανένα'); await choose('#cm-side', 'ΠΑΡΑΜΕΝΟΝΤΕΣ'); expect(document.body.textContent).not.toContain('προτάσεις για έλεγχο');
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await tick();
    expect(saved).toHaveLength(1); expect(saved[0]).toMatchObject({ sheet: 'ΕΞΟΔΟΥΧΟΙ', done: true }); expect(closed).toBe(1);
    expect(saved[0].slots.filter(x => !x.sheet)).toHaveLength(19); expect(saved[0].slots.filter(x => x.sheet === 'ΠΑΡΑΜΕΝΟΝΤΕΣ')).toHaveLength(25);
    const map = draftMap({ ...saved[0], kind: 'outs' }, m.hash, { id: 'x', name: 'exod', done: true }); expect(map.slots).toHaveLength(44);
  });
});
