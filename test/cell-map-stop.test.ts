// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// «Το πρότυπο δεν είναι έτοιμο» (Michael 4/12, βήμα 2δ του «Χάρτη προτύπου»): όταν το αρχείο υπηρεσιών της μονάδας δεν γεμίζει, η εξαγωγή λέει τι μένει και
// το παράθυρο δίνει «Άνοιξε τον χάρτη…» και «Βγάλ' το με το έντυπο της εφαρμογής»· το ίδιο κουμπί στην προεπισκόπηση· θέση που πήρε κελί φεύγει από το
// «Δεν μπαίνουν σε αυτό το έντυπο». Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { sv2 } from './tpl-sv-layouts';
import { fakeState } from './fixtures';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { fillFroura, TemplateError } from '../src/main/exports';
import { tplHash } from '../src/main/shared/forms/cellFill';
import type { CellMap, MapSlot } from '../src/core/excel-in/cellMap';
import { liveSkip, mapServices } from '../src/core/excel-in/cellMapEdit';
import type { AppState } from '../src/core/model/state';
import { ExportProvider, MapOpenCtx, NavCtx, StoreCtx, useExport } from '../src/renderer/shared/model';
import { RealPreview } from '../src/renderer/widgets/real-preview';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { ExportOpts, ExportResult } from '../src/shared/ipc/types';
import { waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D2 = '2026-10-13';
let seq = 0; const ctx: Ctx = { today: '2026-10-12', newId: () => 'q' + ++seq };
const svState = (): AppState => { let s = fakeState(70); s = { ...s, settings: { ...s.settings, phase: 'spen' } }; return apply(s, { t: 'autofill', date: D2 }, ctx).state; };
const withMaps = (s: AppState, cellMaps: unknown[]): AppState => ({ ...s, settings: { ...s.settings, cellMaps: cellMaps as CellMap[] } });
const STOP = { form: 'frouraSpen' as const, file: 'ΥΠΗΡΕΣΙΕΣ_ΛΟΧΟΥ.xlsx' };
const TEXT = 'Το πρότυπο «ΚΥ» δεν είναι έτοιμο: μένουν 2 θέσεις χωρίς κελί (ΤΑΕ). Η εφαρμογή δεν έγραψε τίποτα.';

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
const dialog = () => document.body.querySelector('[role=alertdialog]');
const asked = () => waitUntil(() => !!dialog(), 'το παράθυρο «Το πρότυπο δεν είναι έτοιμο» άνοιξε');
const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
const mount = async (el: React.ReactElement, opened: string[]) => {
  const store: any = { state: fakeState(10), today: D2, refresh: async () => {}, sync: async () => {}, run: async () => {} };
  host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
  await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(NavCtx.Provider, { value: { go() {} } as any },
    React.createElement(MapOpenCtx.Provider, { value: (f: string) => { opened.push(f); } }, el))))); });
  await waitUntil(() => !(document.body.textContent || '').includes('Φτιάχνεται η προεπισκόπηση…'), 'η οθόνη φορτώθηκε');
};

describe('η εξαγωγή λέει τι μένει στον χάρτη', () => {
  it('χάρτης που δεν τελείωσε: οι υπηρεσίες με θέσεις χωρίς κελί· όταν όλες έχουν απάντηση, λείπει μόνο το «Αποθήκευση και χρήση»', async () => {
    const t = await sv2(1); const s0 = svState(); const svcs = mapServices(s0, 'spen'); const all = svcs.flatMap(v => v.seats.map(x => x.k));
    const base = { id: 'm1', kind: 'services', phase: 'spen', name: 'ΚΥ', sheet: t.sheet, hash: tplHash(t.buf), done: false };
    const one: MapSlot = { ref: 'A1', t: 'text', text: 'ΥΠΗΡΕΣΙΕΣ {date}' };
    // καμία θέση με κελί, όλες εκτός από τις θέσεις της πρώτης υπηρεσίας «δεν μπαίνουν»: μένουν οι θέσεις της
    const first = svcs[0]; const skip = all.filter(k => !first.seats.some(x => x.k === k));
    const e1 = await fillFroura(t.buf, withMaps(s0, [{ ...base, slots: [one], skip }]), D2, 'spen').catch(e => e);
    expect(e1).toBeInstanceOf(TemplateError);
    expect(e1.message).toContain('δεν είναι έτοιμο: ' + (first.seats.length === 1 ? 'μένει 1 θέση χωρίς κελί' : 'μένουν ' + first.seats.length + ' θέσεις χωρίς κελί') + ' (' + first.label + ')');
    expect(e1.message).toContain('Η εφαρμογή δεν έγραψε τίποτα');
    const e2 = await fillFroura(t.buf, withMaps(s0, [{ ...base, slots: [one], skip: all }]), D2, 'spen').catch(e => e);
    expect(e2.message).toContain('δεν είναι έτοιμο: δεν έχεις πατήσει «Αποθήκευση και χρήση» στον χάρτη του');
  });
  it('θέση που πήρε κελί ονόματος φεύγει από το «Δεν μπαίνουν σε αυτό το έντυπο»· κελί μόνο για τον βαθμό δεν αρκεί', () => {
    const slots: MapSlot[] = [{ ref: 'E4', t: 'seat', k: 'th1', part: 'name' }, { ref: 'D5', t: 'seat', k: 'th2', part: 'rank' }, { ref: 'A1', t: 'text', text: 'x' }];
    expect(liveSkip(['th1', 'th2', 'op1'], slots)).toEqual(['th2', 'op1']); expect(liveSkip([], slots)).toEqual([]);
  });
});

