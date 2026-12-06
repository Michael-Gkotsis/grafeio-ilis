// @vitest-environment jsdom
// biome-ignore-all format: dense test code, like the other cell-map tests
// Η οθόνη «Χάρτης…» και τα παλιά κείμενα του εντύπου (Michael 6/12, A1-3): πορτοκαλί κελιά, το κουτί «Παλιά κείμενα στο έντυπο»,
// η απάντηση στο πλαίσιο ενός κελιού, η πύλη «Αποθήκευση και χρήση» και ό,τι στέλνεται στην αποθήκευση.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fakeState } from './fixtures';
import { hk6 } from './tpl-hk-layouts';
import { genHkState } from './hk-gen';
import { apply } from '../src/core/commands';
import { draftMap, hkModelOf, mapModelOf } from '../src/main/cellMapModel';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { previewOf } from '../src/main/features/print/formPreview';
import { mapServices, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import type { AppState } from '../src/core/model/state';
import { CellMapDialog, HkMapDialog } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';
import { TINT } from '../src/renderer/features/cell-map/ui/SheetPic';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D2 = '2026-11-16';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmap-old-'));
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

/** Μια φόρμα με τίτλο (στον χάρτη) και τρία παλιά κείμενα: ένα όνομα, έναν αριθμό όπλου, μια ημερομηνία· όλες οι θέσεις «δεν μπαίνουν». */
async function screen(extra = 0) {
  let s = fakeState(60); s = { ...s, settings: { ...s.settings, phase: 'spen' } }; const p = s.people[0];
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΤΗΣ 01/01/2026'; ws.getCell('B2').value = p.last + ' ' + p.first; ws.getCell('B3').value = 466076; ws.getCell('C4').value = 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ 16/12/2026'; ws.getCell('A9').value = 'ΣΥΝΟΛΟ'; for (let i = 0; i < extra; i++) ws.getCell('E' + (10 + i)).value = 'ΕΩΣ ' + (10 + i) + '/12/2026';
  const buf = Buffer.from(await wb.xlsx.writeBuffer()); const file = path.join(dir, 'old.xlsx'); fs.writeFileSync(file, buf);
  const skip = mapServices(s, 'spen').flatMap((x) => x.seats.map((y) => y.k));
  const map = draftMap({ sheet: 'Φ', phase: 'spen', slots: [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}' }], skip, done: true }, tplHash(buf), { id: 'o1', name: 'old', done: true });
  const st: AppState = apply(s, { t: 'setCellMap', map, text: 'x' }, { today: D2, newId: () => 'u1' }).state;
  const { model, buf: shown } = await mapModelOf(file, st, 'spen'); const pv = await previewOf({ name: 'old.xlsx', data: shown }, undefined, model.sheet);
  return { st, m: { ...model, phases: [{ id: 'spen', name: 'ΣΠΕΝ' }], pv } as MapScreen };
}

describe('οθόνη «Χάρτης…»: παλιά κείμενα του εντύπου', () => {
  it('πορτοκαλί κελιά, κουτί με τα κελιά και τις προτάσεις, η πύλη κλειστή· μετά τις απαντήσεις ανοίγει και στέλνονται σωστά', async () => {
    const { st, m } = await screen(); const saved: MapSaveReq[] = [];
    (window as any).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: st, today: D2, refresh: async () => {}, run: async () => st };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); let closed = 0;
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'frouraSpen', onClose: () => { closed++; } })))); });
    await act(async () => { await Promise.resolve(); });
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const text = () => document.body.textContent || '';
    const sr = (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!; const tint = () => sr.getElementById('tint')!.textContent || '';
    const pick = async (ref: string) => { await act(async () => { sr.querySelector('td[data-a="' + ref + '"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); }); };
    // πορτοκαλί: τα τρία παλιά· όχι ο τίτλος (στον χάρτη) ούτε το «ΣΥΝΟΛΟ»
    expect(TINT.old).toBe('rgba(237,108,2,.42)'); expect(tint()).toContain(TINT.old);
    for (const ref of ['B2', 'B3', 'C4']) expect(tint()).toContain('td[data-a="' + ref + '"]'); expect(tint()).not.toContain('td[data-a="A9"]');
    expect(text()).toContain('Παλιά κείμενα στο έντυπο: 3 χωρίς απάντηση'); expect(text()).toContain('Πρόταση: Άδειο κελί'); expect(text()).toContain('Πρόταση: Κείμενο: ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}');
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true); expect(document.body.querySelector('.cmap__say--ask')!.textContent).toBe('3 παλιά κείμενα χωρίς απάντηση.');
    // «Δείξε τα» διαλέγει τα τρία κελιά
    await act(async () => { btn(/^Δείξε τα$/)!.click(); }); expect(text()).toContain('3 κελιά: B2, B3, C4');
    // ένα κελί: η πρόταση πρώτη, και «Μένει όπως είναι»
    await pick('C4'); expect(text()).toContain('Παλιό κείμενο του εντύπου'); expect(btn(/^Σωστό: δέξου την πρόταση$/)).toBeTruthy(); expect(btn(/^Μένει όπως είναι$/)).toBeTruthy();
    await act(async () => { btn(/^Σωστό: δέξου την πρόταση$/)!.click(); });
    expect(text()).toContain('2 χωρίς απάντηση'); expect(tint()).not.toContain('td[data-a="C4"]{background-image:linear-gradient(' + TINT.old);
    await pick('B3'); await act(async () => { btn(/^Μένει όπως είναι$/)!.click(); }); expect(text()).toContain('1 χωρίς απάντηση');
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true);
    await act(async () => { btn(/^Άδειασέ τα όλα$/)!.click(); });
    expect(document.body.textContent).not.toContain('Παλιά κείμενα στο έντυπο:'); expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(false);
    expect(document.body.querySelector('.cmap__say')!.textContent).toMatch(/^Ο χάρτης είναι πλήρης\./);
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await act(async () => { await Promise.resolve(); });
    expect(saved).toHaveLength(1); expect(saved[0].done).toBe(true); expect(saved[0].keep).toEqual(['B3']);
    expect(saved[0].slots.find((x) => x.ref === 'C4')).toEqual({ ref: 'C4', t: 'text', text: 'ΜΕΤΑΒΟΛΕΣ ΤΗΣ {date}' }); expect(saved[0].slots.find((x) => x.ref === 'B2')).toEqual({ ref: 'B2', t: 'text', text: '' });
    expect(saved[0].slots.find((x) => x.ref === 'B3')).toBeUndefined(); expect(closed).toBe(1);
    expect(() => draftMap(saved[0], m.hash, { id: 'x', name: 'x', done: true })).not.toThrow();
  }, 30000);
  it('«Όλα μένουν όπως είναι»: ο χάρτης αποθηκεύεται με keep και τα κελιά του δεν ρωτιούνται ξανά', async () => {
    const { st, m } = await screen(); const saved: MapSaveReq[] = [];
    (window as any).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: st, today: D2, refresh: async () => {}, run: async () => st };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'frouraSpen', onClose() {} })))); });
    await act(async () => { await Promise.resolve(); });
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    await act(async () => { btn(/^Όλα μένουν όπως είναι$/)!.click(); });
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(false);
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await act(async () => { await Promise.resolve(); });
    expect(saved[0].keep).toEqual(['B2', 'B3', 'C4']); expect(saved[0].slots).toHaveLength(1);
    // ο χάρτης που αποθηκεύτηκε ξαναδιαβάζεται με το keep και η εξαγωγή δεν προειδοποιεί
    const map = draftMap(saved[0], m.hash, { id: 'o1', name: 'old', done: true }); expect(map.keep).toEqual(['B2', 'B3', 'C4']);
  }, 30000);
});

