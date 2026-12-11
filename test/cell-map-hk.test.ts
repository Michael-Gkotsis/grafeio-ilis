// biome-ignore-all format: dense test code, kept line for line as in main
// Χάρτης προτύπου, βήμα 3α (Michael 4/12): η ΗΚΑΙ με επικεφαλίδες (src/core/excel-in/cellMapHk.ts) και η πλευρά του main (cellMapModel.ts hkModelOf).
//   Ο χρήστης λέει τι σημαίνει μια επικεφαλίδα· τα κελιά-πλήθη βγαίνουν εκεί που μια «ποιους» διασταυρώνεται με μια «τι».
//   Στις διατάξεις του tpl-hk-layouts: με τις σωστές επικεφαλίδες βγαίνουν ΑΚΡΙΒΩΣ τα κελιά της αλήθειας· οι προτάσεις της εφαρμογής δεν δίνουν ποτέ λάθος κελί.
// Κανένα πραγματικό όνομα· τα έντυπα και οι καταστάσεις φτιάχνονται από σπόρο.
import { describe, it, expect } from 'vitest';
import ExcelJS from 'exceljs';
import fs from 'fs';
import os from 'os';
import path from 'path';
import { hk1, hk2, hk3, hk4, hk5, hk6, type HkTpl } from './tpl-hk-layouts';
import { genHkState } from './hk-gen';
import { apply } from '../src/core/commands';
import type { Ctx } from '../src/core/commands/types';
import { draftMap, hkModelOf, mapTry } from '../src/main/cellMapModel';
import { fillHkai, TemplateError } from '../src/main/exports';
import { tplHash } from '../src/main/shared/forms/cellFill';
import { askHeads, COL_SKIP, crossCells, crossSlots, headGuesser, hkCover, hkUnshown, isLabel, ROW_SKIP, type HkSheet } from '../src/core/excel-in/cellMapHk';
import { asHeads, cellMapsOf, mapValues, type CellMap, type MapHead, type MapSlot } from '../src/core/excel-in/cellMap';
import { ABS_KEYS, HkEngine, KOL_KEYS, liveCol, type ColRule } from '../src/core/excel-in/hkRules';
import { buildLexicon } from '../src/core/excel-in/lexicon';
import { hkaiClassify, hkaiCounts } from '../src/core/duty/hkaiCount';
import type { AppState } from '../src/core/model/state';
import type { MapModel } from '../src/core/excel-in/cellMapEdit';

const D = '2026-10-27'; const SEEDS = [1, 2, 3];
let seq = 0; const ctx: Ctx = { today: D, newId: () => 'u' + ++seq };
const A1 = (r: number, c: number) => { let s = ''; for (let n = c; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + (n - 1) % 26) + s; return s + r; };
// The states, forms and models below are built once per seed (and form) and shared by the tests: no test changes them.
const states = new Map<number, AppState>();
const hkState = (seed: number) => states.get(seed) ?? states.set(seed, genHkState(seed, { nofixed: true, plainRanks: true })).get(seed)!;
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cmaphk-'));
const fileOf = (buf: Buffer, name = 'hkai.xlsx') => { const f = path.join(dir, name); fs.writeFileSync(f, buf); return f; };
type HkGen = (seed: number) => Promise<HkTpl>;
const once = <T>(memo: Map<HkGen, Map<number, T>>, gen: HkGen, seed: number, make: () => T): T => {
  const bySeed = memo.get(gen) ?? memo.set(gen, new Map()).get(gen)!;
  return bySeed.get(seed) ?? bySeed.set(seed, make()).get(seed)!;
};
const tpls = new Map<HkGen, Map<number, Promise<HkTpl>>>();
const tplOf = (gen: HkGen, seed: number) => once(tpls, gen, seed, () => gen(seed));
const read = new Map<HkGen, Map<number, Promise<{ t: HkTpl; model: MapModel }>>>();
// the form `gen` makes for `seed` and what hkModelOf reads in it with hkState(seed)
const modelOf = (gen: HkGen, seed: number) => once(read, gen, seed, async () => {
  const t = await tplOf(gen, seed); const { model } = await hkModelOf(fileOf(t.buf), hkState(seed)); return { t, model };
});
const sheetOf = (m: MapModel): HkSheet => ({ texts: m.texts, fx: m.fx, kids: m.kids });
const colRule = (col: string): ColRule => col === 'placed' ? { t: 'placed' } : col === 'attached' ? { t: 'attached' } : col === 'n' ? { t: 'force' } : { t: 'state', keys: col.split('+') };
const colText = (c: ColRule): string => c.t === 'state' ? c.keys.join('+') : c.t === 'force' ? 'n' : c.t;

