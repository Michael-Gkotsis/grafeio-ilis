// @vitest-environment jsdom
// biome-ignore-all format: dense test code, kept line for line as in main
// Η οθόνη «Χάρτης…» της ΗΚΑΙ (Michael 4/12, βήμα 3β): το πρόχειρο (επικεφαλίδες, κελιά «ένα ένα», βγαλμένα κελιά, «δεν μπαίνει», μηδενικά), γιατί δεν ανοίγει
// η «Αποθήκευση και χρήση», οι λέξεις που δείχνει η οθόνη, η φόρμα «ετικέτα: αριθμός» με κελιά ένα ένα ως το αρχείο, και το παράθυρο: δέξου τις προτάσεις,
// απάντησε τις κόκκινες ετικέτες, «Δεν μπαίνουν σε αυτό το έντυπο», αποθήκευση. Μόνο ψεύτικα ονόματα.
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import React, { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hk4, hk6, type HkTpl } from './tpl-hk-layouts';
import { genHkState } from './hk-gen';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, hkModelOf, mapTry } from '../src/main/cellMapModel';
import { fillHkai } from '../src/main/exports';
import { previewOf } from '../src/main/features/print/formPreview';
import { askHeads, COL_SKIP, crossCells, crossSlots, hkCover, ROW_SKIP, type HkSheet } from '../src/core/excel-in/cellMapHk';
import { COL_PICKS, colOfPick, colText, coverKeys, HK_DRAFT0, hkCoverShown, hkDraftOf, hkPropCells, hkPrune, hkSlots, hkWhyNot, leftGuess, pickOfCol, rowText, skipLabels, type HkDraft } from '../src/core/excel-in/cellMapHkDraft';
import type { CellMap, MapHead, MapSlot } from '../src/core/excel-in/cellMap';
import { sortRefs, type MapModel, type MapSaveReq } from '../src/core/excel-in/cellMapEdit';
import { absKeysOf, hkRowList, kolKeysOf } from '../src/core/people/hkRows';
import { hkaiCounts } from '../src/core/duty/hkaiCount';
import type { AppState } from '../src/core/model/state';
import { HkMapBody, HkMapDialog, type HkBodyProps } from '../src/renderer/features/cell-map';
import { StoreCtx } from '../src/renderer/shared/model';
import { ToastProvider } from '../src/renderer/shared/ui';
import type { MapScreen } from '../src/shared/ipc/cellMap';

(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;
const D = '2026-10-27'; let seq = 0; const ctx: Ctx = { today: D, newId: () => 'u' + ++seq };
const A1 = (r: number, c: number) => { let s = ''; for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s + r; };
const hkState = (seed: number) => genHkState(seed, { nofixed: true, plainRanks: true });
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmaphks-'));
const fileOf = (buf: Buffer, name = 'hkai.xlsx') => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
const refOf = (m: MapModel, text: string) => Object.keys(m.texts).find(k => m.texts[k] === text)!;
const byRef = (l: MapSlot[]) => [...l].sort((a, b) => sortRefs([a.ref, b.ref])[0] === a.ref ? -1 : 1);
const cells = async (buf: Buffer, sheet: string) => { const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); const out = new Map<string, string>(); wb.getWorksheet(sheet)!.eachRow((row, r) => row.eachCell((c, cc) => { const v = c.value; if (v != null && v !== '') out.set(A1(r, cc), typeof v === 'object' && 'formula' in v ? '=' + v.formula : String(v)); })); return out; };
// πόσους θέλει η αλήθεια της διάταξης σε ένα κελί, από το hkaiCounts
function hkWant(s: AppState, x: { rows: string[]; col: string }): number {
  const hk = hkaiCounts(s, D); let n = 0;
  for (const r of x.rows) { const y = hk.rank[r]; if (!y) continue; if (x.col === 'n') n += y.n; else for (const k of x.col.split('+')) n += y.c[k] || 0; }
  return n;
}
// HK6 με ό,τι διαβάζει η εφαρμογή δεκτό και τις δύο δικές στήλες «δεν μετριέται»
async function hk6Done(seed: number) {
  const t = await hk6(seed); const s = hkState(seed); const f = fileOf(t.buf); const { model, buf } = await hkModelOf(f, s); const sh = sheetOf(model);
  const heads: MapHead[] = [...(model.heads || []), ...askHeads(model.heads || [], sh).map((a): MapHead => ({ ref: a.ref, t: 'skip' }))];
  return { t, s, f, model, buf, sh, heads };
}

