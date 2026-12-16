// @vitest-environment jsdom
// biome-ignore-all format: dense test code, same style as the other cell-map tests
// PR 2.14 (P-079, P-184, P-181, P-085b): the ΗΚΑΙ screen «Χάρτης…»: single lines under the table get proposals, «Δεν μετριέται» is one press,
// a label can count the men of a service (with the way to «Δικές μου στήλες»), and the message of the Εξοδούχοι map agrees with its proposals.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { HK_LAYOUTS, hk4 } from './tpl-hk-layouts';
import { genHkState } from './hk-gen';
import { hkModelOf } from '../src/main/cellMapModel';
import type { MapSlot } from '../src/core/excel-in/cellMap';
import type { MapModel } from '../src/core/excel-in/cellMapEdit';
import type { HkSheet } from '../src/core/excel-in/cellMapHk';
import { COL_SKIP } from '../src/core/excel-in/cellMapHk';
import { HK_DRAFT0, colOfPick, hkSlots } from '../src/core/excel-in/cellMapHkDraft';
import { hkLines } from '../src/core/excel-in/cellMapHkLines';
import { svcColumns } from '../src/core/excel-in/cellMapHkSvc';
import { hkValues, hkView, withAllProps } from '../src/renderer/features/cell-map/model/hkView';
import { HkHeadPanel } from '../src/renderer/features/cell-map/ui/HkHeadPanel';
import { OutsHint } from '../src/renderer/features/cell-map/ui/ListsNote';
import { NavCtx, StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-10-27';
const A1 = (r: number, c: number) => { let s = ''; for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s + r; };
const hkState = (seed: number) => genHkState(seed, { nofixed: true, plainRanks: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pr214-hk-'));
const fileOf = (buf: Buffer, name = 'hkai.xlsx') => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids, boxes: m.boxes });

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('μονές γραμμές κάτω από τον πίνακα (P-079): προτάσεις', () => {
  it('«ΤΙΜΩΡΗΜΕΝΟΙ: 3» και οι όμοιες: κάθε ετικέτα που η εφαρμογή διαβάζει με βεβαιότητα δίνει πρόταση στο κελί του αριθμού, ίδια με την αλήθεια της διάταξης και ποτέ λάθος', async () => {
    for (const seed of [1, 2, 3]) {
      const t = await hk4(seed); const s = hkState(seed); const { model } = await hkModelOf(fileOf(t.buf), s); const sh = sheetOf(model);
      const lines = hkLines(HK_DRAFT0, model.heads || [], sh, s.settings);
      expect(lines).toHaveLength(6);   // ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ, ΤΙΜΩΡΗΜΕΝΟΙ, ΚΑΝΟΝΙΚΗ / ΑΝΑΡΡΩΤΙΚΗ / ΕΙΔΙΚΗ ΑΔΕΙΑ, ΝΟΣΟΚΟΜΕΙΟ· τα άλλα τρία τα λέει ο χρήστης
      for (const x of lines) {
        const truth = t.truth.find((y) => A1(y.r, y.c) === x.ref)!; expect(truth, x.ref).toBeTruthy();
        expect(x.row.keys, x.ref).toEqual(truth.rows); expect(x.col, x.ref).toEqual({ t: 'state', keys: truth.col.split('+') });
        expect(x.who).toBe(x.of); expect(model.texts[x.who]).toMatch(/:$/);
      }
    }
  }, 30000);
  it('μέσα σε πίνακα δεν προτείνεται τίποτα εκτός από τα κελιά των επικεφαλίδων (και ό,τι δέχτηκε ο χρήστης φεύγει από τις προτάσεις)', async () => {
    for (const layout of HK_LAYOUTS.filter((x) => x !== hk4)) {
      const t = await layout(1); const s = hkState(1); const { model } = await hkModelOf(fileOf(t.buf), s); const sh = sheetOf(model);
      expect(hkLines(HK_DRAFT0, model.heads || [], sh, s.settings), t.name).toEqual([]);
    }
    const t = await hk4(1); const s = hkState(1); const { model } = await hkModelOf(fileOf(t.buf), s); const sh = sheetOf(model);
    const lines = hkLines(HK_DRAFT0, [], sh, s.settings);
    const taken = { ...HK_DRAFT0, own: [{ ref: lines[0].ref, t: 'text', text: 'Χ' } as MapSlot] }; expect(hkLines(taken, [], sh, s.settings).map((x) => x.ref)).toEqual(lines.slice(1).map((x) => x.ref));
    expect(hkLines({ ...HK_DRAFT0, off: [lines[1].ref] }, [], sh, s.settings).map((x) => x.ref)).not.toContain(lines[1].ref);
    // «Δέξου»: τα κελιά μπαίνουν στον χάρτη ένα ένα και δεν είναι πια προτάσεις
    const d = withAllProps(HK_DRAFT0, [], lines); expect(hkSlots(d, sh).map((x) => x.ref)).toEqual(lines.map((x) => x.ref)); expect(hkLines(d, [], sh, s.settings)).toEqual([]);
    expect(d.own.every((x) => x.t === 'count')).toBe(true);
  }, 30000);
  it('κατάσταση που ο χρήστης είπε «Δεν μπαίνει σε αυτό το έντυπο» δεν παίρνει πρόταση γραμμής', async () => {
    const t = await hk4(1); const s = hkState(1); const { model } = await hkModelOf(fileOf(t.buf), s); const sh = sheetOf(model);
    const lines = hkLines(HK_DRAFT0, [], sh, s.settings); const first = lines[0]; expect(first.col.t).toBe('state');
    const keys = (first.col as { keys: string[] }).keys;
    const left = hkLines({ ...HK_DRAFT0, skip: keys.map((k) => COL_SKIP + k) }, [], sh, s.settings).map((x) => x.ref);
    expect(left).not.toContain(first.ref); expect(left).toHaveLength(lines.length - 1);
    expect(hkLines({ ...HK_DRAFT0, skip: [COL_SKIP + keys[0], 'row:Λοχίες'] }, [], sh, s.settings)).toHaveLength(keys.length > 1 ? lines.length : lines.length - 1);   // μισή απάντηση (μία από δύο καταστάσεις) δεν κρύβει τη γραμμή
  }, 30000);
  it('η οθόνη τις δείχνει κίτρινες με τον αριθμό της μέρας, και δεν τις λέει «χωρίς κελί»', async () => {
    const t = await hk4(1); const s = hkState(1); const { model } = await hkModelOf(fileOf(t.buf), s); const sh = sheetOf(model);
    const view = hkView(model, s.settings, HK_DRAFT0, [], undefined, 0);
    expect(view.propCells.map((x) => x.ref)).toEqual(hkLines(HK_DRAFT0, [], sh, s.settings).map((x) => x.ref)); expect(view.started).toBe(true);
    expect(view.cover.cols.map((x) => x.key)).not.toContain('tim');
    const vals = hkValues({ ...model, sheet: model.sheet, hash: model.hash }, HK_DRAFT0, [], D, s);
    for (const x of view.propCells) expect(Object.keys(vals), x.ref).toContain(x.ref);
  }, 30000);
});

describe('η ετικέτα στην ΗΚΑΙ: ένα πάτημα για «Δεν μετριέται», και οι άνδρες μιας υπηρεσίας', () => {
  const s0 = hkState(1);
  const settings = (more: object = {}) => ({ ...s0.settings, ...more });
  async function open(st: any, setHead: (ref: string, head: any) => void = () => {}, wrap: (el: React.ReactElement) => React.ReactElement = (x) => x) {
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    const state = { ...s0, settings: st };
    const props: any = { model: { texts: { B2: 'ΠΕΡΙΠΟΛΟΙ' }, fx: [], kids: [], spans: {} }, settings: st, d: HK_DRAFT0, props: [], refCell: 'B2', date: D, setHead, setOwn() {}, onBack() {} };
    const nav: any = { view: 'x', params: {}, go: vi.fn() };
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(NavCtx.Provider, { value: nav }, React.createElement(StoreCtx.Provider, { value: { state, today: D } as any }, wrap(React.createElement(HkHeadPanel as any, props)))))); });
    return nav;
  }
  const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find((x) => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
  it('«Δεν μετριέται» είναι ένα πάτημα μόλις διαλεχτεί η ετικέτα', async () => {
    const heads: any[] = []; await open(settings(), (ref, head) => heads.push([ref, head]));
    await act(async () => { btn(/^Δεν μετριέται$/)!.click(); });
    expect(heads).toEqual([['B2', { ref: 'B2', t: 'skip' }]]);
  });
  it('το κουμπί της απάντησης (Βάλε) είναι στο ράφι που μένει στο κάτω μέρος του πλαισίου', async () => {
    await open(settings()); expect(btn(/^Βάλε$/)!.closest('.cmap__put')).not.toBeNull();
  });
  it('υπηρεσίες με δική τους στήλη ΗΚΑΙ: όσες έχουν δική μου στήλη στη «Στήλη ΗΚΑΙ» τους, και μόνο αυτές', () => {
    const own = [{ key: 'u1', name: 'Περίπολο', grp: 'kol' as const }];
    const blocks = [{ id: 'b1', name: 'ΠΕΡΙΠΟΛΟΣ', hkCol: 'u1' }, { id: 'b2', name: 'ΜΑΓΕΙΡΕΙΑ', hkCol: 'mag' }, { id: 'b3', name: 'ΠΥΛΗ' }, { id: 'b4', name: 'ΠΑΛΙΑ', hkCol: 'u1', gone: '2026-01-01' }, { id: 'b5', name: 'ΚΡΥΦΗ', hkCol: 'u1', hidden: true }];
    const st = settings({ lists: { ...s0.settings.lists, hkCols: own }, blocks, blocksSpen: [] });
    expect(svcColumns(st as any)).toEqual([{ id: 'b1', name: 'ΠΕΡΙΠΟΛΟΣ', key: 'u1', col: 'Περίπολο' }]);
    expect(colOfPick('svc', ['u1'], st as any)).toEqual({ t: 'state', keys: ['u1'] }); expect(colOfPick('svc', [], st as any)).toBeNull();
  });
  it('«Οι άνδρες της υπηρεσίας …»: διαλέγεις υπηρεσία και η ετικέτα μετρά τη στήλη της· χωρίς υπηρεσία υπάρχει ο σύνδεσμος προς «Δικές μου στήλες»', async () => {
    const own = [{ key: 'u1', name: 'Περίπολο', grp: 'kol' as const }];
    const st = settings({ lists: { ...s0.settings.lists, hkCols: own }, blocks: [{ id: 'b1', name: 'ΠΕΡΙΠΟΛΟΣ', hkCol: 'u1', kind: 'other', armed: false, posts: [] }], blocksSpen: [] });
    const heads: any[] = []; const nav = await open(st, (ref, head) => heads.push([ref, head]));
    await act(async () => { document.getElementById('hm-kind')!.click(); });
    const kind = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((x) => x.textContent === 'Επικεφαλίδα: τι μετρά (κατάσταση, δύναμη)')!;
    await act(async () => { (kind as HTMLElement).click(); });
    await act(async () => { document.getElementById('hm-pick')!.click(); });
    const pick = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((x) => x.textContent === 'Οι άνδρες της υπηρεσίας …')!; expect(pick).toBeTruthy();
    await act(async () => { (pick as HTMLElement).click(); });
    expect(btn(/^Βάλε$/)!.disabled).toBe(true);
    await act(async () => { document.getElementById('hm-svc')!.click(); });
    const svc = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((x) => /ΠΕΡΙΠΟΛΟΣ/.test(x.textContent || ''))!; await act(async () => { (svc as HTMLElement).click(); });
    expect(btn(/^Βάλε$/)!.disabled).toBe(false); await act(async () => { btn(/^Βάλε$/)!.click(); });
    expect(heads).toEqual([['B2', { ref: 'B2', t: 'col', col: { t: 'state', keys: ['u1'] } }]]);
    await act(async () => { btn(/Δικές μου στήλες/)!.click(); }); expect(nav.go).toHaveBeenCalledWith('hkai', { hkset: 'cols' });   // «Δικές μου στήλες» = HkColsCard, tab «Στήλες» of «ΗΚΑΙ › Στήσιμο» (PC.6a)
  });
  it('χωρίς υπηρεσία με δική της στήλη το πλαίσιο το λέει και δείχνει τον σύνδεσμο', async () => {
    await open(settings());
    await act(async () => { document.getElementById('hm-kind')!.click(); });
    await act(async () => { ([...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((x) => x.textContent === 'Επικεφαλίδα: τι μετρά (κατάσταση, δύναμη)') as HTMLElement).click(); });
    await act(async () => { document.getElementById('hm-pick')!.click(); });
    await act(async () => { ([...document.querySelectorAll('.ui-dd__pop [role="option"]')].find((x) => x.textContent === 'Οι άνδρες της υπηρεσίας …') as HTMLElement).click(); });
    expect(document.body.textContent).toContain('Καμία υπηρεσία δεν έχει δική σου στήλη ΗΚΑΙ'); expect(btn(/Δικές μου στήλες/)).toBeTruthy();
  });
});