describe('το παράθυρο «Το πρότυπο δεν είναι έτοιμο»', () => {
  function Go() { const ex = useExport(); return React.createElement('button', { onClick: () => { ex('froura', D2, 'η ΦΡΟΥΡΑ'); } }, 'βγάλε'); }
  const api = (calls: (ExportOpts | undefined)[], first: ExportResult) => { (window as any).api = { exportFile: async (_k: string, _d: string, o?: ExportOpts) => { calls.push(o); return o?.appTpl ? { ok: true, file: '/x/ΦΡΟΥΡΑ.xlsx', warnings: [] } : first; }, openFolder() {} }; };
  it('λέει το αρχείο και τον λόγο· «Άνοιξε τον χάρτη…» ανοίγει τον χάρτη αυτού του εντύπου', async () => {
    const calls: (ExportOpts | undefined)[] = []; const opened: string[] = []; api(calls, { ok: false, error: TEXT, checks: [{ level: 'err', text: TEXT }], tplStop: STOP });
    await mount(React.createElement(ExportProvider, null, React.createElement(Go)), opened);
    await act(async () => { btn(/^βγάλε$/)!.click(); }); await asked();
    const dlg = document.body.querySelector('[role=alertdialog]')!; expect(dlg.textContent).toContain('Το πρότυπο «ΥΠΗΡΕΣΙΕΣ_ΛΟΧΟΥ.xlsx» δεν είναι έτοιμο'); expect(dlg.textContent).toContain('μένουν 2 θέσεις χωρίς κελί (ΤΑΕ)');
    expect(btn(/^Άκυρο$/)).toBeTruthy(); expect(btn(/^Βγάλ' το με το έντυπο της εφαρμογής$/)).toBeTruthy(); expect(btn(/^Κλείσιμο$/)).toBeFalsy();
    await act(async () => { btn(/^Άνοιξε τον χάρτη…$/)!.click(); }); await waitUntil(() => opened.length > 0 && !dialog(), 'ο χάρτης άνοιξε και το παράθυρο έκλεισε');
    expect(opened).toEqual(['frouraSpen']); expect(document.body.querySelector('[role=alertdialog]')).toBeNull(); expect(calls.length).toBe(1);
  });
  it('«Βγάλ\' το με το έντυπο της εφαρμογής»: η εξαγωγή ξαναγίνεται με appTpl και βγαίνει', async () => {
    const calls: (ExportOpts | undefined)[] = []; const opened: string[] = []; api(calls, { ok: false, error: TEXT, checks: [{ level: 'err', text: TEXT }], tplStop: STOP });
    await mount(React.createElement(ExportProvider, null, React.createElement(Go)), opened);
    await act(async () => { btn(/^βγάλε$/)!.click(); }); await asked();
    await act(async () => { btn(/^Βγάλ' το με το έντυπο της εφαρμογής$/)!.click(); }); await waitUntil(() => (document.body.textContent || '').includes('Βγήκε η ΦΡΟΥΡΑ'), 'βγήκε η ΦΡΟΥΡΑ');
    expect(calls.map(o => !!o?.appTpl)).toEqual([false, true]); expect(opened).toEqual([]); expect(document.body.querySelector('[role=alertdialog]')).toBeNull();
    expect(document.body.textContent).toContain('Βγήκε η ΦΡΟΥΡΑ');
  });
  it('λάθος προτύπου χωρίς δικό της αρχείο υπηρεσιών: το παράθυρο όπως πριν, με «Κλείσιμο»', async () => {
    const calls: (ExportOpts | undefined)[] = []; const opened: string[] = []; api(calls, { ok: false, error: 'Το template έχει χάσει τύπους', checks: [{ level: 'err', text: 'Το template έχει χάσει τύπους' }] });
    await mount(React.createElement(ExportProvider, null, React.createElement(Go)), opened);
    await act(async () => { btn(/^βγάλε$/)!.click(); }); await asked();
    expect(document.body.querySelector('[role=alertdialog]')!.textContent).toContain('Δεν μπορεί να βγει η ΦΡΟΥΡΑ'); expect(btn(/^Κλείσιμο$/)).toBeTruthy(); expect(btn(/^Άνοιξε τον χάρτη…$/)).toBeFalsy();
  });
});

describe('η προεπισκόπηση', () => {
  it('όταν το αρχείο της μονάδας δεν γεμίζει δείχνει τον λόγο και «Άνοιξε τον χάρτη…»· χωρίς tplStop μόνο «Ξαναδοκίμασε»', async () => {
    const opened: string[] = []; (window as any).api = { formPreview: async () => ({ ok: false, error: TEXT, tplStop: STOP }) };
    await mount(React.createElement(RealPreview, { req: { kind: 'froura', date: D2 } }), opened);
    expect(document.body.textContent).toContain('μένουν 2 θέσεις χωρίς κελί'); expect(btn(/^Ξαναδοκίμασε$/)).toBeTruthy();
    await act(async () => { btn(/^Άνοιξε τον χάρτη…$/)!.click(); }); expect(opened).toEqual(['frouraSpen']);
    act(() => root!.unmount()); host!.remove(); root = null; host = null;
    (window as any).api = { formPreview: async () => ({ ok: false, error: 'Λείπει το έντυπο' }) };
    await mount(React.createElement(RealPreview, { req: { kind: 'froura', date: D2 } }), opened);
    expect(document.body.textContent).toContain('Λείπει το έντυπο'); expect(btn(/^Άνοιξε τον χάρτη…$/)).toBeFalsy();
  });
});
