// @vitest-environment jsdom
// biome-ignore-all format: dense test code, like the other cell-map tests
// PR 2.13 (Michael 9/12; P-078 P-091 P-210 P-179 P-228 P-090 P-231 P-182 P-114 P-155a R3-1): «Χάρτης…» ανοίγει πρώτο, ο φάκελος μένει.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { fakeState } from './fixtures';
import type { CellMap } from '../src/core/excel-in/cellMap';
import { copiesFor, knownSay, mapKnown, noteTo, type CopyNotes } from '../src/core/excel-in/cellMapKnown';
import { ADVICE, noCellWarned, withAdvice } from '../src/core/excel-in/cellMapAdvice';
import { headGuesser } from '../src/core/excel-in/cellMapHk';
import { defaultBinding, defaultText, pickedBinding } from '../src/renderer/pages/settings/model/formsView';
import { ExportProvider, StoreCtx, useExport } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { FormInfo } from '../src/shared/ipc/tpl';
import { waitUntil } from './support/wait';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const slots = (n: number) => Array.from({ length: n }, (_, i) => ({ ref: 'A' + (i + 1), t: 'text', text: 'x' })) as CellMap['slots'];
const HC = 'c'.repeat(40); const HC1 = 'd'.repeat(40);
const hk = (o: Partial<CellMap> = {}): CellMap => ({ id: 'a', kind: 'hkai', name: 'ΗΚΑΙ ΜΟΝΑΔΑΣ', sheet: 'Φ', hash: 'h1', done: true, slots: slots(48), ...o }) as CellMap;
const sv = (o: Partial<CellMap> = {}): CellMap => ({ id: 's', kind: 'services', phase: 'spen', name: 'ky', sheet: 'ΚΥ', hash: 'h1', done: true, slots: slots(3), ...o }) as CellMap;

describe('P-091 P-228: το ίδιο αρχείο ξανά', () => {
  it('«Ο χάρτης κρατήθηκε (48 κελιά)» για αρχείο με έτοιμο χάρτη· αντίγραφό του με όποιο όνομα είναι «αντίγραφο»', () => {
    const settings = { cellMaps: [hk({ copies: [HC] })] };
    expect(mapKnown(settings, 'hkai', 'ΗΚΑΙ ΜΟΝΑΔΑΣ', 'h1', [undefined])).toEqual({ kind: 'kept', cells: 48 });
    expect(mapKnown(settings, 'hkai', 'αλλο', HC, [undefined])).toEqual({ kind: 'copy' }); expect(knownSay({ kind: 'copy' })).toMatch(/αντίγραφο/);
    expect(knownSay({ kind: 'kept', cells: 48 })).toBe('Ο χάρτης κρατήθηκε (48 κελιά)');
  });
  it('χάρτης που δεν τελείωσε λέει ότι δεν είναι έτοιμος· άλλο περιεχόμενο του ίδιου αρχείου λέει «άλλαξε»· άγνωστο αρχείο δεν λέει τίποτα', () => {
    expect(mapKnown({ cellMaps: [hk({ done: false })] }, 'hkai', 'x', 'h1', [undefined])).toEqual({ kind: 'draft', cells: 48 });
    expect(knownSay({ kind: 'draft', cells: 2 })).toMatch(/δεν είναι έτοιμος/);
    expect(mapKnown({ cellMaps: [hk()] }, 'hkai', 'ΗΚΑΙ ΜΟΝΑΔΑΣ', 'h2', [undefined])).toEqual({ kind: 'changed' });
    expect(knownSay({ kind: 'changed' })).toMatch(/^Το αρχείο άλλαξε\. Πάτα «Χάρτης…»/);
    expect(mapKnown({ cellMaps: [hk()] }, 'hkai', 'άλλο όνομα', 'h2', [undefined])).toBeNull();
    expect(mapKnown({}, 'hkai', 'x', 'h1', [undefined])).toBeNull(); expect(knownSay(null)).toBeNull();
  });
  it('έντυπο υπηρεσιών: μετράει μόνο η φάση του εντύπου', () => {
    expect(mapKnown({ cellMaps: [sv()] }, 'services', 'ky', 'h1', ['spen'])).toEqual({ kind: 'kept', cells: 3 });
    expect(mapKnown({ cellMaps: [sv()] }, 'services', 'ky', 'h1', ['sven'])).toBeNull();
  });
});

