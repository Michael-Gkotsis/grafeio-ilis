// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// Χάρτης προτύπου, βήμα 4α (Michael 4/12): το πλαίσιο «Το αρχείο άλλαξε» στις δύο οθόνες «Χάρτης…» (src/renderer/features/cell-map: ui/MovedBox.tsx, model/moved.ts, model/useMoved.ts).
// Το αρχείο της μονάδας δεν είναι πια αυτό που είχε τον χάρτη: η οθόνη ανοίγει με τον χάρτη στις νέες θέσεις, λέει τι βρέθηκε πού, δείχνει το έντυπο
// «Όπως ήταν», και η «Αποθήκευση και χρήση» ανοίγει μόνο αφού ο χρήστης δει τα κελιά που άλλαξαν θέση. Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hk6 } from './tpl-hk-layouts';
import { svForm } from './tpl-moved-forms';
import { genHkState } from './hk-gen';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, hkModelOf, mapModelOf } from '../src/main/cellMapModel';
import { keepCopy } from '../src/main/shared/forms/cellMapKeep';
import { TPL_FOLDER } from '../src/main/shared/images';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { previewOf } from '../src/main/features/print/formPreview';
import { Workbook } from '../src/main/shared/excel/xlsx';
import { askHeads, crossCells, crossSlots, hkCover, type HkSheet } from '../src/core/excel-in/cellMapHk';
import { coverKeys } from '../src/core/excel-in/cellMapHkDraft';
import type { MapHead, MapSlot } from '../src/core/excel-in/cellMap';
import { sortRefs, type MapModel, type MapMoved, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import type { AppState } from '../src/core/model/state';
import { CellMapDialog, HkMapDialog, MOVED_LATER, MOVED_WHY, MovedBox, movedWhy, newCells, wasMarks, type MovedProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';
import { mapIdle, waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-10-27', D2 = '2026-11-16'; let seq = 0; const ctx: Ctx = { today: D, newId: () => 'u' + ++seq };
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cmmoved-')); let n = 0;
const dirOf = () => { const d = path.join(tmp, 'd' + ++n); fs.mkdirSync(d, { recursive: true }); return d; };
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
type Got = { model: MapModel; buf: Buffer; old?: Buffer; oldSheet?: string };
// ό,τι στέλνει το main στην οθόνη (map:model): το μοντέλο, η εικόνα του αρχείου και η εικόνα «Όπως ήταν»
async function screenOf(name: string, r: Got, phases: MapScreen['phases']): Promise<MapScreen> {
  const pv = await previewOf({ name, data: r.buf }, undefined, r.model.sheet);
  return { ...r.model, phases, pv, ...(r.old && r.oldSheet ? { pvWas: await previewOf({ name, data: r.old }, undefined, r.oldSheet) } : {}) };
}

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
const paper = () => (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
const tint = () => paper().getElementById('tint')!.textContent || '';
const press = async (re: RegExp) => { await act(async () => { btn(re)!.click(); }); await act(async () => { await Promise.resolve(); }); };
async function mount(el: React.ReactElement, s: AppState, day: string) {
  const store: any = { state: s, today: day, refresh: async () => {}, run: async () => s };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, el))); });
  await act(async () => { await Promise.resolve(); });
}