// Οι επικεφαλίδες που θα απαντούσε ο χρήστης: για κάθε κελί της αλήθειας η πρώτη ετικέτα αριστερά του και η πρώτη από πάνω του.
// flip: οι βαθμοί είναι στις στήλες (HK2). Στήλη που πρέπει να μείνει άδεια = «δεν μετριέται».
function truthHeads(t: HkTpl, sh: HkSheet, flip: boolean): MapHead[] {
  const heads = new Map<string, MapHead>();
  const left = (r: number, c: number) => { for (let x = c - 1; x >= 1; x--) if (isLabel(sh.texts[A1(r, x)])) return A1(r, x); throw new Error('χωρίς ετικέτα αριστερά του ' + A1(r, c)); };
  const up = (r: number, c: number) => { for (let x = r - 1; x >= 1; x--) if (isLabel(sh.texts[A1(x, c)])) return A1(x, c); throw new Error('χωρίς ετικέτα πάνω από το ' + A1(r, c)); };
  for (const x of t.truth) {
    const a = left(x.r, x.c), b = up(x.r, x.c); const who = flip ? b : a, col = flip ? a : b;
    heads.set(who, { ref: who, t: 'who', row: { keys: x.rows } });
    heads.set(col, x.col === 'EMPTY' ? { ref: col, t: 'skip' } : { ref: col, t: 'col', col: colRule(x.col) });
  }
  return [...heads.values()];
}
const wantCells = (t: HkTpl) => t.truth.filter(x => x.col !== 'EMPTY').map(x => A1(x.r, x.c) + ' ' + x.rows.join(',') + ' × ' + x.col).sort();
const gotCells = (heads: MapHead[], sh: HkSheet) => crossCells(heads, sh).map(x => x.ref + ' ' + x.row.keys.join(',') + ' × ' + colText(x.col)).sort();

const text = (v: ExcelJS.CellValue): string => v == null ? '' : typeof v === 'object' && 'formula' in v ? '=' + v.formula : String(v);
async function cells(buf: Buffer): Promise<Map<string, string>> {
  const wb = new ExcelJS.Workbook(); await wb.xlsx.load(buf); const out = new Map<string, string>();
  for (const ws of wb.worksheets) ws.eachRow((row, r) => row.eachCell((c, cc) => { if (c.isMerged && c.master !== c) return; const v = text(c.value); if (v) out.set(ws.name + '|' + A1(r, cc), v); }));
  return out;
}
function hkWant(s: AppState, x: { rows: string[]; col: string }): number {
  if (x.col === 'EMPTY') return 0;
  const hk = hkaiCounts(s, D); let n = 0;
  for (const r of x.rows) {
    const y = hk.rank[r]; if (!y) continue;
    if (x.col === 'placed') n += y.n - y.attached; else if (x.col === 'attached') n += y.attached; else if (x.col === 'n') n += y.n;
    else for (const k of x.col.split('+')) n += y.c[k] || 0;
  }
  return n;
}