describe('P-090 P-231: η «Προεπιλογή» κρατά τον φάκελο', () => {
  it('μένουν ο φάκελος και το «χωρίς υποφάκελο μήνα»· χωρίς κανένα, δεν μένει τίποτα', () => {
    expect(defaultBinding({ file: '/u/a.xlsx', sheet: 'Φ', dir: '/d', monthly: false, cells: { title: 'A1' } })).toEqual({ dir: '/d', monthly: false });
    expect(defaultBinding({ file: '/u/a.xlsx', monthly: true })).toBeNull();
    expect(defaultBinding({ dir: '/d' })).toEqual({ dir: '/d' });
    expect(defaultText('ΗΚΑΙ', true)).toContain('ο φάκελος μένει'); expect(defaultText('ΗΚΑΙ', false)).not.toContain('μένει');
  });
  it('το αρχείο που δίνεις ξανά κρατά τον φάκελο και το «χωρίς υποφάκελο μήνα»', () => {
    const info = { ok: true, file: '/u/new.xlsx', custom: true, sheets: ['Φ', 'Π'], sheet: 'Φ', sheet2: 'Π' } as FormInfo;
    const b = pickedBinding('hkai', info, { dir: '/d', monthly: false });
    expect(b).toMatchObject({ file: '/u/new.xlsx', sheet: 'Φ', sheet2: 'Π', dir: '/d', monthly: false });
    expect(pickedBinding('hkai', info, { file: '/u/new.xlsx', cells: { title: 'B1' } }).cells).toEqual({ title: 'B1' });
    expect(pickedBinding('hkai', info, { file: '/u/old.xlsx', cells: { title: 'B1' } }).cells).toBeUndefined();
  });
});

describe('R3-1: αντίγραφο πριν αποθηκευτεί ο χάρτης', () => {
  it('το αντίγραφο που σημειώθηκε νωρίτερα μπαίνει στον χάρτη όταν αποθηκεύεται', () => {
    const notes: CopyNotes = new Map(); noteTo(notes, 'src', HC1); noteTo(notes, 'src', HC1); noteTo(notes, 'src', 'src'); noteTo(notes, 'other', 'cp9');
    expect(copiesFor(notes, 'src', undefined)).toEqual([HC1]); expect(copiesFor(notes, 'src', ['old'])).toEqual(['old', HC1]);
    expect(copiesFor(notes, 'none', undefined)).toBeUndefined();
    const settings = { cellMaps: [hk({ hash: 'src', copies: copiesFor(notes, 'src', undefined) })] };
    expect(mapKnown(settings, 'hkai', 'τίποτα', HC1, [undefined])).toEqual({ kind: 'copy' });
  });
});

describe('P-114: οι προειδοποιήσεις της ΗΚΑΙ λένε τι να κάνεις', () => {
  it('«Ο χάρτης δεν έχει κελί…» τελειώνει με «Άνοιξε τον χάρτη και απάντησε…», μία φορά· οι άλλες μένουν όπως είναι', () => {
    const w = ['Ο χάρτης δεν έχει κελί για «5. Αιτήσεις» της πίσω σελίδας: 6 μεταβολές δεν γράφτηκαν', 'Άλλο', 'Ο χάρτης δεν έχει κελιά για την πίσω σελίδα (…). Για να γράφονται, πες τα κελιά τους στο «Χάρτης…» (Ρυθμίσεις › Αρχεία Excel).'];
    const out = withAdvice(w);
    expect(out[0]).toBe(w[0] + ADVICE); expect(out[0]).toContain('Άνοιξε τον χάρτη και απάντησε'); expect(out[1]).toBe('Άλλο'); expect(out[2]).toBe(w[2]);
    expect(withAdvice(out)).toEqual(out); expect(noCellWarned(w)).toBe(true); expect(noCellWarned(['Άλλο'])).toBe(false);
  });
});

describe('P-210: Λόχος', () => {
  it('η γραμμή «ΥΠΟΛΟΧΑΓΟΙ» διαβάζεται ως ο βαθμός του Υπολοχαγού και στον Λόχο', () => {
    const settings = { ...fakeState(10).settings, unitKind: 'lochos' as const };
    expect(headGuesser(settings)('ΥΠΟΛΟΧΑΓΟΙ')).toEqual({ t: 'who', row: { keys: ['Ανθυπίλαρχοι-Ανθλγοι'], ranks: ['rank:ΥΠΟΛΟΧΑΓΟΣ'] } });
  });
});