describe('το πλαίσιο «Το αρχείο άλλαξε»', () => {
  const moved: MapMoved = { same: 7, moved: ['D9', 'D10'], lost: [{ ref: 'D5', what: 'ΘΑΛΑΜΟΦΥΛΑΚΑΣ 2 (όνομα)' }], heads: ['Λοχίες'], opsLost: 1, rows: [7, 8], cols: ['F'], was: ['D4', 'D7'] };
  const base: MovedProps = { moved, texts: { A7: 'ΜΑΓΕΙΡΕΙΑ', B8: '2ο', F3: 'ΤΗΛ', A1: 'ΤΙΤΛΟΣ' }, sheet: 'ΚΥ', ok: false, was: false, look: [], onOk() {}, onLook() {}, onWas() {}, onSheet() {} };
  const html = (p: MovedProps) => renderToString(React.createElement(MovedBox as any, { mv: p })).replace(/<!-- -->/g, '');
  it('λέει πόσα κελιά έμειναν, πόσα άλλαξαν θέση, ποια δεν βρέθηκαν, τις επικεφαλίδες, τις αλλαγές γραμμών και τις νέες γραμμές', () => {
    const a = html(base);
    for (const t of ['Το αρχείο άλλαξε', '7 κελιά στην ίδια θέση.', '2 κελιά σε άλλη θέση.', 'Δείξε τα', 'Σωστό', '1 κελί δεν βρέθηκε:', 'ΘΑΛΑΜΟΦΥΛΑΚΑΣ 2 (όνομα) (ήταν στο D5)', 'Επικεφαλίδες που δεν βρέθηκαν:', '«Λοχίες»',
      '1 αλλαγή γραμμών του χάρτη δεν έγινε', 'στις γραμμές 7, 8 και στη στήλη F', 'το έντυπο βγαίνει όπως ήταν πριν από την αλλαγή']) expect(a, t).toContain(t);
    expect(a).not.toContain('Όπως ήταν»');   // χωρίς την παλιά εικόνα δεν λέει να τη δεις
    expect(a).not.toMatch(/undefined|\[object|NaN/);
    // μετά το «Σωστό» (ή όταν το αρχείο έχει ήδη πρόχειρο) το κουμπί φεύγει
    for (const p of [{ ...base, ok: true }, { ...base, moved: { ...moved, seen: true } }]) { const b = html(p); expect(b).toContain('Τα είδες.'); expect(b).not.toContain('>Σωστό<'); }
  });
  it('όλα στη θέση τους εκτός από τα κελιά που ακολούθησαν: χωρίς λίστες που δεν έχουν τίποτα', () => {
    const a = html({ ...base, moved: { ...moved, lost: [], heads: [], opsLost: 0, rows: [], cols: [] } });
    expect(a).not.toContain('δεν βρέθηκ'); expect(a).not.toContain('Επικεφαλίδες'); expect(a).not.toContain('αλλαγή γραμμών'); expect(a).not.toContain('Νέο ή αλλαγμένο');
    expect(html({ ...base, moved: { ...moved, moved: [], lost: [], heads: [], opsLost: 0, rows: [], cols: [] } })).toContain('7 κελιά στην ίδια θέση. Κανένα κελί δεν χάθηκε.');
    expect(html({ ...base, moved: { ...moved, rows: [7], cols: [] } })).toContain('Νέο ή αλλαγμένο κείμενο στη γραμμή 7.'); expect(html({ ...base, moved: { ...moved, rows: [], cols: ['F', 'G'] } })).toContain('Νέο ή αλλαγμένο κείμενο στις στήλες F, G.');
  });
  it('το φύλλο του χάρτη δεν υπάρχει πια: ρωτά αν ο χάρτης πάει στο φύλλο που φαίνεται', () => {
    const a = html({ ...base, moved: { ...moved, same: 0, moved: [], gone: 'ΠΑΛΙΟ' } });
    expect(a).toContain('Το φύλλο «ΠΑΛΙΟ», που είχε ο χάρτης, δεν υπάρχει πια στο αρχείο.'); expect(a).toContain('στο φύλλο «ΚΥ»'); expect(a).toContain('Μετάφερε τον χάρτη σε αυτό το φύλλο'); expect(a).not.toContain('Σωστό');
  });
  it('γιατί δεν ανοίγει η «Αποθήκευση και χρήση», τα νέα κελιά και τα πράσινα της παλιάς εικόνας', () => {
    expect(movedWhy(base)).toBe(MOVED_WHY); expect(movedWhy({ ...base, ok: true })).toBe(''); expect(movedWhy({ ...base, moved: { ...moved, seen: true } })).toBe('');
    expect(movedWhy({ ...base, moved: { ...moved, moved: [] } })).toBe(''); expect(movedWhy({ ...base, moved: { ...moved, gone: 'Χ' } })).toBe(''); expect(movedWhy(undefined)).toBe('');
    expect(newCells(moved, base.texts)).toEqual(sortRefs(['A7', 'B8', 'F3'])); expect(wasMarks(moved)).toEqual({ D4: 'ok', D7: 'ok' });
  });
});

describe('το παράθυρο «Χάρτης…» της ΗΚΑΙ όταν το αρχείο άλλαξε', () => {
  // HK6 με έτοιμο και πλήρη χάρτη, και μετά το ίδιο αρχείο με 2 νέες γραμμές πάνω από τον πίνακα
  async function hkMoved(seed: number) {
    const t = await hk6(seed); const s = genHkState(seed, { nofixed: true, plainRanks: true }); const dir = dirOf(); const keep = path.join(dir, TPL_FOLDER); const f = path.join(dir, 'hkai.xlsx'); fs.writeFileSync(f, t.buf);
    const { model } = await hkModelOf(f, s, undefined, keep); const sh = sheetOf(model);
    const heads: MapHead[] = [...(model.heads || []), ...askHeads(model.heads || [], sh).map((a): MapHead => ({ ref: a.ref, t: 'skip' }))]; const slots = crossSlots(crossCells(heads, sh));
    const map = draftMap({ kind: 'hkai', sheet: model.sheet, phase: model.phase, slots, skip: coverKeys(hkCover(s.settings, slots, [])), heads, done: true }, model.hash, { id: 'm1', name: model.name, done: true });
    await keepCopy(keep, model.hash, t.buf); const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state;
    const wb = await Workbook.open(t.buf); (await wb.sheet(t.front)).insertRows(1, 2, 1, wb); fs.writeFileSync(f, await wb.save());
    const r = await hkModelOf(f, st, undefined, keep);
    return { st, map, m: await screenOf('hkai.xlsx', r, []) };
  }
  it('ανοίγει με τον χάρτη στις νέες θέσεις· «Δείξε τα», «Όπως ήταν», «Σωστό» ανοίγει την αποθήκευση· στέλνεται ο χάρτης του νέου αρχείου', async () => {
    const { st, map, m } = await hkMoved(1); const mv = m.moved!; expect(mv.moved).toHaveLength(map.slots.length); expect(m.pvWas).toBeTruthy();
    const saved: MapSaveReq[] = []; let closed = 0;
    (window as any).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    await mount(React.createElement(HkMapDialog, { file: 'C:\\x\\hkai.xlsx', onClose: () => { closed++; } }), st, D);
    const text = () => (document.body.textContent || '');
    expect(text()).toContain('Το αρχείο άλλαξε'); expect(text()).toContain(map.slots.length + ' κελιά σε άλλη θέση.'); expect(text()).not.toContain('δεν βρέθηκαν');
    // ο χάρτης είναι ήδη εκεί (μπλε επικεφαλίδες, πράσινα κελιά, καμία πρόταση) αλλά η αποθήκευση περιμένει το «Σωστό»
    expect(tint()).toContain('rgba(56,132,255'); expect(tint()).toContain('rgba(46,160,67'); expect(tint()).not.toContain('rgba(240,180,0');
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true); expect(btn(/^Αποθήκευση και χρήση/)!.getAttribute('data-tip')).toBe(MOVED_WHY);
    expect(btn(/^Αποθήκευση για αργότερα/)!.getAttribute('data-tip')).toBe(MOVED_LATER);
    // «Δείξε τα»: πλαίσιο γύρω από τα κελιά που άλλαξαν θέση, χωρίς να ανοίξει το πλαίσιο των κελιών
    expect(tint()).not.toContain('outline'); await press(/^Δείξε τα$/);
    expect(tint()).toContain('td[data-a="' + mv.moved[0] + '"]'); expect(tint()).toContain('outline:3px solid'); expect(text()).not.toContain('Τι γράφει εδώ η εφαρμογή;');
    // «Όπως ήταν»: η παλιά εικόνα, πράσινα μόνο τα κελιά όπου έγραφε η εφαρμογή
    await press(/^Όπως ήταν$/);
    expect(tint()).toContain('td[data-a="' + mv.was[0] + '"]'); expect(tint()).not.toContain('rgba(56,132,255'); expect(tint()).not.toContain('outline'); expect(text()).toContain('Εδώ έγραφε η εφαρμογή πριν από την αλλαγή του αρχείου.');
    await press(/^Το αρχείο τώρα$/); expect(tint()).toContain('rgba(56,132,255');
    await press(/^Σωστό$/);
    await act(async () => { btn(/^Όλα μένουν όπως είναι$/)?.click(); });   // τα παλιά κείμενα του εντύπου μένουν όπως είναι
    expect(btn(/^Σωστό$/)).toBeUndefined(); expect(text()).toContain('Τα είδες.'); expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(false);
    await press(/^Αποθήκευση και χρήση/);
    expect(saved).toHaveLength(1); expect(closed).toBe(1); expect(saved[0].done).toBe(true);
    expect(sortRefs(saved[0].slots.map(x => x.ref))).toEqual(sortRefs(m.saved!.slots.map(x => x.ref))); expect(saved[0].skip).toEqual(map.skip); expect(saved[0].heads).toHaveLength(map.heads!.length);
  }, 60000);
});