describe('ΗΚΑΙ με επικεφαλίδες: τα κελιά που βγαίνουν', () => {
  const TABLES: [string, (seed: number) => Promise<HkTpl>, boolean][] = [
    ['HK1 συντομογραφίες, επικεφαλίδες 2 επιπέδων', s => hk1(s), false], ['HK1 με στήλη που μένει άδεια', s => hk1(s, { extra: true }), false],
    ['HK2 οι βαθμοί στις στήλες', hk2, true], ['HK3 δύο πίνακες, ο ένας κάτω από τον άλλο', hk3, false],
    ['HK5 δύο μισά δίπλα δίπλα', hk5, false], ['HK6 με δύο δικές στήλες', hk6, false]
  ];
  for (const [name, gen, flip] of TABLES) for (const seed of SEEDS) {
    it(name + ' σπόρος ' + seed + ': με τις σωστές επικεφαλίδες βγαίνουν ακριβώς τα κελιά της αλήθειας', async () => {
      const { t, model } = await modelOf(gen, seed);
      expect(model.kind).toBe('hkai'); expect(model.sheet).toBe(t.front);
      const sh = sheetOf(model);
      expect(gotCells(truthHeads(t, sh, flip), sh)).toEqual(wantCells(t));
    }, 30000);
    it(name + ' σπόρος ' + seed + ': οι προτάσεις της εφαρμογής δεν δίνουν κανένα λάθος κελί', async () => {
      const { t, model } = await modelOf(gen, seed);
      const want = new Set(wantCells(t)); const got = gotCells(model.heads || [], sheetOf(model));
      expect(got.filter(x => !want.has(x))).toEqual([]);
    }, 30000);
  }
  it('έντυπα με τις λέξεις της εφαρμογής (HK5, HK6): οι προτάσεις δίνουν όλα τα κελιά', async () => {
    for (const gen of [hk5, hk6]) for (const seed of SEEDS) {
      const { t, model } = await modelOf(gen, seed);
      expect(gotCells(model.heads || [], sheetOf(model)), t.name).toEqual(wantCells(t));
    }
  }, 30000);
  it('φόρμα «ετικέτα: αριθμός» (HK4): δεν έχει διασταυρώσεις, άρα καμία πρόταση· τα κελιά τα λέει ο χρήστης ένα ένα', async () => {
    const { model } = await modelOf(hk4, 1);
    expect(model.heads).toEqual([]); expect(askHeads([], sheetOf(model))).toEqual([]);
  });
  it('κελί με τύπο, ετικέτα ή μέσα σε ένωση δεν γίνεται ποτέ κελί-πλήθος', async () => {
    for (const [, gen, flip] of TABLES) {
      const { t, model } = await modelOf(gen, 2); const sh = sheetOf(model);
      const bad = new Set([...sh.fx, ...(sh.kids || []), ...Object.keys(sh.texts).filter(k => isLabel(sh.texts[k]))]);
      expect(crossCells(truthHeads(t, sh, flip), sh).filter(x => bad.has(x.ref))).toEqual([]);
    }
  }, 30000);
  it('μια ετικέτα ανάμεσα κόβει: επικεφαλίδα δεν περνά πάνω από άλλη ετικέτα', () => {
    // A2 «Λοχίες» | B2 «(κωδ.)» | C2 κελί· C1 «ΑΔΕΙΑ»: η «Λοχίες» δεν φτάνει στο C2 γιατί ανάμεσα είναι το B2
    const sh: HkSheet = { texts: { A2: 'Λοχίες', B2: 'κωδ', C1: 'ΑΔΕΙΑ', A3: 'Δεκανείς' }, fx: [] };
    const heads: MapHead[] = [{ ref: 'A2', t: 'who', row: { keys: ['Λοχίες'] } }, { ref: 'A3', t: 'who', row: { keys: ['Δεκανείς'] } }, { ref: 'C1', t: 'col', col: { t: 'state', keys: ['ka'] } }];
    expect(crossCells(heads, sh).map(x => x.ref)).toEqual(['C3']);
    // η «κωδ» είναι στην ίδια γραμμή με επικεφαλίδα «ποιους» και θα έδινε το C2: θέλει απάντηση
    expect(askHeads(heads, sh)).toEqual([{ ref: 'B2', t: 'who', cells: ['C2'] }]);
    // αριθμός από την προηγούμενη χρήση δεν κόβει
    expect(crossCells(heads, { ...sh, texts: { ...sh.texts, B2: '7' } }).map(x => x.ref)).toEqual(['C2', 'C3']);
  });
});

