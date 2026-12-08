// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// «Πρόσθεσε στο έντυπο…» στην οθόνη «Χάρτης…» της ΗΚΑΙ (Michael 4/12, βήμα 4β): οι λέξεις των δύο πλαισίων, η νέα στήλη από την ετικέτα ως την αποθήκευση
// (το main δίνει το έντυπο μετά την αλλαγή, το πρόχειρο ακολουθεί, ο νέος τίτλος ανοίγει για απάντηση), η αναίρεση και το «Αποθήκευση αντιγράφου ως…».
// Το main είναι το πραγματικό (hkModelOf + η εικόνα του φύλλου)· μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hk6 } from './tpl-hk-layouts';
import { genHkState } from './hk-gen';
import { hkModelOf } from '../src/main/cellMapModel';
import { previewOf } from '../src/main/features/print/formPreview';
import { askHeads, crossCells, crossSlots, type HkSheet } from '../src/core/excel-in/cellMapHk';
import { HK_DRAFT0 } from '../src/core/excel-in/cellMapHkDraft';
import type { MapHead, RowOp } from '../src/core/excel-in/cellMap';
import { rcRef, refRC, type MapModel, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import { GrowBox, GrowNote, HkMapBody, HkMapDialog, RowsNote, growOps, growText, type GrowProps, type HkBodyProps, type RowsProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-10-27';
const hkState = (seed: number) => genHkState(seed, { nofixed: true, plainRanks: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmgrows-'));
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
const refOf = (m: MapModel, text: string) => Object.keys(m.texts).find(k => m.texts[k] === text)!;
const L = (c: number) => rcRef(1, c).replace(/\d+$/, '');
const html = (el: React.ReactElement) => renderToString(el).replace(/<!-- -->/g, '');
const GROW0: GrowProps = { ops: [], notes: [], busy: false, onGrow() {}, onUndo() {}, onCopy() {}, onShow() {} };

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

// το main της οθόνης: το έντυπο HK6 με όποιες αλλαγές ζητά η οθόνη, με την εικόνα του
async function mainOf(seed: number) {
  const t = await hk6(seed); const s = hkState(seed); const f = path.join(dir, 'hkai' + seed + '.xlsx'); fs.writeFileSync(f, t.buf);
  const screen = async (ops?: RowOp[]): Promise<MapScreen> => { const x = await hkModelOf(f, s, undefined, undefined, false, ops); return { ...x.model, phases: [], pv: await previewOf({ name: 'hkai.xlsx', data: x.buf }, undefined, x.model.sheet) } as MapScreen; };
  return { t, s, f, screen, m: await screen() };
}

describe('«Πρόσθεσε στο έντυπο»: οι λέξεις', () => {
  it('ποια γραμμή και ποια στήλη μπαίνει δίπλα σε μια ετικέτα· ετικέτα σε ενωμένο κελί: τόσες νέες όσες πιάνει', () => {
    expect(growOps('C9', undefined, ' Έφεδροι ')).toEqual({ row: { t: 'row', r: 9, n: 1, put: [['C10', 'Έφεδροι']] }, col: { t: 'col', c: 3, n: 1, put: [['D9', 'Έφεδροι']] }, rowPick: 'C10', colPick: 'D9' });
    expect(growOps('B5', [2, 3], 'Χ')).toEqual({ row: { t: 'row', r: 5, n: 2, put: [['B7', 'Χ']] }, col: { t: 'col', c: 2, n: 3, put: [['E5', 'Χ']] }, rowPick: 'B7', colPick: 'E5' });
    expect(growOps('C9', undefined, '  ').row).toEqual({ t: 'row', r: 9, n: 1 });
    expect(growText([{ t: 'row', r: 9, n: 1 }])).toBe('μπήκε 1 γραμμή'); expect(growText([{ t: 'col', c: 3, n: 1 }])).toBe('μπήκε 1 στήλη');
    expect(growText([{ t: 'row', r: 9, n: 2 }, { t: 'col', c: 3, n: 1 }])).toBe('μπήκαν 2 γραμμές και 1 στήλη');
    expect(growText([{ t: 'del', r: 4, n: 1 }, { t: 'col', c: 3, n: 2 }])).toBe('έφυγε 1 γραμμή, μπήκαν 2 στήλες');
  });
  it('το πλαίσιο κάτω από την ετικέτα και το πλαίσιο της σύνοψης', () => {
    const a = html(React.createElement(GrowBox as any, { refCell: 'C9', grow: GROW0 }));
    expect(a).toContain('Πρόσθεσε στο έντυπο'); expect(a).toContain('Τίτλος της νέας γραμμής ή στήλης'); expect(a).toContain('Νέα γραμμή κάτω από τη γραμμή 9'); expect(a).toContain('Νέα στήλη δεξιά από τη στήλη C');
    expect(a).toContain('Γράψε πρώτα τον τίτλο'); expect(a).toContain('Αλλάζει μόνο το αρχείο που βγάζει η εφαρμογή, όχι το δικό σου.');
    const b = html(React.createElement(GrowBox as any, { refCell: 'B5', span: [2, 3], grow: { ...GROW0, busy: true } }));
    expect(b).toContain('Νέα γραμμή κάτω από τις γραμμές 5–6'); expect(b).toContain('Νέα στήλη δεξιά από τις στήλες B–D'); expect(b).toContain('Αλλάζει το έντυπο…');
    expect(html(React.createElement(GrowBox as any, { refCell: 'B5', span: [9, 1], grow: GROW0 }))).toContain('Η ετικέτα πιάνει πάνω από 8 γραμμές');
    expect(html(React.createElement(GrowNote as any, { grow: GROW0 }))).toBe('');
    const ops: RowOp[] = [{ t: 'col', c: 3, n: 1, put: [['D9', 'Χ']] }];
    const c = html(React.createElement(GrowNote as any, { grow: { ...GROW0, ops } }));
    expect(c).toContain('Αλλαγές στο έντυπο'); expect(c).toContain('Στο αρχείο που βγάζει η εφαρμογή μπήκε 1 στήλη. Το δικό σου αρχείο δεν αλλάζει.'); expect(c).toContain('Αναίρεση τελευταίας αλλαγής'); expect(c).toContain('Αποθήκευση αντιγράφου ως…');
    expect(c).not.toContain('Δες στο Excel');
    const one = html(React.createElement(GrowNote as any, { grow: { ...GROW0, ops, notes: ['F12'] } })); expect(one).toContain('Ο τύπος στο κελί F12 διαβάζει γραμμή ή στήλη που πήρε νέα δίπλα της'); expect(one).toContain('Δες στο Excel αν μετρά σωστά τη νέα.'); expect(one).toContain('Δείξε το');
    const two = html(React.createElement(GrowNote as any, { grow: { ...GROW0, ops, notes: ['F12', 'G12'] } })); expect(two).toContain('Οι τύποι στα κελιά F12, G12 διαβάζουν'); expect(two).toContain('μετρούν σωστά τη νέα'); expect(two).toContain('Δείξε τα');
    for (const x of [a, b, c, one, two]) expect(x).not.toMatch(/undefined|\[object|NaN/);
    // Υπηρεσίες, «Γραμμές του εντύπου»: το ίδιο κουμπί
    const rows: RowsProps = { ops: [{ t: 'del', r: 7, n: 2 }], clip: null, busy: false, onClip() {}, onOp() {}, onUndo() {} };
    expect(html(React.createElement(RowsNote as any, { rows }))).not.toContain('Αποθήκευση αντιγράφου ως…');
    expect(html(React.createElement(RowsNote as any, { rows: { ...rows, onCopy() {} } }))).toContain('Αποθήκευση αντιγράφου ως…');
  });
  it('στο παράθυρο: η ετικέτα έχει το πλαίσιο «Πρόσθεσε στο έντυπο» και η σύνοψη λέει τις αλλαγές και τους τύπους που θέλουν έλεγχο', async () => {
    const { s, screen } = await mainOf(1); const m0 = await screen(); const a = refRC(refOf(m0, 'ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ'));
    const ops: RowOp[] = [{ t: 'col', c: a.c, n: 1, put: [[rcRef(a.r, a.c + 1), 'Αιμοδοσία']] }]; const m = await screen(ops);
    const base: HkBodyProps = { model: m, st: s.settings, d: { ...HK_DRAFT0, heads: m.heads || [] }, props: [], tab: 'map', sel: [], zoom: 'fit', date: D, values: {}, trial: null, trialErr: '', busy: false,
      onTab() {}, onSel() {}, onZoom() {}, onDate() {}, setHead() {}, setOwn() {}, back() {}, acceptAll() {}, setSkip() {}, setZero() {}, grow: { ...GROW0, ops, notes: ['F12'] } };
    const store: any = { state: s, today: D }; const wrap = (p: HkBodyProps) => html(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(HkMapBody as any, p)));
    const sum = wrap(base); expect(sum).toContain('Αλλαγές στο έντυπο'); expect(sum).toContain('μπήκε 1 στήλη'); expect(sum).toContain('Ο τύπος στο κελί F12 διαβάζει'); expect(sum).toContain('«ΑΙΜΟΔΟΣΙΑ»');
    expect(sum).toContain('ή πρόσθεσέ τες: πάτα την ετικέτα δίπλα στην οποία θα μπει η νέα γραμμή ή στήλη και δες «Πρόσθεσε στο έντυπο».'); expect(wrap({ ...base, grow: undefined })).toContain('Αν όχι, πες ότι δεν μπαίνουν. Όταν');
    const head = wrap({ ...base, sel: [rcRef(a.r, a.c + 1)] }); expect(head).toContain('Ετικέτα ' + rcRef(a.r, a.c + 1) + ': «ΑΙΜΟΔΟΣΙΑ»'); expect(head).toContain('Πρόσθεσε στο έντυπο');
    expect(head).toContain('Νέα γραμμή κάτω από τη γραμμή ' + a.r); expect(head).toContain('Νέα στήλη δεξιά από τη στήλη ' + L(a.c + 1));
    expect(wrap({ ...base, grow: undefined, sel: [rcRef(a.r, a.c + 1)] })).not.toContain('Πρόσθεσε στο έντυπο');
  }, 30000);
});

describe('το παράθυρο «Χάρτης…» της ΗΚΑΙ: νέα στήλη', () => {
  async function open(seed: number) {
    const x = await mainOf(seed); const asked: any[] = []; const saved: MapSaveReq[] = []; const copies: any[] = [];
    (window as any).api = {
      mapModel: async (f: string, o: any) => { asked.push([f, o]); return x.screen(o.ops); },
      mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: x.m.pv }),
      mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; },
      mapCopy: async (f: string, o: any) => { copies.push([f, o]); return { ok: true, file: 'C:\\x\\hkai (με αλλαγές).xlsx' }; }
    };
    const store: any = { state: x.s, today: D, refresh: async () => {}, run: async () => x.s }; let closed = 0;
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(HkMapDialog, { file: 'C:\\x\\hkai.xlsx', onClose: () => { closed++; } })))); });
    // το main της δοκιμής είναι το πραγματικό και αργεί: περίμενε ώσπου να φύγει το «Αλλάζει το έντυπο…»
    const settle = async () => { for (let i = 0; i < 400; i++) { await act(async () => { await new Promise(r => setTimeout(r, 10)); }); if (i > 2 && !/Αλλάζει το έντυπο…/.test(document.body.textContent || '')) return; } throw new Error('το main δεν απάντησε'); };
    await settle();
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(b => re.test(b.textContent || '')) as HTMLButtonElement | undefined;
    const sr = () => (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
    const click = async (ref: string) => { await act(async () => { sr().querySelector('td[data-a="' + ref + '"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); }); };
    const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };
    const type = async (id: string, v: string) => { const inp = document.getElementById(id) as HTMLInputElement; const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!; await act(async () => { set.call(inp, v); inp.dispatchEvent(new Event('input', { bubbles: true })); }); };
    const skip = async (ref: string) => {
      await click(ref); await act(async () => { (document.getElementById('hm-kind') as HTMLElement).click(); });
      const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find(o => o.textContent === 'Επικεφαλίδα που δεν μετριέται')!;
      await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); }); await act(async () => { btn(/^Δεν μετριέται$/)!.click(); });
    };
    return { ...x, asked, saved, copies, btn, click, type, skip, settle, closed: () => closed, text: () => document.body.textContent || '' };
  }
  it('ετικέτα, τίτλος, «Νέα στήλη δεξιά από…»: το main δίνει το νέο έντυπο, οι επικεφαλίδες δεξιά ακολουθούν, ο νέος τίτλος ανοίγει· η αποθήκευση στέλνει την αλλαγή', async () => {
    const w = await open(1); const { m, btn } = w; const a = refRC(refOf(m, 'ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ')); const at = rcRef(a.r, a.c), fresh = rcRef(a.r, a.c + 1);
    await act(async () => { btn(/^Δέξου τις/)!.click(); });
    await w.click(at); expect(w.text()).toContain('Ετικέτα ' + at + ': «ΣΕ ΑΛΛΗ ΜΟΝΑΔΑ»'); expect(w.text()).toContain('Πρόσθεσε στο έντυπο');
    const colBtn = () => btn(new RegExp('^Νέα στήλη δεξιά από τη στήλη ' + L(a.c) + '$'))!; expect(colBtn().disabled).toBe(true);   // χωρίς τίτλο
    await w.type('hm-grow', 'Αιμοδοσία'); expect(colBtn().disabled).toBe(false); expect(btn(new RegExp('^Νέα γραμμή κάτω από τη γραμμή ' + a.r + '$'))!.disabled).toBe(false);
    await act(async () => { colBtn().click(); }); await w.settle();
    const op: RowOp = { t: 'col', c: a.c, n: 1, put: [[fresh, 'Αιμοδοσία']] };
    expect(w.asked).toEqual([['hkai', { file: 'C:\\x\\hkai.xlsx' }], ['hkai', { file: 'C:\\x\\hkai.xlsx', sheet: m.sheet, ops: [op] }]]);
    // ο νέος τίτλος είναι ανοιχτός για απάντηση και η εικόνα είναι του νέου εντύπου
    expect(w.text()).toContain('Ετικέτα ' + fresh + ': «ΑΙΜΟΔΟΣΙΑ»'); expect(w.text()).toContain('Μπήκε νέα στήλη. Πες τι μετρά η ετικέτα της.');
    const sr = (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!;
    expect(sr.querySelector('td[data-a="' + fresh + '"]')!.textContent).toBe('ΑΙΜΟΔΟΣΙΑ'); expect(sr.querySelector('td[data-a="' + rcRef(a.r, a.c + 2) + '"]')!.textContent).toBe('ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ');
    await w.skip(fresh);
    expect(w.text()).toContain('Αλλαγές στο έντυπο'); expect(w.text()).toContain('μπήκε 1 στήλη');
    for (const label of ['ΚΑΡΑΝΤΙΝΑ', 'ΑΣΚΗΣΗ']) await w.skip(refOf(m, label));   // αριστερά από τη νέα στήλη: στην ίδια θέση
    await act(async () => { btn(/^Δεν μπαίνουν σε αυτό το έντυπο$/)!.click(); });
    await act(async () => { btn(/^Όλα μένουν όπως είναι$/)?.click(); });   // τα παλιά κείμενα του εντύπου μένουν όπως είναι
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(false);
    await act(async () => { btn(/^Αποθήκευση αντιγράφου ως…$/)!.click(); }); await w.settle();
    expect(w.copies).toEqual([['hkai', { file: 'C:\\x\\hkai.xlsx', sheet: m.sheet, ops: [op] }]]); expect(w.text()).toContain('Αποθηκεύτηκε αντίγραφο με τις αλλαγές: C:\\x\\hkai (με αλλαγές).xlsx');
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await w.settle();
    expect(w.saved).toHaveLength(1); expect(w.closed()).toBe(1); const r = w.saved[0]; expect(r.ops).toEqual([op]); expect(r.done).toBe(true);
    // οι επικεφαλίδες του χάρτη είναι πάνω στις ετικέτες του ΝΕΟΥ εντύπου: όσες ήταν δεξιά πήγαν μία στήλη δεξιά, και τα κελιά είναι οι διασταυρώσεις τους
    const m1 = await w.screen([op]); const sh1 = sheetOf(m1); const heads = r.heads || [];
    const want: MapHead[] = [...(m.heads || []).map(h => { const y = refRC(h.ref); return { ...h, ref: rcRef(y.r, y.c > a.c ? y.c + 1 : y.c) }; }), ...[fresh, refOf(m, 'ΚΑΡΑΝΤΙΝΑ'), refOf(m, 'ΑΣΚΗΣΗ')].map((ref): MapHead => ({ ref, t: 'skip' }))];
    const byRef = (l: MapHead[]) => [...l].sort((x, y) => (x.ref < y.ref ? -1 : 1)); expect(byRef(heads)).toEqual(byRef(want));
    expect(r.slots).toEqual(crossSlots(crossCells(heads, sh1))); expect(askHeads(heads, sh1)).toEqual([]);
    expect(r.slots.some(x => refRC(x.ref).c === a.c + 1)).toBe(false);   // «δεν μετριέται»: η νέα στήλη δεν έχει κελιά
  }, 60000);
  it('«Αναίρεση τελευταίας αλλαγής»: το έντυπο και το πρόχειρο γυρίζουν όπως ήταν· ό,τι είπε ο χρήστης για τη νέα στήλη φεύγει', async () => {
    const w = await open(2); const { m, btn } = w; const a = refRC(refOf(m, 'ΝΟΣΟΚΟΜΕΙΟ')); const at = rcRef(a.r, a.c), fresh = rcRef(a.r, a.c + 1);
    await act(async () => { btn(/^Δέξου τις/)!.click(); });
    await w.click(at); await w.type('hm-grow', 'Αιμοδοσία'); await act(async () => { btn(/^Νέα στήλη δεξιά από τη στήλη/)!.click(); }); await w.settle();
    await w.skip(fresh); expect(w.text()).toContain('Αλλαγές στο έντυπο');
    await act(async () => { btn(/^Αναίρεση τελευταίας αλλαγής$/)!.click(); }); await w.settle();
    expect(w.asked[2]).toEqual(['hkai', { file: 'C:\\x\\hkai.xlsx', sheet: m.sheet, ops: [] }]);
    expect(w.text()).not.toContain('Αλλαγές στο έντυπο'); expect(w.text()).toContain('Το έντυπο γύρισε όπως ήταν πριν από την τελευταία αλλαγή.');
    const sr = (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!; expect(sr.querySelector('td[data-a="' + fresh + '"]')!.textContent).toBe(m.texts[fresh]);
    for (const label of ['ΚΑΡΑΝΤΙΝΑ', 'ΑΣΚΗΣΗ']) await w.skip(refOf(m, label));
    await act(async () => { btn(/^Δεν μπαίνουν σε αυτό το έντυπο$/)!.click(); });
    await act(async () => { btn(/^Όλα μένουν όπως είναι$/)?.click(); });   // τα παλιά κείμενα του εντύπου μένουν όπως είναι
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await w.settle();
    const r = w.saved[0]; expect(r.ops).toBeUndefined(); const sh = sheetOf(m);
    const want = [...(m.heads || []), ...askHeads(m.heads || [], sh).map((x): MapHead => ({ ref: x.ref, t: 'skip' }))]; const byRef = (l: MapHead[]) => [...l].sort((x, y) => (x.ref < y.ref ? -1 : 1));
    expect(byRef(r.heads || [])).toEqual(byRef(want)); expect(r.slots).toEqual(crossSlots(crossCells(r.heads || [], sh)));
  }, 60000);
});