describe('το παράθυρο «Χάρτης…» των Υπηρεσιών όταν το αρχείο άλλαξε', () => {
  function svState(): AppState { let s = fakeState(60); s = { ...s, settings: { ...s.settings, phase: 'spen' } }; return apply(s, { t: 'autofill', date: D2 }, { today: D2, newId: () => 'v' + ++seq }).state; }
  // ο χάρτης: ο τίτλος με τη μέρα, 3 θέσεις της πρώτης υπηρεσίας και η λίστα ΝΟΣΟΚΟΜΕΙΟ· μετά η μονάδα βάζει μια νέα υπηρεσία μέσα στο έντυπο
  async function svMoved(o: Parameters<typeof svForm>[0], rename?: string) {
    const s = svState(); const buf = await svForm(); const dir = dirOf(); const keep = path.join(dir, TPL_FOLDER); const f = path.join(dir, 'ky.xlsx');
    const seats = Object.keys(s.guards[D2] || {}).filter(k => s.people.some(p => p.id === (s.guards[D2] || {})[k])).slice(0, 3);
    const slots: MapSlot[] = [{ ref: 'A1', t: 'text', text: 'ΚΑΤΑΣΤΑΣΗ ΥΠΗΡΕΣΙΩΝ ΤΗΣ {date}' }, ...seats.flatMap((k, i): MapSlot[] => [{ ref: 'C' + (4 + i), t: 'seat', k, part: 'rank' }, { ref: 'D' + (4 + i), t: 'seat', k, part: 'name' }]),
      { ref: 'D9', t: 'list', state: 'st:NOS', i: 0, part: 'name' }, { ref: 'D10', t: 'list', state: 'st:NOS', i: 1, part: 'name' }];
    const map = draftMap({ sheet: 'ΚΥ', phase: 'spen', slots, skip: [], done: true }, tplHash(buf), { id: 's1', name: 'ky', done: true });
    await keepCopy(keep, map.hash, buf); const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state;
    let now = await svForm(o);
    if (rename) { const wb = await Workbook.open(now); wb.renameSheet('ΚΥ', rename); await wb.addSheet('ΣΗΜΕΙΩΣΕΙΣ'); now = await wb.save(); }
    fs.writeFileSync(f, now);
    const model = async (sheet?: string, moveTo?: boolean) => screenOf('ky.xlsx', await mapModelOf(f, st, 'spen', sheet, undefined, keep, moveTo), [{ id: 'spen', name: 'ΣΠΕΝ' }]);
    return { st, map, model };
  }
  it('νέα υπηρεσία μέσα στο έντυπο: τα κελιά από κάτω ακολούθησαν, οι νέες γραμμές λέγονται και «Δείξε τα» τις δείχνει', async () => {
    const { st, model } = await svMoved({ extra: 'ΜΑΓΕΙΡΕΙΑ' }); const m = await model(); expect(m.moved).toMatchObject({ same: 7, moved: ['D11', 'D12'], lost: [], rows: [9, 10] });
    (window as any).api = { mapModel: async () => m, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async () => ({ ok: true, text: '' }) };
    await mount(React.createElement(CellMapDialog, { form: 'frouraSpen', onClose() {} }), st, D2);
    const text = () => (document.body.textContent || '');
    expect(text()).toContain('7 κελιά στην ίδια θέση.'); expect(text()).toContain('2 κελιά σε άλλη θέση.'); expect(text()).toContain('Νέο ή αλλαγμένο κείμενο στις γραμμές 9, 10.');
    expect(tint()).toContain('rgba(46,160,67'); expect(btn(/^Αποθήκευση και χρήση/)!.getAttribute('data-tip')).toBe(MOVED_WHY);
    const show = [...document.body.querySelectorAll('button')].filter(x => x.textContent === 'Δείξε τα') as HTMLButtonElement[]; expect(show).toHaveLength(2);
    await act(async () => { show[0].click(); }); expect(tint()).toContain('td[data-a="D11"],td[data-a="D12"]{outline');
    await act(async () => { show[1].click(); }); expect(tint()).toContain('td[data-a="A9"]'); expect(tint()).not.toContain('td[data-a="D11"],td[data-a="D12"]{outline');
    // κλικ σε κελί: το πλαίσιο της επιλογής παίρνει τη θέση του «Δείξε τα»
    await act(async () => { paper().querySelector('td[data-a="D9"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); });
    expect(tint()).toContain('td[data-a="D9"]{outline'); expect(text()).toContain('Κελί D9');
    // μετά το «Σωστό» μένει μόνο ό,τι λείπει από τον χάρτη (θέσεις χωρίς κελί)
    await act(async () => { paper().querySelector('td[data-a="D9"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, ctrlKey: true })); window.dispatchEvent(new MouseEvent('mouseup')); });
    await press(/^Σωστό$/); expect(btn(/^Αποθήκευση και χρήση/)!.getAttribute('data-tip')).toMatch(/^Θέσεις χωρίς κελί/);
  }, 60000);
  it('το φύλλο άλλαξε όνομα και το έντυπο άλλαξε: «Μετάφερε τον χάρτη σε αυτό το φύλλο» ζητά τη μεταφορά από το main', async () => {
    const { st, map, model } = await svMoved({ top: 2 }, 'ΝΕΟ'); const m = await model(); expect(m.saved).toBeNull(); expect(m.moved?.gone).toBe('ΚΥ'); expect(m.sheets).toEqual(['ΝΕΟ', 'ΣΗΜΕΙΩΣΕΙΣ']);
    const asked: unknown[] = [];
    (window as any).api = { mapModel: async (_f: string, o: { sheet?: string; moveTo?: boolean }) => { asked.push(o); return o.moveTo ? model(o.sheet, true) : m; }, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async () => ({ ok: true, text: '' }) };
    await mount(React.createElement(CellMapDialog, { form: 'frouraSpen', onClose() {} }), st, D2);
    const text = () => (document.body.textContent || '');
    expect(text()).toContain('Το φύλλο «ΚΥ», που είχε ο χάρτης, δεν υπάρχει πια στο αρχείο.'); expect(btn(/^Όπως ήταν$/)).toBeTruthy();
    await press(/^Μετάφερε τον χάρτη σε αυτό το φύλλο$/); await waitUntil(mapIdle, 'το main μετέφερε τον χάρτη (χωρίς «Διαβάζεται το αρχείο…»)', 30000);
    expect(asked).toEqual([{}, { sheet: m.sheet, phase: 'spen', moveTo: true }]);
    expect(text()).toContain(map.slots.length + ' κελιά σε άλλη θέση.'); expect(text()).not.toContain('δεν υπάρχει πια στο αρχείο'); expect(tint()).toContain('td[data-a="D6"]');
  }, 60000);
});
