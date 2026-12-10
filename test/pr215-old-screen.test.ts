// @vitest-environment jsdom
// biome-ignore-all format: dense test code, like the other cell-map tests
// PR 2.15 «Μόνιμη θέση…» στην οθόνη «Χάρτης…»: ένα σταθερό όνομα που είναι του μόνιμου ανθρώπου μιας θέσης γίνεται κελί της θέσης,
// και από τα παλιά κείμενα (κουτί του κελιού) και από ένα κελί κειμένου του χάρτη.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import { draftMap, mapModelOf } from '../src/main/cellMapModel';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { previewOf } from '../src/main/features/print/formPreview';
import { mapServices, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import type { AppState } from '../src/core/model/state';
import { CellMapDialog } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';

(globalThis as unknown as Record<string, unknown>).IS_REACT_ACT_ENVIRONMENT = true;
const D2 = '2026-11-16';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmap-perm-'));
let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as unknown as Record<string, unknown>).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as unknown as Record<string, unknown>).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

/** Δύο σταθερά ονόματα του μόνιμου ανθρώπου μιας θέσης: B2 δεν είναι στον χάρτη (παλιό κείμενο), C2 είναι κελί κειμένου του χάρτη. */
async function screen() {
  let s = fakeState(60); const p = s.people[0];
  const seat = mapServices(s, 'spen').flatMap((x) => x.seats)[0].k;
  s = { ...s, settings: { ...s.settings, phase: 'spen', fixed: { [seat]: p.id } } };
  const wb = new ExcelJS.Workbook(); const ws = wb.addWorksheet('Φ'); ws.getCell('A1').value = 'ΚΑΤΑΣΤΑΣΗ ΤΗΣ 01/01/2026'; ws.getCell('B2').value = p.last + ' ' + p.first; ws.getCell('C2').value = p.last + ' ' + p.first;
  const buf = Buffer.from(await wb.xlsx.writeBuffer()); const file = path.join(dir, 'perm.xlsx'); fs.writeFileSync(file, buf);
  const skip = mapServices(s, 'spen').flatMap((x) => x.seats.map((y) => y.k));
  const map = draftMap({ sheet: 'Φ', phase: 'spen', slots: [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΤΗΣ {date}' }, { ref: 'C2', t: 'text', text: p.last + ' ' + p.first }], skip, done: true }, tplHash(buf), { id: 'o1', name: 'perm', done: true });
  const st: AppState = apply(s, { t: 'setCellMap', map, text: 'x' }, { today: D2, newId: () => 'u1' }).state;
  const { model, buf: shown } = await mapModelOf(file, st, 'spen'); const pv = await previewOf({ name: 'perm.xlsx', data: shown }, undefined, model.sheet);
  return { st, seat, m: { ...model, phases: [{ id: 'spen', name: 'ΣΠΕΝ' }], pv } as MapScreen };
}

describe('οθόνη «Χάρτης…»: «Μόνιμη θέση…»', () => {
  it('από το παλιό κείμενο και από το κελί κειμένου: το κελί γίνεται κελί της θέσης και αποθηκεύεται', async () => {
    const { st, seat, m } = await screen(); const saved: MapSaveReq[] = [];
    (window as unknown as Record<string, unknown>).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store = { state: st, today: D2, refresh: async () => {}, run: async () => st };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store as never }, React.createElement(CellMapDialog, { form: 'frouraSpen', onClose() {} })))); });
    await act(async () => { await Promise.resolve(); });
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const sr = (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
    const pick = async (ref: string) => { await act(async () => { sr.querySelector('td[data-a="' + ref + '"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); }); };
    await pick('B2'); expect(document.body.textContent).toContain('Παλιό κείμενο του εντύπου'); expect(btn(/^Μόνιμη θέση…$/)).toBeTruthy();
    await act(async () => { btn(/^Μόνιμη θέση…$/)!.click(); });
    expect(document.body.textContent).not.toContain('Παλιά κείμενα στο έντυπο:');
    await pick('C2'); expect(btn(/^Μόνιμη θέση…$/)).toBeTruthy();
    await act(async () => { btn(/^Μόνιμη θέση…$/)!.click(); });
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await act(async () => { await Promise.resolve(); });
    expect(saved).toHaveLength(1);
    for (const ref of ['B2', 'C2']) expect(saved[0].slots.find((x) => x.ref === ref)).toMatchObject({ t: 'seat', k: seat, part: 'name' });
  }, 30000);
});
