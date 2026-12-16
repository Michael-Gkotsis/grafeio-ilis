// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// Η οθόνη «Χάρτης…» με λίστες ονομάτων και άλλα φύλλα (βήμα 5 του «Χάρτη προτύπου»): «Άτομο λίστας» (εξοδούχοι, παραμένοντες, καταστάσεις, θάλαμοι, με τις στήλες τους),
// η σύνοψη «Λίστες ονομάτων» με την επιλογή «νέες γραμμές», και «Άλλο φύλλο του αρχείου»: τα κελιά του μπαίνουν στον ίδιο χάρτη με το όνομα του φύλλου. Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fakeState } from './fixtures';
import { draftMap, mapModelOf, sideModelOf } from '../src/main/cellMapModel';
import { previewOf } from '../src/main/features/print/formPreview';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import { listSlots, mapServices, viewSlots, type MapSaveReq, type MapTryReq } from '../src/core/excel-in/cellMapEdit';
import { listGroups } from '../src/core/excel-in/cellMapLists';
import type { AppState } from '../src/core/model/state';
import { CellMapBody, CellMapDialog, type BodyProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-11-16';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmlists-scr-'));
// ΛΙΣΤΑ: τρεις γραμμές λίστας (4–6)· ΘΑΛΑΜΟΣ 2: ονόματα στη στήλη B (3–6)
async function form(): Promise<Buffer> {
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('ΛΙΣΤΑ'); ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΝΟΣΗΛΕΥΟΜΕΝΩΝ';
  ['Α/Α', 'ΒΑΘΜΟΣ', 'ΕΠΩΝΥΜΟ', 'ΠΑΡΑΤΗΡΗΣΕΙΣ'].forEach((t, j) => { ws.getCell(3, 1 + j).value = t; }); for (let r = 4; r <= 6; r++) for (let c = 1; c <= 4; c++) ws.getCell(r, c).border = { bottom: { style: 'thin' } };
  ws.getCell('B8').value = 'Ο ΔΙΟΙΚΗΤΗΣ';
  const w2 = wb.addWorksheet('ΘΑΛΑΜΟΣ 2'); w2.getCell('A1').value = 'ΘΑΛΑΜΟΣ 2'; w2.getCell('A2').value = 'Α/Α'; w2.getCell('B2').value = 'ΟΝΟΜΑΤΕΠΩΝΥΜΟ'; for (let r = 3; r <= 6; r++) for (let c = 1; c <= 2; c++) w2.getCell(r, c).border = { bottom: { style: 'thin' } };
  w2.getCell('A8').value = 'ΣΥΝΟΛΟ';
  return Buffer.from(await wb.xlsx.writeBuffer());
}
async function screens(s: AppState) {
  const buf = await form(); const f = path.join(dir, 'listes.xlsx'); fs.writeFileSync(f, buf);
  const pic = async (x: { model: MapScreen | any; buf: Buffer }): Promise<MapScreen> => ({ ...x.model, phases: [{ id: 'sven', name: 'ΣΒΕΝ' }], pv: await previewOf({ name: 'listes.xlsx', data: x.buf }, undefined, x.model.sheet) });
  return { f, m: await pic(await mapModelOf(f, s, 'sven', 'ΛΙΣΤΑ')), side: await pic(await sideModelOf(f, s, 'sven', 'ΘΑΛΑΜΟΣ 2')) };
}

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('λίστες ονομάτων στην οθόνη «Χάρτης…»', () => {
  it('η σύνοψη λέει τις λίστες του χάρτη και τι γίνεται όταν τα άτομα είναι περισσότερα· το πλαίσιο ενός κελιού δείχνει τη λίστα και τη στήλη του', async () => {
    const s = fakeState(40); const { m } = await screens(s); const svcs = mapServices(s, 'sven');
    let slots: MapSlot[] = listSlots([], ['C4', 'C5', 'C6'], 'out:OUT', 'last'); slots = [...slots, ...listSlots(slots, ['D4', 'D5', 'D6'], 'out:OUT', 'note'), { ref: 'B3', sheet: 'ΘΑΛΑΜΟΣ 2', t: 'list', state: 'room:2', i: 0, part: 'name' }];
    const base: BodyProps = { model: m, svcs, d: { slots, props: [], skip: [] }, tab: 'map', sel: [], show: 'seats', zoom: 'fit', date: D, values: {}, trial: null, trialErr: '', busy: false, lists: listGroups(s.settings), setGrow() {},
      onTab() {}, onSel() {}, onShow() {}, onZoom() {}, onDate() {}, apply() {}, accept() {}, reject() {}, acceptAll() {}, setSkip() {}, pickSvc() {} };
    const store: any = { state: s, today: D }; const wrap = (p: BodyProps) => renderToString(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapBody as any, p))).replace(/<!-- -->/g, '');
    const a = wrap(base);
    expect(a).toContain('Λίστες ονομάτων'); expect(a).toContain('<b>Εξοδούχοι</b>: 3 γραμμές'); expect(a).toContain('επώνυμο, παρατηρήσεις'); expect(a).toContain('<b>Θάλαμος 2</b>: 1 γραμμή');
    expect(a).toContain('Περισσότερα άτομα από γραμμές: πες το μου'); expect(a).not.toContain('Νέες γραμμές:');
    const b = wrap({ ...base, d: { ...base.d, grow: ['out:OUT', 'st:NOS'] } }); expect(b).toContain('Περισσότερα άτομα από γραμμές: βάλε νέες γραμμές'); expect(b).toContain('Νέες γραμμές:');
    // το πλαίσιο του κελιού D5: «Άτομο λίστας», η λίστα και η στήλη που έχει
    const c = wrap({ ...base, sel: ['D5'] }); expect(c).toContain('Άτομο λίστας'); expect(c).toContain('Εξοδούχοι · 2ος · Παρατηρήσεις'); expect(c).toContain('Για άλλη στήλη της ίδιας λίστας');
    // άλλο φύλλο: η οθόνη το λέει και δεν δείχνει τις «Γραμμές του εντύπου»
    const e = wrap({ ...base, d: { ...base.d, slots: viewSlots(slots, 'ΛΙΣΤΑ', 'ΘΑΛΑΜΟΣ 2') }, side: { sheet: 'ΘΑΛΑΜΟΣ 2', main: 'ΛΙΣΤΑ' } });
    expect(e).toContain('Βλέπεις το φύλλο <b>«ΘΑΛΑΜΟΣ 2»</b>'); expect(e).toContain('<b>Εξοδούχοι</b>: 3 γραμμές');
    for (const h of [a, b, c, e]) expect(h).not.toMatch(/undefined|\[object|NaN/);
  });
  it('«Άλλο φύλλο του αρχείου», σύρσιμο σε τέσσερα κελιά, «Άτομο λίστας» › Θάλαμος 2, «νέες γραμμές», δοκιμή, αποθήκευση: τα κελιά φεύγουν με το όνομα του φύλλου τους', async () => {
    const s = fakeState(40); const { m, side } = await screens(s); const saved: MapSaveReq[] = []; const tried: MapTryReq[] = []; const asked: any[] = [];
    (window as any).api = {
      mapModel: async (_f: string, o: any) => { asked.push(o); return o?.side ? side : m; },
      mapTry: async (_f: string, r: MapTryReq) => { tried.push(r); return { ok: true, written: 4, refused: [], warnings: [], pv: side.pv }; },
      mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); let closed = 0;
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'froura', onClose: () => { closed++; } })))); });
    const tick = async () => { await act(async () => { await Promise.resolve(); }); await act(async () => { await Promise.resolve(); }); }; await tick();
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const sr = () => (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
    const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };
    const choose = async (sel: string, text: string) => {
      await act(async () => { (document.querySelector(sel) as HTMLElement).click(); });
      const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find(o => (o.textContent || '').startsWith(text)); if (!opt) throw new Error('δεν υπάρχει η επιλογή «' + text + '»');
      await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); }); await tick();
    };
    expect(document.body.textContent).toContain('φύλλο «ΛΙΣΤΑ»'); expect(sr().querySelector('td[data-a="D4"]')).not.toBeNull();
    // το άλλο φύλλο: το main δίνει το φύλλο όπως είναι και η εικόνα αλλάζει
    await choose('#cm-side', 'ΘΑΛΑΜΟΣ 2');
    expect(asked[asked.length - 1]).toMatchObject({ sheet: 'ΘΑΛΑΜΟΣ 2', side: true }); expect(document.body.textContent).toContain('Βλέπεις το φύλλο «ΘΑΛΑΜΟΣ 2»'); expect(document.body.textContent).toContain('φύλλο «ΘΑΛΑΜΟΣ 2»');
    expect(sr().querySelector('td[data-a="D4"]')).toBeNull();
    // σύρσιμο B3 → B6
    await fire(sr().querySelector('td[data-a="B3"]')!, 'mousedown'); await fire(sr().querySelector('td[data-a="B6"]')!, 'mouseover'); await act(async () => { window.dispatchEvent(new MouseEvent('mouseup')); });
    expect(document.body.textContent).toContain('4 κελιά: B3, B4, B5, B6');
    await act(async () => { btn(/^Άτομο λίστας$/)!.click(); });
    // PC.3: the list is a tick list now; the first state is ticked at the start, so the room is ticked and the first state taken off
    const tickState = async (text: string) => { const box = [...document.querySelectorAll('.cmap__statename')].find((x) => (x.textContent || '').startsWith(text))!.querySelector('input')!; await act(async () => { box.click(); }); };
    await tickState('Θάλαμος 2'); await tickState('Αποσπασμένοι');
    await act(async () => { btn(/^Βάλε στα 4 κελιά$/)!.click(); });
    expect(sr().getElementById('tint')!.textContent).toContain('td[data-a="B3"]'); expect(sr().querySelector('td[data-a="B4"]')!.getAttribute('data-v')).toBe('Θάλαμος 2 2');
    expect(document.body.textContent).toContain('Θάλαμος 2: 4 γραμμές');
    await choose('[aria-label^="Όταν τα άτομα της λίστας «Θάλαμος 2»"]', 'Περισσότερα άτομα από γραμμές: βάλε νέες γραμμές');
    // η δοκιμή στέλνει όλο τον χάρτη και ζητά την εικόνα του φύλλου που φαίνεται
    await act(async () => { btn(/^2\. Έλεγχος/)!.click(); }); await tick();
    expect(tried).toHaveLength(1); expect(tried[0]).toMatchObject({ sheet: 'ΛΙΣΤΑ', view: 'ΘΑΛΑΜΟΣ 2', grow: ['room:2'] }); expect(tried[0].slots.every(x => x.sheet === 'ΘΑΛΑΜΟΣ 2')).toBe(true);
    // πίσω στο φύλλο του χάρτη: τα κελιά του άλλου φύλλου δεν φαίνονται εκεί, και η επιλογή του φύλλου λέει πόσα έχει
    await choose('#cm-side', 'Κανένα');
    expect(sr().querySelector('td[data-a="D4"]')).not.toBeNull(); expect(sr().getElementById('tint')!.textContent).not.toContain('td[data-a="B3"]'); expect(document.body.textContent).not.toContain('Βλέπεις το φύλλο');
    await act(async () => { (document.querySelector('#cm-side') as HTMLElement).click(); });
    expect([...document.querySelectorAll('.ui-dd__pop [role="option"]')].map(o => o.textContent)).toContain('ΘΑΛΑΜΟΣ 2 · 4 κελιά');
    await act(async () => { (document.querySelector('#cm-side') as HTMLElement).click(); });
    // ένα κελί του φύλλου του χάρτη με την ίδια θέση (B3): δεν πειράζει το B3 του άλλου φύλλου
    await fire(sr().querySelector('td[data-a="B3"]')!, 'mousedown'); await act(async () => { window.dispatchEvent(new MouseEvent('mouseup')); });
    await act(async () => { btn(/^Κείμενο$/)!.click(); }); await act(async () => { btn(/^Άδειο κελί$/)!.click(); });
    await act(async () => { btn(/^Αποθήκευση για αργότερα$/)!.click(); }); await tick();
    expect(saved).toHaveLength(1); expect(saved[0]).toMatchObject({ sheet: 'ΛΙΣΤΑ', done: false, grow: ['room:2'] }); expect(closed).toBe(1);
    expect(saved[0].slots).toEqual([...[3, 4, 5, 6].map((r, i) => ({ ref: 'B' + r, sheet: 'ΘΑΛΑΜΟΣ 2', t: 'list', state: 'room:2', i, part: 'name' })), { ref: 'B3', t: 'text', text: '' }]);
    const map = draftMap(saved[0], m.hash, { id: 'x', name: 'listes', done: false }); expect(map.slots).toHaveLength(5); expect(map.grow).toEqual(['room:2']);
  });
});