let root: Root | null = null; let host: HTMLElement | null = null;
beforeAll(() => {
  (window as any).matchMedia = (q: string) => ({ matches: false, media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} });
  (globalThis as any).ResizeObserver = class { observe() {} unobserve() {} disconnect() {} };
  const e = console.error; vi.spyOn(console, 'error').mockImplementation((...a: unknown[]) => { if (!/^Warning:/.test(String(a[0]))) e(...a); });
});
afterEach(() => { if (root) act(() => root!.unmount()); host?.remove(); root = null; host = null; });

describe('το πρόχειρο του χάρτη ΗΚΑΙ', () => {
  it('τα κελιά του: διασταυρώσεις των επικεφαλίδων, από πάνω όσα είπε ο χρήστης ένα ένα, χωρίς όσα έβγαλε· τα μηδενικά σε όλα τα πλήθη', async () => {
    const { sh, heads } = await hk6Done(1); const cross = crossSlots(crossCells(heads, sh)); expect(cross.length).toBeGreaterThan(100);
    expect(hkSlots({ ...HK_DRAFT0, heads }, sh)).toEqual(cross);
    const a = cross[0], b = cross[1], c = cross[2]; if (a.t !== 'count') throw new Error('count');
    const own: MapSlot[] = [{ ref: a.ref, t: 'count', row: { keys: hkRowList(undefined) }, col: { t: 'force' } }, { ref: 'A1', t: 'text', text: 'ΤΗΣ {date}' }];
    const d: HkDraft = { heads, own, off: [b.ref], skip: [], zero: true }; const got = hkSlots(d, sh);
    expect(got).toHaveLength(cross.length);   // -1 βγαλμένο, +1 κείμενο
    expect(got.find(x => x.ref === a.ref)).toEqual({ ...own[0], zero: true }); expect(got.find(x => x.ref === b.ref)).toBeUndefined();
    expect(got.find(x => x.ref === c.ref)).toEqual({ ...c, zero: true }); expect(got.find(x => x.ref === 'A1')).toEqual(own[1]);
    expect(got.filter(x => x.t === 'count').every(x => x.t === 'count' && x.zero === true)).toBe(true);
  });
  it('αποθήκευση και ξανά άνοιγμα: το ίδιο πρόχειρο (επικεφαλίδες, κελιά ένα ένα, βγαλμένα, «δεν μπαίνει», μηδενικά)', async () => {
    const { s, model, sh, heads } = await hk6Done(2); const cross = crossSlots(crossCells(heads, sh)); const a = cross[5];
    const own: MapSlot[] = [{ ref: a.ref, t: 'count', row: { keys: ['Λοχίες', 'Δεκανείς'] }, col: { t: 'state', keys: ['ka', 'eid'] } }, { ref: 'B1', t: 'text', text: 'ΤΗΣ {dateLong}' }];
    for (const zero of [false, true]) {
      const d: HkDraft = { heads, own, off: [cross[7].ref, cross[9].ref], skip: [COL_SKIP + 'os', ROW_SKIP + 'ΔΕΑ'], zero };
      const map = draftMap({ kind: 'hkai', sheet: model.sheet, phase: model.phase, slots: hkSlots(d, sh), skip: d.skip, heads, done: false }, model.hash, { id: 'm', name: 'x', done: false });
      const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state; const back = hkDraftOf(st.settings.cellMaps![0] as CellMap, sh);
      expect({ ...back, own: byRef(back.own), off: sortRefs(back.off) }).toEqual({ ...d, own: byRef(d.own), off: sortRefs(d.off) });
      expect(hkSlots(back, sh)).toEqual(hkSlots(d, sh));
    }
    expect(hkDraftOf(null, sh)).toEqual(HK_DRAFT0);
  });
  it('κίτρινα κελιά = όσα θα έμπαιναν με τις προτάσεις που δεν έχει δεχτεί ακόμα', async () => {
    const { model, sh } = await hk6Done(1); const props = model.heads || []; const all = crossCells(props, sh);
    expect(hkPropCells(HK_DRAFT0, props, sh).map(x => x.ref)).toEqual(all.map(x => x.ref));
    const who = props.filter(h => h.t === 'who'), cols = props.filter(h => h.t === 'col');
    const half: HkDraft = { ...HK_DRAFT0, heads: [...who, cols[0]] }; const have = hkSlots(half, sh).map(x => x.ref); expect(have).toHaveLength(who.length);
    expect(hkPropCells(half, props, sh).map(x => x.ref)).toEqual(all.map(x => x.ref).filter(a => !have.includes(a)));
    expect(hkPropCells({ ...HK_DRAFT0, heads: props }, props, sh)).toEqual([]);
    // κελί που ο χρήστης έβγαλε δεν ξαναγίνεται κίτρινο
    expect(hkPropCells({ ...half, off: [all[all.length - 1].ref] }, props, sh).map(x => x.ref)).not.toContain(all[all.length - 1].ref);
  });
  it('γιατί δεν ανοίγει η «Αποθήκευση και χρήση»: κανένα κελί, ετικέτες που θέλουν απάντηση, γραμμές ή καταστάσεις χωρίς κελί, κελιά που δεν γράφονται', async () => {
    const { s, model, sh, heads } = await hk6Done(1); const st = s.settings;
    expect(hkWhyNot(HK_DRAFT0, sh, st)).toBe('Ο χάρτης δεν έχει κανένα κελί');
    expect(hkWhyNot({ ...HK_DRAFT0, heads: model.heads || [] }, sh, st)).toBe('Επικεφαλίδες που θέλουν απάντηση: «ΚΑΡΑΝΤΙΝΑ», «ΑΣΚΗΣΗ»');
    const d: HkDraft = { ...HK_DRAFT0, heads }; expect(hkWhyNot(d, sh, st)).toMatch(/^Χωρίς κελί: /);
    const c = hkCover(st, hkSlots(d, sh), []); const full = { ...d, skip: c.cols.map(x => COL_SKIP + x.key) };
    expect(hkWhyNot(full, sh, st)).toBe(''); expect(hkWhyNot(full, sh, st, [{ ref: 'C9' }])).toBe('Κελιά που δεν γράφονται: C9');
  });
  it('«δεν μπαίνει σε αυτό το έντυπο»: μόνο ό,τι λείπει και με τις προτάσεις δεκτές· γραμμή ή κατάσταση που παίρνει κελί βγαίνει από τη λίστα', async () => {
    const { s, model, sh, heads } = await hk6Done(1); const st = s.settings; const props = model.heads || [];
    // στην αρχή όλα λείπουν, αλλά η οθόνη δείχνει μόνο όσα θα έλειπαν και με τις κίτρινες προτάσεις
    expect(coverKeys(hkCover(st, [], []))).toHaveLength(30);
    const shown = hkCoverShown(HK_DRAFT0, props, sh, st); expect(shown.rows).toEqual([]); expect(shown.cols.map(x => x.key)).toEqual(['os', 'sid', 'kin', 'prat', 'adik', 'fp', 'fyl', 'apal']);
    expect(coverKeys(shown)).toEqual(['os', 'sid', 'kin', 'prat', 'adik', 'fp', 'fyl', 'apal'].map(k => COL_SKIP + k));
    expect(skipLabels([ROW_SKIP + 'ΔΕΑ', COL_SKIP + 'os', COL_SKIP + 'fp'], st)).toEqual(['ΔΕΑ', 'Ο/Σ', 'Φύλλα πορείας - μεταβάσεως']);
    // ο χρήστης είπε «δεν μπαίνουν» για Λοχίες και Ο/Σ ενώ δεν είχε ακόμα επικεφαλίδες· μετά τις δέχεται: οι Λοχίες έχουν κελί, η απάντηση φεύγει· το Ο/Σ μένει
    const early: HkDraft = { ...HK_DRAFT0, skip: [ROW_SKIP + 'Λοχίες', COL_SKIP + 'os'] };
    expect(hkPrune(early, sh, st)).toBe(early);
    expect(hkPrune({ ...early, heads }, sh, st).skip).toEqual([COL_SKIP + 'os']);
    const lox = heads.find(h => h.t === 'who' && h.row.keys.includes('Λοχίες'))!;
    expect(hkCover(st, hkSlots(hkPrune({ ...early, heads }, sh, st), sh), [COL_SKIP + 'os']).rows).toEqual([]);
    expect(hkCover(st, hkSlots({ ...HK_DRAFT0, heads: heads.filter(h => h !== lox) }, sh), [COL_SKIP + 'os']).rows.map(x => x.key)).toEqual(['Λοχίες']);   // η επικεφαλίδα έφυγε: η οθόνη ρωτά ξανά
  });
  it('άδειο κελί δίπλα σε ετικέτα («ΤΙΜΩΡΗΜΕΝΟΙ: 3»): η εφαρμογή βάζει έτοιμη απάντηση μόνο όταν διαβάζει την ετικέτα με βεβαιότητα, και ποτέ λάθος', async () => {
    for (const seed of [1, 2, 3]) {
      const t = await hk4(seed); const s = hkState(seed); const { model } = await hkModelOf(fileOf(t.buf), s); const sh = sheetOf(model); let n = 0;
      for (const x of t.truth) {
        const g = leftGuess(A1(x.r, x.c), sh, s.settings); if (!g) continue; n++;
        expect(g.row.keys, g.text).toEqual(x.rows); expect(g.col, g.text).toEqual({ t: 'state', keys: x.col.split('+') });
      }
      expect(n).toBe(6);   // ΕΛΕΥΘΕΡΟΙ ΥΠΗΡΕΣΙΑΣ, ΤΙΜΩΡΗΜΕΝΟΙ, ΚΑΝΟΝΙΚΗ / ΑΝΑΡΡΩΤΙΚΗ / ΕΙΔΙΚΗ ΑΔΕΙΑ, ΝΟΣΟΚΟΜΕΙΟ· «ΔΥΝΑΜΗ ΣΤΕΛΕΧΩΝ», «ΣΕ ΥΠΗΡΕΣΙΑ», «ΑΠΟΣΠΑΣΜΕΝΟΙ» τα λέει ο χρήστης
      expect(leftGuess('A1', sh, s.settings)).toBeNull(); expect(leftGuess('x', sh, s.settings)).toBeNull();
    }
  });
  it('«τι μετρά»: κάθε επιλογή δίνει κανόνα που διαβάζεται πίσω ως η ίδια επιλογή· οι λέξεις της οθόνης', () => {
    const st = hkState(1).settings;
    for (const p of COL_PICKS) if (p.value !== 'states') { const col = colOfPick(p.value, [], st)!; expect(pickOfCol(col, st), p.value).toBe(p.value); expect(colText(col, st)).toBe(p.label.replace(/ \(.*$/, '')); }
    expect(colOfPick('states', [], st)).toBeNull(); expect(colOfPick('states', ['ka', 'eid'], st)).toEqual({ t: 'state', keys: ['ka', 'eid'] });
    expect(pickOfCol({ t: 'state', keys: ['ka', 'eid'] }, st)).toBe('states'); expect(colText({ t: 'state', keys: ['ka', 'eid'] }, st)).toBe('Κανονικές άδειες / ΑΜΔ / ΥΕΘΑ + Ειδικές άδειες');
    // ολόκληρη ομάδα = το σύνολό της
    expect(pickOfCol({ t: 'state', keys: kolKeysOf(st.lists) }, st)).toBe('sumK'); expect(pickOfCol({ t: 'state', keys: absKeysOf(st.lists).filter(k => k !== 'bl') }, st)).toBe('sumA');
    expect(rowText({ keys: hkRowList(st.lists) }, st)).toBe('Όλοι'); expect(rowText({ keys: ['Λοχίες', 'Δεκανείς'] }, st)).toBe('Λοχίες + Δεκανείς');
    expect(rowText({ keys: ['Στρατιώτες'], origins: ['origin:ΕΠΟΠ'], who: 'soldier' }, st)).toBe('Στρατιώτες (μόνο στρατιώτες, προέλευση ΕΠΟΠ)');
  });
});

describe('φόρμα «ετικέτα: αριθμός» (HK4): ο χρήστης λέει τα κελιά ένα ένα', () => {
  it('κελιά πλήθους και ο τίτλος με τη μέρα: δοκιμή, αποθήκευση, εξαγωγή με τους σωστούς αριθμούς· τίποτα άλλο δεν αλλάζει', async () => {
    for (const seed of [1, 2, 3]) {
      const t: HkTpl = await hk4(seed); const s = hkState(seed); const f = fileOf(t.buf); const { model, buf } = await hkModelOf(f, s); const sh = sheetOf(model);
      expect(model.heads).toEqual([]);
      const title = refOf(model, 'ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΟΥΛΑΜΟΥ ΔΙΟΙΚΗΣΕΩΣ');
      const own: MapSlot[] = [...t.truth.map((x): MapSlot => ({ ref: A1(x.r, x.c), t: 'count', row: { keys: x.rows }, col: x.col === 'n' ? { t: 'force' } : { t: 'state', keys: x.col.split('+') } })), { ref: title, t: 'text', text: 'ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΟΥΛΑΜΟΥ ΔΙΟΙΚΗΣΕΩΣ ΤΗΣ {date}' }];
      let d: HkDraft = { ...HK_DRAFT0, own, zero: true }; expect(hkWhyNot(d, sh, s.settings)).toMatch(/^Χωρίς κελί: /);
      const c = hkCover(s.settings, hkSlots(d, sh), []); expect(c.rows).toEqual([]);   // κάθε γραμμή μετριέται στη «ΔΥΝΑΜΗ»
      d = { ...d, skip: c.cols.map(x => COL_SKIP + x.key) }; expect(hkWhyNot(d, sh, s.settings)).toBe('');
      const req = { kind: 'hkai' as const, sheet: model.sheet, phase: model.phase, slots: hkSlots(d, sh), skip: d.skip, heads: d.heads };
      const tried = await mapTry(buf, s, { ...req, date: D }); expect(tried.refused).toEqual([]); expect(tried.written).toBe(own.length);
      const map = draftMap({ ...req, done: true }, model.hash, { id: 'm4', name: model.name, done: true });
      const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state;
      const r = await fillHkai(t.buf, st, D, { front: t.front }); const got = await cells(r.data, t.front); const was = await cells(t.buf, t.front);
      for (const x of t.truth) expect(got.get(A1(x.r, x.c)), A1(x.r, x.c) + ' ' + x.col).toBe(String(hkWant(s, x)));   // μηδενικά: γράφει 0
      expect(got.get(title)).toBe('ΗΜΕΡΗΣΙΑ ΑΝΑΦΟΡΑ ΟΥΛΑΜΟΥ ΔΙΟΙΚΗΣΕΩΣ ΤΗΣ 27/10/2026');
      const mine = new Set(own.map(x => x.ref)); for (const k of new Set([...got.keys(), ...was.keys()])) if (!mine.has(k)) expect(got.get(k), k).toBe(was.get(k));
    }
  }, 60000);
});

describe('το παράθυρο «Χάρτης…» της ΗΚΑΙ', () => {
  async function screen(seed: number) { const x = await hk6Done(seed); const pv = await previewOf({ name: 'hkai.xlsx', data: x.buf }, undefined, x.model.sheet); return { ...x, m: { ...x.model, phases: [], pv } as MapScreen }; }
  it('οι καρτέλες και τα τρία πλαίσια (σύνοψη, ετικέτα, κελιά) φαίνονται χωρίς σπασμένο κείμενο', async () => {
    const { s, m, sh, heads } = await screen(1); const props = m.heads || [];
    const base: HkBodyProps = { model: m, st: s.settings, d: HK_DRAFT0, props, tab: 'map', sel: [], zoom: 'fit', date: D, values: {}, trial: null, trialErr: '', busy: false,
      onTab() {}, onSel() {}, onZoom() {}, onDate() {}, setHead() {}, setOwn() {}, back() {}, acceptAll() {}, setSkip() {}, setZero() {} };
    const store: any = { state: s, today: D }; const wrap = (p: HkBodyProps) => renderToString(React.createElement(StoreCtx.Provider, { value: store }, React.createElement(HkMapBody as any, p))).replace(/<!-- -->/g, '');
    const kar = refOf(m, 'ΚΑΡΑΝΤΙΝΑ'); const d: HkDraft = { ...HK_DRAFT0, heads: props }; const cell = hkSlots(d, sh)[0].ref;
    const a = wrap(base); expect(a).toContain(props.length + ' προτάσεις για έλεγχο'); expect(a).toContain('Δέξου τις ' + props.length); expect(a).toContain('Πάτα μια επικεφαλίδα του πίνακα');
    const b = wrap({ ...base, d }); expect(b).toContain('2 ετικέτες θέλουν απάντηση'); expect(b).toContain('«ΚΑΡΑΝΤΙΝΑ»'); expect(b).toContain('Η ΗΚΑΙ έχει, το έντυπο όχι'); expect(b).toContain('Δεν μπαίνουν σε αυτό το έντυπο');
    const c = wrap({ ...base, d, sel: [kar] }); expect(c).toContain('Ετικέτα ' + kar + ': «ΚΑΡΑΝΤΙΝΑ»'); expect(c).toContain('Τι είναι αυτή η ετικέτα;'); expect(c).toContain('Πες τι μετρά, ή ότι δεν μετριέται.');
    const e = wrap({ ...base, d, sel: [cell] }); expect(e).toContain('Κελί ' + cell); expect(e).toContain('Τι γράφει εδώ η εφαρμογή;'); expect(e).toContain('Επίλαρχοι · Τοποθετημένοι');
    const done: HkDraft = { ...HK_DRAFT0, heads, skip: hkCover(s.settings, crossSlots(crossCells(heads, sh)), []).cols.map(x => COL_SKIP + x.key) };
    const trial = { ok: true as const, written: 168, refused: [], warnings: ['Το πρότυπο δεν έχει κελί για «Όργανα σειράς» στη γραμμή τους: 2 άτομα δεν φαίνονται σε αυτή την κατάσταση'], pv: m.pv };
    const g = wrap({ ...base, d: done, props: [], tab: 'check', trial }); expect(g).toContain('168 κελιά γράφτηκαν.'); expect(g).toContain('Ο χάρτης είναι πλήρης.'); expect(g).toContain('2 άτομα δεν φαίνονται');
    const h = wrap({ ...base, d, props: [], tab: 'check', trial }); expect(h).toContain('Η «Αποθήκευση και χρήση» δεν ανοίγει ακόμα. Επικεφαλίδες που θέλουν απάντηση: «ΚΑΡΑΝΤΙΝΑ», «ΑΣΚΗΣΗ».');
    for (const x of [a, b, c, e, g, h]) expect(x).not.toMatch(/undefined|\[object|NaN/);
  }, 30000);
  it('δέξου τις προτάσεις, απάντησε τις δύο κόκκινες ετικέτες, «Δεν μπαίνουν σε αυτό το έντυπο», «Αποθήκευση και χρήση»: στέλνεται ο χάρτης με done', async () => {
    const { s, t, m, sh, heads } = await screen(1); const saved: MapSaveReq[] = []; const asked: unknown[] = [];
    (window as any).api = { mapModel: async (f: string, o: unknown) => { asked.push([f, o]); return m; }, mapTry: async () => ({ ok: true, written: 1, refused: [], warnings: [], pv: m.pv }), mapSave: async (_f: string, r: MapSaveReq) => { saved.push(r); return { ok: true, text: '' }; } };
    const store: any = { state: s, today: D, refresh: async () => {}, run: async () => s };
    host = document.createElement('div'); document.body.appendChild(host); root = createRoot(host); let closed = 0;
    await act(async () => { root!.render(React.createElement(ToastProvider, null, React.createElement(StoreCtx.Provider, { value: store }, React.createElement(HkMapDialog, { file: 'C:\\x\\hkai.xlsx', onClose: () => { closed++; } })))); });
    await act(async () => { await Promise.resolve(); });
    expect(asked).toEqual([['hkai', { file: 'C:\\x\\hkai.xlsx' }]]);
    const btn = (re: RegExp) => [...document.body.querySelectorAll('button')].find(x => re.test(x.textContent || '')) as HTMLButtonElement | undefined;
    const fire = async (el: Element, type: string) => { await act(async () => { el.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 })); }); };
    const sr = (document.body.querySelector('.cmap__paper .rep-pv__page') as HTMLElement).shadowRoot!; const tint = () => sr.getElementById('tint')!.textContent || '';
    const click = async (ref: string) => { await act(async () => { sr.querySelector('td[data-a="' + ref + '"]')!.dispatchEvent(new MouseEvent('mousedown', { bubbles: true })); window.dispatchEvent(new MouseEvent('mouseup')); }); };
    // στην αρχή: μόνο κίτρινα (προτάσεις), η αποθήκευση κλειστή
    expect(tint()).toContain('rgba(240,180,0'); expect(tint()).not.toContain('rgba(46,160,67'); expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true);
    await act(async () => { btn(/^Δέξου τις/)!.click(); });
    // μπλε επικεφαλίδες, πράσινα κελιά με τον αριθμό της μέρας, κόκκινες οι δύο δικές στήλες του εντύπου
    expect(tint()).toContain('rgba(56,132,255'); expect(tint()).toContain('rgba(46,160,67'); expect(tint()).toContain('rgba(255,64,110'); expect(tint()).not.toContain('rgba(240,180,0');
    const first = t.truth.find(x => x.col === 'placed' && hkaiCounts(s, D).rank[x.rows[0]] && hkWant2(s, x) > 0)!;
    expect(sr.querySelector('td[data-a="' + A1(first.r, first.c) + '"]')!.getAttribute('data-v')).toBe(String(hkWant2(s, first)));
    for (const label of ['ΚΑΡΑΝΤΙΝΑ', 'ΑΣΚΗΣΗ']) {
      const ref = refOf(m, label); await click(ref); expect(document.body.textContent).toContain('Ετικέτα ' + ref + ': «' + label + '»');
      await act(async () => { (document.getElementById('hm-kind') as HTMLElement).click(); });
      const opt = [...document.querySelectorAll('.ui-dd__pop [role="option"]')].find(x => x.textContent === 'Επικεφαλίδα που δεν μετριέται')!;
      await fire(opt, 'mousedown'); await act(async () => { (opt as HTMLElement).click(); });
      await act(async () => { btn(/^Δεν μετριέται$/)!.click(); });
    }
    expect(tint()).not.toContain('rgba(255,64,110'); expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(true);   // μένουν καταστάσεις χωρίς κελί
    await act(async () => { btn(/^Δεν μπαίνουν σε αυτό το έντυπο$/)!.click(); });
    await act(async () => { btn(/^Όλα μένουν όπως είναι$/)?.click(); });   // τα παλιά κείμενα του εντύπου μένουν όπως είναι
    expect(btn(/^Αποθήκευση και χρήση/)!.disabled).toBe(false);
    await act(async () => { btn(/^Αποθήκευση και χρήση/)!.click(); }); await act(async () => { await Promise.resolve(); });
    expect(saved).toHaveLength(1); expect(closed).toBe(1); const r = saved[0];
    expect(r.done).toBe(true); expect(r.sheet).toBe(m.sheet); expect(r.file).toBe('C:\\x\\hkai.xlsx');
    expect(sortRefs((r.heads || []).map(h => h.ref))).toEqual(sortRefs(heads.map(h => h.ref))); expect((r.heads || []).filter(h => h.t === 'skip')).toHaveLength(2);
    expect(r.slots).toEqual(crossSlots(crossCells(r.heads || [], sh))); expect(r.slots).toHaveLength(t.truth.filter(x => x.col !== 'EMPTY').length);
    expect([...r.skip].sort()).toEqual(['os', 'sid', 'kin', 'prat', 'adik', 'fp', 'fyl', 'apal'].map(k => COL_SKIP + k).sort());
    expect(() => draftMap({ ...r, kind: 'hkai' }, m.hash, { id: 'x', name: 'x', done: true })).not.toThrow();
  }, 30000);
});
function hkWant2(s: AppState, x: { rows: string[]; col: string }): number { const hk = hkaiCounts(s, D); let n = 0; for (const r of x.rows) { const y = hk.rank[r]; if (y) n += y.n - y.attached; } return n; }