describe('Εξοδούχοι: το μήνυμα του χάρτη συμφωνεί με τις προτάσεις του (P-085b)', () => {
  const html = (slots: MapSlot[], props: MapSlot[]) => renderToString(React.createElement(OutsHint as any, { slots, props, others: false })).replace(/<!-- -->/g, '');
  const list = (state: string): MapSlot => ({ ref: 'C4', t: 'list', state, i: 0, part: 'name' });
  it('με πρόταση για τη λίστα δεν λέει ότι δεν έχει λίστα· λέει ότι υπάρχει πρόταση', () => {
    expect(html([], [])).toContain('Ο χάρτης δεν έχει λίστα εξοδούχων ούτε παραμενόντων');
    const a = html([], [list('out:OUT'), { ...list('out:STAY'), ref: 'F4' }]); expect(a).not.toContain('δεν έχει λίστα'); expect(a).toContain('προτείνει λίστα εξοδούχων και παραμενόντων'); expect(a).toContain('Δέξου');
    const b = html([], [list('out:OUT')]); expect(b).toContain('Ο χάρτης δεν έχει λίστα παραμενόντων'); expect(b).not.toContain('δεν έχει λίστα εξοδούχων');
    expect(html([list('out:OUT'), { ...list('out:STAY'), ref: 'F4' }], [])).toBe('');
  });
});