describe('οθόνη «Χάρτης…»: το κουτί λέει ΟΛΑ τα κελιά πριν το κουμπί τα αλλάξει (P-166c)', () => {
  it('18 παλιά κείμενα: και τα 18 στη λίστα με κύλιση, κανένα «… και N ακόμα»', async () => {
    const { st, m } = await screen(15);
    (window as any).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async () => ({ ok: true, text: '' }) };
    const store: any = { state: st, today: D2, refresh: async () => {}, run: async () => st };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(CellMapDialog, { form: 'frouraSpen', onClose() {} })))); });
    await act(async () => { await Promise.resolve(); });
    const list = document.body.querySelector('.cmap__old .cmap__oldlist--scroll')!; const items = [...list.querySelectorAll('li')];
    expect(document.body.textContent).toContain('Παλιά κείμενα στο έντυπο: 18 χωρίς απάντηση');
    expect(items).toHaveLength(18); expect(items.map((x) => x.querySelector('b')!.textContent)).toContain('E24'); expect(document.body.textContent).not.toContain('ακόμα');
  }, 30000);
});

describe('οθόνη «Χάρτης…» της ΗΚΑΙ: παλιά κείμενα και «Άδειο κελί»', () => {
  it('το πορτοκαλί κελί του τίτλου ρωτιέται· «Άδειο κελί» στο πλαίσιο του κελιού (ένα ένα) το αδειάζει· «Μένει όπως είναι» το αφήνει', async () => {
    const t = await hk6(1); const s = genHkState(1, { nofixed: true, plainRanks: true }); const file = path.join(dir, 'hkai-old.xlsx'); fs.writeFileSync(file, t.buf);
    const { model, buf } = await hkModelOf(file, s); const pv = await previewOf({ name: 'hkai.xlsx', data: buf }, undefined, model.sheet); const m = { ...model, phases: [], pv } as MapScreen;
    const saved: MapSaveReq[] = [];
    (window as any).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D2, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(HkMapDialog, { file, onClose() {} })))); });
    await act(async () => { await Promise.resolve(); });
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const text = () => document.body.textContent || '';
    const sr = (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!; const tint = () => sr.getElementById('tint')!.textContent || '';
    expect(text()).toContain('Παλιά κείμενα στο έντυπο: '); expect(tint()).toContain(TINT.old);
    const ref = /td\[data-a="([A-Z]+\d+)"\]\{background-image:linear-gradient\(rgba\(237,108,2/.exec(tint())![1];
    const n = Number(/Παλιά κείμενα στο έντυπο: (\d+) χωρίς απάντηση/.exec(text())![1]);
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true);
    const pick = async (r: string) => { await act(async () => { sr.querySelector('td[data-a="' + r + '"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); }); };
    await pick(ref); expect(text()).toContain('Παλιό κείμενο του εντύπου'); expect(btn(/^Μένει όπως είναι$/)).toBeTruthy();
    // το πλαίσιο του κελιού έχει «Κείμενο» με «Άδειο κελί»
    await act(async () => { btn(/^Κείμενο$/)!.click(); }); expect(btn(/^Άδειο κελί$/)).toBeTruthy();
    await act(async () => { btn(/^Άδειο κελί$/)!.click(); });
    if (n === 1) expect(text()).not.toContain('Παλιά κείμενα στο έντυπο:'); else expect(text()).toContain('Παλιά κείμενα στο έντυπο: ' + (n - 1) + ' χωρίς απάντηση');
    // όλα τα υπόλοιπα μένουν όπως είναι: ανοίγει η αποθήκευση (εφόσον δεν λείπει άλλη απάντηση)
    if (btn(/^Όλα μένουν όπως είναι$/)) await act(async () => { btn(/^Όλα μένουν όπως είναι$/)!.click(); });
    expect(text()).not.toContain('Παλιά κείμενα στο έντυπο: ');
  }, 30000);
});