describe('το παράθυρο ελέγχου προσφέρει «Μία φορά με το έντυπο της εφαρμογής»', () => {
  let root: Root | null = null; let host: HTMLElement | null = null;
  beforeAll(() => {
    (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
    (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
    const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
  });
  afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });
  const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
  function Go() { const ex = useExport(); return React.createElement('button', { onClick: () => { ex('hkai', '2026-10-13', 'η ΗΚΑΙ'); } }, 'βγάλε'); }
  const run = async (first: object) => {
    const calls: unknown[] = [];
    (window as any).api = { exportFile: async (_k: string, _d: string, o?: unknown) => { calls.push(o); return (o as any)?.appTpl ? { ok: true, file: '/x/ΗΚΑΙ.xlsx', warnings: [] } : first; }, openFolder() {} };
    const store: any = { state: fakeState(10), today: '2026-10-13', refresh: async () => {}, sync: async () => {}, run: async () => {} };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host);
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(ExportProvider, null, React.createElement(Go))))); });
    await act(async () => { btn(/^βγάλε$/)!.click(); }); await waitUntil(() => !!document.body.querySelector('[role=alertdialog]'), 'το παράθυρο ελέγχου άνοιξε');
    return calls;
  };
  it('με το αρχείο της μονάδας: το κουμπί βγάζει το έντυπο της εφαρμογής μία φορά', async () => {
    const calls = await run({ ok: false, error: 'x', needAck: true, checks: [{ level: 'warn', text: 'Προσοχή' }], ownForm: { form: 'hkai', file: 'ΗΚΑΙ.xlsx' } });
    expect(btn(/^Μία φορά με το έντυπο της εφαρμογής$/)).toBeTruthy(); expect(btn(/^Το ξέρω, συνέχισε$/)).toBeTruthy();
    await act(async () => { btn(/^Μία φορά με το έντυπο της εφαρμογής$/)!.click(); }); await waitUntil(() => calls.length >= 2, 'η δεύτερη εξαγωγή ζητήθηκε');
    expect(calls.map(o => !!(o as any)?.appTpl)).toEqual([false, true]);
  });
  it('χωρίς αρχείο της μονάδας δεν υπάρχει το κουμπί', async () => {
    await run({ ok: false, error: 'x', needAck: true, checks: [{ level: 'warn', text: 'Προσοχή' }] });
    expect(btn(/^Μία φορά με το έντυπο της εφαρμογής$/)).toBeFalsy(); expect(btn(/^Το ξέρω, συνέχισε$/)).toBeTruthy();
  });
});

describe('P-155 a (Q6): «Βγάλε όλους όσοι μπορούν» όταν η υπηρεσία τελειώνει μετά την ώρα εξόδου', async () => {
  const { apply } = await import('../src/core/commands');
  const { dutyEndsAfterOut } = await import('../src/core/outs/autoOut');
  const { makeAllCan } = await import('../src/renderer/pages/outs/model/outsActions');
  const { parseD, addDays } = await import('../src/core/lib/dates');
  let seq = 0; const ctx = { today: '2026-10-12', newId: () => 'z' + ++seq };
  const D1 = '2026-10-13', D2 = addDays(D1, 1);
  const base = () => { const s = fakeState(70); return apply(s, { t: 'autofill', date: D1 }, ctx).state; };
  const early = (s: ReturnType<typeof base>) => { const w = parseD(D2).getDay(); const week = { ...(s.rules.week || {}) } as Record<number, any>; week[w] = { ...(week[w] || { backOut: '22:00', backDn: '06:00', train: true }), out: '09:00' }; return { ...s, rules: { ...s.rules, week } } as typeof s; };
  it('με έξοδο στις 09:00 οι άνθρωποι της χθεσινής υπηρεσίας που τελειώνει αργότερα παίρνουν έξοδο από την ώρα που τελειώνει', () => {
    const s = early(base()); const ends = dutyEndsAfterOut(s, D2);
    expect(ends.size).toBeGreaterThan(0);
    let draft: Record<number, string> = {}; let notes: Record<number, string> = {};
    const people = s.people.filter(p => ends.has(p.id));
    makeAllCan({ state: s, date: D2, people, reasons: {}, aways: new Set(), room: null, draft, notes,
      setDraft: (v: any) => { draft = typeof v === 'function' ? v(draft) : v; }, setNotes: (v: any) => { notes = typeof v === 'function' ? v(notes) : v; } } as any)();
    for (const p of people) { expect(draft[p.id]).toBe('OUT'); expect(notes[p.id]).toMatch(/^Βγαίνει \d\d:\d\d \(τέλος υπηρεσίας\)$/); }
    // μια σημείωση που υπάρχει ήδη δεν αλλάζει
    const first = people[0]; notes = { [first.id]: 'δικό μου' }; draft = {};
    makeAllCan({ state: s, date: D2, people, reasons: {}, aways: new Set(), room: null, draft, notes, setDraft: (v: any) => { draft = v(draft); }, setNotes: (v: any) => { notes = v(notes); } } as any)();
    expect(notes[first.id]).toBe('δικό μου');
  });
  it('με την κανονική ώρα εξόδου (17:00) δεν μπαίνει σημείωση σε κανέναν', () => {
    const s = base(); expect(dutyEndsAfterOut(s, D2).size).toBe(0);
  });
});