describe('ΗΚΑΙ με επικεφαλίδες: τι θέλει απάντηση', () => {
  it('HK6: οι δύο δικές στήλες του εντύπου θέλουν απάντηση· σύνολα με τύπο, τίτλοι και υπογραφές όχι', async () => {
    const { t, model } = await modelOf(hk6, 1); const sh = sheetOf(model);
    const ask = askHeads(model.heads || [], sh);
    expect(ask.map(a => sh.texts[a.ref] + ' ' + a.t + ' ' + a.cells.length)).toEqual(['ΚΑΡΑΝΤΙΝΑ col 12', 'ΑΣΚΗΣΗ col 12']);
    // «δεν μετριέται»: δεν ρωτιέται ξανά και δεν δίνει κελιά
    const heads: MapHead[] = [...(model.heads || []), ...ask.map((a): MapHead => ({ ref: a.ref, t: 'skip' }))];
    expect(askHeads(heads, sh)).toEqual([]); expect(gotCells(heads, sh)).toEqual(wantCells(t));
  });
  it('HK2: οι ετικέτες που η εφαρμογή δεν διαβάζει με βεβαιότητα ρωτιούνται· οι γραμμές συνόλων (τύποι) όχι', async () => {
    const { model } = await modelOf(hk2, 1); const sh = sheetOf(model);
    const ask = askHeads(model.heads || [], sh).map(a => sh.texts[a.ref] + ' ' + a.t);
    expect(ask).toEqual(['ΑΞΚΟΙ who', 'ΕΠΟΠ who', 'ΟΒΑ who', 'ΟΡΓΑΝΙΚΗ ΔΥΝΑΜΗ col', 'ΣΕ ΥΠΗΡΕΣΙΑ col', 'ΑΠΟΣΠΑΣΜΕΝΟΙ col']);
  });
  it('η εφαρμογή λέει τι διαβάζει σε μια ετικέτα· σύνολα και «Διαθέσιμοι» δεν προτείνονται ποτέ', () => {
    const g = headGuesser(hkState(1).settings);
    expect(g('Λοχίες')).toEqual({ t: 'who', row: { keys: ['Λοχίες'] } });
    expect(g('ΝΟΣΟΚΟΜΕΙΟ')).toEqual({ t: 'col', col: { t: 'state', keys: ['nos'] } });
    expect(g('ΤΟΠΟΘΕΤΗΜΕΝΟΙ')).toEqual({ t: 'col', col: { t: 'placed' } });
    for (const x of ['ΣΥΝΟΛΟ', 'ΣΥΝΟΛΟ ΔΥΝΑΜΗΣ', 'ΣΥΝΟΛΟ ΚΩΛΥΟΜΕΝΩΝ', 'ΣΥΝΟΛΟ ΑΠΟΝΤΩΝ', 'ΔΙΑΘΕΣΙΜΟΙ', 'ΓΕΝΙΚΟ ΣΥΝΟΛΟ', 'ΚΑΡΑΝΤΙΝΑ', '12', '']) expect(g(x), x).toBeNull();
  });
});

describe('ΗΚΑΙ με επικεφαλίδες: δοκιμή, αποθήκευση, εξαγωγή', () => {
  it('HK6 από την αρχή ως το αρχείο: προτάσεις, απαντήσεις, δοκιμή, αποθήκευση, εξαγωγή με τους σωστούς αριθμούς', async () => {
    for (const seed of SEEDS) {
      const t = await tplOf(hk6, seed); const s = hkState(seed); const f = fileOf(t.buf); const { model, buf } = await hkModelOf(f, s); const sh = sheetOf(model);
      const heads: MapHead[] = [...(model.heads || []), ...askHeads(model.heads || [], sh).map((a): MapHead => ({ ref: a.ref, t: 'skip' }))];
      const slots = crossSlots(crossCells(heads, sh));
      const cover = hkCover(s.settings, slots, []); expect(cover.rows).toEqual([]);
      expect(cover.cols.map(x => x.key)).toEqual(['os', 'sid', 'kin', 'prat', 'adik', 'fp', 'fyl', 'apal']);   // οι καταστάσεις που αυτό το έντυπο δεν έχει
      const skip = cover.cols.map(x => COL_SKIP + x.key); expect(hkCover(s.settings, slots, skip)).toEqual({ rows: [], cols: [] });
      const req = { kind: 'hkai' as const, sheet: model.sheet, phase: model.phase, slots, skip, heads };
      const tried = await mapTry(buf, s, { ...req, date: D }); expect(tried.refused).toEqual([]);
      const map = draftMap({ ...req, done: true }, model.hash, { id: 'm1', name: model.name, done: true });
      expect(map).toMatchObject({ kind: 'hkai', done: true, hash: tplHash(t.buf) }); expect(map.heads).toEqual(heads); expect(map.phase).toBeUndefined(); expect(map.ops).toBeUndefined();
      const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state;
      expect((await hkModelOf(f, st)).model.saved).toEqual(map);
      const r = await fillHkai(t.buf, st, D, { front: t.front }); const got = await cells(r.data); const was = await cells(t.buf); let need = 0;
      for (const x of t.truth) { const want = hkWant(s, x); if (want) need++; expect(got.get(x.sheet + '|' + A1(x.r, x.c)) || '', A1(x.r, x.c)).toBe(want ? String(want) : ''); }
      expect(need).toBeGreaterThan(3);
      const mine = new Set(t.truth.map(x => x.sheet + '|' + A1(x.r, x.c)));
      for (const k of new Set([...got.keys(), ...was.keys()])) if (!mine.has(k)) expect(got.get(k), k).toBe(was.get(k));   // τύποι, ετικέτες, πίσω σελίδα: όπως ήταν
    }
  }, 60000);
  it('χάρτης ΗΚΑΙ που δεν είναι έτοιμος σταματά την εξαγωγή και λέει τι μένει', async () => {
    const { t, model } = await modelOf(hk5, 1); const s = hkState(1);
    const slots = crossSlots(crossCells(model.heads || [], sheetOf(model)));
    const map = draftMap({ kind: 'hkai', sheet: model.sheet, phase: model.phase, slots, skip: [], heads: model.heads, done: false }, model.hash, { id: 'm1', name: 'δοκιμή', done: false });
    const st = apply(s, { t: 'setCellMap', map, text: 'x' }, ctx).state;
    await expect(fillHkai(t.buf, st, D, { front: t.front })).rejects.toBeInstanceOf(TemplateError);
    await expect(fillHkai(t.buf, st, D, { front: t.front })).rejects.toThrow(/δεν είναι έτοιμο: μένουν 11 γραμμές ή καταστάσεις χωρίς κελί \(ΔΕΑ, ΕΠΟΠ Στρατιώτης, ΟΒΑ Στρατιώτης, /);
    // όλα απαντημένα αλλά χωρίς «Αποθήκευση και χρήση»
    const c = hkCover(s.settings, slots, []); const all = { ...map, skip: [...c.rows.map(x => ROW_SKIP + x.key), ...c.cols.map(x => COL_SKIP + x.key)] };
    await expect(fillHkai(t.buf, apply(s, { t: 'setCellMap', map: all, text: 'x' }, ctx).state, D, { front: t.front })).rejects.toThrow(/δεν έχεις πατήσει «Αποθήκευση και χρήση»/);
  }, 30000);
  it('ο χάρτης κρατά τις επικεφαλίδες· χαλασμένη επικεφαλίδα φεύγει και ο χάρτης μένει σε χρήση', () => {
    const ok: CellMap = { id: 'm', kind: 'hkai', name: 'x', sheet: 'Φ', hash: 'h', done: true, slots: [{ ref: 'C3', t: 'count', row: { keys: ['Λοχίες'] }, col: { t: 'force' } }], heads: [{ ref: 'A3', t: 'who', row: { keys: ['Λοχίες'] } }, { ref: 'C1', t: 'col', col: { t: 'force' } }, { ref: 'D1', t: 'skip' }] };
    expect(cellMapsOf({ cellMaps: [ok] })).toEqual([ok]);
    const bad = [null, 'x', { ref: 'c1', t: 'skip' }, { ref: 'E1', t: 'who', row: { keys: [] } }, { ref: 'E1', t: 'col', col: { t: 'new-kind' } }, { ref: 'A3', t: 'skip' }, { ref: 'F1', t: 'other' }];
    expect(asHeads([...ok.heads!, ...bad])).toEqual(ok.heads);
    expect(cellMapsOf({ cellMaps: [{ ...ok, heads: [...ok.heads!, ...bad] }] as unknown as CellMap[] })).toEqual([ok]);
    expect(cellMapsOf({ cellMaps: [{ ...ok, heads: 'x' }] as unknown as CellMap[] })).toEqual([{ ...ok, heads: undefined }].map(({ heads: _h, ...m }) => m));
  });
});

describe('ΗΚΑΙ με χάρτη: άτομα που το έντυπο δεν μετρά', () => {
  const slotsOf = (t: HkTpl): MapSlot[] => t.truth.filter(x => x.col !== 'EMPTY').map((x): MapSlot => ({ ref: A1(x.r, x.c), t: 'count', row: { keys: x.rows }, col: colRule(x.col) }));
  it('γραμμές και καταστάσεις χωρίς κελί: ίδια νούμερα με το hkaiCounts, σε κάθε διάταξη και σπόρο', async () => {
    let rowsSeen = 0, statesSeen = 0;
    for (const gen of [hk1, hk2, hk3, hk4, hk5, hk6]) for (const seed of SEEDS) {
      const t = await tplOf(gen, seed); const s = hkState(seed); const hk = hkaiCounts(s, D); const cellsOf = t.truth.filter(x => x.col !== 'EMPTY');
      const m: CellMap = { id: 'm', kind: 'hkai', name: t.name, sheet: t.front, hash: 'h', done: true, slots: slotsOf(t) };
      const rows: Record<string, number> = {}, states: Record<string, number> = {};
      for (const [r, x] of Object.entries(hk.rank)) {
        const mine = cellsOf.filter(c => c.rows.includes(r));
        if (!mine.length) { if (x.n) rows[r] = x.n; continue; }
        for (const [k, n] of Object.entries(x.c)) if (n && !mine.some(c => c.col.split('+').includes(k))) states[k] = (states[k] || 0) + n;
      }
      const got = hkUnshown(s, D, m);
      expect(Object.fromEntries(got.rows.map(x => [x.key, x.n])), t.name + ' ' + seed).toEqual(rows);
      expect(Object.fromEntries(got.states.map(x => [x.key, x.n])), t.name + ' ' + seed).toEqual(states);
      rowsSeen += got.rows.length; statesSeen += got.states.length;
    }
    expect(rowsSeen).toBeGreaterThan(2); expect(statesSeen).toBeGreaterThan(2);   // το τεστ είδε πραγματικές περιπτώσεις
  }, 60000);
  it('αριθμοί χωρίς ονόματα (στελέχη των Ρυθμίσεων, κελιά με το χέρι) μετρούν κι αυτοί', () => {
    const s0 = genHkState(1, { cadre: false, plainRanks: true }); const d = Object.keys(s0.hkaiManual || {})[0] || D;
    const s: AppState = { ...s0, settings: { ...s0.settings, cadre: { 'Ίλαρχοι': 2 } }, hkaiManual: { [d]: { text: {}, cells: { 'Στρατιώτες': { sid: 3 } } } } };
    const m: CellMap = { id: 'm', kind: 'hkai', name: 'x', sheet: 'Φ', hash: 'h', done: true, slots: [{ ref: 'B2', t: 'count', row: { keys: ['Στρατιώτες'] }, col: { t: 'force' } }] };
    const got = hkUnshown(s, d, m);
    expect(got.rows.find(x => x.key === 'Ίλαρχοι')?.n).toBe(2);
    expect(got.states.find(x => x.key === 'sid')?.n).toBe(3);
    // με κελί για το Σιδηρουργείο και για τους Ιλάρχους δεν λέει τίποτα γι' αυτά
    const m2: CellMap = { ...m, slots: [...m.slots, { ref: 'C2', t: 'count', row: { keys: ['Στρατιώτες'] }, col: { t: 'state', keys: ['sid'] } }, { ref: 'B3', t: 'count', row: { keys: ['Ίλαρχοι'] }, col: { t: 'force' } }] };
    const got2 = hkUnshown(s, d, m2);
    expect(got2.rows.some(x => x.key === 'Ίλαρχοι')).toBe(false); expect(got2.states.some(x => x.key === 'sid')).toBe(false);
  });
});

describe('ΗΚΑΙ με χάρτη: το σύνολο μιας ομάδας μετρά και τις δικές σου στήλες', () => {
  const own = [{ key: 'u1', name: 'ΚΑΡΑΝΤΙΝΑ', grp: 'kol' as const }, { key: 'u2', name: 'ΑΣΚΗΣΗ', grp: 'abs' as const }];
  it('liveCol: ολόκληρη ομάδα παίρνει τις δικές σου στήλες της· μέρος ομάδας μένει όπως είναι', () => {
    expect(liveCol({ t: 'state', keys: [...KOL_KEYS] }, own)).toEqual({ t: 'state', keys: [...KOL_KEYS, 'u1'] });
    expect(liveCol({ t: 'state', keys: KOL_KEYS.filter(k => k !== 'bl') }, own)).toEqual({ t: 'state', keys: [...KOL_KEYS.filter(k => k !== 'bl'), 'u1'] });
    expect(liveCol({ t: 'state', keys: [...ABS_KEYS, 'u2'] }, own)).toEqual({ t: 'state', keys: [...ABS_KEYS, 'u2'] });
    expect(liveCol({ t: 'sum', of: [{ t: 'state', keys: [...ABS_KEYS] }, { t: 'placed' }] }, own)).toEqual({ t: 'sum', of: [{ t: 'state', keys: [...ABS_KEYS, 'u2'] }, { t: 'placed' }] });
    const part: ColRule = { t: 'state', keys: ['ka', 'an'] }; expect(liveCol(part, own)).toBe(part);
    const all: ColRule = { t: 'state', keys: [...KOL_KEYS] }; expect(liveCol(all, [])).toBe(all);
  });
  it('στήλη που προστέθηκε ΜΕΤΑ την αποθήκευση του χάρτη μπαίνει στο «Σύνολο κωλυομένων» του', () => {
    const s0 = hkState(2); const cls = hkaiClassify(s0, D); const w = cls.who.find(x => x.kind === 'soldier' && x.row === 'Στρατιώτες' && x.col == null)!; expect(w).toBeTruthy();
    const eng = new HkEngine({ ...cls, who: cls.who.map(x => (x === w ? { ...x, col: 'u1' } : x)) }, buildLexicon({ lists: {} }));
    const rule: ColRule = { t: 'state', keys: [...KOL_KEYS] };
    expect(eng.count({ keys: ['Στρατιώτες'] }, liveCol(rule, own))).toBe(eng.count({ keys: ['Στρατιώτες'] }, rule) + 1);
    // και το mapValues περνά από το liveCol: χωρίς δικές στήλες ο αριθμός είναι ο ίδιος με πριν
    const m: CellMap = { id: 'm', kind: 'hkai', name: 'x', sheet: 'Φ', hash: 'h', done: true, slots: [{ ref: 'B2', t: 'count', row: { keys: ['Στρατιώτες'] }, col: rule, zero: true }] };
    const hk = hkaiCounts(s0, D).rank['Στρατιώτες'];
    expect(mapValues(s0, D, m)[0].value).toBe(KOL_KEYS.reduce((a, k) => a + (hk.c[k] || 0), 0));
  });
});
